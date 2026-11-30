// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Closed-calendar policy snapshots and absent announcements over a complete ledger.
import {fomcPeriodDatabase} from './fomc-period.mjs';
const ledger=fomcPeriodDatabase();
const years=new Map(ledger.years.map(y=>[y.year,y]));
const fail=(event,reason)=>({intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,
  sources:[],summary:`Unresolved. ${reason}`,answered_from:'source-checked-fomc-temporal-abstention',as_of:new Date().toISOString()});
const number='\\d{1,3}(?:\\.\\d{1,6})?';
const unit='(?:%|percent|per cent)';
const actor='(?:the )?(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)';
const subject=`(?:${actor}['’]s )?(?:the )?(?:announced )?target range for (?:the )?federal funds rate`;
const pair=`(?<lower>${number})\\s*(?:${unit})?\\s*(?:to|[-–])\\s*(?<upper>${number})\\s*${unit}`;
const comparisons='exactly|at least|at most|above|below|greater than|less than|equal to|more than';
const queryRange=new RegExp(`^(?:Was|Is|Will) ${subject} (?<negative>not )?(?:be )?${pair} (?<snapshot>.+)$`,'i');
const queryBound=new RegExp(`^(?:Was|Is|Will) (?:the )?(?<bound>upper|lower) bound of ${subject} (?<negative>not )?(?:be )?(?<comparison>${comparisons}) (?<threshold>${number})\\s*${unit} (?<snapshot>.+)$`,'i');
const report=new RegExp(`^What (?:was|is) ${subject} (?<snapshot>.+)$`,'i');
function date(s){const t=Date.parse(s);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?s:null;}
function snapshot(raw){
  let m;
  if((m=raw.match(/^at (?:the )?end of (\d{4})$/i)))return {date:`${m[1]}-12-31`,scope:'closed-calendar-year-end'};
  if((m=raw.match(/^at (?:the )?end of Q([1-4]) (\d{4})$/i))){
    const month=Number(m[1])*3;return {date:`${m[2]}-${String(month).padStart(2,'0')}-${month===3||month===12?'31':'30'}`,scope:'closed-calendar-quarter-end'};
  }
  if((m=raw.match(/^at (?:the )?end of (?:the )?(first|second) half of (\d{4})$/i)))return {date:`${m[2]}-${m[1].toLowerCase()==='first'?'06-30':'12-31'}`,scope:'closed-calendar-half-end'};
  if((m=raw.match(/^as of (\d{4}-\d{2}-\d{2})$/i)))return {date:date(m[1]),scope:'latest-announced-policy-as-of-calendar-day'};
  return null;
}
function chronology(day,archive){
  const y=years.get(Number(day.slice(0,4)));if(!y)return null;
  const records=archive.records.filter(r=>r.date.startsWith(day.slice(0,4)));
  if(records.length!==y.statement_dates.length||new Set(records.map(r=>r.date)).size!==records.length||
    !records.every(r=>y.statement_dates.includes(r.date)))return null;
  records.sort((a,b)=>a.date.localeCompare(b.date));
  const initial=archive.records.find(r=>r.date===records[0]?.previous_date);
  if(!initial||initial.date>=y.start)return null;
  if(!records.every((r,i)=>r.previous_date===(i?records[i-1].date:initial.date)&&
    r.previous_range_bps.every((v,j)=>v===[i?records[i-1].target_lower_percent:initial.target_lower_percent,i?records[i-1].target_upper_percent:initial.target_upper_percent][j]*100)))return null;
  return {coverage:y,records,initial};
}
function evidence(c,archive){
  return {sources:[...new Set([c.coverage.catalogue_url,...[c.initial,...c.records].flatMap(r=>r.sources)])],
    coverage:c.coverage,chronology:c.records.map(r=>({date:r.date,action:r.action,change_bps:r.change_bps,
      target_lower_percent:r.target_lower_percent,target_upper_percent:r.target_upper_percent,evidence:r.evidence,sources:r.sources,checked_at:r.checked_at})),
    source_snapshot_built_at:archive.built_at,completeness_checked_at:ledger.built_at,
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    database_license_url:archive.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fomc-periods'};
}
function fixed(s){const [whole,part='']=s.split('.');const n=BigInt(whole)*1000000n+BigInt(part.padEnd(6,'0'));return n<=100000000n?n:null;}
function compare(a,b,op){
  if(['above','greater than','more than'].includes(op))return a>b;
  if(['below','less than'].includes(op))return a<b;
  if(op==='at least')return a>=b;
  if(op==='at most')return a<=b;
  return a===b;
}
export function resolveFomcTemporal(event,archive){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const s=event.trim().replace(/[?.!]+$/,'');let m,kind;
  if((m=s.match(queryRange)))kind='calendar-snapshot-exact-target-range';
  else if((m=s.match(queryBound)))kind='calendar-snapshot-target-bound';
  else if((m=s.match(report)))kind='reported-calendar-snapshot-target-range';
  else return null;
  const g=m.groups,p=snapshot(g.snapshot);if(!p)return null;
  if(!p.date)return fail(event,'The explicit snapshot calendar date is invalid.');
  // Date-only "as of" is a snapshot of announcements, not an intraday effective rate.
  if(p.scope.startsWith('latest-')&&!/\bannounced target range\b/i.test(s))return fail(event,'An as-of day must explicitly ask for the announced target range; a daily effective-rate interpretation is not inferred.');
  if(p.date>=new Date().toISOString().slice(0,10))return fail(event,'The requested snapshot day has not ended; no future or current-day policy is forecast.');
  const c=chronology(p.date,archive);if(!c)return fail(event,'A complete independently checked statement chronology and preceding range are required for this calendar year.');
  const selected=[c.initial,...c.records].filter(r=>r.date<=p.date).at(-1);
  const observed=[selected.target_lower_percent,selected.target_upper_percent].map(v=>fixed(String(v)));
  if(observed.some(v=>v===null))return fail(event,'Exact source target endpoints are required.');
  let yes=true,requestedRange=null,threshold=null;
  if(g.lower!==undefined){
    const requested=[fixed(g.lower),fixed(g.upper)];
    if(requested.some(v=>v===null)||requested[0]>requested[1])return fail(event,'An ordered percentage target range from zero to one hundred is required.');
    yes=requested.every((v,i)=>v===observed[i]);requestedRange=[g.lower,g.upper];
  }
  if(g.threshold!==undefined){threshold=fixed(g.threshold);if(threshold===null)return fail(event,'The percentage threshold must be from zero to one hundred.');yes=compare(observed[g.bound.toLowerCase()==='lower'?0:1],threshold,g.comparison.toLowerCase());}
  if(g.negative)yes=!yes;
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,resolved_at:null,
    snapshot_date:p.date,snapshot_scope:p.scope,event_date:selected.date,target_lower_percent:selected.target_lower_percent,target_upper_percent:selected.target_upper_percent,
    predicate:kind,requested_target_range_percent:requestedRange,requested_target_bound:g.bound?.toLowerCase()||null,
    requested_threshold_percent:g.threshold||null,requested_comparison:g.comparison?.toLowerCase()||null,negated:Boolean(g.negative),
    summary:`${kind.startsWith('reported-')?'':yes?'Yes. ':'No. '}As of the end of ${p.date}, the latest published FOMC target-range announcement was ${selected.target_lower_percent}%–${selected.target_upper_percent}% on ${selected.date}. The complete official statement chronology establishes that no later target-range announcement occurred through the requested day.`,
    ...evidence(c,archive),selected_statement:{date:selected.date,evidence:selected.evidence,sources:selected.sources,checked_at:selected.checked_at},
    answered_from:'complete-cross-checked-fomc-calendar-snapshot',confidence:0.9,
    settlement_scope:'Latest announced policy target endpoints at a closed calendar boundary; not the realized effective federal funds rate, an intraday implementation time or platform settlement.',as_of:new Date().toISOString()};
}
export function resolveAbsentFomcAnnouncement(event,day,kind,negative,archive){
  // "Hold" may describe continuing policy without an announcement; never infer it.
  if(!['cut','raise'].includes(kind)||!date(day)||day>=new Date().toISOString().slice(0,10))return null;
  const c=chronology(day,archive);if(!c||c.records.some(r=>r.date===day))return null;
  const yes=Boolean(negative);
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,resolved_at:null,
    requested_date:day,requested_action:kind,predicate:'absent-dated-target-range-announcement',decision_occurred:false,negated:yes,
    summary:`${yes?'Yes':'No'}. The complete official FOMC statement chronology contains no target-range announcement on ${day}, so no FOMC ${kind==='cut'?'cut':'increase'} was announced on that day.`,
    ...evidence(c,archive),answered_from:'complete-cross-checked-fomc-announcement-absence',confidence:0.9,
    settlement_scope:'Absence of a published FOMC target-range cut/increase announcement on the requested day; not absence of an effective-rate change or continuing policy.',as_of:new Date().toISOString()};
}
