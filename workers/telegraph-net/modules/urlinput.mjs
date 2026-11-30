// WHATWG URL parsing is shared by input validation, memoization and redirect checks.
// DNS identity is not HTTP authority identity: never remove a trailing host dot from href.
const SCAN_TTL = 10000;
const SCAN_CAPACITY = 128;
const scans = new Map();

export function scanCacheSeconds(value) {
  const expires = Date.parse(value?.cache_valid_until);
  return Number.isFinite(expires) ? Math.max(0, Math.min(10, Math.floor((expires - Date.now()) / 1000))) : 0;
}

export function dnsHostname(url) {
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP(S) URLs are supported");
  if (url.username || url.password) throw new Error("URLs containing credentials are not supported");
  if (url.href.length > 2048) throw new Error("URL exceeds 2048 characters");
  // URL already removes a scheme's default port. Any remaining port is non-default.
  if (url.port) throw new Error("Only HTTP(S) default ports are supported");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || !host.includes(".") || host.includes(":") || /^\d+(\.\d+){3}$/.test(host) ||
      /\.(local|internal|localhost|test|invalid)$/.test(host)) throw new Error("A public DNS hostname is required");
  return host;
}

export function canonicalUrl(raw) {
  if (typeof raw !== "string" || !raw) throw new Error("A URL is required");
  if (raw.length > 2048) throw new Error("URL exceeds 2048 characters");
  const url = new URL(raw);
  dnsHostname(url);
  // Fragments are not sent in HTTP requests; script execution is outside this scan's scope.
  url.hash = "";
  return url;
}

// A declared URL parameter is data, not text to search for a hostname.
// Preserve the query delimiter (including an empty '?') and every encoded octet.
export function absoluteScanInput(raw) {
  if (typeof raw !== "string" || !raw) throw new Error("A URL is required");
  if (raw.length > 2048) throw new Error("URL exceeds 2048 characters");
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[^/?#]*\./.test(raw)) return raw;
  if (/^https?:/i.test(raw)) return raw;
  return raw.startsWith("//") ? "https:" + raw : "https://" + raw;
}

// The registered NetWire contract also accepts a whole question in `url`.
// Address-shaped values remain data even when path/query text has whitespace;
// only a prose-shaped value is passed to the existing question extractor.
export function declaredScanInput(raw, extract) {
  const value = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//") ||
      /^[^\s/?#]+\.[^\s/?#]+(?:[/?#]|$)/.test(value)) return absoluteScanInput(value);
  return extract(value, "") || absoluteScanInput(value);
}

export function redirectUrl(location, base) {
  // Resolve first, then apply the same HTTP(S)/authority policy as the initial URL.
  // No recursive percent decoding, query sorting or generic path lowercasing.
  return canonicalUrl(new URL(location, base).href);
}

export async function cachedScan(raw, scan) {
  const key = canonicalUrl(raw).href;
  const hit = scans.get(key);
  if (hit && Date.now() < hit.expires) return hit.value;
  if (hit) scans.delete(key);
  // A global pending promise can belong to an ended Cloudflare request.
  // Share completed plain data only; each request owns its outstanding I/O.
  const value = await scan(key);
  // A verdict memo must not extend the freshness of its underlying evidence.
  // Old/custom scanners without a complete freshness declaration are not memoized.
  const evidenceExpires = Date.parse(value?.cache_valid_until);
  const expires = Number.isFinite(evidenceExpires)
    ? Math.min(Date.now() + SCAN_TTL, evidenceExpires) : Date.now();
  if (expires > Date.now()) {
    if (scans.size >= SCAN_CAPACITY) scans.delete(scans.keys().next().value);
    scans.set(key, { value, expires });
  }
  return value;
}
