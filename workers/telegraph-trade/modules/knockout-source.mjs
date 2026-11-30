// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Openfootball CC0 / Wikipedia CC BY-SA; FIFA reports independently fact-check
// the explicitly listed fields. No FIFA prose/artwork or generated facts.
import text from './knockout-verified.json';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const knockoutDatabase=()=>archive;
const unknown=(event,reason,sources=[])=>({intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,summary:'Unresolved. '+reason,answered_from:'worldcup-knockout-abstention',as_of:new Date().toISOString()});
const identity=(r,s)=>r.aliases.map((a,i)=>a.some(v=>norm(v)===norm(s))?i:-1).filter(i=>i>=0);
function stage(s){
  const map={'final':'Final','semi-final':'Semi-finals','semifinal':'Semi-finals','quarter-final':'Quarter-finals','quarterfinal':'Quarter-finals','round of 16':'Round of 16','third-place match':'Match for third place','match for third place':'Match for third place'};
  return map[s.toLowerCase()]||null;
}
function topic(t){
  // Alternate stage wording only at the end of the complete named event.
  // Edition, participants, predicates and phase restrictions are unchanged.
  t=t.replace(/(\bFIFA World Cup )third[ -]place play[ -]?off$/i,'$1third-place match');
  let m;
  if((m=t.match(/^(?:the )?(\d{4}) FIFA World Cup (final|semi-final|semifinal|quarter-final|quarterfinal|round of 16|third-place match|match for third place)$/i)))return {year:Number(m[1]),stage:stage(m[2])};
  if((m=t.match(/^(.+?) (?:vs\.?|versus) (.+?) on (\d{4}-\d{2}-\d{2}) in (?:the )?FIFA World Cup$/i))){
    const value=Date.parse(m[3]);if(!Number.isFinite(value)||new Date(value).toISOString().slice(0,10)!==m[3])return null;
    return {year:Number(m[3].slice(0,4)),date:m[3],teams:[m[1],m[2]]};
  }
  if((m=t.match(/^(.+?) (?:vs\.?|versus) (.+?) in (?:the )?(\d{4}) FIFA World Cup (final|semi-final|semifinal|quarter-final|quarterfinal|round of 16|third-place match|match for third place)$/i)))return {year:Number(m[3]),stage:stage(m[4]),teams:[m[1],m[2]]};
  return null;
}
export function resolveKnockout(event){
  if(typeof event!=='string'||!/\bFIFA World Cup\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return unknown(event,'Supply one bounded complete match proposition.');
  // Other World Cup editions and non-knockout scopes retain their existing handler.
  if(!/\b(?:2018|2022)\b/.test(event))return null;
  const s=event.trim().replace(/[?.!]+$/,'');let m,t,predicate,who=null,opponent=null,negative=false,scope='match',comparison=null,threshold=null;
  if((m=s.match(/^What was the (?:final )?score of (.+?)(?: (in 90 minutes|including extra time|on penalties))?$/i))){t=m[1];predicate='score';scope=m[2]?.toLowerCase()==='in 90 minutes'?'regulation':m[2]?.toLowerCase()==='on penalties'?'penalties':'goals';}
  else if((m=s.match(/^(?:Did|Will|Has) (.+?) (not )?(?:win|won) (.+?) by (exactly|at least|at most|more than|fewer than) (\d+) goals? (in 90 minutes|including extra time)$/i))){who=m[1];negative=!!m[2];t=m[3];comparison=m[4].toLowerCase();threshold=Number(m[5]);scope=m[6].toLowerCase()==='in 90 minutes'?'regulation':'goals';predicate='winning-margin';}
  else if((m=s.match(/^(?:Who won|What was the (?:result|outcome) of) (.+)$/i))){t=m[1];predicate='winner';}
  else if((m=s.match(/^(?:Did|Will|Has) (.+?) (not )?(?:win|won) (.+?)(?: (in 90 minutes|on penalties))?$/i))){who=m[1];negative=!!m[2];t=m[3];scope=m[4]?.toLowerCase()==='in 90 minutes'?'regulation':m[4]?.toLowerCase()==='on penalties'?'penalties':'match';predicate='win';}
  else if((m=s.match(/^Did (.+?) (not )?(beat|defeat|lose to|draw with) (.+?)(?: (in 90 minutes|including extra time|on penalties))? in (.+)$/i))){who=m[1];negative=!!m[2];predicate=m[3].toLowerCase();opponent=m[4];scope=m[5]?.toLowerCase()==='in 90 minutes'?'regulation':m[5]?.toLowerCase()==='on penalties'?'penalties':m[5]?.toLowerCase()==='including extra time'?'goals':'match';t=m[6];}
  else if((m=s.match(/^Did (.+?) (not )?score (exactly|at least|at most|more than|fewer than) (\d+) goals (in 90 minutes|including extra time) in (.+)$/i))){who=m[1];negative=!!m[2];comparison=m[3].toLowerCase();threshold=Number(m[4]);scope=m[5].toLowerCase()==='in 90 minutes'?'regulation':'goals';t=m[6];predicate='team-goals';}
  else if((m=s.match(/^Were there (exactly|at least|at most|more than|fewer than) (\d+) goals (in 90 minutes|including extra time) in (.+)$/i))){comparison=m[1].toLowerCase();threshold=Number(m[2]);scope=m[3].toLowerCase()==='in 90 minutes'?'regulation':'goals';t=m[4];predicate='total-goals';}
  else return null;
  const p=topic(t);
  if(!p)return unknown(event,'Identify one supported knockout match with an explicit edition and stage or both sourced teams and a complete calendar date. Extra conditions are not dropped.');
  let rows=archive.records.filter(r=>r.year===p.year&&(!p.stage||r.stage===p.stage)&&(!p.date||r.date===p.date));
  if(p.teams)rows=rows.filter(r=>{const a=identity(r,p.teams[0]),b=identity(r,p.teams[1]);return a.length===1&&b.length===1&&a[0]!==b[0];});
  // A contender + opponent also disambiguate stages with several fixtures.
  if(who)rows=rows.filter(r=>identity(r,who).length===1);
  if(opponent)rows=rows.filter(r=>identity(r,opponent).length===1&&identity(r,opponent)[0]!==identity(r,who)[0]);
  if(rows.length!==1)return unknown(event,'No unique agreeing archived match identifies the complete proposition; unknown participants, editions and ambiguous stages are not NO.');
  const r=rows[0],i=who?identity(r,who)[0]:null;
  if(scope==='regulation'&&!r.regulation_confirmed)return unknown(event,'The retained independent official report does not confirm the 90-minute score of this extra-time match.',r.sources);
  if(threshold!==null&&!Number.isSafeInteger(threshold))return unknown(event,'The goal threshold is outside the exact integer range.',r.sources);
  const scores=scope==='regulation'?r.regulation_score:scope==='penalties'?r.penalties:r.score;
  if(predicate==='score'&&!scores)return unknown(event,'No score exists for the requested phase: this match had no penalty shoot-out.',r.sources);
  let yes,goalDifference=null;
  if(predicate==='winner'||predicate==='score')yes=true;
  else if(predicate==='winning-margin'){
    // A signed, positive goal margin is required: losing by N and winning a
    // shoot-out after a drawn goals score are never winning by N goals.
    goalDifference=scores[i]-scores[1-i];
    const within=comparison==='exactly'?goalDifference===threshold:comparison==='at least'?goalDifference>=threshold:comparison==='at most'?goalDifference<=threshold:comparison==='more than'?goalDifference>threshold:goalDifference<threshold;
    yes=goalDifference>0&&within;
  }
  else if(predicate==='win'||predicate==='beat'||predicate==='defeat'||predicate==='lose to'){
    if(scope==='match')yes=r.teams[i]===r.winner;
    else yes=!!scores&&scores[i]>scores[1-i];
    // Losing on penalties is meaningful only if a shoot-out actually occurred.
    if(predicate==='lose to')yes=scope==='match'?r.teams[i]!==r.winner:!!scores&&scores[i]<scores[1-i];
  }else if(predicate==='draw with'){
    if(scope==='match')return unknown(event,'Specify in 90 minutes or including extra time for a draw; a shoot-out winner is distinct from the goals score.',r.sources);
    yes=!!scores&&scores[0]===scores[1];
  }else{
    const v=predicate==='team-goals'?scores[i]:scores[0]+scores[1];
    yes=comparison==='exactly'?v===threshold:comparison==='at least'?v>=threshold:comparison==='at most'?v<=threshold:comparison==='more than'?v>threshold:v<threshold;
  }
  if(negative)yes=!yes;
  const detail=`${r.teams[0]} ${r.score[0]}-${r.score[1]} ${r.teams[1]}${r.extra_time?' after extra time':''}${r.penalties?`; shoot-out ${r.penalties[0]}-${r.penalties[1]} in the same team order`:''}. ${r.winner} won the match on ${r.date}.`;
  const phase=scope==='regulation'?'in 90 minutes':scope==='penalties'?'in the penalty shoot-out':'including extra time';
  const explanation=predicate==='score'?`Requested score ${phase}: ${r.teams[0]} ${scores[0]}-${scores[1]} ${r.teams[1]}. `:predicate==='winning-margin'?`The signed goal difference for ${r.teams[i]} ${phase} is ${goalDifference}; winning by goals requires a positive difference. `:'';
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,
    winner:r.winner,participants:r.teams,event_date:r.date,resolved_at:null,score:r.score.join('-'),team_scores:Object.fromEntries(r.teams.map((t,i)=>[t,r.score[i]])),
    extra_time:r.extra_time,penalty_scores:r.penalties,regulation_scores:r.regulation_score,
    predicate,comparison,threshold_goals:threshold,negated:negative,score_scope:scope,
    ...(predicate==='score'?{requested_score:scores,requested_score_scope:phase}:{}),
    ...(predicate==='winning-margin'?{goal_difference:goalDifference,goal_difference_team:r.teams[i]}:{}),
    summary:`${yes?'Yes':'No'}. ${explanation}${detail}${scope==='regulation'?` The independently confirmed 90-minute score was ${r.regulation_score.join('-')}.`:''} The stated ${predicate} proposition is ${yes?'true':'false'}${negative?' after explicit negation':''}.`,
    sources:r.sources,source_url:r.sources[0],source_revision:r.wiki_revision,checked_at:r.checked_at,source_snapshot_built_at:archive.built_at,
    independent_check_fields:r.fifa_checked_fields,source_independence:archive.source_independence,
    settlement_scope:'Observed match result only, not prediction-platform settlement or a settlement timestamp. Match winner includes a shoot-out; goal totals never include shoot-out kicks. 90-minute fields are exposed only where independently confirmed.',
    answered_from:'source-checked-worldcup-knockout',attribution:archive.attribution,response_text_license:archive.license,license_url:archive.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/knockout',as_of:new Date().toISOString()};
}
