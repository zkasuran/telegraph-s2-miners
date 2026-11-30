var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// team-hints.json
var team_hints_default = {
  en: [
    "AFC Bournemouth",
    "Arsenal FC",
    "Aston Villa",
    "Aston Villa FC",
    "Brentford FC",
    "Brighton & Hove Albion FC",
    "Burnley FC",
    "Chelsea FC",
    "Coventry City FC",
    "Crystal Palace",
    "Crystal Palace FC",
    "Everton FC",
    "Fulham FC",
    "Hull City AFC",
    "Ipswich Town FC",
    "Leeds United FC",
    "Leicester City",
    "Liverpool FC",
    "Luton Town FC",
    "Manchester City",
    "Manchester City FC",
    "Manchester United",
    "Manchester United FC",
    "Newcastle United",
    "Newcastle United FC",
    "Norwich City",
    "Nottingham Forest FC",
    "Sheffield United FC",
    "Southampton FC",
    "Stoke City",
    "Sunderland AFC",
    "Swansea City",
    "Tottenham Hotspur",
    "Tottenham Hotspur FC",
    "Watford FC",
    "West Bromwich Albion",
    "West Ham United",
    "West Ham United FC",
    "Wolverhampton Wanderers FC"
  ],
  de: [
    "1. FC Heidenheim 1846",
    "1. FC K\xF6ln",
    "1. FC Union Berlin",
    "1. FSV Mainz 05",
    "Bayer 04 Leverkusen",
    "Borussia Dortmund",
    "Borussia M\xF6nchengladbach",
    "Eintracht Frankfurt",
    "FC Augsburg",
    "FC Bayern M\xFCnchen",
    "RB Leipzig",
    "SC Freiburg",
    "SV Darmstadt 98",
    "SV Werder Bremen",
    "TSG 1899 Hoffenheim",
    "VfB Stuttgart",
    "VfL Bochum 1848",
    "VfL Wolfsburg"
  ],
  es: [
    "Athletic Club",
    "CA Osasuna",
    "Club Atl\xE9tico de Madrid",
    "C\xE1diz CF",
    "Deportivo Alav\xE9s",
    "FC Barcelona",
    "Getafe CF",
    "Girona FC",
    "Granada CF",
    "RC Celta de Vigo",
    "RCD Mallorca",
    "Rayo Vallecano de Madrid",
    "Real Betis Balompi\xE9",
    "Real Madrid CF",
    "Real Sociedad de F\xFAtbol",
    "Sevilla FC",
    "UD Almer\xEDa",
    "UD Las Palmas",
    "Valencia CF",
    "Villarreal CF"
  ],
  it: [
    "AC Milan",
    "AC Monza",
    "ACF Fiorentina",
    "AS Roma",
    "Atalanta BC",
    "Bologna FC 1909",
    "Cagliari Calcio",
    "Empoli FC",
    "FC Internazionale Milano",
    "Frosinone Calcio",
    "Genoa CFC",
    "Hellas Verona FC",
    "Juventus FC",
    "SS Lazio",
    "SSC Napoli",
    "Torino FC",
    "US Lecce",
    "US Salernitana 1919",
    "US Sassuolo Calcio",
    "Udinese Calcio"
  ],
  fr: [
    "AS Monaco FC",
    "Clermont Foot 63",
    "FC Lorient",
    "FC Metz",
    "FC Nantes",
    "Le Havre AC",
    "Lille OSC",
    "Montpellier HSC",
    "OGC Nice",
    "Olympique Lyonnais",
    "Olympique de Marseille",
    "Paris Saint-Germain FC",
    "RC Strasbourg Alsace",
    "Racing Club de Lens",
    "Stade Brestois 29",
    "Stade Rennais FC 1901",
    "Stade de Reims",
    "Toulouse FC"
  ]
};

// worker.mjs
var ROOT = "https://raw.githubusercontent.com/openfootball/football.json/master";
var TTL = 1800;
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var leagues = {
  en: { name: "English Premier League", pattern: /\b(?:epl|premier league|english premier league)\b/ },
  de: { name: "Bundesliga", pattern: /\b(?:bundesliga|german league)\b/ },
  es: { name: "LaLiga", pattern: /\b(?:laliga|la liga|primera division|spanish league)\b/ },
  it: { name: "Serie A", pattern: /\b(?:serie a|italian league)\b/ },
  fr: { name: "Ligue 1", pattern: /\b(?:ligue 1|french league)\b/ }
};
var aliases = {
  "Bayer 04 Leverkusen": ["Bayer Leverkusen"],
  "FC Bayern M\xFCnchen": ["Bayern Munich"],
  "FC Internazionale Milano": ["Internazionale"],
  "Olympique de Marseille": ["Marseille"],
  "Paris Saint-Germain FC": ["Paris Saint-Germain", "PSG"],
  "Real Sociedad de F\xFAtbol": ["Real Sociedad"],
  "Club Atl\xE9tico de Madrid": ["Atl\xE9tico Madrid"],
  "Wolverhampton Wanderers FC": ["Wolverhampton Wanderers"]
};
var LookupError = class extends Error {
  static {
    __name(this, "LookupError");
  }
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*"
    }
  });
}
__name(json, "json");
function normalize(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
__name(normalize, "normalize");
function variants(name) {
  const n = normalize(name);
  return [.../* @__PURE__ */ new Set([
    n,
    n.replace(/^(?:fc|afc|cf) /, "").replace(/ (?:fc|afc|cf)$/, ""),
    ...(aliases[name] || []).map(normalize)
  ])].filter((v) => v.length >= 3);
}
__name(variants, "variants");
function mentionedTeams(game, names) {
  const text = ` ${normalize(game)} `;
  const spans = [];
  for (const name of names) {
    for (const alias of variants(name)) {
      const needle = ` ${alias} `;
      let start = text.indexOf(needle);
      while (start >= 0) {
        spans.push({ name, start: start + 1, end: start + needle.length - 1 });
        start = text.indexOf(needle, start + 1);
      }
    }
  }
  return [...new Set(spans.filter((s) => !spans.some((o) => o.name !== s.name && o.start <= s.start && o.end >= s.end && o.end - o.start > s.end - s.start)).map((s) => s.name))];
}
__name(mentionedTeams, "mentionedTeams");
function readDate(game) {
  const dates = /* @__PURE__ */ new Set();
  for (const m of game.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) dates.add(`${m[1]}-${m[2]}-${m[3]}`);
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const monthPattern = months.map((m) => `${m}|${m.slice(0, 3)}`).join("|");
  const text = game.toLowerCase();
  const add = /* @__PURE__ */ __name((year, month, day) => {
    const number = months.findIndex((m) => m.startsWith(month)) + 1;
    dates.add(`${year}-${String(number).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }, "add");
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})\\.?\\s*,?\\s*(20\\d{2})\\b`, "g"))) add(m[3], m[2], m[1]);
  for (const m of text.matchAll(new RegExp(`\\b(${monthPattern})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s*,?\\s*(20\\d{2})\\b`, "g"))) add(m[3], m[1], m[2]);
  if (dates.size !== 1) throw new LookupError(422, "EXACT_DATE_REQUIRED", "Supply exactly one game date as YYYY-MM-DD or an English month date.");
  const date = [...dates][0];
  const parsed = /* @__PURE__ */ new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date)
    throw new LookupError(422, "INVALID_DATE", "The supplied date is not a calendar date.");
  if (date >= (/* @__PURE__ */ new Date()).toISOString().slice(0, 10))
    throw new LookupError(422, "HISTORICAL_ONLY", "Only games dated before today are supported; live or future results are not inferred.");
  return date;
}
__name(readDate, "readDate");
function readLeague(game) {
  const text = normalize(game);
  if (/\b(?:nba|nfl|nhl|mlb|basketball|baseball|tennis|championship|champions league|cup|2 bundesliga|bundesliga 2|women|womens)\b/.test(text))
    throw new LookupError(422, "UNSUPPORTED_COMPETITION", "Supported competitions are the men's Premier League, Bundesliga, LaLiga, Serie A and Ligue 1.");
  const explicit = Object.entries(leagues).filter(([, v]) => v.pattern.test(text)).map(([key]) => key);
  if (explicit.length === 1) return explicit[0];
  if (explicit.length > 1) throw new LookupError(422, "AMBIGUOUS_LEAGUE", "Supply one competition, not multiple leagues.");
  const inferred = Object.entries(team_hints_default).filter(([, names]) => new Set(mentionedTeams(game, names).map((n) => normalize(n).replace(/^(?:fc|afc|cf) /, "").replace(/ (?:fc|afc|cf)$/, ""))).size === 2).map(([key]) => key);
  if (inferred.length === 1) return inferred[0];
  throw new LookupError(422, "LEAGUE_REQUIRED", "Name the competition and both teams; this fixture's league could not be inferred unambiguously.");
}
__name(readLeague, "readLeague");
function seasonsFor(date) {
  const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7));
  const years = month === 7 ? [year - 1, year] : [month >= 8 ? year : year - 1];
  return years.filter((y) => y >= 2010).map((y) => `${y}-${String(y + 1).slice(-2)}`);
}
__name(seasonsFor, "seasonsFor");
function validateDataset(data, season) {
  const year = Number(season.slice(0, 4));
  const lower = `${year}-08-01`, upper = `${year + 1}-07-31`;
  const seen = /* @__PURE__ */ new Set();
  for (const match of data.matches) {
    const date = match.date;
    const parsed = /* @__PURE__ */ new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date < lower || date > upper || typeof match.team1 !== "string" || typeof match.team2 !== "string" || match.team1 === match.team2) {
      throw new LookupError(503, "DATASET_UNTRUSTED", "The source dataset contains inconsistent season dates or teams; no result returned.");
    }
    const key = `${date}|${match.team1}|${match.team2}`;
    if (seen.has(key)) throw new LookupError(503, "DATASET_UNTRUSTED", "The source dataset contains duplicate fixtures; no result returned.");
    seen.add(key);
  }
}
__name(validateDataset, "validateDataset");
function remember(url, record) {
  memory.delete(url);
  memory.set(url, record);
  while (memory.size > 12) memory.delete(memory.keys().next().value);
}
__name(remember, "remember");
async function dataset(url, ctx) {
  const hit = memory.get(url);
  if (hit && Date.now() - Date.parse(hit.as_of) < TTL * 1e3) return hit;
  if (pending.has(url)) return pending.get(url);
  const promise = (async () => {
    const cache = globalThis.caches?.default;
    if (cache) {
      const cached = await cache.match(url);
      if (cached) {
        const record2 = await cached.json();
        if (Date.now() - Date.parse(record2.as_of) < TTL * 1e3) {
          remember(url, record2);
          return record2;
        }
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5e3);
    let response, data;
    try {
      response = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "zkasuran-Telegraph-S2-OpenFixture/1.0 (CC0 historical game lookup)", "Accept": "application/json" }
      });
      if (response.status === 404) return null;
      if (!response.ok) throw new LookupError(503, "SOURCE_UNAVAILABLE", `OpenFootball returned HTTP ${response.status}; no result substituted.`);
      const text = await response.text();
      if (text.length > 2e6) throw new Error("Dataset exceeds size bound");
      data = JSON.parse(text);
      if (!Array.isArray(data.matches) || typeof data.name !== "string") throw new Error("Unexpected dataset schema");
      validateDataset(data, url.match(/\/(\d{4}-\d{2})\//)[1]);
    } catch (error) {
      if (error instanceof LookupError) throw error;
      throw new LookupError(503, "SOURCE_UNAVAILABLE", "Could not read the OpenFootball dataset within five seconds; no result substituted.");
    } finally {
      clearTimeout(timer);
    }
    const record = {
      data,
      as_of: (/* @__PURE__ */ new Date()).toISOString(),
      source: url,
      source_last_modified: response.headers.get("last-modified")
    };
    remember(url, record);
    if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(url, new Response(JSON.stringify(record), {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${TTL}` }
    })).catch(() => {
    }));
    return record;
  })();
  pending.set(url, promise);
  try {
    return await promise;
  } finally {
    pending.delete(url);
  }
}
__name(dataset, "dataset");
function selectMatch(data, game, date) {
  const names = [...new Set(data.matches.flatMap((m) => [m.team1, m.team2]).filter((n) => typeof n === "string"))];
  const teams = mentionedTeams(game, names);
  if (teams.length !== 2) throw new LookupError(422, "TWO_TEAMS_REQUIRED", "Name exactly both teams using full names or recognized aliases; no opponent is guessed.");
  const matches = data.matches.filter((m) => m.date === date && teams.includes(m.team1) && teams.includes(m.team2) && m.team1 !== m.team2);
  if (matches.length > 1) throw new LookupError(409, "AMBIGUOUS_FIXTURE", "More than one matching fixture exists; no result selected.");
  const match = matches[0];
  if (!match) return null;
  const score = match.score?.ft;
  if (!Array.isArray(score) || score.length !== 2 || !score.every((s) => Number.isInteger(s) && s >= 0 && s <= 1e3))
    throw new LookupError(404, "FINAL_NOT_RECORDED", "This fixture has no recorded full-time score in OpenFootball.");
  if (match.score?.p || match.score?.et) throw new LookupError(422, "UNSUPPORTED_DECIDER", "Penalty or extra-time result semantics are not supported by this league-result miner.");
  return match;
}
__name(selectMatch, "selectMatch");
function capabilities() {
  return {
    ok: true,
    miner: "zk-openfixture",
    intent: "GAME_RESULT_GENERAL",
    description: "Exact dated completed football league results from CC0 OpenFootball records.",
    leagues: Object.values(leagues).map((v) => v.name),
    source: ROOT,
    source_license: "CC0-1.0",
    required: ["game"],
    example: "Arsenal vs Manchester United, Premier League, 2023-09-03",
    answered_at: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(capabilities, "capabilities");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET") return json({ error: "METHOD_NOT_ALLOWED", summary: "Use GET." }, 405);
    if (!["/", "/health", "/result"].includes(url.pathname)) return json({ error: "NOT_FOUND", summary: "Use /result?game=..." }, 404);
    const game = url.searchParams.get("game");
    if (url.pathname !== "/result" || !game || /^\{game\}$|^:game$|^<game>$/.test(game)) return json(capabilities());
    try {
      if (new TextEncoder().encode(game).length > 256) throw new LookupError(422, "GAME_TOO_LONG", "game must be at most 256 UTF-8 bytes.");
      const date = readDate(game), league = readLeague(game), seasons = seasonsFor(date);
      if (!seasons.length) throw new LookupError(404, "SEASON_UNAVAILABLE", "OpenFootball season records begin in 2010; no result substituted.");
      const found = [];
      for (const season2 of seasons) {
        const record2 = await dataset(`${ROOT}/${season2}/${league}.1.json`, ctx);
        if (!record2) continue;
        let match2;
        try {
          match2 = selectMatch(record2.data, game, date);
        } catch (error) {
          if (seasons.length > 1 && error.code === "TWO_TEAMS_REQUIRED") continue;
          throw error;
        }
        if (match2) found.push({ record: record2, match: match2, season: season2 });
      }
      if (found.length > 1) throw new LookupError(409, "AMBIGUOUS_FIXTURE", "Adjacent seasons contain multiple matching fixtures.");
      if (!found.length) throw new LookupError(404, "RESULT_UNAVAILABLE", "No recorded final for both teams on that exact date in OpenFootball; no latest game substituted.");
      const { record, match, season } = found[0];
      const [home_score, away_score] = match.score.ft;
      const winner = home_score === away_score ? "draw" : home_score > away_score ? match.team1 : match.team2;
      const summary = winner === "draw" ? `${match.team1} and ${match.team2} drew ${home_score}-${away_score} in ${leagues[league].name} on ${date} (full time).` : `${winner} won: ${match.team1} (home) ${home_score}-${away_score} ${match.team2} (away), ${leagues[league].name}, ${date} (full time).`;
      return json({
        status: "ok",
        found: true,
        winner,
        home_team: match.team1,
        away_team: match.team2,
        home_score,
        away_score,
        date,
        final: true,
        summary,
        league: leagues[league].name,
        season,
        source: record.source,
        source_license: "CC0-1.0",
        dataset: record.data.name,
        as_of: record.as_of,
        answered_at: (/* @__PURE__ */ new Date()).toISOString(),
        ...record.source_last_modified ? { source_last_modified: record.source_last_modified } : {}
      });
    } catch (error) {
      const needsInput = error instanceof LookupError && error.status === 422;
      return json({
        status: needsInput ? "needs_input" : "unavailable",
        found: false,
        final: false,
        winner: null,
        home_team: null,
        away_team: null,
        home_score: null,
        away_score: null,
        date: null,
        error: error.code || "INTERNAL_ERROR",
        summary: error instanceof LookupError ? error.message : "The lookup could not complete; no result substituted.",
        source: ROOT,
        source_license: "CC0-1.0",
        as_of: null,
        answered_at: (/* @__PURE__ */ new Date()).toISOString()
      }, needsInput ? 200 : error.status || 500);
    }
  }
};
export {
  worker_default as default,
  mentionedTeams,
  normalize,
  readDate,
  readLeague,
  seasonsFor,
  selectMatch,
  validateDataset
};
//# sourceMappingURL=worker.js.map
