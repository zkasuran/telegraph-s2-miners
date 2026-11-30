// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: Wikipedia contributors, CC BY-SA 4.0. BBC checked locally; no BBC prose.
import text from './referenda-verified.json';
const archive=JSON.parse(text);
export const referendumDatabase=()=>archive;
const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const fail=(event,reason,sources=[])=>({event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources,
  summary:'Unresolved. '+reason,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'source-checked-referendum-abstention',as_of:new Date().toISOString()});
function topic(t){
  let m;
  if((m=t.match(/^(?:the )?(\d{4}) (?:UK|United Kingdom) (?:EU|European Union) membership referendum$/i)))return {id:'eu',year:Number(m[1])};
  if((m=t.match(/^(?:the )?(\d{4}) (?:UK )?Brexit referendum$/i)))return {id:'eu',year:Number(m[1])};
  if((m=t.match(/^(?:the )?(\d{4}) Scottish independence referendum$/i)))return {id:'scotland',year:Number(m[1])};
  if((m=t.match(/^(?:the )?(\d{4}) (?:UK|United Kingdom) (?:alternative vote|AV) referendum$/i)))return {id:'av',year:Number(m[1])};
  return null;
}
export function resolveReferendum(event){
  if(typeof event!=='string'||! /\breferendum\b/i.test(event)||! /\b(?:UK|United Kingdom|EU|European Union|Brexit|Scottish independence)\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return fail(event,'Supply one bounded complete referendum proposition.');
  const s=event.trim().replace(/[?.!]+$/,'');let m,t,predicate,candidate=null,negative=false,comparison=null,threshold=null;
  if((m=s.match(/^(?:Who won|What was the (?:result|outcome) of) (.+)$/i))){t=m[1];predicate='winner';}
  else if((m=s.match(/^(?:Did|Will|Has) (.+?) (not )?(?:win|won) (.+)$/i))){candidate=m[1];negative=!!m[2];t=m[3];predicate='choice-winner';}
  else if((m=s.match(/^Did (.+?) (not )?receive (exactly|at least|at most|more than|fewer than) (\d+) votes in (.+)$/i))){candidate=m[1];negative=!!m[2];comparison=m[3].toLowerCase();threshold=Number(m[4]);t=m[5];predicate='choice-votes';}
  else return fail(event,'Supported scope is a complete dated referendum result, named ballot-choice victory, or integer vote-count proposition.');
  const p=topic(t);
  if(!p)return fail(event,'Identify one supported referendum edition without additional legal, causal, deadline, regional or settlement conditions.');
  if(p.year>new Date().getUTCFullYear())return fail(event,'Future referendums are unresolved.');
  const r=archive.records.find(r=>r.id===p.id&&r.year===p.year);
  if(!r)return fail(event,'No source-checked result exists for this referendum edition; unknown is not NO.');
  let i=null,yes=true;
  if(candidate){
    i=r.choices.findIndex(c=>norm(c)===norm(candidate));
    if(i<0)return fail(event,'The contender must be one sourced ballot choice; unknown contenders are not false.',r.sources);
    yes=r.choices[i]===r.winner;
  }
  if(threshold!==null){
    if(!Number.isSafeInteger(threshold))return fail(event,'Vote thresholds must be exact safe integers.',r.sources);
    const v=r.votes[i];yes=comparison==='exactly'?v===threshold:comparison==='at least'?v>=threshold:comparison==='at most'?v<=threshold:comparison==='more than'?v>threshold:v<threshold;
  }
  if(negative)yes=!yes;
  return {event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:r.winner,resolved_at:null,
    poll_date:r.poll_date,referendum:r.title,ballot_question:r.question,choice_votes:Object.fromEntries(r.choices.map((c,i)=>[c,r.votes[i]])),
    predicate,contender:candidate,negated:negative,comparison,threshold_votes:threshold,
    summary:`${candidate?(yes?'Yes. ':'No. '):''}${r.winner} won the ${r.title}. The recorded ballot-choice totals were ${r.choices.map((c,i)=>`${c}: ${r.votes[i]} votes`).join('; ')}.`,
    sources:r.sources,source_revision:r.wikipedia_revision,checked_at:r.checked_at,source_snapshot_built_at:archive.built_at,
    source_corroboration:r.corroboration,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'source-checked-referendum-archive',
    settlement_scope:'Ballot result only. The poll date is not a declaration or platform settlement time. A referendum vote does not by itself establish legal withdrawal, independence, implementation or a causal effect.',
    attribution:archive.attribution,response_text_license:archive.license,license_url:archive.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/referenda',as_of:new Date().toISOString()};
}
