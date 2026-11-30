// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Complete-input grammar only. Every fact and identity comes from the unchanged
// source resolver; this module has no facts, network calls or fuzzy matching.
import {datedText} from './event-extended.mjs';
import {resolveFootball} from './football-source.mjs';
import {presentation} from './response-format.mjs';

export function resolveFootballGame(event) {
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=presentation(event);
  const s=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  const dated=datedText(s);
  if(!dated?.date)return null;
  let m,competition,pair,teams;
  const text=dated.text;
  if((m=text.match(/^(.+?): (.+?) on DATE$/i)) ||
     (m=text.match(/^(.+?): (.+?) \(DATE\)$/i))) {
    competition=m[1];pair=m[2];
  }else if((m=text.match(/^DATE (.+?): (.+)$/i))) {
    competition=m[1];pair=m[2];
  }else if((m=text.match(/^(.+?) in (?:the )?(.+?) on DATE$/i))) {
    pair=m[1];competition=m[2];
  }else if((m=text.match(/^(?:Who won|What was the (?:final score|result|outcome) of) (?:the )?(.+?) match between (.+?) and (.+?) on DATE$/i))) {
    competition=m[1];teams=[m[2],m[3]];
  }else return null;
  // Both division and optional season are carried to the authoritative parser.
  // Reject malformed selectors before any conversion; never discard a suffix.
  if(!/^(?:(?:\d{4}[-/]\d{2,4})\s+)?(?:(?:German|Deutsche)\s+)?(?:Bundesliga|(?:2\.?|second)\s+Bundesliga)(?:\s+\d{4}[-/]\d{2,4})?$/i.test(competition))return null;
  if(!teams) {
    const p=pair.match(/^(.+?)\s+(?:vs\.?|versus|v|[-–])\s+(.+)$/i);
    if(!p)return null;
    teams=[p[1],p[2]];
  }
  const normalized=`What was the result of ${teams[0]} vs ${teams[1]} in the ${competition} on ${dated.date}?`;
  // The original public request bound is retained, including after conversion.
  if(normalized.length>300)return null;
  const answer=resolveFootball(normalized);
  if(!answer?.resolved || typeof answer.resolved_yes!=='boolean' ||
     answer.outcome!==(answer.resolved_yes?'yes':'no') ||
     new Set(answer.sources.map(u=>new URL(u).hostname)).size<2)return null;
  return {...answer,event,normalized_event:normalized,
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}:{}),
    interpretation_scope:'Complete game-string grammar over a unique finished source fixture. Both participant identities, division, optional season and calendar date are retained. YES denotes a decisive full-time result and NO a draw, following the existing result-query convention; winner and scores state the actual result. No market settlement time is inferred.',
    answered_from:'exact-source-checked-football-game-string'};
}
