// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Input grammar and selector intersection only; no factual archive additions.
import {footballDatabase,resolveFootball,notFound} from './football-source.mjs';
import {resolveFootballGame} from './football-game.mjs';
import {resolveFootballMatchday} from './football-matchday.mjs';
import {resolveFootballSelectors} from './football-selectors.mjs';
import {f1Database,resolveF1} from './f1-source.mjs';
import {resolveDatedRace} from './race-date.mjs';
import {resolveTennis} from './tennis-source.mjs';
import {resolveFomc} from './fomc-source.mjs';
import {presentation} from './response-format.mjs';
const names=['event','question','query','q','event_name'];
const dates=['date','event_date'];
const ids=['event_id','match_id'];
const fields=new Set([...names,...dates,...ids]);
const archive=footballDatabase();
const byId=new Map();
for(const r of archive.records){const k='openligadb:'+r.match_id;if(!byId.has(k))byId.set(k,[]);byId.get(k).push(r);}
for(const r of f1Database().races){
  if(!Number.isSafeInteger(r.year)||!Number.isSafeInteger(r.round)||r.round<1||r.round>99)continue;
  const k=`f1db:${r.year}:${r.round}:race`;
  if(!byId.has(k))byId.set(k,[]);byId.get(k).push(r);
}
function document(raw) {
  if(raw.length>2000)throw Error('The structured event document exceeds 2000 characters.');
  const value=JSON.parse(raw);
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('The event document must be a JSON object.');
  // Tokenize strings as whole tokens, including escaped quotes. Conservatively
  // refuse repeated members across the flat root/params envelope as well.
  const tokens=raw.match(/"(?:\\.|[^"\\])*"|[{}\[\]:,]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g)||[];
  const seen=new Set();
  for(let i=0;i<tokens.length-1;i++)if(tokens[i][0]==='"'&&tokens[i+1]===':'){
    const key=JSON.parse(tokens[i]);if(seen.has(key))throw Error('Duplicate JSON members do not establish one event identity.');seen.add(key);
  }
  const result=[];
  function collect(obj,nested=false){
    for(const [k,v] of Object.entries(obj)){
      if(k==='params'&&!nested){if(!v||typeof v!=='object'||Array.isArray(v))throw Error('params must be one JSON object.');collect(v,true);}
      else {if(!fields.has(k)||typeof v!=='string')throw Error('Unsupported event document member or non-string selector.');result.push([k,v]);}
    }
  }
  collect(value);return result;
}
const publicId=value=>/^(?:openligadb|f1db):/.test(value.trim());
export function prepareEventInput(params) {
  const all=[...params.entries()];
  const extended=all.some(([k,v])=>dates.includes(k)||ids.includes(k)||k==='event_name'||names.includes(k)&&(/^[\s]*[\[{]/.test(v)||publicId(v)));
  if(!extended)return null;
  const display=all.filter(([k])=>fields.has(k)).map(([k,v])=>`${k}=${v}`).join('&').slice(0,2000);
  try {
    const collected=[];
    for(const [k,v] of all)if(fields.has(k)){
      if(names.includes(k)&&/^[\s]*[\[{]/.test(v))collected.push(...document(v));
      else if(names.includes(k)&&publicId(v))collected.push(['event_id',v]);
      else collected.push([k,v]);
    }
    const unique=keys=>{
      const values=collected.filter(([k])=>keys.includes(k)).map(([,v])=>v.trim());
      if(values.some(v=>!v)||new Set(values).size>1)throw Error('Empty or conflicting event identity selectors.');
      return values[0]||null;
    };
    const event=unique(names),date=unique(dates),id=unique(ids);
    if(!event&&!id)throw Error('A date alone does not identify an event.');
    if(event&&(event.length>300||/[\x00-\x1f]/.test(event)))throw Error('The complete event name/question must be bounded text.');
    if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))throw Error('The explicit calendar date is invalid.');
    if(id&&!/^openligadb:[1-9]\d{0,14}$/.test(id)&&!/^f1db:\d{4}:[1-9]\d?:race$/.test(id))throw Error('Only explicit openligadb:<matchID> or f1db:<year>:<round>:race identifiers are supported; other or unnamespaced IDs are not inferred.');
    return {event,date,id,display};
  }catch(error){return {display,error:error.message};}
}
const completeFootball=event=>resolveFootballSelectors(event)||resolveFootballMatchday(event)||resolveFootballGame(event)||resolveFootball(event,{allowUnqualified:true});
const completeFomc=event=>{
  const answer=resolveFomc(event);
  return answer?.resolved&&answer.event_date&&answer.decision&&answer.evidence?answer:null;
};
export async function resolveEventInput(input,dispatch) {
  const fail=reason=>notFound(input.display,reason);
  if(input.error)return fail(input.error);
  const {event,date,id}=input;
  const records=id?byId.get(id):null;
  if(id&&records?.length!==1)return fail('No unique independently verified fixture establishes the supplied public event ID.');
  const record=records?.[0],race=!!id?.startsWith('f1db:');
  if(record&&date&&record.date!==date)return fail('The public event ID and explicit calendar date identify different events.');
  if(race&&(record.date>new Date().toISOString().slice(0,10)||record.podium?.length!==3||record.podium_ids?.length!==3||new Set(record.sources.map(u=>new URL(u).hostname)).size<2))return fail('The public race ID has no complete independently verified finished race result.');
  let answer,normalized=event,fomcSelected=false;
  if(!event){
    normalized=race?`Who won the ${record.title}?`:`What was the result of ${record.teams.join(' vs ')} in the ${record.season} ${record.division===2?'2. ':''}Bundesliga on ${record.date}?`;
    answer=race?resolveF1(normalized):resolveFootball(normalized);
  }else{
    answer=completeFootball(event);
    if(!answer?.resolved&&(date||record)){
      // Append a selector only to fully accepted archived grammar. Never
      // shorten participant text, overwrite a date or use an ID's result for
      // an unrecognized name/proposition. Each resolver requires one exact day.
      const selected=event.trim().replace(/[?.!]+$/,'')+' on '+(date||record.date);
      let normalizedSelected=selected;
      let appended=completeFootball(selected)||resolveDatedRace(selected);
      if(!appended?.resolved)appended=resolveTennis(selected);
      // The complete FOMC actor, policy predicate and exact decimal threshold
      // are parsed unchanged. The mandatory source event_date check below
      // rejects absent announcements rather than selecting a nearby decision.
      if(!appended?.resolved)appended=completeFomc(selected);
      if(!appended?.resolved){
        // A literal suffix is presentation, not part of the event's identity.
        // Only the existing finite envelope can be moved outside the date:
        // retain its entire proposition, including every predicate/condition.
        const envelope=presentation(event);
        if(envelope){
          const scoped=envelope.proposition.trim().replace(/[?.!]+$/,'')+' on '+(date||record.date);
          const result=[completeFootball(scoped),resolveDatedRace(scoped),resolveTennis(scoped),completeFomc(scoped)].find(a=>a?.resolved);
          if(result?.resolved){
            appended={...result,answer:result.resolved_yes?'YES':'NO',requested_format:envelope.format,
              presentation_scope:'One literal presentation envelope retained outside the exact date selector; the complete proposition and all source identity constraints remain checked.'};
            normalizedSelected=scoped;
          }
        }
      }
      if(appended?.resolved){answer=appended;normalized=normalizedSelected;fomcSelected=!!appended.decision&&!!appended.evidence;}
    }
    if(!answer?.resolved)answer=await dispatch(event);
  }
  if(answer?.resolved!==true||typeof answer.resolved_yes!=='boolean'||answer.outcome!==(answer.resolved_yes?'yes':'no'))return fail('No source-backed result matches the complete event input.');
  if(date&&answer.event_date!==date)return fail('The resolved event does not establish the requested calendar date.');
  if(id&&!race&&(answer.match_id!==record.match_id||answer.event_date!==record.date||answer.home_team!==record.teams[0]||answer.away_team!==record.teams[1]||answer.home_score!==record.scores[0]||answer.away_score!==record.scores[1]))return fail('The complete requested name/proposition and public ID do not establish the identical source fixture.');
  // Source-record membership plus date, winner and complete podium establish
  // the composite public year/round ID; the proposition's polarity is retained.
  if(race&&(answer.event_date!==record.date||answer.winner!==record.podium[0]||JSON.stringify(answer.podium)!==JSON.stringify(record.podium)||!record.sources.every(u=>answer.sources?.includes(u))))return fail('The complete requested name/proposition and public ID do not establish the identical source race.');
  return {...answer,event:event||id,normalized_event:normalized,input_identity:{event_name:event,event_date:date,event_id:id},
    ...(id?{event_id:id}:{}),...(race?{race_id:id,race_title:record.title,race_year:record.year,race_round:record.round}:{}),resolved_at:null,
    input_scope:fomcSelected?'Every supplied complete FOMC policy proposition, calendar date and public ID must identify the identical source-backed announcement. The actor, action, negation, units and exact decimal thresholds are retained; no nearby decision, effective daily rate, absent event or market settlement timestamp is substituted.':answer.podium?'Every supplied name/question, calendar date and namespaced public ID must identify the identical source-backed finished race. f1db:<year>:<round>:race denotes the published F1DB season round, not qualifying, sprint, championship or a market ID. Duplicate members, conflicting identities and unsupported conditions abstain. Local event dates do not establish market settlement timestamps.':answer.date_sources&&answer.runner_up?'Every supplied name/question and calendar date must identify the identical source-backed completed singles final, edition, division and both finalists. All predicates, negation and conditions remain checked. Unsupported rounds, ambiguous names, conflicting selectors and absent records abstain. No tennis ID or market settlement timestamp is inferred.':'Every supplied name/question, calendar date and namespaced public ID must identify the same source-backed event. JSON is a flat string-valued identity object, optionally under params. Unknown namespaces, duplicate members, conflicting identities and unsupported conditions abstain. IDs currently cover independently corroborated OpenLigaDB football fixtures only; the local event date is not a market settlement timestamp.'};
}
