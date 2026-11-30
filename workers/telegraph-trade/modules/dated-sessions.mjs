// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Calendar selector grammar only. Session facts and attribution stay unchanged.
import {qualifyingDatabase,resolveQualifying} from './qualifying-source.mjs';
import {sprintDatabase,resolveSprint} from './sprint-source.mjs';
import {calendarDate} from './named-event-date.mjs';
import {presentation} from './response-format.mjs';
const qualifying=qualifyingDatabase().records,sprints=sprintDatabase().records;
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const labels=[...new Set([...qualifying,...sprints].map(r=>r.title.replace(/^\d{4}\s+/,'')))].sort((a,b)=>b.length-a.length);
const titleEnd=new RegExp('('+labels.map(escape).join('|')+')( sprint(?: race)?)?$','i');
export function resolveDatedSession(event,separateDate=null){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  if(separateDate!==null&&calendarDate(separateDate)!==separateDate)return null;
  const envelope=presentation(event),raw=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  const suffix=raw.match(/^(.+) on (.+)$/i);
  const inlineDate=suffix?calendarDate(suffix[2]):null;
  if(suffix&&!inlineDate)return null; // Deadlines, multiple dates and conditions remain intact.
  if(inlineDate&&separateDate&&inlineDate!==separateDate)return null;
  const date=inlineDate||separateDate;
  if(!date||date>new Date().toISOString().slice(0,10))return null;
  let proposition=suffix?suffix[1]:raw;
  // Only one exact archived title suffix can gain the explicitly selected year.
  // All participant, predicate, negation and session words remain in place.
  if(!/\b\d{4}\b/.test(proposition))proposition=proposition.replace(titleEnd,date.slice(0,4)+' $1$2');
  let answer,rows;
  if(/\bsprint\b/i.test(proposition)){
    answer=resolveSprint(proposition+' on '+date+'?');
    rows=sprints.filter(r=>r.date===date&&r.title===answer?.article);
  }else if(/\b(?:qualify|qualified|qualifying)\b/i.test(proposition)){
    answer=resolveQualifying(proposition+'?');
    rows=qualifying.filter(r=>r.qualifying_date===date&&r.sources.every(u=>answer?.sources?.includes(u)));
  }else return null;
  if(answer?.resolved!==true||typeof answer.resolved_yes!=='boolean'||answer.outcome!==(answer.resolved_yes?'yes':'no')||
    answer.event_date!==date||rows.length!==1||new Set(rows[0].sources.map(u=>new URL(u).hostname)).size<2)return null;
  const record=rows[0];
  if(answer.session==='sprint'&&answer.winner!==record.winner)return null;
  if(answer.session==='main-race-qualifying'&&answer.qualifying_first!==record.classification.find(d=>d.position===1)?.driver)return null;
  return {...answer,event,normalized_event:proposition+' on '+date+'?',resolved_at:null,
    requested_event_date:date,session_title:record.title,
    session_date_check:{title:record.title,session:answer.session,requested_date:date,source_date:answer.event_date,
      scope:'Every complete subject, edition, predicate, negation and session must match the same archived session calendar day. Qualifying is not a starting grid or a race; sprint is not sprint qualifying. No settlement timestamp or deadline is inferred.'},
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}: {})};
}
