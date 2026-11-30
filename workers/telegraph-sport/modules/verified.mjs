// Authored for this audit. No embedded scores, event IDs, or generated facts.
import {wikiJSON} from './wiki.mjs';
const UA = "zkasuran-sportwire/2.0 (Telegraph Season II; licensed historical results)";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_NAMES = [...new Set([...MONTHS, ...MONTHS.map(month => month.slice(0, 3)), "sept"])].sort((a, b) => b.length - a.length).join("|");
const monthNumber = text => MONTHS.findIndex(month => month.startsWith(text.toLowerCase())) + 1;
const n = s => String(s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function isoDate(year, month, day) {
  const date = new Date(Date.UTC(+year, +month - 1, +day));
  const iso = date.toISOString().slice(0, 10);
  return date.getUTCFullYear() === +year && date.getUTCMonth() + 1 === +month && date.getUTCDate() === +day ? iso : null;
}

function parsedDates(text, year = null) {
  const dates = [];
  // Year-first numeric dates have an unambiguous order. Accept consistent
  // hyphen/slash/dot separators and retain malformed dates as constraints.
  // Never infer a locale-dependent month/day order from a year-last date.
  for (const m of String(text).matchAll(/\b(\d{4})([-/.])(\d{1,2})([-/.])(\d{1,2})\b/g)) {
    dates.push(m[2] === m[4] ? isoDate(m[1], m[3], m[5]) : null);
  }
  // Written dates may use standard month abbreviations and an optional period.
  // A recognized invalid date remains an error, never a discarded constraint.
  for (const m of String(text).matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAMES})\\b\\.?(?:,?\\s+(\\d{4}))?`, "gi"))) {
    if (m[3] || year) dates.push(isoDate(m[3] || year, monthNumber(m[2]), m[1]));
  }
  for (const m of String(text).matchAll(new RegExp(`\\b(${MONTH_NAMES})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, "gi"))) {
    if (m[3] || year) dates.push(isoDate(m[3] || year, monthNumber(m[1]), m[2]));
  }
  return {dates:[...new Set(dates.filter(Boolean))], invalid:dates.some(date => date === null)};
}

export function datesIn(text, year = null) {
  return parsedDates(text, year).dates;
}

function cleanWiki(value) {
  return String(value ?? "").replace(/<ref\b[^>]*\/>|<ref\b[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/'{2,5}/g, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
}

// Split template arguments only at top level, preserving pipes in nested links/templates.
function templateAt(text, start) {
  let curly = 0, square = 0, part = "";
  const parts = [];
  for (let i = start; i < text.length; i++) {
    const pair = text.slice(i, i + 2);
    if (pair === "{{") { curly++; if (curly > 1) part += pair; i++; continue; }
    if (pair === "}}") {
      curly--;
      if (!curly) { parts.push(part); return parts; }
      part += pair; i++; continue;
    }
    if (pair === "[[") { square++; part += pair; i++; continue; }
    if (pair === "]]") { square--; part += pair; i++; continue; }
    if (text[i] === "|" && curly === 1 && square === 0) { parts.push(part); part = ""; }
    else part += text[i];
  }
  return null;
}

function numeric(value) {
  const text = cleanWiki(value);
  return /^\d{1,3}$/.test(text) ? Number(text) : null;
}

export function basketballGames(wikitext, year) {
  const games = [];
  const headings = [...wikitext.matchAll(/^={2,6}\s*Game\s+(\d+)\s*={2,6}\s*$/gim)];
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    const section = wikitext.slice(h.index + h[0].length, headings[i + 1]?.index ?? wikitext.length);
    const begin = /\{\{\s*basketballbox\b/i.exec(section);
    if (!begin) continue;
    const args = templateAt(section, begin.index);
    if (!args) continue;
    const fields = {};
    for (const arg of args.slice(1)) {
      const eq = arg.indexOf("=");
      if (eq > -1) fields[arg.slice(0, eq).trim().toLowerCase()] = arg.slice(eq + 1).trim();
    }
    const date = datesIn(cleanWiki(fields.date), year);
    const away = cleanWiki(fields.team1), home = cleanWiki(fields.team2);
    const awayScore = numeric(fields.score1), homeScore = numeric(fields.score2);
    // Basketballbox documents team1=away and team2=home. Require actual totals and a date.
    if (date.length !== 1 || !away || !home || awayScore === null || homeScore === null || awayScore === homeScore) continue;
    let overtime = 0;
    for (const key of Object.keys(fields)) if (/^ot\d*$/.test(key) && cleanWiki(fields[key])) overtime++;
    games.push({ game_number: +h[1], date: date[0], away_team: away, home_team: home,
      away_score: awayScore, home_score: homeScore, overtime_periods: overtime });
  }
  return games;
}

const sourceCache = new Map();
const inFlight = new Map();
const sourceTTL = url => new URL(url).hostname === 'api.openligadb.de' ? 10000 : 300000;
async function readJSON(url) {
  if (new URL(url).hostname === 'en.wikipedia.org') return wikiJSON(url,300);
  const hit = sourceCache.get(url);
  if (hit && Date.now() - hit.at < sourceTTL(url)) return hit.data;
  if (inFlight.has(url)) return inFlight.get(url);
  const pending = loadJSON(url);
  inFlight.set(url, pending);
  try { return await pending; }
  finally { inFlight.delete(url); }
}

async function loadJSON(url) {
  if (!["en.wikipedia.org", "api.openligadb.de"].includes(new URL(url).hostname)) throw new Error("Unapproved source host");
  // Short-lived public source responses belong in the Cache API, never KV.
  // Cache failures are optional: the same licensed upstream remains authoritative.
  const cache = globalThis.caches?.default;
  const key = cache ? new Request("https://telegraph-sport.margyn.workers.dev/__source-cache-v2?url=" + encodeURIComponent(url)) : null;
  if (cache) {
    try {
      const hit = await cache.match(key);
      const fetchedAt = Number(hit?.headers.get('x-source-fetched-at'));
      if (hit?.ok && fetchedAt > 0 && Date.now() - fetchedAt < sourceTTL(url)) {
        const data = await hit.json();
        if (sourceCache.size >= 16) sourceCache.delete(sourceCache.keys().next().value);
        sourceCache.set(url, {at:fetchedAt,data});
        return data;
      }
    } catch { /* Fall through to the public source. */ }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await fetch(url, { headers: {"User-Agent": UA, "Accept": "application/json"}, signal: AbortSignal.timeout(8000) });
    } catch (err) {
      if (attempt !== 0) throw err;
      await new Promise(resolve => setTimeout(resolve, 1000));
      continue;
    }
    if (response.ok) {
      const data = await response.json();
      const fetchedAt = Date.now();
      if (cache) {
        try {
          await cache.put(key, new Response(JSON.stringify(data), {headers:{"Content-Type":"application/json", "Cache-Control":`public, max-age=${sourceTTL(url)/1000}`, 'x-source-fetched-at':String(fetchedAt)}}));
        } catch { /* A cache-write failure never turns a verified source into an error. */ }
      }
      if (sourceCache.size >= 16) sourceCache.delete(sourceCache.keys().next().value);
      sourceCache.set(url, {at:fetchedAt,data});
      return data;
    }
    if (attempt === 0 && [429, 502, 503, 504].includes(response.status)) {
      const wait = Math.max(4, Math.min(60, Number(response.headers.get("retry-after")) || 4));
      await new Promise(resolve => setTimeout(resolve, wait * 1000));
      continue;
    }
    throw new Error(`Source HTTP ${response.status}`);
  }
}

function resultBody(game, intent, sources) {
  sources = sources.map(source => ({...source, license_url:source.license === "CC BY-SA 4.0" ? "https://creativecommons.org/licenses/by-sa/4.0/" : "https://opendatacommons.org/licenses/odbl/1-0/"}));
  const winner = game.home_score > game.away_score ? game.home_team : game.away_score > game.home_score ? game.away_team : null;
  const draw = winner === null;
  const detail = game.administrative_decision ? `; ${String(game.result_status || 'Awarded result').toLowerCase()}` : game.extra_innings ? ` after ${game.innings} innings` : game.overtime_periods ? ` after ${game.overtime_periods === 1 ? "overtime" : `${game.overtime_periods} overtimes`}` : game.decided_by === "penalties" ? "; shoot-out decided the winner separately" : game.decided_by === "extra time" ? " after extra time" : "";
  return { ...game, intent, winner: game.penalty_winner || winner || "draw", draw: draw && !game.penalty_winner,
    match_draw: draw, final: true, finished: true, in_play: false, state: "final",
    status: game.result_status || (game.overtime_periods ? "Final/OT" : game.decided_by === "extra time" ? "After extra time" : game.decided_by === "penalties" ? "After penalties" : "Final"),
    summary: `${game.home_team} ${game.home_score}-${game.away_score} ${game.away_team} on ${game.date} (final${detail}).${game.penalty_winner || winner ? ` Winner: ${game.penalty_winner || winner}.` : " Draw."} Home final score: ${game.home_score} ${game.score_unit || "points"}; away final score: ${game.away_score} ${game.score_unit || "points"}.`,
    source: sources[0].name, sources, confidence: 0.93,
    attribution: sources.map(s => `${s.name}: ${s.url}; ${s.license} (${s.license_url})${s.revision ? `; revision ${s.revision}` : ""}. Scores and fields extracted by SportWire.`).join(" "),
    as_of: new Date().toISOString() };
}

function refusal(intent, message, code = "result_not_verified") {
  return { intent, supported: false, final: false, finished: false, error: code, summary: message, as_of: new Date().toISOString() };
}

function namedMatch(text, game) {
  const normalized = ` ${n(text)} `;
  return [game.home_team, game.away_team].every(team => normalized.includes(` ${n(team)} `));
}

// Accept only aliases actually published by the league feed, and only when
// that alias identifies one club in the whole season. No guessed nicknames.
export function leagueTeamMatcher(matches) {
  const aliases = new Map();
  for (const match of matches) {
    for (const team of [match.team1, match.team2]) {
      if (!team?.teamName) continue;
      const identity = team.teamId ?? n(team.teamName);
      for (const label of [team.teamName, team.shortName]) {
        const alias = n(label);
        if (alias.length < 3) continue;
        if (!aliases.has(alias)) aliases.set(alias, new Set());
        aliases.get(alias).add(identity);
      }
    }
  }
  return (text, team) => {
    const normalized = ` ${n(text)} `;
    return [team?.teamName, team?.shortName].some(label => {
      const alias = n(label);
      return alias.length >= 3 && aliases.get(alias)?.size === 1 && normalized.includes(` ${alias} `);
    });
  };
}

// Nicknames are derived from the actual source team names. They are accepted
// only when each supplied alias identifies exactly one side of this fixture.
export function sourceTeamMention(text, team, other) {
  const normalized = ` ${n(text)} `;
  const full = n(team), rival = n(other);
  if (normalized.includes(` ${full} `)) return true;
  const words = full.split(" ");
  const aliases = [words.at(-1), words.slice(-2).join(" ")].filter(alias => alias.length >= 4 && !rival.includes(alias));
  return aliases.some(alias => normalized.includes(` ${alias} `));
}

export function sourcedMatch(text, game) {
  return sourceTeamMention(text, game.home_team, game.away_team) && sourceTeamMention(text, game.away_team, game.home_team);
}

// An independent representation within the article catches template orientation,
// score and date inconsistencies before emitting a result. No stored fixtures.
export function seriesGames(wikitext, year) {
  const games = [];
  function add(number, cells) {
    if (cells.length !== 4) return;
    // The table may append series standings or overtime in parentheses.
    const dates = datesIn(cells[0], year), scores = /^(\d+)\s*[–−-]\s*(\d+)(?:\s*\([^)]*\))*\s*$/.exec(cells[2]);
    if (dates.length !== 1 || !scores) return;
    games.push({game_number:+number,date:dates[0],away_team:cells[1],home_team:cells[3],away_score:+scores[1],home_score:+scores[2]});
  }
  for (const row of String(wikitext).matchAll(/![^\n]*Game\s+(\d+)[^\n]*\n([\s\S]*?)(?=\n\|-|\n\|})/g)) {
    add(row[1], row[2].trim().replace(/^\|/, "").split(/\|\||\n\|/).map(cleanWiki));
  }
  for (const row of String(wikitext).matchAll(/^\|\s*Game\s+(\d+)\s*\|\|([^\n]+)$/gm)) {
    add(row[1], row[2].split(/\|\|/).map(cleanWiki));
  }
  return games;
}

export async function verifiedResult(raw, intent) {
  const text = String(raw || "");
  const year = /\b(?:19|20)\d{2}\b/.exec(text)?.[0];
  const nba = /\b(?:nba|national basketball association)\s+finals\b/i.test(text);
  const years = [...new Set(text.match(/\b(?:19|20)\d{2}\b/g) || [])];
  const gameNumbers = [...new Set([...text.matchAll(/\bgame\s+(\d+)\b/gi)].map(match => +match[1]))];
  // Competition, year and game number are separate constraints; their order
  // in a natural-language question is not part of the source identity.
  if (nba && (years.length !== 1 || gameNumbers.length > 1)) {
    return refusal(intent, "Specify one NBA Finals year and one game number or exact date.", "ambiguous_game");
  }
  const explicitDates = datesIn(text, year);
  // An exact NBA team/date request need not know the competition phase. Try
  // the year's licensed Finals records, but require both actual named teams
  // and the exact date; never assume that an arbitrary NBA game was a Final.
   const datedNBA = !nba && explicitDates.length === 1 && !/\bnfl\b|\bmlb\b|\bnhl\b|\bsuper bowl\b|\bworld series\b|\bstanley cup\b|\bworld cup\b|\bbundesliga(?:2)?\b|\bbl[123]\b|\b3\.?\s+liga\b|\bdritte\s+liga\b|\bliga3\b|\bpremier league\b|\bla ?liga\b|\bdfb\b|\bfootball\b|\bsoccer\b/i.test(text);
  // An impossible explicit date is still a constraint, not permission to use
  // the game number while silently discarding that date.
  if (parsedDates(text, year).invalid) {
    return refusal(intent, "The supplied calendar date is invalid; no game was substituted.", "invalid_date");
  }
  if (nba || datedNBA) {
    const y = nba ? +years[0] : +explicitDates[0].slice(0,4);
    const number = /\bgame\s+(\d+)\b/i.exec(text)?.[1];
    const dates = datesIn(text, y);
    if ((!number && dates.length !== 1) || dates.length > 1) return refusal(intent, "Specify one NBA Finals game number or exact date.", "ambiguous_game");
    const title = `${y} NBA Finals`;
    const url = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({action:"parse", page:title, prop:"wikitext|revid", format:"json"});
    const data = await readJSON(url);
    if (data.error || !data.parse?.wikitext?.["*"]) return refusal(intent, "No verified record was available for that NBA Finals game.");
    const candidates = basketballGames(data.parse.wikitext["*"], y)
      .filter(g => (!number || g.game_number === +number) && (!dates.length || g.date === dates[0]));
    if (candidates.length !== 1) return refusal(intent, "Game number and date do not identify a completed game.");
    const game = candidates[0];
    if (datedNBA && !sourcedMatch(text, game)) return refusal(intent, "The exact dated NBA record requires both named teams to agree with the source.", "matchup_mismatch");
    const table = seriesGames(data.parse.wikitext["*"], y).filter(g => g.game_number === game.game_number);
    if (table.length !== 1 || ["date","home_team","away_team","home_score","away_score"].some(key => table[0][key] !== game[key])) {
      return refusal(intent, "The box score and series result table do not agree; no unverified score was returned.", "source_conflict");
    }
    // If a matchup is supplied, require both teams in the source record; do not substitute.
    if (/\b(?:at|vs\.?|versus|against)\b/i.test(text) && !sourcedMatch(text, game)) return refusal(intent, "The named teams disagree with the recorded NBA Finals matchup.", "matchup_mismatch");
    const atHome = /(.+?)\s+at\s+(.+?)(?:\s*\(|\s+on\b|$)/i.exec(text);
    if (atHome && !sourceTeamMention(atHome[2], game.home_team, game.away_team)) return refusal(intent, "The supplied home team disagrees with the recorded designated home team.", "home_team_mismatch");
    return resultBody({...game, league:"NBA", league_name:"NBA"}, intent, [{name:"English Wikipedia", url:`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}#Game_${game.game_number}`, license:"CC BY-SA 4.0", revision:data.parse.revid}]);
  }
  // Dates are explicit constraints, never a reason to return the current season's latest game.
  const dates = datesIn(text, year);
  if (dates.length !== 1) return year ? refusal(intent, "An exact dated game is required for verified historical results.", "ambiguous_game") : null;
  const football = [
    [/\b(?:3\.?\s+liga|dritte\s+liga|liga3|bl3)\b/i,"bl3","3. Liga"],
    [/\b(?:2\.?\s+bundesliga|bundesliga\s+2|zweite\s+bundesliga|bundesliga2|bl2)\b/i,"bl2","2. Bundesliga"],
    [/\bbundesliga\b|\bbl1\b/i,"bl1","Bundesliga"], [/\bdfb(?:[ -]pokal| cup)?\b|\bgerman cup\b/i,"dfb","DFB-Pokal"],
    [/\bpremier league\b|\bepl\b/i,"pl","Premier League"], [/\blaliga\b|\bla liga\b/i,"la1","LaLiga"]
  ].find(([re]) => re.test(text));
  if (!football) return refusal(intent, "No licensed structured record is available for the specified competition and date.", "unsupported_competition");
  const [, shortcut, league] = football;
  const d = new Date(dates[0]);
  const season = d.getUTCMonth() >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  const url = `https://api.openligadb.de/getmatchdata/${shortcut}/${season}`;
  const data = await readJSON(url);
  if (!Array.isArray(data)) return refusal(intent, "The league source returned no match list.");
  const mentions = leagueTeamMatcher(data);
  const matches = data.filter(m => String(m.matchDateTime).slice(0,10) === dates[0] && mentions(text,m.team1) && mentions(text,m.team2));
  if (matches.length !== 1) return refusal(intent, "The exact named fixture was not found; no other opponent or date was substituted.");
  const at = /(.+?)\s+at\s+(.+?)(?=\s+in\b|\s+on\b|\s*\(|$)/i.exec(text);
  if (at && (!mentions(at[1],matches[0].team2) || !mentions(at[2],matches[0].team1))) {
    return refusal(intent,"The supplied away-at-home orientation disagrees with the recorded fixture; no sides were swapped.","home_team_mismatch");
  }
  let game = openLigaResult(matches[0]);
  if (!game) return refusal(intent, "The recorded fixture has no verified completed result; an abandoned or unfinished score is not a final result.", "not_final");
  const sources = [{name:"OpenLigaDB",url,license:"ODbL 1.0"}];
  if (shortcut === "bl3") {
    // This independent season matrix must corroborate the designated sides and
    // final goals before the new competition is served. Dates remain feed facts.
    const title = `${season}–${String(season + 1).slice(-2)} 3. Liga`;
    const wiki = await readJSON("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({action:"parse",page:title,prop:"wikitext|revid",format:"json"}));
    const wikitext = wiki.parse?.wikitext?.["*"];
    if (!wikitext) return refusal(intent,"The independent season result matrix could not be verified.","status_not_verified");
    if (!footballMatrixAgrees(wikitext, matches[0], game)) {
      return refusal(intent,"The league final result and independent home/away matrix do not agree; no score was substituted.","source_conflict");
    }
    const notes = footballResultNotes(wikitext).filter(note => footballNoteMatches(note, matches[0]));
    for (const note of notes) {
      game = withFootballStatus(game, note);
      if (!game) return refusal(intent,"The fixture was abandoned without a matching administrative final result.","not_final");
    }
    game = {...game,completion_basis:"Feed completion flag and final goals corroborated by an independent designated home/away season result matrix; date from OpenLigaDB"};
    sources.push({name:"English Wikipedia",url:`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}#Results`,license:"CC BY-SA 4.0",revision:wiki.parse.revid});
  }
  if (shortcut === "bl1") {
    // The feed's completion flag does not distinguish a played final from an award.
    // Consult licensed season notes rather than embedding exceptional event IDs.
    const title = `${season}–${String(season + 1).slice(-2)} Bundesliga`;
    const wiki = await readJSON("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({action:"parse",page:title,prop:"wikitext|revid",format:"json"}));
    if (!wiki.parse?.wikitext?.["*"]) return refusal(intent, "The season's exceptional-result notes could not be verified.", "status_not_verified");
    const notes = footballResultNotes(wiki.parse.wikitext["*"]).filter(note => footballNoteMatches(note, matches[0]));
    for (const note of notes) {
      game = withFootballStatus(game, note);
      if (!game) return refusal(intent, "The fixture was abandoned without a verified matching administrative result.", "not_final");
    }
    if (notes.length) sources.push({name:"English Wikipedia",url:`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`,license:"CC BY-SA 4.0",revision:wiki.parse.revid});
  }
  return resultBody({...game, league, league_name:league, score_unit:"goals"}, intent, sources);
}

export function footballMatrixAgrees(wikitext, match, game) {
  const matrices = [];
  for (const start of String(wikitext).matchAll(/\{\{\s*(?:#invoke:\s*)?sports results\b/gi)) {
    const args = templateAt(wikitext, start.index);
    if (!args) continue;
    const names = new Map(), scores = new Map();
    for (const arg of args.slice(1)) {
      const eq = arg.indexOf("=");
      if (eq < 0) continue;
      const key = arg.slice(0, eq).trim(), value = cleanWiki(arg.slice(eq + 1));
      const name = /^name_([A-Z0-9]+)$/i.exec(key);
      if (name) names.set(name[1], value);
      const score = /^match_([A-Z0-9]+)_([A-Z0-9]+)$/i.exec(key);
      const goals = /^(\d+)\s*[–−-]\s*(\d+)$/.exec(value);
      if (score && goals) scores.set(`${score[1]}:${score[2]}`, [+goals[1], +goals[2]]);
    }
    const codes = [match.team1, match.team2].map(team => [...names].filter(([,name]) => {
      const label = n(name), full = n(team.teamName), short = n(team.shortName);
      return label && (label === full || label === short || (label.length >= 4 && ` ${full} `.includes(` ${label} `)));
    }).map(([code]) => code));
    if (codes.some(side => side.length !== 1) || codes[0][0] === codes[1][0]) continue;
    const goals = scores.get(`${codes[0][0]}:${codes[1][0]}`);
    if (goals) matrices.push(goals[0] === game.home_score && goals[1] === game.away_score);
  }
  return matrices.length === 1 && matrices[0];
}

export function footballResultNotes(wikitext) {
  const notes = [];
  // Inline notes are real template arguments. Resolve their team codes through
  // this matrix, rather than requiring both full names and a date in the prose.
  for (const start of String(wikitext).matchAll(/\{\{\s*(?:#invoke:\s*)?sports results\b/gi)) {
    const args = templateAt(wikitext,start.index);
    if (!args) continue;
    const fields = new Map();
    for (const arg of args.slice(1)) {
      const eq=arg.indexOf('=');
      if (eq>=0) fields.set(arg.slice(0,eq).trim(),cleanWiki(arg.slice(eq+1)));
    }
    for (const [key,note] of fields) {
      const m=/^match_([A-Z0-9]+)_([A-Z0-9]+)_note$/i.exec(key);
      if (!m) continue;
      const score=/^(\d+)\s*[–−-]\s*(\d+)$/.exec(fields.get(`match_${m[1]}_${m[2]}`)||'');
      const home=fields.get(`name_${m[1]}`), away=fields.get(`name_${m[2]}`);
      if (home && away && score) notes.push({home_team:home,away_team:away,home_score:+score[1],away_score:+score[2],note});
    }
  }
  return notes;
}

function footballNoteMatches(note, match) {
  const matches=(label,team)=> {
    const alias=n(label), full=n(team.teamName), short=n(team.shortName);
    return alias.length>=4 && (alias===full || alias===short || ` ${full} `.includes(` ${alias} `));
  };
  return matches(note.home_team,match.team1) && matches(note.away_team,match.team2);
}

export function withFootballStatus(game, note) {
  const text=typeof note==='string'?note:note.note;
  if (/\bcounted as\b|\bawarded\b/i.test(text) && typeof note==='object') {
    if (note.home_score!==game.home_score || note.away_score!==game.away_score) return null;
    const originally=/originally ended in a\s+(\d+)\s*[–−-]\s*(\d+)\s+draw/i.exec(text);
    return {...game,result_status:'Awarded result',administrative_decision:true,
      ...(originally?{played_home_score:+originally[1],played_away_score:+originally[2]}:{}),
      completion_basis:'Recorded league result agrees with the independent season matrix and its explicit award note; official adjudication not separately verified'};
  }
  if (!/\babandoned\b/i.test(text)) return game;
  // IFAB Law 7: abandonment alone is not a final result. The competition may
  // subsequently award one. Require both the award wording and a matching score.
  const award = /\bawarded\b[\s\S]*?\bwith a score of\s+(\d+)\s*[–−-]\s*(\d+)/i.exec(text);
  if (!award || +award[1] !== game.home_score || +award[2] !== game.away_score) return null;
  return {...game, result_status:"Awarded following abandonment", administrative_decision:true,
    played_to_completion:false, completion_basis:"OpenLigaDB recorded result cross-checked against the season's explicit abandonment and award note"};
}

export function openLigaResult(match) {
  if (!match.matchIsFinished) return null;
  const results = match.matchResults || [];
  const penalties = results.find(r => r.resultTypeKind === "AfterPenalties");
  const extra = results.find(r => r.resultTypeKind === "AfterExtraTime");
  const ninety = results.find(r => r.resultTypeKind === "After90Minutes");
  // A result marked only "HalfTime" or "Unknown" is insufficient to claim finality.
  const final = extra || ninety;
  if (!final || ![final.pointsTeam1, final.pointsTeam2].every(x => Number.isInteger(x) && x >= 0 && x <= 1000)) return null;
  let penaltyWinner = null;
  let homePenalties = null, awayPenalties = null;
  if (penalties) {
    if (![penalties.pointsTeam1, penalties.pointsTeam2].every(x => Number.isInteger(x) && x >= 0) || penalties.pointsTeam1 === penalties.pointsTeam2) return null;
    // OpenLigaDB's observed AfterPenalties result includes match goals. Keep goals
    // separate from shoot-out goals (IFAB Law 10); reject inconsistent records.
    homePenalties = penalties.pointsTeam1 - final.pointsTeam1;
    awayPenalties = penalties.pointsTeam2 - final.pointsTeam2;
    if (final.pointsTeam1 !== final.pointsTeam2 || homePenalties < 0 || awayPenalties < 0 || homePenalties === awayPenalties) return null;
    penaltyWinner = homePenalties > awayPenalties ? match.team1.teamName : match.team2.teamName;
  }
  return {date:String(match.matchDateTime).slice(0,10), kickoff:match.matchDateTimeUTC || match.matchDateTime,
    home_team:match.team1.teamName, away_team:match.team2.teamName,
    home_score:final.pointsTeam1, away_score:final.pointsTeam2,
    decided_by:penalties ? "penalties" : extra ? "extra time" : null,
    ...(penalties ? {home_penalties:homePenalties,away_penalties:awayPenalties,penalty_winner:penaltyWinner,
      home_result_including_penalties:penalties.pointsTeam1,away_result_including_penalties:penalties.pointsTeam2} : {}),
    source_match_id:match.matchID,
    completion_basis:"Feed completion flag and final result; match duration and administrative awards are not distinguished by this source"};
}

export {readJSON, templateAt, cleanWiki, numeric, resultBody, refusal, parsedDates};
