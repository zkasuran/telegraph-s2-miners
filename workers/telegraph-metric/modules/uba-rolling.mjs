// Small, attributed observed-data recovery when the global citizen feed fails.
// UBA scope 6 is the publisher's "Daily average (hourly floating)", not scope 2.
import {distance,subindex,category} from './aqi.mjs';
import {componentContract,stationContract,localTime,reportURL,SOURCES,TERMS} from './uba-context.mjs';
const BASE='https://luftdaten.umweltbundesamt.de/api/air-data/v4';
const HOUR=3600000,MAX_AGE=3*HOUR;
const memory=new Map(),pending=new Map();
const UA='MetricWire-AQI-UBA/2.0 (+https://telegraph-metric.margyn.workers.dev/; observed daily-mean recovery)';
export function rollingURL(component,now=Date.now()){
  const u=new URL(reportURL(now));u.pathname='/api/air-data/v4/measures/json';
  u.searchParams.set('component',String(component));u.searchParams.set('scope','6');return u.toString();
}
export function scopeContract(data){
  const s=data?.['6'];
  if(data?.indices?.[0]!=='scope id'||!Array.isArray(s)||s[0]!=='6'||s[1]!=='1TMWGL'||s[2]!=='hour'||s[3]!=='3600'||s[4]!=='0'||s[5]!=='Daily average (hourly floating)')throw new Error('UBA rolling daily-mean scope changed');
}
export function pairedReports(pm10,pm25,stations,now=Date.now()){
  for(const [data,id]of [[pm10,1],[pm25,9]]){
    if(data?.request?.component!==String(id)||data.request.scope!=='6'||data.request.index!=='id'||data.request.recent!==false||!data.meta?.source?.includes('CET or CEST')||data.indices?.data?.['station id']?.['date start']?.join('|')!=='component id|scope id|value|date end|index')throw new Error('UBA rolling-measure contract changed');
  }
  const result=[];
  for(const [id,periods]of Object.entries(pm10.data||{})){
    const s=stations[id];if(!s||String(s[0])!==id||!/^DE[A-Z]{2}\d{3}$/.test(s[1]||''))continue;
    const lat=Number(s[8]),lon=Number(s[7]);if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<47||lat>55.2||lon<5.5||lon>15.5)continue;
    const choices=[];
    for(const [start,a]of Object.entries(periods)){
      const b=pm25.data?.[id]?.[start];
      if(!Array.isArray(a)||!Array.isArray(b)||a.length!==5||b.length!==5||a[0]!==1||b[0]!==9||a[1]!==6||b[1]!==6||a[3]!==b[3]||typeof a[2]!=='number'||typeof b[2]!=='number'||!Number.isFinite(a[2])||!Number.isFinite(b[2])||a[2]<0||b[2]<0||a[2]>2000||b[2]>a[2])continue;
      try{
        const begin=localTime(start),end=localTime(a[3]);
        if(end-begin!==HOUR||end>now||now-end>MAX_AGE||s[5]&&s[5]>start.slice(0,10)||s[6]&&s[6]<start.slice(0,10))continue;
        choices.push({station_id:id,station_code:s[1],station_name:s[2],station_city:s[3],lat,lon,network:s[13],
          observation_start_local:start,observation_end_local:a[3],observation_time:new Date(end).toISOString(),
          source_timezone:'Europe/Berlin (CET or CEST at measurement time)',pm10_source_ug_m3:a[2],pm25_source_ug_m3:b[2],scope_id:6,scope_code:'1TMWGL',provisional:true});
      }catch{}
    }
    choices.sort((a,b)=>b.observation_time.localeCompare(a.observation_time));if(choices.length)result.push(choices[0]);
  }
  return result;
}
export function attachRolling(failed,reports,urls,fetchedAt,now=Date.now()){
  const near=reports.filter(s=>now-Date.parse(s.observation_time)<=MAX_AGE&&Date.parse(s.observation_time)<=now)
    .map(s=>({...s,distance_km:distance(failed.lat,failed.lon,s.lat,s.lon)})).filter(s=>s.distance_km<=25)
    .sort((a,b)=>a.distance_km-b.distance_km||a.station_id.localeCompare(b.station_id));
  if(!near.length)return null;
  const station=near[0],pm25=Math.floor(station.pm25_source_ug_m3*10+1e-9)/10,pm10=Math.floor(station.pm10_source_ug_m3+1e-9);
  const a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10'),aqi=Math.max(a25,a10),dominant=a25>=a10?'PM2.5':'PM10';
  const d=Math.round(station.distance_km*100)/100;
  const summary=`${aqi} US particulate AQI estimate (${category(aqi)}) for ${failed.location}, driven by ${dominant}. Recovery source: Umweltbundesamt station ${station.station_code} (${station.station_name}; ${d} km from the requested point), using its published hourly-floating daily means: PM2.5 ${pm25} µg/m³ and PM10 ${pm10} µg/m³, reported at ${station.observation_time}. This is a derived particulate-only estimate from provisional observed station data, not a point measurement, citywide official AQI or EPA NowCast; gases are excluded. The original Sensor.Community source was unavailable. Source sample completeness is not provided.`;
  return {intent:'AIR_QUALITY_INDEX_GENERAL',location:failed.location,aqi,category:category(aqi),dominant_pollutant:dominant,
    pm25_ug_m3:pm25,pm10_ug_m3:pm10,aqi_pm25:a25,aqi_pm10:a10,summary,readings:summary,status:'estimate',confidence:.75,
    lat:failed.lat,lon:failed.lon,country:failed.country??null,supported:true,source:'Umweltbundesamt v4 published hourly-floating daily particulate means; EPA May 2026 AQI breakpoints',
    source_url:urls.pm25,source_urls:[urls.pm25,urls.pm10],source_fetched_at:fetchedAt,
    averaging_period:'Publisher-reported daily average (hourly floating), UBA scope 6 / 1TMWGL; sample completeness not provided',
    formula_url:'https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf',
    attribution:`Source: Umweltbundesamt and ${station.network}. Source means unchanged; station selection, EPA interpolation and formatting by MetricWire; no UBA endorsement.`,
    license:'UBA §12a EGovG open-data reuse terms; commercial reuse permitted with attribution',license_url:TERMS,
    observation_time:station.observation_time,oldest_observation_time:station.observation_time,sensors_used:1,radius_km:25,nearest_sensor_km:d,
    recovery_source:'uba_observed_daily_means',primary_source_error:failed.summary,primary_source_url:failed.source_url,
    rolling_station_report:{...station,distance_km:d,source_urls:[urls.pm25,urls.pm10],scope_metadata_url:BASE+'/scopes/json?lang=en',scope:'Source-published hourly-floating daily means, not hourly concentrations or a median of citizen sensors'},as_of:new Date(now).toISOString()};
}
async function cached(url,ttl,ctx,deadline,validate){
  if(memory.get(url)?.until>Date.now())return memory.get(url).value;
  if(pending.has(url))return pending.get(url);
  const p=(async()=>{
    const edge=globalThis.caches?.default,key=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_uba_rolling_v1/'+encodeURIComponent(url));
    try{const r=await edge?.match(key);if(r){const hit=await r.json();if(hit.until>Date.now()){validate(hit.value.data);memory.set(url,hit);return hit.value;}}}catch{}
    const remaining=deadline-Date.now();if(remaining<150)throw new Error('UBA recovery deadline exceeded');
    const r=await fetch(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(Math.min(4500,remaining))});if(!r.ok)throw new Error('UBA recovery source HTTP '+r.status);
    const value={data:await r.json(),fetched_at:new Date().toISOString()};validate(value.data);
    const entry={until:Date.now()+ttl*1000,value};if(memory.size>=128)memory.delete(memory.keys().next().value);memory.set(url,entry);
    if(edge&&ctx?.waitUntil)ctx.waitUntil(edge.put(key,new Response(JSON.stringify(entry),{headers:{'Cache-Control':`public, max-age=${ttl}`}})).catch(()=>{}));
    return value;
  })();pending.set(url,p);try{return await p;}finally{pending.delete(url);}
}
export async function recoverParticulate(failed,ctx,deadline){
  if(failed.status!=='source_unavailable'||!Number.isFinite(failed.lat)||!Number.isFinite(failed.lon)||failed.lat<47||failed.lat>55.2||failed.lon<5.5||failed.lon>15.5)return null;
  const scopes=await cached(BASE+'/scopes/json?lang=en',1800,ctx,deadline,scopeContract);scopeContract(scopes.data);
  const components=await cached(SOURCES.components,1800,ctx,deadline,componentContract);componentContract(components.data);
  const stations=await cached(SOURCES.stations,1800,ctx,deadline,stationContract);
  const urls={pm10:rollingURL(1),pm25:rollingURL(9)};
  const shape=d=>{if(!d?.data||d.request?.scope!=='6')throw new Error('UBA recovery invalid scope');};
  const a=await cached(urls.pm10,120,ctx,deadline,shape),b=await cached(urls.pm25,120,ctx,deadline,shape);
  return attachRolling(failed,pairedReports(a.data,b.data,stationContract(stations.data)),urls,b.fetched_at);
}
