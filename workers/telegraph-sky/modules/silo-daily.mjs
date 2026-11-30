// SILO station data, CC BY 4.0. Only source=0 original station observations.
// A patched-point dataset can contain invented/interpolated substitutes: reject
// every other code, including nearby-station, deaccumulated and derived values.
const BASE = 'https://www.longpaddock.qld.gov.au/cgi-bin/silo/PatchedPointDataset.php';
const LICENCE = 'https://creativecommons.org/licenses/by/4.0/';
const HELP = 'https://www.longpaddock.qld.gov.au/silo/';
const FIELDS = { max_temp: 'temp_max_c', min_temp: 'temp_min_c', daily_rain: 'precipitation_mm' };

export function siloCandidates(g, candidates) {
  if (g.country && !/^Australia$/i.test(g.country)) return [];
  return candidates.filter(s => /^ASN\d{8}$/.test(s.id) && !s.metadata_validation)
    .slice().sort((a,b) => a.distance_km-b.distance_km || a.id.localeCompare(b.id)).slice(0,3);
}
export function siloUrl(station, date, format = 'json') {
  const params = { station: String(Number(station.id.slice(3))), start: date.replaceAll('-',''),
    finish: date.replaceAll('-',''), format, ...(format === 'json' ? { comment: 'XNR' } : {}),
    username: 'zkasuran@gmail.com' }; // Contact address per public API docs; no key.
  return BASE+'?'+new URLSearchParams(params);
}
export function parseSilo(data, station, date, distance) {
  const meta = data?.station;
  if (!meta || typeof meta.number !== 'number' || meta.number !== Number(station.id.slice(3)) ||
      typeof meta.name !== 'string' || !meta.name.trim() ||
      typeof meta.latitude !== 'number' || typeof meta.longitude !== 'number' ||
      !Number.isFinite(meta.latitude) || !Number.isFinite(meta.longitude) ||
      Math.abs(meta.latitude)>90 || Math.abs(meta.longitude)>180 ||
      distance(station,{lat:meta.latitude,lon:meta.longitude})>2 ||
      !/^\d{8}$/.test(String(data.extracted)) ||
      !['BoM Only','Enhanced'].includes(data.dataset) ||
      !Array.isArray(data.data) || data.data.length !== 1 || data.data[0]?.date !== date ||
      !Array.isArray(data.data[0].variables)) return null;
  const values = { temp_max_c:null, temp_min_c:null, precipitation_mm:null };
  const sourceCodes = {}, seen = new Set();
  for (const variable of data.data[0].variables) {
    const field = FIELDS[variable.variable_code];
    if (!field) continue;
    if (seen.has(field)) return null;
    seen.add(field);
    sourceCodes[field] = variable.source;
    const n=variable.value;
    if (variable.source !== 0 || typeof n !== 'number' || !Number.isFinite(n)) continue;
    if (field === 'precipitation_mm' ? n<0 || n>2000 : n< -90 || n>60) continue;
    values[field]=n;
  }
  if (values.temp_max_c === null || values.temp_min_c !== null && values.temp_min_c>values.temp_max_c) return null;
  return { values, source_codes:sourceCodes, station:{...station, name:meta.name.trim(),
    lat:meta.latitude,lon:meta.longitude,silo_number:meta.number},raw_record:data.data[0],
    raw_metadata:{station:meta,extracted:data.extracted,dataset:data.dataset} };
}

export async function siloDaily(g, date, candidates, source, helpers, noaa) {
  const attempts=[], accepted=[];
  for (const station of siloCandidates(g,candidates)) {
    const url=siloUrl(station,date);
    try {
      // Retry the same instrument after a transient failure before moving to a
      // farther station. The shared fetcher respects Retry-After and coalesces.
      const data=await source(url,900,'json',6000,2);
      const record=parseSilo(data,station,date,helpers.distance);
      const attempt={station_id:station.id,url,status:record?'original_station_record':'no_accepted_original_daily_maximum'};
      attempts.push(attempt);
      if (!record) continue;
      record.station.distance_km=Math.round(helpers.distance(g,record.station)*1e6)/1e6;
      if (record.station.distance_km>50) { attempt.status='outside_50km';continue; }
      accepted.push({...record,url});
      // Requests are distance ordered. A complete original record is final;
      // no farther station can improve completeness without becoming less local.
      if (Object.values(record.values).every(v=>v!==null)) break;
    } catch (error) {
      attempts.push({station_id:station.id,url,status:'unavailable',detail:String(error).slice(0,150)});
    }
  }
  if (!accepted.length) return null;
  const complete = x => Object.values(x.values).every(v=>v!==null);
  accepted.sort((a,b)=>Number(complete(b))-Number(complete(a)) || a.station.distance_km-b.station.distance_km);
  const chosen=accepted[0],values={...chosen.values};
  const row=noaa?.raw_records?.find(r=>r.STATION===chosen.station.id && r.DATE===date);
  let check={status:'no_comparable_original_noaa_record',noaa_status:noaa?.status || 'unavailable',
    independence:'NOAA is a separate archive/distributor; both may share the original Bureau instrument. Observing-day definitions may differ.'};
  if (row) {
    const other={temp_max_c:helpers.noaaValue(row,'TMAX'),temp_min_c:helpers.noaaValue(row,'TMIN'),precipitation_mm:helpers.noaaValue(row,'PRCP')};
    check={...check,...helpers.compare(values,other),values:other,raw_record:row};
    if (check.status==='disagreement') for (const [field,delta] of Object.entries(check.differences))
      if (delta>(field==='precipitation_mm'?0.3:0.6)) values[field]=null;
  }
  const limitations=[
    'Station observations represent the named station, not a spatially uniform city temperature.',
    'Dates retain SILO publisher labels; maximum, minimum and rainfall observing periods can differ from a midnight-to-midnight calendar day. No date shifting is performed.',
    'Only SILO source code 0 (station data as supplied by Bureau) is accepted. Nearby, deaccumulated, interpolated, derived and long-term-average values are excluded.',
    'SILO does not provide per-value Bureau quality flags or exact measurement-period boundaries here; source code 0 denotes provenance, not independent quality certification.',
    'Values may be revised; the public data are supplied to one decimal place without promising that precision.',
    'No recorded weather-condition code is supplied; conditions are not inferred from rainfall alone.',
  ];
  if (!row) limitations.push('A matching independently archived daily observation is unavailable; no successful independent numerical agreement is claimed.');
  for (const [field,v] of Object.entries(values)) if (v===null) limitations.push(field+' unavailable or unverified; null is not zero.');
  const text=(v,unit)=>v===null?'unverified':`${v} ${unit}`;
  return {intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked,resolved_location:g.name,date,...values,
    condition:null,summary:`Recorded weather for ${g.asked} on ${date} at ${chosen.station.name} (Bureau station ${chosen.station.silo_number}, ${Math.round(chosen.station.distance_km*10)/10} km away): high ${text(values.temp_max_c,'degrees Celsius')}; low ${text(values.temp_min_c,'degrees Celsius')}; precipitation ${text(values.precipitation_mm,'mm')}. Original station observations distributed by SILO, not interpolated data or a current forecast. Publisher-labelled observing date retained. Cross-check: ${check.status}.`,
    status:values.temp_max_c===null?'source_conflict':'observed',verdict:values.temp_max_c===null?'Unverified':'Reported',
    latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station:chosen.station,
    observation_kind:'daily_station_observation',observing_day:{date,source:'SILO/Bureau station-labelled daily record',note:'Original publisher date; exact boundaries not supplied. No relabelling.'},
    source:'SILO original Bureau station observations',source_values:chosen.values,
    raw_record:chosen.raw_record,raw_metadata:chosen.raw_metadata,source_codes:chosen.source_codes,
    quality_flags:{status:'not_supplied_by_endpoint'},cross_check:check,noaa_primary_check:noaa,
    station_attempts:attempts,station_selection:{policy:'nearest_complete_original_record_else_nearest_original_maximum',radius_km:50,max_candidates:3,complete_record:complete(chosen),note:'One named station supplies all fields; no station merging.'},
    sources:[{name:'SILO Patched Point station API',url:chosen.url},...(noaa?.url?[{name:'NOAA daily archive cross-check',url:noaa.url}]:[])],
    source_access:{},coordinate_source:g.from_coordinates?'caller':g.coordinate_source || `https://www.wikidata.org/wiki/${g.qid}`,
    ...(g.coordinate_failover ? {geocoding:{method:g.coordinate_failover,sources:g.coordinate_sources,comparison:g.coordinate_comparison}} : {}),
    precipitation_trace:null,limitations,
    attribution:`SILO, The State of Queensland (Queensland Treasury), ${HELP}, CC BY 4.0 (${LICENCE}). Original Bureau of Meteorology station data. SkyWire selects source-code-0 fields without altering numbers; other fields are withheld. No endorsement.` + (g.coordinate_attribution ? ' '+g.coordinate_attribution : ''),
    as_of:new Date().toISOString()};
}
