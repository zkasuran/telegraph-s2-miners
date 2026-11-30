// Original request-aware parser of documented Sensor.Community publisher averages.
// Data: DbCL 1.0 / ODbL 1.0. No generated readings or locally estimated averages.
import {verifySensor as individual, parseInput, sensorID, extractReading, convertReading} from './sensor.mjs';
import {ndbcID} from './ndbc.mjs';
import {publicID} from './public-observations.mjs';
import {coopsID} from './coops.mjs';

const HOST = 'https://data.sensor.community/static/v2/';
const UA = 'Telewire-Sensor/8.0 (Telegraph Season II; operator github.com/zkasuran)';
const INDEXES = new Map();
let queue = Promise.resolve(), lastRequest = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const fail = (reason, error = 'invalid_params') => ({
  intent: 'SENSOR_TELEMETRY_VERIFY_GENERAL', ok: false, model_used: false,
  error, verdict: 'Insufficient information', summary: `Insufficient information. ${reason}`,
  as_of: new Date().toISOString()
});

export function averageRequest(q) {
  const input = parseInput(q);
  const text = String(input.metric || input.subject || '');
  if (!/\b(?:average|mean)\b/i.test(text)) return null;
  // "Average wave period" is an existing NDBC quantity, not this aggregation.
  if (!input.id && !/sensor\s*[.]\s*community/i.test(String(input.sensor || ''))) return null;
  if ([...q.values()].some(value => value.length > 20000)) throw new Error('The sensor input exceeds 20,000 characters.');
  for (const key of ['sensor', 'metric', 'max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
    if (key !== 'max_age_s' && q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  const aliases = [
    [300, /\b(?:5|five)[ -]*minutes?\b/gi],
    [3600, /\b(?:1|one)[ -]*hours?\b/gi],
    [86400, /\b(?:24|twenty[ -]*four)[ -]*hours?\b/gi]
  ];
  let clean = text;
  const windows = [];
  for (const [seconds, pattern] of aliases) {
    for (const match of clean.matchAll(pattern)) windows.push(seconds);
    clean = clean.replace(pattern, ' ');
  }
  if (windows.length !== 1 || /\b(?:minute|hour|day|second)s?\b/i.test(clean)) throw new Error('Select exactly one documented average window: five minutes, one hour, or 24 hours.');
  if ([...clean.matchAll(/\b(?:average|mean)\b/gi)].length !== 1) throw new Error('Select one quantity and one publisher average, not several aggregations.');
  clean = clean.replace(/\b(?:average|mean|last|over|the|of)\b/gi, ' ');
  const normalized = new URLSearchParams(q);
  if (input.metric) {
    normalized.set('sensor', String(input.sensor));
    normalized.set('metric', clean.trim());
  } else {
    for (const key of ['question', 'query', 'q', 'text', 'input', 'content', 'data', 'readings', 'metrics']) normalized.delete(key);
    normalized.set('question', clean.trim());
  }
  const parsed = parseInput(normalized);
  const ids = new Set();
  for (const part of [String(input.sensor || ''), input.subject]) {
    for (const m of part.matchAll(/sensor\s*[.]\s*community\s*(?:sensor\s*)?(?:api\s*[- ]?\s*id\s*)?[:#=-]?\s*([1-9]\d{0,8})\b/gi)) ids.add(m[1]);
    for (const m of part.matchAll(/https:\/\/(?:(?:data\.sensor\.community\/airrohr)|(?:api\.sensor\.community))\/v1\/sensor\/([1-9]\d{0,8})\/?(?=$|[\s.,;])/gi)) ids.add(m[1]);
    if (ndbcID(part) || publicID(part) || coopsID(part)) throw new Error('Publisher averages on this route require exactly one Sensor.Community identity; other sources cannot be substituted.');
  }
  if (/^[1-9]\d{0,8}$/.test(String(input.sensor || '').trim())) ids.add(sensorID(String(input.sensor), true));
  if (ids.size !== 1 || !parsed.id || !parsed.spec || input.supplied) throw new Error('Supply exactly one Sensor.Community sensor and one supported quantity with an explicit average window.');
  const ageText = q.get('max_age_s');
  const maxAge = ageText === null ? 600 : Number(ageText);
  if (ageText !== null && (!/^\d+$/.test(ageText) || !Number.isInteger(maxAge) || maxAge < 1 || maxAge > 3600)) throw new Error('max_age_s must be an integer between 1 and 3600 seconds.');
  const window = windows[0];
  const file = window === 3600 ? 'data.1h.json' : window === 86400 ? 'data.24h.json' :
    ['P0', 'P1', 'P2', 'P4'].includes(parsed.spec.field) ? 'data.dust.min.json' : 'data.temp.min.json';
  return {...parsed, window, maxAge, url: HOST + file};
}

// Parse one top-level JSON object at a time to avoid allocating the entire feed's
// location/metadata tree. Cache only fields actually needed for measurement proof.
export function indexFeed(text) {
  if (typeof text !== 'string' || text.length > 16000000) throw new Error('The publisher response exceeds the supported size.');
  const result = new Map();
  let depth = 0, quoted = false, escape = false, start = -1, opened = false, closed = false, state = 'first';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (escape) escape = false;
      else if (c === '\\') escape = true;
      else if (c === '"') quoted = false;
      continue;
    }
    if (c === '"') { if (!depth) throw new Error('Invalid publisher array.'); quoted = true; continue; }
    if (!depth) {
      if (/\s/.test(c)) continue;
      if (!opened && c === '[') { opened = true; continue; }
      if (opened && !closed && c === '{' && ['first', 'next'].includes(state)) { depth = 1; start = i; continue; }
      if (opened && !closed && c === ',' && state === 'separator') { state = 'next'; continue; }
      if (opened && !closed && c === ']' && ['first', 'separator'].includes(state)) { closed = true; continue; }
      throw new Error('The publisher did not return an observation array.');
    }
    if (c === '{' || c === '[') depth++;
    if (c === '}' || c === ']') {
      depth--;
      if (!depth) {
        state = 'separator';
        const row = JSON.parse(text.slice(start, i + 1));
        const id = String(row.sensor?.id || '');
        if (!/^[1-9]\d{0,8}$/.test(id) || !Array.isArray(row.sensordatavalues)) throw new Error('Malformed publisher observation.');
        const compact = {id: row.id, timestamp: row.timestamp,
          sensor: {id: row.sensor.id, sensor_type: {name: row.sensor.sensor_type?.name}},
          sensordatavalues: row.sensordatavalues.filter(v => ['temperature', 'humidity', 'pressure', 'P0', 'P1', 'P2', 'P4'].includes(v.value_type)).map(v => ({value_type: v.value_type, value: v.value}))};
        if (!result.has(id)) result.set(id, []);
        result.get(id).push(compact);
      }
    }
  }
  if (!opened || !closed || depth || quoted) throw new Error('Incomplete publisher response.');
  return result;
}

async function publisher(url, fetcher) {
  const cached = INDEXES.get(url);
  if (cached && Date.now() - cached.at < 60000) return cached.promise;
  const promise = queue.catch(() => {}).then(async () => {
    await sleep(Math.max(0, 1000 - (Date.now() - lastRequest)));
    for (let attempt = 0; attempt < 3; attempt++) {
      lastRequest = Date.now();
      let response;
      try { response = await fetcher(url, {headers: {'User-Agent': UA, Accept: 'application/json'}, signal: AbortSignal.timeout(7000)}); }
      catch (error) { if (attempt === 2) throw new Error('The public average source could not be reached.'); await sleep(1000 * 2 ** attempt); continue; }
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 2) {
        const retry = Number(response.headers.get('Retry-After'));
        await response.body?.cancel();
        await sleep(Math.max(1000 * 2 ** attempt, Number.isFinite(retry) ? Math.min(retry, 10) * 1000 : 0));
        continue;
      }
      if (!response.ok) throw new Error(`The public average source returned HTTP ${response.status}.`);
      if (Number(response.headers.get('Content-Length')) > 16000000) { await response.body?.cancel(); throw new Error('The publisher response exceeds the supported size.'); }
      const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', {fatal: true});
      let size = 0, text = '';
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > 16000000) throw new Error('The publisher response exceeds the supported size.');
          text += decoder.decode(part.value, {stream: true});
        }
        text += decoder.decode();
      } catch (error) { await reader.cancel(); throw error; }
      return {index: indexFeed(text), source_url: url, retrieved_at: new Date().toISOString()};
    }
  });
  queue = promise.then(() => {}, () => {});
  // Four documented feeds; bound retained indexes to two. Edge/runtime caches
  // must never extend an index beyond its original retrieval time.
  if (INDEXES.size >= 2) INDEXES.delete(INDEXES.keys().next().value);
  const entry = {at: Date.now(), promise};
  INDEXES.set(url, entry);
  try { const source = await promise; entry.at = Date.parse(source.retrieved_at); return source; }
  catch (error) { if (INDEXES.get(url) === entry) INDEXES.delete(url); throw error; }
}

export async function verifySensor(q, fetcher = fetch) {
  let request;
  try { request = averageRequest(q); }
  catch (error) { return fail(error.message); }
  if (!request) return individual(q, fetcher);
  try {
    const source = await publisher(request.url, fetcher);
    const reading = convertReading(extractReading(source.index.get(request.id) || [], request.id,
      request.spec, Date.now(), request.maxAge), request.spec);
    const windowLabel = {300: 'five-minute', 3600: 'one-hour', 86400: '24-hour'}[request.window];
    return {
      intent: 'SENSOR_TELEMETRY_VERIFY_GENERAL', ok: true, model_used: false, ...reading,
      metric: `${reading.metric} ${windowLabel} average`, verdict: 'Publisher average reported',
      aggregation: 'publisher_reported_average', aggregation_window_seconds: request.window,
      timestamp_semantics: 'Source record timestamp; exact aggregation interval bounds and sample count not supplied.',
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, publisher ${windowLabel} average; source timestamp ${reading.observed_at}, not an instantaneous reading${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}. Exact window bounds, sample count and calibration are not independently verified. Source: ${source.source_url}`,
      source: 'Sensor.Community documented v2 publisher averages', source_url: source.source_url,
      retrieved_at: source.retrieved_at, verification: 'publisher_average_not_independently_calibrated',
      attribution: 'Sensor.Community contributors; database contents DbCL 1.0, database ODbL 1.0.',
      license_url: 'https://opendatacommons.org/licenses/odbl/1-0/', as_of: new Date().toISOString()
    };
  } catch (error) { return fail(error.message, 'source_unavailable_or_invalid'); }
}
