// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// This module parses identity/constraints only. All outcomes remain source-derived.
const months='January February March April May June July August September October November December'.split(' ');
export function calendarDate(text) {
  let m=String(text).match(/^(\d{4})-(\d{2})-(\d{2})$/), year,month,day;
  if(m)[,year,month,day]=m;
  else {
    m=String(text).match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
    if(m){day=m[1];month=months.findIndex(x=>x.toLowerCase()===m[2].toLowerCase())+1;year=m[3];}
    else {
      m=String(text).match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
      if(!m)return null;
      month=months.findIndex(x=>x.toLowerCase()===m[1].toLowerCase())+1;day=m[2];year=m[3];
    }
  }
  if(!month)return null;
  const date=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const value=Date.parse(date);
  return Number.isFinite(value) && new Date(value).toISOString().slice(0,10)===date ? date : null;
}
export function namedEventDate(event) {
  if(typeof event!=='string' || event.length>300 || /[\x00-\x1f]/.test(event))return null;
  let topic=event.trim().replace(/[?.]+$/,'');
  let candidate=null;
  const binary=topic.match(/^(?:did|has) (.+?) (?:win|won) (?:the )?(.+)$/i);
  if(binary){candidate=binary[1];topic=binary[2];}
  else {
    topic=topic.replace(/^(?:who won|what was the (?:result|outcome) of|resolve(?: (?:the )?outcome of)?)\s+(?:the )?/i,'');
  }
  // Only full named final identities and numbered Super Bowls are eligible.
  // Unknown words, contender suffixes and compound predicates are never erased.
  const match=topic.match(/^(?:(19\d{2}|20\d{2})\s+)?(FA Cup final|FIFA World Cup final|UEFA Champions League final)(?:\s+(19\d{2}|20\d{2}))?(?:\s+on\s+(.+))?$/i);
  const bowl=!match && topic.match(/^(Super Bowl [IVXLCDM]+)\s+on\s+(.+)$/i);
  if(!match && !bowl)return null;
  const rawDate=match?match[4]:bowl[2];
  // "on penalties" is an outcome condition owned by the knockout resolver,
  // not an attempted calendar date. Preserve that complete proposition.
  if(rawDate!==undefined && !/^(?:\d|January\b|February\b|March\b|April\b|May\b|June\b|July\b|August\b|September\b|October\b|November\b|December\b)/i.test(rawDate))return null;
  const date=rawDate===undefined?null:calendarDate(rawDate);
  if(rawDate!==undefined && !date)return {error:'The supplied event date is invalid or not an unambiguous supported calendar date.'};
  if(date && date>new Date().toISOString().slice(0,10))return {error:'The supplied event date is in the future.'};
  const editions=match?[match[1],match[3]].filter(Boolean):[];
  if(editions.length>1)return {error:'More than one event edition was supplied.'};
  const year=editions[0] || date?.slice(0,4);
  if(match && !year)return null;
  if(match && date && year!==date.slice(0,4))return {error:'The named edition and supplied event date disagree.'};
  const title=match?`${year} ${match[2]}`:bowl[1];
  const question=candidate?`Did ${candidate} win the ${title}?`:`Who won the ${title}?`;
  // Canonical undated inputs retain the existing answer and shape byte-for-byte.
  if(!date && !match?.[3])return null;
  return {question,date,identity:title};
}
export function checkNamedEventDate(event, parsed, answer) {
  if(!parsed.error && (!parsed.date || (answer?.resolved===true && answer.event_date===parsed.date))) {
    return {...answer,event,normalized_event:parsed.question,
      named_event_normalization:{identity:parsed.identity,requested_date:parsed.date,
        date_checked:!!parsed.date,scope:'Exact named event edition and optional calendar date; no event tokens or conditions discarded.'}};
  }
  const reason=parsed.error || (answer?.resolved===true?'The supplied date does not match the sourced date of this named event.':'No supported settled record could confirm both the named event and supplied date.');
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,
    sources:[],summary:`Unresolved. ${reason}`,confidence:0.2,answered_from:'source-checked-abstention',as_of:new Date().toISOString()};
}
