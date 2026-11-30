// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: F1DB CC BY 4.0; Wikipedia CC BY-SA 4.0. Sources retained in archive.
import text from './team-results-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const teamDatabase=()=>archive;
function abstain(event,reason,sources=[]){
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-team-abstention',as_of:new Date().toISOString()};
}
function parse(event){
  const s=event.trim().replace(/[?.!]+$/,'');let m;
  if((m=s.match(/^(?:Did|Has) (.+?) (not )?(?:win|won) (?:the )?(.+)$/i)))return {kind:'win',team:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Was (?:the )?(.+?) (not )?won by (.+)$/i)))return {kind:'win',team:m[3],negative:!!m[2],topic:m[1]};
  if((m=s.match(/^Did (.+?) (not )?finish (?:one-two|1-2) (?:in|at) (?:the )?(.+)$/i)))return {kind:'one-two',team:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?have both drivers on the podium (?:in|at) (?:the )?(.+)$/i)))return {kind:'both-podium',team:m[1],negative:!!m[2],topic:m[3]};
  if((m=s.match(/^Did (.+?) (not )?score (exactly|at least|at most|more than|fewer than|less than) (\d{1,6}(?:\.\d{1,6})?) points? (?:in|at) (?:the )?(.+)$/i)))return {kind:'points',team:m[1],negative:!!m[2],operator:m[3].toLowerCase(),amount:m[4],topic:m[5]};
  return null;
}
function units(n){
  const s=String(n);if(!/^\d{1,6}(?:\.\d{1,6})?$/.test(s))return null;
  const [whole,fraction='']=s.split('.');return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
}
function comparison(a,b,op){
  if(op==='exactly')return a===b;
  if(op==='at least')return a>=b;
  if(op==='at most')return a<=b;
  if(op==='more than')return a>b;
  return a<b;
}
export function resolveTeam(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const p=parse(event.replace(/^Will /i,'Did '));if(!p||! /\bGrand Prix\b/i.test(p.topic))return null;
  const topic=p.topic.trim().replace(/^the\s+/i,'').replace(/^(?:Formula (?:One|1)|F1)\s+/i,'').replace(/^(.+ Grand Prix) in (\d{4})$/i,'$2 $1');
  const matches=archive.records.filter(r=>norm(r.title)===norm(topic));
  let candidates=Object.values(archive.constructors).filter(c=>[c.id,...c.aliases].some(a=>norm(a)===norm(p.team)));
  // Unknown subjects may be a driver: leave existing driver parsing intact.
  if(!candidates.length)return null;
  // Reused names (e.g. RB/Racing Bulls) are disambiguated only by the exact
  // sourced entrants for this race. Never merge identities across seasons.
  if(candidates.length>1&&matches.length===1){
    const entered=new Set(matches[0].teams.map(t=>t.constructor_id));
    candidates=candidates.filter(c=>entered.has(c.id));
  }
  if(candidates.length!==1)return abstain(event,'The constructor name is ambiguous for this exact sourced race.');
  const c=candidates[0];
  if([p.team,p.topic].some(s=>/\b(?:and|or|never|not|qualifying|sprint|practice|fastest|pole|before|after|by|will)\b/i.test(s)))
    return abstain(event,'One complete final main-race team proposition is required; session, timing and market rules are not inferred.');
  if(matches.length!==1)return abstain(event,'No uniquely identified corroborated main-race team record is available.');
  const r=matches[0],t=r.teams.find(t=>t.constructor_id===c.id);
  if(!t||!t.members.length)return abstain(event,'No independently agreeing constructor membership is available for this race.',r.sources);
  if(p.kind!=='win'&&(!t.complete||t.total_entries!==2||t.members.length!==2))
    return abstain(event,'Both team entrants require independently agreeing final records; incomplete membership cannot establish a team total or both-driver result.',r.sources);
  let yes,detail,total=null;
  if(p.kind==='win'){
    if(!r.winner_entry)return abstain(event,'The winning constructor has no agreeing first-place source record.',r.sources);
    yes=r.winner_entry.constructor_id===c.id;
    detail=`${archive.constructors[r.winner_entry.constructor_id].full_name} won through ${r.winner_entry.driver}, classified first.`;
  }else if(p.kind==='one-two'){
    yes=t.members.some(e=>e.position===1)&&t.members.some(e=>e.position===2);
    detail='A one-two requires final positions 1 and 2, after classification changes.';
  }else if(p.kind==='both-podium'){
    yes=t.members.every(e=>Number.isInteger(e.position)&&e.position>=1&&e.position<=3);
    detail='Both entrants must have final numeric positions 1–3.';
  }else{
    const values=t.members.map(e=>units(e.points)),line=units(p.amount);
    if(values.some(v=>v===null)||line===null)return abstain(event,'An exact supported points value is required.',r.sources);
    const actual=values.reduce((a,b)=>a+b,0n);total=Number(actual)/1000000;
    yes=comparison(actual,line,p.operator);
    detail=`The two recorded driver race-point awards sum to ${total}; the proposition asks ${p.negative?'not ':''}${p.operator} ${p.amount}. Sprint points and separate constructor championship deductions are not included.`;
  }
  if(p.negative)yes=!yes;
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,
    winner:r.winner_entry?.driver||null,resolved_at:null,event_date:r.event_date,constructor:c.full_name,constructor_id:c.id,
    summary:`${yes?'Yes':'No'}. ${c.full_name} in the ${r.title}: ${t.members.map(e=>`${e.driver} classified ${e.position}, ${e.points} points`).join('; ')}. ${detail}`,
    predicate:'constructor-'+p.kind,team_members:t.members,team_complete:t.complete,
    ...(p.kind==='points'?{team_race_points:total,comparison:{operator:p.operator,threshold:Number(p.amount),negated:p.negative}}:{}),
    sources:[...r.sources,c.source],source_revision:r.source_revision,checked_at:r.checked_at,primary_fetched_at:r.primary_fetched_at,
    interpretation_scope:'Observed final main-race constructor result only; no platform settlement, qualifying, sprint or championship accounting inferred.',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-f1-constructor-records',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    license_urls:archive.license_urls,modifications:archive.modifications,source_snapshot_built_at:r.snapshot_built_at||archive.built_at,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/teams',as_of:new Date().toISOString()};
}
