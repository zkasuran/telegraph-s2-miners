// UBA v4 successor: source-native context, never substituted for the US PM estimate.
// v3 is in a deliberate 5% HTTP-410 brownout. v4 includes SO2 and CET/CEST dates.
import {distance} from './aqi.mjs';

export const SOURCES={
  airquality:'https://luftdaten.umweltbundesamt.de/api/air-data/v4/airquality/json',
  stations:'https://luftdaten.umweltbundesamt.de/api/air-data/v4/stations/json?lang=en',
  components:'https://luftdaten.umweltbundesamt.de/api/air-data/v4/components/json?lang=en&index=id'
};
export const TERMS='https://luftdaten.umweltbundesamt.de/en/disclaimer-privacy-policy-and-copyright';
const UA='MetricWire-AQI-UBA/2.0 (+https://telegraph-metric.margyn.workers.dev/; attributed hourly station context)';
const HOUR=3600000,MAX_AGE=3*HOUR,RADIUS=25;
const fields={1:'PM10',3:'O3',4:'SO2',5:'NO2',9:'PM2.5'};
const required=['PM10','O3','NO2','PM2.5'];
const memory=new Map(),requestPending=new WeakMap();
function inflight(ctx){
  if(!ctx||typeof ctx!=='object')return new Map();
  if(!requestPending.has(ctx))requestPending.set(ctx,new Map());
  return requestPending.get(ctx);
}
const number=v=>typeof v==='number'&&Number.isFinite(v);
const ordinal=v=>Number.isInteger(v)&&v>=0&&v<=4;
const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function wallTime(ms){
  const p=Object.fromEntries(formatter.formatToParts(ms).map(x=>[x.type,x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
export function localTime(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value))throw new Error('UBA date format changed');
  // The publisher labels an hour ending at midnight as date D, 24:00:00.
  // Normalize only that exact end-of-day notation, retaining the raw source
  // label in reports. Never accept 24:01 or normalize an invalid calendar date.
  if(value.slice(11,13)==='24'){
    if(value.slice(13)!==':00:00')throw new Error('UBA end-of-day time invalid');
    const midnight=Date.parse(value.slice(0,10)+'T00:00:00Z');
    if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==value.slice(0,10))throw new Error('UBA calendar date invalid');
    value=new Date(midnight+24*HOUR).toISOString().slice(0,10)+' 00:00:00';
  }
  const nominal=Date.parse(value.replace(' ','T')+'Z');
  const choices=[nominal-HOUR,nominal-2*HOUR].filter(ms=>Number.isFinite(ms)&&wallTime(ms)===value);
  // A repeated autumn wall hour has no offset in the source columns. Do not guess.
  if(choices.length!==1)throw new Error('UBA local time invalid or ambiguous');
  return choices[0];
}
function hourParam(ms){
  const wall=wallTime(ms),hour=Number(wall.slice(11,13));
  if(hour)return {date:wall.slice(0,10),hour};
  return {date:new Date(Date.parse(wall.slice(0,10)+'T00:00:00Z')-24*HOUR).toISOString().slice(0,10),hour:24};
}
export function reportURL(now=Date.now()){
  const end=Math.floor(now/HOUR)*HOUR,from=hourParam(end-3*HOUR),to=hourParam(end);
  const q=new URLSearchParams({date_from:from.date,time_from:String(from.hour),date_to:to.date,time_to:String(to.hour),lang:'en',index:'id'});
  return SOURCES.airquality+'?'+q;
}
export function eligible(body,request){
  if(!number(body.lat)||!number(body.lon)||body.lat<47||body.lat>55.2||body.lon<5.5||body.lon>15.5)return false;
  const q=new URL(request.url).searchParams,text=q.get('question')||q.get('query')||q.get('q')||'';
  return body.country==='Germany'||/\b(?:UBA|Umweltbundesamt|Luftqualitätsindex|German\s+(?:air\s+quality|index))\b/i.test(text);
}
export function componentContract(data){
  if(!Array.isArray(data?.indices)||data.indices[0]!=='component id'||data.indices[3]!=='component unit')throw new Error('UBA component metadata contract changed');
  for(const [id,code]of Object.entries(fields)){
    const row=data[id];
    if(!Array.isArray(row)||String(row[0])!==id||row[1]!==code.replace('PM2.5','PM2')||!['µg/m³','µg/m3','µg/m^3'].includes(row[3]))throw new Error('UBA component identity or mass unit changed: '+id);
  }
  return true;
}
export function stationContract(data){
  const expected=['station id','station code','station name','station city','station synonym','station active from','station active to','station longitude','station latitude'];
  if(!data?.data||!Array.isArray(data.indices)||expected.some((v,i)=>data.indices[i]!==v))throw new Error('UBA station metadata contract changed');
  return data.data;
}
export function reports(data,stations,now=Date.now()){
  let idIndex=data?.request?.index==='id';
  // Captured 2026-11-14: both documented index views echo "code" while
  // returning the same 416 numeric station IDs. Accept that specific echo
  // defect only for a declared index=id URI and fully verified station keys.
  if(!idIndex&&data?.request?.index==='code'&&typeof data.meta?.uri==='string'){
    try{
      const uri=new URL(data.meta.uri,SOURCES.airquality),keys=Object.keys(data.data||{});
      idIndex=uri.origin===new URL(SOURCES.airquality).origin&&uri.pathname==='/api/air-data/v4/airquality/json'&&uri.searchParams.get('index')==='id'&&keys.length>0&&keys.every(id=>/^\d+$/.test(id)&&Array.isArray(stations[id])&&String(stations[id][0])===id);
    }catch{}
  }
  if(data?.request?.recent!==false||!idIndex||!data.data||data.indices?.data?.['station id']?.['date start (CET)']?.[0]!=='date end (CET)'||!data.meta?.source?.includes('CET or CEST'))throw new Error('UBA v4 report contract changed');
  const result=[];
  for(const [id,periods]of Object.entries(data.data)){
    const s=stations[id];
    if(!Array.isArray(s)||String(s[0])!==id||!/^DE[A-Z]{2}\d{3}$/.test(s[1]||'')||!s[2])continue;
    const lat=Number(s[8]),lon=Number(s[7]);
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat<47||lat>55.2||lon<5.5||lon>15.5)continue;
    const candidates=[];
    for(const [start,row]of Object.entries(periods||{})){
      try{
        if(!Array.isArray(row)||row.length<7||row.length>8||![0,1].includes(row[2])||!ordinal(row[1]))continue;
        const begin=localTime(start),end=localTime(row[0]);
        if(end-begin!==HOUR||end>now||now-end>MAX_AGE)continue;
        if(s[5]&&s[5]>start.slice(0,10)||s[6]&&s[6]<start.slice(0,10))continue;
        const pollutants={},indices={};let valid=true;
        for(const c of row.slice(3)){
          if(!Array.isArray(c)||c.length!==4||!fields[c[0]]||!number(c[1])||c[1]<0||c[1]>2000||!ordinal(c[2])||pollutants[fields[c[0]]]){valid=false;break;}
          const name=fields[c[0]];
          pollutants[name]={value:c[1],unit:'µg/m³',averaging_period:['O3','NO2','SO2'].includes(name)?'1 hour':'Not encoded in the UBA index endpoint; do not infer a 1-hour PM mean',source_component_id:c[0]};
          indices[name]=c[2];
        }
        if(!valid||required.some(k=>!pollutants[k])||row[1]!==Math.max(...Object.values(indices)))continue;
        candidates.push({station_id:id,station_code:s[1],station_name:s[2],station_city:s[3]||null,lat,lon,
          network:s[13]||null,station_setting:s[14]||null,station_type:s[16]||null,native_index:row[1],pollutants,pollutant_indices:indices,
          observation_start_local:start,observation_end_local:row[0],source_timezone:'Europe/Berlin (CET or CEST at measurement time, API-declared)',
          observation_time:new Date(end).toISOString(),period_start:new Date(begin).toISOString(),data_incomplete:row[2]===1,required_fields_present:true,provisional:true});
      }catch{}
    }
    candidates.sort((a,b)=>b.observation_time.localeCompare(a.observation_time));
    if(candidates.length)result.push(candidates[0]);
  }
  if(!result.length)throw new Error('No fresh UBA hourly reports with all four required pollutants');
  return result;
}
export function attach(body,stationReports,fetchedAt,now=Date.now(),sourceURL=reportURL(now)){
  const options=stationReports.filter(s=>now-Date.parse(s.observation_time)<=MAX_AGE&&Date.parse(s.observation_time)<=now)
    .map(s=>({...s,distance_km:distance(body.lat,body.lon,s.lat,s.lon)})).filter(s=>s.distance_km<=RADIUS)
    .sort((a,b)=>a.distance_km-b.distance_km||a.station_id.localeCompare(b.station_id));
  if(!options.length)return {...body,uba_context_status:'no_nearby_complete_report'};
  const selected=options[0];
  const report={name:'German Umweltbundesamt v4 air-data API station index (source-reported)',scale:'API ordinal 0–4, not US AQI or European AQI; v4 source-native pollutant thresholds',
    source_kind:'api',source:sourceURL,source_url:sourceURL,metadata_urls:[SOURCES.stations,SOURCES.components],
    source_fetched_at:fetchedAt,license:'UBA open-data reuse terms, §12a EGovG data; commercial reuse permitted with attribution',license_url:TERMS,
    attribution:'Source: Umweltbundesamt and the named German state monitoring network. Source-reported values unchanged; station selection and formatting by MetricWire; no UBA endorsement.',
    scope:'Nearest German station report within 25 km with PM2.5, PM10, O3 and NO2; SO2 included when reported. Publisher completeness flag retained. Not a measurement at the requested point or a citywide index',...selected,distance_km:Math.round(selected.distance_km*100)/100};
  const p=report.pollutants,so2=p.SO2?`, SO2 ${p.SO2.value}`:'';
  const completeness=report.data_incomplete?' The publisher flags this report as incomplete; the four required pollutants are present, but it is not a complete all-pollutant index.':'';
  const sentence=` Separately, Umweltbundesamt station ${report.station_code} (${report.station_name}; ${report.distance_km} km away) reports native v4 API index ${report.native_index} (ordinal 0–4) at ${report.observation_time}: 1-hour O3 ${p.O3.value}, NO2 ${p.NO2.value}${so2}; source-reported PM2.5 ${p['PM2.5'].value} and PM10 ${p.PM10.value}, all µg/m³. The API does not encode the PM averaging window.${completeness} This provisional station report is not US AQI, a citywide index or a point measurement. Source: ${sourceURL}.`;
  const summary=body.summary+sentence;
  return {...body,summary,readings:summary,particulate_summary:body.summary,uba_context_status:'available',uba_station_report:report};
}
async function cached(url,ttl,ctx,deadline){
  const pending=inflight(ctx);
  if(memory.get(url)?.until>Date.now())return memory.get(url).value;
  if(pending.has(url))return pending.get(url);
  const p=(async()=>{
    const edge=globalThis.caches?.default,key=new Request('https://telegraph-metric.margyn.workers.dev/__aqi_uba_v4/'+encodeURIComponent(url));
    try{const r=await edge?.match(key);if(r){const hit=await r.json();if(hit.until>Date.now()){memory.set(url,hit);return hit.value;}}}catch{}
    const remaining=deadline-Date.now();if(remaining<150)throw new Error('UBA context deadline exceeded');
    const r=await fetch(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(Math.min(6500,remaining))});
    if(!r.ok)throw new Error('UBA source HTTP '+r.status);
    const value={data:await r.json(),fetched_at:new Date().toISOString(),source_url:url},entry={until:Date.now()+ttl*1000,value};
    if(url===SOURCES.components)componentContract(value.data);
    else if(url===SOURCES.stations)stationContract(value.data);
    else reports(value.data,stationContract(memory.get(SOURCES.stations).value.data));
    if(memory.size>=128)memory.delete(memory.keys().next().value);
    memory.set(url,entry);
    if(edge&&ctx?.waitUntil)ctx.waitUntil(edge.put(key,new Response(JSON.stringify(entry),{headers:{'Cache-Control':`public, max-age=${ttl}`}})).catch(()=>{}));
    return value;
  })();
  pending.set(url,p);if(ctx?.waitUntil)ctx.waitUntil(p.catch(()=>{}));
  try{return await p;}finally{pending.delete(url);}
}
export async function supplementUBA(body,request,ctx,deadline){
  if(!eligible(body,request))return body;
  const components=await cached(SOURCES.components,1800,ctx,deadline);componentContract(components.data);
  const stations=await cached(SOURCES.stations,1800,ctx,deadline);
  const source=await cached(reportURL(),120,ctx,deadline);
  return attach(body,reports(source.data,stationContract(stations.data)),source.fetched_at,Date.now(),source.source_url);
}
// Reuse the same verified sources and bounded caches for explicit native
// station requests; this does not convert the UBA ordinal into a US AQI.
export async function snapshotUBA(ctx,deadline=Date.now()+12000){
  const components=await cached(SOURCES.components,1800,ctx,deadline);componentContract(components.data);
  const stations=await cached(SOURCES.stations,1800,ctx,deadline);
  const source=await cached(reportURL(),120,ctx,deadline);
  return {reports:reports(source.data,stationContract(stations.data)),stations:stationContract(stations.data),
    source_url:source.source_url,fetched_at:source.fetched_at};
}
