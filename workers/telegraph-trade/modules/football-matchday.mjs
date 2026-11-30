// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Grammar only: source records, identities, scores and selectors remain in the
// existing independently checked resolver. No inference or fuzzy matching.
import {resolveFootball} from './football-source.mjs';
import {presentation} from './response-format.mjs';

// The shared envelope intentionally requires a question/statement starter.
// Bare game strings have neither, so admit the same finite literal directive
// here only when the entire remaining game matches the strict grammar below.
function gamePresentation(event) {
  const shared=presentation(event);if(shared)return shared;
  const token='(yes\\s*(?:or|/)\\s*no|JSON)';
  const directive=`(?:(?:answer|respond|reply)(?:\\s+only)?(?:\\s+(?:with|in))?\\s+${token}(?:\\s+only)?|return(?:\\s+only)?\\s+(JSON)(?:\\s+only)?)`;
  const prefix=new RegExp(`^${directive}\\s*:\\s*(.+)$`,'i');
  const suffix=new RegExp(`^(.+[?.!])\\s+${directive}[.!]?$`,'i');
  let m,proposition,format;
  if((m=event.trim().match(prefix))){format=m[1]||m[2];proposition=m[3];}
  else if((m=event.trim().match(suffix))){proposition=m[1];format=m[2]||m[3];}
  else return null;
  if(prefix.test(proposition)||suffix.test(proposition))return null;
  return {proposition,format:format.toLowerCase()==='json'?'json':'yes-no'};
}

export function resolveFootballMatchday(event) {
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=gamePresentation(event);
  const text=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  let m,competition,pair,teams,matchday;
  if((m=text.match(/^(.+?): (.+?) on matchday (\d{1,2})$/i)) ||
     (m=text.match(/^(.+?): (.+?) \(matchday (\d{1,2})\)$/i))) {
    competition=m[1];pair=m[2];matchday=m[3];
  }else if((m=text.match(/^(.+?) in (?:the )?(.+?) on matchday (\d{1,2})$/i))) {
    pair=m[1];competition=m[2];matchday=m[3];
  }else if((m=text.match(/^(?:Who won|What was the (?:final score|result|outcome) of) (?:the )?(.+?) match between (.+?) and (.+?) on matchday (\d{1,2})$/i))) {
    competition=m[1];teams=[m[2],m[3]];matchday=m[4];
  }else return null;
  // A matchday alone is not an event identity: require the full consecutive
  // season and division. Every selector is then revalidated by resolveFootball.
  const season='\\d{4}[-/]\\d{2,4}';
  const division='(?:(?:German|Deutsche)\\s+)?(?:Bundesliga|(?:2\\.?|second)\\s+Bundesliga)';
  if(!new RegExp(`^(?:${season}\\s+${division}|${division}\\s+${season})$`,'i').test(competition))return null;
  if(!teams) {
    const p=pair.match(/^(.+?)\s+(?:vs\.?|versus|v|[-–])\s+(.+)$/i);
    if(!p)return null;
    teams=[p[1],p[2]];
  }
  const normalized=`What was the result of ${teams[0]} vs ${teams[1]} in the ${competition} on matchday ${matchday}?`;
  if(normalized.length>300)return null;
  const answer=resolveFootball(normalized);
  if(!answer?.resolved || typeof answer.resolved_yes!=='boolean' ||
     answer.outcome!==(answer.resolved_yes?'yes':'no') ||
     new Set(answer.sources.map(u=>new URL(u).hostname)).size<2)return null;
  return {...answer,event,normalized_event:normalized,
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}:{}),
    interpretation_scope:'Complete game-string grammar over a unique finished source fixture. Both exact participant identities, division, full consecutive season and matchday are retained. YES denotes a decisive full-time result and NO a draw, following the existing result-query convention; winner and home/away scores state the actual result. Neither a calendar date nor a market settlement time is inferred from the matchday.',
    answered_from:'exact-source-checked-football-matchday-game'};
}
