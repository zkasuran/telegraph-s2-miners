// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact predicates over existing FEC/Wikipedia counts; no generated facts.
const country='(?:US|U\\.?S\\.?|United States|American)';
const topic=`(?:the )?(\\d{4}) ${country} presidential election`;
const count='(?:\\d+|\\d{1,3}(?:,\\d{3})+)';
const compare=(a,op,b)=>op==='exactly'?a===b:op==='at least'?a>=b:op==='at most'?a<=b:op==='more than'?a>b:a<b;
function abstain(event,reason){
  return {event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources:[],
    summary:`Unresolved. ${reason}`,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-popular-predicate-abstention',as_of:new Date().toISOString()};
}
export function resolvePopularPredicate(event,text,records,resolveElection,findCandidate){
  let m,year,who=null,opponent=null,kind,negative=false,operator=null,threshold=null;
  if((m=text.match(new RegExp(`^Who won the (?:national )?popular vote in ${topic}$`,'i')))){
    year=Number(m[1]);kind='popular-winner';
  }else if((m=text.match(new RegExp(`^How many popular votes did (.+?) (?:receive|get|win|earn) in ${topic}$`,'i')))){
    who=m[1];year=Number(m[2]);kind='popular-vote-count';
  }else if((m=text.match(new RegExp(`^Was the (?:national )?popular vote in ${topic} (not )?won by (.+)$`,'i')))){
    year=Number(m[1]);negative=Boolean(m[2]);who=m[3];kind='popular-win';
  }else if((m=text.match(new RegExp(`^(?:Did|Will|Has) (.+?) (not )?(?:receive|received|get|win|won|earn) (more|fewer|less|the same number of) popular votes (?:than|as) (.+?) in ${topic}$`,'i')))){
    who=m[1];negative=Boolean(m[2]);operator=m[3].toLowerCase();opponent=m[4];year=Number(m[5]);kind='popular-vote-comparison';
    // Comparatives pair with "than"; equality pairs with "as" only.
    const equal=operator==='the same number of';
    if(!new RegExp(` popular votes ${equal?'as':'than'} `,'i').test(text))return abstain(event,'The comparison must use one complete, unambiguous comparative.');
  }else if((m=text.match(new RegExp(`^(?:Did|Will|Has) (.+?) (not )?(beat|defeat|lose to) (.+?) by (exactly|at least|at most|more than|fewer than|less than) (${count}) popular votes in ${topic}$`,'i')))){
    who=m[1];negative=Boolean(m[2]);kind=m[3].toLowerCase()==='lose to'?'popular-losing-margin':'popular-winning-margin';
    opponent=m[4];operator=m[5].toLowerCase();threshold=Number(m[6].replaceAll(',',''));year=Number(m[7]);
  }else return null;
  if(threshold!==null&&!Number.isSafeInteger(threshold))return abstain(event,'An exact safely representable nonnegative integer popular-vote margin is required.');
  const matches=records.filter(r=>r.year===year);
  if(matches.length!==1||year>=new Date().getUTCFullYear())return abstain(event,'One independently verified past national election edition is required.');
  const r=matches[0],p=r.popular;
  if(!p)return abstain(event,'No independently verified popular-vote record is available; electoral votes cannot substitute.');
  const c=who?findCandidate(r,who):null,o=opponent?findCandidate(r,opponent):null;
  if((who&&!c)||(opponent&&(!o||o.name===c.name)))return abstain(event,'Named contenders must match distinct sourced nominees in this exact edition; unknown identities are not NO.');
  const v=c?p.votes[c.name]:null,other=o?p.votes[o.name]:null;
  if((c&&!Number.isSafeInteger(v))||(o&&!Number.isSafeInteger(other)))return abstain(event,'An independently agreeing exact nominee count is required.');
  const base=resolveElection(`Who won the ${year} US presidential election?`);
  if(!base?.resolved)return {...base,event};
  const signed=o?v-other:null;
  const directional=kind==='popular-losing-margin'?-signed:signed;
  let yes=true;
  if(kind==='popular-win')yes=c.name===p.winner;
  else if(kind==='popular-vote-comparison')yes=operator==='more'?signed>0:operator==='the same number of'?signed===0:signed<0;
  else if(kind.endsWith('-margin'))yes=directional>0&&compare(directional,operator,threshold);
  if(negative)yes=!yes;
  const result=`${p.winner} won the national popular-vote plurality in the ${year} United States presidential election.`;
  const counts=Object.entries(p.votes).map(([n,v])=>`${n}: ${v.toLocaleString('en-US')} popular votes`).join('; ')+'.';
  const detail=kind==='popular-vote-count'?`${c.name} received ${v.toLocaleString('en-US')} popular votes.`:
    kind.endsWith('-margin')?`${c.name} received ${v.toLocaleString('en-US')} and ${o.name} ${other.toLocaleString('en-US')} popular votes; the signed difference (${c.name} minus ${o.name}) is ${signed.toLocaleString('en-US')}. The requested ${kind==='popular-losing-margin'?'losing':'winning'} margin is ${negative?'not ':''}${operator} ${threshold.toLocaleString('en-US')}.`:
    kind==='popular-vote-comparison'?`${c.name} received ${v.toLocaleString('en-US')} and ${o.name} ${other.toLocaleString('en-US')} popular votes; their signed difference is ${signed.toLocaleString('en-US')}.`:
    counts;
  const prefix=kind==='popular-winner'?'':kind==='popular-vote-count'?`${v.toLocaleString('en-US')} popular votes. `:yes?'Yes. ':'No. ';
  return {...base,event,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',resolved_yes:yes,outcome:yes?'yes':'no',
    winner:p.winner,electoral_winner:r.winner,popular_vote_winner:p.winner,popular_votes:p.votes,
    predicate:kind,negated:negative,...(c?{contender:c.name}:{}),...(o?{opponent:o.name}:{}),
    ...(kind==='popular-vote-count'?{observed_popular_votes:v}:{}),
    ...(kind.endsWith('-margin')?{popular_vote_margin:{operator,threshold,observed:directional,signed_difference:signed,relative_to:o.name,direction:kind==='popular-losing-margin'?'losing':'winning',unit:'national popular votes'}}:{}),
    ...(kind==='popular-vote-comparison'?{popular_vote_comparison:{operator,observed:v,opponent_votes:other,signed_difference:signed,relative_to:o.name,unit:'national popular votes'}}:{}),
    summary:prefix+result+' '+detail+` The Electoral College winner was ${r.winner}; popular-vote plurality is not an Electoral College result or platform settlement.`,
    sources:[...new Set([...p.sources,...r.sources])],source_url:p.sources[0],source_revision:p.source_revision||r.source_revision,
    checked_at:p.checked_at||r.checked_at,source_snapshot_built_at:p.built_at||base.source_snapshot_built_at,
    popular_evidence:p.evidence,...(p.denominator_scope?{popular_denominator_scope:p.denominator_scope}:{}),
    attribution:base.attribution+(p.attribution?' '+p.attribution:''),
    source:'Federal Election Commission national nominee counts; independently checked against English Wikipedia',
    answered_from:'cross-checked-fec-wikipedia-popular-predicate',
    settlement_scope:'Observed exact national nominee counts and popular-vote plurality only. No electoral-vote margin, state/district allocation, majority, deadline, certification timestamp or platform settlement is inferred.',
    as_of:new Date().toISOString()};
}
