// Original structured parsers of licensed public articles; no embedded results.
import {readJSON, templateAt, cleanWiki, numeric, resultBody, refusal, datesIn, parsedDates, sourcedMatch, sourceTeamMention} from "./verified.mjs";

export function templates(text, name) {
  const re = new RegExp(`\\{\\{\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(?:\\||\\n)`, "gi");
  const found = [];
  for (const match of String(text).matchAll(re)) {
    const args = templateAt(text, match.index);
    if (!args) continue;
    const fields = {};
    for (const arg of args.slice(1)) {
      const eq = arg.indexOf("=");
      if (eq >= 0) fields[arg.slice(0,eq).trim().toLowerCase()] = arg.slice(eq+1).trim();
    }
    found.push({fields,index:match.index});
  }
  return found;
}

function wikiDate(value, year) {
  const start = /\{\{\s*(?:start date|dts)\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})\b/i.exec(String(value));
  return datesIn(start ? `${start[1]}-${start[2].padStart(2,"0")}-${start[3].padStart(2,"0")}` : cleanWiki(value),year);
}

function innings(fields, prefix) {
  const values = Object.entries(fields).filter(([key]) => new RegExp(`^${prefix}\\d+$`).test(key));
  if (values.length < 8) return null;
  let sum = 0;
  for (const [,raw] of values) {
    const clean = cleanWiki(raw);
    if (/^[-–x]$/i.test(clean)) continue;
    const score = numeric(raw);
    if (score === null) return null;
    sum += score;
  }
  return {sum,count:Math.max(...values.map(([key]) => +key.slice(1)))};
}

export function baseballGames(text,year) {
  const summary = templates(text,"MLB Playoff Summary")[0]?.fields;
  if (!summary) return [];
  const headings = [...String(text).matchAll(/^={2,5}\s*Game\s+(\d+)\s*={2,5}\s*$/gim)];
  const result = [];
  for (let i = 0; i < headings.length; i++) {
    const section = text.slice(headings[i].index,headings[i+1]?.index ?? text.length);
    const fields = templates(section,"linescore")[0]?.fields;
    if (!fields) continue;
    const number = +headings[i][1];
    const dates = wikiDate(fields.date,year), summaryDates = wikiDate(summary[`date${number}`],year);
    const score = /^(.+?)\s*[–−-]\s*(\d+)\s*,\s*(.+?)\s*[–−-]\s*(\d+)(?:\s*\([^)]*\))?\s*$/.exec(cleanWiki(summary[`score${number}`]));
    const homeRuns = numeric(fields.hr), awayRuns = numeric(fields.rr);
    const homeInnings = innings(fields,"h"), awayInnings = innings(fields,"r");
    if (!score || dates.length !== 1 || summaryDates.length !== 1 || dates[0] !== summaryDates[0] || homeRuns === null || awayRuns === null || homeRuns === awayRuns || !homeInnings || !awayInnings || homeInnings.sum !== homeRuns || awayInnings.sum !== awayRuns) continue;
    const awayName = cleanWiki(score[1]), homeName = cleanWiki(score[3]);
    // Summary cells use away-first order, independently checked against explicit
    // Road/Home linescore labels. Full names come from these source cells.
    if (+score[2] !== awayRuns || +score[4] !== homeRuns || !sourceTeamMention(cleanWiki(fields.road),awayName,homeName) || !sourceTeamMention(cleanWiki(fields.home),homeName,awayName)) {
      // Linescore city-only labels (Texas/Arizona) are source abbreviations.
      const road = cleanWiki(fields.road).toLowerCase(), home = cleanWiki(fields.home).toLowerCase();
      if (+score[2] !== awayRuns || +score[4] !== homeRuns || !awayName.toLowerCase().startsWith(road+" ") || !homeName.toLowerCase().startsWith(home+" ")) continue;
    }
    const count = Math.max(homeInnings.count,awayInnings.count);
    result.push({game_number:number,date:dates[0],home_team:homeName,away_team:awayName,
      home_score:homeRuns,away_score:awayRuns,league:"MLB",league_name:"MLB",score_unit:"runs",
      innings:count,extra_innings:count > 9,completion_basis:"Final total runs agree with innings sums and the separate series result/date table"});
  }
  return result;
}

export function nflGames(text) {
  const f = templates(text,"Infobox American football game")[0]?.fields || templates(text,"Infobox NFL game")[0]?.fields;
  const box = templates(text,"Americanfootballbox")[0]?.fields;
  const end = templates(text,"AmFootballScoreSummaryEnd").at(-1)?.fields;
  if (!f || !box || !end) return [];
  const home = cleanWiki(f.home), away = cleanWiki(f.visitor);
  const dates = wikiDate(f.date), boxDates = wikiDate(box.date);
  const homeQuarters = Object.entries(f).filter(([key]) => /^home_qtr\d+$/.test(key));
  const awayQuarters = Object.entries(f).filter(([key]) => /^visitor_qtr\d+$/.test(key));
  if (homeQuarters.length < 4 || awayQuarters.length !== homeQuarters.length || dates.length !== 1 || boxDates.length !== 1 || dates[0] !== boxDates[0]) return [];
  const sum = values => values.every(([,v]) => numeric(v) !== null) ? values.reduce((s,[,v]) => s + numeric(v),0) : null;
  const homeScore = sum(homeQuarters), awayScore = sum(awayQuarters);
  // NFL has four quarters, so compare individual period values explicitly.
  const periodAgreement = homeQuarters.every(([key,value]) => numeric(box[`h${key.replace("home_qtr","")}`]) === numeric(value)) && awayQuarters.every(([key,value]) => numeric(box[`r${key.replace("visitor_qtr","")}`]) === numeric(value));
  if (!periodAgreement || homeScore === null || awayScore === null || homeScore === awayScore || numeric(end.home) !== homeScore || numeric(end.visitor) !== awayScore || !sourceTeamMention(cleanWiki(box.home),home,away) || !sourceTeamMention(cleanWiki(box.road),away,home)) return [];
  return [{date:dates[0],home_team:home,away_team:away,home_score:homeScore,away_score:awayScore,
    league:"NFL",league_name:"NFL",score_unit:"points",overtime_periods:homeQuarters.length-4,
    completion_basis:"Designated home/visitor quarter totals agree with the box score and final scoring-summary totals"}];
}

export async function otherFinalResult(raw,intent) {
  const text = String(raw || "");
  const mlb = /\b(?:world series)\b/i.test(text);
  const nfl = /\bsuper bowl\b/i.test(text);
  if (!mlb && !nfl) return null;
  const year = /\b(?:19|20)\d{2}\b/.exec(text)?.[0];
  if (parsedDates(text,year).invalid) return refusal(intent,"The supplied calendar date is invalid; no game was substituted.","invalid_date");
  const dates = datesIn(text,year), number = /\bgame\s+(\d+)\b/i.exec(text)?.[1];
  if (dates.length > 1 || (mlb && (!year || (!number && dates.length !== 1)))) return refusal(intent,"Specify one World Series year and game number or exact date.","ambiguous_game");
  let titles;
  if (mlb) titles = [`${year} World Series`];
  else {
    const roman = /\bsuper bowl\s+([IVXLCDM]+)\b/i.exec(text)?.[1];
    if (roman) titles = [`Super Bowl ${roman.toUpperCase()}`];
    else if (year) {
      const search = await readJSON("https://en.wikipedia.org/w/api.php?"+new URLSearchParams({action:"query",list:"search",srsearch:`Super Bowl ${year}`,srlimit:"3",srnamespace:"0",format:"json",formatversion:"2"}));
      titles = (search.query?.search || []).map(x => x.title).filter(x => /^Super Bowl [IVXLCDM]+$/.test(x));
    } else return refusal(intent,"Specify a Super Bowl edition or an exact dated fixture.","ambiguous_game");
  }
  const found = [];
  for (const title of titles.slice(0,2)) {
    const data = await readJSON("https://en.wikipedia.org/w/api.php?"+new URLSearchParams({action:"parse",page:title,prop:"wikitext|revid",format:"json"}));
    const wiki = data.parse?.wikitext?.["*"];
    if (!wiki) continue;
    const games = mlb ? baseballGames(wiki,+year) : nflGames(wiki);
    for (const game of games) {
      if ((year && !game.date.startsWith(year+"-")) || (number && game.game_number !== +number) || (dates.length && game.date !== dates[0])) continue;
      if (/\b(?:at|vs\.?|versus|against)\b/i.test(text) && !sourcedMatch(text,game)) continue;
      const at = /(.+?)\s+at\s+(.+?)(?:\s*\(|\s+on\b|$)/i.exec(text);
      if (at && !sourceTeamMention(at[2],game.home_team,game.away_team)) continue;
      found.push(resultBody({...game,competition:title},intent,[{name:"English Wikipedia",url:`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ","_"))}`,license:"CC BY-SA 4.0",revision:data.parse.revid}]));
    }
    // Exact-date matching has already identified a single completed fixture.
    // Do not let an irrelevant future search hit override that verified answer.
    if (dates.length === 1 && found.length === 1) break;
  }
  return found.length === 1 ? found[0] : refusal(intent,"The exact completed final could not be verified with matching date, teams and score representations.",found.length > 1 ? "ambiguous_game" : "result_not_verified");
}
