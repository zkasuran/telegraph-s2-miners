// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Grammar only. Two complete selectors must resolve to the SAME source fixture.
import {datedText} from './event-extended.mjs';
import {resolveFootballGame} from './football-game.mjs';
import {resolveFootballMatchday} from './football-matchday.mjs';
import {presentation} from './response-format.mjs';

function gamePresentation(event) {
  const shared=presentation(event);if(shared)return shared;
  // Same finite literal formatting envelope as the existing matchday grammar.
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

export function resolveFootballSelectors(event) {
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=gamePresentation(event);
  const text=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  const dated=datedText(text);if(!dated?.date)return null;
  let m,dateGame,dayGame,matchday;
  if((m=dated.text.match(/^(.+) on matchday (\d{1,2}) on DATE$/i))) {
    dateGame=`${m[1]} on ${dated.date}`;
    dayGame=`${m[1]} on matchday ${m[2]}`;matchday=Number(m[2]);
  }else if((m=dated.text.match(/^(.+) (on DATE|\(DATE\)) \(matchday (\d{1,2})\)$/i))) {
    dateGame=`${m[1]} ${m[2].replace('DATE',dated.date)}`;
    dayGame=`${m[1]} on matchday ${m[3]}`;matchday=Number(m[3]);
  }else {
    // Do not intercept any already working unformatted date-only request.
    if(!envelope)return null;
    dateGame=text;
  }
  const byDate=resolveFootballGame(dateGame);if(!byDate?.resolved)return null;
  if(dayGame) {
    // The day parser requires a consecutive complete season and division.
    // It retains all participant text. Neither selector is optional here.
    const byDay=resolveFootballMatchday(dayGame);
    if(!byDay?.resolved||byDay.match_id!==byDate.match_id ||
       byDay.matchday!==matchday||byDate.matchday!==matchday ||
       byDate.event_date!==dated.date||byDay.event_date!==dated.date ||
       byDay.home_team!==byDate.home_team||byDay.away_team!==byDate.away_team ||
       byDay.home_score!==byDate.home_score||byDay.away_score!==byDate.away_score ||
       byDay.resolved_yes!==byDate.resolved_yes)return null;
  }
  if(typeof byDate.resolved_yes!=='boolean'||
     byDate.outcome!==(byDate.resolved_yes?'yes':'no'))return null;
  return {...byDate,event,
    ...(dayGame?{normalized_matchday_event:dayGame,matched_constraints:{...byDate.matched_constraints,matchday}}:{}),
    ...(envelope?{answer:byDate.resolved_yes?'YES':'NO',requested_format:envelope.format}:{}),
    resolved_at:null,
    interpretation_scope:'Complete source-backed football game only. Every participant, division, season and calendar date is retained; when a matchday is supplied, both complete selectors must identify the identical finished fixture, including date, score and home/away clubs. YES denotes a decisive full-time result, NO a draw, following the existing result-query convention. No market settlement time is inferred.',
    answered_from:'exact-source-checked-football-selectors'};
}
