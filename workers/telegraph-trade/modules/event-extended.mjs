// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Fixture database: ODbL 1.0, scores CC0. F1 snapshot: CC BY-SA 4.0.
import fixtureText from './original/fixtures.json';
import raceText from './f1-verified.json';
import leagueText from './league-verified.json';
import {clubKey,clubIdentities} from './club-identity.mjs';
const fixtures=JSON.parse(fixtureText);
const races=JSON.parse(raceText);
const leagues=JSON.parse(leagueText);
const norm=text=>String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const byDate=new Map();
const teamId=clubIdentities(fixtures.aliases);
for(const r of fixtures.records){if(!byDate.has(r.date))byDate.set(r.date,[]);byDate.get(r.date).push(r);}
const today=()=>new Date().toISOString().slice(0,10);
export function unresolved(event,reason,extra={}){
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,
    resolved_at:null,sources:[],summary:`Unresolved. ${reason}`,confidence:0.2,
    answered_from:'source-checked-abstention',as_of:new Date().toISOString(),...extra};
}
function validDate(y,m,d){
  const date=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const value=Date.parse(date);
  return /^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(value)&&new Date(value).toISOString().slice(0,10)===date?date:null;
}
export function datedText(event){
  const months='January February March April May June July August September October November December'.split(' ');
  const pattern=new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|(?:${months.join('|')}) \\d{1,2},? \\d{4}|\\d{1,2} (?:${months.join('|')}) \\d{4})\\b`,'gi');
  const matches=[...event.matchAll(pattern)];
  if(matches.length!==1)return null;
  const original=matches[0][0];let date;
  if(/^\d{4}-/.test(original))date=validDate(...original.split('-'));
  else{
    const words=original.replace(',','').split(' '),month=months.findIndex(x=>x.toLowerCase()===words[/^\d/.test(words[0])?1:0].toLowerCase())+1;
    date=validDate(words[2],month,words[/^\d/.test(words[0])?0:1]);
  }
  return {date,text:event.slice(0,matches[0].index)+'DATE'+event.slice(matches[0].index+original.length)};
}
function fixtureParse(event){
  const dated=datedText(event);if(!dated)return null;
  const text=dated.text.trim().replace(/[?.]+$/,'');let m,kind,teams,negative=false,threshold=null;
  if((m=text.match(/^Did (.+?) (not )?(?:win (?:against|versus|vs\.?) |beat |defeat )(.+?) on DATE$/i))){
    kind='win';teams=[m[1],m[3]];negative=Boolean(m[2]);
  }else if((m=text.match(/^Did (.+?) (not )?lose to (.+?) on DATE$/i))){
    kind='lose';teams=[m[1],m[3]];negative=Boolean(m[2]);
  }else if((m=text.match(/^Did (.+?) (not )?draw (?:with|against) (.+?) on DATE$/i))){
    kind='draw';teams=[m[1],m[3]];negative=Boolean(m[2]);
  }else if((m=text.match(/^Was (.+?) (?:vs\.?|versus|against) (.+?) on DATE a draw$/i))){
    kind='draw';teams=m.slice(1);
  }else if((m=text.match(/^Did both teams score in (.+?) (?:vs\.?|versus|against) (.+?) on DATE$/i))){
    kind='both-score';teams=m.slice(1);
  }else if((m=text.match(/^Were there (over|under) (\d+(?:\.\d+)?) goals in (.+?) (?:vs\.?|versus|against) (.+?) on DATE$/i))){
    kind=m[1].toLowerCase();threshold=Number(m[2]);teams=m.slice(3);
  }else if((m=text.match(/^(?:(?:Who won|What was the (?:final score|result|outcome) of|Resolve (?:the )?(?:outcome of)?)\s+)?(.+?) (?:vs\.?|versus|against) (.+?) on DATE$/i))){
    kind='result';teams=m.slice(1);
  }else return null;
  if(teams.some(t=>/\b(?:not|never|and|or|over|under|goals|will)\b/i.test(t)))return null;
  return {...dated,kind,teams,negative,threshold};
}
export function resolveExtendedFixture(event){
  const p=fixtureParse(event);if(!p)return null;
  if(!p.date||p.date>today())return unresolved(event,'The fixture date is invalid or in the future.');
  const ids=p.teams.map(teamId);
  if(ids.some(x=>!x)||ids[0]===ids[1])return unresolved(event,'Both teams must match unique sourced names.');
  const matches=(byDate.get(p.date)||[]).filter(r=>r.teams.every(t=>ids.includes(clubKey(t))));
  if(matches.length!==1)return unresolved(event,'No unique cross-checked fixture exists for those teams and that date.');
  const r=matches[0],index=r.scores[0]===r.scores[1]?-1:r.scores[0]>r.scores[1]?0:1;
  const winner=index<0?null:r.teams[index],claimedIndex=r.teams.findIndex(t=>clubKey(t)===ids[0]),total=r.scores[0]+r.scores[1];
  let yes;
  if(p.kind==='win')yes=index===claimedIndex;
  else if(p.kind==='lose')yes=index>=0&&index!==claimedIndex;
  else if(p.kind==='draw')yes=index<0;
  else if(p.kind==='both-score')yes=r.scores.every(x=>x>0);
  else if(p.kind==='over'||p.kind==='under'){
    // Integer lines admit a void/push at equality; a boolean alone cannot represent it.
    if(total===p.threshold)return unresolved(event,'The total equals the requested line; market-specific push/void rules are needed.');
    yes=p.kind==='over'?total>p.threshold:total<p.threshold;
  }else yes=index>=0;
  if(p.negative)yes=!yes;
  const result=winner?`${winner} defeated ${r.teams[1-index]} ${r.scores[index]}-${r.scores[1-index]} on ${r.date}.`:
    `${r.teams[0]} and ${r.teams[1]} drew ${r.scores.join('-')} on ${r.date}; neither team won.`;
  const detail=p.kind==='over'||p.kind==='under'?` Total full-time goals: ${total}; the proposition asks ${p.kind} ${p.threshold}.`:
    p.kind==='both-score'?` Both teams scored: ${r.scores.every(x=>x>0)?'yes':'no'}.`:'';
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner,resolved_at:r.date,event_date:r.date,score:r.scores.join('-'),participants:r.teams,
    home_team:r.teams[0],away_team:r.teams[1],home_score:r.scores[0],away_score:r.scores[1],
    league:r.league,season:r.season,predicate:p.kind,summary:(p.kind==='result'?'':yes?'Yes. ':'No. ')+result+detail,
    sources:[r.source,r.checked_against],source_url:r.source,source:'Openfootball, independently checked against OpenLigaDB',
    checked_at:r.checked_at,source_snapshot_built_at:fixtures.built_at,confidence:0.9,
    answered_from:'cross-checked-openfootball-archive',attribution:fixtures.attribution,
    response_text_license:'CC0-1.0',snapshot_database_license:fixtures.license,database_license_url:fixtures.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/database',as_of:new Date().toISOString()};
}
export function resolveExtendedRace(event){
  let text=event.trim().replace(/[?.]+$/,'');let m,topic,kind='winner',candidate=null,negative=false,place=null;
  if((m=text.match(/^Did (.+?) (not )?win (?:the )?(.+ Grand Prix)$/i))){candidate=m[1];negative=Boolean(m[2]);topic=m[3];kind='win';}
  else if((m=text.match(/^Did (.+?) (not )?finish on the podium in (?:the )?(.+ Grand Prix)$/i))){candidate=m[1];negative=Boolean(m[2]);topic=m[3];kind='podium';}
  else if((m=text.match(/^Who finished (second|third) in (?:the )?(.+ Grand Prix)$/i))){place=m[1].toLowerCase()==='second'?2:3;topic=m[2];kind='place';}
  else topic=text.replace(/^(?:Who won|What was the (?:result|outcome) of) (?:the )?/i,'');
  const matches=races.races.filter(r=>norm(r.title)===norm(topic));
  if(matches.length!==1)return null;
  const r=matches[0];if(r.date>today())return unresolved(event,'The race date is in the future.');
  if(candidate&&/\b(?:and|or|never|not)\b/i.test(candidate))return unresolved(event,'A single explicit driver proposition is required.');
  const candidateId=candidate?norm(candidate):null;
  if(candidateId&&!r.participant_ids.some(id=>norm(id)===candidateId))return unresolved(event,'The named driver does not match a sourced race participant.');
  let yes=kind==='win'?norm(r.podium[0])===candidateId:kind==='podium'?r.podium.some(n=>norm(n)===candidateId):true;
  if(negative)yes=!yes;
  const result=`${r.podium[0]} won the ${r.title} on ${r.date}. The settled podium was 1: ${r.podium[0]}, 2: ${r.podium[1]}, 3: ${r.podium[2]}.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner:r.podium[0],resolved_at:r.date,event_date:r.date,podium:r.podium,placed_driver:place?r.podium[place-1]:null,
    predicate:kind,summary:(candidate?(yes?'Yes. ':'No. '):place?`${r.podium[place-1]} finished ${place===2?'second':'third'}. `:'')+result,
    sources:r.sources,source_url:r.sources[0],source_revision:r.source_revision,checked_at:r.checked_at,
    source_snapshot_built_at:races.built_at,answered_from:'cross-checked-f1db-wikipedia-archive',confidence:0.9,
    attribution:'F1DB (https://www.f1db.com), CC BY 4.0; independently checked against English Wikipedia contributors, CC BY-SA 4.0. Names, dates and podium reformatted. No endorsement.',
    response_text_license:'CC-BY-SA-4.0',snapshot_database_license:races.license,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/races',as_of:new Date().toISOString()};
}
export function raceDatabase(){return races;}
export function leagueDatabase(){return leagues;}
export function resolveLeague(event){
  const text=event.trim().replace(/[?.]+$/,'');let m,topic,candidate=null,negative=false;
  if((m=text.match(/^Did (.+?) (not )?win (?:the )?(.+)$/i))){candidate=m[1];negative=Boolean(m[2]);topic=m[3];}
  else topic=text.replace(/^Who won (?:the )?/i,'');
  m=topic.match(/^(\d{4})[-/](\d{2}|\d{4}) (2\.\s*)?Bundesliga$/i);
  if(!m)return null;
  const end=m[2].length===2?Number(m[1].slice(0,2)+m[2]):Number(m[2]);
  if(end!==Number(m[1])+1)return unresolved(event,'The requested season years are not consecutive.');
  const season=m[1]+'-'+String(end).slice(-2),division=m[3]?2:1;
  const matches=leagues.records.filter(r=>r.season===season&&r.division===division);
  if(matches.length!==1)return unresolved(event,'No complete independently verified final season table is available.');
  const r=matches[0];let yes=true;
  if(candidate){
    const id=teamId(candidate);
    if(!id||!r.participants.some(t=>clubKey(t)===id))return unresolved(event,'The named contender is not a sourced participant in that season.');
    yes=id===clubKey(r.winner);if(negative)yes=!yes;
  }
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner:r.winner,resolved_at:null,completed_by:r.last_match_date,season,division,
    summary:(candidate?(yes?'Yes. ':'No. '):'')+`${r.winner} won the ${season} ${division===2?'2. ':''}Bundesliga with ${r.winner_points} points. The complete 306-match season agrees with the independently published final table.`,
    participants:r.participants,points:r.winner_points,sources:r.sources,checked_at:r.checked_at,
    answered_from:'cross-checked-complete-season',confidence:0.9,source_snapshot_built_at:leagues.built_at,
    attribution:'Season scores and computed points: Openfootball, CC0 1.0. Published final table and team aliases: OpenLigaDB, ODbL 1.0. Computed/reformatted, no endorsement.',
    response_text_license:'CC0-1.0',snapshot_database_license:leagues.license,database_license_url:leagues.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/seasons',as_of:new Date().toISOString()};
}
export async function resolveNamedClaim(event,fetchOriginal){
  const text=event.trim().replace(/[?.]+$/,'');let m,topic,candidate,opponent=null,kind,negative=false;
  if((m=text.match(/^Did (.+?) (not )?(?:beat|defeat) (.+?) in (?:the )?(.+)$/i))){
    candidate=m[1];negative=Boolean(m[2]);opponent=m[3];topic=m[4];kind='win';
  }else if((m=text.match(/^Did (.+?) (not )?lose to (.+?) in (?:the )?(.+)$/i))){
    candidate=m[1];negative=Boolean(m[2]);opponent=m[3];topic=m[4];kind='lose';
  }else if((m=text.match(/^(?:Did|Has) (.+?) (not )?(?:win|won) (?:the )?(.+)$/i))){
    candidate=m[1];negative=Boolean(m[2]);topic=m[3];kind='win';
  }else if(/\bUS presidential election\b/i.test(text)){
    const canonical=text.replace(/\bUS presidential election\b/i,'United States presidential election');
    const answer=await fetchOriginal(canonical);return {...answer,event};
  }else return null;
  if([candidate,opponent,topic].filter(Boolean).some(t=>/\b(?:and|or|never|not|over|under|goals|will)\b/i.test(t)))return unresolved(event,'Compound or unsupported propositions cannot be settled as one boolean.');
  topic=topic.replace(/\bUS presidential election\b/i,'United States presidential election');
  const answer=await fetchOriginal('Who won the '+topic+'?');
  if(!answer.resolved)return {...answer,event};
  if(!Array.isArray(answer.participants)||!answer.participants.some(p=>norm(p)===norm(candidate))||
    (opponent&&(!answer.participants.some(p=>norm(p)===norm(opponent))||norm(candidate)===norm(opponent)))){
    return unresolved(event,'The claimed participants do not exactly match sourced event participants.',{sources:answer.sources});
  }
  let yes=kind==='win'?norm(candidate)===norm(answer.winner):norm(candidate)!==norm(answer.winner);
  if(negative)yes=!yes;
  return {...answer,event,outcome:yes?'yes':'no',resolved_yes:yes,predicate:kind,
    summary:(yes?'Yes. ':'No. ')+answer.summary,answered_from:'deterministic-wikipedia-proposition'};
}
