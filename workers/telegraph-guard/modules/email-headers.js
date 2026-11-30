// Original bounded parser, following RFC 5322, RFC 8601 and RFC 7489.
// Pasted Authentication-Results are claims, not trusted authentication evidence.
import { emailName } from "./email-evidence.js";
import { organizationalDomain } from "./email-dmarc.js";

const marker = /(?:^|\r?\n)[ \t]*(?:From|Authentication-Results|DKIM-Signature|MAIL FROM):/i;
const results = new Set(["none", "pass", "fail", "softfail", "neutral", "temperror", "permerror", "policy"]);

export function looksLikeEmailHeaders(raw) {
  return typeof raw === "string" && marker.test(raw);
}

// Remove nested CFWS comments, retaining quoted strings and quoted-pairs.
// Invalid or excessively nested input is never partially treated as a verdict.
function withoutComments(value) {
  let out = "", depth = 0, quoted = false, escaped = false;
  for (const c of value) {
    if (escaped) { if (!depth) out += c; escaped = false; continue; }
    if (c === "\\" && (depth || quoted)) { if (!depth) out += c; escaped = true; continue; }
    if (!depth && c === '"') { quoted = !quoted; out += c; continue; }
    if (!quoted && c === "(") { if (++depth > 16) return null; if (depth === 1) out += " "; continue; }
    if (!quoted && c === ")") { if (!depth) return null; depth--; continue; }
    if (!depth) out += c;
  }
  return depth || quoted || escaped ? null : out;
}

function splitOutside(value, delimiter) {
  const parts = []; let start = 0, quoted = false, escaped = false, angle = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (escaped) { escaped = false; continue; }
    if (c === "\\" && quoted) { escaped = true; continue; }
    if (c === '"') { quoted = !quoted; continue; }
    if (!quoted && c === "<") angle++;
    if (!quoted && c === ">") { if (!angle) return null; angle--; }
    if (c === delimiter && !quoted && !angle) { parts.push(value.slice(start, i)); start = i + 1; }
  }
  if (quoted || escaped || angle) return null;
  parts.push(value.slice(start)); return parts;
}

function domainValue(raw, allowMailbox = true) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let value = raw.trim();
  if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1).replace(/\\(.)/g, "$1");
  if (value.startsWith("<") && value.endsWith(">")) value = value.slice(1, -1);
  if (value.includes("@")) {
    if (!allowMailbox) return null;
    value = value.slice(value.lastIndexOf("@") + 1);
  }
  // A property value is a domain/mailbox, never a URL or prose to mine for names.
  if (!value || /[\s\/:?#@%\\<>\[\],;]/.test(value)) return null;
  try {
    const name = emailName(value);
    return name.includes("_") || /^\d+(?:\.\d+){3}$/.test(name) ? null : name;
  } catch { return null; }
}

function fromDomain(fields) {
  if (fields.length !== 1) return null;
  const value = withoutComments(fields[0]);
  if (value === null) return null;
  const addresses = splitOutside(value, ",");
  if (!addresses || addresses.length !== 1) return null;
  let address = addresses[0].trim();
  // Only a single unambiguous mailbox. Obsolete/group syntax is left unknown.
  const angle = address.match(/^[^<>]*<([^<>]+)>[ \t]*$/);
  if (angle) address = angle[1].trim();
  if (!/^(?:[^\s@<>,;:"]+|"(?:[^"\\\r\n]|\\[^\r\n])+")@[^\s@<>,;:"]+$/.test(address)) return null;
  return domainValue(address);
}

function headerFields(raw) {
  const fields = [], errors = [];
  if (raw.length > 16000) return { fields, errors: ["Header input exceeds the 16000-character parser bound"] };
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex(line => /^[ \t]*(?:From|Authentication-Results|DKIM-Signature|MAIL FROM|Received|Return-Path):/i.test(line));
  if (start < 0) return { fields, errors: ["No message header block found"] };
  const indent = lines[start].match(/^[ \t]*/)[0];
  let inMessage = false;
  for (let i = start; i < lines.length; i++) {
    const line = indent && lines[i].startsWith(indent) ? lines[i].slice(indent.length) : lines[i];
    if (!line.trim()) { if (inMessage) break; else continue; }
    if (/^[ \t]/.test(line) && fields.length) {
      fields.at(-1).value += " " + line.trim(); continue;
    }
    const match = line.match(/^([A-Za-z0-9!#$%&'*+.^_`|~-]+|MAIL FROM):[ \t]*(.*)$/i);
    if (!match) { errors.push("Malformed header line; parsing stopped before body text"); break; }
    if (fields.length >= 128) { errors.push("Header field count exceeds parser bound"); break; }
    const name = match[1].toLowerCase();
    fields.push({ name, value: match[2] });
    if (name !== "mail from") inMessage = true;
  }
  return { fields, errors };
}

function authenticationResults(value, index) {
  const cleaned = withoutComments(value);
  const base = { header_index: index, raw: value, authserv_id: null, trusted: false, methods: [], parse_error: null };
  if (cleaned === null) return { ...base, parse_error: "Unbalanced comment or quoted string" };
  const parts = splitOutside(cleaned, ";");
  if (!parts || parts.length < 2) return { ...base, parse_error: "Missing or malformed result separator" };
  const server = parts.shift().trim().match(/^("(?:[^"\\]|\\.)*"|[^\s;"]+)(?:\s+(\d+))?$/);
  if (!server) return { ...base, parse_error: "Invalid authserv-id/version" };
  base.authserv_id = server[1].replace(/^"|"$/g, "");
  base.version = server[2] || "1";
  if (base.version !== "1") return { ...base, parse_error: "Unsupported Authentication-Results version" };
  if (parts.length === 1 && parts[0].trim().toLowerCase() === "none") return { ...base, no_authentication_performed: true };
  for (const part of parts) {
    const method = part.match(/^\s*([A-Za-z][A-Za-z0-9_-]*)\s*(?:\/\s*(\d+)\s*)?=\s*([A-Za-z][A-Za-z0-9_-]*)\b(.*)$/);
    if (!method) { base.parse_error = "Unsupported or malformed method syntax"; continue; }
    const item = { method: method[1].toLowerCase(), version: method[2] || "1", reported_result: method[3].toLowerCase(), properties: {}, parse_error: null };
    if (!results.has(item.reported_result) || item.version !== "1") item.parse_error = "Unknown result or unsupported method version";
    const tail = method[4];
    const property = /\s+(reason|[A-Za-z][A-Za-z0-9_-]*\s*\.\s*[A-Za-z][A-Za-z0-9_-]*)\s*=\s*("(?:[^"\\]|\\.)*"|[^\s;"]+)/gy;
    let consumed = 0;
    while (consumed < tail.length && tail.slice(consumed).trim()) {
      property.lastIndex = consumed;
      const match = property.exec(tail);
      if (!match) { item.parse_error = "Unsupported or malformed property syntax"; break; }
      const key = match[1].replace(/\s/g, "").toLowerCase();
      if (Object.hasOwn(item.properties, key)) item.parse_error = "Duplicate result property";
      item.properties[key] = match[2].replace(/^"|"$/g, "").replace(/\\(.)/g, "$1");
      consumed = property.lastIndex;
    }
    base.methods.push(item);
  }
  return base;
}

export function identifierComparison(author, candidate) {
  if (!author || !candidate) return { strict: null, relaxed: null };
  const a = organizationalDomain(author), b = organizationalDomain(candidate);
  return { strict: author === candidate, relaxed: author === candidate ? true : a && b ? a === b : null };
}

export function analyzeEmailHeaders(raw) {
  const { fields, errors } = headerFields(raw);
  const from = fields.filter(f => f.name === "from").map(f => f.value);
  const domain = fromDomain(from);
  if (!domain) errors.push(from.length > 1 ? "Multiple From fields: no unambiguous author domain" : "Missing or unsupported/ambiguous From mailbox");
  const authentication = fields.flatMap((f, i) => f.name === "authentication-results" ? [authenticationResults(f.value, i)] : []);
  const identifiers = [];
  const add = (method, candidate, origin, result = null, extra = {}) => {
    identifiers.push({ method, domain: candidate, origin, reported_result: result,
      identifier_match: identifierComparison(domain, candidate), authenticated_alignment: null, ...extra });
  };
  for (const auth of authentication) {
    for (const item of auth.methods) {
      if (!["spf", "dkim"].includes(item.method)) continue;
      const property = item.method === "spf" ? "smtp.mailfrom" : "header.d";
      const candidate = !auth.parse_error && !item.parse_error ? domainValue(item.properties[property], item.method === "spf") : null;
      add(item.method, candidate, "Authentication-Results." + property, item.reported_result,
        { authserv_id: auth.authserv_id, header_index: auth.header_index, properties: item.properties,
          parse_error: auth.parse_error || item.parse_error,
          note: item.method === "dkim" && !candidate ? "header.i is not the DMARC DKIM d= identifier; no d= association inferred" :
            item.method === "spf" && !candidate ? "No usable smtp.mailfrom domain; smtp.helo alone is not substituted" : "Claimed result; trust provenance not established" });
    }
  }
  for (const field of fields) {
    if (field.name === "mail from" || field.name === "return-path") {
      const candidate = domainValue(field.value);
      add("spf", candidate, field.name === "mail from" ? "supplied SMTP MAIL FROM" : "Return-Path",
          null, { note: "Envelope identifier only; no SPF check reported or performed" });
    }
    if (field.name === "dkim-signature") {
      const cleaned = withoutComments(field.value);
      const tags = cleaned === null ? [] : cleaned.split(";").filter(v => /^\s*d\s*=/.test(v));
      const candidate = tags.length === 1 ? domainValue(tags[0].replace(/^\s*d\s*=\s*/, ""), false) : null;
      add("dkim", candidate, "DKIM-Signature.d", null, { note: "Signature identifier only; signature syntax/body/cryptography not verified" });
    }
  }
  const reported = authentication.flatMap(a => a.methods.map(m => `${m.method}=${m.reported_result}${a.authserv_id ? ` at ${a.authserv_id}` : ""}${a.parse_error || m.parse_error ? " (parse uncertainty)" : ""}`));
  const comparisons = identifiers.filter(i => i.domain).map(i => `${i.method} ${i.domain}: strict=${i.identifier_match.strict}, relaxed=${i.identifier_match.relaxed}`);
  const summary = `Message-header analysis: From domain ${domain || "unknown"}. ` +
    (reported.length ? `Supplied Authentication-Results report ${reported.join("; ")}. ` : "No usable authentication result reported. ") +
    (comparisons.length ? `Identifier comparison only: ${comparisons.join("; ")}. ` : "Sender-domain alignment cannot be established from the supplied identifiers. ") +
    "Message authenticity and DMARC verdict remain unknown: pasted header provenance is unverified; no SPF authorization or DKIM signature was checked. " +
    (errors.length ? `Input uncertainty: ${errors.join("; ")}. ` : "") +
    "Passing authentication is not a message-safety verdict (RFC 8601); strict/relaxed comparisons follow RFC 7489, not an observed domain policy.";
  return { intent: "EMAIL_SECURITY_GENERAL", mode: "message_headers", domain, from_domain: domain,
    summary, lookup_ok: null, Status: null, posture: null, message_authenticated: null, dmarc_verdict: null,
    authentication_results: authentication, sender_domain_identifiers: identifiers,
    header_provenance: "caller_supplied_unverified", trusted_authentication_results: false,
    dkim_signature_verified: false, spf_authorization_checked: false, errors,
    alignment_scope: "Identifier matches under both modes only, using PSL ICANN+PRIVATE; header.i never substitutes for header.d; pass/trust/policy cannot be inferred from identifier equality",
    confidence: 0, confidence_basis: "Message authenticity is unknown; parsed header values are unverified claims",
    source: "Supplied message headers; deterministic RFC-based parsing, no live DNS query",
    attribution: "Interpretation: RFC 5322, RFC 8601 sections 2 and 7, RFC 7489 sections 3.1 and 4",
    as_of: new Date().toISOString(), as_of_basis: "Time of parsing, not a message delivery or authentication time",
    cache_ttl_seconds: 0 };
}
