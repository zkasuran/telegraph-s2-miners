// Network helpers for the intent routes: public-address guard, timed probe, DNS over HTTPS, zip reader, Wikipedia, geocoding.
import dns from "node:dns";
import net from "node:net";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { getJson, cached, UA } from "../util.mjs";
import { chat, parseJsonLoose, allow, llmReady } from "../llm.mjs";

// ---------- public-address guard (the probe and the image fetch only reach the public internet) ----------
export function isPublicIp(ip) {
  const v = net.isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 192 && b === 0) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (mapped) return isPublicIp(mapped[1]);
    if (s === "::" || s === "::1" || /^f[cd]/.test(s) || /^fe[89ab]/.test(s) || s.startsWith("ff")) return false;
    return true;
  }
  return false;
}

async function resolvePublic(host) {
  const addrs = await dns.promises.lookup(host, { all: true });
  if (!addrs.length) throw Object.assign(new Error("no_address"), { code: "no_address" });
  for (const a of addrs) if (!isPublicIp(a.address)) throw Object.assign(new Error("blocked_address"), { code: "blocked" });
  return addrs.sort((x, y) => x.family - y.family);
}

// One request with timings. The connection goes to an address that was checked first. Redirects are followed by the caller.
export function probeOnce(urlStr, { method = "GET", timeout = 9000, headers = {}, maxBytes = 0, legacyTls = false } = {}) {
  return new Promise((resolve, reject) => {
    let u;
    try { u = new URL(urlStr); } catch { return reject(Object.assign(new Error("bad_url"), { code: "bad_url" })); }
    if (!/^https?:$/.test(u.protocol)) return reject(Object.assign(new Error("bad_scheme"), { code: "bad_scheme" }));
    const port = Number(u.port || (u.protocol === "https:" ? 443 : 80));
    if (![80, 443, 8080, 8443, 8000, 3000].includes(port)) return reject(Object.assign(new Error("blocked_port"), { code: "blocked" }));
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (net.isIP(host) && !isPublicIp(host)) return reject(Object.assign(new Error("blocked_address"), { code: "blocked" }));
    const t0 = performance.now();
    const tm = { dns: null, connect: null, tls: null, ttfb: null, total: null };
    let ip = null, tlsInfo = null;
    const lookup = (hostname, options, cb) => {
      const t = performance.now();
      resolvePublic(hostname).then((addrs) => {
        tm.dns = performance.now() - t; ip = addrs[0].address;
        if (options && options.all) cb(null, addrs.map((x) => ({ address: x.address, family: x.family })));
        else cb(null, addrs[0].address, addrs[0].family);
      }, (e) => cb(e));
    };
    const mod = u.protocol === "https:" ? https : http;
    const opts = { method, host, port, path: u.pathname + u.search, headers: { "user-agent": UA, accept: "*/*", ...headers }, lookup, timeout, servername: net.isIP(host) ? undefined : host };
    if (u.protocol === "https:" && legacyTls === "cert") opts.rejectUnauthorized = false;
    else if (u.protocol === "https:" && legacyTls) Object.assign(opts, { ciphers: "ALL:@SECLEVEL=0", minVersion: "TLSv1", rejectUnauthorized: false });
    const req = mod.request(opts, (res) => {
      tm.ttfb = performance.now() - t0;
      const chunks = []; let n = 0;
      const finish = () => {
        tm.total = performance.now() - t0;
        resolve({ status: res.statusCode, headers: res.headers, timings: tm, ip, tls: tlsInfo, body: Buffer.concat(chunks), legacyTls });
      };
      if (!maxBytes || method === "HEAD") { res.destroy(); finish(); return; }
      res.on("data", (c) => { n += c.length; if (n <= maxBytes) chunks.push(c); else { res.destroy(); } });
      res.on("end", finish); res.on("close", () => { if (!res.complete && n > maxBytes) finish(); });
      res.on("error", () => finish());
    });
    req.on("socket", (sock) => {
      sock.on("connect", () => { tm.connect = performance.now() - t0 - (tm.dns || 0); });
      sock.on("secureConnect", () => {
        tm.tls = performance.now() - t0 - (tm.dns || 0) - (tm.connect || 0);
        try { const c = sock.getPeerCertificate?.() || {}; tlsInfo = { protocol: sock.getProtocol(), cipher: sock.getCipher?.()?.name, authorized: sock.authorized, subject: c.subject?.CN, issuer: c.issuer?.O || c.issuer?.CN, validTo: c.valid_to }; } catch { /* no certificate details */ }
      });
    });
    req.on("timeout", () => req.destroy(Object.assign(new Error("timeout"), { code: "timeout" })));
    req.on("error", (e) => reject(e));
    req.end();
  });
}

export async function safeFetch(urlStr, opts = {}) {
  let url = urlStr; const chain = [];
  for (let i = 0; i < 5; i++) {
    const r = await probeOnce(url, opts);
    chain.push({ url, status: r.status });
    if (r.status >= 300 && r.status < 400 && r.headers.location) { url = new URL(r.headers.location, url).toString(); continue; }
    return { ...r, finalUrl: url, chain };
  }
  throw Object.assign(new Error("too_many_redirects"), { code: "redirects" });
}

export const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

// ---------- DNS over HTTPS ----------
const RR = { 1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT", 28: "AAAA", 33: "SRV", 43: "DS", 46: "RRSIG", 48: "DNSKEY", 257: "CAA" };
export const RCODE = ["NOERROR", "FORMERR", "SERVFAIL", "NXDOMAIN", "NOTIMP", "REFUSED"];
export async function doh(name, type = "A", resolver = "cloudflare") {
  const url = resolver === "google" ? `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}` : `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  const d = await getJson(url, { headers: { accept: "application/dns-json" }, timeout: 6000, retries: 1 });
  return { resolver, status: d.Status, rcode: RCODE[d.Status] || String(d.Status), ad: !!d.AD, answers: (d.Answer || []).map((a) => ({ name: a.name, type: RR[a.type] || String(a.type), ttl: a.TTL, data: String(a.data) })), authority: (d.Authority || []).map((a) => ({ name: a.name, type: RR[a.type] || String(a.type), ttl: a.TTL, data: String(a.data) })) };
}
export async function dohBoth(name, type) {
  const [c, g] = await Promise.allSettled([doh(name, type, "cloudflare"), doh(name, type, "google")]);
  return { cloudflare: c.status === "fulfilled" ? c.value : null, google: g.status === "fulfilled" ? g.value : null };
}
export const txtValue = (data) => String(data).replace(/^"|"$/g, "").replace(/"\s+"/g, "");

// ---------- zip (central directory) ----------
export function zipEntries(buf) {
  let i = buf.length - 22;
  while (i >= 0 && buf.readUInt32LE(i) !== 0x06054b50) i--;
  if (i < 0) throw new Error("not_a_zip");
  const count = buf.readUInt16LE(i + 10); let p = buf.readUInt32LE(i + 16);
  const out = new Map();
  for (let k = 0; k < count; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28), elen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), lho = buf.readUInt32LE(p + 42);
    out.set(buf.toString("utf8", p + 46, p + 46 + nlen), { method, csize, usize, lho });
    p += 46 + nlen + elen + clen;
  }
  return out;
}
export function zipRead(buf, e) {
  const nlen = buf.readUInt16LE(e.lho + 26), elen = buf.readUInt16LE(e.lho + 28);
  const start = e.lho + 30 + nlen + elen;
  const data = buf.subarray(start, start + e.csize);
  return e.method === 0 ? data : zlib.inflateRawSync(data);
}

export async function fetchBuf(url, { timeout = 20000, headers = {} } = {}) {
  const res = await fetch(url, { headers: { "user-agent": UA, ...headers }, signal: AbortSignal.timeout(timeout), redirect: "follow" });
  if (!res.ok) throw Object.assign(new Error(`http ${res.status}`), { status: res.status });
  return Buffer.from(await res.arrayBuffer());
}
export const cachedBuf = (url, ttlMs, opts) => cached(`buf:${url}`, ttlMs, () => fetchBuf(url, opts));
export const cachedText = (url, ttlMs, opts) => cached(`txt:${url}`, ttlMs, async () => (await fetchBuf(url, opts)).toString("utf8"));

// ---------- Wikipedia ----------
export async function wikiExtracts(query, { n = 3, chars = 1400 } = {}) {
  const u = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${n}&prop=extracts&exintro=1&explaintext=1&exchars=${chars}&exlimit=${n}&format=json&origin=*`;
  const d = await cached(`wiki:${query}`, 3600e3, () => getJson(u, { timeout: 7000, retries: 1 }));
  return Object.values(d.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => ({ title: p.title, url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`, extract: String(p.extract || "").trim() })).filter((p) => p.extract);
}

// ---------- geocoding ----------
export async function geocode(place) {
  const parts = String(place).split(/,|\bin\b/).map((s) => s.trim()).filter(Boolean);
  const name = parts[0]; if (!name) return null;
  const hints = parts.slice(1).map((h) => h.toLowerCase());
  const d = await cached(`geo:${name.toLowerCase()}`, 24 * 3600e3, () => getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=10&language=en&format=json`, { timeout: 7000, retries: 1 }));
  const rs = d.results || [];
  const score = (r) => hints.filter((h) => [r.admin1, r.admin2, r.country, r.country_code].some((x) => x && (x.toLowerCase() === h || (h.length > 3 && x.toLowerCase().includes(h))))).length;
  const best = rs.map((r, i) => ({ r, i, s: score(r) })).sort((a, b) => b.s - a.s || a.i - b.i)[0]?.r;
  return best ? { name: best.name, admin1: best.admin1, country: best.country, cc: best.country_code, lat: best.latitude, lon: best.longitude, tz: best.timezone, pop: best.population } : null;
}

// ---------- slot extraction: regexes first, a short model call when the phrasing is unusual ----------
export async function extractSlots(text, schema, ctx = {}) {
  if (!llmReady() || !allow(ctx.ip || "x")) return null;
  try {
    const r = await chat({ system: `Extract fields from the request. Return one JSON object with exactly these keys (use null when absent): ${schema}. No commentary.`, user: text.slice(0, 2500), maxTokens: 160, temperature: 0, json: true, timeout: 9000 });
    return parseJsonLoose(r.text);
  } catch { return null; }
}

export const isoDay = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => isoDay(new Date(Date.parse(iso + "T00:00:00Z") + n * 86400e3));
export const num = (x, d = 1) => (x === null || x === undefined || !isFinite(x) ? null : Number(Number(x).toFixed(d)));
export const WMO = { 0: "clear sky", 1: "mainly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "rime fog", 51: "light drizzle", 53: "moderate drizzle", 55: "dense drizzle", 56: "freezing drizzle", 57: "dense freezing drizzle", 61: "slight rain", 63: "moderate rain", 65: "heavy rain", 66: "freezing rain", 67: "heavy freezing rain", 71: "slight snow", 73: "moderate snow", 75: "heavy snow", 77: "snow grains", 80: "slight rain showers", 81: "moderate rain showers", 82: "violent rain showers", 85: "slight snow showers", 86: "heavy snow showers", 95: "thunderstorm", 96: "thunderstorm with slight hail", 99: "thunderstorm with heavy hail" };
