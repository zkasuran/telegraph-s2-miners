// NEA observed concentrations via data.gov.sg, Singapore Open Data Licence 1.0.
// US particulate conversion is our derived regional-median estimate, not NEA PSI.
import {category, subindex} from './aqi.mjs';
import {nativeSnapshot, attachNative} from './nea-native.mjs';
export const NEA_SOURCE='https://api-open.data.gov.sg/v2/real-time/api/psi';
export const REGIONS=['north','south','east','west','central'];
export const GEOGRAPHY={name:'Singapore',lat:1.2899175,lon:103.8519072,country:'Singapore',
  geocoding_source:'https://photon.komoot.io/api/?q=Singapore&limit=5&lang=en',
  geocoding_snapshot_at:'2026-11-11T22:42:16.081747+00:00'};
const LICENCE='https://data.gov.sg/open-data-licence';
const MAX_AGE=3*60*60*1000; // NEA publishes hourly; never pretend this is instantaneous.
const CACHE_MS=5*60*1000;
const cacheKey=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_nea_24h_v2_native');
let memory=null, pending=null;
const numeric=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});

export function parseNEA(data,now=Date.now()) {
  if(data?.code!==0||data.errorMsg||!Array.isArray(data.data?.items)||!Array.isArray(data.data?.regionMetadata)) throw new Error('NEA source contract mismatch');
  const items=data.data.items.filter(x=>Number.isFinite(Date.parse(x.timestamp))).sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp));
  const item=items[0];
  if(!item) throw new Error('NEA observation missing');
  const time=Date.parse(item.timestamp),updated=Date.parse(item.updatedTimestamp);
  if(now-time>MAX_AGE||time-now>5*60*1000||!Number.isFinite(updated)||updated<time||updated-now>5*60*1000) throw new Error('NEA observation stale or timestamp invalid');
  const readings=item.readings;
  let native=null,nativeError=null;
  try {native=nativeSnapshot(data,item.timestamp);} catch(e) {nativeError=e.message;}
  const regions=REGIONS.map(region=>{
    const meta=data.data.regionMetadata.filter(m=>m.name===region);
    if(meta.length!==1||!numeric(meta[0].labelLocation?.latitude)||!numeric(meta[0].labelLocation?.longitude)||meta[0].labelLocation.latitude>90||meta[0].labelLocation.longitude>180) throw new Error('NEA region metadata invalid');
    const pm25=readings?.pm25_twenty_four_hourly?.[region],pm10=readings?.pm10_twenty_four_hourly?.[region],psi=readings?.psi_twenty_four_hourly?.[region];
    if(!numeric(pm25)||!numeric(pm10)||!numeric(psi)||pm25>pm10||pm10>2000) throw new Error('NEA complete 24-hour mass concentrations required');
    const a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10');
    return {region,lat:meta[0].labelLocation.latitude,lon:meta[0].labelLocation.longitude,pm25_ug_m3:pm25,pm10_ug_m3:pm10,
      us_particulate_aqi:Math.max(a25,a10),singapore_psi:psi,...(native?{native:native[region]}:{})};
  });
  return {observation_time:new Date(time).toISOString(),source_updated_at:new Date(updated).toISOString(),regions,...(nativeError?{native_context_error:nativeError}:{})};
}

export function neaAnswer(snapshot,now=Date.now()) {
  if(now-Date.parse(snapshot.observation_time)>MAX_AGE||Date.parse(snapshot.observation_time)-now>5*60*1000) throw new Error('NEA observation stale');
  const pm25=Math.floor(median(snapshot.regions.map(r=>r.pm25_ug_m3))*10+1e-9)/10;
  const pm10=Math.floor(median(snapshot.regions.map(r=>r.pm10_ug_m3))+1e-9);
  const a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10'),aqi=Math.max(a25,a10);
  const dominant=aqi===a25?'PM2.5':'PM10',concentration=dominant==='PM2.5'?pm25:pm10;
  const aqis=snapshot.regions.map(r=>r.us_particulate_aqi),psis=snapshot.regions.map(r=>r.singapore_psi);
  const summary=`${aqi} US particulate AQI estimate (${category(aqi)}) for Singapore, driven by ${dominant} (${concentration} µg/m³). Computed from the median of NEA's five regional 24-hour particulate concentrations at ${snapshot.observation_time}; regional US particulate AQIs range ${Math.min(...aqis)}–${Math.max(...aqis)}. NEA's native Singapore PSI ranges ${Math.min(...psis)}–${Math.max(...psis)} and uses a different scale. This derived citywide estimate is not NEA's official PSI, an EPA NowCast, or a point measurement; gaseous pollutants are excluded.`;
  return attachNative({intent:'AIR_QUALITY_INDEX_GENERAL',location:'Singapore',aqi,category:category(aqi),dominant_pollutant:dominant,
    pm25_ug_m3:pm25,pm10_ug_m3:pm10,summary,status:'estimate',confidence:.85,
    lat:GEOGRAPHY.lat,lon:GEOGRAPHY.lon,country:'Singapore',supported:true,
    averaging_period:'24 hours (NEA published regional particulate concentrations)',
    aggregation:'Median of five NEA regional 24-hour concentrations; PM2.5 truncated to 0.1 µg/m³, PM10 to 1 µg/m³; maximum US particulate sub-index',
    aqi_pm25:a25,aqi_pm10:a10,regions_used:snapshot.regions.length,sensors_used:null,
    sensor_count_note:'NEA exposes regional reports, not the underlying instrument count.',regional_readings:snapshot.regions,
    regional_us_particulate_aqi_min:Math.min(...aqis),regional_us_particulate_aqi_max:Math.max(...aqis),
    singapore_psi_min:Math.min(...psis),singapore_psi_max:Math.max(...psis),
    observation_time:snapshot.observation_time,source_updated_at:snapshot.source_updated_at,source_fetched_at:snapshot.fetched_at,
    source:'National Environment Agency, Singapore, via data.gov.sg; US EPA May 2026 particulate AQI breakpoints',source_url:NEA_SOURCE,
    formula_url:'https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf',
    units_source:'https://www.haze.gov.sg/resources/pollutant-concentrations',
    attribution:`Contains information from NEA's PSI dataset accessed on ${snapshot.fetched_at} from data.gov.sg, made available under the Singapore Open Data Licence version 1.0 ${LICENCE}. Median and US AQI conversion by MetricWire; no NEA endorsement.`,
    license:'Singapore Open Data Licence 1.0',license_url:LICENCE,geocoding_source:GEOGRAPHY.geocoding_source,
    geocoding_snapshot_at:GEOGRAPHY.geocoding_snapshot_at,geocoding_attribution:'© OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright',
    as_of:new Date(now).toISOString(),readings:summary,...(snapshot.native_context_error?{native_context_error:snapshot.native_context_error}:{})});
}

async function load(ctx) {
  if(memory&&memory.until>Date.now()) return memory.value;
  if(pending) return pending;
  pending=(async()=>{
    const edge=globalThis.caches?.default;
    if(edge) {
      try {
        const hit=await edge.match(cacheKey);
        if(hit) {
          const saved=await hit.json();
          if(saved.until>Date.now()) {neaAnswer(saved.value);memory=saved;return saved.value;}
        }
      } catch {}
    }
    const r=await fetch(NEA_SOURCE,{headers:{'User-Agent':'MetricWire-AQI/3.1 (+https://telegraph-metric.margyn.workers.dev/; zkasuran; NEA native pollutants)',Accept:'application/json'},signal:AbortSignal.timeout(4500)});
    if(!r.ok) throw new Error(`NEA source HTTP ${r.status}`);
    const value={...parseNEA(await r.json()),fetched_at:new Date().toISOString()};
    memory={until:Date.now()+CACHE_MS,value};
    if(edge&&ctx?.waitUntil) ctx.waitUntil(edge.put(cacheKey,new Response(JSON.stringify(memory),{headers:{'Cache-Control':'public, max-age=300'}})).catch(()=>{}));
    return value;
  })();
  try{return await pending;}finally{pending=null;}
}

export async function neaRequest(ctx) {
  try{return response(neaAnswer(await load(ctx)));}
  catch(e){return response({intent:'AIR_QUALITY_INDEX_GENERAL',location:'Singapore',aqi:null,category:'Unknown',status:'source_unavailable',confidence:0,
    summary:`Singapore's US particulate AQI estimate is unavailable: ${e.message}. No fabricated or stale index is returned.`,source_url:NEA_SOURCE,as_of:new Date().toISOString()},503);}
}
