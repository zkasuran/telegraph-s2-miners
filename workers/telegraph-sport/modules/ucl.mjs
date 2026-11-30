// Licensed Champions League resolver: discover feeds, then independently verify
// one final fixture's date, designated sides and goals. No stored sports facts.
import {readJSON, cleanWiki, datesIn, parsedDates, leagueTeamMatcher, openLigaResult, resultBody, refusal} from './verified.mjs';
import {templates} from './finals.mjs';
const norm = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

export function championsLeagues(leagues, season) {
  if (!Array.isArray(leagues)) return [];
  const unique = new Map();
  for (const league of leagues) {
    if (+league.leagueSeason !== season || league.sport?.sportName !== 'Fußball') continue;
    if (!/^(?:UEFA\s+)?Champions League(?:\s+\d{4}(?:\/\d{2,4})?)?$/i.test(league.leagueName || '')) continue;
    if (!/^[a-zA-Z0-9_-]+$/.test(league.leagueShortcut || '')) continue;
    unique.set(league.leagueShortcut, league);
  }
  return [...unique.values()].sort((a,b) => a.leagueShortcut.localeCompare(b.leagueShortcut));
}

export function championsBoxes(text) {
  return [...templates(text,'Football box'), ...templates(text,'#invoke:Football box')].flatMap(({fields}) => {
    // These phases do not have extra time or shoot-outs. Reject any such note,
    // unplayed/postponed status, or non-numeric result instead of guessing.
    if ([fields.aet,fields.penaltyscore,fields.scorenote].some(v => cleanWiki(v))) return [];
    const start = /\{\{\s*start date\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})\b/i.exec(fields.date || '');
    const dateText = start ? `${start[1]}-${start[2].padStart(2,'0')}-${start[3].padStart(2,'0')}` : cleanWiki(fields.date);
    const parsed = parsedDates(dateText);
    const score = /^(\d+)\s*[–−-]\s*(\d+)$/.exec(cleanWiki(fields.score));
    const team = raw => cleanWiki(String(raw || '').replace(/\{\{\s*(?:fbaicon|#invoke:\s*flag\s*\|\s*fbaicon)\s*\|[^{}]*\}\}/gi,''));
    const home = team(fields.team1), away = team(fields.team2);
    if (parsed.invalid || parsed.dates.length !== 1 || !score || !home || !away || /[{}]/.test(home + away)) return [];
    return [{date:parsed.dates[0],home_team:home,away_team:away,home_score:+score[1],away_score:+score[2]}];
  });
}

export function championsAgreement(text, match, feed) {
  function matches(label, team) {
    const l = norm(label), full = norm(team?.teamName), short = norm(team?.shortName);
    return l.length >= 4 && (l === full || l === short || ` ${full} `.includes(` ${l} `));
  }
  // A wiki display label must identify one club in the complete source feed.
  const identities = new Map();
  for (const m of feed) for (const team of [m.team1,m.team2]) if (team?.teamName) identities.set(team.teamId ?? norm(team.teamName),team);
  const candidates = championsBoxes(text).filter(box => box.date === String(match.matchDateTime).slice(0,10) &&
    matches(box.home_team,match.team1) && matches(box.away_team,match.team2) &&
    [box.home_team,box.away_team].every(label => [...identities.values()].filter(team => matches(label,team)).length === 1));
  const game = openLigaResult(match);
  return game && candidates.length === 1 && candidates[0].home_score === game.home_score && candidates[0].away_score === game.away_score ? candidates[0] : null;
}

export async function championsResult(raw, intent) {
  const text = String(raw || '');
  if (!/\b(?:UEFA\s+)?Champions League\b|\bUCL\b/i.test(text) || /\bhockey\b/i.test(text)) return null;
  const parsed = parsedDates(text, /\b(?:19|20)\d{2}\b/.exec(text)?.[0]);
  if (parsed.invalid) return refusal(intent,'The supplied calendar date is invalid; no game was substituted.','invalid_date');
  if (parsed.dates.length !== 1) return refusal(intent,'Specify both teams and one exact date for a verified Champions League fixture.','ambiguous_game');
  const date = parsed.dates[0], d = new Date(date);
  const season = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  const leagues = championsLeagues(await readJSON('https://api.openligadb.de/getavailableleagues'),season);
  if (!leagues.length || leagues.length > 3) return refusal(intent,'No unique bounded set of full-competition football feeds was available.','source_not_verified');
  const found = [];
  for (const league of leagues) {
    const url = `https://api.openligadb.de/getmatchdata/${league.leagueShortcut}/${season}`;
    const feed = await readJSON(url);
    if (!Array.isArray(feed)) return refusal(intent,'A discovered league feed was not a match list.','source_not_verified');
    const mentions = leagueTeamMatcher(feed);
    const candidates = feed.filter(m => String(m.matchDateTime).slice(0,10) === date && mentions(text,m.team1) && mentions(text,m.team2));
    if (candidates.length > 1) return refusal(intent,'The requested fixture is duplicated in a league feed.','ambiguous_game');
    if (!candidates.length) continue;
    const match = candidates[0], game = openLigaResult(match);
    const at = /(.+?)\s+at\s+(.+?)(?=\s+in\b|\s+on\b|\s*\(|$)/i.exec(text);
    if (at && (!mentions(at[1],match.team2) || !mentions(at[2],match.team1))) return refusal(intent,'The supplied away-at-home orientation disagrees with the recorded fixture.','home_team_mismatch');
    if (!game || game.decided_by) return refusal(intent,'A completed regulation-time result was not verified.','not_final');
    found.push({match,game,feed,url});
  }
  if (!found.length) return refusal(intent,'The exact named and dated Champions League fixture was not found.','result_not_verified');
  const first = found[0];
  if (found.some(item => ['date','home_score','away_score'].some(k => item.game[k] !== first.game[k]))) return refusal(intent,'Discovered league feeds disagree; no result was substituted.','source_conflict');
  const title = `${season}–${String(season+1).slice(-2)} UEFA Champions League ${season >= 2024 ? 'league phase' : 'group stage'}`;
  const wiki = await readJSON('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'}));
  if (!wiki.parse?.wikitext?.['*']) return refusal(intent,'The independent phase article could not be verified.','source_not_verified');
  const agreements = found.map(item => championsAgreement(wiki.parse.wikitext['*'],item.match,item.feed));
  if (agreements.some(box => !box || ['date','home_team','away_team','home_score','away_score'].some(k => box[k] !== agreements[0]?.[k]))) return refusal(intent,'Final goals, date and designated sides lack independent agreement in the phase article.','source_conflict');
  const sources = found.map(item => ({name:'OpenLigaDB',url:item.url,license:'ODbL 1.0'}));
  sources.push({name:'English Wikipedia',url:`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ','_'))}#Matches`,license:'CC BY-SA 4.0',revision:wiki.parse.revid});
  return resultBody({...first.game,league:'UEFA Champions League',league_name:'UEFA Champions League',score_unit:'goals',completion_basis:'Feed completion flag and regulation-time goals; independent phase article agrees on final goals, date and designated home/away teams'},intent,sources);
}
