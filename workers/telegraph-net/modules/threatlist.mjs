// HaGeZi's published compiled TIF Mini list is GPL-3.0 (see its license_url).
// This original reader observes exact-host membership, not a malware diagnosis.
import { validatedThreatRows } from './threatrows.mjs';
export const THREAT_LIST_URL = "https://hagezi-mirror.dnsbunker.org/wildcard/tif.mini-onlydomains.txt";
export const MEDIUM_THREAT_LIST_URL = "https://hagezi-mirror.dnsbunker.org/wildcard/tif.medium-onlydomains.txt";
export const THREAT_LIST_POLICY = "https://github.com/hagezi/dns-blocklists#disclaimer";
export const THREAT_LIST_LICENSE = "https://github.com/hagezi/dns-blocklists/blob/main/LICENSE";
const UA = "telegraph-netwire-miner/3.0 (+https://telegraph-net.margyn.workers.dev; cached exact-host threat-list readings)";
const LIMIT = 8 * 1024 * 1024;
const CACHE_MS = 30 * 60 * 1000;
const SOURCE_MS = 8 * 60 * 60 * 1000;
const KEYS = {
  mini: "https://telegraph-net.margyn.workers.dev/__evidence/hagezi-tif-mini-exact-v1",
  medium: "https://telegraph-net.margyn.workers.dev/__evidence/hagezi-tif-medium-exact-v1"
};
const memos = new Map();
const failures = new Map();
const RETRY_MS = 60000;

function publicationMetadata(text, now, edition) {
  if (!Object.hasOwn(KEYS, edition)) throw new Error("Unsupported TIF edition");
  if (typeof text !== "string" || text.length > LIMIT ||
      !new RegExp("^# Title: HaGeZi's Threat Intelligence Feeds - " + edition + " version(?:\\s|$)").test(text)) throw new Error("Unrecognized TIF " + edition + " feed");
  const stamp = text.match(/^# Last modified: (\d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}) UTC\r?$/m)?.[1];
  const published = Date.parse(stamp ? stamp + " UTC" : "");
  const version = text.match(/^# Version: ([0-9.]+)\r?$/m)?.[1];
  const count = Number(text.match(/^# Number of entries: (\d+)\r?$/m)?.[1]);
  if (!Number.isFinite(published) || published > now || now >= published + SOURCE_MS ||
      !version || !Number.isInteger(count) || count < 1 || count > 500000 ||
      !/^# Expires: 8 hours\r?$/m.test(text)) throw new Error("Missing, stale or invalid TIF publication metadata");
  return { published, version, count };
}
export function parseThreatList(text, now = Date.now(), edition = "mini") {
  const { published, version, count } = publicationMetadata(text, now, edition);
  const seen = validatedThreatRows(text);
  if (seen !== count) throw new Error("Invalid TIF domain count");
  // Comment rows cannot match a validated hostname; retain them without an
  // extra full-feed copy. Only CRLF needs normalization for exact membership.
  const data = text.includes("\r") ? text.replace(/\r\n/g, "\n") : text;
  const compact = data.endsWith("\n") ? data : data + "\n";
  return { has: host => compact.includes("\n" + host + "\n"), published_at: new Date(published).toISOString(),
    publication_expires: published + SOURCE_MS, version, entries: count };
}

async function boundedText(response, edition) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("TIF feed has no response body");
  const chunks = []; let size = 0, complete = false, headerChecked = false;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) { complete = true; break; }
      size += next.value.length;
      if (size > LIMIT) throw new Error("TIF feed size limit exceeded");
      chunks.push(next.value);
      if (!headerChecked && size >= 4096) {
        const prefix = new Uint8Array(4096); let copied = 0;
        for (const chunk of chunks) {
          const part = chunk.subarray(0, 4096 - copied);
          prefix.set(part, copied); copied += part.length;
          if (copied === 4096) break;
        }
        // Reject an expired/wrong-edition publication before buffering its body.
        publicationMetadata(new TextDecoder().decode(prefix), Date.now(), edition);
        headerChecked = true;
      }
    }
  } finally {
    if (!complete) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function list(deadline, edition = "mini") {
  let memo = memos.get(edition);
  const key = KEYS[edition];
  const sourceUrl = edition === "medium" ? MEDIUM_THREAT_LIST_URL : THREAT_LIST_URL;
  if (memo && Date.now() < memo.expires) return memo;
  const failed = failures.get(edition);
  if (failed && Date.now() < failed.retryAt) throw new Error(failed.detail + "; retry deferred until " + new Date(failed.retryAt).toISOString());
  // Store only completed data. No isolate-wide I/O promise belongs to another request.
  const cache = globalThis.caches?.default;
  let cached;
  try { cached = await cache?.match(key); } catch { /* Cache failure is not source failure. */ }
  if (cached) {
    const fetched = Date.parse(cached.headers.get("x-source-fetched-at"));
    const expires = Number(cached.headers.get("x-source-expires"));
    if (Number.isFinite(fetched) && fetched <= Date.now() && expires > Date.now() && expires <= fetched + CACHE_MS) {
      try {
        const parsed = parseThreatList(await boundedText(cached, edition), Date.now(), edition);
        if (expires > parsed.publication_expires) throw new Error("Cached feed exceeds publication freshness");
        memo = { ...parsed, fetched_at: new Date(fetched).toISOString(), expires };
        memos.set(edition, memo);
        return memo;
      } catch { /* Invalid/expired cache content requires a fresh provider response. */ }
    }
  }
  const response = await fetch(sourceUrl, { redirect: "manual",
    headers: { "user-agent": UA, accept: "text/plain" },
    signal: deadline ? AbortSignal.any([AbortSignal.timeout(5000), deadline]) : AbortSignal.timeout(5000) });
  if (!response.ok || !/^text\/plain(?:;|$)/i.test(response.headers.get("content-type") || "")) {
    await response.body?.cancel();
    throw new Error("Unusable TIF response: HTTP " + response.status);
  }
  const text = await boundedText(response, edition), now = Date.now(), parsed = parseThreatList(text, now, edition);
  memo = { ...parsed, fetched_at: new Date(now).toISOString(), expires: Math.min(now + CACHE_MS, parsed.publication_expires) };
  memos.set(edition, memo);
  try {
    await cache?.put(key, new Response(text, { headers: { "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=" + Math.floor((memo.expires - now) / 1000),
      "x-source-fetched-at": memo.fetched_at, "x-source-expires": String(memo.expires) } }));
  } catch { /* Valid observed feed remains usable without Cache API storage. */ }
  return memo;
}

export async function threatListCheck(host, deadline, edition = "mini") {
  if (!Object.hasOwn(KEYS, edition)) throw new Error("Unsupported TIF edition");
  const common = { source: edition === "medium" ? "HaGeZi TIF Medium" : "HaGeZi TIF Mini",
    source_url: edition === "medium" ? MEDIUM_THREAT_LIST_URL : THREAT_LIST_URL, host,
    policy_url: THREAT_LIST_POLICY, license_url: THREAT_LIST_LICENSE,
    scope: "exact listed hostname only; provider technical filtering decision, not proof of malware/phishing or an exact-URL content scan" };
  try {
    const observed = await list(deadline, edition), matched = observed.has(host);
    return { ...common, result: matched ? "listed" : "not_listed", matched_domain: matched ? host : null,
      published_at: observed.published_at, version: observed.version, entries: observed.entries,
      fetched_at: observed.fetched_at, expires_at: new Date(observed.expires).toISOString() };
  } catch (error) {
    // A brief outage backoff is never a clean or stale feed observation. Keep
    // reporting unavailable and its actual failure; do not refresh on retries.
    if (!failures.has(edition) || Date.now() >= failures.get(edition).retryAt) {
      failures.set(edition, { detail: String(error).slice(0, 100), retryAt: Date.now() + RETRY_MS });
    }
    return { ...common, result: "unavailable", detail: String(error).slice(0, 160) };
  }
}
