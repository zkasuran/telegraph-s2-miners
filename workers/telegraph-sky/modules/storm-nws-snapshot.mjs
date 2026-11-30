// Recently retrieved NWS forecasts can survive a delivery failure. This does not
// turn an old forecast into a new one, extend its periods, or apply to alerts.
const ORIGIN = 'https://api.weather.gov';
const MAX_AGE_MS = 60 * 60 * 1000;
const MAX_MODEL_AGE_MS = 12 * 60 * 60 * 1000;
const MAX_POINT_AGE_MS = 24 * 60 * 60 * 1000;
const MEMORY = new Map();
const PUBLISHED = new Map();

function relayStub(namespace) {
  return namespace?.get(namespace.idFromName('storm-nws-recent-snapshots-v1'));
}

// One private actor shares volatile snapshots across Worker locations. This
// class uses only isolate memory: no Durable Object storage, SQL, KV or alarms.
// It does not fetch sources or expose a public route.
export class NwsStormSnapshotRelay {
  constructor() { this.snapshots = new Map(); }
  async fetch(request) {
    const url = new URL(request.url).searchParams.get('url');
    try { if (!url || !kind(url)) return new Response('unsupported source', { status: 400 }); }
    catch (_) { return new Response('invalid source', { status: 400 }); }
    if (request.method === 'PUT') {
      let incoming;
      try { incoming = await request.json(); } catch (_) { return new Response('invalid snapshot', { status: 400 }); }
      if (!valid(incoming, url, Date.now())) return new Response('invalid or expired snapshot', { status: 400 });
      const previous = this.snapshots.get(url);
      if (!previous || !valid(previous, url, Date.now()) || Date.parse(incoming.retrieved_at) > Date.parse(previous.retrieved_at)) {
        if (this.snapshots.size >= 32 && !this.snapshots.has(url)) this.snapshots.delete(this.snapshots.keys().next().value);
        this.snapshots.set(url, incoming);
      }
      return new Response(null, { status: 204 });
    }
    if (request.method !== 'GET') return new Response('method not supported', { status: 405 });
    const snapshot = this.snapshots.get(url);
    if (!valid(snapshot, url, Date.now())) {
      this.snapshots.delete(url);
      return new Response('no current snapshot', { status: 404 });
    }
    return new Response(JSON.stringify(snapshot), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}

function kind(url) {
  const u = new URL(url);
  if (u.origin !== ORIGIN || u.search || u.hash) return null;
  if (/^\/points\/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(u.pathname)) return 'point';
  if (/^\/gridpoints\/[A-Z]{3}\/\d+,\d+$/.test(u.pathname)) return 'grid';
  return null;
}

function valid(snapshot, url, now) {
  if (!snapshot || snapshot.url !== url || snapshot.version !== 2) return false;
  const fetched = Date.parse(snapshot.retrieved_at);
  const type = kind(url), value = snapshot.value;
  if (!Number.isFinite(fetched) || fetched > now || now - fetched >= (type === 'point' ? MAX_POINT_AGE_MS : MAX_AGE_MS)) return false;
  const accepted = Date.parse(snapshot.accepted_at), until = Date.parse(snapshot.valid_until);
  if (!Number.isFinite(accepted) || accepted > now || now - accepted >= MAX_AGE_MS ||
      !Number.isFinite(until) || until <= now || until > accepted + MAX_AGE_MS ||
      until > fetched + (type === 'point' ? MAX_POINT_AGE_MS : MAX_AGE_MS)) return false;
  if (!type || value?.type !== 'Feature' || !value.properties) return false;
  if (type === 'point') {
    try { return kind(value.properties.forecastGridData) === 'grid'; }
    catch (_) { return false; }
  }
  const updated = Date.parse(value.properties.updateTime);
  if (!Number.isFinite(updated) || updated > now + 60 * 1000 || now - updated > MAX_MODEL_AGE_MS) return false;
  return ['windSpeed', 'windGust', 'quantitativePrecipitation', 'snowfallAmount'].every(
    key => Array.isArray(value.properties[key]?.values));
}

function remember(snapshot) {
  if (MEMORY.size >= 64 && !MEMORY.has(snapshot.url)) MEMORY.delete(MEMORY.keys().next().value);
  MEMORY.set(snapshot.url, snapshot);
}

function cacheKey(url) {
  return new Request('https://telegraph-sky.margyn.workers.dev/__storm-nws-snapshot-v2?url=' + encodeURIComponent(url));
}

function delivery(snapshot, mode, now, error = null) {
  return {
    mode, source_url: snapshot.url, retrieved_at: snapshot.retrieved_at,
    source_updated_at: kind(snapshot.url) === 'grid' ? snapshot.value.properties.updateTime : null,
    checked_at: new Date(now).toISOString(),
    snapshot_age_seconds: Math.round((now - Date.parse(snapshot.retrieved_at)) / 1000),
    fallback_max_age_seconds: (kind(snapshot.url) === 'point' ? MAX_POINT_AGE_MS : MAX_AGE_MS) / 1000,
    fallback_valid_until: snapshot.valid_until, cache_retention_max_seconds: MAX_AGE_MS / 1000,
    ...(error ? { revalidation_error: String(error).slice(0, 180) } : {}),
    scope: kind(snapshot.url) === 'point'
      ? 'NWS point-to-grid metadata; original source cache validity is respected, with at most one hour of snapshot retention. Its older retrieval time is not a forecast issue time.'
      : 'Previously retrieved NWS forecast, not observations or a current warning check. Original forecast periods and issue time are retained; coverage is recomputed for the requested window.'
  };
}

function recoverable(error) {
  // No changed URL, identity or repeated request to evade an origin refusal.
  return /http (?:403|429|5\d\d) from api\.weather\.gov/.test(String(error)) ||
    ['AbortError', 'TimeoutError', 'TypeError'].includes(error?.name);
}

export async function nwsStormSnapshot(url, { fetchSource, sourceRecord, cache = null, executionCtx = null,
  relay = null, now = () => Date.now(), wait = ms => new Promise(resolve => setTimeout(resolve, ms)) }) {
  if (!kind(url)) throw new Error('NWS snapshot only supports points and gridpoint forecasts');
  let failure;
  async function fresh() {
    const value = await fetchSource(url);
    const clock = now();
    const record = sourceRecord(url);
    const retrieved = record?.retrieved_at || new Date(clock).toISOString();
    const fetched = Date.parse(retrieved);
    const originExpiry = Date.parse(record?.cache_valid_until);
    // Point metadata can legitimately be several hours old while still within
    // the issuer's explicit HTTP validity. Never relabel that old retrieval as
    // recent, and never extend that validity through the fallback cache.
    const upper = kind(url) === 'point' && originExpiry > clock
      ? Math.min(originExpiry, fetched + MAX_POINT_AGE_MS, clock + MAX_AGE_MS)
      : fetched + MAX_AGE_MS;
    let snapshot = { version: 2, url, retrieved_at: retrieved, accepted_at: new Date(clock).toISOString(),
      valid_until: new Date(upper).toISOString(), value };
    if (!valid(snapshot, url, clock)) {
      // Existing parsers decide whether a fresh response is usable. Invalid/old
      // payloads must never become fallback material.
      return { value, delivery: { mode: 'source', source_url: url, retrieved_at: snapshot.retrieved_at } };
    }
    const previous = MEMORY.get(url);
    if (previous?.retrieved_at === snapshot.retrieved_at && valid(previous, url, clock)) snapshot = previous;
    remember(snapshot);
    if (relay && (!PUBLISHED.has(url) || clock - PUBLISHED.get(url) >= 60 * 1000)) {
      const pending = (async () => {
        try {
          const result = await relayStub(relay).fetch('https://nws-snapshot.internal/?url=' + encodeURIComponent(url), {
            method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(snapshot),
            signal: AbortSignal.timeout(2000)
          });
          if (result.ok) PUBLISHED.set(url, clock);
        } catch (_) { /* Optional memory relay; local source/cache still works. */ }
      })();
      if (executionCtx?.waitUntil) executionCtx.waitUntil(pending);
      else await pending;
    }
    if (cache && previous?.retrieved_at !== snapshot.retrieved_at) {
      const remaining = Math.floor((Date.parse(snapshot.valid_until) - clock) / 1000);
      if (remaining > 0) {
        const pending = (async () => {
          try {
            await cache.put(cacheKey(url), new Response(JSON.stringify(snapshot), {
              headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${remaining}` }
            }));
          } catch (_) { /* Optional Cache API; isolate memory still works. */ }
        })();
        if (executionCtx?.waitUntil) executionCtx.waitUntil(pending);
        else await pending;
      }
    }
    return { value, delivery: delivery(snapshot, 'source', clock) };
  }
  try {
    return await fresh();
  } catch (error) {
    if (!recoverable(error)) throw error;
    failure = error;
  }
  const clock = now();
  let snapshot = MEMORY.get(url);
  if (!valid(snapshot, url, clock)) {
    snapshot = null;
    if (cache) {
      try {
        const response = await cache.match(cacheKey(url));
        const candidate = response ? await response.json() : null;
        if (valid(candidate, url, clock)) snapshot = candidate;
      } catch (_) { /* Missing/corrupt cache is not evidence. */ }
    }
  }
  if (!snapshot && relay) {
    try {
      const response = await relayStub(relay).fetch('https://nws-snapshot.internal/?url=' + encodeURIComponent(url), {
        signal: AbortSignal.timeout(2000)
      });
      const candidate = response.ok ? await response.json() : null;
      if (valid(candidate, url, clock)) snapshot = candidate;
    } catch (_) { /* A missing/restarted relay cannot manufacture evidence. */ }
  }
  if (!snapshot) {
    // An empty cold-isolate cache cannot supply evidence. One identical GET
    // after backoff can recover an intermittent NWS edge 403 and seed a real
    // snapshot. URL, User-Agent and source remain unchanged. No 429 retry or
    // endpoint/identity variation is introduced by this bootstrap path.
    if (/http 403 from api\.weather\.gov/.test(String(failure))) {
      await wait(1000);
      return fresh();
    }
    throw failure;
  }
  remember(snapshot);
  // No cache rewrite or retrieval-clock refresh on fallback.
  return { value: snapshot.value, delivery: delivery(snapshot, 'recent_snapshot_after_delivery_failure', clock, failure) };
}
