// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Observed final facts: Wikipedia contributors, CC BY-SA 4.0; report cross-checks.
import archiveText from './tennis-verified.json';
import datesText from './tennis-dates.json';
import {calendarDate} from './named-event-date.mjs';
const archive=JSON.parse(archiveText);
const dates=JSON.parse(datesText);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stop=(event,reason)=>({event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources:[],
  summary:`Unresolved. ${reason}`,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
  answered_from:'cross-checked-tennis-abstention',as_of:new Date().toISOString()});
export function tennisDatabase(){return archive;}
export function tennisDateDatabase(){return dates;}
function topic(s){
  const name='(Wimbledon(?: Championships)?|French Open|Roland[- ]Garros|Australian Open|U\\.?S\\.? Open)';
  const division="(men['’]s|women['’]s|gentlemen['’]s|ladies['’]) singles";
  const end='(?: (?:title|final|championship))?';
  s=s.trim().replace(/^the\s+/i,'').replace(/\s+[–-]\s+/g,' ');
  let m=s.match(new RegExp('^(\\d{4}) '+name+' '+division+end+'$','i'));
  if(!m){
    const after=s.match(new RegExp('^'+name+' (\\d{4}) '+division+end+'$','i'));
    if(after)m=[after[0],after[2],after[1],after[3]];
  }
  // Alternate complete title orders. Every form still contains one exact
  // tournament, one explicit edition and one singles division. Anchoring keeps
  // additional years, rounds, opponents, timing and settlement tails intact.
  if(!m){
    const after=s.match(new RegExp('^'+name+' '+division+end+' (?:in )?(\\d{4})$','i'));
    if(after)m=[after[0],after[3],after[1],after[2]];
  }
  if(!m){
    const after=s.match(new RegExp('^'+division+end+' (?:at|in) (?:the )?'+name+' (?:in )?(\\d{4})$','i'));
    if(after)m=[after[0],after[3],after[2],after[1]];
  }
  if(!m){
    const before=s.match(new RegExp('^'+division+end+' (?:at|in) (?:the )?(\\d{4}) '+name+'$','i'));
    if(before)m=[before[0],before[2],before[3],before[1]];
  }
  if(!m){
    const before=s.match(new RegExp('^(\\d{4}) '+division+end+' (?:at|in) (?:the )?'+name+'$','i'));
    if(before)m=[before[0],before[1],before[3],before[2]];
  }
  if(!m)return null;
  return {year:Number(m[1]),tournament:/^Wimbledon/i.test(m[2])?'Wimbledon':/^Australian/i.test(m[2])?'Australian Open':/^U\.?S\.? Open/i.test(m[2])?'US Open':'French Open',
    division:/^(men|gentlemen)/i.test(m[3])?"men's singles":"women's singles"};
}
function parse(event){
  // Expand only bounded leading negative auxiliaries with an explicit verb.
  // The candidate and complete proposition tail are retained; no conditions
  // are stripped, and source identity is checked after parsing as before.
  const s=event.trim().replace(/[?.!]+$/,'')
    .replace(/^Didn['’]t (.+?) (win|beat|defeat|lose|last)\b/i,'Did $1 not $2')
    .replace(/^Hasn['’]t (.+?) (won|beaten|defeated|lost)\b/i,'Has $1 not $2');let m;
  // Every tail is retained in topic() or parsed as an explicit set condition.
  // A future-form historical question is resolved only from a completed record.
  const active='(?:Did|Will) (.+?) (not )?win';
  const perfect='Has (.+?) (not )?won';
  const win='(?:'+active+'|'+perfect+')';
  const winner=m=>({candidate:m[1]||m[3],negative:!!(m[2]||m[4])});
  if((m=s.match(new RegExp('^'+win+' (?:the )?(.+) in straight sets$','i'))))
    return {...winner(m),topic:m[5],predicate:'win-straight-sets'};
  if((m=s.match(new RegExp('^'+win+' (?:the )?(.+) in (\\d+) sets?$','i'))))
    return {...winner(m),topic:m[5],threshold:Number(m[6]),predicate:'win-in-sets'};
  if((m=s.match(new RegExp('^'+win+' (exactly|at least|at most|more than|fewer than|less than) (\\d+) sets? in (?:the )?(.+)$','i'))))
    return {...winner(m),comparison:m[5].toLowerCase(),threshold:Number(m[6]),topic:m[7],predicate:'sets-won'};
  if((m=s.match(new RegExp('^'+win+' the (first|second|third|fourth|fifth) set in (?:the )?(.+)$','i'))))
    return {...winner(m),set_index:['first','second','third','fourth','fifth'].indexOf(m[5].toLowerCase()),topic:m[6],predicate:'set-won'};
  if((m=s.match(/^(?:Did|Will) (?:the )?(.+?) (not )?last (exactly|at least|at most|more than|fewer than|less than) (\d+) sets?$/i)))
    return {topic:m[1],negative:!!m[2],comparison:m[3].toLowerCase(),threshold:Number(m[4]),predicate:'sets-played'};
  if((m=s.match(/^Was (?:the )?(.+?) (not )?won by (.+)$/i)))
    return {topic:m[1],negative:!!m[2],candidate:m[3],predicate:'win'};
  if((m=s.match(/^Has (.+?) (not )?won (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],topic:m[3],predicate:'win'};
  if((m=s.match(/^Has (.+?) (not )?(?:beaten|defeated) (.+?) in (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],opponent:m[3],topic:m[4],predicate:'win'};
  if((m=s.match(/^Has (.+?) (not )?lost to (.+?) in (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],opponent:m[3],topic:m[4],predicate:'lose'};
  // Loss is the winner complement only for a sourced completed two-finalist
  // match. Require the explicit final; other rounds and title-defence claims
  // do not follow from a final record alone.
  if((m=s.match(/^Has (.+?) (not )?lost (?:the )?(.+ final)$/i)))
    return {candidate:m[1],negative:!!m[2],topic:m[3],predicate:'lose'};
  if(/^Will /i.test(s))return parse(s.replace(/^Will /i,'Did '));
  if((m=s.match(/^Did (.+?) (not )?win (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],topic:m[3],predicate:'win'};
  if((m=s.match(/^Did (.+?) (not )?(?:beat|defeat) (.+?) in (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],opponent:m[3],topic:m[4],predicate:'win'};
  if((m=s.match(/^Did (.+?) (not )?lose to (.+?) in (?:the )?(.+)$/i)))
    return {candidate:m[1],negative:!!m[2],opponent:m[3],topic:m[4],predicate:'lose'};
  if((m=s.match(/^Did (.+?) (not )?lose (?:the )?(.+ final)$/i)))
    return {candidate:m[1],negative:!!m[2],topic:m[3],predicate:'lose'};
  if((m=s.match(/^(?:Who won|What was the (?:result|outcome) of) (?:the )?(.+)$/i)))
    return {topic:m[1],negative:false,predicate:'winner'};
  if(topic(s))return {topic:s,negative:false,predicate:'winner'};
  return null;
}
export function resolveTennis(event){
  if(typeof event!=='string')return null;
  if(!/\b(?:Wimbledon|French Open|Roland[- ]Garros|Australian Open|U\.?S\.? Open)\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return stop(event,'A bounded complete tennis proposition is required.');
   // A calendar day is an identity constraint, not prose to discard. Parse one
   // complete suffix; unsupported date/time/settlement tails remain unresolved.
   const suffix=event.trim().replace(/[?.!]+$/,'').match(/^(.+) on (.+)$/i);
   const requestedDate=suffix?calendarDate(suffix[2]):null;
   if(suffix&&!requestedDate)return {...stop(event,'The supplied final date is invalid or includes unsupported additional conditions.'),error:'invalid_event_date'};
   const p=parse(suffix?suffix[1]:event);
   const id=p&&(topic(p.topic)||(requestedDate&&topic(`${requestedDate.slice(0,4)} ${p.topic}`)));
   if(!id)return stop(event,'Identify the edition and singles division with one supported complete title/final proposition; other rounds, doubles, dates and additional conditions are not inferred.');
   if(requestedDate&&(Number(requestedDate.slice(0,4))!==id.year||requestedDate>new Date().toISOString().slice(0,10)))
     return {...stop(event,'The supplied final date disagrees with the named edition or is in the future.'),error:'event_date_mismatch'};
  const records=archive.records.filter(r=>r.year===id.year&&r.tournament===id.tournament&&r.division===id.division);
  if(records.length!==1)return stop(event,'No unique cross-checked completed singles final is available for that edition and division.');
  const r=records[0];
  // Fail closed on incomplete compiled evidence, never supply a default winner.
  if(!r.winner||!r.runner_up||norm(r.winner)===norm(r.runner_up)||!Array.isArray(r.sources)||r.sources.length<2||
     !Array.isArray(r.sets)||r.sets.length<2||!r.score||r.year>new Date().getUTCFullYear())
     return stop(event,'The final record lacks complete source-checked outcome evidence.');
  const required=r.division==="men's singles"?3:2;
  if(r.year>=new Date().getUTCFullYear()||r.sets.length>required*2-1||
    !r.sets.every(s=>Array.isArray(s)&&s.length===2&&s.every(x=>Number.isInteger(x)&&x>=0&&x<=7)&&
      s[0]!==s[1]&&Math.max(...s)>=6&&(Math.max(...s)===7?Math.min(...s)>=5:Math.min(...s)<=4))||
    r.score!==r.sets.map(([a,b])=>`${a}–${b}`).join(', '))
    return stop(event,'The archived edition or base set scores do not establish a completed final.');
  const winnerSets=r.sets.filter(([a,b])=>a>b).length,runnerSets=r.sets.length-winnerSets;
   if(winnerSets!==required||runnerSets>=required||r.sets.at(-1)[0]<r.sets.at(-1)[1]||
     r.sets.slice(0,-1).filter(([a,b])=>a>b).length>=required)
     return stop(event,'The set sequence does not establish the named winner of a complete final.');
   let dated=null;
   if(requestedDate){
     const matches=Array.isArray(dates.records)?dates.records.filter(d=>d?.title===r.title):[];
     if(matches.length!==1)return {...stop(event,'No unique source-checked final date matches this record.'),error:'event_date_unavailable'};
     dated=matches[0];
     if(dated.winner!==r.winner||dated.runner_up!==r.runner_up||dated.score!==r.score||
       typeof dated.event_date!=='string'||calendarDate(dated.event_date)!==dated.event_date||!Array.isArray(dated.sources)||new Set(dated.sources).size<2||
       Number(dated.event_date.slice(0,4))!==r.year)
       return {...stop(event,'The dated evidence does not agree with both finalists, score and edition.'),error:'event_date_unavailable'};
     if(dated.event_date!==requestedDate)
       return {...stop(event,'The supplied date does not match the sourced date of this exact singles final.'),error:'event_date_mismatch'};
   }
  const people=[r.winner,r.runner_up];
  const identify=s=>{const matches=people.filter(x=>norm(x)===norm(s));return matches.length===1?matches[0]:null;};
  const candidate=p.candidate?identify(p.candidate):null;
  if(p.candidate&&!candidate)return stop(event,'The candidate does not match a sourced finalist; the draw or another participant is not inferred.');
  const opponent=p.opponent?identify(p.opponent):null;
  if(p.opponent&&(!opponent||opponent===candidate))return stop(event,'The stated opponent must identify the other sourced finalist.');
  const compare=(observed,requested,comparison)=>comparison==='at least'?observed>=requested:
    comparison==='at most'?observed<=requested:comparison==='more than'?observed>requested:
    /^(?:fewer|less) than$/.test(comparison)?observed<requested:observed===requested;
  if(p.threshold!==undefined&&!Number.isSafeInteger(p.threshold))return stop(event,'The set count is outside the safe integer range.');
  if(p.set_index!==undefined&&p.set_index>=r.sets.length)
    return stop(event,'That set was not played; no winner is inferred for an absent set.');
  let yes=p.predicate==='winner'||(p.predicate==='win'?candidate===r.winner:candidate===r.runner_up);
  let setDetail=null;
  if(p.predicate==='win-straight-sets'||p.predicate==='win-in-sets'){
    yes=candidate===r.winner&&(p.predicate==='win-straight-sets'?runnerSets===0:r.sets.length===p.threshold);
    setDetail={sets_played:r.sets.length,winner_sets:winnerSets,runner_up_sets:runnerSets,
      ...(p.threshold!==undefined?{requested_sets:p.threshold}:{requested_straight_sets:true})};
  }
  if(p.predicate==='sets-won'){
    const observed=candidate===r.winner?winnerSets:runnerSets;
    yes=compare(observed,p.threshold,p.comparison);
    setDetail={sets_played:r.sets.length,contender:candidate,contender_sets_won:observed,
      requested_sets:p.threshold,requested_comparison:p.comparison};
  }
  if(p.predicate==='sets-played'){
    yes=compare(r.sets.length,p.threshold,p.comparison);
    setDetail={sets_played:r.sets.length,requested_sets:p.threshold,requested_comparison:p.comparison};
  }
  if(p.predicate==='set-won'){
    const [a,b]=r.sets[p.set_index];
    yes=candidate===(a>b?r.winner:r.runner_up);
    setDetail={sets_played:r.sets.length,set_number:p.set_index+1,set_winner:a>b?r.winner:r.runner_up,
      set_score_winner_perspective:[a,b]};
  }
  if(p.negative)yes=!yes;
  const result=`${r.winner} defeated ${r.runner_up} ${r.score} to win the ${r.title} title.`;
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:r.winner,runner_up:r.runner_up,
    participants:people,score:r.score,predicate:p.predicate,negative:p.negative,
     summary:(p.candidate||setDetail?(yes?'Yes. ':'No. '):'')+result+
       (dated?` This exact singles final was played on ${dated.event_date}.`:'')+
      (setDetail?` The final lasted ${r.sets.length} sets; ${r.winner} won ${winnerSets} and ${r.runner_up} won ${runnerSets}.`+
        (p.predicate==='set-won'?` Set ${p.set_index+1} was won by ${setDetail.set_winner}; score ${setDetail.set_score_winner_perspective.join('–')} from ${r.winner}'s perspective.`:''):''),
    ...(setDetail?{...setDetail,sets:r.sets,set_scope:'Complete final base game scores per set, listed from the title winner perspective; tie-break points are excluded.'}:{}),
     article:r.article,source_url:r.sources[0],sources:dated?[...new Set([...r.sources,...dated.sources])]:r.sources,source_revision:r.source_revision,
     ...(dated?{event_date:dated.event_date,requested_event_date:requestedDate,date_checked_at:dated.checked_at,
       date_sources:dated.sources,date_source_revision:dated.source_revision,
       date_scope:'Exact completed singles final local calendar day; not publication date, UTC instant or market settlement time.',
       date_edition_inferred:!topic(p.topic)}:{}),
    checked_at:r.checked_at,source_snapshot_built_at:r.source_snapshot_built_at||archive.built_at,resolved_at:null,
    interpretation_scope:'Completed singles title/final only; both finalists exactly identified. Base set scores, not tie-break points. No legal or prediction-market settlement time or rules inferred.',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-wikipedia-tennis-finals',
    attribution:'English Wikipedia contributors, CC BY-SA 4.0, revision linked in sources; final names and base set scores selected and reformatted. Independently published report checked for agreement; no endorsement.',
    response_text_license:'CC-BY-SA-4.0',license_url:archive.license_url,confidence:0.9,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/tennis',as_of:new Date().toISOString()};
}
