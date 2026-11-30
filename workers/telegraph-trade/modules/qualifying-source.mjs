// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Qualifying positions: F1DB CC BY 4.0 and Wikipedia CC BY-SA 4.0.
import text from './qualifying-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
const ordinals='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const position=s=>/^\d+(?:st|nd|rd|th)?$/i.test(s)?Number(s.replace(/\D/g,'')):ordinals.indexOf(s.toLowerCase())+1;
export const qualifyingDatabase=()=>archive;
function abstain(event,reason,sources=[]){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'qualifying-source-abstention',as_of:new Date().toISOString()};
}
function identity(name,r){
  const ids=r.participant_ids.filter(id=>{
    const p=archive.drivers[id];
    return p&&[id,p.name,p.last_name,p.last_name+' '+p.first_name].some(s=>person(s)===person(name));
  });
  return ids.length===1?ids[0]:null;
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  if((m=s.match(/^Who qualified (\w+) (?:for|at) (?:the )?(.+)$/i)))return {kind:'position',position:position(m[1]),topic:m[2]};
  if((m=s.match(/^(?:Where did|In what position did|What position did) (.+?) qualify (?:for|at) (?:the )?(.+)$/i)))return {kind:'driver-position',candidate:m[1],topic:m[2]};
  if((m=s.match(/^Did (.+?) (not )?qualify (ahead of|behind) (.+?) (?:for|at) (?:the )?(.+)$/i)))return {kind:'head-to-head',candidate:m[1],negative:!!m[2],direction:m[3].toLowerCase(),opponent:m[4],topic:m[5]};
  if((m=s.match(/^Did (.+?) (not )?qualify (?:in )?(?:the )?top (\d+) (?:for|at) (?:the )?(.+)$/i)))return {kind:'top',candidate:m[1],negative:!!m[2],top:Number(m[3]),topic:m[4]};
  if((m=s.match(/^Did (.+?) (not )?qualify (\w+) (?:for|at) (?:the )?(.+)$/i)))return {kind:'position',candidate:m[1],negative:!!m[2],position:position(m[3]),topic:m[4]};
  if((m=s.match(/^(?:What (?:were|are) (?:the )?|Show (?:the )?)qualifying (?:results|classification) (?:for|of) (?:the )?(.+)$/i)))return {kind:'classification',topic:m[1]};
  return null;
}
export function resolveQualifying(event){
  if(!/\bGrand Prix\b/i.test(event)||! /\b(?:qualify|qualified|qualifying)\b/i.test(event))return null;
  const p=parse(event);
  if(!p||[p.topic,p.candidate,p.opponent].filter(Boolean).some(s=>/\b(?:and|or|not|never|sprint|practice|race|pole|grid|before|after|by|unless|until|will)\b/i.test(s)))
    return abstain(event,'One complete main-race qualifying-position proposition is required. Sprint qualifying, grid penalties, pole attribution and race outcomes are separate.');
  const topic=p.topic.trim().replace(/^(?:Formula (?:One|1)|F1)\s+/i,'').replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const matches=archive.records.filter(r=>norm(r.title)===norm(topic));
  if(matches.length!==1)return abstain(event,'No unique independently checked qualifying session matches this complete event.');
  const r=matches[0];
  if(r.year>=new Date().getUTCFullYear())return abstain(event,'Only completed historical seasons are supported.',r.sources);
  if(p.kind==='position'&&(!Number.isInteger(p.position)||p.position<1||p.position>r.total_entries))return abstain(event,'The qualifying position is outside the recorded field.',r.sources);
  if(p.kind==='top'&&(!Number.isInteger(p.top)||p.top<1||p.top>r.total_entries))return abstain(event,'The top-N line is outside the recorded field.',r.sources);
  const first=r.classification.find(d=>d.position===1);
  let driver=null,yes=true,comparison=null;
  if(p.candidate){
    const id=identity(p.candidate,r);
    driver=r.classification.find(d=>d.driver_id===id);
    if(!id||!driver)return abstain(event,'The driver is unknown, ambiguous or lacks independently agreeing qualifying evidence.',r.sources);
    if(!Number.isInteger(driver.position))return abstain(event,'A nonnumeric qualifying status cannot be assigned a finishing order.',r.sources);
    if(p.kind==='position')yes=driver.position===p.position;
    if(p.kind==='top')yes=driver.position<=p.top;
    if(p.kind==='head-to-head'){
      const otherId=identity(p.opponent,r),other=r.classification.find(d=>d.driver_id===otherId);
      if(!otherId||otherId===id||!other||!Number.isInteger(other.position))return abstain(event,'Two distinct drivers with confirmed numeric qualifying positions are required.',r.sources);
      yes=p.direction==='ahead of'?driver.position<other.position:driver.position>other.position;
      comparison={direction:p.direction,driver:driver.driver,position:driver.position,opponent:other.driver,opponent_position:other.position};
    }
    if(p.negative)yes=!yes;
  }else if(p.kind==='position'){
    driver=r.classification.find(d=>d.position===p.position);
    if(!driver)return abstain(event,'That qualifying position is not independently confirmed.',r.sources);
  }
  const prefix=p.candidate&&p.kind!=='driver-position'?(yes?'Yes. ':'No. '):'';
  let summary=prefix+(driver?`${driver.driver} qualified in position ${driver.position} for the ${r.title}. `:`Main-race qualifying classification for the ${r.title}. `);
  if(comparison)summary+=`${comparison.opponent} qualified in position ${comparison.opponent_position}. `;
  if(p.kind==='classification'){
    summary+=r.classification.map(d=>`${d.position}: ${d.driver}`).join('; ')+'. ';
    if(!r.complete)summary+=`${r.classification.length} of ${r.total_entries} entries agree; the remaining entries are unconfirmed. `;
  }
  summary+='This is qualifying order, not the final starting grid, pole attribution or the race result.';
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:null,resolved_at:null,
    summary,session:'main-race-qualifying',event_date:r.qualifying_date,qualifying_first:first?.driver||null,
    predicate:'qualifying-'+p.kind,negated:!!p.negative,
    ...(driver?{driver:driver.driver,qualifying_position:driver.position}:{}),
    ...(comparison?{comparison}:{}),
    ...(p.kind==='classification'?{classification:r.classification,classification_complete:r.complete,unconfirmed_entries:r.excluded_entries}:{}),
    sources:r.sources,source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    date_scope:'Confirmed qualifying calendar day when available; no legal or market settlement timestamp is inferred.',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-qualifying',
    attribution:archive.attribution,modifications:archive.modifications,response_text_license:archive.license,
    snapshot_database_license:archive.license,license_urls:archive.license_urls,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/qualifying',
    source_snapshot_built_at:r.snapshot_built_at||archive.built_at,as_of:new Date().toISOString()};
}
