// Public-source document provenance. No model, fabricated label, or answer table.
export const DOCUMENT_VERSION = "document-public-evidence-v18-rfc-archive-alias";
const CACHE = new Map(), INFLIGHT = new Map();
const METADATA_CACHE = new Map(), METADATA_INFLIGHT = new Map();
const INFO_CACHE = new Map(), INFO_INFLIGHT = new Map();
let cacheBytes = 0;
const nextFetch = new Map();
let nextRead = 0, fetchTail = Promise.resolve();
const UA = "FactWire-DocumentAuthenticity/1.0 (zkasuran; Telegraph Season II public provenance checks)";
const RFC_LICENCE = {
  name: "IETF document reproduction rights; original copyright notices retained",
  url: "https://trustee.ietf.org/documents/trust-legal-provisions/tlp-5/",
  clause: "TLP 5.0 section 3.c.i: to copy, publish, display and distribute IETF Contributions and IETF Documents in full and without modification. Section 3.c.iii permits attributed unmodified portions; section 2.c preserves publication-era terms for pre-existing documents.",
  limits: "Only unchanged source documents and brief attributed title/header metadata; no modified RFC or endorsement. Publication-era terms also apply."
};

function result(document, verdict, explanation, evidence = [], extra = {}) {
  const sources = [...new Set(evidence.map(item => item.url).filter(Boolean))];
  const summary = `${verdict}. ${explanation}${sources.length ? ` Sources: ${sources.join("; ")}.` : ""}`;
  // Put the scored decision and concise cited explanation before verbose audit
  // records. Keep the immutable legacy YAML's summary field verbatim.
  return {document, verdict, ...(typeof extra.authentic === "boolean" ? {authentic: extra.authentic} : {}), summary, evidence,
    intent: "DOCUMENT_AUTHENTICITY_GENERAL", retrieval_version: DOCUMENT_VERSION,
    as_of: new Date().toISOString(),
    assessment_method: "Deterministic comparison of fetched public-source records; no model-generated facts, labels or confidence.",
    scope: "Authenticity of the referenced official public version only. No private-document, signature, seal, authorship, scientific-accuracy or legal-effect certification.", ...extra, answer: summary};
}

export function rfcIdentity(value) {
  // Validate the raw path as well as the URL; never normalize traversal into a
  // different document, accept HTTP, credentials, extra parameters or redirects.
  const named = /^RFC\s+([1-9]\d{0,4})$/i.exec(value);
  if (named) return {number: Number(named[1]), reference_kind: "identifier"};
  const info = /^https:\/\/www\.rfc-editor\.org\/info\/rfc([1-9]\d{0,4})\/?$/.exec(value);
  if (info) return {number: Number(info[1]), url: value, format: "info"};
  const alias = /^https:\/\/www\.rfc-editor\.org\/rfc\/rfc([1-9]\d{0,4})$/.exec(value);
  if (alias) return {number: Number(alias[1]), url: value, format: "info", reference_kind: "archive_alias"};
  const json = /^https:\/\/www\.rfc-editor\.org\/rfc\/rfc([1-9]\d{0,4})\.json$/.exec(value);
  if (json) return {number: Number(json[1]), url: value, format: "json"};
  const html = /^https:\/\/www\.rfc-editor\.org\/rfc\/rfc([1-9]\d{0,4})\.html(?:#((?:section-\d+|appendix-[A-Z]|section-appendix\.[a-z]|section-[a-z]\.\d+)(?:\.\d+)*|name-[a-z0-9-]+))?$/.exec(value);
  if (html && (!html[2] || html[2].length <= 128)) return {number: Number(html[1]), url: value, format: "html",
    ...(html[2] ? {fragment: html[2]} : {})};
  const raw = /^https:\/\/(www\.rfc-editor\.org|www\.ietf\.org)\/rfc\/rfc([1-9]\d{0,4})\.txt$/.exec(value);
  if (!raw) return null;
  return {number: Number(raw[2]), url: value};
}

export function rfcDoiIdentity(value) {
  // Only this registered RFC DOI namespace, as a complete HTTPS resolver URL.
  // DOI suffix case is insignificant, but the supplied reference is preserved.
  // Never URL-normalize traversal, decode escapes or discard query/fragment data.
  const match = /^https:\/\/doi\.org\/10\.17487\/[Rr][Ff][Cc]([1-9]\d{0,4})$/.exec(value);
  return match ? {number: Number(match[1]), url: value} : null;
}

export function rfcDoiRedirect(url, status, location) {
  const identity = rfcDoiIdentity(url);
  if (!identity || ![301, 302, 303, 307, 308].includes(status) ||
      ![`https://www.rfc-editor.org/info/rfc${identity.number}`, `https://www.rfc-editor.org/info/rfc${identity.number}/`].includes(location))
    throw new Error("RFC DOI did not resolve directly to the exact same RFC's official HTTPS issuer page.");
  return location;
}

export function rfcTextIdentity(value) {
  // A recognizable leading RFC header discovers an official source candidate.
  // It is never itself authenticity evidence. Only the complete original text
  // and its UTF-8 digest can match that subsequently fetched source.
  const first = value.slice(0, 2000);
  if (!/^\s*(?:Network Working Group|Internet Engineering Task Force \(IETF\))[^\r\n]*\r?\n/.test(first)) return null;
  const matches = [...first.matchAll(/^Request for Comments: ([1-9]\d{0,4})(?:[ \t]+[^\r\n]*)?\r?$/gm)];
  if (matches.length !== 1) return null;
  return {number: Number(matches[0][1]), url: `https://www.rfc-editor.org/rfc/rfc${matches[0][1]}.txt`};
}

export function plosIdentity(value) {
  // Check the raw path before URL normalization, and never accept arbitrary
  // publishers, redirect targets, supplementary files, or additional claims.
  if (!/^https:\/\/journals\.plos\.org\/[a-z]+\/article\?id=[^?&#\s]+(?:#(?:s\d+[a-z]?|sec\d+|abstract\d+|references|ack|authcontrib))?$/.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  const doi = url.searchParams.get("id").toLowerCase();
  const match = /^10\.1371\/journal\.(pwat|pone|pntd|pcbi|pbio|pmed|ppat|pgen)\.[a-z0-9]+$/.exec(doi);
  const journals = {pwat: "water", pone: "plosone", pntd: "plosntds", pcbi: "ploscompbiol",
    pbio: "plosbiology", pmed: "plosmedicine", ppat: "plospathogens", pgen: "plosgenetics"};
  if (!match || url.pathname !== `/${journals[match[1]]}/article`) return null;
  return {doi, url: `https://journals.plos.org/${journals[match[1]]}/article?id=${encodeURIComponent(doi)}`,
    ...(url.hash ? {fragment: url.hash.slice(1)} : {})};
}

export function plosSectionTargets(raw) {
  // PLOS declares a section with an empty named anchor followed immediately by
  // its heading. Do not confuse duplicate div IDs, citations, examples, images,
  // or a bare arbitrary ID with that publication target.
  const markup = raw.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const attributes = text => {
    const attrs = {}, duplicates = new Set();
    for (const match of text.matchAll(/\s+([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const key = match[1].toLowerCase();
      if (Object.hasOwn(attrs, key)) duplicates.add(key);
      try { attrs[key] = htmlText(match[2] ?? match[3] ?? match[4]); }
      catch { return null; }
    }
    return duplicates.size ? null : attrs;
  };
  const counts = new Map();
  for (const tag of markup.matchAll(/<[a-z][^>]*>/gi)) {
    for (const attribute of tag[0].matchAll(/\s+id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      let id;
      try { id = htmlText(attribute[1] ?? attribute[2] ?? attribute[3]); }
      catch { continue; }
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  const targets = [];
  const normalize = value => value.normalize("NFC").replace(/\s+/g, " ").trim();
  for (const match of markup.matchAll(/<a\b([^>]*)>\s*<\/a>\s*<(h[2-6])\b[^>]*>([\s\S]*?)<\/\2>/g)) {
    const attrs = attributes(match[1]);
    if (!attrs || !/^(?:s\d+[a-z]?|sec\d+|abstract\d+|references|ack|authcontrib)$/.test(attrs.id || "") ||
        attrs.name !== attrs.id || counts.get(attrs.id) !== 1 || !attrs.title?.trim()) continue;
    let title;
    try { title = normalize(htmlText(match[3])); }
    catch { continue; }
    if (title && title === normalize(attrs.title)) targets.push({id: attrs.id, title});
  }
  return targets;
}

export function plosPublicationDate(value) {
  // Exact calendar semantics; never guess a locale or roll an impossible date.
  const numeric = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  const named = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(String(value || ""));
  const yearFirst = /^(\d{4}) ([A-Za-z]+) (\d{1,2})$/.exec(String(value || ""));
  const namedParts = named ? [named[3], named[1], named[2]] : yearFirst ? [yearFirst[1], yearFirst[2], yearFirst[3]] : null;
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const month = namedParts ? months.findIndex(item => item === namedParts[1].toLowerCase() || item.slice(0, 3) === namedParts[1].toLowerCase()) + 1 : null;
  const parts = numeric ? numeric.slice(1).map(Number) : namedParts && month ? [Number(namedParts[0]), month, Number(namedParts[2])] : null;
  if (!parts) return null;
  const [year, m, day] = parts, date = new Date(Date.UTC(year, m - 1, day));
  return year >= 1000 && date.getUTCFullYear() === year && date.getUTCMonth() === m - 1 && date.getUTCDate() === day
    ? `${year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}` : null;
}

export function gpoIdentity(value) {
  // Anchor the raw URL before parsing; URL normalization must not erase claims
  // or traversal. A package's date must be a real date, not Date.parse rollover.
  const match = /^https:\/\/www\.govinfo\.gov\/content\/pkg\/FR-(\d{4}-\d{2}-\d{2})\/html\/(\d{4}-\d{4,6})\.htm$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match[1].split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1000 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return {number: match[2], date: match[1], url: value};
}

export function articleTitle(value) {
  // This grammar is a reference, not a clause extracted from a larger claim.
  // Explicit quotation disambiguates an article title from user document text.
  const match = /^(?:The )?[Aa]rticle titled (?:"([^"\r\n]+)"|“([^“”\r\n]+)”)$/.exec(value);
  const title = (match?.[1] || match?.[2] || "").trim();
  return title.length >= 16 && title.length <= 1000 ? title : null;
}

export function referenceTarget(document) {
  // Only a complete reference or a whole, narrowly scoped reference question.
  // Trailing claims (e.g. a seal or an unseen copy) must not be discarded.
  const question = /^Is (.+) (?:authentic|genuine)\?$/i.exec(document);
  const command = /^(?:Please )?(?:verify|check) (?:the )?authenticity of (.+)$/i.exec(document);
  const target = (question?.[1] || command?.[1] || document).trim();
  return rfcIdentity(target) || rfcDoiIdentity(target) || plosIdentity(target) || gpoIdentity(target) ? target : document;
}

export function rfcHeader(raw, number) {
  const first = raw.slice(0, 10000);
  if (!new RegExp(`^Request for Comments: ${number}(?:\\s|$)`, "m").test(first))
    throw new Error("The source header does not identify the requested RFC.");
  const lines = first.split(/\r?\n/);
  // Historic RFCs use "Status of this Memo". Case-sensitive matching either
  // rejected them or mistook the status paragraph before Abstract for a title.
  const marker = lines.findIndex(line => /^(?:Abstract|Status of This Memo)$/i.test(line.trim()));
  if (marker < 1) throw new Error("The source has no supported RFC header boundary.");
  let end = marker - 1;
  while (end >= 0 && !lines[end].trim()) end--;
  let start = end;
  while (start >= 0 && lines[start].trim()) start--;
  const quote = lines.slice(start + 1, end + 1).join("\n");
  const title = quote.trim().replace(/\s+/g, " ");
  if (!title || title.length > 500 || /Request for Comments:|Category:|ISSN:/.test(title))
    throw new Error("The RFC title could not be bounded.");
  return {rfc: number, title, title_quote: quote};
}

function htmlText(value) {
  // Decode only text after removing markup, never execute or render the page.
  // Unknown entities fail closed rather than silently changing a source title.
  return value.replace(/<[^>]*>/g, "").replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, key) => {
    const named = {amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " "};
    if (Object.hasOwn(named, key)) return named[key];
    if (key.startsWith("#")) {
      const code = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      if (code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)) return String.fromCodePoint(code);
    }
    throw new Error("Unsupported entity in RFC HTML metadata.");
  });
}

export function rfcHtmlHeader(raw, number) {
  const normalize = value => value.normalize("NFC").replace(/\s+/g, " ").trim();
  // Earlier RFCs are RFC Editor's marked-up preformatted publication. Bound
  // header extraction to its first page and check its explicit title marker.
  if (/^\s*<pre>/.test(raw)) {
    const page = raw.slice(0, Math.min(raw.indexOf("</pre>") + 6, 16000));
    const titles = [...page.matchAll(/<span class="h1">([\s\S]*?)<\/span>/g)];
    // A wrapped legacy title (e.g. RFC 5246) has one h1 span per line.
    // Accept only a single contiguous block: an extra separated title marker
    // is still ambiguous, and the combined text must match the bounded header.
    if (!titles.length || titles.some((item, index) => index > 0 &&
        page.slice(titles[index - 1].index + titles[index - 1][0].length, item.index).trim()))
      throw new Error("Ambiguous RFC HTML title.");
    const header = rfcHeader(htmlText(page), number);
    if (normalize(titles.map(item => htmlText(item[1])).join(" ")) !== normalize(header.title))
      throw new Error("RFC HTML title markers disagree.");
    return {...header, format: "html-preformatted"};
  }
  // Modern xml2rfc publications identify the RFC in both head and body. Check
  // all four markers, not a matching title somewhere in the page or references.
  const head = raw.slice(0, 8192);
  const titles = [...head.matchAll(/<title>RFC ([1-9]\d{0,4}): ([\s\S]*?)<\/title>/g)];
  const numbers = [...head.matchAll(/<meta content="([1-9]\d{0,4})" name="rfc\.number">/g)];
  const bodyNumbers = [...raw.matchAll(/<h1 id="rfcnum">RFC ([1-9]\d{0,4})<\/h1>/g)];
  const bodyTitles = [...raw.matchAll(/<h1 id="title">([\s\S]*?)<\/h1>/g)];
  if ([titles, numbers, bodyNumbers, bodyTitles].some(items => items.length !== 1) ||
      [titles[0][1], numbers[0][1], bodyNumbers[0][1]].some(value => Number(value) !== number))
    throw new Error("The HTML publication does not unambiguously identify the requested RFC.");
  const title = normalize(htmlText(titles[0][2]));
  if (!title || title.length > 500 || title !== normalize(htmlText(bodyTitles[0][1])))
    throw new Error("RFC HTML title markers disagree.");
  return {rfc: number, title, title_quote: bodyTitles[0][1], format: "html-xml2rfc"};
}

export function rfcSectionIds(raw, format) {
  // Recognize the publisher's section, appendix and named heading markers.
  // Legacy RFCs use a heading/self-link anchor, not xml2rfc's <section> tag.
  // Comments, raw-text elements, escaped examples and ordinary hyperlinks are
  // not section targets. A colliding ID anywhere in markup fails closed.
  if (!["html-xml2rfc", "html-preformatted"].includes(format)) return [];
  const markup = raw.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const counts = new Map();
  for (const tag of markup.matchAll(/<[a-z][^>]*>/gi)) {
    for (const attribute of tag[0].matchAll(/\s+id\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const id = htmlText(attribute[1] ?? attribute[2] ?? attribute[3]);
      counts.set(id, (counts.get(id) || 0) + 1);
    }
  }
  const markers = format === "html-xml2rfc"
    ? [...markup.matchAll(/^<section id="((?:section-\d+|appendix-[A-Z]|section-appendix\.[a-z]|section-[a-z]\.\d+)(?:\.\d+)*)">\r?$/gm)].map(match => match[1])
    : [
        ...[...markup.matchAll(/^<span class="h[2-6]"><a class="selflink" id="(section-(\d+(?:\.\d+)*))" href="#\1">\2<\/a>\./gm)].map(match => match[1]),
        ...[...markup.matchAll(/^<span class="h[2-6]"><a class="selflink" id="(appendix-([A-Z](?:\.\d+)*))" href="#\1">(?:Appendix )?\2<\/a>\./gm)].map(match => match[1])
      ];
  if (format === "html-xml2rfc") {
    // xml2rfc's table of contents links to named heading IDs as well as numeric
    // section IDs. Accept a name only on a real heading with its matching
    // publisher self-reference, never an arbitrary link or a guessed title slug.
    for (const heading of markup.matchAll(/<(h[2-6]) id="(name-[a-z0-9-]+)">([\s\S]*?)<\/\1>/g)) {
      const self = new RegExp(`<a href="#${heading[2]}" class="section-name selfRef">([\\s\\S]*?)<\\/a>`).exec(heading[3]);
      if (self && htmlText(self[1]).trim()) markers.push(heading[2]);
    }
  }
  return markers.filter(id => counts.get(id) === 1);
}

export function rfcInfoHeader(raw, number) {
  // Read the publisher's bounded citation metadata and visible page heading.
  // Embedded RFC references, Nuxt state and executable/raw-text elements are
  // never treated as identity markers. The digest still covers the full body.
  const headEnd = raw.indexOf("</head>");
  if (!/^<!DOCTYPE html>/i.test(raw) || headEnd < 0 || headEnd > 131072)
    throw new Error("Missing or oversized issuer-page head.");
  const clean = value => value.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const head = clean(raw.slice(0, headEnd));
  const attrs = value => {
    const found = {};
    for (const match of value.matchAll(/\s+([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const key = match[1].toLowerCase();
      if (Object.hasOwn(found, key)) throw new Error("Duplicate issuer-page HTML attribute.");
      found[key] = htmlText(match[2] ?? match[3] ?? match[4]);
    }
    return found;
  };
  const wanted = new Set(["citation_doi", "citation_title", "citation_publication_date",
    "citation_technical_report_number", "citation_technical_report_institution", "og:url"]);
  const metadata = {};
  for (const tag of head.matchAll(/<meta\b([^>]*)>/gi)) {
    const attributes = attrs(tag[1]), key = attributes.name || attributes.property;
    if (!wanted.has(key)) continue;
    if (Object.hasOwn(metadata, key) || typeof attributes.content !== "string")
      throw new Error("Missing or ambiguous issuer-page citation metadata.");
    metadata[key] = attributes.content;
  }
  const canonical = [...head.matchAll(/<link\b([^>]*)>/gi)].map(tag => attrs(tag[1])).filter(item => item.rel === "canonical");
  const titles = [...head.matchAll(/<title>([\s\S]*?)<\/title>/g)];
  const headings = [...clean(raw.slice(headEnd + 7, 262144)).matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  const normalize = value => value.normalize("NFC").replace(/\s+/g, " ").trim();
  const title = metadata.citation_title;
  if (typeof title !== "string" || !title.trim() || title.length > 500 ||
      metadata.citation_technical_report_number !== `RFC ${number}` ||
      metadata.citation_technical_report_institution !== "RFC Editor" ||
      metadata.citation_doi?.toLowerCase() !== `10.17487/rfc${number}` ||
      canonical.length !== 1 || canonical[0].href !== `https://www.rfc-editor.org/info/rfc${number}/` ||
      metadata["og:url"] !== canonical[0].href || titles.length !== 1 || headings.length !== 1 ||
      normalize(htmlText(titles[0][1])) !== normalize(`RFC ${number}: ${title} | RFC Editor`))
    throw new Error("Issuer-page identity/title/canonical markers disagree.");
  const heading = normalize(htmlText(headings[0][1]));
  const prefix = new RegExp(`^RFC ${number}:\\s*(?:(?:BCP|STD|FYI) \\d+:\\s*)*`);
  if (!prefix.test(heading) || normalize(heading.replace(prefix, "")) !== normalize(title))
    throw new Error("Issuer-page visible heading disagrees with citation title.");
  const citationDate = metadata.citation_publication_date;
  const iso = typeof citationDate === "string" && /^\d{4}\/\d{2}\/\d{2}$/.test(citationDate)
    ? plosPublicationDate(citationDate.replaceAll("/", "-")) : null;
  if (!iso) throw new Error("Missing or invalid issuer-page citation date.");
  // A day in an HTML citation tag is not independently supported by monthly
  // RFC archive/DOI metadata. Corroborate only its publication month.
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return {doc_id: `RFC${number}`, title, doi: metadata.citation_doi,
    pub_date: `${months[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`,
    citation_publication_date: citationDate, canonical_url: canonical[0].href,
    heading_title: heading, publication_month: iso.slice(0, 7)};
}

async function readNow(url, signal, kind) {
  // Preserve the existing 700 ms minimum between starts at each public origin.
  // Different origins stay sequential, with a separate post-read pause below,
  // without charging RFC Editor's cooldown to IETF Datatracker or vice versa.
  const origin = new URL(url).origin;
  const at = Math.max(Date.now(), nextFetch.get(origin) || 0);
  nextFetch.set(origin, at + 700);
  await new Promise(resolve => setTimeout(resolve, Math.max(0, at - Date.now())));
  signal.throwIfAborted();
  const options = {method: "GET", redirect: "manual", signal,
    headers: {"User-Agent": UA, Accept: kind === "json" ? "application/json" : ["html", "info", "doi"].includes(kind) ? "text/html" : "text/plain"}};
  let response = await fetch(url, options);
  let requestedUrl = null;
  let redirectBasis = null;
  const alias = kind === "info" && /^https:\/\/www\.rfc-editor\.org\/rfc\/rfc([1-9]\d{0,4})$/.exec(url);
  const redirects = [301, 302, 307, 308];
  if (alias || (kind === "info" && redirects.includes(response.status))) {
    // Permit just one observed hop to the same RFC's exact issuer page.
    // An alias returning a body rather than that redirect is not an issuer page.
    const slashless = /^https:\/\/www\.rfc-editor\.org\/info\/rfc([1-9]\d{0,4})$/.exec(url);
    const pathname = alias || slashless ? `/info/rfc${(alias || slashless)[1]}/` : null;
    const destination = pathname ? `https://www.rfc-editor.org${pathname}` : null;
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!destination || !redirects.includes(response.status) || (location !== destination && location !== pathname))
      throw new Error("Issuer-page redirect is not the exact same-RFC canonical target.");
    requestedUrl = url;
    redirectBasis = alias ? "Verified single same-RFC archive-alias redirect to the issuer page." : "Verified single same-document issuer trailing-slash redirect.";
    url = destination;
    const redirectAt = Math.max(Date.now(), nextFetch.get(origin) || 0);
    nextFetch.set(origin, redirectAt + 700);
    await new Promise(resolve => setTimeout(resolve, Math.max(0, redirectAt - Date.now())));
    signal.throwIfAborted();
    response = await fetch(url, options);
  }
  if ([429, 500, 502, 503, 504].includes(response.status)) {
    const value = response.headers.get("retry-after");
    const seconds = value === null ? 2 : /^\d+$/.test(value) ? Number(value) : NaN;
    await response.body?.cancel();
    if (!Number.isFinite(seconds) || seconds > 3) throw new Error("Source requested a cooldown outside the request budget.");
    await new Promise(resolve => setTimeout(resolve, Math.max(2000, seconds * 1000)));
    signal.throwIfAborted();
    nextFetch.set(origin, Date.now() + 700);
    response = await fetch(url, options);
  }
  let doiRedirect = null;
  if (kind === "doi") {
    try { doiRedirect = rfcDoiRedirect(url, response.status, response.headers.get("location")); }
    catch (error) { await response.body?.cancel(); throw error; }
  } else if (!response.ok) { await response.body?.cancel(); throw new Error(`Source returned HTTP ${response.status}.`); }
  if (!(kind === "json" ? /json/i : ["html", "info", "doi"].includes(kind) ? /^text\/html\b/i : /^text\/plain\b/i).test(response.headers.get("content-type") || "")) {
    await response.body?.cancel(); throw new Error("Source did not return the expected RFC source content type.");
  }
  // RFC 9110's official HTML is larger than 1 MiB. Keep text/JSON at 1 MiB
  // and bound HTML at 2 MiB, within the unchanged aggregate 4 MiB source cache.
  // The issuer's current RFC 9110 landing page is ~4.9 MB. Allow up to 6 MiB
  // transiently for these pages; INFO_CACHE retains extracted metadata only.
  const limit = kind === "doi" ? 65536 : kind === "info" ? 6291456 : kind === "html" ? 2097152 : 1048576;
  if (Number(response.headers.get("content-length") || 0) > limit) {
    await response.body?.cancel(); throw new Error(`Source exceeds the ${limit / 1048576} MiB bound.`);
  }
  const reader = response.body.getReader(), chunks = [];
  let length = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) throw new Error(`Source exceeds the ${limit / 1048576} MiB bound.`);
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map(value => value.toString(16).padStart(2, "0")).join("");
  return {url, ...(doiRedirect ? {http_status: response.status, resolved_url: doiRedirect} : {}),
    ...(requestedUrl ? {requested_url: requestedUrl, redirect_basis: redirectBasis} : {}), raw: new TextDecoder("utf-8", {fatal: true}).decode(bytes),
    source_sha256: sha256, bytes: length, retrieved_at: new Date().toISOString()};
}

function read(url, signal, kind = "text") {
  const pending = fetchTail.then(async () => {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRead - Date.now())));
    signal.throwIfAborted();
    try { return await readNow(url, signal, kind); }
    finally { nextRead = Date.now() + 100; }
  });
  fetchTail = pending.catch(() => {});
  return pending;
}

function freshRfcCache(entry) {
  // Reuse never renews a source's lifetime. In particular a text -> HTML ->
  // text sequence must not keep old registry metadata alive indefinitely.
  const now = Date.now();
  return entry && entry.data.agrees && now - entry.at >= 0 && now - entry.at < 60000 &&
    entry.data.evidence.length === 2 && entry.data.evidence.every(item => {
      const age = now - Date.parse(item.retrieved_at);
      return age >= 0 && age < 60000;
    });
}

async function rfcSources(number, format = "txt") {
  const key = `${format}:${number}`, hit = CACHE.get(key);
  if (freshRfcCache(hit)) return structuredClone(hit.data);
  if (INFLIGHT.has(key)) return structuredClone(await INFLIGHT.get(key));
  const promise = (async () => {
    const signal = AbortSignal.timeout(10000), evidence = [];
    let sourceText = null;
    try {
      const source = await read(`https://www.rfc-editor.org/rfc/rfc${number}.${format}`, signal, format === "html" ? "html" : "text");
      sourceText = format === "txt" ? source.raw : null;
      const header = format === "html" ? rfcHtmlHeader(source.raw, number) : rfcHeader(source.raw, number);
      evidence.push({source: format === "html" ? "RFC Editor public RFC HTML publication" : "RFC Editor public RFC text", url: source.url,
        source_sha256: source.source_sha256, bytes: source.bytes,
        retrieved_at: source.retrieved_at, metadata: header, licence: RFC_LICENCE});
      // The identity registry is shared by the text and HTML representations.
      // Fetch and parse the requested representation first, then reuse only a
      // still-fresh registry response from an already corroborated same RFC.
      // Keep the original retrieval timestamp, bytes and hash, and compare this
      // new representation's header independently below. No TTL extension.
      const other = CACHE.get(`${format === "html" ? "txt" : "html"}:${number}`);
      const cachedRegistry = freshRfcCache(other) ? structuredClone(other.data.evidence[1]) : null;
      const registryReused = Boolean(cachedRegistry);
      if (registryReused) evidence.push(cachedRegistry);
      else {
        const tracker = await read(`https://datatracker.ietf.org/api/v1/doc/document/rfc${number}/?format=json`, signal, "json");
        const data = JSON.parse(tracker.raw);
        const metadata = {name: data.name, rfc_number: data.rfc_number, title: data.title, type: data.type};
        evidence.push({source: "IETF Datatracker document identity metadata", url: tracker.url,
          source_sha256: tracker.source_sha256, bytes: tracker.bytes,
          retrieved_at: tracker.retrieved_at, metadata, licence: RFC_LICENCE});
      }
      const metadata = evidence[1].metadata;
      const normalize = value => String(value).normalize("NFC").replace(/\s+/g, " ").trim();
      const comparisons = [
        {field: "name", source_value: `rfc${number}`, registry_value: metadata.name},
        {field: "rfc_number", source_value: number, registry_value: metadata.rfc_number},
        {field: "type", source_value: "/api/v1/name/doctypename/rfc/", registry_value: metadata.type},
        {field: "title", source_value: header.title, registry_value: metadata.title}
      ];
      const disagreements = comparisons.filter(item => item.field === "title"
        ? typeof item.registry_value !== "string" || normalize(item.source_value) !== normalize(item.registry_value)
        : item.source_value !== item.registry_value);
      const agrees = disagreements.length === 0;
      const checked = {evidence, agrees, source_text: sourceText, disagreements, registry_metadata_reused: registryReused,
        ...(format === "html" ? {section_ids: rfcSectionIds(source.raw, header.format)} : {})};
      if (agrees) {
        // Full-copy verification retains text internally. Bound aggregate bytes,
        // not just entry count, so large RFCs cannot exhaust an isolate's memory.
        if (CACHE.has(key)) { cacheBytes -= CACHE.get(key).bytes; CACHE.delete(key); }
        while (CACHE.size && (CACHE.size >= 64 || cacheBytes + source.bytes > 4194304)) {
          const oldest = CACHE.keys().next().value;
          cacheBytes -= CACHE.get(oldest).bytes;
          CACHE.delete(oldest);
        }
        CACHE.set(key, {at: Date.now(), data: structuredClone(checked), bytes: source.bytes});
        cacheBytes += source.bytes;
      }
      return checked;
    } catch (error) { return {evidence, agrees: false, source_text: sourceText, error: String(error.message).slice(0, 160)}; }
  })();
  INFLIGHT.set(key, promise);
  try { return structuredClone(await promise); } finally { INFLIGHT.delete(key); }
}

export function hasDuplicateObjectKeys(json) {
  // Call only after JSON.parse has validated syntax. It otherwise discards
  // earlier duplicate fields, including escaped spellings of the same key.
  // Walk string tokens, not regex matches: quoted document text can contain
  // braces, colons, escaped quotes and apparent keys without defining fields.
  const stack = [];
  for (let i = 0; i < json.length; i++) {
    const char = json[i];
    if (char === "{") stack.push(new Set());
    else if (char === "[") stack.push(null);
    else if (char === "}" || char === "]") stack.pop();
    else if (char === '"') {
      const start = i++;
      while (json[i] !== '"') {
        if (json[i] === "\\") i++;
        i++;
      }
      let next = i + 1;
      while (/\s/.test(json[next] || "")) next++;
      if (json[next] === ":") {
        const key = JSON.parse(json.slice(start, i + 1));
        const keys = stack[stack.length - 1];
        if (keys.has(key)) return true;
        keys.add(key);
      }
    }
  }
  return false;
}

export function rfcPublicationMonth(value) {
  // The archive publishes a month, not a day. Never use registry ingestion,
  // indexing or modification timestamps as the RFC's publication date.
  const match = /^(January|February|March|April|May|June|July|August|September|October|November|December) ([1-9]\d{3})$/.exec(value || "");
  if (!match) return null;
  const month = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].indexOf(match[1]) + 1;
  return `${match[2]}-${String(month).padStart(2, "0")}`;
}

export function rfcMetadataComparison(number, archive, tracker, work) {
  const normalize = value => typeof value === "string" ? value.normalize("NFC").replace(/\s+/g, " ").trim() : null;
  const month = rfcPublicationMonth(archive.pub_date);
  const parts = work.published?.["date-parts"];
  const date = Array.isArray(parts) && parts.length === 1 && Array.isArray(parts[0]) ? parts[0] : null;
  const registryMonth = date && [2, 3].includes(date.length) && date.every(Number.isInteger) &&
    date[0] >= 1000 && date[0] <= 9999 && date[1] >= 1 && date[1] <= 12 &&
    (date.length === 2 || plosPublicationDate(`${date[0]}-${String(date[1]).padStart(2, "0")}-${String(date[2]).padStart(2, "0")}`))
    ? `${date[0]}-${String(date[1]).padStart(2, "0")}` : null;
  const checks = {
    archive_identity: archive.doc_id === `RFC${number}`,
    tracker_identity: tracker.name === `rfc${number}` && tracker.rfc_number === number && tracker.type === "/api/v1/name/doctypename/rfc/",
    doi_identity: typeof archive.doi === "string" && archive.doi.toLowerCase() === `10.17487/rfc${number}` &&
      typeof work.DOI === "string" && work.DOI.toLowerCase() === `10.17487/rfc${number}`,
    title: Boolean(normalize(archive.title)) && normalize(archive.title) === normalize(tracker.title) &&
      Array.isArray(work.title) && work.title.length === 1 && normalize(archive.title) === normalize(work.title[0]),
    record_type: work.type === "report",
    issuer_link: work.resource?.primary?.URL === `https://www.rfc-editor.org/info/rfc${number}`,
    publication_month: Boolean(month && registryMonth && month === registryMonth)
  };
  return {agrees: Object.values(checks).every(Boolean), checks, month, registry_month: registryMonth};
}

async function rfcMetadataSources(number) {
  const hit = METADATA_CACHE.get(number), now = Date.now();
  if (hit && now >= hit.at && now - hit.at < 60000 && hit.data.evidence.every(item => {
    const age = now - Date.parse(item.retrieved_at);
    return age >= 0 && age < 60000;
  })) return structuredClone(hit.data);
  if (METADATA_INFLIGHT.has(number)) return structuredClone(await METADATA_INFLIGHT.get(number));
  const pending = (async () => {
    const evidence = [], parsed = [], signal = AbortSignal.timeout(10000);
    const urls = [
      `https://www.rfc-editor.org/rfc/rfc${number}.json`,
      `https://datatracker.ietf.org/api/v1/doc/document/rfc${number}/?format=json`,
      `https://api.crossref.org/works/${encodeURIComponent(`10.17487/RFC${number}`)}`
    ];
    try {
      for (const [index, url] of urls.entries()) {
        const source = await read(url, signal, "json");
        const object = JSON.parse(source.raw);
        if (hasDuplicateObjectKeys(source.raw) || !object || typeof object !== "object" || Array.isArray(object))
          throw new Error("Ambiguous or malformed RFC registry JSON.");
        const data = index === 2 ? object.message : object;
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Missing RFC registry record.");
        parsed.push(data);
        const metadata = index === 0
          ? Object.fromEntries(["doc_id", "title", "doi", "pub_date", "pub_status", "status", "draft", "obsoletes", "obsoleted_by", "updates", "updated_by"].filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]))
          : index === 1 ? {name: data.name, rfc_number: data.rfc_number, title: data.title, type: data.type}
          : {doi: data.DOI, title: data.title, type: data.type, published: data.published, resource: data.resource};
        evidence.push({source: ["RFC Editor official JSON metadata publication", "IETF Datatracker document identity metadata", "Crossref RFC DOI publication metadata"][index],
          url, source_sha256: source.source_sha256, bytes: source.bytes, retrieved_at: source.retrieved_at, metadata,
          ...(index !== 2 ? {licence: RFC_LICENCE} : {licence: {name: "Crossref public bibliographic metadata", url: "https://www.crossref.org/documentation/retrieve-metadata/rest-api/", clause: "Public bibliographic metadata is available for reuse without restriction; abstracts and other third-party content are excluded from this evidence."}})});
      }
      const comparison = rfcMetadataComparison(number, ...parsed);
      const data = {evidence, ...comparison};
      if (comparison.agrees) {
        METADATA_CACHE.delete(number);
        while (METADATA_CACHE.size >= 32) METADATA_CACHE.delete(METADATA_CACHE.keys().next().value);
        // Retain only small extracted metadata, never whole large registry bodies.
        if (JSON.stringify(data).length <= 32768) METADATA_CACHE.set(number, {at: Date.now(), data: structuredClone(data)});
      }
      return data;
    } catch (error) { return {evidence, agrees: false, error: String(error.message).slice(0, 160)}; }
  })();
  METADATA_INFLIGHT.set(number, pending);
  try { return structuredClone(await pending); } finally { METADATA_INFLIGHT.delete(number); }
}

async function rfcInfoSources(number, url) {
  // Slash and slashless requests can have different rendered response bytes.
  // Keep their keys and complete-body hashes separate; reuse never extends TTL.
  const hit = INFO_CACHE.get(url), now = Date.now();
  if (hit && now >= hit.at && now - hit.at < 60000 && hit.data.evidence.every(item => {
    const age = now - Date.parse(item.retrieved_at);
    return age >= 0 && age < 60000;
  })) return structuredClone(hit.data);
  if (INFO_INFLIGHT.has(url)) return structuredClone(await INFO_INFLIGHT.get(url));
  const pending = (async () => {
    // Large issuer pages plus the verified redirect and two sequential registry
    // reads need more transfer budget than the existing small JSON/text route.
    const evidence = [], parsed = [], signal = AbortSignal.timeout(20000);
    try {
      const source = await read(url, signal, "info"), metadata = rfcInfoHeader(source.raw, number);
      parsed.push(metadata);
      evidence.push({source: "RFC Editor official issuer landing page", url: source.url,
        ...(source.requested_url ? {requested_url: source.requested_url, redirect_basis: source.redirect_basis} : {}),
        source_sha256: source.source_sha256, bytes: source.bytes, retrieved_at: source.retrieved_at,
        metadata, licence: RFC_LICENCE});
      for (const [index, registryUrl] of [
        `https://datatracker.ietf.org/api/v1/doc/document/rfc${number}/?format=json`,
        `https://api.crossref.org/works/${encodeURIComponent(`10.17487/RFC${number}`)}`
      ].entries()) {
        const registry = await read(registryUrl, signal, "json"), object = JSON.parse(registry.raw);
        if (hasDuplicateObjectKeys(registry.raw) || !object || typeof object !== "object" || Array.isArray(object))
          throw new Error("Ambiguous or malformed issuer-page registry JSON.");
        const data = index === 1 ? object.message : object;
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Missing issuer-page registry record.");
        parsed.push(data);
        const metadata = index === 0 ? {name: data.name, rfc_number: data.rfc_number, title: data.title, type: data.type}
          : {doi: data.DOI, title: data.title, type: data.type, published: data.published, resource: data.resource};
        evidence.push({source: index === 0 ? "IETF Datatracker document identity metadata" : "Crossref RFC DOI publication metadata",
          url: registryUrl, source_sha256: registry.source_sha256, bytes: registry.bytes, retrieved_at: registry.retrieved_at, metadata,
          licence: index === 0 ? RFC_LICENCE : {name: "Crossref public bibliographic metadata", url: "https://www.crossref.org/documentation/retrieve-metadata/rest-api/", clause: "Public bibliographic metadata is available for reuse without restriction; abstracts and other third-party content are excluded from this evidence."}});
      }
      const comparison = rfcMetadataComparison(number, ...parsed), data = {evidence, ...comparison};
      if (comparison.agrees && JSON.stringify(data).length <= 32768) {
        INFO_CACHE.delete(url);
        while (INFO_CACHE.size >= 32) INFO_CACHE.delete(INFO_CACHE.keys().next().value);
        INFO_CACHE.set(url, {at: Date.now(), data: structuredClone(data)});
      }
      return data;
    } catch (error) { return {evidence, agrees: false, error: String(error.message).slice(0, 160)}; }
  })();
  INFO_INFLIGHT.set(url, pending);
  try { return structuredClone(await pending); } finally { INFO_INFLIGHT.delete(url); }
}

export async function documentEvidence(document, verify) {
  if (!document.trim()) return result(document, "Inconclusive", "No document was supplied.");
  if (document.length > 8000) return result("", "Inconclusive", "The document exceeds the registered 8000-character limit; no source check was made.");
  const reference = document.trim();
  let target = referenceTarget(reference), digest = null, suppliedText = null, urlEnvelope = false;
  if (reference.startsWith("{")) {
    try {
      const object = JSON.parse(reference);
      if (hasDuplicateObjectKeys(reference)) return result(document, "Inconclusive",
        "The supplied JSON repeats an object field, so the complete document reference is ambiguous. No field was silently discarded and no source or authenticity check was made. Supply each field once.", [],
        {input_issue: "duplicate_json_fields"});
      if (object && typeof object === "object" && !Array.isArray(object) && "url" in object) {
        if (Object.keys(object).some(key => !["url", "sha256", "text"].includes(key)) || typeof object.url !== "string" ||
            ("sha256" in object && (typeof object.sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(object.sha256))) ||
            ("text" in object && (typeof object.text !== "string" || !object.text.length ||
              /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(object.text))))
          return result(document, "Inconclusive", "The source reference has unsupported or malformed fields; no source check was made.");
        urlEnvelope = true;
        target = object.url;
        digest = object.sha256?.toLowerCase() || null;
        suppliedText = object.text ?? null;
      }
    } catch { return result(document, "Inconclusive", "The supplied JSON is malformed; no source check was made."); }
  }
  const directText = !urlEnvelope ? rfcTextIdentity(document) : null;
  if (directText) {
    target = directText.url;
    suppliedText = document;
  }
  const doiIdentity = rfcDoiIdentity(target);
  if (doiIdentity) {
    if (suppliedText !== null) return result(document, "Inconclusive",
      "An RFC DOI resolves to an issuer landing page, not a plain-text copy. The text field requires an official RFC plain-text URL; no source check was made.");
    const evidence = [];
    let resolution;
    try {
      resolution = await read(doiIdentity.url, AbortSignal.timeout(10000), "doi");
      evidence.push({source: "DOI Foundation HTTPS resolver redirect", url: resolution.url,
        http_status: resolution.http_status, resolved_url: resolution.resolved_url,
        source_sha256: resolution.source_sha256, bytes: resolution.bytes, retrieved_at: resolution.retrieved_at,
        licence: {name: "DOI Foundation site content, CC BY 4.0", url: "https://www.doi.org/the-identifier/resources/handbook/",
          clause: "The content of this site is licensed under a Creative Commons Attribution 4.0 International License. Redirect target/status are observed HTTP facts, not a signature."}});
    } catch (error) { return result(document, "Inconclusive",
      "The RFC DOI could not be observed resolving directly to the exact same RFC's official HTTPS issuer page; no authenticity verdict was established.", evidence,
      {reference_url: doiIdentity.url, doi_resolution_matches: false, retrieval_error: String(error.message).slice(0, 160)}); }
    const data = await rfcInfoSources(doiIdentity.number, resolution.resolved_url);
    evidence.push(...data.evidence);
    const page = data.evidence[0];
    const extra = {reference_url: doiIdentity.url, resolved_reference_url: page?.url || resolution.resolved_url,
      doi_resolution_matches: true, corroboration: data.agrees ? "agrees" : "unavailable_or_disagrees",
      scope: "Provenance of the RFC DOI's referenced official issuer landing page only; not an unseen RFC text/PDF copy, digital signature, authorship or protocol suitability.",
      corroboration_basis: "Observed exact same-RFC DOI HTTPS redirect, then issuer-page citation/head/heading/canonical markers and DOI/title/publication-month agreement with separately retrieved Datatracker/Crossref records. Registries share issuer-originated metadata, not independent authorship or signature attestations.",
      byte_identity_basis: "SHA-256 of the complete final issuer-page HTTP response, not the DOI redirect body, PDF/text bytes or a signed publisher checksum. Rendering may change.",
      ...(data.checks ? {metadata_checks: data.checks, publication_month_matches: data.checks.publication_month} : {}),
      ...(data.month ? {publication_month: data.month} : {}),
      ...(digest && page ? {reference_sha256_matches: digest === page.source_sha256} : {})};
    if (!data.agrees) return result(document, "Inconclusive",
      "The DOI redirect identifies the official issuer page, but identity, title, DOI, issuer link, record type and publication month could not be corroborated; no authenticity verdict was established.", evidence,
      {...extra, ...(data.error ? {retrieval_error: data.error} : {})});
    if (digest && digest !== page.source_sha256) return result(document, "Inconclusive",
      "The supplied SHA-256 differs from the complete final issuer-page response. A DOI redirect body or a different representation has a different digest; this does not establish forgery.", evidence, extra);
    return result(document, "Likely authentic",
      `The RFC DOI was observed resolving over HTTPS directly to the official RFC ${doiIdentity.number} issuer page, “${page.metadata.title}”. The fetched page's citation metadata, visible heading and canonical URL identify the same RFC; DOI, title and publication month ${data.month} agree with separately fetched IETF Datatracker/Crossref records. Only the month is corroborated; a citation-tag day is not independently established. Complete final page-response SHA-256: ${page.source_sha256}.${digest ? " The supplied digest matches the final page, not the redirect body." : ""} This checks the referenced public page, not an unseen RFC copy, signature or protocol suitability.`, evidence,
      {...extra, authentic: true, metadata: page.metadata});
  }
  const identity = rfcIdentity(target);
  if (identity) {
    if (urlEnvelope && identity.reference_kind === "identifier")
      return result(document, "Inconclusive", "The JSON url field requires a supported official HTTPS document URL, not an identifier.");
    if (identity.format === "info") {
      if (suppliedText !== null) return result(document, "Inconclusive",
        "An issuer landing page cannot authenticate a supplied RFC plain-text copy. The text field requires an official RFC plain-text URL; no source check was made.");
      const data = await rfcInfoSources(identity.number, identity.url), evidence = data.evidence;
      const extra = {reference_url: identity.url, corroboration: data.agrees ? "agrees" : "unavailable_or_disagrees",
        ...(identity.reference_kind === "archive_alias" && evidence[0] ? {resolved_reference_url: evidence[0].url} : {}),
        scope: "Provenance of the referenced official RFC Editor issuer landing page only; not an unseen RFC text/PDF copy, digital signature, authorship or protocol suitability.",
        corroboration_basis: "Issuer-page citation markers, visible heading, canonical URL, DOI, title and publication month checked against separately retrieved Datatracker/Crossref records. Registry metadata originates with the issuer, not an independent signature or byte copy.",
        byte_identity_basis: "SHA-256 of the complete fetched issuer-page HTTP response. Rendering may change; this is not a PDF/text digest or signed publisher checksum.",
        ...(data.checks ? {metadata_checks: data.checks, publication_month_matches: data.checks.publication_month} : {}),
        ...(data.month ? {publication_month: data.month} : {}),
        ...(digest && evidence[0] ? {reference_sha256_matches: digest === evidence[0].source_sha256} : {})};
      if (!data.agrees) return result(document, "Inconclusive",
        "The official issuer landing page could not be corroborated on identity, title, DOI, issuer link, record type and publication month; no authenticity verdict was established.", evidence,
        {...extra, ...(data.error ? {retrieval_error: data.error} : {})});
      if (digest && digest !== evidence[0].source_sha256) return result(document, "Inconclusive",
        "The supplied SHA-256 differs from the complete fetched issuer-page response. Rendering or version changes can cause a mismatch; this does not establish forgery.", evidence, extra);
      return result(document, "Likely authentic",
        `The official RFC ${identity.number} issuer landing page, “${evidence[0].metadata.title}”, was fetched over HTTPS; its citation metadata, visible heading and canonical URL identify the requested RFC, and DOI, title and publication month ${data.month} agree with separately fetched IETF Datatracker/Crossref records. Only the month is corroborated; a day present in an HTML citation tag is not independently established. Complete page-response SHA-256: ${evidence[0].source_sha256}.${digest ? " The supplied digest matches this response." : ""} This verifies the referenced public page, not an unseen RFC copy, signature or protocol suitability.`, evidence,
        {...extra, authentic: true, metadata: evidence[0].metadata});
    }
    if (identity.format === "json") {
      if (suppliedText !== null) return result(document, "Inconclusive",
        "The text field requires a supported official RFC plain-text URL; a metadata publication cannot authenticate a supplied RFC text copy. No source check was made.");
      const data = await rfcMetadataSources(identity.number), evidence = data.evidence, archive = evidence[0]?.metadata;
      const extra = {reference_url: identity.url, corroboration: data.agrees ? "agrees" : "unavailable_or_disagrees",
        ...(data.checks ? {metadata_checks: data.checks, publication_month_matches: data.checks.publication_month} : {}),
        ...(data.month ? {publication_month: data.month} : {}),
        scope: "Provenance of the referenced official RFC Editor JSON metadata response only; not RFC text/PDF byte identity, current protocol suitability, authorship, signature or scientific truth.",
        corroboration_basis: "RFC Editor JSON identity/title/DOI and publication month checked against separately retrieved IETF Datatracker and Crossref records. Crossref metadata originates with the issuer, not an independent signature or byte copy.",
        byte_identity_basis: "SHA-256 of the complete fetched official JSON HTTP response; editorial status and revision links may change. Not a signed publisher checksum.",
        ...(digest && evidence[0] ? {reference_sha256_matches: digest === evidence[0].source_sha256} : {})};
      if (!data.agrees) return result(document, "Inconclusive",
        "The official RFC JSON metadata could not be corroborated on identity, title, DOI, record type, issuer link and publication month; no authenticity verdict was established.", evidence,
        {...extra, ...(data.error ? {retrieval_error: data.error} : {})});
      if (digest && digest !== evidence[0].source_sha256) return result(document, "Inconclusive",
        "The supplied SHA-256 differs from the complete fetched RFC Editor JSON response. Metadata revisions or formatting can cause a mismatch; this does not establish forgery.", evidence, extra);
      const relations = Object.fromEntries(["obsoletes", "obsoleted_by", "updates", "updated_by"].filter(key =>
        Array.isArray(archive[key]) && archive[key].length <= 128 && archive[key].every(value => /^RFC[1-9]\d{0,4}$/.test(value))).map(key => [key, archive[key]]));
      return result(document, "Likely authentic",
        `The official RFC ${identity.number} JSON metadata, “${archive.title}”, was fetched over HTTPS; identity, title and DOI agree with separately retrieved IETF Datatracker/Crossref records, and publication month ${data.month} agrees with Crossref. This is the publication month, not a registry ingestion or modification date. JSON-response SHA-256: ${evidence[0].source_sha256}.${digest ? " The supplied digest matches this response." : ""} This checks the referenced metadata response, not an unseen RFC copy, signature or protocol suitability.`, evidence,
        {...extra, authentic: true, metadata: archive, archive_relations: relations,
          archive_relations_basis: "Unmodified revision links attributed solely to the fetched RFC Editor record; not independently corroborated or a latest-version certification."});
    }
    if (identity.format === "html" && suppliedText !== null) return result(document, "Inconclusive",
      "The text field requires a supported official RFC plain-text URL. An HTML reference cannot establish byte identity of a supplied plain-text copy; no source check was made.");
    const data = await rfcSources(identity.number, identity.format), evidence = data.evidence;
    let copy = {};
    if (suppliedText !== null) {
      const bytes = new TextEncoder().encode(suppliedText);
      const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
        .map(value => value.toString(16).padStart(2, "0")).join("");
      copy = {supplied_text_sha256: sha256, supplied_text_bytes: bytes.length,
        // Compare complete decoded text as well as its digest; no trimming,
        // newline, Unicode, whitespace or title-only equivalence is accepted.
        supplied_text_matches: typeof data.source_text === "string" ? suppliedText === data.source_text &&
          sha256 === evidence[0]?.source_sha256 : null,
        scope: "Exact UTF-8 byte identity of the entire supplied plain-text copy against the fetched official RFC Editor response, with separately checked Datatracker identity/title. Not authorship, signature, scientific truth or legal-effect certification.",
        byte_identity_basis: "Entire supplied text encoded as UTF-8, compared without normalization against the fetched official RFC text and its HTTP-response SHA-256. Not a publisher-signed checksum."};
    }
    const extra = {...copy, ...(directText ? {source_discovery: "RFC number from the leading supplied header; verified against fetched complete source bytes, not trusted as a claim."} : {}),
      registry_metadata_reused: data.registry_metadata_reused === true,
      corroboration: data.agrees ? "agrees" : data.disagreements?.length ? "source_disagreement" : "unavailable_or_disagrees",
      ...(data.disagreements?.length ? {corroboration_disagreements: data.disagreements} : {}),
      corroboration_basis: "RFC Editor document bytes and IETF Datatracker identity/title metadata retrieved separately; same originating RFC, not two independent byte copies, independent authorship, or a digital signature."};
    if (!data.agrees) return result(document, "Inconclusive", data.disagreements?.length
      ? `RFC Editor and IETF Datatracker disagree on ${data.disagreements.map(item => `${item.field}: “${item.source_value}” versus “${item.registry_value}”`).join("; ")}.${copy.supplied_text_matches === true ? " The supplied text matches the RFC Editor bytes, but corroboration remains unresolved." : ""} No authenticity verdict was established.`
      : "The referenced RFC could not be validated with matching identity and title from RFC Editor and IETF Datatracker over HTTPS; no authenticity verdict was established.", evidence,
      {...extra, ...(data.error ? {retrieval_error: data.error} : {})});
    const source = evidence[0], header = source.metadata;
    if (identity.format === "html") {
      // RFC 3986 section 3.5: fetch the primary representation without its
      // fragment, then resolve the fragment within it. Never silently discard
      // an unrecognized or missing target, or hash only the section text.
      const fragmentMatches = identity.fragment ? data.section_ids?.filter(id => id === identity.fragment).length === 1 : null;
      const htmlExtra = {...extra, reference_url: identity.url,
        ...(identity.fragment ? {reference_fragment: identity.fragment, reference_fragment_matches: fragmentMatches} : {}),
        byte_identity_basis: "SHA-256 of the complete fetched RFC Editor HTML response body, not a plain-text/PDF hash or signed publisher checksum. HTML rendering may change.",
        ...(digest ? {reference_sha256_matches: digest === source.source_sha256} : {})};
      if (identity.fragment && !fragmentMatches) return result(document, "Inconclusive",
        `The fetched official RFC ${identity.number} HTML publication does not contain exactly one supported section, appendix or named heading target for #${identity.fragment}. The complete linked reference was not established; this does not imply forgery.`, evidence, htmlExtra);
      if (digest && digest !== source.source_sha256) return result(document, "Inconclusive",
        `The supplied SHA-256 differs from the fetched official RFC ${identity.number} HTML response. Rendering changes or a different representation can cause a mismatch; this does not establish forgery. Fetched SHA-256: ${source.source_sha256}.`, evidence, htmlExtra);
      return result(document, "Likely authentic",
        `The referenced official RFC ${identity.number} HTML publication, “${header.title}”, was fetched over HTTPS from RFC Editor; its publication identity and title agree with separately fetched IETF Datatracker metadata.${identity.fragment ? ` The linked #${identity.fragment} section, appendix or named heading target occurs exactly once in that publication.` : ""} HTML-response SHA-256: ${source.source_sha256}.${digest ? " The supplied digest matches this HTML response." : ""} This checks the referenced public HTML version, not an unseen copy, signature, authorship or scientific accuracy.`, evidence,
        {...htmlExtra, authentic: true});
    }
    if (suppliedText !== null && !copy.supplied_text_matches) return result(document, "Inconclusive",
      `The complete supplied text does not match the fetched official RFC ${identity.number}, “${header.title}”. Whitespace, newline changes, truncation or a different document can cause this mismatch; it does not prove forgery. Supplied UTF-8 SHA-256: ${copy.supplied_text_sha256}; official SHA-256: ${source.source_sha256}.`, evidence,
      {...extra, ...(digest ? {reference_sha256_matches: digest === source.source_sha256} : {})});
    if (digest && digest !== source.source_sha256) return result(document, "Inconclusive",
      `The supplied SHA-256 does not match the fetched official version of RFC ${identity.number}, “${header.title}”. This is a byte-identity mismatch, not proof of forgery. Official SHA-256: ${source.source_sha256}.`, evidence,
      {...extra, reference_sha256_matches: false});
    if (suppliedText !== null) return result(document, "Likely authentic",
      `The entire supplied plain-text copy matches the fetched official RFC ${identity.number}, “${header.title}”, byte-for-byte as UTF-8; RFC Editor and IETF Datatracker agree on identity and title. SHA-256: ${source.source_sha256}.${digest ? " The supplied digest also matches." : ""} This establishes published-text byte identity, not a signature, authorship or scientific accuracy.`, evidence,
      {...extra, authentic: true, reference_url: source.url, ...(digest ? {reference_sha256_matches: true} : {})});
    return result(document, "Likely authentic",
      `The referenced official RFC ${identity.number}, “${header.title}”, was retrieved from RFC Editor; its header identity and title match IETF Datatracker. SHA-256: ${source.source_sha256}.${digest ? " The supplied digest matches the fetched text bytes." : ""} This checks the referenced public version, not an unseen copy, authorship or signature.`, evidence,
      {...extra, authentic: true, reference_url: source.url, byte_identity_basis: "SHA-256 of the RFC Editor HTTP response body, not a signed publisher checksum.", ...(digest ? {reference_sha256_matches: true} : {})});
  }
  if (suppliedText !== null) return result(document, "Inconclusive",
    "The text field requires a supported official RFC plain-text URL. HTML, PDF, publisher metadata and arbitrary links cannot establish identity of a supplied plain-text copy; no source check was made.");
  const publisher = plosIdentity(target);
  if (publisher) {
    // Reuse the deployed, bounded, model-free source reader. It retrieves and
    // hashes the complete HTML response and separately fetches Crossref.
    const checked = await verify(publisher.url), evidence = checked.evidence || [];
    const registry = evidence.find(item => item.url === `https://api.crossref.org/works/${encodeURIComponent(publisher.doi)}`);
    const page = evidence.find(item => item.url === publisher.url);
    const normalize = value => typeof value === "string" ? value.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase() : null;
    const title = registry?.metadata?.title;
    const dateParts = registry?.metadata?.published_date_parts;
    const registryDate = Array.isArray(dateParts) && dateParts.length === 3 && dateParts.every(Number.isInteger)
      ? plosPublicationDate(`${dateParts[0]}-${String(dateParts[1]).padStart(2, "0")}-${String(dateParts[2]).padStart(2, "0")}`) : null;
    const publisherDate = plosPublicationDate(page?.metadata?.published_date);
    const dateAgrees = Boolean(registryDate && publisherDate && registryDate === publisherDate);
    const journalAgrees = Boolean(normalize(registry?.metadata?.journal) && normalize(registry.metadata.journal) === normalize(page?.metadata?.journal));
    const agrees = checked.corroboration === "agrees" && registry && page &&
      registry.metadata?.record_type === "journal-article" && normalize(registry.metadata?.doi) === publisher.doi &&
      normalize(page.metadata?.doi) === publisher.doi && typeof title === "string" && title.trim() &&
      normalize(title) === normalize(page.metadata?.title) && /^[a-f0-9]{64}$/.test(page.source_sha256) &&
      typeof (page.fetched_at || page.retrieved_at) === "string" && dateAgrees && journalAgrees;
    const fragmentTargets = publisher.fragment ? page?.section_targets?.filter(item => item.id === publisher.fragment) : null;
    const fragmentMatches = publisher.fragment ? fragmentTargets?.length === 1 : null;
    const extra = {reference_url: publisher.url + (publisher.fragment ? `#${publisher.fragment}` : ""), corroboration: agrees ? "agrees" : "unavailable_or_disagrees",
      publication_date_matches: dateAgrees, publication_journal_matches: journalAgrees,
      ...(registryDate ? {publication_date: registryDate} : {}),
      ...(publisher.fragment ? {reference_fragment: publisher.fragment, reference_fragment_matches: fragmentMatches === true,
        ...(fragmentMatches ? {reference_section_title: fragmentTargets[0].title} : {})} : {}),
      corroboration_basis: "PLOS HTTPS article page and Crossref DOI/title/journal/precise publication-date metadata retrieved separately. Crossref records originate with the publisher; this is not independent authorship or signature verification.",
      byte_identity_basis: "SHA-256 of the fetched publisher HTML response, not a PDF, article-content canonical hash, signed checksum or stable archival digest. Rendering may change."};
    if (!agrees) return result(document, "Inconclusive", "The referenced publisher page could not be validated with agreeing DOI, title, journal and precise publication-date records; no authenticity verdict was established.", evidence,
      {...extra, ...(checked.retrieval_error || checked.publisher_error ? {retrieval_error: checked.retrieval_error || checked.publisher_error} : {})});
    if (publisher.fragment && !fragmentMatches) return result(document, "Inconclusive",
      `The fetched PLOS publication does not contain exactly one supported named anchor with a matching adjacent heading for #${publisher.fragment}. The entire linked reference was not established; this does not imply forgery.`, evidence, extra);
    if (digest && digest !== page.source_sha256) return result(document, "Inconclusive",
      `The supplied SHA-256 differs from the fetched PLOS HTML response for “${title}”. A publisher page can change its rendering; this mismatch does not establish forgery. Fetched SHA-256: ${page.source_sha256}.`, evidence,
      {...extra, reference_sha256_matches: false});
    return result(document, "Likely authentic",
      `The referenced official PLOS article page, “${title}”, was retrieved over HTTPS; its DOI, title, journal and publication date (${registryDate}) match the separately retrieved Crossref record.${publisher.fragment ? ` The linked #${publisher.fragment} target, “${fragmentTargets[0].title}”, occurs exactly once as a named anchor with a matching adjacent heading.` : ""} HTML-response SHA-256: ${page.source_sha256}.${digest ? " The supplied digest matches this response." : ""} This checks the referenced public page, not an unseen PDF, authorship, signature or scientific accuracy.`, evidence,
      {...extra, authentic: true, ...(digest ? {reference_sha256_matches: true} : {})});
  }
  const federal = gpoIdentity(target);
  if (federal) {
    const checked = await verify(federal.url), evidence = checked.evidence || [];
    const ofr = evidence.find(item => item.url === `https://www.federalregister.gov/api/v1/documents/${federal.number}.json`);
    const publication = evidence.find(item => item.url === federal.url);
    const record = ofr?.metadata;
    const agrees = checked.corroboration === "agrees" && record?.document_number === federal.number &&
      record.publication_date === federal.date && typeof record.title === "string" && record.title.trim() &&
      publication?.document_number_marker_found === true && /^[a-f0-9]{64}$/.test(publication?.source_sha256 || "") &&
      typeof publication.fetched_at === "string" && /^[a-f0-9]{64}$/.test(ofr?.source_sha256 || "");
    const extra = {reference_url: federal.url, corroboration: agrees ? "agrees" : "unavailable_or_disagrees",
      corroboration_basis: "OFR API identity/title/date and GPO publication header independently retrieved over HTTPS; separate government deliveries of the same originating document, not independent authorship or signature attestations.",
      byte_identity_basis: "SHA-256 of the fetched GPO HTML response body, not a signed checksum, PDF hash or legal-effect certification."};
    if (!agrees) return result(document, "Inconclusive", "The referenced GPO document could not be validated with agreeing OFR identity/title/date and GPO publication header; no authenticity verdict was established.", evidence,
      {...extra, ...(checked.retrieval_error ? {retrieval_error: checked.retrieval_error} : {})});
    if (digest && digest !== publication.source_sha256) return result(document, "Inconclusive",
      `The supplied SHA-256 differs from the fetched GPO HTML response for document ${federal.number}. A byte mismatch does not establish forgery. Fetched SHA-256: ${publication.source_sha256}.`, evidence,
      {...extra, reference_sha256_matches: false});
    return result(document, "Likely authentic",
      `The referenced official GPO Federal Register publication ${federal.number}, “${record.title}”, dated ${record.publication_date}, was retrieved over HTTPS; its header identity, title and date agree with OFR. HTML-response SHA-256: ${publication.source_sha256}.${digest ? " The supplied digest matches this response." : ""} This checks the referenced public version, not an unseen copy, signature or legal effect.`, evidence,
      {...extra, authentic: true, metadata: record, ...(digest ? {reference_sha256_matches: true} : {})});
  }
  if (urlEnvelope) return result(document, "Inconclusive", "No supported official HTTPS document URL was supplied; no digest or authenticity verdict was established.");
  const title = articleTitle(document);
  if (title) {
    const checked = await verify(JSON.stringify({title})), evidence = checked.evidence || [];
    const record = checked.metadata;
    const discovery = evidence.find(item => Array.isArray(item.exact_match_dois));
    const normalize = value => typeof value === "string" ? value.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase() : null;
    const publisher = evidence.find(item => plosIdentity(item.url || ""));
    const matched = checked.verdict === "Verified" && checked.corroboration === "agrees" &&
      record?.record_type === "journal-article" && normalize(record.title) === normalize(title) &&
      discovery?.exact_match_dois.length === 1 && discovery.exact_match_dois[0] === normalize(record.doi) &&
      normalize(publisher?.metadata?.doi) === normalize(record.doi) && normalize(publisher?.metadata?.title) === normalize(title);
    const extra = {metadata_verdict: checked.verdict, title_reference_matched: Boolean(matched),
      scope: "Bibliographic identification of a title reference only. Search uniqueness is limited to five returned candidates; this does not authenticate any document copy, authorship, signature or scientific claim.",
      ...(record ? {metadata: record} : {}),
      ...(checked.corroboration ? {corroboration: checked.corroboration, corroboration_basis: checked.corroboration_basis} : {}),
      ...(checked.retrieval_error ? {retrieval_error: checked.retrieval_error} : {})};
    if (matched) return result(document, "Inconclusive",
      `The bounded Crossref title search found one exact DOI candidate, ${record.doi}, for “${record.title}”; the separately fetched PLOS page agrees on DOI and title. This is bibliographic provenance, not authentication of a supplied file or the article's scientific claims.`, evidence, extra);
    return result(document, "Inconclusive", "The title reference did not yield one corroborated exact publication match in the bounded search; this is not evidence of forgery or corpus-wide absence.", evidence, extra);
  }
  // The existing source reader already checks DOI identity, publisher metadata,
  // and OFR/GPO records. A match there authenticates metadata, not a file copy.
  const checked = await verify(document);
  const evidence = checked.evidence || [];
  const body = checked.summary?.replace(/^(?:Verified|False|Inconclusive)\.\s*/, "").replace(/ Sources: [\s\S]*$/, "") || "No supported public-source document reference was supplied.";
  return result(document, "Inconclusive", `${body} Document-byte authenticity has not been established.`, evidence,
    {metadata_verdict: checked.verdict, ...(checked.metadata ? {metadata: checked.metadata} : {}),
      ...(checked.corroboration ? {corroboration: checked.corroboration, corroboration_basis: checked.corroboration_basis} : {}),
      ...(checked.field_matches ? {field_matches: checked.field_matches} : {}),
      ...(checked.retrieval_error ? {retrieval_error: checked.retrieval_error} : {})});
}
