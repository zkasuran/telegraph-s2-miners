// Research answers are live source quotations or deterministic metadata projections.
// No language model, evaluator labels, stored answers, or inferred yes/no verdicts.
import { discoveryDates } from "./discovery_dates.mjs";
import { federalPlan, federalResearch } from "./federal_registry.mjs";
import { referencePlan, referenceAnswer } from "./reference_records.mjs";
import { boundedText } from "./bounded_text.mjs";
import { topicalFindings } from "./research_findings.mjs";
import { primaryMetadata } from "./primary_metadata.mjs";
import { exactPrimaryArticle, openAlexPrimaryArticle } from "./exact_primary.mjs";
import { requestedDateKind, dateKindAnswer } from "./research_dates.mjs";
import { encyclopedicRelation } from "./encyclopedic_relations.mjs";
import { structuredRelation } from "./structured_relations.mjs";
const CR = "https://api.crossref.org/works";
const OA = "https://api.openalex.org/works";
const EPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const WIKI = "https://en.wikipedia.org/api/rest_v1/page/summary/";
const SEARCH = "https://en.wikipedia.org/w/rest.php/v1/search/page";
const UA = "telegraph-scholar-miner/23.0 (zkasuran; public-source research; sequential reads)";
const memo = new Map();
let nextRead = 0, oaRetryAt = 0, oaSearchRetryAt = 0, wikiRetryAt = 0;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function beforeDeadline(promise, deadline) {
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new DOMException("Source read deadline exceeded", "TimeoutError")),
      Math.max(0, deadline - Date.now()));
  });
  try { return await Promise.race([promise, expired]); }
  finally { clearTimeout(timer); }
}
// Strip actual tags, not mathematical less-than expressions in scientific prose.
const text = s => String(s ?? "").replace(/<\/?[a-z][a-z0-9:_-]*(?:\s[^>]*?)?\/?>/gi, " ")
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " })[k.toLowerCase()])
  .replace(/&#(x[\da-f]+|\d+);/gi, (m, n) => {
    const cp = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
    return cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : m;
  }).replace(/\s+/g, " ").trim();
const key = s => text(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const doiKey = s => String(s ?? "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").trim().toLowerCase();
const STOP = new Set("the a an of on in for and or to is are was were does do did what how why when where who about study studies research evidence recent latest literature with without among after before patients patient use used using affect affects effects effect improve improves reduce reduces compared comparison versus show shows say says whether can could should will would published first listed many paper papers title author authors discovered".split(" "));
const words = s => key(s).split(" ").filter(w => w.length > 2 && !STOP.has(w));
const unique = xs => [...new Set(xs.filter(Boolean))];
const reportedCount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
function invalidRequest(message) {
  const e = new Error(message); e.name = "InvalidResearchRequest"; return e;
}

// Do not cut a proposition in half or append punctuation to a fabricated fragment.
export function wholeSentences(raw, limit = 1200, count = 3) {
  const t = text(raw);
  const parts = t.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
  let kept = [];
  for (const part of parts) {
    if (kept.length && kept.join(" ").length + part.length + 1 > limit) break;
    if (part.length > limit && !kept.length) return "";
    kept.push(part);
    if (kept.length >= count) break;
  }
  return kept.join(" ");
}

async function read(url, reads, ttl = 60000, format = "json", operationDeadline = Infinity) {
  const u = String(url), sourceKey = `source:${format}:${u}`, now = Date.now(), hit = memo.get(sourceKey);
  if (hit && now - hit.at < ttl) {
    reads.push({ url: u, status: 200, fetched_at: hit.fetched_at, cache_hit: true });
    return hit.value;
  }
  // Completed public responses survive isolate restarts in Cache API, without KV.
  // Every caller still performs the original identity, licence and field checks.
  const cache = globalThis.caches?.default;
  const cacheKey = new Request('https://telegraph-scholar.margyn.workers.dev/__research_source_v51?' +
    new URLSearchParams({format, url:u}));
  if (cache) {
    try {
      const response = await cache.match(cacheKey), saved = response && await response.json();
      const age = saved && Date.now() - saved.at;
      if (saved && Number.isFinite(age) && age >= 0 && age < ttl && saved.read?.url === u && saved.read.status === 200) {
        memo.set(sourceKey, saved);
        if (memo.size > 128) memo.delete(memo.keys().next().value);
        reads.push({...saved.read, cache_hit:true, source_response_cache:true});
        return saved.value;
      }
    } catch (_) { /* Cache failures cannot replace or suppress an upstream read. */ }
  }
  // Retrieval awaits sources sequentially. Share completed values and reserve
  // paced start times, never another request's potentially abandoned Promise.
  try {
    const second = memo.get(sourceKey);
    if (second && Date.now() - second.at < ttl) {
      reads.push({ url: u, status: 200, fetched_at: second.fetched_at, cache_hit: true });
      return second.value;
    }
    const oaSearch = u.startsWith(OA) && new URL(u).searchParams.has("search");
    const wikimedia = ['https://en.wikipedia.org', 'https://www.wikidata.org'].includes(new URL(u).origin);
    const retryAt = u.startsWith(OA) ? oaSearch ? oaSearchRetryAt : oaRetryAt : wikimedia ? wikiRetryAt : 0;
    if (Date.now() < retryAt) {
      reads.push({ url:u, status:null, skipped:"server_retry_after", retry_at:new Date(retryAt).toISOString() });
      const e = new Error("Source request skipped during server-directed cooldown");
      e.status = 429; e.reads = reads; throw e;
    }
    const pause = Math.max(0, nextRead - Date.now());
    if (Date.now() + pause >= operationDeadline) {
      const e = new DOMException('Research operation deadline exhausted', 'TimeoutError');
      reads.push({url:u, status:null, skipped:'research_operation_deadline', fetched_at:new Date().toISOString()});
      throw e;
    }
    nextRead = Date.now() + pause + (wikimedia ? 1000 : 300);
    await wait(pause);
    const started = Date.now();
    // Actual live DOI discovery lost its primary excerpt after two 6s aborts.
    // One 15s attempt matches synthesis, allows slow successful searches, and
    // applies the same finite deadline to headers and response body.
    // Real cold canonical replays lost intact article evidence when Crossref and
    // the public PMC repository exceeded six seconds. Use the existing finite
    // 15s headers/body deadline for these sources too; no rate-limit retries.
    const sourceTimeout = ["https://www.ebi.ac.uk", "https://api.crossref.org",
      "https://pmc-oa-opendata.s3.amazonaws.com"].includes(new URL(u).origin) ? 15000 : 6000;
    const timeout_ms = Math.max(1, Math.min(sourceTimeout, operationDeadline - started));
    const deadline = started + timeout_ms;
    let r;
    try {
      r = await beforeDeadline(fetch(u, { headers: { Accept: format === "xml-prefix" ? "application/xml" : format.startsWith("text") ? "text/html" : "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(timeout_ms) }), deadline);
    } catch (error) {
      reads.push({url: u, status: null, error: error.name || 'transport_error',
        fetched_at: new Date().toISOString(), elapsed_ms: Date.now() - started, cache_hit: false});
      throw error;
    }
    const rateInterval = r.headers.get("x-rate-limit-interval")?.match(/^(\d+(?:\.\d+)?)s$/i);
    const rateLimit = Number(r.headers.get("x-rate-limit-limit"));
    const sourceGap = rateInterval && rateLimit > 0 ? Number(rateInterval[1]) * 1000 / rateLimit : 300;
    nextRead = Math.max(nextRead, Date.now() + Math.max(300, sourceGap));
    const fetched_at = new Date().toISOString();
    reads.push({ url: u, status: r.status, fetched_at, cache_hit: false });
    if (!r.ok) {
      const e = new Error(`Source HTTP ${r.status}`); e.status = r.status; e.reads = reads;
      // OpenAlex anonymous search can be throttled separately from exact records.
      // Do not retry search or suppress a permitted singleton corroboration read.
      if (u.startsWith(OA) && r.status === 429) {
        const header = r.headers.get("Retry-After");
        const delay = header && /^\d+(?:\.\d+)?$/.test(header.trim()) ? Number(header) * 1000 : Date.parse(header || "") - Date.now();
        const until = Date.now() + (Number.isFinite(delay) && delay > 0 ? delay : 60000);
        if (oaSearch) oaSearchRetryAt = Math.max(oaSearchRetryAt, until);
        else oaRetryAt = Math.max(oaRetryAt, until);
      }
      if (wikimedia && (r.status === 429 || r.status === 503)) {
        const header = r.headers.get('Retry-After');
        const delay = header && /^\d+(?:\.\d+)?$/.test(header.trim()) ? Number(header) * 1000 : Date.parse(header || '') - Date.now();
        wikiRetryAt = Math.max(wikiRetryAt, Date.now() + (Number.isFinite(delay) && delay > 0 ? delay : 60000));
      }
      throw e;
    }
    let value;
    try {
      if (format === 'xml-prefix') {
        // The fetched PMC9284784.2 article-meta exceeds 64 KiB. Keep the same
        // finite 128 KiB bound as synthesis and stop at </article-meta>.
        const metadata = await beforeDeadline(primaryMetadata(r, 131072), deadline);
        value = metadata.text;
        const {text: ignored, ...details} = metadata;
        Object.assign(reads.at(-1), details);
      } else value = await beforeDeadline(format === "text-prefix" ? boundedText(r) : format === "text" ? r.text() : r.json(), deadline);
    } catch (error) {
      Object.assign(reads.at(-1), {body_error: error.name || 'body_error', detail: error.message, elapsed_ms: Date.now() - started});
      throw error;
    }
    reads.at(-1).elapsed_ms = Date.now() - started;
    if (format === "text-prefix") Object.assign(reads.at(-1), {retained_bytes:value.retained_bytes,
      byte_limit:value.byte_limit, response_body_complete:value.complete, limit_reached:value.limit_reached});
    if (format === "text" && new TextEncoder().encode(value).length > 1048576) throw new Error("Source text exceeds the bounded read limit.");
    const saved = { value, at: Date.now(), fetched_at, read:{...reads.at(-1)} };
    memo.set(sourceKey, saved);
    if (memo.size > 128) memo.delete(memo.keys().next().value);
    if (cache) {
      try { await cache.put(cacheKey, new Response(JSON.stringify(saved), {headers:{
        'content-type':'application/json', 'cache-control':`public, max-age=${Math.floor(Math.min(ttl,300000)/1000)}`}})); }
      catch (_) { /* Only completed successful public reads are eligible. */ }
    }
    return value;
  } finally { nextRead = Math.max(nextRead, Date.now() + 300); }
}

function envelope(question, fields, reads, credits = []) {
  const sources = unique(fields.sources || []);
  const brief = typeof fields.brief === "string" && [...fields.brief].length <= 80 && new TextEncoder().encode(fields.brief).length <= 256 ?
    fields.brief : "The full source-grounded answer appears above.";
  const requested = fields.requested_fields || [];
  const missing = fields.metadata ? requested.filter(field => {
    const p = fields.metadata;
    if (field === "title") return !brief.includes(p.title);
    if (field === "authors") return !p.authors.every(name => brief.includes(name));
    if (field === "first") return !brief.includes(p.authors[0]) || !/\bfirst\b/.test(brief);
    if (field === "last") return !brief.includes(p.authors.at(-1)) || !/\blast\b/.test(brief);
    if (field === "count") return !new RegExp(`\\b${p.author_count}\\b`).test(brief);
    if (field === "year") return !brief.includes(String(p.year));
    if (field === "venue") {
      const records = Object.values(fields.bibliographic_records || { primary:p });
      return records.some(record => record.venue && !brief.includes(record.venue));
    }
    if (field === "date") {
      const records = Object.values(fields.bibliographic_records || { primary:p });
      return records.some(record => record.publication_date && !brief.includes(record.publication_date));
    }
    if (field === "publisher" || field === "type") return !p[field] || !brief.includes(p[field]);
    if (field === "crossref_citations") return !brief.includes("Crossref") || !new RegExp(`\\b${p.crossref_citations}\\b`).test(brief);
    if (field === "openalex_citations") return !brief.includes("OpenAlex") || !new RegExp(`\\b${p.openalex_citations}\\b`).test(brief);
    if (field === "crossref_references") return !brief.includes("Crossref") || !/references?/.test(brief) || !new RegExp(`\\b${p.crossref_references}\\b`).test(brief);
    return false;
  }) : [];
  const brief_limitation = fields.brief_limitation || (missing.length || /(?:appears? (?:above|in the answer)|covers |title starts|fields appear|values.*appear)/i.test(brief) ?
    "The bounded brief does not contain every full requested value; consult the paragraph." : null);
  return { intent: "RESEARCH_QUERY_GENERAL", question, ...fields, sources, source_count: sources.length, brief_limitation,
    ...(fields.metadata ? { brief_missing_fields: missing, brief_complete: !brief_limitation } : {}),
    brief, summary: fields.answer, attribution: unique(credits).join(" "), source_reads: reads,
    as_of: new Date().toISOString() };
}
function unavailable(question, reads, reason) {
  const e = new Error(reason); e.reads = reads; throw e;
}
function crRecord(w) {
  const authors = (w.author || []).map(a => text(a.name || [a.given, a.family].filter(Boolean).join(" "))).filter(Boolean);
  const parts = (w.issued || w.published || {})["date-parts"]?.[0] || [];
  const publication_date = parts.length ? parts.slice(0, 3).map((v, i) => String(v).padStart(i ? 2 : 4, "0")).join("-") : null;
  return { title: text(w.title?.[0]), doi: doiKey(w.DOI), authors, author_count: Array.isArray(w.author) ? w.author.length : null,
    year: parts[0] ?? null, publication_date, date_precision: parts.length >= 3 ? "day" : parts.length === 2 ? "month" : parts.length === 1 ? "year" : null,
    venue: text(w["container-title"]?.[0]) || null,
    publisher: text(w.publisher) || null, type: text(w.type) || null,
    crossref_citations: reportedCount(w["is-referenced-by-count"]),
    crossref_references: reportedCount(w["reference-count"]) };
}
function oaRecord(w) {
  return { title: text(w.title), doi: doiKey(w.doi), authors: (w.authorships || []).map(a => text(a.author?.display_name)).filter(Boolean),
    author_count: Array.isArray(w.authorships) ? w.authorships.length : null, year: w.publication_year ?? null,
    publication_date: w.publication_date || null, date_precision: w.publication_date ? "day" : null,
    venue: text(w.primary_location?.source?.display_name) || null,
    authors_complete: w.is_authors_truncated !== true && (w.authorships?.length ?? 0) < 100,
    openalex_citations: reportedCount(w.cited_by_count) };
}
function verify(a, b) {
  const namesA = a.authors.map(n => key(n).split(" ").pop());
  const namesB = b.authors.map(n => key(n).split(" ").pop());
  return { doi_agrees: a.doi === b.doi, title_agrees: key(a.title) === key(b.title),
    year_agrees: a.year === b.year, author_count_agrees: a.author_count === b.author_count,
    publication_date_agrees: a.publication_date === b.publication_date,
    venue_agrees: key(a.venue) === key(b.venue),
    author_surnames_in_order_agree: JSON.stringify(namesA) === JSON.stringify(namesB),
    scope: "Bibliographic cross-check; aggregators may share publisher deposits. Not an independent replication of findings." };
}

function citationRequest(q) {
  return /\bcitations?\b|\bcited[_ -]by[_ -]count\b|\bis[_ -]referenced[_ -]by[_ -]count\b/.test(q) ||
    /\bhow many times\b[\s\S]*\bcited\b|\b(?:how many|number of)\s+(?:(?:indexed|scholarly|other)\s+)*(?:works?|papers?|articles?)\b[\s\S]*\b(?:cite|cited|citing)\b/.test(q);
}
function requestedMetadata(question, doi) {
  const q = question.toLowerCase().replace(/\b10\.\d{4,9}\/[^\s"<>]+/g, " ");
  const count = /\b(?:how many(?: listed)? authors?|(?:number|counts?) of(?: listed)? authors?|author counts?)\b/.test(q);
  const positions = /\bfirst\s+(?:and|&)\s+last\s+(?:listed\s+)?authors?\b|\blast\s+(?:and|&)\s+first\s+(?:listed\s+)?authors?\b/;
  const both = positions.test(q);
  const first = both || /\bfirst\s+(?:listed\s+)?authors?\b/.test(q);
  const last = both || /\blast\s+(?:listed\s+)?authors?\b/.test(q);
  // Remove only count/first-author phrases, so an additional request for the full
  // authors list survives. These requested facts must not become exclusive flags.
  const remaining = q.replace(positions, " ").replace(/\bauthor counts?\b|\b(?:number|counts?) of (?:listed )?authors?\b|\bhow many (?:listed )?authors?\b|\b(?:first|last) (?:listed )?authors?\b/g, " ");
  const date = /\b(?:publication|published|issued|release) dates?\b|\bdates?\b[\s\S]*\b(?:published|publication|issued)\b|\bwhen\b[\s\S]*\b(?:published|issued)\b/.test(q);
  const citations = citationRequest(q);
  if (citations && /\b(?:since|before|after|between|during|in|as of|by|through|until)\s+(?:the\s+)?(?:year\s+)?(?:19|20)\d{2}\b/.test(q))
    throw invalidRequest("This route reports current index citation counts, not historical or date-window counts.");
  if (/\b(?:how many|number of)\s+(?:distinct\s+)?(?:authors?|people|groups?)\b[\s\S]*\b(?:cite|cited|citing)\b/.test(q))
    throw invalidRequest("An indexed citing-work count does not establish a count of distinct citing authors, people or groups.");
  if (/\b(?:corresponding|senior)\s+authors?\b/.test(q))
    throw invalidRequest("Listed author position does not establish corresponding-author or senior-author status.");
  const references = /\breference[- ]counts?\b|\b(?:how many|number of|count of)\s+(?:(?:listed|deposited|indexed)\s+)*references?\b/.test(q);
  const crossref = /\bcrossref\b/.test(q), openalex = /\bopenalex\b/.test(q);
  if (references && openalex)
    throw invalidRequest("This route supports Crossref reference-count, not OpenAlex reference metrics or mixed-index reference comparisons.");
  if (!references && /\b(?:references?|bibliography)\b/.test(q) && /\b(?:list|give|provide|show|which|what)\b/.test(q))
    throw invalidRequest("Complete reference-list retrieval is not implemented; request an explicit Crossref reference count.");
  return {
    count, first, last, authors: /\b(?:authors?|authored|wrote|written by)\b/.test(remaining), date,
    year: /\byears?\b[\s\S]*\b(?:published|publication)\b|\bpublication years?\b|\bpublished\b[\s\S]*\byears?\b|\b(?:give|list|provide|identify)\b[\s\S]*\byears?\b|\b(?:titles?|authors?|venues?|dates?)\b\s*(?:,|and|&)[\s\S]*\byears?\b/.test(q),
    venue: /\b(?:journals?|venues?)\b/.test(q),
    title: /\b(?:titles?|names?|identify)\b/.test(q) || doiKey(question) === doi,
    publisher: /\bpublishers?\b/.test(q), type: /\b(?:publication|document|work|article|record) types?\b/.test(q),
    crossref_citations: citations && (crossref || !openalex),
    openalex_citations: citations && (openalex || !crossref),
    crossref_references: references
  };
}
async function metadataAnswer(question, doi) {
  const references = referencePlan(question);
  if (references) return referenceAnswer(question,doi,references,
    {read,envelope,text,doiKey,crRecord,oaRecord,verify,reportedCount,unique,unavailable});
  const requested = requestedMetadata(question, doi);
  const reads = [], warnings = [], sources = [];
  let cr = null, oa = null, rawCrossref = null, rawOpenAlex = null;
  const metadataDeadline = Date.now() + 22000;
  let crossrefTimedOut = false;
  const crURL = `${CR}/${encodeURIComponent(doi)}`, oaURL = `${OA}/https://doi.org/${encodeURIComponent(doi)}`;
  try { rawCrossref = (await read(crURL, reads, 300000)).message; cr = crRecord(rawCrossref); if (cr.doi === doi) sources.push(crURL); else { cr = null; rawCrossref = null; } }
  catch (error) { crossrefTimedOut = error.name === 'TimeoutError'; }
  if (Date.now() >= oaRetryAt) {
    try {
      rawOpenAlex = await read(oaURL, reads, 300000); oa = oaRecord(rawOpenAlex);
      if (oa.doi === doi) sources.push(oaURL); else { oa = null; rawOpenAlex = null; }
    } catch (_) {}
  }
  // A recorded live 15s transport timeout dropped source-specific date fields.
  // Recover once after backoff, within the original request's remaining budget.
  // Never retry HTTP errors/rate limits or infer Crossref observations from OA.
  if (!cr && crossrefTimedOut && metadataDeadline - Date.now() > 1500) {
    await wait(500);
    try {
      const raw = (await read(crURL, reads, 300000, 'json', metadataDeadline)).message;
      const recovered = crRecord(raw);
      if (recovered.doi === doi) { cr = recovered; rawCrossref = raw; sources.push(crURL); }
    } catch (_) { /* Missing source data stays missing after the bounded recovery. */ }
  }
  const needsAuthors = requested.count || requested.first || requested.last || requested.authors;
  const authorFallback = needsAuthors && cr && !cr.authors.length && oa?.authors.length &&
    key(cr.title) === key(oa.title) && oa.authors_complete;
  // Fall back only for the missing field. An author lookup must not silently
  // switch the date precision or publication container of a compound request.
  const base = cr || oa;
  let p = authorFallback ? { ...base, authors:oa.authors, author_count:oa.author_count } : base;
  if (!p?.title) return unavailable(question, reads, "No exact bibliographic record could be read for the DOI.");
  const verification = cr && oa ? verify(cr, oa) : { status: "second_source_unavailable" };
  const bibliographic_records = { ...(cr ? { Crossref: cr } : {}), ...(oa ? { OpenAlex: oa } : {}) };
  const primary = base === cr ? "Crossref" : "OpenAlex";
  const metricIdentity = !!(cr && oa && verification.doi_agrees && verification.title_agrees);
  const dateKind = requestedDateKind(question);
  if (dateKind) return dateKindAnswer(question, doi, dateKind, {rawCrossref, cr, oa, sources,
    verification, bibliographic_records, reads, envelope});
  // Counts from different indexes measure different coverage. Keep them separate;
  // never sum them, call them a global total, or treat a mismatch as an error.
  p = { ...p, crossref_citations:cr?.crossref_citations ?? null,
    crossref_references:cr?.crossref_references ?? null,
    openalex_citations:oa && (!cr || metricIdentity) ? oa.openalex_citations : null,
    publisher:cr?.publisher ?? null, type:cr?.type ?? null };
  const metricFields = ["crossref_citations","openalex_citations","crossref_references"].filter(field => requested[field]);
  const metric_scopes = {
    crossref_citations:"Crossref is-referenced-by-count at source-read time; only citations tracked by Crossref, not a global total.",
    openalex_citations:"OpenAlex cited_by_count at source-read time; index coverage differs from Crossref and values are not additive.",
    crossref_references:"Crossref reference-count as deposited/indexed; not an independently verified complete bibliography."
  };
  for (const field of [...metricFields, ...["publisher","type"].filter(field => requested[field])])
    if (p[field] === null) return unavailable(question, reads, `The exact source record does not provide the requested ${field}; missing data is not zero.`);
  const metricFact = field => field === "crossref_citations" ? `Crossref reports ${p[field]} indexed citations` :
    field === "openalex_citations" ? `OpenAlex reports ${p[field]} indexed citations` : `Crossref reports a reference count of ${p[field]}`;
  const authorSource = authorFallback ? "OpenAlex" : primary;
  if (requested.last && (!p.authors.length || p.authors.length !== p.author_count ||
      (authorSource === "OpenAlex" && !oa.authors_complete)))
    return unavailable(question, reads, "A complete listed-author sequence is required to identify its last author; no position has been inferred from a truncated or unnamed list.");
  const metadata_field_sources = Object.fromEntries(["title","doi","year","publication_date","date_precision","venue"].map(field => [field,primary]));
  metadata_field_sources.authors = metadata_field_sources.author_count = authorSource;
  for (const field of ["publisher","type","crossref_citations","crossref_references"]) if (p[field] !== null) metadata_field_sources[field] = "Crossref";
  if (p.openalex_citations !== null) metadata_field_sources.openalex_citations = "OpenAlex";
  if (authorFallback) warnings.push("Crossref omits the author list; the exact-title OpenAlex record supplies the requested authors. The records are retained separately.");
  if (!cr || !oa) warnings.push("Only one bibliographic source was available.");
  if (cr && oa && Object.entries(verification).some(([k, v]) => k.endsWith("agree") || k.endsWith("agrees") ? v === false : false))
    warnings.push("Bibliographic sources disagree on at least one field; compare their records.");
  // Identifier suffixes (e.g. journal.pone) are data, never requested field names.
  const dateConflict = requested.date && cr && oa && !verification.publication_date_agrees;
  const venueConflict = requested.venue && cr && oa && !verification.venue_agrees;
  const venueFact = venueConflict ? `Crossref records the container as "${cr.venue}", while OpenAlex records the venue as "${oa.venue}"; no common venue is verified` :
    `${primary} records the publication venue as ${p.venue}`;
  const dateFact = dateConflict ?
    `Crossref records the publication date as ${cr.publication_date} (${cr.date_precision} precision), while OpenAlex records ${oa.publication_date} (${oa.date_precision} precision)` :
    `${primary} records the publication date as ${p.publication_date} (${p.date_precision} precision)`;
  const dateBrief = dateConflict ? `Crossref records ${cr.publication_date}; OpenAlex records ${oa.publication_date}.` :
    `${primary} records the publication date as ${p.publication_date}.`;
  const multiple = Object.values(requested).filter(Boolean).length > 1;
  if (multiple) {
    const facts = [];
    if (requested.title) facts.push(`the title is "${p.title}"`);
    if (requested.year) {
      if (!p.year) return unavailable(question, reads, "No publication year is present in the exact record.");
      facts.push(`the recorded publication year is ${p.year}`);
    }
    if (requested.date) {
      if (!p.publication_date) return unavailable(question, reads, "No publication date is present in the exact record.");
      facts.push(dateFact);
    }
    if (requested.authors || requested.first || requested.last || requested.count) {
      if (!p.authors.length) return unavailable(question, reads, "No listed author data are present in the exact record.");
      if (requested.count && primary === "OpenAlex" && !oa.authors_complete) return unavailable(question, reads, "The available author list may be truncated.");
      if (requested.count) facts.push(`the ${authorSource} record lists ${p.author_count} ${p.author_count === 1 ? "author" : "authors"}`);
      if (requested.first) facts.push(`the first listed author is ${p.authors[0]} (${authorSource})`);
      if (requested.last) facts.push(`the last listed author is ${p.authors.at(-1)} (${authorSource}; list position only, not corresponding or senior status)`);
      if (requested.authors) facts.push(`the listed authors are ${p.authors.join("; ")} (${authorSource})`);
    }
    if (requested.venue) {
      if (!p.venue) return unavailable(question, reads, "No publication venue is present in the exact record.");
      facts.push(venueFact);
    }
    if (requested.publisher) facts.push(`Crossref records the publisher as ${p.publisher}`);
    if (requested.type) facts.push(`Crossref records the publication type as ${p.type}`);
    facts.push(...metricFields.map(metricFact));
    return envelope(question, { answer: `For DOI ${doi}, ${facts.join("; ")}.`,
      brief: venueConflict ? "The indexes disagree on the venue; their separate records appear above." :
        dateConflict ? conflictDateBrief(p, requested, cr, oa, dateBrief) : metadataBrief(p, requested),
      title: p.title, doi, authors: p.authors, metadata: p, bibliographic_records, primary_bibliographic_source: primary,
      requested_fields: Object.keys(requested).filter(k => requested[k]), metadata_field_sources,
      sources, verification, uncertainty: [...warnings,...metricFields.map(field => metric_scopes[field])],
      ...(metricFields.length ? {metric_scopes:Object.fromEntries(metricFields.map(field => [field,metric_scopes[field]]))} : {}),
      status: "bibliographic_fields"
    }, reads, [cr ? "Crossref bibliographic metadata; its Metadata License permits caching and incorporation." : "", oa ? "OpenAlex metadata: CC0 1.0." : ""]);
  }
  let answer, brief;
  if (requested.count) {
    if (p.author_count == null) return unavailable(question, reads, "No author list is present; absence is not a verified count of zero.");
    if (primary === "OpenAlex" && !oa.authors_complete) return unavailable(question, reads, "OpenAlex may truncate this author list; its length is not a verified total.");
    answer = `The ${authorSource} record lists ${p.author_count} authors for "${p.title}" (DOI ${doi}).`;
    brief = `The record lists ${p.author_count} authors.`;
  } else if (requested.first) {
    if (!p.authors.length) return unavailable(question, reads, "The exact DOI record has no listed author.");
    answer = `The first listed author is ${p.authors[0]} in the ${authorSource} record for "${p.title}" (DOI ${doi}).`;
    brief = `The first listed author is ${p.authors[0]}.`;
  } else if (requested.last) {
    answer = `The last listed author is ${p.authors.at(-1)} in the ${authorSource} record for "${p.title}" (DOI ${doi}); this is list position, not corresponding-author or senior-author status.`;
    brief = `The last listed author is ${p.authors.at(-1)}.`;
  } else if (requested.authors) {
    if (!p.authors.length) return unavailable(question, reads, "The exact DOI record has no listed authors.");
    answer = `The ${authorSource} record lists the authors of "${p.title}" as ${p.authors.join("; ")} (DOI ${doi}).`;
    brief = `The listed authors are ${p.authors.join("; ")}.`;
  } else if (requested.year) {
    if (!p.year) return unavailable(question, reads, "No publication year is present in the exact record.");
    answer = `The record gives ${p.year} as the publication year of "${p.title}" (DOI ${doi}).`;
    brief = `The recorded publication year is ${p.year}.`;
  } else if (requested.date) {
    if (!p.publication_date) return unavailable(question, reads, "No publication date is present in the exact record.");
    answer = `For "${p.title}" (DOI ${doi}), ${dateFact}.`;
    brief = dateBrief;
  } else if (requested.venue) {
    if (!p.venue) return unavailable(question, reads, "No publication venue is present in the exact record.");
    answer = `For "${p.title}" (DOI ${doi}), ${venueFact}.`;
    brief = venueConflict ? "The indexes disagree on the venue; their separate records appear above." : `The publication venue is ${p.venue}.`;
  } else if (requested.publisher || requested.type || metricFields.length) {
    const field = metricFields[0] || (requested.publisher ? "publisher" : "type");
    const fact = metricFields.length ? metricFact(field) : `Crossref records the ${field === "type" ? "publication type" : "publisher"} as ${p[field]}`;
    answer = `For "${p.title}" (DOI ${doi}), ${fact}.`;
    brief = `${fact}.`;
  } else if (requested.title) {
    answer = `The paper title is "${p.title}" (DOI ${doi}).`;
    brief = `The paper title is "${p.title}".`;
    if ([...brief].length > 80) {
      const allowance = 80 - [...'The title starts "".'].length;
      let prefix = p.title.split(":")[0];
      if ([...prefix].length > allowance) prefix = [...prefix].slice(0, allowance).join("").replace(/\s+\S*$/, "");
      brief = `The title starts "${prefix}".`;
    }
  } else {
    // A DOI identifies a work, not a request to answer only bibliographic fields.
    // Read explicitly licensed article text rather than invent findings from its title.
    // Both exact bibliographic records are already fetched. Their actual NLM
    // location can resolve the primary article without a second search through
    // the intermittently unavailable Europe PMC service. Primary text, identity,
    // authors, publication year and licence are still read and verified live.
    const direct = cr && oa && verification.doi_agrees && verification.title_agrees && verification.year_agrees ?
      await openAlexPrimaryArticle(doi, p, rawOpenAlex, oaURL, reads, {read, text, doiKey, key}) : null;
    const article = direct || await exactArticle(doi, p, reads);
    if (article) return envelope(question, {
      answer: `"${p.title}"${p.year ? ` (${p.year})` : ""} reports: ${article.quote}`,
      brief: briefFrom(article.quote, p.title, null, question), title: p.title, doi,
      sources: unique([...sources, article.url, article.study.primary_url]), studies: [article.study], verification,
      status: "source_excerpt",
      uncertainty: [...warnings, "This is the identified article's own abstract, not an independent replication or a generalized causal verdict."]
    }, reads, [cr ? "Crossref bibliographic metadata; its Metadata License permits caching and incorporation." : "",
      oa ? "OpenAlex metadata: CC0 1.0." : "", article.attribution]);
    return envelope(question, { answer: "No licensed abstract could be verified for this DOI. Bibliographic metadata alone does not answer the research question.",
      brief: "The paper must be read to answer this question.", title: p.title, doi, sources,
      status: "insufficient_evidence", verification, uncertainty: warnings }, reads,
      ["Crossref bibliographic metadata; its Metadata License permits caching and incorporation.", "OpenAlex metadata: CC0 1.0."]);
  }
  if ([...brief].length > 80) brief = "The full requested bibliographic value appears in the answer.";
  return envelope(question, { answer, brief, title: p.title, doi, authors: p.authors, metadata: p,
    requested_fields: Object.keys(requested).filter(k => requested[k]), metadata_field_sources,
    bibliographic_records, primary_bibliographic_source: primary,
    ...(metricFields.length ? {metric_scopes:Object.fromEntries(metricFields.map(field => [field,metric_scopes[field]]))} : {}),
    page_url: `https://doi.org/${doi}`, sources, verification, uncertainty: [...warnings,...metricFields.map(field => metric_scopes[field])] }, reads,
    [cr ? "Crossref bibliographic metadata; its Metadata License permits caching and incorporation. No Crossref abstract is reproduced." : "",
      oa ? "OpenAlex metadata: CC0 1.0." : ""]);
}

function conflictDateBrief(p, requested, cr, oa, fallback) {
  const dates = `dates are ${cr.publication_date} (Crossref) and ${oa.publication_date} (OpenAlex)`;
  const author = requested.authors ? `${p.authors.join("; ")} ${p.authors.length === 1 ? "is" : "are"} listed` :
    requested.first ? `${p.authors[0]} is first` : requested.last ? `${p.authors.at(-1)} is last` : requested.count ? `The record lists ${p.author_count} ${p.author_count === 1 ? "author" : "authors"}` : "";
  const sentence = author ? `${author}; ${dates}.` : `The ${dates}.`;
  // Fall back honestly when all full values cannot fit; envelope reports omissions.
  return !requested.title && !requested.venue && !(requested.authors && requested.first) &&
    [...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256 ? sentence : fallback;
}

function compactMetadataBrief(p, requested) {
  // Full source values only. Spend the bounded brief on facts rather than boilerplate;
  // never abbreviate an author, venue or title to pretend a compound request fits.
  if (requested.crossref_citations && requested.openalex_citations &&
      Object.values(requested).filter(Boolean).length === 2) {
    // Keep the index labels and both exact counts; shared noun avoids dropping
    // all values merely because repeated "reports indexed citations" is long.
    const sentence = `Crossref indexes ${p.crossref_citations} citations and OpenAlex indexes ${p.openalex_citations}.`;
    if ([...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256) return sentence;
  }
  const date = requested.date ? `publication date ${p.publication_date}` :
    requested.year ? `publication year ${p.year}` : "";
  const authors = requested.authors ? p.authors.join("; ") : null;
  const lead = requested.title ? `"${p.title}"` : "The record";
  const metrics = [requested.crossref_citations ? `Crossref reports ${p.crossref_citations} indexed citations` : "",
    requested.openalex_citations ? `OpenAlex reports ${p.openalex_citations} indexed citations` : "",
    requested.crossref_references ? `Crossref reports ${p.crossref_references} references` : ""].filter(Boolean);
  if (metrics.length && !requested.title && !requested.authors && !requested.count && !requested.date && !requested.year && !requested.venue && !requested.publisher && !requested.type) {
    if (requested.first) metrics.push(`${p.authors[0]} is first author`);
    if (requested.last) metrics.push(`${p.authors.at(-1)} is last author`);
    const sentence = metrics.join("; ") + ".";
    if ([...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256) return sentence;
  }
  if (requested.publisher && requested.type && Object.values(requested).filter(Boolean).length === 2) {
    const sentence = `Crossref records ${p.type} from ${p.publisher}.`;
    if ([...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256) return sentence;
  }
  let predicate;
  const authorUnit = p.author_count === 1 ? "author" : "authors";
  if (requested.authors) predicate = requested.count ? `lists ${p.author_count} ${authorUnit}: ${authors}` : `lists ${authors} as ${authorUnit}`;
  else if (requested.first) predicate = `lists ${p.authors[0]} first${requested.count ? ` among ${p.author_count} ${authorUnit}` : ""}`;
  else if (requested.last) predicate = `lists ${p.authors.at(-1)} last${requested.count ? ` among ${p.author_count} ${authorUnit}` : ""}`;
  else if (requested.count) predicate = `lists ${p.author_count} ${authorUnit}`;
  else if (requested.venue) predicate = `gives the venue as ${p.venue}`;
  else if (date) predicate = `has ${date}`;
  else return null;
  const clauses = [predicate];
  if (requested.authors && requested.first) clauses.push(`lists ${p.authors[0]} first`);
  if (requested.last && (requested.authors || requested.first)) clauses.push(`lists ${p.authors.at(-1)} last`);
  if (requested.venue && (requested.authors || requested.first || requested.last || requested.count)) clauses.push(`gives the venue as ${p.venue}`);
  if (date && (requested.authors || requested.first || requested.last || requested.count || requested.venue)) clauses.push(`has ${date}`);
  const sentence = `${lead} ${clauses.join(" and ")}.`;
  return [...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256 ? sentence : null;
}

function metadataBrief(p, requested) {
  const candidates = [];
  const compact = compactMetadataBrief(p, requested);
  if (compact) candidates.push(compact);
  if (requested.count && requested.first && !requested.authors && !requested.title && !requested.date && !requested.venue)
    candidates.push(`The${requested.year ? ` ${p.year}` : ""} record lists ${p.author_count} authors, with ${p.authors[0]} first.`);
  const authorOnly = requested.authors && !requested.title && !requested.first && !requested.last && !requested.date && !requested.venue;
  if (authorOnly) {
    const lead = requested.count ? `The record's ${p.author_count} authors` : "The listed authors";
    candidates.push(`${lead}${requested.year ? ` in ${p.year}` : ""} are ${p.authors.join("; ")}.`);
    if (requested.year && !requested.count) candidates.push(`The ${p.year} authors are ${p.authors.join("; ")}.`);
    if (requested.year && requested.count) candidates.push(`The ${p.author_count} authors in ${p.year} are ${p.authors.join("; ")}.`);
  }
  const parts = [];
  if (requested.count) parts.push(`${p.author_count} listed authors`);
  if (requested.first) parts.push(`${p.authors[0]} listed first`);
  if (requested.last) parts.push(`${p.authors.at(-1)} listed last`);
  if (requested.date) parts.push(`publication date ${p.publication_date}`);
  else if (requested.year) parts.push(`publication year ${p.year}`);
  if (requested.title) parts.push(`title "${p.title}"`);
  if (requested.authors) parts.push(`authors ${p.authors.join("; ")}`);
  if (requested.venue) parts.push(`venue ${p.venue}`);
  if (requested.publisher) parts.push(`publisher ${p.publisher}`);
  if (requested.type) parts.push(`publication type ${p.type}`);
  if (requested.crossref_citations) parts.push(`Crossref indexed citations ${p.crossref_citations}`);
  if (requested.openalex_citations) parts.push(`OpenAlex indexed citations ${p.openalex_citations}`);
  if (requested.crossref_references) parts.push(`Crossref reference count ${p.crossref_references}`);
  candidates.push(`The record gives ${parts.join("; ")}.`);
  // Candidates remain plain sentences. Any omitted requested value is surfaced
  // by envelope's brief_missing_fields rather than hidden by numeric completeness.
  if (requested.count && requested.first) candidates.push(`The record lists ${p.author_count} authors, with ${p.authors[0]} first.`);
  if (requested.date) candidates.push(`The recorded publication date is ${p.publication_date}.`);
  if (requested.year) candidates.push(`The recorded publication year is ${p.year}.`);
  if (requested.count) candidates.push(`The record lists ${p.author_count} authors.`);
  if (requested.first) candidates.push(`The first listed author is ${p.authors[0]}.`);
  if (requested.last) candidates.push(`The last listed author is ${p.authors.at(-1)}.`);
  return candidates.find(s => [...s].length <= 80 && new TextEncoder().encode(s).length <= 256) ||
    "The requested bibliographic fields appear in the answer.";
}

// Resolve a quoted title from live bibliographic search, not a hand-built title/DOI
// table. Multiple exact matches remain separate records; nearest matches are never
// silently substituted for an identified paper.
async function titleMetadata(question) {
  const quoted = [...question.matchAll(/["“]([^"”]{8,300})["”]/g)].map(m => text(m[1]));
  if (quoted.length !== 1) return null;
  const title = quoted[0], fieldQuestion = question.replace(/["“][^"”]+["”]/g, "the identified paper");
  const requested = requestedMetadata(fieldQuestion, "");
  if (!Object.values(requested).some(Boolean)) return null;
  const papersOnly = /\b(?:papers?|articles?)\b/i.test(question.replace(/["“][^"”]+["”]/g," "));
  const paperTypes = ["journal-article","proceedings-article","posted-content"];
  const searchLimit = papersOnly ? 20 : 5;
  const reads = [], searchURL = `${CR}?query.title=${encodeURIComponent(title)}&rows=${searchLimit}`;
  let result;
  try { result = await read(searchURL, reads, 300000); }
  catch (_) { return unavailable(question, reads, "Exact-title bibliographic search is unavailable."); }
  const matches = (result.message?.items || []).filter(w => key(w.title?.[0]) === key(title) && w.DOI && (!papersOnly || paperTypes.includes(w.type)));
  let identities = matches.map(crRecord), discoveryIndex = "Crossref";
  let dois = unique(identities.map(w => w.doi));
  const discoverySources = [searchURL];
  if (!dois.length && Date.now() >= oaRetryAt) {
    // Independently indexed discovery can recover an exact work that a bounded
    // Crossref relevance search missed. Exact normalized identity is still required.
    const alternateURL = `${OA}?search=${encodeURIComponent(title)}&per-page=5`;
    try {
      const alternate = await read(alternateURL, reads, 300000);
      discoverySources.push(alternateURL);
      identities = (alternate.results || []).filter(w => key(w.title) === key(title) && w.doi).map(oaRecord);
      dois = unique(identities.map(w => w.doi));
      discoveryIndex = "OpenAlex";
    } catch (_) {}
  }
  if (!dois.length) return unavailable(question, reads, "No exact title match was retrieved; nearest matches were rejected.");
  if (dois.length > 3) return envelope(question, {
    answer: `The bounded ${discoveryIndex} search retrieved multiple works named "${title}" with different DOI records: ${identities.map(p => {
      return `DOI ${p.doi}${p.publication_date ? ` (recorded date ${p.publication_date})` : ""}`;
    }).join("; ")}. The title alone does not identify which work is requested; supply a DOI.`,
    brief: "The title is ambiguous; specify its DOI.", sources:discoverySources,
    title_resolution: { queried_title:title, exact_match_dois:dois, ambiguous:true,
      discovery_index:discoveryIndex, scope:`At most ${searchLimit} live Crossref records and five fallback OpenAlex records; not an exhaustive catalogue.`, papers_only:papersOnly },
    status:"ambiguous_title",
    uncertainty:["No unique bibliographic work has been inferred from colliding titles."]
  }, reads, [discoveryIndex === "Crossref" ? "Crossref individual bibliographic metadata; its Metadata License permits caching and incorporation." : "OpenAlex metadata: CC0 1.0."]);
  const records = [];
  for (const doi of dois) {
    const record = await metadataAnswer(`${fieldQuestion} For DOI ${doi}.`, doi);
    // A search result and its resolved DOI record must retain identical titles.
    if (key(record.title) !== key(title)) return unavailable(question, reads,
      "The exact DOI record disagrees with the searched title; no substitute was returned.");
    if (papersOnly && !paperTypes.includes(record.metadata?.type)) return unavailable(question, [...reads,...record.source_reads],
      "The exact title resolves to a non-paper record; no book chapter or reference entry was substituted.");
    records.push(record);
  }
  const projected = r => Object.fromEntries(Object.entries(requested).filter(([,wanted]) => wanted).map(([field]) =>
    [field, field === "count" ? r.metadata.author_count : field === "first" ? r.metadata.authors[0] : field === "last" ? r.metadata.authors.at(-1) :
      field === "date" ? r.metadata.publication_date : r.metadata[field]]));
  const requested_fields_agree = records.every(r => JSON.stringify(projected(r)) === JSON.stringify(projected(records[0])));
  // Keep distinct DOI records and all source-specific disagreement flags visible,
  // even where the requested field happens to agree across a bounded search.
  let brief = records.length === 1 || requested_fields_agree ? records[0].brief :
    "The retrieved exact-title records disagree; specify a DOI.";
  const answer = records.length === 1 ? records[0].answer : records.map(r => r.answer).join(" ");
  return envelope(question, { answer, brief, title: records[0].title,
    ...(records.length === 1 ? { doi: records[0].doi, metadata: records[0].metadata,
       bibliographic_records: records[0].bibliographic_records, verification: records[0].verification,
       metadata_field_sources:records[0].metadata_field_sources, primary_bibliographic_source:records[0].primary_bibliographic_source,
       ...(records[0].metric_scopes ? {metric_scopes:records[0].metric_scopes} : {}) } :
      { records, verification: records.map(r => ({ doi:r.doi, ...r.verification })) }),
    title_resolution: { queried_title:title, search_url:searchURL, exact_match_dois:dois,
      ambiguous:dois.length > 1, requested_fields_agree, papers_only:papersOnly,
      scope:`At most ${searchLimit} live Crossref records and five fallback OpenAlex records; not an exhaustive catalogue.` },
    requested_fields:Object.keys(requested).filter(k => requested[k]),
    sources: unique([...discoverySources, ...records.flatMap(r => r.sources)]),
    uncertainty: unique([...records.flatMap(r => r.uncertainty || []),
      ...(dois.length > 1 ? ["Multiple exact-title DOI records were retrieved; each is identified separately."] : [])]),
    status: "exact_title_bibliographic_fields"
  }, [...reads, ...records.flatMap(r => r.source_reads)], records.map(r => r.attribution));
}

function topicFrom(q) {
  return q.replace(/[?.!]+$/, "").replace(/^(?:(?:can|could) you\s+)?(?:please\s+)?(?:what (?:is|are|was)|who (?:is|was)|who|when (?:was|did)|why (?:is|does)|how (?:does|do)|explain|define|describe|tell me about)\s+/i, "")
    .replace(/^(?:the|a|an)\s+/i, "").trim();
}
function overlap(title, topic) {
  const want = words(topic), have = new Set(words(title));
  return want.length ? want.filter(w => have.has(w)).length / want.length : key(title) === key(topic) ? 1 : 0;
}
function briefFrom(answer, title, description, question) {
  const topicalQuestion = question.replace(/\b10\.\d{4,9}\/[^\s]+/gi, " ");
  const short = text(answer).split(/(?<=[.!?])\s+(?=[A-Z])/).find(s => [...s].length <= 80 && overlap(s, topicalQuestion) > 0 &&
    !/\b(?:doi|registered|protocol|registration|funding)\b/i.test(s));
  if (short) return short;
  // Some source titles themselves state a complete, bounded proposition.
  // Preserve qualifiers such as "associated"; do not turn them into "causes".
  const statedTitle = text(title).replace(/[.!?]+$/, "");
  if (/\bis\b/i.test(statedTitle) && [...statedTitle].length < 80) return statedTitle + ".";
  if (/^who\b/i.test(question)) {
    const named = text(answer).match(/\b([A-Z][\p{L}'’-]+(?: [A-Z][\p{L}'’-]+){1,4}) was the first\b/u);
    if (named) {
      const sentence = `The source names ${named[1]}.`;
      if ([...sentence].length <= 80) return sentence;
    }
  }
  if (description && /^(?:what (?:is|are)|define|describe|explain)\b/i.test(question)) {
    const d = text(description), lower = d[0].toLowerCase() + d.slice(1);
    const sourceDefinition = text(answer).toLowerCase().startsWith(title.toLowerCase() + " is a ") || text(answer).toLowerCase().startsWith(title.toLowerCase() + " is an ");
    const sentence = sourceDefinition ? `${title} is ${/^(?:a |an |the )/i.test(d) ? "" : /^[aeiou]/i.test(d) ? "an " : "a "}${lower}.` : `${title} concerns ${lower}.`;
    if ([...sentence].length <= 80) return sentence;
  }
  const sentence = `The cited page covers ${title}.`;
  return [...sentence].length <= 80 ? sentence : "The full source-grounded answer appears above.";
}
function relevantExcerpt(raw, question) {
  const t = text(raw), parts = t.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(Boolean);
  const relation = /\bdiscover/i.test(question) ? /\b(?:discover|first|named)/i :
    /\binvent/i.test(question) ? /\b(?:invent|develop|first)/i :
    /^when\b/i.test(question) ? /\b(?:1[0-9]{3}|20[0-9]{2})\b/ : null;
  if (!relation) return wholeSentences(t, 1600, 3);
  const scored = parts.map((s, i) => ({ s, i, rank: (relation.test(s) ? 4 : 0) + overlap(s, question) }));
  scored.sort((a, b) => b.rank - a.rank || a.i - b.i);
  const keep = scored.filter(s => relation.test(s.s) && s.s.length <= 1600).slice(0, 2).sort((a, b) => a.i - b.i);
  return keep.length ? keep.map(s => s.s).join(" ") : "";
}
async function encyclopedia(question, reads) {
  const structured = await structuredRelation(question, {read, envelope});
  if (structured) return structured;
  const related = await encyclopedicRelation(question, {read, envelope});
  if (related) return related;
  const topic = topicFrom(question);
  let d = null, api = null;
  const discovery = topic.match(/^discovered\s+(.+)/i);
  const lookup = discovery ? `Discovery of ${discovery[1]}` : topic;
  if (lookup.length <= 80 && !/^(?:invented|published|did|does|do)\b/i.test(lookup)) {
    try { api = WIKI + encodeURIComponent(lookup.replace(/ /g, "_")); d = await read(api, reads); } catch (_) { d = null; }
  }
  if (!d?.extract || d.type === "disambiguation") {
    let hits;
    try { hits = await read(`${SEARCH}?q=${encodeURIComponent(question)}&limit=3`, reads); } catch (_) { hits = null; }
    const candidates = (hits?.pages || []).filter(p => p.key && overlap(p.title, topic) >= 0.5);
    candidates.sort((a, b) => overlap(b.title, topic) - overlap(a.title, topic));
    for (const p of candidates.slice(0, 2)) {
      try {
        api = WIKI + encodeURIComponent(p.key); d = await read(api, reads);
        if (d.extract && d.type !== "disambiguation" && relevantExcerpt(d.extract, question)) break;
      } catch (_) { d = null; }
    }
  }
  if (!d?.extract || d.type === "disambiguation") return null;
  // Return intact source context. Definitions are not rewritten into research findings.
  const answer = relevantExcerpt(d.extract, question);
  if (!answer) return null;
  const page = d.content_urls?.desktop?.page;
  if (!page) return null;
  return envelope(question, { topic, title: text(d.title), answer,
    brief: briefFrom(answer, text(d.title), d.description, question), page_url: page, sources: [page],
    source_api: api, source_revision: d.revision || null, source_timestamp: d.timestamp || null,
    uncertainty: ["An encyclopedic excerpt, not a systematic review; independent confirmation is not asserted."] }, reads,
    [`English Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), page ${page}; plain-text excerpt with markup/whitespace normalized.`]);
}

export function conclusion(raw) {
  const source = String(raw || "");
  const headings = [...source.matchAll(/<(?:h[1-6]|(?:jats:)?title)[^>]*>\s*(?:conclusions?(?: and relevance)?|interpretation|significance)\s*<\/(?:h[1-6]|(?:jats:)?title)>/gi)];
  let tail = headings.length ? source.slice(headings.at(-1).index + headings.at(-1)[0].length) : source;
  // A following structured section is not part of the conclusion, even if its
  // heading is an unfamiliar registration label.
  if (headings.length) tail = tail.split(/<(?:h[1-6]|(?:jats:)?title)\b[^>]*>/i)[0];
  const t = text(tail), re = /(?:^|[.!?)]\s+)(?:conclusions?(?: and relevance)?|interpretation)\s*[:.]?\s+/gi;
  const matches = [...t.matchAll(re)];
  // Unstructured CC BY abstracts are quoted intact; no section is invented.
  if (!headings.length && !matches.length) return t.length <= 1600 ? t : "";
  const rest = (matches.length ? t.slice(matches.at(-1).index + matches.at(-1)[0].length) : t)
    .replace(/\b(?:funding|keywords?|trial registration|systematic review registration|conflicts? of interest|the protocol for this study was registered)\b[\s\S]*$/i, "").trim();
  return wholeSentences(rest, 1600, 3);
}

async function exactArticle(doi, metadata, reads) {
  return exactPrimaryArticle(doi, metadata, reads, {read, text, doiKey, key});
}

async function findings(question, reads) {
  const terms = unique(words(question)).slice(0, 6);
  if (terms.length < 2) return null;
  const license = ' AND LICENSE:"cc by"';
  const plans = [terms.slice(0, 2).map(w => `TITLE:"${w}"`).join(" AND ") + " AND (" + terms.join(" AND ") + ")" + license,
    terms.map(w => `"${w}"`).join(" AND ") + license];
  let selected = [];
  for (const plan of unique(plans)) {
    let response;
    try { response = await read(`${EPMC}?query=${encodeURIComponent(plan)}&format=json&pageSize=12&resultType=core&sort=${encodeURIComponent(/\b(?:recent|latest|newest)\b/i.test(question) ? "FIRST_PDATE_D desc" : "CITED desc")}`, reads); } catch (_) { continue; }
    selected = (response.resultList?.result || []).filter(w =>
      /^cc[- ]by$/i.test(String(w.license || "").trim()) && w.doi && overlap(w.title, terms.join(" ")) >= 0.5)
      .map(w => ({ w, quote: conclusion(w.abstractText), review: /\b(?:systematic review|meta[- ]?analysis)\b/i.test(w.title) ||
        (w.pubTypeList?.pubType || []).some(p => /systematic review|meta.analysis/i.test(p)) })).filter(w => w.quote);
    // Relevance before citation popularity; do not turn observational findings into causal verdicts.
    selected.sort((a, b) => Number(b.review) - Number(a.review) || overlap(b.w.title, question) - overlap(a.w.title, question) || Number(b.w.citedByCount || 0) - Number(a.w.citedByCount || 0));
    if (selected.length) break;
  }
  selected = selected.filter((x, i, xs) => xs.findIndex(y => doiKey(y.w.doi) === doiKey(x.w.doi)) === i).slice(0, 2);
  if (!selected.length) return null;
  const sources = [], quoted = [], verification = [];
  for (const { w, quote } of selected) {
    const doi = doiKey(w.doi), paperURL = `https://doi.org/${doi}`;
    let checked;
    try {
      const p = crRecord((await read(`${CR}/${encodeURIComponent(doi)}`, reads)).message);
      checked = { doi, title_agrees: key(w.title) === key(p.title), doi_agrees: doi === p.doi,
        year_agrees: Number(w.pubYear) === p.year, scope: "Bibliographic metadata only; not independent validation of the quoted findings." };
      // Conflicting identities are excluded rather than presented as checked evidence.
      if (!checked.title_agrees || !checked.doi_agrees) continue;
    } catch (_) { checked = { doi, status: "second_bibliographic_source_unavailable" }; }
    verification.push(checked);
    sources.push(paperURL);
    quoted.push({ title: text(w.title), authors: text(w.authorString), year: w.pubYear ? Number(w.pubYear) : null, doi,
      conclusion: quote, excerpt_kind: /conclusions?|interpretation|significance/i.test(w.abstractText || "") ? "labelled_abstract_section" : "whole_unstructured_abstract",
      licence: w.license, url: paperURL });
  }
  if (!quoted.length) return null;
  const answer = quoted.map(p => `"${p.title}"${p.year ? ` (${p.year})` : ""} reports: ${p.conclusion}`).join(" ");
  return envelope(question, { topic: topicFrom(question), answer,
    brief: briefFrom(quoted[0].conclusion, quoted[0].title, null, question), sources, studies: quoted, verification,
    uncertainty: ["These are retrieved article conclusions, not a systematic review or a generalized yes/no verdict.",
      ...(quoted.length < 2 ? ["No second qualifying article was retrieved by this bounded search."] : [])] }, reads,
    quoted.map(p => `Abstract excerpt from "${p.title}", ${p.authors || "authors available at the article URL"}, ${p.url}, via Europe PMC; article licence reported as ${p.licence} (CC BY; exact version is not assumed). Markup/whitespace normalized; quoted section selected, not rewritten.`));
}

// Broad bibliographic discovery is an explicit request type, not a substitute for
// scientific conclusions. The index's titles/creators/dates are projected intact.
export function discoveryPlan(question) {
  if (!/^(?:please\s+)?(?:find|search(?: for)?|list|locate|suggest)\b/i.test(question) ||
      !/\b(?:papers?|articles?|research|studies|publications?|literature)\b/i.test(question)) return null;
  const recent = /\b(?:recent|latest|newest)\b/i.test(question);
  const cited = /\b(?:highly cited|most cited)\b/i.test(question);
  if (recent && cited) throw invalidRequest("Specify either publication-date or citation-count ordering, not both.");
  const today = new Date().toISOString().slice(0, 10);
  const { topic: datedTopic, fromYear, toYear, untilDate, constraints: dateConstraints } = discoveryDates(question, today);
  const journal = /\bjournal (?:articles?|papers?)\b/i.test(question);
  const conference = /\b(?:conference|proceedings)\s+(?:articles?|papers?|publications?)\b/i.test(question);
  if (journal && conference) throw invalidRequest("Specify either journal or conference papers for this bounded search.");
  const papersOnly = /\b(?:papers?|articles?|studies)\b/i.test(question);
  const openAccess = /\bopen[- ]access\b/i.test(question);
  const numbers = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  const countMatch = question.match(/\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:recent|latest|newest|highly cited|most cited|open[- ]access|journal|conference|proceedings|research)\s+)*(?:papers?|articles?|studies|publications?|works?)\b/i);
  const requestedCount = countMatch ? numbers[countMatch[1].toLowerCase()] ?? Number(countMatch[1]) : 2;
  if (!Number.isSafeInteger(requestedCount) || requestedCount < 1) throw invalidRequest("The requested paper count must be a positive safe integer.");
  // Access verification rejects many otherwise relevant closed records; spend the
  // existing eight-check ceiling on OA requests instead of exhausting it at four.
  const count = Math.min(5,requestedCount), checkLimit = openAccess ? 8 : Math.min(8,Math.max(4,count * 2));
  const topic = text(datedTopic.replace(/^(?:please\s+)?(?:find|search(?: for)?|list|locate|suggest)\s+/i, "")
    .replace(countMatch ? countMatch[0] : /$^/, " ")
    .replace(/\b(?:recent|latest|newest|highly cited|most cited|open[- ]access|journal|conference|proceedings|research|papers?|articles?|studies|publications?|literature)\b/gi, " ")
    .replace(/\s+/g, " ").trim().replace(/^(?:on|about|in|for)\s+/i, "").replace(/[?.!]+$/, ""));
  // A single discipline/subject (e.g. superconductivity) is a valid topic.
  // Identity, title relevance, type/date and access gates still apply to results.
  if (words(topic).length < 1 || topic.length > 160) throw invalidRequest("Supply a scholarly topic containing at least one significant word.");
  return { topic, recent, cited, fromYear, toYear, untilDate, dateConstraints, journal, conference, papersOnly, openAccess, today,
    requestedCount, count, checkLimit };
}

async function bibliographicDiscovery(question, plan, crossrefFallbackReads = null) {
  if (plan.openAccess && !crossrefFallbackReads) return openAccessDiscovery(question, plan);
  const reads = [...(crossrefFallbackReads || [])], filters = [`until-pub-date:${plan.untilDate}`];
  if (plan.fromYear) filters.push(`from-pub-date:${plan.fromYear}-01-01`);
  // Generic paper requests retain conference/preprint coverage. Only an explicit
  // journal/conference request sets an index type filter; book chapters are still
  // rejected locally for paper requests, rather than mislabeled as papers.
  if (plan.journal) filters.push("type:journal-article");
  if (plan.conference) filters.push("type:proceedings-article");
  const sort = plan.recent ? "published" : plan.cited ? "is-referenced-by-count" : "relevance";
  // Crossref's free-text query is not a Boolean AND. Global newest/citation sort
  // can bury relevant papers under records matching only one word. Retrieve a
  // bounded title-relevance set first; requested ordering applies to that set.
  const query = new URLSearchParams({ "query.title":plan.topic, rows:"20", filter:filters.join(","), sort:"relevance", order:"desc" });
  const searchURL = `${CR}?${query}`, result = await read(searchURL, reads, 60000);
  const candidateSources = [searchURL], metadataSources = new Map();
  const seen = new Set();
  const eligible = w => {
    const doi = doiKey(w.DOI), p = crRecord(w);
    if (!doi || !p.title || seen.has(doi) || overlap(p.title,plan.topic) < 0.5 || !p.year || p.year > Number(plan.today.slice(0,4))) return false;
    if (plan.fromYear && p.year < plan.fromYear || plan.toYear && p.year > plan.toYear || plan.journal && w.type !== "journal-article") return false;
    if (plan.conference && w.type !== "proceedings-article") return false;
    if (plan.papersOnly && !["journal-article","proceedings-article","posted-content"].includes(w.type)) return false;
    seen.add(doi); return true;
  };
  const append = (items,url) => items.filter(eligible).map(w => {metadataSources.set(doiKey(w.DOI),url);return w;});
  const candidates = append(result.message?.items || [],searchURL);
  // Broad search may be monopolized by similarly titled book chapters. A small
  // typed fallback extends real paper coverage instead of relabeling those hits.
  const candidateTarget = plan.openAccess ? plan.checkLimit : plan.count;
  if (plan.papersOnly && !plan.journal && !plan.conference && candidates.length < candidateTarget) {
    for (const type of ["journal-article","proceedings-article"]) {
      const alternateQuery = new URLSearchParams(query);
      alternateQuery.set("filter",[...filters,`type:${type}`].join(","));
      const url = `${CR}?${alternateQuery}`;
      try {
        const alternative = await read(url,reads,60000);
        candidateSources.push(url);
        candidates.push(...append(alternative.message?.items || [],url));
      } catch (_) {}
      if (candidates.length >= candidateTarget) break;
    }
  }
  if (plan.recent) candidates.sort((a,b) => (crRecord(b).publication_date || "").localeCompare(crRecord(a).publication_date || ""));
  if (plan.cited) candidates.sort((a,b) => (b["is-referenced-by-count"] ?? -1) - (a["is-referenced-by-count"] ?? -1));
  // An explicit deposited CC licence is only a candidate-selection hint. It
  // cannot satisfy the access-status gate below, and no article text is reused.
  if (plan.openAccess) {
    const licenceHint = w => (w.license || []).some(l => /^https?:\/\/(?:www\.)?creativecommons\.org\/(?:licenses|publicdomain)\//i.test(l.URL || ""));
    candidates.sort((a,b) => Number(licenceHint(b)) - Number(licenceHint(a)));
  }
  const works = [], sources = [...candidateSources], excluded = [];
  for (const w of candidates.slice(0,plan.checkLimit)) {
    const p = crRecord(w), oaURL = `${OA}/https://doi.org/${encodeURIComponent(p.doi)}`;
    let oa = null, raw = null;
    if (Date.now() >= oaRetryAt) {
      try { raw = await read(oaURL, reads, 300000); oa = oaRecord(raw); } catch (_) {}
    }
    if (oa && (oa.doi !== p.doi || key(oa.title) !== key(p.title))) {
      excluded.push({doi:p.doi,reason:"OpenAlex DOI/title identity disagreement",source_api:oaURL}); continue;
    }
    if (plan.openAccess && (!oa || raw.open_access?.is_oa !== true)) {
      excluded.push({doi:p.doi,reason:"Open-access status not verified in the exact OpenAlex record",source_api:oaURL}); continue;
    }
    if (oa) sources.push(oaURL);
    sources.push(`https://doi.org/${p.doi}`);
    works.push({ ...p, type:w.type || null, publisher:text(w.publisher) || null,
      crossref_citation_count:Number.isInteger(w["is-referenced-by-count"]) ? w["is-referenced-by-count"] : null,
      citation_count_scope:"Crossref is-referenced-by-count at source-read time; not total citations across all indexes.",
      metadata_source:metadataSources.get(p.doi), source_url:`https://doi.org/${p.doi}`,
      ...(oa ? { open_access:{ is_oa:raw.open_access?.is_oa ?? null, oa_url:raw.open_access?.oa_url || null, source_api:oaURL },
        bibliographic_records:{ Crossref:p, OpenAlex:oa }, verification:verify(p,oa) } :
        { bibliographic_records:{Crossref:p}, verification:{status:"second_source_unavailable"} }) });
    if (works.length === plan.count) break;
  }
  if (!works.length) return unavailable(question, reads, "No relevant bibliographic works passed the requested filters and identity checks in the bounded search.");
  if (plan.recent) works.sort((a,b) => (b.publication_date || "").localeCompare(a.publication_date || ""));
  if (plan.cited) works.sort((a,b) => (b.crossref_citation_count ?? -1) - (a.crossref_citation_count ?? -1));
  const answer = discoveryEnvelope(question, plan, works, sources, reads, excluded, searchURL, 20 * candidateSources.length);
  answer.search_scope.candidate_source_apis = candidateSources;
  if (crossrefFallbackReads) {
    answer.search_scope.candidate_retrieval = "Crossref title relevance; exact OpenAlex singleton access-status checks after anonymous search was unavailable";
    answer.uncertainty.push("OpenAlex discovery search was unavailable; verified open-access results come from a bounded Crossref candidate search instead.");
  }
  return answer;
}

async function openAccessDiscovery(question, plan) {
  const reads = [], excluded = [], works = [];
  if (plan.conference) return bibliographicDiscovery(question,plan,[]);
  const filters = ["is_oa:true", "type:article", `to_publication_date:${plan.untilDate}`];
  if (plan.fromYear) filters.push(`from_publication_date:${plan.fromYear}-01-01`);
  const query = new URLSearchParams({search:plan.topic,filter:filters.join(","),"per-page":"8"});
  const searchURL = `${OA}?${query}`, sources = [searchURL];
  let result;
  try { result = await read(searchURL, reads, 60000); }
  catch (_) { return bibliographicDiscovery(question, plan, reads); }
  const candidates = (result.results || []).filter(w => doiKey(w.doi) && w.open_access?.is_oa === true && overlap(w.title,plan.topic) >= 0.5);
  // Open access is discovered using an explicit index filter, never inferred from
  // a Crossref publisher link or from an underlying paper's presumed licence.
  for (const raw of candidates.slice(0,plan.checkLimit)) {
    const oa = oaRecord(raw), crURL = `${CR}/${encodeURIComponent(oa.doi)}`;
    let cr;
    try { cr = (await read(crURL, reads, 300000)).message; } catch (_) {
      excluded.push({doi:oa.doi,reason:"Second bibliographic source unavailable",source_api:crURL}); continue;
    }
    const p = crRecord(cr);
    if (p.doi !== oa.doi || key(p.title) !== key(oa.title) || cr.type !== "journal-article" || !p.year ||
        p.year > Number(plan.today.slice(0,4)) || plan.fromYear && p.year < plan.fromYear || plan.toYear && p.year > plan.toYear) {
      excluded.push({doi:oa.doi,reason:"DOI/title, article-type or publication-year check failed",source_api:crURL}); continue;
    }
    sources.push(crURL,`https://doi.org/${p.doi}`);
    works.push({ ...p, type:cr.type, publisher:text(cr.publisher) || null,
      crossref_citation_count:Number.isInteger(cr["is-referenced-by-count"]) ? cr["is-referenced-by-count"] : null,
      citation_count_scope:"Crossref is-referenced-by-count at source-read time; not total citations across all indexes.",
      metadata_source:crURL, source_url:`https://doi.org/${p.doi}`,
      open_access:{is_oa:true,oa_url:raw.open_access.oa_url || null,source_api:searchURL},
      bibliographic_records:{Crossref:p,OpenAlex:oa},verification:verify(p,oa) });
    if (!plan.recent && !plan.cited && works.length >= plan.count) break;
  }
  if (plan.recent) works.sort((a,b) => (b.publication_date || "").localeCompare(a.publication_date || ""));
  if (plan.cited) works.sort((a,b) => (b.crossref_citation_count ?? -1) - (a.crossref_citation_count ?? -1));
  if (!works.length) return unavailable(question, reads, "No open-access journal articles passed exact DOI/title and publication checks in the bounded search.");
  const returned = works.slice(0,plan.count);
  return discoveryEnvelope(question, plan, returned, [searchURL,...returned.flatMap(w => [w.metadata_source,w.source_url])], reads, excluded, searchURL, 8);
}

function discoveryEnvelope(question, plan, works, sources, reads, excluded, searchURL, candidateLimit) {
  const sort = plan.recent ? "published" : plan.cited ? "is-referenced-by-count" : "relevance";
  const answer = works.map(w => `"${w.title}"${w.year ? ` (${w.year})` : ""}, ${w.authors.length ? `listed authors ${w.authors.join("; ")}, ` : ""}` +
    `${w.venue ? `${w.venue}, ` : ""}DOI ${w.doi}${plan.cited && w.crossref_citation_count != null ? `; Crossref citation count ${w.crossref_citation_count}` : ""}` +
    `${plan.openAccess ? "; OpenAlex reports open access" : ""}.`).join(" ");
  const sentence = works.length > 1 ? `Found ${works.length} matching works; first is "${works[0].title}".` : `One matching work is "${works[0].title}".`;
  const briefFits = [...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256;
  return envelope(question, { answer, brief:briefFits ? sentence : `The bounded search retrieved ${works.length} matching DOI ${works.length === 1 ? "record" : "records"}.`,
    brief_limitation:briefFits && works.length === 1 ? null : briefFits ?
      "The bounded brief names only the first retrieved work; the paragraph contains the remaining records." :
      "Full paper identities exceed the bounded brief and appear in the paragraph.",
    status:"bibliographic_discovery", topic:plan.topic, works, sources,
    requested_count:plan.requestedCount, returned_count:works.length, requested_count_fulfilled:works.length>=plan.requestedCount,
    search_scope:{ query:plan.topic, candidate_limit:candidateLimit, returned_limit:plan.count, candidate_crosschecks_limit:plan.checkLimit,
      candidate_retrieval:new URL(searchURL).hostname === "api.openalex.org" ? "OpenAlex relevance with verified open-access filter" : "Crossref title relevance; not Boolean AND", ordering:sort,
      ordering_scope:"Only qualifying records from the bounded candidate/check set; not a global newest/most-cited claim.",
      date_basis:"Crossref issued/publication date; source precision retained",
       from_year:plan.fromYear, to_year:plan.toYear, until_date:plan.untilDate, date_constraints:plan.dateConstraints,
      journal_articles_only:plan.journal || new URL(searchURL).hostname === "api.openalex.org", conference_papers_only:plan.conference,
      papers_only:plan.papersOnly, verified_open_access_only:plan.openAccess,
      exhaustive:false, source_api:searchURL }, excluded_records:excluded,
    uncertainty:["A bounded bibliographic search, not a systematic review or evidence of the papers' conclusions.",
      ...(works.length < plan.requestedCount ? [`Requested ${plan.requestedCount} works; returned ${works.length} verified candidate records. This request is only partially fulfilled.`] : []),
      ...(plan.requestedCount > plan.count ? [`At most ${plan.count} works and ${plan.checkLimit} candidate cross-checks are allowed per request.`] : []),
      ...(works.some(w => w.verification.status) ? ["At least one exact DOI record lacks a second available bibliographic source."] : []),
      ...(works.some(w => Object.entries(w.verification).some(([k,v]) => /agree/.test(k) && v === false)) ?
        ["Bibliographic sources disagree on some fields; both records and flags are retained."] : [])]
  }, reads, ["Crossref individual bibliographic metadata; its Metadata License permits caching and incorporation. No Crossref abstracts reproduced.",
    ...(works.some(w => w.open_access) ? ["OpenAlex bibliographic metadata and access-status fields: CC0 1.0. Open access is an index status, not an underlying-text reuse licence."] : [])]);
}

function suppliedTitleAssertions(question) {
  return [...question.matchAll(/["“]([^"”]{8,300})["”]/g)].filter(m => {
    const prefix = question.slice(0, m.index), suffix = question.slice(m.index + m[0].length);
    // Quoted outcomes are not asserted article titles. An explicit work/title
    // prefix or an immediately attached DOI identifies a title assertion.
    return /\b(?:for|papers?|articles?|works?|studies|study|titled|named|titles?)\s*$/i.test(prefix) ||
      /^\s*\(?\s*(?:DOI\s*:?\s*|https?:\/\/(?:dx\.)?doi\.org\/|10\.\d{4,9}\/)/i.test(suffix) ||
      /^\s*who (?:wrote|authored)\s*$/i.test(prefix);
  });
}
function withoutSuppliedTitles(question, assertions) {
  for (const m of [...assertions].reverse())
    question = question.slice(0, m.index) + "the identified paper" + question.slice(m.index + m[0].length);
  return question;
}
function bindMultipleTitles(question, assertions, mentions) {
  const bindings = new Map();
  for (const title of assertions) {
    const end = title.index + title[0].length;
    const next = mentions.find(m => m.index >= end);
    const previous = mentions.filter(m => m.end <= title.index).at(-1);
    const forward = next && /^[\s([{:,]*(?:doi\s*:?\s*|https?:\/\/(?:dx\.)?doi\.org\/)?$/i.test(question.slice(end, next.index));
    const backward = previous && /^\s*[),;:]?\s*(?:(?:is|was)\s+)?(?:titled|named|title\s*:?)\s*$/i.test(question.slice(previous.end, title.index));
    if (!forward && !backward)
      throw invalidRequest("With multiple DOIs, attach each asserted paper title directly to its DOI; no positional title pairing has been inferred.");
    const doi = forward ? next.doi : previous.doi;
    const values = bindings.get(doi) || [];
    values.push(text(title[1])); bindings.set(doi, values);
  }
  return bindings;
}

// A PubMed identifier is an identity, not encyclopedia search vocabulary. Only
// complete single-article findings requests enter this grammar; extra population,
// comparison, date, title or source constraints are never discarded.
export function pubmedFindingRequest(question) {
  // Canonical PubMed URLs name the same exact MED identity as a PMID marker.
  // Normalize only the complete HTTPS host/path token in a complete supported
  // operation. Query strings, fragments, alternate hosts and extra constraints
  // cannot be swallowed; the original full-request grammar still must match.
  const url = question.match(/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/([1-9]\d{0,8})\/?(?=\s+(?:conclude|find|report)[.!?]*$|[.!?]*$)/i);
  const normalized = url ? question.slice(0, url.index) + 'PMID ' + url[1] + question.slice(url.index + url[0].length) : question;
  const match = normalized.match(/^(?:what\s+(?:does|did)\s+(?:the\s+)?(?:study|paper|article)\s+(?:with|identified\s+by)\s+PMID\s*:?\s*([1-9]\d{0,8})\s+(?:conclude|find|report)|what\s+(?:do|did)\s+(?:the\s+)?authors\s+(?:conclude|find|report)\s+(?:in|for)\s+PMID\s*:?\s*([1-9]\d{0,8}))[.!?]*$/i);
  return match ? {pmid:match[1] || match[2]} : null;
}

async function pubmedFindings(question, plan) {
  const reads = [], url = `${EPMC}?` + new URLSearchParams({
    query:`EXT_ID:${plan.pmid} AND SRC:MED`, format:'json', pageSize:'2', resultType:'core'});
  let data;
  try { data = await read(url, reads, 300000); }
  catch (_) { return unavailable(question, reads, 'The exact PubMed identifier could not be resolved; no encyclopedia substitute was returned.'); }
  const rows = data?.resultList?.result || [];
  const matches = rows.filter(w => w.source === 'MED' && String(w.id) === plan.pmid);
  // Require a complete, unique result rather than selecting the nearest hit or
  // trusting a potentially truncated result set. Missing identifiers are not facts.
  if (data?.hitCount !== 1 || matches.length !== 1 || rows.length !== 1)
    return unavailable(question, reads, 'No unique exact MED record was returned for the PubMed identifier.');
  const row = matches[0], doi = doiKey(row.doi);
  if (!/^10\.\d{4,9}\/\S+$/i.test(doi) || !row.title || !/^PMC\d+$/.test(row.pmcid || ''))
    return unavailable(question, reads, 'The exact PubMed record lacks the DOI, title or primary PMC identity required to verify its findings.');
  let result;
  try { result = await metadataAnswer(`What does the study with DOI ${doi} conclude?`, doi); }
  catch (error) { error.reads = [...reads, ...(error.reads || [])]; throw error; }
  if (key(result.title) !== key(row.title) || result.doi !== doi ||
      (result.studies || []).some(p => !p.primary_version?.startsWith(row.pmcid + '.')))
    return unavailable(question, [...reads, ...result.source_reads], 'The exact PubMed, DOI and primary article identities disagree; no substitute findings were returned.');
  const sources = unique([...result.sources, url]);
  return {...result, question, sources, source_count:sources.length,
    source_reads:[...reads, ...result.source_reads],
    identifier_resolution:{pmid:plan.pmid, pmcid:row.pmcid, doi, title:row.title,
      source_api:url, source:'MED', exact_identifier_verified:true, doi_title_verified:true,
      scope:'Exact public index identity followed by the existing primary permission and intact-excerpt checks; bibliographic corroboration is not independent replication.'},
    request_interpretation:{retrieval_question:`What does the study with DOI ${doi} conclude?`,
      request_operation:'pubmed_primary_findings',
      scope:'A complete single-PMID article-findings request was resolved through an exact MED record. No additional scientific restriction was removed and no finding was generated.'}};
}

async function resolve(question) {
  const pubmed = pubmedFindingRequest(question);
  if (pubmed) return pubmedFindings(question, pubmed);
  if (citationRequest(question.toLowerCase()) && /\b(?:global|all[- ]indexes|all indexes|across all|total across)\b/i.test(question))
    throw invalidRequest("An index citation count cannot establish a global all-index total; request a named index count.");
  const federal = federalPlan(question);
  if (federal) return federalResearch(question, federal, { read, envelope, text, wholeSentences });
  const doiMentions = [...question.matchAll(/\b10\.\d{4,9}\/[^\s"<>]+/gi)].map(m => {
    let d = m[0].replace(/[.,;?!]+$/, "");
    while (d.endsWith(")") && (d.match(/\)/g)?.length || 0) > (d.match(/\(/g)?.length || 0)) d = d.slice(0, -1);
    return {doi:doiKey(d), index:m.index, end:m.index + d.length};
  });
  const dois = unique(doiMentions.map(m => m.doi));
  const titleMatches = suppliedTitleAssertions(question);
  const fieldQuestion = withoutSuppliedTitles(question, titleMatches);
  if (dois.length === 1) {
    const quotedTitles = titleMatches.map(m => text(m[1]));
    // A caller-provided DOI must identify the caller-provided title. The DOI
    // route must not silently override a conflicting paper identity.
    const record = await metadataAnswer(quotedTitles.length ? fieldQuestion : question, dois[0]);
    if (quotedTitles.some(title => key(title) !== key(record.title)))
      return unavailable(question, record.source_reads, "The supplied title and DOI identify different works; no substitute answer was returned.");
    return quotedTitles.length ? { ...record, question, supplied_title_verified: true } : record;
  }
  const titleBindings = dois.length > 1 ? bindMultipleTitles(question, titleMatches, doiMentions) : new Map();
  if (dois.length > 1 && dois.length <= 4 && dois.every(doi => referencePlan(fieldQuestion) || Object.values(requestedMetadata(fieldQuestion, doi)).some(Boolean))) {
    const records = [];
    // Independent exact lookups; never merge or infer article conclusions.
    for (const doi of dois) {
      let perWorkQuestion = fieldQuestion;
      for (const other of dois.filter(d => d !== doi)) {
        const escaped = other.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // Remove the other bound DOI marker with its identifier. An orphan
        // "DOI" must not turn a multi-work count request into an identifier list.
        perWorkQuestion = perWorkQuestion.replace(new RegExp(`\\b(?:doi\\s*:?\\s*)?${escaped}`, "gi"), " ");
      }
      const record = await metadataAnswer(perWorkQuestion, doi);
      const asserted = titleBindings.get(doi) || [];
      if (asserted.some(title => key(title) !== key(record.title)))
        return unavailable(question, [...records.flatMap(r => r.source_reads), ...record.source_reads], "A supplied title and its attached DOI identify different works; no multi-work substitute answer was returned.");
      records.push(asserted.length ? {...record, supplied_title_verified:true, supplied_titles:asserted} : record);
    }
    const countsOnly = !referencePlan(fieldQuestion) && dois.every(doi => {
      let q = fieldQuestion;
      for (const other of dois.filter(d => d !== doi)) q = q.replaceAll(other, " ");
      const requested = requestedMetadata(q, doi);
      return requested.count && Object.values(requested).filter(Boolean).length === 1;
    });
    const countBrief = countsOnly ? `The records list ${records.map(r => r.metadata.author_count).join(" and ")} authors, respectively.` : "";
    return envelope(question, { answer: records.map(r => r.answer).join(" "),
      brief: countBrief && [...countBrief].length <= 80 ? countBrief : "The requested values for each identified DOI appear in the answer.",
      sources: unique(records.flatMap(r => r.sources)), records,
      verification: records.map(r => ({ doi: r.doi, ...r.verification })), status: "multi_doi_bibliographic_fields",
      supplied_title_bindings_verified: titleBindings.size > 0,
      uncertainty: unique(records.flatMap(r => r.uncertainty || []))
    }, records.flatMap(r => r.source_reads), records.map(r => r.attribution));
  }
  if (dois.length > 1) return envelope(question, { answer: "This request requires a separately supported multi-paper synthesis; no comparison of findings has been inferred.",
    brief: "A sourced multi-paper synthesis is required.", sources: [], status: "unsupported_request" }, []);
  const titleAnswer = await titleMetadata(question);
  if (titleAnswer) return titleAnswer;
  const discovery = discoveryPlan(question);
  if (discovery) return bibliographicDiscovery(question, discovery);
  const reads = [];
  const researchShaped = /\b(?:evidence|trials?|meta[- ]?analys[ie]s|studies|efficacy|risk|mortality|affect|improve|reduce|increase|cause|prevent|associated|compared|versus)\b/i.test(question);
  if (researchShaped) {
    const answer = await topicalFindings(question, reads, { read, text, conclusion, envelope, briefFrom });
    if (answer) return answer;
  }
  const answer = await encyclopedia(question, reads);
  if (answer && !researchShaped) return answer;
  if (answer) return { ...answer, status: "background_only",
    uncertainty: [...answer.uncertainty, "No qualifying article conclusion was retrieved; this excerpt supplies background, not evidence for the asked effect."] };
  return unavailable(question, reads, "No relevant source text was retrieved; no answer has been invented.");
}

export async function researchQuery(raw) {
  const question = String(raw).normalize("NFC").replace(/\s+/g, " ").trim();
  // Full question, with case preserved: different outcomes cannot share an answer cache key.
  const cacheKey = "answer:" + question, hit = memo.get(cacheKey);
  if (hit && Date.now() - hit.at < 10000) return hit.value;
  const value = await resolve(question);
  memo.set(cacheKey, { value, at: Date.now() });
  if (memo.size > 128) memo.delete(memo.keys().next().value);
  return value;
}
