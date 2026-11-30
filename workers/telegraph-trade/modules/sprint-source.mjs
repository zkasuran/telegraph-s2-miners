// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: F1DB CC BY 4.0; independent Wikipedia revisions CC BY-SA 4.0.
import text from './sprints-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
const ordinals='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const number=s=>/^\d+(?:st|nd|rd|th)?$/i.test(s)?Number(s.replace(/\D/g,'')):ordinals.indexOf(s.toLowerCase())+1;
const ordinal=n=>ordinals[n-1]||String(n);
function abstain(event,reason,sources=[]){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'sprint-source-abstention',as_of:new Date().toISOString()};
}
function identity(name,r){
  const ids=r.participant_ids.filter(id=>{
    const d=archive.drivers[id];
    return d&&[id,d.name,d.last_name,d.last_name+' '+d.first_name].some(s=>person(s)===person(name));
  });
  return ids.length===1?ids[0]:null;
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  if((m=s.match(/^Who (?:won|wins) (?:the )?(.+)$/i)))return {kind:'winner',topic:m[1]};
  if((m=s.match(/^(?:Did|Will) (.+?) (not )?win (?:the )?(.+)$/i)))return {kind:'winner',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Has (.+?) (not )?won (?:the )?(.+)$/i)))return {kind:'winner',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Was (?:the )?(.+?) (not )?won by (.+)$/i)))return {kind:'winner',candidate:m[3],negative:!!m[2],topic:m[1]};
  if((m=s.match(/^Who (?:finished|was classified) (\w+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'position',position:number(m[1]),topic:m[2]};
  if((m=s.match(/^(?:Where did|What position did|In what position did) (.+?) finish (?:in|at) (?:the )?(.+)$/i)))return {kind:'driver-position',candidate:m[1],topic:m[2]};
  if((m=s.match(/^Did (.+?) (not )?finish (?:on|in) (?:the )?podium (?:in|at|of) (?:the )?(.+)$/i)))return {kind:'top',top:3,candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?(?:finish|get classified) (?:in )?(?:the )?top (\d+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'top',candidate:m[1],negative:!!m[2],top:Number(m[3]),topic:m[4]};
  if((m=s.match(/^Did (.+?) (not )?(?:finish|get classified) (\w+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'position',candidate:m[1],negative:!!m[2],position:number(m[3]),topic:m[4]};
  if((m=s.match(/^How many points did (.+?) score (?:in|at) (?:the )?(.+)$/i)))return {kind:'points',candidate:m[1],topic:m[2]};
  if((m=s.match(/^Did (.+?) (not )?score points (?:in|at) (?:the )?(.+)$/i)))return {kind:'scored-points',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Was (.+?) (not )?disqualified (?:from|in|at) (?:the )?(.+)$/i)))return {kind:'disqualified',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?retire (?:from|in|at) (?:the )?(.+)$/i)))return {kind:'retired',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^(?:What (?:were|are) (?:the )?(?:final )?(?:results|classification) (?:of|for)|Show (?:the )?(?:final )?(?:results|classification) (?:of|for)) (?:the )?(.+)$/i)))return {kind:'classification',topic:m[1]};
  return null;
}
export function sprintDatabase(){return archive;}
export function resolveSprint(event){
  if(!/\bsprint\b/i.test(event)||!/\bGrand Prix\b/i.test(event))return null;
  const p=parse(event);
  if(!p)return abstain(event,'Only a complete supported sprint-race proposition can resolve; no main-race result is substituted.');
  if([p.topic,p.candidate].filter(Boolean).some(s=>/\b(?:and|or|not|never|qualifying|shootout|shoot-out|practice|pole|fastest|before|after|by|until|president|championship)\b/i.test(s)))
    return abstain(event,'Qualifying, main race, timing, compound and platform conditions are distinct from the sprint-race result.');
  let topic=p.topic.trim(),date=null;
  const dated=topic.match(/^(.+) on (\d{4}-\d{2}-\d{2})$/i);
  if(dated){topic=dated[1];date=dated[2];const t=Date.parse(date);
    if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==date)return abstain(event,'Invalid explicit sprint calendar date.');}
  topic=topic.replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'');
  let race;
  if(/^sprint(?: race)? (?:at|of|in) (?:the )?(.+)$/i.test(topic))race=topic.replace(/^sprint(?: race)? (?:at|of|in) (?:the )?/i,'');
  else if(/^(.+ Grand Prix) sprint(?: race)?$/i.test(topic))race=topic.replace(/ sprint(?: race)?$/i,'');
  else return abstain(event,'Explicit sprint session and complete Grand Prix edition required.');
  race=race.replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const records=archive.records.filter(r=>norm(r.title)===norm(race));
  if(records.length!==1)return abstain(event,'No unique independently confirmed sprint date and result is available.');
  const r=records[0];
  if(r.date>new Date().toISOString().slice(0,10))return abstain(event,'The sprint event is in the future.');
  if(date&&date!==r.date)return abstain(event,'Explicit date does not match the independently verified sprint day; main-race day is different.',r.sources);
  if(p.kind==='position'&&(!Number.isInteger(p.position)||p.position<1||p.position>r.total_entries))return abstain(event,'Position outside the sourced sprint field.',r.sources);
  if(p.kind==='top'&&(!Number.isInteger(p.top)||p.top<1||p.top>r.total_entries))return abstain(event,'Top-N outside the sourced sprint field.',r.sources);
  let d=null,yes=true,lead='';
  if(p.candidate){
    const id=identity(p.candidate,r);
    if(!id)return abstain(event,'Driver identity is unknown or ambiguous among sourced sprint participants.',r.sources);
    d=r.classification.find(d=>d.driver_id===id);
    if(!d)return abstain(event,'This driver classification is missing or differs between independent sources.',r.sources);
    const numeric=Number.isInteger(d.position);
    if(p.kind==='winner')yes=d.position===1;
    else if(p.kind==='position')yes=d.position===p.position;
    else if(p.kind==='top')yes=numeric&&d.position<=p.top;
    else if(p.kind==='scored-points')yes=d.points>0;
    else if(p.kind==='disqualified')yes=d.position==='DSQ';
    else if(p.kind==='retired'){
      if(d.position!=='DNF')return abstain(event,'Numeric classification, disqualification and non-start do not establish retirement.',r.sources);
      yes=true;
    }
    if(p.negative)yes=!yes;
    lead=(['points','driver-position'].includes(p.kind)?'':yes?'Yes. ':'No. ')+
      `${d.driver} was classified ${numeric?ordinal(d.position)+' (position '+d.position+')':d.position} in the sprint, with ${d.laps} laps and ${d.points} points. `;
  }else if(p.kind==='position'){
    d=r.classification.find(d=>d.position===p.position);
    if(!d)return abstain(event,'That sprint position has not been independently confirmed.',r.sources);
    lead=`${d.driver} was classified ${ordinal(d.position)} (position ${d.position}) in the sprint. `;
  }
  let summary=lead+`${r.winner} won the ${r.title} sprint on ${r.date}.`;
  if(p.kind==='classification'){
    summary+=' Independently agreed sprint classification: '+r.classification.map(d=>`${d.position}: ${d.driver}`).join('; ')+'.';
    if(!r.complete)summary+=` Only ${r.classification.length} of ${r.total_entries} entries agree; the others are unconfirmed.`;
  }
  return {event,summary,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:r.winner,
    session:'sprint',article:r.title,event_date:r.date,resolved_at:null,predicate:p.kind,
    ...(date?{date_constraint:date}:{}),...(d?{driver:d.driver,position:d.position,points:d.points,laps:d.laps}:{}),
    ...(p.kind==='classification'?{classification:r.classification,classification_complete:r.complete,unconfirmed_entries:r.excluded_entries}:{}),
    sources:r.sources,source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-sprint',
    interpretation_scope:'Observed sprint-race final classification only; not qualifying, main-race result, championship clinching or platform settlement.',
    date_scope:'Independently checked sprint calendar day, not a legal/market settlement timestamp.',
    response_text_license:archive.license,snapshot_database_license:archive.license,primary_license:archive.primary_license,
    license_urls:archive.license_urls,attribution:archive.attribution,modifications:archive.modifications,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/sprints',
    source_snapshot_built_at:r.snapshot_built_at||archive.built_at,as_of:new Date().toISOString()};
}
