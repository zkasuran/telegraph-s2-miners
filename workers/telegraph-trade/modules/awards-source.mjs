// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Observed award records: English Wikipedia contributors, CC BY-SA 4.0.
import text from './awards-verified.json';
import {normalizeEvent,resolveLanguage} from './event-language.mjs';
import {presentation} from './response-format.mjs';
const archive=JSON.parse(text);
const norm=s=>String(s).replace(/&/g,' and ').replace(/[’‘]/g,"'").normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const unquote=s=>s.trim().replace(/^(?:"([^"\n]+)"|“([^”\n]+)”|'([^'\n]+)')$/,(_,a,b,c)=>a||b||c);
export function awardsDatabase(){return archive;}
const stop=(event,reason)=>({event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources:[],
  summary:`Unresolved. ${reason}`,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
  answered_from:'cross-checked-awards-abstention',as_of:new Date().toISOString()});
function ceremony(s){
  s=s.trim().replace(/^the\s+/i,'');let m,year=null,edition=null;
  if((m=s.match(/^(\d{4}) (?:Oscars|Academy Awards)$/i)))year=Number(m[1]);
  else if((m=s.match(/^(?:Oscars|Academy Awards) (\d{4})$/i)))year=Number(m[1]);
  else if((m=s.match(/^(?:(\d{4}) )?(96th|97th) Academy Awards$/i))){year=m[1]?Number(m[1]):null;edition=Number(m[2].slice(0,2));}
  else return null;
  const records=archive.records.filter(r=>(year===null||r.year===year)&&(edition===null||r.edition===edition));
  const ids=[...new Set(records.map(r=>`${r.year}:${r.edition}`))];
  return ids.length===1?{year:records[0].year,edition:records[0].edition}:null;
}
function parse(s){
  s=s.trim().replace(/[?.!]+$/,'');let m;
  const award='(?:the )?(?:(?:Oscar|Academy Award) for )?(.+) (?:at|in) (?:the )?(.+)';
  if((m=s.match(new RegExp('^(?:Did|Will) (.+?) (not )?(?:win|receive) '+award+'$','i'))))
    return {candidate:unquote(m[1]),negative:!!m[2],category:m[3],ceremony:m[4],predicate:'category-winner'};
  if((m=s.match(new RegExp('^Has (.+?) (not )?(?:won|received) '+award+'$','i'))))
    return {candidate:unquote(m[1]),negative:!!m[2],category:m[3],ceremony:m[4],predicate:'category-winner'};
  if((m=s.match(new RegExp('^(?:Who|What) won '+award+'$','i'))))
    return {category:m[1],ceremony:m[2],negative:false,predicate:'winner'};
  if((m=s.match(/^Was (?:the )?(.+) (?:at|in) (?:the )?(.+?) (not )?(?:won by|awarded to) (.+)$/i)))
    return {category:m[1],ceremony:m[2],negative:!!m[3],candidate:unquote(m[4]),predicate:'category-winner'};
  return null;
}
export function resolveAwards(event){
  // Oscar is also a person's name (e.g. Oscar Piastri); require award context.
  if(typeof event!=='string'||!/\b(?:Oscars|Academy Awards?|Oscar for)\b/i.test(event))return null;
  if(event.length>300||/[\x00-\x1f]/.test(event))return stop(event,'A bounded complete award proposition is required.');
  const envelope=presentation(event),input=envelope?envelope.proposition:event;
  // The shared resolver splits only an operator followed by a complete second
  // question. Each atom is still checked against its own complete source record.
  // Do not short-circuit an unknown component, even for a true OR operand.
  if (/\s+(?:and|or)\s+(?=(?:did|has|was|were|will)\s)/i.test(input)) {
    const answer=resolveLanguage(input);
    if (answer) {
      answer.event=event;
      if (envelope && answer.resolved===true && typeof answer.resolved_yes==='boolean')
        Object.assign(answer,{normalized_event:envelope.proposition,requested_format:envelope.format,
          answer:answer.resolved_yes?'YES':'NO',
          presentation_scope:'One literal response-format directive removed; both complete propositions and source evidence retained.'});
      return answer;
    }
  }
  const normalized=normalizeEvent(input),p=parse(input)||(normalized&&parse(normalized));
  const id=p&&ceremony(p.ceremony);
  if(!id)return stop(event,'Identify one supported complete category and ceremony year or edition. Film-release years, extra timing, causal and market conditions are not inferred.');
  const rows=archive.records.filter(r=>r.year===id.year&&r.edition===id.edition&&r.category_aliases.some(a=>norm(a)===norm(p.category)));
  if(rows.length!==1)return stop(event,'No unique cross-checked completed award category matches that exact ceremony.');
  const r=rows[0];
  let origins;
  try{origins=new Set(r.sources.map(x=>new URL(x).hostname));}catch{return stop(event,'Source evidence is invalid.');}
  if(!r.winner||!Array.isArray(r.participants)||r.participants.length<2||
    new Set(r.participants.map(norm)).size!==r.participants.length||
    r.participants.filter(x=>norm(x)===norm(r.winner)).length!==1||origins.size<2||
    !['person','film','song'].includes(r.candidate_type)||!Number.isInteger(r.source_revision)||!r.checked_at||
    r.year>=new Date().getUTCFullYear())return stop(event,'The archive lacks complete independently checked historical outcome evidence.');
  const found=p.candidate?r.participants.filter(x=>norm(x)===norm(p.candidate)):[];
  if(p.candidate&&found.length!==1)return stop(event,'The candidate does not exactly identify a corroborated principal nominee for this category. Individual crew members, other titles and performances are not inferred.');
  let yes=!p.candidate||norm(found[0])===norm(r.winner);if(p.negative)yes=!yes;
  const answer={event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner:r.winner,resolved_at:null,
    award:r.category,ceremony_year:r.year,ceremony_edition:r.edition,candidate_type:r.candidate_type,
    participants:r.participants,predicate:p.predicate,negative:p.negative,
    summary:(p.candidate?(yes?'Yes. ':'No. '):'')+`${r.winner} is the winning ${r.candidate_type} listed for ${r.category} at the ${r.year} Oscars (${r.edition}th Academy Awards).`+
      (r.candidate_type==='film'?' The film is the associated winning work; individual statuette recipients are outside this record.':''),
    sources:r.sources,source_url:r.sources[0],source_revision:r.source_revision,checked_at:r.checked_at,
    source_snapshot_built_at:r.source_snapshot_built_at,
    interpretation_scope:'Exact category and ceremony year, distinct from film-release year. Principal named nominees only; no ceremony timestamp, market settlement, count, record or extra condition inferred.',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'cross-checked-wikipedia-academy-awards',confidence:0.9,
    attribution:archive.attribution,response_text_license:archive.license,license_url:archive.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/awards',as_of:new Date().toISOString()};
  if(normalized!==input)answer.normalized_event=normalized;
  if(envelope)Object.assign(answer,{normalized_event:envelope.proposition,requested_format:envelope.format,answer:yes?'YES':'NO',
    presentation_scope:'One literal response-format directive removed; complete proposition and source evidence retained.'});
  return answer;
}
