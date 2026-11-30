// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Independently checked FEC/Wikipedia archive: CC BY-SA 4.0.
import archiveText from './states-verified.json';
import historicalText from './states-2020-verified.json';
const archive=JSON.parse(archiveText);
const historical=JSON.parse(historicalText);
const allRecords=[...archive.records,...historical.records];
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function stateDatabase(){return {...archive,scope:archive.scope+' Additional independently checked 2020 statewide records; see edition_metadata for its build time and scope.',records:allRecords,edition_metadata:[{year:2020,built_at:historical.built_at,scope:historical.scope,attribution:historical.attribution}]};}
function abstain(event,reason,sources=[]){
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,
    resolved_at:null,sources,summary:`Unresolved. ${reason}`,confidence:0.2,
    answered_from:'source-checked-abstention',as_of:new Date().toISOString()};
}
function candidate(text,names){
  const found=names.filter(n=>[n,n.split(' ').at(-1)].some(a=>norm(a)===norm(text)));
  return found.length===1?found[0]:null;
}
function voteShare(votes,total,comparison,percent,negative){
  // Compare the exact sourced ratio, not a rounded displayed percentage.
  // Bounded decimal input is converted to integers before any arithmetic.
  const [whole,fraction='']=percent.split('.'),scale=10n**BigInt(fraction.length);
  const threshold=BigInt(whole)*scale+BigInt(fraction||'0');
  if(threshold>100n*scale||!Number.isSafeInteger(votes)||!Number.isSafeInteger(total)||total<=0||votes<0||votes>total)return null;
  const left=BigInt(votes)*100n*scale,right=BigInt(total)*threshold;
  let yes=comparison==='at least'?left>=right:comparison==='at most'?left<=right:comparison==='more than'?left>right:comparison==='exactly'?left===right:left<right;
  if(negative)yes=!yes;
  const rounded=(BigInt(votes)*100000000n*2n+BigInt(total))/(BigInt(total)*2n);
  const displayed=`${rounded/1000000n}.${String(rounded%1000000n).padStart(6,'0')}`;
  return {yes,percent:displayed,votes,total,comparison,threshold_percent:percent,negated:negative,
    comparison_method:'Exact integer cross-multiplication of nominee votes / official FEC total votes; displayed percent rounded to six decimals is never used for the verdict.',
    denominator_scope:'All statewide popular votes in the official FEC record, including other candidates; not two-nominee vote share, electoral votes, turnout or platform settlement.',
    evidence_scope:'Nominee count independently agrees with the cited Wikipedia revision. Exact total-vote denominator is from the cited official FEC workbook and checked by summing its candidate counts; it is not claimed to be independently corroborated to the last vote.'};
}
export function resolveStateElection(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  if(!/\b(?:US|U\.?S\.?|United States|American) presidential election\b/i.test(event))return null;
   // Move only a literal election-edition phrase; every state, condition and
   // opponent word remains present for the complete anchored grammar below.
   const text=event.trim().replace(/[?.]+$/,'').replace(/\b((?:US|U\.?S\.?|United States|American) presidential election) (?:in|of|for) (\d{4})\b/gi,'$2 $1');
  const election='(?:the )?(\\d{4}) (?:US|U\\.?S\\.?|United States|American) presidential election';
  const state='(?:the )?(.+?)';
   const count='(\\d{1,3}(?:,\\d{3})+|\\d+)';
   const compare='(exactly|at least|at most|more than|fewer than|less than)';
   const percent='(\\d{1,3}(?:\\.\\d{1,6})?)\\s*(?:%|percent|per cent)';
   let match,year,stateName,who=null,negative=false,kind='winner',comparison=null,threshold=null,opponent=null,share=null;
   if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:receive|received|get|got|earn|earned) '+compare+' '+percent+' of (?:the )?popular vote in '+state+' in '+election+'$','i')))){
     who=match[1];negative=Boolean(match[2]);comparison=match[3].toLowerCase();threshold=match[4];stateName=match[5];year=Number(match[6]);kind='popular-vote-share';
   }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:receive|received|get|got|earn|earned) '+compare+' '+percent+' of (?:the )?popular vote in '+election+' in '+state+'$','i')))){
     who=match[1];negative=Boolean(match[2]);comparison=match[3].toLowerCase();threshold=match[4];year=Number(match[5]);stateName=match[6];kind='popular-vote-share';
   }else if((match=text.match(new RegExp('^Was '+election+' in '+state+' (not )?won by (.+?)$','i')))){
     year=Number(match[1]);stateName=match[2];negative=Boolean(match[3]);who=match[4];kind='win';
   }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:lose|lost) '+election+' in '+state+'$','i')))){
     who=match[1];negative=Boolean(match[2]);year=Number(match[3]);stateName=match[4];kind='lose';
   }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:beat|defeat|beaten|defeated) (.+?) by '+compare+' '+count+' (?:popular )?votes? in '+state+' in '+election+'$','i')))){
     // A winning margin means a positive signed popular-vote difference, not
     // the absolute margin of a losing contender or any electoral-vote margin.
     who=match[1];negative=Boolean(match[2]);opponent=match[3];comparison=match[4].toLowerCase();threshold=Number(match[5].replace(/,/g,''));stateName=match[6];year=Number(match[7]);kind='winning-margin';
   }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(beat|defeat|beaten|defeated|lose to|lost to) (.+?) in '+state+' in '+election+'$','i')))){
     who=match[1];negative=Boolean(match[2]);kind=/^(?:lose|lost)/i.test(match[3])?'lose':'win';opponent=match[4];stateName=match[5];year=Number(match[6]);
   }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(beat|defeat|beaten|defeated|lose to|lost to) (.+?) in '+election+' in '+state+'$','i')))){
     who=match[1];negative=Boolean(match[2]);kind=/^(?:lose|lost)/i.test(match[3])?'lose':'win';opponent=match[4];year=Number(match[5]);stateName=match[6];
   }else if((match=text.match(new RegExp('^How many (?:popular )?votes did (.+?) (?:receive|get|win|earn) in '+state+' in '+election+'$','i')))){
     who=match[1];stateName=match[2];year=Number(match[3]);kind='observed-popular-votes';
   }else if((match=text.match(new RegExp('^(?:Who won|What was the (?:result|outcome) of|Resolve (?:the )?(?:outcome of )?) '+election+' in '+state+'$','i')))){
    year=Number(match[1]);stateName=match[2];
  }else if((match=text.match(new RegExp('^'+election+' in '+state+'$','i')))){
    year=Number(match[1]);stateName=match[2];
  }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:win|won) '+election+' in '+state+'$','i')))){
    who=match[1];negative=Boolean(match[2]);year=Number(match[3]);stateName=match[4];kind='win';
  }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:win|won) (?:the popular vote in )?'+state+' in '+election+'$','i')))){
    who=match[1];negative=Boolean(match[2]);stateName=match[3];year=Number(match[4]);kind='win';
  }else if((match=text.match(new RegExp('^(?:Did|Will) (.+?) (not )?(?:receive|get|win|earn) (at least|at most|more than|fewer than|less than|exactly) (\\d{1,3}(?:,\\d{3})+|\\d+) (?:popular )?votes in '+state+' in '+election+'$','i')))){
    who=match[1];negative=Boolean(match[2]);comparison=match[3].toLowerCase();threshold=Number(match[4].replace(/,/g,''));stateName=match[5];year=Number(match[6]);kind='popular-votes';
  }else return null;
   // A literal Electoral College majority is a national predicate, not a state.
   // Delegate only this complete phrase; every actual state input keeps its path.
   if(kind==='win' && /^(?:an|the) electoral majority$/i.test(stateName))return null;
   // The optional state-popular-vote prefix can otherwise backtrack and
   // capture "the popular vote" as a state. This complete literal topic is
   // national; its actual winner must be resolved by the national source.
   if(kind==='win' && /^(?:the )?popular vote$/i.test(stateName))return null;
   // FEC's exact two-letter state identifiers are edition-scoped aliases. Do
   // not remove words or interpret a district/condition tail as a state code.
   const stateCode=/^[a-z]{2}$/i.test(stateName.trim())?stateName.trim().toUpperCase():null;
   const records=allRecords.filter(r=>norm(r.state)===norm(stateName)||(stateCode&&r.state_code===stateCode));
   if(!records.length)return abstain(event,'One exact state name, FEC two-letter state code or the District of Columbia is required; counties, districts, compound conditions and platform rules are not supported.');
  const matching=records.filter(r=>r.year===year);
  if(matching.length!==1||matching[0].event_date>=new Date().toISOString().slice(0,10))return abstain(event,'No independently checked settled statewide result is archived for that election year. No forecast or NO verdict is inferred.');
  const r=matching[0],edition=year===2020?historical:archive;
  const names=r.participants||['Donald Trump','Kamala Harris'];
   const c=who?candidate(who,names):null,other=opponent?candidate(opponent,names):null;
   if(who&&!c)return abstain(event,'The contender must match one of the two sourced nominees or a unique sourced surname.');
   if(opponent&&(!other||other===c))return abstain(event,'A named opponent must be the distinct other sourced nominee; missing and unknown identities are not NO.',r.sources);
   let yes=true;
   if(kind==='win')yes=c===r.winner;
   if(kind==='lose')yes=c!==r.winner;
   let observed=null;
   if(kind==='popular-vote-share'){
     if(!r.vote_counts_agree||!r.votes)return abstain(event,'Nominee vote counts disagree between the official FEC workbook and Wikipedia; a precise vote-share predicate is not resolved.',r.sources);
     share=voteShare(r.votes[c],r.total_votes,comparison,threshold,negative);
     if(!share)return abstain(event,'A vote-share threshold must be from 0 to 100 percent, with at most six decimal places, and a valid exact sourced vote total is required.',r.sources);
     yes=share.yes;
   }
   if(['popular-votes','winning-margin','observed-popular-votes'].includes(kind)){
     if(!r.vote_counts_agree||!r.votes)return abstain(event,'Exact vote counts disagree between the official FEC workbook and Wikipedia; only the independently agreeing statewide winner is supported.',r.sources);
     if(kind!=='observed-popular-votes'&&!Number.isSafeInteger(threshold))return abstain(event,'The vote threshold is outside the safe integer range.');
     observed=kind==='winning-margin'?r.votes[c]-r.votes[other]:r.votes[c];
     if(kind!=='observed-popular-votes'){
       yes=comparison==='at least'?observed>=threshold:comparison==='at most'?observed<=threshold:comparison==='more than'?observed>threshold:comparison==='exactly'?observed===threshold:observed<threshold;
       if(kind==='winning-margin')yes=c===r.winner&&observed>0&&yes;
     }
  }
   if(negative&&kind!=='popular-vote-share')yes=!yes;
   const detail=kind==='popular-vote-share'?`${c} received ${share.votes} of ${share.total} statewide popular votes in ${r.state} in the ${year} United States presidential election (${share.percent}%, rounded to six decimals). The complete proposition asks whether ${c} ${negative?'did not ':''}receive ${comparison} ${threshold}% of the popular vote. The verdict compares the exact count ratio, not the displayed percentage. ${r.winner} won the statewide plurality; vote share is not a platform market settlement.`:
     kind==='winning-margin'?`${r.winner} won the statewide popular-vote plurality in ${r.state} in the ${year} United States presidential election. ${c} received ${r.votes[c]} popular votes and ${other} received ${r.votes[other]}; the signed ${c}-minus-${other} difference is ${observed} votes. The complete proposition asks whether ${c} ${negative?'did not ':''}beat ${other} by ${comparison} ${threshold} popular votes; a winning margin requires a positive difference.`:
     kind==='observed-popular-votes'?`${c} received ${observed} popular votes in ${r.state} in the ${year} United States presidential election.`:
     kind==='lose'?`${r.winner} won the statewide popular-vote plurality in ${r.state} in the ${year} United States presidential election. The complete proposition asks whether ${c} ${negative?'did not lose':'lost'}${other?' to '+other:''}.`:
     kind==='popular-votes'?`${c} received ${r.votes[c]} popular votes in ${r.state} in the ${year} United States presidential election; the requested condition is ${negative?'not ':''}${comparison} ${threshold}.`:
    `${r.winner} won the statewide popular-vote plurality in ${r.state} in the ${year} United States presidential election.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner:r.winner,state:r.state,...(stateCode?{state_code:r.state_code,state_identity_scope:'Exact FEC two-letter statewide identifier; not a congressional district.'}:{}),predicate:kind,resolved_at:null,event_date:r.event_date,
    summary:(kind==='winner'?'':yes?'Yes. ':'No. ')+detail,
     ...(r.vote_counts_agree?{popular_votes:r.votes}:{}),participants:names,
     ...(r.vote_count_scope?{vote_count_scope:r.vote_count_scope}:{}),
     ...(opponent?{contender:c,opponent:other}:{}),
     ...(kind==='winning-margin'?{popular_vote_margin:{contender:c,opponent:other,observed,comparison,threshold,negated:negative,scope:'Signed contender-minus-opponent statewide popular votes; requires a genuine plurality win before negation.'}}:{}),
      ...(kind==='observed-popular-votes'?{observed_popular_votes:observed}:{}),
      ...(share?{popular_vote_share:{contender:c,...share},calculation_attribution:'Nominee votes and the official total retained from the cited records; percentage and comparison computed arithmetically, not source-quoted or model-generated.'}:{}),
    sources:r.sources,source_url:r.sources[0],source_revision:r.source_revision,checked_at:r.checked_at,
    source_snapshot_built_at:edition.built_at,answered_from:'cross-checked-fec-state-archive',confidence:0.9,
    source:'Federal Election Commission; independently checked against English Wikipedia',
    attribution:edition.attribution,response_text_license:edition.license,snapshot_database_license:edition.license,
    database_license_url:edition.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/states',
    settlement_scope:'Observed statewide popular-vote plurality only; not national victory, congressional district results, allocation of all electors or platform market settlement. The election date is not a certification timestamp.',as_of:new Date().toISOString()};
}
