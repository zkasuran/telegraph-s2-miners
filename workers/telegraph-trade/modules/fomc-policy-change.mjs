// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Unchanged-decision counts and explicitly NET policy changes. Source arithmetic only.
import {parseFomcPeriod,fomcPeriodDatabase} from './fomc-period.mjs';
const ledger=fomcPeriodDatabase(),years=new Map(ledger.years.map(y=>[y.year,y]));
const actor='(?:the )?(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)';
const rate='(?:interest rates?|rates?|(?:the )?(?:federal funds |target )?(?:interest )?rates?|(?:the )?target range for the federal funds rate)';
const verb='cut|lower|reduce|raise|hike|increase';
const comparison='exactly|at least|at most|more than|less than|fewer than';
const amount='\\d{1,9}(?:\\.\\d{1,6})?';
const active=`(?:Did|Will|Has) ${actor} (?<negative>not )?`;
const holdCount=new RegExp(`^${active}make (?:(?<comparison>${comparison}) )?(?<count>\\d{1,9}) unchanged interest rate decisions? (?<period>.+)$`,'i');
const holdAt=new RegExp(`^${active}hold ${rate} unchanged at (?:(?<comparison>${comparison}) )?(?<count>\\d{1,9}) FOMC decisions? (?<period>.+)$`,'i');
const holdReport=new RegExp(`^How many unchanged interest rate decisions did ${actor} make (?<period>.+)$`,'i');
const netAmount=new RegExp(`^${active}(?<verb>${verb}) ${rate} by (?:(?<comparison>${comparison}) )?(?<amount>${amount}) (?<unit>basis points?|bps|percentage points?) on a net basis (?<period>.+)$`,'i');
const netReport=new RegExp(`^How many basis points did ${actor} (?<verb>${verb}) ${rate} on a net basis (?<period>.+)$`,'i');
const netUnchanged=new RegExp(`^${active}(?:keep|leave|hold|maintain) ${rate} unchanged on a net basis (?<period>.+)$`,'i');
const fail=(event,reason)=>({intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources:[],
  summary:`Unresolved. ${reason}`,answered_from:'source-checked-fomc-policy-change-abstention',as_of:new Date().toISOString()});
const fixed=s=>{const [whole,part='']=s.split('.');return BigInt(whole)*1000000n+BigInt(part.padEnd(6,'0'));};
function compare(a,b,op){
  if(op==='at least')return a>=b;if(op==='at most')return a<=b;
  if(op==='more than')return a>b;if(op==='less than'||op==='fewer than')return a<b;return a===b;
}
export function resolveFomcPolicyChange(event,archive){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const s=event.trim().replace(/[?.!]+$/,'');let m,kind;
  if((m=s.match(holdCount))||(m=s.match(holdAt)))kind='unchanged-decision-count';
  else if((m=s.match(holdReport)))kind='reported-unchanged-decision-count';
  else if((m=s.match(netAmount)))kind='explicit-net-directional-policy-change';
  else if((m=s.match(netReport)))kind='reported-explicit-net-directional-policy-change';
  else if((m=s.match(netUnchanged)))kind='explicit-net-unchanged-policy';
  else return null;
  const g=m.groups,p=parseFomcPeriod(g.period);if(!p)return null;
  if(!p.start||!p.end||p.start>p.end)return fail(event,'A valid ordered closed calendar interval is required.');
  if(p.end>=new Date().toISOString().slice(0,10))return fail(event,'The calendar interval has not ended; no current or future result is forecast.');
  const coverage=[];
  for(let y=Number(p.start.slice(0,4));y<=Number(p.end.slice(0,4));y++){
    if(!years.has(y))return fail(event,'Every touched year needs a complete independently checked official statement chronology.');
    coverage.push(years.get(y));
  }
  const dates=coverage.flatMap(y=>y.statement_dates).sort();
  const byDate=new Map(archive.records.map(r=>[r.date,r]));
  if(byDate.size!==archive.records.length||new Set(dates).size!==dates.length||dates.some(d=>!byDate.has(d))||
    archive.records.filter(r=>coverage.some(y=>r.date.startsWith(String(y.year)+'-'))).length!==dates.length)
    return fail(event,'The source archive and complete chronology disagree.');
  const all=dates.map(d=>byDate.get(d));
  // Check every link against BOTH endpoints and the preceding published range.
  // A malformed chronology can never manufacture a count of zero or a net result.
  for(let i=0;i<all.length;i++){
    const r=all[i],previous=byDate.get(r.previous_date);
    if(!previous||previous.date>=r.date||(i&&r.previous_date!==all[i-1].date)||
      !Number.isSafeInteger(r.change_bps)||
      ![r,previous].every(x=>Number.isSafeInteger(x.target_lower_percent*100)&&Number.isSafeInteger(x.target_upper_percent*100))||
      !r.previous_range_bps.every((v,j)=>v===[previous.target_lower_percent,previous.target_upper_percent][j]*100)||
      ![r.target_lower_percent,r.target_upper_percent].every((v,j)=>v*100-r.previous_range_bps[j]===r.change_bps)||
      r.action!==(r.change_bps<0?'cut':r.change_bps>0?'raise':'hold'))
      return fail(event,'Every change, action and prior range must agree with the complete source chronology.');
  }
  const records=all.filter(r=>r.date>=p.start&&r.date<=p.end);
  const count=records.filter(r=>r.action==='hold').length;
  const net=records.reduce((total,r)=>total+r.change_bps,0);
  const initial=[byDate.get(all[0].previous_date),...all].filter(r=>r.date<p.start).at(-1);
  const final=[initial,...records].at(-1);
  if(!initial||![final.target_lower_percent,final.target_upper_percent].every((v,j)=>v*100-[initial.target_lower_percent,initial.target_upper_percent][j]*100===net))
    return fail(event,'The summed changes do not match the published endpoints at the interval boundaries.');
  const action=g.verb?/^(cut|lower|reduce)$/i.test(g.verb)?'cut':'raise':kind.includes('decision-count')?'hold':'unchanged';
  const directional=action==='cut'?-net:net,op=(g.comparison||'exactly').toLowerCase();let yes=true;
  if(g.count!==undefined)yes=compare(BigInt(count),BigInt(g.count),op);
  if(g.amount!==undefined){
    const requested=fixed(g.amount)*(g.unit.toLowerCase().startsWith('percentage')?100n:1n);
    // A raise/cut requires a genuine net movement in that direction, even at zero.
    yes=directional>0&&compare(BigInt(directional)*1000000n,requested,op);
  }
  if(kind==='explicit-net-unchanged-policy')yes=net===0;
  if(g.negative)yes=!yes;
  const sources=[...new Set([...coverage.map(y=>y.catalogue_url),...[byDate.get(all[0].previous_date),...all].flatMap(r=>r.sources)])];
  const details=kind.includes('decision-count')?
    `${count} published FOMC decisions left the target range unchanged out of ${records.length} target-range statements. This counts announcements, not every day policy remained in force.`:
    `The net change of both target endpoints was ${net} basis points (${net<0?'a decrease':net>0?'an increase':'unchanged'}), from ${initial.target_lower_percent}%–${initial.target_upper_percent}% immediately before the interval to ${final.target_lower_percent}%–${final.target_upper_percent}% at its end. Opposite moves are netted, not summed as gross directional changes.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,resolved_at:null,
    predicate:kind,action,interval:p,unchanged_decision_count:count,statement_count:records.length,
    net_change_bps:net,directional_net_change_bps:kind.includes('directional')?directional:null,
    initial_range_percent:[initial.target_lower_percent,initial.target_upper_percent],final_range_percent:[final.target_lower_percent,final.target_upper_percent],
    preceding_statement_date:initial.date,final_statement_date:final.date,
    requested_value:g.count||g.amount||null,requested_unit:g.unit||null,requested_comparison:g.count!==undefined||g.amount!==undefined?op:null,negated:Boolean(g.negative),
    summary:`${kind.startsWith('reported-')?'':yes?'Yes. ':'No. '}From ${p.start} through ${p.end}, ${details}${kind.startsWith('reported-explicit')?` In the requested ${action==='cut'?'decrease':'increase'} convention, the signed directional net change is ${directional} basis points; a negative value means the opposite direction.`:''}`,
    sources,decisions:records.map(r=>({date:r.date,action:r.action,change_bps:r.change_bps,target_lower_percent:r.target_lower_percent,target_upper_percent:r.target_upper_percent,
      previous_date:r.previous_date,previous_range_bps:r.previous_range_bps,evidence:r.evidence,sources:r.sources,checked_at:r.checked_at})),
    coverage,preceding_statement:{date:initial.date,evidence:initial.evidence,sources:initial.sources,checked_at:initial.checked_at},
    source_snapshot_built_at:archive.built_at,completeness_checked_at:ledger.built_at,
    answered_from:'complete-cross-checked-fomc-policy-change-archive',confidence:0.9,
    settlement_scope:'Published target-range announcement decisions in explicit closed calendar days; not effective-rate observations, intraday implementation, causal conditions or platform settlement.',
    attribution:ledger.attribution,response_text_license:ledger.license,snapshot_database_license:ledger.license,database_license_url:ledger.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fomc-periods',as_of:new Date().toISOString()};
}
