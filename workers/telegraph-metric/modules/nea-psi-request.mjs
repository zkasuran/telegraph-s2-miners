// Explicit current Singapore PSI requests use NEA's reported native index.
// The separate US particulate conversion keeps its original value and scale.
import {placeInput} from './aqi.mjs';
import {repairedRequest} from './aqi-input-v3.mjs';
import {coordinateRequest} from './coordinate-syntax.mjs';
import {neaRequest, REGIONS} from './nea-aqi.mjs';
import {regionalRequest, inSingapore} from './nea-coordinate.mjs';

const nativeTerm=/\b(?:psi|pollutant\s+standards\s+index)\b/i;
const singapore=/^Singapore(?:,\s*(?:Singapore|SG))?$/i;
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};

function structuredPSI(request) {
  const url=new URL(request.url),q=url.searchParams;
  if(request.method!=='GET'||!/^\/aqi\/?$/.test(url.pathname))return null;
  const scale=v=>/^(?:Singapore\s+)?(?:PSI|pollutant\s+standards\s+index)$/i.test(v.trim());
  const scales=['scale','aqi_scale'].flatMap(k=>q.getAll(k));
  if(!scales.some(scale))return null;
  const labels=['city','location','place'].flatMap(k=>q.getAll(k));
  const regions=q.getAll('region'),region=regions[0]?.trim().toLowerCase()||null;
  const allowed=new Set(['scale','aqi_scale','city','location','place','region']);
  return {region,invalid:request.url.length>4096||scales.length!==1||labels.length!==1||!singapore.test(labels[0].trim())||
    [...q.keys()].some(k=>!allowed.has(k))||regions.length>1||(regions.length===1&&!REGIONS.includes(region))};
}

const prosePSI=new RegExp(`^(?:(?:what is|report) (?:the )?)?(?:current )?(?:24[- ]hour )?Singapore (?:PSI|Pollutant Standards Index)(?: (?:for|in) (?:the )?(${REGIONS.join('|')}) region)?[?.!]?$`,'i');
function currentQuestion(request) {
  const url=new URL(request.url),q=url.searchParams;
  if(request.method!=='GET'||!/^\/aqi\/?$/.test(url.pathname))return null;
  const questions=['question','query','q'].flatMap(k=>q.getAll(k));
  const places=['city','location','place'].flatMap(k=>q.getAll(k));
  const match=questions.filter(v=>v.length<=256).map(v=>prosePSI.exec(v.trim().replace(/\s+/g,' '))).find(Boolean);
  if(!match)return null;
  const allowed=new Set(['question','query','q','city','location','place']);
  return {region:match[1]?.toLowerCase()||null,invalid:request.url.length>4096||questions.length!==1||places.length>1||
    places.some(v=>!singapore.test(v.trim()))||[...q.keys()].some(k=>!allowed.has(k))};
}

async function currentAnswer(input,ctx) {
  const intent='AIR_QUALITY_INDEX_GENERAL';
  const send=(fields,status)=>new Response(JSON.stringify({intent,aqi:null,...fields}),{status,headers});
  if(input.invalid)return send({status:'invalid_request',psi:null,summary:'Supply one Singapore location, one native PSI scale and at most one named NEA region.'},400);
  const source=await neaRequest(ctx),body=await source.json();
  try {
    const index=body.native_index;
    if(source.status!==200||body.native_context_status!=='available'||index?.name!=='Singapore PSI')throw new Error('Missing native PSI');
    const reports=index.regions.filter(r=>!input.region||r.region===input.region);
    if(reports.length!==(input.region?1:REGIONS.length))throw new Error('Missing regional PSI');
    const values=Object.fromEntries(reports.map(r=>[r.region,r.singapore_psi]));
    const psi=input.region?values[input.region]:null;
    const scope=input.region?'This is a named regional report, not a point measurement.':'These are separate regional reports, not a citywide index.';
    const summary=`NEA 24-hour Singapore PSI at ${body.observation_time}: ${Object.entries(values).map(([r,v])=>`${r} ${v}`).join('; ')}. ${scope} Source: ${body.source_url}.`;
    return send({status:'observation',supported:true,country:'Singapore',location:input.region?`Singapore ${input.region} regional report`:'Singapore',requested_index:'Singapore PSI',
      selected_region:input.region,psi,psi_regions:values,psi_min:Math.min(...Object.values(values)),psi_max:Math.max(...Object.values(values)),
      observation_time:body.observation_time,source_updated_at:body.source_updated_at,source_fetched_at:body.source_fetched_at,
      source:'National Environment Agency, Singapore, via data.gov.sg',source_url:body.source_url,attribution:body.attribution,license:body.license,license_url:body.license_url,
      summary,readings:summary,confidence:body.confidence,as_of:body.as_of},200);
  } catch {
    return send({status:'source_unavailable',psi:null,summary:'The exact native NEA PSI observations could not be verified.',source_url:body.source_url},503);
  }
}

export function nativeInput(request) {
  const u=new URL(request.url),q=u.searchParams;
  if(request.method!=='GET'||!/^\/aqi(?:\/|$)/.test(u.pathname)) return null;
  const fields=['question','query','q','city','location','place'];
  const text=fields.map(k=>q.get(k)||'').join(' ');
  if(!nativeTerm.test(text)) return null;
  if(/\b(?:aqi|air\s+quality\s+index)\b/i.test(text)) return null;
  // Only this explicit native scale is admitted. Never erase a historical,
  // forecast, other-scale or point-observation qualification to make it work.
  if(['date','time','year'].some(k=>q.has(k))||/\b(?:was|were|ago|last|previous|yesterday|tomorrow|forecast|historical|20\d{2}|nowcast|epa|us\s+(?:aqi|air\s+quality)|european|india(?:n)?|uk\s+(?:aqi|daqi)|point\s+(?:measurement|observation)|hourly\s+psi|1[- ](?:hr|hour)\s+psi)\b/i.test(text)) return null;
  for(const k of fields) {
    const value=q.get(k);
    if(value) q.set(k,value.replace(/\bpollutant\s+standards\s+index\b|\bpsi\b/gi,'AQI').replace(/\b(?:official|regulatory|native)\b\s*/gi,''));
  }
  const input=placeInput(repairedRequest(coordinateRequest(new Request(u,request))));
  // A distinct declared city must not be silently replaced by coordinates.
  for(const k of ['city','location','place']) {
    const name=new URL(request.url).searchParams.get(k);
    if(name&&!nativeTerm.test(name)&&!singapore.test(name.trim())) return null;
  }
  if(input.coordinate) return inSingapore(input.lat,input.lon)?input:null;
  return singapore.test(input.name)?input:null;
}

export function nativeAnswer(body,question) {
  const index=body.native_index;
  if(body.native_context_status!=='available'||index?.name!=='Singapore PSI'||!index.regions?.length) throw new Error('Complete fresh NEA native PSI/subindices are unavailable');
  const regions=Object.fromEntries(index.regions.map(r=>[r.region,r.singapore_psi]));
  const psi=index.regions.length===1?index.regions[0].singapore_psi:null;
  const report=index.regions.map(r=>`${r.region}: PSI ${r.singapore_psi}; reported subindices ${Object.entries(r.psi_subindices).map(([p,v])=>`${p} ${v}`).join(', ')}`).join('; ');
  const scope=psi===null?'These are five official regional reports; NEA does not provide a single official citywide PSI in this response.':'This is the nearest published regional report label, not a PSI measured at the requested point or an official region-boundary assignment.';
  const summary=`NEA's official Singapore Pollutant Standards Index (PSI), at ${body.observation_time}: ${report}. ${scope} PSI is the native Singapore scale. The separate aqi field is the existing derived US particulate estimate (${body.aqi}), not Singapore PSI. Source: ${body.source_url}.`;
  // Put the requested native answer and its scope before long existing context.
  return {intent:body.intent,location:body.location,summary,readings:summary,requested_index:'Singapore PSI',psi,psi_min:index.min,psi_max:index.max,psi_regions:regions,
    aqi:body.aqi,aqi_scale:'Derived US particulate AQI; separate from Singapore PSI',...body,
    summary,readings:summary,particulate_summary:body.summary,request_question:question};
}

export async function nativeRequest(request,ctx) {
  const current=structuredPSI(request)||currentQuestion(request);
  if(current)return currentAnswer(current,ctx);
  let input;
  try {input=nativeInput(request);} catch {return null;}
  if(!input) return null;
  const source=input.coordinate?await regionalRequest(input,ctx):await neaRequest(ctx);
  if(source.status!==200) return source;
  const body=await source.json();
  if(body.status!=='estimate') return new Response(JSON.stringify(body),{status:source.status,headers:source.headers});
  const q=new URL(request.url).searchParams;
  try {
    const answer=nativeAnswer(body,q.get('question')||q.get('query')||q.get('q')||q.get('city')||'');
    return new Response(JSON.stringify(answer),{status:200,headers:source.headers});
  } catch(e) {
    return new Response(JSON.stringify({intent:body.intent,location:body.location,aqi:null,psi:null,status:'source_unavailable',confidence:0,
      summary:`The requested official Singapore PSI is unavailable: ${e.message}. No substitute scale or fabricated index is returned.`,source_url:body.source_url}),{status:503,headers});
  }
}
