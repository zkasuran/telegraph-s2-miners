// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Selected facts: F1DB CC BY 4.0, English Wikipedia CC BY-SA 4.0.
import text from './classifications.json';
import {resolveQualifying} from './qualifying-source.mjs';
import finishText from './finish-status-verified.json';
const archive=JSON.parse(text);
const finishArchive=JSON.parse(finishText);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
const ordinals='first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const number=s=>/^\d+(?:st|nd|rd|th)?$/i.test(s)?Number(s.replace(/\D/g,'')):ordinals.indexOf(s.toLowerCase())+1;
const ordinal=n=>ordinals[n-1]||String(n);
function identity(name,r){
  const matches=r.participant_ids.filter(id=>{
    const p=archive.drivers[id];
    return p && [id,p.name,p.last_name,(p.last_name||'')+' '+(p.first_name||'')].filter(Boolean).some(s=>person(s)===person(name));
  });
  return matches.length===1?matches[0]:null;
}
export const classificationDatabase=()=>archive;
export const finishStatusDatabase=()=>finishArchive;
function abstain(event,reason,sources=[]){
  return {summary:'Unresolved. '+reason,event,outcome:'unresolved',resolved:false,winner:null,
    resolved_at:null,sources,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'classification-source-abstention',as_of:new Date().toISOString()};
}
// Decimal comparisons use exact millionths, including half-points. No rounding
// or implicit Number(null) conversion can turn missing evidence into a result.
function units(value){
  const s=String(value);
  if(!/^\d{1,9}(?:\.\d{1,6})?$/.test(s))return null;
  const [whole,fraction='']=s.split('.');
  return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
}
function compare(actual,line,operator){
  if(operator==='exactly')return actual===line;
  if(operator==='at least')return actual>=line;
  if(operator==='at most')return actual<=line;
  if(operator==='more than')return actual>line;
  return actual<line;
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  if((m=s.match(/^Did (.+?) (not )?finish (ahead of|behind) (.+?) (?:in|at) (?:the )?(.+)$/i)))return {kind:'head-to-head',candidate:m[1],negative:!!m[2],direction:m[3].toLowerCase(),opponent:m[4],topic:m[5]};
  if((m=s.match(/^Was (.+?) (not )?classified (ahead of|behind) (.+?) (?:in|at) (?:the )?(.+)$/i)))return {kind:'head-to-head',candidate:m[1],negative:!!m[2],direction:m[3].toLowerCase(),opponent:m[4],topic:m[5]};
  if((m=s.match(/^Did (.+?) (not )?(score|complete) (exactly|at least|at most|more than|fewer than|less than) (\d{1,9}(?:\.\d{1,6})?) (points?|laps?) (?:in|at) (?:the )?(.+)$/i))){
    const field=m[6].toLowerCase().startsWith('point')?'points':'laps';
    if((field==='points')!==(m[3].toLowerCase()==='score'))return null;
    return {kind:'numeric-'+field,candidate:m[1],negative:!!m[2],operator:m[4].toLowerCase(),amount:m[5],field,topic:m[7]};
  }
  if((m=s.match(/^(?:What (?:were|are) (?:the )?(?:final |race )?(?:results|classification) (?:of|for)|Show (?:the )?(?:final |race )?(?:results|classification) (?:of|for)) (?:the )?(.+)$/i)))return {kind:'classification',topic:m[1]};
  if((m=s.match(/^(?:Where did|In what position did|What position did) (.+?) finish (?:in|at) (?:the )?(.+)$/i)))return {kind:'driver-position',candidate:m[1],topic:m[2]};
  if((m=s.match(/^Who (?:finished|was classified) (\w+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'position',position:number(m[1]),topic:m[2]};
  if((m=s.match(/^Did (.+?) (not )?(?:finish|get classified) (?:in )?(?:the )?top (\d+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'top',candidate:m[1],negative:!!m[2],top:Number(m[3]),topic:m[4]};
  if((m=s.match(/^Did (.+?) (not )?(?:finish|get classified) (\w+) (?:in|at) (?:the )?(.+)$/i)))return {kind:'position',candidate:m[1],negative:!!m[2],position:number(m[3]),topic:m[4]};
  if((m=s.match(/^Was (.+?) (not )?disqualified (?:from|in|at) (?:the )?(.+)$/i)))return {kind:'disqualified',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?retire (?:from|in|at) (?:the )?(.+)$/i)))return {kind:'retired',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?finish (?:the )?race (?:in|at) (?:the )?(.+)$/i)))return {kind:'finished',candidate:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^How many points did (.+?) score (?:in|at) (?:the )?(.+)$/i)))return {kind:'points',candidate:m[1],topic:m[2]};
  if((m=s.match(/^Did (.+?) (not )?score points (?:in|at) (?:the )?(.+)$/i)))return {kind:'scored-points',candidate:m[1],negative:!!m[2],topic:m[3]};
  return null;
}
export function resolveClassification(event){
  const qualifying=resolveQualifying(event);if(qualifying)return qualifying;
  const p=parse(event);if(!p)return null;
  if(!/\bGrand Prix\b/i.test(p.topic))return null;
  if([p.topic,p.candidate,p.opponent].filter(Boolean).some(s=>/\b(?:and|or|never|not|qualifying|sprint|practice|fastest|pole|before|after|by|will)\b/i.test(s)))return abstain(event,'A single supported final-race classification question is required.');
  let topic=p.topic.trim().replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'').replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const matches=archive.records.filter(r=>norm(r.title)===norm(topic));
  if(matches.length!==1)return abstain(event,'No unique independently checked final classification is available.');
  const r=matches[0];if(r.date>new Date().toISOString().slice(0,10))return abstain(event,'The race is in the future.');
  if(p.kind==='position'&&(!Number.isInteger(p.position)||p.position<1||p.position>22))return abstain(event,'The requested classification position is unsupported.',r.sources);
  if(p.kind==='top'&&(!Number.isInteger(p.top)||p.top<1||p.top>r.total_entries))return abstain(event,'The top-N line is outside this sourced race field.',r.sources);
  let driver=null,yes=true,lead='',comparison=null,finishEvidence=null,finishRecord=null;
  if(p.candidate){
    const id=identity(p.candidate,r);
    if(!id)return abstain(event,'The driver identity is unknown or ambiguous among sourced participants.',r.sources);
    driver=r.classification.find(d=>d.driver_id===id);
    if(!driver)return abstain(event,'The independent sources disagree or do not provide a supported final classification for this driver.',r.sources);
    const numeric=Number.isInteger(driver.position);
    if(p.kind==='finished'||(p.kind==='retired'&&numeric)){
      finishRecord=finishArchive.records.find(s=>norm(s.title)===norm(r.title));
      finishEvidence=finishRecord?.entries.find(e=>e.driver_id===id);
      if(!finishEvidence||typeof finishEvidence.retired!=='boolean'||
          finishEvidence.position!==driver.position||finishEvidence.laps!==driver.laps||finishEvidence.points!==driver.points)
        return abstain(event,'Classification alone does not establish finish or retirement; no agreeing explicit status evidence is available.',r.sources);
    }
    if(p.kind==='head-to-head'){
      const otherId=identity(p.opponent,r);
      if(!otherId||otherId===id)return abstain(event,'Two distinct uniquely identified sourced drivers are required.',r.sources);
      const other=r.classification.find(d=>d.driver_id===otherId);
      if(!numeric||!other||!Number.isInteger(other.position))return abstain(event,'Both drivers need independently confirmed numeric final positions; retirement, non-start and disqualification are not ordered.',r.sources);
      yes=p.direction==='ahead of'?driver.position<other.position:driver.position>other.position;
      comparison={kind:'final-classification-order',direction:p.direction,driver:driver.driver,position:driver.position,opponent:other.driver,opponent_position:other.position,negated:p.negative};
    }else if(p.kind.startsWith('numeric-')){
      const actual=typeof driver[p.field]==='number'?units(driver[p.field]):null,line=units(p.amount);
      if(actual===null||line===null||(p.field==='laps'&&(!Number.isSafeInteger(driver.laps)||!/^[0-9]+$/.test(p.amount))))return abstain(event,'A confirmed numeric value and supported exact threshold are required; laps must be whole numbers.',r.sources);
      yes=compare(actual,line,p.operator);
      comparison={kind:'numeric-classification-field',field:p.field,value:driver[p.field],operator:p.operator,threshold:Number(p.amount),negated:p.negative};
    }else if(p.kind==='position')yes=numeric&&driver.position===p.position;
    else if(p.kind==='top')yes=numeric&&driver.position<=p.top;
    else if(p.kind==='disqualified')yes=driver.position==='DSQ';
    else if(p.kind==='finished')yes=!finishEvidence.retired;
    else if(p.kind==='retired'){
      if(!['DNF','DSQ'].includes(driver.position)&&!numeric)return abstain(event,'A non-start or unclassified status cannot be equated with retirement.',r.sources);
      // Numeric classification does not prove the driver took the chequered flag.
      if(numeric)yes=finishEvidence.retired;
      if(driver.position==='DSQ')return abstain(event,'Disqualification and retirement are distinct statuses.',r.sources);
      if(!numeric)yes=driver.position==='DNF';
    }else if(p.kind==='scored-points')yes=driver.points>0;
    if(p.negative)yes=!yes;
    const detail=numeric?`${driver.driver} was classified ${ordinal(driver.position)} (position ${driver.position})`:
      `${driver.driver}'s final classification was ${driver.position==='DSQ'?'disqualified (DSQ)':driver.position==='DNF'?'retired / did not finish (DNF)':driver.position}`;
    lead=(['driver-position','points'].includes(p.kind)?'':yes?'Yes. ':'No. ')+detail+` in the ${r.title}, with ${driver.laps} laps and ${driver.points} points. `;
    if(finishEvidence)lead+=finishEvidence.retired?
      `Both source rows explicitly record retirement (${finishEvidence.retirement_reason}); a numeric classification is not a completed finish. `:
      `Both source rows record a completed finish using a race time or lap gap, not classification alone. `;
    if(comparison?.kind==='final-classification-order')lead+=`${comparison.opponent} was classified ${ordinal(comparison.opponent_position)} (position ${comparison.opponent_position}). The comparison uses final classification, not on-track order or a platform's head-to-head settlement rules. `;
    if(comparison?.kind==='numeric-classification-field')lead+=`The claim asks ${p.negative?'not ':''}${p.operator} ${p.amount} ${p.field}; the recorded value is ${comparison.value}. `;
  }else if(p.kind==='position'){
    driver=r.classification.find(d=>d.position===p.position);
    if(!driver)return abstain(event,'That placing has not been independently confirmed.',r.sources);
    lead=`${driver.driver} was classified ${ordinal(p.position)} (position ${p.position}) in the ${r.title}. `;
  }
  let summary=lead+`${r.winner} won the ${r.title} on ${r.date}.`;
  if(p.kind==='classification'){
    summary+=` Independently agreed final classification: `+r.classification.map(d=>`${d.position}: ${d.driver}`).join(';')+'.';
    if(!r.complete)summary+=` ${r.classification.length} of ${r.total_entries} entries agree; no unified status is asserted for the other ${r.total_entries-r.classification.length}.`;
  }
  return {summary,event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:r.winner,
    resolved_at:r.year===2026?null:r.date,event_date:r.date,utc_date:r.utc_date,predicate:p.kind,
    ...(r.year===2026?{date_scope:'Independently checked race calendar day, not a legal or market settlement timestamp.'}:{}),
    ...(driver?{driver:driver.driver,position:driver.position,points:driver.points,laps:driver.laps}:{}),
    ...(comparison?{comparison}:{}),
    ...(p.kind==='classification'?{classification:r.classification,classification_complete:r.complete,
      unconfirmed_entries:r.excluded_entries.map(e=>({driver_id:e.driver_id,reason:e.reason,primary:e.primary,independent:e.independent?{position:e.independent.position,laps:e.independent.laps,points:e.independent.points}:null}))}:{}),
    sources:r.sources,source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-classification',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    license_urls:archive.license_urls,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/classifications',
    source_snapshot_built_at:r.snapshot_built_at||archive.built_at,
    ...(finishEvidence?{finish_status:finishEvidence.status,retired:finishEvidence.retired,
      finish_status_evidence:finishEvidence,sources:finishRecord.sources,source_revision:finishRecord.source_revision,
      checked_at:finishRecord.checked_at,primary_fetched_at:finishRecord.primary_fetched_at,
      resolved_at:null,date_scope:'Historical race calendar date only; no legal or market settlement timestamp is inferred.',
      source_snapshot_built_at:finishArchive.built_at,modifications:finishArchive.modifications,
      finish_status_database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/finish-status'}:{}),
    as_of:new Date().toISOString()};
}
