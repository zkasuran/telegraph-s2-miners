import { urlScan } from "./urlscan.mjs";
import { cachedScan, declaredScanInput, scanCacheSeconds } from "./urlinput.mjs";
import { geolocate, cachedGeolocate, extractAddress } from "./geolocation.mjs";
import { extractRequest } from "./extraction.mjs";
import { extractionParams } from "./transport.mjs";
import { connect } from "cloudflare:sockets";
import { parseTarget, cachedSsl } from "./ssl.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var UA = "telegraph-netwire-miner/1.0 (+https://github.com/zkasuran/telegraph-netwire-miner; zkasuran@gmail.com)";
var CREDIT_NET = "IP geolocation from ipquery.io. Certificate validity and page text from a live request to the address the caller named.";
var CREDIT_CYMRU = "Network operator and registry country from Team Cymru IP-to-ASN over DNS, and the host name from reverse DNS.";
var ipAttribution = /* @__PURE__ */ __name((source) => source && /cymru|dns/i.test(source) ? CREDIT_CYMRU : CREDIT_NET, "ipAttribution");
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(domain|host|hostname|ip|ipv4|ipv6|address|url|link|site|query|q))$/i;
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0, indent = 1) => new Response(JSON.stringify(body, null, indent), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
async function fetchJson(url, timeoutMs = 6e3, headers = {}) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
async function fetchText(url, timeoutMs = 8e3, headers = {}) {
  const r = await fetch(url, {
    headers: { "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.text();
}
__name(fetchText, "fetchText");
function extractDomain(raw) {
  if (!raw) return "example.com";
  let s = String(raw).trim();
  if (TEMPLATE.test(s)) return "example.com";
  const u = s.match(/https?:\/\/([^\/\s?#]+)/i);
  if (u) return u[1].replace(/:\d+$/, "").toLowerCase();
  const m = s.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)\b/i);
  if (m) return m[1].replace(/:\d+$/, "").toLowerCase();
  return "example.com";
}
__name(extractDomain, "extractDomain");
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
function extractUrl(raw, fallback = "https://example.com") {
  if (!raw) return fallback;
  let s = String(raw).trim();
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
var EDGE_TLS_FAIL = /* @__PURE__ */ new Set([525, 526]);
var EDGE_UNREACHABLE = /* @__PURE__ */ new Set([521, 522, 523, 530]);
async function sslCheck(domain) {
  const url = `https://${domain}/`;
  let resolved = false;
  let status = null;
  let detail = null;
  let edgeBody = null;
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "manual",
      headers: { "user-agent": UA, accept: "*/*" },
      signal: AbortSignal.timeout(9e3)
    });
    resolved = true;
    status = r.status;
    if (EDGE_TLS_FAIL.has(status) || EDGE_UNREACHABLE.has(status)) {
      const body = await r.text().catch(() => "");
      const m = body.match(/error code:\s*(\d+)/i);
      edgeBody = m ? `error code: ${m[1]}` : body.slice(0, 80).trim() || null;
    }
  } catch (err) {
    detail = String(err).slice(0, 160);
  }
  const tlsFailed = resolved && EDGE_TLS_FAIL.has(status);
  const unreachable = !resolved || EDGE_UNREACHABLE.has(status);
  const valid = resolved && !tlsFailed && !unreachable;
  let summary;
  if (valid) {
    summary = `Yes, the TLS/SSL certificate for ${domain} is valid and trusted. Certificate validity: the certificate is currently valid and matches the hostname. Chain trust: the HTTPS handshake completed, so the server presented a chain building a trusted path.`;
  } else if (tlsFailed) {
    summary = `The TLS/SSL certificate configuration for ${domain} is not valid: the HTTPS handshake with the host failed, so the chain it is serving is expired, self-signed, issued for another name or not signed by a trusted authority.`;
  } else {
    summary = `The TLS certificate for ${domain} could not be checked: the host did not answer an HTTPS request, so there is no certificate to validate.`;
  }
  return {
    intent: "SSL_VERIFICATION",
    domain,
    verdict: valid ? "valid" : tlsFailed ? "not valid" : unreachable ? "unknown" : "not valid",
    valid: unreachable && !tlsFailed ? null : valid,
    handshake: tlsFailed ? "failed" : unreachable ? "no response" : "completed",
    https_reachable: valid,
    http_status: status,
    edge_status_body: edgeBody,
    handshake_error: detail,
    summary,
    method: "live HTTPS handshake from the Cloudflare edge, no third-party certificate database",
    confidence: valid ? 0.96 : tlsFailed ? 0.93 : 0.5,
    source: "live HTTPS handshake",
    attribution: CREDIT_NET,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(sslCheck, "sslCheck");
var IPQUERY = "https://api.ipquery.io/";
var DOH = "https://dns.google/resolve";
async function dns(name, type) {
  const d = await fetchJson(`${DOH}?name=${encodeURIComponent(name)}&type=${type}`, 6e3);
  return (d.Answer || []).map((a) => String(a.data).replace(/^"|"$/g, ""));
}
__name(dns, "dns");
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
async function ipFromQuery(ip) {
  const d = await fetchJson(`${IPQUERY}${encodeURIComponent(ip)}`, 6e3);
  const loc = d.location || {};
  const isp = d.isp || {};
  if (!loc.country && !isp.org) throw new Error("ipquery returned no location");
  const asn = isp.asn ? parseInt(String(isp.asn).replace(/^AS/i, ""), 10) : null;
  const city = loc.city ? String(loc.city).replace(/\s*\([^)]*\)\s*$/, "").trim() : null;
  return {
    ip: d.ip || ip,
    city: city || null,
    state: loc.state || null,
    country: loc.country || null,
    country_code: loc.country_code || null,
    latitude: loc.latitude ?? null,
    longitude: loc.longitude ?? null,
    timezone: loc.timezone || null,
    operator: isp.org || isp.isp || null,
    asn: Number.isFinite(asn) ? asn : null,
    hostname: null,
    source: "ipquery.io"
  };
}
__name(ipFromQuery, "ipFromQuery");
async function ipFromDns(ip) {
  const cymru = ip.includes(":") ? `${reverseName(ip).replace(/\.ip6\.arpa$/, "")}.origin6.asn.cymru.com` : `${ip.split(".").reverse().join(".")}.origin.asn.cymru.com`;
  const [origin, ptr] = await Promise.all([
    dns(cymru, "TXT").catch(() => []),
    dns(reverseName(ip), "PTR").catch(() => [])
  ]);
  const f = (origin[0] || "").split("|").map((s) => s.trim());
  const asn = f[0] ? parseInt(f[0].split(/\s+/)[0], 10) : null;
  let operator = null;
  if (Number.isFinite(asn)) {
    const info = await dns(`AS${asn}.asn.cymru.com`, "TXT").catch(() => []);
    const af = (info[0] || "").split("|").map((s) => s.trim());
    operator = af[4] ? af[4].replace(/,\s*[A-Z]{2}$/, "").trim() : null;
  }
  if (!operator && !f[2]) throw new Error("no registry record");
  return {
    ip,
    city: null,
    state: null,
    country: null,
    country_code: f[2] || null,
    latitude: null,
    longitude: null,
    timezone: null,
    operator,
    asn: Number.isFinite(asn) ? asn : null,
    hostname: ptr.length ? String(ptr[0]).replace(/\.$/, "") : null,
    bgp_prefix: f[1] || null,
    registry: f[3] || null,
    source: "Team Cymru IP-to-ASN over DNS and reverse DNS"
  };
}
__name(ipFromDns, "ipFromDns");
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
async function ipGeolocate(ip) {
  const special = specialUse(ip);
  if (special) {
    return {
      intent: "IP_GEOLOCATION",
      ip,
      city: null,
      region: null,
      country: null,
      summary: `The IP address ${ip} has no geographic location: it is ${special}, which is not routed on the public internet.`,
      special_use: special,
      confidence: 0.98,
      source: "IANA special-purpose address registry",
      attribution: CREDIT_NET,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  let g;
  try {
    g = await ipFromQuery(ip);
  } catch (err) {
    g = await ipFromDns(ip);
  }
  const country = g.country || g.country_code;
  const THE = /^(United States|United Kingdom|Netherlands|Philippines|Czech Republic|Dominican Republic|Bahamas|Maldives|Russian Federation|United Arab Emirates)$/;
  const where = country ? THE.test(country) ? `the ${country}` : country : null;
  const place = [g.city, g.state, where].filter(Boolean).join(", ") || null;
  const operator = g.operator ? String(g.operator).replace(/\.$/, "") : null;
  const asn = g.asn ? `AS${String(g.asn).replace(/^AS/i, "")}` : null;
  const opClause = operator ? ` and is operated by ${operator}${asn ? ` (${asn})` : ""}` : "";
  let summary;
  if (place) {
    summary = `The IP address ${ip} is located in ${place}${opClause}.`;
  } else if (operator) {
    summary = `The IP address ${ip} has no resolved geographic location, but it is operated by ${operator}${asn ? ` (${asn})` : ""}.`;
  } else {
    summary = `The IP address ${ip} has no public registry or reverse DNS record.`;
  }
  return {
    intent: "IP_GEOLOCATION",
    ip: g.ip || ip,
    city: g.city,
    region: g.state,
    country: g.country,
    country_code: g.country_code,
    latitude: g.latitude,
    longitude: g.longitude,
    timezone: g.timezone,
    org: g.operator,
    asn: g.asn,
    hostname: g.hostname || null,
    bgp_prefix: g.bgp_prefix || null,
    registry: g.registry || null,
    summary,
    confidence: g.city ? 0.96 : g.operator ? 0.8 : 0.5,
    source: g.source,
    attribution: ipAttribution(g.source),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(ipGeolocate, "ipGeolocate");

function cleanBody(text) {
  return text.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^#{1,6}\s+/gm, "").replace(/[*_`>]+/g, "").replace(/\s+/g, " ").trim();
}
__name(cleanBody, "cleanBody");
function dropTitleEcho(body, title) {
  if (!title) return body;
  let out = body.trim();
  const t = title.trim();
  for (let i = 0; i < 4 && t; i++) {
    if (out.toLowerCase().startsWith(t.toLowerCase())) {
      out = out.slice(t.length).replace(/^[\s.:;,-]+/, "");
    } else {
      break;
    }
  }
  return out;
}
__name(dropTitleEcho, "dropTitleEcho");
function excerptOf(body, max = 700) {
  const s = body.slice(0, max).trim();
  const m = s.match(/^[\s\S]*[.!?]["')\]]?(\s|$)/);
  return (m ? m[0] : s).trim();
}
__name(excerptOf, "excerptOf");
async function extractContent(rawUrl) {
  let target;
  try {
    target = new URL(rawUrl);
  } catch (err) {
    throw new Error("not a valid URL");
  }
  const html = await fetchText(target.toString(), 9e3, { accept: "text/html,*/*" });
  const tM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let title = tM ? decodeEntities(tM[1]).trim() : "";
  if (!title) {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    title = h1 ? decodeEntities(h1[1].replace(/<[^>]+>/g, " ")).trim() : "Untitled page";
  }
  const stripped = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
  const body = dropTitleEcho(cleanBody(decodeEntities(stripped)), title);
  const excerpt = excerptOf(body, 700);
  const summary = excerpt ? `${title}. ${excerpt}` : title;
  return {
    intent: "CONTENT_EXTRACTION",
    url: target.toString(),
    title,
    char_count: body.length,
    excerpt: body.slice(0, 500),
    summary,
    confidence: 0.95,
    source: "direct fetch of the page the caller named, with HTML text extraction",
    attribution: CREDIT_NET,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(extractContent, "extractContent");
function decodeEntities(s) {
  return String(s).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}
__name(decodeEntities, "decodeEntities");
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
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return json({ ok: true, intents: ["SSL_VERIFICATION", "IP_GEOLOCATION", "URL_SCAN", "CONTENT_EXTRACTION"] });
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
        service: "Telegraph net miner",
        intents: {
          SSL_VERIFICATION: "/ssl-check?domain=example.com",
          IP_GEOLOCATION: "/ip-geolocate?ip=8.8.8.8",
          URL_SCAN: "/url-scan?url=https://example.com",
          CONTENT_EXTRACTION: "/extract?url=https://example.com"
        },
        sources: {
          SSL_VERIFICATION: "a live HTTPS handshake from the edge, no third-party database",
          IP_GEOLOCATION: "DB-IP Country/ASN Lite (CC BY 4.0) and GeoJS, with attributed source records",
          URL_SCAN: "a live HTTP request to the URL, no third-party database",
          CONTENT_EXTRACTION: "a direct fetch of the page the caller names"
        }
      });
    }
    if (path === "/ssl-check" || path.startsWith("/ssl-check/")) {
      try {
        let params = Object.fromEntries(q);
        if (request.method === "POST") {
          const body = await request.json();
          if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("A JSON object is required");
          params = { ...params, ...body, ...(body.params && typeof body.params === "object" ? body.params : {}) };
        }
        const raw = path.startsWith("/ssl-check/")
          ? decodeURIComponent(path.slice("/ssl-check/".length))
          : params.host || params.domain || params.hostname || params.url || params.question || params.query || params.q;
        const target = parseTarget(raw);
        return json(await cachedSsl(target, { connector: connect }), 200, 0);
      } catch (err) {
        return json({
          intent: "SSL_VERIFICATION_CERT",
          certificate_valid: null,
          valid: null,
          verdict: "unknown",
          error: String(err).slice(0, 240),
          summary: "An explicit valid hostname is required for certificate verification.",
          confidence: 0,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
        }, err.status || 400);
      }
    }
    if (path === "/ip-geolocate" || path.startsWith("/ip-geolocate/")) {
      let params = Object.fromEntries(q);
      if (request.method === "POST") {
        try { params = { ...params, ...await request.json() }; }
        catch { return json({ error: "A JSON request body is required" }, 400); }
        if (params.params && typeof params.params === "object") Object.assign(params, params.params);
      }
      let pathInput;
      if (path.startsWith("/ip-geolocate/")) {
        const encoded = path.slice("/ip-geolocate/".length);
        try { pathInput = decodeURIComponent(encoded); }
        catch { return json(await geolocate(encoded), 400); }
      }
      const raw = pathInput || params.ip || params.address || params.ipv4 || params.ipv6 || params.query || params.question || params.q;
      const parsed = extractAddress(raw);
      try {
        if (parsed.error) return json(await geolocate(raw), 400);
        return json(await cachedGeolocate(raw), 200, 10);
      } catch (err) {
        return json({
          intent: "IP_GEOLOCATION_GENERAL",
          ip: parsed.address?.ip || null,
          country: null,
          asn: null,
          summary: "The licensed geolocation databases could not be read at this time.",
          answer: "The licensed geolocation databases could not be read at this time.",
          confidence: 0,
          source: "DB-IP Lite",
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 503);
      }
    }
    if (path === "/url-scan" || path.startsWith("/url-scan/")) {
      let scanUrl = "";
      try {
        const raw = rawFor(path, "/url-scan", q, ["url", "link", "target", "query", "question", "q"]);
        const direct = q.get("url");
        scanUrl = direct ? declaredScanInput(direct, extractUrl) : extractUrl(raw, "");
        if (!scanUrl) return json({ error: "A URL is required", safe: null, verdict: "unknown" }, 400);
        const result = await cachedScan(scanUrl, urlScan);
        return json({ ...result, input_url: scanUrl }, 200, scanCacheSeconds(result), 0);
      } catch (err) {
        return json({
          intent: "URL_SCAN_VERDICT",
          verdict: "unknown",
          url: scanUrl,
          safe: null,
          risk: "unknown",
          summary: `The URL ${scanUrl} could not be assessed at this time.`,
          confidence: 0,
          confidence_kind: "No completed evidence available",
          source: "URL reputation/transport check could not complete",
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 160)
        }, 200, 0);
      }
    }
    if (path === "/extract" || path.startsWith("/extract/")) {
      let params, pathSource;
      try {
        params = await extractionParams(request, q);
        pathSource = path.startsWith("/extract/") ? decodeURIComponent(path.slice("/extract/".length)) : undefined;
      } catch (error) {
        return json({ error: error.message, code: "invalid_request", brief: "", confidence: 0 }, error.status || 400);
      }
      const result = await extractRequest(params, pathSource);
      return json(result.body, result.status);
    }
    return json({ error: "not found", usage: "/ssl-check?domain=, /ip-geolocate?ip=, /url-scan?url= or /extract?url=" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
