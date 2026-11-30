// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: F1DB CC BY 4.0; independently checked Wikipedia CC BY-SA 4.0.
import archiveText from './f1-expanded.json';
import supplementText from './f1-2019.json';
const originalArchive=JSON.parse(archiveText),supplement=JSON.parse(supplementText);
// Preserve existing records and driver identities. The source-checked historical
// supplement contains only new editions, never replacement or fuzzy results.
const archive={...originalArchive,
  drivers:{...supplement.drivers,...originalArchive.drivers},
  races:[...originalArchive.races,...supplement.races],
  supplements:[...(originalArchive.supplements||[]),{kind:'2019 official-corroborated F1DB race podiums',commit:supplement.commit,built_at:supplement.built_at,records:supplement.races.length,modifications:supplement.modifications}]};
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
export function f1Database(){return archive;}
function abstain(event,reason){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources:[],
    summary:`Unresolved. ${reason}`,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-f1-abstention',as_of:new Date().toISOString()};
}
function identity(candidate,ids,kind='drivers'){
  const key=person(candidate),people=archive[kind];
  const matches=ids.filter(id=>{
    const p=people[id];
    if(!p)return false;
    const names=[id,p.name,p.full_name];
    if(kind==='drivers')names.push(p.last_name);
    return names.filter(Boolean).some(n=>person(n)===key);
  });
  return matches.length===1?matches[0]:null;
}
function topicKey(topic){
  let t=topic.trim().replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'');
  t=t.replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  return norm(t);
}
function parse(event){
  const text=event.trim().replace(/[?.!]+$/,'');let m;
  if((m=text.match(/^(?:Did|Has) (.+?) (not )?(?:win|won) (?:the )?(.+)$/i)))
    return {topic:m[3],candidate:m[1],negative:!!m[2],kind:'win'};
  if((m=text.match(/^Was (?:the )?(.+?) (not )?won by (.+)$/i)))
    return {topic:m[1],candidate:m[3],negative:!!m[2],kind:'win'};
  if((m=text.match(/^Was the winner of (.+ Grand Prix(?: in \d{4})?) (.+)$/i)))
    return {topic:m[1],candidate:m[2],negative:false,kind:'win'};
  if((m=text.match(/^Did (.+?) (not )?finish on the podium (?:in|at) (?:the )?(.+)$/i)))
    return {topic:m[3],candidate:m[1],negative:!!m[2],kind:'podium'};
  if((m=text.match(/^Did (.+?) (not )?finish (second|third) (?:in|at) (?:the )?(.+)$/i)))
    return {topic:m[4],candidate:m[1],negative:!!m[2],kind:'place',place:m[3].toLowerCase()==='second'?2:3};
  if((m=text.match(/^Who finished (second|third) (?:in|at) (?:the )?(.+)$/i)))
    return {topic:m[2],kind:'place',place:m[1].toLowerCase()==='second'?2:3};
  if((m=text.match(/^(?:Who won|What was the (?:result|outcome) of|Resolve (?:the )?outcome of) (?:the )?(.+)$/i)))
    return {topic:m[1],kind:'winner'};
  if(/^\d{4} .+ Grand Prix$/i.test(text))return {topic:text,kind:'winner'};
  return null;
}
function championship(topic){
  const match=topic.trim().replace(/^the\s+/i,'').match(/^(\d{4}) (?:Formula (?:One|1)|F1) (?:World )?(Drivers?|Constructors?)(?:['’])? Championship$/i);
  if(!match)return null;
  const kind=match[2].toLowerCase().startsWith('driver')?'drivers':'constructors';
  return archive.championships.find(r=>r.year===Number(match[1])&&r.kind===kind)||null;
}
export function resolveF1(event){
  // Every F1-looking question stays within this strict grammar: unsupported
  // predicates must not fall through to a winner extractor for another claim.
  const f1=/\bGrand Prix\b|\b(?:Formula (?:One|1)|F1)\b.*\bChampionship\b/i.test(event);
  if(!f1)return null;
  const p=parse(event);
  if(!p || [p.candidate,p.topic].filter(Boolean).some(s=>/\b(?:and|or|never|not|qualifying|sprint|practice|fastest|pole|before|after|by|will)\b/i.test(s)))
    return abstain(event,'A single supported, explicitly identified race or championship proposition is required. Qualifying, sprints and race wins are distinct outcomes.');
  const r=archive.races.find(r=>norm(r.title)===topicKey(p.topic));
  const c=championship(p.topic);
  if(!r&&!c)return abstain(event,'No uniquely identified, independently verified settled F1 record is available for this event.');
  const record=r||c,kind=r?'drivers':c.kind;
  if(c&&!['win','winner'].includes(p.kind))return abstain(event,'Championship podium and placing predicates are not covered by this archive.');
  if(r&&r.date>new Date().toISOString().slice(0,10))return abstain(event,'The race is in the future.');
  const winnerId=r?r.podium_ids[0]:c.winner_id;
  let yes=true,candidateId=null;
  if(p.candidate){
    candidateId=identity(p.candidate,record.participant_ids,kind);
    if(!candidateId)return abstain(event,'The contender name is unknown or ambiguous among the sourced event participants.');
    if(p.kind==='win')yes=candidateId===winnerId;
    else if(p.kind==='podium')yes=r.podium_ids.includes(candidateId);
    else if(p.kind==='place')yes=r.podium_ids[p.place-1]===candidateId;
    if(p.negative)yes=!yes;
  }
  const winner=r?r.podium[0]:c.winner;
  const result=r?`${winner} won the ${r.title} on ${r.date}${r.timezone?' (local calendar date; '+r.utc_date+' UTC)':''}. The settled podium was 1: ${r.podium[0]}, 2: ${r.podium[1]}, 3: ${r.podium[2]}.`:
    `${winner} won the ${c.year} Formula One World ${c.kind==='drivers'?"Drivers'":"Constructors'"} Championship.`;
  const lead=p.candidate?(yes?'Yes. ':'No. '):p.kind==='place'?`${r.podium[p.place-1]} finished ${p.place===2?'second':'third'}. `:'';
  const officialRecord=record.source_kind==='official-corroborated-f1db';
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner,summary:lead+result,
    resolved_at:officialRecord?null:r&&r.year!==2026?r.date:null,sources:record.sources,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    ...(officialRecord?{date_scope:'Independently checked local race calendar day, not a legal or market settlement timestamp.'}:r&&r.year===2026?{date_scope:'Independently checked race calendar day, not a legal or market settlement timestamp.'}:{}),
    event_date:r?r.date:null,utc_date:r?r.utc_date:null,podium:r?r.podium:undefined,
    placed_driver:r&&p.kind==='place'?r.podium[p.place-1]:undefined,predicate:p.kind,
    checked_at:record.checked_at,source_revision:record.source_revision,
    source_snapshot_built_at:record.snapshot_built_at||archive.built_at,answered_from:officialRecord?'cross-checked-f1db-official-archive':'cross-checked-f1db-wikipedia-archive',
    attribution:record.attribution||'F1DB (https://www.f1db.com), CC BY 4.0; independent checks: English Wikipedia contributors, CC BY-SA 4.0. Names, dates and outcomes selected and reformatted; no endorsement.',
     response_text_license:record.response_text_license||'CC-BY-SA-4.0',snapshot_database_license:archive.license,
     license_urls:record.record_license_urls||archive.license_urls,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/f1',as_of:new Date().toISOString()};
}
