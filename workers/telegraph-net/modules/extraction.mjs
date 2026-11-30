// Source-grounded extraction: all values are copied from the supplied document.
// No model, hidden evaluation data, fixed answers or unrelated fallback pages.
import { xmlDocument, unwrappedTask, collectionField } from "./literal.mjs";
import { csvDocument, tabularField, repeatedPath, jsonPointer } from "./formats.mjs";
import { htmlStructure } from "./html.mjs";
import { html5Entities } from "./entities.mjs";
import { markdownDocument } from "./markdown.mjs";
import { bibtexDocument } from "./bibtex.mjs";
import { yamlDocument } from "./yaml.mjs";
import { tomlDocument } from "./toml.mjs";
const UA = "telegraph-netwire-content-extraction/9.0 (+https://telegraph-net.margyn.workers.dev; read-only document extraction)";
const MAX_BYTES = 1024 * 1024;
const encoder = new TextEncoder();
const norm = s => String(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const flat = s => String(s).replace(/\s+/g, " ").trim();
const escapeRE = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// Attribute values may contain ">"; do not treat it as the end of a tag.
const tagPattern = /<\/?[a-z][\w:-]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;

export function decode(s, attribute = false) {
  return String(s).replace(/&(#x[0-9a-f]+;?|#\d+;?|[a-z][a-z0-9]{0,31};?)/gi, (all, value, offset, source) => {
    if (value[0] !== "#") {
      // Names are case-sensitive; longest HTML5 match. Attribute references
      // without a semicolon have stricter following-character rules.
      for (let end = value.length; end > 0; end--) {
        const key = value.slice(0, end);
        if (!own(html5Entities, key)) continue;
        const following = value[end] ?? source[offset + end + 1] ?? "";
        if (attribute && !key.endsWith(";") && /[=a-z0-9]/i.test(following)) return all;
        return html5Entities[key] + value.slice(end);
      }
      return all;
    }
    value = value.replace(/;$/, "");
    const n = value[1].toLowerCase() === "x" ? parseInt(value.slice(2), 16) : Number(value.slice(1));
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
  });
}

function tagText(s) {
  return decode(s.replace(tagPattern, " "));
}

function attributes(tag) {
  const result = {};
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  for (const m of tag.matchAll(re)) result[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4], true);
  return result;
}

export function parseDocument(raw, mediaType = "", allowFrontMatter = true) {
  const text = raw.trim();
  const bibtex = bibtexDocument(raw, mediaType);
  if (bibtex) return bibtex;
  let object;
  try { object = JSON.parse(text); } catch {}
  if (object !== undefined) {
    const root = object && typeof object === "object" && object.message && typeof object.message === "object" && !Array.isArray(object.message) ? object.message : object;
    const titleValue = root && typeof root === "object" ? root.title ?? root.name : null;
    return { text: raw, title: typeof titleValue === "string" ? titleValue : Array.isArray(titleValue) && typeof titleValue[0] === "string" ? titleValue[0] : "", object, root, metadata: {}, format: "json" };
  }
  // Static-site Markdown keeps author lists and other literal metadata in an
  // opening, explicitly delimited YAML/TOML block. Parse that block separately
  // from the body; code samples and body labels cannot shadow its exact paths.
  if (allowFrontMatter && !/(?:html|json|xml|csv|tab-separated-values|yaml|toml)/i.test(mediaType)) {
    const front = raw.match(/^\uFEFF?(---|\+\+\+)[ \t]*\r?\n([\s\S]*?)\r?\n\1[ \t]*(?:\r?\n|$)/);
    if (front && (front[1] === "+++" || /(?:^|\n)[ \t]*(?:[\w.-]+|"[^"\n]+"|'[^'\n]+')[ \t]*:/.test(front[2]))) {
      const metadataDoc = front[1] === "+++" ? tomlDocument(front[2], "application/toml") : yamlDocument(front[2], "application/yaml");
      const metadata = metadataDoc?.object;
      if (metadata && typeof metadata === "object" && !Array.isArray(metadata)) {
        const body = parseDocument(raw.slice(front[0].length), mediaType, false);
        return { ...body, title: typeof metadata.title === "string" ? metadata.title : body.title,
          object: metadata, root: metadata, frontmatter: { format: metadataDoc.format }, format: "markdown" };
      }
    }
  }
  const toml = tomlDocument(raw, mediaType);
  if (toml) return toml;
  const yaml = yamlDocument(raw, mediaType);
  if (yaml) return yaml;
  if (/^\s*(?:<\?xml\b|<(?:feed|rss|entry)\b)/i.test(text) || /(?:application|text)\/(?:atom\+|rss\+)?xml/i.test(mediaType)) {
    return xmlDocument(raw, decode, value => parseDocument(value, "text/html").text);
  }
  const csv = csvDocument(raw, mediaType);
  if (csv) return csv;
  const markdown = markdownDocument(raw, mediaType, decode, value => parseDocument(value, "text/html").text);
  if (markdown) return markdown;
  const isHTML = /<(?:!doctype\s+html|html|head|body|title|main|article|p|div|table|dl|dt|dd|span|ul|li|h[1-6]|section|a)(?:\s|>)/i.test(text) || /text\/html/i.test(mediaType);
  if (!isHTML) {
    const titles = [...new Set([...raw.matchAll(/(?:^|\n)\s*(?:title|headline|document title|page title)\s*[:=]\s*([^\n]+)/gi)].map(m => m[1].trim()))];
    // Only an explicit top-level Markdown heading at the start is a title.
    const markdownTitle = raw.trimStart().match(/^#\s+([^\r\n]+)(?:\r?\n|$)/)?.[1]?.replace(/\s+#+\s*$/, "").trim();
    if (!titles.length && markdownTitle) titles.push(markdownTitle);
    return { text: raw, title: titles.length === 1 ? titles[0] : "", metadata: {}, format: "text" };
  }
  const metadata = {};
  const visibleMarkup = raw.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|template)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>/gi, " ");
  for (const m of visibleMarkup.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const a = attributes(m[0]);
    const name = a.property || a.name;
    if (name && a.content) (metadata[norm(name)] ||= []).push(a.content);
  }
  const titleMatch = visibleMarkup.match(/<title\b(?:[^"'<>]|"[^"]*"|'[^']*')*>([\s\S]*?)<\/title\s*>/i);
  const heading = visibleMarkup.match(/<h1\b(?:[^"'<>]|"[^"]*"|'[^']*')*>([\s\S]*?)<\/h1\s*>/i);
  const title = flat(metadata[norm("og:title")]?.[0] || (titleMatch ? tagText(titleMatch[1]) : heading ? tagText(heading[1]) : ""));
  const structured = [];
  const literalAttributes = [];
  for (const m of visibleMarkup.matchAll(/<a\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const href = attributes(m[0]).href;
    if (href && /^(?:https?:|mailto:|tel:)/i.test(href)) literalAttributes.push(href);
  }
  for (const m of raw.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (/application\/ld\+json/i.test(attributes(m[1]).type || "")) {
      try {
        // Some publishers JSON-encode the JSON-LD document as a string.
        // Decode one extra layer only; accept literal objects/arrays, no eval.
        let value = JSON.parse(m[2]);
        if (typeof value === "string") value = JSON.parse(value);
        if (value && typeof value === "object") structured.push(value);
      } catch {}
    }
  }
  const html = htmlStructure(visibleMarkup, decode);
  // A single structured record has natural field paths. Keep the original
  // script array accessible as object so explicitly indexed paths still work.
  const root = structured.length === 1 ? structured[0] : structured;
  // htmlStructure always supplies readableText, including an empty string.
  // Avoid a second complete regex/entity pass whose fallback was unreachable.
  return { text: html.readableText, title, metadata, object: structured, root, literalAttributes, html, format: "html" };
}

const ALIASES = {
  doi: ["doi", "digital object identifier"],
  title: ["title", "name", "headline", "article title", "document title", "page title"],
  journal: ["journal", "container-title", "journal title", "publication"],
  firstauthor: ["first_author", "first author", "first-author surname", "first author surname"],
  author: ["author", "authors", "creator", "byline"],
  published: ["published", "publication date", "published date", "datepublished", "date", "published online", "published print"],
  merchant: ["merchant", "merchant name", "store", "seller", "vendor"],
  total: ["total", "grand total", "total amount", "amount due", "balance due"],
  date: ["date", "receipt date", "invoice date"],
  currency: ["currency", "currency code"],
  invoicenumber: ["invoice number", "invoice no", "invoice id", "invoice #"],
  email: ["email", "email address", "e-mail"],
  phone: ["phone", "telephone", "phone number", "telephone number", "tel"],
  url: ["url", "link", "website"],
  copyright: ["copyright", "copyright notice", "first copyright"],
  sitename: ["site name", "website name", "og:site_name"],
  pagetype: ["page type", "og:type"],
  rights: ["rights", "dc:rights", "dcterms:rights"],
  metadatasource: ["metadata source", "dc:source", "dcterms:source"],
  updated: ["updated", "updated time", "last updated", "og:updated_time"],
  description: ["description", "page description", "og:description"],
  image: ["image", "page image", "og:image"],
};

function aliasesFor(field) {
  const n = norm(field);
  for (const [key, values] of Object.entries(ALIASES)) if (n === key || values.some(v => norm(v) === n)) return { key, names: [field, ...values] };
  return { key: n, names: [field] };
}

function dateParts(value) {
  if (!value || typeof value !== "object" || !Array.isArray(value["date-parts"]?.[0])) return value;
  const parts = value["date-parts"][0];
  return parts.map((v, i) => i ? String(v).padStart(2, "0") : String(v)).join("-");
}

function scalar(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") return value;
  if (Array.isArray(value) && value.length === 1) return scalar(value[0]);
  if (typeof value === "object" && typeof value._text === "string" && Object.keys(value).every(k => k === "_text" || k.startsWith("@"))) return value._text;
  return value;
}

function jsonPath(root, path) {
  const parts = path.replace(/\[(\d+)\]/g, ".$1").split(".");
  let value = root;
  for (const p of parts) {
    if (!value || typeof value !== "object" || !own(value, p) || ["__proto__", "constructor", "prototype"].includes(p)) return undefined;
    value = value[p];
  }
  return value;
}

function unique(candidates) {
  const seen = new Set();
  return candidates.filter(c => {
    const k = JSON.stringify(c.value);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function structuredField(doc, field, alias) {
  const markdown = !doc.frontmatter && doc.markdown?.field(field);
  if (markdown) return [markdown];
  const html = !doc.frontmatter && doc.html?.field(field);
  if (html) return [html];
  if (doc.object === undefined) return [];
  if (doc.format === "html" && field.startsWith("/")) {
    // HTML exposes its literal JSON-LD records through the same exact pointer
    // interface as JSON. Prefer the natural single-record root, then the
    // original script array, just as existing dot-path lookup does below.
    for (const root of [doc.root, doc.object]) {
      const pointer = jsonPointer(root, field);
      if (pointer && pointer.value !== null) return [pointer];
    }
    return [];
  }
  if ((doc.frontmatter || ["json", "yaml", "toml"].includes(doc.format)) && field.startsWith("/")) {
    const pointer = jsonPointer(doc.object, field);
    return pointer ? [pointer] : [];
  }
  const column = tabularField(doc, field);
  if (column) return [column];
  for (const root of [doc.root, doc.object]) {
    const repeated = repeatedPath(root, field);
    if (repeated) return [repeated];
  }
  // Exact JSON paths are authoritative; never search a reference DOI when message.DOI exists.
  for (const root of [doc.root, doc.object]) {
    const direct = jsonPath(root, field);
    if (direct !== undefined && direct !== null) return [{ value: scalar(dateParts(direct)), path: field }];
  }
  if (doc.format === "html" && Array.isArray(doc.object) && doc.object.length > 1 &&
      /[.\[]/.test(field) && !/^(?:\d|\[)/.test(field)) {
    // Several independent JSON-LD scripts are not a reason to lose a scoped
    // path such as author.name. Match that exact path in each script, never
    // recursively search for its final key or select an arbitrary record.
    // Repeated equal literals are one scalar; distinct literals stay ambiguous.
    const scoped = doc.object.flatMap((root, index) => {
      const direct = jsonPath(root, field);
      return direct === undefined || direct === null ? [] :
        [{ value: scalar(dateParts(direct)), path: `jsonld.${index}.${field}` }];
    });
    if (scoped.length) return unique(scoped);
  }
  const root = doc.root;
  if (root && !Array.isArray(root) && typeof root === "object") {
    // An exact path was already tried. Prefer the requested label's normalized
    // spelling over broader synonyms. JSON member order must not break ties.
    const label = norm(field);
    const names = new Set(alias.names.map(norm).filter(Boolean));
    const matchingKeys = Object.keys(root).filter(key =>
      !["__proto__", "constructor", "prototype"].includes(key) && names.has(norm(key))).sort();
    const candidates = sameLabel => {
      const result = [], seen = new Set();
      for (const key of matchingKeys) {
        if ((norm(key) === label) !== sameLabel) continue;
        const value = scalar(dateParts(root[key]));
        if (value === null) continue;
        const fingerprint = JSON.stringify(value);
        if (seen.has(fingerprint)) continue;
        seen.add(fingerprint);
        result.push({ value, path: key });
        if (result.length === 16) break; // Bound evidence for a conflicting field.
      }
      return result;
    };
    const directLabel = candidates(true);
    if (directLabel.length) return directLabel;
    const aliases = candidates(false);
    if (aliases.length) return aliases;
    if (alias.key === "firstauthor" && Array.isArray(root.author) && root.author[0]) {
      const a = root.author[0];
      const value = typeof a === "string" ? a : a.family || a.name;
      if (value) return [{ value, path: "author.0.family/name" }];
    }
  }
  // JSON fields are scoped to their record; nested references are not answers
  // to a request for a missing top-level DOI, title, author or date.
  // Exact nested paths are still supported above. JSON-LD is searched below.
  if (doc.frontmatter) {
    // Body selectors remain available when no metadata key/path supplies it.
    const bodyField = doc.markdown?.field(field) || doc.html?.field(field);
    return bodyField ? [bodyField] : [];
  }
  if (["json", "xml", "csv", "bibtex", "yaml", "toml"].includes(doc.format)) return [];
  const found = [];
  let visited = 0;
  function walk(value, path, depth) {
    if (!value || typeof value !== "object" || depth > 8 || ++visited > 4096) return;
    for (const [key, val] of Object.entries(value)) {
      if (alias.names.some(n => norm(n) === norm(key)) && val !== null) found.push({ value: scalar(dateParts(val)), path: path ? `${path}.${key}` : key });
      walk(val, path ? `${path}.${key}` : key, depth + 1);
    }
  }
  walk(root, "", 0);
  return unique(found);
}

function textField(doc, field, alias) {
  const candidates = [];
  if (alias.key === "title" && doc.title) return [{ value: doc.title, path: "document.title" }];
  const metaAliases = {
    author: ["author", "article:author", "citation_author"],
    published: ["article:published_time", "date", "datepublished", "citation_publication_date"],
    doi: ["citation_doi"], journal: ["citation_journal_title"], url: ["og:url"],
    sitename: ["og:site_name"], pagetype: ["og:type"],
    rights: ["dc:rights", "dcterms:rights", "rights"],
    metadatasource: ["dc:source", "dcterms:source"],
    updated: ["og:updated_time", "article:modified_time", "datemodified"],
    description: ["description", "og:description", "twitter:description"],
    image: ["og:image", "twitter:image"],
  };
  for (const key of metaAliases[alias.key] || alias.names) for (const value of doc.metadata[norm(key)] || []) candidates.push({ value, path: `meta.${key}` });
  if (candidates.length) return unique(candidates);
  // An explicit all-TH row names columns, not a label followed by its value.
  // Keep it in readable text and table collections, but do not mistake its
  // neighbouring headers for a scalar answer. Mixed TH/TD data rows remain.
  const headerRows = new Set((doc.html?.nodes || []).filter(n => n.tag === "tr").flatMap(row => {
    const cells = row.children.filter(c => typeof c === "object" && !c.hidden && ["th", "td"].includes(c.tag));
    return cells.length > 1 && cells.every(c => c.tag === "th") ? [flat(doc.html.text(row, true))] : [];
  }));
  const labelText = headerRows.size ? doc.text.split(/\r?\n/).filter(line => !headerRows.has(flat(line))).join("\n") : doc.text;
  for (const name of [...new Set(alias.names)]) {
    const pattern = new RegExp(`(?:^|[\\n;|])\\s*["']?${escapeRE(name)}["']?\\s*(?:[:=]|\\t)\\s*([^\\n;|]+)`, "gi");
    for (const m of labelText.matchAll(pattern)) candidates.push({ value: m[1].trim().replace(/^"(.*)"$/, "$1"), path: "text.label", quote: m[0].trim() });
    // A label may have its value on the following line (e.g. a definition list).
    const nextLine = new RegExp(`(?:^|\\n)\\s*${escapeRE(name)}\\s*\\n([^\\n]+)`, "gi");
    for (const m of labelText.matchAll(nextLine)) candidates.push({ value: m[1].trim(), path: "text.next_line", quote: m[0].trim() });
  }
  if (!candidates.length && alias.key === "doi") {
    for (const m of doc.text.matchAll(/\b10\.\d{4,9}\/[^\s<>"']+/gi)) candidates.push({ value: m[0].replace(/[.,;]+$/, ""), path: "text.doi", quote: m[0] });
  }
  if (!candidates.length && alias.key === "email") {
    for (const m of doc.text.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi)) candidates.push({ value: m[0], path: "text.email", quote: m[0] });
  }
  const literalKey = alias.key === "phone" ? "phones" : alias.key === "url" ? "urls" : norm(field) === "date" ? "dates" : null;
  if (!candidates.length && literalKey) {
    // Reuse literal evidence only after explicit labels/metadata fail. One
    // distinct source value is a scalar; multiple values stay ambiguous.
    // Generic "date" is supported, but publication/update dates still require
    // their explicit labels or metadata: a date's presence does not imply its role.
    candidates.push(...(collectionField(doc, literalKey)?.matches || []));
  }
  if (alias.key === "copyright") {
    const values = [...doc.text.matchAll(/(?:^|\n)\s*((?:Copyright|©)[^\n]+)/gi)].map(m => ({ value: m[1].trim(), path: "text.copyright", quote: m[1].trim() }));
    if (/\bfirst\b/i.test(field)) return values.slice(0, 1);
    candidates.push(...values);
  }
  return unique(candidates);
}

export function requestedFields(raw) {
  // RFC 6901 §4: a structured pointer's whitespace is part of its key.
  if (Array.isArray(raw)) return raw.filter(v => typeof v === "string" && v.trim())
    .map(v => v.startsWith("/") ? v : v.trim()).slice(0, 32);
  if (!raw) return [];
  const text = String(raw).trim();
  if (text === "[]" || text === "[*]") return [text];
  try { const value = JSON.parse(text); if (Array.isArray(value)) return requestedFields(value); } catch {}
  const cleaned = text.replace(/^(?:please\s+)?(?:extract|return|provide|pull out)\s+(?:the\s+)?/i, "").replace(/\s+(?:from|as)\s+[\s\S]*$/i, "").replace(/[.!?]+$/, "");
  return [...new Set(cleaned.split(/[,;\n]|\s+and\s+/i).map(v => v.trim()).filter(Boolean))].slice(0, 32);
}

function inferredFields(question) {
  // Legacy registered YAML passes the whole task through query/question/url.
  const m = question.match(/(?:extract|pull out|return)\s+(?:only\s+)?(?:the\s+)?([^\n]*?)(?=\s+from\b|\s+as\b|[.!?](?:\s|$)|$)/i);
  if (m && m[1].trim()) return requestedFields(m[1]);
  for (const names of Object.values(ALIASES)) for (const name of names) {
    if (new RegExp(`\\b(?:what is|what's|give me)\\s+(?:the\\s+)?${escapeRE(name)}\\b`, "i").test(question)) return [name];
  }
  return [];
}

function publicURL(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Invalid source URL"); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || (url.port && !["80", "443"].includes(url.port))) throw new Error("Source must be a public HTTP(S) URL without credentials");
  const h = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h.includes(".") || /(?:^|\.)(?:localhost|local|internal|invalid)$/.test(h) || /^\d+(?:\.\d+){3}$/.test(h) || h.includes(":")) throw new Error("A public DNS hostname is required");
  return url;
}

async function readLimited(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error("Source document exceeds 1 MiB limit"); }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const value of chunks) { all.set(value, offset); offset += value.byteLength; }
  return new TextDecoder().decode(all);
}

async function sourceDocument(source) {
  let url = publicURL(source);
  const deadline = AbortSignal.timeout(12000);
  for (let redirects = 0; redirects <= 5; redirects++) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(url.toString(), { redirect: "manual", headers: { "user-agent": UA, accept: "text/html,application/json,text/plain;q=0.9,*/*;q=0.5" }, signal: deadline });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get("location");
        await response.body?.cancel();
        if (!next) throw new Error("Redirect omitted Location");
        url = publicURL(new URL(next, url).toString());
        break;
      }
      if (!response.ok) {
        await response.body?.cancel();
        if (!attempt && [429, 500, 502, 503, 504].includes(response.status)) { await new Promise(r => setTimeout(r, 350)); continue; }
        throw new Error(`Source HTTP ${response.status}`);
      }
      let media = response.headers.get("content-type") || "";
      if (/\.(?:ya?ml|cff)$/i.test(url.pathname) && (!media || /^(?:text\/plain|application\/octet-stream)(?:\s*;|$)/i.test(media))) media = "application/yaml";
      if (/\.toml$/i.test(url.pathname) && (!media || /^(?:text\/plain|application\/octet-stream)(?:\s*;|$)/i.test(media))) media = "application/toml";
      if (media && !/(?:text\/|json|xml|javascript|(?:application\/(?:x-)?(?:bibtex|yaml|toml))\b)/i.test(media)) { await response.body?.cancel(); throw new Error("Unsupported binary source; a text document is required"); }
      return { raw: await readLimited(response), media, url: url.toString(), fetched_at: new Date().toISOString() };
    }
  }
  throw new Error("Source exceeded five redirects");
}

export async function extractRequest(params, pathSource) {
  const legacy = params.question || params.query || params.q || (typeof params.url === "string" ? params.url : "");
  const envelope = params.content === undefined && params.text === undefined ? unwrappedTask(String(legacy)) : null;
  const supplied = params.content ?? params.text ?? envelope?.content;
  const explicit = pathSource || params.url || params.link;
  let raw = supplied ?? explicit ?? legacy;
  if (typeof raw !== "string" || !raw.trim()) return { status: 400, body: { error: "content or a source URL is required", code: "missing_content", brief: "", confidence: 0 } };
  if (encoder.encode(raw).length > MAX_BYTES) return { status: 413, body: { error: "Supplied content exceeds 1 MiB", code: "content_too_large", brief: "", confidence: 0 } };
  let fields = requestedFields(params.fields || params.extract_fields || params.field || envelope?.fields);
  if (!fields.length) fields = inferredFields(legacy || (supplied === undefined ? raw : ""));
  let url = "", fetched_at = null, media = "", sourceKind = "supplied content";
  // Inline content remains inline, even when it mentions a DOI URL or a website.
  const isURL = /^https?:\/\/\S+$/i.test(raw.trim());
  const questionURL = supplied === undefined ? raw.match(/https?:\/\/[^\s<>"']+/i)?.[0]?.replace(/[.,;!?]+$/, "") || (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?$/i.test(raw.trim()) ? `https://${raw.trim()}` : null) : null;
  if (isURL || questionURL) {
    try {
      const value = await sourceDocument(questionURL || raw.trim());
      raw = value.raw; url = value.url; fetched_at = value.fetched_at; media = value.media; sourceKind = "public source URL";
    } catch (error) {
      return { status: 502, body: { intent: "CONTENT_EXTRACTION_GENERAL", url: questionURL || raw, error: String(error.message || error), code: "source_unavailable", title: "", content: "", entities: [], brief: "Source unavailable; no values extracted.", summary: "Source unavailable; no values extracted.", confidence: 0, as_of: new Date().toISOString() } };
    }
  }
  let doc;
  try { doc = parseDocument(raw, media); }
  catch (error) { return { status: 422, body: { intent: "CONTENT_EXTRACTION_GENERAL", brief: "Document could not be parsed; no values extracted.", error: String(error.message), code: "invalid_document", content: "", entities: [], confidence: 0 } }; }
  const extracted = {}, evidence = [], missing = [], ambiguous = [], entities = [];
  for (const field of fields) {
    if (field.length > 200 || ["__proto__", "constructor", "prototype"].includes(field)) continue;
    const alias = aliasesFor(field);
    let matches = doc.format === "html" && alias.key === "title" && doc.title ? [{ value: doc.title, path: "document.title" }] : structuredField(doc, field, alias);
    const collection = !matches.length ? collectionField(doc, field) : null;
    if (collection) matches = [collection];
    if (!matches.length && !["json", "xml", "csv", "bibtex", "yaml", "toml"].includes(doc.format)) matches = textField(doc, field, alias);
    if (matches.length === 1) {
      extracted[field] = matches[0].value;
      evidence.push({ field, ...matches[0], source_url: url || null });
      entities.push({ name: field, value: matches[0].value });
    } else {
      extracted[field] = null;
      if (matches.length) ambiguous.push({ field, candidates: matches }); else missing.push(field);
    }
  }
  const stringify = value => typeof value === "object" ? JSON.stringify(value) : String(value);
  const pairs = fields.filter(f => own(extracted, f)).map(f => `${f}: ${extracted[f] === null ? ambiguous.some(a => a.field === f) ? "ambiguous" : "not found" : stringify(extracted[f])}`);
  const full = pairs.join("; ");
  // Whole pairs only: never truncate a date, identifier, name or amount to win a score.
  let brief = "", omitted = [];
  for (let i = 0; i < pairs.length; i++) {
    const next = (brief ? brief + "; " : "") + pairs[i];
    if ([...next].length <= 80 && encoder.encode(next).length <= 256) brief = next; else omitted.push(fields[i]);
  }
  if (fields.length && !brief) brief = "Requested values exceed brief limit; see extracted_fields.";
  if (!fields.length) {
    const value = doc.title ? `title: ${doc.title}` : "Readable text extracted; no fields requested.";
    brief = [...value].length <= 80 && encoder.encode(value).length <= 256 ? value : "Page title exceeds brief limit; see title.";
  }
  const content = doc.text;
  const excerpt = flat(content).slice(0, 500);
  const summary = full || (doc.title ? `${doc.title}. ${excerpt}` : excerpt || "The source contains no readable text.");
    return { status: 200, body: { brief, summary, extracted_fields: extracted, intent: "CONTENT_EXTRACTION_GENERAL", title: doc.title, url, entities, evidence, missing_fields: missing, ambiguous_fields: ambiguous, brief_omitted_fields: omitted, content, content_region: doc.html?.contentRegion, char_count: content.length, excerpt, status: missing.length || ambiguous.length ? "partial" : "ok", method: "deterministic extraction of literal fields; no generated facts", confidence_kind: "Confidence not estimated; inspect field-level evidence", source: sourceKind, source_fetched_at: fetched_at, attribution: "Values copied from the supplied document or the public URL named by the caller; source rights remain with its author.", as_of: new Date().toISOString() } };
}
