// Best-effort, private per-datacenter cache. Only public-source observations
// enter it; exact root/index/finality and verification time stay unchanged.
import { beaconPrimaryUrl, beaconRetryUrl, beaconValidatorRoute } from "./beacon-record-source.js";
import { memoryReceiptRequest } from './receipt-delivery.js';
const NAMESPACE = "telegraph-beacon-source-v1";
const ORIGIN = "https://telegraph-verify.margyn.workers.dev";
export function createBeaconStore(binding) {
  // Durable Object stubs are request-owned I/O capabilities. Never let another
  // concurrent fetch overwrite the stub while this request awaits a provider.
  const durable = binding && typeof binding.idFromName === "function" && typeof binding.get === "function"
    ? binding.get(binding.idFromName("ethereum-mainnet-beacon-evidence-v1")) : null;
  return {
    fetch: (url) => beaconSharedFetch(url, durable),
    read: (key, maxAgeMs) => beaconSharedRead(key, maxAgeMs, durable),
    write: (key, entry, maxAgeMs) => beaconSharedWrite(key, entry, maxAgeMs, durable)
  };
}
export async function beaconSharedFetch(url, durable = null) {
  if (!durable) return null;
  const response = await durable.fetch(`https://beacon-evidence.internal/beacon-read?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(45000)
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "shared beacon transport unavailable: HTTP 503");
  if (!Number.isFinite(body.beacon_read_at) || body.beacon_read_at > Date.now())
    throw new Error("malformed shared beacon observation timestamp");
  return body;
}
async function durableRequest(key, maxAgeMs, entry, durable) {
  if (!durable) return null;
  const url = `https://beacon-evidence.internal/value/${encodeURIComponent(key)}?max_age_ms=${maxAgeMs}`;
  const response = await durable.fetch(url, entry === undefined
    ? { signal: AbortSignal.timeout(2000) }
    : { method: "PUT", body: JSON.stringify({ entry, maxAgeMs }), signal: AbortSignal.timeout(2000) });
  if (!response.ok) return null;
  return entry === undefined ? await response.json() : true;
}
function cacheRequest(key) {
  return new Request(`${ORIGIN}/__private-beacon-cache/v1/${encodeURIComponent(key)}`);
}
export async function beaconSharedRead(key, maxAgeMs, durable = null) {
  try {
    const entry = await durableRequest(key, maxAgeMs, undefined, durable);
    const age = Date.now() - entry?.at;
    if (entry && Number.isFinite(age) && age >= 0 && age < maxAgeMs)
      return { ...entry, storage_scope: "durable_object" };
  } catch { /* Strongly shared storage is optional when unavailable. */ }
  try {
    if (typeof caches === "undefined") return null;
    const cache = await caches.open(NAMESPACE);
    const response = await cache.match(cacheRequest(key));
    if (!response) return null;
    const entry = await response.json();
    const age = Date.now() - entry.at;
    if (!Number.isFinite(entry.at) || age < 0 || age >= maxAgeMs) return null;
    return entry;
  } catch {
    return null;
  }
}
export async function beaconSharedWrite(key, entry, maxAgeMs, durable = null) {
  let persisted = false;
  try { persisted = await durableRequest(key, maxAgeMs, entry, durable) === true; } catch { /* Keep original bounded local fallback. */ }
  try {
    if (typeof caches === "undefined") return persisted ? "durable_object" : undefined;
    const remaining = maxAgeMs - (Date.now() - entry.at);
    if (remaining <= 0 || remaining > maxAgeMs) return persisted ? "durable_object" : undefined;
    const cache = await caches.open(NAMESPACE);
    await cache.put(cacheRequest(key), new Response(JSON.stringify(entry), {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${Math.ceil(remaining / 1000)}` }
    }));
  } catch {
    // Cache unavailability never turns an unverified reading into a result.
  }
  return persisted ? "durable_object" : undefined;
}

// This class has no public route. Only the Worker namespace binding can call
// it. Values are observed public-source records or cooldowns, not seed data.
// SQLite-backed storage survives isolate/datacenter churn. Original observation
// times set expiry; reads and repeated writes cannot extend a snapshot's life.
export class BeaconEvidenceStore {
  constructor(ctx) {
    this.storage = ctx.storage;
    this.receiptMemory = new Map();
    this.beaconPending = new Map();
    // Each operator retains one paced queue. A slow/outage request must not
    // spend another independent operator's entire admission timeout. Nimbus
    // transport mirrors still enter ONE queue under their canonical operator.
    this.beaconQueues = new Map();
    this.beaconLastFetches = new Map();
    this.beaconCooldowns = new Map();
  }
  async readBeacon(source) {
    const u = new URL(source);
    const providers = new Set([
      "https://ethereum-beacon-api.publicnode.com",
      "https://lodestar-mainnet.chainsafe.io",
      "http://testing.mainnet.beacon-api.nimbus.team"
    ]);
    // Accept only the existing Worker's native read paths, with no credentials,
    // redirects, arbitrary destinations, or new public route/operator.
    if (!providers.has(u.origin) || u.username || u.password || u.hash || u.search ||
        !/^\/eth\/v1\/beacon\/(?:headers\/(?:finalized|head|\d+|0x[0-9a-f]{64})|states\/(?:finalized|head|\d+|0x[0-9a-f]{64})\/validators\/\d+)$/i.test(u.pathname))
      throw new Error("unsupported beacon source route");
    if (this.beaconPending.has(source)) return this.beaconPending.get(source);
    const startedAt = Date.now();
    const pending = (async () => {
      const key = "b:" + source;
      const cached = await this.storage.get(key);
      if (cached && cached.expires > Date.now() && cached.at <= Date.now()) return cached.body;
      const queue = this.beaconQueues.get(u.origin) || Promise.resolve();
      const task = queue.then(async () => {
        if (Date.now() - startedAt >= 20000) throw new Error("shared beacon queue timeout");
        const cooldown = await this.storage.get("v:cooldown:" + u.origin);
        if (Math.max(cooldown?.entry?.until || 0, this.beaconCooldowns.get(u.origin) || 0) > Date.now()) throw new Error(`${u.origin}: provider rate-limit cooldown`);
        const delay = 150 - (Date.now() - (this.beaconLastFetches.get(u.origin) || 0));
        if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
        try {
          const body = await this.fetchBeacon(source);
          const at = body.beacon_read_at;
          // A cached response retains its ORIGINAL read clock. Root-pinned,
          // finalized, execution-verified data is immutable; other successful
          // reads coalesce for one second, finalized headers for twelve.
          const maxAgeMs = /\/headers\/finalized$/.test(u.pathname) ? 12000 :
            /\/states\/0x[0-9a-f]{64}\/validators\/\d+$/i.test(u.pathname) &&
              body.finalized === true && body.execution_optimistic === false ? 600000 : 1000;
          await this.storage.put(key, { at, expires: at + maxAgeMs, body });
          const values = await this.storage.list({ prefix: "b:", limit: 129 });
          const expired = [...values].filter(([, value]) => value.expires <= Date.now()).map(([k]) => k);
          if (expired.length) await this.storage.delete(expired);
          const live = [...values].filter(([, value]) => value.expires > Date.now()).sort((a, b) => a[1].at - b[1].at);
          if (live.length > 128) await this.storage.delete(live.slice(0, live.length - 128).map(([k]) => k));
          return body;
        } finally { this.beaconLastFetches.set(u.origin, Date.now()); }
      });
      this.beaconQueues.set(u.origin, task.catch(() => {}));
      return task;
    })();
    this.beaconPending.set(source, pending);
    try { return await pending; }
    finally { if (this.beaconPending.get(source) === pending) this.beaconPending.delete(source); }
  }
  async fetchBeacon(source) {
    const primaryUrl = beaconPrimaryUrl(source);
    let last;
    for (let attempt = 0; attempt < 2; attempt++) {
      const requestUrl = attempt === 1 ? beaconRetryUrl(primaryUrl) : primaryUrl;
      try {
        const response = await fetch(requestUrl, {
          headers: { accept: "application/json", "user-agent": "Telegraph-S2-VerifyWire/1.0 (beacon validator verification)" },
          signal: AbortSignal.timeout(requestUrl.startsWith("http://") ? 12000 : (attempt === 0 ? 3500 : 10000)),
          redirect: "manual"
        });
        if (!response.ok) {
          const error = new Error(`${new URL(requestUrl).hostname}: HTTP ${response.status}`);
          error.httpStatus = response.status;
          if (response.status === 429) {
            const retry = response.headers.get("retry-after");
            const retryMs = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : retry ? Math.max(0, Date.parse(retry) - Date.now()) : 60000;
            const at = Date.now();
            const duration = Math.max(60000, Number.isFinite(retryMs) ? retryMs : 60000);
            // All Nimbus hosts are ONE operator. A 429 forbids its alternate.
            const provider = new URL(source).origin;
            this.beaconCooldowns.set(provider, at + duration);
            try { await this.storage.put("v:cooldown:" + provider, { entry: { at, until: at + duration }, expires: at + duration }); }
            catch { /* In-memory cooldown still forbids retries when storage fails. */ }
          }
          throw error;
        }
        const body = await response.json();
        body.source_url = requestUrl;
        body.beacon_read_at = Date.now();
        return body;
      } catch (error) {
        last = error;
        if (error.httpStatus && error.httpStatus < 500 &&
            !(error.httpStatus === 404 && beaconValidatorRoute(source))) throw error;
        if (attempt < 1) await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    throw last;
  }
  async fetch(request) {
    const url = new URL(request.url);
    if(url.pathname.startsWith('/receipt-memory/'))return memoryReceiptRequest(request,this.receiptMemory);
    if (url.pathname === "/beacon-read") {
      if (request.method !== "GET") return new Response(null, { status: 405 });
      try { return Response.json(await this.readBeacon(url.searchParams.get("url"))); }
      catch (error) { return Response.json({ error: String(error.message || error) }, { status: 503 }); }
    }
    // Private admission control for liquidity's public APIs. Two independent
    // budgets prevent isolate churn from multiplying the advertised allowance.
    // Reserve records and beacon clients retain their existing /value contract.
    if (url.pathname.startsWith('/liquidity-budget/')) {
      if (request.method !== 'PUT') return new Response(null, { status: 405 });
      const provider = url.pathname.slice('/liquidity-budget/'.length);
      const interval = {gecko: 6500, dex: 250}[provider];
      if (!interval) return new Response(null, { status: 404 });
      const text = await request.text();
      if (text.length > 1024) return new Response(null, { status: 413 });
      let body;
      try { body = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
      if (!['admit', 'cooldown'].includes(body?.action)) return new Response(null, { status: 400 });
      const now = Date.now();
      if (body.action === 'cooldown' && (!Number.isFinite(body.until) || body.until <= now))
        return new Response(null, { status: 400 });
      const result = await this.storage.transaction(async tx => {
        const key = 'liquidity-budget:' + provider;
        const current = await tx.get(key) || {next_at: 0, retry_at: 0};
        if (body.action === 'cooldown') {
          const retry_at = Math.max(current.retry_at, body.until);
          await tx.put(key, {...current, retry_at});
          return {admitted: false, retry_at, next_at: current.next_at};
        }
        const retry_at = Math.max(current.retry_at, current.next_at);
        if (now < retry_at) return {admitted: false, retry_at, next_at: current.next_at};
        await tx.put(key, {next_at: now + interval, retry_at: 0});
        return {admitted: true, retry_at: 0, next_at: now + interval};
      });
      return Response.json(result);
    }
    if (!url.pathname.startsWith("/value/")) return new Response(null, { status: 404 });
    let key;
    try { key = decodeURIComponent(url.pathname.slice(7)); } catch { return new Response(null, { status: 400 }); }
    if (key.length > 512 || !/^(?:cooldown:|header:finalized$|quorum:|source:|last-verified-finalized:v1:)/.test(key)) return new Response(null, { status: 400 });
    const storageKey = "v:" + key;
    const now = Date.now();
    if (request.method === "GET") {
      const maxAgeMs = Number(url.searchParams.get("max_age_ms"));
      if (!Number.isFinite(maxAgeMs) || maxAgeMs <= 0 || maxAgeMs > 86400000) return new Response(null, { status: 400 });
      const value = await this.storage.get(storageKey);
      if (!value || value.expires <= now || now < value.entry.at || now - value.entry.at >= maxAgeMs) return new Response(null, { status: 404 });
      return Response.json(value.entry);
    }
    if (request.method !== "PUT") return new Response(null, { status: 405 });
    const text = await request.text();
    if (text.length > 65536) return new Response(null, { status: 413 });
    let payload;
    try { payload = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    const { entry, maxAgeMs } = payload;
    if (!entry || !Number.isFinite(entry.at) || entry.at > now || !Number.isFinite(maxAgeMs) ||
        maxAgeMs <= 0 || maxAgeMs > 86400000 || entry.at + maxAgeMs <= now) return new Response(null, { status: 400 });
    if (key.startsWith("last-verified-finalized:") && maxAgeMs !== 600000) return new Response(null, { status: 400 });
    await this.storage.transaction(async tx => {
      const current = await tx.get(storageKey);
      // A delayed writer cannot replace newer evidence or shorten a cooldown.
      if (!current || current.expires <= now || entry.at > current.entry.at ||
          (key.startsWith("cooldown:") && entry.until > current.entry.until))
        await tx.put(storageKey, { entry, expires: entry.at + maxAgeMs });
      const values = await tx.list({ prefix: "v:", limit: 513 });
      const expired = [...values].filter(([, v]) => v.expires <= now).map(([k]) => k);
      if (expired.length) await tx.delete(expired);
      const live = [...values].filter(([, v]) => v.expires > now).sort((a, b) => a[1].entry.at - b[1].entry.at);
      if (live.length > 512) await tx.delete(live.slice(0, live.length - 512).map(([k]) => k));
    });
    return new Response(null, { status: 204 });
  }
}
