// NASA's published GEOS-CF forecast data, not generated answers or observations.
// Supplement missing observed coverage without claiming a measured/regulatory AQI.
import {subindex, category, distance} from './aqi.mjs';

export const DATASET = 'https://opendap.nccs.nasa.gov/dods/gmao/geos-cf/v2/fcst/aqc_tavg_1hr_glo_L1440x721_slv';
const HOUR=3600000, DAY=24*HOUR;
const memory=new Map(), pending=new Map();
const UA='MetricWire-AQI-GEOS/1.0 (+https://telegraph-metric.margyn.workers.dev/; NASA source context)';
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
export function metadata(text) {
  const time=text.match(/\btime\s*\{([^}]+)\}/)?.[1]||'';
  const first=time.match(/String grads_min "(\d\d):(\d\d)z(\d\d)([a-z]{3})(\d{4})"/);
  if(!first||!time.includes('String grads_step "60mn"')||!time.includes('String grads_size "120"')) throw new Error('GEOS-CF time contract changed');
  const [,hh,mm,dd,mon,yyyy]=first;
  if(hh!=='09'||mm!=='30'||!MONTHS.includes(mon)) throw new Error('GEOS-CF daily cycle contract changed');
  const start=Date.UTC(Number(yyyy),MONTHS.indexOf(mon),Number(dd),9,30);
  for(const [axis,minimum,maximum,size] of [['lat',-90,90,721],['lon',-180,179.75,1440]]) {
    const body=text.match(new RegExp('\\b'+axis+'\\s*\\{([^}]+)\\}'))?.[1]||'';
    for(const fragment of [`String grads_size "${size}"`, `Float32 resolution 0.25`, `Float64 minimum ${minimum.toFixed(11)}`, `Float64 maximum ${maximum.toFixed(11)}`]) {
      if(!body.includes(fragment)) throw new Error('GEOS-CF spatial contract changed');
    }
  }
  for(const name of ['pm25_rh35','pm10_rh35']) {
    const body=text.match(new RegExp('\\b'+name+'\\s*\\{([^}]+)\\}'))?.[1]||'';
    if(!body.includes('(ug m-3)')||!body.includes('_FillValue 1.0E15')) throw new Error('GEOS-CF mass units contract changed');
  }
  return {start};
}
export function selection(meta,lat,lon,now=Date.now()) {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180) throw new Error('Invalid model location');
  const endTime=Math.floor(now/HOUR)*HOUR-HOUR/2;
  let start=meta.start;
  if(endTime-start<23*HOUR) start-=DAY;
  let end=(endTime-start)/HOUR, begin=end-23;
  // Published time[0] was captured five hours out of sequence. Never invent a
  // replacement. At the one daily window including index0, read the same UTC
  // hours from the prior dated cycle (indices24..47), and disclose that cycle.
  if(begin===0){start-=DAY;end+=24;begin+=24;}
  if(!Number.isInteger(end)||begin<1||end>47||start>now) throw new Error('No recent complete GEOS-CF forecast window');
  const d=new Date(start), date=d.toISOString().slice(0,10).replaceAll('-','');
  const dataset=DATASET+'/aqc_tavg_1hr_glo_L1440x721_slv.'+date+'_09z';
  const yi=Math.min(720,Math.max(0,Math.round((lat+90)*4)));
  const xi=((Math.round((lon+180)*4)%1440)+1440)%1440;
  const gridLat=-90+yi/4,gridLon=-180+xi/4;
  const slice=`[${begin}:1:${end}][0][${yi}][${xi}]`;
  return {dataset,start,endTime,begin,end,yi,xi,gridLat,gridLon,
    url:dataset+'.ascii?pm25_rh35'+slice+',pm10_rh35'+slice,
    clock_url:dataset+'.ascii?time[1:1:119]'};
}
export function clockAxis(text) {
  const match=text.match(/^\s*time, \[119\]\s*\n([\d.eE+,\-\s]+)\s*$/);
  if(!match)throw new Error('GEOS-CF separate clock shape invalid');
  const values=match[1].trim().split(',').map(Number);
  if(values.length!==119||values.some((v,i)=>!Number.isFinite(v)||Math.abs(v-values[0]-i/24)>1e-8))throw new Error('GEOS-CF separate clock invalid');
  return {begin:1,values};
}
export function parsePoint(text,selected,clock=null) {
  if(/^\s*Error\s*\{/.test(text)) throw new Error('GEOS-CF subset unavailable');
  const series={};
  for(const variable of ['pm25_rh35','pm10_rh35']) {
    const match=text.match(new RegExp('(?:^|\\n)'+variable+', \\[24\\]\\[1\\]\\[1\\]\\[1\\]\\s*\\n([\\s\\S]*?)(?=\\ntime, \\[24\\])'));
    if(!match) throw new Error('GEOS-CF subset shape changed');
    const rows=[...match[1].matchAll(/^\[(\d+)\]\[0\]\[0\],\s*([-+\d.eE]+)\s*$/gm)];
    if(rows.length!==24||rows.some((r,i)=>Number(r[1])!==i)) throw new Error('GEOS-CF incomplete particulate window');
    const values=rows.map(r=>Number(r[2]));
    if(values.some(v=>!Number.isFinite(v)||v<0||v>2000)) throw new Error('GEOS-CF invalid/missing concentration');
    series[variable]=values;
  }
  if(series.pm25_rh35.some((v,i)=>v>series.pm10_rh35[i])) throw new Error('GEOS-CF particulate mass ordering invalid');
  const times=[...text.matchAll(/(?:^|\n)time, \[(24|120)\]\s*\n([^\n]+)/g)].map(m=>({count:Number(m[1]),values:m[2].split(',').map(Number)}));
  const maps=times.filter(x=>x.count===24);
  if(clock){
    if(clock.begin!==1||clock.values?.length!==119||clock.values.some((v,i)=>!Number.isFinite(v)||Math.abs(v-clock.values[0]-i/24)>1e-8))throw new Error('GEOS-CF separate clock invalid');
    if(selected.begin<1||selected.end>119||maps.length!==2||maps.some(m=>m.values.length!==24||m.values.some((v,i)=>!Number.isFinite(v)||Math.abs(v-clock.values[selected.begin+i-1])>1e-8)))throw new Error('GEOS-CF subset time mismatch');
  }else{
    const origin=times.find(x=>x.count===120);
    if(!origin||origin.values.length!==120||origin.values.some((v,i)=>!Number.isFinite(v)||Math.abs(v-origin.values[0]-i/24)>1e-8)) throw new Error('GEOS-CF origin/time axis invalid');
    if(maps.length!==2||maps.some(m=>m.values.length!==24||m.values.some((v,i)=>Math.abs(v-origin.values[0]-(selected.begin+i)/24)>1e-8))) throw new Error('GEOS-CF subset time mismatch');
  }
  const lat=[...text.matchAll(/(?:^|\n)lat, \[1\]\s*\n([^\n]+)/g)].map(m=>Number(m[1]));
  const lon=[...text.matchAll(/(?:^|\n)lon, \[1\]\s*\n([^\n]+)/g)].map(m=>Number(m[1]));
  const lev=[...text.matchAll(/(?:^|\n)lev, \[1\]\s*\n([^\n]+)/g)].map(m=>Number(m[1]));
  if(lat.length!==2||lon.length!==2||lev.length!==2||lat.some(v=>v!==selected.gridLat)||lon.some(v=>v!==selected.gridLon)||lev.some(v=>v!==72)) throw new Error('GEOS-CF returned wrong grid point/level');
  const mean=a=>a.reduce((a,b)=>a+b,0)/24;
  const pm25=Math.floor(mean(series.pm25_rh35)*10+1e-9)/10,pm10=Math.floor(mean(series.pm10_rh35)+1e-9);
  const a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10'),aqi=Math.max(a25,a10);
  return {aqi,category:category(aqi),dominant_pollutant:a25>=a10?'PM2.5':'PM10',pm25_ug_m3:pm25,pm10_ug_m3:pm10,
    aqi_pm25:a25,aqi_pm10:a10,hourly_pm25_ug_m3:series.pm25_rh35,hourly_pm10_ug_m3:series.pm10_rh35};
}
async function cached(key,ttl,ctx,load) {
  if(memory.get(key)?.until>Date.now()) return memory.get(key).value;
  if(pending.has(key)) return pending.get(key);
  const p=(async()=>{
    const edge=globalThis.caches?.default,request=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_geos_context_v1/'+encodeURIComponent(key));
    try {const hit=await edge?.match(request);if(hit){const entry=await hit.json();if(entry.until>Date.now()){memory.set(key,entry);return entry.value;}}} catch {}
    const value=await load(),entry={until:Date.now()+ttl*1000,value};
    if(memory.size>=128) memory.delete(memory.keys().next().value);
    memory.set(key,entry);
    if(edge&&ctx?.waitUntil) ctx.waitUntil(edge.put(request,new Response(JSON.stringify(entry),{headers:{'Cache-Control':`public, max-age=${ttl}`}})).catch(()=>{}));
    return value;
  })();
  pending.set(key,p);try{return await p;}finally{pending.delete(key);}
}
async function getText(url,deadline) {
  for(let attempt=0;attempt<2;attempt++) {
    const remaining=deadline-Date.now();if(remaining<250) throw new Error('GEOS-CF context deadline exceeded');
    try {
      const r=await fetch(url,{headers:{'User-Agent':UA,Accept:'text/plain'},signal:AbortSignal.timeout(Math.min(6000,remaining))});
      if(!r.ok){const e=new Error(`GEOS-CF source HTTP ${r.status}`);if(r.status!==429&&r.status<500)e.noRetry=true;throw e;}
      const text=await r.text();if(text.length>100000){const e=new Error('GEOS-CF oversized subset');e.noRetry=true;throw e;}return text;
    }catch(e){if(attempt===1||e.noRetry)throw e;await new Promise(resolve=>setTimeout(resolve,250));}
  }
}
export async function supplement(observed,ctx,now=Date.now(),deadline=Date.now()+12000) {
  const meta=await cached('latest-metadata',900,ctx,async()=>metadata(await getText(DATASET+'.latest.das',deadline)));
  const selected=selection(meta,observed.lat,observed.lon,now);
  const clock=await cached(selected.clock_url,300,ctx,async()=>clockAxis(await getText(selected.clock_url,deadline)));
  const values=await cached(selected.url,300,ctx,async()=>({...parsePoint(await getText(selected.url,deadline),selected,clock),fetched_at:new Date().toISOString()}));
  const model={source_kind:'published_scientific_forecast',source:'NASA GMAO GEOS-CF v2 forecast; research product',
    source_url:selected.url,dataset_url:selected.dataset,clock_source_url:selected.clock_url,clock_verification:'Both 24-hour subset axes equal independently fetched source indices1..119; no replacement of corrupted time[0]',model_reference_time:new Date(selected.start-HOUR/2).toISOString(),
    averaging_period:'Arithmetic mean of 24 completed-hour GEOS-CF forecast mass concentrations at RH 35%; not observed measurements',
    window_start:new Date(selected.endTime-23*HOUR-HOUR/2).toISOString(),window_end:new Date(selected.endTime+HOUR/2).toISOString(),
    grid_lat:selected.gridLat,grid_lon:selected.gridLon,grid_resolution_degrees:.25,grid_distance_km:Math.round(distance(observed.lat,observed.lon,selected.gridLat,selected.gridLon)*100)/100,
    formula_url:observed.formula_url,license:'NASA open data; freely available without restriction on use, including private industry',
    license_url:'https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-information-guidance',
    attribution:'NASA Global Modeling and Assimilation Office (GMAO), GEOS-CF v2; https://gmao.gsfc.nasa.gov/gmao-products/geos-cf/citing-geos-cf-data_geos-cf/',
    research_limit:'Not suitable for assessing regulatory compliance. Derived particulate-only model index, not an official measured AQI or EPA NowCast; gaseous pollutants are excluded.',...values};
  const summary=`Observed AQI is unavailable for ${observed.location}: only ${observed.available_sensors} usable outdoor particulate sensors within 50 km (three required). As separate model context, NASA GEOS-CF v2 gives a derived US particulate AQI of ${values.aqi} (${values.category}), driven by ${values.dominant_pollutant}, from a 24-hour mean of published forecast concentrations: PM2.5 ${values.pm25_ug_m3} µg/m³ and PM10 ${values.pm10_ug_m3} µg/m³, ending ${model.window_end}. The nearest 0.25° grid point is ${model.grid_distance_km} km away; model cycle ${model.model_reference_time}. This is a research model estimate, not a measured/regulatory AQI or EPA NowCast; gases are excluded. The observed aqi field remains null.`;
  return {...observed,summary,readings:summary,observation_summary:observed.summary,model_context_status:'available',modeled_particulate_aqi:values.aqi,model};
}
