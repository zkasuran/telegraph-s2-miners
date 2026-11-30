// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// USGS federal origin data: public domain (17 USC 105); GEOFON: CC BY 4.0.
// No generated facts, inferred place boundaries or prediction-market settlements.
export const USGS='https://earthquake.usgs.gov/fdsnws/event/1/query';
export const GEOFON='https://geofon.gfz.de/fdsnws/event/1/query';
const UA='telegraph-zkasuran-outcomes/10.0 (+https://github.com/zkasuran; USGS/GEOFON outcome verification)';
const cache=new Map();
const DAY=86400000;
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function parseEarthquake(event){
  if(!/\bearthquake\b/i.test(event))return null;
  const fail=reason=>({error:reason});
  if(event.length>300||/[\x00-\x1f]/.test(event))return fail('Supply one bounded earthquake proposition.');
  const text=event.trim().replace(/\?$/,'');let m,negative=false,threshold,date;
  if((m=text.match(/^Did (an|no) earthquake of at least magnitude (\d+(?:\.\d+)?) occur worldwide on (\d{4}-\d{2}-\d{2})(?: UTC)?$/i))){
    negative=m[1].toLowerCase()==='no';threshold=Number(m[2]);date=m[3];
  }else if((m=text.match(/^Was there (an|no) earthquake of magnitude (\d+(?:\.\d+)?) or greater worldwide on (\d{4}-\d{2}-\d{2})(?: UTC)?$/i))){
    negative=m[1].toLowerCase()==='no';threshold=Number(m[2]);date=m[3];
  }else return fail('Supported scope: one worldwide UTC day and an at-least magnitude threshold. Exact magnitudes, inferred countries, local dates, casualties and compound/platform conditions are not resolved.');
  if(!validDate(date)||date<'2000-01-01')return fail('Provide a valid UTC day on or after 2000-01-01.');
  if(!Number.isFinite(threshold)||threshold<6||threshold>9)return fail('The worldwide magnitude threshold must be between 6 and 9.');
  if(Date.now()-Date.parse(date)<3*DAY)return fail('The UTC day must have ended at least 48 hours ago; current and future events are unresolved.');
  return {date,threshold,negative,start:Date.parse(date),end:Date.parse(date)+DAY};
}
export function catalogURLs(p){
  const common={starttime:p.date+'T00:00:00',endtime:new Date(p.end).toISOString().slice(0,19),minmagnitude:'5.5',orderby:'time-asc',limit:'100'};
  return [USGS+'?'+new URLSearchParams({format:'geojson',...common}),GEOFON+'?'+new URLSearchParams({format:'text',...common})];
}
function number(v){if(v===null||v===''||v===undefined||!Number.isFinite(Number(v)))throw new Error('Missing/nonfinite source number');return Number(v);}
function verifyRows(rows,p){
  if(rows.length>=100)throw new Error('Catalog may be truncated');
  const ids=new Set();
  for(const r of rows){
    if(!r.id||ids.has(r.id))throw new Error('Missing/duplicate event identity');ids.add(r.id);
    if(!Number.isFinite(r.time)||r.time<p.start||r.time>p.end||r.latitude<-90||r.latitude>90||r.longitude<-180||r.longitude>180||r.magnitude<5.5||r.magnitude>10)throw new Error('Catalog bounds/schema mismatch');
  }
  // FDSN endtime is inclusive; our day predicate is half-open, [start,end).
  return rows.filter(r=>r.time<p.end);
}
export function readUSGS(body,p){
  const data=JSON.parse(body);
  if(data.type!=='FeatureCollection'||!Array.isArray(data.features)||data.metadata?.status!==200)throw new Error('USGS collection schema mismatch');
  const rows=data.features.map(f=>{
    const q=f.properties,g=f.geometry;
    if(f.type!=='Feature'||!q||g?.type!=='Point'||!Array.isArray(g.coordinates)||g.coordinates.length!==3)throw new Error('USGS event schema mismatch');
    // Republish only reviewed USGS-authored earthquake origin fields.
    if(q.net!=='us'||q.type!=='earthquake'||q.status!=='reviewed')throw new Error('Unreviewed or non-USGS origin in catalog; cannot assert a complete USGS comparison');
    if(typeof f.id!=='string'||!/^us[a-z0-9]+$/.test(f.id)||q.url!==`https://earthquake.usgs.gov/earthquakes/eventpage/${f.id}`)throw new Error('USGS identity mismatch');
    return {id:f.id,time:number(q.time),latitude:number(g.coordinates[1]),longitude:number(g.coordinates[0]),depth_km:number(g.coordinates[2]),magnitude:number(q.mag),magnitude_type:q.magType,url:q.url};
  });
  return verifyRows(rows,p);
}
export function readGEOFON(body,p,emptyConfirmed=false){
  if(body===''){if(emptyConfirmed)return [];throw new Error('Empty GEOFON response is not a confirmed no-data result');}
  const lines=body.trim().split(/\r?\n/);
  if(lines[0]!=='#EventID|Time|Latitude|Longitude|Depth/km|Author|Catalog|Contributor|ContributorID|MagType|Magnitude|MagAuthor|EventLocationName|EventType')throw new Error('GEOFON header mismatch');
  const rows=lines.slice(1).filter(Boolean).map(line=>{
    const v=line.split('|');
    if(v.length!==14||!/^gfz\d{4}[a-z]+$/.test(v[0])||v[7]!=='GFZ'||v[8]!==v[0]||(v[13]!==''&&v[13]!=='earthquake'))throw new Error('GEOFON event schema mismatch');
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(v[1]))throw new Error('Invalid GEOFON UTC origin');
    return {id:v[0],time:Date.parse(v[1]+'Z'),latitude:number(v[2]),longitude:number(v[3]),depth_km:number(v[4]),magnitude_type:v[9],magnitude:number(v[10]),url:'https://geofon.gfz.de/eqinfo/event.php?id='+v[0]};
  });
  return verifyRows(rows,p);
}
function distance(a,b){
  const rad=x=>x*Math.PI/180;
  const h=Math.sin(rad(a.latitude-b.latitude)/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(a.longitude-b.longitude)/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
}
export function compareCatalogs(p,usgs,geofon){
  const u=usgs.filter(r=>r.magnitude>=p.threshold),g=geofon.filter(r=>r.magnitude>=p.threshold);
  if(Boolean(u.length)!==Boolean(g.length))return {error:'The independent catalogs disagree at the requested magnitude threshold. Their magnitudes are not averaged or rounded to force agreement.'};
  const pairs=[];
  if(u.length){
    for(const a of u){
      const matches=g.filter(b=>Math.abs(a.time-b.time)<=30000&&distance(a,b)<=100&&Math.abs(a.magnitude-b.magnitude)<=.5);
      if(matches.length===1&&u.filter(x=>Math.abs(x.time-matches[0].time)<=30000&&distance(x,matches[0])<=100&&Math.abs(x.magnitude-matches[0].magnitude)<=.5).length===1)pairs.push({usgs:a,geofon:matches[0]});
    }
    if(!pairs.length)return {error:'No unique shared earthquake identity could corroborate the positive proposition.'};
  }
  return {yes:p.negative?!u.length:!!u.length,pairs,usgs_count:u.length,geofon_count:g.length};
}
function abstain(event,reason,extra={}){
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources:[],summary:'Unresolved. '+reason,answered_from:'earthquake-source-abstention',as_of:new Date().toISOString(),...extra};
}
async function fetchBody(url){
  const r=await fetch(url,{headers:{'User-Agent':UA,'Accept':'application/json,text/plain'},signal:AbortSignal.timeout(7000),redirect:'manual'});
  if(r.status===204)return {body:'',status:204,observed_at:new Date().toISOString()};
  if(!r.ok)throw new Error('Catalog HTTP '+r.status);
  const reader=r.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>350000)throw new Error('Catalog exceeds bounded response size');chunks.push(value);}}finally{await reader.cancel();}
  const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
  return {body:new TextDecoder().decode(data),status:r.status,observed_at:new Date().toISOString()};
}
export async function resolveEarthquake(event){
  const p=parseEarthquake(event);if(!p)return null;if(p.error)return abstain(event,p.error);
  const urls=catalogURLs(p);let snapshot;
  try{
    const hit=cache.get(p.date);
    if(hit&&Date.now()-hit.at<3600000)snapshot=hit;
    else{
      const a=await fetchBody(urls[0]);
      // Bound public traffic and share one daily source fetch among thresholds.
      await new Promise(resolve=>setTimeout(resolve,750));
      const b=await fetchBody(urls[1]);
      if(a.status!==200)throw new Error('USGS must return an explicit collection, including for a zero result');
      snapshot={at:Date.now(),usgs:readUSGS(a.body,p),geofon:readGEOFON(b.body,p,b.status===204),observed_at:[a.observed_at,b.observed_at]};
      if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(p.date,snapshot);
    }
  }catch(error){return abstain(event,'Both bounded catalog responses could not be validated. No YES or NO is inferred from missing data.',{source_requests:urls});}
  const result=compareCatalogs(p,snapshot.usgs,snapshot.geofon);
  if(result.error)return abstain(event,result.error,{sources:urls,source_observed_at:snapshot.observed_at});
  const {yes,pairs,usgs_count,geofon_count}=result;
  const occurred=pairs.length>0;
  const evidence=occurred?pairs.map(({usgs:a,geofon:b})=>({usgs_id:a.id,geofon_id:b.id,usgs_magnitude:a.magnitude,geofon_magnitude:b.magnitude,usgs_magnitude_type:a.magnitude_type,geofon_magnitude_type:b.magnitude_type,usgs_origin_time:new Date(a.time).toISOString(),geofon_origin_time:new Date(b.time).toISOString(),usgs_latitude:a.latitude,usgs_longitude:a.longitude,geofon_latitude:b.latitude,geofon_longitude:b.longitude,sources:[a.url,b.url]})):[];
  const detail=occurred?`USGS reports magnitude ${pairs[0].usgs.magnitude} at ${new Date(pairs[0].usgs.time).toISOString()}; GEOFON independently reports magnitude ${pairs[0].geofon.magnitude} for the matching earthquake.`:`Neither queried catalog reports an earthquake meeting that threshold in the UTC day.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,
    summary:`${yes?'Yes':'No'}. ${detail} Scope: worldwide, magnitude at least ${p.threshold}, UTC day ${p.date}.`,winner:null,resolved_at:null,event_date:p.date,predicate:'worldwide-earthquake-at-least-magnitude',threshold_magnitude:p.threshold,negated:p.negative,usgs_count,geofon_count,evidence,sources:[...urls,...pairs.flatMap(x=>[x.usgs.url,x.geofon.url])],source_requests:urls,source_observed_at:snapshot.observed_at,
    answered_from:'independent-usgs-geofon-catalogs',settlement_scope:'Observed public earthquake catalogs for one half-open UTC day. Agency magnitude estimates remain separate; no exact physical magnitude, unreported-event guarantee, casualty claim or platform settlement is asserted.',
    attribution:'USGS reviewed federal earthquake origins (United States Government work, 17 USC 105). Independent event locations and magnitudes from the GEOFON program of the GFZ Helmholtz Centre for Geosciences using data from the GEVN partner networks, CC BY 4.0. Source numbers reformatted and compared; no endorsement.',response_text_license:'CC-BY-4.0',license_url:'https://creativecommons.org/licenses/by/4.0/',as_of:new Date().toISOString()};
}
