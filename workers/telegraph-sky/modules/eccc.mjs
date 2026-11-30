// Authoritative daily observations only. No forecasts, interpolated extrema or
// answer tables. The NOAA metadata inventory supplies bounded candidate sites.
const API = 'https://api.weather.gc.ca/collections/climate-daily/items';
const CSV = 'https://climate.weather.gc.ca/climate_data/bulk_data_e.html';
const FIELDS = { temp_max_c: 'MAX_TEMPERATURE', temp_min_c: 'MIN_TEMPERATURE', precipitation_mm: 'TOTAL_PRECIPITATION' };
const CSV_FIELDS = { temp_max_c: ['Max Temp (°C)', 'Max Temp Flag'], temp_min_c: ['Min Temp (°C)', 'Min Temp Flag'], precipitation_mm: ['Total Precip (mm)', 'Total Precip Flag'] };

function number(v) {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function measured(value, flag, field) {
  const n = number(value), f = String(flag || '').trim();
  if (n === null || f && !(field === 'precipitation_mm' && f === 'T')) return null;
  return field === 'precipitation_mm' ? n >= 0 && n <= 2000 ? n : null : n >= -90 && n <= 60 ? n : null;
}
function separation(a, b) {
  const r = n => n * Math.PI / 180;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(r(b.lat-a.lat)/2)**2 + Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2)));
}
export function itemUrl(cid, date) {
  const [y,m,d] = date.split('-').map(Number);
  return `${API}/${cid}.${y}.${m}.${d}?f=json`;
}
export function parseFeature(f, station, date) {
  const p = f?.properties, c = f?.geometry?.coordinates;
  if (!p || f.type !== 'Feature' || f.geometry?.type !== 'Point' || !Array.isArray(c) || c.length < 2 || !c.slice(0,2).every(Number.isFinite)) return null;
  const cid = station.id.slice(-7), [y,m,d] = date.split('-').map(Number);
  if (p.CLIMATE_IDENTIFIER !== cid || String(p.LOCAL_DATE).slice(0,10) !== date || p.LOCAL_YEAR !== y || p.LOCAL_MONTH !== m || p.LOCAL_DAY !== d ||
      f.id !== `${cid}.${y}.${m}.${d}` || separation(station, {lat:c[1],lon:c[0]}) > 2 || !Number.isInteger(p.STN_ID) || p.STN_ID <= 0) return null;
  const values = Object.fromEntries(Object.entries(FIELDS).map(([field,key]) => [field, measured(p[key],p[key+'_FLAG'],field)]));
  if (values.temp_max_c === null || values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) return null;
  return { feature:f, station, values };
}
export function csvRecords(text) {
  // RFC-4180 quoted fields, escaped quotes and CRLF; no commas-in-name guessing.
  const rows = []; let row = [], value = '', quoted = false;
  const s = String(text).replace(/^\uFEFF/, '');
  for (let i=0; i<s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i+1] === '"') { value += '"'; i++; } else quoted = !quoted;
    } else if (c === ',' && !quoted) { row.push(value); value = ''; }
    else if (c === '\n' && !quoted) { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = ''; }
    else value += c;
  }
  if (quoted) throw new Error('unterminated CSV field');
  if (value || row.length) { row.push(value.replace(/\r$/, '')); rows.push(row); }
  const header = rows.shift() || [];
  if (!header.includes('Climate ID') || !header.includes('Date/Time')) throw new Error('unexpected climate CSV header');
  return rows.filter(r => r.length === header.length).map(r => Object.fromEntries(header.map((h,i) => [h,r[i]])));
}
export function parseCsv(text, selected, date) {
  const matches = csvRecords(text).filter(r => r['Climate ID'] === selected.feature.properties.CLIMATE_IDENTIFIER && r['Date/Time'] === date);
  if (matches.length !== 1) return null;
  const row = matches[0], lat = number(row['Latitude (y)']), lon = number(row['Longitude (x)']);
  if (lat === null || lon === null || separation(selected.station, {lat,lon}) > 2) return null;
  const values = Object.fromEntries(Object.entries(CSV_FIELDS).map(([field,[key,flag]]) => [field, measured(row[key],row[flag],field)]));
  return { values, raw_record:row };
}
export async function canadianDaily(g, date, candidates, source, noaa, attribution) {
  const ttl = Date.now() - Date.parse(date+'T00:00:00Z') > 7*864e5 ? 86400 : 900;
  const attempts = [], choices = [];
  // At most three sequential exact station/date calls. Stop at the nearest
  // complete record; retain a nearest valid high if all three are incomplete.
  for (const station of candidates.filter(s => s.id.startsWith('CAN')).slice(0,3)) {
    const url = itemUrl(station.id.slice(-7),date);
    try {
      const f = await source(url,ttl,'json',4000,1), selected = parseFeature(f,station,date);
      attempts.push({url,station_id:station.id,status:selected ? 'quality_accepted' : 'no_matching_quality_accepted_record'});
      if (selected) {
        choices.push({...selected,url});
        if (Object.values(selected.values).every(Number.isFinite)) break;
      }
    } catch (error) { attempts.push({url,station_id:station.id,status:'unavailable',detail:String(error).slice(0,150)}); }
    await new Promise(resolve => setTimeout(resolve,150));
  }
  const selected = choices.find(s => Object.values(s.values).every(Number.isFinite)) || choices[0];
  if (!selected) throw new Error('no quality-accepted NOAA or bounded ECCC daily maximum for this date within 50 km');
  const {feature,station,values,url} = selected, p = feature.properties;
  const [y,m,d] = date.split('-').map(Number);
  const csvUrl = `${CSV}?${new URLSearchParams({format:'csv',stationID:String(p.STN_ID),Year:String(y),Month:String(m),Day:String(d),timeframe:'2'})}`;
  let check = { status:'unavailable', url:csvUrl, source:'ECCC Historical Climate Data CSV',
    independence:'Separate public distribution interface of the same originating ECCC dataset, not an independent instrument. NOAA has no accepted matching primary record.' };
  try {
    const parsed = parseCsv(await source(csvUrl,ttl,'text',4000,1),selected,date);
    if (parsed) {
      const differences = Object.fromEntries(Object.keys(FIELDS).filter(k => values[k] !== null && parsed.values[k] !== null).map(k => [k,Math.abs(values[k]-parsed.values[k])]));
      Object.assign(check,parsed,{date,station:p.STATION_NAME,differences,
        status:Object.values(differences).some(v => v > 0.000001) ? 'disagreement' : Object.keys(differences).length ? 'agrees_with_same_origin_csv' : 'no_comparable_values'});
    } else check.status = 'no_matching_station_record';
  } catch (error) { check.detail = String(error).slice(0,150); }
  const accepted = {...values};
  if (check.status === 'disagreement') for (const [field,delta] of Object.entries(check.differences)) if (delta > 0.000001) accepted[field] = null;
  const limitations = [
    'Station observations represent the named station, not a spatially uniform city temperature.',
    'ECCC local observing dates are retained without relabelling or shifting to UTC.',
    'NOAA has no quality-accepted matching daily maximum or its interface was unavailable. The primary source is ECCC.',
    'CSV corroboration shares the ECCC originating dataset; no independent full-day instrument measurement is claimed.',
    'Selection prefers the nearest complete ECCC record among at most three inventory candidates; fields are never mixed between stations.'
  ];
  if (check.status !== 'agrees_with_same_origin_csv') limitations.push('CSV corroboration was unavailable, incomplete or disagreed; its actual status and any conflicting values remain visible.');
  for (const [field,value] of Object.entries(accepted)) if (value === null) limitations.push(`${field} unavailable or unverified; null is not zero.`);
  const reading = field => accepted[field] === null ? 'unverified' : `${accepted[field]} ${field === 'precipitation_mm' ? 'mm' : 'degrees Celsius'}`;
  return { intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked || g.name,resolved_location:g.name,date,...accepted,condition:null,
    summary:`Recorded weather on ${date} at ${p.STATION_NAME} (${station.id}, ${Math.round(station.distance_km*10)/10} km from the requested place): high ${reading('temp_max_c')}; low ${reading('temp_min_c')}; precipitation ${reading('precipitation_mm')}. ECCC observed daily climate record, not a forecast. Corroboration: ${check.status}; the CSV service shares the ECCC originating dataset.`,
    verdict:check.status === 'disagreement' ? 'Unverified' : 'Reported',status:accepted.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
    latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station,observation_kind:'daily_station_observation',
    observing_day:{date,source:'ECCC daily climate observations',note:'LOCAL_DATE retained; no UTC shift.'},
    source:'Environment and Climate Change Canada daily climate observations',sources:[{name:'ECCC MSC GeoMet daily climate',url},{name:check.source,url:csvUrl}],
    source_values:values,raw_record:feature,cross_check:check,official_climate_summary:null,limitations,
    noaa_archive:noaa,station_attempts:attempts,
    coordinate_source:g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
    quality_flags:Object.fromEntries(Object.entries(FIELDS).map(([field,key]) => [field,p[key+'_FLAG'] ?? null])),
    precipitation_trace:accepted.precipitation_mm === null ? null : p.TOTAL_PRECIPITATION_FLAG === 'T',
    attribution,as_of:new Date().toISOString() };
}
