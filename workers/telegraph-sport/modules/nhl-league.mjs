// Licensed NHL league-only completed scoreboards. No embedded teams or scores.
import {teamNames, seasonGames} from './nhl.mjs';
import {wikiPages, pageText} from './wiki.mjs';
import {parsedDates,refusal} from './verified.mjs';

const grammar=new Set('what whats was were is are how the a an score scores scoreboard of for game games result results final latest last most recent recorded completed in on nhl national hockey league ice hockey please tell me show give did do does'.split(' '));
export function nhlLeagueOnly(text,q=new URLSearchParams()) {
  if(!/\bnhl\b|\bnational hockey league\b|\bice hockey\b/i.test(text))return false;
  if(['home_team','home','away_team','away'].some(key=>q.get(key)?.trim()))return false;
  const dates=parsedDates(text,new Date().getUTCFullYear());
  if(dates.invalid||dates.dates.length>1)return false;
  const months='january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
  const plain=String(text).replace(/\bwhat['’]s\b/gi,'what is')
    .replace(/\b\d{4}([-/.])\d{1,2}\1\d{1,2}\b/g,' ')
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${months})\\b\\.?(?:,?\\s+\\d{4})?`,'gi'),' ')
    .replace(new RegExp(`\\b(?:${months})\\b\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,'gi'),' ')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(!plain||!plain.split(' ').every(word=>grammar.has(word)))return false;
  for(const key of ['question','game','query','q','team']) {
    const value=q.get(key)?.trim();
    if(!value)continue;
    if(!nhlLeagueOnly(value))return false;
    const supplied=parsedDates(value,new Date().getUTCFullYear()).dates;
    if(supplied.length&&supplied[0]!==dates.dates[0])return false;
  }
  return true;
}
const pageURL=title=>'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'));
const fixtureKey=game=>[game.date,...[game.home_team,game.away_team].sort()].join('|');
const order=game=>game.source_match_id||fixtureKey(game);
const memo=new Map(),pending=new Map();

export function leagueResults(records,today,requestedDate=null) {
  const groups=new Map();
  for(const record of records)for(const game of record.games) {
    if(game.date>today)continue;
    const key=fixtureKey(game);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({...record,game});
  }
  // Inconsistent completed rows still determine the newest recorded date.
  // A disputed newest day must never silently become an older scoreboard.
  const dates=[...groups.values()].flatMap(rows=>rows.filter(row=>row.game.final).map(row=>row.game.date)).sort().reverse();
  if(!dates.length&&!requestedDate)throw new Error('NHL league has no source-recorded completed results');
  const date=requestedDate||dates[0],games=[],unverified=[];
  const keys=['date','home_team','away_team','home_score','away_score','decided_by','source_match_id'];
  for(const rows of groups.values()) {
    if(!rows.some(row=>row.game.date===date))continue;
    const game=rows[0].game;
    const agreement=rows.length===2&&new Set(rows.map(row=>row.team)).size===2
      &&[game.home_team,game.away_team].every(team=>rows.some(row=>row.team===team))
      &&rows.every(row=>row.game.final&&row.game.consistent)
      &&(!rows.some(row=>row.game.source_match_id)||rows.every(row=>row.game.source_match_id))
      &&keys.every(key=>rows.every(row=>row.game[key]===game[key]));
    if(!agreement) {
      unverified.push({date,teams:[...new Set(rows.map(row=>row.team))].sort(),error:rows.some(row=>row.game.final)?'source_conflict':'not_final',
        summary:'The two opponent logs do not establish one matching, consistent completed fixture; no score is supplied.'});
      continue;
    }
    const {consistent,season_game_number,...facts}=game;
    const sources=rows.map(row=>({name:'English Wikipedia',url:pageURL(row.title),revision:row.revision,license:'CC BY-SA 4.0',
      license_url:'https://creativecommons.org/licenses/by-sa/4.0/',fetched_at:new Date(row.at).toISOString()}));
    games.push({...facts,score_unit:'goals',winner:game.home_score>game.away_score?game.home_team:game.away_team,
      sources,cross_table_status:'agree',independent_source_agreement:false});
  }
  games.sort((a,b)=>order(a).localeCompare(order(b)));
  unverified.sort((a,b)=>a.teams.join('|').localeCompare(b.teams.join('|')));
  return {date,games,unverified};
}

async function snapshot(year) {
  const hit=memo.get(year);
  if(hit&&Date.now()-hit.at>=0&&Date.now()-hit.at<300000)return hit;
  if(pending.has(year))return pending.get(year);
  const task=build(year);pending.set(year,task);
  try {const result=await task;memo.clear();memo.set(year,result);return result;}
  finally {pending.delete(year);}
}
async function build(year) {
  const registry=(await wikiPages(['National Hockey League'],3600))[0],catalog=pageText(registry.data);
  const teams=teamNames(catalog.parse?.wikitext?.['*']);
  const titles=teams.map(team=>`${year}–${String(year+1).slice(-2)} ${team} season`),bodies=await wikiPages(titles);
  const records=teams.map((team,i)=>{
    const page=pageText(bodies[i].data);
    if(page.parse?.title!==titles[i])throw new Error('NHL league season identity unavailable');
    return {team,title:titles[i],revision:page.parse.revid,at:bodies[i].at,games:seasonGames(page.parse.wikitext['*'],year,teams)};
  });
  return {records,...leagueResults(records,new Date().toISOString().slice(0,10)),at:Math.min(...bodies.map(body=>body.at)),
    catalog_revision:catalog.parse.revid,teams_checked:teams.length,season:year};
}

export async function nhlLeagueScore(text,intent,q=new URLSearchParams()) {
  if(!nhlLeagueOnly(text,q))return null;
  const now=new Date(),activeYear=now.getUTCMonth()>=7?now.getUTCFullYear():now.getUTCFullYear()-1;
  const date=parsedDates(text,now.getUTCFullYear()).dates[0]||null;
  const year=date?(+date.slice(0,4)-(+date.slice(5,7)<7?1:0)):activeYear;
  if(year<2025||year>activeYear)return refusal(intent,'The current identity catalogue supports NHL regular-season gamedays from 2025–26 onwards only.','unsupported_game');
  if(date&&date>now.toISOString().slice(0,10))return refusal(intent,'The requested future NHL gameday has no verified completed score; no other date was substituted.','not_final');
  const captured=await snapshot(year),result=date?{...captured,...leagueResults(captured.records,now.toISOString().slice(0,10),date)}:captured;
  if(!result.games.length)return refusal(intent,date?'The requested NHL gameday has no mutually verified completed score; no different date was substituted.':'The newest source-recorded NHL gameday has no mutually verified completed score; no earlier day was substituted.','source_conflict');
  const first=result.games[0],detail=game=>game.decided_by==='shootout'?' (SO)':game.decided_by==='overtime'?' (OT)':'';
  const summary=`Recorded completed NHL results on ${result.date}: `+result.games.map(game=>`${game.home_team} ${game.home_score}-${game.away_score} ${game.away_team}${detail(game)}`).join('; ')+'.'
    +(result.unverified.length?` ${result.unverified.length} additional fixture${result.unverified.length===1?' lacks':'s lack'} matching completed opponent logs; no score is supplied for ${result.unverified.length===1?'it':'them'}.`:'');
  return {summary,...first,intent,league:'NHL',league_name:'NHL',competition_key:'nhl',supported:true,
    finished:true,in_play:false,live:false,state:'post',status:first.decided_by==='shootout'?'Final/SO':first.decided_by==='overtime'?'Final/OT':'Final',draw:false,
    kickoff:null,start_time:null,time_precision:'date',selection:date?'exact_dated_league_gameday':'latest_recorded_completed_league_gameday',
    ...(date?{resolved_request_date:date,request_date_basis:'Published NHL gameday; kickoff clock and timezone not established by these logs'}:{}),
    selection_scope:'All source-published active NHL teams; '+(date?'exact requested gameday':'latest recorded completed gameday')+', not a live scoreboard or ordered kickoff times',
    top_level_game_selection:'First corroborated fixture by published game ID for singular response fields; all verified fixtures appear in games. No unique latest game within the date is claimed.',
    games:result.games,unverified_games:result.unverified,coverage_complete:result.unverified.length===0,teams_checked:result.teams_checked,
    selection_season:result.season,catalog_revision:result.catalog_revision,source:'English Wikipedia',source_url:first.sources[0].url,
    source_fetched_at:new Date(result.at).toISOString(),confidence:0.9,
    completion_basis:'All active team-season pages checked. Each included game has matching date, designated sides, goals, OT/SO and consistent completed markers in both opponent logs. Published IDs must agree when present; absent IDs are not invented. Shared-origin corroboration is not independent verification.',
    score_basis:'Published final game score, including the deciding goal after a shootout when applicable; individual shootout conversions are not supplied.',
    attribution:first.sources.map(source=>`${source.name}: ${source.url}; revision ${source.revision}; ${source.license} (${source.license_url}).`).join(' ')+' All game sources appear in games. Team names and game-log fields extracted and reformatted by SportWire.',
    as_of:now.toISOString()};
}
