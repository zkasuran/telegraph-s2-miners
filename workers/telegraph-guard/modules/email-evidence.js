// DNS observations and deterministic RFC-based interpretation; no generated facts.
import { mtaPolicy } from "./email-policy.js";
import { discoverDmarc } from "./email-dmarc.js";
const UA = "telegraph-guardwire-email/2.0 (+https://github.com/zkasuran/telegraph-catalog-miners)";
const RESOLVERS = [
  ["Cloudflare 1.1.1.1", "https://cloudflare-dns.com/dns-query"],
  ["Google Public DNS", "https://dns.google/resolve"],
];
const TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, NAPTR: 35, DNAME: 39, DS: 43, RRSIG: 46, NSEC: 47, DNSKEY: 48, TLSA: 52, SMIMEA: 53, CDS: 59, CDNSKEY: 60, OPENPGPKEY: 61, SVCB: 64, HTTPS: 65, ANY: 255, CAA: 257 };
const RCODES = { 0: "NOERROR", 1: "FORMERR", 2: "SERVFAIL", 3: "NXDOMAIN", 4: "NOTIMP", 5: "REFUSED" };
const pause = () => new Promise(resolve => setTimeout(resolve, 30));

export function emailName(raw) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 16000) throw new Error("Supply a DNS name, email address, or URL containing a domain.");
  let value = raw.trim().replace(/^<([^<>]+)>$/, "$1");
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    value = url.hostname;
  } else if (value.includes("@") && !/\s/.test(value)) {
    value = value.slice(value.lastIndexOf("@") + 1);
  } else if (/\s/.test(value)) {
    // Consume complete references in their original order. A dotted local part
    // is mailbox syntax (RFC 5322 3.4.1), not a domain to query. URL userinfo
    // likewise must not be mistaken for the destination hostname.
    const local = /(?:[\p{L}\p{N}\p{M}!#$%&'*+\/=?^_`{|}~-]+(?:\.[\p{L}\p{N}\p{M}!#$%&'*+\/=?^_`{|}~-]+)*|"(?:[^"\\\r\n]|\\[^\r\n])*")/.source;
    const dns = /[_\p{L}\p{N}\p{M}-]+(?:[.\u3002\uFF0E\uFF61][_\p{L}\p{N}\p{M}-]+)+\.?/.source;
    const match = value.match(new RegExp(`https?:\\/\\/[^\\s<>"']+|(?:${local}@)?${dns}`, "iu"));
    if (!match) throw new Error("No DNS name was supplied; no substitute domain was queried.");
    const token = match[0];
    if (value[match.index + token.length] === "@") throw new Error("Incomplete email address; no substitute domain was queried.");
    value = /^https?:\/\//i.test(token) ? new URL(token.replace(/[),;.!?]+$/, "")).hostname :
      token.includes("@") ? token.slice(token.lastIndexOf("@") + 1) : token;
  }
  value = value.replace(/:\d+$/, "").replace(/\.$/, "").toLowerCase();
  if (/[^\x00-\x7F]/.test(value)) {
    // Fixed scheme, domain-only input. Do not interpret delimiters as a path,
    // credentials or percent escapes while converting a bare U-label to ASCII.
    if (/[\/:?#@%\\]/.test(value) || value.split(/[.\u3002\uFF0E\uFF61]/).some(label => /^-|-$/.test(label))) {
      throw new Error("Invalid internationalized DNS name.");
    }
    try { value = new URL(`https://${value}`).hostname.replace(/\.$/, ""); }
    catch { throw new Error("Invalid internationalized DNS name."); }
  }
  // DNS service labels may contain underscores (RFC 1035 names are not hostnames).
  if (value.length > 253 || !value.split(".").every(s => s.length > 0 && s.length <= 63 && /^[_a-z0-9](?:[_a-z0-9-]*[_a-z0-9])?$/.test(s))) {
    throw new Error("Invalid DNS name; IDNA-encoded labels must be 1–63 ASCII characters and the encoded name at most 253 characters.");
  }
  return value;
}

export function emailType(raw) {
  const type = String(raw ?? "").trim().toUpperCase();
  if (TYPES[type]) return { name: type, number: TYPES[type] };
  const numeric = type.replace(/^TYPE/, "");
  if (/^\d+$/.test(numeric) && Number(numeric) >= 1 && Number(numeric) <= 65535) {
    const number = Number(numeric);
    return { name: Object.keys(TYPES).find(k => TYPES[k] === number) || `TYPE${number}`, number };
  }
  throw new Error("Supply a DNS record type (e.g. MX or TXT), or a numeric type from 1 to 65535.");
}

export function txtValue(text) {
  const value = String(text);
  if (!value.startsWith('"')) return value;
  // Concatenate DNS character-strings; retain literal periods, decode DNS escapes.
  const chunks = [];
  const pattern = /"((?:\\(?:\d{3}|.)|[^"\\])*)"/g;
  let consumed = 0;
  for (const match of value.matchAll(pattern)) {
    if (value.slice(consumed, match.index).trim()) return value;
    chunks.push(match[1].replace(/\\(\d{3}|.)/g, (_, s) => /^\d{3}$/.test(s) ? String.fromCharCode(Number(s)) : s));
    consumed = match.index + match[0].length;
  }
  return chunks.length && !value.slice(consumed).trim() ? chunks.join("") : value;
}

function recordValues(data, number) {
  return (data.Answer || []).filter(a => a.type === number).map(a => number === 16 ? txtValue(a.data) : a.data);
}

function cacheSeconds(data) {
  const answer = data.Answer || [];
  const ttl = answer.length ? answer.map(a => a.TTL) : (data.Authority || []).filter(a => a.type === 6).map(a => {
    const minimum = Number(String(a.data).trim().split(/\s+/).at(-1));
    return Math.min(a.TTL, minimum);
  });
  return ttl.length && ttl.every(n => Number.isFinite(n) && n >= 0) ? Math.floor(Math.min(10, ...ttl)) : 0;
}

async function fetchEmailLookup(name, type, fetcher = fetch) {
  const evidence = [];
  for (const [resolver, base] of RESOLVERS) {
    if (evidence.length) await pause();
    const url = `${base}?name=${encodeURIComponent(name)}&type=${type.number}&do=true`;
    const as_of = new Date().toISOString();
    try {
      const response = await fetcher(url, { headers: { accept: "application/dns-json", "user-agent": UA }, signal: AbortSignal.timeout(2500) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Number.isInteger(data.Status) || data.Status < 0 || data.Status > 15 || data.TC === true ||
          !Array.isArray(data.Question) || !data.Question.some(q => q.name.toLowerCase().replace(/\.$/, "") === name && q.type === type.number) ||
          (data.Answer !== undefined && (!Array.isArray(data.Answer) || !data.Answer.every(a => Number.isInteger(a.type) && typeof a.data === "string")))) {
        throw new Error("Invalid, mismatched, or truncated DNS response");
      }
      evidence.push({ resolver, source_url: url, as_of, status: data.Status, data });
    } catch (error) {
      evidence.push({ resolver, source_url: url, as_of, error: String(error).slice(0, 160) });
    }
  }
  const usable = evidence.filter(e => e.data);
  const reference = usable.find(e => e.status !== 2 && e.status !== 5) || usable[0];
  const conflict = usable.length === 2 && usable[0].status !== usable[1].status;
  // A resolver SERVFAIL/REFUSED is an unsuccessful lookup, not proof of no records.
  const status = reference?.status ?? null;
  const data = reference?.data;
  const records = data ? recordValues(data, type.number) : [];
  const lookup_ok = conflict || status === null ? null : status === 0;
  const dns_status = status === null ? "UNKNOWN" : RCODES[status] || `RCODE${status}`;
  const cross_check = conflict ? "status_disagreement" : usable.length === 2 ? "status_agrees" : usable.length === 1 ? "one_resolver_unavailable" : "unavailable";
  const summary = conflict ? `The two resolvers disagree on the DNS status for ${name} ${type.name}; lookup success is unknown.` :
    status === null ? `The DNS ${type.name} lookup for ${name} could not be observed; record absence is unknown.` :
    `DNS ${type.name} lookup for ${name}: ${dns_status} (Status ${status}), lookup_ok=${lookup_ok}. ` +
    (status === 3 ? "The queried name does not exist (NXDOMAIN)." : status !== 0 ? "The resolver returned an error; this is not a claim that records are absent." :
      records.length ? `${records.length} ${type.name} record(s): ${records.join(" | ")}` : "No records of the requested type were returned (NODATA); NOERROR is still a successful DNS lookup.");
  return {
    intent: "EMAIL_SECURITY_GENERAL", domain: name, name, record_type: type.name,
    lookup_ok, Status: status, dns_status, summary, record_count: records.length, records,
    answer: data?.Answer || [], authority: data?.Authority || [],
    dnssec_authenticated: data ? data.AD === true : null, cross_check,
    records_agree: usable.length === 2 ? JSON.stringify(recordValues(usable[0].data, type.number).sort()) === JSON.stringify(recordValues(usable[1].data, type.number).sort()) : null,
    evidence, confidence: lookup_ok === null ? 0 : usable.length === 2 ? 0.99 : 0.9,
    confidence_basis: "Legacy resolver-availability indicator, not a calibrated security probability",
    as_of: reference?.as_of || new Date().toISOString(),
    source: "Live DNS-over-HTTPS observations from Cloudflare and Google; published zone records, not a threat verdict",
    attribution: "DNS protocol observations; interpretations follow RFC 1035 and RFC 2308.",
    cache_ttl_seconds: !conflict && usable.length === 2 ? Math.min(...usable.map(e => cacheSeconds(e.data))) : 0,
  };
}

// Bounded per-isolate cache. Never extend a source's observed lifetime on a hit.
const caches = new WeakMap();
export async function emailLookup(name, type, fetcher = fetch, now = Date.now, spaceMiss = false) {
  let cache = caches.get(fetcher);
  if (!cache) { cache = new Map(); caches.set(fetcher, cache); }
  const key = `${name}:${type.number}`, start = now(), hit = cache.get(key);
  if (hit && hit.expires > start) return { ...structuredClone(hit.result), cache_ttl_seconds: Math.floor((hit.expires - start) / 1000), cache_hit: true };
  cache.delete(key);
  // Cached reads make no public request, so need no inter-request sleep.
  if (spaceMiss) await pause();
  const result = await fetchEmailLookup(name, type, fetcher);
  // Bound from the start of the entire request, before the first DNS observation.
  const expires = start + result.cache_ttl_seconds * 1000;
  const remaining = Math.max(0, Math.floor((expires - now()) / 1000));
  if (remaining > 0 && result.records_agree === true && result.lookup_ok !== null) {
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(key, { result: structuredClone(result), expires });
  }
  return { ...result, cache_ttl_seconds: remaining, cache_hit: false };
}

function spfPolicy(record) {
  const match = record?.split(/\s+/).find(t => /^[+~?\-]?all$/i.test(t));
  return match ? { "-": "hard fail (-all)", "~": "soft fail (~all)", "?": "neutral (?all)", "+": "pass (+all)" }[match.length === 3 ? "+" : match[0]] : null;
}

export async function emailPosture(domain, fetcher = fetch) {
  const observations = [];
  const get = async (name, type) => {
    const observation = await emailLookup(name, emailType(type), fetcher, Date.now, observations.length > 0);
    observations.push(observation);
    return observation;
  };
  const txt = await get(domain, "TXT");
  const reliable = observation => observation.lookup_ok !== null && [0, 3].includes(observation.Status) && observation.records_agree !== false;
  const spfRecords = reliable(txt) ? txt.records.filter(v => /^v=spf1(?:\s|$)/i.test(v)) : [];
  const spfRecord = spfRecords.length === 1 ? spfRecords[0] : null;
  let terminal = spfRecord;
  let spf_policy = spfPolicy(terminal);
  const redirects = [];
  const visited = new Set([domain]);
  // Bounded redirect interpretation; this is not a complete SPF evaluation for a sending IP.
  while (terminal && !spf_policy && redirects.length < 5) {
    const redirect = terminal.match(/(?:^|\s)redirect=([^\s]+)/i)?.[1];
    if (!redirect || /%/.test(redirect)) break;
    let name;
    try { name = emailName(redirect); } catch { break; }
    if (visited.has(name)) break;
    visited.add(name);
    const observation = await get(name, "TXT");
    const records = reliable(observation) ? observation.records.filter(v => /^v=spf1(?:\s|$)/i.test(v)) : [];
    redirects.push({ domain: name, records, dns_status: observation.dns_status });
    terminal = records.length === 1 ? records[0] : null;
    spf_policy = spfPolicy(terminal);
  }
  const dmarcDiscovery = await discoverDmarc(domain, get);
  const dmarcRecord = dmarcDiscovery.record;
  const policy = dmarcDiscovery.policy, pct = dmarcDiscovery.pct;
  const dmarcValid = dmarcDiscovery.valid;
  const mx = await get(domain, "MX");
  const nullMx = reliable(mx) ? mx.records.length === 1 && /^0\s+\.$/.test(mx.records[0]) : null;
  const mta = await get(`_mta-sts.${domain}`, "TXT");
  const rpt = await get(`_smtp._tls.${domain}`, "TXT");
  const selectors = [];
  const dkimEvidence = [];
  for (const selector of ["google", "default", "selector1", "selector2", "k1"]) {
    const observation = await get(`${selector}._domainkey.${domain}`, "TXT");
    const candidates = observation.records.filter(v => /(?:^|;)\s*p=/.test(v));
    const publishedKey = !reliable(observation) ? null : observation.lookup_ok === true && candidates.length === 1 && /(?:^|;)\s*p=\s*[A-Za-z0-9+/]/.test(candidates[0]);
    if (publishedKey) selectors.push(selector);
    dkimEvidence.push({ selector, published_key: publishedKey, records: candidates, lookup_ok: observation.lookup_ok });
  }
  const missing = observations.filter(o => !reliable(o)).map(o => o.name);
  const exists = txt.Status === 0;
  const spf = reliable(txt) ? spfRecords.length === 1 : null;
  const dmarcPresent = dmarcDiscovery.status === "dns_unknown" ? null : !!dmarcRecord;
  const enforcing = dmarcDiscovery.status === "dns_unknown" ? null : dmarcValid && policy !== "none" && pct > 0;
  const terminalRestricts = ["hard fail (-all)", "soft fail (~all)"].includes(spf_policy);
  const coreMissing = !reliable(txt) || dmarcDiscovery.status === "dns_unknown" || redirects.some(r => !["NOERROR", "NXDOMAIN"].includes(r.dns_status));
  const posture = coreMissing ? null : !spfRecord && !dmarcRecord ? "none" :
    spfRecord && enforcing && pct === 100 && terminalRestricts ? "strong" :
    spfRecord && enforcing ? "moderate" : "weak";
  const mtaPublished = reliable(mta) ? mta.records.some(v => /^v=STSv1(?:;|\s|$)/.test(v)) : null;
  const rptPublished = reliable(rpt) ? rpt.records.some(v => /^v=TLSRPTv1(?:;|\s|$)/.test(v)) : null;
  const transport = await mtaPolicy(domain, mta, mx, fetcher);
  const issues = [];
  if (policy === "none") issues.push("Effective DMARC none requests no quarantine or rejection of authentication failures; reporting does not enforce a disposition.");
  if (["multiple_records", "invalid_record", "reporting_only"].includes(dmarcDiscovery.status)) issues.push(`DMARC discovery: ${dmarcDiscovery.status}; ${dmarcDiscovery.error || "multiple policy records cannot be applied"}.`);
  issues.push(...(dmarcDiscovery.warnings || []));
  if (dmarcValid && pct < 100) issues.push(`DMARC policy is requested for pct=${pct}, not all failing messages.`);
  if (spf_policy === "neutral (?all)") issues.push("SPF ?all makes no authorization assertion for senders reaching it; it is not a fail policy.");
  if (spf_policy === "pass (+all)") issues.push("SPF +all passes every sender reaching it.");
  if (missing.length) issues.push(`Uncertain DNS observations: ${missing.join(", ")}; other observed records remain usable.`);
  if (transport.mode === "testing") issues.push("MTA-STS testing mode permits delivery despite policy validation failures.");
  if (transport.mx_matches === false) issues.push("At least one observed MX hostname does not match the published MTA-STS patterns.");
  const mtaSummary = transport.policy_valid === true ?
    `MTA-STS HTTPS policy mode=${transport.mode}, max_age=${transport.max_age}s, observed MX-name match=${transport.mx_matches}; SMTP STARTTLS was not tested. ` :
    `MTA-STS DNS advertisement ${mtaPublished}; HTTPS policy status ${transport.status}. `;
  const details = `Email-authentication DNS posture for ${domain}: ${posture || "unknown"}. ` +
    (issues.length ? issues.join(" ") + " " : "") +
    (txt.Status === 3 ? "The domain does not exist (NXDOMAIN). " : !exists ? "The domain's DNS status could not establish its existence. " : "") +
    (spf === null ? "SPF observation unavailable. " : spfRecords.length > 1 ? "Multiple SPF records: invalid SPF configuration. " :
      spfRecord ? `SPF: ${spfRecord}; terminal all mechanism ${spf_policy || "not determined"}${redirects.length ? ` through redirect ${redirects.map(r => r.domain).join(" -> ")}` : ""}. ` : "No SPF record observed. ") +
    (dmarcPresent === null ? "DMARC observation unavailable. " : dmarcRecord ? `DMARC at _dmarc.${dmarcDiscovery.policy_domain}: ${dmarcRecord}; ${dmarcDiscovery.usable ? `effective ${dmarcDiscovery.applied_tag}=${policy}, pct=${pct}${dmarcDiscovery.inherited ? " inherited from organizational domain" : ""}` : "invalid or missing policy"}. ` : `No usable DMARC record found (${dmarcDiscovery.status}); organizational domain ${dmarcDiscovery.organizational_domain || "unavailable"}. `) +
    (nullMx ? "Null MX (0 .): this domain explicitly does not accept email. " : `${mx.records.length} MX record(s) observed. `) +
    `DKIM keys observed at ${selectors.length ? selectors.join(", ") : "none of the bounded selectors"}; absence here does not prove DKIM is unused, and no message signature was verified. ` +
    mtaSummary + `TLS-RPT advertisement ${rptPublished}. ` +
    `DNSSEC AD for the domain TXT lookup: ${txt.dnssec_authenticated}; a false AD flag does not by itself prove DNSSEC is disabled.`;
  // Lead with the complete assessment, not long SPF includes or public keys.
  const summary = `Email DNS configuration for ${domain}: ${posture || "unknown"} (configuration heuristic, not a message verdict). ` +
    (spf === null ? "SPF unknown. " : spfRecord ? `SPF published; terminal ${spf_policy || "undetermined"}${redirects.length ? " via redirect" : ""}. ` : spfRecords.length > 1 ? "Multiple SPF records (invalid). " : "No SPF record observed. ") +
    (dmarcDiscovery.usable ? `DMARC ${dmarcDiscovery.inherited ? `inherited from ${dmarcDiscovery.policy_domain}: ` : ""}${dmarcDiscovery.applied_tag}=${policy}, pct=${pct}${policy === "none" ? " (no requested enforcement)" : ""}. ` : `DMARC ${dmarcDiscovery.status}. `) +
    (nullMx ? "Null MX: explicitly accepts no email. " : reliable(mx) ? `${mx.records.length} MX records. ` : "MX unknown. ") +
    `DKIM keys: ${selectors.join(", ") || "none observed in five selectors"}; other selectors may exist, no signature verified. ` +
    (transport.policy_valid ? `MTA-STS HTTPS ${transport.mode}, MX-name match=${transport.mx_matches}; SMTP untested. ` : `MTA-STS ${transport.status}; SMTP untested. `) +
    `TLS-RPT advertisement=${rptPublished}; DNSSEC AD=${txt.dnssec_authenticated} (false does not establish unsigned DNS). ` +
    (spf_policy === "neutral (?all)" ? "SPF ?all is neutral, not a fail policy. " : spf_policy === "pass (+all)" ? "SPF +all passes every sender reaching it. " : "") +
    (missing.length ? `${missing.length} uncertain DNS observations; see incomplete_lookups. ` : "") +
    "Sources: timestamped Cloudflare and Google DNS observations; HTTPS policy where available.";
  return {
    intent: "EMAIL_SECURITY_GENERAL", domain, posture, lookup_ok: txt.lookup_ok, Status: txt.Status, summary, issues,
    posture_basis: "Configuration heuristic over observed SPF and direct or organizational-domain DMARC: strong requires a fail/softfail terminal plus full DMARC quarantine/reject; moderate requires SPF and some DMARC enforcement; weak otherwise; none if neither is observed. No message-authentication or safety verdict.",
    spf, spf_record: spfRecord, spf_policy, spf_records: spfRecords, spf_redirects: redirects,
    spf_scope: "Published record and bounded literal redirect chain only; includes, macros, sender IP authorization, and the SPF DNS-lookup limit were not evaluated",
    dmarc: dmarcDiscovery.direct_present, dmarc_record: dmarcDiscovery.direct_record, dmarc_policy: policy, dmarc_valid: dmarcValid,
    dmarc_effective: dmarcDiscovery.status === "dns_unknown" ? null : dmarcDiscovery.usable,
    dmarc_effective_record: dmarcRecord, dmarc_policy_domain: dmarcDiscovery.policy_domain, dmarc_inherited: dmarcDiscovery.inherited,
    dmarc_pct: dmarcRecord ? pct : null, dmarc_enforcing: enforcing, dmarc_subdomain_policy: dmarcDiscovery.subdomain_policy,
    dmarc_discovery: dmarcDiscovery,
    mx: reliable(mx) ? mx.records.length > 0 && !nullMx : null, mx_count: mx.records.length,
    mx_records: mx.records, null_mx: nullMx, mta_sts: mtaPublished, mta_sts_policy_verified: transport.policy_valid === true,
    mta_sts_policy: transport,
    tls_rpt: rptPublished, dnssec: txt.dnssec_authenticated, dkim_selectors_found: selectors,
    dkim_evidence: dkimEvidence, incomplete_lookups: missing,
    confidence: coreMissing ? 0 : 0.95, confidence_basis: "Legacy SPF/DMARC DNS-availability indicator, not a calibrated security probability; auxiliary lookup gaps are reported separately", source: txt.source,
    attribution: "Live published DNS records. Interpretation: RFC 1035, 2308, 7208, 7489, 6376, 7505, 8461.",
    as_of: txt.as_of, details, observations, cache_ttl_seconds: 0,
  };
}
