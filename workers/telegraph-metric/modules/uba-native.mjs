// Source-native UBA station reports. No regulatory US/European AQI is inferred.
import {snapshotUBA,SOURCES,TERMS} from './uba-context.mjs';
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'};
const key=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const term=/\b(?:UBA\s+(?:native\s+)?(?:air\s+quality\s+index|index)|Umweltbundesamt\s+(?:air\s+quality\s+index|index)|(?:German\s+)?Luftqualitätsindex)\b/i;

export function nativeInput(request){
  const u=new URL(request.url),q=u.searchParams;
  if(request.method!=='GET'||u.pathname.replace(/\/+$/,'')!=='/aqi')return null;
  const text=q.get('question')||q.get('query')||q.get('q')||q.get('city')||'';
  const match=text.match(term);if(!match||text.length>1024)return null;
  const fields=['question','query','q','city','location','place'];
  if(fields.some(k=>q.getAll(k).length>1)||['question','query','q'].some(k=>q.get(k)&&q.get(k).trim()!==text.trim()))return null;
  // No qualifier is removed to make a current report answer a different task.
  const all=[text,...fields.map(k=>q.get(k)||'')].join(' ');
  if([...q.keys()].some(k=>/^(?:date|time|year|as_of|timestamp|cutoff|start|end|timezone|lat|lon|latitude|longitude)$/i.test(k)))return null;
  if(/\b(?:yesterday|tomorrow|forecast|historical|last|previous|ago|was|were|20\d{2}|nowcast|EPA|US\s+(?:AQI|air\s+quality)|European|PSI|DAQI|point\s+(?:measurement|observation))\b/i.test(all))return null;
  const prefix=text.slice(0,match.index).trim();
  if(!/^(?:(?:what\s+is|report|show|give)\s+)?(?:(?:the|current|latest|official|native|regulatory)\s*)*$/i.test(prefix))return null;
  const tail=text.slice(match.index+match[0].length).trim();
  if(!/^(?:at|for)\s+/i.test(tail))return null;
  const name=tail.replace(/^(?:at|for)\s+(?:station\s+)?/i,'').replace(/[?.!]+$/,'').trim();
  if(!name||name.length>160)return null;
  for(const k of ['city','location','place']){
    const v=q.get(k);if(v&&v!==text&&key(v)!==key(name))return null;
  }
  return {name,question:text};
}

export function nativeAnswer(input,data,now=Date.now()){
  const identities=Object.entries(data.stations).filter(([id,s])=>key(s[1]||'')===key(input.name)||key(s[2]||'')===key(input.name));
  if(identities.length!==1)throw new Error('A unique source-named German station or DE station code is required');
  const id=identities[0][0];
  const report=data.reports.find(s=>s.station_id===id&&Date.parse(s.observation_time)<=now&&now-Date.parse(s.observation_time)<=10800000);
  if(!report)throw new Error('No fresh verified UBA report with the four required pollutants at this station');
  const values=Object.entries(report.pollutants).map(([p,v])=>`${p} ${v.value} µg/m³ (source subindex ${report.pollutant_indices[p]})`).join(', ');
  const incomplete=report.data_incomplete?'The publisher marks the report incomplete; the four required pollutants are present.':'The publisher does not mark this report incomplete.';
  const scope='This is the named monitoring station, not a citywide index or a measurement at another point. The native API ordinal is not US AQI or European AQI; no scale conversion is asserted. Concentrations are source-reported publication values; the API does not encode the PM averaging window. Data are provisional.';
  const summary=`UBA native v4 station index ${report.native_index} (API ordinal 0–4) at ${report.station_code} (${report.station_name}), reported ${report.observation_time}: ${values}. ${incomplete} ${scope} Source: ${data.source_url}.`;
  return {intent:'AIR_QUALITY_INDEX_GENERAL',location:report.station_name,summary,readings:summary,requested_index:'UBA native v4 station index',uba_index:report.native_index,
    aqi:null,aqi_scale:'No US AQI is asserted for this native UBA station request',status:'native_report',supported:true,confidence:.85,
    station_report:report,station_reports:[report],observation_time:report.observation_time,source:'Umweltbundesamt and '+(report.network||'the named German monitoring network'),
    source_url:data.source_url,source_fetched_at:data.fetched_at,metadata_urls:[SOURCES.stations,SOURCES.components],
    license:'UBA open-data reuse terms, §12a EGovG data; commercial reuse permitted with attribution',license_url:TERMS,
    attribution:'Source: Umweltbundesamt and the named German state monitoring network. Source-reported values unchanged; station selection and formatting by MetricWire; no UBA endorsement.',
    scope,as_of:new Date(now).toISOString()};
}

export async function nativeRequest(request,ctx){
  const input=nativeInput(request);if(!input)return null;
  try{
    const answer=nativeAnswer(input,await snapshotUBA(ctx));
    return new Response(JSON.stringify(answer),{status:200,headers});
  }catch(e){
    return new Response(JSON.stringify({intent:'AIR_QUALITY_INDEX_GENERAL',location:input.name,aqi:null,uba_index:null,status:'source_unavailable',supported:false,confidence:0,
      summary:`The requested native UBA station index is unavailable: ${e.message}. No substitute station or scale is returned.`,source_url:SOURCES.airquality}),{status:503,headers});
  }
}
