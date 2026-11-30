// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Official API CC0; Wikipedia cross-check CC BY-SA 4.0; see source.card.json.
import text from './nobel-verified.json';
import announcementText from './nobel-announcements.json';
import {calendarDate} from './named-event-date.mjs';
const database=JSON.parse(text);
const announcementDatabase=JSON.parse(announcementText);
const announcements=new Map(announcementDatabase.records.map(r=>[`${r.year}:${r.category}`,r]));
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const byPrize=new Map(database.records.map(r=>[`${r.year}:${r.category}`,r]));
const identities=new Map(database.identities.map(p=>[p.id,p]));
const aliases=new Map();
function add(name,id){const key=norm(name);if(!aliases.has(key))aliases.set(key,new Set());aliases.get(key).add(id);}
for(const p of identities.values()){
  for(const name of p.aliases)add(name,p.id);
  // Single surnames may be used only if unique across the entire verified registry.
  if(p.kind==='person')for(const name of p.aliases){const last=norm(name).split(' ').at(-1);if(last.length>=4)add(last,p.id);}
}
const categoryNames=new Map([
 ['physics','Physics'],['chemistry','Chemistry'],['literature','Literature'],['peace','Peace'],
 ['physiology or medicine','Physiology or Medicine'],['medicine','Physiology or Medicine'],
 ['economic sciences','Economic Sciences'],['economics','Economic Sciences'],
]);
export function nobelDatabase(){return database;}
export function nobelAnnouncementDatabase(){return announcementDatabase;}
function unresolved(event,reason,sources=[]){return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources,
  summary:`Unresolved. ${reason} No YES or NO is asserted.`,confidence:0.2,answered_from:'source-checked-nobel-abstention',as_of:new Date().toISOString()};}
function parseTopic(topic){
  let m;
  // All patterns are anchored. Conditions/year changes cannot be silently dropped.
  if((m=topic.match(/^(?:the )?(\d{4}) Nobel (?:Prize in (Physics|Chemistry|Literature|Peace|Physiology or Medicine|Medicine|Economic Sciences|Economics)|(Peace|Physics|Chemistry|Literature|Medicine|Economics) Prize)$/i)))
    return {year:Number(m[1]),category:categoryNames.get((m[2]||m[3]).toLowerCase())};
  if((m=topic.match(/^(?:the )?Nobel (?:Prize in (Physics|Chemistry|Literature|Peace|Physiology or Medicine|Medicine|Economic Sciences|Economics)|(Peace|Physics|Chemistry|Literature|Medicine|Economics) Prize) (?:for|in) (\d{4})$/i)))
    return {year:Number(m[3]),category:categoryNames.get((m[1]||m[2]).toLowerCase())};
  // Official published titles put the edition after the complete category.
  // This is exact anchored grammar, never a substring or fuzzy title match.
  if((m=topic.match(/^(?:the )?Nobel (?:Prize in (Physics|Chemistry|Literature|Peace|Physiology or Medicine|Medicine|Economic Sciences|Economics)|(Peace|Physics|Chemistry|Literature|Medicine|Economics) Prize) (\d{4})$/i)))
    return {year:Number(m[3]),category:categoryNames.get((m[1]||m[2]).toLowerCase())};
  if((m=topic.match(/^(?:the )?Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel (\d{4})$/i)))
    return {year:Number(m[1]),category:'Economic Sciences'};
  return null;
}
function resolveAnnouncement(event,s){
  // A date attached to the named selection is an event-identity constraint.
  // A standalone "Was ... announced on ..." is an explicit date predicate.
  const predicate=s.match(/^Was (.+?) (not )?announced on (.+)$/i);
  const selector=!predicate&&s.match(/^(.+?) announced on (.+)$/i);
  if(!predicate&&!selector)return null;
  const requestedDate=calendarDate(predicate?predicate[3]:selector[2]);
  if(!requestedDate)return unresolved(event,'The announcement calendar date must be valid and complete; extra conditions are not discarded.');
  const inner=predicate?`Who won ${predicate[1]}?`:selector[1]+'?';
  const base=resolveNobel(inner);
  if(!base?.resolved)return {...base,event};
  const r=announcements.get(`${base.award_year}:${base.award_category}`);
  if(!r||r.announcement_date>new Date().toISOString().slice(0,10)||
      r.laureates.length!==base.laureates.length||!r.laureates.every(p=>base.laureates.includes(p.name)))
    return unresolved(event,'No complete agreeing selection and official announcement date is available for this exact edition/category.');
  if(selector&&r.announcement_date!==requestedDate)
    return unresolved(event,'The supplied announcement date does not match this sourced award edition/category. No other event or date is substituted.',r.sources);
  const yes=predicate?(!!predicate[2]?r.announcement_date!==requestedDate:r.announcement_date===requestedDate):base.resolved_yes;
  const sources=[...new Set([...base.sources,...r.sources])];
  return {...base,event,outcome:yes?'yes':'no',resolved_yes:yes,resolved_at:null,
    event_date:r.announcement_date,announcement_date:r.announcement_date,requested_announcement_date:requestedDate,
    predicate:predicate?'announcement-date-comparison':base.predicate,
    summary:`${yes?'Yes':'No'}. ${base.summary.replace(/^(?:Yes|No)\. /,'')} The award selection was announced on ${r.announcement_date}.`,
    sources,announcement_sources:r.sources,announcement_checked_at:r.checked_at,
    answered_from:'source-checked-nobel-selection-and-announcement',
    date_scope:'Official award selection announcement calendar day, not ceremony, acceptance or prediction-market settlement time.',
    interpretation_scope:predicate?'Exact date comparison for one sourced selection; all negation and category/edition identity retained.':'Every subject, category, edition and announcement-date selector must match; no date or condition is dropped.',
    announcement_database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/nobel-announcements'};
}
export function resolveNobel(event){
  if(!/\bNobel\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return unresolved(event,'An explicit bounded award question is required.');
  const s=event.trim().replace(/[?.]+$/,'');let m,topic,candidate=null,negative=false;
  const dated=resolveAnnouncement(event,s);
  if(dated)return dated;
  // Counts are computed from the complete corroborated selection, including
  // organizational laureates. A recipient is not necessarily an individual.
  const countReport=s.match(/^How many (?:laureates|recipients) (?:received|won) (.+)$/i);
  const countClaim=s.match(/^Was (.+?) (not )?awarded to (?:(exactly|at least|at most|more than|fewer than|less than) )?(\d{1,9}) (?:laureates?|recipients?)$/i);
  const countActive=s.match(/^(?:Did|Will) (?:(exactly|at least|at most|more than|fewer than|less than) )?(\d{1,9}) (?:laureates?|recipients?) (?:receive|win) (.+)$/i);
  const exactRecipients=s.match(/^Was (.+?) (not )?awarded only to (.+?) and (.+)$/i);
  if(countReport||countClaim||countActive||exactRecipients){
    const topic=countReport?countReport[1]:countClaim?countClaim[1]:countActive?countActive[3]:exactRecipients[1];
    if(!parseTopic(topic))return unresolved(event,'Specify one complete dated award selection without additional conditions.');
    const base=resolveNobel('Who won '+topic+'?');
    if(!base?.resolved)return {...base,event};
    const r=byPrize.get(`${base.award_year}:${base.award_category}`),n=r.laureates.length;
    if(exactRecipients){
      const ids=[exactRecipients[3],exactRecipients[4]].map(name=>aliases.get(norm(name)));
      if(!ids.every(x=>x?.size===1))return unresolved(event,'Both recipients must uniquely match sourced identities; unknown is not false.',base.sources);
      const people=ids.map(x=>identities.get([...x][0]));
      if(people[0].id===people[1].id)return unresolved(event,'Two distinct sourced recipients are required.',base.sources);
      const checks=people.map(person=>({id:person.id,name:person.name,received_award:r.laureates.some(x=>x.id===person.id)}));
      let yes=n===2&&checks.every(x=>x.received_award);if(exactRecipients[2])yes=!yes;
      return {...base,event,resolved_yes:yes,outcome:yes?'yes':'no',predicate:'exact-two-recipient-selection',
        laureate_count:n,recipient_checks:checks,
        summary:`${yes?'Yes':'No'}. ${base.summary} The complete selection has ${n} laureate${n===1?'':'s'}; ${checks.map(x=>`${x.name}: ${x.received_award?'selected':'not selected'}`).join('; ')}.`,
        interpretation_scope:'Only means the complete laureate set equals the two distinct named recipients; no prize fractions, acceptance or ceremony are inferred.'};
    }
    let yes=true,comparison=null;
    if(countClaim||countActive){
      const op=(countClaim?countClaim[3]:countActive[1])?.toLowerCase()||'exactly';
      const threshold=Number(countClaim?countClaim[4]:countActive[2]);
      yes=op==='exactly'?n===threshold:op==='at least'?n>=threshold:op==='at most'?n<=threshold:op==='more than'?n>threshold:n<threshold;
      if(countClaim?.[2])yes=!yes;
      comparison={operator:op,threshold,observed_count:n,negated:Boolean(countClaim?.[2])};
    }
    return {...base,event,resolved_yes:yes,outcome:yes?'yes':'no',predicate:comparison?'laureate-count-comparison':'laureate-count-report',
      laureate_count:n,...(comparison?{count_comparison:comparison}:{}),
      summary:`${comparison?(yes?'Yes. ':'No. '):''}${n} laureate${n===1?'':'s'} received this award. ${base.summary}`,
      interpretation_scope:'Count of the complete source-checked award selection, including organizational laureates; not a count of people, nominations, prize shares, acceptance or ceremony.'};
  }
  // A finite two-recipient proposition over one complete award list. Names must
  // independently match distinct, unique sourced identities; no unknown is false.
  const joint=s.match(/^(?:Did|Will|Has) (both|either|neither) (.+?) (and|or|nor) (.+?) (?:win|won|receive|received) (.+)$/i);
  const shared=s.match(/^Was (.+?) (not )?shared$/i);
  if (joint || shared) {
    const awardTopic=joint?joint[5]:shared[1];
    if (!parseTopic(awardTopic)) return unresolved(event,'Specify one complete dated award-selection proposition without additional conditions.');
    const base=resolveNobel('Who won '+awardTopic+'?');
    if (!base?.resolved) return {...base,event};
    let yes, recipient_checks;
    if (joint) {
      const quantifier=joint[1].toLowerCase();
      if (joint[3].toLowerCase()!==({both:'and',either:'or',neither:'nor'})[quantifier])
        return unresolved(event,'The recipient quantifier and conjunction must agree.',base.sources);
      const ids=[joint[2],joint[4]].map(name=>aliases.get(norm(name)));
      if (!ids.every(x=>x?.size===1)) return unresolved(event,'Both recipients must uniquely match sourced identities; unknown is not false.',base.sources);
      const people=ids.map(x=>identities.get([...x][0]));
      if (people[0].id===people[1].id) return unresolved(event,'Two distinct sourced recipients are required.',base.sources);
      const r=byPrize.get(`${base.award_year}:${base.award_category}`);
      recipient_checks=people.map(person=>({id:person.id,name:person.name,received_award:r.laureates.some(x=>x.id===person.id)}));
      yes=quantifier==='both'?recipient_checks.every(x=>x.received_award):quantifier==='either'?recipient_checks.some(x=>x.received_award):recipient_checks.every(x=>!x.received_award);
      return {...base,event,resolved_yes:yes,outcome:yes?'yes':'no',predicate:'two-recipient-'+quantifier,recipient_checks,
        summary:`${yes?'Yes':'No'}. ${base.summary} For the two named recipients, ${recipient_checks.map(x=>`${x.name}: ${x.received_award?'received this award':'did not receive this award'}`).join('; ')}.`,
        interpretation_scope:'Inclusive either, both, or neither membership in one complete source-checked laureate list; no acceptance or ceremony claim.'};
    }
    yes=base.laureates.length>1;if (shared[2]) yes=!yes;
    return {...base,event,resolved_yes:yes,outcome:yes?'yes':'no',predicate:'shared-award-selection',laureate_count:base.laureates.length,
      summary:`${yes?'Yes':'No'}. ${base.summary} The complete selection lists ${base.laureates.length} laureate${base.laureates.length===1?'':'s'}.`,
      interpretation_scope:'Shared means more than one selected laureate; prize fractions, money, acceptance and ceremony are not inferred.'};
  }
  if((m=s.match(/^(?:Did|Will|Has) (.+?) (not )?(?:win|won|receive|received) (.+)$/i))){candidate=m[1];negative=Boolean(m[2]);topic=m[3];}
  else if((m=s.match(/^Was (.+?) (not )?awarded to (.+)$/i))){topic=m[1];negative=Boolean(m[2]);candidate=m[3];}
  else if((m=s.match(/^(?:Who won|Who received|What was the (?:result|outcome) of) (.+)$/i)))topic=m[1];
  else if(parseTopic(s))topic=s;
  else return unresolved(event,'Supported scope is a dated award-selection winner or explicit single recipient proposition.');
  const p=parseTopic(topic);
  if(!p)return unresolved(event,'Specify one award category and one explicit year, without extra settlement, acceptance, nomination, deadline or compound conditions.');
  if(p.year>new Date().getUTCFullYear())return unresolved(event,'Future awards cannot be resolved from historical source records.');
  const r=byPrize.get(`${p.year}:${p.category}`);
  if(!r)return unresolved(event,'No complete independently agreeing laureate list is available for that year and category.');
  let yes=true,identity=null;
  if(candidate){
    const ids=aliases.get(norm(candidate));
    if(!ids||ids.size!==1)return unresolved(event,'The named recipient must uniquely match a sourced laureate identity; ambiguous names and compound claims abstain.',r.sources);
    identity=identities.get([...ids][0]);yes=r.laureates.some(x=>x.id===identity.id);if(negative)yes=!yes;
  }
  const laureates=r.laureates.map(p=>p.name),winner=laureates.join('; ');
  const sentence=`The ${r.year} ${r.title.replace(/^The /,'')} was awarded to ${laureates.join(', ')}.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner,laureates,award_year:r.year,award_category:r.category,resolved_at:null,
    summary:(candidate?(yes?'Yes. ':'No. '):'')+sentence,
    sources:r.sources,source_url:r.sources[0],source_revision:database.wikipedia_revision,
    checked_at:r.checked_at,source_snapshot_built_at:database.built_at,
    answered_from:'cross-checked-nobel-award-archive',predicate:candidate?'named-recipient':'award-winners',
    confidence:0.9,attribution:database.attribution,response_text_license:'CC-BY-SA-4.0',snapshot_database_license:database.license,
    database_license_url:database.license_url,database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/nobel',
    scope:'Award selection only; not acceptance, ceremony, nomination or prediction-market platform settlement. No exact settlement timestamp is asserted.',
    as_of:new Date().toISOString()};
}
