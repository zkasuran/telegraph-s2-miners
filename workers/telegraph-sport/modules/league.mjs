// League-only NBA scoreboards. No team, game or score facts are embedded.
import {nbaTeams,nbaSeasonGames} from './nba.mjs';
import {wikiPages,pageText} from './wiki.mjs';
import {parsedDates,resultBody,refusal} from './verified.mjs';

const memo=new Map(), pending=new Map();
const grammar=new Set('what whats was were is are how the a an score scores of for game games result results final latest last most recent recorded completed in on nba national basketball association basketball please tell me show give did do does'.split(' '));
export function nbaLeagueOnly(text,q=new URLSearchParams()) {
  if(!/\bnba\b|\bnational basketball association\b/i.test(text))return false;
  if(['home_team','home','away_team','away'].some(key=>q.get(key)?.trim()))return false;
  const plain=String(text).replace(/\bwhat['’]s\b/gi,'what is').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(!plain||!plain.split(' ').every(word=>grammar.has(word)))return false;
  // A separately supplied team is still a constraint, even when the question
  // has precedence. League-only question syntax may occupy the primary team.
  const team=q.get('team');
  return !team||nbaLeagueOnly(team);
}
const pageURL=title=>'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'));
const identity=game=>game.source_match_id||[game.date,game.home_team,game.away_team].join('|');

async function snapshot(year) {
  const hit=memo.get(year);
  if(hit&&Date.now()-hit.at>=0&&Date.now()-hit.at<300000)return hit;
  if(pending.has(year))return pending.get(year);
  const task=build(year);pending.set(year,task);
  try {const result=await task;memo.clear();memo.set(year,result);return result;}
  finally {pending.delete(year);}
}
async function build(year) {
  const registry=(await wikiPages(['National Basketball Association'],3600))[0];
  const catalog=pageText(registry.data),teams=nbaTeams(catalog.parse?.wikitext?.['*']);
  const title=team=>`${year}–${String(year+1).slice(-2)} ${team} season`;
  const titles=teams.map(title),bodies=await wikiPages(titles);
  const groups=new Map(),today=new Date().toISOString().slice(0,10);
  for(let i=0;i<teams.length;i++) {
    const page=pageText(bodies[i].data);
    if(page.parse?.title!==titles[i])throw new Error('NBA league season identity unavailable');
    const games=nbaSeasonGames(page.parse.wikitext['*'],year,teams);
    for(const game of games) {
      if(game.date>today)continue;
      const key=identity(game);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push({game,team:teams[i],title:titles[i],revision:page.parse.revid});
    }
  }
  const dates=[...groups.values()].flatMap(rows=>rows.map(row=>row.game.date)).sort().reverse();
  if(!dates.length)throw new Error('NBA league has no source-recorded completed results');
  const date=dates[0],games=[],unverified=[];
  const keys=['date','home_team','away_team','home_score','away_score','overtime_periods'];
  for(const rows of groups.values()) {
    if(!rows.some(row=>row.game.date===date))continue;
    const first=rows[0],game=first.game;
    const agreement=rows.length===2&&new Set(rows.map(row=>row.team)).size===2
      &&[game.home_team,game.away_team].every(team=>rows.some(row=>row.team===team))
      &&keys.every(key=>rows.every(row=>row.game[key]===game[key]));
    if(!agreement) {
      // Do not publish disputed scores or silently select an older league day.
      unverified.push({source_match_id:game.source_match_id,date,teams:[...new Set(rows.map(row=>row.team))].sort(),error:'source_conflict',summary:'Team-season records lack agreement on the exact completed fixture.'});
      continue;
    }
    const sources=rows.map(row=>({name:'English Wikipedia',url:pageURL(row.title),license:'CC BY-SA 4.0',revision:row.revision}));
    games.push({...game,final:true,score_unit:'points',winner:game.home_score>game.away_score?game.home_team:game.away_team,
      sources,cross_table_status:'agree',independent_source_agreement:false});
  }
  games.sort((a,b)=>identity(a).localeCompare(identity(b)));
  return {date,games,unverified,at:Math.min(...bodies.map(body=>body.at)),catalog_revision:catalog.parse.revid,teams_checked:teams.length,season:year};
}

export async function nbaLeagueScore(text,intent,q=new URLSearchParams()) {
  if(!nbaLeagueOnly(text,q))return null;
  const now=new Date(),year=now.getUTCMonth()>=7?now.getUTCFullYear():now.getUTCFullYear()-1;
  if(parsedDates(text,year).invalid)return null;
  const result=await snapshot(year);
  if(!result.games.length)return refusal(intent,'The latest source-recorded NBA gameday has no mutually verified completed result; no earlier day was substituted.','source_conflict');
  const first=result.games[0];
  const {as_of,...representative}=resultBody({...first,league:'NBA',league_name:'NBA',competition_key:'nba',score_unit:'points'},intent,first.sources);
  const summary=`Recorded completed NBA results on ${result.date}: `+result.games.map(game=>`${game.home_team} ${game.home_score}-${game.away_score} ${game.away_team}`).join('; ')+'.'
    +(result.unverified.length?` ${result.unverified.length} additional fixture${result.unverified.length===1?' has':'s have'} inconsistent team-season records and no verified score is supplied.`:'');
  return {summary,...representative,intent,supported:true,state:'post',live:false,time_precision:'date',kickoff:null,start_time:null,selection:'latest_recorded_completed_league_gameday',
    selection_scope:'All source-published active NBA teams; latest recorded completed gameday, not a live scoreboard or ordered tip-off times',
    top_level_game_selection:'First corroborated fixture by published game ID, for a singular response shape; all verified games are in games. No unique latest game within this date is claimed.',
    games:result.games,unverified_games:result.unverified,coverage_complete:result.unverified.length===0,teams_checked:result.teams_checked,
    selection_season:result.season,catalog_revision:result.catalog_revision,source_fetched_at:new Date(result.at).toISOString(),
    completion_basis:'All team-season pages were checked. Published date, sides, points, overtime and game ID agree in each included fixture’s two opponent logs. Shared-origin corroboration is not independent verification.',
    summary,as_of:now.toISOString()};
}
