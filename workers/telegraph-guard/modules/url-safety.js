// Original URL safety implementation, grounded in live public sources.
// CERT Polska usage policy: https://cert.pl/en/posts/2020/03/malicious_domains/
import { dnsFreshness } from "./dns-freshness.js";
const UA = "telegraph-guardwire-url-safe/2.0 (+https://github.com/zkasuran/telegraph-guardwire-miner)";
const CERT_URL = "https://hole.cert.pl/domains/v2/domains.txt";
const CERT_POLICY = "https://cert.pl/en/posts/2020/03/malicious_domains/";
const CF_NORMAL = "https://cloudflare-dns.com/dns-query";
const CF_SECURITY = "https://security.cloudflare-dns.com/dns-query";
const Q9_NORMAL = "https://dns10.quad9.net/dns-query";
const Q9_SECURITY = "https://dns.quad9.net/dns-query";
const DESTROY_REPO = "https://raw.githubusercontent.com/phishdestroy/destroylist/";
// The publisher recommends the full curated Primary list for protection. The
// DNS-active subset drops still-listed threats when DNS becomes inactive.
const DESTROY_COMMITS = "https://api.github.com/repos/phishdestroy/destroylist/commits?path=list.json&per_page=1";
const DESTROY_POLICY = "https://github.com/phishdestroy/destroylist/blob/main/LICENSE";
const DESTROY_TTL = 900000;
const DESTROY_MAX_AGE = 36 * 3600000;
const TTL = 300000;
let certCache = null;
let certLoading = null;
let certRetryAt = 0;
// Coalesce overlapping same-host checks, without retaining a result afterwards.
// The edge cache below remains bounded by the original source observation TTLs.
const hostnameLoading = new Map();
// A bounded memory tier complements the best-effort edge cache. Entries retain
// the original source timestamps and deadlines; URL transport is never cached.
const hostnameCache = new Map();
let destroyCache = null;
let destroyLoading = null;
let destroyRetryAt = 0;
let destroyAllowCache = null;
let destroyAllowLoading = null;
let destroyAllowRetryAt = 0;
const hashSourceText = async value => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");

// Cache API writes are best-effort persistence, not evidence acquisition. Keep
// them alive with the request's context without holding up the answer. Callers
// without a Workers context retain the original awaited behavior. Never use KV.
async function persistSourceCache(cache, key, response, ctx) {
  const pending = cache.put(key, response).catch(() => {});
  if (typeof ctx?.waitUntil === "function") {
    try { ctx.waitUntil(pending); return; }
    catch (_) { /* If scheduling fails, await rather than drop the write. */ }
  }
  await pending;
}

export function parseDestroyDomains(text, allowlist = false) {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || !data.length || data.length > 1000000) throw new Error("Invalid PhishDestroy domain array");
  const domains = new Set();
  for (const entry of data) {
    if (typeof entry !== "string" || !entry || entry.length > 253 || /[\s/?#:@]/.test(entry)) throw new Error("Invalid PhishDestroy hostname");
    const suffix = allowlist && entry.startsWith(".");
    const value = suffix ? entry.slice(1) : entry;
    // ASCII DNS labels do not need 150,000 URL parser allocations per snapshot.
    // Use WHATWG conversion only for actual internationalized names.
    const host = (/[\x80-\uffff]/.test(value) ? new URL("https://" + value).hostname : value).toLowerCase().replace(/\.$/, "");
    // The publisher's allowlist also contains valid single-label TLD owners.
    if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/.test(host)) throw new Error("Invalid PhishDestroy hostname: " + entry.slice(0, 80));
    domains.add((suffix ? "." : "") + host);
  }
  return domains;
}

async function destroyText(url, signal) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal, cf: { cacheTtl: 900, cacheEverything: true } });
  if (!r.ok) throw new Error("PhishDestroy source HTTP " + r.status);
  if (Number(r.headers.get("content-length")) > 8000000) throw new Error("Oversized PhishDestroy source");
  const text = await r.text();
  if (text.length > 8000000) throw new Error("Oversized PhishDestroy source");
  return text;
}

export function destroyAllowed(allow, host) {
  const labels = host.split(".");
  return allow.has(host) || labels.some((_, i) => i > 0 && allow.has("." + labels.slice(i).join(".")));
}

async function destroyAllowList(signal, ctx) {
  if (destroyAllowCache && destroyAllowCache.expires_at > Date.now()) return destroyAllowCache;
  if (destroyAllowLoading) return destroyAllowLoading;
  if (Date.now() < destroyAllowRetryAt) throw new Error("PhishDestroy allowlist retry backoff");
  destroyAllowLoading = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/url-safe/destroy-allow-snapshot-v1");
    if (cache) {
      try {
        const response = await cache.match(key);
        if (response) {
          const entry = await response.json();
          const updated = Date.parse(entry.source_updated_at), retrieved = Date.parse(entry.retrieved_at);
          const valid = /^[a-f0-9]{40}$/.test(entry.commit || "") &&
            entry.source_url === DESTROY_REPO + entry.commit + "/list.json" &&
            entry.allowlist_url === DESTROY_REPO + entry.commit + "/allow/allowlist.json" &&
            Number.isFinite(updated) && Number.isFinite(retrieved) && updated <= Date.now() + 60000 &&
            retrieved <= Date.now() + 60000 && entry.expires_at > Date.now() &&
            entry.expires_at <= updated + DESTROY_MAX_AGE && entry.expires_at <= retrieved + DESTROY_TTL + 1000 &&
            typeof entry.allow_text === "string" && entry.allow_text.length <= 8000000 &&
            /^[a-f0-9]{64}$/.test(entry.allowlist_sha256 || "");
          if (valid && await hashSourceText(entry.allow_text) === entry.allowlist_sha256) {
            destroyAllowCache = { ...entry, allow: parseDestroyDomains(entry.allow_text, true) };
            return destroyAllowCache;
          }
        }
      } catch (_) { /* Invalid/expired cache evidence requires a pinned public GET. */ }
    }
    const metadata = JSON.parse(await destroyText(DESTROY_COMMITS, signal));
    const record = metadata[0], commit = record?.sha;
    const updated = Date.parse(record?.commit?.committer?.date);
    if (!/^[a-f0-9]{40}$/.test(commit || "") || !Number.isFinite(updated) || updated > Date.now() + 60000 || Date.now() - updated >= DESTROY_MAX_AGE) throw new Error("Undated or stale PhishDestroy snapshot");
    const source_url = DESTROY_REPO + commit + "/list.json";
    const allowlist_url = DESTROY_REPO + commit + "/allow/allowlist.json";
    const allow_text = await destroyText(allowlist_url, signal);
    const allow = parseDestroyDomains(allow_text, true);
    const entry = { source_url, allowlist_url, commit, allow_text,
      allowlist_sha256: await hashSourceText(allow_text),
      source_updated_at: new Date(updated).toISOString(), retrieved_at: new Date().toISOString(),
      expires_at: Math.min(Date.now() + DESTROY_TTL, updated + DESTROY_MAX_AGE) };
    destroyAllowCache = { ...entry, allow };
    if (cache) {
      const seconds = Math.floor((entry.expires_at - Date.now()) / 1000);
      if (seconds > 0) {
        try { await persistSourceCache(cache, key, new Response(JSON.stringify(entry), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + seconds } }), ctx); } catch (_) { /* Best effort; never extend the original deadline. */ }
      }
    }
    destroyAllowRetryAt = 0;
    return destroyAllowCache;
  })();
  try { return await destroyAllowLoading; }
  catch (error) { destroyAllowCache = null; destroyAllowRetryAt = Date.now() + 60000; throw error; }
  finally { destroyAllowLoading = null; }
}

async function destroyList(snapshot, signal, ctx) {
  if (destroyCache && destroyCache.commit === snapshot.commit && destroyCache.expires_at > Date.now()) return destroyCache;
  if (destroyLoading) {
    const loaded = await destroyLoading;
    if (loaded.commit === snapshot.commit && loaded.expires_at > Date.now()) return loaded;
    return destroyList(snapshot, signal, ctx);
  }
  if (Date.now() < destroyRetryAt) throw new Error("PhishDestroy source retry backoff");
  destroyLoading = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/url-safe/destroy-primary-snapshot-v1");
    if (cache) {
      try {
        const response = await cache.match(key);
        if (response) {
          const entry = await response.json();
          const updated = Date.parse(entry.source_updated_at);
          const retrieved = Date.parse(entry.retrieved_at);
          const valid = entry.commit === snapshot.commit && /^[a-f0-9]{40}$/.test(entry.commit || "") &&
            entry.source_url === DESTROY_REPO + entry.commit + "/list.json" &&
            entry.allowlist_url === DESTROY_REPO + entry.commit + "/allow/allowlist.json" &&
            Number.isFinite(updated) && Number.isFinite(retrieved) && retrieved <= Date.now() + 60000 &&
            entry.expires_at > Date.now() && entry.expires_at <= updated + DESTROY_MAX_AGE &&
            entry.expires_at <= retrieved + DESTROY_TTL + 1000 &&
            typeof entry.active_text === "string" && entry.active_text.length <= 8000000 &&
            typeof entry.allow_text === "string" && entry.allow_text.length <= 8000000 &&
            /^[a-f0-9]{64}$/.test(entry.sha256 || "") && /^[a-f0-9]{64}$/.test(entry.allowlist_sha256 || "");
          if (valid && await hashSourceText(entry.active_text) === entry.sha256 && await hashSourceText(entry.allow_text) === entry.allowlist_sha256) {
            const { active_text, allow_text, ...metadata } = entry;
            destroyCache = { ...metadata, domains: parseDestroyDomains(active_text), allow: parseDestroyDomains(allow_text, true) };
            return destroyCache;
          }
        }
      } catch (_) { /* Cache failure falls through to dated, pinned public GETs. */ }
    }
    const { commit, source_url, allowlist_url, allow, allow_text: allowText } = snapshot;
    const updated = Date.parse(snapshot.source_updated_at);
    // Pin the publisher-curated Primary list and false-positive allowlist to
    // the same commit. A database listing does not establish current liveness.
    const text = await destroyText(source_url, signal);
    const domains = parseDestroyDomains(text);
    destroyCache = { domains, allow, source_url, allowlist_url, commit,
      sha256: await hashSourceText(text), allowlist_sha256: await hashSourceText(allowText),
      source_updated_at: new Date(updated).toISOString(), retrieved_at: new Date().toISOString(),
      expires_at: Math.min(Date.now() + DESTROY_TTL, updated + DESTROY_MAX_AGE, snapshot.expires_at) };
    if (cache) {
      const { domains: _, allow: __, ...metadata } = destroyCache;
      const seconds = Math.floor((destroyCache.expires_at - Date.now()) / 1000);
      if (seconds > 0) {
        try { await persistSourceCache(cache, key, new Response(JSON.stringify({ ...metadata, active_text: text, allow_text: allowText }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + seconds } }), ctx); } catch (_) { /* Best-effort, source validity is unchanged. */ }
      }
    }
    destroyRetryAt = 0;
    return destroyCache;
  })();
  try { return await destroyLoading; }
  catch (error) { destroyCache = null; destroyRetryAt = Date.now() + 60000; throw error; }
  finally { destroyLoading = null; }
}

async function destroyCheck(host, ctx) {
  const base = { source: "PhishDestroy curated Primary phishing list", kind: "domain database", source_url: DESTROY_REPO + "main/list.json", source_policy: DESTROY_POLICY };
  try {
    // One source budget. The publisher's existing false-positive override already
    // determines this provider's result for allowlisted hosts. Do not download a
    // multi-megabyte Primary list to rediscover a result the override fixes.
    // This is not a Safe verdict; all other threat providers are still checked.
    const signal = AbortSignal.timeout(4500);
    const snapshot = await destroyAllowList(signal, ctx);
    if (destroyAllowed(snapshot.allow, host)) {
      return { ...base, source_url: snapshot.source_url, allowlist_url: snapshot.allowlist_url,
        result: "not_listed", matched_domain: null, allowlisted: true,
        listed_domains: null, commit: snapshot.commit, retrieved_at: snapshot.retrieved_at,
        source_updated_at: snapshot.source_updated_at, sha256: null,
        allowlist_sha256: snapshot.allowlist_sha256,
        cache_valid_until: new Date(snapshot.expires_at).toISOString(),
        primary_list_checked: false, check_method: "Pinned publisher allowlist override; Primary list download omitted",
        match_scope: "existing exact/suffix false-positive allowlist override only; not current liveness or page-content verification" };
    }
    const list = await destroyList(snapshot, signal, ctx);
    const allowlisted = destroyAllowed(list.allow, host);
    const listed = list.domains.has(host) && !allowlisted;
    return { ...base, source_url: list.source_url, allowlist_url: list.allowlist_url,
      result: listed ? "listed" : "not_listed", matched_domain: listed ? host : null,
      allowlisted, listed_domains: list.domains.size, commit: list.commit,
      retrieved_at: list.retrieved_at, source_updated_at: list.source_updated_at,
      sha256: list.sha256, allowlist_sha256: list.allowlist_sha256,
      cache_valid_until: new Date(list.expires_at).toISOString(),
      match_scope: "exact hostname only; no whole-provider or descendant inference; full curated Primary database including DNS-inactive entries; listing is not current liveness or page-content verification" };
  } catch (error) { return { ...base, result: "unavailable", error: String(error).slice(0, 160) }; }
}

export function parseSafetyUrl(raw) {
  // WHATWG trims only leading/trailing C0 controls and ASCII space. Unicode
  // whitespace can be meaningful host/path data, not question punctuation.
  const text = String(raw || "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  if (!text || text.length > 2048) throw new Error("A URL of 1 to 2048 characters is required");
  let candidate = text;
  // An HTTP(S)-scheme input is parsed as one URL, even with tabs/newlines,
  // Unicode spaces or nonstandard slash spelling. The platform parser handles
  // IDNA, percent escapes and special-URL normalization. Never truncate such
  // an input into a different URL using the natural-language extractor.
  // A standalone scheme-prefixed identifier is one URL, including nested
  // blob: and git+https: URLs. Extracting an inner HTTP substring checks a
  // different resource. A prose label followed by ASCII whitespace ("URL: ")
  // still uses the existing question interface; HTTP(S) input remains intact.
  // The existing bare-host interface assumes HTTPS, including an explicit
  // numeric port. A dotted hostname followed by :443 is an authority in that
  // interface, not the unsupported URI scheme "example.com:". Native parsing
  // still validates the port; nested/non-HTTP schemes retain their identity.
  const bareAuthority = value => /^(?:[a-z0-9_-]+\.)+[a-z0-9_-]+\.?:\d+(?:[/?#]|$)/i.test(value);
  const standaloneScheme = /^[a-z][a-z0-9+.-]*:[^\x00-\x20]/i.test(text);
  if (bareAuthority(text)) candidate = "https://" + text;
  else if (!/^https?:/i.test(text) && !standaloneScheme) {
    // Matching quotes explicitly delimit the supplied URL. Keep its complete
    // path/query/Unicode/control data for native parsing, including punctuation
    // such as a closing parenthesis or dot segments. Do not reinterpret an
    // invalid quoted authority or credentials as a different bare hostname.
    const quoted = text.match(/"([a-z][a-z0-9+.-]*:[^"]+)"|'([a-z][a-z0-9+.-]*:[^']+)'/i) ||
      Array.from(text.matchAll(/"([^"]+)"|'([^']+)'/g)).find(match => bareAuthority(match[1] || match[2]));
    const embedded = quoted ? null : text.match(/https?:\/\/[^\s<>"']+/i);
    if (quoted) candidate = quoted[1] || quoted[2];
    else if (embedded) candidate = embedded[0].replace(/[).,;!?]+$/, "");
    else if (/^[^\s/?#]+(?:[/?#].*)?$/.test(text) && !text.includes("://")) candidate = "https://" + text;
    else if (!text.includes("://")) {
      const host = text.match(/\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}(?:\/[^\s<>"']*)?/i);
      if (!host) throw new Error("No absolute HTTP or HTTPS URL was supplied");
      candidate = "https://" + host[0].replace(/[).,;!?]+$/, "");
    }
    else throw new Error("No absolute HTTP or HTTPS URL was supplied");
  }
  // Quote extraction must preserve the same bare-host:port interface as an
  // unquoted authority. Apply it to the complete delimited value before native
  // parsing; unsupported schemes, credentials and invalid ports still fail.
  if (bareAuthority(candidate)) candidate = "https://" + candidate;
  return validateSafetyUrl(new URL(candidate));
}

// A redirect is protocol data, never a natural-language question or a bare
// hostname. Resolve its Location against the request URL in the transport
// helper, then validate the complete absolute identity without extraction.
export function parseRedirectUrl(raw) {
  const text = String(raw ?? "");
  if (!text || text.length > 2048) throw new Error("A URL of 1 to 2048 characters is required");
  return validateSafetyUrl(new URL(text));
}

function validateSafetyUrl(url) {
  if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
    throw new Error("An HTTP or HTTPS URL without embedded credentials is required");
  }
  const host = safetyHostname(url);
  if ((!host.includes(".") && !host.includes(":")) || /^\.+$/.test(host)) throw new Error("A public hostname is required");
  return url;
}

// DNS/database lookup identity omits the root dot; URL identity retains it.
// In particular, do not rewrite the HTTP Host/SNI target to perform a lookup.
export function safetyHostname(url) {
  return url.hostname.toLowerCase().replace(/\.$/, "");
}

export function parseCertText(text) {
  const domains = new Set();
  for (const line of text.split(/\r?\n/)) {
    let domain = line.trim().toLowerCase().replace(/\.$/, "");
    if (!domain) continue;
    if (/[^\x00-\x7f]/.test(domain)) domain = new URL("https://" + domain).hostname;
    if (!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/.test(domain)) throw new Error("Invalid CERT warning-list response");
    domains.add(domain);
  }
  if (!domains.size) throw new Error("Empty CERT warning-list response");
  return domains;
}

export function certMatch(domains, host) {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    const suffix = labels.slice(i).join(".");
    if (domains.has(suffix)) return suffix;
  }
  return null;
}

async function certList(ctx) {
  if (certCache && Date.now() - certCache.at < TTL) return certCache;
  if (certLoading) return certLoading;
  if (Date.now() < certRetryAt) throw new Error("CERT warning-list retry backoff");
  certLoading = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/url-safe/cert-snapshot-v1");
    if (cache) {
      try {
        const response = await cache.match(key);
        if (response) {
          const entry = await response.json();
          const retrieved = Date.parse(entry.retrieved_at);
          if (entry.source_url === CERT_URL && Number.isFinite(entry.at) && entry.at <= Date.now() &&
              entry.at + TTL > Date.now() && Number.isFinite(retrieved) && retrieved >= entry.at &&
              retrieved <= Date.now() + 1000 && typeof entry.text === "string" &&
              entry.text.length <= 16000000 && /^[a-f0-9]{64}$/.test(entry.sha256 || "") &&
              await hashSourceText(entry.text) === entry.sha256) {
            const { text, source_url: _, ...metadata } = entry;
            certCache = { ...metadata, domains: parseCertText(text) };
            return certCache;
          }
        }
      } catch (_) { /* Invalid/expired cache evidence requires the original source. */ }
    }
    const r = await fetch(CERT_URL, {
      headers: { "user-agent": UA, accept: "text/plain" },
      signal: AbortSignal.timeout(6000),
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!r.ok) throw new Error("CERT HTTP " + r.status);
    const text = await r.text();
    if (text.length > 16000000) throw new Error("Oversized CERT warning-list response");
    const domains = parseCertText(text);
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    const age = Number(r.headers.get("age") || 0);
    if (Number.isFinite(age) && age * 1000 >= TTL) throw new Error("Expired upstream CERT cache response");
    const at = Date.now() - (Number.isFinite(age) && age > 0 ? age * 1000 : 0);
    certCache = {
      domains, at,
      retrieved_at: new Date().toISOString(),
      source_updated_at: r.headers.get("last-modified"),
      sha256: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join(""),
    };
    if (cache) {
      const seconds = Math.floor((at + TTL - Date.now()) / 1000);
      if (seconds > 0) {
        const { domains: _, ...metadata } = certCache;
        try { await persistSourceCache(cache, key, new Response(JSON.stringify({ ...metadata, source_url: CERT_URL, text }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + seconds } }), ctx); } catch (_) { /* Best-effort; the original deadline remains authoritative. */ }
      }
    }
    certRetryAt = 0;
    return certCache;
  })();
  try {
    return await certLoading;
  } catch (e) {
    certCache = null; // An expired/unavailable source never becomes a false zero.
    certRetryAt = Date.now() + 15000;
    throw e;
  } finally {
    certLoading = null;
  }
}

async function certCheck(host, ctx) {
  try {
    const list = await certList(ctx);
    const matched = certMatch(list.domains, host);
    return {
      source: "CERT Polska Warning List", kind: "domain database", source_url: CERT_URL,
      result: matched ? "listed" : "not_listed", matched_domain: matched,
      active_domains: list.domains.size, retrieved_at: list.retrieved_at,
      source_updated_at: list.source_updated_at, sha256: list.sha256,
      cache_valid_until: new Date(list.at + TTL).toISOString(),
      match_scope: "exact hostname or a listed ancestor; not the parent of a listed subdomain",
    };
  } catch (e) {
    return { source: "CERT Polska Warning List", kind: "domain database", source_url: CERT_URL, result: "unavailable", error: String(e).slice(0, 160) };
  }
}

async function dnsJson(base, host, type = "A") {
  const source_url = base + "?name=" + encodeURIComponent(host) + "&type=" + type;
  const requestedAt = Date.now();
  const r = await fetch(source_url, {
    headers: { accept: "application/dns-json", "user-agent": UA },
    signal: AbortSignal.timeout(2500),
  });
  if (!r.ok) throw new Error("DNS HTTP " + r.status);
  const data = await r.json();
  if (!Number.isInteger(data.Status) || (data.Answer != null && !Array.isArray(data.Answer))) throw new Error("Invalid DNS JSON response");
  const receivedAt = Date.now(), answers = data.Answer || [];
  return { source_url, status: data.Status, answers, checked_at: new Date(receivedAt).toISOString(),
    ...dnsFreshness(r.headers, answers, requestedAt, receivedAt) };
}

const addresses = (d, type) => d.answers.filter(a => a.type === type).map(a => a.data);
const blockedAddress = value => value === "0.0.0.0" || value === "::";
// A security resolver's successful non-sinkhole address answer is direct
// evidence that this query was permitted. An unfiltered resolver is needed to
// distinguish a block from ordinary DNS failure, not to corroborate permission.
const permittedDns = (data, type) => data.status === 0 && addresses(data, type).some(a => !blockedAddress(a));
const sinkholeDns = (data, type) => data.status === 0 && addresses(data, type).length > 0 && addresses(data, type).every(blockedAddress);
export function explicitCloudflareBlock(filtered, type = 1) {
  // RFC 8914 EDE 15/16/17 are policy decisions, not DNSSEC/network failures.
  // On the malware-only service, require both the documented sinkhole address
  // and a received policy EDE. A generic NXDOMAIN or an ordinary zero address
  // alone remains insufficient, even when the unfiltered query is unavailable.
  return sinkholeDns(filtered, type) && Array.isArray(filtered.extended_errors) &&
    filtered.extended_errors.some(error => [15, 16, 17].includes(error.code));
}

async function cloudflarePolicyEvidence(filtered, host, type, queries) {
  if (!sinkholeDns(filtered, type)) return false;
  try {
    // JSON DoH omits EDNS extended errors. A bounded, matching wire query can
    // confirm the received block without relying on current DNS liveness.
    const wire = await dnsPolicyWire(CF_SECURITY, host, type, "Cloudflare");
    queries.push(wire);
    return explicitCloudflareBlock(wire, type);
  } catch (_) { return false; } // Preserve the existing paired comparison path.
}
export function classifyFilteredDns(normal, filtered, type = 1) {
  const publicAnswers = addresses(normal, type).filter(a => !blockedAddress(a));
  const filteredAnswers = addresses(filtered, type);
  if (normal.status === 0 && publicAnswers.length) {
    // Cloudflare documents a sinkhole address, not generic NXDOMAIN, as its block signal.
    if (filtered.status === 0 && filteredAnswers.length && filteredAnswers.every(blockedAddress)) return "listed";
    if (filtered.status === 0 && filteredAnswers.some(a => !blockedAddress(a))) return "not_listed";
  }
  return "unknown"; // NXDOMAIN, SERVFAIL and A-only absence are not threat detections.
}

async function cloudflareCheck(host) {
  const result = { source: "Cloudflare security DNS", kind: "DNS blocklist", source_url: CF_SECURITY,
    check_method: "Security DNS first; a non-sinkhole address is a permitted query; a sinkhole plus wire EDE 15/16/17 confirms a policy block, otherwise compare with unfiltered DNS" };
  try {
    let filtered = await dnsJson(CF_SECURITY, host);
    const queries = [filtered];
    if (permittedDns(filtered, 1)) return { ...result, result: "not_listed", queries };
    if (await cloudflarePolicyEvidence(filtered, host, 1, queries)) return { ...result, result: "listed", queries };
    const normal = await dnsJson(CF_NORMAL, host);
    queries.push(normal);
    let classification = classifyFilteredDns(normal, filtered);
    // AAAA-only names should be checked, not mistaken for nonexistent names.
    if (normal.status === 0 && !addresses(normal, 1).length) {
      filtered = await dnsJson(CF_SECURITY, host, "AAAA");
      queries.push(filtered);
      if (permittedDns(filtered, 28)) return { ...result, result: "not_listed", queries };
      if (await cloudflarePolicyEvidence(filtered, host, 28, queries)) return { ...result, result: "listed", queries };
      const normal6 = await dnsJson(CF_NORMAL, host, "AAAA");
      queries.push(normal6);
      classification = classifyFilteredDns(normal6, filtered, 28);
    }
    return { ...result, result: classification, queries };
  } catch (e) {
    return { ...result, result: "unavailable", error: String(e).slice(0, 160) };
  }
}

// RFC 8484 GET DNS wire queries; request EDNS(0) for extended error evidence.
export function dnsWireQuery(host, type = 1) {
  const labels = host.split(".");
  if (host.length > 253 || labels.some(p => !p.length || p.length > 63 || /[^a-z0-9_-]/i.test(p))) throw new Error("Invalid DNS hostname");
  const bytes = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
  for (const part of labels) bytes.push(part.length, ...Array.from(part, c => c.charCodeAt(0)));
  bytes.push(0, type >> 8, type & 255, 0, 1, 0, 0, 41, 4, 208, 0, 0, 0, 0, 0, 0);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function parseDnsWire(input, host, type = 1) {
  const bytes = new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const require = (start, size) => { if (start < 0 || start + size > bytes.length) throw new Error("Truncated DNS response"); };
  const u16 = start => { require(start, 2); return view.getUint16(start); };
  const nameAt = start => {
    let offset = start, next = null;
    const labels = [];
    for (let steps = 0; steps < 128; steps++) {
      require(offset, 1);
      const size = bytes[offset];
      if ((size & 192) === 192) {
        const pointer = u16(offset) & 0x3fff;
        if (pointer >= offset) throw new Error("Invalid DNS compression pointer");
        if (next === null) next = offset + 2;
        offset = pointer;
      } else if (!size) return { name: labels.join(".").toLowerCase(), next: next ?? offset + 1 };
      else {
        if (size > 63) throw new Error("Invalid DNS label");
        require(offset + 1, size);
        labels.push(String.fromCharCode(...bytes.slice(offset + 1, offset + 1 + size)));
        offset += size + 1;
      }
    }
    throw new Error("Excessive DNS name indirection");
  };
  require(0, 12);
  const flags = u16(2);
  if (u16(0) !== 0 || !(flags & 0x8000) || (flags & 0x7a00) || u16(4) !== 1) throw new Error("Invalid or truncated DNS response header");
  const question = nameAt(12);
  if (question.name !== host.toLowerCase() || u16(question.next) !== type || u16(question.next + 2) !== 1) throw new Error("Mismatched DNS question");
  let offset = question.next + 4;
  const counts = [u16(6), u16(8), u16(10)];
  const answers = [], extended_errors = [];
  for (let section = 0; section < 3; section++) {
    for (let i = 0; i < counts[section]; i++) {
      const owner = nameAt(offset);
      offset = owner.next;
      require(offset, 10);
      const rrtype = u16(offset), rrclass = u16(offset + 2), ttl = view.getUint32(offset + 4), size = u16(offset + 8);
      const start = offset + 10, end = start + size;
      require(start, size);
      if (section === 0 && rrclass === 1) {
        let data = null;
        if (rrtype === 1 && size === 4) data = Array.from(bytes.slice(start, end)).join(".");
        if (rrtype === 28 && size === 16) data = bytes.slice(start, end).every(b => !b) ? "::" : Array.from({ length: 8 }, (_, j) => u16(start + j * 2).toString(16)).join(":");
        if (rrtype === 5) { const cname = nameAt(start); if (cname.next !== end) throw new Error("Invalid CNAME length"); data = cname.name; }
        if (data !== null) answers.push({ name: owner.name, type: rrtype, TTL: ttl, data });
      }
      if (section === 2 && rrtype === 41) {
        for (let pos = start; pos < end;) {
          if (pos + 4 > end) throw new Error("Truncated EDNS option");
          const code = u16(pos), len = u16(pos + 2);
          pos += 4;
          if (pos + len > end) throw new Error("Truncated EDNS data");
          if (code === 15 && len >= 2) extended_errors.push({ code: u16(pos), text: new TextDecoder().decode(bytes.slice(pos + 2, pos + len)) });
          pos += len;
        }
      }
      offset = end;
    }
  }
  if (offset !== bytes.length) throw new Error("Trailing DNS response bytes");
  return { status: flags & 15, authority_count: counts[1], answers, extended_errors };
}

export function classifyQuad9Dns(normal, filtered, type = 1) {
  const resolves = normal.status === 0 && addresses(normal, type).some(a => !blockedAddress(a));
  // Quad9 publishes NXDOMAIN + AUTHORITY:0 as its block signature. Pair it
  // with an unfiltered positive answer; generic NXDOMAIN/SERVFAIL are not flags.
  if (resolves && filtered.status === 3 && filtered.authority_count === 0) return "listed";
  if (explicitQuad9Block(filtered)) return "listed";
  if (resolves && filtered.status === 0 && addresses(filtered, type).some(a => !blockedAddress(a))) return "not_listed";
  return "unknown";
}

export function explicitQuad9Block(filtered) {
  // RFC 8914 EDE 15 (Blocked) and 17 (Filtered) identify a resolver policy
  // decision. On Quad9's threat-blocking service this is direct evidence;
  // an unfiltered resolver timeout cannot invalidate that received finding.
  // Bare NXDOMAIN/SERVFAIL without this evidence still requires comparison.
  return [2, 3].includes(filtered.status) && filtered.extended_errors.some(e => [15, 17].includes(e.code));
}

async function dnsPolicyWire(base, host, type = 1, provider = "Quad9") {
  const source_url = base + "?dns=" + dnsWireQuery(host, type);
  const requestedAt = Date.now();
  const r = await fetch(source_url, { headers: { accept: "application/dns-message", "user-agent": UA }, signal: AbortSignal.timeout(2500) });
  if (!r.ok) throw new Error(provider + " HTTP " + r.status);
  if (!(r.headers.get("content-type") || "").startsWith("application/dns-message")) throw new Error("Invalid " + provider + " response content type");
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > 65535) throw new Error("Oversized DNS response");
  const data = parseDnsWire(bytes, host, type), receivedAt = Date.now();
  return { source_url, ...data, response_wire_base64: btoa(String.fromCharCode(...bytes)),
    checked_at: new Date(receivedAt).toISOString(), ...dnsFreshness(r.headers, data.answers, requestedAt, receivedAt) };
}

async function quad9Check(host) {
  const result = { source: "Quad9 threat-blocking DNS", kind: "DNS blocklist", source_url: Q9_SECURITY,
    check_method: "Security DNS first; explicit EDE 15/17 is a received block finding, a non-sinkhole address is a permitted query; otherwise compare with unfiltered DNS" };
  try {
    const filtered = await dnsPolicyWire(Q9_SECURITY, host);
    const queries = [filtered];
    if (permittedDns(filtered, 1)) return { ...result, result: "not_listed", queries };
    if (explicitQuad9Block(filtered)) return { ...result, result: "listed", queries };
    const normal = await dnsPolicyWire(Q9_NORMAL, host);
    queries.push(normal);
    let classification = classifyQuad9Dns(normal, filtered);
    if (normal.status === 0 && !addresses(normal, 1).length && classification !== "listed") {
      const filtered6 = await dnsPolicyWire(Q9_SECURITY, host, 28);
      queries.push(filtered6);
      if (permittedDns(filtered6, 28)) return { ...result, result: "not_listed", queries };
      if (explicitQuad9Block(filtered6)) return { ...result, result: "listed", queries };
      const normal6 = await dnsPolicyWire(Q9_NORMAL, host, 28);
      queries.push(normal6);
      classification = classifyQuad9Dns(normal6, filtered6, 28);
    }
    return { ...result, result: classification, queries };
  } catch (e) {
    return { ...result, result: "unavailable", error: String(e).slice(0, 160) };
  }
}

export function summarizeSources(sources) {
  const flagged_by = sources.filter(s => s.result === "listed").map(s => s.source);
  const checked = sources.filter(s => ["listed", "not_listed"].includes(s.result)).length;
  return { flagged_by, detections: checked ? flagged_by.length : null, sources_checked: checked, sources_total: sources.length, detection_scope_complete: checked === sources.length };
}

export function sourcesExpireAt(sources) {
  // TTLs start at the observation, not at the later cache write. Missing or
  // malformed time/TTL metadata is never permission to cache source evidence.
  const cert = sources.find(s => s.source === "CERT Polska Warning List");
  const deadline = Date.parse(cert?.cache_valid_until);
  const destroy = sources.find(s => s.source === "PhishDestroy curated Primary phishing list");
  const destroyDeadline = destroy ? Date.parse(destroy.cache_valid_until) : Infinity;
  const queries = sources.filter(s => s.kind === "DNS blocklist").flatMap(s => s.queries || []);
  if (!queries.length) return 0;
  const times = queries.map(q => Date.parse(q.cache_valid_until));
  if (!Number.isFinite(deadline) || Number.isNaN(destroyDeadline) || times.some(t => !Number.isFinite(t))) return 0;
  return Math.min(deadline, destroyDeadline, ...times);
}

function rememberHostname(host, sources, originalDeadline = Infinity) {
  if (!sources.every(s => ["listed", "not_listed"].includes(s.result))) return;
  const expires_at = Math.min(Date.now() + 60000, sourcesExpireAt(sources), originalDeadline);
  if (expires_at <= Date.now()) return;
  for (const [key, entry] of hostnameCache) if (entry.expires_at <= Date.now()) hostnameCache.delete(key);
  if (!hostnameCache.has(host) && hostnameCache.size >= 256) hostnameCache.delete(hostnameCache.keys().next().value);
  hostnameCache.set(host, { sources, expires_at });
}

async function collectHostnameSources(host, ctx) {
  // Share source observations across isolates and URL paths. Cache only complete
  // results, at most 60 seconds, bounded by DNS TTLs and CERT's refresh deadline.
  // Every cached response retains the upstream's original checked_at and hash.
  const cache = globalThis.caches?.default;
  const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/url-safe/source-primary-v2/" + encodeURIComponent(host));
  if (cache) {
    try {
      const found = await cache.match(key);
      if (found) {
        const entry = await found.json();
        if (entry.host === host && entry.expires_at > Date.now() && Array.isArray(entry.sources) && entry.sources.length === 4 && entry.sources.every(s => ["listed", "not_listed"].includes(s.result)) && sourcesExpireAt(entry.sources) > Date.now()) {
          rememberHostname(host, entry.sources, entry.expires_at);
          return entry.sources;
        }
      }
    } catch (_) { /* A cache failure must not prevent fresh source queries. */ }
  }
  const sources = [await certCheck(host, ctx), await cloudflareCheck(host), await quad9Check(host), await destroyCheck(host, ctx)];
  rememberHostname(host, sources);
  if (cache && sources.every(s => ["listed", "not_listed"].includes(s.result))) {
    const lifetime = Math.max(0, Math.min(60, (sourcesExpireAt(sources) - Date.now()) / 1000));
    const seconds = Math.floor(lifetime);
    if (seconds > 0) {
      const entry = { host, sources, expires_at: Date.now() + seconds * 1000 };
      try { await persistSourceCache(cache, key, new Response(JSON.stringify(entry), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + seconds } }), ctx); } catch (_) { /* Best-effort edge cache. */ }
    }
  }
  return sources;
}

async function hostnameSources(host, ctx) {
  const cached = hostnameCache.get(host);
  if (cached && cached.expires_at > Date.now() && sourcesExpireAt(cached.sources) > Date.now()) return cached.sources;
  hostnameCache.delete(host);
  if (hostnameLoading.has(host)) return hostnameLoading.get(host);
  const pending = collectHostnameSources(host, ctx);
  hostnameLoading.set(host, pending);
  try {
    return await pending;
  } finally {
    if (hostnameLoading.get(host) === pending) hostnameLoading.delete(host);
  }
}

// RFC 9110 sections 10.2.2 and 15.4: a Location on 200 or 201 is not a
// redirect instruction. 304 is a conditional-cache response, not a redirect.
export function isLocationRedirect(status) {
  return [300, 301, 302, 303, 307, 308].includes(status);
}

function literalHostname(host) {
  return /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":");
}

function threatSources(host, ctx) {
  // Domain-only sources have the same applicability at the original URL and
  // redirect destination. A literal IP is not a zero-detection domain lookup.
  return literalHostname(host) ? [
    { source: "CERT Polska Warning List", source_url: CERT_URL, result: "not_applicable", kind: "domain database" },
    { source: "Cloudflare security DNS", source_url: CF_SECURITY, result: "not_applicable", kind: "DNS blocklist" },
    { source: "Quad9 threat-blocking DNS", source_url: Q9_SECURITY, result: "not_applicable", kind: "DNS blocklist" },
    { source: "PhishDestroy curated Primary phishing list", source_url: DESTROY_REPO + "main/list.json", source_policy: DESTROY_POLICY, result: "not_applicable", kind: "domain database" },
  ] : hostnameSources(host, ctx);
}

export async function urlSafetyProbe(raw) {
  // URL-only deadline: the DNS/databases remain useful if transport is slow.
  // Closing the body releases the outgoing connection without downloading a page.
  const target = parseSafetyUrl(raw);
  const started = Date.now();
  try {
    const r = await fetch(target.href, { redirect: "manual", headers: { "user-agent": UA, accept: "*/*" }, signal: AbortSignal.timeout(2000) });
    const location = r.headers.get("location");
    if (r.body) await r.body.cancel();
    const tlsFailed = [525, 526].includes(r.status);
    const unreachable = [521, 522, 523, 530].includes(r.status);
    let redirect = null;
    let redirect_fragment_inherited = false;
    if (location !== null && isLocationRedirect(r.status)) {
      try {
        const destination = new URL(location, target);
        // RFC 9110 10.2.2 / Fetch location-URL: an absent fragment inherits
        // the original reference's fragment. URL.hash alone cannot distinguish
        // an absent fragment from an explicitly empty '#' (which overrides it).
        if (!destination.href.includes("#") && target.href.includes("#")) {
          destination.hash = target.href.slice(target.href.indexOf("#"));
          redirect_fragment_inherited = true;
        }
        redirect = destination.href;
      } catch (_) { redirect = location; }
    }
    return { isHttps: target.protocol === "https:", hostAnswered: !tlsFailed && !unreachable, tlsFailed, status: r.status, redirect, redirect_fragment_inherited, location_header: location, ms: Date.now() - started };
  } catch (error) {
    return { isHttps: target.protocol === "https:", hostAnswered: false, tlsFailed: false, status: null, redirect: null, ms: Date.now() - started, error: String(error).slice(0, 160) };
  }
}

export async function evidenceUrlSafety(raw, probe = urlSafetyProbe, ctx) {
  const target = parseSafetyUrl(raw);
  const host = safetyHostname(target);
  const sources = await threatSources(host, ctx);
  const counts = summarizeSources(sources);
  // Do not connect to a host already flagged by a threat database.
  const transport = counts.flagged_by.length ? null : await probe(target.href);
  let redirect_check = null;
  if (transport && transport.redirect) {
    try {
      const destination = parseRedirectUrl(transport.redirect);
      const redirectHost = safetyHostname(destination);
      const redirectSources = redirectHost === host ? sources : await threatSources(redirectHost, ctx);
      redirect_check = { url: destination.href, hostname: redirectHost, followed: false,
        hostname_evidence_reused: redirectHost === host, sources: redirectSources, ...summarizeSources(redirectSources) };
    } catch (e) {
      redirect_check = { url: transport.redirect, followed: false, invalid: true, flagged_by: [] };
    }
  }
  const redirectDowngrade = transport && target.protocol === "https:" && transport.redirect && transport.redirect.startsWith("http:");
  const suspiciousTransport = transport && (transport.tlsFailed || target.protocol === "http:") || redirectDowngrade || redirect_check && (redirect_check.invalid || redirect_check.flagged_by.length);
  const verdict = counts.flagged_by.length ? "Malicious" : suspiciousTransport ? "Suspicious" : "Unknown";
  const responding = sources.filter(s => ["listed", "not_listed"].includes(s.result)).map(s => s.source);
  const coverage = counts.flagged_by.length ? `${counts.detections} of ${counts.sources_checked} responding threat sources flag ${host} (${counts.flagged_by.join("; ")})` : counts.sources_checked ? `0 detections for ${host} in ${counts.sources_checked} responding sources (${responding.join("; ")})` : `no applicable threat database could assess ${host}; detections are unavailable`;
  // A consumer may read only answer. Keep every material safety finding in this
  // field as well as summary; never hide transport/redirect warnings in diagnostics.
  // Cloudflare's published semantics distinguish 525 (handshake failure) from
  // 526 (certificate validation failure). A deadline proves neither.
  const transportText = !transport ? "no connection to the flagged site was made" : transport.status === 526 ? "the edge could not validate the HTTPS certificate (HTTP 526)" : transport.tlsFailed ? `the TLS handshake failed (edge HTTP ${transport.status}); certificate validity is unknown` : transport.hostAnswered ? `a manual-redirect GET returned HTTP ${transport.status} over ${transport.isHttps ? "HTTPS" : "unencrypted HTTP"}${transport.redirect ? "; its redirect was not followed" : ""}` : "the transport request did not complete; TLS validity is unknown";
  const redirectText = redirect_check?.invalid ? "; the redirect destination is not a valid credential-free HTTP(S) URL" : redirect_check ?
    `; redirect hostname ${redirect_check.hostname}: ${redirect_check.detections === null ? "detections unavailable (no applicable responding domain source)" : `${redirect_check.detections} detections in ${redirect_check.sources_checked} responding sources`}${redirect_check.flagged_by.length ? " (flagged by " + redirect_check.flagged_by.join(", ") + ")" : ""}${redirect_check.detection_scope_complete ? "" : "; redirect-source coverage is incomplete"}` : "";
   const summary = `${verdict}: ${coverage}; ${transportText}${transport?.redirect_fragment_inherited ? "; the redirect inherits the original URL fragment" : ""}${counts.detection_scope_complete ? "" : "; coverage is incomplete"}${redirectDowngrade ? "; the redirect downgrades HTTPS to HTTP" : ""}${redirectText}. Hostname checks cannot prove an unlisted page safe or rule out exact-path threats.`;
  return {
    intent: "URL_SAFE_GENERAL", url: target.href, verdict,
    ...counts, listed: counts.flagged_by.length ? true : counts.detection_scope_complete ? false : null,
    summary, answer: summary, reason: summary,
    safe: counts.flagged_by.length || suspiciousTransport ? false : null,
    risk: counts.flagged_by.length ? "high" : suspiciousTransport ? "moderate" : "unknown",
    risk_score: null, // No invented numerical probability of harm.
    reachable: transport ? transport.hostAnswered : null,
    https: target.protocol === "https:",
    tls_valid: transport && transport.isHttps ? transport.status === 526 ? false : transport.tlsFailed ? null : transport.hostAnswered ? true : null : null,
    status_code: transport ? transport.status : null,
     redirect_location: transport ? transport.redirect : null, redirect_check,
     redirect_fragment_inherited: transport?.redirect_fragment_inherited ?? false,
     location_header: transport?.location_header ?? null,
    transport_checked: !!transport, sources,
     checks: "CERT Polska active hostname/suffix warning list, Cloudflare and Quad9 security DNS (non-sinkhole answers directly show permission; Cloudflare sinkhole plus wire EDE 15/16/17 confirms a policy block; Quad9 explicit EDE 15/17 directly shows a block; other possible blocks or unresolved queries are compared with unfiltered DNS), exact-host PhishDestroy full curated Primary phishing list with pinned allowlist, and one manual-redirect transport request only when not flagged; different-host redirects are source-checked without following",
    confidence: null,
    source: "CERT Polska Warning List; Cloudflare and Quad9 DNS; PhishDestroy curated Primary phishing list; direct transport observation",
    attribution: "CERT Polska Warning List; data may be used for any purpose including commercial. PhishDestroy curated Primary feed, copyright (c) 2019 PhishDestroy, MIT License (full notice accompanies this module). No endorsement or partnership is claimed. Resolver observations are separately operated checks, not necessarily independent underlying intelligence.",
    source_policy: CERT_POLICY,
    as_of: new Date().toISOString(),
  };
}

export function formatUrlSafety(result, fullEvidence = false) {
  const compactSource = source => {
    const { queries, ...metadata } = source;
    return { ...metadata, ...(queries ? { observations: queries.map(q => ({ source_url: q.source_url, status: q.status, checked_at: q.checked_at, cache_valid_until: q.cache_valid_until, cache_reusable: q.cache_reusable, http_age_seconds: q.http_age_seconds, http_cache_control: q.http_cache_control, authority_count: q.authority_count, addresses: q.answers.filter(a => [1, 28].includes(a.type)).map(a => a.data), extended_errors: q.extended_errors })) } : {}) };
  };
  const sources = fullEvidence ? result.sources : result.sources.map(compactSource);
  const redirect = result.redirect_check ? { ...result.redirect_check, ...(Array.isArray(result.redirect_check.sources) ? { sources: fullEvidence ? result.redirect_check.sources : result.redirect_check.sources.map(compactSource) } : {}) } : null;
  // Put the answer, canonical fields, freshness and scope before diagnostic data.
  // This remains a factual listing answer, never a guessed probability of harm.
  return {
    answer: result.answer, url: result.url, verdict: result.verdict,
    detections: result.detections, summary: result.summary, as_of: result.as_of,
    listed: result.listed, flagged_by: result.flagged_by,
    sources_checked: result.sources_checked, sources_total: result.sources_total,
    detection_scope_complete: result.detection_scope_complete,
    verdict_scope: "Measured hostname threat-source and transport indicators; Unknown is not a positive safety certification",
    reachable: result.reachable, https: result.https, tls_valid: result.tls_valid,
      status_code: result.status_code, redirect_location: result.redirect_location,
      redirect_fragment_inherited: result.redirect_fragment_inherited,
     location_header: result.location_header,
    transport_checked: result.transport_checked, safe: result.safe,
    risk: result.risk, risk_score: result.risk_score, sources, redirect_check: redirect,
    source_policy: result.source_policy, intent: result.intent,
    source_policies: [CERT_POLICY, DESTROY_POLICY],
    source_dependence: "Separately operated sources can share underlying feeds; detection counts are flagging sources, not independent votes. Primary phishing database listings do not certify current DNS liveness or page content.",
  };
}

/* PhishDestroy data licence notice:
MIT License
Copyright (c) 2019 PhishDestroy
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
