const __name = value => value;
// Content verification is a bounded source reader, never a model-generated fact.
// Verification of bibliographic fields is distinct from truth of scientific claims.
const CV_VERSION = "public-records-v11-explicit-year-first-month-date";
const CV_UA = "TrustWire-ContentVerification/11.0 (zkasuran Telegraph Season II; bounded public-source verification)";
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
  if (!parts) {
    // PLOS currently also serves citation_date="2024 Jan 18". Parse only
    // explicit year/month-name/day syntax; preserve exact calendar validation.
    const match = /^(\d{4})\s+([A-Za-z]+)\s+(\d{1,2})$/.exec(text);
    const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    if (match) {
      const month = months.findIndex(name => name === match[2].toLowerCase() || name.slice(0, 3) === match[2].toLowerCase());
      if (month >= 0) parts = [Number(match[1]), month + 1, Number(match[3])];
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
        source_sha256: plos.sha256, metadata: publisher,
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
export {verify, cvSentence, cvDoi, cvFrIdentity, cvRead, cvPlain, cvResult};
