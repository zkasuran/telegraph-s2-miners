// GAME_RESULT and EVENT_OUTCOME_RESOLUTION: final scores from the ESPN scoreboards, other outcomes from Wikipedia text read by the model.
import { getJson, cached } from "../util.mjs";
import { makeRoute, S, N, B, L, E, findDates, today } from "../engine.mjs";
import { wikiExtracts, addDays } from "./net.mjs";

const LEAGUES_CORE = ["football/nfl", "basketball/nba", "baseball/mlb", "hockey/nhl", "soccer/eng.1", "soccer/esp.1", "soccer/ger.1", "soccer/ita.1", "soccer/fra.1", "soccer/usa.1", "soccer/uefa.champions"];
const LEAGUES_MORE = ["basketball/wnba", "soccer/uefa.europa", "soccer/uefa.europa.conf", "soccer/eng.2", "soccer/eng.fa", "soccer/eng.league_cup", "soccer/esp.copa_del_rey", "soccer/ger.2", "soccer/ger.dfb_pokal", "soccer/ita.coppa_italia", "soccer/fra.coupe_de_france", "soccer/ned.1", "soccer/por.1", "soccer/sco.1", "soccer/mex.1", "soccer/bra.1", "soccer/arg.1", "soccer/tur.1", "soccer/fifa.world", "soccer/uefa.nations", "soccer/conmebol.libertadores", "soccer/concacaf.champions", "football/college-football", "basketball/mens-college-basketball", "basketball/womens-college-basketball", "hockey/mens-college-hockey"];

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

async function board(league, iso) {
  const ymd = iso.replaceAll("-", "");
  const extra = /college/.test(league) ? (league.includes("football") ? "&groups=80" : "&groups=50") + "&limit=400" : "";
  try { return await cached(`espn:${league}:${ymd}`, 600e3, () => getJson(`https://site.api.espn.com/apis/site/v2/sports/${league}/scoreboard?dates=${ymd}${extra}`, { timeout: 9000, retries: 1 })); } catch { return null; }
}

function matchEvent(d, nt) {
  const out = [];
  for (const ev of d?.events || []) {
    const comp = ev.competitions?.[0];
    const cs = comp?.competitors || [];
    if (cs.length !== 2) continue;
    const hit = (c) => [c.team?.displayName, c.team?.shortDisplayName, c.team?.name, c.team?.location].some((n) => { const x = norm(n); return x.length >= 4 && (` ${nt} `).includes(` ${x} `); });
    if (hit(cs[0]) && hit(cs[1])) out.push({ ev, comp });
  }
  return out;
}

export async function findGame(text, date) {
  const nt = norm(text);
  const steps = [[LEAGUES_CORE, [date]], [LEAGUES_CORE, [addDays(date, -1), addDays(date, 1)]], [LEAGUES_MORE, [date, addDays(date, -1)]]];
  for (const [set, days] of steps) {
    const jobs = days.flatMap((day) => set.map((lg) => board(lg, day).then((d) => ({ lg, d }))));
    const boards = await Promise.all(jobs);
    for (const { lg, d } of boards) {
      const m = matchEvent(d, nt);
      if (m.length) {
        const { ev, comp } = m[0];
        const home = comp.competitors.find((c) => c.homeAway === "home") || comp.competitors[0], away = comp.competitors.find((c) => c.homeAway === "away") || comp.competitors[1];
        const st = ev.status?.type || {};
        return { league: lg, name: ev.name, date: (ev.date || "").slice(0, 10), venue: comp.venue?.fullName, completed: !!st.completed, status: st.detail || st.description, home: { name: home.team.displayName, score: Number(home.score) }, away: { name: away.team.displayName, score: Number(away.score) }, notes: (comp.notes || []).map((n) => n.headline).join("; ") };
      }
    }
  }
  return null;
}

function gameSentence(g, asked) {
  const w = g.home.score === g.away.score ? null : g.home.score > g.away.score ? g.home : g.away;
  const l = w ? (w === g.home ? g.away : g.home) : null;
  const gap = g.date ? Math.abs(Date.parse(g.date) - Date.parse(asked)) / 86400e3 : 0;
  const when = g.date && g.date !== asked ? (gap <= 1 ? `${asked} (${g.date} in UTC)` : `${g.date} (the scoreboard date nearest to the requested ${asked})`) : asked;
  if (!g.completed) return { w, text: `${g.away.name} at ${g.home.name} on ${when} is ${g.status || "not final"}: ${g.away.name} ${g.away.score}, ${g.home.name} ${g.home.score}.` };
  if (!w) return { w, text: `${g.away.name} and ${g.home.name} drew ${g.home.score}-${g.away.score} on ${when} (${g.status || "Final"}).` };
  return { w, text: `${w.name} won ${w.score}-${l.score} over ${l.name} on ${when} (${g.status || "Final"}), a margin of ${w.score - l.score}. ${g.away.name} was the away team (${g.away.score}) and ${g.home.name} the home team (${g.home.score})${g.venue ? ` at ${g.venue}` : ""}.` };
}

export const game = makeRoute({
  intent: "GAME_RESULT",
  params: ["game"],
  persona: "a sports statistician who reports final scores from official league records",
  noLlmFields: true,
  fields: [S("winner"), S("home_team"), S("away_team"), N("home_score"), N("away_score"), S("date")],
  async run(input) {
    const date = findDates(input.text)[0];
    if (!date) return { facts: ["The request gives no game date."] };
    const g = await findGame(input.text, date);
    if (!g) return { facts: [`No game between the two named teams was found on the ESPN scoreboards (NFL, NBA, MLB, NHL, major soccer leagues and cups) around ${date}.`], found: false };
    const s = gameSentence(g, date);
    return { direct: true, reason: `${s.text} Source: ESPN scoreboard (${g.league}).`, fields: { winner: s.w ? s.w.name : g.completed ? "draw" : "not final", home_team: g.home.name, away_team: g.away.name, home_score: g.home.score, away_score: g.away.score, date: Math.abs(Date.parse(g.date || date) - Date.parse(date)) <= 86400e3 ? date : g.date }, sources: [`https://site.api.espn.com/apis/site/v2/sports/${g.league}/scoreboard`], confidence: 0.96 };
  },
});


// ---------------- crypto "Up or Down" windows (prediction-market style) ----------------
// "Ethereum Up or Down - February 28, 9:30AM-9:45AM ET": the market resolves Up when the close of the window is at or above its open.
// The open is the first one-minute candle's open and the close is the last one-minute candle's close (Coinbase Exchange).
const CRYPTO_PRODUCT = { bitcoin: "BTC-USD", btc: "BTC-USD", ethereum: "ETH-USD", eth: "ETH-USD", solana: "SOL-USD", sol: "SOL-USD", xrp: "XRP-USD", dogecoin: "DOGE-USD", doge: "DOGE-USD", cardano: "ADA-USD", avalanche: "AVAX-USD", chainlink: "LINK-USD", litecoin: "LTC-USD", polkadot: "DOT-USD" };
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function easternToUtc(y, mo, d, h, mi) {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  for (const off of [5, 4]) {
    const t = new Date(Date.UTC(y, mo - 1, d, h + off, mi));
    const parts = fmt.formatToParts(t);
    if (Number(parts.find((x) => x.type === "hour").value) === h % 24 && Number(parts.find((x) => x.type === "minute").value) === mi) return t;
  }
  return new Date(Date.UTC(y, mo - 1, d, h + 5, mi));
}
export async function cryptoUpDown(text) {
  const m = /\b(bitcoin|ethereum|solana|xrp|dogecoin|cardano|avalanche|chainlink|litecoin|polkadot|btc|eth|sol|doge)\b[^.\n]*?\bup or down\b\s*[-\u2013\u2014:]?\s*(?:on\s+)?(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?\s*,?\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\s*(?:(?:[-\u2013\u2014]|to)\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?)?\s*(?:ET|EST|EDT)\b/i.exec(text);
  if (!m) return null;
  const prod = CRYPTO_PRODUCT[m[1].toLowerCase()];
  const mo = MONTH_NAMES.indexOf(m[2].toLowerCase()) + 1, d = Number(m[3]);
  const h24 = (h, ap) => (Number(h) % 12) + (/p/i.test(ap) ? 12 : 0);
  const now = new Date();
  let y = m[4] ? Number(m[4]) : now.getUTCFullYear();
  const at = (yy) => [easternToUtc(yy, mo, d, h24(m[5], m[7]), Number(m[6] || 0)), m[8] ? easternToUtc(yy, mo, d, h24(m[8], m[10]), Number(m[9] || 0)) : null];
  let [start, end] = at(y);
  if (!m[4] && start > now) { y -= 1; [start, end] = at(y); }
  if (!end) end = new Date(start.getTime() + 3600e3);
  if (end <= start) end = new Date(end.getTime() + 86400e3);
  if (end > now) return null; // the window has not closed yet
  const url = `https://api.exchange.coinbase.com/products/${prod}/candles?granularity=60&start=${start.toISOString()}&end=${new Date(end.getTime() - 60e3).toISOString()}`;
  const rows = await getJson(url, { timeout: 9000, retries: 1 }).catch(() => null);
  if (!Array.isArray(rows) || !rows.length) return null;
  rows.sort((a, b) => a[0] - b[0]);
  const first = rows[0], last = rows[rows.length - 1];
  if (first[0] * 1000 !== start.getTime() || last[0] * 1000 !== end.getTime() - 60e3) return null;
  const open = Number(first[3]), close = Number(last[4]);
  const up = close >= open, pct = ((close - open) / open) * 100;
  const iso = (t) => t.toISOString().replace(".000Z", "Z");
  const money = (v) => `$${v.toFixed(v < 10 ? 4 : 2)}`;
  const reason = `${up ? "Up" : "Down"}. ${prod} from ${iso(start)} to ${iso(end)}: opened at ${money(open)} and closed at ${money(close)}, so it went ${up ? "up" : "down"} (${pct >= 0 ? "+" : ""}${pct.toFixed(3)}%) (source: Coinbase Exchange one-minute candles). The market resolves ${up ? "Up because the end price is at or above the start price" : "Down because the end price is below the start price"}.`;
  return { direct: true, reason, fields: { event: String(text).slice(0, 200), outcome: up ? "yes" : "no", resolved_yes: up, winner: up ? "Up" : "Down", resolved_at: iso(end) }, sources: [url], confidence: 0.96, extra: { product: prod, window_start: iso(start), window_end: iso(end), open, close, change_pct: Number(pct.toFixed(3)) } };
}

export const event = makeRoute({
  intent: "EVENT_OUTCOME_RESOLUTION",
  params: ["event"],
  persona: "a prediction-market resolver who settles questions from the final, verifiable public record",
  guide: `Resolve the proposition exactly as the resolution criteria in the request state it. "outcome" is "yes" when the event happened or the condition holds, "no" when it did not and "unresolved" only when it has not concluded as of today. The first sentence says Yes or No with the decisive fact (final score, winner, date) or starts with "Unresolved:" when the outcome is unresolved. Facts after your training data come only from FACTS. FACTS may include pages about something else: ignore those silently. When neither FACTS nor your own sure knowledge establish the outcome, answer "unresolved" and name the record that is missing instead of guessing. "winner" is the winning team or person when the event has one, otherwise an empty string. "resolved_at" is the date the outcome was settled.`,
  fields: [S("event", "the proposition being resolved"), E("outcome", ["yes", "no", "unresolved"]), B("resolved_yes", "true when the outcome is yes"), S("winner"), S("resolved_at"), L("sources", "names or URLs of the sources")],
  defaults: { event: (i) => i.text.slice(0, 200) },
  async run(input) {
    const up = await cryptoUpDown(input.text).catch(() => null);
    if (up) return up;
    const facts = []; const sources = [];
    const date = findDates(input.text)[0];
    if (date) {
      const g = await findGame(input.text, date).catch(() => null);
      if (g) { const s = gameSentence(g, date); facts.push(`Official final record: ${s.text}`); sources.push(`ESPN scoreboard (${g.league})`); }
    }
    if (!facts.length) {
      const q = input.text.replace(/Resolution criteria[\s\S]*$/i, "").replace(/^(?:for a prediction-market replay, )?(?:resolve the proposition below\.?\s*)?(?:will|does|did|is|has|are|do)\s+/i, "").replace(/[?]+/g, "").slice(0, 160);
      const ws = await wikiExtracts(q, { n: 3, chars: 1500 }).catch(() => []);
      for (const w of ws) { facts.push(`Wikipedia "${w.title}": ${w.extract.replace(/\s+/g, " ").slice(0, 1100)}`); sources.push(w.url); }
    }
    return { facts, sources };
  },
  finish(out, { j }) {
    if (out.outcome && out.resolved_yes === undefined) out.resolved_yes = out.outcome === "yes";
    if (out.resolved_yes !== undefined && !out.outcome) out.outcome = out.resolved_yes ? "yes" : "no";
    if (out.outcome === "yes") out.resolved_yes = true; else if (out.outcome === "no") out.resolved_yes = false;
  },
});
