import INVENTORY from './france-daily-stations.mjs';

export const FRANCE_DAILY = 'https://meteofrance.s3.sbg.io.cloud.ovh.net/data/synchro_ftp/BASE/QUOT/Q_14_latest-2025-2026_RR-T-Vent.csv.gz';
export const FRANCE_RHONE_DAILY = 'https://meteofrance.s3.sbg.io.cloud.ovh.net/data/synchro_ftp/BASE/QUOT/Q_69_latest-2025-2026_RR-T-Vent.csv.gz';
const ARCHIVES = { '14': FRANCE_DAILY, '69': FRANCE_RHONE_DAILY };
export const FRANCE_NETWORK = 'https://mesonet.agron.iastate.edu/geojson/network/FR__ASOS.geojson';
const DOCUMENTATION = 'https://www.data.gouv.fr/datasets/donnees-climatologiques-de-base-quotidiennes/';
const LICENCE = 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/';
const FIELDS = { temp_max_c: 'TX', temp_min_c: 'TN', precipitation_mm: 'RR' };
const decimal = value => /^-?\d+(?:\.\d+)?$/.test(String(value)) ? Number(value) : null;

export function frenchNearby(g, date, distance) {
  if (date < '2025-01-01' || date > '2026-12-31' || g.country && g.country !== 'France') return [];
  return INVENTORY.map(s => ({ ...s, distance_km: distance(g, s) }))
    .filter(s => s.distance_km <= 50).sort((a,b) => a.distance_km-b.distance_km || a.id.localeCompare(b.id)).slice(0,3);
}

// Gzip CRC/truncation is checked by the runtime. Limit decompressed bytes before
// parsing; this is one small departmental archive, never a country-wide scrape.
export async function frenchText(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 2_000_000 || bytes[0] !== 31 || bytes[1] !== 139) throw new Error('invalid or oversized French gzip');
  const reader = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts = []; let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 12_000_000) throw new Error('French daily archive exceeds decompressed bound');
      parts.push(value);
    }
  } finally { await reader.cancel(); }
  const all = new Uint8Array(total); let offset=0;
  for (const part of parts) { all.set(part,offset); offset += part.length; }
  return new TextDecoder('utf-8',{fatal:true}).decode(all).replace(/^\uFEFF/,'');
}

export function frenchRows(text, date, stations, distance) {
  const lines = text.trimEnd().split(/\r?\n/);
  if (lines.length > 100_000 || lines.length < 2) throw new Error('invalid French daily dimensions');
  const columns = lines[0].split(';');
  const required = ['NUM_POSTE','NOM_USUEL','LAT','LON','AAAAMMJJ','TX','QTX','TN','QTN','RR','QRR'];
  if (new Set(columns).size !== columns.length || !required.every(k => columns.includes(k))) throw new Error('missing/duplicate French daily columns');
  const stationIndex=columns.indexOf('NUM_POSTE'), dateIndex=columns.indexOf('AAAAMMJJ');
  const found = new Map(), compact = date.replace(/-/g,'');
  for (const line of lines.slice(1)) {
    // Fast prefilter only; the exact named date column is validated below.
    if (!line.includes(';'+compact+';')) continue;
    const cells=line.split(';');
    if (cells[dateIndex] !== compact || !stations.some(s=>s.id===cells[stationIndex])) continue;
    if (cells.length !== columns.length || line.includes('"')) throw new Error('unsupported French daily row shape');
    const row=Object.fromEntries(columns.map((k,i)=>[k,cells[i]]));
    if (found.has(row.NUM_POSTE)) throw new Error('duplicate French station/day');
    const station=stations.find(s=>s.id===row.NUM_POSTE);
    const coordinates={lat:decimal(row.LAT),lon:decimal(row.LON)};
    if (coordinates.lat===null || coordinates.lon===null || Math.abs(coordinates.lat)>90 || Math.abs(coordinates.lon)>180 ||
        row.NOM_USUEL!==station.name || distance(station,coordinates)>.2) throw new Error('French station identity/coordinates changed');
    const values={};
    for (const [field,key] of Object.entries(FIELDS)) {
      const n=decimal(row[key]);
      // Only protected/validated measurements. Preliminary and doubtful values
      // are not silently promoted to observations; blank is never numeric zero.
      values[field]=!['0','1'].includes(row['Q'+key]) || n===null ||
        n < (key==='RR'?0:-90) || n > (key==='RR'?2000:60) ? null : n;
    }
    if (values.temp_max_c!==null && values.temp_min_c!==null && values.temp_min_c>values.temp_max_c) throw new Error('French extrema inverted');
    found.set(station.id,{station,values,raw_record:row});
  }
  return stations.map(s=>found.get(s.id)).filter(Boolean);
}

async function independentContext(station,date,source,distance) {
  const check={status:'no_nearby_independent_station',network_url:FRANCE_NETWORK,
    independence:'IEM is a separate distributor. A nearby instrument and its sampled/calendar-day statistics are contextual, not equivalent original Météo-France daily statistics.'};
  try {
    const network=await source(FRANCE_NETWORK,86400,'json',4000,1);
    const matches=(network.features || []).filter(f=>f.geometry?.type==='Point' && f.geometry.coordinates.length>=2)
      .map(f=>({f,km:distance(station,{lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]})}))
      .filter(m=>m.km<=2);
    if (matches.length!==1) return check;
    const {f,km}=matches[0];
    if (!/^[A-Z0-9]{4}$/.test(f.id)) return check;
    check.station={id:f.id,name:f.properties.sname,coordinates:f.geometry.coordinates,distance_km:km};
    const url='https://mesonet.agron.iastate.edu/api/1/daily.json?'+new URLSearchParams({station:f.id,network:'FR__ASOS',date});
    check.url=url;
    const data=await source(url,900,'json',4000,1);
    const rows=(data.data || []).filter(r=>r.station===f.id && r.date===date);
    if (rows.length!==1) return {...check,status:'no_matching_context_record'};
    const row=rows[0],temp=v=>decimal(v)===null || row.tmpf_est===true ? null : Math.round((Number(v)-32)*5/9*1e6)/1e6;
    return {...check,status:'nearby_non_equivalent_context',raw_record:row,
      values:{temp_max_c:temp(row.max_tmpf),temp_min_c:temp(row.min_tmpf),
        precipitation_mm:decimal(row.precip)===null || row.precip_est===true ? null : Math.round(Number(row.precip)*25.4*1e6)/1e6}};
  } catch(error) { return {...check,status:'unavailable',detail:String(error).slice(0,160)}; }
}

export async function frenchDaily(g,date,source,tools,noaa) {
  const stations=frenchNearby(g,date,tools.distance);
  if (!stations.length) return {answer:null,attempts:[]};
  const attempts=[];
  let archive=null;
  try {
    const records=[];
    for (const department of new Set(stations.map(s=>s.id.slice(0,2)))) {
      archive=ARCHIVES[department];
      if (!archive) throw new Error('French department not integrated');
      records.push(...frenchRows(await frenchText(await source(archive,900,'bytes',5000,1)),date,
        stations.filter(s=>s.id.startsWith(department)),tools.distance));
    }
    records.sort((a,b)=>a.station.distance_km-b.station.distance_km || a.station.id.localeCompare(b.station.id));
    // Select by proximity in a metadata-bounded set, never by the measured value.
    const chosen=records.find(r=>r.values.temp_max_c!==null);
    for (const s of stations) attempts.push({station_id:s.id,distance_km:s.distance_km,url:ARCHIVES[s.id.slice(0,2)],
      status:records.find(r=>r.station.id===s.id)?.values.temp_max_c!=null?'validated_daily_maximum':'missing_or_unvalidated_daily_maximum'});
    if (!chosen) return {answer:null,attempts};
    const {station,values,raw_record}=chosen;
    archive=ARCHIVES[station.id.slice(0,2)];
    const check=await independentContext(station,date,source,tools.distance);
    if (check.values) check.contextual_differences=tools.compare(values,check.values).differences;
    const next=new Date(Date.parse(date+'T00:00:00Z')+864e5).toISOString().slice(0,10);
    const summary=`Recorded weather for ${g.asked || g.name} on ${date} at Météo-France ${station.name} (${station.id}, ${Math.round(station.distance_km*10)/10} km from the resolved place): high ${values.temp_max_c} degrees Celsius; low ${values.temp_min_c===null?'unavailable':values.temp_min_c+' degrees Celsius'}; precipitation ${values.precipitation_mm===null?'unavailable':values.precipitation_mm+' mm'}. Original validated daily measurements, not a forecast. Precipitation covers 06 UTC on ${date} to 06 UTC on ${next}, assigned to ${date} by the source. Equivalent-day independent corroboration is not established; nearby IEM context: ${check.status}.`;
    return {attempts,answer:{intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked || g.name,resolved_location:g.name,date,...values,
      condition:null,summary,status:'observed',verdict:'Reported',latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,
      station:{...station,id:'MF'+station.id,original_id:station.id},observation_kind:'daily_station_observation',
      observing_day:{date,source:'Météo-France',temperature:'Source daily TX/TN definitions retained; no local-midnight equivalence asserted.',
        precipitation_start:date+'T06:00:00Z',precipitation_end_exclusive:next+'T06:00:00Z',documentation:DOCUMENTATION},
      source:'Météo-France original daily station archive',source_values:values,raw_record,cross_check:check,
      noaa_check:noaa,sources:[{name:'Météo-France original departmental daily observations',url:archive},
        {name:'IEM independent station metadata',url:FRANCE_NETWORK},...(check.url?[{name:'IEM nearby non-equivalent daily context',url:check.url}]:[]),
        ...(noaa.url?[{name:'NOAA distribution availability/identity check',url:noaa.url}]:[])],
      station_attempts:attempts,quality_flags:Object.fromEntries(Object.values(FIELDS).map(k=>[k,raw_record['Q'+k]])),
      precipitation_trace:null,coordinate_source:g.from_coordinates?'caller':`https://www.wikidata.org/wiki/${g.qid}`,
      limitations:['Original Calvados/Rhône department archives only; 2025–2026, up to three nearby inventory sites within 50 km.',
        'Station observations are not spatially uniform city measurements. Source reporting periods and validated quality flags are preserved.',
        'NOAA metadata-conflicted records are not relocated or certified. This answer uses the separate original archive and original station identity.',
        'IEM nearby context is not equivalent-day independent corroboration; no agreement is inferred from unavailable or different-period data.',
        'No weather-condition text in this archive is inferred from precipitation. Missing/unvalidated values remain null.'],
      attribution:`Météo-France, Licence Ouverte / Open Licence 2.0 (${LICENCE}); original and latest update: ${archive}. Daily station/date subset structured by SkyWire, not an official product or endorsement. Definitions: ${DOCUMENTATION}. IEM public-domain contextual data; Wikidata coordinates CC0.`,
      as_of:new Date().toISOString()}};
  } catch(error) {
    attempts.push({url:archive,status:'unavailable_or_invalid',detail:String(error).slice(0,180)});
    return {answer:null,attempts};
  }
}
