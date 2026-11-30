// Forecast-only MET transport. Complete remains primary; compact is used only
// after a network/body/schema/server failure. Never bypass access/quota refusal.
const UA = 'telegraph-skywire-miner/3.0 (+https://github.com/zkasuran/telegraph-skywire-miner; zkasuran@gmail.com)';
const DEADLINE_MS = 6000;
const MAX_AGE_MS = 120000;
const MAX_ISSUE_CLOCK_SKEW_MS = 300000;
const MAX_ENTRIES = 64;
const SOURCES = new Map();
const PENDING = new Map();

function valid(data, url, receivedAt) {
  const p = data?.properties;
  const geometry = data?.geometry, coords = geometry?.coordinates;
  const params = new URL(url).searchParams;
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
  const [lat,lon] = ['lat','lon'].map(key => {
    const items=params.getAll(key);
    return items.length===1 && decimal.test(items[0]) ? Number(items[0]) : NaN;
  });
  // Publisher GeoJSON uses [longitude, latitude, altitude]. Shipping a grid
  // point for a different request is not a valid fallback for point weather.
  if (geometry?.type !== 'Point' || !Array.isArray(coords) || coords.length < 2 ||
      Math.abs(lat)>90 || Math.abs(lon)>180 || coords[1] !== lat ||
      !(coords[0] === lon || Math.abs(lon) === 180 && Math.abs(coords[0]) === 180 && typeof coords[0] === 'number'))
    throw new Error('MET forecast response point does not match the request');
  const issuedAt = Date.parse(p?.meta?.updated_at);
  if (p?.meta?.units?.air_temperature !== 'celsius' ||
      typeof p?.meta?.updated_at !== 'string' || !Number.isFinite(issuedAt) ||
      !Array.isArray(p.timeseries) || !p.timeseries.length)
    throw new Error('invalid MET forecast temperature schema');
  // This is the issue clock, not the future timestamp of a forecast sample.
  if (issuedAt > receivedAt + MAX_ISSUE_CLOCK_SKEW_MS)
    throw new Error('MET forecast issue time is ahead of the retrieval clock');
  let previous = -Infinity, count = 0;
  for (const h of p.timeseries) {
    const at = Date.parse(h.time), d = h.data?.instant?.details;
    if (!Number.isFinite(at) || at <= previous || !d)
      throw new Error('invalid MET forecast timeline');
    previous = at;
    if (typeof d.air_temperature === 'number' && Number.isFinite(d.air_temperature) &&
        d.air_temperature >= -90 && d.air_temperature <= 60) count++;
  }
  if (!count) throw new Error('MET contains no valid temperature samples');
  return data;
}

function expiry(response, now) {
  const absolute = Date.parse(response.headers.get('expires'));
  const maxAge = /(?:^|,)\s*max-age=(\d+)/i.exec(response.headers.get('cache-control') || '');
  const age = Math.max(0, Number(response.headers.get('age')) || 0);
  const date = Date.parse(response.headers.get('date'));
  let until = now + MAX_AGE_MS;
  if (Number.isFinite(absolute)) until = Math.min(until, absolute);
  if (maxAge) until = Math.min(until, now + Math.max(0,+maxAge[1]-age)*1000,
    (Number.isFinite(date) ? date : now) + Math.max(0,+maxAge[1]-age)*1000);
  return until;
}

async function one(url, deps) {
  const now = deps.now ? deps.now() : Date.now();
  const hit = SOURCES.get(url);
  if (hit && now < hit.expires) return { data:hit.data, record:hit.record, cached:true };
  if (PENDING.has(url)) return PENDING.get(url);
  const run = (async () => {
    // Share the same bounded public snapshot across cold isolates. The stored
    // absolute expiry and original retrieval time are never advanced on a hit.
    const cache = deps.cache;
    const key = new Request('https://telegraph-sky.margyn.workers.dev/__forecast-met-source-v1?url=' + encodeURIComponent(url));
    if (cache) {
      try {
        const response = await cache.match(key);
        if (response) {
          const stored = await response.json();
          const checked = deps.now ? deps.now() : Date.now();
          const expires = Date.parse(stored.record?.cache_valid_until);
          const retrieved = Date.parse(stored.record?.retrieved_at);
          if (stored.url === url && Number.isFinite(retrieved) && retrieved <= checked &&
              Number.isFinite(expires) && checked < expires && expires <= retrieved + MAX_AGE_MS) {
            const data = valid(stored.data, url, retrieved);
            if (SOURCES.size >= MAX_ENTRIES) SOURCES.delete(SOURCES.keys().next().value);
            SOURCES.set(url, { data, expires, record:stored.record });
            return { data, record:stored.record, cached:true, cache_kind:'edge' };
          }
        }
      } catch (_) { /* Cache failure does not prevent an originating-source GET. */ }
    }
    const response = await (deps.fetch || fetch)(url, {
      headers:{ 'user-agent':UA, accept:'application/json' },
      signal:AbortSignal.timeout(deps.deadline_ms ?? DEADLINE_MS)
    });
    if (!response.ok) {
      const error = new Error(`HTTP ${response.status} from MET Norway`);
      error.status = response.status;
      throw error;
    }
    // The same abort signal bounds response-body consumption, not just headers.
    const value = await response.json();
    const checked = deps.now ? deps.now() : Date.now();
    const data = valid(value, url, checked);
    const expires = expiry(response,checked);
    const record = { retrieved_at:new Date(checked).toISOString(),
      cache_valid_until:new Date(expires).toISOString(),
      ...(response.headers.get('last-modified') ? {source_last_modified:response.headers.get('last-modified')} : {}) };
    const cacheable = !/(?:^|,)\s*(?:no-store|no-cache|private)\b/i.test(response.headers.get('cache-control') || '');
    if (cacheable && expires > checked) {
      if (SOURCES.size >= MAX_ENTRIES) SOURCES.delete(SOURCES.keys().next().value);
      SOURCES.set(url,{ data,expires,record });
      if (cache) {
        const stored = new Response(JSON.stringify({ url, data, record }), { headers: {
          'content-type':'application/json',
          'cache-control':`public, max-age=${Math.max(1,Math.floor((expires-checked)/1000))}`
        }});
        const pending = Promise.resolve().then(() => cache.put(key,stored)).catch(() => {});
        if (deps.executionCtx?.waitUntil) deps.executionCtx.waitUntil(pending);
        else await pending;
      }
    }
    return { data,record,cached:false };
  })();
  PENDING.set(url,run);
  try { return await run; } finally { PENDING.delete(url); }
}

export async function forecastMetFetch(url, deps = {}) {
  const requested = new URL(url);
  if (requested.origin !== 'https://api.met.no' || requested.pathname !== '/weatherapi/locationforecast/2.0/complete')
    throw new Error('unexpected MET forecast URL');
  const attempts = [];
  for (const endpoint of ['complete','compact']) {
    const target = new URL(url);
    target.pathname = '/weatherapi/locationforecast/2.0/' + endpoint;
    const started = deps.now ? deps.now() : Date.now();
    try {
      const result = await one(target.href,deps);
       attempts.push({ url:target.href,status:'available',cached:result.cached,
         ...(result.cache_kind ? {cache_kind:result.cache_kind} : {}),
        elapsed_ms:(deps.now ? deps.now() : Date.now())-started });
      return {data:result.data,url:target.href,
        transport:{requested_url:url,served_url:target.href,endpoint,
          compact_fallback:endpoint==='compact',attempts,
          ...(endpoint==='compact' ? { note:'Compact contains only fields actually published by MET on that endpoint. Complete-only probability fields are not reconstructed.' } : {})}};
    } catch (error) {
      attempts.push({ url:target.href,status:'unavailable',http_status:error.status ?? null,
        error:String(error).slice(0,180),elapsed_ms:(deps.now ? deps.now() : Date.now())-started });
      // An access/quota/client refusal is final for this service, across variants.
      if (error.status && error.status < 500) throw error;
      if (endpoint==='compact') {
        const failure = new Error('MET complete and compact transport unavailable');
        failure.attempts = attempts;
        throw failure;
      }
    }
  }
}

export function forecastMetSource(name,url,updatedAt) {
  const record = SOURCES.get(url)?.record;
  return { name,url,...(updatedAt ? {updated_at:updatedAt} : {}),...(record || {}) };
}
