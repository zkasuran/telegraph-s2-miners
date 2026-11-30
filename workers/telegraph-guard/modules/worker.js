import { looksLikeEmailHeaders, analyzeEmailHeaders } from "./email-headers.js";
import { emailName, emailType, emailLookup, emailPosture } from "./email-evidence.js";
import { requestedEmailType } from "./email-request.js";
import { extractReputationIp, evidenceIpReputation } from "./ip-reputation.js";
import { parseSafetyUrl, evidenceUrlSafety, formatUrlSafety } from "./url-safety.js";
import { evidenceUptime } from "./uptime.js";
import { evidenceApiHealth } from "./api-health.js";
import { parseFileHash, hashAssessment } from "./hash-evidence.js";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var UA = "telegraph-guardwire-miner/1.0 (+https://github.com/zkasuran/telegraph-guardwire-miner; zkasuran@gmail.com)";
var CREDIT_GUARD = "DNS records resolved over DNS-over-HTTPS from Cloudflare (1.1.1.1) and Google (dns.google). Reachability, status and latency from a live request to the address the caller named.";
var CREDIT_EMAIL = "Email-authentication records (SPF, DMARC, MX, MTA-STS, TLS-RPT, DNSSEC) read over DNS-over-HTTPS from Cloudflare (1.1.1.1) and Google (dns.google).";
var CREDIT_SPAMHAUS = "IP reputation checked against the Spamhaus DROP and ASN-DROP lists, (c) The Spamhaus Project, free to use including commercially with attribution. Network context from Team Cymru IP-to-ASN over DNS and from reverse DNS.";
var CREDIT_PORTS = "Open-port verdicts from a live TCP connect check this worker makes to the host the caller named. No third-party scan database is read.";
var CREDIT_MALWARE = "Signals read live from DNS, a direct request to the indicator and the Spamhaus DROP lists (The Spamhaus Project). The verdict is formed by a MiniMax model over those signals and is labelled as model-assisted.";
var COMMON_PORTS = [
  { port: 21, service: "FTP" },
  { port: 22, service: "SSH" },
  { port: 53, service: "DNS" },
  { port: 80, service: "HTTP" },
  { port: 110, service: "POP3" },
  { port: 143, service: "IMAP" },
  { port: 443, service: "HTTPS" },
  { port: 445, service: "SMB" },
  { port: 3306, service: "MySQL" },
  { port: 3389, service: "RDP" },
  { port: 5432, service: "PostgreSQL" },
  { port: 6379, service: "Redis" },
  { port: 8080, service: "HTTP-alt" },
  { port: 8443, service: "HTTPS-alt" }
];
var PORT_TIMEOUT_MS = 1500;
var MINIMAX_BASE = "https://api.minimax.io/v1/chat/completions";
var MINIMAX_MODEL_DEFAULT = "MiniMax-M2.5-highspeed";
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(domain|host|hostname|name|fqdn|ip|url|link|site|target|endpoint|query|q))$/i;
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var EDGE_TLS_FAIL = /* @__PURE__ */ new Set([525, 526]);
var EDGE_UNREACHABLE = /* @__PURE__ */ new Set([521, 522, 523, 530]);
async function fetchJson(url, timeoutMs = 6e3, headers = {}) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
function extractDomain(raw) {
  if (!raw) return "example.com";
  const s = String(raw).trim();
  if (TEMPLATE.test(s)) return "example.com";
  const u = s.match(/https?:\/\/([^\/\s?#]+)/i);
  if (u) return u[1].replace(/:\d+$/, "").toLowerCase();
  const m = s.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)\b/i);
  if (m) return m[1].replace(/:\d+$/, "").toLowerCase();
  return "example.com";
}
__name(extractDomain, "extractDomain");
function extractUrl(raw, fallback = "https://example.com") {
  if (!raw) return fallback;
  const s = String(raw).trim();
  if (TEMPLATE.test(s)) return fallback;
  const full = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (full) return full[0];
  const half = s.match(/^(https?):\/([^\/].*)$/i);
  if (half) return `${half[1]}://${half[2]}`;
  const host = s.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)(\/[^\s]*)?/i);
  if (host) return `https://${host[1]}${host[2] || ""}`;
  return fallback;
}
__name(extractUrl, "extractUrl");
var CF_DOH = "https://cloudflare-dns.com/dns-query";
var G_DOH = "https://dns.google/resolve";
var RR_TYPES = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, CAA: 257 };
var RR_NAMES = Object.fromEntries(Object.entries(RR_TYPES).map(([k, v]) => [v, k]));
var DNS_RCODE = { 0: "NOERROR", 1: "FORMERR", 2: "SERVFAIL", 3: "NXDOMAIN", 5: "REFUSED" };
async function dohOnce(url, name, type, headers) {
  const d = await fetchJson(`${url}?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, 6e3, headers);
  return d;
}
__name(dohOnce, "dohOnce");
async function dohResolve(name, type, validate) {
  try {
    const d = await dohOnce(CF_DOH, name, type, { accept: "application/dns-json" });
    validate?.(d);
    return { data: d, resolver: "Cloudflare 1.1.1.1" };
  } catch (err) {
    const d = await dohOnce(G_DOH, name, type, { accept: "application/dns-json" });
    validate?.(d);
    return { data: d, resolver: "Google dns.google" };
  }
}
__name(dohResolve, "dohResolve");
var tidy = /* @__PURE__ */ __name((s) => String(s).replace(/^"|"$/g, "").replace(/\.$/, ""), "tidy");
function fmtMx(v) {
  const m = String(v).trim().match(/^(\d+)\s+(.+)$/);
  return m ? { priority: Number(m[1]), host: tidy(m[2]) } : { priority: null, host: tidy(v) };
}
__name(fmtMx, "fmtMx");
function validateDnsReply(data, name, wantNum) {
  const status = data?.Status;
  const answers = data?.Answer ?? [];
  // The Google and Cloudflare DoH JSON envelopes echo the queried owner and type.
  // Do not treat failed, truncated or mismatched lookups as observed absence.
  const question = Array.isArray(data?.Question) && data.Question.length === 1 && data.Question[0];
  if ((status !== 0 && status !== 3) || data.TC === true ||
      typeof question?.name !== "string" || question.name.toLowerCase().replace(/\.$/, "") !== name || question.type !== wantNum ||
      !Array.isArray(answers) || answers.length > 512 ||
      !answers.every(a => Number.isInteger(a?.type) && typeof a.data === "string")) {
    throw new Error(`No complete matching DNS reply (${DNS_RCODE[status] || "unknown status"})`);
  }
  if (status === 3 && answers.some(a => a.type === wantNum)) throw new Error("NXDOMAIN with a conflicting answer for the requested type");
}
async function dnsLookup(name, type) {
  const wantNum = RR_TYPES[type];
  // Only /dns opts into protocol-level validation before fallback. Valid
  // positive, NXDOMAIN and NOERROR/NODATA observations are all terminal.
  const { data, resolver } = await dohResolve(name, type, reply => validateDnsReply(reply, name, wantNum));
  const status = data.Status;
  const answers = data.Answer ?? [];
  const matched = answers.filter((a) => a.type === wantNum).map((a) => a.data);
  const cnames = answers.filter((a) => a.type === RR_TYPES.CNAME).map((a) => tidy(a.data));
  const rcode = DNS_RCODE[status] || (status === null ? "unknown" : `rcode ${status}`);
  const values = type === "MX" ? matched.map(fmtMx) : matched.map((v) => type === "TXT" ? tidy(v) : tidy(v));
  const count = matched.length;
  let summary;
  if (status === 3 && cnames.length && type !== "CNAME") {
    summary = `The ${type} lookup for ${name} followed a CNAME and ended in NXDOMAIN without a ${type} record.`;
  } else if (status === 3) {
    summary = `The name ${name} does not exist in DNS (NXDOMAIN), so it has no ${type} records or records of any other type.`;
  } else if (count === 0 && cnames.length) {
    summary = `The name ${name} has no ${type} record directly. It is a CNAME alias pointing to ${cnames.join(" then ")}, so a ${type} lookup follows that alias.`;
  } else if (count === 0) {
    summary = `The ${type} lookup for ${name} returned no ${type} records (${rcode}).`;
  } else if (type === "MX") {
    const parts = values.map((v) => `${v.host}${v.priority != null ? ` (priority ${v.priority})` : ""}`);
    summary = `The name ${name} has ${count} MX record${count === 1 ? "" : "s"}: ${listWords(parts)}.`;
  } else if (type === "TXT") {
    const shown = values.map((v) => `"${v}"`);
    summary = `The name ${name} has ${count} TXT record${count === 1 ? "" : "s"}: ${listWords(shown)}.`;
  } else {
    summary = `The name ${name} has ${count} ${type} record${count === 1 ? "" : "s"}: ${listWords(values)}.`;
  }
  return {
    intent: "DNS_RECORD_LOOKUP",
    status: "observed",
    name,
    record_type: type,
    has_record: count > 0,
    record_count: count,
    records: values,
    cname_chain: cnames,
    dns_status: rcode,
    resolver,
    summary,
    confidence: status === 3 ? 0.95 : count ? 0.97 : 0.9,
    source: "DNS-over-HTTPS from Cloudflare 1.1.1.1 and Google dns.google",
    attribution: CREDIT_GUARD,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(dnsLookup, "dnsLookup");
function listWords(arr) {
  const a = arr.map(String);
  if (a.length <= 1) return a[0] || "";
  if (a.length === 2) return `${a[0]} and ${a[1]}`;
  return `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
}
__name(listWords, "listWords");
async function probe(rawUrl) {
  let target;
  try {
    target = new URL(rawUrl);
  } catch (err) {
    throw new Error("not a valid URL");
  }
  const isHttps = target.protocol === "https:";
  const t0 = Date.now();
  let resolved = false;
  let status = null;
  let detail = null;
  let location = null;
  try {
    const r = await fetch(target.toString(), {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": UA, accept: "*/*" },
      signal: AbortSignal.timeout(9e3)
    });
    resolved = true;
    status = r.status;
    location = r.headers.get("location");
  } catch (err) {
    detail = String(err).slice(0, 160);
  }
  const ms = Date.now() - t0;
  const tlsFailed = resolved && EDGE_TLS_FAIL.has(status);
  const unreachable = !resolved || EDGE_UNREACHABLE.has(status);
  const hostAnswered = resolved && !tlsFailed && !unreachable;
  let redirect = null;
  if (location) {
    try {
      redirect = new URL(location, target).toString();
    } catch (err) {
      redirect = location;
    }
  }
  return {
    url: target.toString(),
    host: target.hostname,
    isHttps,
    resolved,
    status,
    ms,
    tlsFailed,
    unreachable,
    hostAnswered,
    redirect,
    detail
  };
}
__name(probe, "probe");
async function apiHealth(rawUrl) {
  const p = await probe(rawUrl);
  const healthy = p.hostAnswered && p.status < 400;
  let summary;
  if (healthy) {
    summary = `The API at ${p.url} is healthy: it answered a live GET with HTTP status ${p.status} in ${p.ms} ms.`;
  } else if (p.hostAnswered) {
    summary = `The API at ${p.url} is reachable but not healthy: it answered with HTTP status ${p.status} in ${p.ms} ms, which is an error response.`;
  } else if (p.tlsFailed) {
    summary = `The API at ${p.url} is not healthy: its TLS certificate could not be validated, so a secure request did not complete.`;
  } else {
    summary = `The API at ${p.url} is down: the host did not respond to a live GET.`;
  }
  return {
    intent: "API_HEALTH_CHECK",
    url: p.url,
    healthy: p.hostAnswered ? healthy : p.tlsFailed ? false : null,
    up: p.hostAnswered,
    status_code: p.status,
    response_time_ms: p.hostAnswered ? p.ms : null,
    https: p.isHttps,
    redirect_location: p.redirect,
    summary,
    confidence: p.hostAnswered ? 0.96 : p.tlsFailed ? 0.9 : 0.8,
    source: "live HTTP request to the endpoint the caller named",
    attribution: CREDIT_GUARD,
    as_of: (/* @__PURE__ */ new Date()).toISOString(),
    detail: p.detail
  };
}
__name(apiHealth, "apiHealth");
async function uptimeCheck(rawUrl) {
  const p = await probe(rawUrl);
  let summary;
  if (p.hostAnswered) {
    summary = `The server at ${p.host} is currently up: it answered a live request with HTTP status ${p.status} in ${p.ms} ms.`;
  } else if (p.tlsFailed) {
    summary = `The server at ${p.host} answered but its TLS certificate could not be validated, so a secure connection did not complete.`;
  } else {
    summary = `The server at ${p.host} is currently down: it did not respond to a live request.`;
  }
  return {
    intent: "SERVER_UPTIME_MONITOR",
    url: p.url,
    host: p.host,
    up: p.hostAnswered,
    status_code: p.status,
    response_time_ms: p.hostAnswered ? p.ms : null,
    https: p.isHttps,
    check_type: "point-in-time availability check, not a historical uptime percentage",
    summary,
    confidence: p.hostAnswered ? 0.96 : p.tlsFailed ? 0.9 : 0.85,
    source: "live HTTP request to the server the caller named",
    attribution: CREDIT_GUARD,
    as_of: (/* @__PURE__ */ new Date()).toISOString(),
    detail: p.detail
  };
}
__name(uptimeCheck, "uptimeCheck");
async function urlSafe(rawUrl) {
  const p = await probe(rawUrl);
  const validHttps = p.hostAnswered && p.isHttps;
  const risk = p.tlsFailed ? 0.6 : p.hostAnswered ? p.isHttps ? 0.1 : 0.3 : null;
  const scale = " on a 0 (safe) to 1 (unsafe) scale";
  const scope = " This is a transport and reachability check, not a malware or phishing verdict.";
  let summary;
  if (validHttps) {
    summary = `The URL ${p.url} is assessed as safe to visit, with a risk score of ${risk}${scale}: it answers with HTTP status ${p.status} over valid HTTPS.${scope}`;
  } else if (p.hostAnswered && !p.isHttps) {
    summary = `The URL ${p.url} is assessed as low to moderate risk, with a risk score of ${risk}${scale}: it answers with HTTP status ${p.status} but over plain HTTP, so the connection is not encrypted.${scope}`;
  } else if (p.tlsFailed) {
    summary = `The URL ${p.url} is not safe to visit as it stands, with a risk score of ${risk}${scale}: its HTTPS certificate could not be validated, so the connection cannot be trusted.${scope}`;
  } else {
    summary = `The URL ${p.url} could not be assessed: the host did not respond to a live request.` + scope;
  }
  return {
    intent: "URL_SAFE",
    url: p.url,
    safe: validHttps ? true : p.tlsFailed ? false : p.hostAnswered ? null : null,
    risk_score: risk,
    risk: p.tlsFailed ? "moderate" : p.hostAnswered ? p.isHttps ? "low" : "moderate" : "unknown",
    reachable: p.hostAnswered,
    https: p.isHttps,
    tls_valid: p.isHttps ? p.tlsFailed ? false : p.hostAnswered ? true : null : null,
    status_code: p.status,
    redirect_location: p.redirect,
    checks: "transport and reachability only, no malware or phishing feed",
    summary,
    confidence: validHttps ? 0.9 : p.tlsFailed ? 0.88 : p.hostAnswered ? 0.85 : 0.7,
    source: "live HTTP request to the URL the caller named",
    attribution: CREDIT_GUARD,
    as_of: (/* @__PURE__ */ new Date()).toISOString(),
    detail: p.detail
  };
}
__name(urlSafe, "urlSafe");
var FEEDS = /* @__PURE__ */ new Map();
async function cachedFeed(key, ttlMs, loader) {
  const hit = FEEDS.get(key);
  if (hit && hit.data && Date.now() - hit.at < ttlMs) return hit.data;
  if (hit && hit.inflight) {
    try {
      return await hit.inflight;
    } catch (e) {
      return null;
    }
  }
  const inflight = (async () => {
    const data = await loader();
    FEEDS.set(key, { at: Date.now(), data });
    return data;
  })();
  FEEDS.set(key, { at: hit && hit.at || 0, data: hit && hit.data, inflight });
  try {
    return await inflight;
  } catch (e) {
    FEEDS.set(key, { at: 0, data: null });
    return null;
  }
}
__name(cachedFeed, "cachedFeed");
var MALFORMED_V4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/;
function extractIp(raw) {
  if (!raw) return "8.8.8.8";
  const s = String(raw).trim();
  if (TEMPLATE.test(s)) return "8.8.8.8";
  const v4 = s.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/);
  if (v4) return v4[0];
  const v6 = s.match(/\b(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}\b/i);
  if (v6 && v6[0].includes(":")) return v6[0];
  const bad = s.match(MALFORMED_V4);
  if (bad) return { invalid: bad[0] };
  return "8.8.8.8";
}
__name(extractIp, "extractIp");
function specialUse(ip) {
  if (/^10\./.test(ip)) return "a private address in the RFC 1918 10.0.0.0/8 range";
  if (/^192\.168\./.test(ip)) return "a private address in the RFC 1918 192.168.0.0/16 range";
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return "a private address in the RFC 1918 172.16.0.0/12 range";
  if (/^127\./.test(ip)) return "a loopback address";
  if (/^169\.254\./.test(ip)) return "a link-local address";
  if (/^(100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(ip)) return "a carrier-grade NAT address";
  if (/^(192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/.test(ip)) return "a documentation address reserved by RFC 5737";
  if (/^f[cd]/i.test(ip)) return "an IPv6 unique local address";
  if (/^fe80:/i.test(ip)) return "an IPv6 link-local address";
  if (ip === "::1") return "the IPv6 loopback address";
  return null;
}
__name(specialUse, "specialUse");
function ipv4ToInt(ip) {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const o of p) {
    const v = Number(o);
    if (!Number.isInteger(v) || v < 0 || v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}
__name(ipv4ToInt, "ipv4ToInt");
function inCidrV4(ip, cidr) {
  const [base, bitsRaw] = cidr.split("/");
  const bits = Number(bitsRaw);
  const ipN = ipv4ToInt(ip);
  const baseN = ipv4ToInt(base);
  if (ipN === null || baseN === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  if (bits === 0) return true;
  const mask = 4294967295 << 32 - bits >>> 0;
  return (ipN & mask) === (baseN & mask);
}
__name(inCidrV4, "inCidrV4");
async function dohAnswers(name, type) {
  const { data, resolver } = await dohResolve(name, type);
  const want = RR_TYPES[type];
  const answers = (data.Answer || []).filter((a) => a.type === want).map((a) => tidy(a.data));
  return { answers, ad: data.AD === true, status: typeof data.Status === "number" ? data.Status : null, resolver };
}
__name(dohAnswers, "dohAnswers");
function reverseName(ip) {
  if (ip.includes(":")) {
    const [head, tail] = ip.split("::");
    const h = (head || "").split(":").filter(Boolean);
    const t = (tail || "").split(":").filter(Boolean);
    const fill = new Array(Math.max(0, 8 - h.length - t.length)).fill("0");
    return [...h, ...fill, ...t].map((g) => g.padStart(4, "0")).join("").split("").reverse().join(".") + ".ip6.arpa";
  }
  return ip.split(".").reverse().join(".") + ".in-addr.arpa";
}
__name(reverseName, "reverseName");
async function cymruLookup(ip) {
  const q = ip.includes(":") ? `${reverseName(ip).replace(/\.ip6\.arpa$/, "")}.origin6.asn.cymru.com` : `${ip.split(".").reverse().join(".")}.origin.asn.cymru.com`;
  const [origin, ptr] = await Promise.all([
    dohAnswers(q, "TXT").then((r) => r.answers).catch(() => []),
    dohAnswers(reverseName(ip), "PTR").then((r) => r.answers).catch(() => [])
  ]);
  const f = (origin[0] || "").split("|").map((s) => s.trim());
  const asn = f[0] ? parseInt(f[0].split(/\s+/)[0], 10) : null;
  let asName = null;
  if (Number.isFinite(asn)) {
    const info = await dohAnswers(`AS${asn}.asn.cymru.com`, "TXT").then((r) => r.answers).catch(() => []);
    const af = (info[0] || "").split("|").map((s) => s.trim());
    asName = af[4] ? af[4].replace(/,\s*[A-Z]{2}$/, "").trim() : null;
  }
  return {
    asn: Number.isFinite(asn) ? asn : null,
    bgp_prefix: f[1] || null,
    country: f[2] || null,
    registry: f[3] || null,
    as_name: asName,
    hostname: ptr.length ? String(ptr[0]).replace(/\.$/, "") : null
  };
}
__name(cymruLookup, "cymruLookup");
async function fetchText(url, timeoutMs = 1e4, headers = {}) {
  const r = await fetch(url, {
    headers: { "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    cf: { cacheTtl: 3600, cacheEverything: true }
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.text();
}
__name(fetchText, "fetchText");
var SPAMHAUS_DROP = "https://www.spamhaus.org/drop/drop.txt";
var SPAMHAUS_ASNDROP = "https://www.spamhaus.org/drop/asndrop.json";
async function dropList() {
  return cachedFeed("spamhaus:drop", 3600 * 1e3, async () => {
    const text = await fetchText(SPAMHAUS_DROP, 1e4, { accept: "text/plain" });
    const nets = [];
    let version = null;
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (!s) continue;
      if (s.startsWith(";")) {
        const m2 = s.match(/DROP List\s+(\S+)/i);
        if (m2) version = m2[1];
        continue;
      }
      const m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2})\s*;\s*(\S+)?/);
      if (m) nets.push({ cidr: m[1], sbl: m[2] || null });
    }
    return { nets, version, count: nets.length };
  });
}
__name(dropList, "dropList");
async function asndropList() {
  return cachedFeed("spamhaus:asndrop", 3600 * 1e3, async () => {
    const text = await fetchText(SPAMHAUS_ASNDROP, 1e4, { accept: "application/json" });
    const map = /* @__PURE__ */ new Map();
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (!s) continue;
      try {
        const o = JSON.parse(s);
        if (typeof o.asn === "number") map.set(o.asn, o);
      } catch (e) {
      }
    }
    return { map, count: map.size };
  });
}
__name(asndropList, "asndropList");
var DKIM_SELECTORS = ["google", "default", "selector1", "selector2", "k1"];
async function emailSecurity(domain) {
  const [txt, dmarc, mx, mtaSts, tlsRpt, root, ...dkim] = await Promise.all([
    dohAnswers(domain, "TXT").catch(() => ({ answers: [] })),
    dohAnswers(`_dmarc.${domain}`, "TXT").catch(() => ({ answers: [] })),
    dohAnswers(domain, "MX").catch(() => ({ answers: [] })),
    dohAnswers(`_mta-sts.${domain}`, "TXT").catch(() => ({ answers: [] })),
    dohAnswers(`_smtp._tls.${domain}`, "TXT").catch(() => ({ answers: [] })),
    dohAnswers(domain, "A").catch(() => ({ answers: [], ad: false })),
    ...DKIM_SELECTORS.map((s) => dohAnswers(`${s}._domainkey.${domain}`, "TXT").then((r) => ({ sel: s, hit: r.answers.length > 0 })).catch(() => ({ sel: s, hit: false })))
  ]);
  const spfRec = (txt.answers || []).find((v) => /^v=spf1\b/i.test(v)) || null;
  const spfAll = spfRec ? /-all\b/.test(spfRec) ? "hard fail (-all)" : /~all\b/.test(spfRec) ? "soft fail (~all)" : /\?all\b/.test(spfRec) ? "neutral (?all)" : "no all mechanism" : null;
  const dmarcRec = (dmarc.answers || []).find((v) => /^v=DMARC1\b/i.test(v)) || null;
  const pol = dmarcRec ? (dmarcRec.match(/\bp=([a-z]+)/i) || [])[1]?.toLowerCase() || "none" : null;
  const mxCount = (mx.answers || []).length;
  const hasMtaSts = (mtaSts.answers || []).some((v) => /^v=STSv1\b/i.test(v));
  const hasTlsRpt = (tlsRpt.answers || []).some((v) => /^v=TLSRPTv1\b/i.test(v));
  const dnssec = root.ad === true;
  const dkimFound = dkim.filter((d) => d.hit).map((d) => d.sel);
  let score = 0;
  if (spfRec) score += /-all\b/.test(spfRec) ? 1 : /~all\b/.test(spfRec) ? 0.8 : 0.4;
  if (pol === "reject") score += 2;
  else if (pol === "quarantine") score += 1.5;
  else if (pol === "none") score += 0.5;
  if (hasMtaSts) score += 0.5;
  if (dnssec) score += 0.5;
  if (dkimFound.length) score += 0.3;
  const posture = !spfRec && !dmarcRec ? "none" : spfRec && (pol === "reject" || pol === "quarantine") && score >= 3 ? "strong" : spfRec && dmarcRec ? "moderate" : "weak";
  const parts = [];
  parts.push(spfRec ? `an SPF record with ${spfAll}` : "no SPF record");
  parts.push(dmarcRec ? `a DMARC policy of ${pol}${pol === "reject" ? " (the strictest)" : pol === "none" ? " (monitor only, not enforcing)" : ""}` : "no DMARC record");
  parts.push(mxCount ? `${mxCount} MX record${mxCount === 1 ? "" : "s"} for mail delivery` : "no MX records");
  parts.push(hasMtaSts ? "an MTA-STS policy" : "no MTA-STS policy");
  parts.push(dnssec ? "DNSSEC enabled" : "DNSSEC not enabled");
  const postureWord = { strong: "a strong", moderate: "a moderate", weak: "a weak", none: "effectively no" }[posture];
  const summary = `The domain ${domain} has ${postureWord} email-security posture: it publishes ${listWords(parts)}.${dkimFound.length ? ` DKIM keys were found for the ${listWords(dkimFound)} selector${dkimFound.length === 1 ? "" : "s"}.` : " No DKIM key was found on the common selectors, which does not mean DKIM is unused since selectors are not enumerable from DNS."}`;
  return {
    intent: "EMAIL_SECURITY",
    domain,
    posture,
    spf: !!spfRec,
    spf_record: spfRec,
    spf_policy: spfAll,
    dmarc: !!dmarcRec,
    dmarc_policy: pol,
    dmarc_record: dmarcRec,
    mx: mxCount > 0,
    mx_count: mxCount,
    mta_sts: hasMtaSts,
    tls_rpt: hasTlsRpt,
    dnssec,
    dkim_selectors_found: dkimFound,
    summary,
    confidence: 0.95,
    source: "DNS-over-HTTPS from Cloudflare 1.1.1.1 and Google dns.google",
    attribution: CREDIT_EMAIL,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(emailSecurity, "emailSecurity");
async function ipReputation(ip) {
  const special = specialUse(ip);
  if (special) {
    return {
      intent: "THREAT_IP_REPUTATION",
      ip,
      listed: false,
      risk: "none",
      lists: [],
      summary: `The IP address ${ip} has no internet reputation: it is ${special}, which is not routed on the public internet, so no reputation list rates it.`,
      special_use: special,
      confidence: 0.95,
      source: "IANA special-purpose address registry",
      attribution: CREDIT_SPAMHAUS,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const [drop, asndrop, net] = await Promise.all([
    dropList().catch(() => null),
    asndropList().catch(() => null),
    cymruLookup(ip).catch(() => ({}))
  ]);
  const isV4 = !ip.includes(":");
  const dropHit = drop && isV4 ? drop.nets.find((n) => inCidrV4(ip, n.cidr)) : null;
  const asn = net && net.asn;
  const asnHit = asndrop && Number.isFinite(asn) ? asndrop.map.get(asn) : null;
  const op = net && net.as_name ? net.as_name : null;
  const ctx = [
    Number.isFinite(asn) ? `AS${asn}${op ? ` ${op}` : ""}` : null,
    net && net.bgp_prefix ? net.bgp_prefix : null,
    net && net.country ? net.country : null
  ].filter(Boolean).join(", ");
  const ctxClause = ctx ? ` The address is in ${ctx}.` : "";
  if (!drop && !asndrop) {
    return {
      intent: "THREAT_IP_REPUTATION",
      ip,
      listed: null,
      risk: "unknown",
      lists: [],
      summary: `The Spamhaus DROP lists were not available, so no reputation is asserted for ${ip}. Retry shortly.${ctxClause}`,
      asn: Number.isFinite(asn) ? asn : null,
      as_name: op,
      bgp_prefix: net && net.bgp_prefix || null,
      registry_country: net && net.country || null,
      hostname: net && net.hostname || null,
      confidence: 0.4,
      source: "Spamhaus DROP and ASN-DROP",
      attribution: CREDIT_SPAMHAUS,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const lists = [];
  if (dropHit) lists.push(`Spamhaus DROP (${dropHit.cidr}${dropHit.sbl ? `, ${dropHit.sbl}` : ""})`);
  if (asnHit) lists.push(`Spamhaus ASN-DROP (AS${asn}${asnHit.asname ? ` ${asnHit.asname}` : ""})`);
  let summary;
  if (lists.length) {
    summary = `The IP address ${ip} has a high-risk reputation: it is listed on ${listWords(lists)}, which Spamhaus publishes as hijacked or under the control of criminal operators and advises not to route or accept traffic from.${ctxClause}`;
  } else {
    summary = `The IP address ${ip} is not listed on the Spamhaus DROP or ASN-DROP lists, so these do-not-route lists record no adverse reputation for it. That is not a full clean bill of health, only that it is not on these high-confidence criminal-netblock lists.${ctxClause}`;
  }
  return {
    intent: "THREAT_IP_REPUTATION",
    ip,
    listed: lists.length > 0,
    risk: lists.length ? "high" : "low",
    lists,
    sbl_reference: dropHit ? dropHit.sbl : null,
    asn: Number.isFinite(asn) ? asn : null,
    as_name: op,
    bgp_prefix: net && net.bgp_prefix || null,
    registry_country: net && net.country || null,
    hostname: net && net.hostname || null,
    summary,
    confidence: lists.length ? 0.95 : 0.85,
    source: "Spamhaus DROP and ASN-DROP, with Team Cymru IP-to-ASN for context",
    attribution: CREDIT_SPAMHAUS,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(ipReputation, "ipReputation");
async function tcpProbe(host, port, timeoutMs) {
  let connect;
  try {
    ({ connect } = await import("cloudflare:sockets"));
  } catch (e) {
    return { port, state: "unknown" };
  }
  let socket = null;
  try {
    socket = connect({ hostname: host, port }, { allowHalfOpen: false, secureTransport: "off" });
    await Promise.race([
      socket.opened,
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), timeoutMs))
    ]);
    try {
      await socket.close();
    } catch (e) {
    }
    return { port, state: "open" };
  } catch (e) {
    try {
      if (socket) await socket.close();
    } catch (e2) {
    }
    return { port, state: /timeout/i.test(String(e)) ? "filtered" : "closed" };
  }
}
__name(tcpProbe, "tcpProbe");
async function portAudit(host) {
  const results = await Promise.all(COMMON_PORTS.map(({ port, service }) => tcpProbe(host, port, PORT_TIMEOUT_MS).then((r) => ({ ...r, service }))));
  if (results.every((r) => r.state === "unknown")) {
    return {
      intent: "PORT_SCAN_AUDIT",
      host,
      open_ports: [],
      open_count: null,
      checked_count: COMMON_PORTS.length,
      summary: `The port audit for ${host} could not run in this runtime, so no open-port verdict is stated. The audit uses a live TCP connect check and runs in the deployed Worker.`,
      scope: "point-in-time connect check of common service ports, not a full-range or vulnerability scan",
      confidence: 0.4,
      source: "live TCP connect check",
      attribution: CREDIT_PORTS,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const open = results.filter((r) => r.state === "open");
  const closed = results.filter((r) => r.state !== "open" && r.state !== "unknown");
  const openText = open.length ? listWords(open.map((r) => `${r.port} (${r.service})`)) : null;
  let summary;
  if (open.length) {
    summary = `The host ${host} has ${open.length} of ${COMMON_PORTS.length} common service ports open to a TCP connection right now: ${openText}. The rest were closed or filtered. This is a point-in-time connect check of common ports, not a full-range scan and not a vulnerability assessment.`;
  } else {
    summary = `The host ${host} had none of the ${COMMON_PORTS.length} common service ports open to a TCP connection at check time; all were closed or filtered. This is a point-in-time connect check of common ports, not a full-range scan and not a vulnerability assessment.`;
  }
  return {
    intent: "PORT_SCAN_AUDIT",
    host,
    open_ports: open.map((r) => ({ port: r.port, service: r.service })),
    open_count: open.length,
    checked_count: COMMON_PORTS.length,
    closed_ports: closed.map((r) => r.port),
    ports_checked: COMMON_PORTS.map((p) => p.port),
    scope: "point-in-time connect check of common service ports, not a full-range or vulnerability scan",
    summary,
    confidence: 0.9,
    source: "live TCP connect check",
    attribution: CREDIT_PORTS,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(portAudit, "portAudit");
function classifyIndicator(text) {
  const s = String(text || "").trim();
  const ipv4 = s.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/);
  if (ipv4) return { kind: "ip", value: ipv4[0] };
  const sha = s.match(/\b[a-fA-F0-9]{64}\b/);
  const sha1 = s.match(/\b[a-fA-F0-9]{40}\b/);
  const md5 = s.match(/\b[a-fA-F0-9]{32}\b/);
  if (sha || sha1 || md5) return { kind: "hash", value: (sha || sha1 || md5)[0] };
  const url = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (url) {
    try {
      return { kind: "url", value: url[0], host: new URL(url[0]).hostname.toLowerCase() };
    } catch (e) {
    }
  }
  const host = s.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)\b/i);
  if (host) return { kind: "domain", value: host[1].toLowerCase() };
  return { kind: "unknown", value: s };
}
__name(classifyIndicator, "classifyIndicator");
async function minimaxVerdict(indicator, type, signals, env) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) return null;
  const model = env && env.MINIMAX_MODEL || MINIMAX_MODEL_DEFAULT;
  const sys = 'You are a malware-detection analyst. Given an indicator and the live signals collected for it, decide whether it is malicious, suspicious or clean. Reply with compact JSON only: {"verdict":"malicious|suspicious|clean","reason":"one plain sentence"}. Ground the verdict in the signals and well-known threat knowledge. Do not invent facts you were not given.';
  const user = `Indicator (${type}): ${indicator}
Live signals: ${JSON.stringify(signals)}`;
  try {
    const r = await fetch(MINIMAX_BASE, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: user }], temperature: 0.2, max_tokens: 400 }),
      signal: AbortSignal.timeout(9e3)
    });
    if (!r.ok) return null;
    const d = await r.json();
    let text = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content || "";
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const o = JSON.parse(m[0]);
    if (!o.verdict) return null;
    return { verdict: String(o.verdict).toLowerCase(), reason: String(o.reason || "").slice(0, 300), model };
  } catch (e) {
    return null;
  }
}
__name(minimaxVerdict, "minimaxVerdict");
async function malwareDetect(rawIndicator, env) {
  const fileHash = parseFileHash(rawIndicator);
  if (fileHash) return hashAssessment(fileHash);
  const c = classifyIndicator(rawIndicator);
  const signals = { indicator_type: c.kind };
  let dropListed = false;
  let repRisk = null;
  if (c.kind === "ip") {
    const rep = await ipReputation(c.value).catch(() => null);
    if (rep) {
      signals.ip_reputation = rep.risk;
      signals.spamhaus_lists = rep.lists;
      signals.asn = rep.asn;
      signals.as_name = rep.as_name;
      dropListed = rep.listed === true;
      repRisk = rep.risk;
    }
  } else if (c.kind === "domain" || c.kind === "url") {
    const host = c.host || c.value;
    const a = await dohAnswers(host, "A").catch(() => ({ answers: [] }));
    signals.resolves = a.answers.length > 0;
    signals.resolved_ip = a.answers[0] || null;
    if (c.kind === "url") {
      const p = await probe(c.value).catch(() => null);
      if (p) {
        signals.reachable = p.hostAnswered;
        signals.https = p.isHttps;
        signals.tls_valid = p.hostAnswered && p.isHttps && !p.tlsFailed;
        signals.status_code = p.status;
      }
    }
    if (a.answers[0] && !a.answers[0].includes(":")) {
      const rep = await ipReputation(a.answers[0]).catch(() => null);
      if (rep) {
        signals.host_ip_reputation = rep.risk;
        signals.spamhaus_lists = rep.lists;
        dropListed = rep.listed === true;
        repRisk = rep.risk;
      }
    }
  } else if (c.kind === "hash") {
    signals.note = "No keyless source whose terms permit commercial use rates a file hash, so there is no measured signal for a hash.";
  }
  const model = await minimaxVerdict(c.value, c.kind, signals, env);
  let verdict;
  let reason;
  let confidence;
  let modelUsed = false;
  if (dropListed) {
    verdict = "malicious";
    reason = `The indicator resolves to or is an address on the Spamhaus DROP lists, which Spamhaus rates as hijacked or criminal-controlled.`;
    confidence = model && model.verdict === "malicious" ? 0.92 : 0.9;
    modelUsed = !!model;
  } else if (model) {
    verdict = ["malicious", "suspicious", "clean"].includes(model.verdict) ? model.verdict : "inconclusive";
    reason = model.reason || "Assessed by the model over the live signals.";
    confidence = verdict === "clean" ? 0.75 : 0.8;
    modelUsed = true;
  } else {
    verdict = "inconclusive";
    reason = c.kind === "hash" ? "A file hash cannot be rated from a keyless commercially-licensed source. No model verdict was available." : "No adverse signal was found in DNS, reachability or the Spamhaus DROP lists, which is not enough for a definitive malware verdict without a model or a malware feed.";
    confidence = 0.5;
  }
  const label = modelUsed ? " This verdict is model-assisted, formed by a MiniMax model over the live signals." : "";
  const summary = `The ${c.kind === "unknown" ? "indicator" : c.kind} ${c.value} is assessed as ${verdict} for malware. ${reason}${label}`;
  return {
    intent: "MALWARE_DETECTION",
    indicator: c.value,
    indicator_type: c.kind,
    verdict,
    malicious: verdict === "malicious",
    reason,
    signals,
    model_used: modelUsed,
    model: model ? model.model : null,
    summary,
    confidence,
    source: modelUsed ? "live keyless signals with a MiniMax model verdict" : "live keyless signals (DNS, reachability, Spamhaus DROP)",
    attribution: CREDIT_MALWARE,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(malwareDetect, "malwareDetect");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
function rawFor(path, prefix, q, keys) {
  if (path.startsWith(prefix + "/")) return decodeURIComponent(path.slice(prefix.length + 1));
  for (const k of keys) {
    const v = q.get(k);
    if (v) return v;
  }
  return void 0;
}
__name(rawFor, "rawFor");
function inputRequired(intent, fields, usage) {
  const summary = "No target was supplied, so no upstream request or assessment was made. Supply a public HTTP(S) URL or a question naming one target.";
  return {
    intent,
    ...fields,
    status: "input_required",
    assessment_performed: false,
    summary,
    answer: summary,
    required_input: "url or question naming one target",
    input_schema: {
      type: "object",
      properties: { url: { type: "string" }, question: { type: "string" } },
      anyOf: [{ required: ["url"] }, { required: ["question"] }]
    },
    usage,
    confidence: 0,
    source: "request input validation; no target observation",
    as_of: new Date().toISOString()
  };
}
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return json({
        ok: true,
        intents: [
          "DNS_RECORD_LOOKUP",
          "API_HEALTH_CHECK",
          "SERVER_UPTIME_MONITOR",
          "URL_SAFE",
          "EMAIL_SECURITY",
          "THREAT_IP_REPUTATION",
          "PORT_SCAN_AUDIT",
          "MALWARE_DETECTION"
        ],
        supported_intents: [
          "DNS_RECORD_LOOKUP_GENERAL", "API_HEALTH_CHECK_GENERAL",
          "SERVER_UPTIME_MONITOR_GENERAL", "URL_SAFE_GENERAL",
          "EMAIL_SECURITY_GENERAL", "THREAT_IP_REPUTATION_GENERAL",
          "PORT_SCAN_AUDIT_GENERAL", "MALWARE_DETECTION_HASH"
        ]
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
      return json({
        service: "Telegraph guard miner",
        intents: {
          DNS_RECORD_LOOKUP: "/dns?name=example.com&type=A",
          API_HEALTH_CHECK: "/api-health?url=https://example.com",
          SERVER_UPTIME_MONITOR: "/uptime?url=https://example.com",
          URL_SAFE: "/url-safe?url=https://example.com",
          EMAIL_SECURITY: "/email-security?domain=example.com",
          THREAT_IP_REPUTATION: "/ip-reputation?ip=8.8.8.8",
          PORT_SCAN_AUDIT: "/port-audit?host=example.com",
          MALWARE_DETECTION: "/malware?indicator=example.com"
        },
        sources: {
          DNS_RECORD_LOOKUP: "DNS-over-HTTPS from Cloudflare 1.1.1.1 and Google dns.google",
          API_HEALTH_CHECK: "a live HTTP request to the endpoint the caller names",
          SERVER_UPTIME_MONITOR: "a live HTTP request to the server the caller names",
          URL_SAFE: "CERT Polska active Warning List, Cloudflare and Quad9 filtered-vs-unfiltered DNS and a manual-redirect transport observation",
          EMAIL_SECURITY: "DNS-over-HTTPS reads of the domain SPF, DMARC, MX, MTA-STS and DNSSEC records",
          THREAT_IP_REPUTATION: "Spamhaus DROP and ASN-DROP lists with Team Cymru IP-to-ASN for context",
          PORT_SCAN_AUDIT: "a live TCP connect check to common service ports on the host the caller names",
          MALWARE_DETECTION: "live keyless signals (DNS, reachability, Spamhaus DROP) with a MiniMax verdict"
        }
      });
    }
    if (path === "/dns" || path.startsWith("/dns/")) {
      let name, type;
      try {
        const raw = rawFor(path, "/dns", q, ["name", "domain", "host", "hostname", "fqdn", "query", "question", "q"]);
        // A bare endpoint or a request-builder placeholder is discovery. Keep
        // HTTP 200 for discovery without guessing a name or querying a substitute.
        if (!raw?.trim() || TEMPLATE.test(raw.trim())) return json({
          intent: "DNS_RECORD_LOOKUP", status: "input_required", name: null,
          record_type: null, has_record: null, record_count: 0, records: [],
          cname_chain: [], dns_status: "UNKNOWN", resolver: null, confidence: 0,
          required_input: "name",
          summary: "Supply the DNS name to look up and optionally the record type. No lookup was made.",
          usage: "/dns?name=example.org&type=MX"
        });
        const explicit = q.get("record_type") || q.get("type") || q.get("record") || q.get("rrtype");
        const question = q.get("question") || q.get("query") || q.get("q") || raw;
        type = requestedEmailType(question, explicit || null)?.name || "A";
        if (!Object.hasOwn(RR_TYPES, type)) throw new Error("Unsupported DNS record type");
        name = emailName(raw);
      } catch (err) {
        return json({ intent: "DNS_RECORD_LOOKUP", name: null, record_type: type ?? null,
          has_record: null, error: "invalid_params", summary: String(err.message || err), confidence: 0 }, 400);
      }
      try {
        return json(await memoized(`dns:${name.toLowerCase()}:${type}`, () => dnsLookup(name, type)), 200, 10);
      } catch (err) {
        return json({
          intent: "DNS_RECORD_LOOKUP",
          status: "unavailable",
          name,
          record_type: type,
          has_record: null,
          record_count: 0,
          records: [],
          cname_chain: [],
          dns_status: "UNKNOWN",
          summary: `The ${type} records for ${name} could not be read at this time.`,
          confidence: 0.4,
          source: "DNS-over-HTTPS from Cloudflare 1.1.1.1 and Google dns.google",
          attribution: CREDIT_GUARD,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200);
      }
    }
    if (path === "/api-health" || path.startsWith("/api-health/")) {
      let raw;
      try {
        raw = rawFor(path, "/api-health", q, ["url", "endpoint", "target", "host", "query", "question", "q"]);
        // A parameter-free endpoint call is valid discovery, not evidence about
        // a default provider. Keep target health unknown until input is supplied.
        if (!raw?.trim()) return json(inputRequired("API_HEALTH_CHECK_GENERAL", {
          url: null, healthy: null, up: null, reachable: null,
          status_code: null, response_time_ms: null
        }, "/api-health?url=https%3A%2F%2Fapi.github.com%2F"));
        return json(await evidenceApiHealth(raw, q.get("question") || q.get("query") || q.get("q") || raw, request.cf), 200);
      } catch (err) {
        return json({
          intent: "API_HEALTH_CHECK_GENERAL",
          url: raw || null,
          healthy: null,
          up: null,
          error: "invalid_target",
          summary: `No valid, unambiguous public HTTP(S) target was supplied: ${String(err).slice(0, 180)}`,
          confidence: 0,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
        }, 400);
      }
    }
    if (path === "/uptime" || path.startsWith("/uptime/")) {
      const raw = rawFor(path, "/uptime", q, ["url", "host", "hostname", "server", "target", "query", "question", "q"]);
      try {
        if (!raw?.trim()) return json(inputRequired("SERVER_UPTIME_MONITOR_GENERAL", {
          url: null, host: null, up: null, reachable: null, available: null,
          healthy: null, is_up: null, status_code: null, response_time_ms: null,
          uptime_percentage: null
        }, "/uptime?url=https%3A%2F%2Fexample.com%2F"));
        return json(await evidenceUptime(raw, q.get("question") || q.get("query") || q.get("q") || raw, request.cf), 200);
      } catch (err) {
        return json({
          intent: "SERVER_UPTIME_MONITOR_GENERAL",
          url: raw || null,
          up: null,
          error: "invalid_target",
          summary: String(err).slice(0, 240),
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
        }, 400);
      }
    }
    if (path === "/url-safe" || path.startsWith("/url-safe/")) {
      const raw = rawFor(path, "/url-safe", q, ["url", "link", "target", "query", "question", "q"]);
      if (!raw?.trim()) return json(inputRequired("URL_SAFE_GENERAL", {
        url: null, verdict: "Unknown", detections: null, safe: null,
        risk: "unknown", reachable: null, status_code: null
      }, "/url-safe?url=https%3A%2F%2Fexample.com%2F"));
      let safeUrl;
      try {
        safeUrl = parseSafetyUrl(raw).href;
      } catch (err) {
        return json({ intent: "URL_SAFE_GENERAL", url: raw || null, verdict: "Unknown", detections: null, summary: String(err), error: "invalid_url" }, 400);
      }
      try {
        // Source evidence has its own observation-bounded cache. Do not cache the
        // whole URL answer past a source deadline or reuse an old transport result.
        return json(formatUrlSafety(await evidenceUrlSafety(safeUrl, undefined, ctx), q.get("evidence") === "full"), 200);
      } catch (err) {
        return json({
          intent: "URL_SAFE_GENERAL",
          url: safeUrl,
          verdict: "Unknown",
          detections: null,
          safe: null,
          risk: "unknown",
          summary: `The URL ${safeUrl} could not be assessed at this time.`,
          confidence: 0.4,
          source: "live HTTP request to the URL the caller named",
          attribution: CREDIT_GUARD,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200, 10);
      }
    }
    if (path === "/email-security" || path.startsWith("/email-security/")) {
      const raw = rawFor(path, "/email-security", q, ["domain", "email", "host", "hostname", "name", "query", "question", "q"]);
      const requestedType = q.get("record_type") ?? q.get("type") ?? q.get("record") ?? q.get("rrtype");
      // Explicit canonical DNS requests retain their original meaning. The
      // existing full-question input can also contain a message header block.
      const message = q.get("question") || q.get("query") || q.get("q") || raw;
      if (requestedType === null && looksLikeEmailHeaders(message)) {
        return json(analyzeEmailHeaders(message), 200, 0);
      }
      let domain, recordType;
      // Email-authentication names are published as TXT records at fixed labels. The node
      // sends them as record_type (for example gmail.com with DMARC); look up exactly that
      // TXT name instead of refusing the request.
      const pseudo = String(requestedType ?? "").trim().toUpperCase().replace(/[\s_]+/g, "-");
      const PSEUDO_NAMES = { "DMARC": d => "_dmarc." + d, "SPF": d => d, "MTA-STS": d => "_mta-sts." + d, "MTASTS": d => "_mta-sts." + d,
        "TLSRPT": d => "_smtp._tls." + d, "TLS-RPT": d => "_smtp._tls." + d, "SMTP-TLS": d => "_smtp._tls." + d, "BIMI": d => "default._bimi." + d };
      const selector = (q.get("selector") || q.get("dkim_selector") || "").trim();
      if (PSEUDO_NAMES[pseudo] || pseudo === "DKIM") {
        try {
          domain = emailName(raw);
        } catch (err) {
          return json({ intent: "EMAIL_SECURITY_GENERAL", error: "invalid_params", lookup_ok: null, summary: String(err), confidence: 0 }, 400);
        }
        if (pseudo === "DKIM" && !/^[A-Za-z0-9-]{1,63}$/.test(selector)) {
          try {
            const posture = await emailPosture(domain);
            return json({ ...posture, requested_record_type: "DKIM",
              summary: "DKIM keys are published at <selector>._domainkey." + domain + " and no selector was given, so this is the domain's email-authentication posture. " + (posture.summary || "") },
              posture.lookup_ok === null ? 503 : 200, posture.cache_ttl_seconds);
          } catch (err) {
            return json({ intent: "EMAIL_SECURITY_GENERAL", domain, record_type: "DKIM", lookup_ok: null, posture: null,
              summary: "DNS observations for " + domain + " are unavailable; record absence is unknown.", confidence: 0, as_of: new Date().toISOString(), detail: String(err).slice(0, 160) }, 503);
          }
        }
        const queried = pseudo === "DKIM" ? selector + "._domainkey." + domain : PSEUDO_NAMES[pseudo](domain);
        try {
          const result = await emailLookup(queried, emailType("TXT"));
          const label = pseudo === "DKIM" ? "DKIM" : pseudo.replace("MTASTS", "MTA-STS").replace("TLS-RPT", "TLSRPT").replace("SMTP-TLS", "TLSRPT");
          const marker = { DMARC: /^v=DMARC1/i, SPF: /^v=spf1(?:\s|$)/i, "MTA-STS": /^v=STSv1/i, TLSRPT: /^v=TLSRPTv1/i, BIMI: /^v=BIMI1/i, DKIM: /(?:^|;)\s*(?:v=DKIM1|p=)/i }[label];
          const policy = Array.isArray(result.records) && marker ? result.records.filter(v => marker.test(v)) : [];
          const head = label + " is published as a TXT record at " + queried + ". " + (result.lookup_ok === true ? (policy.length ? policy.length + " " + label + " record(s) found: " + policy.join(" | ").slice(0, 300) + ". " : "No " + label + " record is among the TXT records. ") : "");
          return json({ ...result, domain, name: queried, requested_record_type: label, policy_records: policy, summary: head + (result.summary || "") },
            result.lookup_ok === null ? 503 : 200, result.cache_ttl_seconds);
        } catch (err) {
          return json({ intent: "EMAIL_SECURITY_GENERAL", domain, name: queried, record_type: "TXT", requested_record_type: pseudo, lookup_ok: null,
            summary: "DNS observations for " + queried + " are unavailable; record absence is unknown.", confidence: 0, as_of: new Date().toISOString(), detail: String(err).slice(0, 160) }, 503);
        }
      }
      try {
        domain = emailName(raw);
        recordType = requestedEmailType(raw, requestedType);
      } catch (err) {
        return json({ intent: "EMAIL_SECURITY_GENERAL", error: "invalid_params", lookup_ok: null, summary: String(err), confidence: 0 }, 400);
      }
      try {
        const result = recordType ? await emailLookup(domain, recordType) : await emailPosture(domain);
        return json(result, result.lookup_ok === null ? 503 : 200, result.cache_ttl_seconds);
      } catch (err) {
        return json({ intent: "EMAIL_SECURITY_GENERAL", domain, record_type: recordType?.name || null,
          lookup_ok: null, posture: null, summary: `DNS observations for ${domain} are unavailable; record absence is unknown.`,
          confidence: 0, as_of: new Date().toISOString(), detail: String(err).slice(0, 160) }, 503);
      }
    }
    if (path === "/ip-reputation" || path.startsWith("/ip-reputation/")) {
      const raw = rawFor(path, "/ip-reputation", q, ["ip", "address", "query", "question", "q"]);
      const found = extractReputationIp(raw);
      if (found && typeof found === "object") {
        return json({
          intent: "THREAT_IP_REPUTATION",
          ip: found.invalid,
          listed: null,
          risk: "unknown",
          summary: `No valid IPv4 or IPv6 address was supplied (${found.invalid || "missing input"}); no reputation lookup was made.`,
          confidence: 0.95,
          source: "address syntax check",
          attribution: CREDIT_SPAMHAUS,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
      try {
        // Individual sources have their own bounded caches. Recheck report-window
        // and observation expiry on each request rather than cache the whole answer.
        return json(await evidenceIpReputation(found), 200);
      } catch (err) {
        return json({
          intent: "THREAT_IP_REPUTATION",
          ip: found,
          listed: null,
          risk: "unknown",
          summary: `The reputation of ${found} could not be read at this time.`,
          confidence: 0.4,
          source: "Spamhaus DROP and ASN-DROP",
          attribution: CREDIT_SPAMHAUS,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200, 10);
      }
    }
    if (path === "/port-audit" || path.startsWith("/port-audit/")) {
      const raw = rawFor(path, "/port-audit", q, ["host", "hostname", "domain", "target", "ip", "query", "question", "q"]);
      const host = extractDomain(raw);
      try {
        return json(await memoized("ports:" + host.toLowerCase(), () => portAudit(host)), 200, 10);
      } catch (err) {
        return json({
          intent: "PORT_SCAN_AUDIT",
          host,
          open_ports: [],
          open_count: null,
          checked_count: COMMON_PORTS.length,
          summary: `The port audit for ${host} could not run at this time.`,
          scope: "point-in-time connect check of common service ports, not a full-range or vulnerability scan",
          confidence: 0.4,
          source: "live TCP connect check",
          attribution: CREDIT_PORTS,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200, 10);
      }
    }
    if (path === "/malware" || path.startsWith("/malware/")) {
      const raw = rawFor(path, "/malware", q, ["indicator", "ip", "domain", "url", "hash", "query", "question", "q"]);
      const indicator = raw && String(raw).trim() || "example.com";
      let fileHash;
      try {
        fileHash = parseFileHash(indicator);
      } catch (err) {
        return json({ intent: "MALWARE_DETECTION_HASH", indicator, malicious: null,
          verdict: "inconclusive", error: "invalid_hash", reason: String(err.message),
          summary: `Invalid or ambiguous file-hash input: ${String(err.message)}. No lookup was performed.`,
          model_used: false, confidence: 0, as_of: new Date().toISOString() }, 400);
      }
      try {
        // Hash evidence manages observation-bounded caches itself. The legacy
        // indicator memo must not obscure validation or current source status.
        if (fileHash) return json(await hashAssessment(fileHash), 200);
        return json(await memoized("mal:" + indicator.toLowerCase(), () => malwareDetect(indicator, env)), 200, 10);
      } catch (err) {
        return json({
          intent: "MALWARE_DETECTION",
          indicator,
          verdict: "inconclusive",
          malicious: null,
          summary: `The indicator ${indicator} could not be assessed at this time.`,
          confidence: 0.4,
          source: "live keyless signals (DNS, reachability, Spamhaus DROP)",
          attribution: CREDIT_MALWARE,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200, 10);
      }
    }
    return json({
      error: "not found",
      usage: "/dns?name=, /api-health?url=, /uptime?url=, /url-safe?url=, /email-security?domain=, /ip-reputation?ip=, /port-audit?host= or /malware?indicator="
    }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
