// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Complete target-range predicates over unchanged, independently checked statements.
// An announced target range is never treated as an effective daily rate.
const number='\\d+(?:\\.\\d{1,6})?';
const unit='(?:%|percent|per cent)';
const actor='(?:the )?(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)';
const target='(?:the )?target range for (?:the )?federal funds rate';
const owner=`(?:${actor}['’]s )?`;
const subject=owner+target;
const pair=`(?<lower>${number})\\s*(?:${unit})?\\s*(?:to|[-–])\\s*(?<upper>${number})\\s*${unit}`;
const comparisons='exactly|at least|at most|above|below|greater than|less than|equal to|more than';
const fail=(event,reason)=>({intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,
  resolved_at:null,sources:[],summary:`Unresolved. ${reason}`,confidence:0.2,
  answered_from:'source-checked-abstention',as_of:new Date().toISOString()});
function fixed(text){
  if(!new RegExp(`^${number}$`).test(text))return null;
  const [whole,fraction='']=text.split('.');const value=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));
  return value<=100000000n?value:null;
}
function compare(a,b,op){
  if(['above','greater than','more than'].includes(op))return a>b;
  if(['below','less than'].includes(op))return a<b;
  if(op==='at least')return a>=b;
  if(op==='at most')return a<=b;
  return a===b;
}
export function resolveFomcRange(event,archive,byDate,dateInput){
  if(typeof event!=='string'||! /\b(?:target range|upper bound|lower bound)\b/i.test(event)||
    ! /\b(?:federal funds rate|Fed|Federal Reserve|FOMC|Federal Open Market Committee)\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return fail(event,'The event input is invalid.');
  const dated=dateInput(event);if(!dated)return null;
  const s=dated.text.trim().replace(/[?.]+$/,'').replace(/\bat (?:the |its )?DATE (?:FOMC )?meeting$/i,'on DATE');
  let m,predicate,negative=false,requestedRange=null,threshold=null,comparison=null,bound=null,action=null;
  if(new RegExp(`^What (?:was|is) ${subject} (?:on|in) DATE$`,'i').test(s))predicate='target-range';
  else if((m=s.match(new RegExp(`^(?:Was|Is|Will) ${subject} (?<negative>not )?(?:be )?${pair} (?:on|in) DATE$`,'i')))){
    predicate='exact-target-range';negative=Boolean(m.groups.negative);requestedRange=[m.groups.lower,m.groups.upper];
  }else if((m=s.match(new RegExp(`^(?:Was|Is|Will) (?:the )?(?<bound>upper|lower) bound of ${subject} (?<negative>not )?(?:be )?(?<comparison>${comparisons}) (?<threshold>${number})\\s*${unit} (?:on|in) DATE$`,'i')))){
    bound=m.groups.bound.toLowerCase();predicate=`target-${bound}-threshold`;negative=Boolean(m.groups.negative);
    comparison=m.groups.comparison.toLowerCase();threshold=m.groups.threshold;
  }else if((m=s.match(new RegExp(`^(?:Did|Will|Has) ${actor} (?<negative>not )?(?<verb>cut|lower|reduce|raise|hike|increase|hold|maintain|keep|leave|set) ${target} (?<preposition>at|to) ${pair} (?:on|in) DATE$`,'i')))){
    const verb=m.groups.verb.toLowerCase();action={cut:'cut',lower:'cut',reduce:'cut',raise:'raise',hike:'raise',increase:'raise',hold:'hold',maintain:'hold',keep:'hold',leave:'hold',set:'set'}[verb];
    // "hold ... to" and "cut ... at" do not specify the new target unambiguously.
    if((action==='hold'&&m.groups.preposition.toLowerCase()!=='at')||
      (['cut','raise','set'].includes(action)&&m.groups.preposition.toLowerCase()!=='to'))return null;
    predicate='action-target-range';negative=Boolean(m.groups.negative);requestedRange=[m.groups.lower,m.groups.upper];
  }else return null;
  if(dated.date>new Date().toISOString().slice(0,10))return fail(event,'The requested decision is in the future.');
  const r=byDate.get(dated.date);if(!r)return fail(event,'No independently agreeing FOMC target-rate decision is archived on that date.');
  const observed=[r.target_lower_percent,r.target_upper_percent].map(v=>fixed(String(v)));
  if(observed.some(v=>v===null))return fail(event,'The source target range is not representable exactly.');
  let yes=true;
  if(requestedRange){
    const requested=requestedRange.map(fixed);
    if(requested.some(v=>v===null)||requested[0]>requested[1])return fail(event,'Specify an ordered target range with percentage endpoints from zero to one hundred and at most six decimal places.');
    yes=requested.every((v,i)=>v===observed[i]);
    if(action&&action!=='set')yes=yes&&action===r.action;
  }
  if(threshold!==null){
    const requested=fixed(threshold);if(requested===null)return fail(event,'The percentage threshold is outside the supported range.');
    yes=compare(observed[bound==='lower'?0:1],requested,comparison);
  }
  if(negative)yes=!yes;
  const change=r.action==='hold'?'maintained':r.action==='cut'?'lowered':'raised';
  const description=`The FOMC ${change} the federal funds target range ${r.action==='hold'?'at':'to'} ${r.target_lower_percent}%–${r.target_upper_percent}% in its ${r.date} announcement.`;
  const detail=bound?` Its ${bound} bound was ${bound==='lower'?r.target_lower_percent:r.target_upper_percent}%; the complete proposition asks ${negative?'not ':''}${comparison} ${threshold}%.`:'';
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,
    resolved_at:null,event_date:r.date,decision:r.action,change_bps:r.change_bps,
    target_lower_percent:r.target_lower_percent,target_upper_percent:r.target_upper_percent,
    predicate,requested_target_range_percent:requestedRange?.map(Number)??null,
    requested_target_bound:bound,requested_threshold_percent:threshold===null?null:Number(threshold),requested_comparison:comparison,
    requested_action:action,negated:negative,summary:(predicate==='target-range'?'':yes?'Yes. ':'No. ')+description+detail,
    evidence:r.evidence,sources:r.sources,source_url:r.sources[0],checked_at:r.checked_at,
    source_snapshot_built_at:archive.built_at,answered_from:'cross-checked-fomc-target-range-archive',confidence:0.9,
    comparison_scope:'Exact decimal comparison of the announced target endpoints; displayed or rounded effective rates are not used.',
    settlement_scope:'Observed dated FOMC announcement only; intraday effective rate, implementation time and platform-specific market settlement are not asserted.',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    database_license_url:archive.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fomc',
    as_of:new Date().toISOString()};
}
