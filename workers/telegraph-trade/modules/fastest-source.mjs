// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: F1DB CC BY 4.0 and pinned Wikipedia CC BY-SA 4.0; archive attribution retained.
import text from './fastest-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const person=s=>norm(s).replace(/\b(?:jr|junior)\b/g,'').replace(/\s+/g,' ').trim();
export const fastestDatabase=()=>archive;
function abstain(event,reason,sources=[]){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-fastest-lap-abstention',as_of:new Date().toISOString()};
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  const tail='(?: on lap (\\d{1,3})| with a time of (exactly|at least|at most|more than|less than|fewer than) (\\d{1,6}(?:\\.\\d{1,6})?) seconds?)?';
  if((m=s.match(new RegExp('^(?:Did|Has|Will) (.+?) (not )?(?:set|record|recorded) (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+?)'+tail+'$','i'))) &&
     (m[5]||!/ with a time of /i.test(m[3])))
    return {candidate:m[1],negative:!!m[2],topic:m[3],lap:m[4],operator:m[5]?.toLowerCase(),amount:m[6]};
  // Clock durations are elapsed minutes:seconds, never decimal minutes.
  // Keep the legacy seconds branch above intact for complete-response stability.
  const duration='(?:\\d{1,6}(?:\\.\\d{1,6})? seconds?|\\d{1,3}:[0-5]\\d(?:\\.\\d{1,6})?)';
  const durationTail='(?: on lap (\\d{1,3})| with a time of (exactly|at least|at most|more than|less than|fewer than) ('+duration+'))?';
  if((m=s.match(new RegExp('^(?:Did|Will) (.+?) (not )?(?:have|set|record) (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+?)'+durationTail+'$','i'))) ||
     (m=s.match(new RegExp('^Has (.+?) (not )?had (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+?)'+durationTail+'$','i'))))
    return {candidate:m[1],negative:!!m[2],topic:m[3],lap:m[4],operator:m[5]?.toLowerCase(),duration:m[6]};
  if((m=s.match(new RegExp('^Was (?:the )?fastest lap (not )?(?:set|recorded) by (.+?) (?:in|at|of|for) (?:the )?(.+?)'+durationTail+'$','i'))))
    return {negative:!!m[1],candidate:m[2],topic:m[3],lap:m[4],operator:m[5]?.toLowerCase(),duration:m[6]};
  if((m=s.match(new RegExp('^Was (?:the )?fastest lap(?: time)? (?:in|at|of|for) (?:the )?(.+?) (not )?(exactly|at least|at most|more than|less than|fewer than|under|over|faster than|slower than|no faster than|no slower than) ('+duration+')$','i')))) {
    const word=m[3].toLowerCase();
    const aliases={under:'less than',over:'more than','faster than':'less than','slower than':'more than','no faster than':'at least','no slower than':'at most'};
    return {topic:m[1],negative:!!m[2],operator:aliases[word]||word,raw_operator:word,duration:m[4],kind:'comparison'};
  }
  if((m=s.match(/^Who had (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+)$/i)))return {topic:m[1],kind:'driver'};
  if((m=s.match(/^Who (?:set|recorded) (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+)$/i)))return {topic:m[1],kind:'driver'};
  if((m=s.match(/^What was the fastest lap(?: time)? (?:in|at|of|for) (?:the )?(.+)$/i)))return {topic:m[1],kind:'time'};
  if((m=s.match(/^(?:On which lap|On what lap) was the fastest lap set (?:in|at|of|for) (?:the )?(.+)$/i)))return {topic:m[1],kind:'lap'};
  if((m=s.match(/^(.+?) (?:did (not )?set|set|recorded) (?:the )?fastest lap (?:in|at|of|for) (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],topic:m[3]};
  return null;
}
function micros(s){
  if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(s))return null;
  const [whole,fraction='']=s.split('.');return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
}
function durationMicros(s){
  const seconds=s.match(/^(\d{1,6}(?:\.\d{1,6})?) seconds?$/i);
  if(seconds)return micros(seconds[1]);
  const clock=s.match(/^(\d{1,3}):([0-5]\d)(?:\.(\d{1,6}))?$/);
  if(!clock)return null;
  return (BigInt(clock[1])*60n+BigInt(clock[2]))*1000000n+BigInt((clock[3]||'').padEnd(6,'0'));
}
function compare(a,b,op){
  if(op==='exactly')return a===b;
  if(op==='at least')return a>=b;
  if(op==='at most')return a<=b;
  if(op==='more than')return a>b;
  return a<b;
}
export function resolveFastest(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  if(!/\bGrand Prix\b/i.test(event)||!/(?:\bfastest lap\b|\bfastest-lap\b)/i.test(event))return null;
  const p=parse(event);
  if(!p||[p.topic,p.candidate].filter(Boolean).some(s=>/\b(?:and|or|not|never|qualifying|sprint|practice|points?|pole|grid|before|after|by|unless|until|will)\b/i.test(s)))
    return abstain(event,'A complete final main-race fastest-lap proposition is required; fastest-lap points, extra conditions and settlement rules are not inferred.');
  const topic=p.topic.trim().replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'').replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const matches=archive.records.filter(r=>norm(r.title)===norm(topic));
  if(matches.length!==1)return abstain(event,'No unique agreeing fastest-lap driver, time and lap number are available for this exact race.');
  const r=matches[0];
  if(r.event_date>=new Date().toISOString().slice(0,10))return abstain(event,'The sourced race calendar day must already have ended.',r.sources);
  let id=null,yes=true;
  if(p.candidate){
    const ids=r.participant_ids.filter(id=>{
      const d=archive.drivers[id];return d&&[id,d.name,d.last_name,d.last_name+' '+d.first_name].some(n=>person(n)===person(p.candidate));
    });
    if(ids.length!==1)return abstain(event,'The contender identity is unknown or ambiguous among corroborated race entrants.',r.sources);
    id=ids[0];yes=id===r.fastest_driver_id;
    if(p.lap){
      const lap=Number(p.lap);
      if(!Number.isSafeInteger(lap)||lap<1)return abstain(event,'A positive whole lap number is required.',r.sources);
      yes=yes&&lap===r.fastest_lap_number;
    }
    if(p.operator){
      const line=p.duration?durationMicros(p.duration):micros(p.amount);if(line===null)return abstain(event,'An exact nonnegative seconds threshold is required.',r.sources);
      yes=yes&&compare(BigInt(r.fastest_lap_ms)*1000n,line,p.operator);
    }
    if(p.negative)yes=!yes;
  }
  if(p.kind==='comparison'){
    const line=durationMicros(p.duration);
    if(line===null)return abstain(event,'A nonnegative elapsed duration with valid seconds and at most six fractional digits is required.',r.sources);
    yes=compare(BigInt(r.fastest_lap_ms)*1000n,line,p.operator);
    if(p.negative)yes=!yes;
  }
  const seconds=r.fastest_lap_ms/1000;
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:r.fastest_driver,resolved_at:null,
    winner_scope:'Fastest-lap holder for this proposition; not a claim about the main-race winner.',
    event_date:r.event_date,utc_date:r.utc_date,fastest_driver:r.fastest_driver,fastest_driver_id:r.fastest_driver_id,
    fastest_lap_time:r.fastest_lap_time,fastest_lap_seconds:seconds,fastest_lap_number:r.fastest_lap_number,
    summary:`${p.candidate||p.kind==='comparison'?(yes?'Yes. ':'No. '):''}${r.fastest_driver} set the fastest lap of the ${r.title}: ${r.fastest_lap_time} (${seconds} seconds), on lap ${r.fastest_lap_number}.`+
      (p.candidate?` The complete claim asks whether ${archive.drivers[id].name} ${p.negative?'did not set':'set'} the fastest lap${p.lap?' on lap '+p.lap:''}${p.operator?' with a time of '+p.operator+' '+(p.duration||p.amount+' seconds'):''}.`:'')+
      (p.kind==='comparison'?` The complete claim asks whether that elapsed lap time was ${p.negative?'not ':''}${p.raw_operator} ${p.duration}.`:''),
    predicate:'final-main-race-fastest-lap',
    ...(p.candidate?{comparison:{driver_id:id,negated:p.negative,...(p.lap?{lap_number:Number(p.lap)}:{}),...(p.operator?{operator:p.operator,threshold_seconds:p.duration?Number(durationMicros(p.duration))/1000000:Number(p.amount)}:{})}}:{}),
    ...(p.kind==='comparison'?{comparison:{negated:p.negative,operator:p.operator,threshold_seconds:Number(durationMicros(p.duration))/1000000,duration_input:p.duration},duration_scope:'Elapsed minutes:seconds or explicit seconds; exact integer-microsecond comparison, smaller time is faster.'}:{}),
    interpretation_scope:'Final published main-race fastest-lap identity, elapsed lap time and lap number only. This does not assert race victory, eligibility for a fastest-lap point, qualifying/sprint outcomes, deleted laps or platform settlement.',
    sources:r.sources,source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-fastest-lap',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    license_urls:archive.license_urls,modifications:archive.modifications,source_snapshot_built_at:archive.built_at,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fastest-laps',as_of:new Date().toISOString()};
}
