// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Combined source-checked archive CC BY-SA 4.0; NARA factual summaries CC0 1.0.
import archiveText from './elections-verified.json';
import popularText from './popular-verified.json';
import {resolveElectionShare} from './election-share.mjs';
import {resolvePopularPredicate} from './election-popular.mjs';
const archive=JSON.parse(archiveText);
const popularArchive=JSON.parse(popularText);
// Supplemental evidence never replaces an existing checked popular record.
const records=archive.records.map(r=>{
  const p=popularArchive.records.filter(p=>p.year===r.year);
  return r.popular||p.length!==1?r:{...r,popular:{...p[0],built_at:popularArchive.built_at,attribution:popularArchive.attribution}};
});
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function electionDatabase(){return {...archive,scope:archive.scope+' Additional national popular-vote evidence is in supplemental_popular_archive, with its own build time, edition-specific exclusions and attribution.',supplemental_popular_archive:popularArchive};}
function abstain(event,reason){
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,
    resolved_at:null,sources:[],summary:`Unresolved. ${reason}`,confidence:0.2,
    answered_from:'source-checked-abstention',as_of:new Date().toISOString()};
}
function candidate(record,name){
  const key=norm(name);
  const candidates=record.candidates.filter(c=>[c.name,c.official_name,c.name.split(' ').at(-1)].some(n=>norm(n)===key));
  return candidates.length===1?candidates[0]:null;
}
// Whole dated topic normalization only. No condition or unnamed edition is removed.
const country='(?:US|U\\.?S\\.?|United States|American)';
const datedTopic=`(?:the )?(\\d{4}) ${country} presidential election`;
const count='(?:\\d+|\\d{1,3}(?:,\\d{3})+)';
const compare=(a,op,b)=>op==='exactly'?a===b:op==='at least'?a>=b:op==='at most'?a<=b:op==='more than'?a>b:a<b;
function extendedElection(event,text){
  let m;
  // Move one complete year-after-election topic to the legacy year-first layout.
  const suffix=new RegExp(`(?:the )?${country} presidential election (?:in|of|for) (\\d{4})(?!\\d)`,'i');
  if((m=text.match(suffix))){
    const normalized=text.slice(0,m.index)+`the ${m[1]} US presidential election`+text.slice(m.index+m[0].length);
    const answer=resolveElection(normalized+'?');
    return {...answer,event,election_topic_normalization:normalized+'?',
       topic_scope:'One complete dated national election topic reordered; every other word, condition and negation retained.'};
   }
   const share=resolveElectionShare(event,text,records,resolveElection);
   if(share)return share;
   const popularPredicate=resolvePopularPredicate(event,text,records,resolveElection,candidate);
   if(popularPredicate)return popularPredicate;
  let year,who,opponent=null,negative=false,kind,operator=null,threshold=null;
  if((m=text.match(new RegExp(`^Was ${datedTopic} (not )?won by (.+)$`,'i')))){
    year=Number(m[1]);negative=Boolean(m[2]);who=m[3];kind='win';
  }else if((m=text.match(new RegExp(`^(?:Did|Will|Has) (.+?) (not )?(?:lose|lost) ${datedTopic}$`,'i')))){
    who=m[1];negative=Boolean(m[2]);year=Number(m[3]);kind='lose';
  }else if((m=text.match(new RegExp(`^(?:Did|Will|Has) (.+?) (not )?(beat|defeat|lose to) (.+?)(?: by (exactly|at least|at most|more than|fewer than|less than) (${count}) electoral votes)? in ${datedTopic}$`,'i')))){
    who=m[1];negative=Boolean(m[2]);kind=m[3].toLowerCase()==='lose to'?'lose':'win';opponent=m[4];
    operator=m[5]?.toLowerCase()||null;threshold=m[6]?Number(m[6].replaceAll(',','')):null;year=Number(m[7]);
    if(operator && kind==='lose')return abstain(event,'Only an explicitly named winning electoral-vote margin is supported; a losing margin is not substituted.');
  }else if((m=text.match(new RegExp(`^(?:Did|Will|Has) (.+?) (not )?(?:win|won|receive|received|get) (?:an|the) electoral majority in ${datedTopic}$`,'i')))){
    who=m[1];negative=Boolean(m[2]);year=Number(m[3]);kind='electoral-majority';
  }else if((m=text.match(new RegExp(`^How many electoral votes did (.+?) (?:receive|get|win|earn) in ${datedTopic}$`,'i')))){
    who=m[1];year=Number(m[2]);kind='electoral-vote-count';
  }else if((m=text.match(new RegExp(`^(?:Did|Will) (.+?) (not )?(?:receive|get|win|earn) (at least|at most|more than|fewer than|less than|exactly) (${count}) (electoral|popular) votes in ${datedTopic}$`,'i'))) && m[4].includes(',')){
    const normalized=`Did ${m[1]} ${m[2]||''}receive ${m[3]} ${m[4].replaceAll(',','')} ${m[5]} votes in the ${m[6]} US presidential election?`;
    return {...resolveElection(normalized),event,number_normalization:normalized,
      number_scope:'Only strictly grouped thousands separators in one complete vote-count proposition are removed.'};
  }else return null;
  if(threshold!==null && !Number.isSafeInteger(threshold))return abstain(event,'A safely representable integer electoral-vote margin is required.');
   const matches=records.filter(r=>r.year===year);
   if(matches.length!==1 || year>=new Date().getUTCFullYear())return abstain(event,'One independently checked past national election record is required.');
   const r=matches[0],c=candidate(r,who),other=opponent?candidate(r,opponent):null;
  if(!c || (opponent && (!other || other.name===c.name)))return abstain(event,'The named candidates must match distinct sourced major nominees in this exact election; an unknown candidate is not a NO.');
  const base=resolveElection(`Who won the ${year} US presidential election?`);
  if(!base?.resolved)return {...base,event};
  let yes=kind==='electoral-vote-count' || (kind==='electoral-majority'?c.electoral_votes>=r.electoral_majority:
    kind==='win'?c.name===r.winner:c.name!==r.winner);
  const margin=other?c.electoral_votes-other.electoral_votes:null;
  if(operator)yes=yes&&margin>0&&compare(margin,operator,threshold);
  if(negative)yes=!yes;
  const detail=kind==='electoral-vote-count'?`${c.name} received ${c.electoral_votes} actual electoral votes.`:
    kind==='electoral-majority'?`${c.name} received ${c.electoral_votes} actual electoral votes; the required electoral majority was ${r.electoral_majority}.`:
    operator?`${c.name}: ${c.electoral_votes}; ${other.name}: ${other.electoral_votes}. The signed difference is ${margin} electoral votes; the requested winning margin is ${negative?'not ':''}${operator} ${threshold}.`:
    `${c.name} ${c.name===r.winner?'won':'lost'} the ${year} United States presidential election${other?' against '+other.name:''}.`;
  return {...base,event,resolved_yes:yes,outcome:yes?'yes':'no',predicate:operator?'named-opponent-electoral-margin':kind,
    contender:c.name,negated:negative,...(other?{opponent:other.name}:{}),
    ...(kind==='electoral-vote-count'?{observed_electoral_votes:c.electoral_votes}:{}),
    ...(operator?{electoral_margin:{operator,threshold,observed:margin,unit:'actual electoral votes',relative_to:other.name}}:{}),
    summary:(kind==='electoral-vote-count'?`${c.electoral_votes} electoral votes. `:yes?'Yes. ':'No. ')+detail+' '+base.summary,
    election_predicate_scope:'National result over the two sourced major nominees and actual Electoral College votes; popular votes, pledged electors, nomination, deadlines and platform settlement are not substituted.'};
}
export function resolveElection(event){
  if(event.length>300||/[\x00-\x1f]/.test(event))return null;
  // A named US presidential election, not a market title or arbitrary election.
  if(!/\b(?:US|U\.?S\.?|United States|American) presidential election\b/i.test(event))return null;
  const text=event.trim().replace(/[?.]+$/,'');
  const extended=extendedElection(event,text);
  if(extended)return extended;
  const topic='(?:the )?(\\d{4}) (?:US|U\\.?S\\.?|United States|American) presidential election';
  let match,year,who=null,kind=null,negative=false,comparison=null,threshold=null;
  if((match=text.match(new RegExp('^(?:Who won|What was the (?:result|outcome) of|Resolve (?:the )?(?:outcome of )?) '+topic+'$','i')))){
    year=Number(match[1]);kind='winner';
  }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:win|won) '+topic+'$','i')))){
    who=match[1];negative=Boolean(match[2]);year=Number(match[3]);kind='win';
  }else if((match=text.match(new RegExp('^(?:Did|Will) (.+?) (not )?(?:receive|get|win|earn) (at least|at most|more than|fewer than|less than|exactly) (\\d+) (electoral|popular) votes in '+topic+'$','i')))){
    who=match[1];negative=Boolean(match[2]);comparison=match[3].toLowerCase();threshold=Number(match[4]);year=Number(match[6]);kind=match[5].toLowerCase()+'-votes';
  }else if((match=text.match(new RegExp('^(?:Did|Will|Has) (.+?) (not )?(?:win|won) the popular vote in '+topic+'$','i')))){
    who=match[1];negative=Boolean(match[2]);year=Number(match[3]);kind='popular-win';
  }else return abstain(event,'Only a single national winner or actual Electoral College vote-count proposition is supported. Popular votes, state outcomes, deadlines and platform-specific settlement rules require different evidence.');
   const matches=records.filter(r=>r.year===year);
   if(matches.length!==1)return abstain(event,'No independently checked official result is archived for that election year. No forecast or NO verdict is inferred.');
   const r=matches[0];
  if(r.year>=new Date().getUTCFullYear())return abstain(event,'An archived past election year is required.');
  const c=who?candidate(r,who):null;
  if(who&&!c)return abstain(event,'The candidate must match a unique sourced name or surname for that specific election.');
  let yes=true;
  if(kind==='win')yes=c.name===r.winner;
  if(kind.startsWith('popular')&&!r.popular)return abstain(event,'No independently checked national popular-vote record is archived for that year. Electoral votes cannot substitute for popular votes.');
  if(kind==='popular-win')yes=c.name===r.popular.winner;
  if(kind==='electoral-votes'||kind==='popular-votes'){
    if(!Number.isSafeInteger(threshold))return abstain(event,'The requested vote threshold is outside the safe integer range.');
    const v=kind==='electoral-votes'?c.electoral_votes:r.popular.votes[c.name];
    yes=comparison==='at least'?v>=threshold:comparison==='at most'?v<=threshold:comparison==='more than'?v>threshold:comparison==='exactly'?v===threshold:v<threshold;
  }
  if(negative)yes=!yes;
  const detail=kind==='win'?`${c.name} ${c.name===r.winner?'won':'did not win'} the ${year} United States presidential election.`:
    kind==='popular-win'?`${c.name} ${c.name===r.popular.winner?'won':'did not win'} the national popular-vote plurality in the ${year} United States presidential election.`:
    kind==='popular-votes'?`${c.name} received ${r.popular.votes[c.name]} popular votes in the ${year} United States presidential election; the requested condition is ${negative?'not ':''}${comparison} ${threshold}.`:
    kind==='electoral-votes'?`${c.name} received ${c.electoral_votes} actual electoral votes in the ${year} United States presidential election; the requested condition is ${negative?'not ':''}${comparison} ${threshold}.`:
    `${r.winner} won the ${year} United States presidential election.`;
  const totals=r.candidates.map(c=>`${c.name}: ${c.electoral_votes}`).join('; ');
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner:r.winner,resolved_at:null,predicate:kind,
    summary:(kind==='winner'?'':yes?'Yes. ':'No. ')+detail+` NARA's official Electoral College results: ${totals}. These are actual votes, not pledged electors or popular votes.`,
    participants:r.candidates.map(c=>c.name),electoral_votes:Object.fromEntries(r.candidates.map(c=>[c.name,c.electoral_votes])),
    electoral_majority:r.electoral_majority,electoral_total:r.electoral_total,
    ...(kind.startsWith('popular')?{popular_vote_winner:r.popular.winner,popular_votes:r.popular.votes}:{}),
    sources:kind.startsWith('popular')?[...r.popular.sources,...r.sources]:r.sources,source_url:kind.startsWith('popular')?r.popular.sources[0]:r.sources[0],source_revision:r.source_revision,
    evidence:r.primary_evidence,checked_at:r.checked_at,source_snapshot_built_at:archive.built_at,
    source:'National Archives and Records Administration; independently checked against English Wikipedia',
    answered_from:'cross-checked-nara-wikipedia-archive',confidence:0.9,
    attribution:archive.attribution,response_text_license:'CC-BY-SA-4.0',snapshot_database_license:archive.license,
     database_license_url:archive.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/elections',
     ...(kind.startsWith('popular')&&r.popular.built_at?{
       winner:r.popular.winner,source_revision:r.popular.source_revision,checked_at:r.popular.checked_at,
       source_snapshot_built_at:r.popular.built_at,popular_total_votes:r.popular.total_votes,
       popular_denominator_scope:r.popular.denominator_scope,popular_evidence:r.popular.evidence,
       summary:(yes?'Yes. ':'No. ')+detail+' FEC official national candidate popular votes: '+Object.entries(r.popular.votes).map(([n,v])=>`${n}: ${v}`).join('; ')+`. FEC reported candidate-vote total: ${r.popular.total_votes}. ${r.popular.denominator_scope} National popular-vote plurality is distinct from the Electoral College winner (${r.winner}); no platform market settlement is asserted.`,
       electoral_result_checked_at:r.checked_at,attribution:archive.attribution+' '+r.popular.attribution,
       answered_from:'cross-checked-fec-wikipedia-national-popular-archive',
       source:'Federal Election Commission; independently checked against English Wikipedia; Electoral College identity checked against NARA'
     }:{}),
     settlement_scope:kind.startsWith('popular')&&r.popular.built_at?'Observed national popular votes and plurality under the stated FEC candidate-vote scope; not Electoral College victory, a platform market settlement or an exact certification timestamp.':'Observed national election and actual Electoral College votes; no platform market settlement or exact certification timestamp asserted.',as_of:new Date().toISOString()};
}
