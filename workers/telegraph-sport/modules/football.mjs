// Source-published Bundesliga aliases, latest matchups and dated league/team games.
// Existing single-team human-league and all other sport routes keep their path.
import {readJSON, openLigaResult, templateAt, cleanWiki,
  withFootballStatus, resultBody, refusal, parsedDates} from './verified.mjs';

const norm=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const words=new Set('what whats is was were are how end ended between and the a an score scores of for game games result results final latest last most recent recorded completed in on at vs versus against please tell me show give did do does who won win'.split(' '));
const secondDivision=/\b(?:2\.?\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/i;
const datedDivision=text=>secondDivision.test(text)?{shortcut:'bl2',name:'2. Bundesliga',key:'bundesliga2'}:
  /\b(?:bundesliga|bl1)\b/i.test(text)?{shortcut:'bl1',name:'Bundesliga',key:'bundesliga'}:null;
const strip=text=>norm(String(text).replace(/\bwhat['’]s\b/gi,'what is')
  .replace(/\b(?:2\.?\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/gi,' ')
  .replace(/\b(?:bundesliga|bl1)\b/gi,' ')).split(' ').filter(w=>!words.has(w)).join(' ');

export function identities(matches) {
  const names=new Map(), aliases=new Map();
  for (const match of matches) for (const team of [match.team1,match.team2]) {
    if (!Number.isInteger(team?.teamId)||!team.teamName) throw new Error('Football source team identity unavailable');
    const previous=names.get(team.teamId);
    if (previous && previous.teamName!==team.teamName) throw new Error('Football source team identities conflict');
    names.set(team.teamId,team);
    for (const label of [team.teamName,team.shortName]) {
      const alias=strip(label);
      if (alias.length<3) continue;
      if (!aliases.has(alias)) aliases.set(alias,new Set());
      aliases.get(alias).add(team.teamId);
    }
  }
  return {names,aliases};
}

export function resolve(text,catalog) {
  let remaining=' '+strip(text)+' ';const ids=new Set();
  for (const [alias,found] of [...catalog.aliases].sort((a,b)=>b[0].length-a[0].length)) {
    if (!remaining.includes(' '+alias+' ')) continue;
    if (found.size!==1) return {ids,error:true};
    ids.add([...found][0]);remaining=remaining.split(' '+alias+' ').join(' ');
  }
  return {ids,error:!!remaining.trim(),residual:remaining.trim()};
}

// Current Wikipedia auto-generated standings store the source result matrix
// in Sports table, not Sports results. Team codes may include Ö, as published.
export function matrixResult(wikitext,match,catalog) {
  const found=[];
  for (const start of String(wikitext).matchAll(/\{\{\s*(?:#invoke:\s*)?sports (?:table|results)\b/gi)) {
    const args=templateAt(wikitext,start.index);if (!args) continue;
    const fields=new Map();
    for (const arg of args.slice(1)) {
      const equal=arg.indexOf('=');if (equal<0) continue;
      fields.set(arg.slice(0,equal).trim(),arg.slice(equal+1).trim());
    }
    const codes=new Map();
    for (const [key,value] of fields) {
      const name=/^name_([^_\s=]+)$/.exec(key);if(!name)continue;
      const labels=[cleanWiki(value),...[...value.matchAll(/\[\[([^\]|]+)/g)].map(m=>m[1])];
      const ids=new Set();
      for(const [alias,identities] of catalog.aliases) if (identities.size===1&&labels.some(label=>(' '+strip(label)+' ').includes(' '+alias+' '))) ids.add([...identities][0]);
      if(ids.size===1) codes.set(name[1],[...ids][0]);
    }
    const home=[...codes].filter(([,id])=>id===match.team1.teamId).map(([code])=>code);
    const away=[...codes].filter(([,id])=>id===match.team2.teamId).map(([code])=>code);
    if(home.length!==1||away.length!==1||home[0]===away[0])continue;
    const key=`match_${home[0]}_${away[0]}`;
    const goals=/^(\d+)\s*[–−-]\s*(\d+)$/.exec(cleanWiki(fields.get(key)||''));
    if(goals) found.push({home_score:+goals[1],away_score:+goals[2],note:cleanWiki(fields.get(key+'_note')||'')});
  }
  return found.length===1?found[0]:null;
}

const months='january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
function withoutDates(text) {
  return String(text).replace(/\b\d{4}([-/.])\d{1,2}\1\d{1,2}\b/g,' ')
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${months})\\b\\.?(?:,?\\s+\\d{4})?`,'gi'),' ')
    .replace(new RegExp(`\\b(?:${months})\\b\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,'gi'),' ');
}

// A league and one exact date request the whole recorded gameday, not two
// unknown team names. Consume every constraint before entering this handler.
export function datedLeagueRequest(text,q=new URLSearchParams()) {
  const dates=parsedDates(text,new Date().getUTCFullYear());
  const division=datedDivision(text);
  if(dates.invalid||dates.dates.length!==1||!division)return false;
  if(/\b(?:today|yesterday|tomorrow|tonight|live|current|currently|now|preseason|playoffs?|season)\b/i.test(text))return false;
  if(strip(withoutDates(text)))return false;
  for(const key of ['team','home_team','home','away_team','away']) {
    const value=q.get(key)?.trim();
    if(!value||/^(?:\{.*\}|:?(?:team|home_team|home|away_team|away))$/i.test(value))continue;
    // The team field can itself contain the whole league-only question. A
    // separate side constraint cannot be silently discarded by a scoreboard.
    if(key!=='team'||strip(withoutDates(value))||datedDivision(value)?.key!==division.key)return false;
    const supplied=parsedDates(value,+dates.dates[0].slice(0,4));
    if(supplied.invalid||supplied.dates.some(date=>date!==dates.dates[0]))return false;
  }
  return true;
}

export async function datedLeagueScore(text,intent,q=new URLSearchParams()) {
  if(!datedLeagueRequest(text,q))return null;
  const division=datedDivision(text);
  const date=parsedDates(text,new Date().getUTCFullYear()).dates[0];
  const season=+date.slice(0,4)-(+date.slice(5,7)<8?1:0);
  const url=`https://api.openligadb.de/getmatchdata/${division.shortcut}/${season}`;
  const data=await readJSON(url);
  if(!Array.isArray(data)||!data.length)throw new Error('Football source returned no season fixtures');
  const catalog=identities(data),matches=data.filter(m=>m.matchDateTimeUTC?.slice(0,10)===date);
  if(!matches.length)return refusal(intent,`No ${division.name} fixture was published on the requested exact UTC date; no other date was substituted.`,'result_not_verified');
  if(matches.some(m=>!Number.isInteger(m.matchID))||new Set(matches.map(m=>m.matchID)).size!==matches.length)throw new Error('Football source fixture identities conflict');
  const title=`Template:${season}–${String(season+1).slice(-2)} ${division.name} table`;
  const wiki=await readJSON('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'}));
  const table=wiki.parse?.wikitext?.['*'];
  if(!table)return refusal(intent,`The independent ${division.name} final-score matrix was unavailable.`,'source_not_verified');
  const sources=[{name:'OpenLigaDB',url,license:'ODbL 1.0'},
    {name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_')),license:'CC BY-SA 4.0',revision:wiki.parse.revid}];
  const games=[],unverified=[];
  for(const match of matches.sort((a,b)=>Date.parse(a.matchDateTimeUTC)-Date.parse(b.matchDateTimeUTC)||a.matchID-b.matchID)) {
    let game=openLigaResult(match),error='not_final';
    if(game&&Date.parse(game.kickoff)<=Date.now()) {
      const independent=matrixResult(table,match,catalog);error='source_conflict';
      if(independent&&independent.home_score===game.home_score&&independent.away_score===game.away_score) {
        game=independent.note?withFootballStatus(game,independent):game;
        if(game) {
          games.push({...resultBody({...game,date,request_date_basis:'UTC calendar date',league:division.name,league_name:division.name,competition_key:division.key,score_unit:'goals',
            independent_score_agreement:true,independent_date_agreement:false,
            completion_basis:'Exact UTC date and kickoff from OpenLigaDB; feed completion flag and final goals corroborated by an independent designated-side season matrix'},intent,sources),
            supported:true,state:'post',live:false,start_time:game.kickoff});
          continue;
        }
      }
    }
    unverified.push({date,source_match_id:match.matchID,home_team:match.team1.teamName,away_team:match.team2.teamName,error});
  }
  if(!games.length)return {...refusal(intent,`No completed ${division.name} score on this exact UTC date could be corroborated; no other gameday was substituted.`,'result_not_verified'),date,unverified_games:unverified};
  const summary=`${division.name} scores on ${date} (UTC calendar date): `+games.map(g=>`${g.home_team} ${g.home_score}-${g.away_score} ${g.away_team} (${g.status.toLowerCase()})`).join('; ')+'.'+
    (unverified.length?` ${unverified.length} other published fixture(s) have no verified final score; coverage is incomplete.`:' All published fixtures on this date have corroborated final scores.');
  return {...games[0],summary,games,unverified_games:unverified,coverage_complete:unverified.length===0,
    source_fixture_count:matches.length,date,resolved_request_date:date,selection:'exact_dated_league_gameday',
    singular_fields_selection:'First verified fixture in ascending source UTC kickoff then source match ID; singular fields do not identify a uniquely latest game'};
}

async function datedSingleTeam(text,intent,q,date) {
  // An exact day plus one completely resolved team can identify one fixture.
  // Two-team requests retain the existing historical route and its semantics.
  if(/\s+(?:vs\.?|versus|against|at|@)\s+|\bbetween\b/i.test(text))return null;
  const division=datedDivision(text);
  if(!division)return null;
  const season=+date.slice(0,4)-(+date.slice(5,7)<8?1:0);
  const url=`https://api.openligadb.de/getmatchdata/${division.shortcut}/${season}`;
  const data=await readJSON(url);
  if(!Array.isArray(data)||!data.length)return null;
  const catalog=identities(data),named=resolve(withoutDates(text),catalog);
  if(named.error||named.ids.size!==1)return null;
  const id=[...named.ids][0];
  for(const key of ['team','home_team','home','away_team','away']) {
    const value=q.get(key);
    if(!value||/^(?:\{.*\}|:?(?:team|home_team|home|away_team|away))$/i.test(value))continue;
    const supplied=resolve(withoutDates(value),catalog);
    if(supplied.error||supplied.ids.size!==1||![...supplied.ids].every(t=>t===id)) {
      return refusal(intent,`A separately supplied team conflicts with the dated single-team ${division.name} request.`,'matchup_mismatch');
    }
  }
  const matches=data.filter(m=>m.matchDateTimeUTC?.slice(0,10)===date
    &&[m.team1.teamId,m.team2.teamId].includes(id));
  if(matches.length!==1)return refusal(intent,`The named team and exact date do not identify one ${division.name} fixture; no opponent or date was substituted.`,'result_not_verified');
  const match=matches[0];let game=openLigaResult(match);
  if(!game||Date.parse(game.kickoff)>Date.now())return refusal(intent,`The requested dated ${division.name} fixture has no verified completed result.`,'not_final');
  const title=`Template:${season}–${String(season+1).slice(-2)} ${division.name} table`;
  const wikiURL='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'});
  const wiki=await readJSON(wikiURL),table=wiki.parse?.wikitext?.['*'];
  if(!table)return refusal(intent,`The independent ${division.name} final-score matrix was unavailable.`,'source_not_verified');
  const independent=matrixResult(table,match,catalog);
  if(!independent||independent.home_score!==game.home_score||independent.away_score!==game.away_score)return refusal(intent,'The dated league result and independent designated-side final-score matrix disagree.','source_conflict');
  if(independent.note) {
    game=withFootballStatus(game,independent);
    if(!game)return refusal(intent,'The result note does not support this recorded dated score.','source_conflict');
  }
  const body=resultBody({...game,date,request_date_basis:'UTC calendar date',league:division.name,league_name:division.name,competition_key:division.key,score_unit:'goals',
    selection:'exact_dated_team_game',independent_score_agreement:true,independent_date_agreement:false,
    completion_basis:'Exact UTC date and named team identify one league fixture; completion flag and final goals corroborated by an independent designated-side matrix; date and kickoff from OpenLigaDB'},intent,[
      {name:'OpenLigaDB',url,license:'ODbL 1.0'},
      {name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_')),license:'CC BY-SA 4.0',revision:wiki.parse.revid}]);
  return {...body,supported:true,state:'post',live:false,start_time:game.kickoff};
}

export async function latestFootball(text,intent,q=new URLSearchParams()) {
  // Exact second-division dates reuse the same published-fixture and independent
  // matrix checks. Its undated and matchday requests retain their existing routes.
  if(secondDivision.test(text)) {
    const dates=parsedDates(text,new Date().getUTCFullYear());
    if(dates.invalid||dates.dates.length!==1)return null;
    return await datedLeagueScore(text,intent,q)||datedSingleTeam(text,intent,q,dates.dates[0]);
  }
  // bl2 is not bl1; consume the more specific competition before its parent.
  if (!/\b(?:bundesliga|bl1)\b/i.test(text) || /\b(?:2\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/i.test(text)) return null;
  // "Between A and B" is an unordered matchup, just like A versus B.
  // Split both sides and resolve the entire text so unknown constraints in
  // the question prefix/suffix cannot be discarded with the connector.
  const connector=/\s+(vs\.?|versus|against|at|@)\s+/i.exec(text)
    || (/\bbetween\b/i.test(text) ? /\s+(and)\s+/i.exec(text) : null);
  const shortcut=/\bbl1\b/i.test(text);
  const now=new Date(), year=now.getUTCFullYear();
  const dates=parsedDates(text,year);
  // Fully resolved single-team dated requests were rejected by the two-team
  // historical matcher. Preserve all other dated requests on that route.
  if (dates.invalid || dates.dates.length>1) return null;
  if (dates.dates.length===1) return await datedLeagueScore(text,intent,q) || datedSingleTeam(text,intent,q,dates.dates[0]);
  if (/\b(?:19|20)\d{2}\b/.test(text)) return refusal(intent,'A year or season alone identifies multiple Bundesliga games. Supply one exact dated fixture.','ambiguous_game');
  if (/\b(?:today|yesterday|tomorrow|tonight|live|current|currently|now|preseason|playoffs?|season)\b/i.test(text)) {
    return refusal(intent,'Specify a completed latest Bundesliga matchup without a live, calendar or season-only constraint, or supply one exact dated game.','ambiguous_game');
  }
  if (!connector&&!shortcut) return null;
  const season=now.getUTCMonth()>=7?year:year-1;
  const url=`https://api.openligadb.de/getmatchdata/bl1/${season}`;
  const data=await readJSON(url);
  if (!Array.isArray(data)||!data.length) throw new Error('Football source returned no season fixtures');
  const catalog=identities(data);
  let wanted,designatedHome=null,designatedAway=null;
  if (connector) {
    const left=resolve(text.slice(0,connector.index),catalog),right=resolve(text.slice(connector.index+connector[0].length),catalog);
    if (left.error||right.error||left.ids.size!==1||right.ids.size!==1||[...left.ids][0]===[...right.ids][0]) return refusal(intent,'Both latest-matchup sides must name different unambiguous source-published Bundesliga teams.','matchup_mismatch');
    wanted=new Set([...left.ids,...right.ids]);
    if (/^(at|@)$/i.test(connector[1])) {designatedAway=[...left.ids][0];designatedHome=[...right.ids][0];}
  } else {
    const named=resolve(text,catalog);
    if (named.error||named.ids.size>1) return refusal(intent,'The league shortcut request must name one unambiguous source-published Bundesliga team.','matchup_mismatch');
    wanted=named.ids;
  }
  for (const [key,value] of [['team',q.get('team')],['home',q.get('home_team')||q.get('home')],['away',q.get('away_team')||q.get('away')]]) {
    if (!value) continue;
    const named=resolve(value,catalog),id=[...named.ids][0];
    if(key==='team'&&wanted.size===0&&!named.error&&named.ids.size===0&&/\b(?:bundesliga|bl1)\b/i.test(value))continue;
    // The registered team parameter also accepts a complete question. Only
    // its primary-input form may identify two sides; secondary identities
    // remain singular and must agree with every requested fixture constraint.
    const primaryTeam=key==='team'&&!['question','game','query','q'].some(name=>q.get(name))
      &&!((q.get('home_team')||q.get('home'))&&(q.get('away_team')||q.get('away')));
    const limit=primaryTeam&&(/\s+(?:vs\.?|versus|against|at|@)\s+/i.test(value)
      || /\bbetween\b.+\band\b/i.test(value))?2:1;
    if (named.error||!named.ids.size||named.ids.size>limit||![...named.ids].every(team=>wanted.has(team))) return refusal(intent,'A separately supplied team disagrees with the latest Bundesliga matchup.','matchup_mismatch');
    if (key==='home') {if (designatedHome!==null&&designatedHome!==id) return refusal(intent,'Home-team constraints conflict.','home_team_mismatch');designatedHome=id;}
    if (key==='away') {if (designatedAway!==null&&designatedAway!==id) return refusal(intent,'Away-team constraints conflict.','home_team_mismatch');designatedAway=id;}
  }
  const candidates=data.filter(m=>[...wanted].every(id=>[m.team1.teamId,m.team2.teamId].includes(id))
    && (designatedHome===null||m.team1.teamId===designatedHome)
    && (designatedAway===null||m.team2.teamId===designatedAway)
    && m.matchIsFinished && openLigaResult(m) && Date.parse(m.matchDateTimeUTC||m.matchDateTime)<=now.getTime())
    .sort((a,b)=>Date.parse(b.matchDateTimeUTC||b.matchDateTime)-Date.parse(a.matchDateTimeUTC||a.matchDateTime));
  if (!candidates.length) return refusal(intent,'No completed result matching every named Bundesliga team and designated side was verified; no opponent was substituted.','result_not_verified');
  if (candidates.length>1 && candidates[0].matchDateTimeUTC===candidates[1].matchDateTimeUTC) return refusal(intent,'Multiple completed source fixtures have the same latest kickoff. Specify one exact date.','ambiguous_game');
  const match=candidates[0];let game=openLigaResult(match);
  const title=`Template:${season}–${String(season+1).slice(-2)} Bundesliga table`;
  const wikiURL='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'});
  const wiki=await readJSON(wikiURL),table=wiki.parse?.wikitext?.['*'];
  if (!table) return refusal(intent,'The independent Bundesliga final-score matrix was unavailable.','source_not_verified');
  const independent=matrixResult(table,match,catalog);
  if (!independent||independent.home_score!==game.home_score||independent.away_score!==game.away_score) return refusal(intent,'The completed league result and independent home/away final-score matrix disagree.','source_conflict');
  if (independent.note) {
    game=withFootballStatus(game,independent);
    if(!game) return refusal(intent,'The result note does not support this recorded completed score.','source_conflict');
  }
  const body=resultBody({...game,league:'Bundesliga',league_name:'Bundesliga',competition_key:'bundesliga',score_unit:'goals',
    selection:wanted.size===0?'latest_completed_league_game':wanted.size===2?'latest_completed_matchup':'latest_completed_team_game',
    independent_score_agreement:true,independent_date_agreement:false,
    completion_basis:'League completion flag and final goals corroborated by an independent designated home/away season matrix; date and kickoff from OpenLigaDB'},intent,[
      {name:'OpenLigaDB',url,license:'ODbL 1.0'},
      {name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_')),license:'CC BY-SA 4.0',revision:wiki.parse.revid}]);
  return {...body,supported:true,state:'post',live:false,start_time:game.kickoff,
    summary:'Latest recorded completed result: '+body.summary};
}
