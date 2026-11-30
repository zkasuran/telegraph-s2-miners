import { hkoDaily } from './hko-daily.mjs';
import { riaDaily, riaEligible } from './ria-daily.mjs';
import { fmiDaily, fmiEligible } from './fmi-daily.mjs';
import { siloDaily, siloCandidates } from './silo-daily.mjs';
import { historicalGeocode, transientGeocodeError } from './historical-geocode.mjs';
import { gazetteerPlace } from './historical-gazetteer.mjs';
import { irishDaily, irishNearby } from './irish-daily.mjs';
import { smhiDaily, smhiNearby } from './smhi-daily.mjs';
import { swissDaily } from './swiss-daily.mjs';
import { frenchDaily, frenchNearby } from './france-daily.mjs';
import STATIONS from './stations.mjs';
import { canadianDaily, itemUrl, parseFeature } from './eccc.mjs';
import { dwdNearby, historicalNearby, germanDaily, germanCrossCheck } from './dwd.mjs';
import { nwsDaily } from './nws-daily.mjs';
import { japaneseDaily, japanNearby } from './jma.mjs';
import { dutchDaily, dutchNearby } from './knmi.mjs';
import { canadianConditions } from './eccc-conditions.mjs';
import { recordedMetadataConflict } from './metadata-conflicts.mjs';
import { verifiedStationFallback } from './verified-station.mjs';
import { historicalStationPlace } from './historical-station.mjs';
import { tawesDaily, tawesEligible } from './tawes-daily.mjs';
import { imgwDaily, imgwEligible } from './imgw-daily.mjs';

const NOAA = 'https://www.ncei.noaa.gov/access/services/data/v1';
const IEM = 'https://mesonet.agron.iastate.edu';
const ECCC = 'https://api.weather.gc.ca/collections/climate-daily/items';
const UA = 'SkyWire-historical-weather/3.0 (+https://telegraph-sky.margyn.workers.dev/; zkasuran@gmail.com)';
const CREDIT = 'Menne et al. (2012), Global Historical Climatology Network - Daily (GHCN-Daily), Version 3, NOAA National Climatic Data Center, doi:10.7289/V5D21VHZ; station/date subset and access timestamp specified in this response. Dataset overview: Menne et al. (2012), J. Atmos. Oceanic Technol. 29, 897-910, doi:10.1175/JTECH-D-11-00103.1. NOAA/NWS public-domain information, no endorsement. Distribution checks: Iowa Environmental Mesonet (public domain) and Environment and Climate Change Canada (Open Government Licence - Canada, https://open.canada.ca/en/open-government-licence-canada). Station inventories from NOAA NCEI; coordinates from Wikidata (CC0). Values copied or unit-converted by SkyWire, not official government products.';
const MEMORY = new Map();
const PENDING = new Map();
const PLACES = new Map();
const SOURCE_ACCESS = new Map();
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_PATTERN = MONTHS.map(m => `${m.slice(0, 3)}(?:${m.slice(3)})?`).join('|');

function datedSpans(raw) {
  const text = String(raw || ''), found = [];
  for (const m of text.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)) found.push({ text: m[0], date: m[0] });
  const month = s => String(MONTHS.findIndex(m => m.slice(0, 3) === s.toLowerCase().slice(0, 3)) + 1).padStart(2, '0');
  const patterns = [new RegExp(`\\b(${MONTH_PATTERN})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,\\s*|\\s+)(\\d{4})\\b`, 'gi'),
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_PATTERN})\\.?(?:,\\s*|\\s+)(\\d{4})\\b`, 'gi')];
  for (const [i, pattern] of patterns.entries()) {
    for (const m of text.matchAll(pattern)) found.push({ text: m[0], date: `${m[3]}-${month(m[i === 0 ? 1 : 2])}-${m[i === 0 ? 2 : 1].padStart(2, '0')}` });
  }
  return found;
}
export function stripHistoricalDates(raw, replacement = ' ') {
  let result = String(raw || '');
  for (const match of datedSpans(raw)) result = result.replace(match.text, replacement);
  return result;
}

// Axis labels establish order. Accept longitude-first caller coordinates only
// as a complete explicitly labelled pair, then use the existing resolver's
// numeric bounds, sign/hemisphere checks and rounding. Never guess bare-pair order.
export function historicalCoordinateOrder(place) {
  const text = String(place).trim();
  const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
  const pair = new RegExp(`^(?:longitude|lon|long|lng)\\s*[:=]?\\s*(${number}\\s*°?\\s*[EW]?)\\s*[,;]\\s*(?:latitude|lat)\\s*[:=]?\\s*(${number}\\s*°?\\s*[NS]?)\\s*$`, 'i');
  const match = text.match(pair);
  if (match) return `${match[2]},${match[1]}`;
  if (/^(?:longitude|lon|long|lng)\b[\s:=]+.*\b(?:latitude|lat)\b/i.test(text)) {
    throw new Error('provide one labelled decimal longitude,latitude pair');
  }
  return place;
}
async function historicalPlace(place, date, resolvePlace) {
  const instrument = historicalStationPlace(place, date, STATIONS);
  if (instrument) return instrument;
  const ordered = historicalCoordinateOrder(place);
  if (ordered !== place) return resolvePlace(ordered);
  // Caller coordinates need no reverse-geocoding lookup: station selection uses
  // this exact point, and no nearest settlement is silently substituted for it.
  // Leading-decimal coordinates are numbers, not place-search queries. In
  // particular, never let the legacy geocoder discard their decimal point.
  const coordinates = String(place).trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*[,;]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/);
  if (coordinates) {
    const lat = Number(coordinates[1]), lon = Number(coordinates[2]);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('coordinates outside latitude/longitude bounds');
    return { name: String(place).trim(), lat, lon, qid: null, country: null, from_coordinates: true, coordinate_source: 'caller' };
  }
  const key = String(place).trim().toLowerCase();
  const hit = PLACES.get(key);
  if (hit && Date.now() < hit.until) return { ...hit.value };
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const request = new Request(`https://telegraph-sky.margyn.workers.dev/__historical-place-v4?name=${encodeURIComponent(key)}`);
  const cached = cache ? await cache.match(request) : null;
  let value;
  if (cached) value = await cached.json();
  else {
    try { value = await resolvePlace(place); }
    catch (error) {
      if (!transientGeocodeError(error)) throw error;
      try { value = await gazetteerPlace(place) || await historicalGeocode(place, source, distance); }
      catch (fallback) { throw new Error(`historical geocoding unavailable: primary ${String(error).slice(0,80)}; failover ${String(fallback).slice(0,80)}`); }
    }
  }
  if (PLACES.size >= 256) PLACES.clear();
  PLACES.set(key, { value, until: Date.now() + 864e5 });
  if (cache && !cached) {
    try { await cache.put(request, new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } })); } catch (_) { /* Geocoding remains usable without cache. */ }
  }
  return { ...value };
}

export function numeric(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
const rounded = n => Math.round(n * 1e6) / 1e6;
const radians = n => n * Math.PI / 180;
export function distance(a, b) {
  const p = radians(b.lat - a.lat), l = radians(b.lon - a.lon);
  return 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(p / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(l / 2) ** 2)));
}
export function resolveDate(explicit, raw) {
  const dates = datedSpans(raw).map(m => m.date);
  const value = explicit !== null && explicit !== undefined ? String(explicit) : dates[0];
  if (value === undefined) return null;
  const time = Date.parse(value + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value || value >= new Date().toISOString().slice(0, 10)) {
    throw new Error('date must be a valid past date in YYYY-MM-DD format');
  }
  if (new Set(dates).size > 1 || dates.length && dates[0] !== value) throw new Error('ambiguous or conflicting dates; provide one past date');
  return value;
}
export function nearby(g, date) {
  const year = +date.slice(0, 4), radius = 50;
  const dy = radius / 110.5, dx = Math.min(180, radius / (111.3 * Math.max(0.001, Math.cos(radians(g.lat)))));
  const found = [];
  for (let y = Math.max(-90, Math.floor(g.lat - dy)); y <= Math.min(90, Math.floor(g.lat + dy)); y++) {
    for (let x = Math.floor(g.lon - dx); x <= Math.floor(g.lon + dx); x++) {
      const lonCell = ((x + 180) % 360 + 360) % 360 - 180;
      for (const row of STATIONS[`${y},${lonCell}`] || []) {
        if (year < row[6] || year > row[7]) continue;
        const km = distance(g, { lat: row[1], lon: row[2] });
        if (km <= radius) found.push({ id: row[0], lat: row[1], lon: row[2], name: row[3], state: row[4], wmo: row[5], distance_km: rounded(km), ...(row[8] ? { metadata_validation: row[8] } : {}) });
      }
    }
  }
  found.sort((a, b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id));
  // Include nearby US WBAN stations as well as the nearest sites, before any values are read.
  const chosen = new Map([...found.slice(0, 8), ...found.filter(s => s.id.startsWith('USW')).slice(0, 8)].map(s => [s.id, s]));
  return [...chosen.values()];
}
async function source(url, ttl, kind = 'json', timeout = 8000, tries = 2) {
  const hit = MEMORY.get(url);
  if (hit && Date.now() < hit.until) return hit.data;
  if (PENDING.has(url)) return PENDING.get(url);
  const work = (async () => {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    // Legacy cache entries lack an original expiry and were extended on reads.
    // Use a versioned key and retain original access/expiry on every cache hit.
    const key = new Request(`https://telegraph-sky.margyn.workers.dev/__historical-source-v5?url=${encodeURIComponent(url)}`);
    let response = cache ? await cache.match(key) : null;
    let until = response ? Number(response.headers.get('x-skywire-until')) : 0;
    let fetchedAt = response?.headers.get('x-skywire-fetched-at');
    if (response && (!Number.isFinite(until) || Date.now() >= until || !fetchedAt)) response = null;
    const fromCache = !!response;
    if (!response) {
      for (let attempt = 0; attempt < tries; attempt++) {
        try {
          response = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(timeout) });
        } catch (err) {
          if (attempt + 1 >= tries) throw err;
          await new Promise(resolve => setTimeout(resolve, 1000));
          continue;
        }
        if (response.ok) break;
        if (![429, 500, 502, 503, 504].includes(response.status) || attempt + 1 >= tries) throw new Error(`HTTP ${response.status} from ${new URL(url).host}`);
        const backoff = Math.max(1, Number(response.headers.get('retry-after')) || 1);
        if (backoff > 3) throw new Error('source rate limited; retry later');
        await new Promise(resolve => setTimeout(resolve, backoff * 1000));
      }
    }
    if (!response || !response.ok) throw new Error('source unavailable');
    const text = kind === 'bytes' ? null : await response.text();
    const data = kind === 'bytes' ? new Uint8Array(await response.arrayBuffer()) : kind === 'json' ? JSON.parse(text) : text;
    if (!fromCache) {
      until = Date.now() + ttl * 1000;
      fetchedAt = new Date().toISOString();
    }
    if (MEMORY.size > 120) MEMORY.clear();
    if (SOURCE_ACCESS.size > 120) SOURCE_ACCESS.clear();
    MEMORY.set(url, { data, until });
    SOURCE_ACCESS.set(url, { retrieved_at: fetchedAt, expires_at: new Date(until).toISOString() });
    if (cache && !fromCache) {
      try { await cache.put(key, new Response(kind === 'json' ? JSON.stringify(data) : data, { headers: { 'content-type': kind === 'bytes' ? 'application/octet-stream' : kind === 'json' ? 'application/json' : 'text/plain', 'cache-control': `public, max-age=${ttl}`, 'x-skywire-until': String(until), 'x-skywire-fetched-at': fetchedAt } })); } catch (_) { /* Memory cache is sufficient. */ }
    }
    return data;
  })();
  PENDING.set(url, work);
  try { return await work; } finally { PENDING.delete(url); }
}
export function noaaValue(row, field) {
  const attr = String(row[`${field}_ATTRIBUTES`] || '').split(',');
  const n = numeric(row[field]);
  // Retain measurement/source flags separately; reject every nonblank quality flag.
  return n === null || n === -9999 || attr.length < 3 || attr[1].trim() || (field === 'PRCP' ? n < 0 || n > 2000 : n < -90 || n > 60) ? null : n;
}
export function compare(primary, secondary) {
  const differences = {};
  for (const field of ['temp_max_c', 'temp_min_c', 'precipitation_mm']) {
    if (primary[field] !== null && secondary[field] !== null) differences[field] = rounded(Math.abs(primary[field] - secondary[field]));
  }
  const conflict = Object.entries(differences).some(([field, delta]) => delta > (field === 'precipitation_mm' ? 0.3 : 0.6));
  return { status: Object.keys(differences).length ? conflict ? 'disagreement' : 'agrees_within_reporting_precision' : 'no_comparable_values', differences,
    tolerances: { temperature_c: 0.6, precipitation_mm: 0.3 },
    independence: 'Independent distributor, not necessarily an independent instrument or observing-day definition.' };
}
export function parseCli(text, stationId, date) {
  const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  for (const product of text.split('\x03')) {
    if (!new RegExp(`^CLI${stationId}\\s*$`, 'm').test(product) || /VALID TODAY AS OF/.test(product)) continue;
    const m = product.match(/CLIMATE SUMMARY FOR ([A-Z]+)\s+(\d{1,2})\s+(\d{4})/);
    if (!m) continue;
    const found = `${m[3]}-${String(months.indexOf(m[1]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    if (found !== date || !/TEMPERATURE \(F\)/.test(product) || !/\bYESTERDAY\b/.test(product)) continue;
    const temperature = label => {
      const match = product.match(new RegExp(`^\\s+${label}\\s+(-?\\d+|MM)(?:R)?\\s`, 'm'));
      return !match || match[1] === 'MM' ? null : rounded((Number(match[1]) - 32) * 5 / 9);
    };
    const precipitation = product.match(/PRECIPITATION \(IN\)[\s\S]*?\n\s+YESTERDAY\s+(\d+(?:\.\d+)?|T|MM)\b/);
    const amount = !precipitation || precipitation[1] === 'MM' ? null : precipitation[1] === 'T' ? 0 : rounded(Number(precipitation[1]) * 25.4);
    const weather = product.match(/WEATHER CONDITIONS\s*\nTHE FOLLOWING WEATHER WAS RECORDED YESTERDAY\.\s*\n([\s\S]*?)(?:\n\s*\n|RELATIVE HUMIDITY)/);
    return { date, station_id: stationId, values: { temp_max_c: temperature('MAXIMUM'), temp_min_c: temperature('MINIMUM'), precipitation_mm: amount },
      precipitation_trace: precipitation && precipitation[1] === 'T', condition: weather ? weather[1].trim().replace(/\s*\n\s*/g, '; ') : null, raw_product: product.trim() };
  }
  return null;
}
async function officialCli(check, date, ttl) {
  if (!check.station_id || !/^[A-Z0-9]{3}$/.test(check.station_id)) return null;
  const next = new Date(Date.parse(date + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  const end = new Date(Date.parse(date + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10);
  const url = `${IEM}/cgi-bin/afos/retrieve.py?${new URLSearchParams({ pil: `CLI${check.station_id}`, sdate: next, edate: end, fmt: 'text', limit: '4', order: 'asc' })}`;
  const result = parseCli(await source(url, ttl, 'text', 4000, 1), check.station_id, date);
  return result ? { ...result, url, source: 'National Weather Service daily climate summary, IEM text archive' } : null;
}
async function crossCheck(s, date, ttl, candidates) {
  if (s.id.startsWith('GM')) return germanCrossCheck(s,date,source);
  if (s.id.startsWith('CAN')) {
    // The public item key already identifies the exact station and local day.
    // Avoid a collection-wide filter and share the fallback's strict identity,
    // geometry, date and measurement-quality gates. Missing rain remains null.
    const url = itemUrl(s.id.slice(-7), date);
    const f = await source(url, ttl, 'json', 4000, 1);
    const selected = parseFeature(f, s, date);
    if (!selected) return { status: 'no_matching_station_record', url };
    return { source: 'ECCC daily climate observations', url, station: f.properties.STATION_NAME, date,
      values: selected.values, raw_record: f };
  }
  const network = s.id.startsWith('US') && /^[A-Z]{2}$/.test(s.state) ? `${s.state}_ASOS` : s.id.startsWith('UK') ? 'GB__ASOS' : null;
  if (!network) return { status: 'not_integrated_for_this_station' };
  const networkUrl = `${IEM}/geojson/network/${network}.geojson`;
  const d = await source(networkUrl, 86400, 'json', 4000, 1);
  const stations = (d.features || []).map(f => ({ ...f, distance: distance(s, { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }) }));
  const names = stations.filter(f => String(f.properties.sname).toUpperCase().split(/[ /]+/).includes(s.name.toUpperCase()));
  const aliases = stations.filter(f => candidates.some(c => c.id !== s.id && c.name === s.name && distance(c, { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }) <= 2));
  const f = stations.find(f => (f.properties.attributes || {}).GHCNH_ID === s.id)
    || stations.filter(f => f.distance <= 2).sort((a, b) => a.distance - b.distance)[0]
    || (s.wmo && stations.find(f => String(f.properties.synop) === s.wmo))
    || (names.length === 1 ? names[0] : null)
    || (aliases.length === 1 ? aliases[0] : null);
  if (!f) return { status: 'no_matching_station', network_url: networkUrl };
  const url = `${IEM}/api/1/daily.json?${new URLSearchParams({ station: f.id, network, date })}`;
  const result = await source(url, ttl, 'json', 4000, 1), row = (result.data || []).find(r => r.date === date && r.station === f.id);
  if (!row) return { status: 'no_matching_station_record', url, network_url: networkUrl };
  const temp = value => row.tmpf_est === true || numeric(value) === null ? null : rounded((numeric(value) - 32) * 5 / 9);
  const precip = row.precip_est === true || numeric(row.precip) === null ? null : rounded(numeric(row.precip) * 25.4);
  return { source: 'Iowa Environmental Mesonet daily station archive', url, network_url: networkUrl, station: row.name, station_id: f.id, date,
    station_distance_km: rounded(f.distance), values: { temp_max_c: temp(row.max_tmpf), temp_min_c: temp(row.min_tmpf), precipitation_mm: precip },
    metadata_conflict: f.distance > 5,
    reported_units: { temperature: 'degrees Fahrenheit', precipitation: 'inches' }, raw_record: row,
    note: 'IEM daily summary; non-US extrema can be extrema of available reports. Estimated fields are excluded.' };
}
export async function historicalWeather(place, date, resolvePlace) {
  const g = await historicalPlace(place, date, resolvePlace);
  const candidates = nearby(g, date).filter(station => !g.station_id || station.id === g.station_id);
  const polishOriginal = async noaa => {
    if (!imgwEligible(g, date)) return null;
    let answer;
    try { answer = await imgwDaily({ ...g, asked: place }, date, source, { distance }, noaa); }
    catch (_) { return null; }
    if (answer) answer.source_access = Object.fromEntries(answer.sources.map(s => s.url).filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  const austrianOriginal = async noaa => {
    if (!tawesEligible(g)) return null;
    let answer;
    try { answer = await tawesDaily({ ...g, asked: place }, date, source, { distance }, noaa); }
    catch (_) { return null; }
    if (answer) answer.source_access = Object.fromEntries(answer.sources.map(s => s.url).filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  const riaOriginal = async noaa => {
    if (!riaEligible(g)) return null;
    // An unavailable additional source does not replace the original failure.
    let answer;
    try { answer = await riaDaily({ ...g, asked: place }, date, source, { distance, noaaValue, compare }, noaa); }
    catch (_) { return null; }
    if (answer) {
      const urls = [...answer.sources.map(s => s.url), ...answer.station_attempts.map(s => s.url)];
      answer.source_access = Object.fromEntries(urls.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    }
    return answer;
  };
  const australia = siloCandidates(g, candidates).length > 0;
  const siloOriginal = async noaa => {
    const answer = await siloDaily({ ...g, asked: place }, date, candidates, source, { distance, noaaValue, compare }, noaa);
    if (answer) {
      const urls = [...answer.sources.map(s => s.url), ...answer.station_attempts.map(s => s.url)];
      answer.source_access = Object.fromEntries(urls.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    }
    return answer;
  };
  const finland = fmiEligible(g);
  const fmiOriginal = async noaa => {
    const answer = await fmiDaily({ ...g, asked: place }, date, source, { distance, noaaValue, compare }, noaa);
    if (answer) answer.source_access = Object.fromEntries(answer.sources.map(s => s.url).filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  const ireland = irishNearby(g, date, distance).length > 0;
  const irishOriginal = async noaa => {
    const answer = await irishDaily({ ...g, asked: place }, date, candidates, source, { distance, noaaValue, compare }, noaa);
    if (answer) answer.source_access = Object.fromEntries(answer.sources.map(s => s.url).filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  const sweden = smhiNearby(g, date, distance).length > 0;
  const smhiFallback = async noaa => {
    const answer = await smhiDaily({ ...g, asked: place }, date, source, { distance }, noaa);
    if (answer) for (const s of answer.sources) if (SOURCE_ACCESS.has(s.url)) answer.source_access[s.url] = SOURCE_ACCESS.get(s.url);
    return answer;
  };
  const swiss = await swissDaily({ ...g, asked: place }, date, candidates, source, { distance, noaaValue });
  if (swiss) {
    for (const s of swiss.sources) if (SOURCE_ACCESS.has(s.url)) swiss.source_access[s.url] = SOURCE_ACCESS.get(s.url);
    return swiss;
  }
  const france = frenchNearby(g, date, distance).length > 0;
  let frenchCheck = null;
  const frenchOriginal = async noaa => {
    if (frenchCheck) return null;
    const result = await frenchDaily({ ...g, asked: place }, date, source, { distance, compare }, noaa);
    frenchCheck = { attempts: result.attempts, status: result.answer ? 'original_daily_record_available' : 'unavailable_or_no_validated_daily_maximum' };
    if (result.answer) {
      const urls = result.answer.sources.map(s => s.url);
      result.answer.source_access = Object.fromEntries(urls.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    }
    return result.answer;
  };
  // Original, metadata-validated daily stations are the primary source in the
  // bounded French inventory. A NOAA outage must not delay a usable original.
  if (france) {
    const answer = await frenchOriginal({ status: 'not_queried_original_station_preferred', url: null });
    if (answer) return answer;
  }
  const germany = dwdNearby(g, date).length > 0 || historicalNearby(g, date).length > 0;
  const dwdFallback = async noaa => {
    const answer = await germanDaily({ ...g, asked: place }, date, source, noaa);
    const cited = [...answer.sources.map(s => s.url), ...answer.station_attempts.map(s => s.url), 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/historical/'];
    answer.source_access = Object.fromEntries(cited.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  if (!candidates.length) {
    const austrian = await austrianOriginal({ status: 'no_matching_inventory_station', url: null });
    if (austrian) return austrian;
    const polish = await polishOriginal({ status: 'no_matching_inventory_station', url: null });
    if (polish) return polish;
    const hko = await hkoDaily({ ...g, asked: place }, date, source, { distance, compare },
      { status: 'no_matching_inventory_station', url: null });
    if (hko) {
      hko.source_access = Object.fromEntries(hko.sources.map(s => s.url).filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
      return hko;
    }
    if (finland) {
      const answer = await fmiOriginal({ status: 'no_matching_inventory_station', url: null });
      if (answer) return answer;
    }
    if (ireland) {
      const answer = await irishOriginal({ status: 'no_matching_inventory_station', url: null });
      if (answer) return answer;
    }
    if (sweden) {
      const answer = await smhiFallback({ status: 'no_matching_inventory_station', url: null });
      if (answer) return answer;
    }
    if (france) {
      const answer = await frenchOriginal({ status: 'no_matching_inventory_station', url: null });
      if (answer) return answer;
    }
    if (germany) return dwdFallback({ status: 'no_matching_inventory_station', url: null });
    const ria = await riaOriginal({ status: 'no_matching_inventory_station', url: null });
    if (ria) return ria;
    throw new Error('no GHCN temperature station with matching inventory period within 50 km');
  }
  const url = new URL(NOAA);
  url.search = new URLSearchParams({ dataset: 'daily-summaries', stations: candidates.map(s => s.id).join(','), startDate: date, endDate: date,
    dataTypes: 'TMAX,TMIN,PRCP,WT01,WT03,WT16,WT18', format: 'json', units: 'metric', includeAttributes: 'true', includeStationName: 'true', includeStationLocation: 'true' });
  const ttl = Date.now() - Date.parse(date + 'T00:00:00Z') > 7 * 864e5 ? 86400 : 900;
  const canada = candidates.some(s => s.id.startsWith('CAN'));
  const recentUS = candidates.some(s => s.id.startsWith('USW')) && Date.now() - Date.parse(date + 'T00:00:00Z') <= 7 * 864e5;
  const japan = japanNearby(g, date, candidates, distance).length > 0;
  const netherlands = (!g.country || /^(?:Netherlands|Kingdom of the Netherlands)$/i.test(g.country)) && dutchNearby(g, candidates, distance).length > 0;
  let knmiCheck = null;
  const knmiOriginal = async noaa => {
    const result = await dutchDaily({ ...g, asked: place }, date, candidates, source, { distance, noaaValue, compare }, noaa);
    knmiCheck = { status: result.answer ? 'original_station_record_available' : 'unavailable_or_no_accepted_daily_maximum', attempts: result.attempts };
    if (result.answer) {
      const cited = [...result.answer.sources.map(s => s.url), ...result.attempts.map(s => s.url)];
      result.answer.source_access = Object.fromEntries(cited.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    }
    return result.answer;
  };
  let japanCheck = null;
  const jmaOriginal = async noaa => {
    const result = await japaneseDaily({ ...g, asked: place }, date, candidates, source, { distance, noaaValue, compare }, noaa);
    japanCheck = { status: result.answer ? 'original_station_record_available' : 'unavailable_or_no_accepted_daily_maximum', attempts: result.attempts };
    if (result.answer) {
      const cited = [...result.answer.sources.map(s => s.url), ...result.attempts.map(s => s.url)];
      result.answer.source_access = Object.fromEntries(cited.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    }
    return result.answer;
  };
  const nwsFallback = async noaa => {
    const answer = await nwsDaily({ ...g, asked: place }, date, candidates, source, { distance, parseCli, compare }, noaa);
    const cited = [...answer.sources.map(s => s.url), ...answer.station_attempts.flatMap(s => [s.url, s.index_url])];
    answer.source_access = Object.fromEntries(cited.filter(u => u && SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  const fallback = async noaa => {
    const answer = await canadianConditions(await canadianDaily({ ...g, asked: place }, date, candidates, source, noaa, CREDIT), source);
    const cited = [url.href, ...answer.sources.map(s => s.url), ...answer.station_attempts.map(s => s.url)];
    answer.source_access = Object.fromEntries(cited.filter(u => SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)]));
    return answer;
  };
  let records;
   // Australian and bounded Andalusian archive gaps have original national
   // daily sources. Bound NOAA latency before trying that independent provider.
   const boundedOriginal = australia || riaEligible(g);
   try { records = await source(url.href, ttl, 'json', boundedOriginal ? 3500 : 8000, boundedOriginal ? 1 : 2); }
  catch (error) {
    const austrian = await austrianOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    if (austrian) return austrian;
    const polish = await polishOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    if (polish) return polish;
    if (australia) {
      const answer = await siloOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (finland) {
      const answer = await fmiOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (ireland) {
      const answer = await irishOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (sweden) {
      const answer = await smhiFallback({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (france) {
      const answer = await frenchOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (netherlands) {
      const answer = await knmiOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (japan) {
      const answer = await jmaOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
      if (answer) return answer;
    }
    if (canada) return fallback({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    if (germany) return dwdFallback({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    if (recentUS) return nwsFallback({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    const ria = await riaOriginal({ url: url.href, status: 'unavailable', detail: String(error).slice(0,150) });
    if (ria) return ria;
    throw error;
  }
  if (!Array.isArray(records)) throw new Error('unexpected NOAA response');
  // Keep complete quality-accepted NOAA records and their original station.
  // Use original daily data only for missing or partial Irish archive coverage.
  const completeIrishArchive = ireland && records.some(r => r.DATE === date &&
    candidates.some(s => s.id === r.STATION && !s.metadata_validation && !recordedMetadataConflict(s, date)) &&
    noaaValue(r, 'TMAX') !== null && noaaValue(r, 'TMIN') !== null && noaaValue(r, 'PRCP') !== null &&
    noaaValue(r, 'TMIN') <= noaaValue(r, 'TMAX'));
  if (ireland && !completeIrishArchive) {
    const answer = await irishOriginal({ url: url.href, status: 'available', raw_records: records });
    if (answer) return answer;
  }
  if (france) {
    const answer = await frenchOriginal({ url: url.href, status: 'available', raw_records: records });
    if (answer) return answer;
  }
  if (netherlands) {
    const answer = await knmiOriginal({ url: url.href, status: 'available', raw_records: records });
    if (answer) return answer;
  }
  if (japan) {
    const answer = await jmaOriginal({ url: url.href, status: 'available', raw_records: records });
    if (answer) return answer;
  }
  const observed = records.filter(r => r.DATE === date && candidates.some(s => s.id === r.STATION) && noaaValue(r, 'TMAX') !== null)
    .map(r => ({ row: r, station: candidates.find(s => s.id === r.STATION) }));
  // Prefer quality-accepted US daily-summary sources over cooperative morning
  // summaries. Within that class, use the nearest station: a missing WMO code
  // does not make a WBAN/ASOS daily summary less local or less complete.
  // Choose one complete station record before a partial record, within the
  // existing source class and 50 km limit. Never merge different instruments.
  // Known identity conflicts cannot become preferred through completeness.
  const preferComplete = !observed.some(x => x.station.metadata_validation ||
    recordedMetadataConflict(x.station, date));
  const complete = x => !x.station.metadata_validation &&
    !recordedMetadataConflict(x.station, date) &&
    noaaValue(x.row, 'TMIN') !== null && noaaValue(x.row, 'PRCP') !== null &&
    noaaValue(x.row, 'TMIN') <= noaaValue(x.row, 'TMAX');
  const priority = x => x.station.id.startsWith('US') && ['W', 'D', 'd', '1', 'X'].includes(String(x.row.TMAX_ATTRIBUTES).split(',')[2]) ? 0 : 2;
  observed.sort((a, b) => {
    return priority(a) - priority(b) || Number(preferComplete && complete(b)) - Number(preferComplete && complete(a)) || a.station.distance_km - b.station.distance_km || a.station.id.localeCompare(b.station.id);
  });
  if (!observed.length) {
    const austrian = await austrianOriginal({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    if (austrian) return austrian;
    const polish = await polishOriginal({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    if (polish) return polish;
    if (australia) {
      const answer = await siloOriginal({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
      if (answer) return answer;
    }
    if (finland) {
      const answer = await fmiOriginal({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
      if (answer) return answer;
    }
    if (sweden) {
      const answer = await smhiFallback({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
      if (answer) return answer;
    }
    if (canada) return fallback({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    if (germany) return dwdFallback({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    if (recentUS) return nwsFallback({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    const ria = await riaOriginal({ url: url.href, status: 'no_quality_accepted_daily_maximum', raw_records: records });
    if (ria) return ria;
    throw new Error('no quality-accepted daily maximum for this date within 50 km');
  }
  let { row, station } = observed[0];
  // A documented archive-coordinate conflict must not silently re-enable a
  // station when a live secondary service is absent. Do not relocate its data.
  const metadataConflict = recordedMetadataConflict(station, date);
  if (metadataConflict) station.metadata_validation = metadataConflict;
  let values = { temp_max_c: noaaValue(row, 'TMAX'), temp_min_c: noaaValue(row, 'TMIN'), precipitation_mm: noaaValue(row, 'PRCP') };
  if (values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) throw new Error('source maximum is below source minimum');
  let check;
  try { check = await crossCheck(station, date, ttl, candidates); } catch (err) { check = { status: 'unavailable', detail: String(err).slice(0, 150) }; }
  if (check.values) Object.assign(check, compare(values, check.values));
  if (station.metadata_validation) {
    check.metadata_conflict = true;
    check.prior_metadata_evidence = station.metadata_validation;
    if (metadataConflict) check.attribution = metadataConflict.attribution;
  }
  if (check.metadata_conflict) check.status = 'station_metadata_disagreement';
  let cli = null;
  if (station.id.startsWith('US') && check.station_id && !check.metadata_conflict) {
    try {
      cli = await officialCli(check, date, ttl);
      if (cli) {
        cli.comparison = compare(values, cli.values);
        // A complete, date-matched official daily climate product can resolve a
        // difference from IEM's computed/subdaily extrema without changing NOAA.
        if (cli.comparison.status === 'agrees_within_reporting_precision' && Object.keys(cli.comparison.differences).length === 3) {
          check.distribution_status = check.status;
          check.status = 'agrees_with_official_climate_summary';
          check.resolution = 'NOAA agrees with the complete NWS daily climate product; computed IEM summary differences remain visible.';
        }
      }
    } catch (err) { check.official_cli_error = String(err).slice(0, 150); }
  }
  // A fully corroborated nearby daily instrument can answer a city request when
  // the preferred instrument has an unresolved distributor conflict. Do not
  // resolve that instrument's conflict by substituting individual fields.
  // Alternatives retain the existing source class, quality gates, distance
  // order and radius; only two are preselected, without consulting their checks.
  let stationFallback = null;
  if (station.id.startsWith('USW') && !station.metadata_validation &&
      !check.metadata_conflict && check.status === 'disagreement' && complete(observed[0])) {
    const primary = { row, station, values, check, cli };
    const alternatives = observed.slice(1).filter(x => x.station.id.startsWith('USW') &&
      priority(x) === priority(observed[0]) && complete(x)).slice(0, 2);
    const result = await verifiedStationFallback(primary, alternatives, async x => {
      const v = { temp_max_c: noaaValue(x.row, 'TMAX'), temp_min_c: noaaValue(x.row, 'TMIN'), precipitation_mm: noaaValue(x.row, 'PRCP') };
      const c = await crossCheck(x.station, date, ttl, candidates);
      if (c.values) Object.assign(c, compare(v, c.values));
      let product = null;
      if (c.station_id && !c.metadata_conflict) {
        try {
          product = await officialCli(c, date, ttl);
          if (product) {
            product.comparison = compare(v, product.values);
            if (product.comparison.status === 'agrees_within_reporting_precision' && Object.keys(product.comparison.differences).length === 3) {
              c.distribution_status = c.status;
              c.status = 'agrees_with_official_climate_summary';
              c.resolution = 'NOAA agrees with the complete NWS daily climate product; computed IEM summary differences remain visible.';
            }
          }
        } catch (error) { c.official_cli_error = String(error).slice(0, 150); }
      }
      return { ...x, values: v, check: c, cli: product };
    });
    stationFallback = { policy: 'same_source_class_complete_corroborated_station_after_primary_conflict',
      maximum_additional_stations: 2, primary_station: primary.station,
      primary_raw_record: primary.row, primary_source_values: primary.values,
      primary_cross_check: primary.check, primary_official_climate_summary: primary.cli,
      attempts: result.attempts, selected_station_id: result.selected?.station.id || null,
      note: 'The primary conflict remains unresolved. Every canonical measurement comes from the single selected station; values from different stations are never merged.' };
    if (result.selected) ({ row, station, values, check, cli } = result.selected);
  }
  const limitations = ['Station observations represent the named station, not a spatially uniform city temperature.', 'Dates retain the source observing day; local midnight, UTC and morning observation periods may differ.'];
  if (stationFallback?.selected_station_id) limitations.push('The nearest preferred station has an unresolved source conflict. This response reports a different named nearby station with a complete corroborated record; the primary conflict is retained in station_fallback.');
  if (!check.values) limitations.push('The independent distribution check is unavailable for this request; the primary archive record is reported without a successful live secondary check.');
  if (check.status === 'disagreement') limitations.push('Source disagreement is unresolved. Conflicting canonical fields are withheld; both archive records are included.');
  if (check.metadata_conflict) limitations.push('Same-name station coordinates disagree by more than 5 km; identity/location conflict is unresolved, so all canonical measurements are withheld.');
  const accepted = { ...values };
  if (check.status === 'disagreement') {
    for (const [field, delta] of Object.entries(check.differences)) if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) accepted[field] = null;
  }
  if (check.metadata_conflict) for (const field of Object.keys(accepted)) accepted[field] = null;
  for (const [field, value] of Object.entries(accepted)) if (value === null) limitations.push(`${field} unavailable or unverified; null is not zero.`);
  const conditions = [['WT01', 'Fog'], ['WT03', 'Thunder'], ['WT16', 'Rain'], ['WT18', 'Snow']].filter(([field]) => noaaValue(row, field) === 1).map(([, label]) => label);
  const condition = check.metadata_conflict ? null : cli && cli.condition ? cli.condition : conditions.length ? conditions.join(', ') : null;
  const summary = `Recorded weather for ${place} on ${date} at ${row.NAME || station.name} (${station.id}, ${Math.round(station.distance_km * 10) / 10} km from the resolved place): high ${accepted.temp_max_c === null ? 'unverified' : `${accepted.temp_max_c} degrees Celsius`}; low ${accepted.temp_min_c === null ? 'unverified' : `${accepted.temp_min_c} degrees Celsius`}; precipitation ${accepted.precipitation_mm === null ? 'unverified' : `${accepted.precipitation_mm} mm`}. NOAA GHCN-Daily observed daily record, not a current forecast. Cross-check: ${check.status}.${condition ? ` Recorded weather types: ${condition}.` : ' Weather-condition codes unavailable; no sunny/rainy label inferred from precipitation alone.'}${check.status === 'disagreement' ? ' The conflicting source values are withheld pending resolution.' : ''}`;
    const answer = { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: place, resolved_location: g.name, date, ...accepted, condition, summary,
    verdict: check.status === 'disagreement' || check.metadata_conflict ? 'Unverified' : 'Reported', status: accepted.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
    latitude: g.lat, longitude: g.lon, wikidata_id: g.qid, station, observation_kind: 'daily_station_observation',
    observing_day: { date, source: 'NOAA GHCN-Daily', precipitation_observation_time: String(row.PRCP_ATTRIBUTES || '').split(',')[3] || null,
      note: 'GHCN source dates retained without relabelling or shifting.' },
    source: 'NOAA NCEI GHCN-Daily', sources: [{ name: 'NOAA daily-summaries', url: url.href }, ...(check.url ? [{ name: check.source || 'cross-check', url: check.url }] : []), ...(cli ? [{ name: cli.source, url: cli.url }] : []), ...(stationFallback?.primary_cross_check.url ? [{ name: 'Unresolved preferred-station distribution check', url: stationFallback.primary_cross_check.url }] : [])],
    source_values: values, raw_record: row, cross_check: check, official_climate_summary: cli, limitations, ...(japanCheck ? { jma_original_check: japanCheck } : {}), ...(knmiCheck ? { knmi_original_check: knmiCheck } : {}), ...(frenchCheck ? { french_original_check: frenchCheck } : {}),
    source_access: Object.fromEntries([url.href, check.url, check.network_url, cli?.url, stationFallback?.primary_cross_check.url, ...(stationFallback?.attempts || []).flatMap(a => [a.cross_check?.url, a.cross_check?.network_url, a.official_climate_summary?.url])].filter(u => u && SOURCE_ACCESS.has(u)).map(u => [u, SOURCE_ACCESS.get(u)])),
    coordinate_source: g.from_coordinates ? 'caller' : g.coordinate_source || `https://www.wikidata.org/wiki/${g.qid}`,
    quality_flags: Object.fromEntries(['TMAX', 'TMIN', 'PRCP'].map(field => [field, row[`${field}_ATTRIBUTES`] || null])),
    station_selection: { policy: g.station_id ? 'exact_requested_icao_station' : stationFallback?.selected_station_id ? stationFallback.policy : 'source_class_then_complete_record_then_distance', radius_km: 50, complete_record: complete({ row, station }), note: g.station_id ? 'Only the explicitly requested instrument is eligible; unavailable or conflicting measurements remain unavailable.' : 'All measurements come from this single named station; a complete nearby station is preferred to an incomplete station in the same source class.' },
    ...(g.station_request ? { station_request: g.station_request } : {}),
    ...(stationFallback ? { station_fallback: stationFallback } : {}),
    precipitation_trace: accepted.precipitation_mm === null ? null : String(row.PRCP_ATTRIBUTES || '').split(',')[0] === 'T',
    attribution: CREDIT + (check.attribution ? ' ' + check.attribution : '') + (g.coordinate_attribution ? ' ' + g.coordinate_attribution : ''), as_of: new Date().toISOString() };
  const enriched = await canadianConditions(answer, source);
  for (const s of enriched.sources) if (SOURCE_ACCESS.has(s.url)) enriched.source_access[s.url] = SOURCE_ACCESS.get(s.url);
  return enriched;
}
