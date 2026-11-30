// Publisher-reported Canadian AQHI only. No invented US AQI conversion or pollutants.
export const SOURCE='https://api.weather.gc.ca/collections/aqhi-observations-realtime/items?f=json&latest=true&limit=1000';
export const LICENSE='https://eccc-msc.github.io/open-data/licence/readme_en/';
const DOCS='https://eccc-msc.github.io/open-data/msc-data/aqhi/readme_aqhi_en/';
const UA='MetricWire-AQHI/1.0 (+https://telegraph-metric.margyn.workers.dev/; zkasuran)';
const TTL=240000, AGE=10800000;
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
const response=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const key=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const NATIVE=/\b(?:AQHI|air\s+quality\s+health\s+index)\b/i;
const FRENCH_NATIVE=/(?<![\p{L}\p{N}])cote\s+air\s+sant[ée](?![\p{L}\p{N}])/iu;
const OTHER=/\b(?:US|USA|EPA|NowCast|European|Indian|PSI|DAQI|PM2[.]5|PM10|ozone|NO2|forecast|historical|yesterday|tomorrow|last|previous|ago|was|were|20\d{2}|point\s+(?:measurement|observation))\b/i;
const LOCATION=['city','location','place'];
const TEXT=['question','query','q'];
const SCALE=['scale','aqi_scale'];
const NATIVE_SCALE=/^(?:(?:Canadian\s+)?(?:AQHI|air\s+quality\s+health\s+index)|cote\s+air\s+sant[ée])$/iu;
const FORBIDDEN=/^(?:date|time|year|as_of|timestamp|cutoff|start|end|timezone|lat|lon|latitude|longitude|aqi_scale|scale)$/i;

function requestParts(request,native){
  const u=new URL(request.url),q=u.searchParams;
  if(request.method!=='GET'||!/^\/aqi(?:\/|$)/.test(u.pathname))return null;
  let text=TEXT.map(k=>q.get(k)).find(Boolean)||'';
  const scales=native?SCALE.flatMap(k=>q.getAll(k)):[];
  const structured=scales.some(value=>NATIVE_SCALE.test(value.trim()));
  const french=native&&FRENCH_NATIVE.test(text);
  if(native&&!NATIVE.test(text)&&!french&&!structured)return null;
  if(!native&&!/\b(?:AQI|air\s+quality(?:\s+index)?)\b/i.test(text))return null;
  const countries=q.getAll('country');
  if(countries.length>1||(countries.length===1&&!/^(?:canada|ca|can)$/i.test(countries[0].trim())))
    throw new Error('The country selector must identify Canada for a Canadian AQHI report.');
  if(structured){
    // Each alias can confirm the same native scale once. Do not use a scale
    // selector to discard incompatible prose or a point/date constraint.
    const allowed=new Set([...SCALE,...TEXT,...LOCATION,'country']);
    if(request.url.length>4096||[...q].length>8||SCALE.some(k=>q.getAll(k).length>1)||
       scales.some(value=>!NATIVE_SCALE.test(value.trim()))||[...q.keys()].some(k=>!allowed.has(k))||
       (text&&!NATIVE.test(text)&&!french))throw new Error('Supply one native Canadian AQHI scale and one named report without conflicting selectors.');
    if(!text)text='AQHI';
  }
  if([...q.keys()].some(k=>FORBIDDEN.test(k)&&!(structured&&SCALE.includes(k)))||OTHER.test([text,...LOCATION.map(k=>q.get(k)||'')].join(' ')))throw new Error('Only a current named Canadian AQHI report is supported; retain a single scale and location, without date or point-observation qualifiers.');
  if([...TEXT,...LOCATION].some(k=>q.getAll(k).length>1)||TEXT.some(k=>q.get(k)&&q.get(k).trim()!==text.trim()))throw new Error('Conflicting or repeated request fields.');
  if(text.length>1024)throw new Error('Question is too long.');
  if(french&&(NATIVE.test(text)||/\b(?:AQI|hier|demain|pr[ée]visions?|historique)\b/iu.test(text)))throw new Error('Supply one current Canadian AQHI report without forecast, date or scale changes.');
  const term=native?(french?FRENCH_NATIVE:NATIVE):/\b(?:AQI|air\s+quality(?:\s+index)?)\b/i;
  const m=text.match(term);if(!m)return null;
  const prefix=text.slice(0,m.index).trim();
  let tail=text.slice(m.index+m[0].length).trim();
  const questionPrefix=french?/^(?:(?:quelle\s+est|indiquer|afficher)\s+)?(?:la)?$/iu:/^(?:(?:what\s+is|report|show|give)\s+)?(?:(?:the|current|latest|official|native|Canadian|Canada|ECCC)\s*)*$/i;
  if(!questionPrefix.test(prefix))throw new Error('Use a current AQHI question for one named Canadian report.');
  if(french)tail=tail.replace(/^(?:actuelle|officielle)(?:\s+|$)/iu,'');
  const locationPrefix=french?/^(?:à|pour)\s+/iu:/^(?:in|at|for)\s+/i;
  let name;
  if(!tail)name=LOCATION.map(k=>q.get(k)).find(Boolean);
  else if(locationPrefix.test(tail))name=tail.replace(locationPrefix,'').replace(/[?.!]+$/,'').replace(/\s+(?:right now|today|currently|now)$/i,'').trim();
  if(!name||name.length>160||/[{}<>]/.test(name))throw new Error('A named Canadian report location is required.');
  for(const field of LOCATION)if(q.get(field)&&key(q.get(field))!==key(name))throw new Error('The question and location field disagree.');
  if(u.pathname.replace(/\/+$/,'')!=='/aqi'){
    const pathName=decodeURIComponent(u.pathname.slice(5));
    if(key(pathName)!==key(name))throw new Error('The question and path location disagree.');
  }
  return {name,question:text};
}
export function nativeInput(request){return requestParts(request,true);}

export function parseSnapshot(body,fetched_at,now=Date.now()){
  if(body?.type!=='FeatureCollection'||!Array.isArray(body.features)||body.features.length>1000||body.links?.some(l=>l.rel==='next'))throw new Error('Incomplete or invalid ECCC observation collection.');
  const reports=new Map();
  for(const f of body.features){
    const p=f.properties,c=f.geometry?.coordinates;
    if(!p||p.aqhi_type!=='AQHI-Observation'||p.latest!==true||!['original','amendment'].includes(p.observation_type)||!/^\w{5}$/.test(p.location_id)||!p.location_name_en||f.geometry?.type!=='Point'||!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>90||typeof p.aqhi!=='number'||!Number.isFinite(p.aqhi)||p.aqhi<1)continue;
    const time=Date.parse(p.observation_datetime);
    if(!Number.isFinite(time)||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(p.observation_datetime)||new Date(time).toISOString().replace('.000Z','Z')!==p.observation_datetime||time>now||now-time>AGE)continue;
    const report={location_id:p.location_id,location_name_en:p.location_name_en,location_name_fr:p.location_name_fr||'',aqhi:p.aqhi,observation_time:p.observation_datetime,observation_type:p.observation_type,
      special_notes_en:p.special_notes_en||'',special_notes_fr:p.special_notes_fr||'',lat:c[1],lon:c[0],source_record_id:p.id};
    const old=reports.get(p.location_id);
    if(!old||old.observation_time<report.observation_time||(old.observation_time===report.observation_time&&old.observation_type==='original'&&report.observation_type==='amendment'))reports.set(p.location_id,report);
    else if(old.observation_time===report.observation_time&&old.observation_type===report.observation_type&&old.aqhi!==report.aqhi)throw new Error('Conflicting ECCC reports for the same observation.');
  }
  if(!reports.size)throw new Error('No fresh valid ECCC AQHI observations.');
  return {reports:[...reports.values()],fetched_at,source_url:SOURCE};
}
// The fetched ON SiteObs distribution confirms the Ontario F* report IDs.
// Other province qualifiers require source metadata and are not guessed.
// ECCC uses CGNDB keys. NRCan's CGNS data model section 2.5 gives the
// jurisdiction prefix rule. The profile keys for Kamloops and the four
// Metro Vancouver reports use J and link to province 59, British Columbia.
const PROVINCES={F:['ontario','on'],J:['british columbia','bc','colombie britannique']};
const METRO_REGIONS=['NE','NW','SE','SW'];
const METRO_REPORT=/^Metro Vancouver - (NE|NW|SE|SW)$/;
export function selectReports(input,data,now=Date.now()){
  const parts=input.name.split(',').map(key),name=parts[0];
  const selected=data.reports.filter(r=>{
    if(now-Date.parse(r.observation_time)>AGE||Date.parse(r.observation_time)>now)return false;
    const identity=[key(r.location_name_en),key(r.location_name_fr),key(r.location_id)].includes(name);
    const metro=['vancouver','metro vancouver'].includes(name)&&METRO_REPORT.test(r.location_name_en);
    if(!identity&&!metro)return false;
    return parts.slice(1).every(x=>['canada','ca',...(PROVINCES[r.location_id[0]]||[])].includes(x));
  });
  if(['vancouver','metro vancouver'].includes(name)){
    const regions=new Set(selected.map(r=>METRO_REPORT.exec(r.location_name_en)?.[1]));
    if(selected.length!==4||!METRO_REGIONS.every(region=>regions.has(region)))throw new Error('All four fresh source-labelled Metro Vancouver regional reports are required.');
    return selected.sort((a,b)=>a.location_name_en.localeCompare(b.location_name_en));
  }
  if(selected.length!==1)throw new Error('No unique fresh ECCC AQHI report matches this exact Canadian location or report ID.');
  return selected;
}
export function nativeAnswer(input,data,now=Date.now()){
  const reports=selectReports(input,data,now),single=reports.length===1;
  const readings=reports.map(r=>`${r.aqhi} Canadian AQHI at ${r.location_name_en} (${r.location_id}), observed ${r.observation_time}${r.special_notes_en?`; publisher note: ${r.special_notes_en}`:''}`).join('; ');
  const scope='These are source-published Canadian Air Quality Health Index observations for named reporting locations, not measurements at an arbitrary point. Raw API decimal values are preserved without rounding. AQHI uses the native Canadian 1–10+ health-risk scale; it is not US AQI, and no US AQI conversion or individual pollutant concentrations are asserted. The real-time values have not been verified by quality control.';
  const summary=`${readings}. Native Canadian 1–10+ health-risk scale; raw API decimals are unchanged, not US AQI. Provisional real-time reports for named locations, not an arbitrary point measurement.${single?'':' These are separate regional reports, not a single citywide index.'} Source: ${SOURCE}.`;
  return {intent:'AIR_QUALITY_INDEX_GENERAL',location:input.name,summary,readings:summary,requested_index:'Canadian Air Quality Health Index (AQHI)',aqhi:single?reports[0].aqhi:null,aqhi_reports:reports,
    aqi:null,aqi_scale:'No US AQI is asserted for this Canadian AQHI request',status:'native_report',supported:true,confidence:.85,
    observation_time:single?reports[0].observation_time:null,source:'Environment and Climate Change Canada and contributing provincial, municipal and NGO agencies',source_url:SOURCE,source_fetched_at:data.fetched_at,
    license:'Environment and Climate Change Canada Data Services End-use Licence v2.1.1, sections 1–3: commercial reuse with attribution',license_url:LICENSE,
    attribution:'Contains information licenced under the Data Server End-use Licence of Environment and Climate Change Canada. Source-reported values unchanged; report selection and formatting by MetricWire; no publisher endorsement.',documentation_url:DOCS,scope,as_of:new Date(now).toISOString()};
}
let saved;
const pending=new WeakMap();
export async function snapshot(ctx){
  const now=Date.now(),edge=globalThis.caches?.default,cacheKey=new Request('https://telegraph-metric.margyn.workers.dev/__canada_aqhi_v1/latest');
  const usable=s=>s&&s.until>now&&Number.isFinite(Date.parse(s.value?.fetched_at))&&Date.parse(s.value.fetched_at)<=now&&now-Date.parse(s.value.fetched_at)<TTL&&Array.isArray(s.value?.reports);
  if(usable(saved))return saved.value;
  if(edge){try{const hit=await edge.match(cacheKey);if(hit){const s=await hit.json();if(usable(s)){saved=s;return s.value;}}}catch{}}
  if(ctx&&pending.has(ctx))return pending.get(ctx);
  const load=(async()=>{
    const r=await fetch(SOURCE,{headers:{'User-Agent':UA,Accept:'application/geo+json, application/json'},signal:AbortSignal.timeout(9500)});
    if(!r.ok)throw new Error(`ECCC HTTP ${r.status}`);
    const fetched_at=new Date().toISOString(),value=parseSnapshot(await r.json(),fetched_at);
    saved={until:Date.now()+TTL,value};
    if(edge){const put=edge.put(cacheKey,new Response(JSON.stringify(saved),{headers:{'Cache-Control':'public, max-age=240'}})).catch(()=>{});if(ctx?.waitUntil)ctx.waitUntil(put);else await put;}
    return value;
  })();
  if(ctx){pending.set(ctx,load);if(ctx.waitUntil)ctx.waitUntil(load.catch(()=>{}));}
  try{return await load;}finally{if(ctx)pending.delete(ctx);}
}
export async function nativeRequest(request,ctx){
  let input;
  try{input=nativeInput(request);}catch(e){return response({intent:'AIR_QUALITY_INDEX_GENERAL',aqi:null,aqhi:null,status:'unsupported_request',supported:false,confidence:0,summary:e.message},400);}
  if(!input)return null;
  try{return response(nativeAnswer(input,await snapshot(ctx)));}
  catch(e){return response({intent:'AIR_QUALITY_INDEX_GENERAL',location:input.name,aqi:null,aqhi:null,status:'source_unavailable',supported:false,confidence:0,summary:`The requested Canadian AQHI report is unavailable: ${e.message} No substitute location, date or index scale is returned.`,source_url:SOURCE},503);}
}
export async function addContext(request,original,ctx){
  // Preserve ordinary source-backed US AQI and every existing field. Only exact
  // current named-city requests can receive separately-labelled Canadian context.
  let input;
  try{input=requestParts(request,false);}catch{return original;}
  if(!input||original.status!==200)return original;
  const body=await original.clone().json().catch(()=>null);
  if(body?.intent!=='AIR_QUALITY_INDEX_GENERAL'||body.country!=='Canada'||typeof body.summary!=='string')return original;
  try{
    const report=nativeAnswer(input,await snapshot(ctx));
    const summary=`Separate native Canadian report: ${report.summary} Separate US particulate answer: ${body.summary}`;
    return response({...body,summary,readings:summary,particulate_summary:body.summary,canadian_aqhi_context_status:'available',canadian_aqhi:report.aqhi,canadian_aqhi_reports:report.aqhi_reports,canadian_aqhi_source_url:report.source_url,canadian_aqhi_source_fetched_at:report.source_fetched_at,canadian_aqhi_license:report.license,canadian_aqhi_license_url:LICENSE,canadian_aqhi_attribution:report.attribution});
  }catch{return original;}
}
