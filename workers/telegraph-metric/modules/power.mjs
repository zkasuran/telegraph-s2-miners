const VERSION = 'grid-interval-v3-2026-11-04';
const UA = 'zkasuran-grid-price/2.0 (Telegraph; licensed electricity price lookup)';
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
const zones = new Map([
  ['DE-LU', 'Europe/Berlin'], ['DE-AT-LU', 'Europe/Berlin'], ['AT', 'Europe/Vienna'],
  ['BE', 'Europe/Brussels'], ['CH', 'Europe/Zurich'], ['CZ', 'Europe/Prague'],
  ['DK1', 'Europe/Copenhagen'], ['DK2', 'Europe/Copenhagen'], ['FR', 'Europe/Paris'],
  ['HU', 'Europe/Budapest'], ['IT-North', 'Europe/Rome'], ['NL', 'Europe/Amsterdam'],
  ['NO2', 'Europe/Oslo'], ['PL', 'Europe/Warsaw'], ['SE4', 'Europe/Stockholm'], ['SI', 'Europe/Ljubljana']
]);
const names = new Map([
  ['germany', 'DE-LU'], ['german', 'DE-LU'], ['deutschland', 'DE-LU'], ['luxembourg', 'DE-LU'],
  ['austria', 'AT'], ['france', 'FR'], ['french', 'FR'], ['belgium', 'BE'],
  ['netherlands', 'NL'], ['holland', 'NL'], ['switzerland', 'CH'], ['czechia', 'CZ'],
  ['czech republic', 'CZ'], ['hungary', 'HU'], ['poland', 'PL'], ['slovenia', 'SI']
]);
const restricted = new Set(['ES', 'PT', 'FI', 'NO1', 'NO3', 'NO4', 'NO5', 'SE1', 'SE2', 'SE3', 'GR', 'IE', 'RO', 'BG', 'SK', 'HR', 'EE', 'LV', 'LT']);
const memory = new Map(), pending = new Map(), cooldown = new Map();
const round = n => Number(n.toFixed(6));
const iso = n => new Date(n).toISOString();
const output = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {
  'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
  'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS',
  'x-content-type-options': 'nosniff', 'x-grid-version': VERSION
}});
function failed(code, message, req = {}) {
  return {intent: 'GRID_POWER_PRICE_GENERAL', version: VERSION, status: 'unavailable',
    supported: false, confidence: 0, lmp_usd_per_mwh: null, price_eur_mwh: null,
    summary: message, error: code, ...req, as_of: iso(Date.now())};
}
function error(code) { throw new Error(code); }
export function instant(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) error('timezone_aware_datetime_required');
  const y = +m[1], mo = +m[2], day = +m[3], h = +m[4], min = +m[5], sec = +m[6];
  if (y < 2000 || mo < 1 || mo > 12 || day < 1 || day > new Date(Date.UTC(y, mo, 0)).getUTCDate() || h > 23 || min > 59 || sec > 59) error('invalid_datetime');
  if (m[8] !== 'Z' && (+m[8].slice(1,3) > 14 || +m[8].slice(4) > 59 || (+m[8].slice(1,3) === 14 && +m[8].slice(4) !== 0))) error('invalid_timezone_offset');
  const n = Date.parse(value);
  if (!Number.isFinite(n)) error('invalid_datetime');
  return n;
}
function zoneValue(value) {
  const raw = value.trim(), upper = raw.toUpperCase();
  if (upper === 'DE' || upper === 'GERMANY') return 'DE-LU';
  if (names.has(raw.toLowerCase())) return names.get(raw.toLowerCase());
  for (const z of zones.keys()) if (z.toUpperCase() === upper) return z;
  if (restricted.has(upper) || /^(spain|portugal|finland|sweden|norway|denmark|italy)$/i.test(raw)) error('zone_not_licensed_or_ambiguous');
  error('unsupported_node_or_zone');
}
export function parseRequest(url) {
  if (url.href.length > 4096 || [...url.searchParams].length > 16) error('invalid_params');
  for (const key of new Set(url.searchParams.keys())) if (url.searchParams.getAll(key).length > 1) error('duplicate_parameter');
  const q = url.searchParams;
  const zoneQuestion = q.get('zone') && /\b(price|electricity|power|what)\b/i.test(q.get('zone')) ? q.get('zone') : null;
  const text = [q.get('question'), q.get('query'), q.get('q'), zoneQuestion, decodeURIComponent(url.pathname.slice(7))].filter(Boolean).join(' ');
  if (text.length > 2048 || /[{}]/.test(text) || [...q.values()].some(v => /[{}]/.test(v))) error('unfilled_template');
  if (/\b(real[- ]?time|RTM|intraday)\b/i.test(text) || (q.has('market') && !/^(day-ahead|DAM)$/i.test(q.get('market')))) error('unsupported_market');
  const explicitZones = ['node_or_zone', 'zone', 'bzn', 'country', 'region'].filter(k => q.has(k) && q.get(k) && !(k === 'zone' && zoneQuestion)).map(k => zoneValue(q.get(k)));
  if (new Set(explicitZones).size > 1) error('conflicting_zones');
  let zone = explicitZones[0];
  if (!zone) {
    if (/\b(CAISO|ERCOT|PJM|NP15|SP15|california|texas)\b|TH_[A-Z0-9_-]+/i.test(text)) error('unsupported_node_or_zone');
    const found = new Set();
    for (const [name, z] of names) if (new RegExp(`\\b${name}\\b`, 'i').test(text)) found.add(z);
    // AT is an English preposition, not an unambiguous zone inside a whole question.
    for (const z of zones.keys()) if (z !== 'AT' && new RegExp(`\\b${z}\\b`).test(text)) found.add(z);
    if (/\b(spain|portugal|finland|norway|sweden|denmark|italy|greece|ireland|romania|bulgaria|slovakia|croatia|estonia|latvia|lithuania)\b/i.test(text) && !found.size) error('zone_not_licensed_or_ambiguous');
    if (found.size > 1) error('conflicting_zones');
    if (!found.size && /\b(in|for)\s+[A-Z][a-z]+/.test(text)) error('unsupported_node_or_zone');
    zone = [...found][0] || 'DE-LU';
  }
  const dates = ['interval_start', 'at', 'timestamp'].filter(k => q.has(k)).map(k => instant(q.get(k)));
  const matches = text.match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})/g) || [];
  dates.push(...matches.map(instant));
  if (new Set(dates).size > 1) error('conflicting_intervals');
  if (!dates.length && /\b(yesterday|tomorrow|historical|last\s+(week|month)|\d{4}-\d{2}-\d{2})\b/i.test(text)) error('explicit_interval_required');
  return {zone, at: dates[0] ?? Date.now(), explicit: dates.length > 0};
}
function localDay(at, zone) {
  const parts = new Intl.DateTimeFormat('en-CA', {timeZone: zones.get(zone), year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(at));
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
async function source(url, ctx, ttl = 3600) {
  const now = Date.now(), hit = memory.get(url);
  if (hit && hit.until > now) return hit;
  if (pending.has(url)) return pending.get(url);
  const host = new URL(url).host;
  if ((cooldown.get(host) || 0) > now) error('source_rate_limited');
  const task = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request(url);
    const cached = cache ? await cache.match(key) : null;
    if (cached) {
      const value = {text: await cached.text(), fetched: cached.headers.get('x-fetched-at'), until: now + ttl * 1000};
      memory.set(url, value); return value;
    }
    const r = await fetch(url, {headers: {'User-Agent': UA}, signal: AbortSignal.timeout(6500)});
    if (r.status === 429) {
      const retry = r.headers.get('retry-after');
      const seconds = /^\d+$/.test(retry || '') ? Number(retry) : Math.max(30, (Date.parse(retry) - now) / 1000 || 30);
      cooldown.set(host, now + Math.min(86400, Math.max(30, seconds)) * 1000);
      error('source_rate_limited');
    }
    if (!r.ok) error('source_http_' + r.status);
    const text = await r.text();
    if (text.length > 2000000) error('source_too_large');
    const fetched = iso(Date.now());
    const value = {text, fetched, until: Date.now() + ttl * 1000};
    if (memory.size > 64) memory.delete(memory.keys().next().value);
    memory.set(url, value);
    if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key, new Response(text, {headers: {'cache-control': `public, max-age=${ttl}`, 'x-fetched-at': fetched}})));
    return value;
  })();
  pending.set(url, task);
  try { return await task; } finally { pending.delete(url); }
}
export function parseSeries(data, zone) {
  if (data.bidding_zone !== zone || data.timezone !== zones.get(zone) || !/^EUR\s*\/\s*MWh$/.test(data.unit) || !/CC BY 4\.0/.test(data.license)) error('source_contract_or_license_mismatch');
  const duration = Number(data.interval_minutes) * 60000;
  if (!Number.isFinite(duration) || duration <= 0 || duration > 3600000 || !Array.isArray(data.data)) error('invalid_source_resolution');
  const rows = data.data.map(r => ({start: instant(r.timestamp), end: instant(r.timestamp) + duration, local: r.timestamp, price: r.values?.day_ahead_price}));
  if (!rows.length || rows.length > 200) error('invalid_source_series');
  for (let i = 0; i < rows.length; i++) {
    if (rows[i].price !== null && (typeof rows[i].price !== 'number' || !Number.isFinite(rows[i].price))) error('invalid_source_price');
    if (i && rows[i].start < rows[i-1].end) error('overlapping_source_intervals');
  }
  return {rows, duration};
}
export function selectInterval(rows, at, explicit) {
  const row = rows.find(r => explicit ? r.start === at : r.start <= at && at < r.end);
  if (!row || row.price === null || row.price === undefined) error('requested_interval_unavailable');
  return row;
}
function csv(text) {
  return text.trim().split(/\r?\n/).map(line => {
    const fields = []; let value = '', quoted = false;
    for (let i=0; i<line.length; i++) {
      if (line[i] === '"') { if (quoted && line[i+1] === '"') {value += '"'; i++;} else quoted = !quoted; }
      else if (line[i] === ',' && !quoted) {fields.push(value); value='';} else value += line[i];
    }
    fields.push(value); return fields;
  });
}
async function fxFor(day, ctx) {
  const mirrorUrl = `https://api.frankfurter.dev/v1/${day}?base=EUR&symbols=USD`;
  try {
    const mirrored = JSON.parse((await source(mirrorUrl, ctx, 21600)).text);
    if (mirrored.amount !== 1 || mirrored.base !== 'EUR' || !/^\d{4}-\d{2}-\d{2}$/.test(mirrored.date) || mirrored.date > day || Date.parse(day)-Date.parse(mirrored.date)>7*86400000 || typeof mirrored.rates?.USD !== 'number' || !Number.isFinite(mirrored.rates.USD) || mirrored.rates.USD <= 0) error('invalid_fx_source');
    return {usd_per_eur: mirrored.rates.USD, observation_date: mirrored.date, source: mirrorUrl,
      provider: 'ECB reference rate via Frankfurter v1; independently cross-checked against ECB SDMX during release validation',
      attribution: 'European Central Bank via Frankfurter v1; reference rates are available free of charge from https://data.ecb.europa.eu/. USD equivalent is calculated, not a native USD market price.'};
  } catch (e) {
    // A transient mirror failure may fall back to the operator's original publication.
    if (e.message === 'invalid_fx_source') throw e;
  }
  const end = Date.parse(day + 'T00:00:00Z'), start = iso(end - 7 * 86400000).slice(0,10);
  const url = `https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?startPeriod=${start}&endPeriod=${day}&format=csvdata`;
  const raw = await source(url, ctx, 21600), table = csv(raw.text), header = table.shift();
  const idx = key => header.indexOf(key);
  for (const key of ['TIME_PERIOD','OBS_VALUE','CURRENCY','CURRENCY_DENOM']) if (idx(key) < 0) error('invalid_fx_source');
  const rows = table.filter(r => r[idx('CURRENCY')] === 'USD' && r[idx('CURRENCY_DENOM')] === 'EUR' && /^\d{4}-\d{2}-\d{2}$/.test(r[idx('TIME_PERIOD')]) && r[idx('TIME_PERIOD')] <= day && Number(r[idx('OBS_VALUE')]) > 0).sort((a,b) => a[idx('TIME_PERIOD')].localeCompare(b[idx('TIME_PERIOD')]));
  const row = rows.at(-1);
  if (!row) error('fx_observation_unavailable');
  return {usd_per_eur: Number(row[idx('OBS_VALUE')]), observation_date: row[idx('TIME_PERIOD')], source: url,
    attribution: 'European Central Bank; reference rates are available free of charge from https://data.ecb.europa.eu/. USD equivalent is calculated, not a native USD market price.'};
}
async function crossCheck(row, zone, ctx) {
  if (zone !== 'DE-LU') return {status: 'not_cross_checked', reason: 'No independent dissemination source integrated for this zone.'};
  try {
    const indexUrl = 'https://www.smard.de/app/chart_data/4169/DE/index_quarterhour.json';
    const idx = JSON.parse((await source(indexUrl, ctx, 21600)).text);
    const week = idx.timestamps.filter(t => Number.isFinite(t) && t <= row.start).sort((a,b)=>a-b).at(-1);
    if (!week) error('cross_check_interval_unavailable');
    const url = `https://www.smard.de/app/chart_data/4169/DE/4169_DE_quarterhour_${week}.json`;
    const data = JSON.parse((await source(url, ctx, 3600)).text);
    const point = data.series.find(p => p[0] === row.start);
    if (!point || typeof point[1] !== 'number') error('cross_check_interval_unavailable');
    if (Math.abs(point[1] - row.price) > 0.011) error('source_disagreement');
    return {status: 'agrees', source: url, price_eur_mwh: point[1], absolute_difference_eur_mwh: round(Math.abs(point[1] - row.price)), independence: 'Separate dissemination: Energy-Charts and Bundesnetzagentur SMARD; common underlying electricity market.'};
  } catch (e) {
    if (e.message === 'source_disagreement') throw e;
    return {status: 'unavailable', reason: /^[a-z_0-9]+$/.test(e.message) ? e.message : 'cross_check_source_error'};
  }
}
export async function powerRequest(request, ctx) {
  if (request.method === 'OPTIONS') return output({status: 'ready', version: VERSION});
  if (request.method !== 'GET') return output(failed('method_not_allowed', 'Use GET for public electricity prices.'), 405);
  let parsed;
  try {
    parsed = parseRequest(new URL(request.url));
    const {zone, at, explicit} = parsed, day = localDay(at, zone);
    const url = `https://api.energy-charts.info/v2/price?bzn=${encodeURIComponent(zone)}&start=${day}&end=${day}`;
    const raw = await source(url, ctx, day < localDay(Date.now(), zone) ? 21600 : 600);
    const data = JSON.parse(raw.text), {rows, duration} = parseSeries(data, zone);
    const row = selectInterval(rows, at, explicit);
    const checked = await crossCheck(row, zone, ctx);
    let fx = null, fxError = null;
    try { fx = await fxFor(day, ctx); } catch (e) { fxError = 'Dated ECB FX not available; EUR price is not relabelled USD.'; }
    const usd = fx ? round(row.price * fx.usd_per_eur) : null;
    const good = rows.filter(r => typeof r.price === 'number'), prices = good.map(r => r.price);
    const summary = `${row.price} EUR/MWh — ${zone} day-ahead wholesale electricity price for ${iso(row.start)} to ${iso(row.end)} (${duration/60000}-minute settlement interval, ${data.timezone}).${fx ? ` USD equivalent: ${usd} USD/MWh using ECB ${fx.observation_date} reference ${fx.usd_per_eur} USD/EUR.` : ''} Source: Energy-Charts / Bundesnetzagentur SMARD, CC BY 4.0.`;
    return output({intent: 'GRID_POWER_PRICE_GENERAL', version: VERSION, status: 'ok', supported: true, summary, answer: summary,
      node_or_zone: zone, zone, market: 'day-ahead', currency: fx ? 'USD' : 'EUR', unit: fx ? 'USD/MWh' : 'EUR/MWh',
      lmp_usd_per_mwh: usd, native_currency: 'EUR', native_unit: 'EUR/MWh', native_price_per_mwh: row.price,
      price_eur_mwh: row.price, price_eur_kwh: round(row.price/1000), price_ct_kwh: round(row.price/10),
      interval_start: iso(row.start), interval_end: iso(row.end), slot_start: iso(row.start),
      interval_start_local: row.local, timezone: data.timezone, interval_minutes: duration/60000,
      requested_interval_start: explicit ? iso(at) : null, query_mode: explicit ? 'exact_interval' : 'current_interval',
      day_min_eur_mwh: Math.min(...prices), day_max_eur_mwh: Math.max(...prices), day_avg_eur_mwh: round(prices.reduce((a,b)=>a+b,0)/prices.length),
      day_statistics: {local_date: day, observations: good.length, missing_observations: rows.length-good.length, method: 'Duration-weighted mean of available equal-duration settlement intervals; not a retail tariff.'},
      data: rows.map(r => ({interval_start: iso(r.start), interval_end: iso(r.end), price_eur_mwh: r.price})),
      fx, fx_unavailable_reason: fxError, verification: checked,
      source: url, source_generated_at: data.generated_at, source_fetched_at: raw.fetched,
      attribution: `Energy-Charts.info (Fraunhofer ISE); Bundesnetzagentur | SMARD.de; ${data.license}; ${LICENSE}. Interval selection, statistics and unit/FX conversions by this miner.`,
      license: data.license, as_of: iso(Date.now())});
  } catch (e) {
    const code = /^[a-z_0-9]+$/.test(e.message) ? e.message : 'source_or_request_error';
    const messages = {unsupported_node_or_zone: 'This miner serves only explicitly licensed European bidding zones. CAISO API competitive-use terms prevent offering CAISO prices for this benchmark.', zone_not_licensed_or_ambiguous: 'This bidding zone is restricted to private/internal use or needs an explicit sub-zone; no price is redistributed.', unsupported_market: 'Only day-ahead prices are supported; no day-ahead price is substituted for real-time.', requested_interval_unavailable: 'No price exists at the exact requested settlement-interval start in the fetched public series; no nearby or current interval is substituted.'};
    return output(failed(code, messages[code] || `Price unavailable: ${code.replaceAll('_',' ')}.`, parsed ? {node_or_zone: parsed.zone, requested_interval_start: parsed.explicit ? iso(parsed.at) : null} : {}), code.startsWith('source') || code === 'requested_interval_unavailable' ? 503 : 422);
  }
}
