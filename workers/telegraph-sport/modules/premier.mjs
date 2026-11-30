// Exact dates, source-published matchdays and explicitly latest Premier League results.
// No fixture facts, identities or scores are embedded in this module.
import {readJSON,parsedDates,openLigaResult,resultBody,refusal,withFootballStatus} from './verified.mjs';
import {identities,resolve,matrixResult} from './football.mjs';

const competition=/\b(?:english\s+premier\s+league|premier\s+league|epl|pl)\b/gi;
const roundPattern=/\b(?:matchday|round|spieltag)\s+(\d+)\b/gi;
const months='january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
function withoutDates(text) {
  return String(text).replace(/\b\d{4}([-/.])\d{1,2}\1\d{1,2}\b/g,' ')
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${months})\\b\\.?(?:,?\\s+\\d{4})?`,'gi'),' ')
    .replace(new RegExp(`\\b(?:${months})\\b\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,'gi'),' ');
}
const identityText=text=>withoutDates(text).replace(competition,' ');
const template=value=>/^\s*(?:\{.*\}|:?(?:team|home_team|away_team|home|away))\s*$/i.test(value);

function matchdayMatrixCatalog(catalog) {
  // Club markers are spelled FC in one source and F.C. in the other. Derive
  // whole-name variants from published labels and retain collision sets.
  // This changes matchday corroboration only, not existing request selection.
  const aliases=new Map([...catalog.aliases].map(([name,ids])=>[name,new Set(ids)]));
  for(const [id,team] of catalog.names)for(const value of [team.teamName,team.shortName]) {
    const label=String(value||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
      .replace(/^(?:a f c|f c|afc|fc)\s+|\s+(?:a f c|f c|afc|fc)$/g,'').trim();
    if(label.length<3)continue;
    if(!aliases.has(label))aliases.set(label,new Set());
    aliases.get(label).add(id);
  }
  return {...catalog,aliases};
}

export async function premierScore(text,intent,q=new URLSearchParams()) {
   // Enter only for an explicitly named league plus an exact date or a latest
   // completed-result request. Live/relative/period qualifiers are not dropped.
  if(!new RegExp(competition.source,'i').test(text))return null;
  const dates=parsedDates(text,new Date().getUTCFullYear());
  if(dates.invalid)return refusal(intent,'The supplied calendar date is invalid; no score was substituted.','invalid_date');
   const rounds=[...text.matchAll(roundPattern)];
   const round=rounds.length===1?Number(rounds[0][1]):null;
   if(/\b(?:matchday|round|spieltag)\b/i.test(text)&&!rounds.length)return refusal(intent,'A matchday must be one positive source-published round number.','invalid_matchday');
   if(rounds.length&&(rounds.length!==1||!Number.isSafeInteger(round)||round<1||dates.dates.length||/\b(?:latest|last|most\s+recent|19\d{2}|20\d{2})\b/i.test(text))) {
     return refusal(intent,'Specify one source-published Premier League matchday without a conflicting date, year or latest qualifier.','conflicting_matchday');
   }
   const latest=!dates.dates.length&&/\b(?:latest|last|most\s+recent)\b/i.test(text);
   if(!dates.dates.length&&!latest&&!rounds.length)return null;
   if(dates.dates.length>1)return refusal(intent,'Specify one exact Premier League UTC date; no date was substituted.','conflicting_dates');
   if(latest&&/\b(?:19|20)\d{2}\b/.test(text))return refusal(intent,'A year-only constraint does not identify the latest current-season fixture. Specify an exact date.','ambiguous_game');
  if(/\b(?:today|yesterday|tomorrow|tonight|live|current|currently|now|preseason|playoffs?|season|first\s+half|second\s+half|half\s*time)\b/i.test(text)) {
    return refusal(intent,'This exact-date lookup verifies completed full-game Premier League scores, not a live, relative-date or period score.','unsupported_time_constraint');
  }
   let date=dates.dates[0];
   const now=new Date(),season=latest||rounds.length?now.getUTCFullYear()-(now.getUTCMonth()<7?1:0):+date.slice(0,4)-(+date.slice(5,7)<8?1:0);
  const url=`https://api.openligadb.de/getmatchdata/pl/${season}`;
  const data=await readJSON(url);
  if(!Array.isArray(data)||!data.length)throw new Error('Premier League source returned no season fixtures');
  const identity=value=>identityText(value).replace(roundPattern,' ');
  const catalog=identities(data),named=resolve(rounds.length?identity(text):identityText(text),catalog);
  const matrixCatalog=rounds.length?matchdayMatrixCatalog(catalog):catalog;
  if(named.error||named.ids.size>2)return refusal(intent,'Every supplied team or qualifier must resolve to the source-published Premier League fixture; no different game was substituted.','matchup_mismatch');
  const connector=/\s+(vs\.?|versus|against|at|@)\s+/i.exec(text)
    || (/\bbetween\b/i.test(text)?/\s+(and)\s+/i.exec(text):null);
  let home=null,away=null;
  if(connector) {
    const left=resolve(identity(text.slice(0,connector.index)),catalog);
    const right=resolve(identity(text.slice(connector.index+connector[0].length)),catalog);
    if(left.error||right.error||left.ids.size!==1||right.ids.size!==1||[...left.ids][0]===[...right.ids][0]) {
      return refusal(intent,'Both matchup sides must resolve completely to different source-published Premier League teams.','matchup_mismatch');
    }
    if(/^(at|@)$/i.test(connector[1])) {away=[...left.ids][0];home=[...right.ids][0];}
  } else if(named.ids.size===2) {
    return refusal(intent,'Two teams require an explicit matchup connector.','ambiguous_game');
  }
  // Retain separately supplied identities even when question is primary.
  for(const [key,side] of [['team',null],['home_team','home'],['home','home'],['away_team','away'],['away','away']]) {
    const value=q.get(key)?.trim();
    if(!value||template(value))continue;
     const suppliedDates=parsedDates(value,latest||rounds.length?now.getUTCFullYear():+date.slice(0,4));
     if(suppliedDates.invalid||suppliedDates.dates.some(d=>d!==date))return refusal(intent,'A separately supplied team has a conflicting calendar date.','conflicting_dates');
    const suppliedRounds=[...value.matchAll(roundPattern)];
    if(suppliedRounds.some(r=>Number(r[1])!==round))return refusal(intent,'Separately supplied matchday constraints disagree.','conflicting_matchday');
    const supplied=resolve(rounds.length?identity(value):identityText(value),catalog);
    const primaryTeam=key==='team'&&!['question','game','query','q'].some(k=>q.get(k))&&!((q.get('home_team')||q.get('home'))&&(q.get('away_team')||q.get('away')));
    const leagueOnly=key==='team'&&named.ids.size===0&&supplied.ids.size===0&&new RegExp(competition.source,'i').test(value);
    if(supplied.error||(!supplied.ids.size&&!leagueOnly)||supplied.ids.size>(primaryTeam?2:1)||![...supplied.ids].every(id=>named.ids.has(id))) {
      return refusal(intent,'A separately supplied team disagrees with the exact Premier League request.','matchup_mismatch');
    }
    if(side) {
      const id=[...supplied.ids][0];
      if(side==='home') {if(home!==null&&home!==id)return refusal(intent,'Home-team constraints conflict.','home_team_mismatch');home=id;}
      if(side==='away') {if(away!==null&&away!==id)return refusal(intent,'Away-team constraints conflict.','away_team_mismatch');away=id;}
    }
  }
   if(latest&&!named.ids.size)return refusal(intent,'Specify a team or matchup for a latest completed Premier League result; an undated league scoreboard is not one fixture.','ambiguous_game');
   const published=rounds.length?data.filter(m=>m.group?.groupOrderID===round):latest?data.filter(m=>m.matchIsFinished&&m.matchDateTimeUTC&&Date.parse(m.matchDateTimeUTC)<=now.getTime()):data.filter(m=>m.matchDateTimeUTC?.slice(0,10)===date);
   // Use the provider's group identity, never a date guessed from a round number.
   if(rounds.length&&(published.some(m=>!Number.isInteger(m.group?.groupID)||!m.group?.groupName||!m.matchDateTimeUTC)
       ||new Set(published.map(m=>m.group.groupID)).size>1||new Set(published.map(m=>m.group.groupName)).size>1)) {
     throw new Error('Premier League source matchday identity conflicts');
   }
   let matches=published.filter(m=>[...named.ids].every(id=>[m.team1.teamId,m.team2.teamId].includes(id))
    &&(home===null||m.team1.teamId===home)&&(away===null||m.team2.teamId===away));
  if(!matches.length)return refusal(intent,'No Premier League fixture matches every supplied team, side and exact UTC date; no other fixture was substituted.','result_not_verified');
  if(matches.some(m=>!Number.isInteger(m.matchID))||new Set(matches.map(m=>m.matchID)).size!==matches.length)throw new Error('Premier League source fixture identities conflict');
   if(latest) {
     matches.sort((a,b)=>Date.parse(b.matchDateTimeUTC)-Date.parse(a.matchDateTimeUTC));
     if(matches.length>1&&matches[0].matchDateTimeUTC===matches[1].matchDateTimeUTC)return refusal(intent,'Multiple latest completed source fixtures have the same kickoff. Specify one exact date.','ambiguous_game');
     // Do not hide a conflicting newest score by returning an older agreement.
     matches=matches.slice(0,1);date=matches[0].matchDateTimeUTC.slice(0,10);
   } else if(named.ids.size&&matches.length!==1)return refusal(intent,rounds.length?'The named team and requested matchday do not identify one fixture.':'The named team and UTC date do not identify one fixture.','ambiguous_game');
  const title=`${season}–${String(season+1).slice(-2)} Premier League`;
  const wiki=await readJSON('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'}));
  const matrix=wiki.parse?.wikitext?.['*'];
  if(!matrix)return refusal(intent,'The independent Premier League final-score matrix was unavailable.','source_not_verified');
  const sources=[{name:'OpenLigaDB',url,license:'ODbL 1.0'},
    {name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'))+'#League_table',license:'CC BY-SA 4.0',revision:wiki.parse.revid}];
  const games=[],unverified=[];
  for(const match of matches.sort((a,b)=>Date.parse(a.matchDateTimeUTC)-Date.parse(b.matchDateTimeUTC)||a.matchID-b.matchID)) {
    const matchDate=rounds.length?match.matchDateTimeUTC.slice(0,10):date;
    let game=openLigaResult(match),error='not_final';
    if(game&&Date.parse(match.matchDateTimeUTC)<=Date.now()) {
      const other=matrixResult(matrix,match,matrixCatalog);error='source_conflict';
      if(other&&other.home_score===game.home_score&&other.away_score===game.away_score) {
        if(other.note)game=withFootballStatus(game,other);
        if(game) {
          games.push({...resultBody({...game,date:matchDate,league:'Premier League',league_name:'Premier League',competition_key:'premier',score_unit:'goals',
            request_date_basis:'UTC calendar date',independent_score_agreement:true,independent_date_agreement:false,
            completion_basis:'UTC date and kickoff from OpenLigaDB; completion flag and designated-side final goals corroborated by Wikipedia season result matrix'},intent,sources),
            supported:true,state:'post',live:false,start_time:game.kickoff,
             selection:rounds.length?'source_published_matchday':latest?(named.ids.size===2?'latest_completed_matchup':'latest_completed_team_game'):named.ids.size===2?'exact_dated_matchup':named.ids.size===1?'exact_dated_team_game':'exact_dated_league_gameday',
             ...(rounds.length?{matchday:match.group.groupName,matchday_number:round,source_group_id:match.group.groupID}: {})});
          continue;
        }
      }
    }
    unverified.push({date:matchDate,source_match_id:match.matchID,home_team:match.team1.teamName,away_team:match.team2.teamName,error});
  }
  if(!games.length)return {...refusal(intent,'No completed score matching this exact Premier League request could be independently corroborated.','result_not_verified'),date,unverified_games:unverified};
   if(named.ids.size)return latest?{...games[0],summary:'Latest recorded completed result: '+games[0].summary,selection_scope:`Published completed fixtures in the ${season}–${String(season+1).slice(-2)} Premier League season; not a live score`}:games[0];
   if(rounds.length) {
     const summary=`Premier League matchday ${round} (${published[0].group.groupName}, ${season}–${String(season+1).slice(-2)} season): `+
       games.map(g=>`${g.home_team} ${g.home_score}-${g.away_score} ${g.away_team} (${g.date}, ${g.status.toLowerCase()})`).join('; ')+'.'+
       (unverified.length?` ${unverified.length} other published fixture(s) have no verified final score; coverage is incomplete.`:' All published fixtures in this matchday have corroborated final scores.');
     return {...games[0],summary,games,unverified_games:unverified,coverage_complete:unverified.length===0,
       source_fixture_count:matches.length,resolved_request_matchday:round,
       selection_scope:`Source-published matchday group in the ${season}–${String(season+1).slice(-2)} Premier League season; not a live scoreboard`,
       singular_fields_selection:'First verified fixture in ascending source UTC kickoff then source match ID; singular date and score fields do not represent every matchday fixture'};
   }
  const summary=`Premier League scores on ${date} (UTC calendar date): `+games.map(g=>`${g.home_team} ${g.home_score}-${g.away_score} ${g.away_team} (${g.status.toLowerCase()})`).join('; ')+'.'+
    (unverified.length?` ${unverified.length} other published fixture(s) have no verified final score; coverage is incomplete.`:' All published fixtures on this date have corroborated final scores.');
  return {...games[0],summary,games,unverified_games:unverified,coverage_complete:unverified.length===0,source_fixture_count:matches.length,
    resolved_request_date:date,singular_fields_selection:'First verified fixture in ascending source UTC kickoff then source match ID; singular fields do not represent every game'};
}
