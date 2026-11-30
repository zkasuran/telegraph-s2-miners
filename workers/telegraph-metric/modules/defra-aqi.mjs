// Real UK-AIR publication only. Source-native DAQI is never labelled US AQI.
// Crown copyright Defra / Devolved Governments, Open Government Licence v2.0.
import {STATIONS} from './defra-sites.mjs';
import {distance,subindex,category} from './aqi.mjs';
import {explicitCoordinates} from './coordinate-syntax.mjs';
export const SOURCE='https://uk-air.defra.gov.uk/latest/currentlevels';
export const TERMS='https://uk-air.defra.gov.uk/about-these-pages';
export const LICENCE='https://www.nationalarchives.gov.uk/doc/open-government-licence/version/2/';
export const METHOD='https://uk-air.defra.gov.uk/air-pollution/daqi?view=more-info';
const UA='MetricWire-DAQI/1.0 (+https://telegraph-metric.margyn.workers.dev/; zkasuran; attributed observed data)';
const HOUR=3600000,MAX_AGE=3*HOUR;
const fields=['O3','NO2','SO2','PM2.5','PM10'];
const periods=['running 8-hour mean','hourly mean','maximum 15-minute mean','running 24-hour mean','running 24-hour mean'];
const devices={1:'PM10 BAM 1020 heated',2:'PM10 FIDAS',3:'PM10 SEQ 47/50'};
export const band=n=>n<=3?'Low':n<=6?'Moderate':n<=9?'High':'Very High';
const key=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&').replace(/&#0*39;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&micro;/g,'µ').replace(/\s+/g,' ').trim();
const ukWall=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// This HTML does not encode an offset. Do not guess one during BST: both the
// GMT and UK-local interpretations must be fresh, and an ISO time is returned
// only when they agree. Repeated/invalid local hours are rejected.
export function clock(text,now=Date.now()) {
  const m=text.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);
  if(!m)return null;
  // Defra publishes date D / 24:00 for the hour ending at midnight. Interpret
  // it as D+1 / 00:00, not as a stale/invalid measurement. Source labels remain
  // verbatim, and both GMT/UK-local interpretations still pass freshness checks.
  let date=`${m[3]}-${m[2]}-${m[1]}`,hour=m[4];
  if(hour==='24'){
    if(m[5]!=='00')return null;
    const midnight=Date.parse(date+'T00:00:00.000Z');
    if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==date)return null;
    date=new Date(midnight+24*HOUR).toISOString().slice(0,10);hour='00';
  }
  const iso=`${date}T${hour}:${m[5]}:00.000Z`,gmt=Date.parse(iso);
  if(!Number.isFinite(gmt)||new Date(gmt).toISOString()!==iso)return null;
  const localLabel=`${date.slice(8,10)}/${date.slice(5,7)}/${date.slice(0,4)} ${hour}:${m[5]}`;
  const locals=[gmt,gmt-HOUR].filter(t=>ukWall.format(t).replace(',','')===localLabel);
  if(locals.length!==1)return null;
  const candidates=[...new Set([gmt,...locals])];
  if(candidates.some(t=>t>now||now-t>MAX_AGE))return null;
  return {observation_time:candidates.length===1?iso:null,observation_time_source:text,
    source_timezone:'Not encoded by the HTML; GMT and Europe/London interpretations both checked for freshness',
    timestamp_candidates:candidates.map(t=>new Date(t).toISOString())};
}
export function parseLevels(html,now=Date.now()) {
  const tables=[...html.matchAll(/<table\b[^>]*class="current_levels_table"[^>]*>([\s\S]*?)<\/table>/g)];
  if(!tables.length)throw new Error('Defra current-level table contract changed');
  const rows=[],seen=new Set();
  for(const [,table] of tables) {
    const head=clean(table.match(/<thead>([\s\S]*?)<\/thead>/)?.[1]||'');
    if(!/Running 8 Hour mean Ozone/.test(head)||!/Hourly mean Nitrogen dioxide/.test(head)||!/Max 15 min mean Sulphur dioxide/.test(head)||!/Running 24 Hour mean PM 2.5/.test(head)||!/Running 24 Hour mean PM 10/.test(head)||!/Last updated/.test(head)||(head.match(/µgm -3/g)||[]).length!==5)throw new Error('Defra pollutant order, unit or averaging period changed');
    const body=table.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1];
    if(!body)throw new Error('Defra station table body missing');
    for(const [,row] of body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
      const cells=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]);
      const named=cells[0]?.match(/href="\.\.\/networks\/site-info\?site_id=([A-Z0-9]+)">([^<]+)<\/a>/);
      if(cells.length!==7||!named)throw new Error('Defra station row shape changed');
      const id=named[1];if(seen.has(id))throw new Error('Defra duplicate station identity');seen.add(id);
      const station=STATIONS[id];
      // New stations can be served after their actual geography is fetched; no
      // coordinates, location substitution or air-quality values are guessed.
      if(!station||key(clean(named[2]))!==key(station.name))continue;
      const time=clock(clean(cells[6]),now);if(!time)continue;
      const pollutants={},missing_pollutants={};
      for(let i=0;i<fields.length;i++) {
        const cell=clean(cells[i+1]),name=fields[i];
        if(cell==='n/m'||cell==='n/a') {missing_pollutants[name]=cell==='n/m'?'not measured at this site':'no data recorded for this period';continue;}
        const value=cell.match(/^(\d+(?:\.\d+)?)\s+\((\d+)\s+(Low|Moderate|High|Very High)\)(?:\s+\*([123]))?$/);
        const style=cells[i+1].match(/class="bg_(low|moderate|high|very_high)(\d+) bold"/);
        if(!value||!style)throw new Error('Defra pollutant cell contract changed');
        const concentration=Number(value[1]),index=Number(value[2]);
        if(concentration>2000||!Number.isInteger(index)||index<1||index>10||band(index)!==value[3]||Number(style[2])!==index||style[1].replace('_',' ').toLowerCase()!==value[3].toLowerCase())throw new Error('Defra invalid concentration/index/band');
        if(value[4]&&name!=='PM10')throw new Error('Defra unexpected instrument annotation');
        pollutants[name]={value:concentration,unit:'µg/m³',averaging_period:periods[i],source_reported_daqi_subindex:index,source_reported_band:value[3],publication_precision:'Rounded concentration as displayed by Defra',instrument_note:value[4]?devices[value[4]]:null};
      }
      const indices=Object.values(pollutants).map(p=>p.source_reported_daqi_subindex);
      if(!indices.length)continue;
      const daqi=Math.max(...indices);
      rows.push({...station,...time,pollutants,missing_pollutants,daqi,band:band(daqi),
        index_method:'Maximum of the source-reported available pollutant DAQI subindices; not a concentration-based recalculation',
        complete_five_pollutant_report:indices.length===5,provisional:true});
    }
  }
  if(!rows.length)throw new Error('No fresh source-backed Defra station reports');
  return rows;
}

let memory=null,pending=null;
export async function snapshot(ctx,deadline=Date.now()+5000) {
  const usable=s=>s&&s.until>Date.now()&&Array.isArray(s.value?.rows)&&Date.parse(s.value.fetched_at)<=Date.now();
  // Parsed rows from v1 omitted every 24:00 report. Do not inherit that cache.
  const edge=globalThis.caches?.default,cacheKey=new Request('https://telegraph-metric.margyn.workers.dev/__defra_current_v2');
  if(usable(memory))return memory.value;
  if(pending)return pending;
  const promise=(async()=>{
      if(edge)try{const r=await edge.match(cacheKey);if(r){const hit=await r.json();if(usable(hit)){memory=hit;return hit.value;}}}catch{}
      const remaining=deadline-Date.now();if(remaining<150)throw new Error('Defra source deadline exceeded');
      const r=await fetch(SOURCE,{headers:{'User-Agent':UA,Accept:'text/html'},signal:AbortSignal.timeout(Math.min(5000,remaining))});
      if(!r.ok)throw new Error('Defra source HTTP '+r.status);
      const value={rows:parseLevels(await r.text()),fetched_at:new Date().toISOString(),source_url:SOURCE};
      memory={until:Date.now()+120000,value};
      if(edge&&ctx?.waitUntil)ctx.waitUntil(edge.put(cacheKey,new Response(JSON.stringify(memory),{headers:{'Cache-Control':'public, max-age=120'}})).catch(()=>{}));
      return value;
  })();
  pending=promise;
  try{return await promise;}finally{if(pending===promise)pending=null;}
}
export function nearby(lat,lon) {return Object.values(STATIONS).some(s=>distance(lat,lon,s.lat,s.lon)<=25);}
export function fresh(rows,now=Date.now()) {return rows.filter(r=>clock(r.observation_time_source,now));}
const nativeTerm=/\b(?:UK\s+(?:DAQI|AQI|(?:daily\s+)?air\s+quality\s+index)|DAQI|daily\s+air\s+quality\s+index)\b/i;
export function nativeInput(request) {
  const u=new URL(request.url),q=u.searchParams;
  if(request.method!=='GET'||u.pathname.replace(/\/+$/,'')!=='/aqi')return null;
  const text=q.get('question')||q.get('query')||q.get('q')||q.get('city')||'';
  if(!nativeTerm.test(text))return null;
  if(['question','query','q'].some(k=>q.get(k)&&q.get(k).trim()!==text.trim()))return null;
  if(q.has('latitude')||q.has('longitude'))return null;
  const all=[text,...['city','location','place'].map(k=>q.get(k)||'')].join(' ');
  if(['date','time','year'].some(k=>q.has(k))||/\b(?:yesterday|tomorrow|forecast|historical|last|previous|ago|was|were|20\d{2}|nowcast|EPA|US\s+(?:AQI|air quality)|European|PSI|India|point\s+(?:measurement|observation))\b/i.test(all))return null;
  const term=text.match(nativeTerm),prefix=text.slice(0,term.index).trim(),tail=text.slice(term.index+term[0].length).trim();
  if(!/^(?:(?:what\s+is|report|show|give)\s+)?(?:(?:the|current|latest|official|native|regulatory)\s*)*$/i.test(prefix))return null;
  const name=tail.replace(/^(?:at|in|for|of)\s+/i,'').replace(/[?.!]+$/,'').trim();
  let point=explicitCoordinates(name,true);
  if(q.has('lat')||q.has('lon')) {
    const lat=Number(q.get('lat')),lon=Number(q.get('lon'));
    if(!q.get('lat')?.trim()||!q.get('lon')?.trim()||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
    if(!point||point.lat!==lat||point.lon!==lon)return null;
  }
  for(const field of ['city','location','place']) {
    const value=q.get(field);if(value&&value!==text&&key(value)!==key(name))return null;
  }
  if(point)return nearby(point.lat,point.lon)?{point,name}:null;
  const literal=key(name),exact=Object.values(STATIONS).filter(s=>key(s.name)===literal||key(s.id)===literal);
  if(exact.length===1)return {ids:[exact[0].id],name:exact[0].name};
  // A city-name group is explicitly a set of source-named stations, never an
  // invented citywide DAQI or a claimed administrative-boundary selection.
  const group=Object.values(STATIONS).filter(s=>key(s.name).startsWith(literal+' '));
  return literal&&group.length?{ids:group.map(s=>s.id),name,group:true}:null;
}
export function nativeAnswer(input,data,now=Date.now()) {
  let rows=fresh(data.rows,now);
  if(input.point)rows=rows.map(s=>({...s,distance_km:distance(input.point.lat,input.point.lon,s.lat,s.lon)})).filter(s=>s.distance_km<=25).sort((a,b)=>a.distance_km-b.distance_km||a.id.localeCompare(b.id)).slice(0,1);
  else rows=rows.filter(s=>input.ids.includes(s.id));
  if(!rows.length)throw new Error('No fresh Defra report for the requested station or location');
  const daqi=input.group?null:rows[0].daqi,min=Math.min(...rows.map(s=>s.daqi)),max=Math.max(...rows.map(s=>s.daqi));
  const scope=input.group?'These are source-named station reports, not an official citywide scalar or administrative-boundary selection.':input.point?'Nearest reported station within 25 km, not a point measurement or an official citywide index.':'This is the named monitoring station, not an official citywide index.';
  const reports=rows.map(s=>`${s.name} (${s.id}): UK DAQI ${s.daqi} (${s.band}), maximum of available source-reported pollutant subindices, updated ${s.observation_time_source}; ${Object.entries(s.pollutants).map(([p,v])=>`${p} ${v.value} µg/m³ (${v.averaging_period}; DAQI subindex ${v.source_reported_daqi_subindex})`).join(', ')}${Object.keys(s.missing_pollutants).length?'; missing: '+Object.entries(s.missing_pollutants).map(([p,why])=>p+' '+why).join(', '):''}`).join('. ');
  const summary=`Defra UK-AIR Daily Air Quality Index (UK DAQI, scale 1–10) for ${input.name}: ${reports}. ${scope} Concentrations are rounded publication values; data are provisional. Missing pollutants do not establish overall air safety. This is not US AQI or EPA NowCast. Source: ${SOURCE}.`;
  return {intent:'AIR_QUALITY_INDEX_GENERAL',location:input.name,summary,readings:summary,requested_index:'UK DAQI',daqi,daqi_min:min,daqi_max:max,aqi:null,
    aqi_scale:'No US AQI is asserted for this native UK DAQI request',status:'native_report',supported:true,confidence:.85,
    station_reports:rows,observation_time:rows.length===1?rows[0].observation_time:null,source:'Defra UK-AIR / Environment Agency AURN',source_url:SOURCE,
    source_fetched_at:data.fetched_at,method_url:METHOD,license:'Open Government Licence v2.0',license_url:LICENCE,reuse_terms_url:TERMS,
    attribution:`© Crown ${new Date(now).getUTCFullYear()} copyright Defra via uk-air.defra.gov.uk, licensed under the Open Government Licence. Published station concentrations and subindices unchanged; station selection and formatting by MetricWire.`,as_of:new Date(now).toISOString()};
}
export function recover(failed,data,now=Date.now()) {
  const rows=fresh(data.rows,now).filter(s=>s.pollutants['PM2.5']&&s.pollutants.PM10&&s.pollutants['PM2.5'].value<=s.pollutants.PM10.value)
    .map(s=>({...s,distance_km:distance(failed.lat,failed.lon,s.lat,s.lon)})).filter(s=>s.distance_km<=25).sort((a,b)=>a.distance_km-b.distance_km||a.id.localeCompare(b.id));
  if(!rows.length)return null;
  const station=rows[0],pm25=Math.floor(station.pollutants['PM2.5'].value*10+1e-9)/10,pm10=Math.floor(station.pollutants.PM10.value+1e-9),a25=subindex(pm25,'PM2.5'),a10=subindex(pm10,'PM10'),aqi=Math.max(a25,a10),dominant=a25>=a10?'PM2.5':'PM10';
  const d=Math.round(station.distance_km*100)/100;
  const reason=failed.status==='no_coverage'?'The original Sensor.Community coverage was insufficient for its three-sensor estimate.':'The original Sensor.Community source was unavailable.';
  const summary=`${aqi} US particulate AQI estimate (${category(aqi)}) for ${failed.location}, driven by ${dominant}. Recovery source: Defra UK-AIR station ${station.id} (${station.name}; ${d} km from the requested point), using its rounded published running 24-hour means: PM2.5 ${pm25} µg/m³ and PM10 ${pm10} µg/m³, reported ${station.observation_time_source}. Derived from provisional observations, not official US AQI, a point measurement, citywide index or EPA NowCast; gases are excluded. Source sample completeness and unrounded means are not published in this table. ${reason} Source: ${SOURCE}.`;
  return {intent:'AIR_QUALITY_INDEX_GENERAL',location:failed.location,aqi,category:category(aqi),dominant_pollutant:dominant,pm25_ug_m3:pm25,pm10_ug_m3:pm10,aqi_pm25:a25,aqi_pm10:a10,
    summary,readings:summary,status:'estimate',supported:true,confidence:.75,lat:failed.lat,lon:failed.lon,country:failed.country??null,
    observation_time:station.observation_time,observation_time_source:station.observation_time_source,source_timezone:station.source_timezone,
    source:'Defra UK-AIR published running 24-hour PM means; EPA May 2026 AQI breakpoints',source_url:SOURCE,source_fetched_at:data.fetched_at,
    averaging_period:'Running 24-hour particulate mean; concentrations rounded as displayed by the publisher; sample completeness not provided',
    formula_url:'https://document.airnow.gov/technical-assistance-document-for-the-reporting-of-daily-air-quailty.pdf',
    license:'Open Government Licence v2.0',license_url:LICENCE,reuse_terms_url:TERMS,attribution:`© Crown ${new Date(now).getUTCFullYear()} copyright Defra via uk-air.defra.gov.uk, licensed under the Open Government Licence. Source concentrations unchanged; station selection and EPA interpolation by MetricWire.`,
    recovery_source:'defra_observed_daily_means',primary_source_status:failed.status,primary_source_error:failed.summary,primary_source_url:failed.source_url,rolling_station_report:{...station,distance_km:d},as_of:new Date(now).toISOString()};
}
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'};
export async function nativeRequest(request,ctx) {
  let input;try{input=nativeInput(request);}catch{return null;}
  if(!input)return null;
  try{return new Response(JSON.stringify(nativeAnswer(input,await snapshot(ctx))),{headers});}
  catch(e){return new Response(JSON.stringify({intent:'AIR_QUALITY_INDEX_GENERAL',location:input.name,aqi:null,daqi:null,status:'source_unavailable',supported:false,confidence:0,summary:`The requested UK DAQI is unavailable: ${e.message}. No substitute scale or invented index is returned.`,source_url:SOURCE}),{status:503,headers});}
}
