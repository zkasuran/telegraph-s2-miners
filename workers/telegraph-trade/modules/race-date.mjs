// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Date grammar only; outcome facts remain in the attributed verified F1 archive.
import {f1Database,resolveF1} from './f1-source.mjs';
import {datedText} from './event-extended.mjs';
import {raceAliases} from './race-aliases.mjs';
import {presentation} from './response-format.mjs';
import dateText from './official-race-dates.json';
const dates=JSON.parse(dateText);
const official=new Map(dates.records.map(r=>[r.title,r]));
const key=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const races=f1Database().races;
const labels=[...new Set(races.map(r=>r.title.replace(/^\d{4}\s+/,'')))].sort((a,b)=>b.length-a.length);
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const undated=new RegExp('('+labels.map(escape).join('|')+')$','i');
export function raceDateDatabase(){return dates;}
export function resolveDatedRace(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=presentation(event),input=envelope?.proposition||event;
  const dated=datedText(input.trim().replace(/[?.!]+$/,''));
  if(!dated?.date||dated.date>new Date().toISOString().slice(0,10))return null;
  // A single complete date can be a trailing selector or a leading date label.
  // Anchors retain the entire event/proposition. Parenthetical conditions and
  // extra dates are never stripped; the unchanged source resolver must still
  // confirm the exact race, participant, predicate and local calendar day.
  const match=dated.text.match(/^(.+?)\s+on DATE$/i)
    ||dated.text.match(/^(.+?)\s+\(DATE\)$/)
    ||dated.text.match(/^(.+?)(?:,\s+|\s+[—–]\s+)DATE$/)
    ||dated.text.match(/^DATE\s*:\s*(.+)$/);
  if(!match)return null; // Extra dates, session/deadline/settlement conditions stay unmatched.
  const alias=raceAliases(match[1]);
  let proposition=alias?.proposition||match[1];
  // A missing edition can be supplied only by the explicit complete date.
  // Every candidate/predicate token remains intact; the source title must still
  // match one unique race whose local day equals that date.
  if(!/\b\d{4}\b/.test(proposition))proposition=proposition.replace(undated,dated.date.slice(0,4)+' $1');
  const answer=resolveF1(proposition+'?');
  if(!answer?.resolved||answer.event_date!==dated.date)return null;
  const rows=races.filter(r=>r.date===dated.date&&key(proposition).endsWith(key(r.title)));
  if(rows.length!==1)return null;
  const proof=official.get(rows[0].title);
  if(proof&&proof.date!==dated.date)return null;
  return {...answer,event,normalized_event:proposition+'?',resolved_at:null,
    requested_event_date:dated.date,
    race_date_check:{title:rows[0].title,requested_date:dated.date,source_date:answer.event_date,
      scope:'Exact race edition and local race calendar day; all subjects, predicates and negation retained. Qualifying, sprints, UTC deadlines and market settlement are not inferred.',
      ...(proof?{official_source:proof.official_url,official_checked_at:proof.checked_at}:{})},
    ...(proof?{sources:[...new Set([...answer.sources,proof.official_url])]}:{}),
    answered_from:'source-checked-exact-dated-f1-race',
    date_scope:'Local race calendar date, not an exact legal or prediction-market settlement timestamp.',
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}:{}),
    official_date_database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/race-dates'};
}
