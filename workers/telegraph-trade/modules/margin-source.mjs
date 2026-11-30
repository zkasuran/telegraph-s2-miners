// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: F1DB CC BY 4.0; Wikipedia CC BY-SA 4.0. Pinned evidence in archive.
import text from './margins-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
export const marginDatabase=()=>archive;
function abstain(event,reason,sources=[]){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-margin-abstention',as_of:new Date().toISOString()};
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  const line='(exactly|at least|at most|more than|less than|fewer than) (\\d{1,6}(?:\\.\\d{1,6})?) seconds?';
  if((m=s.match(new RegExp('^(?:Did|Has|Will) (.+?) (not )?(?:win|won) (?:the )?(.+) by '+line+'$','i'))))
    return {candidate:m[1],negative:!!m[2],topic:m[3],operator:m[4].toLowerCase(),amount:m[5]};
  if((m=s.match(new RegExp('^(?:Did|Has|Will) (.+?) (not )?(?:win|won) by '+line+' (?:in|at) (?:the )?(.+)$','i'))))
    return {candidate:m[1],negative:!!m[2],operator:m[3].toLowerCase(),amount:m[4],topic:m[5]};
  if((m=s.match(/^What was the winning margin (?:of|in|for) (?:the )?(.+)$/i)))return {topic:m[1],kind:'margin'};
  return null;
}
function micros(s){
  if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(s))return null;
  const [whole,fraction='']=s.split('.');return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
}
function compare(a,b,op){
  if(op==='exactly')return a===b;
  if(op==='at least')return a>=b;
  if(op==='at most')return a<=b;
  if(op==='more than')return a>b;
  return a<b;
}
export function resolveMargin(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  // Own only time-margin language, leaving plain race/winner parsing unchanged.
  if(!/\bGrand Prix\b/i.test(event)||!/(?:\bwinning margin\b|\b(?:win|won)\b.+\bby\b.+\bseconds?\b)/i.test(event))return null;
  const p=parse(event);
  if(!p||[p.topic,p.candidate].filter(Boolean).some(s=>/\b(?:and|or|never|not|qualifying|sprint|practice|fastest|pole|grid|before|after|by|unless|until|will)\b/i.test(s)))
    return abstain(event,'One complete final main-race winning-time-margin proposition is required; extra conditions and platform rules are not inferred.');
  const topic=p.topic.trim().replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'').replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const matches=archive.records.filter(r=>norm(r.title)===norm(topic));
  if(matches.length!==1)return abstain(event,'No unique agreeing final top-two elapsed times and margin are available for this exact race.');
  const r=matches[0];
  if(r.event_date>=new Date().toISOString().slice(0,10))return abstain(event,'The recorded race calendar day must already have ended.',r.sources);
  let id=null,yes=true;
  if(p.candidate){
    const ids=r.participant_ids.filter(id=>{
      const d=archive.drivers[id];
      return d&&[id,d.name,d.last_name,d.last_name+' '+d.first_name].some(name=>person(name)===person(p.candidate));
    });
    if(ids.length!==1)return abstain(event,'The driver identity is unknown or ambiguous among corroborated race entrants.',r.sources);
    id=ids[0];const line=micros(p.amount);
    if(line===null)return abstain(event,'An exact supported nonnegative seconds threshold is required.',r.sources);
    yes=id===r.winner_id&&compare(BigInt(r.margin_ms)*1000n,line,p.operator);
    if(p.negative)yes=!yes;
  }
  const seconds=r.margin_ms/1000;
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:r.winner,resolved_at:null,
    event_date:r.event_date,utc_date:r.utc_date,runner_up:r.runner_up,winning_margin_seconds:seconds,
    winner_elapsed_time:r.winner_elapsed,runner_up_elapsed_time:r.runner_up_elapsed,
    summary:`${p.candidate?(yes?'Yes. ':'No. '):''}${r.winner} won the ${r.title}; ${r.runner_up} was classified second. Their final elapsed-time difference was ${seconds} seconds (${r.winner_elapsed} versus ${r.runner_up_elapsed}).`+
      (p.candidate?` The complete claim asks whether ${archive.drivers[id].name} ${p.negative?'did not win':'won'} by ${p.operator} ${p.amount} seconds.`:''),
    predicate:'final-race-winning-time-margin',
    ...(p.candidate?{comparison:{driver_id:id,operator:p.operator,threshold_seconds:Number(p.amount),negated:p.negative}}:{}),
    interpretation_scope:'Final classified first-versus-second elapsed-time margin only. Lap gaps, unadjusted disqualification gaps, explicit time penalties, on-track order and platform settlement are not inferred.',
    sources:r.sources,source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-final-time-margin',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    license_urls:archive.license_urls,modifications:archive.modifications,source_snapshot_built_at:archive.built_at,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/margins',as_of:new Date().toISOString()};
}
