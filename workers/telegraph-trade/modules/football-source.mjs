// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Scores CC0; independently joined database and sourced aliases ODbL 1.0.
import text from './football-verified.json';
import {datedText,resolveExtendedFixture} from './event-extended.mjs';
import {normalizeEvent} from './event-language.mjs';
import {presentation} from './response-format.mjs';
import {parseFootballPredicate,evaluateFootballPredicate} from './football-predicates.mjs';
const archive=JSON.parse(text);
const norm=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const codes=new Set(['fc','sc','sv','vfl','vfb','tsg','fsv','sg','bsc','dsc']);
const short=s=>norm(s).split(' ').filter(x=>!codes.has(x)).join(' ');
const identities=new Map();
function add(name,id){const k=norm(name);if(!identities.has(k))identities.set(k,new Set());identities.get(k).add(id);}
for(const [id,names] of Object.entries(archive.aliases))for(const name of names){
  add(name,id);add(short(name),id);
  const m=name.match(/^1\.\s+(?:FC|FSV)\s+(.+)$/i);if(m)add(m[1],id);
}
const identity=name=>{const ids=identities.get(norm(name));return ids?.size===1?[...ids][0]:null;};
export function footballDatabase(){return archive;}
export function notFound(event,reason){return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:false,outcome:'unresolved',winner:null,resolved_at:null,sources:[],error:{code:'EVENT_NOT_FOUND',message:reason},summary:`Not found. ${reason}`,answered_from:'exact-football-match-abstention',as_of:new Date().toISOString()};}
function competition(input){
  if(!input)return {};
  const m=input.trim().match(/^(?:(\d{4}[-/]\d{2,4})\s+)?(?:(?:German|Deutsche)\s+)?(Bundesliga|(?:2\.?|second)\s+Bundesliga)(?:\s+(\d{4}[-/]\d{2,4}))?$/i);
  if(!m||m[1]&&m[3])return null;
  const value=m[1]||m[3];let season;
  if(value){const [start,rawend]=value.split(/[-/]/),end=rawend.length===2?start.slice(0,2)+rawend:rawend;if(Number(end)!==Number(start)+1)return null;season=start+'-'+end.slice(-2);}
  return {division:/^(?:2|second)/i.test(m[2])?2:1,...(season?{season}:{})};
}
function parse(event,allowUnqualified=false){
  let s=event.trim().replace(/[?.!]+$/,'');
  const perfect=s.match(/^(?:Has|Have) (.+?) (not )?(won against|beaten|defeated|lost to|drawn with|won|lost|drawn)(\s.+)$/i);
  if(perfect){const verbs={'won against':'win against',beaten:'beat',defeated:'defeat','lost to':'lose to','drawn with':'draw with',won:'win',lost:'lose',drawn:'draw'};s=`Did ${perfect[1]} ${perfect[2]||''}${verbs[perfect[3].toLowerCase()]}${perfect[4]}`;}
  const dated=datedText(s);let selector={};
  if(dated){
    if(!dated.date)return {error:'The supplied calendar date is invalid.'};
    s=dated.text;
    let m=s.match(/^(.+)\s+in (?:the )?(.+?)\s+on DATE$/i)||s.match(/^(.+?)\s+on DATE\s+in (?:the )?(.+)$/i);
    if(m){
      const comp=competition(m[2]);
      if(comp){s=m[1];selector={...comp,date:dated.date};}
      else if(allowUnqualified&&(m=s.match(/^(.+?)\s+on DATE$/i))){
        // "goals in A vs B" contains a predicate's in, not a league selector.
        // Keep every word before the date; any explicit unsupported league
        // remains in the participant name and cannot pass exact identity.
        s=m[1];selector={date:dated.date};
      }else return {error:'The complete competition/season name does not match a supported Bundesliga division.'};
    }
    else if((m=s.match(/^(.+?)\s+on DATE$/i))){s=m[1];selector={date:dated.date};}
    else return null; // Never drop an extra condition after the date.
  }else{
    const m=s.match(/^(.+)\s+in (?:the )?(.+?)\s+on matchday (\d{1,2})$/i);
    if(!m)return null;
    const comp=competition(m[2]);if(!comp?.season||Number(m[3])<1||Number(m[3])>34)return {error:'A matchday requires a complete verified division and consecutive season years.'};
    s=m[1];selector={...comp,matchday:Number(m[3])};
  }
  const predicate=parseFootballPredicate(s);
  if(predicate)return {selector,...predicate};
  let m,teams,kind,negative=false,goals;
  if((m=s.match(/^(?:Did|Will) (.+?) (not )?(?:beat|defeat|win against|win (?:the )?(?:Bundesliga )?match against) (.+)$/i))){teams=[m[1],m[3]];kind='win';negative=!!m[2];}
  else if((m=s.match(/^(?:Did|Will) (.+?) (not )?lose to (.+)$/i))){teams=[m[1],m[3]];kind='lose';negative=!!m[2];}
  else if((m=s.match(/^(?:Did|Will) (.+?) (not )?draw (?:with|against) (.+)$/i))){teams=[m[1],m[3]];kind='draw';negative=!!m[2];}
  else if((m=s.match(/^(?:Did|Will) (.+?) (not )?(win|lose|draw)$/i))){teams=[m[1]];kind=m[3].toLowerCase();negative=!!m[2];}
  else if((m=s.match(/^Did (.+?) (not )?score (\d{1,2}) goals against (.+)$/i))){teams=[m[1],m[4]];kind='goals';negative=!!m[2];goals=Number(m[3]);}
  else if((m=s.match(/^(?:Who won|What was the (?:final score|result|outcome) of|Resolve (?:the )?(?:result|outcome) of) (.+?)\s+(?:vs\.?|versus|against|v|[-–])\s+(.+)$/i))){teams=m.slice(1);kind='result';}
  else return null;
  return {selector,teams,kind,negative,goals};
}
export function resolveFootball(event,options={}){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  // The ordinary dispatcher keeps its original marker gate. An explicit opt-in
  // is used only after its HTTP-404 result for complete dated club requests.
  const namedCompetition=/\bBundesliga\b/i.test(event);
  if(!namedCompetition&&!options.allowUnqualified)return null;
  // Existing supported requests keep their original full response and sources.
  if(resolveExtendedFixture(event)?.resolved)return null;
  const envelope=presentation(event),original=envelope?.proposition||event;
  const normalized=normalizeEvent(original)||original;
  const p=parse(normalized,!namedCompetition&&options.allowUnqualified);if(!p)return null;
  if(p.error)return namedCompetition?notFound(event,p.error):null;
  if(!namedCompetition&&(!p.selector.date||p.teams.length!==2))return null;
  const ids=p.teams.map(identity);
  if(ids.some(x=>!x)||new Set(ids).size!==ids.length)return notFound(event,'Every requested subject/opponent must identify a distinct uniquely sourced club; no fuzzy name or numeric suffix is discarded.');
  const {date,division,season,matchday}=p.selector;
  if(date&&date>new Date().toISOString().slice(0,10))return notFound(event,'A future fixture has no verified finished result.');
  const matches=archive.records.filter(r=>(!date||r.date===date)&&(!division||r.division===division)&&(!season||r.season===season)&&(!matchday||r.matchday===matchday)&&ids.every(id=>r.team_ids.includes(id)));
  if(matches.length!==1)return notFound(event,'No unique finished, independently corroborated fixture matches every requested subject, competition, season and date/matchday constraint.');
  const r=matches[0],i=r.team_ids.indexOf(ids[0]),draw=r.scores[0]===r.scores[1],w=draw?-1:r.scores[0]>r.scores[1]?0:1;
  // Defensive factual validation: archive failures must never become labels.
  if(r.team_ids.length!==2||r.team_ids[0]===r.team_ids[1]||r.scores.length!==2||r.scores.some(v=>!Number.isSafeInteger(v)||v<0)||new Set(r.sources.map(u=>new URL(u).hostname)).size<2)return notFound(event,'The matching source record is incomplete or inconsistent.');
  const computed=evaluateFootballPredicate(p,r,i);
  if(computed?.unresolved)return notFound(event,computed.unresolved);
  let yes=computed?computed.yes:p.kind==='win'?w===i:p.kind==='lose'?w>=0&&w!==i:p.kind==='draw'?draw:p.kind==='goals'?r.scores[i]===p.goals:!draw;
  if(!computed&&p.negative)yes=!yes;
  const winner=w<0?null:r.teams[w];
  const result=draw?`${r.teams[0]} and ${r.teams[1]} drew ${r.scores.join('-')}.`:`${winner} defeated ${r.teams[1-w]} ${r.scores[w]}-${r.scores[1-w]}.`;
  const detail=computed?computed.detail:p.kind==='goals'?` ${r.teams[i]} scored ${r.scores[i]} goals.`:'';
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,winner,resolved_at:null,event_date:r.date,
    participants:r.teams,home_team:r.teams[0],away_team:r.teams[1],home_score:r.scores[0],away_score:r.scores[1],score:r.scores.join('-'),league:r.league,season:r.season,matchday:r.matchday,match_id:r.match_id,
    predicate:p.kind,subject:r.teams[i],requested_participants:p.teams,matched_team_ids:ids,matched_constraints:p.selector,
    summary:(p.kind==='result'?'':yes?'Yes. ':'No. ')+result+` ${r.division===2?'2. ':''}Bundesliga, ${r.season}, ${r.date}.`+detail,
    sources:r.sources,checked_at:r.checked_at,source_snapshot_built_at:archive.built_at,answered_from:'exact-cross-checked-football-fixture',
    interpretation_scope:'Full-time football result only. Date is the local fixture calendar day, not a market settlement timestamp. Every explicit identity/competition/season/date constraint is retained.',
    attribution:archive.attribution,snapshot_database_license:archive.license,database_license_url:archive.license_url,response_text_license:'CC0-1.0',database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/football',
    ...(envelope?{answer:yes?'YES':'NO',requested_format:envelope.format}:{}),as_of:new Date().toISOString()};
}
