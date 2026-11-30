// Evidence-only upgrade of the deployed GuardWire IP-reputation route.
// Source permissions and exact clauses are recorded in SOURCES.card.json.
import ianaRecords from "./iana-special.js";

const UA = "telegraph-guardwire-miner/2.0 (+https://github.com/zkasuran/telegraph-guardwire-miner; public-source IP reputation)";
const HOUR = 3600000;
const DAY = 24 * HOUR;
const FEEDS = new Map();
const DNS_CACHE = new Map();
const REPORT_CACHE = new Map();
let reportCooldown = 0;
const SERVICES = [
  { kind: "ssh", label: "SSH attacks", scope: "publisher-reported SSH attacks in its 48-hour export", minimum: 100 },
  { kind: "webbrute", label: "Web-login brute-force attacks", scope: "publisher-reported web-login brute-force attacks in its 48-hour export", minimum: 100 },
  { kind: "bots", label: "Bot/RFI/spam reports (unspecified subtype)", scope: "48-hour combined RFI, REG-bot, IRC-bot or forum/wiki-spam reports; not a specific botnet attribution", minimum: 100 },
  { kind: "strong", label: "Persistent attack-report history", scope: "publisher strongips criteria: IP older than two months and more than 5,000 attacks; not an exact count or current attack claim", minimum: 20 }
];
const URLS = {
  drop4: "https://www.spamhaus.org/drop/drop_v4.json",
  drop6: "https://www.spamhaus.org/drop/drop_v6.json",
  asndrop: "https://www.spamhaus.org/drop/asndrop.json",
  tor: "https://check.torproject.org/exit-addresses",
  cins: "https://cinsscore.com/list/ci-badguys.txt",
  blocklist: "https://lists.blocklist.de/lists/all.txt",
  ssh: "https://lists.blocklist.de/lists/ssh.txt",
  webbrute: "https://lists.blocklist.de/lists/bruteforcelogin.txt",
  bots: "https://lists.blocklist.de/lists/bots.txt",
  strong: "https://lists.blocklist.de/lists/strongips.txt"
};

function parseIp(value) {
  if (typeof value !== "string" || !value) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(value)) {
    const p = value.split(".");
    if (p.some(x => !/^(0|[1-9]\d{0,2})$/.test(x) || Number(x) > 255)) return null;
    return { ip: value, family: 4, bits: 32, n: p.reduce((n, x) => (n << 8n) | BigInt(x), 0n) };
  }
  if (!value.includes(":") || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  // Validate dotted suffixes before URL's IPv4 canonicalization can reinterpret them.
  if (value.includes(".") && !parseIp(value.slice(value.lastIndexOf(":") + 1))) return null;
  try {
    const ip = new URL(`http://[${value}]/`).hostname.slice(1, -1);
    const halves = ip.split("::");
    const h = halves[0] ? halves[0].split(":") : [];
    const t = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    const groups = halves.length === 2 ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
    if (groups.length !== 8) return null;
    return { ip, family: 6, bits: 128, n: groups.reduce((n, x) => (n << 16n) | BigInt(`0x${x}`), 0n) };
  } catch { return null; }
}

export function extractReputationIp(raw) {
  const s = String(raw || "").trim();
  const direct = parseIp(s.replace(/^\[|\]$/g, ""));
  if (direct) return direct.ip;
  // Whole tokens prevent extracting 8.8.8.8 from an invalid 999.8.8.8.
  for (const token of s.split(/\s+/)) {
    const candidate = token.replace(/^[\[({"']+|[\])},;!?"']+$/g, "").replace(/['’]s$/i, "").replace(/\.$/, "");
    if (!candidate.includes(":") && !/^\d+\.\d+\.\d+\.\d+$/.test(candidate)) continue;
    const parsed = parseIp(candidate);
    if (parsed) return parsed.ip;
    if (/^[0-9a-fA-F:.]+$/.test(candidate)) return { invalid: candidate };
  }
  return { invalid: s.slice(0, 128) };
}

function cidrParts(cidr) {
  const [ip, mask] = String(cidr).split("/");
  const parsed = parseIp(ip);
  const prefix = Number(mask);
  if (!parsed || !/^\d+$/.test(mask || "") || prefix < 0 || prefix > parsed.bits) return null;
  return { ...parsed, prefix };
}

function inCidr(ip, cidr) {
  const net = cidrParts(cidr);
  return !!net && ip.family === net.family && (ip.n >> BigInt(ip.bits - net.prefix)) === (net.n >> BigInt(net.bits - net.prefix));
}

function specialPurpose(ip) {
  const matches = ianaRecords.filter(r => inCidr(ip, r.cidr));
  matches.sort((a, b) => Number(b.cidr.split("/")[1]) - Number(a.cidr.split("/")[1]));
  // Longest-prefix selection respects globally reachable exceptions such as 192.0.0.9/32.
  return matches[0]?.global === false ? matches[0] : null;
}

export function parseDrop(text, kind, now = Date.now()) {
  const rows = text.trim().split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  const metadata = rows.pop();
  if (metadata?.type !== "metadata" || !Number.isInteger(metadata.records) || metadata.records !== rows.length || !rows.length || !Number.isFinite(metadata.timestamp) || typeof metadata.copyright !== "string") throw new Error("invalid or incomplete DROP feed");
  const age = now - metadata.timestamp * 1000;
  // The publisher timestamp is the snapshot's time, not this request's time.
  if (age < -HOUR || age > 7 * DAY) throw new Error("DROP snapshot outside seven-day freshness limit");
  const prefixes = new Map();
  for (const row of rows) {
    if (kind === "asndrop") {
      if (!Number.isInteger(row.asn) || row.asn <= 0) throw new Error("invalid ASN record");
    } else {
      const parsed = cidrParts(row.cidr);
      if (!parsed || parsed.family !== (kind === "drop4" ? 4 : 6) || typeof row.sblid !== "string") throw new Error("invalid DROP prefix record");
      if (!prefixes.has(parsed.prefix)) prefixes.set(parsed.prefix, new Map());
      prefixes.get(parsed.prefix).set((parsed.n >> BigInt(parsed.bits - parsed.prefix)).toString(), row);
    }
  }
  return { rows, metadata, prefixes };
}

function dropMatch(snapshot, ip) {
  if (!snapshot) return null;
  for (let p = ip.bits; p >= 0; p--) {
    const row = snapshot.prefixes.get(p)?.get((ip.n >> BigInt(ip.bits - p)).toString());
    if (row) return row;
  }
  return null;
}

export function freshFeedSnapshot(kind, snapshot, now = Date.now()) {
  if (!snapshot) return null;
  const stamp = snapshot.metadata ? snapshot.metadata.timestamp * 1000 : Date.parse(snapshot.snapshot_at);
  const limit = snapshot.metadata ? 7 * DAY : DAY;
  return Number.isFinite(stamp) && stamp <= now + HOUR && now - stamp <= limit ? snapshot : null;
}

export function parseTor(text, now = Date.now()) {
  const byIp = new Map();
  const families = new Set();
  let fingerprint = null;
  let newest = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("ExitNode ")) {
      fingerprint = line.slice(9).trim();
      if (!/^[0-9A-F]{40}$/i.test(fingerprint)) throw new Error("invalid Tor fingerprint");
    } else if (line.startsWith("ExitAddress ")) {
      const m = line.match(/^ExitAddress (\S+) (\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/);
      const ip = m && parseIp(m[1]);
      const stamp = m && Date.parse(`${m[2]}T${m[3]}Z`);
      if (!ip || !fingerprint || !Number.isFinite(stamp) || stamp > now + HOUR) throw new Error("invalid Tor observation");
      newest = Math.max(newest, stamp);
      if (stamp > now || now - stamp > DAY) continue;
      families.add(ip.family);
      const previous = byIp.get(ip.ip) || [];
      previous.push({ fingerprint, observed_at: new Date(stamp).toISOString() });
      byIp.set(ip.ip, previous);
    }
  }
  if (!newest || now - newest > DAY || !byIp.size) throw new Error("missing or stale Tor observations");
  for (const records of byIp.values()) records.sort((a, b) => b.observed_at.localeCompare(a.observed_at));
  return { byIp, families: [...families], newest: new Date(newest).toISOString() };
}

export function freshTorSnapshot(snapshot, now = Date.now()) {
  if (!snapshot || now - Date.parse(snapshot.newest) > DAY) return null;
  const byIp = new Map();
  const families = new Set();
  for (const [ip, observations] of snapshot.byIp) {
    const recent = observations.filter(row => Date.parse(row.observed_at) <= now && now - Date.parse(row.observed_at) <= DAY);
    if (recent.length) {
      byIp.set(ip, recent);
      families.add(parseIp(ip).family);
    }
  }
  // Recheck elapsed time when using a cached snapshot, not only when parsing it.
  return byIp.size ? { ...snapshot, byIp, families: [...families] } : null;
}

export function parseActivity(text, modified, now = Date.now(), minimumRecords = 1000) {
  const timestamp = Date.parse(modified || "");
  if (!Number.isFinite(timestamp) || timestamp > now + HOUR || now - timestamp > DAY) throw new Error("missing or stale activity-feed timestamp");
  const byIp = new Set(), families = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const ip = parseIp(line.trim());
    if (!ip) throw new Error("invalid activity-feed address");
    byIp.add(ip.ip);
    families.add(ip.family);
  }
  // Fail closed on unexpectedly tiny responses. This is a validation policy,
  // not a publisher assertion of completeness or an individual report count.
  if (byIp.size < minimumRecords) throw new Error("unexpectedly small activity snapshot");
  return { byIp, families: [...families], snapshot_at: new Date(timestamp).toISOString(), record_count: byIp.size };
}

async function torMirror() {
  // CollecTor is an official, CC0 Tor data archive, not a third-party blocklist.
  // Discover one recent snapshot from the publisher's index; never guess a date.
  const base = "https://collector.torproject.org/recent/exit-lists/";
  const directory = await fetch(base, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(2500) });
  if (!directory.ok) throw new Error(`Tor mirror index HTTP ${directory.status}`);
  const html = await directory.text();
  if (html.length > 200000) throw new Error("oversized Tor mirror index");
  const names = [...new Set([...html.matchAll(/href="(\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d)"/g)].map(m => m[1]))]
    .filter(name => {
      const iso = name.replace(/^(\d{4}-\d\d-\d\d)-(\d\d)-(\d\d)-(\d\d)$/, "$1T$2:$3:$4Z");
      const time = Date.parse(iso);
      return Number.isFinite(time) && new Date(time).toISOString().replace(".000Z", "Z") === iso && time <= Date.now() && Date.now() - time <= DAY;
    }).sort();
  if (!names.length) throw new Error("no current Tor mirror snapshot");
  const url = base + names[names.length - 1];
  const response = await fetch(url, { headers: { "user-agent": UA, accept: "text/plain" }, signal: AbortSignal.timeout(3500) });
  if (!response.ok) throw new Error(`Tor mirror HTTP ${response.status}`);
  // Keep the exact mirror URL in the cached envelope for audit attribution.
  const headers = new Headers(response.headers);
  headers.set("x-source-url", url);
  return new Response(response.body, { status: response.status, headers });
}

async function downloadFeed(kind, ttl, activity) {
  try {
    const response = await fetch(URLS[kind], { headers: { "user-agent": UA, accept: kind === "tor" || activity ? "text/plain" : "application/json" }, signal: AbortSignal.timeout(kind === "tor" ? 2000 : 3500), cf: { cacheTtl: ttl / 1000, cacheEverything: true } });
    if (kind === "tor") {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.clone().text();
      if (text.length > 2000000) throw new Error("feed exceeds size limit");
      parseTor(text); // Corrupt or stale primary snapshots also allow one mirror attempt.
    }
    return response;
  } catch (error) {
    if (kind !== "tor") throw error;
    return torMirror();
  }
}

async function feed(kind) {
  const hit = FEEDS.get(kind);
  const activity = ["cins", "blocklist", ...SERVICES.map(s => s.kind)].includes(kind);
  const ttl = activity ? HOUR / 2 : HOUR;
  if (hit && Date.now() - hit.at < (hit.value ? ttl : 60000)) {
    if (!hit.value) return null; // Failed refreshes retain the one-minute backoff.
    const usable = kind === "tor" ? freshTorSnapshot(hit.value) : freshFeedSnapshot(kind, hit.value);
    // Publisher/event expiry takes precedence over the memo refresh timer.
    // An expired value gets one coalesced refresh, rather than a long unknown gap.
    if (usable) return usable;
  }
  if (hit?.inflight) return hit.inflight;
  const inflight = (async () => {
    try {
      const cache = globalThis.caches?.default;
      const key = new Request(`https://telegraph-guard.margyn.workers.dev/__source-cache/${kind === "tor" ? "v5" : "v4"}/${kind}`);
      let response = cache ? await cache.match(key).catch(() => null) : null;
      let fetchedAt = response?.headers.get("x-source-fetched-at");
      let fromCache = !!response;
      // A bad shared snapshot must not mask a healthy publisher for the whole TTL.
      // There is at most one recovery fetch, and failures are backed off for a minute.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (!response) {
            response = await downloadFeed(kind, ttl, activity);
            fetchedAt = new Date().toISOString();
          }
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const text = await response.text();
          if (text.length > 2000000) throw new Error("feed exceeds size limit");
          const length = response.headers.get("content-length");
          if (!fromCache && !response.headers.get("content-encoding") && length && Number(length) !== new TextEncoder().encode(text).length) throw new Error("incomplete source body");
          const modified = response.headers.get("last-modified");
           const parsed = kind === "tor" ? parseTor(text) : activity ? parseActivity(text, modified, Date.now(), SERVICES.find(s => s.kind === kind)?.minimum || 1000) : parseDrop(text, kind);
           const sourceUrl = response.headers.get("x-source-url") || URLS[kind];
           const value = { ...parsed, fetched_at: fetchedAt, url: sourceUrl };
           if (cache && !fromCache) await cache.put(key, new Response(text, { headers: { "cache-control": `public, max-age=${ttl / 1000}`, "x-source-fetched-at": fetchedAt, "x-source-url": sourceUrl, ...(modified ? { "last-modified": modified } : {}) } })).catch(() => {});
          FEEDS.set(kind, { at: Date.now(), value });
          return value;
        } catch (error) {
          if (!fromCache) throw error;
          await cache.delete(key).catch(() => {});
          response = null;
          fromCache = false;
        }
      }
      throw new Error("shared-cache recovery failed");
    } catch (error) {
      FEEDS.set(kind, { at: Date.now(), value: null, error: String(error.message || error).slice(0, 160) });
      return null;
    }
  })();
  FEEDS.set(kind, { at: hit?.at || 0, value: hit?.value, inflight });
  return inflight;
}

function reverseName(ip) {
  if (ip.family === 4) return ip.ip.split(".").reverse().join(".") + ".in-addr.arpa";
  return ip.n.toString(16).padStart(32, "0").split("").reverse().join(".") + ".ip6.arpa";
}

async function dns(name, type) {
  const key = `${name}|${type}`;
  const hit = DNS_CACHE.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  for (const base of ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"]) {
    try {
      const r = await fetch(`${base}?name=${encodeURIComponent(name)}&type=${type}`, { headers: { accept: "application/dns-json", "user-agent": UA }, signal: AbortSignal.timeout(2500) });
      if (!r.ok) continue;
      const d = await r.json();
      if ((d.Status !== 0 && d.Status !== 3) || d.TC || !d.Question?.some(q => q.name.replace(/\.$/, "").toLowerCase() === name.toLowerCase() && q.type === type)) continue;
      const records = (d.Answer || []).filter(a => a.type === type && String(a.name || "").replace(/\.$/, "").toLowerCase() === name.toLowerCase());
      const value = { answers: records.map(a => String(a.data).replace(/^"|"$/g, "")), status: d.Status, source: r.url || base, fetched_at: new Date().toISOString() };
      const ttl = records.length ? Math.max(0, Math.min(300, ...records.map(a => Number(a.TTL) || 0))) : 30;
      DNS_CACHE.delete(key);
      DNS_CACHE.set(key, { value, expires: Date.now() + ttl * 1000 });
      if (DNS_CACHE.size > 512) DNS_CACHE.delete(DNS_CACHE.keys().next().value);
      return value;
    } catch {}
  }
  return null;
}

async function network(ip) {
  const reversed = reverseName(ip);
  const originName = ip.family === 4 ? `${ip.ip.split(".").reverse().join(".")}.origin.asn.cymru.com` : `${reversed.replace(/\.ip6\.arpa$/, "")}.origin6.asn.cymru.com`;
  const origin = await dns(originName, 16);
  const rows = (origin?.answers || []).map(s => s.split("|").map(v => v.trim()))
    .filter(f => inCidr(ip, f[1]) && /^\d+(\s+\d+)*$/.test(f[0]) && f[0].split(/\s+/).every(s => Number(s) > 0 && Number(s) <= 4294967295));
  rows.sort((a, b) => Number(b[1].split("/")[1]) - Number(a[1].split("/")[1]));
  const f = rows[0] || [];
  const asns = [...new Set(rows.flatMap(r => r[0].split(/\s+/).map(Number)))];
  const asn = asns[0] || null;
  let asName = null;
  if (asn) {
    const answer = await dns(`AS${asn}.asn.cymru.com`, 16);
      const fields = (answer?.answers[0] || "").split("|").map(s => s.trim());
      asName = Number(fields[0]) === asn ? fields[4]?.replace(/,\s*[A-Z]{2}$/, "") || null : null;
  }
  const ptr = await dns(reversed, 12);
  return { asn, asns, as_name: asName, bgp_prefix: f[1] || null, registry_country: /^[A-Z]{2}$/.test(f[2] || "") ? f[2] : null, registry: f[3] || null, hostname: ptr?.answers[0]?.replace(/\.$/, "") || null,
    source_checks: [{ query: originName, record_type: "TXT", status: origin ? "available" : "unavailable", ...(origin ? { source: origin.source, fetched_at: origin.fetched_at, dns_status: origin.status } : {}) },
      { query: reversed, record_type: "PTR", status: ptr ? "available" : "unavailable", ...(ptr ? { source: ptr.source, fetched_at: ptr.fetched_at, dns_status: ptr.status } : {}) }] };
}

function check(kind, data, listed) {
  const cached = data || FEEDS.get(kind)?.value;
  const stamp = cached ? kind === "tor" ? Date.parse(cached.newest) : cached.metadata ? cached.metadata.timestamp * 1000 : Date.parse(cached.snapshot_at) : NaN;
  const limit = kind === "tor" || !cached?.metadata ? DAY : 7 * DAY;
  const expired = !!cached && !data && Number.isFinite(stamp) && Date.now() - stamp > limit;
  return {
    source: URLS[kind], status: data ? "available" : "unavailable", listed: data ? listed : null,
    ...(data && data.url !== URLS[kind] ? { retrieval_source: data.url } : {}),
    ...(!data && FEEDS.get(kind)?.error ? { error: FEEDS.get(kind).error } : {}),
    ...(Number.isFinite(stamp) ? { freshness_limit_seconds: limit / 1000, valid_until: new Date(stamp + limit).toISOString() } : {}),
    ...(expired ? { error: "publisher evidence expired before answer construction", expired_snapshot_at: new Date(stamp).toISOString() } : {}),
    ...(data ? { fetched_at: data.fetched_at, snapshot_at: kind === "tor" ? data.newest : data.snapshot_at || new Date(data.metadata.timestamp * 1000).toISOString(), ...(data.metadata ? { copyright: data.metadata.copyright, terms: data.metadata.terms } : {}), ...(data.record_count ? { snapshot_record_count: data.record_count, observed_address_families: data.families } : {}) } : {})
  };
}

export function parseReportCounts(body) {
  // Missing, null, negative or nonintegral values never turn into zero reports.
  if (!body || typeof body !== "object" || Array.isArray(body) || body.error) throw new Error("invalid report response");
  const parse = value => {
    if (typeof value === "string" && /^(0|[1-9]\d*)$/.test(value)) value = Number(value);
    if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid report count");
    return value;
  };
  return { attacks: parse(body.attacks), reports: parse(body.reports) };
}

async function reportHistory(ip) {
  // Fixed completed-hour window and one-hour cache match the publisher's cache guidance.
  const end = Math.floor(Date.now() / HOUR) * 3600;
  const start = end - 86400;
  const url = `https://api.blocklist.de/api.php?ip=${encodeURIComponent(ip.ip)}&start=${start}&end=${end}&format=json`;
  const key = `${ip.ip}|${end}`;
  const base = { source: url, window_start: new Date(start * 1000).toISOString(), window_end: new Date(end * 1000).toISOString(),
    scope: "blocklist.de reported attacks and reports for this exact IP in the stated 24-hour window; not unique victims, an AbuseIPDB score, or proof of operator responsibility" };
  const hit = REPORT_CACHE.get(key);
  if (hit?.inflight) return hit.inflight;
  if (hit && hit.expires > Date.now()) return hit.value;
  if (reportCooldown > Date.now()) return { ...base, status: "unavailable", attacks: null, reports: null, error: "publisher rate-limit cooldown" };
  const inflight = (async () => {
    try {
      const cache = globalThis.caches?.default;
      const cacheKey = new Request(url);
      let response = cache ? await cache.match(cacheKey).catch(() => null) : null;
      let cached = !!response, value;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (!response) response = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(3000) });
          if (response.status === 429) {
            const retry = Number(response.headers.get("retry-after"));
            const dateRetry = Date.parse(response.headers.get("retry-after") || "") - Date.now();
            reportCooldown = Date.now() + Math.max(300000, Number.isFinite(retry) ? retry * 1000 : Number.isFinite(dateRetry) ? dateRetry : 0);
          }
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const text = await response.text();
          if (text.length > 4096) throw new Error("oversized report response");
          const counts = parseReportCounts(JSON.parse(text));
          const fetched = cached ? response.headers.get("x-source-fetched-at") : new Date().toISOString();
          if (!Number.isFinite(Date.parse(fetched || "")) || Date.parse(fetched) > Date.now() + HOUR || Date.now() - Date.parse(fetched) > HOUR) throw new Error("invalid or stale report cache");
          value = { ...base, ...counts, status: "available", fetched_at: fetched };
          if (cache && !cached) await cache.put(cacheKey, new Response(text, { headers: { "cache-control": "public, max-age=3600", "x-source-fetched-at": fetched } })).catch(() => {});
          break;
        } catch (error) {
          if (!cached) throw error;
          await cache.delete(cacheKey).catch(() => {});
          response = null;
          cached = false;
        }
      }
      if (!value) throw new Error("report-cache recovery failed");
      REPORT_CACHE.delete(key);
      REPORT_CACHE.set(key, { value, expires: (end + 3600) * 1000 });
      if (REPORT_CACHE.size > 512) REPORT_CACHE.delete(REPORT_CACHE.keys().next().value);
      return value;
    } catch (error) {
      const value = { ...base, status: "unavailable", attacks: null, reports: null, error: String(error.message || error).slice(0, 160) };
      REPORT_CACHE.set(key, { value, expires: Date.now() + 60000 });
      if (REPORT_CACHE.size > 512) REPORT_CACHE.delete(REPORT_CACHE.keys().next().value);
      return value;
    }
  })();
  REPORT_CACHE.set(key, { inflight });
  return inflight;
}

export function parseServiceReports(answers, ip, now = Date.now()) {
  const observations = [];
  for (const answer of answers) {
    // Bind the publisher's TXT record to the requested IP, not just its DNS name.
    const m = answer.match(/^Infected System \(Service: ([a-z0-9-]+), Last-Attack: ([0-9]+)\), see https?:\/\/www\.blocklist\.de\/en\/view\.html\?ip=(\S+)$/);
    const parsed = m && parseIp(m[3]);
    const stamp = m && Number(m[2]) * 1000;
    if (!parsed || parsed.ip !== ip || !Number.isSafeInteger(stamp) || stamp <= 0) throw new Error("invalid or mismatched blocklist.de service record");
    // Old or future-dated publisher events never become current attack claims.
    if (stamp > now || now - stamp > 2 * DAY) continue;
    observations.push({ service: m[1], reported_last_attack: new Date(stamp).toISOString() });
  }
  return observations.sort((a, b) => b.reported_last_attack.localeCompare(a.reported_last_attack));
}

export function freshServiceHistory(history, now = Date.now()) {
  if (history.status !== "available") return history;
  const observations = history.observations.filter(row => {
    const stamp = Date.parse(row.reported_last_attack);
    return Number.isFinite(stamp) && stamp <= now && now - stamp <= 2 * DAY;
  }).map(row => ({ ...row, valid_until: new Date(Date.parse(row.reported_last_attack) + 2 * DAY).toISOString() }));
  return { ...history, listed: observations.length > 0, observations, freshness_limit_seconds: 2 * DAY / 1000 };
}

async function serviceHistory(ip) {
  const scope = "blocklist.de publisher-reported service and last-attack timestamp, restricted to the past 48 hours; not independently verified events or specific botnet attribution";
  if (ip.family !== 4) return { status: "not_supported", listed: null, observations: [], scope, reason: "The documented DNSBL request layout is IPv4; IPv6 coverage is not assumed." };
  const query = `${ip.ip.split(".").reverse().join(".")}.bl.blocklist.de`;
  const result = await dns(query, 16);
  const base = { source: "https://www.blocklist.de/en/rbldns.html", query, record_type: "TXT", scope };
  if (!result) return { ...base, status: "unavailable", listed: null, observations: [] };
  try {
    // This is rerun for every answer even when DNS data remains within its TTL.
    const observations = parseServiceReports(result.answers, ip.ip);
    return { ...base, status: "available", listed: observations.length > 0, observations,
      fetched_at: result.fetched_at, resolver_source: result.source, dns_status: result.status };
  } catch (error) {
    return { ...base, status: "unavailable", listed: null, observations: [], error: String(error.message || error).slice(0, 160) };
  }
}

export async function evidenceIpReputation(input) {
  const ip = parseIp(input);
  if (!ip) throw new Error("invalid IP");
  const special = specialPurpose(ip);
  if (special) return {
    summary: `${ip.ip} is an IANA special-purpose address (${special.name}, ${special.cidr}), marked not globally reachable. Public-source IP reputation is not applicable; no threat-feed lookup was made.`,
    intent: "THREAT_IP_REPUTATION", ip: ip.ip, listed: null, risk: "none", lists: [], tor_exit: null,
    special_use: special.name, special_use_prefix: special.cidr, confidence: 0.95,
    source: `https://www.iana.org/assignments/iana-ipv${ip.family}-special-registry/`,
    attribution: "IANA/IETF special-purpose address registry, CC0 1.0; registry snapshot fetched 2026-11-02.", as_of: new Date().toISOString()
  };
  // Sequential public requests; feeds are coalesced and cached hourly.
  const dropKind = ip.family === 4 ? "drop4" : "drop6";
  let drop = await feed(dropKind);
  let asndrop = await feed("asndrop");
  let tor = freshTorSnapshot(await feed("tor"));
  let cins = await feed("cins");
  let blocklist = await feed("blocklist");
  const net = await network(ip);
  // Service exports update independently of all.txt. Never gate one on another snapshot.
  const services = [];
  for (const definition of SERVICES) {
    const data = await feed(definition.kind);
    services.push({ ...definition, data, hit: !!data?.byIp.has(ip.ip), covered: !!data?.families.includes(ip.family) });
  }
  let history = await reportHistory(ip);
  let serviceReports = await serviceHistory(ip);
  // All upstream awaits are complete. Derive the verdict from evidence that is
  // still valid at this one answer-time boundary, not its earlier retrieval time.
  const answerAt = Date.now();
  drop = freshFeedSnapshot(dropKind, drop, answerAt);
  asndrop = freshFeedSnapshot("asndrop", asndrop, answerAt);
  tor = freshTorSnapshot(tor, answerAt);
  cins = freshFeedSnapshot("cins", cins, answerAt);
  blocklist = freshFeedSnapshot("blocklist", blocklist, answerAt);
  for (const service of services) {
    service.data = freshFeedSnapshot(service.kind, service.data, answerAt);
    service.hit = !!service.data?.byIp.has(ip.ip);
    service.covered = !!service.data?.families.includes(ip.family);
  }
  const historyDeadline = Date.parse(history.window_end) + HOUR;
  if (history.status === "available" && (answerAt >= historyDeadline || answerAt - Date.parse(history.fetched_at) > HOUR)) {
    history = { ...history, status: "unavailable", attacks: null, reports: null, error: "completed-hour report window expired before answer construction" };
  }
  history = { ...history, valid_until: new Date(historyDeadline).toISOString() };
  serviceReports = freshServiceHistory(serviceReports, answerAt);
  const dropHit = dropMatch(drop, ip);
  const asnHits = asndrop ? asndrop.rows.filter(row => net.asns.includes(row.asn)) : [];
  const torRecords = tor?.byIp.get(ip.ip) || [];
  const torCovered = !!tor && tor.families.includes(ip.family);
  const lists = [];
  if (dropHit) lists.push(`Spamhaus ${ip.family === 4 ? "DROP" : "DROPv6"} (${dropHit.cidr}, ${dropHit.sblid})`);
  for (const hit of asnHits) lists.push(`Spamhaus ASN-DROP (AS${hit.asn}${hit.asname ? ` ${hit.asname}` : ""})`);
  const complete = !!drop && !!asndrop && net.asns.length > 0;
  const listed = lists.length ? true : complete ? false : null;
  const cinsCovered = !!cins && cins.families.includes(ip.family);
  const blocklistCovered = !!blocklist && blocklist.families.includes(ip.family);
  const cinsHit = cins?.byIp.has(ip.ip) || false;
  const blocklistHit = blocklist?.byIp.has(ip.ip) || false;
  const reportCategories = services.filter(s => s.hit).map(s => s.label);
  const servicePositive = serviceReports.listed === true;
  const historyPositive = history.status === "available" && (history.attacks > 0 || history.reports > 0);
  const activityListed = cinsHit || blocklistHit || services.some(s => s.hit) ? true : cinsCovered && blocklistCovered && services.every(s => s.covered) ? false : null;
  const risk = listed || activityListed || historyPositive || servicePositive ? "high" : complete && torCovered && cinsCovered && blocklistCovered && services.every(s => s.covered) && history.status === "available" && !torRecords.length ? "low" : "unknown";
  const assessment = risk === "high" ? "adverse_source_evidence" : torRecords.length ? "tor_exit_association" : risk === "low" ? "no_adverse_listing_in_checked_sources" : "insufficient_coverage";
  let summary = `${ip.ip}: ${risk === "high" ? "high source-scoped risk from adverse public-source evidence" : torRecords.length ? "Tor exit association observed; malicious-activity risk unknown" : risk === "low" ? "low risk within the checked sources only" : "overall risk unknown; incomplete source coverage"}.`;
  // Put the evidence supporting the assessment before routine negative checks.
  if (history.status === "available") summary += ` blocklist.de: ${history.attacks} reported attacks, ${history.reports} reports (${history.window_start} to ${history.window_end}); these are publisher counts, not independently verified events.`;
  else summary += " blocklist.de 24-hour attack/report counts unavailable.";
  if (servicePositive) summary += ` blocklist.de DNS service history: ${serviceReports.observations.slice(0, 4).map(r => `${r.service}, reported last attack ${r.reported_last_attack}`).join("; ")}. These are publisher reports, not independently verified activity or botnet identity.`;
  if (reportCategories.length) summary += ` Source-reported categories: ${reportCategories.join("; ")}. The combined bot/RFI/spam category does not identify a specific subtype or botnet; persistent history is a publisher threshold, not an exact current count.`;
  if (listed) summary += ` Do-not-route matches: ${lists.join("; ")}.`;
  else summary += complete ? ` No match in checked Spamhaus ${ip.family === 4 ? "DROP" : "DROPv6"} or ASN-DROP snapshots.` : " Spamhaus do-not-route result unknown: incomplete feed/origin-AS coverage.";
  if (cinsHit) summary += ` CINS Army lists this IP under recent Rogue Packet/trusted-alert criteria (snapshot ${cins.snapshot_at}); no individual CINS score is supplied.`;
  if (blocklistHit) summary += ` blocklist.de all.txt lists this IP in its 48-hour reported-attack export (snapshot ${blocklist.snapshot_at}).`;
  if (torRecords.length) summary += ` Tor exit observed ${torRecords[0].observed_at}; association is not proof of malware or operator culpability.`;
  else summary += torCovered ? " No Tor exit match in the checked past-24-hour observations." : ` Tor exit coverage unknown for IPv${ip.family}.`;
  if (net.asn) summary += ` Network: AS${net.asn}${net.as_name ? ` ${net.as_name}` : ""}, ${net.bgp_prefix}; registry country ${net.registry_country || "unknown"}.`;
  if (net.hostname) summary += ` PTR: ${net.hostname}.`;
  summary += " Feed absence does not establish safety. No AbuseIPDB score or specific botnet attribution is asserted. Registry country is not physical geolocation. Per-source snapshot dates, coverage and memberships follow.";
  return {
    summary, intent: "THREAT_IP_REPUTATION", ip: ip.ip, listed, risk, assessment, tor_exit: torCovered ? torRecords.length > 0 : null,
    asn: net.asn, as_name: net.as_name, lists, sbl_reference: dropHit?.sblid || null,
    bgp_prefix: net.bgp_prefix, registry_country: net.registry_country, hostname: net.hostname,
    origin_asns: net.asns, risk_basis: "high: do-not-route, exact-IP activity-feed listing, positive publisher attack/report counts or a dated publisher service report; low: no adverse finding with checked-source coverage, not an overall malicious-activity score",
    activity_listed: activityListed, blocklist_de_reported: blocklistCovered ? blocklistHit : null, cins_army_listed: cinsCovered ? cinsHit : null,
    activity_sources: [blocklistHit ? "blocklist.de 48-hour reported attacks" : null, cinsHit ? "Sentinel IPS CINS Army" : null,
      ...services.filter(s => s.hit).map(s => `blocklist.de ${s.kind} export`)].filter(Boolean),
    reported_attack_categories: reportCategories,
    activity_reported: history.status === "available" ? historyPositive : null,
    blocklist_de_history: history,
    blocklist_de_service_history: serviceReports,
    service_source_checks: services.map(s => ({ ...check(s.kind, s.data, s.hit), listed: s.covered ? s.hit : null, scope: s.scope })),
    network_source_checks: net.source_checks,
    tor_exit_observations: torRecords.slice(0, 4).map(row => ({ ...row, valid_until: new Date(Date.parse(row.observed_at) + DAY).toISOString() })), tor_exit_observation_count: torRecords.length,
    source_checks: [check(dropKind, drop, !!dropHit), { ...check("asndrop", asndrop, !!asnHits.length), listed: asnHits.length ? true : asndrop && net.asns.length ? false : null }, { ...check("tor", tor, !!torRecords.length), listed: torCovered ? !!torRecords.length : null, observed_address_families: tor?.families || [] }, { ...check("blocklist", blocklist, blocklistHit), listed: blocklistCovered ? blocklistHit : null, scope: "publisher-reported attacks in its 48-hour export window; no per-IP count or attack timestamp" }, { ...check("cins", cins, cinsHit), listed: cinsCovered ? cinsHit : null, scope: "recent Rogue Packet score factor or trusted-alert criteria; no individual CINS score" }],
    confidence: listed ? 0.95 : complete ? 0.85 : 0.4,
    source: "Spamhaus do-not-route snapshots; Tor Project TorDNSEL; blocklist.de attack-report exports and per-IP API; Sentinel IPS CINS Army; Team Cymru IP-to-ASN and operator reverse DNS",
    attribution: "Do-not-route data: The Spamhaus Project; snapshot dates, copyright and terms travel in source_checks. Tor data: The Tor Project, CC0 1.0. Attack-report exports, API and DNSBL service history: blocklist.de, publisher-authorized use at own risk (https://www.blocklist.de/en/export.html; https://www.blocklist.de/en/api.html; https://www.blocklist.de/en/rbldns.html). CINS Army: Sentinel IPS, publisher permits parsing and use in any way. Network context: Team Cymru and DNS. No measured abuse-confidence score or comprehensive threat database.",
    as_of: new Date(answerAt).toISOString()
  };
}
