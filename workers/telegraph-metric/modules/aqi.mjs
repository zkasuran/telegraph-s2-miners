// Sensor.Community DBCL/ODbL data, geocoding © OpenStreetMap contributors (ODbL).
// Source-derived estimates only. Never call a single sensor snapshot an EPA NowCast.
import { PLACES } from './places.mjs';
import { STATIONS as UK_STATIONS } from './defra-sites.mjs';
const UA = 'MetricWire-AQI/2.0 (+https://telegraph-metric.margyn.workers.dev/; zkasuran)';
export const SOURCE = 'https://data.sensor.community/static/v2/data.24h.json';
const TYPES = new Set(['SDS011', 'SDS018', 'SDS021', 'PMS1003', 'PMS3003', 'PMS5003', 'PMS6003', 'PMS7003', 'SPS30', 'SEN5X', 'SEN55', 'HPM', 'HPM115S0']);
const PM25 = [[0,9,0,50],[9.1,35.4,51,100],[35.5,55.4,101,150],[55.5,125.4,151,200],[125.5,225.4,201,300],[225.5,325.4,301,500]];
const PM10 = [[0,54,0,50],[55,154,51,100],[155,254,101,150],[255,354,151,200],[355,424,201,300],[425,604,301,500]];
const memory = new Map();
// Resolved observations are isolate-wide; pending I/O belongs to its creating
// invocation. A later request must never await a terminated owner's promise.
const requestPending = new WeakMap();
function inflight(ctx) {
  if(!ctx||typeof ctx!=='object')return new Map();
  if(!requestPending.has(ctx))requestPending.set(ctx,new Map());
  return requestPending.get(ctx);
}
const JSON_HEADERS = {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
const response = (body, status=200) => new Response(JSON.stringify(body), {status, headers:JSON_HEADERS});
const finite = x => x !== null && x !== undefined && String(x).trim() !== '' && Number.isFinite(Number(x));
export const category = a => a == null ? 'Unknown' : a<=50 ? 'Good' : a<=100 ? 'Moderate' : a<=150 ? 'Unhealthy for Sensitive Groups' : a<=200 ? 'Unhealthy' : a<=300 ? 'Very Unhealthy' : 'Hazardous';
export function subindex(value, pollutant) {
  if (!finite(value) || Number(value)<0) return null;
  const factor=pollutant==='PM2.5' ? 10 : 1;
  const c=Math.floor(Number(value)*factor+1e-9)/factor;
  const table=pollutant==='PM2.5' ? PM25 : PM10;
  const band=table.find(([lo,hi])=>c>=lo && c<=hi) || (c>table.at(-1)[1] ? table.at(-1) : null);
  if (!band) return null;
  const [lo,hi,il,ih]=band;
  return Math.round(il+(c-lo)*(ih-il)/(hi-lo)); // EPA extrapolates above AQI 500; do not cap.
}
export function distance(lat,lon,a,b) {
  const r=Math.PI/180;
  const x=Math.sin((a-lat)*r/2)**2+Math.cos(lat*r)*Math.cos(a*r)*Math.sin((b-lon)*r/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,x)));
}
const median = values => {const a=values.filter(x=>x!==null).sort((x,y)=>x-y); const n=a.length; return n ? n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2 : null;};
const normalize = x => String(x).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function placeInput(request) {
  const u=new URL(request.url), q=u.searchParams;
  const text=q.get('question') || q.get('query') || q.get('q') || '';
  const temporal=[q.get('date'),q.get('time'),q.get('year'),text].filter(Boolean).join(' ');
  if (/\b(?:yesterday|tomorrow|forecast|historical|last (?:week|month|year)|\d{4}[-/]\d{1,2}[-/]\d{1,2})\b/i.test(temporal) || q.has('date') || q.has('year') || q.has('time')) throw new Error('Only the latest rolling 24-hour particulate estimate is available; this request needs historical or forecast data.');
  if (/\b(?:european aqi|european air quality index|india(?:n)? (?:aqi|air quality index)|uk (?:aqi|daqi)|nowcast|official|regulatory)\b/i.test(text)) throw new Error('This route supplies a citizen-sensor rolling 24-hour US particulate AQI estimate, not an official, national-scale, or EPA NowCast index.');
  const lat=q.get('lat')??q.get('latitude'), lon=q.get('lon')??q.get('longitude');
  if (lat!==null || lon!==null) {
    if (!finite(lat)||!finite(lon)||Number(lat)<-90||Number(lat)>90||Number(lon)<-180||Number(lon)>180) throw new Error('Provide both latitude (-90 to 90) and longitude (-180 to 180).');
    return {lat:Number(lat),lon:Number(lon),name:`${Number(lat)},${Number(lon)}`,coordinate:true};
  }
  let name=q.get('city') || q.get('location') || q.get('place');
  if (!name && u.pathname.startsWith('/aqi/')) name=decodeURIComponent(u.pathname.slice(5));
  if (!name && text) {
    const pair=text.match(/(?:at\s+)?(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)/);
    if(pair) {
      const lat=Number(pair[1]),lon=Number(pair[2]);
      if(lat<-90||lat>90||lon<-180||lon>180) throw new Error('Coordinates are out of range.');
      return {lat,lon,name:`${lat},${lon}`,coordinate:true};
    }
    name=text.match(/\b(?:in|for|near|at|of)\s+(.+?)(?:\?|$)/i)?.[1];
    if (!name) name=text.match(/\b(?:aqi|air quality(?: index)?)\s*[:\-]\s*(.+?)(?:\?|$)/i)?.[1];
    if (!name && !/\b(?:quality|aqi|pollution|index)\b/i.test(text)) name=text;
    if (!name) throw new Error('A city or coordinates are required in the question.');
  }
  name=(name||'Berlin').replace(/\s+(?:right now|today|currently|now|at the moment|and (?:is|what).*)\b.*$/i,'').replace(/[?.!]+$/,'').trim();
  if (!name || name.length>160 || /[{}<>]/.test(name)) throw new Error('Provide a real city name or latitude and longitude.');
  return {name};
}

async function cached(key,ttl,ctx,load) {
  const pending=inflight(ctx);
  const hit=memory.get(key);
  if(hit && hit.until>Date.now()) return hit.value;
  if(pending.has(key)) return pending.get(key);
  const promise=(async()=>{
    const edge=globalThis.caches?.default;
    const cacheKey=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_v2/'+encodeURIComponent(key));
    if(edge) {
      try {
        const r=await edge.match(cacheKey);
        if(r) {const saved=await r.json(); if(saved.until>Date.now()){memory.set(key,saved);return saved.value;}}
      } catch {}
    }
    const value=await load(), saved={until:Date.now()+ttl*1000,value};
    if(memory.size>=128) memory.delete(memory.keys().next().value);
    memory.set(key,saved);
    if(edge && ctx?.waitUntil) ctx.waitUntil(edge.put(cacheKey,new Response(JSON.stringify(saved),{headers:{'Cache-Control':`public, max-age=${ttl}`}})).catch(()=>{}));
    return value;
  })();
  pending.set(key,promise);
  if(ctx?.waitUntil)ctx.waitUntil(promise.catch(()=>{}));
  try{return await promise;}finally{pending.delete(key);}
}
async function getJSON(url, timeout=12000) {
  const r=await fetch(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(timeout)});
  if(!r.ok) throw new Error(`Source HTTP ${r.status}`);
  return r.json();
}
// Keep successful source observations across a transient slow refresh. Cache
// retention is not observation freshness: estimate() still excludes every row
// older than 30 minutes. Refresh after four minutes without blocking an answer
// already backed by fresh observations; never renew the old fetched_at.
let sensorRetryAfter=0;
export async function sensorSnapshot(ctx, timeout=23500) {
  const pending=inflight(ctx);
  const key='24hour-mass-sensors-resilient-v3', ttl=1200;
  const edge=globalThis.caches?.default;
  const cacheKey=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_v3/'+key);
  let saved=memory.get(key);
  const usable=s=>s && s.until>Date.now() && Array.isArray(s.value?.rows)
    && Number.isFinite(Date.parse(s.value.fetched_at))
    && Date.parse(s.value.fetched_at)<=Date.now()
    && Date.now()-Date.parse(s.value.fetched_at)<ttl*1000;
  if(!usable(saved) && edge) {
    try {
      const response=await edge.match(cacheKey);
      if(response) {
        const candidate=await response.json();
        if(usable(candidate)){saved=candidate;memory.set(key,saved);}
      }
    } catch {}
  }
  const refresh=()=>{
    if(pending.has(key)) return pending.get(key);
    const promise=(async()=>{
      try {
        // A cold first request can lose its connection before any bytes arrive.
        // Retry once after backoff, sharing the original total time budget. Do
        // not retry rate limits, invalid JSON/data, or exhausted timeouts.
        const deadline=Date.now()+Math.max(1,timeout);
        let response;
        for(let attempt=0;attempt<2;attempt++) {
          try {
            response=await fetch(SOURCE,{headers:{'User-Agent':UA,Accept:'application/json'},
              signal:AbortSignal.timeout(Math.max(1,deadline-Date.now())),cf:{cacheTtl:240,cacheEverything:true}});
            if(response.ok) break;
            const error=new Error(`Source HTTP ${response.status}`);
            error.retryable=[502,503,504].includes(response.status)&&!response.headers.has('Retry-After');
            await response.body?.cancel();
            throw error;
          } catch(e) {
            const network=e instanceof TypeError||/network connection lost|connection reset|fetch failed|network error/i.test(String(e.message||e));
            if(attempt||!(e.retryable||network)||deadline-Date.now()<1800) throw e;
            await new Promise(resolve=>setTimeout(resolve,300));
          }
        }
        const rows=compactSensors(await response.json());
        const value={rows,fetched_at:new Date().toISOString()};
        const entry={until:Date.now()+ttl*1000,value};
        memory.set(key,entry);sensorRetryAfter=0;
        if(edge) {
          const write=edge.put(cacheKey,new Response(JSON.stringify(entry),{headers:{'Cache-Control':`public, max-age=${ttl}`}})).catch(()=>{});
          if(ctx?.waitUntil)ctx.waitUntil(write);else await write;
        }
        return value;
      } catch(e) {sensorRetryAfter=Date.now()+60000;throw e;}
    })();
    pending.set(key,promise);
    promise.finally(()=>pending.delete(key)).catch(()=>{});
    if(ctx?.waitUntil)ctx.waitUntil(promise.catch(()=>{}));
    return promise;
  };
  if(usable(saved)) {
    if(Date.now()-Date.parse(saved.value.fetched_at)>=240000 && Date.now()>=sensorRetryAfter) {
      if(ctx?.waitUntil)ctx.waitUntil(refresh().catch(()=>{}));
      else {try{return await refresh();}catch{}}
    }
    return saved.value;
  }
  return refresh();
}
export function geocodeFeature(data, name) {
  const normalized=normalize(name), first=normalize(name.split(',')[0]);
  const named=(data.features||[]).filter(f=>f.geometry?.type==='Point' && normalize(f.properties.name)===first);
  const cities=named.filter(f=>['city','town','village','municipality','hamlet'].includes(f.properties?.osm_value));
  // Tokyo is a metropolitan prefecture in OSM, not a single city entity.
  const choices=cities.length?cities:named.filter(f=>f.properties?.osm_value==='province');
  const specified=name.split(',').slice(1).map(normalize).filter(Boolean);
  const selected=choices.filter(f=>specified.every(s=>[f.properties.state,f.properties.country,f.properties.countrycode].filter(Boolean).some(v=>normalize(v)===s)));
  const candidates=specified.length?selected:choices;
  const f=candidates[0];
  if(!f) throw new Error(`Could not resolve ${name} to a city. Supply precise lat and lon.`);
  const [lon,lat]=f.geometry.coordinates;
  if(!finite(lat)||!finite(lon)||Math.abs(lat)>90||Math.abs(lon)>180) throw new Error('Invalid geocoder coordinates.');
  return {name:f.properties.name,lat,lon,country:f.properties.country,geocoding_source:'https://photon.komoot.io/api/?q='+encodeURIComponent(name)+'&limit=5&lang=en',geocoding_attribution:'© OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright',geocoding_query:normalized};
}
async function resolve(input,ctx) {
  if(input.coordinate) return input;
  // Stable geography from our fetched, attributed OSM snapshots. Exact query
  // keys only; arbitrary cities still use the public geocoder, never Berlin.
  const place=PLACES[normalize(input.name)];
  if(place) return {...place};
  return cached('place:'+normalize(input.name),1800,ctx,async()=>geocodeFeature(await getJSON('https://photon.komoot.io/api/?q='+encodeURIComponent(input.name)+'&limit=5&lang=en',6000),input.name));
}
export function compactSensors(data, now=Date.now()) {
  if(!Array.isArray(data)) throw new Error('Sensor source did not return an array.');
  const rows=new Map();
  for(const s of data) {
    const location=s.location, type=s.sensor?.sensor_type?.name;
    // PPD42NS's P1/P2 are particle counts, not µg/m³. Temperature/noise and indoor sensors are excluded.
    if(!TYPES.has(type?.toUpperCase())||!location||location.indoor===null||location.indoor===undefined||Number(location.indoor)!==0||!finite(location.latitude)||!finite(location.longitude)||Math.abs(Number(location.latitude))>90||Math.abs(Number(location.longitude))>180) continue;
    const timestamp=Date.parse(String(s.timestamp).replace(' ','T')+'Z');
    if(!Number.isFinite(timestamp)||now-timestamp>30*60000||timestamp-now>5*60000) continue;
    const values={};
    for(const v of s.sensordatavalues||[]) if(['P1','P2'].includes(v.value_type) && finite(v.value) && Number(v.value)>=0 && Number(v.value)<=2000) values[v.value_type]=Number(v.value);
    if(values.P1===undefined && values.P2===undefined) continue;
    if(values.P1!==undefined && values.P2!==undefined && values.P2>values.P1) continue;
    // A 24-hour all-zero pair has no evidence distinguishing clean air from an
    // inactive/unresponsive instrument. Conservatively withhold its AQI estimate.
    if(values.P1===0 && values.P2===0) continue;
    const id=s.sensor.id;
    if(!finite(id)) continue;
    const row={id:Number(id),lat:Number(location.latitude),lon:Number(location.longitude),timestamp:new Date(timestamp).toISOString(),pm25:values.P2??null,pm10:values.P1??null,type};
    if(!rows.has(id)||rows.get(id).timestamp<row.timestamp) rows.set(id,row);
  }
  return [...rows.values()];
}
export function estimate(rows,place,now=Date.now()) {
  const fresh=rows.filter(s=>now-Date.parse(s.timestamp)<=30*60000 && Date.parse(s.timestamp)-now<=5*60000);
  const nearby=fresh.map(s=>({...s,distance_km:distance(place.lat,place.lon,s.lat,s.lon)})).filter(s=>s.distance_km<=50).sort((a,b)=>a.distance_km-b.distance_km);
  const radius=[12,25,50].find(r=>nearby.filter(s=>s.distance_km<=r).length>=3);
  if(radius===undefined) return null;
  const selected=nearby.filter(s=>s.distance_km<=radius);
  const m25=median(selected.map(s=>s.pm25)), m10=median(selected.map(s=>s.pm10));
  const pm25=m25===null?null:Math.floor(m25*10+1e-9)/10, pm10=m10===null?null:Math.floor(m10+1e-9);
  const a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10');
  const aqi=Math.max(a25??-1,a10??-1);
  const dominant=aqi===a25?'PM2.5':'PM10';
  const concentration=dominant==='PM2.5'?pm25:pm10;
  const timestamps=selected.map(s=>s.timestamp).sort();
  return {aqi,category:category(aqi),dominant_pollutant:dominant,pm25_ug_m3:pm25,pm10_ug_m3:pm10,aqi_pm25:a25,aqi_pm10:a10,sensors_used:selected.length,
    pm25_sensor_count:selected.filter(s=>s.pm25!==null).length,pm10_sensor_count:selected.filter(s=>s.pm10!==null).length,radius_km:radius,
    nearest_sensor_km:Math.round(selected[0].distance_km*100)/100,observation_time:timestamps.at(-1),oldest_observation_time:timestamps[0],
    sensor_ids:selected.map(s=>s.id),aggregation:'Median of published rolling 24-hour sensor means; PM2.5 truncated to 0.1 µg/m³, PM10 to 1 µg/m³; maximum particulate sub-index',
    summary:`${aqi} US particulate AQI estimate (${category(aqi)}) in ${place.name}, driven by ${dominant} (${concentration} µg/m³). Based on published rolling 24-hour means from ${selected.length} outdoor Sensor.Community particulate sensors within ${radius} km, updated ${timestamps.at(-1)}. This is an unvalidated citizen-sensor estimate, not an official regulatory AQI or current EPA NowCast; ozone and other gaseous pollutants are not included.`};
}
export async function aqiRequest(request,ctx) {
  const started=Date.now();
  if(request.method==='OPTIONS') return new Response(null,{status:204,headers:{...JSON_HEADERS,'Access-Control-Allow-Methods':'GET, OPTIONS'}});
  if(request.method!=='GET') return response({error:'method_not_allowed'},405);
  let input,place;
  try{input=placeInput(request);place=await resolve(input,ctx);}catch(e){return response({intent:'AIR_QUALITY_INDEX_GENERAL',aqi:null,location:input?.name||null,error:'invalid_location_or_request',summary:e.message,confidence:0},400);}
  let snapshot;
  // These city identities have nearby paired scope-6 reports in our fetched
  // publisher audit. Actual recovery still checks current values and freshness.
  // Other places keep the existing budget; warm citizen data stays first choice.
  const recoveryCities=new Set(['Berlin','Munich','Hamburg','Leipzig','Dresden','Bremen','Frankfurt']);
  const auditedRecovery=place.country==='Germany'&&recoveryCities.has(place.name)||Object.values(PLACES).some(p=>p.country==='Germany'&&recoveryCities.has(p.name)&&distance(place.lat,place.lon,p.lat,p.lon)<1);
  // The captured cold primary request hit its 8-second timeout. Allow 12
  // seconds while retaining 11 seconds in the outer 23-second recovery budget.
   // Real, attributed Defra station geography proves that observed UK recovery
   // is nearby. Reserve time for its small, independent current-level table.
   // Warm Sensor.Community observations remain the first choice everywhere.
   const ukRecovery=Object.values(UK_STATIONS).some(s=>distance(place.lat,place.lon,s.lat,s.lon)<=25);
   const sourceBudget=auditedRecovery||ukRecovery?12000:23500;
  try{snapshot=await sensorSnapshot(ctx,Math.max(1,sourceBudget-(Date.now()-started)));}
  catch(e){return response({intent:'AIR_QUALITY_INDEX_GENERAL',location:place.name,lat:place.lat,lon:place.lon,aqi:null,category:'Unknown',status:'source_unavailable',summary:`AQI for ${place.name} is unavailable: the Sensor.Community 24-hour source could not be read (${e.message}). No substitute city or fabricated index is returned.`,confidence:0,source_url:SOURCE,as_of:new Date().toISOString()},503);}
  const answer=estimate(snapshot.rows,place);
  const base={intent:'AIR_QUALITY_INDEX_GENERAL',location:place.name,lat:place.lat,lon:place.lon,country:place.country??null,supported:true,
    averaging_period:'rolling 24 hours (source-published mean; sample completeness not provided)',source:'Sensor.Community rolling 24-hour particulate averages; EPA May 2026 AQI breakpoints',source_url:SOURCE,
    formula_url:'https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf',
    attribution:'Sensor.Community contributors; published contents DbCL 1.0 (ODbL compliance); https://github.com/opendata-stuttgart/sensors-software/issues/166#issuecomment-344259247',license:'DbCL-1.0 (ODbL-1.0 compliance)',
    geocoding_source:place.geocoding_source??null,geocoding_attribution:place.geocoding_attribution??null,geocoding_snapshot_at:place.geocoding_snapshot_at??null,
    source_fetched_at:snapshot.fetched_at,as_of:new Date().toISOString()};
  if(!answer) {
    const available=snapshot.rows.filter(s=>Date.now()-Date.parse(s.timestamp)<=30*60000 && Date.parse(s.timestamp)-Date.now()<=5*60000 && distance(place.lat,place.lon,s.lat,s.lon)<=50);
    const summary=`Air quality index unavailable for ${place.name} (${place.lat},${place.lon}): Sensor.Community has ${available.length} usable outdoor particulate sensors with fresh rolling 24-hour means within 50 km; this estimate requires at least three. No numeric AQI or category can be established from this coverage. This is not an official index or EPA NowCast.`;
    return response({intent:base.intent,location:place.name,aqi:null,category:'Unknown',summary,status:'no_coverage',sensors_used:0,available_sensors:available.length,minimum_sensors:3,confidence:0,...base});
  }
  // Put the actual answer before long provenance/diagnostic fields. Consumers
  // with bounded JSON/token windows must see the answer and its qualification.
  return response({intent:base.intent,location:place.name,aqi:answer.aqi,category:answer.category,dominant_pollutant:answer.dominant_pollutant,
    pm25_ug_m3:answer.pm25_ug_m3,pm10_ug_m3:answer.pm10_ug_m3,summary:answer.summary,status:'estimate',confidence:.75,
    ...base,...answer,readings:answer.summary});
}
