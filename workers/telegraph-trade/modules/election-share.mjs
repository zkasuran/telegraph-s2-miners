// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Arithmetic over the existing attributed NARA/FEC/Wikipedia archive only.
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const comparison='(exactly|at least|at most|more than|fewer than|less than)';
const decimal='(\\d{1,3}(?:\\.\\d{1,6})?)\\s*(?:%|percent|per cent)';
const topic='(?:the )?(\\d{4}) (?:US|U\\.?S\\.?|United States|American) presidential election';
const grammar=new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:receive|received|get|got|earn|earned) '+comparison+' '+decimal+' of (?:the )?(popular|electoral) vote in '+topic+'$','i');
function abstain(event,reason,sources=[]){
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources,
    summary:'Unresolved. '+reason,confidence:0.2,answered_from:'source-checked-abstention',as_of:new Date().toISOString()};
}
export function exactShare(votes,total,operator,percent){
  if(!/^\d{1,3}(?:\.\d{1,6})?$/.test(percent)||!['exactly','at least','at most','more than','fewer than','less than'].includes(operator)||
      !Number.isSafeInteger(votes)||!Number.isSafeInteger(total)||total<=0||votes<0||votes>total)return null;
  const [whole,fraction='']=percent.split('.'),scale=10n**BigInt(fraction.length),threshold=BigInt(whole)*scale+BigInt(fraction||'0');
  if(threshold>100n*scale)return null;
  const left=BigInt(votes)*100n*scale,right=BigInt(total)*threshold;
  const yes=operator==='exactly'?left===right:operator==='at least'?left>=right:operator==='at most'?left<=right:operator==='more than'?left>right:left<right;
  const rounded=(BigInt(votes)*100000000n*2n+BigInt(total))/(BigInt(total)*2n);
  return {yes,percent:`${rounded/1000000n}.${String(rounded%1000000n).padStart(6,'0')}`,votes,total,
    comparison:operator,threshold_percent:percent,comparison_method:'Exact integer cross-multiplication; the six-decimal rounded display does not determine YES or NO.'};
}
export function resolveElectionShare(event,text,records,resolveBase){
  const m=text.match(grammar);if(!m)return null;
  const who=m[1],negative=Boolean(m[2]),operator=m[3].toLowerCase(),percent=m[4],basis=m[5].toLowerCase(),year=Number(m[6]);
  const matching=records.filter(r=>r.year===year);
  if(matching.length!==1||year>=new Date().getUTCFullYear())return abstain(event,'No unique independently checked past national election record is archived for that year.');
  const r=matching[0],candidates=r.candidates.filter(c=>[c.name,c.official_name,c.name.split(' ').at(-1)].some(n=>norm(n)===norm(who)));
  if(candidates.length!==1)return abstain(event,'The contender must match one unique sourced major nominee for that election; an unknown nominee is not NO.',r.sources);
  const c=candidates[0];
  if(basis==='popular'&&!r.popular)return abstain(event,'No independently checked national popular-vote counts and exact all-vote denominator are archived for that year. Electoral votes cannot substitute for popular votes.',r.sources);
  // The Electoral College denominator is NARA's reported total, including any
  // faithless/abstained allocation; never the sum of just the two named nominees.
  const votes=basis==='electoral'?c.electoral_votes:r.popular.votes[c.name];
   const total=basis==='electoral'?r.electoral_total:Number(r.popular.total_votes??r.popular.evidence?.totals?.AE53);
  const ratio=exactShare(votes,total,operator,percent);
  if(!ratio)return abstain(event,'A threshold from 0 to 100 percent with at most six decimal places and exact valid source counts is required.',r.sources);
  const base=resolveBase(`Who won the ${year} US presidential election?`);
  if(base?.resolved!==true)return {...base,event};
  const yes=negative?!ratio.yes:ratio.yes;
  const sources=basis==='electoral'?r.sources:[...new Set([...r.popular.sources,...r.sources])];
  const denominatorScope=basis==='electoral'?
    'NARA reported total Electoral College allocation (538), not the sum of the two major nominees, ballots actually cast, pledged electors won, or popular votes. Numerator is this nominee’s actual Electoral College votes.':
     r.popular.denominator_scope||'All national popular votes in the official FEC record, including other candidates and scattered write-ins; not the sum of two major nominees, electoral votes or turnout.';
  return {...base,event,outcome:yes?'yes':'no',resolved_yes:yes,predicate:'national-vote-share',contender:c.name,
    national_vote_share:{basis,...ratio,yes,negated:negative,denominator_scope:denominatorScope},
     summary:`${yes?'Yes':'No'}. ${c.name} received ${votes} ${basis==='electoral'?'actual Electoral College':'national popular'} votes out of ${total} ${basis==='electoral'?'total Electoral College allocation':r.popular.built_at?'FEC-reported national candidate votes':'all national popular votes'} in the ${year} United States presidential election (${ratio.percent}%, rounded to six decimals). The complete proposition asks whether ${c.name} ${negative?'did not ':''}receive ${operator} ${percent}% of the ${basis} vote. The verdict compares the exact source-count ratio, not its rounded display.${basis==='popular'&&r.popular.built_at?' Denominator scope: '+denominatorScope:''}`,
    ...(basis==='popular'?{popular_votes:r.popular.votes,popular_vote_winner:r.popular.winner}:{}),
    sources,source_url:sources[0],source:basis==='electoral'?base.source:'Federal Election Commission; nominee counts independently checked against English Wikipedia; national election identity checked against NARA',
    calculation_attribution:'Exact fraction and threshold verdict computed arithmetically from the cited existing source records; not source-quoted or model-generated.',
    share_evidence_scope:basis==='electoral'?'Nominee actual vote counts agree between NARA and the cited Wikipedia revision. Denominator is NARA’s reported Electoral College total.':'Nominee counts agree between the official FEC workbook and the cited Wikipedia revision. Exact all-vote denominator is from FEC and checked by summing all its candidate categories; it is not independently corroborated to the last vote.',
    attribution:base.attribution+' National percentages and comparisons computed from the existing source counts; Federal Election Commission government facts under 17 USC 105.',
     settlement_scope:'Observed national source-count fraction with its stated denominator; no forecast, platform market settlement, pledged-elector tally, certification timestamp or ballots-cast-only denominator asserted.',
     ...(basis==='popular'&&r.popular.built_at?{
       winner:r.popular.winner,source_revision:r.popular.source_revision,checked_at:r.popular.checked_at,
       source_snapshot_built_at:r.popular.built_at,popular_evidence:r.popular.evidence,
       answered_from:'cross-checked-fec-wikipedia-national-popular-share',attribution:base.attribution+' '+r.popular.attribution,
       share_evidence_scope:'Nominee counts independently agree between the cited official FEC document and Wikipedia revision. The FEC reported candidate-vote denominator is checked by summing every source category; per-edition exclusions are retained, and no independently corroborated exact denominator is claimed.'
     }:{})};
}
