import { authenticityAbstention } from "./authenticity-abstention.mjs";
import { transcriptEvidence } from "./transcript-evidence.mjs";
import { signedEvidence } from "./signed-evidence.mjs";
import { DFARS_SNAPSHOTS } from "./dfars-snapshots.mjs";
import { factEvidence } from "./fact-evidence-v3.mjs";
import { contractQualifierMentions } from "./contract-qualifiers.mjs";
import { documentEvidence, DOCUMENT_VERSION, plosSectionTargets } from "./document-evidence.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M3";
var CREDIT = "Answer produced with MiniMax (MiniMax-M3) under a commercial MiniMax plan held by zkasuran.";
var FACTCHECK_SYS = "You are a fact-checking engine. Read the claim and decide whether it is true, judging the claim exactly as stated. Begin with a one word verdict, one of True, False, Partly true or Unverifiable, then a period. Use True or False whenever the claim as stated is clearly right or wrong. Reserve Partly true for a claim that is genuinely half right and half wrong. Use Unverifiable only when it truly cannot be settled. After the verdict give one short sentence, two at most, stating the core fact that settles the claim. State only the facts and figures the claim actually turns on. Do not volunteer extra numbers, names, dates or measurements the claim does not depend on. Do not restate the claim, do not hedge, no preamble, no markdown, no em dashes. Output only the verdict and the settling fact.";
var AIDETECT_SYS = "You are an AI text detection engine. Read the text in the request and assess whether it was written by an AI language model or by a human. Begin with a verdict, one of Likely AI, Likely human or Uncertain, followed by a period. Then name the concrete linguistic signals you relied on in one or two sentences. AI text detection is not reliable, so you must finish with a sentence saying this is a low confidence assessment and not proof. Never claim certainty. No preamble, no markdown, no em dashes.";
var AUTH_SYS = "You are a text authenticity engine. Read the text in the request and assess whether it is authentic human writing or not. Begin with a verdict, one of Likely authentic human writing, Likely not authentic or Uncertain, followed by a period. Then name the concrete linguistic signals you relied on in one or two sentences. Authenticity detection is not reliable, so you must finish with a sentence saying this is a low confidence read and not proof. Never claim certainty. No preamble, no markdown, no em dashes.";
var DOCUMENT_SYS = "You are a document authenticity engine. Read the document or the described document in the request and assess whether it is genuine, forged or altered. Begin with a verdict, one of Likely authentic, Likely forged, Likely altered or Uncertain, followed by a period. Then name the concrete signals you relied on in one or two sentences, for example inconsistent fonts or spacing, mismatched metadata or dates, an altered total or figure, an invalid or missing seal or signature, a template that does not match the issuer or a hash that does not match a published checksum. You are judging described features rather than running a forensic lab, so finish with a short sentence saying this is an assessment of the described features rather than a forensic certification. Judge on the facts given. No preamble, no markdown, no em dashes.";
var PRODUCT_SYS = "You are a product authenticity engine. Read the product, listing or described item in the request and assess whether it is genuine or counterfeit. Begin with a verdict, one of Likely genuine, Likely counterfeit or Uncertain, followed by a period. Then name the concrete signals you relied on in one or two sentences, for example a price far below retail, an unauthorized or unknown seller, a missing or invalid serial number or hologram, packaging or spelling or logo errors, a grey market or parallel import or no proof of purchase or provenance. Judge on the facts given and do not call an item counterfeit without a real signal. No preamble, no markdown, no em dashes.";
var CONTRACT_SYS = "You are a contract obligation audit engine. Read the contract, clause or obligation described in the request and judge whether the obligation is being met. Begin with a verdict, one of Compliant, Non-compliant, Partially compliant or Insufficient information, followed by a period. Then in one or two sentences name the specific obligation and the fact or clause that decides it, for example a deadline met or missed, a payment or deliverable due, a notice or filing requirement, a cap or threshold or a condition that has not been satisfied. Judge on the described terms and facts. Cover exactly what the request asks. No preamble, no markdown, no em dashes.";
function stripThink(s) {
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) return t.slice(i + "</think>".length).trim();
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
function readInput(q, order, preserve = false) {
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return preserve ? v : v.trim();
  }
  return "";
}
__name(readInput, "readInput");
function verdictLabel(text) {
  const first = String(text).split(/[.\n]/)[0].trim();
  return first && first.length <= 60 ? first : null;
}
__name(verdictLabel, "verdictLabel");
async function callMiniMax(env, system, user, maxTokens, temperature) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    // 25s: MiniMax-M3 writes a reasoning block before its answer. Measured at 2.7 to 8.3 seconds
    // on these prompts, so this cap leaves headroom without ever hanging the node.
    signal: AbortSignal.timeout(25e3)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
async function factCheck(env, claim) {
  try {
    return await factEvidence(claim, {
      verify: text => verify(env, text), metadataSentence: cvSentence,
      doi: cvDoi, document: cvFrIdentity, read: cvRead, plain: cvPlain
    });
  } catch (error) {
    const reasoning = "The source check could not be completed; no truth verdict was established.";
    return {intent: "FACT_CHECK_GENERAL", claim, verdict: "Unverified", reasoning,
      sources: [], evidence: [], summary: `Unverified. ${reasoning}`, answer: `Unverified. ${reasoning}`,
      retrieval_error: String(error.message || error).slice(0, 160), as_of: new Date().toISOString()};
  }
}
__name(factCheck, "factCheck");
// Content verification is a bounded source reader, never a model-generated fact.
// Verification of bibliographic fields is distinct from truth of scientific claims.
const CV_VERSION = "public-records-v9-calendar-date-equivalence";
const CV_UA = "FactWire-ContentVerification/1.0 (zkasuran Telegraph Season II; public bibliographic audit)";
const CV_TERMS = "https://www.crossref.org/documentation/retrieve-metadata/rest-api/";
const CV_REUSE = "No sign-up is required to use the REST API, and almost none of the metadata is subject to copyright, and you may use it for any purpose. Some abstracts contained in the metadata may be subject to copyright by publishers or authors.";
const CV_SOURCES = new Map();
let cvNextFetch = 0;
let cvFetchTail = Promise.resolve();

function cvNormalize(text) {
  return String(text || "").normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
}

function cvResult(verdict, explanation, evidence = [], extra = {}) {
  const sourceUrls = [...new Set(evidence.map(item => item.url).filter(url => typeof url === "string"))];
  const answer = `${verdict}. ${explanation}${sourceUrls.length ? ` Sources: ${sourceUrls.join("; ")}.` : ""}`;
  // No uncalibrated numerical confidence; all factual fields come from evidence.
  // Canonical verdict, explanation and actual source links precede duplicate
  // legacy summary and detailed audit metadata in bounded text consumers.
  return {verdict, answer,
    evidence, scope: "Source identification and explicit bibliographic or Federal Register metadata/transcription claims only; not general scientific truth or legal compliance.",
    retrieval_version: CV_VERSION, as_of: new Date().toISOString(), ...extra,
    intent: "CONTENT_VERIFICATION_GENERAL", summary: answer};
}

function cvDoi(value) {
  let text = String(value || "").trim();
  if (/^https?:\/\//i.test(text)) {
    let url;
    try { url = new URL(text); } catch { return null; }
    if (url.protocol !== "https:" || url.port || url.username || url.password) return null;
    if (["doi.org", "dx.doi.org"].includes(url.hostname) && !url.search && !url.hash) {
      try { text = decodeURIComponent(url.pathname.slice(1)); } catch { return null; }
    } else if (url.hostname === "journals.plos.org" && /^\/[^/]+\/article$/.test(url.pathname)) {
      if (Array.from(url.searchParams.keys()).some(key => key !== "id") || url.searchParams.getAll("id").length !== 1) return null;
      text = url.searchParams.get("id") || "";
    } else return null;
  } else text = text.replace(/^doi:\s*/i, "");
  // Reject ambiguous punctuation, whitespace, URL components and multiple IDs.
  // A conservative DOI subset is preferable to silently fetching the wrong record.
  return /^10\.\d{4,9}\/[a-z0-9._;()/:+-]{1,200}$/i.test(text) ? text.toLowerCase() : null;
}

async function cvRead(url, kind, limit, signal) {
  const pending = cvFetchTail.then(() => cvReadNow(url, kind, limit, signal));
  cvFetchTail = pending.catch(() => {});
  return pending;
}

async function cvReadNow(url, kind, limit, signal) {
  const reserve = Math.max(Date.now(), cvNextFetch);
  cvNextFetch = reserve + 650;
  await new Promise(resolve => setTimeout(resolve, Math.max(0, reserve - Date.now())));
  signal.throwIfAborted();
  const options = {method: "GET", redirect: "manual", signal,
    headers: {"User-Agent": CV_UA, Accept: kind === "json" ? "application/json" : "text/html"}};
  let response = await fetch(url, options);
  if ([429, 500, 502, 503, 504].includes(response.status)) {
    const retryAfter = Number(response.headers.get("retry-after"));
    // Do not shorten a provider's long requested cooldown to fit our latency budget.
    if (!Number.isFinite(retryAfter) || retryAfter > 3) throw new Error(`Source requested a cooldown (HTTP ${response.status}).`);
    await response.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, Math.max(1500, retryAfter * 1000)));
    signal.throwIfAborted();
    response = await fetch(url, options);
  }
  if (!response.ok) throw new Error(`Source returned HTTP ${response.status}.`);
  const type = response.headers.get("content-type") || "";
  if (!(kind === "json" ? /json/i.test(type) : /text\/html/i.test(type))) throw new Error("Source content type could not be validated.");
  if (Number(response.headers.get("content-length") || 0) > limit) throw new Error("Source exceeded the bounded download limit.");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let raw = "", bytes = 0, chunks = [];
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new Error("Source exceeded the bounded download limit.");
      chunks.push(value);
      raw += decoder.decode(value, {stream: true});
    }
    raw += decoder.decode();
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const payload = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { payload.set(chunk, offset); offset += chunk.byteLength; }
  const digest = await crypto.subtle.digest("SHA-256", payload);
  return {raw, url, fetched_at: new Date().toISOString(), sha256:
    Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("")};
}

// Decode each HTML reference once. In particular &beta; and the Unicode β
// denote the same source title, while &amp;beta; denotes literal &beta;.
function cvDecode(text) {
  const named = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0",
    ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
    beta: "β", Beta: "Β", alpha: "α", Alpha: "Α", gamma: "γ", Gamma: "Γ",
    delta: "δ", Delta: "Δ", mu: "μ", pi: "π", sigma: "σ", omega: "ω"};
  return String(text).replace(/&(#x[0-9a-f]+|#\d+|[A-Za-z]+);/g, (reference, key) => {
    if (key.startsWith("#")) {
      const code = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : reference;
    }
    return Object.hasOwn(named, key) ? named[key] : reference;
  });
}

function cvCitation(html) {
  const fields = {};
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = {};
    for (const match of tag[0].matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attrs[match[1].toLowerCase()] = match[2] ?? match[3];
    }
    if ((attrs.name || "").startsWith("citation_") && typeof attrs.content === "string") {
      (fields[attrs.name] ||= []).push(cvDecode(attrs.content));
    }
  }
  return fields;
}

// Citation dates have several publisher formats. Do not let Date.parse guess
// locale or silently roll an impossible day into the following month.
function cvPublicationDate(value) {
  const text = String(value || "").trim();
  const numeric = /^(\d{4})([-/])(\d{2})\2(\d{2})$/.exec(text);
  let parts = numeric ? [numeric[1], numeric[3], numeric[4]].map(Number) : null;
  if (!parts) {
    const match = /^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/.exec(text);
    const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    if (match) {
      const month = months.findIndex(name => name === match[1].toLowerCase() || name.slice(0, 3) === match[1].toLowerCase());
      if (month >= 0) parts = [Number(match[3]), month + 1, Number(match[2])];
    }
  }
  if (!parts) return null;
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1000 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Search discovers candidates, never certifies truth. Only an exact, single
// title match is followed by DOI identity retrieval and publisher corroboration.
async function cvDiscoverTitle(title) {
  if (title.length < 16 || title.length > 1000) throw new Error("The title is outside the bounded exact-title discovery limit.");
  const params = new URLSearchParams({"query.bibliographic": title, rows: "5", select: "DOI,title,type"});
  const source = await cvRead(`https://api.crossref.org/works?${params}`, "json", 262144, AbortSignal.timeout(8000));
  const message = JSON.parse(source.raw).message;
  if (!Array.isArray(message?.items)) throw new Error("Crossref search returned no readable candidates.");
  const matches = message.items.filter(work => work.type === "journal-article" && Array.isArray(work.title) &&
    cvNormalize(work.title[0]) === cvNormalize(title) && cvDoi(work.DOI));
  const ids = [...new Set(matches.map(work => cvDoi(work.DOI)))];
  const evidence = {source: "Crossref exact-title candidate discovery (not a truth verdict)", url: source.url,
    fetched_at: source.fetched_at, source_sha256: source.sha256, exact_match_dois: ids,
    licence: {name: "Crossref bibliographic metadata reuse policy", url: CV_TERMS, clause: CV_REUSE}};
  return {doi: ids.length === 1 ? ids[0] : null, evidence};
}

async function cvBibliography(doi) {
  const cached = CV_SOURCES.get(doi);
  if (cached && Date.now() - cached.at < 60000) return cached.value;
  const signal = AbortSignal.timeout(8000);
  const cr = await cvRead(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, "json", 262144, signal);
  const work = JSON.parse(cr.raw).message;
  if (!work || cvNormalize(work.DOI) !== doi || !Array.isArray(work.title) || typeof work.title[0] !== "string" || !work.title[0].trim()) throw new Error("The registry returned no matching DOI and title.");
  const record = {doi: work.DOI, title: work.title[0], journal: work["container-title"]?.[0] || null,
    first_author: work.author?.[0]?.family || null, published_date_parts: work.published?.["date-parts"]?.[0] || null,
    record_type: work.type || null};
  const evidence = [{source: "Crossref member-deposited bibliographic metadata", url: cr.url,
    fetched_at: cr.fetched_at, source_sha256: cr.sha256, metadata: record,
    licence: {name: "Crossref bibliographic metadata reuse policy", url: CV_TERMS, clause: CV_REUSE}}];
  let corroboration = "not_available", publisherError = null;
  const journal = {pwat: "water", pone: "plosone", pntd: "plosntds", pcbi: "ploscompbiol",
    pbio: "plosbiology", pmed: "plosmedicine", ppat: "plospathogens", pgen: "plosgenetics"};
  const match = /^10\.1371\/journal\.(pwat|pone|pntd|pcbi|pbio|pmed|ppat|pgen)\.[a-z0-9]+$/.exec(doi);
  if (match) {
    try {
      const plos = await cvRead(`https://journals.plos.org/${journal[match[1]]}/article?id=${encodeURIComponent(doi)}`, "html", 1048576, signal);
      const citations = cvCitation(plos.raw);
      const publisher = {doi: citations.citation_doi?.[0] || null, title: citations.citation_title?.[0] || null,
        journal: citations.citation_journal_title?.[0] || null, published_date: citations.citation_date?.[0] || null,
        authors: citations.citation_author || []};
      corroboration = publisher.doi && publisher.title
        ? cvNormalize(publisher.doi) === doi && cvNormalize(publisher.title) === cvNormalize(record.title) ? "agrees" : "disagrees"
        : "unreadable";
      evidence.push({source: "PLOS publisher article citation metadata", url: plos.url, fetched_at: plos.fetched_at,
        source_sha256: plos.sha256, metadata: publisher, section_targets: plosSectionTargets(plos.raw),
        licence: {name: "CC BY 4.0 or a comparable, equally permissive licence", url: "https://journals.plos.org/plosone/s/licenses-and-copyright",
          clause: "Anyone may copy, redistribute, reuse, or modify the content as long as the author and original source are properly cited."}});
    } catch (error) { corroboration = "unavailable"; publisherError = String(error.message).slice(0, 180); }
  }
  const value = {record, evidence, corroboration, publisher_error: publisherError};
  // Cache only agreeing records; failed corroboration is retried on a later request.
  if (corroboration === "agrees") {
    if (CV_SOURCES.size >= 100) CV_SOURCES.clear();
    CV_SOURCES.set(doi, {at: Date.now(), value});
  }
  return value;
}

function cvFrIdentity(value) {
  const text = String(value || "").trim();
  if (/^\d{4}-\d{4,6}$/.test(text)) return {number: text, date: null};
  let url;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.search || url.hash) return null;
  let match;
  if (["www.federalregister.gov", "federalregister.gov"].includes(url.hostname)) {
    match = /^\/api\/v1\/documents\/(\d{4}-\d{4,6})(?:\.json)?$/.exec(url.pathname);
    if (match) return {number: match[1], date: null};
    match = /^\/documents\/(\d{4})\/(\d{2})\/(\d{2})\/(\d{4}-\d{4,6})(?:\/[a-z0-9-]+)?\/?$/.exec(url.pathname);
    if (match) return {number: match[4], date: `${match[1]}-${match[2]}-${match[3]}`};
  } else if (url.hostname === "www.govinfo.gov") {
    match = /^\/content\/pkg\/FR-(\d{4}-\d{2}-\d{2})\/html\/(\d{4}-\d{4,6})\.htm$/.exec(url.pathname);
    if (match) return {number: match[2], date: match[1]};
  }
  return null;
}

function cvPlain(html) {
  return cvDecode(String(html).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " "));
}

// Exact title plus supplied publication date/year discovers a bounded candidate.
// Search results alone never verify a claim or establish corpus-wide absence.
async function cvDiscoverFederal(claim) {
  if (claim.title.length < 16 || claim.title.length > 1000) throw new Error("The document title is outside the bounded discovery limit.");
  const params = new URLSearchParams({"conditions[term]": `"${claim.title}"`, per_page: "5"});
  if (claim.publication_date) params.set("conditions[publication_date][is]", cvPublicationDate(claim.publication_date));
  else {
    params.set("conditions[publication_date][gte]", `${claim.publication_year}-01-01`);
    params.set("conditions[publication_date][lte]", `${claim.publication_year}-12-31`);
  }
  const source = await cvRead(`https://www.federalregister.gov/api/v1/documents.json?${params}`, "json", 262144, AbortSignal.timeout(8000));
  const data = JSON.parse(source.raw);
  if (!Array.isArray(data.results)) throw new Error("Federal Register search returned no readable candidates.");
  const matches = data.results.filter(record => cvFrIdentity(record.document_number) && cvNormalize(record.title) === cvNormalize(claim.title) &&
    (claim.publication_date ? record.publication_date === cvPublicationDate(claim.publication_date) : record.publication_date?.slice(0, 4) === claim.publication_year));
  const numbers = [...new Set(matches.map(record => record.document_number))];
  return {identity: numbers.length === 1 ? {number: numbers[0], date: null} : null,
    evidence: {source: "OFR exact-title/date candidate discovery (not a truth verdict)", url: source.url,
      fetched_at: source.fetched_at, source_sha256: source.sha256, exact_match_document_numbers: numbers}};
}

async function cvFederalRegister(identity, claim) {
  const signal = AbortSignal.timeout(10000);
  let evidence = [];
  try {
    const key = `fr:${identity.number}`, cached = CV_SOURCES.get(key);
    let data, record, publication;
    if (cached && Date.now() - cached.at < 60000) {
      ({data, record, publication, evidence} = structuredClone(cached.value));
    } else {
    const fr = await cvRead(`https://www.federalregister.gov/api/v1/documents/${identity.number}.json`, "json", 524288, signal);
    data = JSON.parse(fr.raw);
    if (data.document_number !== identity.number || !cvPublicationDate(data.publication_date) ||
        typeof data.title !== "string" || !data.title.trim()) throw new Error("Federal Register returned no matching document identity.");
    record = {document_number: data.document_number, title: data.title, publication_date: data.publication_date,
      document_type: data.type || null, action: data.action || null};
    const licence = {name: "Official US government metadata and short attributed regulatory excerpts",
      url: "https://www.govinfo.gov/content/pkg/USCODE-2023-title17/html/USCODE-2023-title17-chap1-sec105.htm",
      clause: "Copyright protection under this title is not available for any work of the United States Government",
      limits: "No blanket licence for incorporated third-party works; only metadata and short attributed excerpts are reproduced."};
    evidence.push({source: "Office of the Federal Register API record", url: fr.url, fetched_at: fr.fetched_at,
      source_sha256: fr.sha256, metadata: record, licence});
    const extra = {metadata: record, corroboration: "unavailable", corroboration_basis: "Separate delivery by OFR and GPO of the same originating official document.",
      scope: "Federal Register document identity and explicit metadata/transcription claims; not verification of legal effect or compliance."};
    let gpo;
    try {
      gpo = await cvRead(`https://www.govinfo.gov/content/pkg/FR-${data.publication_date}/html/${identity.number}.htm`, "html", 1048576, signal);
    } catch (error) {
      return cvResult("Inconclusive", "The Federal Register record was retrieved, but the GPO publication could not be checked; no claim was settled.", evidence,
        {...extra, retrieval_error: String(error.message).slice(0, 180)});
    }
    publication = cvPlain(gpo.raw);
    const normalized = cvNormalize(publication);
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const [year, month, day] = data.publication_date.split("-").map(Number);
    const header = publication.match(/\[Federal Register Volume \d+, Number \d+ \([^\]\n]+\)\]/)?.[0] || "";
    const agrees = publication.includes(`[FR Doc No: ${identity.number}]`) && normalized.includes(cvNormalize(record.title)) &&
      header.includes(`${months[month - 1]} ${day}, ${year}`);
    evidence.push({source: "Government Publishing Office Federal Register publication", url: gpo.url, fetched_at: gpo.fetched_at,
      source_sha256: gpo.sha256, document_number_marker_found: publication.includes(`[FR Doc No: ${identity.number}]`), licence});
    extra.corroboration = agrees ? "agrees" : "disagrees";
    if (!agrees) return cvResult("Inconclusive", "The OFR and GPO document identity, title and date checks did not all agree; inspect the source records.", evidence, extra);
    if (CV_SOURCES.size >= 100) CV_SOURCES.clear();
    CV_SOURCES.set(key, {at: Date.now(), value: structuredClone({data, record, publication, evidence})});
    }
    const normalized = cvNormalize(publication);
    const extra = {metadata: record, corroboration: "agrees", corroboration_basis: "Separate delivery by OFR and GPO of the same originating official document.",
      scope: "Federal Register document identity and explicit metadata/transcription claims; not verification of legal effect or compliance."};
    if (identity.date && identity.date !== record.publication_date) return cvResult("Inconclusive", "The supplied link's date does not match the publication date returned by the agreeing official records; the link was not verified.", evidence, extra);
    if (!claim) return cvResult("Inconclusive", `OFR identifies this document as “${record.title}”, published ${record.publication_date}, type ${record.document_type || "not supplied"}. GPO separately serves matching document identity, title and date. No specific factual claim was supplied; publication does not establish legal effect or compliance.`, evidence, extra);
    const compared = {};
    for (const field of ["title", "publication_date", "action"]) {
      if (!(field in claim)) continue;
      if (!record[field] || (field !== "publication_date" && !normalized.includes(cvNormalize(record[field])))) return cvResult("Inconclusive", `The claimed ${field} field could not be corroborated in both official records.`, evidence, extra);
      // Date validation and comparison must use the same calendar semantics.
      // Retain the original claim; equivalent supported formats are not false.
      compared[field] = field === "publication_date"
        ? cvPublicationDate(claim[field]) === record[field]
        : cvNormalize(claim[field]) === cvNormalize(record[field]);
    }
    if ("publication_year" in claim) compared.publication_year = claim.publication_year === record.publication_date.slice(0, 4);
    if ("document_type" in claim) {
      const types = {Notice: "Notices", "Proposed Rule": "Proposed Rules", Rule: "Rules and Regulations", "Presidential Document": "Presidential Documents"};
      const headerType = publication.match(/\[Federal Register Volume[^\n]*\]\s*\[([^\]\n]+)\]/)?.[1];
      if (!types[record.document_type] || headerType !== types[record.document_type])
        return cvResult("Inconclusive", "The document type could not be corroborated in the official publication header.", evidence, extra);
      evidence[1].document_type_header = headerType;
      compared.document_type = cvNormalize(claim.document_type) === cvNormalize(record.document_type);
    }
    if ("quote" in claim) {
      // A missing quotation is absence of support, not proof that its substance is false.
      const frText = typeof data.raw_text === "string" ? data.raw_text : [data.abstract, data.dates, data.action, data.title].filter(x => typeof x === "string").join("\n");
      const quoteText = value => String(value).normalize("NFC").replace(/\s+/g, " ").trim();
      if (!quoteText(frText).includes(quoteText(claim.quote)) || !quoteText(publication).includes(quoteText(claim.quote)))
        return cvResult("Inconclusive", "The supplied quotation was not found with matching case after Unicode and whitespace normalization in both OFR and GPO text. This does not show that its substance is false.", evidence, {...extra, claimed_quote: claim.quote});
      compared.quote = true;
      evidence[0].matched_quote = claim.quote;
      evidence[1].matched_quote = claim.quote;
    }
    const matches = Object.values(compared).every(Boolean);
    // Name each observed field, including the correct value on a contradiction.
    // A verdict alone must not force the consumer to hunt for its settling fact.
    const observed = Object.fromEntries(Object.keys(compared).map(field => [field,
      field === "quote" ? claim.quote : field === "publication_year" ? record.publication_date.slice(0, 4) : record[field]]));
    const details = Object.entries(observed).map(([field, value]) => `${field}: ${value}`).join("; ");
    return cvResult(matches ? "Verified" : "False", `The supplied fields ${matches ? "match" : "do not all match"} agreeing OFR and GPO records for document ${record.document_number}. Confirmed ${details}. This verifies metadata/transcription, not legal effect or the truth of quoted assertions.`, evidence, {...extra, field_matches: compared, observed_fields: observed});
  } catch (error) {
    return cvResult("Inconclusive", "The official document could not be validated; retrieval failure is not evidence that the content is false.", evidence,
      {document_number: identity.number, retrieval_error: String(error.message).slice(0, 180)});
  }
}

// Full-sentence grammars make common content requests usable without a model.
// Every character must belong to the supported assertion. Do not select a
// convenient metadata clause out of a wider claim about scientific/legal truth.
function cvSentence(text) {
  const sentence = text.trim().replace(/^(?:Please\s+)?verify\s+(?:whether\s+)?/i, "");
  const official = /^(?:the\s+)?Federal Register\s+document\s+(\d{4}-\d{4,6})\s+(?:is\s+titled\s+(?:“([^“”]+)”|"([^"\r\n]+)")|was\s+published\s+(on\s+\d{4}-\d{2}-\d{2}|in\s+\d{4}))\s*[.?]?$/i.exec(sentence);
  if (official) return official[2] || official[3] ? {document: official[1], title: official[2] ?? official[3]} :
    {document: official[1], [official[4].toLowerCase().startsWith("on ") ? "publication_date" : "publication_year"]: official[4].slice(3)};
  const officialTitle = /^(?:the\s+)?Federal Register\s+document\s+titled\s+(?:“([^“”]+)”|"([^"\r\n]+)")\s+was\s+published\s+(on\s+\d{4}-\d{2}-\d{2}|in\s+\d{4})\s*[.?]?$/i.exec(sentence);
  if (officialTitle) return {document_title: officialTitle[1] ?? officialTitle[2],
    [officialTitle[3].toLowerCase().startsWith("on ") ? "publication_date" : "publication_year"]: officialTitle[3].slice(3)};
  const title = /^(?:the\s+)?(article|(?:Federal Register\s+)?document)\s+at\s+(https:\/\/\S+)\s+is\s+titled\s+(?:“([\s\S]+)”|"([\s\S]+)")\s*[.?]?$/i.exec(sentence);
  if (title) {
    const value = title[3] ?? title[4];
    if (title[1].toLowerCase() === "article") {
      const doi = cvDoi(title[2]);
      return doi ? {doi, title: value} : null;
    }
    return cvFrIdentity(title[2]) ? {document: title[2], title: value} : null;
  }
  const date = /^(?:the\s+)?(?:Federal Register\s+)?document\s+at\s+(https:\/\/\S+)\s+was\s+published\s+on\s+(\d{4}-\d{2}-\d{2})\s*[.?]?$/i.exec(sentence);
  if (date && cvFrIdentity(date[1])) return {document: date[1], publication_date: date[2]};
  const quote = /^(?:the\s+)?(?:Federal Register\s+)?document\s+at\s+(https:\/\/\S+)\s+contains\s+the\s+quotation\s+(?:“([\s\S]+)”|"([\s\S]+)")\s*[.?]?$/i.exec(sentence);
  if (quote && cvFrIdentity(quote[1])) return {document: quote[1], quote: quote[2] ?? quote[3]};
  const articleDate = /^(?:the\s+)?article\s+at\s+(https:\/\/\S+)\s+was\s+published\s+(on\s+\d{4}-\d{2}-\d{2}|in\s+\d{4})\s*[.?]?$/i.exec(sentence);
  if (articleDate && cvDoi(articleDate[1])) return {doi: cvDoi(articleDate[1]),
    [articleDate[2].toLowerCase().startsWith("on ") ? "publication_date" : "publication_year"]: articleDate[2].slice(3)};
  const titleDate = /^(?:an?|the)\s+article\s+titled\s+(?:“([^“”]+)”|"([^"\r\n]+)")\s+was\s+published\s+(on\s+\d{4}-\d{2}-\d{2}|in\s+\d{4})\s*[.?]?$/i.exec(sentence);
  if (titleDate) return {title: titleDate[1] ?? titleDate[2],
    [titleDate[3].toLowerCase().startsWith("on ") ? "publication_date" : "publication_year"]: titleDate[3].slice(3)};
  return null;
}

async function verify(env, text) {
  if (text.length > 8000) return cvResult("Inconclusive", "The content exceeds the registered 8000-character limit; no source assessment was made.");
  const sentence = cvSentence(text);
  if (sentence) text = JSON.stringify(sentence);
  const directFr = cvFrIdentity(text);
  if (directFr) return cvFederalRegister(directFr, null);
  if (text.startsWith("{")) {
    try {
      const frClaim = JSON.parse(text);
      if (frClaim && typeof frClaim === "object" && !Array.isArray(frClaim) && ("document" in frClaim || "document_title" in frClaim)) {
        const discover = !("document" in frClaim) && "document_title" in frClaim;
        const fields = Object.keys(frClaim).filter(key => key !== (discover ? "document_title" : "document"));
        let identity = discover ? null : cvFrIdentity(frClaim.document);
        if ((!discover && !identity) || !fields.length || fields.some(key => !["title", "publication_date", "publication_year", "document_type", "action", "quote"].includes(key) ||
            typeof frClaim[key] !== "string" || !frClaim[key].trim()) ||
            ("publication_date" in frClaim && !cvPublicationDate(frClaim.publication_date)) ||
            ("publication_year" in frClaim && !/^[12]\d{3}$/.test(frClaim.publication_year)) ||
            (discover && (typeof frClaim.document_title !== "string" || !("publication_date" in frClaim || "publication_year" in frClaim) || "title" in frClaim)) ||
            ("quote" in frClaim && (frClaim.quote.length < 16 || frClaim.quote.length > 1000)))
          return cvResult("Inconclusive", "The document claim has unsupported or ambiguous fields; no assessment was made.");
        let discovery = null;
        if (discover) {
          frClaim.title = frClaim.document_title;
          delete frClaim.document_title;
          try {
            discovery = await cvDiscoverFederal(frClaim);
            identity = discovery.identity;
            if (!identity) return cvResult("Inconclusive", "The bounded OFR search did not identify a single exact title/date candidate; no publication claim was settled.", [discovery.evidence]);
          } catch (error) {
            return cvResult("Inconclusive", "Official title discovery could not be validated; search failure is not evidence the claim is false.", [], {retrieval_error: String(error.message).slice(0, 180)});
          }
        }
        if (discovery) {
          const result = await cvFederalRegister(identity, frClaim);
          result.evidence.push(discovery.evidence);
          // A candidate mismatch cannot prove nonexistence in the entire corpus.
          if (result.verdict === "False") return cvResult("Inconclusive", "The discovered document did not settle every supplied field; search does not establish corpus-wide absence.", result.evidence, {metadata: result.metadata});
          return result;
        }
        return cvFederalRegister(identity, frClaim);
      }
    } catch {}
  }
  let claim = null, discovery = null, doi = cvDoi(text);
  if (!doi && text.startsWith("{")) {
    try {
      claim = JSON.parse(text);
      if (!claim || typeof claim !== "object" || Array.isArray(claim) ||
          Object.keys(claim).some(key => !["doi", "title", "publication_date", "publication_year"].includes(key)) ||
          !["title", "publication_date", "publication_year"].some(key => key in claim) ||
          Object.values(claim).some(value => typeof value !== "string" || !value.trim()) ||
          ("publication_date" in claim && !cvPublicationDate(claim.publication_date)) ||
          ("publication_year" in claim && !/^[12]\d{3}$/.test(claim.publication_year)) ||
          (!("doi" in claim) && !("title" in claim))) claim = null;
      doi = claim && cvDoi(claim.doi);
      // An explicitly invalid DOI must not become a different title-search job.
      if (claim && "doi" in claim && !doi) claim = null;
    } catch { claim = null; }
  }
  if (claim && !doi && !("doi" in claim)) {
    try {
      discovery = await cvDiscoverTitle(claim.title);
      doi = discovery.doi;
      if (!doi) return cvResult("Inconclusive", "The bounded Crossref search did not identify a single exact title match; no publication claim was settled.", [discovery.evidence]);
    } catch (error) {
      return cvResult("Inconclusive", "Exact-title discovery could not be validated; search failure does not show the article or claim is false.", [], {retrieval_error: String(error.message).slice(0, 180)});
    }
  }
  if (!doi) return cvResult("Inconclusive", "No complete supported source claim was supplied. Provide a DOI or supported HTTPS source link, an explicit JSON metadata/transcription claim, or a complete sentence stating that the article/document at a source URL is titled a quoted title, or that the official document was published on an ISO date or contains a quoted passage. Broader prose, scientific truth and legal compliance have not been verified.");
  try {
    const data = await cvBibliography(doi);
    const {record, corroboration} = data;
    const evidence = discovery ? [...data.evidence, discovery.evidence] : data.evidence;
    const extra = {doi, metadata: record, corroboration, publisher_error: data.publisher_error,
      corroboration_basis: "Separate retrieval of registry and publisher records; Crossref metadata originates from the publisher."};
    if (!claim) return cvResult("Inconclusive", `Crossref identifies this DOI as “${record.title}”. ${corroboration === "agrees" ? "The publisher separately served matching DOI and title metadata. " : "Publisher corroboration was not established. "}This identifies the publication; no specific factual claim was supplied and the article's scientific accuracy is not established.`, evidence, extra);
    if (corroboration !== "agrees") return cvResult("Inconclusive", "The explicit metadata claim cannot be settled with agreeing registry and publisher records; inspect the cited evidence.", evidence, extra);
    const compared = {}, observed = {};
    if ("title" in claim) {
      compared.title = cvNormalize(claim.title) === cvNormalize(record.title);
      observed.title = record.title;
    }
    if ("publication_date" in claim || "publication_year" in claim) {
      const parts = record.published_date_parts;
      const registryDate = Array.isArray(parts) && parts.length === 3
        ? cvPublicationDate(`${parts[0]}-${String(parts[1]).padStart(2, "0")}-${String(parts[2]).padStart(2, "0")}`) : null;
      const publisherDate = cvPublicationDate(evidence[1]?.metadata?.published_date);
      if (!registryDate || !publisherDate || registryDate !== publisherDate)
        return cvResult("Inconclusive", "Registry and publisher publication dates are missing, imprecise or disagree; the date claim was not settled.", evidence, extra);
      if ("publication_date" in claim) {
        compared.publication_date = cvPublicationDate(claim.publication_date) === registryDate;
        observed.publication_date = registryDate;
      }
      if ("publication_year" in claim) {
        compared.publication_year = claim.publication_year === registryDate.slice(0, 4);
        observed.publication_year = registryDate.slice(0, 4);
      }
    }
    const matches = Object.values(compared).every(Boolean);
    // Search cannot establish corpus-wide uniqueness or nonexistence. An exact
    // DOI claim can be falsified; a discovered-title mismatch must abstain.
    const verdict = matches ? "Verified" : discovery ? "Inconclusive" : "False";
    const values = Object.entries(observed).map(([field, value]) => `${field}: ${value}`).join("; ");
    return cvResult(verdict, `The supplied publication metadata ${matches ? "matches" : "does not match"} the agreeing Crossref and PLOS records: ${values}. This checks publication metadata, not scientific accuracy.`, evidence,
      {...extra, claimed_fields: claim, field_matches: compared, observed_fields: observed});
  } catch (error) {
    return cvResult("Inconclusive", "The bibliographic source could not be validated; this is not evidence that the DOI or content is false.", [], {doi, retrieval_error: String(error.message).slice(0,180)});
  }
}
__name(verify, "verify");
async function aiDetect(env, text) {
  const answer = await callMiniMax(env, AIDETECT_SYS, text, 2e3, 0.2);
  const rawVerdict = verdictLabel(answer);
  // Normalize a duplicated leading L only in the complete declared verdict.
  // This repairs protocol spelling, not an authorship decision or uncertainty.
  const duplicated = /^llikely (human|ai(?:-generated)?)$/i.exec(rawVerdict || "");
  const label = duplicated ? (duplicated[1].toLowerCase() === "human" ? "Likely human"
    : duplicated[1].toLowerCase() === "ai" ? "Likely AI" : "Likely AI-generated") : rawVerdict;
  const summary = duplicated ? label + answer.slice(rawVerdict.length) : answer;
  return {
    intent: "AI_TEXT_DETECTION",
    verdict: label === "Likely AI" ? "Likely AI-generated" : label,
    summary,
    ...(duplicated ? {raw_verdict: rawVerdict} : {}),
    cues: [answer],
    confidence: 0.6,
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(aiDetect, "aiDetect");
async function authenticity(env, text) {
  if (text.length > 8000) return authenticityAbstention(text, "input_limit");
  const signed = await signedEvidence(text);
  if (signed) return signed;
  const transcript = await transcriptEvidence(text);
  if (transcript) return transcript;
  return authenticityAbstention(text);
}
__name(authenticity, "authenticity");
async function documentAuth(env, text) {
  return documentEvidence(text, value => verify(env, value));
}
__name(documentAuth, "documentAuth");
async function productAuth(env, text) {
  // A product catalogue identifies a type of product, not the authenticity of
  // the particular unit offered for sale. Never turn its presence into a bool.
  const result = productInconclusive(text, "No physical-unit authentication evidence was independently verified.");
  const parsed = productIdentifier(text);
  if (!parsed.code) {
    const notices = productNoticeKeys(text);
    if (notices.length) return productNotices(text, notices);
    const name = productNameOnly(text);
    if (name) return productByName(text, name);
    result.summary = `Inconclusive. ${parsed.reason} No physical-unit authentication evidence was independently verified.`;
    return result;
  }
  result.identifier = {code: parsed.code, format: `GTIN-${parsed.code.length}`, checksum_valid: validGtin(parsed.code)};
  result.evidence.push({kind: "identifier_check", code: parsed.code, checksum_valid: result.identifier.checksum_valid,
    scope: "A check digit checks identifier syntax; it does not authenticate a physical product.",
    reference_url: "https://en.wikipedia.org/wiki/International_Article_Number"});
  if (!result.identifier.checksum_valid) {
    result.summary = "Inconclusive. The supplied GTIN fails its check-digit calculation; this identifies an input inconsistency, not proof of a counterfeit unit.";
    return result;
  }
  try {
    const record = await productCatalogue(parsed.code);
    result.lookup = {status: record.status, source_url: record.url, source_sha256: record.sha256, retrieved_at: record.retrieved_at};
    if (record.product && record.product.code !== parsed.code) {
      result.lookup.catalogue_code = record.product.code;
      result.lookup.identifier_match = "gs1_zero_padding_equivalent";
    }
    result.evidence.push({kind: "catalogue_lookup", ...result.lookup, code: parsed.code});
    if (record.status === "not_found") {
      result.summary = "Inconclusive. Open Food Facts has no record for this GTIN. Absence from a community catalogue does not establish that a product is counterfeit.";
      return result;
    }
    result.catalogue_product = record.product;
    result.evidence.push({kind: "catalogue_record", ...record.product, source_url: record.url,
      scope: "Community-contributed catalogue record, not a manufacturer or physical-unit attestation."});
    result.summary = `Inconclusive. Open Food Facts lists ${JSON.stringify(record.product.product_name)} for GTIN ${parsed.code}${record.product.brands ? ` with brands ${JSON.stringify(record.product.brands)}` : ""}. This catalogue match and valid check digit do not authenticate the offered unit, seller, packaging or provenance. Source: ${record.url}`;
    result.source = "Open Food Facts community catalogue";
    result.source_url = record.url;
    result.attribution = "Open Food Facts contributors, https://world.openfoodfacts.org. Database: ODbL 1.0; contents: DbCL 1.0.";
    result.licences = [{name: "ODbL 1.0", url: "https://opendatacommons.org/licenses/odbl/1-0/"},
      {name: "DbCL 1.0", url: "https://opendatacommons.org/licenses/dbcl/1-0/"}];
    return result;
  } catch (error) {
    result.lookup = {status: "unavailable", reason: String(error.message || error).slice(0, 160)};
    result.summary = "Inconclusive. The public product catalogue could not be verified at this time; no authenticity claim was made.";
    return result;
  }
}
__name(productAuth, "productAuth");


// Name-only retrieval is a catalogue search, never physical authentication.
// No arbitrary URL fetching or generated product facts. Search starts are
// spaced by 6.5 seconds per isolate; distinct concurrent searches abstain.
const PRODUCT_NAME_RECORDS = new Map(), PRODUCT_NAME_INFLIGHT = new Map();
let PRODUCT_SEARCH_NEXT = 0, PRODUCT_SEARCH_BUSY = false;
function productNameKey(text) {
  return text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase();
}
function productNameOnly(text) {
  // Parse only complete supported requests, retaining the original input in
  // the result. Never strip a convenient clause from a wider listing claim.
  if (text.length > 160) return null;
  const question = /^(?:Is\s+the\s+product|Is)\s+(.+?)\s+(?:genuine|authentic)\s*\?$/i.exec(text);
  const instruction = /^(?:Please\s+)?check\s+(?:the\s+)?authenticity\s+of\s+(.+)$/i.exec(text);
  if (question || instruction) {
    text = (question || instruction)[1].trim();
    // Conjunctions/claims and instruction delimiters are not product identity.
    // Ambiguity abstains; arbitrary prose must not be queried as a name.
    if (/\b(?:and|or|but|because|with\s+(?:a|an|no|missing|fake|invalid)|seller|listing|serial|price|genuine|authentic|counterfeit|check|verify|ignore)\b/i.test(text)) return null;
  }
  if (text.length < 3 || text.length > 80 || text.split(/\s+/u).length > 10 ||
      !/^[\p{L}\p{M}][\p{L}\p{M} &'’!().-]*$/u.test(text) ||
      /\b(?:barcode|gtin|ean|upc)\b/i.test(text)) return null;
  return text.normalize("NFC").replace(/\s+/gu, " ").trim();
}
async function productNameSearch(name) {
  const key = productNameKey(name), hit = PRODUCT_NAME_RECORDS.get(key);
  if (hit && Date.now() - hit.at < 900000) return hit.record;
  if (PRODUCT_NAME_INFLIGHT.has(key)) return PRODUCT_NAME_INFLIGHT.get(key);
  const promise = readProductNameSearch(name);
  PRODUCT_NAME_INFLIGHT.set(key, promise);
  try {
    const record = await promise;
    if (PRODUCT_NAME_RECORDS.size >= 32) PRODUCT_NAME_RECORDS.delete(PRODUCT_NAME_RECORDS.keys().next().value);
    PRODUCT_NAME_RECORDS.set(key, {at: Date.now(), record});
    return record;
  } finally { PRODUCT_NAME_INFLIGHT.delete(key); }
}
async function readProductNameSearch(name) {
  if (PRODUCT_SEARCH_BUSY || PRODUCT_SEARCH_NEXT - Date.now() > 6500) throw new Error("Catalogue search cooldown; retry later.");
  PRODUCT_SEARCH_BUSY = true;
  try {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, PRODUCT_SEARCH_NEXT - Date.now())));
    PRODUCT_SEARCH_NEXT = Date.now() + 6500;
    const query = new URLSearchParams({search_terms: name, search_simple: "1", action: "process", json: "1", page_size: "5",
      fields: "code,product_name,brands,last_modified_t"});
    const url = "https://world.openfoodfacts.org/cgi/search.pl?" + query;
    const response = await fetch(url, {method: "GET", redirect: "manual", signal: AbortSignal.timeout(5000),
      headers: {"User-Agent": "Telegraph-FactWire-Product/4.0 (zkasuran; attributed bounded catalogue search)", "Accept": "application/json"}});
    if (!response.ok || !/application\/json/i.test(response.headers.get("content-type") || "")) {
      if ([429, 503].includes(response.status)) {
        const retry = Number(response.headers.get("retry-after"));
        PRODUCT_SEARCH_NEXT = Date.now() + Math.max(30000, Number.isFinite(retry) && retry > 0 ? retry * 1000 : 0);
      }
      await response.body?.cancel();
      throw new Error(`Catalogue search was not readable JSON (HTTP ${response.status}).`);
    }
    if (Number(response.headers.get("content-length") || 0) > 32768) {
      await response.body?.cancel();
      throw new Error("Catalogue search exceeds 32 KiB.");
    }
    const reader = response.body.getReader(), chunks = [];
    let count = 0;
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        count += value.byteLength;
        if (count > 32768) throw new Error("Catalogue search exceeds 32 KiB.");
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    const bytes = new Uint8Array(count);
    let offset = 0;
    for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.byteLength;}
    const data = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
    if (!Number.isSafeInteger(data.count) || data.count < 0 || data.page !== 1 || data.page_size !== 5 ||
        !Array.isArray(data.products) || data.products.length > 5 || data.products.length > data.count) {
      throw new Error("Catalogue search shape does not match the bounded request.");
    }
    const candidates = [], seen = new Set();
    for (const p of data.products) {
      if (!p || typeof p.code !== "string" || !/^\d{8}$|^\d{12,14}$/.test(p.code) || !validGtin(p.code) ||
          typeof p.product_name !== "string" || !p.product_name.trim() || p.product_name.length > 1000 ||
          (p.brands !== undefined && (typeof p.brands !== "string" || p.brands.length > 1000))) {
        throw new Error("Catalogue search fields are missing or malformed.");
      }
      if (productNameKey(p.product_name) !== productNameKey(name) || seen.has(p.code)) continue;
      seen.add(p.code);
      candidates.push({code: p.code, product_name: p.product_name,
        ...(p.brands !== undefined ? {brands: p.brands} : {}),
        ...(Number.isSafeInteger(p.last_modified_t) && p.last_modified_t >= 0 ? {last_modified_t: p.last_modified_t} : {})});
    }
    const source_sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2,"0")).join("");
    return {source_url: url, source_sha256, retrieved_at: new Date().toISOString(), sampled: data.products.length,
      candidates, scope: "Exact name comparison within at most five community search results; not an exhaustive search or unit attestation."};
  } finally { PRODUCT_SEARCH_BUSY = false; }
}
async function productByName(text, name) {
  const result = productInconclusive(text, "A product name does not authenticate a physical unit.");
  try {
    const record = await productNameSearch(name);
    result.lookup = {status: record.candidates.length ? "found" : "no_exact_match_in_sample", method: "name_search",
      source_url: record.source_url, source_sha256: record.source_sha256, retrieved_at: record.retrieved_at,
      sampled: record.sampled, scope: record.scope};
    result.evidence.push({kind: "catalogue_name_search", query: name, ...record});
    result.catalogue_candidates = record.candidates;
    result.source = "Open Food Facts community catalogue";
    result.source_url = record.source_url;
    result.attribution = "Open Food Facts contributors, https://world.openfoodfacts.org. Database: ODbL 1.0; contents: DbCL 1.0.";
    result.licences = [{name: "ODbL 1.0", url: "https://opendatacommons.org/licenses/odbl/1-0/"},
      {name: "DbCL 1.0", url: "https://opendatacommons.org/licenses/dbcl/1-0/"}];
    result.summary = record.candidates.length
      ? `Inconclusive. Open Food Facts returned exact-name catalogue candidates for ${JSON.stringify(name)}: ` +
        record.candidates.map(p => `GTIN ${p.code}${p.brands ? `, brands ${JSON.stringify(p.brands)}` : ""}`).join("; ") +
        ". These are community catalogue references, not evidence that the offered unit is genuine. Source: " + record.source_url
      : "Inconclusive. No exact name match was present in the first five Open Food Facts search results. This bounded search is not exhaustive and does not establish that a product is counterfeit. Source: " + record.source_url;
    return result;
  } catch (error) {
    result.lookup = {status: "unavailable", method: "name_search", reason: String(error.message || error).slice(0,160)};
    result.summary = "Inconclusive. The public name search could not be verified at this time; no authenticity claim was made.";
    return result;
  }
}

function productInconclusive(text, reason) {
  return {intent: "PRODUCT_AUTHENTICITY_GENERAL", product: text, verdict: "Inconclusive", evidence: [],
    summary: `Inconclusive. ${reason}`, authentic_status: "unknown", as_of: new Date().toISOString(),
    assessment_method: "Deterministic identifier check, bounded public catalogue and regulator-notice retrieval; no model-generated facts or authenticity labels."};
}

// Public regulator text is context for a product, never a unit attestation.
// Sources/brand matching were independently read and audited before release.
const PRODUCT_NOTICES = {
  mhra: {source_url: "https://www.gov.uk/government/news/mhra-warns-of-unsafe-fake-weight-loss-pens",
    fetch_url: "https://www.gov.uk/api/content/government/news/mhra-warns-of-unsafe-fake-weight-loss-pens",
    title: "MHRA warns of unsafe fake weight loss pens", publisher: "MHRA", jurisdiction: "UK",
    licence: {name: "Open Government Licence v3.0", url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"},
    attribution: "Contains public sector information licensed under the Open Government Licence v3.0. Source: MHRA."},
  ema: {source_url: "https://www.ema.europa.eu/en/news/ema-alerts-eu-patients-healthcare-professionals-reports-falsified-ozempic-pens",
    fetch_url: "https://www.ema.europa.eu/en/news/ema-alerts-eu-patients-healthcare-professionals-reports-falsified-ozempic-pens",
    title: "EMA alerts EU patients and healthcare professionals to reports of falsified Ozempic pens", publisher: "European Medicines Agency (EMA)", jurisdiction: "EU and UK",
    licence: {name: "EMA attributed reproduction permission", url: "https://www.ema.europa.eu/en/about-us/about-website/legal-notice"},
    attribution: "Source: European Medicines Agency (EMA). Reproduced under EMA's attributed commercial/non-commercial reproduction permission; no endorsement."}
};

function productNoticeKeys(text) {
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      if (url.protocol !== "https:" || url.username || url.password || url.port || url.search) return [];
      url.hash = "";
      for (const [key, notice] of Object.entries(PRODUCT_NOTICES)) {
        if ([notice.source_url, notice.fetch_url].includes(url.toString())) return [key];
      }
    } catch {}
    return [];
  }
  if (/\bozempic\b/i.test(text)) return ["mhra", "ema"];
  if (/\bsaxenda\b/i.test(text)) return ["mhra"];
  return [];
}

function noticeParagraphs(html) {
  const clean = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
  return [...clean.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => decodeFarText(m[1]));
}

async function readProductNotice(key) {
  const config = PRODUCT_NOTICES[key];
  const response = await fetch(config.fetch_url, {method: "GET", redirect: "manual", signal: AbortSignal.timeout(4500),
    headers: {"User-Agent": "Telegraph-FactWire-Product/3.0 (zkasuran; attributed regulator notice verification)",
      "Accept": key === "mhra" ? "application/json" : "text/html"}});
  if (!response.ok || !(key === "mhra" ? /application\/json/i : /text\/html/i).test(response.headers.get("content-type") || "")) {
    throw new Error(`Regulator response unavailable or unexpected type (HTTP ${response.status}).`);
  }
  if (Number(response.headers.get("content-length") || 0) > 262144) throw new Error("Regulator response exceeds 256 KiB.");
  const reader = response.body.getReader(), chunks = [];
  let count = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 262144) throw new Error("Regulator response exceeds 256 KiB.");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const bytes = new Uint8Array(count);
  let offset = 0;
  for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.byteLength;}
  const raw = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
  let paragraphs, published_at;
  if (key === "mhra") {
    const data = JSON.parse(raw);
    if (data.base_path !== new URL(config.source_url).pathname || data.title !== config.title ||
        data.content_id !== "0800cf4a-1914-44a0-9a14-ba87755a1e71" || typeof data.details?.body !== "string") {
      throw new Error("Regulator content identity does not match the requested notice.");
    }
    paragraphs = noticeParagraphs(data.details.body);
    published_at = data.first_published_at;
  } else {
    const canonical = /<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i.exec(raw);
    if (!canonical || canonical[1] !== config.source_url || !raw.includes(config.title)) throw new Error("Regulator page identity does not match the requested notice.");
    paragraphs = noticeParagraphs(raw);
    published_at = /<time\b[^>]*datetime="([^"]+)"/i.exec(raw)?.[1];
  }
  if (typeof published_at !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(published_at) ||
      !Number.isFinite(Date.parse(published_at))) throw new Error("Regulator publication date is missing.");
  const excerpts = key === "mhra"
    ? paragraphs.filter(p => p.startsWith("The Medicines and Healthcare products Regulatory Agency (MHRA) is warning") ||
        p.startsWith("The MHRA has seized"))
    : paragraphs.filter(p => p.startsWith("The European Medicines Agency has been notified") ||
        p.startsWith("The pens have batch numbers"));
  if (excerpts.length !== 2 || excerpts.some(p => p.length > 1800)) throw new Error("Regulator notice structure changed; read the linked source.");
  const source_sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2,"0")).join("");
  return {kind: "regulator_notice", ...config, published_at, retrieved_at: new Date().toISOString(), source_sha256,
    excerpts, scope: "Historical published notice for this product family and jurisdiction, not verification of this offered unit or a current incident count."};
}

const NOTICE_RECORDS = new Map(), NOTICE_INFLIGHT = new Map();
async function productNotice(key) {
  const hit = NOTICE_RECORDS.get(key);
  if (hit && Date.now() - hit.at < 900000) return hit.record;
  if (NOTICE_INFLIGHT.has(key)) return NOTICE_INFLIGHT.get(key);
  const promise = readProductNotice(key);
  NOTICE_INFLIGHT.set(key, promise);
  try {
    const record = await promise;
    NOTICE_RECORDS.set(key, {at: Date.now(), record});
    return record;
  } finally {NOTICE_INFLIGHT.delete(key);}
}

async function productNotices(text, keys) {
  const result = productInconclusive(text, "Published regulator notices do not authenticate a particular offered unit.");
  result.lookup = {status: "found", source: "public_regulator_notices", attempted: keys.length};
  const errors = [];
  for (const key of keys) {
    try {result.evidence.push(await productNotice(key));}
    catch (error) {errors.push({source_url: PRODUCT_NOTICES[key].source_url, reason: String(error.message || error).slice(0,160)});}
  }
  if (errors.length) {
    result.lookup.status = result.evidence.length ? "partial" : "unavailable";
    result.lookup.errors = errors;
  }
  result.source = "Attributed public regulator notices";
  result.attribution = result.evidence.map(e => e.attribution).join(" ");
  result.summary = result.evidence.length ? "Inconclusive. " + result.evidence.map(e => {
    const paragraph = e.publisher.includes("EMA") ? e.excerpts[1] : e.excerpts[0];
    // The full EMA paragraph contains the decisive inactive-serial check.
    // Its first sentence only describes copied genuine identifiers and must
    // not be presented alone as the evidence behind a counterfeit notice.
    const sentence = e.publisher.includes("EMA") ? paragraph
      : /^.*?[.!?](?:\s|$)/.exec(paragraph)?.[0].trim() || paragraph;
    return `${e.publisher} notice (${e.published_at.slice(0,10)}): “${sentence}” Source: ${e.source_url}`;
  }).join(" ") + " These historical notices do not establish the authenticity of this particular unit."
    : "Inconclusive. The public regulator notices could not be verified at this time; no authenticity claim was made.";
  if (result.lookup.status === "partial") result.summary += " Independent cross-check incomplete: another requested regulator source was unavailable.";
  return result;
}

function productIdentifier(text) {
  const codes = [];
  const add = code => {if (!codes.includes(code)) codes.push(code);};
  if (/^\d+$/.test(text)) add(text);
  // GS1 Digital Link AI 01: recognize a complete trade-item reference only.
  // Do not dereference the supplied URL or strip lot and unit qualifiers.
  const digitalLink = /^https:\/\/id\.gs1\.org\/01\/(\d{14})$/.exec(text);
  if (digitalLink) add(digitalLink[1]);
  // Spaces printed between digit groups do not change a labelled identifier.
  // Never join across a newline or infer an identifier from unlabelled prose.
  for (const match of text.matchAll(/\b(?:barcode|gtin|ean|upc)(?:[ -](8|12|13|14)\b)?[ \t\u00a0\u202f]*[:#]?[ \t\u00a0\u202f]*(\d+(?:[ \t\u00a0\u202f]+\d+)*)/gi)) {
    const code = match[2].replace(/[ \t\u00a0\u202f]/g, "");
    if (match[1] && code.length !== Number(match[1])) return {reason: "The supplied identifier does not match its declared GTIN length."};
    add(code);
  }
  try {
    const url = new URL(text);
    if (url.protocol === "https:" && /^(?:world|[a-z]{2})\.openfoodfacts\.org$/.test(url.hostname) && !url.port && !url.username && !url.password) {
      // Recognize the same public catalogue's actual API source URL without
      // fetching caller-controlled URLs. The controlled lookup below still
      // checks GTIN syntax and exact returned identifier/record identity.
      const match = /^\/product\/(\d+)(?:\/|$)/.exec(url.pathname)
        || /^\/api\/v2\/product\/(\d+)\.json$/.exec(url.pathname);
      if (match) add(match[1]);
    }
  } catch {}
  if (codes.length !== 1) return {reason: codes.length ? "More than one distinct barcode was supplied; provide one product." : "No supported barcode was supplied; provide a GTIN or a labelled barcode for a catalogue lookup."};
  if (![8, 12, 13, 14].includes(codes[0].length)) return {reason: "The supplied identifier is not a GTIN-8, GTIN-12, GTIN-13 or GTIN-14."};
  return {code: codes[0]};
}

function validGtin(code) {
  let sum = 0;
  for (let i = code.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) sum += Number(code[i]) * weight;
  return (10 - sum % 10) % 10 === Number(code.at(-1));
}

const PRODUCT_RECORDS = new Map();
const PRODUCT_INFLIGHT = new Map();
async function productCatalogue(code) {
  const hit = PRODUCT_RECORDS.get(code);
  if (hit && Date.now() - hit.at < 300000) return hit.record;
  if (PRODUCT_INFLIGHT.has(code)) return PRODUCT_INFLIGHT.get(code);
  const promise = readProductCatalogue(code);
  PRODUCT_INFLIGHT.set(code, promise);
  try {
    const record = await promise;
    if (PRODUCT_RECORDS.size >= 64) PRODUCT_RECORDS.delete(PRODUCT_RECORDS.keys().next().value);
    PRODUCT_RECORDS.set(code, {at: Date.now(), record});
    return record;
  } finally { PRODUCT_INFLIGHT.delete(code); }
}

async function readProductCatalogue(code) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,brands,last_modified_t`;
  const response = await fetch(url, {method: "GET", redirect: "manual", signal: AbortSignal.timeout(5000),
    headers: {"User-Agent": "Telegraph-FactWire-Product/2.0 (zkasuran; public catalogue verification)", "Accept": "application/json"}});
  if (![200, 404].includes(response.status) || !/application\/json/i.test(response.headers.get("content-type") || "")) throw new Error(`Catalogue response was not readable JSON (HTTP ${response.status}).`);
  if (Number(response.headers.get("content-length") || 0) > 32768) throw new Error("Catalogue response exceeds 32 KiB.");
  const reader = response.body.getReader();
  const chunks = [];
  let count = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > 32768) throw new Error("Catalogue response exceeds 32 KiB.");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const bytes = new Uint8Array(count);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const data = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
  const record = {url, sha256, retrieved_at: new Date().toISOString()};
  if (data.status === 0 && data.code === code) return {...record, status: "not_found"};
  const reported = data.product?.code;
  const sameTradeItem = reported === code || (typeof reported === "string" && /^(?:\d{8}|\d{12,14})$/.test(reported) &&
    validGtin(reported) && reported.padStart(14, "0") === code.padStart(14, "0"));
  if (response.status !== 200 || data.status !== 1 || data.code !== reported || !sameTradeItem) throw new Error("Catalogue identifier or status does not match the request.");
  const product = data.product;
  if (typeof product.product_name !== "string" || !product.product_name.trim() || product.product_name.length > 1000 ||
      (product.brands !== undefined && (typeof product.brands !== "string" || product.brands.length > 1000))) throw new Error("Catalogue fields are missing or malformed.");
  return {...record, status: "found", product: {code: reported, product_name: product.product_name,
    ...(product.brands !== undefined ? {brands: product.brands} : {}),
    ...(Number.isSafeInteger(product.last_modified_t) && product.last_modified_t >= 0 ? {last_modified_t: product.last_modified_t} : {})}};
}
// Source-available audit patch for zkasuran. No competing redistribution grant.
// FAR quotations: U.S. government text. GSA permits copying and distribution.
const FAR_REUSE = "GSA: Most material on our site is free of copyright and may be copied and distributed without permission.";
const FAR_POLICY = "https://www.gsa.gov/website-information/website-policies";
// Actual fetched, dated government XML; an exact version cache, never a current-version assertion.
const FAR_SNAPSHOTS = {"2026-10-29/52.232-1":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.232-1\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.232-1&quot;,&quot;citation&quot;:&quot;48 CFR 52.232-1&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.232-1&quot;}\">\n<HEAD>52.232-1 Payments.</HEAD>\n<P>As prescribed in 32.111(a)(1), insert the following clause, appropriately modified with respect to payment due date in accordance with agency regulations, in solicitations and contracts when a fixed-price supply contract, a fixed-price service contract, or a contract for nonregulated communication services is contemplated:</P>\n<EXTRACT>\n<HD1>Payments (APR 1984)\n</HD1>\n<P>The Government shall pay the Contractor, upon the submission of proper invoices or vouchers, the prices stipulated in this contract for supplies delivered and accepted or services rendered and accepted, less any deductions provided in this contract. Unless otherwise specified in this contract, payment shall be made on partial deliveries accepted by the Government if—</P>\n<P>(a) The amount due on the deliveries warrants it; or</P>\n<P>(b) The Contractor requests it and the amount due on the deliveries is at least $1,000 or 50 percent of the total contract price.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 56 FR 41744, Aug. 22, 1991]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:18.330890+00:00","sha256":"af8f7d1e91f1e9d8ff5b3d3de7df9401d86f499a09e20c8f7413bf308daf41ea"},"2026-10-29/52.232-25":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.232-25\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.232-25&quot;,&quot;citation&quot;:&quot;48 CFR 52.232-25&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.232-25&quot;}\">\n<HEAD>52.232-25 Prompt payment.</HEAD>\n<P>As prescribed in 32.908(c), insert the following clause:</P>\n<EXTRACT>\n<HD1>Prompt Payment (JAN 2017)\n</HD1>\n<P>Notwithstanding any other payment clause in this contract, the Government will make invoice payments under the terms and conditions specified in this clause. The Government considers payment as being made on the day a check is dated or the date of an electronic funds transfer (EFT). Definitions of pertinent terms are set forth in sections 2.101, 32.001, and 32.902 of the Federal Acquisition Regulation. All days referred to in this clause are calendar days, unless otherwise specified. (However, see paragraph (a)(4) of this clause concerning payments due on Saturdays, Sundays, and legal holidays.)</P>\n<P>(a) <I>Invoice payments</I>—(1) <I>Due date.</I> (i) Except as indicated in paragraphs (a)(2) and (c) of this clause, the due date for making invoice payments by the designated payment office is the later of the following two events:</P>\n<P>(A) The 30th day after the designated billing office receives a proper invoice from the Contractor (except as provided in paragraph (a)(1)(ii) of this clause).</P>\n<P>(B) The 30th day after Government acceptance of supplies delivered or services performed. For a final invoice, when the payment amount is subject to contract settlement actions, acceptance is deemed to occur on the effective date of the contract settlement.</P>\n<P>(ii) If the designated billing office fails to annotate the invoice with the actual date of receipt at the time of receipt, the invoice payment due date is the 30th day after the date of the Contractor's invoice, provided the designated billing office receives a proper invoice and there is no disagreement over quantity, quality, or Contractor compliance with contract requirements.</P>\n<P>(2) <I>Certain food products and other payments.</I> (i) Due dates on Contractor invoices for meat, meat food products, or fish; perishable agricultural commodities; and dairy products, edible fats or oils, and food products prepared from edible fats or oils are—</P>\n<P>(A) For meat or meat food products, as defined in section 2(a)(3) of the Packers and Stockyard Act of 1921 (7 U.S.C. 182(3)), and as further defined in Pub. L. 98-181, including any edible fresh or frozen poultry meat, any perishable poultry meat food product, fresh eggs, and any perishable egg product, as close as possible to, but not later than, the 7th day after product delivery.</P>\n<P>(B) For fresh or frozen fish, as defined in section 204(3) of the Fish and Seafood Promotion Act of 1986 (16 U.S.C. 4003(3)), as close as possible to, but not later than, the 7th day after product delivery.</P>\n<P>(C) For perishable agricultural commodities, as defined in section 1(4) of the Perishable Agricultural Commodities Act of 1930 (7 U.S.C. 499a(4)), as close as possible to, but not later than, the 10th day after product delivery, unless another date is specified in the contract.</P>\n<P>(D) For dairy products, as defined in section 111(e) of the Dairy Production Stabilization Act of 1983 (7 U.S.C. 4502(e)), edible fats or oils, and food products prepared from edible fats or oils, as close as possible to, but not later than, the 10th day after the date on which a proper invoice has been received. Liquid milk, cheese, certain processed cheese products, butter, yogurt, ice cream, mayonnaise, salad dressings, and other similar products, fall within this classification. Nothing in the Act limits this classification to refrigerated products. When questions arise regarding the proper classification of a specific product, prevailing industry practices will be followed in specifying a contract payment due date. The burden of proof that a classification of a specific product is, in fact, prevailing industry practice is upon the Contractor making the representation.</P>\n<P>(ii) If the contract does not require submission of an invoice for payment (<I>e.g.,</I> periodic lease payments), the due date will be as specified in the contract.</P>\n<P>(3) <I>Contractor's invoice.</I> The Contractor shall prepare and submit invoices to the designated billing office specified in the contract. A proper invoice must include the items listed in paragraphs (a)(3)(i) through (a)(3)(x) of this clause. If the invoice does not comply with these requirements, the designated billing office will return it within 7 days after receipt (3 days for meat, meat food products, or fish; 5 days for perishable agricultural commodities, dairy products, edible fats or oils, and food products prepared from edible fats or oils), with the reasons why it is not a proper invoice. The Government will take into account untimely notification when computing any interest penalty owed the Contractor.</P>\n<P>(i) Name and address of the Contractor.</P>\n<P>(ii) Invoice date and invoice number. (The Contractor should date invoices as close as possible to the date of the mailing or transmission.)</P>\n<P>(iii) Contract number or other authorization for supplies delivered or services performed (including order number and line item number).</P>\n<P>(iv) Description, quantity, unit of measure, unit price, and extended price of supplies delivered or services performed.</P>\n<P>(v) Shipping and payment terms (<I>e.g.,</I> shipment number and date of shipment, discount for prompt payment terms). Bill of lading number and weight of shipment will be shown for shipments on Government bills of lading.</P>\n<P>(vi) Name and address of Contractor official to whom payment is to be sent (must be the same as that in the contract or in a proper notice of assignment).</P>\n<P>(vii) Name (where practicable), title, phone number, and mailing address of person to notify in the event of a defective invoice.</P>\n<P>(viii) Taxpayer Identification Number (TIN). The Contractor shall include its TIN on the invoice only if required elsewhere in this contract.</P>\n<P>(ix) Electronic funds transfer (EFT) banking information.</P>\n<P>(A) The Contractor shall include EFT banking information on the invoice only if required elsewhere in this contract.</P>\n<P>(B) If EFT banking information is not required to be on the invoice, in order for the invoice to be a proper invoice, the Contractor shall have submitted correct EFT banking information in accordance with the applicable solicitation provision (<I>e.g.,</I> 52.232-38, Submission of Electronic Funds Transfer Information with Offer), contract clause (<I>e.g.,</I> 52.232-33, Payment by Electronic Funds Transfer—System for Award Management, or 52.232-34, Payment by Electronic Funds Transfer—Other Than System for Award Management), or applicable agency procedures.</P>\n<P>(C) EFT banking information is not required if the Government waived the requirement to pay by EFT.</P>\n<P>(x) Any other information or documentation required by the contract (<I>e.g.,</I> evidence of shipment).</P>\n<P>(4) <I>Interest penalty.</I> The designated payment office will pay an interest penalty automatically, without request from the Contractor, if payment is not made by the due date and the conditions listed in paragraphs (a)(4)(i) through (a)(4)(iii) of this clause are met, if applicable. However, when the due date falls on a Saturday, Sunday, or legal holiday, the designated payment office may make payment on the following working day without incurring a late payment interest penalty.</P>\n<P>(i) The designated billing office received a proper invoice.</P>\n<P>(ii) The Government processed a receiving report or other Government documentation authorizing payment, and there was no disagreement over quantity, quality, or Contractor compliance with any contract term or condition.</P>\n<P>(iii) In the case of a final invoice for any balance of funds due the Contractor for supplies delivered or services performed, the amount was not subject to further contract settlement actions between the Government and the Contractor.</P>\n<P>(5) <I>Computing penalty amount.</I> The Government will compute the interest penalty in accordance with the Office of Management and Budget prompt payment regulations at 5 CFR part 1315.</P>\n<P>(i) For the sole purpose of computing an interest penalty that might be due the Contractor, Government acceptance is deemed to occur constructively on the 7th day (unless otherwise specified in this contract) after the Contractor delivers the supplies or performs the services in accordance with the terms and conditions of the contract, unless there is a disagreement over quantity, quality, or Contractor compliance with a contract provision. If actual acceptance occurs within the constructive acceptance period, the Government will base the determination of an interest penalty on the actual date of acceptance. The constructive acceptance requirement does not, however, compel Government officials to accept supplies or services, perform contract administration functions, or make payment prior to fulfilling their responsibilities.</P>\n<P>(ii) The prompt payment regulations at 5 CFR 1315.10(c) do not require the Government to pay interest penalties if payment delays are due to disagreement between the Government and the Contractor over the payment amount or other issues involving contract compliance, or on amounts temporarily withheld or retained in accordance with the terms of the contract. The Government and the Contractor shall resolve claims involving disputes and any interest that may be payable in accordance with the clause at FAR 52.233-1, Disputes.</P>\n<P>(6) <I>Discounts for prompt payment.</I> The designated payment office will pay an interest penalty automatically, without request from the Contractor, if the Government takes a discount for prompt payment improperly. The Government will calculate the interest penalty in accordance with the prompt payment regulations at 5 CFR part 1315.</P>\n<P>(7) <I>Additional interest penalty.</I> (i) The designated payment office will pay a penalty amount, calculated in accordance with the prompt payment regulations at 5 CFR part 1315 in addition to the interest penalty amount only if—</P>\n<P>(A) The Government owes an interest penalty of $1 or more;</P>\n<P>(B) The designated payment office does not pay the interest penalty within 10 days after the date the invoice amount is paid; and</P>\n<P>(C) The Contractor makes a written demand to the designated payment office for additional penalty payment, in accordance with paragraph (a)(7)(ii) of this clause, postmarked not later than 40 days after the invoice amount is paid.</P>\n<P>(ii)(A) The Contractor shall support written demands for additional penalty payments with the following data. The Government will not request any additional data. The Contractor shall—</P>\n<P>(<I>1</I>) Specifically assert that late payment interest is due under a specific invoice, and request payment of all overdue late payment interest penalty and such additional penalty as may be required;</P>\n<P>(<I>2</I>) Attach a copy of the invoice on which the unpaid late payment interest is due; and</P>\n<P>(<I>3</I>) State that payment of the principal has been received, including the date of receipt.</P>\n<P>(B) If there is no postmark or the postmark is illegible—</P>\n<P>(<I>1</I>) The designated payment office that receives the demand will annotate it with the date of receipt, provided the demand is received on or before the 40th day after payment was made; or</P>\n<P>(<I>2</I>) If the designated payment office fails to make the required annotation, the Government will determine the demand's validity based on the date the Contractor has placed on the demand, provided such date is no later than the 40th day after payment was made.</P>\n<P>(iii) The additional penalty does not apply to payments regulated by other Government regulations (<I>e.g.,</I> payments under utility contracts subject to tariffs and regulation).</P>\n<P>(b) <I>Contract financing payment.</I> If this contract provides for contract financing, the Government will make contract financing payments in accordance with the applicable contract financing clause.</P>\n<P>(c) <I>Fast payment procedure due dates.</I> If this contract contains the clause at 52.213-1, Fast Payment Procedure, payments will be made within 15 days after the date of receipt of the invoice.</P>\n<P>(d) <I>Overpayments.</I> If the Contractor becomes aware of a duplicate contract financing or invoice payment or that the Government has otherwise overpaid on a contract financing or invoice payment, the Contractor shall—</P>\n<P>(1) Remit the overpayment amount to the payment office cited in the contract along with a description of the overpayment including the—</P>\n<P>(i) Circumstances of the overpayment (<I>e.g.</I>, duplicate payment, erroneous payment, liquidation errors, date(s) of overpayment);</P>\n<P>(ii) Affected contract number and delivery order number if applicable;</P>\n<P>(iii) Affected line item or subline item, if applicable; and</P>\n<P>(iv) Contractor point of contact.</P>\n<P>(2) Provide a copy of the remittance and supporting documentation to the Contracting Officer.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (FEB 2002). As prescribed in 32.908(c)(3), add the following paragraph (e) to the basic clause:</P>\n<EXTRACT>\n<P>(e) <I>Invoices for interim payments.</I> For interim payments under this cost-reimbursement contract for services—</P>\n<P>(1) Paragraphs (a)(2), (a)(3), (a)(4)(ii), (a)(4)(iii), and (a)(5)(i) do not apply;</P>\n<P>(2) For purposes of computing late payment interest penalties that may apply, the due date for payment is the 30th day after the designated billing office receives a proper invoice; and</P>\n<P>(3) The contractor shall submit invoices for interim payments in accordance with paragraph (a) of FAR 52.216-7, Allowable Cost and Payment. If the invoice does not comply with contract requirements, it will be returned within 7 days after the date the designated billing office received the invoice.</P></EXTRACT>\n<CITA TYPE=\"N\">[66 FR 65361, Dec. 18, 2001, as amended at 68 FR 56684, Oct. 1, 2003; 73 FR 54006, Sept. 17, 2008; 78 FR 37683, June 21, 2013; 82 FR 4715, Jan. 13, 2017]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:23.332179+00:00","sha256":"2d70f72c42da8b67ed17fbfca55cefdcedd1c24ecbdfc37f9f526bbf8c29eefc"},"2026-10-29/52.212-4":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.212-4\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.212-4&quot;,&quot;citation&quot;:&quot;48 CFR 52.212-4&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.212-4&quot;}\">\n<HEAD>52.212-4 Contract Terms and Conditions—Commercial Products and Commercial Services.</HEAD>\n<P>As prescribed in 12.301(b)(3), insert the following clause:</P>\n<EXTRACT>\n<HD1>Contract Terms and Conditions—Commercial Products and Commercial Services (NOV 2023)\n</HD1>\n<P>(a) <I>Inspection/Acceptance.</I> The Contractor shall only tender for acceptance those items that conform to the requirements of this contract. The Government reserves the right to inspect or test any supplies or services that have been tendered for acceptance. The Government may require repair or replacement of nonconforming supplies or reperformance of nonconforming services at no increase in contract price. If repair/replacement or reperformance will not correct the defects or is not possible, the Government may seek an equitable price reduction or adequate consideration for acceptance of nonconforming supplies or services. The Government must exercise its postacceptance rights (1) within a reasonable time after the defect was discovered or should have been discovered; and (2) before any substantial change occurs in the condition of the item, unless the change is due to the defect in the item.</P>\n<P>(b) <I>Assignment.</I> The Contractor or its assignee may assign its rights to receive payment due as a result of performance of this contract to a bank, trust company, or other financing institution, including any Federal lending agency in accordance with the Assignment of Claims Act (31 U.S.C. 3727). However, when a third party makes payment (<I>e.g.,</I> use of the Governmentwide commercial purchase card), the Contractor may not assign its rights to receive payment under this contract.</P>\n<P>(c) <I>Changes.</I> Changes in the terms and conditions of this contract may be made only by written agreement of the parties.</P>\n<P>(d) <I>Disputes.</I> This contract is subject to 41 U.S.C. chapter 71, Contract Disputes. Failure of the parties to this contract to reach agreement on any request for equitable adjustment, claim, appeal or action arising under or relating to this contract shall be a dispute to be resolved in accordance with the clause at Federal Acquisition Regulation (FAR) 52.233-1, Disputes, which is incorporated herein by reference. The Contractor shall proceed diligently with performance of this contract, pending final resolution of any dispute arising under the contract.</P>\n<P>(e) <I>Definitions.</I> The clause at FAR 52.202-1, Definitions, is incorporated herein by reference.</P>\n<P>(f) <I>Excusable delays.</I> The Contractor shall be liable for default unless nonperformance is caused by an occurrence beyond the reasonable control of the Contractor and without its fault or negligence such as, acts of God or the public enemy, acts of the Government in either its sovereign or contractual capacity, fires, floods, epidemics, quarantine restrictions, strikes, unusually severe weather, and delays of common carriers. The Contractor shall notify the Contracting Officer in writing as soon as it is reasonably possible after the commencement of any excusable delay, setting forth the full particulars in connection therewith, shall remedy such occurrence with all reasonable dispatch, and shall promptly give written notice to the Contracting Officer of the cessation of such occurrence.</P>\n<P>(g) <I>Invoice.</I> (1) The Contractor shall submit an original invoice and three copies (or electronic invoice, if authorized) to the address designated in the contract to receive invoices. An invoice must include—</P>\n<P>(i) Name and address of the Contractor;</P>\n<P>(ii) Invoice date and number;</P>\n<P>(iii) Contract number, line item number and, if applicable, the order number;</P>\n<P>(iv) Description, quantity, unit of measure, unit price and extended price of the items delivered;</P>\n<P>(v) Shipping number and date of shipment, including the bill of lading number and weight of shipment if shipped on Government bill of lading;</P>\n<P>(vi) Terms of any discount for prompt payment offered;</P>\n<P>(vii) Name and address of official to whom payment is to be sent;</P>\n<P>(viii) Name, title, and phone number of person to notify in event of defective invoice; and</P>\n<P>(ix) Taxpayer Identification Number (TIN). The Contractor shall include its TIN on the invoice only if required elsewhere in this contract.</P>\n<P>(x) Electronic funds transfer (EFT) banking information.</P>\n<P>(A) The Contractor shall include EFT banking information on the invoice only if required elsewhere in this contract.</P>\n<P>(B) If EFT banking information is not required to be on the invoice, in order for the invoice to be a proper invoice, the Contractor shall have submitted correct EFT banking information in accordance with the applicable solicitation provision, contract clause (<I>e.g.,</I> 52.232-33, Payment by Electronic Funds Transfer— System for Award Management, or 52.232-34, Payment by Electronic Funds Transfer—Other Than System for Award Management), or applicable agency procedures.</P>\n<P>(C) EFT banking information is not required if the Government waived the requirement to pay by EFT.</P>\n<P>(2) Invoices will be handled in accordance with the Prompt Payment Act (31 U.S.C. 3903) and Office of Management and Budget (OMB) prompt payment regulations at 5 CFR part 1315.</P>\n<P>(h) <I>Patent indemnity.</I> The Contractor shall indemnify the Government and its officers, employees and agents against liability, including costs, for actual or alleged direct or contributory infringement of, or inducement to infringe, any United States or foreign patent, trademark or copyright, arising out of the performance of this contract, provided the Contractor is reasonably notified of such claims and proceedings.</P>\n<P>(i) <I>Payment</I>—(1) <I>Items accepted.</I> Payment shall be made for items accepted by the Government that have been delivered to the delivery destinations set forth in this contract.</P>\n<P>(2) <I>Prompt payment.</I> The Government will make payment in accordance with the Prompt Payment Act (31 U.S.C. 3903) and prompt payment regulations at 5 CFR part 1315.</P>\n<P>(3) <I>Electronic Funds Transfer (EFT).</I> If the Government makes payment by EFT, see 52.212-5(b) for the appropriate EFT clause.</P>\n<P>(4) <I>Discount.</I> In connection with any discount offered for early payment, time shall be computed from the date of the invoice. For the purpose of computing the discount earned, payment shall be considered to have been made on the date which appears on the payment check or the specified payment date if an electronic funds transfer payment is made.</P>\n<P>(5) <I>Overpayments.</I> If the Contractor becomes aware of a duplicate contract financing or invoice payment or that the Government has otherwise overpaid on a contract financing or invoice payment, the Contractor shall—</P>\n<P>(i) Remit the overpayment amount to the payment office cited in the contract along with a description of the overpayment including the—</P>\n<P>(A) Circumstances of the overpayment (<I>e.g.</I>, duplicate payment, erroneous payment, liquidation errors, date(s) of overpayment);</P>\n<P>(B) Affected contract number and delivery order number, if applicable;</P>\n<P>(C) Affected line item or subline item, if applicable; and</P>\n<P>(D) Contractor point of contact.</P>\n<P>(ii) Provide a copy of the remittance and supporting documentation to the Contracting Officer.</P>\n<P>(6) <I>Interest.</I> (i) All amounts that become payable by the Contractor to the Government under this contract shall bear simple interest from the date due until paid unless paid within 30 days of becoming due. The interest rate shall be the interest rate established by the Secretary of the Treasury as provided in 41 U.S.C. 7109, which is applicable to the period in which the amount becomes due, as provided in (i)(6)(v) of this clause, and then at the rate applicable for each six-month period as fixed by the Secretary until the amount is paid.</P>\n<P>(ii) The Government may issue a demand for payment to the Contractor upon finding a debt is due under the contract.</P>\n<P>(iii) <I>Final decisions.</I> The Contracting Officer will issue a final decision as required by 33.211 if—</P>\n<P>(A) The Contracting Officer and the Contractor are unable to reach agreement on the existence or amount of a debt within 30 days;</P>\n<P>(B) The Contractor fails to liquidate a debt previously demanded by the Contracting Officer within the timeline specified in the demand for payment unless the amounts were not repaid because the Contractor has requested an installment payment agreement; or</P>\n<P>(C) The Contractor requests a deferment of collection on a debt previously demanded by the Contracting Officer (see 32.607-2).</P>\n<P>(iv) If a demand for payment was previously issued for the debt, the demand for payment included in the final decision shall identify the same due date as the original demand for payment.</P>\n<P>(v) Amounts shall be due at the earliest of the following dates:</P>\n<P>(A) The date fixed under this contract.</P>\n<P>(B) The date of the first written demand for payment, including any demand for payment resulting from a default termination.</P>\n<P>(vi) The interest charge shall be computed for the actual number of calendar days involved beginning on the due date and ending on—</P>\n<P>(A) The date on which the designated office receives payment from the Contractor;</P>\n<P>(B) The date of issuance of a Government check to the Contractor from which an amount otherwise payable has been withheld as a credit against the contract debt; or</P>\n<P>(C) The date on which an amount withheld and applied to the contract debt would otherwise have become payable to the Contractor.</P>\n<P>(vii) The interest charge made under this clause may be reduced under the procedures prescribed in FAR 32.608-2 in effect on the date of this contract.</P>\n<P>(j) <I>Risk of loss.</I> Unless the contract specifically provides otherwise, risk of loss or damage to the supplies provided under this contract shall remain with the Contractor until, and shall pass to the Government upon:</P>\n<P>(1) Delivery of the supplies to a carrier, if transportation is f.o.b. origin; or</P>\n<P>(2) Delivery of the supplies to the Government at the destination specified in the contract, if transportation is f.o.b. destination.</P>\n<P>(k) <I>Taxes.</I> The contract price includes all applicable Federal, State, and local taxes and duties.</P>\n<P>(l) <I>Termination for the Government's convenience.</I> The Government reserves the right to terminate this contract, or any part hereof, for its sole convenience. In the event of such termination, the Contractor shall immediately stop all work hereunder and shall immediately cause any and all of its suppliers and subcontractors to cease work. Subject to the terms of this contract, the Contractor shall be paid a percentage of the contract price reflecting the percentage of the work performed prior to the notice of termination, plus reasonable charges the Contractor can demonstrate to the satisfaction of the Government using its standard record keeping system, have resulted from the termination. The Contractor shall not be required to comply with the cost accounting standards or contract cost principles for this purpose. This paragraph does not give the Government any right to audit the Contractor's records. The Contractor shall not be paid for any work performed or costs incurred which reasonably could have been avoided.</P>\n<P>(m) <I>Termination for cause.</I> The Government may terminate this contract, or any part hereof, for cause in the event of any default by the Contractor, or if the Contractor fails to comply with any contract terms and conditions, or fails to provide the Government, upon request, with adequate assurances of future performance. In the event of termination for cause, the Government shall not be liable to the Contractor for any amount for supplies or services not accepted, and the Contractor shall be liable to the Government for any and all rights and remedies provided by law. If it is determined that the Government improperly terminated this contract for default, such termination shall be deemed a termination for convenience.</P>\n<P>(n) <I>Title.</I> Unless specified elsewhere in this contract, title to items furnished under this contract shall pass to the Government upon acceptance, regardless of when or where the Government takes physical possession.</P>\n<P>(o) <I>Warranty.</I> The Contractor warrants and implies that the items delivered hereunder are merchantable and fit for use for the particular purpose described in this contract.</P>\n<P>(p) <I>Limitation of liability.</I> Except as otherwise provided by an express warranty, the Contractor will not be liable to the Government for consequential damages resulting from any defect or deficiencies in accepted items.</P>\n<P>(q) <I>Other compliances.</I> The Contractor shall comply with all applicable Federal, State and local laws, executive orders, rules and regulations applicable to its performance under this contract.</P>\n<P>(r) <I>Compliance with laws unique to Government contracts.</I> The Contractor agrees to comply with 31 U.S.C. 1352 relating to limitations on the use of appropriated funds to influence certain Federal contracts; 18 U.S.C. 431 relating to officials not to benefit; 40 U.S.C. chapter 37, Contract Work Hours and Safety Standards; 41 U.S.C. chapter 87, Kickbacks; 49 U.S.C. 40118, Fly American; and 41 U.S.C. chapter 21 relating to procurement integrity.</P>\n<P>(s) <I>Order of precedence.</I> Any inconsistencies in this solicitation or contract shall be resolved by giving precedence in the following order: (1) the schedule of supplies/services; (2) The Assignments, Disputes, Payments, Invoice, Other Compliances, Compliance with Laws Unique to Government Contracts, and Unauthorized Obligations paragraphs of this clause; (3) the clause at 52.212-5; (4) addenda to this solicitation or contract, including any license agreements for computer software; (5) solicitation provisions if this is a solicitation; (6) other paragraphs of this clause; (7) the Standard Form 1449; (8) other documents, exhibits, and attachments; and (9) the specification.</P>\n<P>(t) [Reserved]</P>\n<P>(u) <I>Unauthorized Obligations.</I> (1) Except as stated in paragraph (u)(2) of this clause, when any supply or service acquired under this contract is subject to any End User License Agreement (EULA), Terms of Service (TOS), or similar legal instrument or agreement, that includes any clause requiring the Government to indemnify the Contractor or any person or entity for damages, costs, fees, or any other loss or liability that would create an Anti-Deficiency Act violation (31 U.S.C. 1341), the following shall govern:</P>\n<P>(i) Any such clause is unenforceable against the Government.</P>\n<P>(ii) Neither the Government nor any Government authorized end user shall be deemed to have agreed to such clause by virtue of it appearing in the EULA, TOS, or similar legal instrument or agreement. If the EULA, TOS, or similar legal instrument or agreement is invoked through an “I agree” click box or other comparable mechanism (<I>e.g.,</I> “click-wrap” or “browse-wrap” agreements), execution does not bind the Government or any Government authorized end user to such clause.</P>\n<P>(iii) Any such clause is deemed to be stricken from the EULA, TOS, or similar legal instrument or agreement.</P>\n<P>(2) Paragraph (u)(1) of this clause does not apply to indemnification by the Government that is expressly authorized by statute and specifically authorized under applicable agency regulations and procedures.</P></EXTRACT>\n<P>(v) <I>Incorporation by reference.</I> The Contractor's representations and certifications, including those completed electronically via the System for Award Management (SAM), are incorporated by reference into the contract.</P>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (NOV 2021). When a time-and-materials or labor-hour contract is contemplated, substitute the following paragraphs (a), (e), (i), (l), and (m) for those in the basic clause.</P>\n<EXTRACT>\n<P>(a) <I>Inspection/Acceptance.</I> (1) The Government has the right to inspect and test all materials furnished and services performed under this contract, to the extent practicable at all places and times, including the period of performance, and in any event before acceptance. The Government may also inspect the plant or plants of the Contractor or any subcontractor engaged in contract performance. The Government will perform inspections and tests in a manner that will not unduly delay the work.</P>\n<P>(2) If the Government performs inspection or tests on the premises of the Contractor or a subcontractor, the Contractor shall furnish and shall require subcontractors to furnish all reasonable facilities and assistance for the safe and convenient performance of these duties.</P>\n<P>(3) Unless otherwise specified in the contract, the Government will accept or reject services and materials at the place of delivery as promptly as practicable after delivery, and they will be presumed accepted 60 days after the date of delivery, unless accepted earlier.</P>\n<P>(4) At any time during contract performance, but not later than 6 months (or such other time as may be specified in the contract) after acceptance of the services or materials last delivered under this contract, the Government may require the Contractor to replace or correct services or materials that at time of delivery failed to meet contract requirements. Except as otherwise specified in paragraph (a)(6) of this clause, the cost of replacement or correction shall be determined under paragraph (i) of this clause, but the “hourly rate” for labor hours incurred in the replacement or correction shall be reduced to exclude that portion of the rate attributable to profit. Unless otherwise specified below, the portion of the “hourly rate” attributable to profit shall be 10 percent. The Contractor shall not tender for acceptance materials and services required to be replaced or corrected without disclosing the former requirement for replacement or correction, and, when required, shall disclose the corrective action taken. [<I>Insert portion of labor rate attributable to profit.</I>]</P>\n<P>(5)(i) If the Contractor fails to proceed with reasonable promptness to perform required replacement or correction, and if the replacement or correction can be performed within the ceiling price (or the ceiling price as increased by the Government), the Government may—</P>\n<P>(A) By contract or otherwise, perform the replacement or correction, charge to the Contractor any increased cost, or deduct such increased cost from any amounts paid or due under this contract; or</P>\n<P>(B) Terminate this contract for cause.</P>\n<P>(ii) Failure to agree to the amount of increased cost to be charged to the Contractor shall be a dispute under the Disputes clause of the contract.</P>\n<P>(6) Notwithstanding paragraphs (a)(4) and (5) above, the Government may at any time require the Contractor to remedy by correction or replacement, without cost to the Government, any failure by the Contractor to comply with the requirements of this contract, if the failure is due to—</P>\n<P>(i) Fraud, lack of good faith, or willful misconduct on the part of the Contractor's managerial personnel; or</P>\n<P>(ii) The conduct of one or more of the Contractor's employees selected or retained by the Contractor after any of the Contractor's managerial personnel has reasonable grounds to believe that the employee is habitually careless or unqualified.</P>\n<P>(7) This clause applies in the same manner and to the same extent to corrected or replacement materials or services as to materials and services originally delivered under this contract.</P>\n<P>(8) The Contractor has no obligation or liability under this contract to correct or replace materials and services that at time of delivery do not meet contract requirements, except as provided in this clause or as may be otherwise specified in the contract.</P>\n<P>(9) Unless otherwise specified in the contract, the Contractor's obligation to correct or replace Government-furnished property shall be governed by the clause pertaining to Government property.</P>\n<P>(e) <I>Definitions.</I> (1) The clause at FAR 52.202-1, Definitions, is incorporated herein by reference. As used in this clause—</P>\n<P>(i) <I>Direct materials</I> means those materials that enter directly into the end product, or that are used or consumed directly in connection with the furnishing of the end product or service.</P>\n<P>(ii) <I>Hourly rate</I> means the rate(s) prescribed in the contract for payment for labor that meets the labor category qualifications of a labor category specified in the contract that are—</P>\n<P>(A) Performed by the contractor;</P>\n<P>(B) Performed by the subcontractors; or</P>\n<P>(C) Transferred between divisions, subsidiaries, or affiliates of the contractor under a common control.</P>\n<P>(iii) <I>Materials</I> means—</P>\n<P>(A) Direct materials, including supplies transferred between divisions, subsidiaries, or affiliates of the contractor under a common control;</P>\n<P>(B) Subcontracts for supplies and incidental services for which there is not a labor category specified in the contract;</P>\n<P>(C) Other direct costs (<I>e.g.</I>, incidental services for which there is not a labor category specified in the contract, travel, computer usage charges, etc.);</P>\n<P>(D) The following subcontracts for services which are specifically excluded from the hourly rate: [<I>Insert any subcontracts for services to be excluded from the hourly rates prescribed in the schedule.</I>]; and</P>\n<P>(E) Indirect costs specifically provided for in this clause.</P>\n<P>(iv) <I>Subcontract</I> means any contract, as defined in FAR Subpart 2.1, entered into with a subcontractor to furnish supplies or services for performance of the prime contract or a subcontract including transfers between divisions, subsidiaries, or affiliates of a contractor or subcontractor. It includes, but is not limited to, purchase orders, and changes and modifications to purchase orders.</P>\n<P>(i) <I>Payments.</I> (1) <I>Work performed.</I> The Government will pay the Contractor as follows upon the submission of commercial invoices approved by the Contracting Officer:</P>\n<P>(i) <I>Hourly rate.</I></P>\n<P>(A) The amounts shall be computed by multiplying the appropriate hourly rates prescribed in the contract by the number of direct labor hours performed. Fractional parts of an hour shall be payable on a prorated basis.</P>\n<P>(B) The rates shall be paid for all labor performed on the contract that meets the labor qualifications specified in the contract. Labor hours incurred to perform tasks for which labor qualifications were specified in the contract will not be paid to the extent the work is performed by individuals that do not meet the qualifications specified in the contract, unless specifically authorized by the Contracting Officer.</P>\n<P>(C) Invoices may be submitted once each month (or at more frequent intervals, if approved by the Contracting Officer) to the Contracting Officer or the authorized representative.</P>\n<P>(D) When requested by the Contracting Officer or the authorized representative, the Contractor shall substantiate invoices (including any subcontractor hours reimbursed at the hourly rate in the schedule) by evidence of actual payment, individual daily job timecards, records that verify the employees meet the qualifications for the labor categories specified in the contract, or other substantiation specified in the contract.</P>\n<P>(E) Unless the Schedule prescribes otherwise, the hourly rates in the Schedule shall not be varied by virtue of the Contractor having performed work on an overtime basis.</P>\n<P>(<I>1</I>) If no overtime rates are provided in the Schedule and the Contracting Officer approves overtime work in advance, overtime rates shall be negotiated.</P>\n<P>(<I>2</I>) Failure to agree upon these overtime rates shall be treated as a dispute under the Disputes clause of this contract.</P>\n<P>(<I>3</I>) If the Schedule provides rates for overtime, the premium portion of those rates will be reimbursable only to the extent the overtime is approved by the Contracting Officer.</P>\n<P>(ii) <I>Materials.</I></P>\n<P>(A) If the Contractor furnishes materials that meet the definition of a commercial product at FAR 2.101, the price to be paid for such materials shall not exceed the Contractor's established catalog or market price, adjusted to reflect the—</P>\n<P>(<I>1</I>) Quantities being acquired; and</P>\n<P>(<I>2</I>) Any modifications necessary because of contract requirements.</P>\n<P>(B) Except as provided for in paragraph (i)(1)(ii)(A) and (D)(2) of this clause, the Government will reimburse the Contractor the actual cost of materials (less any rebates, refunds, or discounts received by the contractor that are identifiable to the contract) provided the Contractor—</P>\n<P>(<I>1</I>) Has made payments for materials in accordance with the terms and conditions of the agreement or invoice; or</P>\n<P>(<I>2</I>) Makes these payments within 30 days of the submission of the Contractor's payment request to the Government and such payment is in accordance with the terms and conditions of the agreement or invoice.</P>\n<P>(C) To the extent able, the Contractor shall—</P>\n<P>(<I>1</I>) Obtain materials at the most advantageous prices available with due regard to securing prompt delivery of satisfactory materials; and</P>\n<P>(<I>2</I>) Give credit to the Government for cash and trade discounts, rebates, scrap, commissions, and other amounts that are identifiable to the contract.</P>\n<P>(D) <I>Other Costs.</I> Unless listed below, other direct and indirect costs will not be reimbursed.</P>\n<P>(<I>1</I>) <I>Other Direct Costs.</I> The Government will reimburse the Contractor on the basis of actual cost for the following, provided such costs comply with the requirements in paragraph (i)(1)(ii)(B) of this clause: [Insert each element of other direct costs (<I>e.g., travel, computer usage charges, etc. Insert “None” if no reimbursement for other direct costs will be provided. If this is an indefinite delivery contract, the Contracting Officer may insert “Each order must list separately the elements of other direct charge(s) for that order or, if no reimbursement for other direct costs will be provided, insert ‘None’”.</I>]</P>\n<P>(<I>2</I>) <I>Indirect Costs (Material Handling, Subcontract Administration, etc.</I>). The Government will reimburse the Contractor for indirect costs on a pro-rata basis over the period of contract performance at the following fixed price: [<I>Insert a fixed amount for the indirect costs and payment schedule. Insert “$0” if no fixed price reimbursement for indirect costs will be provided. (If this is an indefinite delivery contract, the Contracting Officer may insert “Each order must list separately the fixed amount for the indirect costs and payment schedule or, if no reimbursement for indirect costs, insert ‘None’).”</I>]</P>\n<P>(2) <I>Total cost.</I> It is estimated that the total cost to the Government for the performance of this contract shall not exceed the ceiling price set forth in the Schedule and the Contractor agrees to use its best efforts to perform the work specified in the Schedule and all obligations under this contract within such ceiling price. If at any time the Contractor has reason to believe that the hourly rate payments and material costs that will accrue in performing this contract in the next succeeding 30 days, if added to all other payments and costs previously accrued, will exceed 85 percent of the ceiling price in the Schedule, the Contractor shall notify the Contracting Officer giving a revised estimate of the total price to the Government for performing this contract with supporting reasons and documentation. If at any time during the performance of this contract, the Contractor has reason to believe that the total price to the Government for performing this contract will be substantially greater or less than the then stated ceiling price, the Contractor shall so notify the Contracting Officer, giving a revised estimate of the total price for performing this contract, with supporting reasons and documentation. If at any time during performance of this contract, the Government has reason to believe that the work to be required in performing this contract will be substantially greater or less than the stated ceiling price, the Contracting Officer will so advise the Contractor, giving the then revised estimate of the total amount of effort to be required under the contract.</P>\n<P>(3) <I>Ceiling price.</I> The Government will not be obligated to pay the Contractor any amount in excess of the ceiling price in the Schedule, and the Contractor shall not be obligated to continue performance if to do so would exceed the ceiling price set forth in the Schedule, unless and until the Contracting Officer notifies the Contractor in writing that the ceiling price has been increased and specifies in the notice a revised ceiling that shall constitute the ceiling price for performance under this contract. When and to the extent that the ceiling price set forth in the Schedule has been increased, any hours expended and material costs incurred by the Contractor in excess of the ceiling price before the increase shall be allowable to the same extent as if the hours expended and material costs had been incurred after the increase in the ceiling price.</P>\n<P>(4) <I>Access to records.</I> At any time before final payment under this contract, the Contracting Officer (or authorized representative) will have access to the following (access shall be limited to the listing below unless otherwise agreed to by the Contractor and the Contracting Officer):</P>\n<P>(i) Records that verify that the employees whose time has been included in any invoice meet the qualifications for the labor categories specified in the contract;</P>\n<P>(ii) For labor hours (including any subcontractor hours reimbursed at the hourly rate in the schedule), when timecards are required as substantiation for payment—</P>\n<P>(A) The original timecards (paper-based or electronic);</P>\n<P>(B) The Contractor's timekeeping procedures;</P>\n<P>(C) Contractor records that show the distribution of labor between jobs or contracts; and</P>\n<P>(D) Employees whose time has been included in any invoice for the purpose of verifying that these employees have worked the hours shown on the invoices.</P>\n<P>(iii) For material and subcontract costs that are reimbursed on the basis of actual cost—</P>\n<P>(A) Any invoices or subcontract agreements substantiating material costs; and</P>\n<P>(B) Any documents supporting payment of those invoices.</P>\n<P>(5) <I>Overpayments/Underpayments.</I> Each payment previously made shall be subject to reduction to the extent of amounts, on preceding invoices, that are found by the Contracting Officer not to have been properly payable and shall also be subject to reduction for overpayments or to increase for underpayments. The Contractor shall promptly pay any such reduction within 30 days unless the parties agree otherwise. The Government within 30 days will pay any such increases, unless the parties agree otherwise. The Contractor's payment will be made by check. If the Contractor becomes aware of a duplicate invoice payment or that the Government has otherwise overpaid on an invoice payment, the Contractor shall—</P>\n<P>(i) Remit the overpayment amount to the payment office cited in the contract along with a description of the overpayment including the—</P>\n<P>(A) Circumstances of the overpayment (<I>e.g.</I>, duplicate payment, erroneous payment, liquidation errors, date(s) of overpayment);</P>\n<P>(B) Affected contract number and delivery order number, if applicable;</P>\n<P>(C) Affected line item or subline item, if applicable; and</P>\n<P>(D) Contractor point of contact.</P>\n<P>(ii) Provide a copy of the remittance and supporting documentation to the Contracting Officer.</P>\n<P>(6)(i) All amounts that become payable by the Contractor to the Government under this contract shall bear simple interest from the date due until paid unless paid within 30 days of becoming due. The interest rate shall be the interest rate established by the Secretary of the Treasury, as provided in 41 U.S.C. 7109, which is applicable to the period in which the amount becomes due, and then at the rate applicable for each six month period as established by the Secretary until the amount is paid.</P>\n<P>(ii) The Government may issue a demand for payment to the Contractor upon finding a debt is due under the contract.</P>\n<P>(iii) <I>Final Decisions.</I> The Contracting Officer will issue a final decision as required by 33.211 if—</P>\n<P>(A) The Contracting Officer and the Contractor are unable to reach agreement on the existence or amount of a debt in a timely manner;</P>\n<P>(B) The Contractor fails to liquidate a debt previously demanded by the Contracting Officer within the timeline specified in the demand for payment unless the amounts were not repaid because the Contractor has requested an installment payment agreement; or</P>\n<P>(C) The Contractor requests a deferment of collection on a debt previously demanded by the Contracting Officer (see FAR 32.607-2).</P>\n<P>(iv) If a demand for payment was previously issued for the debt, the demand for payment included in the final decision shall identify the same due date as the original demand for payment.</P>\n<P>(v) Amounts shall be due at the earliest of the following dates:</P>\n<P>(A) The date fixed under this contract.</P>\n<P>(B) The date of the first written demand for payment, including any demand for payment resulting from a default termination.</P>\n<P>(vi) The interest charge shall be computed for the actual number of calendar days involved beginning on the due date and ending on—</P>\n<P>(A) The date on which the designated office receives payment from the Contractor;</P>\n<P>(B) The date of issuance of a Government check to the Contractor from which an amount otherwise payable has been withheld as a credit against the contract debt; or</P>\n<P>(C) The date on which an amount withheld and applied to the contract debt would otherwise have become payable to the Contractor.</P>\n<P>(vii) The interest charge made under this clause may be reduced under the procedures prescribed in FAR 32.608-2 in effect on the date of this contract.</P>\n<P>(viii) Upon receipt and approval of the invoice designated by the Contractor as the “completion invoice” and supporting documentation, and upon compliance by the Contractor with all terms of this contract, any outstanding balances will be paid within 30 days unless the parties agree otherwise. The completion invoice, and supporting documentation, shall be submitted by the Contractor as promptly as practicable following completion of the work under this contract, but in no event later than 1 year (or such longer period as the Contracting Officer may approve in writing) from the date of completion.</P>\n<P>(7) <I>Release of claim</I>s. The Contractor, and each assignee under an assignment entered into under this contract and in effect at the time of final payment under this contract, shall execute and deliver, at the time of and as a condition precedent to final payment under this contract, a release discharging the Government, its officers, agents, and employees of and from all liabilities, obligations, and claims arising out of or under this contract, subject only to the following exceptions.</P>\n<P>(i) Specified claims in stated amounts, or in estimated amounts if the amounts are not susceptible to exact statement by the Contractor.</P>\n<P>(ii) Claims, together with reasonable incidental expenses, based upon the liabilities of the Contractor to third parties arising out of performing this contract, that are not known to the Contractor on the date of the execution of the release, and of which the Contractor gives notice in writing to the Contracting Officer not more than 6 years after the date of the release or the date of any notice to the Contractor that the Government is prepared to make final payment, whichever is earlier.</P>\n<P>(iii) Claims for reimbursement of costs (other than expenses of the Contractor by reason of its indemnification of the Government against patent liability), including reasonable incidental expenses, incurred by the Contractor under the terms of this contract relating to patents.</P>\n<P>(8) <I>Prompt payment.</I> The Government will make payment in accordance with the Prompt Payment Act (31 U.S.C. 3903) and prompt payment regulations at 5 CFR part 1315.</P>\n<P>(9) <I>Electronic Funds Transfer (EFT</I>). If the Government makes payment by EFT, see 52.212-5(b) for the appropriate EFT clause.</P>\n<P>(10) <I>Discount.</I> In connection with any discount offered for early payment, time shall be computed from the date of the invoice. For the purpose of computing the discount earned, payment shall be considered to have been made on the date that appears on the payment check or the specified payment date if an electronic funds transfer payment is made.</P>\n<P>(l) <I>Termination for the Government's convenience.</I> The Government reserves the right to terminate this contract, or any part hereof, for its sole convenience. In the event of such termination, the Contractor shall immediately stop all work hereunder and shall immediately cause any and all of its suppliers and subcontractors to cease work. Subject to the terms of this contract, the Contractor shall be paid an amount for direct labor hours (as defined in the Schedule of the contract) determined by multiplying the number of direct labor hours expended before the effective date of termination by the hourly rate(s) in the contract, less any hourly rate payments already made to the Contractor plus reasonable charges the Contractor can demonstrate to the satisfaction of the Government using its standard record keeping system that have resulted from the termination. The Contractor shall not be required to comply with the cost accounting standards or contract cost principles for this purpose. This paragraph does not give the Government any right to audit the Contractor's records. The Contractor shall not be paid for any work performed or costs incurred that reasonably could have been avoided.</P>\n<P>(m) <I>Termination for cause.</I> The Government may terminate this contract, or any part hereof, for cause in the event of any default by the Contractor, or if the Contractor fails to comply with any contract terms and conditions, or fails to provide the Government, upon written request, with adequate assurances of future performance. Subject to the terms of this contract, the Contractor shall be paid an amount computed under paragraph (i) Payments of this clause, but the “hourly rate” for labor hours expended in furnishing work not delivered to or accepted by the Government shall be reduced to exclude that portion of the rate attributable to profit. Unless otherwise specified in paragraph (a)(4) of this clause, the portion of the “hourly rate” attributable to profit shall be 10 percent. In the event of termination for cause, the Contractor shall be liable to the Government for any and all rights and remedies provided by law. If it is determined that the Government improperly terminated this contract for default, such termination shall be deemed a termination for convenience.</P></EXTRACT>\n<CITA TYPE=\"N\">[60 FR 48254, Sept. 18, 1995]\n</CITA>\n<EDNOTE>\n<HED>Editorial Note:</HED><PSPACE>For <E T=\"04\">Federal Register</E> citations affecting section 52.212-4, see the List of CFR Sections Affected, which appears in the Finding Aids section of the printed volume and at <I>www.govinfo.gov.</I></PSPACE></EDNOTE>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:28.340382+00:00","sha256":"e05b6636edf3a3f5b442de9ea8714797f27c16504baa5afbde5753abbfefebb9"},"2026-10-29/52.215-2":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.215-2\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.215-2&quot;,&quot;citation&quot;:&quot;48 CFR 52.215-2&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.215-2&quot;}\">\n<HEAD>52.215-2 Audit and Records—Negotiation.</HEAD>\n<P>As prescribed in 15.209(b), insert the following clause:</P>\n<EXTRACT>\n<HD1>Audit and Records—Negotiation (JUN 2020)\n</HD1>\n<P>(a) As used in this clause, <I>records</I> includes books, documents, accounting procedures and practices, and other data, regardless of type and regardless of whether such items are in written form, in the form of computer data, or in any other form.</P>\n<P>(b) <I>Examination of costs.</I> If this is a cost-reimbursement, incentive, time-and-materials, labor-hour, or price redeterminable contract, or any combination of these, the Contractor shall maintain and the Contracting Officer, or an authorized representative of the Contracting Officer, shall have the right to examine and audit all records and other evidence sufficient to reflect properly all costs claimed to have been incurred or anticipated to be incurred directly or indirectly in performance of this contract. This right of examination shall include inspection at all reasonable times of the Contractor's plants, or parts of them, engaged in performing the contract.</P>\n<P>(c) <I>Certified cost or pricing data.</I> If the Contractor has been required to submit certified cost or pricing data in connection with any pricing action relating to this contract, the Contracting Officer, or an authorized representative of the Contracting Officer, in order to evaluate the accuracy, completeness, and currency of the certified cost or pricing data, shall have the right to examine and audit all of the Contractor's records, including computations and projections, related to—</P>\n<P>(1) The proposal for the contract, subcontract, or modification;</P>\n<P>(2) The discussions conducted on the proposal(s), including those related to negotiating;</P>\n<P>(3) Pricing of the contract, subcontract, or modification; or</P>\n<P>(4) Performance of the contract, subcontract or modification.</P>\n<P>(d) <I>Comptroller General.</I> (1) The Comptroller General of the United States, or an authorized representative, shall have access to and the right to examine any of the Contractor's directly pertinent records involving transactions related to this contract or a subcontract hereunder and to interview any current employee regarding such transactions.</P>\n<P>(2) This paragraph may not be construed to require the Contractor or subcontractor to create or maintain any record that the Contractor or subcontractor does not maintain in the ordinary course of business or pursuant to a provision of law.</P>\n<P>(e) <I>Reports.</I> If the Contractor is required to furnish cost, funding, or performance reports, the Contracting Officer or an authorized representative of the Contracting Officer shall have the right to examine and audit the supporting records and materials, for the purpose of evaluating (1) the effectiveness of the Contractor's policies and procedures to produce data compatible with the objectives of these reports and (2) the data reported.</P>\n<P>(f) <I>Availability.</I> The Contractor shall make available at its office at all reasonable times the records, materials, and other evidence described in paragraphs (a), (b), (c), (d), and (e) of this clause, for examination, audit, or reproduction, until 3 years after final payment under this contract or for any shorter period specified in Subpart 4.7, Contractor Records Retention, of the Federal Acquisition Regulation (FAR), or for any longer period required by statute or by other clauses of this contract. In addition—</P>\n<P>(1) If this contract is completely or partially terminated, the Contractor shall make available the records relating to the work terminated until 3 years after any resulting final termination settlement; and</P>\n<P>(2) The Contractor shall make available records relating to appeals under the Disputes clause or to litigation or the settlement of claims arising under or relating to this contract until such appeals, litigation, or claims are finally resolved.</P>\n<P>(g) The Contractor shall insert a clause containing all the terms of this clause, including this paragraph (g), in all subcontracts under this contract that exceed the simplified acquisition threshold, as defined in FAR 2.101 on the date of subcontract award, and—</P>\n<P>(1) That are cost-reimbursement, incentive, time-and-materials, labor-hour, or price-redeterminable type or any combination of these;</P>\n<P>(2) For which certified cost or pricing data are required; or</P>\n<P>(3) That require the subcontractor to furnish reports as discussed in paragraph (e) of this clause.</P>\n<P>The clause may be altered only as necessary to identify properly the contracting parties and the Contracting Officer under the Government prime contract.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (MAR 2009). As prescribed in 15.209(b)(2), substitute the following paragraphs (d)(1) and (g) for paragraphs (d)(1) and (g) of the basic clause:</P>\n<EXTRACT>\n<P>(d) <I>Comptroller General or Inspector General.</I> (1) The Comptroller General of the United States, an appropriate Inspector General appointed under section 3 or 8G of the Inspector General Act of 1978 (5 U.S.C. App.), or an authorized representative of either of the foregoing officials, shall have access to and the right to—</P>\n<P>(i) Examine any of the Contractor's or any subcontractor's records that pertain to and involve transactions relating to this contract or a subcontract hereunder; and</P>\n<P>(ii) Interview any officer or employee regarding such transactions.</P>\n<P>(g)(1) Except as provided in paragraph (g)(2) of this clause, the Contractor shall insert a clause containing all the terms of this clause, including this paragraph (g), in all subcontracts under this contract. The clause may be altered only as necessary to identify properly the contracting parties and the Contracting Officer under the Government prime contract.</P>\n<P>(2) The authority of the Inspector General under paragraph (d)(1)(ii) of this clause does not flow down to subcontracts.</P></EXTRACT>\n<P><I>Alternate II</I> (AUG 2016). As prescribed in 15.209(b)(3), add the following paragraph (h) to the basic clause:</P>\n<EXTRACT>\n<P>(h) The provisions of the OMB Uniform Guidance at 2 CFR part 200, subpart F apply to this contract.</P></EXTRACT>\n<P><I>Alternate III</I> (JUN 1999). As prescribed in 15.209(b)(4), delete paragraph (d) of the basic clause and redesignate the remaining paragraphs accordingly, and substitute the following paragraph (e) for the redesignated paragraph (e) of the basic clause:</P>\n<EXTRACT>\n<P>(e) <I>Availability.</I> The Contractor shall make available at its office at all reasonable times the records, materials, and other evidence described in paragraphs (a), (b), (c), and (d) of this clause, for examination, audit, or reproduction, until 3 years after final payment under this contract or for any shorter period specified in Subpart 4.7, Contractor Records Retention, of the Federal Acquisition Regulation (FAR), or for any longer period required by statute or by other clauses of this contract. In addition—</P>\n<P>(1) If this contract is completely or partially terminated, the Contractor shall make available the records relating to the work terminated until 3 years after any resulting final termination settlement; and</P>\n<P>(2) The Contractor shall make available records relating to appeals under the Disputes clause or to litigation or the settlement of claims arising under or relating to this contract until such appeals, litigation, or claims are finally resolved.</P></EXTRACT>\n<CITA TYPE=\"N\">[60 FR 42651, Aug. 16, 1995, as amended at 61 FR 39198, July 26, 1996; 62 FR 259, Jan. 2, 1997; 62 FR 51271, Sept. 30, 1997; 63 FR 9055, Feb. 23, 1998; 64 FR 32749, June 17, 1999; 72 FR 27389, May 15, 2007; 74 FR 14649, 14651, Mar. 31, 2009; 75 FR 53150, Aug. 30, 2010; 81 FR 45854, July 14, 2016; 85 FR 27094, May 6, 2020]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:33.332518+00:00","sha256":"2b360ea671c7d736a3e761c124d644523d9dcbeeab0fb0bca2962575dc91011a"},"2026-10-29/52.222-26":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.222-26\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.222-26&quot;,&quot;citation&quot;:&quot;48 CFR 52.222-26&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.222-26&quot;}\">\n<HEAD>52.222-26 Equal Opportunity.</HEAD>\n<P>As prescribed in 22.810(e), insert the following clause:</P>\n<EXTRACT>\n<HD1>Equal Opportunity (SEP 2016)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Compensation</I> means any payments made to, or on behalf of, an employee or offered to an applicant as remuneration for employment, including but not limited to salary, wages, overtime pay, shift differentials, bonuses, commissions, vacation and holiday pay, allowances, insurance and other benefits, stock options and awards, profit sharing, and retirement.</P>\n<P><I>Compensation information</I> means the amount and type of compensation provided to employees or offered to applicants, including, but not limited to, the desire of the Contractor to attract and retain a particular employee for the value the employee is perceived to add to the Contractor's profit or productivity; the availability of employees with like skills in the marketplace; market research about the worth of similar jobs in the relevant marketplace; job analysis, descriptions, and evaluations; salary and pay structures; salary surveys; labor union agreements; and Contractor decisions, statements and policies related to setting or altering employee compensation.</P>\n<P><I>Essential job functions</I> means the fundamental job duties of the employment position an individual holds. A job function may be considered essential if—</P>\n<P>(1) The access to compensation information is necessary in order to perform that function or another routinely assigned business task; or</P>\n<P>(2) The function or duties of the position include protecting and maintaining the privacy of employee personnel records, including compensation information.</P>\n<P><I>Gender identity</I> has the meaning given by the Department of Labor's Office of Federal Contract Compliance Programs, and is found at <I>www.dol.gov/ofccp/LGBT/LGBT_FAQs.html.</I></P>\n<P><I>Sexual orientation</I> has the meaning given by the Department of Labor's Office of Federal Contract Compliance Programs, and is found at <I>www.dol.gov/ofccp/LGBT/LGBT_FAQs.html.</I></P>\n<P><I>United States</I> means the 50 States, the District of Columbia, Puerto Rico, the Northern Mariana Islands, American Samoa, Guam, the U.S. Virgin Islands, and Wake Island.</P>\n<P>(b)(1) If, during any 12-month period (including the 12 months preceding the award of this contract), the Contractor has been or is awarded nonexempt Federal contracts and/or subcontracts that have an aggregate value in excess of $10,000, the Contractor shall comply with this clause, except for work performed outside the United States by employees who were not recruited within the United States. Upon request, the Contractor shall provide information necessary to determine the applicability of this clause.</P>\n<P>(2) If the Contractor is a religious corporation, association, educational institution, or society, the requirements of this clause do not apply with respect to the employment of individuals of a particular religion to perform work connected with the carrying on of the Contractor's activities (41 CFR 60-1.5).</P>\n<P>(c)(1) The Contractor shall not discriminate against any employee or applicant for employment because of race, color, religion, sex, sexual orientation, gender identity, or national origin. However, it shall not be a violation of this clause for the Contractor to extend a publicly announced preference in employment to Indians living on or near an Indian reservation, in connection with employment opportunities on or near an Indian reservation, as permitted by 41 CFR 60-1.5.</P>\n<P>(2) The Contractor shall take affirmative action to ensure that applicants are employed, and that employees are treated during employment, without regard to their race, color, religion, sex, sexual orientation, gender identity, or national origin. This shall include, but not be limited to, (i) employment, (ii) upgrading, (iii) demotion, (iv) transfer, (v) recruitment or recruitment advertising, (vi) layoff or termination, (vii) rates of pay or other forms of compensation, and (viii) selection for training, including apprenticeship.</P>\n<P>(3) The Contractor shall post in conspicuous places available to employees and applicants for employment the notices to be provided by the Contracting Officer that explain this clause.</P>\n<P>(4) The Contractor shall, in all solicitations or advertisements for employees placed by or on behalf of the Contractor, state that all qualified applicants will receive consideration for employment without regard to race, color, religion, sex, sexual orientation, gender identity, or national origin.</P>\n<P>(5)(i) The Contractor shall not discharge or in any other manner discriminate against any employee or applicant for employment because such employee or applicant has inquired about, discussed, or disclosed the compensation of the employee or applicant or another employee or applicant. This prohibition against discrimination does not apply to instances in which an employee who has access to the compensation information of other employees or applicants as a part of such employee's essential job functions discloses the compensation of such other employees or applicants to individuals who do not otherwise have access to such information, unless such disclosure is in response to a formal complaint or charge, in furtherance of an investigation, proceeding, hearing, or action, including an investigation conducted by the employer, or is consistent with the Contractor's legal duty to furnish information.</P>\n<P>(ii) The Contractor shall disseminate the prohibition on discrimination in paragraph (c)(5)(i) of this clause, using language prescribed by the Director of the Office of Federal Contract Compliance Programs (OFCCP), to employees and applicants by—</P>\n<P>(A) Incorporation into existing employee manuals or handbooks; and</P>\n<P>(B) Electronic posting or by posting a copy of the provision in conspicuous places available to employees and applicants for employment.</P>\n<P>(6) The Contractor shall send, to each labor union or representative of workers with which it has a collective bargaining agreement or other contract or understanding, the notice to be provided by the Contracting Officer advising the labor union or workers' representative of the Contractor's commitments under this clause, and post copies of the notice in conspicuous places available to employees and applicants for employment.</P>\n<P>(7) The Contractor shall comply with Executive Order 11246, as amended, and the rules, regulations, and orders of the Secretary of Labor.</P>\n<P>(8) The Contractor shall furnish to the contracting agency all information required by Executive Order 11246, as amended, and by the rules, regulations, and orders of the Secretary of Labor. The Contractor shall also file Standard Form 100 (EEO-1), or any successor form, as prescribed in 41 CFR part 60-1. Unless the Contractor has filed within the 12 months preceding the date of contract award, the Contractor shall, within 30 days after contract award, apply to either the regional Office of Federal Contract Compliance Programs (OFCCP) or the local office of the Equal Employment Opportunity Commission for the necessary forms.</P>\n<P>(9) The Contractor shall permit access to its premises, during normal business hours, by the contracting agency or the OFCCP for the purpose of conducting on-site compliance evaluations and complaint investigations. The Contractor shall permit the Government to inspect and copy any books, accounts, records (including computerized records), and other material that may be relevant to the matter under investigation and pertinent to compliance with Executive Order 11246, as amended, and rules and regulations that implement the Executive Order.</P>\n<P>(10) If the OFCCP determines that the Contractor is not in compliance with this clause or any rule, regulation, or order of the Secretary of Labor, this contract may be canceled, terminated, or suspended in whole or in part and the Contractor may be declared ineligible for further Government contracts, under the procedures authorized in Executive Order 11246, as amended. In addition, sanctions may be imposed and remedies invoked against the Contractor as provided in Executive Order 11246, as amended; in the rules, regulations, and orders of the Secretary of Labor; or as otherwise provided by law.</P>\n<P>(11) The Contractor shall include the terms and conditions of this clause in every subcontract or purchase order that is not exempted by the rules, regulations, or orders of the Secretary of Labor issued under Executive Order 11246, as amended, so that these terms and conditions will be binding upon each subcontractor or vendor.</P>\n<P>(12) The Contractor shall take such action with respect to any subcontract or purchase order as the Director of OFCC Pmay direct as a means of enforcing these terms and conditions, including sanctions for noncompliance; <I>provided,</I> that if the Contractor becomes involved in, or is threatened with, litigation with a subcontractor or vendor as a result of any direction, the Contractor may request the United States to enter into the litigation to protect the interests of the United States.</P>\n<P>(d) Notwithstanding any other clause in this contract, disputes relative to this clause will be governed by the procedures in 41 CFR part 60-1.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (FEB 1999). As prescribed in 22.810(e), add the following as a preamble to the clause:</P>\n<EXTRACT>\n<P><I>Notice.</I> The following terms of this clause are waived for this contract: ____ [<I>Contracting Officer shall list terms</I>].</P></EXTRACT>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 63 FR 70286, Dec. 18, 1998; 67 FR 13067, Mar. 20, 2002; 72 FR 13588, Mar. 22, 2007; 80 FR 19509, Apr. 10, 2015; 81 FR 67734, Sept. 30, 2016]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:38.334920+00:00","sha256":"7fa47ac0ce72f6c1ffa4d0492149227dc062e21cbe08caa76a712202cbca180a"},"2026-10-29/52.227-14":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.227-14\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.227-14&quot;,&quot;citation&quot;:&quot;48 CFR 52.227-14&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.227-14&quot;}\">\n<HEAD>52.227-14 Rights in Data—General.</HEAD>\n<P>As prescribed in 27.409(b)(1), insert the following clause with any appropriate alternates:</P>\n<EXTRACT>\n<HD1>Rights in Data—General (MAY 2014)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Computer database</I> or <I>database</I> means a collection of recorded information in a form capable of, and for the purpose of, being stored in, processed, and operated on by a computer. The term does not include computer software.</P>\n<P><I>Computer software</I>—(1) Means (i) Computer programs that comprise a series of instructions, rules, routines, or statements, regardless of the media in which recorded, that allow or cause a computer to perform a specific operation or series of operations; and</P>\n<P>(ii) Recorded information comprising source code listings, design details, algorithms, processes, flow charts, formulas, and related material that would enable the computer program to be produced, created, or compiled.</P>\n<P>(2) Does not include computer databases or computer software documentation.</P>\n<P><I>Computer software documentation</I> means owner's manuals, user's manuals, installation instructions, operating instructions, and other similar items, regardless of storage medium, that explain the capabilities of the computer software or provide instructions for using the software.</P>\n<P><I>Data</I> means recorded information, regardless of form or the media on which it may be recorded. The term includes technical data and computer software. The term does not include information incidental to contract administration, such as financial, administrative, cost or pricing, or management information.</P>\n<P><I>Form, fit, and function data means data</I> relating to items, components, or processes that are sufficient to enable physical and functional interchangeability, and data identifying source, size, configuration, mating and attachment characteristics, functional characteristics, and performance requirements. For computer software it means data identifying source, functional characteristics, and performance requirements but specifically excludes the source code, algorithms, processes, formulas, and flow charts of the software.</P>\n<P><I>Limited rights</I> means the rights of the Government in limited rights data as set forth in the Limited Rights Notice of paragraph (g)(3) if included in this clause.</P>\n<P><I>Limited rights data</I> means data, other than computer software, that embody trade secrets or are commercial or financial and confidential or privileged, to the extent that such data pertain to items, components, or processes developed at private expense, including minor modifications.</P>\n<P><I>Restricted computer software</I> means computer software developed at private expense and that is a trade secret, is commercial or financial and confidential or privileged, or is copyrighted computer software, including minor modifications of the computer software.</P>\n<P><I>Restricted rights</I>, as used in this clause, means the rights of the Government in restricted computer software, as set forth in a Restricted Rights Notice of paragraph (g) if included in this clause, or as otherwise may be provided in a collateral agreement incorporated in and made part of this contract, including minor modifications of such computer software.</P>\n<P><I>Technical data</I>, means recorded information (regardless of the form or method of the recording) of a scientific or technical nature (including computer databases and computer software documentation). This term does not include computer software or financial, administrative, cost or pricing, or management data or other information incidental to contract administration. The term includes recorded information of a scientific or technical nature that is included in computer databases. (See 41 U.S.C. 116).</P>\n<P><I>Unlimited rights</I> means the rights of the Government to use, disclose, reproduce, prepare derivative works, distribute copies to the public, and perform publicly and display publicly, in any manner and for any purpose, and to have or permit others to do so.</P>\n<P>(b) <I>Allocation of rights.</I> (1) Except as provided in paragraph (c) of this clause, the Government shall have unlimited rights in—</P>\n<P>(i) Data first produced in the performance of this contract;</P>\n<P>(ii) Form, fit, and function data delivered under this contract;</P>\n<P>(iii) Data delivered under this contract (except for restricted computer software) that constitute manuals or instructional and training material for installation, operation, or routine maintenance and repair of items, components, or processes delivered or furnished for use under this contract; and</P>\n<P>(iv) All other data delivered under this contract unless provided otherwise for limited rights data or restricted computer software in accordance with paragraph (g) of this clause.</P>\n<P>(2) The Contractor shall have the right to—</P>\n<P>(i) Assert copyright in data first produced in the performance of this contract to the extent provided in paragraph (c)(1) of this clause;</P>\n<P>(ii) Use, release to others, reproduce, distribute, or publish any data first produced or specifically used by the Contractor in the performance of this contract, unless provided otherwise in paragraph (d) of this clause;</P>\n<P>(iii) Substantiate the use of, add, or correct limited rights, restricted rights, or copyright notices and to take other appropriate action, in accordance with paragraphs (e) and (f) of this clause; and</P>\n<P>(iv) Protect from unauthorized disclosure and use those data that are limited rights data or restricted computer software to the extent provided in paragraph (g) of this clause.</P>\n<P>(c) <I>Copyright</I>—(1) <I>Data first produced in the performance of this contract.</I> (i) Unless provided otherwise in paragraph (d) of this clause, the Contractor may, without prior approval of the Contracting Officer, assert copyright in scientific and technical articles based on or containing data first produced in the performance of this contract and published in academic, technical or professional journals, symposia proceedings, or similar works. The prior, express written permission of the Contracting Officer is required to assert copyright in all other data first produced in the performance of this contract.</P>\n<P>(ii) When authorized to assert copyright to the data, the Contractor shall affix the applicable copyright notices of 17 U.S.C. 401 or 402, and an acknowledgment of Government sponsorship (including contract number).</P>\n<P>(iii) For data other than computer software, the Contractor grants to the Government, and others acting on its behalf, a paid-up, nonexclusive, irrevocable, worldwide license in such copyrighted data to reproduce, prepare derivative works, distribute copies to the public, and perform publicly and display publicly by or on behalf of the Government. For computer software, the Contractor grants to the Government, and others acting on its behalf, a paid-up, nonexclusive, irrevocable, worldwide license in such copyrighted computer software to reproduce, prepare derivative works, and perform publicly and display publicly (but not to distribute copies to the public) by or on behalf of the Government.</P>\n<P>(2) <I>Data not first produced in the performance of this contract.</I> The Contractor shall not, without the prior written permission of the Contracting Officer, incorporate in data delivered under this contract any data not first produced in the performance of this contract unless the Contractor—</P>\n<P>(i) Identifies the data; and</P>\n<P>(ii) Grants to the Government, or acquires on its behalf, a license of the same scope as set forth in paragraph (c)(1) of this clause or, if such data are restricted computer software, the Government shall acquire a copyright license as set forth in paragraph (g)(4) of this clause (if included in this contract) or as otherwise provided in a collateral agreement incorporated in or made part of this contract.</P>\n<P>(3) <I>Removal of copyright notices.</I> The Government will not remove any authorized copyright notices placed on data pursuant to this paragraph (c), and will include such notices on all reproductions of the data.</P>\n<P>(d) <I>Release, publication, and use of data.</I> The Contractor shall have the right to use, release to others, reproduce, distribute, or publish any data first produced or specifically used by the Contractor in the performance of this contract, except—</P>\n<P>(1) As prohibited by Federal law or regulation (<I>e.g.</I>, export control or national security laws or regulations);</P>\n<P>(2) As expressly set forth in this contract; or</P>\n<P>(3) If the Contractor receives or is given access to data necessary for the performance of this contract that contain restrictive markings, the Contractor shall treat the data in accordance with such markings unless specifically authorized otherwise in writing by the Contracting Officer.</P>\n<P>(e) <I>Unauthorized marking of data.</I> (1) Notwithstanding any other provisions of this contract concerning inspection or acceptance, if any data delivered under this contract are marked with the notices specified in paragraph (g)(3) or (g) (4) if included in this clause, and use of the notices is not authorized by this clause, or if the data bears any other restrictive or limiting markings not authorized by this contract, the Contracting Officer may at any time either return the data to the Contractor, or cancel or ignore the markings. However, pursuant to 41 U.S.C. 4703, the following procedures shall apply prior to canceling or ignoring the markings.</P>\n<P>(i) The Contracting Officer will make written inquiry to the Contractor affording the Contractor 60 days from receipt of the inquiry to provide written justification to substantiate the propriety of the markings;</P>\n<P>(ii) If the Contractor fails to respond or fails to provide written justification to substantiate the propriety of the markings within the 60-day period (or a longer time approved in writing by the Contracting Officer for good cause shown), the Government shall have the right to cancel or ignore the markings at any time after said period and the data will no longer be made subject to any disclosure prohibitions.</P>\n<P>(iii) If the Contractor provides written justification to substantiate the propriety of the markings within the period set in paragraph (e)(1)(i) of this clause, the Contracting Officer will consider such written justification and determine whether or not the markings are to be cancelled or ignored. If the Contracting Officer determines that the markings are authorized, the Contractor will be so notified in writing. If the Contracting Officer determines, with concurrence of the head of the contracting activity, that the markings are not authorized, the Contracting Officer will furnish the Contractor a written determination, which determination will become the final agency decision regarding the appropriateness of the markings unless the Contractor files suit in a court of competent jurisdiction within 90 days of receipt of the Contracting Officer's decision. The Government will continue to abide by the markings under this paragraph (e)(1)(iii) until final resolution of the matter either by the Contracting Officer's determination becoming final (in which instance the Government will thereafter have the right to cancel or ignore the markings at any time and the data will no longer be made subject to any disclosure prohibitions), or by final disposition of the matter by court decision if suit is filed.</P>\n<P>(2) The time limits in the procedures set forth in paragraph (e)(1) of this clause may be modified in accordance with agency regulations implementing the Freedom of Information Act (5 U.S.C. 552) if necessary to respond to a request thereunder.</P>\n<P>(3) Except to the extent the Government's action occurs as the result of final disposition of the matter by a court of competent jurisdiction, the Contractor is not precluded by paragraph (e) of the clause from bringing a claim, in accordance with the Disputes clause of this contract, that may arise as the result of the Government removing or ignoring authorized markings on data delivered under this contract.</P>\n<P>(f) <I>Omitted or incorrect markings.</I> (1) Data delivered to the Government without any restrictive markings shall be deemed to have been furnished with unlimited rights. The Government is not liable for the disclosure, use, or reproduction of such data.</P>\n<P>(2) If the unmarked data has not been disclosed without restriction outside the Government, the Contractor may request, within 6 months (or a longer time approved by the Contracting Officer in writing for good cause shown) after delivery of the data, permission to have authorized notices placed on the data at the Contractor's expense. The Contracting Officer may agree to do so if the Contractor—</P>\n<P>(i) Identifies the data to which the omitted notice is to be applied;</P>\n<P>(ii) Demonstrates that the omission of the notice was inadvertent;</P>\n<P>(iii) Establishes that the proposed notice is authorized; and</P>\n<P>(iv) Acknowledges that the Government has no liability for the disclosure, use, or reproduction of any data made prior to the addition of the notice or resulting from the omission of the notice.</P>\n<P>(3) If data has been marked with an incorrect notice, the Contracting Officer may—</P>\n<P>(i) Permit correction of the notice at the Contractor's expense if the Contractor identifies the data and demonstrates that the correct notice is authorized; or</P>\n<P>(ii) Correct any incorrect notices.</P>\n<P>(g) <I>Protection of limited rights data and restricted computer software.</I> (1) The Contractor may withhold from delivery qualifying limited rights data or restricted computer software that are not data identified in paragraphs (b)(1)(i), (ii), and (iii) of this clause. As a condition to this withholding, the Contractor shall—</P>\n<P>(i) Identify the data being withheld; and</P>\n<P>(ii) Furnish form, fit, and function data instead.</P>\n<P>(2) Limited rights data that are formatted as a computer database for delivery to the Government shall be treated as limited rights data and not restricted computer software.</P>\n<P>(3) [Reserved]</P>\n<P>(h) <I>Subcontracting.</I> The Contractor shall obtain from its subcontractors all data and rights therein necessary to fulfill the Contractor's obligations to the Government under this contract. If a subcontractor refuses to accept terms affording the Government those rights, the Contractor shall promptly notify the Contracting Officer of the refusal and shall not proceed with the subcontract award without authorization in writing from the Contracting Officer.</P>\n<P>(i) <I>Relationship to patents or other rights.</I> Nothing contained in this clause shall imply a license to the Government under any patent or be construed as affecting the scope of any license or other right otherwise granted to the Government.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (DEC 2007). As prescribed in 27.409(b)(2), substitute the following definition for <I>limited rights data</I> in paragraph (a) of the basic clause:</P>\n<EXTRACT>\n<P><I>Limited rights data</I> means data, other than computer software, developed at private expense that embody trade secrets or are commercial or financial and confidential or privileged.</P></EXTRACT>\n<P><I>Alternate II</I> (DEC 2007). As prescribed in 27.409(b)(3), insert the following paragraph (g)(3) in the basic clause:</P>\n<EXTRACT>\n<P>(g)(3) Notwithstanding paragraph (g)(1) of this clause, the contract may identify and specify the delivery of limited rights data, or the Contracting Officer may require by written request the delivery of limited rights data that has been withheld or would otherwise be entitled to be withheld. If delivery of that data is required, the Contractor shall affix the following “Limited Rights Notice” to the data and the Government will treat the data, subject to the provisions of paragraphs (e) and (f) of this clause, in accordance with the notice:</P>\n<HD1>Limited Rights Notice (DEC 2007)\n</HD1>\n<P>(a) These data are submitted with limited rights under Government Contract No. ________ (and subcontract ________, if appropriate). These data may be reproduced and used by the Government with the express limitation that they will not, without written permission of the Contractor, be used for purposes of manufacture nor disclosed outside the Government; except that the Government may disclose these data outside the Government for the following purposes, if any; provided that the Government makes such disclosure subject to prohibition against further use and disclosure: [<I>Agencies may list additional purposes as set forth in 27.404-2(c)(1) or if none, so state.</I>]</P>\n<P>(b) This notice shall be marked on any reproduction of these data, in whole or in part.</P></EXTRACT>\n<HD3>(End of notice)\n</HD3>\n<P><I>Alternate III</I> (DEC 2007). As prescribed in 27.409(b)(4), insert the following paragraph (g)(4) in the basic clause:</P>\n<EXTRACT>\n<P>(g)(4)(i) Notwithstanding paragraph (g)(1) of this clause, the contract may identify and specify the delivery of restricted computer software, or the Contracting Officer may require by written request the delivery of restricted computer software that has been withheld or would otherwise be entitled to be withheld. If delivery of that computer software is required, the Contractor shall affix the following “Restricted Rights Notice” to the computer software and the Government will treat the computer software, subject to paragraphs (e) and (f) of this clause, in accordance with the notice:</P>\n<HD1>Restricted Rights Notice (DEC 2007)\n</HD1>\n<P>(a) This computer software is submitted with restricted rights under Government Contract No. ________ (and subcontract ________, if appropriate). It may not be used, reproduced, or disclosed by the Government except as provided in paragraph (b) of this notice or as otherwise expressly stated in the contract.</P>\n<P>(b) This computer software may be—</P>\n<P>(1) Used or copied for use with the computer(s) for which it was acquired, including use at any Government installation to which the computer(s) may be transferred;</P>\n<P>(2) Used or copied for use with a backup computer if any computer for which it was acquired is inoperative;</P>\n<P>(3) Reproduced for safekeeping (archives) or backup purposes;</P>\n<P>(4) Modified, adapted, or combined with other computer software, <I>provided</I> that the modified, adapted, or combined portions of the derivative software incorporating any of the delivered, restricted computer software shall be subject to the same restricted rights;</P>\n<P>(5) Disclosed to and reproduced for use by support service Contractors or their subcontractors in accordance with paragraphs (b)(1) through (4) of this notice; and</P>\n<P>(6) Used or copied for use with a replacement computer.</P>\n<P>(c) Notwithstanding the foregoing, if this computer software is copyrighted computer software, it is licensed to the Government with the minimum rights set forth in paragraph (b) of this notice.</P>\n<P>(d) Any other rights or limitations regarding the use, duplication, or disclosure of this computer software are to be expressly stated in, or incorporated in, the contract.</P>\n<P>(e) This notice shall be marked on any reproduction of this computer software, in whole or in part.</P></EXTRACT>\n<HD3>(End of notice)\n</HD3>\n<EXTRACT>\n<P>(ii) Where it is impractical to include the Restricted Rights Notice on restricted computer software, the following short-form notice may be used instead:</P></EXTRACT>\n<EXTRACT>\n<HD1>Restricted Rights Notice Short Form (JUN 1987)\n</HD1>\n<P>Use, reproduction, or disclosure is subject to restrictions set forth in Contract No. ________ (and subcontract, if appropriate) with ________ (name of Contractor and subcontractor).</P></EXTRACT>\n<HD3>(End of notice)\n</HD3>\n<EXTRACT>\n<P>(iii) If restricted computer software is delivered with the copyright notice of 17 U.S.C. 401, it will be presumed to be licensed to the Government without disclosure prohibitions, with the minimum rights set forth in paragraph (b) of this clause.</P></EXTRACT>\n<P><I>Alternate IV</I> (DEC 2007). As prescribed in 27.409(b)(5), substitute the following paragraph (c)(1) for paragraph (c)(1) of the basic clause:</P>\n<EXTRACT>\n<P>(c) <I>Copyright</I>—(1) <I>Data first produced in the performance of the contract.</I> Except as otherwise specifically provided in this contract, the Contractor may assert copyright in any data first produced in the performance of this contract. When asserting copyright, the Contractor shall affix the applicable copyright notice of 17 U.S.C. 401 or 402, and an acknowledgment of Government sponsorship (including contract number), to the data when such data are delivered to the Government, as well as when the data are published or deposited for registration as a published work in the U.S. Copyright Office. For data other than computer software, the Contractor grants to the Government, and others acting on its behalf, a paid-up, nonexclusive, irrevocable, worldwide license for all such data to reproduce, prepare derivative works, distribute copies to the public, and perform publicly and display publicly, by or on behalf of the Government. For computer software, the Contractor grants to the Government and others acting on its behalf, a paid-up, nonexclusive, irrevocable, worldwide license for all such computer software to reproduce, prepare derivative works, and perform publicly and display publicly (but not to distribute copies to the public), by or on behalf of the Government.</P></EXTRACT>\n<P><I>Alternate V</I> (DEC 2007). As prescribed in 27.409(b)(6), add the following paragraph (j) to the basic clause:</P>\n<EXTRACT>\n<P>(j) The Contractor agrees, except as may be otherwise specified in this contract for specific data deliverables listed as not subject to this paragraph, that the Contracting Officer may, up to three years after acceptance of all deliverables under this contract, inspect at the Contractor's facility any data withheld pursuant to paragraph (g)(1) of this clause, for purposes of verifying the Contractor's assertion of limited rights or restricted rights status of the data or for evaluating work performance. When the Contractor whose data are to be inspected demonstrates to the Contracting Officer that there would be a possible conflict of interest if a particular representative made the inspection, the Contracting Officer shall designate an alternate inspector.</P></EXTRACT>\n<CITA TYPE=\"N\">[72 FR 63068, Nov. 7, 2007, as amended at 79 FR 24223, Apr. 29, 2014]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:40.263703+00:00","sha256":"66592302700a9a9362661211adba5bf7a9fac116131375a663b4d00f9ea4985e"},"2026-10-29/52.244-6":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.244-6\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.244-6&quot;,&quot;citation&quot;:&quot;48 CFR 52.244-6&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.244-6&quot;}\">\n<HEAD>52.244-6 Subcontracts for Commercial Products and Commercial Services.</HEAD>\n<P>As prescribed in 44.403, insert the following clause:</P>\n<EXTRACT>\n<HD1>Subcontracts for Commercial Products and Commercial Services (OCT 2025)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Commercial product, commercial service,</I> and <I>commercially available off-the-shelf item</I> have the meanings contained in Federal Acquisition Regulation (FAR) 2.101.</P>\n<P><I>Subcontract</I> includes a transfer of commercial products or commercial services between divisions, subsidiaries, or affiliates of the Contractor or subcontractor at any tier.</P>\n<P>(b) To the maximum extent practicable, the Contractor shall incorporate, and require its subcontractors at all tiers to incorporate, commercial products, commercial services, or nondevelopmental items as components of items to be supplied under this contract.</P>\n<P>(c)(1) The Contractor shall insert the following clauses in subcontracts for commercial products or commercial services:</P>\n<P>(i) 52.203-13, Contractor Code of Business Ethics and Conduct (NOV 2021) (41 U.S.C. 3509), if the subcontract exceeds the threshold specified in FAR 3.1004(a) on the date of subcontract award, and has a performance period of more than 120 days. In altering this clause to identify the appropriate parties, all disclosures of violation of the civil False Claims Act or of Federal criminal law shall be directed to the agency Office of the Inspector General, with a copy to the Contracting Officer.</P>\n<P>(ii) 52.203-15, Whistleblower Protections Under the American Recovery and Reinvestment Act of 2009 (JUN 2010) (Section 1553 of Pub. L. 111-5), if the subcontract is funded under the Recovery Act.</P>\n<P>(iii) 52.203-17, Contractor Employee Whistleblower Rights (NOV 2023) (41 U.S.C. 4712); this clause does not apply to contracts of DoD, NASA, the Coast Guard, or applicable elements of the intelligence community—see FAR 3.900(a).</P>\n<P>(iv) 52.203-19, Prohibition on Requiring Certain Internal Confidentiality Agreements or Statements (JAN 2017).</P>\n<P>(v) 52.204-21, Basic Safeguarding of Covered Contractor Information Systems (NOV 2021), other than subcontracts for commercially available off-the-shelf items, if flow down is required in accordance with paragraph (c) of FAR clause 52.204-21.</P>\n<P>(vi) 52.204-23, Prohibition on Contracting for Hardware, Software, and Services Developed or Provided by Kaspersky Lab Covered Entities (DEC 2023) (Section 1634 of Pub. L. 115-91).</P>\n<P>(vii) 52.204-25, Prohibition on Contracting for Certain Telecommunications and Video Surveillance Services or Equipment. (NOV 2021) (Section 889(a)(1)(A) of Pub. L. 115-232).</P>\n<P>(viii) 52.204-27, Prohibition on a ByteDance Covered Application (JUN 2023) (Section 102 of Division R of Pub. L. 117-328).</P>\n<P>(ix)(A) 52.204-30, Federal Acquisition Supply Chain Security Act Orders—Prohibition. (DEC 2023) (Pub. L. 115-390, title II).</P>\n<P>(B) Alternate I (DEC 2023) of 52.204-30.</P>\n<P>(x) 52.219-8, Utilization of Small Business Concerns (JAN 2025) (15 U.S.C. 637(d)(2) and (3)), if the subcontract offers further subcontracting opportunities. If the subcontract (except subcontracts to small business concerns) exceeds the applicable threshold specified in FAR 19.702(a) on the date of subcontract award, the subcontractor must include 52.219-8 in lower tier subcontracts that offer subcontracting opportunities.</P>\n<P>(xi) 52.222-21<B>,</B> Prohibition of Segregated Facilities (APR 2015).</P>\n<P>(xii) 52.222-26, Equal Opportunity (SEP 2016) (E.O. 11246).</P>\n<P>(xiii) 52.222-35, Equal Opportunity for Veterans (Jun 2020) (38 U.S.C. 4212(a)).</P>\n<P>(xiv) 52.222-36, Equal Opportunity for Workers with Disabilities (Jun 2020) (29 U.S.C. 793).</P>\n<P>(xv) 52.222-37, Employment Reports on Veterans (Jun 2020) (38 U.S.C. 4212).</P>\n<P>(xvi) 52.222-40, Notification of Employee Rights Under the National Labor Relations Act (DEC 2010) (E.O. 13496), if flow down is required in accordance with paragraph (f) of FAR clause 52.222-40.</P>\n<P>(xvii)(A) 52.222-50, Combating Trafficking in Persons (OCT 2025) (22 U.S.C. chapter 78 and E.O. 13627).</P>\n<P>(B) Alternate I (Mar 2015) of 52.222-50 (22 U.S.C. chapter 78 and E.O. 13627).</P>\n<P>(xviii) 52.222-55, Minimum Wages for Contractor Workers under Executive Order 14026 (JAN 2022), if flowdown is required in accordance with paragraph (k) of FAR clause 52.222-55.</P>\n<P>(xix) 52.222-62, Paid Sick Leave Under Executive Order 13706 (JAN 2022) (E.O. 13706), if flow down is required in accordance with paragraph (m) of FAR clause 52.222-62.</P>\n<P>(xx)(A) 52.224-3, Privacy Training (JAN 2017) (5 U.S.C. 552a) if flow down is required in accordance with 52.224-3(f).</P>\n<P>(B) Alternate I (JAN 2017) of 52.224-3, if flow down is required in accordance with 52.224-3(f) and the agency specifies that only its agency-provided training is acceptable).</P>\n<P>(xxi) 52.225-26, Contractors Performing Private Security Functions Outside the United States (OCT 2016) (Section 862, as amended, of the National Defense Authorization Act for Fiscal Year 2008; 10 U.S.C. Subtitle A, Part V, Subpart G Note).</P>\n<P>(xxii) 52.232-40, Providing Accelerated Payments to Small Business Subcontractors (MAR 2023), if flow down is required in accordance with paragraph (c) of FAR clause 52.232-40.</P>\n<P>(xxiii) 52.240-1, Prohibition on Unmanned Aircraft Systems Manufactured or Assembled by American Security Drone Act—Covered Foreign Entities (NOV 2024) (Sections 1821-1826, Pub. L. 118-31, 41 U.S.C. 3901 note prec.).</P>\n<P>(xxiv) 52.247-64, Preference for Privately Owned U.S.-Flag Commercial Vessels (NOV 2021) (46 U.S.C. 55305 and 10 U.S.C. 2631), if flow down is required in accordance with paragraph (d) of FAR clause 52.247-64.</P>\n<P>(2) While not required, the Contractor may flow down to subcontracts for commercial products or commercial services a minimal number of additional clauses necessary to satisfy its contractual obligations.</P>\n<P>(d) The Contractor shall include the terms of this clause, including this paragraph (d), in subcontracts awarded under this contract.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[60 FR 48256, Sept. 18, 1995]\n</CITA>\n<EDNOTE>\n<HED>Editorial Note:</HED><PSPACE>For <E T=\"04\">Federal Register</E> citations affecting section 52.244-6, see the List of CFR Sections Affected, which appears in the Finding Aids section of the printed volume and at <I>www.govinfo.gov.</I></PSPACE></EDNOTE>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:45.266853+00:00","sha256":"441b4ba079709bb17da90049fc963aa74ed8ec3ca107b0eb118e0b23efd45890"},"2026-10-29/52.249-8":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.249-8\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.249-8&quot;,&quot;citation&quot;:&quot;48 CFR 52.249-8&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.249-8&quot;}\">\n<HEAD>52.249-8 Default (Fixed-Price Supply and Service).</HEAD>\n<P>As prescribed in 49.504(a)(1), insert the following clause:</P>\n<EXTRACT>\n<HD1>Default (Fixed-Price Supply and Service) (APR 1984)\n</HD1>\n<P>(a)(1) The Government may, subject to paragraphs (c) and (d) below, by written notice of default to the Contractor, terminate this contract in whole or in part if the Contractor fails to—</P>\n<P>(i) Deliver the supplies or to perform the services within the time specified in this contract or any extension;</P>\n<P>(ii) Make progress, so as to endanger performance of this contract (but see subparagraph (a)(2) below); or</P>\n<P>(iii) Perform any of the other provisions of this contract (but see subparagraph (a)(2) below).</P>\n<P>(2) The Government's right to terminate this contract under subdivisions (1)(ii) and (1)(iii) above, may be exercised if the Contractor does not cure such failure within 10 days (or more if authorized in writing by the Contracting Officer) after receipt of the notice from the Contracting Officer specifying the failure.</P>\n<P>(b) If the Government terminates this contract in whole or in part, it may acquire, under the terms and in the manner the Contracting Officer considers appropriate, supplies or services similar to those terminated, and the Contractor will be liable to the Government for any excess costs for those supplies or services. However, the Contractor shall continue the work not terminated.</P>\n<P>(c) Except for defaults of subcontractors at any tier, the Contractor shall not be liable for any excess costs if the failure to perform the contract arises from causes beyond the control and without the fault or negligence of the Contractor. Examples of such causes include (1) acts of God or of the public enemy, (2) acts of the Government in either its sovereign or contractual capacity, (3) fires, (4) floods, (5) epidemics, (6) quarantine restrictions (7) strikes, (8) freight embargoes, and (9) unusually severe weather. In each instance the failure to perform must be beyond the control and without the fault or negligence of the Contractor.</P>\n<P>(d) If the failure to perform is caused by the default of a subcontractor at any tier, and if the cause of the default is beyond the control of both the Contractor and subcontractor, and without the fault or negligence of either, the Contractor shall not be liable for any excess costs for failure to perform, unless the subcontracted supplies or services were obtainable from other sources in sufficient time for the Contractor to meet the required delivery schedule.</P>\n<P>(e) If this contract is terminated for default, the Government may require the Contractor to transfer title and deliver to the Government, as directed by the Contracting Officer, any (1) completed supplies, and (2) partially completed supplies and materials, parts, tools, dies, jigs, fixtures, plans, drawings, information, and contract rights (collectively referred to as <I>manufacturing materials</I> in this clause) that the Contractor has specifically produced or acquired for the terminated portion of this contract. Upon direction of the Contracting Officer, the Contractor shall also protect and preserve property in its possession in which the Government has an interest.</P>\n<P>(f) The Government shall pay contract price for completed supplies delivered and accepted. The Contractor and Contracting Officer shall agree on the amount of payment for manufacturing materials delivered and accepted and for the protection and preservation of the property. Failure to agree will be a dispute under the Disputes clause. The Government may withhold from these amounts any sum the Contracting Officer determines to be necessary to protect the Government against loss because of outstanding liens or claims of former lien holders.</P>\n<P>(g) If, after termination, it is determined that the Contractor was not in default, or that the default was excusable, the rights and obligations of the parties shall be the same as if the termination had been issued for the convenience of the Government.</P>\n<P>(h) The rights and remedies of the Government in this clause are in addition to any other rights and remedies provided by law or under this contract.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (APR 1984). If the contract is for transportation or transportation-related services, delete paragraph (f) of the basic clause, redesignate the remaining paragraphs accordingly, and substitute the following paragraphs (a) and (e) for paragraphs (a) and (e) of the basic clause:</P>\n<EXTRACT>\n<P>(a)(1) The Government may, subject to paragraphs (c) and (d) below, by written notice of default to the Contractor, terminate this contract in whole or in part if the Contractor fails to—</P>\n<P>(i) Pick up the commodities or to perform the services, including delivery services, within the time specified in this contract or any extension;</P>\n<P>(ii) Make progress, so as to endanger performance of this contract (but see subparagraph (a)(2) below); or</P>\n<P>(iii) Perform any of the other provisions of this contract (but see subparagraph (a)(2) below).</P>\n<P>(2) The Government's right to terminate this contract under subdivisions (1)(ii) and (1)(iii) above, may be exercised if the Contractor does not cure such failure within 10 days (or more if authorized in writing by the Contracting Officer) after receipt of the notice from the Contracting Officer specifying the failure.</P>\n<P>(e) If this contract is terminated while the Contractor has possession of Government goods, the Contractor shall, upon direction of the Contracting Officer, protect and preserve the goods until surrendered to the Government or its agent. The Contractor and Contracting Officer shall agree on payment for the preservation and protection of goods. Failure to agree on an amount will be a dispute under the Disputes clause.</P></EXTRACT>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 60 FR 34762, July 3, 1995]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-02T23:02:47.182885+00:00","sha256":"f0870d7331a9ec82a7886ffb0efe86bc13e2927211ecb96d4917c174edee6c56"},"2026-10-30/52.232-1":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.232-1\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.232-1&quot;,&quot;citation&quot;:&quot;48 CFR 52.232-1&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.232-1&quot;}\">\n<HEAD>52.232-1 Payments.</HEAD>\n<P>As prescribed in 32.111(a)(1), insert the following clause, appropriately modified with respect to payment due date in accordance with agency regulations, in solicitations and contracts when a fixed-price supply contract, a fixed-price service contract, or a contract for nonregulated communication services is contemplated:</P>\n<EXTRACT>\n<HD1>Payments (APR 1984)\n</HD1>\n<P>The Government shall pay the Contractor, upon the submission of proper invoices or vouchers, the prices stipulated in this contract for supplies delivered and accepted or services rendered and accepted, less any deductions provided in this contract. Unless otherwise specified in this contract, payment shall be made on partial deliveries accepted by the Government if—</P>\n<P>(a) The amount due on the deliveries warrants it; or</P>\n<P>(b) The Contractor requests it and the amount due on the deliveries is at least $1,000 or 50 percent of the total contract price.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 56 FR 41744, Aug. 22, 1991]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:37.497984+00:00","sha256":"af8f7d1e91f1e9d8ff5b3d3de7df9401d86f499a09e20c8f7413bf308daf41ea"},"2026-10-30/52.222-26":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.222-26\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.222-26&quot;,&quot;citation&quot;:&quot;48 CFR 52.222-26&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.222-26&quot;}\">\n<HEAD>52.222-26 Equal Opportunity.</HEAD>\n<P>As prescribed in 22.810(e), insert the following clause:</P>\n<EXTRACT>\n<HD1>Equal Opportunity (SEP 2016)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Compensation</I> means any payments made to, or on behalf of, an employee or offered to an applicant as remuneration for employment, including but not limited to salary, wages, overtime pay, shift differentials, bonuses, commissions, vacation and holiday pay, allowances, insurance and other benefits, stock options and awards, profit sharing, and retirement.</P>\n<P><I>Compensation information</I> means the amount and type of compensation provided to employees or offered to applicants, including, but not limited to, the desire of the Contractor to attract and retain a particular employee for the value the employee is perceived to add to the Contractor's profit or productivity; the availability of employees with like skills in the marketplace; market research about the worth of similar jobs in the relevant marketplace; job analysis, descriptions, and evaluations; salary and pay structures; salary surveys; labor union agreements; and Contractor decisions, statements and policies related to setting or altering employee compensation.</P>\n<P><I>Essential job functions</I> means the fundamental job duties of the employment position an individual holds. A job function may be considered essential if—</P>\n<P>(1) The access to compensation information is necessary in order to perform that function or another routinely assigned business task; or</P>\n<P>(2) The function or duties of the position include protecting and maintaining the privacy of employee personnel records, including compensation information.</P>\n<P><I>Gender identity</I> has the meaning given by the Department of Labor's Office of Federal Contract Compliance Programs, and is found at <I>www.dol.gov/ofccp/LGBT/LGBT_FAQs.html.</I></P>\n<P><I>Sexual orientation</I> has the meaning given by the Department of Labor's Office of Federal Contract Compliance Programs, and is found at <I>www.dol.gov/ofccp/LGBT/LGBT_FAQs.html.</I></P>\n<P><I>United States</I> means the 50 States, the District of Columbia, Puerto Rico, the Northern Mariana Islands, American Samoa, Guam, the U.S. Virgin Islands, and Wake Island.</P>\n<P>(b)(1) If, during any 12-month period (including the 12 months preceding the award of this contract), the Contractor has been or is awarded nonexempt Federal contracts and/or subcontracts that have an aggregate value in excess of $10,000, the Contractor shall comply with this clause, except for work performed outside the United States by employees who were not recruited within the United States. Upon request, the Contractor shall provide information necessary to determine the applicability of this clause.</P>\n<P>(2) If the Contractor is a religious corporation, association, educational institution, or society, the requirements of this clause do not apply with respect to the employment of individuals of a particular religion to perform work connected with the carrying on of the Contractor's activities (41 CFR 60-1.5).</P>\n<P>(c)(1) The Contractor shall not discriminate against any employee or applicant for employment because of race, color, religion, sex, sexual orientation, gender identity, or national origin. However, it shall not be a violation of this clause for the Contractor to extend a publicly announced preference in employment to Indians living on or near an Indian reservation, in connection with employment opportunities on or near an Indian reservation, as permitted by 41 CFR 60-1.5.</P>\n<P>(2) The Contractor shall take affirmative action to ensure that applicants are employed, and that employees are treated during employment, without regard to their race, color, religion, sex, sexual orientation, gender identity, or national origin. This shall include, but not be limited to, (i) employment, (ii) upgrading, (iii) demotion, (iv) transfer, (v) recruitment or recruitment advertising, (vi) layoff or termination, (vii) rates of pay or other forms of compensation, and (viii) selection for training, including apprenticeship.</P>\n<P>(3) The Contractor shall post in conspicuous places available to employees and applicants for employment the notices to be provided by the Contracting Officer that explain this clause.</P>\n<P>(4) The Contractor shall, in all solicitations or advertisements for employees placed by or on behalf of the Contractor, state that all qualified applicants will receive consideration for employment without regard to race, color, religion, sex, sexual orientation, gender identity, or national origin.</P>\n<P>(5)(i) The Contractor shall not discharge or in any other manner discriminate against any employee or applicant for employment because such employee or applicant has inquired about, discussed, or disclosed the compensation of the employee or applicant or another employee or applicant. This prohibition against discrimination does not apply to instances in which an employee who has access to the compensation information of other employees or applicants as a part of such employee's essential job functions discloses the compensation of such other employees or applicants to individuals who do not otherwise have access to such information, unless such disclosure is in response to a formal complaint or charge, in furtherance of an investigation, proceeding, hearing, or action, including an investigation conducted by the employer, or is consistent with the Contractor's legal duty to furnish information.</P>\n<P>(ii) The Contractor shall disseminate the prohibition on discrimination in paragraph (c)(5)(i) of this clause, using language prescribed by the Director of the Office of Federal Contract Compliance Programs (OFCCP), to employees and applicants by—</P>\n<P>(A) Incorporation into existing employee manuals or handbooks; and</P>\n<P>(B) Electronic posting or by posting a copy of the provision in conspicuous places available to employees and applicants for employment.</P>\n<P>(6) The Contractor shall send, to each labor union or representative of workers with which it has a collective bargaining agreement or other contract or understanding, the notice to be provided by the Contracting Officer advising the labor union or workers' representative of the Contractor's commitments under this clause, and post copies of the notice in conspicuous places available to employees and applicants for employment.</P>\n<P>(7) The Contractor shall comply with Executive Order 11246, as amended, and the rules, regulations, and orders of the Secretary of Labor.</P>\n<P>(8) The Contractor shall furnish to the contracting agency all information required by Executive Order 11246, as amended, and by the rules, regulations, and orders of the Secretary of Labor. The Contractor shall also file Standard Form 100 (EEO-1), or any successor form, as prescribed in 41 CFR part 60-1. Unless the Contractor has filed within the 12 months preceding the date of contract award, the Contractor shall, within 30 days after contract award, apply to either the regional Office of Federal Contract Compliance Programs (OFCCP) or the local office of the Equal Employment Opportunity Commission for the necessary forms.</P>\n<P>(9) The Contractor shall permit access to its premises, during normal business hours, by the contracting agency or the OFCCP for the purpose of conducting on-site compliance evaluations and complaint investigations. The Contractor shall permit the Government to inspect and copy any books, accounts, records (including computerized records), and other material that may be relevant to the matter under investigation and pertinent to compliance with Executive Order 11246, as amended, and rules and regulations that implement the Executive Order.</P>\n<P>(10) If the OFCCP determines that the Contractor is not in compliance with this clause or any rule, regulation, or order of the Secretary of Labor, this contract may be canceled, terminated, or suspended in whole or in part and the Contractor may be declared ineligible for further Government contracts, under the procedures authorized in Executive Order 11246, as amended. In addition, sanctions may be imposed and remedies invoked against the Contractor as provided in Executive Order 11246, as amended; in the rules, regulations, and orders of the Secretary of Labor; or as otherwise provided by law.</P>\n<P>(11) The Contractor shall include the terms and conditions of this clause in every subcontract or purchase order that is not exempted by the rules, regulations, or orders of the Secretary of Labor issued under Executive Order 11246, as amended, so that these terms and conditions will be binding upon each subcontractor or vendor.</P>\n<P>(12) The Contractor shall take such action with respect to any subcontract or purchase order as the Director of OFCC Pmay direct as a means of enforcing these terms and conditions, including sanctions for noncompliance; <I>provided,</I> that if the Contractor becomes involved in, or is threatened with, litigation with a subcontractor or vendor as a result of any direction, the Contractor may request the United States to enter into the litigation to protect the interests of the United States.</P>\n<P>(d) Notwithstanding any other clause in this contract, disputes relative to this clause will be governed by the procedures in 41 CFR part 60-1.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (FEB 1999). As prescribed in 22.810(e), add the following as a preamble to the clause:</P>\n<EXTRACT>\n<P><I>Notice.</I> The following terms of this clause are waived for this contract: ____ [<I>Contracting Officer shall list terms</I>].</P></EXTRACT>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 63 FR 70286, Dec. 18, 1998; 67 FR 13067, Mar. 20, 2002; 72 FR 13588, Mar. 22, 2007; 80 FR 19509, Apr. 10, 2015; 81 FR 67734, Sept. 30, 2016]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:39.604527+00:00","sha256":"7fa47ac0ce72f6c1ffa4d0492149227dc062e21cbe08caa76a712202cbca180a"},"2026-10-30/52.219-8":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.219-8\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.219-8&quot;,&quot;citation&quot;:&quot;48 CFR 52.219-8&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.219-8&quot;}\">\n<HEAD>52.219-8 Utilization of Small Business Concerns.</HEAD>\n<P>As prescribed in 19.708(a), insert the following clause:</P>\n<EXTRACT>\n<HD1>Utilization of Small Business Concerns (JAN 2025)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this contract—</P>\n<P><I>HUBZone small business concern</I> means a small business concern that meets the requirements described in 13 CFR 126.200, certified by the Small Business Administration (SBA) and designated by SBA as a HUBZone small business concern in the Dynamic Small Business Search (DSBS) and SAM.</P>\n<P><I>Service-disabled veteran-owned small business (SDVOSB) concern</I> means a small business concern—</P>\n<P>(1)(i) Not less than 51 percent of which is owned and controlled by one or more service-disabled veterans or, in the case of any publicly owned business, not less than 51 percent of the stock of which is owned by one or more service-disabled veterans; and</P>\n<P>(ii) The management and daily business operations of which are controlled by one or more service-disabled veterans or, in the case of a service-disabled veteran with permanent and severe disability, the spouse or permanent caregiver of such veteran; or</P>\n<P>(2) A small business concern eligible under the SDVOSB Program in accordance with 13 CFR part 128 (see subpart 19.14).</P>\n<P>(3) <I>Service-disabled veteran,</I> as used in this definition, means a veteran, as defined in 38 U.S.C. 101(2), with a disability that is service-connected, as defined in 38 U.S.C. 101(16), and who is registered in the Beneficiary Identification and Records Locator Subsystem, or successor system that is maintained by the Department of Veterans Affairs' Veterans Benefits Administration, as a service-disabled veteran.</P>\n<P><I>Service</I>-<I>disabled veteran-owned small business (SDVOSB) concern eligible under the SDVOSB Program</I> means an SDVOSB concern that—</P>\n<P>(1) Effective January 1, 2024, is designated in the System for Award Management (SAM) as certified by the Small Business Administration (SBA) in accordance with 13 CFR 128.300; or</P>\n<P>(2) Has represented that it is an SDVOSB concern in SAM and submitted a complete application for certification to SBA on or before December 31, 2023.</P>\n<P><I>Service-disabled veteran-owned small business (SDVOSB) Program</I> means a program that authorizes contracting officers to limit competition, including award on a sole-source basis, to SDVOSB concerns eligible under the SDVOSB Program.</P>\n<P><I>Small business concern</I> means a concern, including its affiliates, that is independently owned and operated, not dominant in its field of operation and qualified as a small business under the criteria and size standards in 13 CFR part 121, including the size standard that corresponds to the NAICS code assigned to the contract or subcontract.</P>\n<P><I>Small disadvantaged business concern,</I> consistent with 13 CFR 124.1001, means a small business concern under the size standard applicable to the acquisition, that—</P>\n<P>(1) Is at least 51 percent unconditionally and directly owned (as defined at 13 CFR 124.105) by—</P>\n<P>(i) One or more socially disadvantaged (as defined at 13 CFR 124.103) and economically disadvantaged (as defined at 13 CFR 124.104) individuals who are citizens of the United States; and</P>\n<P>(ii) Each individual claiming economic disadvantage has a net worth not exceeding the threshold at 13 CFR 124.104(c)(2) after taking into account the applicable exclusions set forth at 13 CFR 124.104(c)(2); and</P>\n<P>(2) The management and daily business operations of which are controlled (as defined at 13.CFR 124.106) by individuals, who meet the criteria in paragraphs (1)(i) and (ii) of this definition.</P>\n<P><I>Veteran-owned small business concern</I> means a small business concern—</P>\n<P>(1) Not less than 51 percent of which is owned and controlled by one or more veterans (as defined at 38 U.S.C. 101(2)) or, in the case of any publicly owned business, not less than 51 percent of the stock of which is owned by one or more veterans; and</P>\n<P>(2) The management and daily business operations of which are controlled by one or more veterans.</P>\n<P><I>Women-owned small business concern</I> means a small business concern—</P>\n<P>(1) That is at least 51 percent owned by one or more women, or, in the case of any publicly owned business, at least 51 percent of the stock of which is owned by one or more women; and</P>\n<P>(2) Whose management and daily business operations are controlled by one or more women.</P>\n<P>(b) It is the policy of the United States that small business concerns, veteran-owned small business concerns, service-disabled veteran-owned small business concerns, HUBZone small business concerns, small disadvantaged business concerns, and women-owned small business concerns shall have the maximum practicable opportunity to participate in performing contracts let by any Federal agency, including contracts and subcontracts for subsystems, assemblies, components, and related services for major systems. It is further the policy of the United States that its prime contractors establish procedures to ensure the timely payment of amounts due pursuant to the terms of their subcontracts with small business concerns, veteran-owned small business concerns, service-disabled veteran-owned small business concerns, HUBZone small business concerns, small disadvantaged business concerns, and women-owned small business concerns.</P>\n<P>(c)(1) A joint venture qualifies as a small business concern if—</P>\n<P>(i) Each party to the joint venture qualifies as small under the size standard for the solicitation; or</P>\n<P>(ii) The protégé is small under the size standard for the solicitation in a joint venture comprised of a mentor and protégé with an approved mentor-protégé agreement under a SBA mentor-protégé program. (See 13 CFR 125.9(d).)</P>\n<P>(2) A joint venture qualifies as a HUBZone small business concern if it complies with the requirements in 13 CFR 126.616(a) through (c).</P>\n<P>(d) The Contractor hereby agrees to carry out this policy in the awarding of subcontracts to the fullest extent consistent with efficient contract performance. The Contractor further agrees to cooperate in any studies or surveys as may be conducted by the United States Small Business Administration or the awarding agency of the United States as may be necessary to determine the extent of the Contractor's compliance with this clause.</P>\n<P>(e)(1) Unless the Contractor has reason to question the representation, it may accept a subcontractor's written representations of its size and socioeconomic status as a small business, small disadvantaged business, veteran-owned small business, service-disabled veteran-owned small business, or a women-owned small business if the subcontractor represents that the size and socioeconomic status representations with its offer are current, accurate, and complete as of the date of the offer for the subcontract.</P>\n<P>(2) Unless the Contractor has reason to question the representation, it may accept a subcontractor's representations of its size and socioeconomic status as a small business, small disadvantaged business, veteran-owned small business, service-disabled veteran-owned small business, or a women-owned small business in the System for Award Management (SAM) if—</P>\n<P>(i) The subcontractor is registered in SAM; and</P>\n<P>(ii) The subcontractor represents that the size and socioeconomic status representations made in SAM are current, accurate and complete as of the date of the offer for the subcontract.</P>\n<P>(3) The Contractor may not require the use of SAM for the purposes of representing size or socioeconomic status in connection with a subcontract.</P>\n<P>(4) In accordance with 13 CFR 121.411, 126.900, 127.700, and 128.600, a contractor acting in good faith is not liable for misrepresentations made by its subcontractors regarding the subcontractor's size or socioeconomic status.</P>\n<P>(5) The Contractor shall confirm that a subcontractor representing itself as a HUBZone small business concern is certified by SBA as a HUBZone small business concern by accessing SAM or by accessing DSBS at <I>https://web.sba.gov/pro-net/search/dsp_dsbs.cfm.</I> If the subcontractor is a joint venture, the Contractor shall confirm that at least one party to the joint venture is certified by SBA as a HUBZone small business concern. The Contractor may confirm the representation by accessing SAM.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[63 FR 70275, Dec. 18, 1998]\n</CITA>\n<EDNOTE>\n<HED>Editorial Note:</HED><PSPACE>For <E T=\"04\">Federal Register</E> citations affecting section 52.219-8, see the List of CFR Sections Affected, which appears in the Finding Aids section of the printed volume and at <I>www.govinfo.gov.</I></PSPACE></EDNOTE>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:44.610081+00:00","sha256":"77fa1d2866c45a304f57e8fda153d7f4a70a3ab7fd71093cc0a16c7aa80b699a"},"2026-10-30/52.237-3":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.237-3\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.237-3&quot;,&quot;citation&quot;:&quot;48 CFR 52.237-3&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.237-3&quot;}\">\n<HEAD>52.237-3 Continuity of Services.</HEAD>\n<P>As prescribed in 37.110(c), insert the following clause:</P>\n<EXTRACT>\n<HD1>Continuity of Services (JAN 1991)\n</HD1>\n<P>(a) The Contractor recognizes that the services under this contract are vital to the Government and must be continued without interruption and that, upon contract expiration, a successor, either the Government or another contractor, may continue them. The Contractor agrees to (1) furnish phase-in training and (2) exercise its best efforts and cooperation to effect an orderly and efficient transition to a successor.</P>\n<P>(b) The Contractor shall, upon the Contracting Officer's written notice, (1) furnish phase-in, phase-out services for up to 90 days after this contract expires and (2) negotiate in good faith a plan with a successor to determine the nature and extent of phase-in, phase-out services required. The plan shall specify a training program and a date for transferring responsibilities for each division of work described in the plan, and shall be subject to the Contracting Officer's approval. The Contractor shall provide sufficient experienced personnel during the phase-in, phase-out period to ensure that the services called for by this contract are maintained at the required level of proficiency.</P>\n<P>(c) The Contractor shall allow as many personnel as practicable to remain on the job to help the successor maintain the continuity and consistency of the services required by this contract. The Contractor also shall disclose necessary personnel records and allow the successor to conduct on-site interviews with these employees. If selected employees are agreeable to the change, the Contractor shall release them at a mutually agreeable date and negotiate transfer of their earned fringe benefits to the successor.</P>\n<P>(d) The Contractor shall be reimbursed for all reasonable phase-in, phase-out costs (i.e., costs incurred within the agreed period after contract expiration that result from phase-in, phase-out operations) and a fee (profit) not to exceed a pro rata portion of the fee (profit) under this contract.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 55 FR 52799, Dec. 21, 1990; 62 FR 40238, July 25, 1997]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:46.736480+00:00","sha256":"89609a7c03cd6d2f5df01a8eaacd6839f27780c36bd0263d854ed9ef7246356f"},"2026-10-30/52.222-4":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.222-4\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.222-4&quot;,&quot;citation&quot;:&quot;48 CFR 52.222-4&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.222-4&quot;}\">\n<HEAD>52.222-4 Contract Work Hours and Safety Standards—Overtime Compensation.</HEAD>\n<P>As prescribed in 22.305, insert the following clause:</P>\n<EXTRACT>\n<HD1>Contract Work Hours and Safety Standards—Overtime Compensation (MAY 2018)\n</HD1>\n<P>(a) <I>Overtime requirements.</I> No Contractor or subcontractor employing laborers or mechanics (see Federal Acquisition Regulation 22.300) shall require or permit them to work over 40 hours in any workweek unless they are paid at least 1 and\n<FR>1/2</FR> times the basic rate of pay for each hour worked over 40 hours.</P>\n<P>(b) <I>Violation; liability for unpaid wages; liquidated damages.</I> The responsible Contractor and subcontractor are liable for unpaid wages if they violate the terms in paragraph (a) of this clause. In addition, the Contractor and subcontractor are liable for liquidated damages payable to the Government. The Contracting Officer will assess liquidated damages at the rate specified at 29 CFR 5.5(b)(2) per affected employee for each calendar day on which the employer required or permitted the employee to work in excess of the standard workweek of 40 hours without paying overtime wages required by the Contract Work Hours and Safety Standards statute (found at 40 U.S.C. chapter 37). In accordance with the Federal Civil Penalties Inflation Adjustment Act of 1990 (28 U.S.C. 2461 Note), the Department of Labor adjusts this civil monetary penalty for inflation no later than January 15 each year.</P>\n<P>(c) <I>Withholding for unpaid wages and liquidated damages.</I> The Contracting Officer will withhold from payments due under the contract sufficient funds required to satisfy any Contractor or subcontractor liabilities for unpaid wages and liquidated damages. If amounts withheld under the contract are insufficient to satisfy Contractor or subcontractor liabilities, the Contracting Officer will withhold payments from other Federal or Federally assisted contracts held by the same Contractor that are subject to the Contract Work Hours and Safety Standards statute.</P>\n<P>(d) <I>Payrolls and basic records.</I> (1) The Contractor and its subcontractors shall maintain payrolls and basic payroll records for all laborers and mechanics working on the contract during the contract and shall make them available to the Government until 3 years after contract completion. The records shall contain the name and address of each employee, social security number, labor classifications, hourly rates of wages paid, daily and weekly number of hours worked, deductions made, and actual wages paid. The records need not duplicate those required for construction work by Department of Labor regulations at 29 CFR 5.5(a)(3) implementing the Construction Wage Rate Requirements statute.</P>\n<P>(2) The Contractor and its subcontractors shall allow authorized representatives of the Contracting Officer or the Department of Labor to inspect, copy, or transcribe records maintained under paragraph (d)(1) of this clause. The Contractor or subcontractor also shall allow authorized representatives of the Contracting Officer or Department of Labor to interview employees in the workplace during working hours.</P>\n<P>(e) <I>Subcontracts.</I> The Contractor shall insert the provisions set forth in paragraphs (a) through (d) of this clause in subcontracts that may require or involve the employment of laborers and mechanics and require subcontractors to include these provisions in any such lower tier subcontracts. The Contractor shall be responsible for compliance by any subcontractor or lower-tier subcontractor with the provisions set forth in paragraphs (a) through (d) of this clause.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[65 FR 46067, July 26, 2000, as amended at 70 FR 33667, June 8, 2005; 79 FR 24217, Apr. 29, 2014; 83 FR 19149, May 1, 2018]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:51.739709+00:00","sha256":"7a00a70e804b0bd66e821bd84256939dc2e67d9d326a2bf8b3fec50a10076547"},"2026-10-30/52.215-19":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.215-19\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.215-19&quot;,&quot;citation&quot;:&quot;48 CFR 52.215-19&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.215-19&quot;}\">\n<HEAD>52.215-19 Notification of Ownership Changes.</HEAD>\n<P>As prescribed in 15.408(k), insert the following clause:</P>\n<EXTRACT>\n<HD1>Notification of Ownership Changes (OCT 1997)\n</HD1>\n<P>(a) The Contractor shall make the following notifications in writing:</P>\n<P>(1) When the Contractor becomes aware that a change in its ownership has occurred, or is certain to occur, that could result in changes in the valuation of its capitalized assets in the accounting records, the Contractor shall notify the Administrative Contracting Officer (ACO) within 30 days.</P>\n<P>(2) The Contractor shall also notify the ACO within 30 days whenever changes to asset valuations or any other cost changes have occurred or are certain to occur as a result of a change in ownership.</P>\n<P>(b) The Contractor shall—</P>\n<P>(1) Maintain current, accurate, and complete inventory records of assets and their costs;</P>\n<P>(2) Provide the ACO or designated representative ready access to the records upon request;</P>\n<P>(3) Ensure that all individual and grouped assets, their capitalized values, accumulated depreciation or amortization, and remaining useful lives are identified accurately before and after each of the Contractor's ownership changes; and</P>\n<P>(4) Retain and continue to maintain depreciation and amortization schedules based on the asset records maintained before each Contractor ownership change.</P>\n<P>(c) The Contractor shall include the substance of this clause in all subcontracts under this contract that meet the applicability requirement of FAR 15.408(k).</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[62 FR 51264, Sept. 30, 1997]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:53.874377+00:00","sha256":"02a9b0121c62827c42eb88612994c658c447b818eb88ffd20a3917cdae8262d1"},"2026-10-30/52.203-13":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.203-13\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.203-13&quot;,&quot;citation&quot;:&quot;48 CFR 52.203-13&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.203-13&quot;}\">\n<HEAD>52.203-13 Contractor Code of Business Ethics and Conduct.</HEAD>\n<P>As prescribed in 3.1004(a), insert the following clause:</P>\n<EXTRACT>\n<HD1>Contractor Code of Business Ethics and Conduct (NOV 2021)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Agent</I> means any individual, including a director, an officer, an employee, or an independent Contractor, authorized to act on behalf of the organization.</P>\n<P><I>Full cooperation</I>—(1) Means disclosure to the Government of the information sufficient for law enforcement to identify the nature and extent of the offense and the individuals responsible for the conduct. It includes providing timely and complete response to Government auditors' and investigators' request for documents and access to employees with information;</P>\n<P>(2) Does not foreclose any Contractor rights arising in law, the FAR, or the terms of the contract. It does not require—</P>\n<P>(i) A Contractor to waive its attorney-client privilege or the protections afforded by the attorney work product doctrine; or</P>\n<P>(ii) Any officer, director, owner, or employee of the Contractor, including a sole proprietor, to waive his or her attorney client privilege or Fifth Amendment rights; and</P>\n<P>(3) Does not restrict a Contractor from—</P>\n<P>(i) Conducting an internal investigation; or</P>\n<P>(ii) Defending a proceeding or dispute arising under the contract or related to a potential or disclosed violation.</P>\n<P><I>Principal</I> means an officer, director, owner, partner, or a person having primary management or supervisory responsibilities within a business entity (<I>e.g.</I>, general manager; plant manager; head of a division or business segment; and similar positions).</P>\n<P><I>Subcontract</I> means any contract entered into by a subcontractor to furnish supplies or services for performance of a prime contract or a subcontract.</P>\n<P><I>Subcontractor</I> means any supplier, distributor, vendor, or firm that furnished supplies or services to or for a prime contractor or another subcontractor.</P>\n<P><I>United States</I> means the 50 States, the District of Columbia, and outlying areas.</P>\n<P>(b) <I>Code of business ethics and conduct.</I> (1) Within 30 days after contract award, unless the Contracting Officer establishes a longer time period, the Contractor shall—</P>\n<P>(i) Have a written code of business ethics and conduct;</P>\n<P>(ii) Make a copy of the code available to each employee engaged in performance of the contract.</P>\n<P>(2) The Contractor shall—</P>\n<P>(i) Exercise due diligence to prevent and detect criminal conduct; and</P>\n<P>(ii) Otherwise promote an organizational culture that encourages ethical conduct and a commitment to compliance with the law.</P>\n<P>(3)(i) The Contractor shall timely disclose, in writing, to the agency Office of the Inspector General (OIG), with a copy to the Contracting Officer, whenever, in connection with the award, performance, or closeout of this contract or any subcontract thereunder, the Contractor has credible evidence that a principal, employee, agent, or subcontractor of the Contractor has committed—</P>\n<P>(A) A violation of Federal criminal law involving fraud, conflict of interest, bribery, or gratuity violations found in Title 18 of the United States Code; or</P>\n<P>(B) A violation of the civil False Claims Act (31 U.S.C. 3729-3733).</P>\n<P>(ii) The Government, to the extent permitted by law and regulation, will safeguard and treat information obtained pursuant to the Contractor's disclosure as confidential where the information has been marked “confidential” or “proprietary” by the company. To the extent permitted by law and regulation, such information will not be released by the Government to the public pursuant to a Freedom of Information Act request, 5 U.S.C. Section 552, without prior notification to the Contractor. The Government may transfer documents provided by the Contractor to any department or agency within the Executive Branch if the information relates to matters within the organization's jurisdiction.</P>\n<P>(iii) If the violation relates to an order against a Governmentwide acquisition contract, a multi-agency contract, a multiple-award schedule contract such as the Federal Supply Schedule, or any other procurement instrument intended for use by multiple agencies, the Contractor shall notify the OIG of the ordering agency and the IG of the agency responsible for the basic contract.</P>\n<P>(c) Business ethics awareness and compliance program and internal control system. This paragraph (c) does not apply if the Contractor has represented itself as a small business concern pursuant to the award of this contract or if this contract is for the acquisition of a commercial product or commercial service as defined at FAR 2.101. The Contractor shall establish the following within 90 days after contract award, unless the Contracting Officer establishes a longer time period:</P>\n<P>(1) An ongoing business ethics awareness and compliance program.</P>\n<P>(i) This program shall include reasonable steps to communicate periodically and in a practical manner the Contractor's standards and procedures and other aspects of the Contractor's business ethics awareness and compliance program and internal control system, by conducting effective training programs and otherwise disseminating information appropriate to an individual's respective roles and responsibilities.</P>\n<P>(ii) The training conducted under this program shall be provided to the Contractor's principals and employees, and as appropriate, the Contractor's agents and subcontractors.</P>\n<P>(2) An internal control system.</P>\n<P>(i) The Contractor's internal control system shall—</P>\n<P>(A) Establish standards and procedures to facilitate timely discovery of improper conduct in connection with Government contracts; and</P>\n<P>(B) Ensure corrective measures are promptly instituted and carried out.</P>\n<P>(ii) At a minimum, the Contractor's internal control system shall provide for the following:</P>\n<P>(A) Assignment of responsibility at a sufficiently high level and adequate resources to ensure effectiveness of the business ethics awareness and compliance program and internal control system.</P>\n<P>(B) Reasonable efforts not to include an individual as a principal, whom due diligence would have exposed as having engaged in conduct that is in conflict with the Contractor's code of business ethics and conduct.</P>\n<P>(C) Periodic reviews of company business practices, procedures, policies, and internal controls for compliance with the Contractor's code of business ethics and conduct and the special requirements of Government contracting, including—</P>\n<P>(<I>1</I>) Monitoring and auditing to detect criminal conduct;</P>\n<P>(<I>2</I>) Periodic evaluation of the effectiveness of the business ethics awareness and compliance program and internal control system, especially if criminal conduct has been detected; and</P>\n<P>(<I>3</I>) Periodic assessment of the risk of criminal conduct, with appropriate steps to design, implement, or modify the business ethics awareness and compliance program and the internal control system as necessary to reduce the risk of criminal conduct identified through this process.</P>\n<P>(D) An internal reporting mechanism, such as a hotline, which allows for anonymity or confidentiality, by which employees may report suspected instances of improper conduct, and instructions that encourage employees to make such reports.</P>\n<P>(E) Disciplinary action for improper conduct or for failing to take reasonable steps to prevent or detect improper conduct.</P>\n<P>(F) Timely disclosure, in writing, to the agency OIG, with a copy to the Contracting Officer, whenever, in connection with the award, performance, or closeout of any Government contract performed by the Contractor or a subcontractor thereunder, the Contractor has credible evidence that a principal, employee, agent, or subcontractor of the Contractor has committed a violation of Federal criminal law involving fraud, conflict of interest, bribery, or gratuity violations found in Title 18 U.S.C. or a violation of the civil False Claims Act (31 U.S.C. 3729-3733).</P>\n<P>(<I>1</I>) If a violation relates to more than one Government contract, the Contractor may make the disclosure to the agency OIG and Contracting Officer responsible for the largest dollar value contract impacted by the violation.</P>\n<P>(<I>2</I>) If the violation relates to an order against a Governmentwide acquisition contract, a multi-agency contract, a multiple-award schedule contract such as the Federal Supply Schedule, or any other procurement instrument intended for use by multiple agencies, the contractor shall notify the OIG of the ordering agency and the IG of the agency responsible for the basic contract, and the respective agencies' contracting officers.</P>\n<P>(<I>3</I>) The disclosure requirement for an individual contract continues until at least 3 years after final payment on the contract.</P>\n<P>(<I>4</I>) The Government will safeguard such disclosures in accordance with paragraph (b)(3)(ii) of this clause.</P>\n<P>(G) Full cooperation with any Government agencies responsible for audits, investigations, or corrective actions.</P>\n<P>(d) <I>Subcontracts.</I> (1) The Contractor shall include the substance of this clause, including this paragraph (d), in subcontracts that exceed the threshold specified in FAR 3.1004(a) on the date of subcontract award and a performance period of more than 120 days.</P>\n<P>(2) In altering this clause to identify the appropriate parties, all disclosures of violation of the civil False Claims Act or of Federal criminal law shall be directed to the agency Office of the Inspector General, with a copy to the Contracting Officer.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[72 FR 65882, Nov. 23, 2007, as amended at 73 FR 67091, Nov. 12, 2008; 75 FR 14066, Mar. 23, 2010; 80 FR 38299, July 2, 2015; 85 FR 27091, May 6, 2020; 86 FR 61032, Nov. 4, 2021]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:12:58.871757+00:00","sha256":"528159169dfa30d1ffc4b7cba006d8e45b00fa7a61c666d69e2b6d259ddd56dc"},"2026-10-30/52.242-15":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.242-15\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.242-15&quot;,&quot;citation&quot;:&quot;48 CFR 52.242-15&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.242-15&quot;}\">\n<HEAD>52.242-15 Stop-Work Order.</HEAD>\n<P>As prescribed in 42.1305(b), insert the following clause. The <I>90-day</I> period stated in the clause may be reduced to less than 90 days.</P>\n<EXTRACT>\n<HD1>Stop-Work Order (AUG 1989)\n</HD1>\n<P>(a) The Contracting Officer may, at any time, by written order to the Contractor, require the Contractor to stop all, or any part, of the work called for by this contract for a period of 90 days after the order is delivered to the Contractor, and for any further period to which the parties may agree. The order shall be specifically identified as a stop-work order issued under this clause. Upon receipt of the order, the Contractor shall immediately comply with its terms and take all reasonable steps to minimize the incurrence of costs allocable to the work covered by the order during the period of work stoppage. Within a period of 90 days after a stop-work order is delivered to the Contractor, or within any extension of that period to which the parties shall have agreed, the Contracting Officer shall either—</P>\n<P>(1) Cancel the stop-work order; or</P>\n<P>(2) Terminate the work covered by the order as provided in the Default, or the Termination for Convenience of the Government, clause of this contract.</P>\n<P>(b) If a stop-work order issued under this clause is canceled or the period of the order or any extension thereof expires, the Contractor shall resume work. The Contracting Officer shall make an equitable adjustment in the delivery schedule or contract price, or both, and the contract shall be modified, in writing, accordingly, if—</P>\n<P>(1) The stop-work order results in an increase in the time required for, or in the Contractor's cost properly allocable to, the performance of any part of this contract; and</P>\n<P>(2) The Contractor asserts its right to the adjustment within 30 days after the end of the period of work stoppage; <I>provided,</I> that, if the Contracting Officer decides the facts justify the action, the Contracting Officer may receive and act upon a proposal submitted at any time before final payment under this contract.</P>\n<P>(c) If a stop-work order is not canceled and the work covered by the order is terminated for the conveninece of the Government, the Contracting Officer shall allow reasonable costs resulting from the stop-work order in arriving at the termination settlement.</P>\n<P>(d) If a stop-work order is not canceled and the work covered by the order is terminated for default, the Contracting Officer shall allow, by equitable adjustment or otherwise, reasonable costs resulting from the stop-work order.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (APR 1984). If this clause is inserted in a cost-reimbursement contract, substitute in paragraph (a)(2) the words “the Termination clause of this contract” for the words “the Default, or the Termination for Convenience of the Government clause of this contract.” In paragraph (b) substitute the words “an equitable adjustment in the delivery schedule, the estimated cost, the fee, or a combination thereof, and in any other terms of the contract that may be affected for the words an equitable adjustment in the delivery schedule or contract price, or both.”</P>\n<CITA TYPE=\"N\">[48 FR 42478, Sept. 19, 1983, as amended at 50 FR 2272, Jan. 15, 1985; 54 FR 29283, July 11, 1989. Redesignated and amended at 60 FR 48251, 48256, Sept. 18, 1995]\n</CITA>\n</DIV8>\n","fetched_at":"2026-11-03T00:13:03.874465+00:00","sha256":"4882d34853eb69521e6244e4c823e3bfcf58b0be09646fe2e7a7de646d746178"},... {"2026-10-30/52.232-25":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.232-25\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.232-25&quot;,&quot;citation&quot;:&quot;48 CFR 52.232-25&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.232-25&quot;}\">\n<HEAD>52.232-25 Prompt payment.</HEAD>\n<P>As prescribed in 32.908(c), insert the following clause:</P>\n<EXTRACT>\n<HD1>Prompt Payment (JAN 2017)\n</HD1>\n<P>Notwithstanding any other payment clause in this contract, the Government will make invoice payments under the terms and conditions specified in this clause. The Government considers payment as being made on the day a check is dated or the date of an electronic funds transfer (EFT). Definitions of pertinent terms are set forth in sections 2.101, 32.001, and 32.902 of the Federal Acquisition Regulation. All days referred to in this clause are calendar days, unless otherwise specified. (However, see paragraph (a)(4) of this clause concerning payments due on Saturdays, Sundays, and legal holidays.)</P>\n<P>(a) <I>Invoice payments</I>—(1) <I>Due date.</I> (i) Except as indicated in paragraphs (a)(2) and (c) of this clause, the due date for making invoice payments by the designated payment office is the later of the following two events:</P>\n<P>(A) The 30th day after the designated billing office receives a proper invoice from the Contractor (except as provided in paragraph (a)(1)(ii) of this clause).</P>\n<P>(B) The 30th day after Government acceptance of supplies delivered or services performed. For a final invoice, when the payment amount is subject to contract settlement actions, acceptance is deemed to occur on the effective date of the contract settlement.</P>\n<P>(ii) If the designated billing office fails to annotate the invoice with the actual date of receipt at the time of receipt, the invoice payment due date is the 30th day after the date of the Contractor's invoice, provided the designated billing office receives a proper invoice and there is no disagreement over quantity, quality, or Contractor compliance with contract requirements.</P>\n<P>(2) <I>Certain food products and other payments.</I> (i) Due dates on Contractor invoices for meat, meat food products, or fish; perishable agricultural commodities; and dairy products, edible fats or oils, and food products prepared from edible fats or oils are—</P>\n<P>(A) For meat or meat food products, as defined in section 2(a)(3) of the Packers and Stockyard Act of 1921 (7 U.S.C. 182(3)), and as further defined in Pub. L. 98-181, including any edible fresh or frozen poultry meat, any perishable poultry meat food product, fresh eggs, and any perishable egg product, as close as possible to, but not later than, the 7th day after product delivery.</P>\n<P>(B) For fresh or frozen fish, as defined in section 204(3) of the Fish and Seafood Promotion Act of 1986 (16 U.S.C. 4003(3)), as close as possible to, but not later than, the 7th day after product delivery.</P>\n<P>(C) For perishable agricultural commodities, as defined in section 1(4) of the Perishable Agricultural Commodities Act of 1930 (7 U.S.C. 499a(4)), as close as possible to, but not later than, the 10th day after product delivery, unless another date is specified in the contract.</P>\n<P>(D) For dairy products, as defined in section 111(e) of the Dairy Production Stabilization Act of 1983 (7 U.S.C. 4502(e)), edible fats or oils, and food products prepared from edible fats or oils, as close as possible to, but not later than, the 10th day after the date on which a proper invoice has been received. Liquid milk, cheese, certain processed cheese products, butter, yogurt, ice cream, mayonnaise, salad dressings, and other similar products, fall within this classification. Nothing in the Act limits this classification to refrigerated products. When questions arise regarding the proper classification of a specific product, prevailing industry practices will be followed in specifying a contract payment due date. The burden of proof that a classification of a specific product is, in fact, prevailing industry practice is upon the Contractor making the representation.</P>\n<P>(ii) If the contract does not require submission of an invoice for payment (<I>e.g.,</I> periodic lease payments), the due date will be as specified in the contract.</P>\n<P>(3) <I>Contractor's invoice.</I> The Contractor shall prepare and submit invoices to the designated billing office specified in the contract. A proper invoice must include the items listed in paragraphs (a)(3)(i) through (a)(3)(x) of this clause. If the invoice does not comply with these requirements, the designated billing office will return it within 7 days after receipt (3 days for meat, meat food products, or fish; 5 days for perishable agricultural commodities, dairy products, edible fats or oils, and food products prepared from edible fats or oils), with the reasons why it is not a proper invoice. The Government will take into account untimely notification when computing any interest penalty owed the Contractor.</P>\n<P>(i) Name and address of the Contractor.</P>\n<P>(ii) Invoice date and invoice number. (The Contractor should date invoices as close as possible to the date of the mailing or transmission.)</P>\n<P>(iii) Contract number or other authorization for supplies delivered or services performed (including order number and line item number).</P>\n<P>(iv) Description, quantity, unit of measure, unit price, and extended price of supplies delivered or services performed.</P>\n<P>(v) Shipping and payment terms (<I>e.g.,</I> shipment number and date of shipment, discount for prompt payment terms). Bill of lading number and weight of shipment will be shown for shipments on Government bills of lading.</P>\n<P>(vi) Name and address of Contractor official to whom payment is to be sent (must be the same as that in the contract or in a proper notice of assignment).</P>\n<P>(vii) Name (where practicable), title, phone number, and mailing address of person to notify in the event of a defective invoice.</P>\n<P>(viii) Taxpayer Identification Number (TIN). The Contractor shall include its TIN on the invoice only if required elsewhere in this contract.</P>\n<P>(ix) Electronic funds transfer (EFT) banking information.</P>\n<P>(A) The Contractor shall include EFT banking information on the invoice only if required elsewhere in this contract.</P>\n<P>(B) If EFT banking information is not required to be on the invoice, in order for the invoice to be a proper invoice, the Contractor shall have submitted correct EFT banking information in accordance with the applicable solicitation provision (<I>e.g.,</I> 52.232-38, Submission of Electronic Funds Transfer Information with Offer), contract clause (<I>e.g.,</I> 52.232-33, Payment by Electronic Funds Transfer—System for Award Management, or 52.232-34, Payment by Electronic Funds Transfer—Other Than System for Award Management), or applicable agency procedures.</P>\n<P>(C) EFT banking information is not required if the Government waived the requirement to pay by EFT.</P>\n<P>(x) Any other information or documentation required by the contract (<I>e.g.,</I> evidence of shipment).</P>\n<P>(4) <I>Interest penalty.</I> The designated payment office will pay an interest penalty automatically, without request from the Contractor, if payment is not made by the due date and the conditions listed in paragraphs (a)(4)(i) through (a)(4)(iii) of this clause are met, if applicable. However, when the due date falls on a Saturday, Sunday, or legal holiday, the designated payment office may make payment on the following working day without incurring a late payment interest penalty.</P>\n<P>(i) The designated billing office received a proper invoice.</P>\n<P>(ii) The Government processed a receiving report or other Government documentation authorizing payment, and there was no disagreement over quantity, quality, or Contractor compliance with any contract term or condition.</P>\n<P>(iii) In the case of a final invoice for any balance of funds due the Contractor for supplies delivered or services performed, the amount was not subject to further contract settlement actions between the Government and the Contractor.</P>\n<P>(5) <I>Computing penalty amount.</I> The Government will compute the interest penalty in accordance with the Office of Management and Budget prompt payment regulations at 5 CFR part 1315.</P>\n<P>(i) For the sole purpose of computing an interest penalty that might be due the Contractor, Government acceptance is deemed to occur constructively on the 7th day (unless otherwise specified in this contract) after the Contractor delivers the supplies or performs the services in accordance with the terms and conditions of the contract, unless there is a disagreement over quantity, quality, or Contractor compliance with a contract provision. If actual acceptance occurs within the constructive acceptance period, the Government will base the determination of an interest penalty on the actual date of acceptance. The constructive acceptance requirement does not, however, compel Government officials to accept supplies or services, perform contract administration functions, or make payment prior to fulfilling their responsibilities.</P>\n<P>(ii) The prompt payment regulations at 5 CFR 1315.10(c) do not require the Government to pay interest penalties if payment delays are due to disagreement between the Government and the Contractor over the payment amount or other issues involving contract compliance, or on amounts temporarily withheld or retained in accordance with the terms of the contract. The Government and the Contractor shall resolve claims involving disputes and any interest that may be payable in accordance with the clause at FAR 52.233-1, Disputes.</P>\n<P>(6) <I>Discounts for prompt payment.</I> The designated payment office will pay an interest penalty automatically, without request from the Contractor, if the Government takes a discount for prompt payment improperly. The Government will calculate the interest penalty in accordance with the prompt payment regulations at 5 CFR part 1315.</P>\n<P>(7) <I>Additional interest penalty.</I> (i) The designated payment office will pay a penalty amount, calculated in accordance with the prompt payment regulations at 5 CFR part 1315 in addition to the interest penalty amount only if—</P>\n<P>(A) The Government owes an interest penalty of $1 or more;</P>\n<P>(B) The designated payment office does not pay the interest penalty within 10 days after the date the invoice amount is paid; and</P>\n<P>(C) The Contractor makes a written demand to the designated payment office for additional penalty payment, in accordance with paragraph (a)(7)(ii) of this clause, postmarked not later than 40 days after the invoice amount is paid.</P>\n<P>(ii)(A) The Contractor shall support written demands for additional penalty payments with the following data. The Government will not request any additional data. The Contractor shall—</P>\n<P>(<I>1</I>) Specifically assert that late payment interest is due under a specific invoice, and request payment of all overdue late payment interest penalty and such additional penalty as may be required;</P>\n<P>(<I>2</I>) Attach a copy of the invoice on which the unpaid late payment interest is due; and</P>\n<P>(<I>3</I>) State that payment of the principal has been received, including the date of receipt.</P>\n<P>(B) If there is no postmark or the postmark is illegible—</P>\n<P>(<I>1</I>) The designated payment office that receives the demand will annotate it with the date of receipt, provided the demand is received on or before the 40th day after payment was made; or</P>\n<P>(<I>2</I>) If the designated payment office fails to make the required annotation, the Government will determine the demand's validity based on the date the Contractor has placed on the demand, provided such date is no later than the 40th day after payment was made.</P>\n<P>(iii) The additional penalty does not apply to payments regulated by other Government regulations (<I>e.g.,</I> payments under utility contracts subject to tariffs and regulation).</P>\n<P>(b) <I>Contract financing payment.</I> If this contract provides for contract financing, the Government will make contract financing payments in accordance with the applicable contract financing clause.</P>\n<P>(c) <I>Fast payment procedure due dates.</I> If this contract contains the clause at 52.213-1, Fast Payment Procedure, payments will be made within 15 days after the date of receipt of the invoice.</P>\n<P>(d) <I>Overpayments.</I> If the Contractor becomes aware of a duplicate contract financing or invoice payment or that the Government has otherwise overpaid on a contract financing or invoice payment, the Contractor shall—</P>\n<P>(1) Remit the overpayment amount to the payment office cited in the contract along with a description of the overpayment including the—</P>\n<P>(i) Circumstances of the overpayment (<I>e.g.</I>, duplicate payment, erroneous payment, liquidation errors, date(s) of overpayment);</P>\n<P>(ii) Affected contract number and delivery order number if applicable;</P>\n<P>(iii) Affected line item or subline item, if applicable; and</P>\n<P>(iv) Contractor point of contact.</P>\n<P>(2) Provide a copy of the remittance and supporting documentation to the Contracting Officer.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<P><I>Alternate I</I> (FEB 2002). As prescribed in 32.908(c)(3), add the following paragraph (e) to the basic clause:</P>\n<EXTRACT>\n<P>(e) <I>Invoices for interim payments.</I> For interim payments under this cost-reimbursement contract for services—</P>\n<P>(1) Paragraphs (a)(2), (a)(3), (a)(4)(ii), (a)(4)(iii), and (a)(5)(i) do not apply;</P>\n<P>(2) For purposes of computing late payment interest penalties that may apply, the due date for payment is the 30th day after the designated billing office receives a proper invoice; and</P>\n<P>(3) The contractor shall submit invoices for interim payments in accordance with paragraph (a) of FAR 52.216-7, Allowable Cost and Payment. If the invoice does not comply with contract requirements, it will be returned within 7 days after the date the designated billing office received the invoice.</P></EXTRACT>\n<CITA TYPE=\"N\">[66 FR 65361, Dec. 18, 2001, as amended at 68 FR 56684, Oct. 1, 2003; 73 FR 54006, Sept. 17, 2008; 78 FR 37683, June 21, 2013; 82 FR 4715, Jan. 13, 2017]\n</CITA>\n</DIV8>\n","sha256":"2d70f72c42da8b67ed17fbfca55cefdcedd1c24ecbdfc37f9f526bbf8c29eefc","fetched_at":"2026-11-03T14:36:44.199111+00:00"},"2026-10-30/52.244-6":{"raw":"<?xml version=\"1.0\" encoding=\"UTF-8\"?> \n<DIV8 N=\"52.244-6\" TYPE=\"SECTION\" hierarchy_metadata=\"{&quot;path&quot;:&quot;/on/_SUBSTITUTE_DATE_/title-48/section-52.244-6&quot;,&quot;citation&quot;:&quot;48 CFR 52.244-6&quot;,&quot;alternate_reference&quot;:&quot;FAR 52.244-6&quot;}\">\n<HEAD>52.244-6 Subcontracts for Commercial Products and Commercial Services.</HEAD>\n<P>As prescribed in 44.403, insert the following clause:</P>\n<EXTRACT>\n<HD1>Subcontracts for Commercial Products and Commercial Services (OCT 2025)\n</HD1>\n<P>(a) <I>Definitions.</I> As used in this clause—</P>\n<P><I>Commercial product, commercial service,</I> and <I>commercially available off-the-shelf item</I> have the meanings contained in Federal Acquisition Regulation (FAR) 2.101.</P>\n<P><I>Subcontract</I> includes a transfer of commercial products or commercial services between divisions, subsidiaries, or affiliates of the Contractor or subcontractor at any tier.</P>\n<P>(b) To the maximum extent practicable, the Contractor shall incorporate, and require its subcontractors at all tiers to incorporate, commercial products, commercial services, or nondevelopmental items as components of items to be supplied under this contract.</P>\n<P>(c)(1) The Contractor shall insert the following clauses in subcontracts for commercial products or commercial services:</P>\n<P>(i) 52.203-13, Contractor Code of Business Ethics and Conduct (NOV 2021) (41 U.S.C. 3509), if the subcontract exceeds the threshold specified in FAR 3.1004(a) on the date of subcontract award, and has a performance period of more than 120 days. In altering this clause to identify the appropriate parties, all disclosures of violation of the civil False Claims Act or of Federal criminal law shall be directed to the agency Office of the Inspector General, with a copy to the Contracting Officer.</P>\n<P>(ii) 52.203-15, Whistleblower Protections Under the American Recovery and Reinvestment Act of 2009 (JUN 2010) (Section 1553 of Pub. L. 111-5), if the subcontract is funded under the Recovery Act.</P>\n<P>(iii) 52.203-17, Contractor Employee Whistleblower Rights (NOV 2023) (41 U.S.C. 4712); this clause does not apply to contracts of DoD, NASA, the Coast Guard, or applicable elements of the intelligence community—see FAR 3.900(a).</P>\n<P>(iv) 52.203-19, Prohibition on Requiring Certain Internal Confidentiality Agreements or Statements (JAN 2017).</P>\n<P>(v) 52.204-21, Basic Safeguarding of Covered Contractor Information Systems (NOV 2021), other than subcontracts for commercially available off-the-shelf items, if flow down is required in accordance with paragraph (c) of FAR clause 52.204-21.</P>\n<P>(vi) 52.204-23, Prohibition on Contracting for Hardware, Software, and Services Developed or Provided by Kaspersky Lab Covered Entities (DEC 2023) (Section 1634 of Pub. L. 115-91).</P>\n<P>(vii) 52.204-25, Prohibition on Contracting for Certain Telecommunications and Video Surveillance Services or Equipment. (NOV 2021) (Section 889(a)(1)(A) of Pub. L. 115-232).</P>\n<P>(viii) 52.204-27, Prohibition on a ByteDance Covered Application (JUN 2023) (Section 102 of Division R of Pub. L. 117-328).</P>\n<P>(ix)(A) 52.204-30, Federal Acquisition Supply Chain Security Act Orders—Prohibition. (DEC 2023) (Pub. L. 115-390, title II).</P>\n<P>(B) Alternate I (DEC 2023) of 52.204-30.</P>\n<P>(x) 52.219-8, Utilization of Small Business Concerns (JAN 2025) (15 U.S.C. 637(d)(2) and (3)), if the subcontract offers further subcontracting opportunities. If the subcontract (except subcontracts to small business concerns) exceeds the applicable threshold specified in FAR 19.702(a) on the date of subcontract award, the subcontractor must include 52.219-8 in lower tier subcontracts that offer subcontracting opportunities.</P>\n<P>(xi) 52.222-21<B>,</B> Prohibition of Segregated Facilities (APR 2015).</P>\n<P>(xii) 52.222-26, Equal Opportunity (SEP 2016) (E.O. 11246).</P>\n<P>(xiii) 52.222-35, Equal Opportunity for Veterans (Jun 2020) (38 U.S.C. 4212(a)).</P>\n<P>(xiv) 52.222-36, Equal Opportunity for Workers with Disabilities (Jun 2020) (29 U.S.C. 793).</P>\n<P>(xv) 52.222-37, Employment Reports on Veterans (Jun 2020) (38 U.S.C. 4212).</P>\n<P>(xvi) 52.222-40, Notification of Employee Rights Under the National Labor Relations Act (DEC 2010) (E.O. 13496), if flow down is required in accordance with paragraph (f) of FAR clause 52.222-40.</P>\n<P>(xvii)(A) 52.222-50, Combating Trafficking in Persons (OCT 2025) (22 U.S.C. chapter 78 and E.O. 13627).</P>\n<P>(B) Alternate I (Mar 2015) of 52.222-50 (22 U.S.C. chapter 78 and E.O. 13627).</P>\n<P>(xviii) 52.222-55, Minimum Wages for Contractor Workers under Executive Order 14026 (JAN 2022), if flowdown is required in accordance with paragraph (k) of FAR clause 52.222-55.</P>\n<P>(xix) 52.222-62, Paid Sick Leave Under Executive Order 13706 (JAN 2022) (E.O. 13706), if flow down is required in accordance with paragraph (m) of FAR clause 52.222-62.</P>\n<P>(xx)(A) 52.224-3, Privacy Training (JAN 2017) (5 U.S.C. 552a) if flow down is required in accordance with 52.224-3(f).</P>\n<P>(B) Alternate I (JAN 2017) of 52.224-3, if flow down is required in accordance with 52.224-3(f) and the agency specifies that only its agency-provided training is acceptable).</P>\n<P>(xxi) 52.225-26, Contractors Performing Private Security Functions Outside the United States (OCT 2016) (Section 862, as amended, of the National Defense Authorization Act for Fiscal Year 2008; 10 U.S.C. Subtitle A, Part V, Subpart G Note).</P>\n<P>(xxii) 52.232-40, Providing Accelerated Payments to Small Business Subcontractors (MAR 2023), if flow down is required in accordance with paragraph (c) of FAR clause 52.232-40.</P>\n<P>(xxiii) 52.240-1, Prohibition on Unmanned Aircraft Systems Manufactured or Assembled by American Security Drone Act—Covered Foreign Entities (NOV 2024) (Sections 1821-1826, Pub. L. 118-31, 41 U.S.C. 3901 note prec.).</P>\n<P>(xxiv) 52.247-64, Preference for Privately Owned U.S.-Flag Commercial Vessels (NOV 2021) (46 U.S.C. 55305 and 10 U.S.C. 2631), if flow down is required in accordance with paragraph (d) of FAR clause 52.247-64.</P>\n<P>(2) While not required, the Contractor may flow down to subcontracts for commercial products or commercial services a minimal number of additional clauses necessary to satisfy its contractual obligations.</P>\n<P>(d) The Contractor shall include the terms of this clause, including this paragraph (d), in subcontracts awarded under this contract.</P></EXTRACT>\n<HD3>(End of clause)\n</HD3>\n<CITA TYPE=\"N\">[60 FR 48256, Sept. 18, 1995]\n</CITA>\n<EDNOTE>\n<HED>Editorial Note:</HED><PSPACE>For <E T=\"04\">Federal Register</E> citations affecting section 52.244-6, see the List of CFR Sections Affected, which appears in the Finding Aids section of the printed volume and at <I>www.govinfo.gov.</I></PSPACE></EDNOTE>\n</DIV8>\n","sha256":"441b4ba079709bb17da90049fc963aa74ed8ec3ca107b0eb118e0b23efd45890","fetched_at":"2026-11-03T14:37:04.195170+00:00"}}};
const FAR_MAX_BYTES = 768 * 1024;
const FAR_MAX_PARAGRAPHS = 240;

function canonicalContractVerdict(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return ({"compliant": "Compliant", "partially compliant": "Partially compliant",
    "non-compliant": "Non-compliant", "insufficient information": "Unclear",
    "unclear": "Unclear"})[normalized] || "Unclear";
}

function contractUnavailable(reason) {
  return {intent: "CONTRACT_OBLIGATION_AUDIT", verdict: "Unclear", obligations: [],
    clauses: [], summary: `Unclear. ${reason}`, confidence: 0.2,
    as_of: new Date().toISOString()};
}

function decodeFarText(value) {
  const entities = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
    ndash: "\u2013", mdash: "\u2014", rsquo: "\u2019", lsquo: "\u2018",
    rdquo: "\u201d", ldquo: "\u201c", hellip: "\u2026"};
  return value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, entity) => {
      if (entity[0] !== "#") return entities[entity.toLowerCase()] ?? full;
      const number = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
      return number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff)
        ? String.fromCodePoint(number) : full;
    }).replace(/\s+/g, " ").trim();
}

import { ADDITIONAL_FAR_SNAPSHOTS } from "./additional-far-snapshots.mjs";
import { TABLE_FAR_SNAPSHOTS } from "./contract-table-snapshot.mjs";

// Preserve published table structure separately from the existing paragraph
// index. This copies source cells, including empty cells and template blanks;
// it does not complete schedules, infer column roles or assess performance.
function contractTableText(markup) {
  // Explicit line/block breaks separate rendered cell fragments. Removing them
  // outright joins eCFR's real "domestic content<br></br>(yes/no)" header.
  return decodeFarText(markup.replace(/<br\b[^>]*\/?\s*>|<\/?p\b[^>]*>/gi, " "));
}

function contractPublishedTables(body) {
  const tables = [];
  let cells = 0, bytes = 0;
  const matches = [...body.matchAll(/<table\b[^>]*>[\s\S]*?<\/table\s*>/gi)];
  if (matches.length !== [...body.matchAll(/<table\b/gi)].length ||
      matches.length !== [...body.matchAll(/<\/table\s*>/gi)].length) {
    throw new Error("The published table boundary could not be verified.");
  }
  for (const match of matches) {
    if (tables.length >= 24 || [...match[0].matchAll(/<table\b/gi)].length !== 1) {
      throw new Error("The source table exceeds the bounded nonnested-table reader.");
    }
    const caption = /<caption\b[^>]*>([\s\S]*?)<\/caption\s*>/i.exec(match[0]);
    const captionText = caption ? contractTableText(caption[1]) : null;
    bytes += new TextEncoder().encode(captionText || "").length;
    if (bytes > 64000) throw new Error("The source tables exceed the text limit.");
    const rows = [];
    for (const row of match[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
      if (rows.length >= 240) throw new Error("The source table exceeds the row limit.");
      const entries = [];
      for (const entry of row[1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)) {
        const text = contractTableText(entry[3]);
        bytes += new TextEncoder().encode(text).length;
        if (++cells > 1024 || bytes > 64000) throw new Error("The source tables exceed the cell/text limit.");
        const attributes = {};
        for (const attribute of entry[2].matchAll(/\b(colspan|rowspan)\s*=\s*(?:"(\d+)"|'(\d+)'|(\d+))/gi)) {
          attributes[attribute[1].toLowerCase()] = attribute[2] ?? attribute[3] ?? attribute[4];
        }
        entries.push({cell_index: entries.length, text, source_element: entry[1].toLowerCase(),
          ...(Object.keys(attributes).length ? {source_attributes: attributes} : {})});
      }
      if (entries.length !== [...row[1].matchAll(/<(?:td|th)\b/gi)].length ||
          entries.length !== [...row[1].matchAll(/<\/(?:td|th)\s*>/gi)].length) {
        throw new Error("The published table cell boundary could not be verified.");
      }
      if (entries.length) rows.push({row_index: rows.length, cells: entries});
    }
    if (!rows.length || rows.length !== [...match[0].matchAll(/<tr\b/gi)].length ||
        rows.length !== [...match[0].matchAll(/<\/tr\s*>/gi)].length) {
      throw new Error("The source table has no complete readable row boundaries.");
    }
    tables.push({table_index: tables.length, caption: captionText,
      preceding_paragraph_index: [...body.slice(0, match.index).matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)]
        .filter(item => decodeFarText(item[0])).length - 1,
      rows, interpretation: "Literal published caption and cells in printed row order. HTML rowspan/colspan attributes are retained when printed; no grid expansion, legal role assignment, filled-in template values or performance finding is inferred."});
  }
  return tables;
}

function contractTableSummary(index, tables) {
  const excerpts = [];
  let size = (index.summary_excerpt?.text.length || 0) +
    [...(index.summary_continuations || []), ...(index.summary_additional_excerpts || [])]
      .reduce((total, item) => total + 1 + item.text.length, 0);
  for (const table of tables) {
    const parts = table.caption ? [table.caption] : [];
    const selected = [];
    let length = table.caption?.length || 0;
    for (const row of table.rows) {
      const text = row.cells.map(cell => cell.text).join(" | ");
      const next = length + (parts.length ? 1 : 0) + text.length;
      if (size + 1 + next > 1400) break;
      parts.push(text); selected.push(row.row_index); length = next;
    }
    // Never skip ahead to a data row without its preceding printed context.
    if (!selected.length) continue;
    excerpts.push({table_index: table.table_index, text: parts.join("\n"), row_indices: selected,
      complete_table: selected.length === table.rows.length,
      serialization: "Literal caption followed by whole leading source rows; ' | ' separates printed cells and newline separates rows. Empty cells stay empty; no values are inferred."});
    size += 1 + length;
  }
  if (!excerpts.length) return index;
  const wording = excerpts.map(item => `table ${item.table_index + 1} (${item.complete_table ? "all printed rows" : "partial table, whole leading rows"}; literal cells separated by |): “${item.text}”`).join("; ");
  return {...index, summary: `${index.summary} Published table wording: ${wording}; table layout is not an executed schedule or a performance finding.`,
    summary_table_excerpts: excerpts};
}

function extractFar(html, clauseId) {
  const marker = /<div\b[^>]*class="regulation-content"[^>]*>/i.exec(html);
  if (!marker) throw new Error("The published page has no readable regulation content.");
  const section = html.slice(marker.index + marker[0].length).split("Parent topic:")[0];
  const boundary = /\(End of (clause|provision)\)/.exec(section);
  const ending = boundary?.index ?? -1;
  if (ending < 0) throw new Error("The published clause or provision boundary could not be verified.");
  const body = section.slice(0, ending);
  const heading = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(body);
  const title = heading ? decodeFarText(heading[1]) : "";
  if (!title.startsWith(clauseId + " ")) throw new Error("The source heading does not match the requested FAR clause.");
  const paragraphs = [];
  let bytes = 0;
  for (const match of body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const text = decodeFarText(match[1]);
    if (!text) continue;
    bytes += new TextEncoder().encode(text).length;
    if (paragraphs.length >= FAR_MAX_PARAGRAPHS || bytes > 64000) {
      throw new Error("The clause exceeds the bounded extraction limit; read the linked source.");
    }
    paragraphs.push(text);
  }
  if (!paragraphs.length) throw new Error("No published clause paragraphs could be read.");
  const tables = contractPublishedTables(body);
  return {title, paragraphs, ...(tables.length ? {tables} : {}),
    ...(boundary[1] === "provision" ? {publicationKind: "provision"} : {})};
}

async function readFarBody(response, xml = false) {
  const type = response.headers.get("content-type") || "";
  if (!(xml ? /xml/i.test(type) : type.toLowerCase().includes("text/html"))) throw new Error("The FAR source returned an unexpected content type.");
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > FAR_MAX_BYTES) throw new Error("The FAR source exceeds the download limit.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = "";
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > FAR_MAX_BYTES) throw new Error("The FAR source exceeds the download limit.");
      text += decoder.decode(value, {stream: true});
    }
    return text + decoder.decode();
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function extractEcfr(xml, clauseId) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("The eCFR source contains unsupported XML declarations.");
  const root = /<DIV8\b[^>]*\bN="([^"]+)"/i.exec(xml);
  const heading = /<HEAD\b[^>]*>([\s\S]*?)<\/HEAD>/i.exec(xml);
  const title = heading ? decodeFarText(heading[1]) : "";
  if (!root || root[1] !== clauseId || !title.startsWith(clauseId + " ")) throw new Error("The eCFR source does not match the requested clause.");
  const boundary = /\(End of (clause|provision)\)/.exec(xml);
  let ending = boundary?.index ?? -1;
  let sourceBoundary = null;
  if (ending < 0) {
    // FAR 52.223-2's official XML has no printed End-of-clause marker.
    // Accept only one complete, nonnested clause EXTRACT in one complete
    // section, explicitly introduced as a clause. Never consume later material.
    const extracts = [...xml.matchAll(/<EXTRACT\b[^>]*>[\s\S]*?<\/EXTRACT\s*>/gi)];
    const singleSection = /^\s*(?:<\?xml[^>]*>\s*)?<DIV8\b[\s\S]*<\/DIV8\s*>\s*$/i.test(xml) &&
      [...xml.matchAll(/<DIV8\b/gi)].length === 1 && [...xml.matchAll(/<\/DIV8\s*>/gi)].length === 1;
    if (!singleSection || extracts.length !== 1 || [...xml.matchAll(/<EXTRACT\b/gi)].length !== 1 ||
        [...xml.matchAll(/<\/EXTRACT\s*>/gi)].length !== 1 ||
        !/\binsert the following clause\b/i.test(decodeFarText(xml.slice(0, extracts[0].index))) ||
        !/<HD1\b[^>]*>[\s\S]*?<\/HD1\s*>/i.test(extracts[0][0])) {
      throw new Error("The eCFR clause or provision boundary could not be verified.");
    }
    ending = extracts[0].index + extracts[0][0].length;
    sourceBoundary = "Single complete eCFR clause EXTRACT element; no printed End of clause marker.";
  }
  const paragraphs = [];
  let bytes = 0;
  for (const match of xml.slice(0, ending).matchAll(/<P\b[^>]*>([\s\S]*?)<\/P>/gi)) {
    const text = decodeFarText(match[1]);
    if (!text) continue;
    bytes += new TextEncoder().encode(text).length;
    if (paragraphs.length >= FAR_MAX_PARAGRAPHS || bytes > 64000) throw new Error("The eCFR clause exceeds the extraction limit.");
    paragraphs.push(text);
  }
  if (!paragraphs.length) throw new Error("The eCFR source has no readable clause paragraphs.");
  const tables = contractPublishedTables(xml.slice(0, ending));
  return {title, paragraphs, ...(tables.length ? {tables} : {}), ...(sourceBoundary ? {publicationKind: "clause", sourceBoundary} :
    clauseId.startsWith("252.") || boundary[1] === "provision" ? {publicationKind: boundary[1]} : {})};
}

async function readEcfr(clauseId, signal, pinnedDate = null) {
  // These are the public APIs explicitly offered for automated access by eCFR.
  const headers = {"User-Agent": "Telegraph-FactWire-FAR/1.0 (contract source audit)"};
  let date = pinnedDate;
  if (!date) {
  const index = await fetch("https://www.ecfr.gov/api/versioner/v1/titles", {headers, redirect: "manual", signal});
  if (!index.ok || !/json/i.test(index.headers.get("content-type") || "")) throw new Error("The eCFR title index is unavailable.");
  const reader = index.body.getReader();
  const decoder = new TextDecoder();
  let body = "", total = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 32000) throw new Error("The eCFR title index exceeds the byte limit.");
      body += decoder.decode(value, {stream:true});
    }
    body += decoder.decode();
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const data = JSON.parse(body);
  if (!Array.isArray(data.titles) || data.titles.length > 100) throw new Error("The eCFR title index is malformed.");
  const title = data.titles.find(item => item.number === 48 && !item.reserved);
  date = title && title.up_to_date_as_of;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("The eCFR source date is unavailable.");
  }
  const url = `https://www.ecfr.gov/api/versioner/v1/full/${date}/title-48.xml?section=${clauseId}`;
   const saved = FAR_SNAPSHOTS[`${date}/${clauseId}`] || DFARS_SNAPSHOTS[`${date}/${clauseId}`] || ADDITIONAL_FAR_SNAPSHOTS[`${date}/${clauseId}`] || TABLE_FAR_SNAPSHOTS[`${date}/${clauseId}`];
  if (saved) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(saved.raw));
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
    if (hash !== saved.sha256) throw new Error("The bundled official snapshot failed integrity verification.");
    return {raw:saved.raw, extracted:extractEcfr(saved.raw, clauseId), url, date,
      delivery:"bundled-published-snapshot", fetched_at:saved.fetched_at};
  }
   const result = await readEcfrCachedPublication(url, clauseId, headers, signal);
   return {...result, url, date};
}

// Short-lived public source cache, separate from answer memoization. Key by the
// exact resolved date/section URL, never by "current" or the requesting prompt.
// Cache only successfully parsed public bytes. Neither memory nor Cache API
// uses Workers KV. Explicit source fetch time survives every cache hit.
const FAR_PUBLICATION_TTL_MS = 300000;
const FAR_PUBLICATIONS = new Map();

async function readEcfrCachedPublication(url, clauseId, headers, signal) {
  const now = Date.now();
  const memory = FAR_PUBLICATIONS.get(url);
  if (memory && now >= memory.at && now - memory.at < FAR_PUBLICATION_TTL_MS) {
    return {raw: memory.raw, extracted: extractEcfr(memory.raw, clauseId),
      delivery: "isolate-cached-published-source", fetched_at: memory.fetched_at};
  }
  FAR_PUBLICATIONS.delete(url);
  const cache = globalThis.caches?.default;
  const cacheKey = new Request(`https://telegraph-fact.margyn.workers.dev/__contract-publication-cache/v1/${encodeURIComponent(url)}`);
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      const fetchedAt = cached?.headers.get("X-FactWire-Fetched-At");
      const fetchedMs = Date.parse(fetchedAt || "");
      if (cached && Number.isFinite(fetchedMs) && fetchedMs <= now && now - fetchedMs < FAR_PUBLICATION_TTL_MS) {
        const raw = await readFarBody(cached, true);
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
        if (hash === cached.headers.get("X-FactWire-Source-SHA256")) {
          const extracted = extractEcfr(raw, clauseId);
          if (FAR_PUBLICATIONS.size >= 32) FAR_PUBLICATIONS.delete(FAR_PUBLICATIONS.keys().next().value);
          FAR_PUBLICATIONS.set(url, {raw, fetched_at: fetchedAt, at: fetchedMs});
          return {raw, extracted, delivery: "edge-cached-published-source", fetched_at: fetchedAt};
        }
      }
    } catch {
      // Cache miss, corruption or Cache API failure falls through to the source.
    }
  }
  const response = await fetch(url, {headers, redirect: "manual", signal});
  if (!response.ok) throw new Error(`The eCFR source returned HTTP ${response.status}.`);
  const raw = await readFarBody(response, true);
  const extracted = extractEcfr(raw, clauseId);
  const fetched_at = new Date().toISOString();
  if (FAR_PUBLICATIONS.size >= 32) FAR_PUBLICATIONS.delete(FAR_PUBLICATIONS.keys().next().value);
  FAR_PUBLICATIONS.set(url, {raw, fetched_at, at: Date.parse(fetched_at)});
  if (cache) {
    try {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
      await cache.put(cacheKey, new Response(raw, {headers: {
        "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300",
        "X-FactWire-Fetched-At": fetched_at, "X-FactWire-Source-SHA256": sha256
      }}));
    } catch {
      // Public-source cache storage is best effort; the verified answer survives.
    }
  }
  return {raw, extracted, fetched_at};
}

// zkasuran's source-backed FAR link audit extension. No model-generated facts.
// Hierarchy spelling verified from the public eCFR title-48 structure response.
// Both published and concise section links resolve to the same bounded API.
function parseFarLink(text) {
  let url;
  try { url = new URL(text); } catch { throw new Error("The contract link is invalid."); }
  if (url.protocol !== "https:" || url.port || url.username || url.password) {
    throw new Error("Only credential-free HTTPS links to official FAR sources are supported.");
  }
  // Acquisition.gov publishes DFARS section links as anchors in the complete
  // Part 252 page. Resolve the exact section identifier via the existing bounded
  // eCFR reader rather than downloading the entire part or discarding its anchor.
  // The requested publisher link and actual dated eCFR source remain distinct;
  // this does not assert that different publication versions have identical text.
  const dfarsAnchor = /^#DFARS_(252\.\d{3}-\d+)$/.exec(url.hash);
  if (url.hostname === "www.acquisition.gov" && !url.search && dfarsAnchor &&
      /^\/dfars\/part-252-solicitation-provisions-and-contract-clauses\/?$/.test(url.pathname)) {
    return {kind: "ecfr", clauseId: dfarsAnchor[1], date: null, sourceUrl: url.toString(),
      resolution: "Acquisition.gov DFARS Part 252 section anchor resolved through the eCFR title index to its published up-to-date-as-of version. The actual source URL and date identify the quoted version; publisher versions may differ."};
  }
  url.hash = "";
  let match;
  if (url.hostname === "www.acquisition.gov" && !url.search &&
      (match = /^\/far\/(52\.\d{3}-\d+)\/?$/.exec(url.pathname))) {
    return {kind: "acquisition", clauseId: match[1], date: null,
      sourceUrl: `https://www.acquisition.gov/far/${match[1]}`};
  }
  if (url.hostname === "www.ecfr.gov") {
    match = /^\/api\/versioner\/v1\/full\/(\d{4}-\d{2}-\d{2})\/title-48\.xml$/.exec(url.pathname);
    const params = [...url.searchParams];
    if (match && params.length === 1 && params[0][0] === "section" && /^(?:52|252)\.\d{3}-\d+$/.test(params[0][1])) {
      const date = checkedFarDate(match[1]);
      return {kind:"ecfr", clauseId:params[0][1], date, sourceUrl:url.toString()};
    }
    // Reject other chapters, parts, query overrides, suffix paths and hosts.
    // An explicit /on/ date is never substituted with another source version.
    match = /^\/(current|on\/(\d{4}-\d{2}-\d{2}))\/title-48\/(?:chapter-1\/subchapter-H\/part-52\/subpart-52\.2\/)?section-(52\.\d{3}-\d+)\/?$/.exec(url.pathname);
    if (match && !url.search) {
      return {kind:"ecfr", clauseId:match[3], date:match[2] ? checkedFarDate(match[2]) : null,
        sourceUrl:url.toString()};
    }
    // Concise and full official DFARS links use the same bounded title-48 API.
    // The published hierarchy is chapter 2 / subchapter H / part 252 / 252.2.
    // Require that exact ancestry when present; do not accept another chapter.
    match = /^\/(current|on\/(\d{4}-\d{2}-\d{2}))\/title-48\/(?:chapter-2\/subchapter-H\/part-252\/subpart-252\.2\/)?section-(252\.\d{3}-\d+)\/?$/.exec(url.pathname);
    if (match && !url.search) {
      return {kind:"ecfr", clauseId:match[3], date:match[2] ? checkedFarDate(match[2]) : null,
        sourceUrl:url.toString()};
    }
  }
  throw new Error("This link is outside the bounded official FAR/DFARS reader; provide an Acquisition.gov FAR clause or a supported eCFR title-48 FAR/DFARS section link.");
}

function checkedFarDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date ||
      date > new Date().toISOString().slice(0,10)) throw new Error("The requested eCFR snapshot date is invalid or in the future.");
  return date;
}

function farSummary(extracted, obligations, clauses = []) {
  // Paragraph-based literal excerpts do not mistake periods inside URLs,
  // section numbers or abbreviations for a sentence boundary. The complete
  // paragraph remains in clauses, including conditions, negations and lists.
  const index = contractInlineSummary(obligations, clauses);
  const publicationKind = extracted.publicationKind || "clause";
  if (index.summary_additional_excerpts?.length) {
    return {...index, summary: contractTimedSummary(index, extracted.title)};
  }
  if (!index.summary_excerpt) {
    return {summary: `Unclear. ${extracted.title} contains the quoted terms; this published ${publicationKind} alone does not establish incorporation or performance in a particular contract.`, summary_excerpt: null};
  }
  const excerpt = index.summary_excerpt;
  if (index.summary_continuations?.length) {
    const wording = [excerpt.text, ...index.summary_continuations.map(item => item.text)].join("\n");
    return {summary: `Unclear. ${extracted.title} Published wording (contiguous paragraph excerpt): “${wording}”; read the full clauses for remaining context, and this published wording alone does not establish incorporation, applicability or performance in a particular contract.`,
      summary_excerpt: excerpt, summary_continuations: index.summary_continuations};
  }
  return {summary: `Unclear. ${extracted.title} Published wording (${excerpt.complete_paragraph ? "complete paragraph" : "partial paragraph"}): “${excerpt.text}”; this published ${publicationKind} alone does not establish incorporation, applicability or performance in a particular contract.`,
    summary_excerpt: excerpt};
}

async function auditFarLink(text) {
  let link;
  try { link = parseFarLink(text); } catch (error) { return contractUnavailable(error.message); }
  const {clauseId, sourceUrl} = link;
  const regulation = clauseId.startsWith("252.") ? "DFARS" : "FAR";
  try {
    const signal = AbortSignal.timeout(8000);
    let raw, extracted, actualUrl = sourceUrl, sourceDate = null, primaryError = null, sourceDelivery = "live-source-fetch", sourceFetchedAt = null;
    if (link.kind === "ecfr") {
      const result = await readEcfr(clauseId, signal, link.date);
      raw = result.raw; extracted = result.extracted; actualUrl = result.url; sourceDate = result.date; sourceDelivery = result.delivery || sourceDelivery; sourceFetchedAt = result.fetched_at || null;
    } else {
      try {
        const response = await fetch(sourceUrl, {method:"GET", redirect:"manual",
          headers:{"User-Agent":"Telegraph-FactWire-FAR/2.0 (public-source contract audit)","Accept":"text/html"}, signal});
        if (response.status >= 300 && response.status < 400) throw new Error("The FAR reader refuses source redirects.");
        if (!response.ok) throw new Error(`The FAR source returned HTTP ${response.status}.`);
        raw = await readFarBody(response); extracted = extractFar(raw, clauseId);
      } catch (error) {
        primaryError = String(error.message).slice(0,180);
        const fallback = await readEcfr(clauseId, signal);
        raw = fallback.raw; extracted = fallback.extracted; actualUrl = fallback.url; sourceDate = fallback.date; sourceDelivery = fallback.delivery || sourceDelivery; sourceFetchedAt = fallback.fetched_at || null;
      }
    }
    const clauses = extracted.paragraphs.map((quote,index) => ({reference:`${regulation} ${clauseId}`,
      paragraph_index:index, quote, source_url:actualUrl}));
    const obligations = contractPassageIndex(clauses);
    const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));
    const sha256 = Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,"0")).join("");
    const summary = farSummary(extracted, obligations, clauses);
    return {intent:"CONTRACT_OBLIGATION_AUDIT", verdict:"Unclear",
      ...contractTableSummary(summary, extracted.tables || []),
      ...(extracted.tables?.length ? {tables: extracted.tables.map(table => ({...table,
        source_url: actualUrl, source_sha256: sha256})),
        table_extraction: "Separate literal table caption/row/cell index through the verified publication boundary; existing paragraph indexes are unchanged. Empty cells and printed template blanks are preserved, not interpreted or completed."} : {}),
      obligations, clauses, confidence:0.2,
      source:sourceDate ? `eCFR published ${regulation} ${extracted.publicationKind || "clause"}` : `Acquisition.gov published FAR ${extracted.publicationKind || "clause"}`,
      source_url:actualUrl, requested_source_url:sourceUrl, source_date:sourceDate,
      ...(link.resolution ? {source_resolution: link.resolution} : {}),
      primary_source_error:primaryError, source_sha256:sha256, source_delivery:sourceDelivery, source_fetched_at:sourceFetchedAt, title:extracted.title,
      ...(extracted.sourceBoundary ? {source_boundary: extracted.sourceBoundary} : {}),
      extraction:extracted.sourceBoundary ? "Verbatim paragraphs through the single complete eCFR clause EXTRACT element, without a printed End of clause marker, and a literal candidate index; alternatives and agency deviations are not assessed. No model inference or compliance certification." : extracted.publicationKind ? `Verbatim paragraphs through the first End of ${extracted.publicationKind} and an obligation-marker index; alternatives and agency deviations are not assessed. No model inference or compliance certification.` : "Verbatim paragraphs through the first End of clause and an obligation-marker index; alternatives and agency deviations are not assessed. No model inference or compliance certification.",
      attribution:regulation === "DFARS" ? "Defense Federal Acquisition Regulation Supplement, U.S. Department of Defense and Office of the Federal Register." : "Federal Acquisition Regulation, U.S. General Services Administration and Office of the Federal Register.",
      licence:sourceDate ? {name:"U.S. government work (17 USC 105(a))",
        url:"https://www.govinfo.gov/content/pkg/USCODE-2023-title17/html/USCODE-2023-title17-chap1-sec105.htm",
        clause:"Copyright protection under this title is not available for any work of the United States Government"}
        : {name:"U.S. government text; GSA reuse policy",url:FAR_POLICY,clause:FAR_REUSE},
      as_of:new Date().toISOString()};
  } catch (error) {
    return {...contractUnavailable(String(error.message || "The published FAR source could not be read.").slice(0,220)),
      source_url:sourceUrl};
  }
}


// Literal grammatical indexing, not legal role resolution or performance labels.
const CONTRACT_MARKERS = /\b(?:shall|must|will|required|requires?|due date|within|not later than|no later than|agrees|undertakes|responsible)\b/i;
// Preserve complete printed number-word phrases, parenthetical numerals and
// pay-period wording literally. CUAD's published human annotations include
// "fifteen (15) days", "forty-five (45) Days" and "one hundred eighty (180) days".
// These are lexical spans: no numeric reconciliation or deadline is inferred.
// FAR 52.222-62 prints "3 or more consecutive days". Preserve that entire
// threshold and adjacency wording as a literal span, not an exact deadline.
const CONTRACT_TIMES = /\b(?:\d[\d,]*(?:\.\d+)?(?:st|nd|rd|th)?|(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:(?:\s+|-)(?:and\s+)?(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand))*)(?:\s+\(\d[\d,]*(?:\.\d+)?\))?(?:\s+|-)(?:(?:or\s+more\s+)?consecutive\s+)?(?:(?:calendar|business|working)\s+)?(?:days?|months?|years?|hours?|weeks?|minutes?|pay\s+periods?)\b/gi;
// Printed month/day cues, not validated dates or resolved obligation deadlines.
// Keep omitted years omitted, and retain ranges/conditions in the full paragraph.
// Verified public examples: FAR 52.204-14, 52.222-37, 52.223-2, 52.225-9.
const CONTRACT_DATES = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+(?:0?[1-9]|[12]\d|3[01])\b(?:,?\s+\d{4}\b)?/gi;
// Public CUAD expiry annotations also print "31 December 2024", "January
// 18th" and "1st day of May, 2006". Copy these exact named-month cues; never
// repair source typos, infer an omitted year, validate a calendar, or calculate
// a deadline. A printed period after a month is retained ("April. 1st 2019").
const CONTRACT_ADDITIONAL_DATES = /\b(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\.?\s+(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)\b(?:,?\s+\d{4}\b)?|(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\s+(?:day\s+of\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\b(?:,?\s+\d{4}\b)?)/gi;

function contractDateMentions(quote) {
  return [...quote.matchAll(CONTRACT_DATES), ...quote.matchAll(CONTRACT_ADDITIONAL_DATES)]
    .sort((a, b) => a.index - b.index)
    .map(match => contractSpan(quote, match.index, match.index + match[0].length));
}
// Literal frequency words, not resolved schedules or assigned deadlines. For
// example "not more frequently than monthly" is a limit, and "daily business
// operations" is descriptive. Keep both in their complete paragraph context.
const CONTRACT_FREQUENCIES = /\b(?:semi[ -]?(?:annually|monthly)|bi[ -]?(?:annually|weekly)|biennially|annually|quarterly|monthly|weekly|daily|hourly)\b/gi;
const CONTRACT_SUBJECTS = /\b((?:(?:the|each|any|a|an|no|its|their)\s+)?(?:Contracting Officers?|Contractors?|Offerors?|Government|subcontractors?|Company|Suppliers?|Buyers?|Sellers?|Customers?|Providers?|Licensees?|Licensors?|Tenants?|Landlords?|part(?:y|ies))(?:\s+(?:and|or)\s+(?:(?:the|each|any|a|an|no|its|their)\s+)?(?:Contracting Officers?|Contractors?|Offerors?|Government|subcontractors?|Company|Suppliers?|Buyers?|Sellers?|Customers?|Providers?|Licensees?|Licensors?|Tenants?|Landlords?|part(?:y|ies)))*|each party|both parties|either party)\s+((?:also\s+)?(?:shall|must|will)\b|(?:(?:hereby|further)\s+)?agrees\s+(?:to|that)\b|undertakes\s+to\b|(?:is|are)\s+(?:required\s+to|responsible\s+for|prohibited\s+from|not\s+(?:permitted|authorized)\s+to)\b|may\s+not\b)/gi;
// These are literal negative-wording cues, not resolved legal prohibitions.
// For example, "shall not apply" and "shall not only" require their context.
const CONTRACT_NEGATIVE_CUES = /\b(?:(?:shall|must|will|may)\s+not|(?:is|are)\s+(?:prohibited\s+from|not\s+(?:permitted|authorized)\s+to))\b/gi;

function contractNegativeMentions(quote) {
  return [...quote.matchAll(CONTRACT_NEGATIVE_CUES)].map(match => ({
    cue: contractSpan(quote, match.index, match.index + match[0].length),
    remainder: contractSpan(quote, match.index, quote.length),
    interpretation: "Literal negative wording only; not a resolved prohibition, exception, applicability rule or compliance finding. Read the full paragraph and adjacent clauses."
  }));
}

function contractSpan(text, start, end) {
  return {text: text.slice(start, end), start, end, offset_unit: "UTF-16 code units within quote"};
}

function contractPassageIndex(clauses) {
  return clauses.filter(clause => CONTRACT_MARKERS.test(clause.quote) ||
    [...clause.quote.matchAll(CONTRACT_TIMES)].length || contractDateMentions(clause.quote).length || [...clause.quote.matchAll(CONTRACT_FREQUENCIES)].length || contractQualifierMentions(clause.quote).length || contractNegativeMentions(clause.quote).length).map(clause => {
    const time_mentions = [...clause.quote.matchAll(CONTRACT_TIMES)].map(match =>
      ({text: match[0], start: match.index, end: match.index + match[0].length}));
    const date_mentions = contractDateMentions(clause.quote);
    const additional_date_wording = [...clause.quote.matchAll(CONTRACT_ADDITIONAL_DATES)].length > 0;
    const frequency_mentions = [...clause.quote.matchAll(CONTRACT_FREQUENCIES)].map(match =>
      contractSpan(clause.quote, match.index, match.index + match[0].length));
    const statements = [...clause.quote.matchAll(CONTRACT_SUBJECTS)].map(match => {
      const operatorStart = match.index + match[0].lastIndexOf(match[2]);
      // Retain the rest of the paragraph, not an isolated verb phrase that loses
      // a condition, exception, negation, enumerated continuation or other party.
      return {subject: contractSpan(clause.quote, match.index, match.index + match[1].length),
        operator: contractSpan(clause.quote, operatorStart, operatorStart + match[2].length),
        statement: contractSpan(clause.quote, match.index, clause.quote.length),
        paragraph_context: contractSpan(clause.quote, 0, clause.quote.length),
        role_resolution: "Not assessed: a grammatical subject may be a recipient in passive wording, and quoted or negated wording may not impose a duty.",
        timing_linkage: "Not assessed: time mentions are indexed for the whole paragraph, not assigned to a party or converted into due dates."};
    });
    return {...clause, text: clause.quote, status: "Unclear", time_mentions, statements,
      ...(date_mentions.length ? {lexical_date_mentions: date_mentions,
        date_interpretation: additional_date_wording
          ? "Literal printed named-month calendar wording only, including ordinal and day-first forms; not validated calendar dates, computed deadlines, assigned due dates or performance findings. Omitted years and source corrections are not inferred. Read full paragraph and adjacent clauses."
          : "Literal printed month/day cues only; not validated calendar dates, computed deadlines, assigned due dates or performance findings. Omitted years are not inferred. Read full paragraph and adjacent clauses."} : {}),
      ...(frequency_mentions.length ? {lexical_frequency_mentions: frequency_mentions,
        frequency_interpretation: "Literal frequency wording only, including descriptive uses and frequency limits. Not a resolved schedule, assigned deadline, legal duty or performance finding; read the whole paragraph and adjacent clauses."} : {}),
      lexical_qualifier_mentions: contractQualifierMentions(clause.quote),
      lexical_negative_mentions: contractNegativeMentions(clause.quote),
      interpretation: "Keyword-selected candidate paragraph; read its full wording and adjacent clauses. Literal subjects are not verified obligors. No incorporation, applicability or performance assessment."};
  });
}

function contractInlineSummary(obligations, clauses = []) {
  if (!obligations.length) return {summary: "Unclear. No supported obligation marker was identified in the supplied text; this does not establish that no obligations exist or that a party is compliant.", summary_excerpt: null};
  // Preserve the existing first excerpt before considering newly indexed dates.
  const priorCandidates = obligations.filter(item => CONTRACT_MARKERS.test(item.quote) ||
    item.time_mentions.length || [...item.quote.matchAll(CONTRACT_DATES)].length ||
    item.lexical_frequency_mentions?.length || item.lexical_qualifier_mentions.length || item.lexical_negative_mentions.length);
  const preferred = priorCandidates.length ? priorCandidates : obligations;
  const clause = preferred.find(item => item.statements.length) || preferred.find(item =>
    CONTRACT_MARKERS.test(item.quote) || item.time_mentions.length || item.lexical_date_mentions?.length ||
    item.lexical_qualifier_mentions.length || item.lexical_negative_mentions.length) || preferred[0];
  // Keep a complete primary paragraph when it fits the existing 1400-character
  // quotation budget. A 480-character prefix can drop a later notice period or
  // renewal condition from otherwise retained human-annotated contract wording.
  // Larger paragraphs retain the bounded, explicitly partial legacy excerpt.
  let end = clause.quote.length <= 1400 ? clause.quote.length : 480;
  if (end < clause.quote.length) {
    const space = clause.quote.lastIndexOf(" ", end);
    if (space > 0) end = space;
  }
  const excerpt = {...contractSpan(clause.quote, 0, end), paragraph_index: clause.paragraph_index,
    complete_paragraph: end === clause.quote.length};
  // A complete paragraph may still introduce a list. Keep its immediately
  // following labelled paragraphs in the summary instead of ending at "if—".
  // This is bounded contiguous quotation, not interpretation of list/legal scope.
  // Retain only whole paragraphs; all remaining wording stays in clauses.
  const continuations = [];
  if (excerpt.complete_paragraph && /[:\u2014\u2013-]\s*$/.test(clause.quote)) {
    const position = clauses.findIndex(item => item.paragraph_index === clause.paragraph_index);
    let size = excerpt.text.length;
    let markerPattern = null;
    for (let index = position + 1; position >= 0 && index < clauses.length; index++) {
      const next = clauses[index];
      const marker = /^\(([a-z0-9]+)\)/i.exec(next.quote)?.[1];
      if (!marker || size + 1 + next.quote.length > 1200) break;
      // Stop at a change of printed marker style, rather than pulling a new
      // labelled block into a short summary. This does not resolve nesting.
      if (!markerPattern) markerPattern = /^\d+$/.test(marker) ? /^\d+$/ :
        marker === "i" ? /^[ivxlcdm]+$/ : marker === "I" ? /^[IVXLCDM]+$/ :
        /^[a-z]$/.test(marker) ? /^[a-z]$/ : /^[A-Z]$/;
      if (!markerPattern.test(marker)) break;
      continuations.push({...contractSpan(next.quote, 0, next.quote.length),
        paragraph_index: next.paragraph_index, complete_paragraph: true});
      size += 1 + next.quote.length;
    }
  }
  const timed = contractAdditionalTimedParagraphs(obligations, excerpt, continuations, clauses);
  const statements = contractAdditionalStatementParagraphs(obligations, excerpt, continuations, timed);
  const additional = contractAdditionalDateParagraphs(obligations, excerpt, continuations, statements);
  if (additional.length) {
    const index = {summary_excerpt: excerpt, summary_continuations: continuations,
      summary_additional_excerpts: additional};
    return {...index, summary: contractTimedSummary(index)};
  }
  if (continuations.length) {
    const wording = [excerpt.text, ...continuations.map(item => item.text)].join("\n");
    return {summary: `Unclear. Supplied wording (contiguous paragraph excerpt): “${wording}”; read the full clauses for remaining context, and incorporation, applicability and performance are not established by this text index.`,
      summary_excerpt: excerpt, summary_continuations: continuations};
  }
  return {summary: `Unclear. Supplied wording (${excerpt.complete_paragraph ? "complete paragraph" : "partial paragraph"}): “${excerpt.text}”; incorporation, applicability and performance are not established by this text index.`,
    summary_excerpt: excerpt};
}

// The first obligation-marker excerpt often omits a later notice, transition or
// retention period. Add whole time-bearing candidate paragraphs in source order
// when they fit a fixed quotation budget. No shortened verb phrase, legal role,
// computed deadline or compliance conclusion is inferred from these passages.
function contractAdditionalTimedParagraphs(obligations, excerpt, continuations, clauses = []) {
  const included = new Set([excerpt.paragraph_index, ...continuations.map(item => item.paragraph_index)]);
  let size = excerpt.text.length + continuations.reduce((n, item) => n + 1 + item.text.length, 0);
  const additional = [];
  for (const clause of obligations) {
    if (included.has(clause.paragraph_index) || (!clause.time_mentions.length && ![...clause.quote.matchAll(CONTRACT_DATES)].length)) continue;
    // Never cut the added paragraph: its conditions and exceptions stay intact.
    if (size + 1 + clause.quote.length > 1400) continue;
    additional.push({...contractSpan(clause.quote, 0, clause.quote.length),
      paragraph_index: clause.paragraph_index, complete_paragraph: true});
    size += 1 + clause.quote.length;
  }
  // Preserve every previously selected duration/date paragraph before adding
  // recurring-time wording. New cues cannot consume the old quotation budget.
  const selected = new Set([...included, ...additional.map(item => item.paragraph_index)]);
  for (const clause of obligations) {
    if (selected.has(clause.paragraph_index) || !clause.lexical_frequency_mentions?.length) continue;
    if (size + 1 + clause.quote.length > 1400) continue;
    additional.push({...contractSpan(clause.quote, 0, clause.quote.length),
      paragraph_index: clause.paragraph_index, complete_paragraph: true});
    size += 1 + clause.quote.length;
  }
  // A later quoted paragraph can also end at a list introducer (e.g. "if—"
  // or "showing—"). Retain following printed list paragraphs after reserving
  // ALL previous duration/date/frequency selections. These are literal context
  // quotations, never additional inferred duties or time-bearing assertions.
  const reserved = new Set([...included, ...additional.map(item => item.paragraph_index)]);
  const context = [];
  for (const item of additional) {
    if (!/[:\u2014\u2013-]\s*$/.test(item.text)) continue;
    const position = clauses.findIndex(clause => clause.paragraph_index === item.paragraph_index);
    let markerPattern = null;
    for (let index = position + 1; position >= 0 && index < clauses.length; index++) {
      const next = clauses[index];
      const marker = /^\(([a-z0-9]+)\)/i.exec(next.quote)?.[1];
      if (!marker) break;
      if (!markerPattern) markerPattern = /^\d+$/.test(marker) ? /^\d+$/ :
        marker === "i" ? /^[ivxlcdm]+$/ : marker === "I" ? /^[IVXLCDM]+$/ :
        /^[a-z]$/.test(marker) ? /^[a-z]$/ : /^[A-Z]$/;
      // Printed marker style is only a quotation boundary, not resolved nesting.
      if (!markerPattern.test(marker)) break;
      if (reserved.has(next.paragraph_index)) continue;
      if (size + 1 + next.quote.length > 1400) break;
      context.push({...contractSpan(next.quote, 0, next.quote.length),
        paragraph_index: next.paragraph_index, complete_paragraph: true,
        excerpt_kind: "following indexed paragraph", follows_paragraph_index: item.paragraph_index});
      reserved.add(next.paragraph_index);
      size += 1 + next.quote.length;
    }
  }
  additional.push(...context);
  return additional;
}

// Untimed party wording can be just as relevant as a deadline (for example FAR
// subcontract flow-down and employee-notification paragraphs). Reserve every
// existing excerpt first, then retain complete additional literal statements.
// List introducers are left to the existing contiguous-context reader; do not
// add a dangling new list heading or infer duties from its grammatical subject.
function contractAdditionalStatementParagraphs(obligations, excerpt, continuations, prior) {
  const additional = [...prior];
  const included = new Set([excerpt.paragraph_index, ...continuations.map(item => item.paragraph_index),
    ...prior.map(item => item.paragraph_index)]);
  let size = excerpt.text.length + [...continuations, ...prior].reduce((n, item) => n + 1 + item.text.length, 0);
  for (const clause of obligations) {
    if (included.has(clause.paragraph_index) || !clause.statements.length || /[:\u2014\u2013-]\s*$/.test(clause.quote)) continue;
    if (size + 1 + clause.quote.length > 1400) continue;
    additional.push({...contractSpan(clause.quote, 0, clause.quote.length),
      paragraph_index: clause.paragraph_index, complete_paragraph: true,
      excerpt_kind: "additional literal party-statement paragraph"});
    included.add(clause.paragraph_index);
    size += 1 + clause.quote.length;
  }
  return additional;
}

// Reserve every old timing, context and statement excerpt first. Newly
// supported date forms can add only whole paragraphs within the same budget.
function contractAdditionalDateParagraphs(obligations, excerpt, continuations, prior) {
  const additional = [...prior];
  const included = new Set([excerpt.paragraph_index, ...continuations.map(item => item.paragraph_index),
    ...prior.map(item => item.paragraph_index)]);
  let size = excerpt.text.length + [...continuations, ...prior].reduce((n, item) => n + 1 + item.text.length, 0);
  for (const clause of obligations) {
    if (included.has(clause.paragraph_index) || ![...clause.quote.matchAll(CONTRACT_ADDITIONAL_DATES)].length ||
        /[:\u2014\u2013-]\s*$/.test(clause.quote) || size + 1 + clause.quote.length > 1400) continue;
    additional.push({...contractSpan(clause.quote, 0, clause.quote.length),
      paragraph_index: clause.paragraph_index, complete_paragraph: true,
      excerpt_kind: "additional literal calendar-wording paragraph"});
    included.add(clause.paragraph_index);
    size += 1 + clause.quote.length;
  }
  return additional;
}

function contractTimedSummary(index, title = null) {
  const first = index.summary_excerpt;
  const primary = [first.text, ...(index.summary_continuations || []).map(item => item.text)].join("\n");
  const extra = index.summary_additional_excerpts.map(item =>
    `${item.excerpt_kind || "time-bearing candidate paragraph"} ${item.paragraph_index + 1}: “${item.text}”`).join("; ");
  const origin = title ? `${title} Published wording` : "Supplied wording";
  // Put the evidence limit before quotations for bounded text consumers too.
  return `Unclear. ${origin} does not establish incorporation, applicability or performance in a particular contract; ${first.complete_paragraph ? "complete" : "partial"} first paragraph excerpt: “${primary}”; ${extra}; remaining context is retained in clauses.`;
}

async function auditContractText(text) {
  const clauses = [];
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const quote = match[0].trim();
    if (!quote) continue;
    const start = match.index + match[0].indexOf(quote);
    clauses.push({reference: `Supplied paragraph ${clauses.length + 1}`,
      paragraph_index: clauses.length, quote, start, end: start + quote.length,
      evidence_origin: "supplied_text", offset_unit: "UTF-16 code units"});
  }
  const obligations = contractPassageIndex(clauses);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const input_sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return {intent: "CONTRACT_OBLIGATION_AUDIT", verdict: "Unclear", obligations, clauses,
    ...contractInlineSummary(obligations, clauses),
    confidence: 0.2, source: "Supplied contract text (not independently authenticated)", input_sha256,
    extraction: "Verbatim nonempty lines and literal grammatical subject/statement/time spans. Conditions and negations remain in the full quote. Subjects are not verified obligors, and time mentions are not computed deadlines; no model inference or compliance certification.",
    as_of: new Date().toISOString()};
}

async function contractCacheKey(path, input) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return `${path}:literal-spans-v32-named-month-dates:` + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
}

// A canonical contract may be a source link inside an ordinary request. Resolve
// only one unambiguous URL through the existing official FAR allowlist. Source
// terms and supplied context remain distinct; neither establishes performance.
function contractEmbeddedLink(text) {
  const links = [...text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)];
  if (links.length !== 1) return null;
  const match = links[0];
  // These punctuation characters cannot end a supported FAR section path or
  // section query value. Strip prose delimiters, never internal URL content.
  const url = match[0].replace(/[.,;:!?\)\]\}]+$/, "");
  try { parseFarLink(url); } catch { return null; }
  return {url, text: url, start: match.index, end: match.index + url.length,
    offset_unit: "UTF-16 code units within supplied input"};
}

// A supplied quotation can identify the requested passage without guessing its
// meaning. Select only one unambiguous literal match in the retrieved source.
// Keep the entire paragraph, its list continuations and all original clauses;
// source presence still establishes neither applicability nor performance.
function contractQuotedSourceFocus(text, source) {
  if (!source.source_sha256 || !source.title) return null;
  const quotes = [...text.matchAll(/“([^“”\r\n]{24,1400})”|"([^"\r\n]{24,1400})"/g)];
  if (quotes.length !== 1) return null;
  const quote = quotes[0][1] ?? quotes[0][2];
  const matches = source.clauses.filter(clause => clause.quote.includes(quote));
  if (matches.length !== 1 || matches[0].quote.length > 1400) return null;
  const clause = matches[0];
  const obligation = source.obligations.find(item => item.paragraph_index === clause.paragraph_index);
  if (!obligation) return null;
  const inputStart = quotes[0].index + 1;
  const sourceStart = clause.quote.indexOf(quote);
  // Reuse the same bounded whole-context quotation formatter. This changes
  // relevance, not legal status, source data, lexical indexing or confidence.
  const summaryFields = farSummary({title: source.title,
    publicationKind: /provision/.test(source.source) ? "provision" : "clause"}, [obligation], source.clauses);
  // The paragraph index excludes tables. Do not call successive indexed
  // paragraphs contiguous source text or suggest clauses contain those tables.
  summaryFields.summary = summaryFields.summary
    .replace("contiguous paragraph excerpt", "selected paragraph and following indexed paragraphs")
    .replace("read the full clauses for remaining context", "read the linked source for referenced tables and remaining context");
  return {summaryFields, match: {
    supplied_quote: {...contractSpan(text, inputStart, inputStart + quote.length),
      offset_unit: "UTF-16 code units within supplied input"},
    source_quote: {...contractSpan(clause.quote, sourceStart, sourceStart + quote.length),
      paragraph_index: clause.paragraph_index, source_url: source.source_url,
      source_sha256: source.source_sha256, source_date: source.source_date},
    interpretation: "One supplied quotation matched literally in one retrieved candidate paragraph. This identifies wording only; legal scope, incorporation, applicability and performance are not assessed."
  }};
}

async function auditContractLinkedRequest(text, link) {
  const source = await auditFarLink(link.url);
  const context = await auditContractText(text);
  const focus = contractQuotedSourceFocus(text, source);
  let result = source;
  if (focus) {
    const {summary, summary_excerpt, summary_continuations, summary_additional_excerpts, ...rest} = source;
    result = {intent: source.intent, verdict: source.verdict, ...focus.summaryFields, ...rest,
      requested_source_excerpt: focus.match};
  }
  return {...result, input_sha256: context.input_sha256,
    requested_link_span: {text: link.text, start: link.start, end: link.end,
      offset_unit: link.offset_unit},
    request_context: {source: context.source, clauses: context.clauses,
      obligations: context.obligations, input_sha256: context.input_sha256,
      interpretation: "Supplied request text, preserved literally and not independently authenticated or adjudicated. Linked publication wording is separate from any claimed incorporation, applicability or performance."},
    link_resolution: {status: source.source_sha256 ? "retrieved" : "unavailable",
      scope: source.title?.startsWith("252.") ? "One allowlisted official DFARS link; no inferred compliance facts or legal conclusions." : "One allowlisted official FAR link; no inferred compliance facts or legal conclusions."}};
}

async function contractAudit(env, text) {
  if (text.length > 8000) return contractUnavailable("The contract exceeds the registered 8000-character input limit.");
  if (/^https?:\/\/\S+$/i.test(text.trim())) return auditFarLink(text.trim());
  const link = contractEmbeddedLink(text);
  if (link) return auditContractLinkedRequest(text, link);
  if (/^https?:\/\//i.test(text.trim())) return auditFarLink(text.trim());
  return auditContractText(text);
}
__name(contractAudit, "contractAudit");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
// Complete input keys and coalescing are confined to AI detection.
const AI_PENDING = new Map();
async function aiMemoized(key, fn) {
  const pending = AI_PENDING.get(key);
  if (pending) return pending;
  const task = memoized(key, fn);
  if (AI_PENDING.size >= 200) return task;
  AI_PENDING.set(key, task);
  try { return await task; }
  finally { if (AI_PENDING.get(key) === task) AI_PENDING.delete(key); }
}
var INTENTS = [
  "FACT_CHECK",
  "CONTENT_VERIFICATION_GENERAL",
  "TEXT_AUTHENTICITY_CHECK",
  "AI_TEXT_DETECTION",
  "DOCUMENT_AUTHENTICITY",
  "PRODUCT_AUTHENTICITY",
  "CONTRACT_OBLIGATION_AUDIT"
];
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/ai-detect" && request.method !== "GET") {
      const response = jsonResponse({error: "method not allowed"}, 405);
      response.headers.set("Allow", "GET");
      return response;
    }
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: INTENTS,
        key_configured: Boolean(env && env.MINIMAX_API_KEY)
      });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "FactWire fact, content and trust miner",
        intents: {
          FACT_CHECK: "/fact-check?claim=<the claim or the whole question>",
          CONTENT_VERIFICATION_GENERAL: "/verify?content=<DOI, HTTPS source link, JSON metadata/transcription claim, or complete source-linked title/date/quotation sentence>",
          TEXT_AUTHENTICITY_CHECK: "/authenticity?text=<the text or the whole question>",
          AI_TEXT_DETECTION: "/ai-detect?text=<the text or the whole question>",
          DOCUMENT_AUTHENTICITY: "/document-authenticity?document=<the document or the whole question>",
          PRODUCT_AUTHENTICITY: "/product-authenticity?product=<the product or listing or the whole question>",
          CONTRACT_OBLIGATION_AUDIT: "/contract-audit?contract=<the contract or obligation or the whole question>"
        },
        model: MODEL,
        attribution: CREDIT
      });
    }
    const routes = {
      "/fact-check": {
        order: ["claim", "statement", "question", "query", "q", "text", "input", "content"],
        run: /* @__PURE__ */ __name((t) => factCheck(env, t), "run"),
        empty: "No claim was supplied to check. Pass the claim or the whole question as ?claim=."
      },
      "/verify": {
        order: ["content", "text", "claim", "statement", "question", "query", "q", "input"],
        run: /* @__PURE__ */ __name((t) => verify(env, t), "run"),
        empty: "No claim or content was supplied to verify. Pass the claim or the whole question as ?text=."
      },
      "/authenticity": {
        order: ["text", "passage", "question", "query", "q", "input", "content"],
        run: /* @__PURE__ */ __name((t) => authenticity(env, t), "run"),
        empty: "No text was supplied to assess. Pass the text or the whole question as ?text=."
      },
      "/ai-detect": {
        order: ["text", "passage", "question", "query", "q", "input", "content"],
        run: /* @__PURE__ */ __name((t) => aiDetect(env, t), "run"),
        empty: "No text was supplied to assess. Pass the text or the whole question as ?text=."
      },
      "/document-authenticity": {
        order: ["document", "text", "passage", "question", "query", "q", "input", "content"],
        run: /* @__PURE__ */ __name((t) => documentAuth(env, t), "run"),
        empty: "No document was supplied to assess. Pass the document or the whole question as ?document= or ?text=."
      },
      "/product-authenticity": {
        order: ["product", "item", "listing", "text", "question", "query", "q", "input", "content"],
        run: /* @__PURE__ */ __name((t) => productAuth(env, t), "run"),
        empty: "No product was supplied to assess. Pass the product or listing or the whole question as ?product= or ?text=."
      },
      "/contract-audit": {
        order: ["contract", "clause", "obligation", "text", "question", "query", "q", "input", "content"],
        run: /* @__PURE__ */ __name((t) => contractAudit(env, t), "run"),
        empty: "No contract or obligation was supplied to audit. Pass the contract or clause or the whole question as ?contract= or ?text=."
      }
    };
    const route = routes[path];
    if (!route) {
      return jsonResponse({
        error: "not found",
        usage: "/fact-check, /verify, /authenticity, /ai-detect, /document-authenticity, /product-authenticity or /contract-audit with ?claim= or ?text="
      }, 404);
    }
    // Document-copy and contract evidence hashes/offsets address the exact input,
    // including leading blank lines and final newlines. URL parsing alone trims.
    const input = readInput(q, route.order, path === "/document-authenticity" || path === "/contract-audit" || path === "/authenticity");
    if (path === "/ai-detect" && (!input || input.length > 8000)) {
      return jsonResponse({error: "invalid text", detail: !input ? route.empty
        : "The text exceeds the registered 8000-character input limit."}, 400);
    }
    if (!input) {
      if (path === "/authenticity") return jsonResponse(await authenticityAbstention("", "empty_input"), 200, 0);
      if (path === "/document-authenticity") return jsonResponse(await documentAuth(env, ""), 200, 0);
      if (path === "/fact-check") return jsonResponse(await factCheck(env, ""), 200, 0);
      if (path === "/verify") return jsonResponse(cvResult("Inconclusive", "No content was supplied to verify."));
      if (path === "/product-authenticity") return jsonResponse(productInconclusive("", route.empty));
      if (path === "/contract-audit") return jsonResponse(contractUnavailable(route.empty));
      return jsonResponse({
        summary: route.empty,
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
    // Product cache keys cover the complete registered input. Prefix-only keys
    // can return another listing's answer when identifiers appear after character 400.
    if (path === "/product-authenticity" && input.length > 8000) {
      return jsonResponse(productInconclusive("", "The product exceeds the registered 8000-character input limit."));
    }
    try {
      const key = path === "/document-authenticity" ? `${DOCUMENT_VERSION}:${path}:${input}` : path === "/fact-check" ? `fact-cache-v18:${path}:${input}` : path === "/verify" ? `${CV_VERSION}:${path}:${input}` : path === "/contract-audit" ? await contractCacheKey(path, input)
        : path === "/product-authenticity" ? `${path}:${input}` : path === "/authenticity" ? `auth-cache-v4:${path}:${input}` : path === "/ai-detect" ? `ai-cache-v5:${path}:${input}` : `${path}:${input.slice(0, 400)}`;
      const body = path === "/document-authenticity" || path === "/verify" || path === "/product-authenticity" || (path === "/contract-audit" && (/^https?:\/\//i.test(input.trim()) || contractEmbeddedLink(input)))
        ? await route.run(input) : path === "/ai-detect" ? await aiMemoized(key, () => route.run(input)) : await memoized(key, () => route.run(input));
      if (path === "/verify") return jsonResponse(body, 200, 0);
      if (path === "/document-authenticity") return jsonResponse(body, 200, 0);
      if (path === "/product-authenticity") return jsonResponse(body, 200, ["unavailable", "partial"].includes(body.lookup?.status) ? 0 : 10);
      return jsonResponse(body, 200, 10);
    } catch (err) {
      if (path === "/authenticity") return jsonResponse(await authenticityAbstention(input, "check_unavailable"), 200, 0);
      if (path === "/document-authenticity") return jsonResponse({document: input,
        intent: "DOCUMENT_AUTHENTICITY_GENERAL", verdict: "Inconclusive", evidence: [],
        summary: "Inconclusive. The public-source check could not be completed; no authenticity verdict was established.",
        retrieval_version: DOCUMENT_VERSION, as_of: new Date().toISOString()}, 200, 0);
      if (path === "/product-authenticity") return jsonResponse(productInconclusive(input, "The public evidence check could not be completed."));
      if (path === "/contract-audit") return jsonResponse(contractUnavailable("The contract text or public source could not be indexed."));
      return jsonResponse({
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: "An answer for this request could not be produced at this time because the language model could not be reached.",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, path === "/ai-detect" ? 503 : 200);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
