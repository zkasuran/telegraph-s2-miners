// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Identity grammar only. Results and dates remain in the attributed source archives.
import {datedText} from './event-extended.mjs';
import {resolveTennis} from './tennis-source.mjs';
import {presentation} from './response-format.mjs';

export function resolveSelectedTennisDate(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=presentation(event),input=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  const dated=datedText(input);
  if(!dated?.date||dated.date>new Date().toISOString().slice(0,10))return null;
  const match=dated.text.match(/^(.+?)\s+\(DATE\)$/)
    ||dated.text.match(/^(.+?)(?:,\s+|\s+[—–]\s+)DATE$/)
    ||dated.text.match(/^DATE\s*:\s*(.+)$/);
  if(!match)return null;
  // Retain every subject, tournament, division, edition, predicate and condition.
  // The existing strict resolver checks the complete proposition and exact final
  // date against both sourced finalists and every final base set score.
  const normalized=match[1]+' on '+dated.date+'?';
  const answer=resolveTennis(normalized);
  if(!answer?.resolved||answer.event_date!==dated.date)return null;
  return {...answer,event,normalized_event:normalized,
    date_selector_check:{requested_date:dated.date,source_date:answer.event_date,
      scope:'One complete date selector for the exact completed singles final. No other round, edition, division, deadline or market settlement inferred.'},
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}:{}),
    answered_from:'source-checked-exact-tennis-date-selector'};
}
