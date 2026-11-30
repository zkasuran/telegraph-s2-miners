// Original FMI daily observations; no forecast, reanalysis or hourly extrema.
const ENDPOINT = 'https://opendata.fmi.fi/wfs';
const LICENCE = 'https://creativecommons.org/licenses/by/4.0/';
const METADATA = 'https://opendata.fmi.fi/meta?observableProperty=observation&param=tmax,tmin,rrday&language=eng';
const names = { tmax: 'temp_max_c', tmin: 'temp_min_c', rrday: 'precipitation_mm' };
const decode = s => String(s).replace(/&(?:amp|lt|gt|quot|apos);/g,
  x => ({ '&amp;':'&', '&lt;':'<', '&gt;':'>', '&quot;':'"', '&apos;':"'" })[x]);
const content = (s, tag) => s.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`))?.[1]?.trim();
const attr = (s, name) => decode(s.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] || '');
const blocks = (s, tag) => [...s.matchAll(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, 'g'))].map(m => m[0]);
const numbers = s => String(s || '').trim().split(/\s+/).map(Number);

export function fmiEligible(g) {
  return (!g.country || /^(?:Finland|Suomi)$/i.test(g.country)) &&
    g.lat >= 59 && g.lat <= 71 && g.lon >= 19 && g.lon <= 32;
}
export function fmiUrl(g, date) {
  const dy = 50 / 110.5, dx = 50 / (111.3 * Math.cos(g.lat * Math.PI / 180));
  const bbox = [g.lon-dx,g.lat-dy,g.lon+dx,g.lat+dy].map(v=>v.toFixed(5)).join(',');
  return ENDPOINT + '?' + new URLSearchParams({ service:'WFS',version:'2.0.0',request:'getFeature',
    storedquery_id:'fmi::observations::weather::daily::multipointcoverage',bbox,
    starttime:date+'T00:00:00Z',endtime:date+'T23:59:59Z',parameters:'tmax,tmin,rrday' });
}
export function parseFmi(xml, date) {
  if (/<!DOCTYPE|ExceptionReport|ExceptionText/i.test(xml)) throw new Error('FMI error or unsupported XML');
  if (!/<wfs:FeatureCollection\b/.test(xml)) throw new Error('Unexpected FMI daily response');
  const stamp = Date.parse(date+'T00:00:00Z') / 1000;
  const results = [], seen = new Set();
  for (const block of blocks(xml,'omso:GridSeriesObservation')) {
    if (!/opendata_daily/.test(block)) throw new Error('FMI response is not a daily observation');
    const fields = [...block.matchAll(/<swe:field\b[^>]*\bname="([^"]+)"/g)].map(m=>m[1]);
    if (fields.length !== 3 || new Set(fields).size !== 3 || fields.some(f=>!names[f])) throw new Error('Unexpected FMI parameters');
    const points = new Map(blocks(block,'gml:Point').map(p=>[attr(p,'gml:id'),numbers(content(p,'gml:pos'))]));
    const stations = blocks(block,'target:Location').map(p=>{
      const identifier = p.match(/<gml:identifier\b[^>]*stationcode\/fmisid[^>]*>(\d+)<\/gml:identifier>/)?.[1];
      const name = p.match(/<gml:name\b[^>]*locationcode\/name[^>]*>([^<]+)<\/gml:name>/)?.[1];
      const wmo = p.match(/<gml:name\b[^>]*locationcode\/wmo[^>]*>(\d+)<\/gml:name>/)?.[1];
      const point = p.match(/<target:representativePoint\b[^>]*xlink:href="#([^"]+)"/)?.[1];
      const pos = points.get(point);
      if (!identifier || !name || !pos || pos.length!==2 || pos.some(n=>!Number.isFinite(n))) throw new Error('Incomplete FMI station identity');
      return { id:identifier,name:decode(name),lat:pos[0],lon:pos[1],wmo:wmo?.padStart(5,'0') || null };
    });
    const positions = numbers(content(block,'gmlcov:positions'));
    const values = numbers(content(block,'gml:doubleOrNilReasonTupleList'));
    if (positions.length % 3 || values.length !== positions.length) throw new Error('FMI daily vector length mismatch');
    for (let i=0;i<positions.length;i+=3) {
      const [lat,lon,time] = positions.slice(i,i+3);
      if (time !== stamp || !Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error('FMI date or position mismatch');
      const same = stations.filter(s=>Math.abs(s.lat-lat)<1e-6 && Math.abs(s.lon-lon)<1e-6);
      if (same.length!==1) throw new Error('Ambiguous FMI station position');
      const station = same[0];
      if (seen.has(station.id)) throw new Error('Duplicate FMI daily record');
      seen.add(station.id);
      const row = Object.fromEntries(fields.map((f,j)=>[f,Number.isFinite(values[i+j])?values[i+j]:null]));
      const clean = Object.fromEntries(Object.entries(row).map(([f,n])=>[names[f],n===null ||
        (f==='rrday' ? n<0 || n>2000 : n < -90 || n>60) ? null : n]));
      if (clean.temp_max_c===null || clean.temp_min_c!==null && clean.temp_min_c>clean.temp_max_c) continue;
      results.push({station,values:clean,raw_record:{station_id:station.id,date,source_timestamp:date+'T00:00:00Z',parameters:row}});
    }
  }
  return results;
}
export async function fmiDaily(g, date, source, helpers, noaa) {
  if (!fmiEligible(g)) return null;
  const url = fmiUrl(g,date);
  const ttl = Date.now()-Date.parse(date+'T00:00:00Z')>7*864e5 ? 86400 : 900;
  const xml = await source(url,ttl,'text',6000,1);
  const rows = parseFmi(xml,date).map(r=>({...r,station:{...r.station,distance_km:helpers.distance(g,r.station)}}))
    .filter(r=>r.station.distance_km<=50);
  const complete = r=>Object.values(r.values).every(v=>v!==null);
  rows.sort((a,b)=>Number(complete(b))-Number(complete(a)) || a.station.distance_km-b.station.distance_km || a.station.id.localeCompare(b.station.id));
  if (!rows.length) return null;
  const selected=rows[0], station=selected.station, values=selected.values;
  // Compare only a uniquely co-located NOAA row, never two stations merely sharing a city.
  const same=(noaa.raw_records || []).filter(r=>r.DATE===date &&
    r.LATITUDE!==undefined && r.LONGITUDE!==undefined &&
    helpers.distance(station,{lat:Number(r.LATITUDE),lon:Number(r.LONGITUDE)})<=1);
  let check={status:'no_matching_secondary_record',independence:'Separate distributor, not necessarily a separate instrument or observing-day definition.'};
  const accepted={...values};
  if (same.length===1) {
    const r=same[0];
    const secondary={temp_max_c:helpers.noaaValue(r,'TMAX'),temp_min_c:helpers.noaaValue(r,'TMIN'),precipitation_mm:helpers.noaaValue(r,'PRCP')};
    check={...check,...helpers.compare(values,secondary),source:'NOAA GHCN-Daily',url:noaa.url,values:secondary,raw_record:r};
    if (check.status==='disagreement') for (const [f,d] of Object.entries(check.differences))
      if (d>(f==='precipitation_mm'?0.3:0.6)) accepted[f]=null;
  } else if (same.length>1) check.status='ambiguous_secondary_station';
  const limitations=['One named station represents the requested place; all values use the same station.',
    'FMI defines these values as 24-hour daily aggregates. Its labelled date is retained; the record does not expose the exact aggregation boundaries.',
    'Per-value quality flags are not supplied by this FMI daily endpoint. Missing values remain null; weather conditions are not inferred.'];
  if (!check.values) limitations.push('No comparable independent-distributor measurement was available for the selected station/day.');
  if (check.status==='disagreement') limitations.push('Conflicting canonical fields are withheld; both original values remain in provenance.');
  const render=(v,u)=>v===null?'unavailable':`${v} ${u}`;
  return { intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked,resolved_location:g.name,date,
    ...accepted,condition:null,
    summary:`Recorded weather for ${g.asked} on ${date} at ${station.name} (FMI ${station.id}, ${Math.round(station.distance_km*10)/10} km away): high ${render(accepted.temp_max_c,'degrees Celsius')}; low ${render(accepted.temp_min_c,'degrees Celsius')}; precipitation ${render(accepted.precipitation_mm,'mm')}. Original Finnish Meteorological Institute 24-hour daily observations; source-labelled date retained. Cross-check: ${check.status}. Weather condition was not supplied.`,
    status:accepted.temp_max_c===null?'source_conflict':check.status==='disagreement'?'partially_verified':'observed',
    verdict:check.status==='disagreement'?'Unverified':'Reported',
    latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station,observation_kind:'daily_station_observation',
    observing_day:{date,source_timestamp:date+'T00:00:00Z',source:'Finnish Meteorological Institute',aggregation:'PT24H',
      interval_start:null,interval_end:null,note:'Source-labelled daily date and 24-hour aggregation retained; exact interval boundaries not supplied.'},
    source:'Finnish Meteorological Institute daily observations',sources:[{name:'FMI original daily station observations',url},
      {name:'FMI daily observable definitions',url:METADATA},...(noaa.url?[{name:'NOAA archive check',url:noaa.url}]:[])],
    source_values:values,raw_record:selected.raw_record,cross_check:check,noaa_archive:noaa,
    station_selection:{policy:'complete_record_then_distance',radius_km:50,complete_record:complete(selected),
      note:'One station, no cross-station merging; only exact-date official daily observations.'},
    quality_flags:{available:false},limitations,coordinate_source:g.from_coordinates?'caller':`https://www.wikidata.org/wiki/${g.qid}`,
    attribution:`Finnish Meteorological Institute open data, CC BY 4.0 (${LICENCE}). Station/date subset copied and summarized by SkyWire; no endorsement. NOAA/NCEI GHCN-Daily distribution check where available.`,
    source_access:{},as_of:new Date().toISOString() };
}
