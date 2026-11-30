// Daily observing-period aggregates of original instrument-reported 10-minute
// extrema and rain increments. Missing periods are never filled or interpolated.
const BASE = 'https://dataset.api.hub.geosphere.at/v1/station/historical/';
const RAW = BASE + 'tawes-v1-10min';
const DAILY = BASE + 'klima-v2-1d';
const CATALOG = 'https://data.hub.geosphere.at/dataset/tawes-v1-10min';
const STEP = 600000;
const round = n => Math.round(n * 1e6) / 1e6;
const number = n => typeof n === 'number' && Number.isFinite(n);
const names = ['TLMAX', 'TLMIN', 'RR'];

export function tawesEligible(g) {
  return !g.station_id && (!g.country || /^(?:Austria|Österreich|Republic of Austria)$/i.test(g.country)) &&
    g.lat >= 46 && g.lat <= 49.1 && g.lon >= 9 && g.lon <= 17.2;
}
export function tawesPeriods(date) {
  const day = Date.parse(date + 'T00:00:00Z');
  return { temperature_start: day - 6 * 3600000, temperature_end: day + 18 * 3600000,
    precipitation_start: day + 6 * 3600000, precipitation_end: day + 30 * 3600000 };
}
export function tawesCandidates(meta, g, date, distance) {
  if (!tawesEligible(g) || meta.type !== 'station' || meta.mode !== 'historical' || meta.frequency !== '10min') return [];
  const p = tawesPeriods(date);
  if (Date.parse(meta.start_time) > p.temperature_start + STEP || Date.parse(meta.end_time) < p.precipitation_end) return [];
  for (const key of names) {
    const definitions = (meta.parameters || []).filter(x => x.name === key);
    if (definitions.length !== 1 || definitions[0].unit !== (key === 'RR' ? 'mm' : '°C')) throw new Error('TAWES parameter definition changed');
  }
  const ids = new Set();
  const stations = (meta.stations || []).filter(s => {
    if (s.type !== 'INDIVIDUAL' || !/^\d+$/.test(String(s.id)) || !s.name || !number(s.lat) || !number(s.lon) ||
        Math.abs(s.lat) > 90 || Math.abs(s.lon) > 180 || !s.valid_from || !s.valid_to ||
        s.valid_from.slice(0, 10) > new Date(p.temperature_start).toISOString().slice(0, 10) || s.valid_to.slice(0, 10) < new Date(p.precipitation_end).toISOString().slice(0, 10)) return false;
    if (ids.has(String(s.id))) throw new Error('Duplicate TAWES inventory identity');
    ids.add(String(s.id)); return true;
  }).map(s => ({ ...s, id: String(s.id), distance_km: round(distance(g, s)) })).filter(s => s.distance_km <= 50);
  stations.sort((a,b) => a.distance_km-b.distance_km || a.id.localeCompare(b.id));
  return stations.slice(0, 6);
}
export function tawesUrl(stations, date) {
  const p=tawesPeriods(date);
  return RAW + '?' + new URLSearchParams({ station_ids:stations.map(s=>s.id).join(','),
    start:new Date(p.temperature_start+STEP).toISOString(),end:new Date(p.precipitation_end).toISOString(),parameters:names.join(',') });
}
export function parseTawes(body, stations, date) {
  const p=tawesPeriods(date), expected=216;
  if (body.type !== 'FeatureCollection' || !Array.isArray(body.timestamps) || body.timestamps.length !== expected || !Array.isArray(body.features)) throw new Error('Incomplete TAWES time axis');
  const times=body.timestamps.map(Date.parse);
  if (times.some((t,i)=>t !== p.temperature_start+(i+1)*STEP)) throw new Error('TAWES duplicate, shifted or missing time period');
  const seen=new Set(), result=[];
  for (const f of body.features) {
    const id=String(f.properties?.station), station=stations.find(s=>s.id===id);
    if (!station || seen.has(id)) throw new Error('Unexpected or duplicate TAWES instrument');
    seen.add(id);
    const coordinates=f.geometry?.coordinates;
    // Unlike the climate-daily API, TAWES uses standard GeoJSON lon,lat order.
    if (f.type !== 'Feature' || f.geometry?.type !== 'Point' || !Array.isArray(coordinates) || coordinates.length !== 2 ||
        coordinates.some(n=>!number(n)) || Math.abs(coordinates[0]-station.lon)>1e-6 || Math.abs(coordinates[1]-station.lat)>1e-6) throw new Error('TAWES source/inventory geometry conflict');
    const fields=f.properties.parameters;
    for (const key of names) if (fields?.[key]?.unit !== (key==='RR'?'mm':'°C') || !Array.isArray(fields[key].data) || fields[key].data.length !== expected) throw new Error('Unexpected TAWES units or vector shape');
    const temperature=times.map((t,i)=>({t,hi:fields.TLMAX.data[i],lo:fields.TLMIN.data[i]})).filter(x=>x.t>p.temperature_start&&x.t<=p.temperature_end);
    const rain=times.map((t,i)=>({t,n:fields.RR.data[i]})).filter(x=>x.t>p.precipitation_start&&x.t<=p.precipitation_end);
    const acceptedTemperature=temperature.length===144&&temperature.every(x=>number(x.hi)&&number(x.lo)&&x.hi>=x.lo&&x.lo>=-90&&x.hi<=60);
    const acceptedRain=rain.length===144&&rain.every(x=>number(x.n)&&x.n>=0&&x.n<=2000);
    if (!acceptedTemperature) continue;
    const amount=acceptedRain?round(rain.reduce((total,x)=>total+x.n,0)):null;
    const values={temp_max_c:Math.max(...temperature.map(x=>x.hi)),temp_min_c:Math.min(...temperature.map(x=>x.lo)),precipitation_mm:amount!==null&&amount<=2000?amount:null};
    result.push({station,values,coverage:{temperature_intervals:144,temperature_complete:true,
      precipitation_intervals:rain.filter(x=>number(x.n)&&x.n>=0&&x.n<=2000).length,precipitation_complete:values.precipitation_mm!==null},
      raw_record:{type:body.type,timestamps:body.timestamps,feature:f}});
  }
  result.sort((a,b)=>Number(b.values.precipitation_mm!==null)-Number(a.values.precipitation_mm!==null)||a.station.distance_km-b.station.distance_km||a.station.id.localeCompare(b.station.id));
  return result;
}
async function publishedCheck(station,date,source,ttl) {
  const meta=await source(DAILY+'/metadata',86400,'json',4000,1);
  const same=(meta.stations||[]).filter(s=>s.type==='INDIVIDUAL'&&s.valid_from?.slice(0,10)<=date&&s.valid_to?.slice(0,10)>=date&&
    Math.abs(s.lat-station.lat)<0.00002&&Math.abs(s.lon-station.lon)<0.00002);
  if (same.length!==1) return {status:'no_unique_matching_published_daily_instrument',independence:'Same publisher and instrument; not an independent source.'};
  const id=same[0].id,url=DAILY+'?'+new URLSearchParams({station_ids:String(id),start:date,end:date,parameters:'tlmax,tlmin,rr,tlmax_flag,tlmin_flag,rr_flag'});
  const body=await source(url,ttl,'json',4000,1),f=body.features?.[0],c=f?.geometry?.coordinates;
  if (body.type!=='FeatureCollection'||body.timestamps?.length!==1||Date.parse(body.timestamps[0])!==Date.parse(date+'T00:00:00Z')||
      body.features.length!==1||f.geometry?.type!=='Point'||!Array.isArray(c)||c.length!==2||Math.abs(c[0]-station.lat)>0.00002||Math.abs(c[1]-station.lon)>0.00002||String(f.properties?.station)!==String(id)) throw new Error('GeoSphere daily cross-check identity/date conflict');
  const fields=f.properties.parameters,values={},flags={};
  for (const [key,field] of [['tlmax','temp_max_c'],['tlmin','temp_min_c'],['rr','precipitation_mm']]) {
    const v=fields?.[key];
    if (v?.unit!==(key==='rr'?'mm':'°C')||v.data?.length!==1||fields[key+'_flag']?.data?.length!==1) throw new Error('GeoSphere daily cross-check units/shape');
    const n=v.data[0]; flags[key]=fields[key+'_flag'].data[0];
    values[field]=!number(n)||(key==='rr'?n < -1||n>2000:n < -90||n>60)?null:key==='rr'&&n===-1?0:n;
  }
  return {status:'published_daily_values_available',source:'GeoSphere Austria processed daily station archive',url,station_id:String(id),values,quality_flags:flags,raw_record:body,
    independence:'Same publisher and instrument; not an independent source.',
    originality_note:'Daily quality codes 10/20 have unknown originality. These values are only a comparison, never a fallback for a missing original interval.',
    precipitation_trace:fields.rr.data[0]===0};
}
export async function tawesDaily(g,date,source,helpers,noaa) {
  if (!tawesEligible(g)) return null;
  const meta=await source(RAW+'/metadata',86400,'json',4000,1),stations=tawesCandidates(meta,g,date,helpers.distance);
  if (!stations.length) return null;
  const url=tawesUrl(stations,date),ttl=Date.now()-Date.parse(date+'T00:00:00Z')>7*864e5?86400:900;
  const rows=parseTawes(await source(url,ttl,'json',6500,1),stations,date);
  if (!rows.length) return null;
  const selected=rows[0],station=selected.station,values=selected.values,accepted={...values};
  let check;
  try { check=await publishedCheck(station,date,source,ttl); }
  catch(error) { check={status:'unavailable',detail:String(error).slice(0,150),independence:'Same publisher; not an independent source.'}; }
  if (check.values) {
    const differences=Object.fromEntries(Object.entries(values).filter(([key,v])=>v!==null&&check.values[key]!==null).map(([key,v])=>[key,round(Math.abs(v-check.values[key]))]));
    check.differences=differences;check.tolerance=0.15;
    check.status=Object.values(differences).some(d=>d>0.15)?'disagreement':'agrees_with_original_interval_aggregate';
    if (check.status==='disagreement') for (const [key,d] of Object.entries(differences)) if (d>0.15) accepted[key]=null;
  }
  const p=tawesPeriods(date),iso=t=>new Date(t).toISOString(),render=(n,u)=>n===null?'unavailable':`${n} ${u}`;
  const limitations=['Daily values are computed from original instrument-reported interval extrema and rain increments; no missing interval is interpolated or filled.',
    'The source-labelled climate observing day is retained. Temperature and rainfall use different 24-hour observing periods; neither is a local-midnight calendar aggregate.',
    'TAWES raw data are provisional and have no per-value final quality flags. Instrument/report errors can remain.',
    'One named Austrian station represents the requested place; this is not a spatially uniform city measurement. Weather condition is unavailable.',
    'The processed daily comparison is the same publisher/instrument. No independent physical-observation confirmation is claimed.'];
  if (accepted.precipitation_mm===null) limitations.push('Precipitation is unavailable or unverified; null is not zero.');
  if (check.status==='disagreement') limitations.push('Canonical fields that conflict with the published daily aggregate are withheld; the original intervals and both values are retained.');
  return {intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked,resolved_location:g.name,date,...accepted,condition:null,
    summary:`Recorded weather for ${g.asked} on ${date} at ${station.name} (TAWES ${station.id}, ${round(station.distance_km)} km away): high ${render(accepted.temp_max_c,'degrees Celsius')}; low ${render(accepted.temp_min_c,'degrees Celsius')}; precipitation ${render(accepted.precipitation_mm,'mm')}. Original instrument-reported 10-minute extrema/increments aggregated over the GeoSphere climate observing periods, not a forecast or interpolated daily value. Temperature: ${iso(p.temperature_start)} to ${iso(p.temperature_end)}; rain: ${iso(p.precipitation_start)} to ${iso(p.precipitation_end)}. Provisional. Published daily comparison: ${check.status}. Weather condition unavailable.`,
    status:accepted.temp_max_c===null?'source_conflict':'observed_provisional',verdict:check.status==='disagreement'?'Unverified':'Reported',
    latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station,observation_kind:'daily_aggregate_of_original_interval_extrema',
    observing_day:{date,source:'GeoSphere Austria climate observing periods',temperature:{start:iso(p.temperature_start),end:iso(p.temperature_end),interval_end_inclusive:true},
      precipitation:{start:iso(p.precipitation_start),end:iso(p.precipitation_end),interval_end_inclusive:true},note:'Labelled date retained without shifting; last-ten-minute extrema and rain increments use interval-end timestamps.'},
    source:'GeoSphere Austria original TAWES instrument archive',sources:[{name:'TAWES original interval observations',url},{name:'TAWES source metadata',url:RAW+'/metadata'},
      {name:'GeoSphere observing-period definitions',url:DAILY+'/metadata'},...(check.url?[{name:check.source,url:check.url}]:[])],
    source_values:values,raw_record:selected.raw_record,published_daily_check:check,cross_check:{status:'no_independent_matching_daily_record',noaa_status:noaa.status},noaa_archive:noaa,
    coverage:selected.coverage,station_selection:{policy:'complete_original_periods_then_distance',radius_km:50,maximum_candidates:6,complete_record:Object.values(accepted).every(v=>v!==null),candidate_ids:stations.map(s=>s.id)},
    quality_flags:{available:false,note:'Raw instrument periods, no final per-value quality flags; complete coverage is required separately for extrema and precipitation.'},
    precipitation_trace:accepted.precipitation_mm===null?null:check.precipitation_trace??null,limitations,
    coordinate_source:g.from_coordinates?'caller':g.coordinate_source||`https://www.wikidata.org/wiki/${g.qid}`,
    attribution:`Datenquelle: GeoSphere Austria - https://data.hub.geosphere.at. TAWES (${CATALOG}), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). SkyWire computes extrema and rainfall sums from complete original intervals; no endorsement.`,
    source_access:{},as_of:new Date().toISOString()};
}
