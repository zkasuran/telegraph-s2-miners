// FINANCIAL_DATA_GENERAL: price, market cap, volume, all-time high and similar figures for a crypto asset, from CoinGecko.
import { getJson, cached, readInput, ok, abstain, fmtNum } from "./util.mjs";

async function cgPage(p) { return getJson(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}&sparkline=false`, { timeout: 10000, retries: 1 }); }

// CoinPaprika as the second source, shaped like the CoinGecko rows.
async function paprika() {
  const d = await getJson("https://api.coinpaprika.com/v1/tickers?quotes=USD", { timeout: 12000, retries: 1 });
  return d.slice(0, 600).map((t) => { const q = t.quotes.USD; return { id: t.id, symbol: String(t.symbol).toLowerCase(), name: t.name, current_price: q.price, market_cap: q.market_cap, total_volume: q.volume_24h, ath: q.ath_price, ath_date: q.ath_date, atl: null, high_24h: null, low_24h: null, price_change_percentage_24h: q.percent_change_24h, circulating_supply: t.circulating_supply ?? null, total_supply: t.total_supply, max_supply: t.max_supply, market_cap_rank: t.rank, fully_diluted_valuation: null, last_updated: t.last_updated, _source: "CoinPaprika" }; });
}

async function markets(wantPage2 = false) {
  const p1 = await cached("cg-p1", 5 * 60e3, async () => { try { return await cgPage(1); } catch (e) { return paprika(); } });
  if (!wantPage2 || p1[0]?._source === "CoinPaprika") return p1;
  const p2 = await cached("cg-p2", 10 * 60e3, async () => { try { return await cgPage(2); } catch { return []; } });
  return [...p1, ...p2];
}

const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]s\b/g, "").replace(/[^a-z0-9 .]+/g, " ").replace(/\.+(?=\s|$)/g, "").replace(/\s+/g, " ").trim();
const ALIAS = { "ether": "ethereum", "eth": "ethereum", "btc": "bitcoin", "xbt": "bitcoin", "doge": "dogecoin", "bnb": "binancecoin", "binance coin": "binancecoin", "wrapped bitcoin": "wrapped-bitcoin", "wbtc": "wrapped-bitcoin", "matic": "matic-network", "polygon": "matic-network", "avax": "avalanche-2", "avalanche": "avalanche-2", "ripple": "ripple", "xrp": "ripple", "dai": "dai", "tether": "tether", "usdt": "tether", "usdc": "usd-coin", "usd coin": "usd-coin" };

export function findAsset(text, rows, hint) {
  const t = " " + norm((hint ? hint + " " : "") + text) + " ";
  let best = null;
  const consider = (key, row, bonus = 0) => { if (key && t.includes(" " + key + " ")) { const score = key.length + bonus; if (!best || score > best.score) best = { row, score }; } };
  for (const r of rows) { consider(norm(r.name), r, 1); consider(norm(r.id).replace(/-/g, " "), r, 0); if (r.symbol.length >= 3) consider(norm(r.symbol), r, -1); }
  for (const [k, id] of Object.entries(ALIAS)) { const r = rows.find((x) => x.id === id); if (r) consider(norm(k), r, 2); }
  if (!best) { for (const r of rows) if (r.symbol.length < 3) { const re = new RegExp(`(^|[ (])${r.symbol}([) ]|$)`, "i"); if (re.test(text) && /\b(price|token|coin|ticker)\b/i.test(text)) return r; } }
  return best ? best.row : null;
}

const fmtPrice = (v) => (Math.abs(v) >= 1 ? fmtNum(v, 2) : v === 0 ? "0" : Number(v).toFixed(6).replace(/0+$/, "").replace(/\.$/, ".0"));
const fmtBig = (v) => fmtNum(v, 2);

export async function handle(url) {
  const { question, params } = readInput(url.searchParams);
  const text = question || [params.asset, params.metric].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No asset was named.", "no_input");
  let rows, c;
  try { rows = await markets(); c = findAsset(question, rows, params.asset); if (!c) { rows = await markets(true); c = findAsset(question, rows, params.asset); } }
  catch (e) { return abstain("The market data sources did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  if (!c) return abstain("The question names no crypto asset in the CoinGecko top 500 by market cap.", "unknown_asset");
  const q = (question + " " + (params.metric || "")).toLowerCase();
  const name = c.name;
  const parts = [];
  const add = (label, text) => parts.push({ label, text });
  const wants = {
    ath: /all[- ]time high|\bath\b|record high/.test(q), atl: /all[- ]time low|\batl\b|record low/.test(q),
    vol: /volume|traded|trading/.test(q), cap: /market cap|capitali[sz]ation|mcap/.test(q) && !/fully diluted/.test(q), fdv: /fully diluted|\bfdv\b/.test(q),
    high24: /24\s*h(?:our)?s?\s*high|high (?:in|over|of) the (?:last )?24|today'?s high/.test(q), low24: /24\s*h(?:our)?s?\s*low|low (?:in|over|of) the (?:last )?24|today'?s low/.test(q),
    chg: /change|moved|up or down|performance|% in|percent/.test(q), circ: /circulating/.test(q), total: /total supply/.test(q), max: /max(?:imum)? supply/.test(q), rank: /\brank\b|ranking/.test(q),
    price: /price|worth|cost|quote|trading at|live/.test(q),
  };
  const none = !Object.values(wants).some(Boolean);
  if (wants.ath) add("ath", `The all-time high of ${name} is $${fmtPrice(c.ath)} USD${c.ath_date ? ` (set on ${c.ath_date.slice(0, 10)})` : ""}.`);
  if (wants.atl) add("atl", `The all-time low of ${name} is $${fmtPrice(c.atl)} USD${c.atl_date ? ` (set on ${c.atl_date.slice(0, 10)})` : ""}.`);
  if (wants.vol) add("vol", `The 24h trading volume of ${name} is $${fmtBig(c.total_volume)} USD.`);
  if (wants.cap) add("cap", `The market capitalization of ${name} is $${fmtBig(c.market_cap)} USD.`);
  if (wants.fdv) add("fdv", `The fully diluted valuation of ${name} is $${fmtBig(c.fully_diluted_valuation ?? 0)} USD.`);
  if (wants.high24) add("high24", `The 24h high of ${name} is $${fmtPrice(c.high_24h)} USD.`);
  if (wants.low24) add("low24", `The 24h low of ${name} is $${fmtPrice(c.low_24h)} USD.`);
  if (wants.circ) add("circ", `The circulating supply of ${name} is ${fmtNum(c.circulating_supply, 0)} ${c.symbol.toUpperCase()}.`);
  if (wants.total) add("total", `The total supply of ${name} is ${fmtNum(c.total_supply ?? 0, 0)} ${c.symbol.toUpperCase()}.`);
  if (wants.max) add("max", c.max_supply ? `The maximum supply of ${name} is ${fmtNum(c.max_supply, 0)} ${c.symbol.toUpperCase()}.` : `${name} has no maximum supply.`);
  if (wants.rank) add("rank", `${name} ranks number ${c.market_cap_rank} by market capitalization.`);
  if (wants.chg && !wants.price) add("chg", `${name} changed ${fmtNum(c.price_change_percentage_24h ?? 0, 2)}% over the last 24 hours.`);
  if (wants.price || none) add("price", `The price of ${name} is $${fmtPrice(c.current_price)} USD.`);
  const answer = parts.map((p) => p.text).join(" ");
  const all = `${name} (${c.symbol.toUpperCase()}): price $${fmtPrice(c.current_price)}, market cap $${fmtBig(c.market_cap)}, 24h volume $${fmtBig(c.total_volume)}, 24h change ${fmtNum(c.price_change_percentage_24h ?? 0, 2)}%, all-time high $${fmtPrice(c.ath)}, rank ${c.market_cap_rank}. Source: ${c._source || "CoinGecko"}, updated ${c.last_updated}.`;
  return ok({
    answer, summary: `${answer} ${all}`, confidence: 0.92, asset: name, symbol: c.symbol.toUpperCase(), coin_id: c.id,
    price_usd: c.current_price, market_cap_usd: c.market_cap, volume_24h_usd: c.total_volume, all_time_high_usd: c.ath, all_time_low_usd: c.atl, high_24h_usd: c.high_24h, low_24h_usd: c.low_24h,
    metrics: all, as_of: c.last_updated || new Date().toISOString(), source: c._source || "CoinGecko",
  });
}
