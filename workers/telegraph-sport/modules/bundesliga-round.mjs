// Source-published Bundesliga / 2. Bundesliga matchdays. No embedded teams or scores.
import {readJSON,parsedDates,openLigaResult,resultBody,refusal,withFootballStatus} from './verified.mjs';
import {identities,resolve,matrixResult} from './football.mjs';

const roundPattern=/\b(?:matchday|round|spieltag)\s+(\d+)\b/gi;
const roundWord=/\b(?:matchday|round|spieltag)\b/i;
const league=/\b(?:bundesliga|bl1)\b/i;
const otherDivision=/\b(?:2\.?\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/i;
const secondDivisionTokens=/\b(?:2\.?\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/gi;
const template=value=>/^\s*(?:\{.*\}|:?(?:team|home_team|away_team|home|away))\s*$/i.test(value);
const roundless=value=>String(value).replace(roundPattern,' ');

export async function bundesligaMatchday(text,intent,q=new URLSearchParams()) {
  // Preserve existing dated/latest paths and GAME_RESULT. Resolve the more
  // specific division before its parent; the source shortcut fixes the league.
  const second=otherDivision.test(text);
  if((!second&&!league.test(text))||!roundWord.test(text))return null;
  const name=second?'2. Bundesliga':'Bundesliga',shortcut=second?'bl2':'bl1';
  const key=second?'bundesliga2':'bundesliga';
  const canonical=value=>second?String(value).replace(secondDivisionTokens,'Bundesliga'):String(value);
  if(second&&league.test(String(text).replace(secondDivisionTokens,' '))) {
    return refusal(intent,'The supplied Bundesliga division constraints conflict; no score was substituted.','conflicting_competition');
  }
  const rounds=[...text.matchAll(roundPattern)],round=rounds.length===1?Number(rounds[0][1]):null;
  if(rounds.length!==1||!Number.isSafeInteger(round)||round<1) {
    return refusal(intent,'Specify one positive source-published Bundesliga matchday number.','invalid_matchday');
  }
  const now=new Date(),dates=parsedDates(text,now.getUTCFullYear());
  if(dates.invalid||dates.dates.length||/\b(?:19\d{2}|20\d{2}|latest|last|most\s+recent|season)\b/i.test(text)) {
    return refusal(intent,'Specify one current-season source-published matchday without a conflicting date, year or latest qualifier.','conflicting_matchday');
  }
  if(/\b(?:today|yesterday|tomorrow|tonight|live|current|currently|now|preseason|playoffs?|first\s+half|second\s+half|half\s*time)\b/i.test(text)) {
    return refusal(intent,'This matchday lookup verifies completed full-game scores, not a live, relative-date or period score.','unsupported_time_constraint');
  }
  const season=now.getUTCFullYear()-(now.getUTCMonth()<7?1:0);
   const url=`https://api.openligadb.de/getmatchdata/${shortcut}/${season}`;
  const data=await readJSON(url);
  if(!Array.isArray(data)||!data.length)throw new Error('Bundesliga source returned no season fixtures');
  const catalog=identities(data),named=resolve(canonical(roundless(text)),catalog);
  if(named.error||named.ids.size>2) {
    return refusal(intent,'Every supplied team and qualifier must resolve to the source-published Bundesliga request.','matchup_mismatch');
  }
  const connector=/\s+(vs\.?|versus|against|at|@)\s+/i.exec(text)
    ||(/\bbetween\b/i.test(text)?/\s+(and)\s+/i.exec(text):null);
  let home=null,away=null;
  if(connector) {
    const left=resolve(canonical(roundless(text.slice(0,connector.index))),catalog);
    const right=resolve(canonical(roundless(text.slice(connector.index+connector[0].length))),catalog);
    if(left.error||right.error||left.ids.size!==1||right.ids.size!==1||[...left.ids][0]===[...right.ids][0]) {
      return refusal(intent,'Both matchup sides must resolve completely to different source-published Bundesliga teams.','matchup_mismatch');
    }
    if(/^(at|@)$/i.test(connector[1])) {away=[...left.ids][0];home=[...right.ids][0];}
  } else if(named.ids.size===2) {
    return refusal(intent,'Two teams require an explicit matchup connector.','ambiguous_game');
  }
  for(const [key,side] of [['team',null],['home_team','home'],['home','home'],['away_team','away'],['away','away']]) {
    const value=q.get(key)?.trim();if(!value||template(value))continue;
    if(second?league.test(value.replace(secondDivisionTokens,' ')):otherDivision.test(value)) {
      return refusal(intent,'A separately supplied team names a conflicting Bundesliga division.','conflicting_competition');
    }
    const suppliedDates=parsedDates(value,now.getUTCFullYear());
    const suppliedRounds=[...value.matchAll(roundPattern)];
    if(suppliedDates.invalid||suppliedDates.dates.length||suppliedRounds.length>1
        ||suppliedRounds.some(found=>Number(found[1])!==round)||(roundWord.test(value)&&!suppliedRounds.length)) {
      return refusal(intent,'Separately supplied calendar or matchday constraints disagree.','conflicting_matchday');
    }
    const supplied=resolve(canonical(roundless(value)),catalog);
    const primaryTeam=key==='team'&&!['question','game','query','q'].some(name=>q.get(name))
      &&!((q.get('home_team')||q.get('home'))&&(q.get('away_team')||q.get('away')));
    const leagueOnly=key==='team'&&named.ids.size===0&&supplied.ids.size===0&&(second?otherDivision.test(value):league.test(value));
    if(supplied.error||(!supplied.ids.size&&!leagueOnly)||supplied.ids.size>(primaryTeam?2:1)
        ||![...supplied.ids].every(id=>named.ids.has(id))) {
      return refusal(intent,'A separately supplied team disagrees with the requested Bundesliga matchday.','matchup_mismatch');
    }
    if(side) {
      const id=[...supplied.ids][0];
      if(side==='home') {if(home!==null&&home!==id)return refusal(intent,'Home-team constraints conflict.','home_team_mismatch');home=id;}
      if(side==='away') {if(away!==null&&away!==id)return refusal(intent,'Away-team constraints conflict.','away_team_mismatch');away=id;}
    }
  }
  const published=data.filter(match=>match.group?.groupOrderID===round);
  if(!published.length)return refusal(intent,'No source-published Bundesliga matchday matches this round number.','result_not_verified');
  if(published.some(match=>!Number.isInteger(match.group?.groupID)||!match.group?.groupName||!match.matchDateTimeUTC
      ||!Number.isFinite(Date.parse(match.matchDateTimeUTC))||!Number.isInteger(match.matchID))
      ||new Set(published.map(match=>match.group.groupID)).size!==1
      ||new Set(published.map(match=>match.group.groupName)).size!==1
      ||new Set(published.map(match=>match.matchID)).size!==published.length) {
    throw new Error('Bundesliga source matchday or fixture identities conflict');
  }
  const matches=published.filter(match=>[...named.ids].every(id=>[match.team1.teamId,match.team2.teamId].includes(id))
    &&(home===null||match.team1.teamId===home)&&(away===null||match.team2.teamId===away));
  if(!matches.length)return refusal(intent,'No fixture matches every requested team, designated side and matchday; no other game was substituted.','result_not_verified');
  if(named.ids.size&&matches.length!==1)return refusal(intent,'The requested team and matchday do not identify one fixture.','ambiguous_game');
  const title=`Template:${season}–${String(season+1).slice(-2)} ${name} table`;
  const wiki=await readJSON('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'}));
  const matrix=wiki.parse?.wikitext?.['*'];
  if(!matrix)return refusal(intent,'The independent Bundesliga final-score matrix was unavailable.','source_not_verified');
  const sources=[{name:'OpenLigaDB',url,license:'ODbL 1.0'},
    {name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_')),license:'CC BY-SA 4.0',revision:wiki.parse.revid}];
  const games=[],unverified=[];
  for(const match of matches.sort((a,b)=>Date.parse(a.matchDateTimeUTC)-Date.parse(b.matchDateTimeUTC)||a.matchID-b.matchID)) {
    const date=match.matchDateTimeUTC.slice(0,10);let game=openLigaResult(match),error='not_final';
    if(game&&Date.parse(match.matchDateTimeUTC)<=now.getTime()) {
      const other=matrixResult(matrix,match,catalog);error='source_conflict';
      if(other&&other.home_score===game.home_score&&other.away_score===game.away_score) {
        if(other.note)game=withFootballStatus(game,other);
        if(game) {
          games.push({...resultBody({...game,date,league:name,league_name:name,competition_key:key,score_unit:'goals',
            request_date_basis:'UTC calendar date',independent_score_agreement:true,independent_date_agreement:false,
            completion_basis:'Source-published matchday identity, UTC date and kickoff from OpenLigaDB; completion flag and designated-side final goals corroborated by Wikipedia season result matrix'},intent,sources),
            supported:true,state:'post',live:false,start_time:game.kickoff,selection:'source_published_matchday',
            matchday:match.group.groupName,matchday_number:round,source_group_id:match.group.groupID});
          continue;
        }
      }
    }
    unverified.push({date,source_match_id:match.matchID,home_team:match.team1.teamName,away_team:match.team2.teamName,error});
  }
  if(!games.length)return {...refusal(intent,'No completed score matching this exact Bundesliga matchday request could be independently corroborated.','result_not_verified'),resolved_request_matchday:round,unverified_games:unverified};
  if(named.ids.size)return {...games[0],resolved_request_matchday:round,
    summary:`${name} matchday ${round}: `+games[0].summary};
  const summary=`${name} matchday ${round} (${published[0].group.groupName}, ${season}–${String(season+1).slice(-2)} season): `+
    games.map(game=>`${game.home_team} ${game.home_score}-${game.away_score} ${game.away_team} (${game.date}, ${game.status.toLowerCase()})`).join('; ')+'.'+
    (unverified.length?` ${unverified.length} other published fixture(s) have no verified final score; coverage is incomplete.`:' All published fixtures in this matchday have corroborated final scores.');
  return {...games[0],summary,games,unverified_games:unverified,coverage_complete:unverified.length===0,
    source_fixture_count:matches.length,resolved_request_matchday:round,
    selection_scope:`Source-published matchday group in the ${season}–${String(season+1).slice(-2)} ${name} season; not a live scoreboard`,
    singular_fields_selection:'First verified fixture in ascending source UTC kickoff then source match ID; singular fields do not represent every matchday fixture'};
}
