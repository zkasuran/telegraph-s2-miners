// MIT. Independently implemented public-source context; never reservation inference.
import {AIRPORTS, AIRPORT_SOURCE} from './airport_index.mjs';
import {readTimetable, timetableSummary} from './timetable_lookup.mjs';

const SOURCE = 'https://aviationweather.gov/api/data/metar';
const SECONDARY = 'https://tgftp.nws.noaa.gov/data/observations/metar/stations/';
const AUTH_DOCS = [
  'https://duffel.com/docs/api/v2/orders',
  'https://developers.amadeus.com/self-service/category/flights/api-doc/flight-order-management'
];
const TTL = 60000;
const RETAIN = 3600000;
const MAX_AGE = 7200;
const BACKOFF = 15000;
const stationMemo = new Map();
const failures = new Map();
const inflight = new Map();
const aliases = ['booking', 'question', 'query', 'q', 'text', 'itinerary', 'scenario',
  'input', 'content', 'description', 'claim', 'message', 'details'];
const words = value => value.normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

const names = new Map();
for (const record of Object.values(AIRPORTS)) {
  const key = words(record.name).join(' ');
  if (!names.has(key)) names.set(key, new Map());
  names.get(key).set(record.icao, record);
}
const nameTrie = new Map();
for (const [key, records] of names) {
  if (records.size !== 1) continue;
  const tokens = key.split(' ');
  if (tokens.length < 2) continue;
  let node = nameTrie;
  for (const token of tokens) {
    if (!node.has(token)) node.set(token, new Map());
    node = node.get(token);
  }
  node.set('', [...records.values()][0]);
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store', 'access-control-allow-origin': '*'
  }});
}

export function resolveAirports(subject) {
  const simpleRoute = /^\s*[a-z]{3,4}(?:\s*(?:[-/>,→]|\bto\b)\s*[a-z]{3,4})*\s*$/i.test(subject);
  const original = subject.normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [];
  const tokens = original.map(token => token.toLocaleLowerCase());
  const records = new Map();
  const exact = names.get(tokens.join(' '));
  if (exact?.size === 1) {
    const record = [...exact.values()][0];
    records.set(record.icao, record);
    return [...records.values()];
  }
  // Codes and longest source names are consumed in the SAME left-to-right pass.
  // A name's component words must not become unrelated airport-code guesses.
  for (let i = 0; i < tokens.length; i++) {
    let node = nameTrie;
    let found = null;
    let end = i;
    for (let j = i; j < tokens.length && node.has(tokens[j]); j++) {
      node = node.get(tokens[j]);
      if (node.has('')) { found = node.get(''); end = j; }
    }
    if (found) { records.set(found.icao, found); i = end; continue; }
    const token = original[i];
    if (!/^[A-Za-z]{3,4}$/.test(token) || (!simpleRoute && token !== token.toUpperCase())) continue;
    const record = AIRPORTS[token.toUpperCase()];
    if (record) records.set(record.icao, record);
  }
  return [...records.values()];
}

export function parseMetars(data, stations, fetchedAt, now = Date.now()) {
  if (!Array.isArray(data)) throw new Error('upstream_shape');
  const wanted = new Set(stations);
  const rows = new Map();
  for (const raw of data) {
    if (!raw || !wanted.has(raw.icaoId) || !/^[A-Z]{4}$/.test(raw.icaoId) ||
        typeof raw.rawOb !== 'string' || !Number.isFinite(raw.obsTime)) continue;
    const stamp = new RegExp(`^(?:(?:METAR|SPECI) )?(?:COR )?${raw.icaoId} (?:COR )?(\\d{2})(\\d{2})(\\d{2})Z(?:\\s|$)`).exec(raw.rawOb);
    const observation = raw.obsTime * 1000;
    const date = new Date(observation);
    if (!stamp || !Number.isFinite(date.getTime()) || observation > now + 300000 ||
        Number(stamp[1]) !== date.getUTCDate() || Number(stamp[2]) !== date.getUTCHours() ||
        Number(stamp[3]) !== date.getUTCMinutes()) continue;
    if (!rows.has(raw.icaoId) || rows.get(raw.icaoId).obsTime < raw.obsTime) rows.set(raw.icaoId, raw);
  }
  return stations.map(station => {
    const raw = rows.get(station);
    if (!raw) return {station, status: 'unavailable', flight_category: null, metar: null};
    const age = Math.max(0, Math.floor((now - raw.obsTime * 1000) / 1000));
    const fresh = age <= MAX_AGE;
    return {station, status: fresh ? 'observed' : 'stale',
      observed_at: new Date(raw.obsTime * 1000).toISOString(),
      fetched_at: raw._fetched_at || fetchedAt, age_seconds: age,
      retrieval_status: raw._retrieval_stale ? 'cached_after_source_failure' : 'recently_retrieved',
      flight_category: fresh && ['VFR', 'MVFR', 'IFR', 'LIFR'].includes(raw.fltCat) ? raw.fltCat : null,
      metar: raw.rawOb, source_url: raw._source_url === SECONDARY + station + '.TXT' ?
        raw._source_url : SOURCE + '?ids=' + station + '&format=json'};
  });
}

export function parseNoaaText(text, station) {
  if (!/^[A-Z]{4}$/.test(station) || text.length > 8000) throw new Error('secondary_shape');
  const lines = text.trim().split(/\r?\n/);
  const date = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2})$/.exec(lines[0]);
  const raw = lines.slice(1).join(' ').trim();
  const stamp = new RegExp(`^(?:(?:METAR|SPECI) )?(?:COR )?${station} (?:COR )?(\\d{2})(\\d{2})(\\d{2})Z(?:\\s|$)`).exec(raw);
  if (!date || !stamp || stamp[1] !== date[3] || stamp[2] !== date[4] || stamp[3] !== date[5]) {
    throw new Error('secondary_shape');
  }
  const iso = `${date[1]}-${date[2]}-${date[3]}T${date[4]}:${date[5]}:00.000Z`;
  const time = Date.parse(iso);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== iso) throw new Error('secondary_shape');
  return {icaoId: station, obsTime: time / 1000, rawOb: raw,
    _source_url: SECONDARY + station + '.TXT'};
}

const valid = entry => entry && typeof entry.fetched_at === 'string' &&
  Array.isArray(entry.data) && Date.now() - Date.parse(entry.fetched_at) >= 0 &&
  Date.now() - Date.parse(entry.fetched_at) < TTL;
const retainable = entry => entry && typeof entry.fetched_at === 'string' &&
  Array.isArray(entry.data) && Date.now() - Date.parse(entry.fetched_at) >= 0 &&
  Date.now() - Date.parse(entry.fetched_at) < RETAIN;
const recentFailure = entry => entry && /^upstream_/.test(entry.error) &&
  Number.isFinite(entry.at) && Date.now() >= entry.at && Date.now() - entry.at < BACKOFF;
const stationKey = station => new Request('https://telegraph-trip.margyn.workers.dev/.transit-cache/v16/' + station);
const failureKey = station => new Request('https://telegraph-trip.margyn.workers.dev/.transit-cache/v17-failure/' + station);

function remember(entry, stations) {
  for (const station of stations) {
    const data = entry.data.filter(row => row?.icaoId === station &&
      parseMetars([row], [station], entry.fetched_at)[0].status !== 'unavailable');
    // A missing/invalid station in an otherwise successful batch is not a refresh.
    if (!data.length) continue;
    const previous = stationMemo.get(station);
    if (retainable(previous) && Math.max(...previous.data.map(row => row.obsTime)) >
        Math.max(...data.map(row => row.obsTime))) continue;
    if (stationMemo.size >= 512 && !stationMemo.has(station)) stationMemo.delete(stationMemo.keys().next().value);
    stationMemo.set(station, {fetched_at: entry.fetched_at, data});
  }
}

async function persistStations(stations, cache) {
  if (!cache) return;
  for (const station of stations) {
    const entry = stationMemo.get(station);
    if (!retainable(entry)) continue;
    try {
      await cache.put(stationKey(station), new Response(JSON.stringify(entry), {headers: {
        'content-type': 'application/json', 'cache-control': 'public, max-age=3600'
      }}));
    } catch { /* Cache API only; persistence failure never invalidates observations. */ }
  }
}

async function fetchBatch(stations, fetcher, cache) {
  const ids = [...stations].sort().join(',');
  const url = SOURCE + '?ids=' + encodeURIComponent(ids) + '&format=json';
  if (inflight.has(url)) return inflight.get(url);
  const operation = (async () => {
    if (cache) {
      try {
        const hit = await cache.match(new Request(url));
        const cached = hit && await hit.json();
        if (valid(cached)) return cached;
      } catch { /* Cache is optional. */ }
    }
    const response = await fetcher(url, {headers: {
      'User-Agent': 'zkasuran-transit/17.0 (Telegraph; official METAR context, no booking inference)',
      'Accept': 'application/json'
    }, signal: AbortSignal.timeout(2000)});
    if (!response.ok) throw new Error('upstream_http_' + response.status);
    const data = response.status === 204 ? [] : await response.json();
    if (!Array.isArray(data) || data.length > 100) throw new Error('upstream_shape');
    const entry = {data, fetched_at: new Date(Date.now()).toISOString()};
    if (cache) {
      try {
        await cache.put(new Request(url), new Response(JSON.stringify(entry), {headers: {
          'content-type': 'application/json', 'cache-control': 'public, max-age=60'
        }}));
      } catch { /* No KV dependency. */ }
    }
    return entry;
  })();
  inflight.set(url, operation);
  try { return await operation; } finally { inflight.delete(url); }
}

async function readMetars(stations, fetcher, cache) {
  if (cache) {
    for (const station of stations) {
      if (valid(stationMemo.get(station))) continue;
      try {
        const hit = await cache.match(stationKey(station));
        const entry = hit && await hit.json();
        if (retainable(entry) && (!retainable(stationMemo.get(station)) ||
            entry.fetched_at > stationMemo.get(station).fetched_at)) remember(entry, [station]);
        if (!recentFailure(failures.get(station))) {
          const failed = await cache.match(failureKey(station));
          const failure = failed && await failed.json();
          if (recentFailure(failure)) failures.set(station, failure);
        }
      } catch { /* Isolate-memory context remains available. */ }
    }
  }
  const refresh = stations.filter(station => !valid(stationMemo.get(station)));
  const missing = refresh.filter(station => !recentFailure(failures.get(station)));
  let error = refresh.map(station => failures.get(station)).find(recentFailure)?.error || null;
  if (missing.length) {
    try {
      const entry = await fetchBatch(missing, fetcher, cache);
      remember(entry, missing);
      await persistStations(missing, cache);
    } catch (exc) {
      error = exc.name === 'TimeoutError' ? 'upstream_timeout' :
        (/^upstream_/.test(exc.message) ? exc.message : 'upstream_unavailable');
    }
    // Partial, empty, stale and malformed station records need the SAME bounded
    // fallback as HTTP failure. Never erase a previous source observation with [].
    const unresolved = missing.filter(station => !valid(stationMemo.get(station)) ||
      parseMetars(stationMemo.get(station).data, [station], stationMemo.get(station).fetched_at)[0].status !== 'observed');
    if (unresolved.length) {
      error ||= 'upstream_missing_observation';
      const deadline = Date.now() + 2200;
      for (const station of unresolved.slice(0, 2)) {
        if (deadline - Date.now() < 100) break;
        try {
          const url = SECONDARY + station + '.TXT';
          let entry;
          if (cache) {
            try {
              const hit = await cache.match(new Request(url));
              const cached = hit && await hit.json();
              if (valid(cached)) entry = cached;
            } catch { /* Cache is optional. */ }
          }
          if (!entry) {
            const response = await fetcher(url, {headers: {
              'User-Agent': 'zkasuran-transit/17.0 (Telegraph; bounded official NOAA fallback)',
              'Accept': 'text/plain'
            }, signal: AbortSignal.timeout(Math.max(1, Math.min(1000, deadline - Date.now())))});
            if (!response.ok || response.status === 204) throw new Error('secondary_http');
            entry = {data: [parseNoaaText(await response.text(), station)],
              fetched_at: new Date(Date.now()).toISOString()};
            if (cache) {
              try {
                await cache.put(new Request(url), new Response(JSON.stringify(entry), {headers: {
                  'content-type': 'application/json', 'cache-control': 'public, max-age=60'
                }}));
              } catch { /* No KV dependency. */ }
            }
          }
          remember(entry, [station]);
          await persistStations([station], cache);
        } catch { /* No fabricated observation after fallback failure. */ }
        if (station !== unresolved.slice(0, 2).at(-1)) await new Promise(resolve => setTimeout(resolve, 200));
      }
      for (const station of unresolved) {
        if (valid(stationMemo.get(station)) &&
            parseMetars(stationMemo.get(station).data, [station], stationMemo.get(station).fetched_at)[0].status === 'observed') continue;
        const failure = {at: Date.now(), error};
        if (failures.size >= 512 && !failures.has(station)) failures.delete(failures.keys().next().value);
        failures.set(station, failure);
        if (cache) {
          try {
            await cache.put(failureKey(station), new Response(JSON.stringify(failure), {headers: {
              'content-type': 'application/json', 'cache-control': 'public, max-age=15'
            }}));
          } catch { /* Source retry backoff uses memory and Cache API, never KV. */ }
        }
      }
    }
  }
  const entries = stations.map(station => stationMemo.get(station)).filter(retainable);
  return {data: entries.flatMap(entry => entry.data.map(row => ({...row,
      _fetched_at: entry.fetched_at, _retrieval_stale: !valid(entry)}))),
    fetched_at: entries.map(entry => entry.fetched_at).sort()[0] || new Date(Date.now()).toISOString(),
    error};
}

export async function canonicalTransit(request, fetcher = fetch, cache = globalThis.caches?.default) {
  const url = new URL(request.url);
  if (url.pathname.replace(/\/+$/, '') !== '/transit-lock') return null;
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {
    'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS'
  }});
  if (request.method !== 'GET') return json({error: 'method_not_allowed'}, 405);
  const supplied = aliases.flatMap(key => url.searchParams.getAll(key).map(value => ({key, value})))
    .filter(item => item.value.trim());
  if (aliases.some(key => url.searchParams.getAll(key).length > 1)) return json({error: 'duplicate_input'}, 400);
  if (supplied.some(item => new TextEncoder().encode(item.value).length > 8000)) return json({error: 'input_too_long'}, 400);
  const booking = supplied.find(item => item.key === 'booking');
  const subject = booking?.value || supplied[0]?.value || '';
  const timetable = await readTimetable(subject, fetcher, cache);
  const airportMap = new Map();
  for (const item of supplied) {
    if (/^\s*MBTA\b/i.test(item.value)) continue;
    for (const airport of resolveAirports(item.value)) airportMap.set(airport.icao, airport);
  }
  const airports = [...airportMap.values()];
  let conditions = [];
  let error = null;
  if (airports.length > 8) return json({error: 'too_many_airports', max_airports: 8}, 400);
  if (airports.length) {
    try {
      const entry = await readMetars(airports.map(r => r.icao), fetcher, cache);
      conditions = parseMetars(entry.data, airports.map(r => r.icao), entry.fetched_at);
      error = entry.error;
    } catch (exc) {
      error = exc.name === 'TimeoutError' ? 'upstream_timeout' :
        (/^upstream_/.test(exc.message) ? exc.message : 'upstream_unavailable');
      conditions = airports.map(r => ({station: r.icao, status: 'unavailable', flight_category: null, metar: null}));
    }
  }
  const observed = conditions.filter(r => r.status === 'observed');
  const statement = subject ?
    'Insufficient information. This service has no authenticated reservation record for this reference; whether the fare, seat or booking is locked, its price and its expiry remain unverified.' :
    'Insufficient information. Supply a route or booking reference as booking, question, query, text or itinerary.';
  const context = observed.length ? ' Airport METAR observations: ' +
    observed.map(r => `${r.station} ${r.flight_category || 'category unavailable'} at ${r.observed_at}`).join('; ') +
    (observed.some(r => r.retrieval_status === 'cached_after_source_failure') ?
      '. Source refresh failed; the explicitly timestamped cached observations are retained' : '') +
    '. Airport weather does not confirm a booking or guarantee a connection.' :
    (subject ? ' No current airport weather context was established for this reference.' : '');
  const summary = statement + (timetable ? timetableSummary(timetable) : context);
  return json({intent: 'TRAVEL_TRANSIT_LOCK_GENERAL', route: subject || null,
    locked: null, price: null, currency: null, expires_at: null,
    verdict: 'Insufficient information', status: 'unverified', confidence: 0,
    summary, reason: summary, as_of: new Date(Date.now()).toISOString(),
    booking_record_checked: false, airports,
    airport_conditions: conditions, weather_error: error,
    ...(timetable ? {timetable} : {}),
    max_observation_age_seconds: MAX_AGE,
    source_refresh_interval_seconds: TTL / 1000, max_cached_retrieval_age_seconds: RETAIN / 1000,
    source_failure_backoff_seconds: BACKOFF / 1000,
    source: timetable?.matches.length ? 'MassDOT/MBTA timetable (schedule only)' :
      (observed.length ? 'NOAA/NWS METAR observations (weather only)' : null),
    provenance: {airport_reference: AIRPORT_SOURCE, weather_source_url: SOURCE,
      secondary_weather_source_url: SECONDARY,
      reservation_access_documentation: AUTH_DOCS},
    attribution: 'Airport reference: OurAirports public domain, datasets formatting ODC-PDDL-1.0. Weather: NOAA/NWS public-domain observations; no affiliation or endorsement.' +
      (timetable ? ' Timetable data provided by MassDOT/MBTA under the MassDOT Developers License Agreement. Not an official agency product; source data remain owned by MassDOT and are supplied as-is without guarantees.' : '')});
}
