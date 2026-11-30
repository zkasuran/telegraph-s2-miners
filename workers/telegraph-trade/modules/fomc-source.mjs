// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Archive: public U.S. government statements checked against Wikipedia, CC BY-SA 4.0.
import text from './fomc-verified.json';
import {resolveFomcRange} from './fomc-range.mjs';
import {resolveFomcPeriod} from './fomc-period.mjs';
import {resolveFomcTemporal, resolveAbsentFomcAnnouncement} from './fomc-temporal.mjs';
import {resolveFomcPolicyChange} from './fomc-policy-change.mjs';
const archive=JSON.parse(text);
const byDate=new Map(archive.records.map(r=>[r.date,r]));
const months='January February March April May June July August September October November December'.split(' ');
export const fomcDatabase=()=>archive;
const fail=(event,reason)=>({intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',
  winner:null,resolved_at:null,sources:[],summary:`Unresolved. ${reason}`,confidence:0.2,
  answered_from:'source-checked-abstention',as_of:new Date().toISOString()});
function dateInput(event){
  const pattern=new RegExp(`\\b(?:\\d{4}-\\d{2}-\\d{2}|(?:${months.join('|')}) \\d{1,2},? \\d{4}|\\d{1,2} (?:${months.join('|')}) \\d{4})\\b`,'gi');
  const matches=[...event.matchAll(pattern)];
  if(matches.length===1){
    const m=matches[0],raw=m[0];let date;
    if(/^\d{4}-/.test(raw)) date=raw;
    else{
      const parts=raw.replace(',','').split(' '),dayFirst=/^\d/.test(parts[0]);
      const month=months.findIndex(x=>x.toLowerCase()===parts[dayFirst?1:0].toLowerCase())+1;
      date=`${parts[2]}-${String(month).padStart(2,'0')}-${parts[dayFirst?0:1].padStart(2,'0')}`;
    }
    const parsed=Date.parse(date);
    if(!Number.isFinite(parsed)||new Date(parsed).toISOString().slice(0,10)!==date)return null;
    return {date,text:event.slice(0,m.index)+'DATE'+event.slice(m.index+raw.length)};
  }
  // A named month/year is accepted only if exactly one archived rate decision occurred.
  const monthMatches=[...event.matchAll(new RegExp(`\\b(${months.join('|')}) (\\d{4})\\b`,'gi'))];
  if(matches.length||monthMatches.length!==1)return null;
  const m=monthMatches[0],month=months.findIndex(x=>x.toLowerCase()===m[1].toLowerCase())+1;
  const prefix=`${m[2]}-${String(month).padStart(2,'0')}`;
  const rows=archive.records.filter(r=>r.date.startsWith(prefix));
  if(rows.length!==1)return null;
  return {date:rows[0].date,text:event.slice(0,m.index)+'DATE'+event.slice(m.index+m[0].length)};
}
function resolveFomcCore(event){
  const policyChangeAnswer=resolveFomcPolicyChange(event,archive);
  if(policyChangeAnswer)return policyChangeAnswer;
  const periodAnswer=resolveFomcPeriod(event,archive);
  if(periodAnswer)return periodAnswer;
  const temporalAnswer=resolveFomcTemporal(event,archive);
  if(temporalAnswer)return temporalAnswer;
  const rangeAnswer=resolveFomcRange(event,archive,byDate,dateInput);
  if(rangeAnswer)return rangeAnswer;
  if(!/\b(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)\b/i.test(event))return null;
  if(!/\b(?:rate|rates|interest|funds)\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return fail(event,'The event input is invalid.');
  const dated=dateInput(event);
  if(!dated)return fail(event,'Provide one valid dated FOMC target-rate decision. Ambiguous months and multiple dates are not settled.');
  const s=dated.text.trim().replace(/[?.]+$/,'').replace(/\bat (?:the |its )?DATE (?:FOMC )?meeting$/i,'on DATE');
  const actor='(?:the )?(?:Fed|Federal Reserve|FOMC|Federal Open Market Committee)';
  const rate='(?:interest rates?|rates?|(?:the )?(?:federal funds |target )?(?:interest )?rates?|(?:the )?target range for the federal funds rate)';
  let m,kind,negative=false,amount=null,comparison=null,exactAmount=null;
  const magnitude='(?: by (?:(?<comparison>at least|at most|exactly|more than|less than|fewer than) )?(?<amount>\\d+(?:\\.\\d+)?) (?<unit>basis points?|bps|percentage points?))?';
  const active=new RegExp(`^(?:Did|Will|Has) ${actor} (?<negative>not )?(?<verb>cut|lower|reduce|raise|hike|increase|hold|maintain|keep|leave) ${rate}${magnitude}(?: unchanged)? (?:on|in|at its meeting on) DATE$`,'i');
  const passive=new RegExp(`^Were ${rate} (?<negative>not )?(?<verb>cut|lowered|reduced|raised|hiked|increased|held|maintained|kept|left)${magnitude}(?: unchanged)? by ${actor} (?:on|in) DATE$`,'i');
  if((m=s.match(active))||(m=s.match(passive))){
    const g=m.groups;
    kind={cut:'cut',lower:'cut',lowered:'cut',reduce:'cut',reduced:'cut',raise:'raise',raised:'raise',hike:'raise',hiked:'raise',increase:'raise',increased:'raise',hold:'hold',held:'hold',maintain:'hold',maintained:'hold',keep:'hold',kept:'hold',leave:'hold',left:'hold'}[g.verb.toLowerCase()];
    // Leaving/keeping rates needs an explicit unchanged clause to avoid an incomplete proposition.
    if(/^(?:leave|left|keep|kept)$/.test(g.verb.toLowerCase())&&!/\bunchanged\b/i.test(s))return fail(event,'The leave/keep proposition must explicitly say unchanged.');
    negative=Boolean(g.negative);
    if(g.amount!==undefined){
      // Compare the literal decimal as a rational number. Number conversion can
      // collapse a strict boundary or turn a non-equal threshold into equality.
      const [whole,fraction='']=g.amount.split('.');
      const numerator=BigInt(whole+fraction)*(g.unit.toLowerCase().startsWith('percentage')?100n:1n);
      const denominator=10n**BigInt(fraction.length);
      const digits=numerator.toString().padStart(fraction.length+1,'0');
      const decimal=fraction.length?`${digits.slice(0,-fraction.length)}.${digits.slice(-fraction.length)}`:digits;
      const text=decimal.includes('.')?decimal.replace(/0+$/,'').replace(/\.$/,''):decimal;
      amount=Number(text);
      exactAmount={numerator,denominator,text};
    }
    comparison=amount===null?null:(g.comparison||'exactly').toLowerCase();
  }else if(new RegExp(`^(?:(?:What (?:was|is) (?:the )?|Resolve (?:the )?))?${actor} (?:interest )?rate (?:decision|outcome)(?: (?:on|in|for))? DATE$`,'i').test(s))kind='decision';
  else return fail(event,'Only a single explicit target-rate decision or cut, raise or hold proposition is supported.');
  if(dated.date>new Date().toISOString().slice(0,10))return fail(event,'The requested decision is in the future.');
  const r=byDate.get(dated.date);
  if(!r)return resolveAbsentFomcAnnouncement(event,dated.date,kind,negative,archive)||fail(event,'No independently agreeing FOMC target-rate decision is archived on that date.');
  let yes=kind==='decision'||kind===r.action;
  if(amount!==null){
    const observed=BigInt(Math.abs(r.change_bps))*exactAmount.denominator;
    const requested=exactAmount.numerator;
    yes=yes&&(comparison==='at least'?observed>=requested:comparison==='at most'?observed<=requested:
      comparison==='more than'?observed>requested:/^(?:less|fewer) than$/.test(comparison)?observed<requested:observed===requested);
  }
  if(negative)yes=!yes;
  const description=r.action==='hold'?'held the target range unchanged':`${r.action==='cut'?'lowered':'raised'} the target range by ${Math.abs(r.change_bps)} basis points`;
  const summary=`The Federal Open Market Committee ${description} ${r.action==='hold'?'at':'to'} ${r.target_lower_percent}%–${r.target_upper_percent}% on ${r.date}.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:null,
    resolved_at:null,event_date:r.date,decision:r.action,change_bps:r.change_bps,
    target_lower_percent:r.target_lower_percent,target_upper_percent:r.target_upper_percent,
    predicate:kind,requested_change_bps:amount,requested_change_comparison:comparison,summary:(kind==='decision'?'':yes?'Yes. ':'No. ')+summary,
    ...(exactAmount&&String(amount)!==exactAmount.text?{requested_change_exact_bps:exactAmount.text,
      threshold_arithmetic:'Exact decimal rational comparison; requested_change_bps is a rounded numeric display.'}:{}),
    evidence:r.evidence,sources:r.sources,source_url:r.sources[0],checked_at:r.checked_at,
    source_snapshot_built_at:archive.built_at,answered_from:'cross-checked-fomc-statement-archive',confidence:0.9,
    settlement_scope:'Observed FOMC announcement; platform-specific market settlement and settlement time are not asserted.',
    attribution:archive.attribution,response_text_license:archive.license,snapshot_database_license:archive.license,
    database_license_url:archive.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/fomc',
     as_of:new Date().toISOString()};
}
// Attach the verification source's own terms only to answers that cite it.
// Historical archive creation/check timestamps remain historical; amendments
// have their own timestamp. No EFFR observation is substituted for policy.
export function resolveFomc(event){
  const answer=resolveFomcCore(event);
  if(!answer?.resolved)return answer;
  const notices=archive.records.flatMap(r=>r.source_notices||[])
    .filter(n=>answer.sources?.includes(n.source));
  if(!notices.length)return answer;
  return {...answer,source_notices:notices,source_archive_amended_at:archive.amended_at};
}
