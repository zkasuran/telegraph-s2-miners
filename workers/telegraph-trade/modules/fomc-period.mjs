// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Arithmetic over public, independently checked statements. No model answers.
import text from './fomc-periods.json';
const ledger=JSON.parse(text);
const complete=new Map(ledger.years.map(y=>[y.year,y]));
export const fomcPeriodDatabase=()=>ledger;
const fail=(event,reason)=>({intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,
  sources:[],summary:`Unresolved. ${reason}`,answered_from:'source-checked-fomc-period-abstention',as_of:new Date().toISOString()});
const months='January February March April May June July August September October November December'.split(' ');
const datePattern=`(?:\\d{4}-\\d{2}-\\d{2}|(?:${months.join('|')}) \\d{1,2},? \\d{4}|\\d{1,2} (?:${months.join('|')}) \\d{4})`;
function date(raw){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(raw)){
    const p=raw.replace(',','').split(' '),first=/^\d/.test(p[0]);
    const month=months.findIndex(m=>m.toLowerCase()===p[first?1:0]?.toLowerCase())+1;
    if(!month)return null;
    raw=`${p[2]}-${String(month).padStart(2,'0')}-${p[first?0:1].padStart(2,'0')}`;
  }
  const t=Date.parse(raw);
  return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===raw?raw:null;
}
export function parseFomcPeriod(s){
  let m;
  if((m=s.match(/^(?:in|during) (\d{4})$/i)))return {start:`${m[1]}-01-01`,end:`${m[1]}-12-31`,kind:'closed-calendar-year'};
  if((m=s.match(/^(?:in|during) Q([1-4]) (\d{4})$/i))){
    const q=Number(m[1]),year=m[2],month=q*3;
    return {start:`${year}-${String(month-2).padStart(2,'0')}-01`,end:`${year}-${String(month).padStart(2,'0')}-${q===1||q===4?'31':'30'}`,kind:'closed-calendar-quarter'};
  }
  if((m=s.match(/^(?:in|during) the (first|second) half of (\d{4})$/i)))return {
    start:`${m[2]}-${m[1].toLowerCase()==='first'?'01':'07'}-01`,end:`${m[2]}-${m[1].toLowerCase()==='first'?'06-30':'12-31'}`,kind:'closed-calendar-half'};
  if((m=s.match(new RegExp(`^from (${datePattern}) through (${datePattern})$`,'i'))))return {start:date(m[1]),end:date(m[2]),kind:'inclusive-calendar-days'};
  if((m=s.match(new RegExp(`^(before|by) (${datePattern}) (?:in|during) (\\d{4})$`,'i')))){
    const d=date(m[2]);
    if(!d||d.slice(0,4)!==m[3])return {start:null,end:null};
    return {start:`${m[3]}-01-01`,end:m[1].toLowerCase()==='before'?new Date(Date.parse(d)-86400000).toISOString().slice(0,10):d,
      kind:m[1].toLowerCase()==='before'?'exclusive-deadline-with-explicit-year-start':'inclusive-deadline-with-explicit-year-start',deadline:d};
  }
  return null;
}
const actor='(?:the )?(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)';
const rate='(?:interest rates?|rates?|(?:the )?(?:federal funds |target )?(?:interest )?rates?|(?:the )?target range for the federal funds rate)';
const verb='cut|lower|reduce|raise|hike|increase';
const comparison='at least|at most|exactly|more than|less than|fewer than';
const number='\\d{1,9}(?:\\.\\d{1,6})?';
const active=`(?:Did|Will|Has) ${actor} (?<negative>not )?`;
const amountRx=new RegExp(`^${active}(?<verb>${verb}) ${rate} by (?:(?<comparison>${comparison}) )?(?<amount>${number}) (?<unit>basis points?|bps|percentage points?) in total (?<period>.+)$`,'i');
const countRx=new RegExp(`^${active}make (?:(?<comparison>${comparison}) )?(?<count>\\d{1,9}) interest rate (?<action>cuts?|hikes?|increases?|reductions?) (?<period>.+)$`,'i');
const existsRx=new RegExp(`^${active}(?<verb>${verb}) ${rate} (?<period>.+)$`,'i');
const howCountRx=new RegExp(`^How many interest rate (?<action>cuts|hikes|increases|reductions) did ${actor} make (?<period>.+)$`,'i');
const howAmountRx=new RegExp(`^How many basis points did ${actor} (?<verb>${verb}) ${rate} in total (?<period>.+)$`,'i');
const direction=s=>/^(?:cut|lower|reduce|cuts?|reductions?)$/i.test(s)?'cut':'raise';
function scaled(s){const [whole,part='']=s.split('.');return BigInt(whole)*1000000n+BigInt(part.padEnd(6,'0'));}
function compare(actual,requested,c){
  if(c==='at least')return actual>=requested;
  if(c==='at most')return actual<=requested;
  if(c==='more than')return actual>requested;
  if(c==='less than'||c==='fewer than')return actual<requested;
  return actual===requested;
}
export function resolveFomcPeriod(event,archive){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const s=event.trim().replace(/[?.!]+$/,'');let m,kind;
  if((m=s.match(amountRx)))kind='cumulative-directional-basis-points';
  else if((m=s.match(countRx)))kind='directional-decision-count';
  else if((m=s.match(howCountRx)))kind='reported-decision-count';
  else if((m=s.match(howAmountRx)))kind='reported-cumulative-basis-points';
  else if((m=s.match(existsRx)))kind='directional-decision-occurrence';
  else return null;
  const g=m.groups,p=parseFomcPeriod(g.period);
  if(!p)return null; // A single decision and unsupported tails retain the old resolver.
  if(!p.start||!p.end||p.start>p.end)return fail(event,'A valid ordered closed calendar interval is required.');
  if(p.end>=new Date().toISOString().slice(0,10))return fail(event,'The requested calendar interval has not ended; no forecast or future negative resolution is inferred.');
  const coverage=[];
  for(let year=Number(p.start.slice(0,4));year<=Number(p.end.slice(0,4));year++){
    const verified=complete.get(year);
    if(!verified)return fail(event,'Every calendar year touched by this interval must have a complete independently checked official statement chronology.');
    coverage.push(verified);
  }
  const declared=coverage.flatMap(y=>y.statement_dates);
  const all=archive.records.filter(r=>declared.includes(r.date));
  // Defence against an archive/ledger mismatch: no incomplete period can become NO.
  if(all.length!==declared.length||new Set(all.map(r=>r.date)).size!==declared.length)return fail(event,'The complete statement ledger and source archive do not agree.');
  const records=all.filter(r=>r.date>=p.start&&r.date<=p.end);
  const action=direction(g.verb||g.action),selected=records.filter(r=>r.action===action);
  const count=selected.length;
  const amount=selected.reduce((total,r)=>total+Math.abs(r.change_bps),0);
  if(!records.every(r=>Number.isSafeInteger(r.change_bps)))return fail(event,'An exact archived basis-point change is required.');
  const cmp=(g.comparison||'exactly').toLowerCase();let yes=true,requested=null;
  if(kind==='directional-decision-occurrence')yes=count>0;
  if(kind==='directional-decision-count'){requested=g.count;yes=compare(BigInt(count),BigInt(requested),cmp);}
  if(kind==='cumulative-directional-basis-points'){
    requested=g.amount;const multiplier=g.unit.toLowerCase().startsWith('percentage')?100n:1n;
    yes=compare(BigInt(amount)*1000000n,scaled(requested)*multiplier,cmp);
  }
  if(g.negative)yes=!yes;
  // Cite the complete chronology even when no statement falls inside the window.
  const sources=[...new Set([...coverage.map(y=>y.catalogue_url),...all.flatMap(r=>r.sources)])];
  const summary=`${kind.startsWith('reported-')?'':yes?'Yes. ':'No. '}From ${p.start} through ${p.end}, the published FOMC target-range statements record ${count} ${action==='cut'?'cut':'increase'} decision${count===1?'':'s'}, totaling ${amount} basis points of ${action==='cut'?'reductions':'increases'}. Directional totals sum those decisions, rather than netting opposite moves.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,resolved_at:null,
    predicate:kind,action,interval:p,decision_count:count,cumulative_change_bps:amount,requested_value:requested,requested_unit:g.unit||null,
    requested_comparison:requested===null?null:cmp,summary,sources,
    decisions:records.map(r=>({date:r.date,action:r.action,change_bps:r.change_bps,target_lower_percent:r.target_lower_percent,target_upper_percent:r.target_upper_percent,
      previous_date:r.previous_date,previous_range_bps:r.previous_range_bps,evidence:r.evidence,sources:r.sources,checked_at:r.checked_at})),
    coverage,source_snapshot_built_at:archive.built_at,completeness_checked_at:ledger.built_at,
    answered_from:'complete-cross-checked-fomc-period-archive',confidence:0.9,
    settlement_scope:'Observed published FOMC target-range announcements within explicit closed calendar days; no effective-rate, intraday deadline or platform settlement assertion.',
    attribution:ledger.attribution,response_text_license:ledger.license,snapshot_database_license:ledger.license,database_license_url:ledger.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fomc-periods',as_of:new Date().toISOString()};
}
