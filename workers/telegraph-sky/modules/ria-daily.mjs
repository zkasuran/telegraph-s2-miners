// IFAPA RIA original outdoor daily station records. No model or hourly extrema.
// Reuse: IFAPA CC BY 4.0, attribution formula and non-endorsement retained below.
const BASE = 'https://www.juntadeandalucia.es/agriculturaypesca/ifapa/riaws';
const PORTAL = 'https://www.juntadeandalucia.es/agriculturaypesca/ifapa/riaweb/web';
const LEGAL = 'https://www.juntadeandalucia.es/agriculturaypesca/ifapa/web/avisos-legales';
const round = n => Math.round(n * 1e6) / 1e6;

export function riaEligible(g) {
  return !g.station_id && (!g.country || /^(?:Spain|España)$/i.test(g.country)) &&
    g.lat >= 35.7 && g.lat <= 38.7 && g.lon >= -7.7 && g.lon <= -1.5;
}

// RIA explicitly encodes DMS as ddmmssSSS[hemisphere], not decimal degrees.
export function riaCoordinate(raw, latitude) {
  const m = typeof raw === 'string' && raw.match(/^(\d{2})(\d{2})(\d{2})(\d{3})([NSEW])$/);
  if (!m || !(latitude ? /^[NS]$/ : /^[EW]$/).test(m[5])) return null;
  const degrees = Number(m[1]), minutes = Number(m[2]), seconds = Number(m[3]) + Number(m[4]) / 1000;
  if (minutes >= 60 || seconds >= 60) return null;
  const n = degrees + minutes / 60 + seconds / 3600;
  if (n > (latitude ? 90 : 180)) return null;
  return round(/[SW]/.test(m[5]) ? -n : n);
}

export function riaStations(rows) {
  if (!Array.isArray(rows)) throw new Error('Unexpected IFAPA station inventory');
  const found = [], seen = new Set();
  for (const row of rows) {
    if (row?.activa !== true || row.visible !== true || row.bajoplastico !== false) continue;
    const province = row.provincia?.id, code = row.codigoEstacion;
    const lat = riaCoordinate(row.latitud, true), lon = riaCoordinate(row.longitud, false);
    if (!Number.isInteger(province) || province <= 0 || typeof code !== 'string' || !/^\d{1,4}$/.test(code) ||
        typeof row.nombre !== 'string' || !row.nombre.trim() || lat === null || lon === null) continue;
    const id = `IFAPA-RIA:${province}:${code}`;
    if (seen.has(id)) throw new Error('Duplicate IFAPA station identity');
    seen.add(id);
    found.push({ id, province, code, name: row.nombre, lat, lon, elevation_m: row.altitud,
      state: row.provincia.nombre, raw_metadata: row });
  }
  return found;
}

export function riaRecord(row, date) {
  if (!row || Array.isArray(row) || row.fecha !== date) return null;
  const day = 1 + Math.round((Date.parse(date+'T00:00:00Z') - Date.parse(date.slice(0,4)+'-01-01T00:00:00Z')) / 864e5);
  if (row.dia !== day) return null;
  const value = (field, rain = false) => typeof row[field] !== 'number' || !Number.isFinite(row[field]) ||
    (rain ? row[field] < 0 || row[field] > 2000 : row[field] < -90 || row[field] > 60) ? null : row[field];
  const values = { temp_max_c: value('tempMax'), temp_min_c: value('tempMin'), precipitation_mm: value('precipitacion', true) };
  if (values.temp_max_c === null || values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) return null;
  return { values, raw_record: row };
}

export async function riaDaily(g, date, source, helpers, noaa) {
  if (!riaEligible(g)) return null;
  const inventoryUrl = BASE + '/estaciones';
  const inventory = riaStations(await source(inventoryUrl, 86400, 'json', 5000, 1));
  const candidates = inventory.map(s => ({ ...s, distance_km: round(helpers.distance(g,s)) }))
    .filter(s => s.distance_km <= 50)
    .sort((a,b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id)).slice(0,2);
  const ttl = Date.now() - Date.parse(date+'T00:00:00Z') > 7 * 864e5 ? 86400 : 900;
  const attempts = [], available = [];
  for (const s of candidates) {
    const url = `${BASE}/datosdiarios/${s.province}/${s.code}/${date}/false`;
    try {
      const record = riaRecord(await source(url, ttl, 'json', 5000, 1), date);
      attempts.push({ station_id:s.id, url, status:record ? 'original_daily_record' : 'no_valid_exact_date_daily_maximum' });
      if (record) {
        available.push({ ...record, station:s, url });
        if (Object.values(record.values).every(v => v !== null)) break;
      }
    } catch (error) {
      attempts.push({ station_id:s.id, url, status:'unavailable', detail:String(error).slice(0,150) });
      // A quota/access refusal cannot be bypassed by querying another station.
      if (/HTTP (?:401|403|429)\b|rate limited/i.test(String(error))) break;
    }
    if (s !== candidates.at(-1)) await new Promise(resolve => setTimeout(resolve,250));
  }
  available.sort((a,b) => Number(Object.values(b.values).every(v => v !== null)) -
    Number(Object.values(a.values).every(v => v !== null)) || a.station.distance_km - b.station.distance_km || a.station.id.localeCompare(b.station.id));
  if (!available.length) return null;
  const selected = available[0], station = selected.station, values = selected.values, accepted = { ...values };
  const same = (noaa.raw_records || []).filter(row => row.DATE === date &&
    typeof row.LATITUDE !== 'undefined' && typeof row.LONGITUDE !== 'undefined' &&
    row.LATITUDE !== '' && row.LONGITUDE !== '' &&
    Number.isFinite(Number(row.LATITUDE)) && Number.isFinite(Number(row.LONGITUDE)) &&
    helpers.distance(station,{lat:Number(row.LATITUDE),lon:Number(row.LONGITUDE)}) <= 1);
  let check = { status:same.length > 1 ? 'ambiguous_secondary_station' : 'no_matching_secondary_record',
    independence:'NOAA is a separate distributor; a shared instrument or observing period cannot be assumed.' };
  if (same.length === 1) {
    const row = same[0], secondary = { temp_max_c:helpers.noaaValue(row,'TMAX'),
      temp_min_c:helpers.noaaValue(row,'TMIN'), precipitation_mm:helpers.noaaValue(row,'PRCP') };
    check = { ...check, ...helpers.compare(values,secondary), source:'NOAA GHCN-Daily', url:noaa.url,
      values:secondary, raw_record:row };
    if (check.status === 'disagreement') for (const [field,delta] of Object.entries(check.differences))
      if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) accepted[field] = null;
  }
  const { raw_metadata, ...identity } = station;
  const render = (v,u) => v === null ? 'unavailable' : `${v} ${u}`;
  return { intent:'WEATHER_FORECAST_VERIFY_GENERAL', location:g.asked, resolved_location:g.name, date, ...accepted, condition:null,
    summary:`Recorded weather for ${g.asked} on ${date} at ${station.name} (${station.id}, ${Math.round(station.distance_km*10)/10} km away): high ${render(accepted.temp_max_c,'degrees Celsius')}; low ${render(accepted.temp_min_c,'degrees Celsius')}; precipitation ${render(accepted.precipitation_mm,'mm')}. Original IFAPA RIA outdoor station daily observations; source-labelled date retained. Cross-check: ${check.status}. Weather-condition codes were not supplied. Información obtenida del Portal IFAPA.`,
    status:accepted.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
    verdict:check.status === 'disagreement' ? 'Unverified' : 'Reported',
    latitude:g.lat, longitude:g.lon, wikidata_id:g.qid, station:identity, observation_kind:'daily_station_observation',
    observing_day:{date,source:'IFAPA RIA',interval_start:null,interval_end:null,
      note:'Original RIA calendar date and reported daily aggregates retained. Exact daily interval boundaries and time zone are not supplied by this endpoint.'},
    source:'IFAPA RIA daily station observations',
    sources:[{name:'IFAPA original daily station observations',url:selected.url},
      {name:'IFAPA station inventory',url:inventoryUrl},
      {name:'IFAPA station display and measurement units',url:`${PORTAL}/estacion/${station.province}/${station.code}`},
      ...(noaa.url ? [{name:'NOAA archive check',url:noaa.url}] : [])],
    source_values:values,raw_record:selected.raw_record,station_metadata:raw_metadata,cross_check:check,noaa_archive:noaa,station_attempts:attempts,
    station_selection:{policy:'bounded_nearest_outdoor_station_fallback',radius_km:50,maximum_stations:2,
      complete_record:Object.values(values).every(v => v !== null),note:'Preselect the nearest two active visible outdoor instruments; never merge stations or replace an explicit requested ICAO instrument.'},
    quality_flags:{available:false,note:'The RIA API supplies no per-value quality flags; missing/out-of-range values are not used.'},
    limitations:['Station readings represent the named outdoor station, not a uniform city temperature.',
      'Source-labelled daily date retained; midnight boundaries and time zone are not inferred.',
      'No independent comparable exact-station daily record is available unless cross_check contains values.',
      'No condition label is inferred from rainfall; unavailable fields remain null.'],
    coordinate_source:g.from_coordinates ? 'caller' : g.coordinate_source || `https://www.wikidata.org/wiki/${g.qid}`,
    attribution:`Información obtenida del Portal IFAPA. IFAPA RIA open data, Creative Commons Attribution 4.0 (${LEGAL}; https://creativecommons.org/licenses/by/4.0/). Values copied and summarised by SkyWire. Retain this attribution in derived products. No endorsement by IFAPA or Junta de Andalucía.`,
    source_access:{},as_of:new Date().toISOString() };
}
