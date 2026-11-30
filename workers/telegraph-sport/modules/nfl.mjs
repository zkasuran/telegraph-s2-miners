// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Source-backed exact NFL scores. No embedded teams, fixtures, scores or labels.
import {parsedDates, cleanWiki, refusal} from './verified.mjs';
import {wikiSource, pageText, wikiPages} from './wiki.mjs';
const GAMES = 'https://github.com/nflverse/nflverse-data/releases/download/schedules/games.csv';
const TEAMS = 'https://github.com/nflverse/nflverse-data/releases/download/teams/teams_colors_logos.csv';
const UA = 'zkasuran-sportwire/11.0 (Telegraph Season II; licensed NFL schedule verification)';
const memory = new Map(), pending = new Map();
const datedSelections = new WeakMap(), parsedTeams = new WeakMap();
const seasonSelections = new WeakMap();
const norm = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

export function csvRecords(text) {
  const rows = [], row = [];
  let cell = '', quoted = false;
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (c==='"') {
      if (quoted && text[i+1]==='"') {cell+='"';i++;}
      else quoted=!quoted;
    } else if (c===',' && !quoted) {row.push(cell);cell='';}
    else if ((c==='\n'||c==='\r') && !quoted) {
      if (c==='\r'&&text[i+1]==='\n') i++;
      row.push(cell);cell='';
      if (row.some(v=>v)) rows.push(row.splice(0));else row.length=0;
    } else cell+=c;
  }
  if (quoted) throw new Error('Unclosed source CSV field');
  if (cell||row.length) {row.push(cell);rows.push(row);}
  const header=rows.shift();
  if (!header || new Set(header).size!==header.length) throw new Error('Invalid source CSV header');
  return rows.map(values=> {
    if (values.length!==header.length) throw new Error('Invalid source CSV row');
    return Object.fromEntries(header.map((key,i)=>[key,values[i]]));
  });
}

// Scan RFC-4180 records, including quoted commas/newlines, but materialize only
// the requested date. Re-parsing every archived game's 40+ fields on every hit
// exceeds the free worker CPU allowance; download caching alone cannot fix it.
export function datedGames(text,date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid NFL selection date');
  const records=String(text).matchAll(/(?:^|\r?\n)((?:[^"\r\n]|"(?:[^"]|"")*")+)(?=\r?\n|$)/g);
  const first=records.next();
  if (first.done || first.value.index!==0) throw new Error('NFL schedule header unavailable');
  const header=first.value[1];
  const columns=header.split(',');
  if (!['game_id','season','gameday','home_team','away_team','home_score','away_score','total','result'].every(key=>columns.includes(key)) || new Set(columns).size!==columns.length) throw new Error('NFL schedule header invalid');
  const selected=[];
  for (const record of records) {
    if (!record[1].includes(date)) continue;
    for (const game of csvRecords(header+'\n'+record[1])) if (game.gameday===date) selected.push(game);
  }
  return selected;
}

function selectDate(body,date) {
  let entries=datedSelections.get(body);
  if (!entries) {entries=new Map();datedSelections.set(body,entries);}
  if (!entries.has(date)) {
    if (entries.size>=16) entries.delete(entries.keys().next().value);
    entries.set(date,datedGames(body.text,date));
  }
  return entries.get(date);
}

// Read only the active season's records, not every historical CSV object.
// Game IDs and season values are published by nflverse, never inferred scores.
export function currentSeasonGames(text,season) {
  if (!Number.isInteger(season)) throw new Error('Invalid NFL season');
  const records=String(text).matchAll(/(?:^|\r?\n)((?:[^"\r\n]|"(?:[^"]|"")*")+)(?=\r?\n|$)/g);
  const first=records.next();
  if (first.done || first.value.index!==0) throw new Error('NFL schedule header unavailable');
  const header=first.value[1],columns=header.split(',');
  if (!['game_id','season','gameday','home_team','away_team','home_score','away_score','total','result'].every(key=>columns.includes(key)) || new Set(columns).size!==columns.length || columns[0]!=='game_id') throw new Error('NFL schedule header invalid');
  const selected=[];
  for (const record of records) {
    if (!record[1].startsWith(season+'_')) continue;
    for (const game of csvRecords(header+'\n'+record[1])) if (+game.season===season) selected.push(game);
  }
  return selected;
}
function selectSeason(body,season) {
  let entries=seasonSelections.get(body);
  if (!entries) {entries=new Map();seasonSelections.set(body,entries);}
  if (!entries.has(season)) entries.set(season,currentSeasonGames(body.text,season));
  return entries.get(season);
}

async function source(url, ttl) {
  if (new URL(url).hostname==='en.wikipedia.org') {
    const body=await wikiSource(url,ttl);
    return {text:JSON.stringify(pageText(body.data)),fetched_ms:body.at,last_modified:null};
  }
  const cached=memory.get(url);
  if (cached && Date.now()-cached.fetched_ms<ttl*1000) return cached;
  if (pending.has(url)) return pending.get(url);
  const task=load(url,ttl);
  pending.set(url,task);
  try {return await task;} finally {pending.delete(url);}
}
async function load(url,ttl) {
  const host=new URL(url).hostname;
  if (!['github.com','en.wikipedia.org'].includes(host)) throw new Error('Unapproved NFL source');
  const cache=globalThis.caches?.default;
  const key=new Request('https://telegraph-sport.margyn.workers.dev/__nfl-source-v1?url='+encodeURIComponent(url));
  if (cache) {
    try {
      const response=await cache.match(key);
      if (response?.ok) {
        const body=await response.json();
        if (Number.isFinite(body.fetched_ms) && Date.now()-body.fetched_ms<ttl*1000) {remember(url,body);return body;}
      }
    } catch { /* Optional cache; fetch real data on cache failure. */ }
  }
  for (let attempt=0;attempt<2;attempt++) {
    let r;
    try {r=await fetch(url,{headers:{'User-Agent':UA,'Accept':'text/csv, application/json'},signal:AbortSignal.timeout(10000)});}
    catch (err) {if (attempt) throw err;await new Promise(r=>setTimeout(r,1000));continue;}
    if (r.ok) {
      const body={text:await r.text(),fetched_ms:Date.now(),last_modified:r.headers.get('last-modified')};
      if (body.text.length>4_000_000) throw new Error('NFL source is too large');
      remember(url,body);
      if (cache) {
        try {await cache.put(key,new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${ttl}`}}));}
        catch { /* No KV fallback; cache writes are optional. */ }
      }
      return body;
    }
    if (!attempt && [429,502,503,504].includes(r.status)) {await new Promise(r=>setTimeout(r,4000));continue;}
    throw new Error(`NFL source HTTP ${r.status}`);
  }
}
function remember(url,body) {
  if (memory.size>=20) memory.delete(memory.keys().next().value);
  memory.set(url,body);
}

export function scheduleGames(text, year, team) {
  // Accept both published nesting orders. A Schedule under Postseason or
  // Preseason must not hide the one under Regular season or supply its rows.
  const headings=[...text.matchAll(/^(={2,4})\s*([^=\n]+?)\s*\1\s*$/gm)];
  const endOf=h=>headings.find(next=>next.index>h.index && next[1].length<=h[1].length)?.index ?? text.length;
  const isSchedule=h=>/^schedule(?: and results)?$/i.test(h[2].trim());
  const isRegular=h=>/^regular season$/i.test(h[2].trim());
  const sections=[];
  for (const root of headings.filter(h=>h[1].length===2 && (isSchedule(h) || isRegular(h)))) {
    const match=isSchedule(root)?isRegular:isSchedule;
    sections.push(...headings.filter(h=>h.index>root.index && h.index<endOf(root) && h[1].length===3 && match(h)));
  }
  if (sections.length!==1) return [];
  const [heading]=sections;
  const section=text.slice(heading.index+heading[0].length,endOf(heading));
  const games=[];let columns=[];
  for (const row of section.split(/\n\|-/)) {
    const headers=row.split('\n').filter(line=>/^!/.test(line));
    if (headers.length && headers.some(line=>/\bOpponent\b/.test(line))) {
      columns=headers.map(line=>norm(cleanWiki(line.slice(line.lastIndexOf('|')>=0?line.lastIndexOf('|')+1:1)))).filter(value=>value!=='week');
      if (!['date','opponent','result'].every(key=>columns.includes(key)) || new Set(columns).size!==columns.length) return [];
    }
    const lines=row.split('\n').filter(line=>/^\|(?![-}])/.test(line)).map(line=>line.replace(/^\|\s*/,''));
    if (!columns.length || lines.length<columns.length) continue;
    const get=key=>lines[columns.indexOf(key)];
    const date=parsedDates(cleanWiki(get('date').replace(/\{\{dow tooltip\|([^{}]+)\}\}/gi,'$1')),year);
    const opponent=cleanWiki(get('opponent'));
    const result=/^([WLT])\s+(\d+)\s*[–−-]\s*(\d+)(?:\s|$)/.exec(cleanWiki(get('result')));
    if (!result||date.invalid||date.dates.length!==1) continue;
    const at=/^at\s+/i.test(opponent);
    const other=opponent.replace(/^at\s+/i,'');
    const own=+result[2], against=+result[3];
    if (result[1] !== (own>against?'W':own<against?'L':'T')) continue;
    const resolvedDate=+date.dates[0].slice(5,7)<7?String(year+1)+date.dates[0].slice(4):date.dates[0];
    games.push({date:resolvedDate,home_team:at?other:team,away_team:at?team:other,
      home_score:at?against:own,away_score:at?own:against,verdict:result[1]});
  }
  return games;
}

function namedTeams(text, teams) {
  const normalized=` ${norm(text)} `;
  const aliases=new Map();
  for (const t of teams) for (const label of [t.team_name,t.team_nick]) {
    const key=norm(label);
    if (!key) continue;
    if (!aliases.has(key)) aliases.set(key,new Set());
    aliases.get(key).add(t.team_abbr);
  }
  const found=new Set();
  for (const [alias,ids] of aliases) if (ids.size===1 && normalized.includes(` ${alias} `)) found.add([...ids][0]);
  // Common words such as "was" and "no" are also team abbreviations. Only
  // accept an abbreviation when the caller actually writes its source casing.
  for (const t of teams) if (new RegExp(`\\b${t.team_abbr}\\b`).test(text)) found.add(t.team_abbr);
  return found;
}

// A dated single-team question can identify one fixture just as a native team
// parameter can. Consume every name word, so a partly resolved two-team ask
// never becomes a single-team lookup. Identities still come from the source.
const QUESTION_WORDS=new Set('what whats was were is are how did do does the a an score scores of for game games result final in on please tell me show give today yesterday tomorrow tonight latest last most recent recorded completed'.split(' '));
const MONTH_NAMES='january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
function questionTeams(text,teams,allowMatchup=false) {
  const cleaned=String(text).replace(/\bwhat['’]s\b/gi,'what is')
    .replace(/\b\d{4}([-/.])\d{1,2}\1\d{1,2}\b/g,' ')
    .replace(new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_NAMES})\\b\\.?(?:,?\\s+\\d{4})?`,'gi'),' ')
    .replace(new RegExp(`\\b(?:${MONTH_NAMES})\\b\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`,'gi'),' ')
    .replace(/\b(?:nfl|national football league|american football)\b/gi,' ');
  let residual=' '+norm(cleaned).split(' ').filter(word=>!QUESTION_WORDS.has(word)).join(' ')+' ';
  if (allowMatchup) residual=residual.replace(/\b(?:vs|versus|against|between|and|at)\b/g,' ').replace(/\s+/g,' ');
  const aliases=new Map();
  for (const team of teams) {
    const labels=[team.team_name,team.team_nick];
    // Preserve the existing case-sensitive abbreviation rule (WAS is not was).
    if (new RegExp(`\\b${team.team_abbr}\\b`).test(cleaned)) labels.push(team.team_abbr);
    for (const label of labels) {
      const alias=norm(label);
      if (!alias) continue;
      if (!aliases.has(alias)) aliases.set(alias,new Set());
      aliases.get(alias).add(team.team_abbr);
    }
  }
  const found=new Set();
  for (const [alias,ids] of [...aliases].sort((a,b)=>b[0].length-a[0].length)) {
    if (!residual.includes(' '+alias+' ')) continue;
    if (ids.size!==1) return null;
    found.add([...ids][0]);residual=residual.split(' '+alias+' ').join(' ');
  }
  if (residual.trim() || found.size>2) return null;
  // Two names must form an explicit matchup, rather than an arbitrary list.
  if (allowMatchup && found.size===2 && !/\b(?:vs\.?|versus|against|between|at)\b|\s@\s/i.test(cleaned)) return null;
  return found;
}
export function singleQuestionTeam(text,teams) {
  const found=questionTeams(text,teams);
  return found?.size===1?[...found][0]:null;
}

// League-only selection uses the source's unique latest kickoff. A same-time
// tie stays ambiguous; source order is never used to invent a unique fixture.
export function latestCompletedGames(games,today,leagueOnly=false) {
  let rows=games.filter(g=>g.gameday<=today && [g.home_score,g.away_score,g.total].every(v=>/^\d+$/.test(v)) && /^-?\d+$/.test(g.result))
    .sort((a,b)=>b.gameday.localeCompare(a.gameday));
  if (!rows.length) return rows;
  rows=rows.filter(g=>g.gameday===rows[0].gameday);
  if (leagueOnly) {
    if (rows.some(g=>!easternKickoff(g.gameday,g.gametime))) return [];
    rows.sort((a,b)=>b.gametime.localeCompare(a.gametime));
    rows=rows.filter(g=>g.gametime===rows[0].gametime);
  }
  return rows;
}

export function easternKickoff(date,time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const desired=date+'T'+time;
  const local=Date.parse(desired+':00Z');
  const format=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const candidates=[4,5].map(offset=>new Date(local+offset*3600_000)).filter(d=>format.format(d).replace(' ','T')===desired);
  return candidates.length===1?candidates[0].toISOString():null;
}

// A fully consumed league and exact date identify a scoreboard. Native side
// fields remain constraints and cannot silently select a different fixture.
export function datedNFLLeagueRequest(text,q=new URLSearchParams()) {
  const dates=parsedDates(text,new Date().getUTCFullYear());
  if(dates.invalid||dates.dates.length!==1||!/\bnfl\b|\bnational football league\b|\bamerican football\b/i.test(text))return false;
  if(/\b(?:today|yesterday|tomorrow|tonight|live|current|currently|now|preseason|playoffs?|season)\b/i.test(text))return false;
  const empty=input=>questionTeams(String(input).replace(/\b(?:results|scoreboard)\b/gi,' '),[])?.size===0;
  if(!empty(text))return false;
  for(const key of ['team','home_team','home','away_team','away']) {
    const value=q.get(key)?.trim();
    if(!value||/^(?:\{.*\}|:?(?:team|home_team|home|away_team|away))$/i.test(value))continue;
    if(key!=='team'||!empty(value)||!/\bnfl\b|\bnational football league\b|\bamerican football\b/i.test(value))return false;
    const supplied=parsedDates(value,+dates.dates[0].slice(0,4));
    if(supplied.invalid||supplied.dates.some(date=>date!==dates.dates[0]))return false;
  }
  return true;
}

async function datedNFLLeagueScore(text,intent,q) {
  if(!datedNFLLeagueRequest(text,q))return null;
  const date=parsedDates(text,new Date().getUTCFullYear()).dates[0];
  const gameSource=await source(GAMES,30),rows=selectDate(gameSource,date);
  if(!rows.length)return refusal(intent,'No NFL fixture was published on this exact gameday; no other date was substituted.','result_not_verified');
  if(rows.length>16||rows.some(g=>!g.game_id)||new Set(rows.map(g=>g.game_id)).size!==rows.length)throw new Error('NFL gameday fixture identities conflict or exceed a full league round');
  const teamSource=await source(TEAMS,3600);
  let teams=parsedTeams.get(teamSource);
  if(!teams){teams=csvRecords(teamSource.text);parsedTeams.set(teamSource,teams);}
  if(!teams.every(t=>t.team_abbr&&t.team_name&&t.team_nick))throw new Error('NFL team source has missing identity fields');
  // Reuse the existing documented revisions batch and individual source cache.
  // A full Sunday scoreboard must not require a dozen sequential cold reads.
  const today=new Date().toISOString().slice(0,10),titles=new Set();
  for(const row of rows) {
    const away=teams.filter(t=>t.team_abbr===row.away_team);
    if(date<=today&&away.length===1&&[row.home_score,row.away_score,row.total].every(v=>/^\d+$/.test(v))&&/^-?\d+$/.test(row.result)
      &&+row.home_score + +row.away_score===+row.total&&+row.home_score - +row.away_score===+row.result)titles.add(`${row.season} ${away[0].team_name} season`);
  }
  if(titles.size)await wikiPages([...titles],300);
  const games=[],unverified=[];
  for(const row of rows.sort((a,b)=>a.gametime.localeCompare(b.gametime)||a.game_id.localeCompare(b.game_id))) {
    const homes=teams.filter(t=>t.team_abbr===row.home_team),aways=teams.filter(t=>t.team_abbr===row.away_team);
    const body=homes.length===1&&aways.length===1?await completedNFLGame(row,homes[0],aways[0],intent,gameSource):refusal(intent,'The published NFL fixture has no unique source team identities.','source_not_verified');
    if(!body.error)games.push(body);
    else unverified.push({date,source_match_id:row.game_id,home_team:homes.length===1?homes[0].team_name:null,away_team:aways.length===1?aways[0].team_name:null,error:body.error,summary:body.summary});
  }
  if(!games.length)return {...refusal(intent,'No completed NFL score on this exact gameday could be independently corroborated; no other date was substituted.','result_not_verified'),date,unverified_games:unverified};
  const summary=`NFL scores on ${date} (published gameday): `+games.map(g=>`${g.home_team} ${g.home_score}-${g.away_score} ${g.away_team} (final)`).join('; ')+'.'+
    (unverified.length?` ${unverified.length} other published fixture(s) have no verified final score; coverage is incomplete.`:' All published fixtures on this date have independently corroborated final scores.');
  return {...games[0],summary,games,unverified_games:unverified,coverage_complete:unverified.length===0,
    source_fixture_count:rows.length,selection:'exact_dated_league_gameday',resolved_request_date:date,
    request_date_basis:'Published NFL gameday; timezone-aware UTC kickoff is reported separately',
    singular_fields_selection:'First verified fixture in ascending source Eastern kickoff then source game ID; singular fields do not identify a uniquely latest game'};
}

// nflreadr schedule dictionary: `week` is scoped to `season` and `game_type`.
// A regular-season week is not a postseason round or a calendar week.
const NON_REGULAR_PHASE=/\b(?:pre[\s-]?season|post[\s-]?season|play[\s-]?offs?|wild[\s-]?card|divisional round|conference championships?)\b/i;
const SEASON_PATTERN=/\b((?:19|20)\d{2})\s+(?:(?:nfl|national football league|american football)\s+)?(?:regular[\s-]+)?season\b/gi;
// Include the adjacent out-of-range words so they reach the same guard as digits.
const WEEK_CARDINALS='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const WRITTEN_WEEK=new RegExp(`\\b(weeks?\\s*#?\\s+)(${WEEK_CARDINALS.join('|')})\\b`,'gi');
export function regularWeek(raw) {
  const text=raw.replace(WRITTEN_WEEK,(_,label,word)=>label+WEEK_CARDINALS.indexOf(word.toLowerCase()));
  const labels=[...text.matchAll(/\bweeks?\s*(?=[#\d+-])/gi)];
  if (!labels.length) return null;
  const pattern=/\bweek\s*#?\s*(\d{1,2})(?![\da-z]|\.\d|\s*(?:[-–/]|to\b)\s*\d)/gi;
  const weeks=[...text.matchAll(pattern)].map(m=>+m[1]);
  if (weeks.length!==labels.length||new Set(weeks).size!==1||weeks[0]<1||weeks[0]>18||
      NON_REGULAR_PHASE.test(text)) return {invalid:true};
  const adjacentYear=/\b((?:19|20)\d{2})(?=\s+(?:(?:nfl|national football league|american football)\s+)?week\s*#?\s*\d)/gi;
  const seasons=[...new Set([...text.matchAll(SEASON_PATTERN),...text.matchAll(adjacentYear)].map(m=>+m[1]))];
  if (seasons.length>1) return {invalid:true};
  return {number:weeks[0],season:seasons[0],fixture:text.replace(adjacentYear,' ').replace(SEASON_PATTERN,' ').replace(pattern,' ').replace(/\bregular[\s-]+season\b/gi,' ')};
}

export async function nflScore(raw, intent, q=new URLSearchParams(), infer=false) {
   const text=String(raw||'');
   const explicit=/\bnfl\b|\bnational football league\b|\bamerican football\b/i.test(text);
   if ((!explicit&&!infer) || /\bsuper bowl\b/i.test(text)) return null;
   if(explicit) {
     const scoreboard=await datedNFLLeagueScore(text,intent,q);
     if(scoreboard)return scoreboard;
   }
   const requestedWeek=regularWeek(text);
   let week=explicit?requestedWeek:null;
   let teamSource,allTeams;
   if (!explicit) {
     // Establish ownership from complete published franchise names. Shared
     // nicknames such as Cardinals cannot establish an unspecified sport.
     teamSource=await source(TEAMS,3600);
     allTeams=parsedTeams.get(teamSource);
     if (!allTeams) {allTeams=csvRecords(teamSource.text);parsedTeams.set(teamSource,allTeams);}
     if (!allTeams.every(t=>t.team_abbr&&t.team_name&&t.team_nick)) throw new Error('NFL team source has missing identity fields');
     // Alternate source codes for one franchise do not make its name ambiguous.
     // Names are temporary identity keys here; date-specific codes are resolved
     // below from the actual schedule, never guessed during sport inference.
     const fullNames=[...new Set(allTeams.map(t=>t.team_name))].map(name=>({team_name:name,team_nick:name,team_abbr:name}));
     const ownershipOf=value=>questionTeams(value.replace(/\b(?:live|in progress|current(?:ly)?|right now)\b/gi,' ')
       .replace(/\b(?:19|20)\d{2}\b(?![-/.])/g,' '),fullNames,true);
     const ownership=ownershipOf(text);
     if (!ownership||ownership.size<1||ownership.size>2) {
       // A valid week clause is not part of either franchise's name. Infer
       // NFL here only when both full names still resolve after consuming it.
       if (!requestedWeek||requestedWeek.invalid||ownershipOf(requestedWeek.fixture)?.size!==2) return null;
       week=requestedWeek;
     }
   }
  const parsed=parsedDates(text,/\b(?:19|20)\d{2}\b/.exec(text)?.[0]);
  if (parsed.invalid) return refusal(intent,'The supplied calendar date is invalid; no NFL game was substituted.','invalid_date');
  // This source has final schedule data, not live period/clock data.
  if (/\blive\b|\bin progress\b|\bcurrent(?:ly)?\b|\bright now\b/i.test(text)) return refusal(intent,'The licensed NFL schedule and season tables do not verify a live clock or current score; no completed historical score was substituted.','live_not_verified');
  const now=new Date(),today=now.toISOString().slice(0,10);
  const relatives=[...new Set(text.toLowerCase().match(/\b(?:today|yesterday|tomorrow|tonight)\b/g)||[])];
  const relativeDates=[...new Set(relatives.map(word=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+(word==='yesterday'?-1:word==='tomorrow'?1:0))).toISOString().slice(0,10)))];
  if (relativeDates.length>1 || relativeDates.length && parsed.dates.length && parsed.dates.some(date=>date!==relativeDates[0])) return refusal(intent,'The supplied NFL calendar-date constraints conflict; no fixture was substituted.','conflicting_date');
  if (!parsed.dates.length && relativeDates.length) parsed.dates.push(relativeDates[0]);
   if (week?.invalid) return refusal(intent,'Supply one numeric regular-season NFL week from 1 to 18.','invalid_week');
   // Corroboration here is restricted to the regular-season schedule. A date
   // and matching teams do not override an explicit incompatible phase.
   if (explicit&&NON_REGULAR_PHASE.test(text)) return refusal(intent,'This verifier does not establish preseason or postseason fixtures. No regular-season result was substituted.','unsupported_phase');
   const weekOnly=!!week&&!parsed.dates.length;
   if (weekOnly) {
     const years=[...new Set([...text.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m=>+m[0]))];
     if (years.length!==1) return refusal(intent,'A week without a game date requires one explicit NFL season year.','ambiguous_game');
     week.season=years[0];
     week.fixture=week.fixture.replace(/\b(?:19|20)\d{2}\b/g,' ');
   }
   const latest=!parsed.dates.length&&!weekOnly;
   if (parsed.dates.length>1) return refusal(intent,'Specify one exact NFL game date.','ambiguous_game');
   // A bare season/year is not a request for the current season's latest game.
   if (latest && /\b(?:19|20)\d{2}\b/.test(text)) return refusal(intent,'Specify one exact NFL game date; a year alone does not identify a fixture.','ambiguous_game');
   let date=parsed.dates[0]||null;
  if (relativeDates.length && [...text.matchAll(/\b((?:19|20)\d{2})\b/g)].some(m=>m[1]!==date.slice(0,4))) return refusal(intent,'The supplied NFL year and relative date conflict; no fixture was substituted.','conflicting_date');
   teamSource ||= await source(TEAMS,3600);
   allTeams ||= parsedTeams.get(teamSource);
  if (!allTeams) {allTeams=csvRecords(teamSource.text);parsedTeams.set(teamSource,allTeams);}
  if (!allTeams.every(t=>t.team_abbr && t.team_name && t.team_nick)) throw new Error('NFL team source has missing identity fields');
   const activeSeason=now.getUTCMonth()>=7?now.getUTCFullYear():now.getUTCFullYear()-1;
   const gameSource=await source(GAMES,30);
   const inWeek=g=>g.game_type==='REG'&&+g.week===week.number&&(week.season===undefined||+g.season===week.season);
   const dateRows=weekOnly?selectSeason(gameSource,week.season).filter(inWeek):latest?selectSeason(gameSource,activeSeason):selectDate(gameSource,date);
  const activeCodes=new Set(dateRows.flatMap(g=>[g.home_team,g.away_team]));
  // The identity catalogue is a current snapshot. Do not rename historical
  // franchises with modern names or treat alternate codes as different teams.
  const teams=allTeams.filter(t=>activeCodes.has(t.team_abbr));
  // The source publishes alternate/historical codes for the same franchise ID.
  // A code actually present on this date disambiguates those source identities.
  const catalog=allTeams.filter(t=>activeCodes.has(t.team_abbr)||!allTeams.some(other=>activeCodes.has(other.team_abbr)&&other.team_id===t.team_id));
  const fixture=week?.fixture??text;
  const named=namedTeams(fixture,catalog);
   // A fully resolved single-team question and exact date must identify exactly
   // one source fixture. Unknown opponents, phases and other words remain errors.
    const singleTeam=named.size===1 && singleQuestionTeam(fixture,catalog)===[...named][0];
    const resolved=latest||week?questionTeams(fixture,catalog,true):null;
    const matchup=latest && named.size===2 && resolved?.size===2 && [...resolved].every(id=>named.has(id));
    const leagueOnly=latest && named.size===0 && questionTeams(text,catalog)?.size===0 && !/\s@\s/.test(text);
   if (latest && !singleTeam && !matchup && !leagueOnly) return refusal(intent,'A latest completed NFL score requires a fully resolved team, matchup or league-only request; unknown names and unsupported constraints were not discarded.','matchup_mismatch');
   if (week && !singleTeam && !(named.size===2&&resolved?.size===2&&[...resolved].every(id=>named.has(id)))) return refusal(intent,'An NFL week request requires one verified team or two explicit opponents.','matchup_mismatch');
   if (named.size!==2 && !singleTeam && !leagueOnly) return refusal(intent,'The exact NFL score requires one fully resolved source-published team or two unambiguous source-published opponents.','matchup_mismatch');
   const at=/\s+(?:at|@)\s+(.+?)(?=\s+in\b|\s+on\b|\s*\(|$)/i.exec(fixture);
   const venue=at?namedTeams(at[1],catalog):null;
   let rows=dateRows.filter(g=>[...named].every(id=>id===g.home_team||id===g.away_team));
   if (latest) {
     // 'Away at Home' identifies a directional matchup. Filter candidates
     // before ranking by date so a newer reverse fixture cannot hide it.
     if (matchup&&venue) {
       if (venue.size!==1||![...venue].every(id=>named.has(id))) return refusal(intent,'Specify one unambiguous designated NFL home team.','home_team_mismatch');
       rows=rows.filter(g=>venue.has(g.home_team));
     }
     rows=latestCompletedGames(rows,today,leagueOnly);
   }
  if (rows.length!==1) return refusal(intent,'The exact named and dated NFL game was not found; no opponent or date was substituted.','result_not_verified');
   const game=rows[0], getTeam=id=>teams.find(t=>t.team_abbr===id);
   if (week&&!inWeek(game)) return refusal(intent,'The supplied NFL week or season disagrees with the exact dated fixture.','week_mismatch');
   // An NFL season can cross into January of the next calendar year.
   if (!week && !latest && [...text.matchAll(SEASON_PATTERN)].some(m=>m[1]!==game.season))
     return refusal(intent,'The supplied NFL season disagrees with the exact dated fixture.','season_mismatch');
   if (latest||weekOnly) date=game.gameday;
  const home=getTeam(game.home_team), away=getTeam(game.away_team);
  if (!home || !away) return refusal(intent,'The requested historical NFL identities lack source-published names.','source_not_verified');
  if (venue&&(venue.size!==1||!venue.has(game.home_team))) return refusal(intent,'The supplied home team disagrees with the source-designated NFL home team.','home_team_mismatch');
  for (const [key,value] of [['home',q.get('home_team')||q.get('home')],['away',q.get('away_team')||q.get('away')],['team',q.get('team')]]) {
    if (!value || /^(?:\{.*\}|:?(?:team|home|away))$/i.test(value)) continue;
    const ids=namedTeams(value,catalog);
     const teamSelector=week&&value.trim()===text.trim()?fixture:value;
     const valid=key==='team'?(leagueOnly ? /\bnfl\b|\bnational football league\b|\bamerican football\b/i.test(value)&&questionTeams(value,catalog)?.size===0 : ids.size>0&&[...ids].every(id=>named.has(id))&&(!singleTeam||singleQuestionTeam(teamSelector,catalog)===[...named][0])):ids.size===1&&ids.has(key==='home'?game.home_team:game.away_team);
    if (!valid) return refusal(intent,'A separately supplied NFL team or designated side conflicts with the source fixture.',key==='team'?'matchup_mismatch':'home_team_mismatch');
  }
   const body=await completedNFLGame(game,home,away,intent,gameSource);
   if(body.error)return body;
   return {...body,
     ...(weekOnly?{selection:'exact_regular_season_week',selection_season:week.season}:
       latest?{selection:leagueOnly?'latest_completed_league_game':matchup?'latest_completed_matchup':'latest_completed_team_game',selection_scope:'Current NFL season; latest unique completed source record',selection_season:activeSeason}:singleTeam?{selection:'exact_dated_team_fixture'}:{}),
     ...(relativeDates.length?{request_date_basis:'UTC calendar date compared with the published NFL gameday',resolved_request_date:date}:{}),
     summary:(latest?'Latest recorded completed result: ':'')+body.summary};
}

// Shared finality and independent-source checks for single and league results.
async function completedNFLGame(game,home,away,intent,gameSource) {
   const date=game.gameday,today=new Date().toISOString().slice(0,10);
   if (date>today) return refusal(intent,'The requested NFL fixture is in the future; no completed score was supplied.','not_final');
  if (![game.home_score,game.away_score,game.total].every(v=>/^\d+$/.test(v)) || !/^-?\d+$/.test(game.result)) return refusal(intent,'The NFL schedule has no completed score; no scheduled zero was invented.','not_final');
  const hs=+game.home_score,as=+game.away_score;
  if (hs+as!==+game.total || hs-as!==+game.result) return refusal(intent,'The NFL score, total and margin fields disagree.','source_conflict');
  const title=`${game.season} ${away.team_name} season`;
  const wikiURL='https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'});
  const wikiSource=await source(wikiURL,300), wiki=JSON.parse(wikiSource.text);
  const wikitext=wiki.parse?.wikitext?.['*'];
  if (!wikitext || wiki.parse.title!==title) return refusal(intent,'The independent NFL season result table could not be verified.','source_not_verified');
  const corroborators=scheduleGames(wikitext,+game.season,away.team_name).filter(g=>g.date===date && g.home_team===home.team_name && g.away_team===away.team_name);
  if (corroborators.length!==1 || corroborators[0].home_score!==hs || corroborators[0].away_score!==as) return refusal(intent,'The final NFL points, date and designated sides lack independent agreement; no result was substituted.','source_conflict');
  const wikiPage=`https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(' ','_'))}#Schedule`;
  const sources=[{name:'nflverse',url:GAMES,license:'CC BY 4.0',license_url:'https://creativecommons.org/licenses/by/4.0/'},
    {name:'nflverse team identities',url:TEAMS,license:'CC BY 4.0',license_url:'https://creativecommons.org/licenses/by/4.0/'},
    {name:'English Wikipedia',url:wikiPage,license:'CC BY-SA 4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',revision:wiki.parse.revid}];
  const winner=hs===as?null:hs>as?home.team_name:away.team_name;
   return {intent,league:'NFL',league_name:'NFL',home_team:home.team_name,away_team:away.team_name,
    home_score:hs,away_score:as,score_unit:'points',date,week:+game.week,season:+game.season,source_match_id:game.game_id,
    state:'post',status:'Final',final:true,finished:true,in_play:false,live:false,winner,draw:hs===as,supported:true,
    source:'nflverse',source_url:GAMES,sources,confidence:0.93,cross_source_status:'agree',
    start_time:easternKickoff(date,game.gametime),kickoff:easternKickoff(date,game.gametime),local_start_time:game.gametime||null,start_time_zone:'America/New_York',
    source_fetched_at:new Date(gameSource.fetched_ms).toISOString(),source_last_modified:gameSource.last_modified,
    completion_basis:'Schedule scores, total and margin agree with an independent season table recording a completed W/L/T result.',
      summary:`${home.team_name} ${hs}-${as} ${away.team_name} in the NFL on ${date} (final).${winner?` Winner: ${winner}.`:' Draw.'}`,
    attribution:sources.map(s=>`${s.name}: ${s.url}; ${s.license} (${s.license_url})${s.revision?`; revision ${s.revision}`:''}. Scores and fields extracted by SportWire.`).join(' '),
    as_of:new Date().toISOString()};
}
