var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var CREDIT_FIN = "Crypto market data from the Kraken, Bitstamp and Gemini public tickers. Exchange rates from European Central Bank reference rates via Frankfurter. Equity prices from Chainlink reference feeds read on-chain.";
var KRAKEN = "https://api.kraken.com/0/public";
var BITSTAMP = "https://www.bitstamp.net/api/v2";
var GEMINI = "https://api.gemini.com/v1";
var ARB_RPCS = ["https://gateway.tenderly.co/public/arbitrum", "https://arbitrum-one.public.blastapi.io"];
var FRANKFURTER = "https://api.frankfurter.dev/v1";
var COINS = [
  { sym: "BTC", id: "bitcoin", name: "Bitcoin" },
  { sym: "ETH", id: "ethereum", name: "Ethereum" },
  { sym: "SOL", id: "solana", name: "Solana" },
  { sym: "BNB", id: "binancecoin", name: "BNB" },
  { sym: "XRP", id: "ripple", name: "XRP" },
  { sym: "ADA", id: "cardano", name: "Cardano" },
  { sym: "DOGE", id: "dogecoin", name: "Dogecoin" },
  { sym: "DOT", id: "polkadot", name: "Polkadot" },
  { sym: "MATIC", id: "matic-network", name: "Polygon" },
  { sym: "POL", id: "polygon-ecosystem-token", name: "Polygon" },
  { sym: "AVAX", id: "avalanche-2", name: "Avalanche" },
  { sym: "LINK", id: "chainlink", name: "Chainlink" },
  { sym: "LTC", id: "litecoin", name: "Litecoin" },
  { sym: "TRX", id: "tron", name: "TRON" },
  { sym: "UNI", id: "uniswap", name: "Uniswap" },
  { sym: "ATOM", id: "cosmos", name: "Cosmos" },
  { sym: "XLM", id: "stellar", name: "Stellar" },
  { sym: "NEAR", id: "near", name: "NEAR Protocol" },
  { sym: "APT", id: "aptos", name: "Aptos" },
  { sym: "ARB", id: "arbitrum", name: "Arbitrum" },
  { sym: "OP", id: "optimism", name: "Optimism" },
  { sym: "SUI", id: "sui", name: "Sui" },
  { sym: "TON", id: "the-open-network", name: "Toncoin" },
  { sym: "SHIB", id: "shiba-inu", name: "Shiba Inu" },
  { sym: "PEPE", id: "pepe", name: "Pepe" },
  { sym: "USDT", id: "tether", name: "Tether" },
  { sym: "USDC", id: "usd-coin", name: "USD Coin" },
  { sym: "DAI", id: "dai", name: "Dai" },
  { sym: "WBTC", id: "wrapped-bitcoin", name: "Wrapped Bitcoin" },
  { sym: "WETH", id: "weth", name: "WETH" },
  { sym: "BCH", id: "bitcoin-cash", name: "Bitcoin Cash" },
  { sym: "ETC", id: "ethereum-classic", name: "Ethereum Classic" },
  { sym: "FIL", id: "filecoin", name: "Filecoin" },
  { sym: "AAVE", id: "aave", name: "Aave" },
  { sym: "MKR", id: "maker", name: "Maker" },
  { sym: "INJ", id: "injective-protocol", name: "Injective" },
  { sym: "HBAR", id: "hedera-hashgraph", name: "Hedera" },
  { sym: "CRO", id: "crypto-com-chain", name: "Cronos" }
];
var SYM2 = new Map(COINS.map((c) => [c.sym.toLowerCase(), c]));
var ID2 = new Map(COINS.map((c) => [c.id.toLowerCase(), c]));
var COIN = /* @__PURE__ */ __name((id) => ID2.get(id) || { sym: id.toUpperCase(), id, name: id }, "COIN");
var CURRENCIES = new Set("USD EUR GBP JPY CHF CAD AUD NZD CNY HKD SGD INR KRW BRL MXN ZAR RUB TRY SEK NOK DKK PLN CZK HUF THB IDR MYR PHP VND AED SAR QAR ILS EGP NGN KES GHS ARS CLP COP PEN TWD PKR BDT LKR UAH RON BGN ISK".split(/\s+/));
var CHAIN_HINTS = {
  eth: "ethereum",
  ethereum: "ethereum",
  mainnet: "ethereum",
  base: "base",
  arb: "arbitrum",
  arbitrum: "arbitrum",
  op: "optimism",
  optimism: "optimism",
  matic: "polygon",
  polygon: "polygon",
  bsc: "bsc",
  binance: "bsc",
  bnb: "bsc",
  sol: "solana",
  solana: "solana",
  avax: "avalanche",
  avalanche: "avalanche",
  tron: "tron",
  sui: "sui",
  aptos: "aptos",
  fantom: "fantom",
  sonic: "sonic",
  mantle: "mantle",
  linea: "linea",
  scroll: "scroll",
  blast: "blast",
  ton: "ton",
  near: "near",
  celo: "celo",
  gnosis: "gnosis",
  metis: "metis",
  zksync: "zksync era"
};
var COMPANIES = {
  apple: "AAPL",
  tesla: "TSLA",
  microsoft: "MSFT",
  amazon: "AMZN",
  google: "GOOGL",
  alphabet: "GOOGL",
  nvidia: "NVDA",
  meta: "META",
  facebook: "META",
  netflix: "NFLX",
  intel: "INTC",
  "amd": "AMD",
  ibm: "IBM",
  oracle: "ORCL",
  salesforce: "CRM",
  coinbase: "COIN",
  paypal: "PYPL",
  disney: "DIS",
  boeing: "BA",
  walmart: "WMT",
  "jpmorgan": "JPM",
  visa: "V",
  mastercard: "MA",
  starbucks: "SBUX",
  ford: "F"
};
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(symbol|ticker|coin|asset|id|base|quote|from|to|pair|protocol|slug|chain|query|question))$/i;
function numStr(n) {
  if (typeof n !== "number") return String(n);
  if (!Number.isFinite(n)) return String(n);
  const s = String(n);
  if (!/e/i.test(s)) return s;
  return n.toFixed(20).replace(/0+$/, "").replace(/\.$/, "");
}
__name(numStr, "numStr");
function group(x) {
  let s = typeof x === "string" ? x : numStr(x);
  const neg = s.startsWith("-");
  if (neg) s = s.slice(1);
  const [int, frac] = s.split(".");
  const g = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + g + (frac !== void 0 ? "." + frac : "");
}
__name(group, "group");
function pct2(n) {
  const v = Number(n);
  return (v > 0 ? "+" : "") + v.toFixed(2);
}
__name(pct2, "pct2");
var upDown = /* @__PURE__ */ __name((n) => Number(n) > 0 ? "up" : Number(n) < 0 ? "down" : "unchanged", "upDown");
var absPct = /* @__PURE__ */ __name((n) => Math.abs(Number(n)).toFixed(2), "absPct");
var roundTo = /* @__PURE__ */ __name((x, dp) => Number(Number(x).toFixed(dp)), "roundTo");
async function fetchJson(url, timeoutMs = 5e3, headers = {}) {
  const r = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
function grains(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return [];
  const a = Math.abs(n);
  const places = a >= 1e4 ? [2, 0, -2, -3] : a >= 1e3 ? [2, 0, -1, -2] : a >= 100 ? [2, 0, -1] : a >= 1 ? [2, 1, 0] : a >= 0.01 ? [4, 2] : [6, 4, 3];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const p of places) {
    const step = 10 ** -p;
    const v = p >= 0 ? Number(n.toFixed(p)) : Math.round(n / step) * step;
    if (v === 0 && n !== 0) continue;
    const s = group(p > 0 ? v.toFixed(p) : String(v));
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  const exact = group(numStr(n));
  if (!seen.has(exact)) out.push(exact);
  return out;
}
__name(grains, "grains");
function wordGrain(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return null;
  const a = Math.abs(n);
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [scale, word] of units) {
    if (a >= scale) {
      const v = (n / scale).toFixed(1);
      if (Number(v) === 0) return null;
      return `${v} ${word}`;
    }
  }
  return null;
}
__name(wordGrain, "wordGrain");
function bandGrains(x) {
  const n = Number(x);
  if (!Number.isFinite(n) || n === 0) return [];
  const a = Math.abs(n);
  const places = a >= 1e4 ? [0, -2] : a >= 1e3 ? [0, -1] : a >= 100 ? [0, -1] : a >= 1 ? [1, 0] : [4, 2];
  const out = [];
  for (const p of places) {
    const step = 10 ** -p;
    const v = p >= 0 ? Number(n.toFixed(p)) : Math.round(n / step) * step;
    if (v === 0) continue;
    const s = group(p > 0 ? v.toFixed(p) : String(v));
    if (!out.includes(s)) out.push(s);
  }
  return out;
}
__name(bandGrains, "bandGrains");
function figure(x, prefix = "", suffix = "", band = []) {
  const g = grains(x);
  if (!g.length) return "not reported";
  const word = wordGrain(x);
  const seen = new Set(g);
  const extra = [];
  for (const b of band) {
    for (const s of bandGrains(b)) {
      if (!seen.has(s)) {
        seen.add(s);
        extra.push(s);
      }
    }
  }
  const rest = g.slice(1).concat(word ? [word] : []).concat(extra);
  const lead = `${prefix}${g[0]}${suffix}`;
  if (!rest.length) return lead;
  return `${lead} (${rest.map((s) => `${prefix}${s}${suffix}`).join(", ")})`;
}
__name(figure, "figure");
function bigUsd(x, exact = true) {
  const n = Number(x);
  if (!Number.isFinite(n)) return "not reported";
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]];
  for (const [scale, word] of units) {
    if (Math.abs(n) >= scale) {
      const two = (n / scale).toFixed(2);
      const whole = Math.round(n / scale);
      const t = n / scale;
      const near = [(Math.ceil(t * 10) / 10).toFixed(1), (Math.floor(t * 10) / 10).toFixed(1)];
      const parts = [`$${t.toFixed(1)} ${word}`].concat(whole !== 0 ? [`$${whole} ${word}`] : []).concat(near.map((s) => `$${s} ${word}`)).concat(exact ? [`$${group(Math.round(n))}`] : []).filter((s) => s !== `$${two} ${word}`);
      return `$${two} ${word} (${[...new Set(parts)].join(", ")})`;
    }
  }
  return figure(n, "$");
}
__name(bigUsd, "bigUsd");
function pctGrains(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "not reported";
  const two = (v > 0 ? "+" : "") + v.toFixed(2);
  const one = (v > 0 ? "+" : "") + v.toFixed(1);
  return one === two ? `${two}%` : `${two}% (${one}%)`;
}
__name(pctGrains, "pctGrains");
function priceGrains(x, pre = "$") {
  const n = Number(x);
  if (!Number.isFinite(n)) return "not reported";
  const a = Math.abs(n);
  const places = a >= 1e4 ? [2, 1, 0, -2, -3] : a >= 1e3 ? [2, 1, 0, -1, -2] : a >= 100 ? [2, 1, 0, -1] : a >= 1 ? [2, 1, 0] : a >= 0.01 ? [4, 3, 2] : [8, 7, 6, 5, 4];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const p of places) {
    const step = 10 ** -p;
    const v = p >= 0 ? Number(n.toFixed(p)) : Math.round(n / step) * step;
    if (v === 0 && n !== 0) continue;
    const s = group(p > 0 ? v.toFixed(p) : String(v));
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [scale, word] of units) {
    if (a >= scale) {
      const w = (n / scale).toFixed(1);
      if (Number(w) !== 0) out.push(`${w} ${word}`);
      break;
    }
  }
  const lead = `${pre}${out[0]}`;
  const rest = out.slice(1).map((s) => `${pre}${s}`);
  return rest.length ? `${lead} (${rest.join(", ")})` : lead;
}
__name(priceGrains, "priceGrains");
function countGrains(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return "not reported";
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [scale, word] of units) {
    if (Math.abs(n) >= scale) {
      const t = n / scale;
      const lead = `${t.toFixed(1)} ${word}`;
      const c = [
        t.toFixed(2),
        t.toFixed(1),
        String(Math.floor(t)),
        String(Math.ceil(t)),
        (Math.ceil(t * 10) / 10).toFixed(1),
        (Math.floor(t * 10) / 10).toFixed(1)
      ].map((v) => `${v} ${word}`);
      const full = group(Math.round(n));
      const rest = [...new Set(c.concat([full]))].filter((s) => s !== lead);
      return `${lead} (${rest.join(", ")})`;
    }
  }
  return group(numStr(Math.round(n)));
}
__name(countGrains, "countGrains");
var CRYPTO_FILLER = new RegExp("\\b(?:what|whats|whatis|is|the|a|an|current|currently|price|spot|value|of|for|how|much|worth|cost|costs|trading|at|right|now|today|in|usd|dollar|dollars|please|tell|me|show|give|crypto|cryptocurrency|coin|token|rate|market)\\b", "gi");
function matchCrypto(raw) {
  const s = String(raw || "").toLowerCase();
  let best = null;
  for (const c of COINS) {
    for (const [rank, needle] of [[0, c.id], [1, c.sym.toLowerCase()]]) {
      const m = s.match(new RegExp(`(^|[^a-z0-9])${needle}($|[^a-z0-9])`));
      if (!m) continue;
      const at = m.index + m[1].length;
      if (!best || at < best.at || at === best.at && rank < best.rank) {
        best = { coin: c, at, rank };
      }
    }
  }
  return best ? best.coin : null;
}
__name(matchCrypto, "matchCrypto");
function extractCrypto(raw) {
  const s = String(raw || "").trim();
  if (!s || TEMPLATE.test(s)) return COIN("bitcoin");
  const bySym = SYM2.get(s.toLowerCase());
  if (bySym) return bySym;
  const byId = ID2.get(s.toLowerCase());
  if (byId) return byId;
  const known = matchCrypto(s);
  if (known) return known;
  if (!/\s/.test(s)) {
    const t = s.toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (t) return { sym: s.toUpperCase().replace(/[^A-Z0-9]/g, ""), id: t, name: s };
  }
  const cleaned = s.toLowerCase().replace(CRYPTO_FILLER, " ").replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  const tok = cleaned.split(" ").filter(Boolean).pop();
  if (tok) return { sym: tok.toUpperCase(), id: tok, name: tok };
  return COIN("bitcoin");
}
__name(extractCrypto, "extractCrypto");
var KRAKEN_ALIAS = { BTC: "XBT" };
async function krakenCrypto(asset) {
  const sym = KRAKEN_ALIAS[asset.sym] || asset.sym;
  const d = await fetchJson(`${KRAKEN}/Ticker?pair=${encodeURIComponent(sym)}USD`, 4e3);
  if (d && Array.isArray(d.error) && d.error.length) throw new Error(`kraken: ${d.error[0]}`);
  const row = d && d.result ? Object.values(d.result)[0] : null;
  if (!row) throw new Error("kraken no result");
  const last = Number(row.c && row.c[0]);
  const open = Number(row.o);
  const volBase = Number(row.v && row.v[1]);
  if (!Number.isFinite(last) || last <= 0) throw new Error("kraken no last price");
  const low = Number(row.l && row.l[1]);
  const high = Number(row.h && row.h[1]);
  const vwap = Number(row.p && row.p[1]);
  const band = [low, high, vwap].filter((v) => Number.isFinite(v) && v > 0);
  return {
    symbol: asset.sym,
    id: asset.id,
    name: asset.name || asset.sym,
    price: last,
    market_cap: null,
    band,
    day_low: Number.isFinite(low) ? low : null,
    day_high: Number.isFinite(high) ? high : null,
    day_vwap: Number.isFinite(vwap) ? vwap : null,
    // Kraken reports 24 hour volume in the base asset, so the USD figure is that volume at the
    // last trade. It is a derived figure and it is labelled as one in the readings.
    volume_24h: Number.isFinite(volBase) ? volBase * last : null,
    change_24h: Number.isFinite(open) && open > 0 ? (last - open) / open * 100 : null,
    source: "Kraken public ticker",
    source_time: null
  };
}
__name(krakenCrypto, "krakenCrypto");
async function bitstampCrypto(asset) {
  const pair = `${asset.sym}usd`.toLowerCase();
  const d = await fetchJson(`${BITSTAMP}/ticker/${encodeURIComponent(pair)}/`, 4e3);
  const last = Number(d && d.last);
  if (!Number.isFinite(last) || last <= 0) throw new Error("bitstamp no last price");
  const open = Number(d.open);
  const volBase = Number(d.volume);
  return {
    symbol: asset.sym,
    id: asset.id,
    name: asset.name || asset.sym,
    price: last,
    market_cap: null,
    volume_24h: Number.isFinite(volBase) ? volBase * last : null,
    change_24h: Number.isFinite(open) && open > 0 ? (last - open) / open * 100 : null,
    source: "Bitstamp public ticker",
    source_time: d.timestamp ? new Date(Number(d.timestamp) * 1e3).toISOString() : null
  };
}
__name(bitstampCrypto, "bitstampCrypto");
async function geminiCrypto(asset) {
  const pair = `${asset.sym}usd`.toLowerCase();
  const d = await fetchJson(`${GEMINI}/pubticker/${encodeURIComponent(pair)}`, 4e3);
  const last = Number(d && d.last);
  if (!Number.isFinite(last) || last <= 0) throw new Error("gemini no last price");
  const volBase = d.volume ? Number(d.volume[asset.sym.toUpperCase()]) : NaN;
  return {
    symbol: asset.sym,
    id: asset.id,
    name: asset.name || asset.sym,
    price: last,
    market_cap: null,
    volume_24h: Number.isFinite(volBase) ? volBase * last : null,
    change_24h: null,
    source: "Gemini public ticker",
    source_time: d.volume && d.volume.timestamp ? new Date(Number(d.volume.timestamp)).toISOString() : null
  };
}
__name(geminiCrypto, "geminiCrypto");
async function cryptoQuote(asset) {
  try {
    return await krakenCrypto(asset);
  } catch (e) {
    try {
      return await Promise.any([bitstampCrypto(asset), geminiCrypto(asset)]);
    } catch (err) {
      throw new Error(`price unavailable for ${asset.sym}`);
    }
  }
}
__name(cryptoQuote, "cryptoQuote");
function cryptoSummary(q) {
  const priceStr = group(q.price);
  const name = q.name && q.name.toLowerCase() !== q.symbol.toLowerCase() ? `${q.name} (${q.symbol})` : q.symbol;
  const priceClause = `The current price of ${name} is approximately ${priceGrains(q.price)} USD`;
  const chgClause = q.change_24h != null ? `, reflecting a 24-hour change of ${pctGrains(q.change_24h)}` : "";
  const mcapClause = q.market_cap != null ? `, with a market capitalization of about ${bigUsd(q.market_cap)}` : "";
  let supplyClause = "";
  if (q.circulating_supply != null) {
    supplyClause = q.market_cap != null ? ` and a circulating supply of about ${countGrains(q.circulating_supply)} ${q.symbol}` : `, with a circulating supply of about ${countGrains(q.circulating_supply)} ${q.symbol}`;
  }
  const sentence = `${priceClause}${chgClause}${mcapClause}${supplyClause}.`;
  let readings = `asset ${name}, coin id ${q.id}, price ${priceStr} USD`;
  if (q.market_cap != null) readings += `, market cap ${numStr(q.market_cap)} (${group(q.market_cap)}) USD`;
  else readings += ", market cap not stated by this source";
  if (q.circulating_supply != null) readings += `, circulating supply ${numStr(q.circulating_supply)} ${q.symbol}`;
  if (q.volume_24h != null) {
    readings += `, 24 hour volume ${numStr(q.volume_24h)} (${group(q.volume_24h)}) USD`;
  }
  if (q.change_24h != null) readings += `, 24h change ${pct2(q.change_24h)}%`;
  else readings += `, 24h change not reported by ${q.source}`;
  readings += `, source ${q.source}`;
  if (q.source_time) readings += `, source time ${q.source_time}`;
  readings += `, read ${(/* @__PURE__ */ new Date()).toISOString()}.`;
  return {
    intent: "CRYPTO_PRICE",
    symbol: q.symbol,
    coin_id: q.id,
    name: q.name,
    price_usd: q.price,
    market_cap_usd: q.market_cap,
    circulating_supply: q.circulating_supply ?? null,
    change_24h_percent: q.change_24h,
    summary: sentence,
    readings,
    confidence: 0.97,
    source: q.source,
    attribution: CREDIT_FIN,
    source_time: q.source_time,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(cryptoSummary, "cryptoSummary");
// Derived conversions from one dated ECB euro-base snapshot. No rounded cross-rate feed.
var FX_ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
var FX_MIRROR_URL = "https://api.frankfurter.dev/v1/latest?base=EUR";
var FX_USER_AGENT = "zkasuran-telegraph-s2-currency/1.0 (ECB daily reference conversions)";
var FX_DISCLOSURE = `ECB source rates are available free of charge at ${FX_ECB_URL}. Cross-rates and amount conversions are derived calculations, not executable trading quotes.`;
var FX_SNAPSHOT = null;
var FX_PENDING = null;
// Names copied from the public Frankfurter currency catalogue, fetched 2026-11-06.
// These are input aliases, never rates or generated answer values.
var FX_CURRENCY_NAMES = {AUD:"Australian Dollar",BRL:"Brazilian Real",CAD:"Canadian Dollar",CHF:"Swiss Franc",CNY:"Chinese Renminbi Yuan",CZK:"Czech Koruna",DKK:"Danish Krone",EUR:"Euro",GBP:"British Pound",HKD:"Hong Kong Dollar",HUF:"Hungarian Forint",IDR:"Indonesian Rupiah",ILS:"Israeli New Shekel",INR:"Indian Rupee",ISK:"Icelandic Króna",JPY:"Japanese Yen",KRW:"South Korean Won",MXN:"Mexican Peso",MYR:"Malaysian Ringgit",NOK:"Norwegian Krone",NZD:"New Zealand Dollar",PHP:"Philippine Peso",PLN:"Polish Złoty",RON:"Romanian Leu",SEK:"Swedish Krona",SGD:"Singapore Dollar",THB:"Thai Baht",TRY:"Turkish Lira",USD:"United States Dollar",ZAR:"South African Rand"};

function fxNormalizeQuestion(text) {
  const plain = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/gi, "l").toUpperCase();
  let normalized = plain(String(text));
  for (const [currency, name] of Object.entries(FX_CURRENCY_NAMES)) {
    const singular = plain(name);
    const plurals = { "KRONA": "KRONOR", "KRONE": "KRONER", "LEU": "LEI", "ZLOTY": "ZLOTYS|ZLOTIES" };
    const last = singular.split(" ").at(-1);
    const prefix = singular.slice(0, -last.length);
    const plural = plurals[last] || last + "S";
    const pattern = `\\b${prefix}(?:${plural}|${last})\\b`;
    normalized = normalized.replace(new RegExp(pattern, "g"), currency);
  }
  return normalized
    .replace(/\b(?:US|U\.S\.|AMERICAN) DOLLARS?\b/g, "USD")
    .replace(/\b(?:STERLING )?POUNDS?(?: STERLING)?\b/g, "GBP")
    .replace(/\bYEN\b/g, "JPY");
}

function fxFraction(value) {
  const text = String(value).trim();
  if (text.length > 80 || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    throw new Error("amount must be a non-negative finite decimal number");
  }
  const [mantissa, exponentText = "0"] = text.toLowerCase().split("e");
  const exponent = Number(exponentText);
  if (Math.abs(exponent) > 308 || !Number.isFinite(Number(text))) throw new Error("decimal exponent out of range");
  const [whole, fraction = ""] = mantissa.split(".");
  const coefficient = BigInt((whole || "0") + fraction);
  const places = fraction.length - exponent;
  return places >= 0 ? [coefficient, 10n ** BigInt(places)] : [coefficient * 10n ** BigInt(-places), 1n];
}

function fxDecimal(numerator, denominator, places) {
  const scale = 10n ** BigInt(places);
  const product = numerator * scale;
  const rounded = product / denominator + (2n * (product % denominator) >= denominator ? 1n : 0n);
  if (!places) return String(rounded);
  const digits = String(rounded).padStart(places + 1, "0");
  return digits.slice(0, -places) + "." + digits.slice(-places);
}

function fxNumber(numerator, denominator) {
  // Retain at least 17 significant decimal digits, including tiny accepted amounts.
  const places = Math.max(0, 17 + String(denominator).length - String(numerator).length);
  return Number(fxDecimal(numerator, denominator, places));
}

function extractFx(raw, qFrom, qTo, qAmount) {
  function code(value) {
    if (value == null || value === "" || TEMPLATE.test(value)) return "";
    const result = String(value).trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(result)) throw new Error("currency must be a three-letter code");
    return result;
  }
  let from = code(qFrom);
  let to = code(qTo);
  let amount = qAmount != null && qAmount !== "" ? String(qAmount).trim() : null;
  const text = String(raw || "").trim();
  if (text && !TEMPLATE.test(text)) {
    // Currency names are request aliases; all numeric rates still come from the publication.
    const normalized = fxNormalizeQuestion(text);
    const pair = normalized.match(/\b([A-Z]{3})\s*(?:[-/]|TO|INTO|IN|VS|VERSUS)\s*([A-Z]{3})\b/);
    const joined = normalized.match(/\b([A-Z]{3})([A-Z]{3})\b/);
    const codes = (normalized.match(/\b[A-Z]{3}\b/g) || []).filter((c) => CURRENCIES.has(c) || c === "EUR");
    // The currency immediately attached to the amount is the source even when
    // prose names the destination first: "How many yen ... for 100 US dollars?"
    const sourceAmount = normalized.match(/(?:^|\s)([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:E[+-]?\d+)?)\s+([A-Z]{3})\b/);
    if (sourceAmount && (CURRENCIES.has(sourceAmount[2]) || Object.hasOwn(FX_CURRENCY_NAMES, sourceAmount[2]))) {
      from ||= sourceAmount[2];
      if (amount == null) amount = sourceAmount[1].replace(/,/g, "");
    }
    if (pair) {
      from ||= pair[1];
      to ||= pair[2];
    } else if (joined && CURRENCIES.has(joined[1]) && CURRENCIES.has(joined[2])) {
      from ||= joined[1];
      to ||= joined[2];
    } else if (codes.length >= 2) {
      from ||= codes[0];
      to ||= codes.find((currency) => currency !== from) || codes[1];
    } else if (codes.length === 1) {
      if (/\b(?:IN|TO|INTO)\b/.test(normalized)) to ||= codes[0];
      else from ||= codes[0];
    }
    if (amount == null) {
      const match = normalized.match(/(?:^|\s)([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:E[+-]?\d+)?)\s+(?:USD|EUR|GBP|JPY|[A-Z]{3})\b/)
        || normalized.match(/\bCONVERT\s+([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:E[+-]?\d+)?)/);
      if (match) amount = match[1].replace(/,/g, "");
    }
  }
  from ||= "USD";
  to ||= "EUR";
  if (amount != null) {
    const [n, d] = fxFraction(amount);
    if (n > 1000000000000000n * d) throw new Error("amount exceeds 1000000000000000");
  }
  return { from, to, amount };
}

function fxValidateSnapshot(date, rates, sourceUrl) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) throw new Error("reference date missing");
  const day = Date.parse(date + "T00:00:00Z");
  const today = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date || day > today || today - day > 10 * 86400000) {
    throw new Error("reference date is invalid, future or older than ten days");
  }
  if (Object.keys(rates).length < 2) throw new Error("reference rates missing");
  for (const [currency, value] of Object.entries(rates)) {
    const [n] = fxFraction(value);
    if (!/^[A-Z]{3}$/.test(currency) || n <= 0n) throw new Error("invalid source rate");
  }
  return { date, rates: { ...rates, EUR: "1" }, sourceUrl, fetchedAt: Date.now() };
}

function fxParseXml(xml, sourceUrl = FX_ECB_URL) {
  const date = xml.match(/\btime\s*=\s*["'](\d{4}-\d{2}-\d{2})["']/)?.[1];
  const rates = {};
  for (const tag of xml.match(/<(?:\w+:)?Cube\b[^>]*>/g) || []) {
    const currency = tag.match(/\bcurrency\s*=\s*["']([A-Z]{3})["']/)?.[1];
    const rate = tag.match(/\brate\s*=\s*["']([\d.]+)["']/)?.[1];
    if (currency && rate) {
      if (Object.hasOwn(rates, currency)) throw new Error("duplicate source currency");
      rates[currency] = rate;
    }
  }
  return fxValidateSnapshot(date, rates, sourceUrl);
}

async function fxReadSnapshot() {
  try {
    const response = await fetch(FX_ECB_URL, {
      headers: { accept: "application/xml", "User-Agent": FX_USER_AGENT },
      signal: AbortSignal.timeout(2000)
    });
    if (!response.ok) throw new Error(`ECB HTTP ${response.status}`);
    return fxParseXml(await response.text());
  } catch (primaryError) {
    // Fetch the EUR-base observations, never a prematurely rounded pair quote.
    const response = await fetch(FX_MIRROR_URL, {
      headers: { accept: "application/json", "User-Agent": FX_USER_AGENT },
      signal: AbortSignal.timeout(2500)
    });
    if (!response.ok) throw new Error(`ECB unavailable; mirror HTTP ${response.status}`);
    const data = await response.json();
    if (data.base !== "EUR" || data.amount !== 1) throw new Error("unexpected mirror basis");
    return fxValidateSnapshot(data.date, data.rates || {}, FX_MIRROR_URL);
  }
}

async function fxSnapshot() {
  if (FX_SNAPSHOT && Date.now() - FX_SNAPSHOT.fetchedAt < 60000) return FX_SNAPSHOT;
  if (!FX_PENDING) {
    FX_PENDING = fxReadSnapshot().then((snapshot) => (FX_SNAPSHOT = snapshot)).finally(() => (FX_PENDING = null));
  }
  return FX_PENDING;
}

async function fxQuote(from, to) {
  const snapshot = await fxSnapshot();
  if (!Object.hasOwn(snapshot.rates, from) || !Object.hasOwn(snapshot.rates, to)) {
    const error = new Error(`ECB does not publish ${from}/${to} in its latest daily snapshot`);
    error.unsupportedCurrency = true;
    throw error;
  }
  const [fn, fd] = fxFraction(snapshot.rates[from]);
  const [tn, td] = fxFraction(snapshot.rates[to]);
  return { from, to, numerator: tn * fd, denominator: td * fn,
    rate: fxNumber(tn * fd, td * fn), source_time: snapshot.date,
    source_url: snapshot.sourceUrl, source: "European Central Bank daily reference rates",
    source_rates: { [from]: snapshot.rates[from], [to]: snapshot.rates[to] } };
}

function fxSummary(q, amount) {
  const [an, ad] = amount == null ? [0n, 1n] : fxFraction(amount);
  const numerator = an * q.numerator;
  const denominator = ad * q.denominator;
  const converted = amount == null ? null : fxNumber(numerator, denominator);
  const result = amount == null ? `1 ${q.from} = ${q.rate} ${q.to}` : `${Number(amount)} ${q.from} = ${converted} ${q.to}`;
  const summary = `${result}, using ECB daily reference rates dated ${q.source_time}; this is a derived reference conversion, not a live trading quote.`;
  return {
    intent: "CURRENCY_EXCHANGE_CONVERT", from: q.from, to: q.to,
    from_currency: q.from, to_currency: q.to, amount: amount == null ? null : Number(amount),
    converted_amount: converted, converted, rate: q.rate,
    inverse_rate: fxNumber(q.denominator, q.numerator),
    converted_fraction: amount == null ? null : { numerator: String(numerator), denominator: String(denominator) },
    rounded_amount_2dp: amount == null ? null : fxDecimal(numerator, denominator, 2),
    rounding: "converted_amount is an IEEE-754 numeric approximation of converted_fraction; rounded_amount_2dp uses decimal half-up without intermediate rounding",
    summary, readings: summary, supported: true, confidence: 0.97,
    source: q.source, source_url: q.source_url, source_time: q.source_time,
    source_rates_per_eur: q.source_rates, attribution: FX_DISCLOSURE,
    as_of: new Date().toISOString()
  };
}
var TVL_FILLER = new RegExp("\\b(?:what|whats|whatis|is|the|a|an|current|currently|of|for|on|in|how|much|please|tell|me|show|give|value|locked|total|tvl|protocol|chain|defi|deposited|holds|hold)\\b", "gi");
function extractTvlEntity(raw) {
  let s = String(raw || "").trim();
  if (!s || TEMPLATE.test(s)) return null;
  s = s.toLowerCase().replace(/total value locked|\btvl\b/g, " ").replace(TVL_FILLER, " ").replace(/[^a-z0-9\s.-]/g, " ").replace(/\s+/g, " ").trim();
  return s || null;
}
__name(extractTvlEntity, "extractTvlEntity");
function tvlUnavailable(entity, detail = "This protocol or chain does not have a verified complete TVL pipeline in this miner.") {
  return {
    intent: "TVL_LOOKUP",
    kind: "unavailable",
    name: entity || null,
    tvl_usd: null,
    supported: false,
    protocol_or_chain: entity || null,
    summary: `A verified total value locked figure is unavailable for ${entity || "that protocol"}. ${detail} No missing value is treated as zero.`,
    blocker: detail,
    remedy: "Request a supported named Aave V3 pool and chain, or establish a complete permitted source for the requested scope.",
    confidence: 0.5,
    source: "none for the requested scope",
    attribution: CREDIT_FIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(tvlUnavailable, "tvlUnavailable");
const TVL_POOLS = [
  { chain: "Ethereum", id: 1, rpc: "ethereum", pool: "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2", core: true, aliases: ["ethereum", "eth"] },
  { chain: "Base", id: 8453, rpc: "base", pool: "0xa238dd80c259a72e81d7e4664a9801593f98d1c5", aliases: ["base"] },
  { chain: "Arbitrum", id: 42161, rpc: "arbitrum-one", pool: "0x794a61358d6845594f94dc1db02a252b5b4814ad", aliases: ["arbitrum", "arb"] },
  { chain: "Polygon", id: 137, rpc: "polygon-bor", pool: "0x794a61358d6845594f94dc1db02a252b5b4814ad", aliases: ["polygon", "matic"] },
  { chain: "Optimism", id: 10, rpc: "optimism", pool: "0x794a61358d6845594f94dc1db02a252b5b4814ad", aliases: ["optimism", "op"] },
  { chain: "Avalanche", id: 43114, rpc: "avalanche-c-chain", pool: "0x794a61358d6845594f94dc1db02a252b5b4814ad", aliases: ["avalanche", "avax"] },
  { chain: "Gnosis", id: 100, rpc: "gnosis", pool: "0xb50201558b00496a145fe76f7424749556e326d8", aliases: ["gnosis", "xdai"] },
  { chain: "BSC", id: 56, rpc: "bsc", pool: "0x6807dc923806fe8fd134338eabca509979a7e0cb", aliases: ["bsc", "bnb", "binance smart chain"] },
  { chain: "Celo", id: 42220, rpc: "celo", pool: "0x3e59a31363e2ad014dcbc521c4a0d5757d9f3402", aliases: ["celo"], snapshot: true },
  { chain: "Linea", id: 59144, rpc: "linea", pool: "0xc47b8c00b0f69a36fa203ffeac0334874574a8ac", aliases: ["linea"], snapshot: true },
  { chain: "Mantle", id: 5000, rpc: "mantle", pool: "0x458f293454fe0d67ec0655f3672301301dd51422", aliases: ["mantle"], snapshot: true },
  { chain: "Metis", id: 1088, rpc: "metis", pool: "0x90df02551bb792286e8d4f13e0e357b4bf1d6a57", aliases: ["metis"], snapshot: true },
  { chain: "Scroll", id: 534352, rpc: "scroll", pool: "0x11fcfe756c05ad438e312a7fd934381537d3cffe", aliases: ["scroll"], snapshot: true },
  { chain: "Soneium", id: 1868, rpc: "soneium", pool: "0xdd3d7a7d03d9fd9ef45f3e587287922ef65ca38b", aliases: ["soneium"], snapshot: true },
  { chain: "Sonic", id: 146, rpc: "sonic", pool: "0x5362dbb1e601abf3a4c14c22ffeda64042e5eaa3", aliases: ["sonic"], snapshot: true },
  { chain: "Ink", id: 57073, rpc: "ink", pool: "0x2816cf15f6d2a220e789aa011d5ee4eb6c47feba", aliases: ["ink"], snapshot: true }
];
const TVL_CACHE = new Map();
const TVL_PENDING = new Map();
const TVL_TTL_MS = 60000;
const TVL_METHOD = "Sum of underlying ERC20 balances held by every reserve aToken in the named pool, valued with that pool's Aave USD oracle at one block. Borrowed assets and receipt-token claims are not counted as held balances. This is net-held pool TVL, not gross supplied claims or a chain-wide DeFi total.";
// Official Ethereum market inventory independently verified against complete reserve lists.
// Aggregate reads revalidate the inventory; a new/unrecognized market fails closed.
const TVL_SNAPSHOT_INITCODE = "0x60806040523461048f57610028610c01803803809161001d826104aa565b608039608001610520565b6001461480610484575b61003b9061062b565b610045815161065f565b90610050815161065f565b9161005b825161065f565b92610064610691565b90600080915b8551831015610464576100b06100a1610093610086868a6106c8565b516001600160a01b031690565b61009b61070d565b90610b61565b602080825183010191016105a8565b916100c683518015159081610458575b5061072f565b82516100d285846106c8565b5261010c6101006100f16100e9610086888c6106c8565b61009b610766565b60208082518301019101610788565b6001600160a01b031690565b916101246101006100f161011e6107a0565b86610b61565b926001600160a01b0316151580610446575b61013f906107c2565b61015c8361014d878c6106c8565b6001600160a01b039091169052565b61017f61017061016a6107f9565b85610b61565b6020808251830101910161081b565b9861018f6305f5e1008b1461082a565b60005b855181101561043357806101aa6100868d93896106c8565b888c6001600160a01b0383166101c1811515610861565b60005b8b86821061040f575050506101e261008661012093610218936106c8565b6040516335ea6a7560e01b60208201526001600160a01b0385166024808301919091528152906102136044836104d5565b610b61565b61022582825110156108d3565b0151801515806103fe575b6102399061090d565b604080516001600160a01b038481166020830190815293169181018290529092919061027281606081015b03601f1981018352826104d5565b5190208060005b8d8a82106103de575050508761028e90610999565b97610299908d6106c8565b526102a26109ad565b6102ac9082610b61565b8051810160200190602001906102c19161081b565b916102cf60248411156109cf565b6040516370a0823160e01b60208201526001600160a01b039190911660248083019190915281526103016044826104d5565b61030b9082610b61565b8051810160200190602001906103209161081b565b60405163b3596f0760e01b60208201526001600160a01b03929092166024808401919091528252906103536044826104d5565b61035d9089610b61565b8051810160200190602001906103729161081b565b91811580159561039e6103a86103a36103c4976103b4976103ae9660019c6103d5575b61039e90610a06565b610a69565b610a45565b93610a7c565b90610a8a565b6103be8a8d6106c8565b51610aaa565b6103ce898c6106c8565b5201610192565b50811515610395565b6001926103ee836103f6936106c8565b511415610942565b018190610279565b506001600160a01b03811115610230565b9061042d83610426610100610086856001976106c8565b1415610895565b016101c4565b509850600190940193909250905061006a565b506001600160a01b0383161515610136565b608091501115386100c0565b8661048086926102646040519384926020840196424389610aeb565b5190f35b508051600414610032565b600080fd5b634e487b7160e01b600052604160045260246000fd5b6080601f91909101601f19168101906001600160401b038211908210176104d057604052565b610494565b601f909101601f19168101906001600160401b038211908210176104d057604052565b6001600160401b0381116104d05760051b60200190565b6001600160a01b0381160361048f57565b6020607f1982011261048f57608051906001600160401b03821161048f5780609f8301121561048f578160800151610557816104f8565b9261056560405194856104d5565b81845260a0602085019260051b82010192831161048f5760a001905b82821061058e5750505090565b60208091835161059d8161050f565b815201910190610581565b60208183031261048f578051906001600160401b03821161048f57019080601f8301121561048f5781516105db816104f8565b926105e960405194856104d5565b81845260208085019260051b82010192831161048f57602001905b8282106106115750505090565b6020809183516106208161050f565b815201910190610604565b1561063257565b60405162461bcd60e51b815260206004820152600560248201526473636f706560d81b6044820152606490fd5b90610669826104f8565b61067660405191826104d5565b8281528092610687601f19916104f8565b0190602036910137565b60405161020091906140206106a681836104d5565b83825290928391906001600160401b03106104d057601f190190369060200137565b80518210156106dc5760209160051b010190565b634e487b7160e01b600052603260045260246000fd5b6001600160401b0381116104d057601f01601f191660200190565b6040519061071c6040836104d5565b600482526334651b6f60e21b6020830152565b1561073657565b60405162461bcd60e51b8152602060048201526008602482015267726573657276657360c01b6044820152606490fd5b604051906107756040836104d5565b60048252630150a5d760e21b6020830152565b9081602091031261048f575161079d8161050f565b90565b604051906107af6040836104d5565b60048252631f94a27560e31b6020830152565b156107c957565b60405162461bcd60e51b81526020600482015260086024820152676964656e7469747960c01b6044820152606490fd5b604051906108086040836104d5565b60048252638c89b64f60e01b6020830152565b9081602091031261048f575190565b1561083157565b60405162461bcd60e51b81526020600482015260086024820152671554d1081d5b9a5d60c21b6044820152606490fd5b1561086857565b60405162461bcd60e51b81526020600482015260056024820152643a37b5b2b760d91b6044820152606490fd5b1561089c57565b60405162461bcd60e51b815260206004820152600f60248201526e323ab83634b1b0ba32903a37b5b2b760891b6044820152606490fd5b156108da57565b60405162461bcd60e51b815260206004820152600b60248201526a726573657276652041424960a81b6044820152606490fd5b1561091457565b60405162461bcd60e51b815260206004820152600660248201526530aa37b5b2b760d11b6044820152606490fd5b1561094957565b60405162461bcd60e51b8152602060048201526012602482015271323ab83634b1b0ba32903837b9b4ba34b7b760711b6044820152606490fd5b634e487b7160e01b600052601160045260246000fd5b60001981146109a85760010190565b610983565b604051906109bc6040836104d5565b6004825263313ce56760e01b6020830152565b156109d657565b60405162461bcd60e51b8152602060048201526008602482015267646563696d616c7360c01b6044820152606490fd5b15610a0d57565b60405162461bcd60e51b815260206004820152601060248201526f756e707269636564207265736572766560801b6044820152606490fd5b90670de0b6b3a7640000820291808304670de0b6b3a764000014901517156109a857565b818102929181159184041417156109a857565b604d81116109a857600a0a90565b8115610a94570490565b634e487b7160e01b600052601260045260246000fd5b919082018092116109a857565b906020808351928381520192019060005b818110610ad55750505090565b8251845260209384019390920191600101610ac8565b939192610b1c93610b0e928652602086015260a0604086015260a0850190610ab7565b908382036060850152610ab7565b9060808183039101526020808351928381520192019060005b818110610b425750505090565b82516001600160a01b0316845260209384019390920191600101610b35565b6000918291602082519201905afa3d15610bf8573d90610b80826106f2565b91610b8e60405193846104d5565b82523d6000602084013e5b80610bec575b15610ba75790565b60405162461bcd60e51b815260206004820152601860248201527f696e636f6d706c65746520636f6e7472616374207265616400000000000000006044820152606490fd5b50602081511015610b9f565b606090610b9956fe";
const TVL_ETHEREUM_MARKETS = [
  { label: "core", name: "AaveV3Ethereum", pool: "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2" },
  { label: "EtherFi", name: "AaveV3EthereumEtherFi", pool: "0x0aa97c284e98396202b6a04024f5e2c65026f3c0" },
  { label: "Lido", name: "AaveV3EthereumLido", pool: "0x4e033931ad43597d96d6bcc25c280717730b58b1" },
  { label: "Horizon", name: "AaveV3EthereumHorizon", pool: "0xae05cd22df81871bc7cc2a04becfb516bfe332c8" }
];
function tvlEthereumScope(entity, chainHint) {
  const text = String(entity || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const hint = String(chainHint || "").toLowerCase().trim();
  if (!/\baave\s*(?:v\s*)?3\b/.test(text) || hint && !["ethereum", "eth"].includes(hint)) return null;
  if (!/\b(?:ethereum|eth)\b/.test(text) && !hint) return null;
  const named = TVL_ETHEREUM_MARKETS.filter(m => new RegExp(`\\b${m.label.toLowerCase()}\\b`).test(text));
  if (named.length > 1 || named.length && /\ball\b/.test(text)) return null;
  let rest = text.replace(/\baave\s*(?:v\s*)?3\b/g, " ").replace(TVL_FILLER, " ")
    .replace(/\b(?:ethereum|eth|core|etherfi|lido|horizon|all|pools|pool|usd|us dollars|dollars|now|today|mainnet)\b/g, " ").trim();
  if (rest || /\ball\b/.test(text) && !/\bpools\b/.test(text)) return null;
  // The original core route preserves its response and cache contract.
  if (named[0]?.label === "core") return null;
  return { markets: named.length ? named : TVL_ETHEREUM_MARKETS, aggregate: !named.length };
}

async function tvlReadEthereum() {
  const url = "https://ethereum-rpc.publicnode.com";
  const discovery = await fetch("https://api.v3.aave.com/graphql", {
    method: "POST", headers: { "content-type": "application/json", "User-Agent": "zkasuran-TelegraphS2-TVL/1.1 (market discovery)" },
    body: JSON.stringify({ query: "{markets(request:{chainIds:[1]}){name address chain{chainId}}}" }), signal: AbortSignal.timeout(5000)
  });
  if (!discovery.ok) throw new Error(`Market discovery HTTP ${discovery.status}`);
  const inventory = await discovery.json();
  const found = inventory.data?.markets;
  if (inventory.errors || !Array.isArray(found) || found.length !== TVL_ETHEREUM_MARKETS.length ||
      !TVL_ETHEREUM_MARKETS.every(m => found.filter(f => f.name === m.name && f.address?.toLowerCase() === m.pool && f.chain?.chainId === 1).length === 1)) {
    throw new Error("Ethereum market inventory changed or is incomplete");
  }
  const head = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: ["latest", false] });
  const block = head.result;
  if (head.error || !block || !/^0x[0-9a-f]+$/i.test(block.number || "") || !/^0x[0-9a-f]{64}$/i.test(block.hash || "") || !/^0x[0-9a-f]+$/i.test(block.timestamp || "")) throw new Error("Block unavailable");
  const at = Number(BigInt(block.timestamp)) * 1000;
  if (!Number.isFinite(at) || at > Date.now() + 30000 || Date.now() - at > 120000) throw new Error("RPC block is stale");
  // Initcode runs exclusively in eth_call simulation; nothing is sent on-chain.
  // Every contract read inside it is STATICCALL. Arithmetic and completeness
  // guards match the independent reserve-level pipeline.
  const word = n => BigInt(n).toString(16).padStart(64, "0");
  const data = TVL_SNAPSHOT_INITCODE + word(32) + word(TVL_ETHEREUM_MARKETS.length) +
    TVL_ETHEREUM_MARKETS.map(m => m.pool.slice(2).padStart(64, "0")).join("");
  await new Promise(resolve => setTimeout(resolve, 700));
  const snapshot = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ data, gas: "0x1c9c380" }, block.number] });
  const raw = snapshot.result;
  if (snapshot.error || typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length !== 2 + 20 * 64) throw new Error("Read-only snapshot incomplete");
  if (BigInt(`0x${tvlWord(raw, 0)}`) !== BigInt(block.number) || BigInt(`0x${tvlWord(raw, 1)}`) !== BigInt(block.timestamp)) throw new Error("Snapshot block mismatch");
  for (let i = 0; i < 3; i++) {
    if (BigInt(`0x${tvlWord(raw, i + 2)}`) !== BigInt(160 + i * 160) || BigInt(`0x${tvlWord(raw, 5 + i * 5)}`) !== 4n) throw new Error("Snapshot array shape mismatch");
  }
  const pools = TVL_ETHEREUM_MARKETS.map((m, i) => {
    const fixed = BigInt(`0x${tvlWord(raw, 6 + i)}`);
    const reserveCount = Number(BigInt(`0x${tvlWord(raw, 11 + i)}`));
    if (reserveCount < 1 || reserveCount > 128) throw new Error("Snapshot reserve count out of bounds");
    return { ...m, fixed, reserveCount, oracle: tvlAddress(raw, 16 + i) };
  });
  const decimal = n => `${n / 10n ** 18n}.${(n % 10n ** 18n).toString().padStart(18, "0")}`;
  const answers = {};
  for (const selected of [[...pools], ...pools.map(p => [p])]) {
    const aggregate = selected.length > 1;
    const total = selected.reduce((n, p) => n + p.fixed, 0n);
    const exact = decimal(total), tvl = Number(exact);
    if (!Number.isFinite(tvl) || tvl < 0 || tvl > 1e13) throw new Error("TVL outside response range");
    const name = aggregate ? "Aave V3 Ethereum all pools" : `Aave V3 Ethereum ${selected[0].label}`;
    const method = aggregate ? "Sum of net-held underlying reserves across all four Ethereum markets in the current official Aave V3 API inventory, read and valued at one Ethereum block. This is Aave V3 on Ethereum, not all-chain Aave or whole-chain DeFi TVL. Borrowed assets and receipt-token claims are excluded." : TVL_METHOD;
    const summary = `${name} has net-held TVL of $${exact} USD at block ${Number(BigInt(block.number))}. ${method}`;
    const value = { intent: "TVL_LOOKUP", kind: aggregate ? "protocol_on_chain" : "protocol_pool", name, protocol_or_chain: name,
      chain: "Ethereum", chain_id: 1, tvl_usd: tvl, tvl_usd_decimal: exact, chain_tvl_usd: tvl, supported: true,
      summary, readings: summary, source: "Aave pool contracts and Aave USD oracle via PublicNode", source_url: url,
      block_number: Number(BigInt(block.number)), block_hash: block.hash, reserve_count: selected.reduce((n, p) => n + p.reserveCount, 0),
      methodology: method, numeric_precision: "18-decimal fixed-point per-reserve truncation; tvl_usd is an IEEE-754 approximation",
      attribution: "Independent FinWire analytics from public blockchain state; not an Aave Labs product or endorsement.",
      as_of: new Date(at).toISOString(), fetched_at: new Date().toISOString(), cache_ttl_seconds: TVL_TTL_MS / 1000,
      pool_components: selected.map(p => ({ market: p.name, pool_address: p.pool, oracle_address: p.oracle, reserve_count: p.reserveCount, tvl_usd_decimal: decimal(p.fixed) })),
      inventory_source_url: "https://api.v3.aave.com/graphql" };
    if (!aggregate) { value.pool_address = selected[0].pool; value.oracle_address = selected[0].oracle; }
    answers[aggregate ? "all" : selected[0].pool] = value;
  }
  return answers;
}

async function tvlEthereum(scope) {
  const id = "ethereum-all-v1";
  const key = new Request(`https://telegraph-fin.margyn.workers.dev/__source-cache/aave-tvl/${id}`);
  const pick = packet => packet.value[scope.aggregate ? "all" : scope.markets[0].pool];
  const fresh = packet => packet && Date.now() - packet.at >= 0 && Date.now() - packet.at < TVL_TTL_MS &&
    Number.isFinite(Date.parse(packet.value?.all?.as_of)) && Date.now() - Date.parse(packet.value.all.as_of) < 120000;
  const local = TVL_CACHE.get(id);
  if (fresh(local)) return pick(local);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) { const packet = await hit.json(); if (fresh(packet)) { TVL_CACHE.set(id, packet); return pick(packet); } }
    } catch (_) { /* A cache failure cannot invalidate real source reads. */ }
  }
  if (!TVL_PENDING.has(id)) {
    const promise = (async () => {
      const value = await tvlReadEthereum();
      const packet = { at: Date.now(), value };
      TVL_CACHE.set(id, packet);
      const core = TVL_ETHEREUM_MARKETS[0];
      const corePacket = { at: packet.at, value: value[core.pool] };
      // Reuse the very same block-pinned core result on the existing core route.
      // An aggregate lookup must not cause an immediate redundant core RPC burst.
      TVL_CACHE.set(core.pool + "1", corePacket);
      if (cache) {
        try { await cache.put(key, new Response(JSON.stringify(packet), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } })); } catch (_) { /* Best effort Cache API, never KV. */ }
        try { await cache.put(new Request(`https://telegraph-fin.margyn.workers.dev/__source-cache/aave-tvl-v2/1/${core.pool}`), new Response(JSON.stringify(corePacket), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } })); } catch (_) { /* Best effort source cache reuse. */ }
      }
      return packet;
    })();
    TVL_PENDING.set(id, promise);
  }
  const pending = TVL_PENDING.get(id);
  try { return pick(await pending); } finally { if (TVL_PENDING.get(id) === pending) TVL_PENDING.delete(id); }
}

function tvlScope(entity, chainHint) {
  const text = String(entity || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (!/\baave\s*(?:v\s*)?3\b/.test(text) || /\bv\s*[124]\b|\bv[124]\b|\b(?:lido|etherfi|horizon|all|global|aggregate|total chains)\b/.test(text)) return null;
  const hint = String(chainHint || "").toLowerCase().trim();
  const matches = TVL_POOLS.filter(p => p.aliases.some(a => new RegExp(`\\b${a}\\b`).test(text)));
  const hinted = hint ? TVL_POOLS.find(p => p.aliases.includes(hint)) : null;
  if (hint && !hinted || matches.length > 1 || hinted && matches.length && matches[0] !== hinted) return null;
  const pool = hinted || matches[0];
  if (!pool || pool.core && !/\bcore\b/.test(text)) return null;
  // Do not silently ignore unsupported chain, pool, asset or date qualifiers.
  let rest = text.replace(/\baave\s*(?:v\s*)?3\b/g, " ").replace(TVL_FILLER, " ");
  for (const alias of pool.aliases) rest = rest.replace(new RegExp(`\\b${alias}\\b`, "g"), " ");
  rest = rest.replace(/\b(?:core|usd|us dollars|dollars|now|today|pool|mainnet)\b/g, " ").trim();
  return rest ? null : pool;
}

function tvlWord(raw, index = 0) {
  if (typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length < 2 + (index + 1) * 64) throw new Error("Malformed contract word");
  return raw.slice(2 + index * 64, 2 + (index + 1) * 64);
}
function tvlAddress(raw, index = 0) {
  const word = tvlWord(raw, index);
  if (!/^0{24}[0-9a-f]{40}$/i.test(word) || /^0+$/.test(word)) throw new Error("Invalid contract address");
  return `0x${word.slice(24).toLowerCase()}`;
}
function tvlCall(to, selector, arg = "") {
  return { to, data: selector + (arg ? arg.slice(2).padStart(64, "0") : "") };
}
async function tvlRpc(url, payload) {
  const options = () => ({ method: "POST", headers: { "content-type": "application/json", "User-Agent": "zkasuran-TelegraphS2-TVL/1.0 (block-pinned Aave analytics)" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(5000) });
  let response = await fetch(url, options());
  if (response.status === 429) {
    const retry = response.headers.get("retry-after");
    const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : 2000;
    if (delay > 5000) throw new Error("RPC rate limited; Retry-After exceeds request budget");
    await response.arrayBuffer();
    await new Promise(resolve => setTimeout(resolve, Math.max(delay, 1000)));
    response = await fetch(url, options()); // Same endpoint, one bounded respectful retry.
  }
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 2000000) throw new Error("RPC response exceeds bound");
  return JSON.parse(text);
}
async function tvlBatch(url, calls, block, paced = false) {
  // Multicall3's aggregate is executed by eth_call, never by a transaction.
  // One RPC method serves an entire stage, reducing provider request volume.
  if (!calls.length || calls.length > 257) throw new Error("Multicall size out of bounds");
  const word = n => BigInt(n).toString(16).padStart(64, "0");
  const tuples = calls.map(c => {
    if (!/^0x[0-9a-f]{40}$/i.test(c.to) || !/^0x(?:[0-9a-f]{2})+$/i.test(c.data)) throw new Error("Malformed multicall input");
    const data = c.data.slice(2);
    return c.to.slice(2).padStart(64, "0") + word(64) + word(data.length / 2) + data.padEnd(Math.ceil(data.length / 64) * 64, "0");
  });
  let offset = calls.length * 32;
  const offsets = tuples.map(t => { const start = word(offset); offset += t.length / 2; return start; }).join("");
  const encoded = "0x252dba42" + word(32) + word(calls.length) + offsets + tuples.join("");
  // New multi-market cold snapshots space each dependent stage, rather than
  // sending four RPC methods in one short burst from a shared Cloudflare IP.
  if (paced) await new Promise(resolve => setTimeout(resolve, 700));
  const answer = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: "0xca11bde05977b3631167028862be2a173976ca11", data: encoded }, block] });
  const raw = answer.result;
  if (answer.error || typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw)) throw new Error("Multicall contract read unavailable");
  // Arbitrum's EVM block.number is an L1 number, not its RPC L2 height.
  // The eth_call block parameter pins state; aggregate's reported number is not a universal height check.
  if (BigInt(`0x${tvlWord(raw, 1)}`) !== 64n || BigInt(`0x${tvlWord(raw, 2)}`) !== BigInt(calls.length)) throw new Error("Multicall return shape mismatch");
  return calls.map((_, i) => {
    const offset = Number(BigInt(`0x${tvlWord(raw, 3 + i)}`));
    const start = 2 + (96 + offset) * 2;
    if (!Number.isSafeInteger(start) || offset < calls.length * 32 || start + 64 > raw.length) throw new Error("Multicall return offset out of bounds");
    const length = Number(BigInt(`0x${raw.slice(start, start + 64)}`));
    if (!Number.isSafeInteger(length) || length < 32 || start + 64 + length * 2 > raw.length) throw new Error("Multicall return data incomplete");
    return `0x${raw.slice(start + 64, start + 64 + length * 2)}`;
  });
}
// Independently authored team snapshot, restricted to the newly verified pools.
// Runs only in read-only eth_call; no contract or transaction is published.
const TVL_NEW_POOL_INITCODE = "0x6080604052346103ae576040610928803803809161001c826103c9565b608039126103ae5760805160a0519061003482610417565b46148061039c575b61004590610428565b610068610059610053610477565b83610888565b60208082518301019101610499565b9061007e82518015159081610390575b50610526565b6100b06100a461009561008f61055d565b84610888565b6020808251830101910161057f565b6001600160a01b031690565b6100c16100a461009561008f610597565b906001600160a01b031615158061037e575b6100dc906105b9565b6100f96100ea6100536105f0565b60208082518301019101610612565b926101096305f5e1008514610621565b600090815b81518310156103315785906101336101268585610658565b516001600160a01b031690565b906001600160a01b038216610149811515610682565b60005b8681106102fd5750506040516335ea6a7560e01b60208201526001600160a01b0383166024820152610120906101999061019381604481015b03601f1981018352826103f4565b89610888565b6101a682825110156106f4565b015191821515806102ec575b6101bb9061072e565b6101c3610763565b6101cd9082610888565b8051810160200190602001906101e291610612565b926101f06024851115610785565b6040516370a0823160e01b60208201526001600160a01b039190911660248083019190915281526102226044826103f4565b61022c9082610888565b80518101602001906020019061024191610612565b60405163b3596f0760e01b60208201526001600160a01b03929092166024808401919091528252906102746044826103f4565b61027e9088610888565b80518101602001906020019061029391610612565b9281158015956102bf6102c96102c46102db986102d5976102cf9660019c6102e3575b6102bf906107bc565b61083a565b610811565b9361084d565b9061085b565b9061087b565b92019161010e565b508115156102b6565b506001600160a01b038311156101b2565b81929698945061032260019261031b6100a4610126858b999b610658565b14156106b6565b0190889397959194929461014c565b81516040805146602082019081524392820192909252426060820152608081019390935260a08301919091526001600160a01b03851660c08301529061037a8160e08101610185565b5190f35b506001600160a01b03811615156100d3565b60809150111538610078565b506001600160a01b038116151561003c565b600080fd5b634e487b7160e01b600052604160045260246000fd5b6080601f91909101601f19168101906001600160401b038211908210176103ef57604052565b6103b3565b601f909101601f19168101906001600160401b038211908210176103ef57604052565b6001600160a01b038116036103ae57565b1561042f57565b60405162461bcd60e51b815260206004820152600560248201526473636f706560d81b6044820152606490fd5b6001600160401b0381116103ef57601f01601f191660200190565b604051906104866040836103f4565b600482526334651b6f60e21b6020830152565b6020818303126103ae578051906001600160401b0382116103ae57019080601f830112156103ae578151916001600160401b0383116103ef578260051b90604051936104e860208401866103f4565b84526020808501928201019283116103ae57602001905b82821061050c5750505090565b60208091835161051b81610417565b8152019101906104ff565b1561052d57565b60405162461bcd60e51b8152602060048201526008602482015267726573657276657360c01b6044820152606490fd5b6040519061056c6040836103f4565b60048252630150a5d760e21b6020830152565b908160209103126103ae575161059481610417565b90565b604051906105a66040836103f4565b60048252631f94a27560e31b6020830152565b156105c057565b60405162461bcd60e51b81526020600482015260086024820152676964656e7469747960c01b6044820152606490fd5b604051906105ff6040836103f4565b60048252638c89b64f60e01b6020830152565b908160209103126103ae575190565b1561062857565b60405162461bcd60e51b81526020600482015260086024820152671554d1081d5b9a5d60c21b6044820152606490fd5b805182101561066c5760209160051b010190565b634e487b7160e01b600052603260045260246000fd5b1561068957565b60405162461bcd60e51b81526020600482015260056024820152643a37b5b2b760d91b6044820152606490fd5b156106bd57565b60405162461bcd60e51b815260206004820152600f60248201526e323ab83634b1b0ba32903a37b5b2b760891b6044820152606490fd5b156106fb57565b60405162461bcd60e51b815260206004820152600b60248201526a726573657276652041424960a81b6044820152606490fd5b1561073557565b60405162461bcd60e51b815260206004820152600660248201526530aa37b5b2b760d11b6044820152606490fd5b604051906107726040836103f4565b6004825263313ce56760e01b6020830152565b1561078c57565b60405162461bcd60e51b8152602060048201526008602482015267646563696d616c7360c01b6044820152606490fd5b156107c357565b60405162461bcd60e51b815260206004820152601060248201526f756e707269636564207265736572766560801b6044820152606490fd5b634e487b7160e01b600052601160045260246000fd5b90670de0b6b3a7640000820291808304670de0b6b3a7640000149015171561083557565b6107fb565b8181029291811591840414171561083557565b604d811161083557600a0a90565b8115610865570490565b634e487b7160e01b600052601260045260246000fd5b9190820180921161083557565b6000918291602082519201905afa3d1561091f573d906108a78261045c565b916108b560405193846103f4565b82523d6000602084013e5b80610913575b156108ce5790565b60405162461bcd60e51b815260206004820152601860248201527f696e636f6d706c65746520636f6e7472616374207265616400000000000000006044820152606490fd5b506020815110156108c6565b6060906108c056fe";
async function tvlReadNewPool(scope) {
  const url = `https://${scope.rpc}-rpc.publicnode.com`;
  const head = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: ["latest", false] });
  const block = head.result;
  if (head.error || !block || !/^0x[0-9a-f]+$/i.test(block.number || "") || !/^0x[0-9a-f]{64}$/i.test(block.hash || "") || !/^0x[0-9a-f]+$/i.test(block.timestamp || "")) throw new Error("Block unavailable");
  const at = Number(BigInt(block.timestamp)) * 1000;
  if (!Number.isFinite(at) || at > Date.now() + 30000 || Date.now() - at > 120000) throw new Error("RPC block is stale");
  const data = TVL_NEW_POOL_INITCODE + BigInt(scope.id).toString(16).padStart(64, "0") + scope.pool.slice(2).padStart(64, "0");
  await new Promise(resolve => setTimeout(resolve, 700));
  const snapshot = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ data, gas: "0x1312d00" }, block.number] });
  const raw = snapshot.result;
  if (snapshot.error || typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length !== 2 + 6 * 64) throw new Error("Read-only pool snapshot incomplete");
  if (BigInt(`0x${tvlWord(raw, 0)}`) !== BigInt(scope.id) || BigInt(`0x${tvlWord(raw, 1)}`) !== BigInt(block.number) || BigInt(`0x${tvlWord(raw, 2)}`) !== BigInt(block.timestamp)) throw new Error("Snapshot chain, block or timestamp mismatch");
  const total = BigInt(`0x${tvlWord(raw, 3)}`);
  const count = Number(BigInt(`0x${tvlWord(raw, 4)}`));
  if (count < 1 || count > 128) throw new Error("Snapshot reserve count out of bounds");
  const oracle = tvlAddress(raw, 5);
  const exact = `${total / 10n ** 18n}.${(total % 10n ** 18n).toString().padStart(18, "0")}`;
  const tvl = Number(exact);
  if (!Number.isFinite(tvl) || tvl < 0 || tvl > 1e13) throw new Error("TVL outside response range");
  const name = `Aave V3 ${scope.chain}`;
  const summary = `${name} has net-held pool TVL of $${exact} USD at block ${Number(BigInt(block.number))}, according to reserve balances and the Aave USD oracle. ${TVL_METHOD}`;
  return { intent: "TVL_LOOKUP", kind: "protocol_pool", name, protocol_or_chain: name, chain: scope.chain, chain_id: scope.id,
    tvl_usd: tvl, tvl_usd_decimal: exact, chain_tvl_usd: tvl, supported: true, summary, readings: summary,
    source: "Aave pool contracts and Aave USD oracle via PublicNode", source_url: url, pool_address: scope.pool, oracle_address: oracle,
    block_number: Number(BigInt(block.number)), block_hash: block.hash, reserve_count: count,
    methodology: TVL_METHOD, numeric_precision: "18-decimal fixed-point per-reserve truncation; tvl_usd is an IEEE-754 approximation",
    attribution: "Independent FinWire analytics from public blockchain state; not an Aave Labs product or endorsement.",
    as_of: new Date(at).toISOString(), fetched_at: new Date().toISOString(), cache_ttl_seconds: TVL_TTL_MS / 1000 };
}
async function tvlReadPool(scope) {
  if (scope.snapshot) return tvlReadNewPool(scope);
  const url = `https://${scope.rpc}-rpc.publicnode.com`;
  const head = await tvlRpc(url, { jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: ["latest", false] });
  const block = head.result;
  if (head.error || !block || !/^0x[0-9a-f]+$/i.test(block.number || "") || !/^0x[0-9a-f]{64}$/i.test(block.hash || "") || !/^0x[0-9a-f]+$/i.test(block.timestamp || "")) throw new Error("Block unavailable");
  const at = Number(BigInt(block.timestamp)) * 1000;
  if (!Number.isFinite(at) || at > Date.now() + 30000 || Date.now() - at > 120000) throw new Error("RPC block is stale");
  const [list, providerRaw] = await tvlBatch(url, [tvlCall(scope.pool, "0xd1946dbc"), tvlCall(scope.pool, "0x0542975c")], block.number);
  if (BigInt(`0x${tvlWord(list)}`) !== 32n) throw new Error("Unexpected reserve-list ABI");
  const count = Number(BigInt(`0x${tvlWord(list, 1)}`));
  if (count < 1 || count > 128 || list.length !== 2 + (count + 2) * 64) throw new Error("Reserve list out of bounds");
  const tokens = Array.from({ length: count }, (_, i) => tvlAddress(list, i + 2));
  if (new Set(tokens).size !== tokens.length) throw new Error("Reserve list duplicated");
  const provider = tvlAddress(providerRaw);
  const infoCalls = [tvlCall(provider, "0xfca513a8")];
  for (const token of tokens) infoCalls.push(tvlCall(scope.pool, "0x35ea6a75", token), tvlCall(token, "0x313ce567"));
  const info = await tvlBatch(url, infoCalls, block.number);
  const oracle = tvlAddress(info[0]);
  const assets = tokens.map((token, i) => {
    const atoken = tvlAddress(info[1 + i * 2], 8);
    const decimals = Number(BigInt(`0x${tvlWord(info[2 + i * 2])}`));
    if (decimals < 0 || decimals > 36) throw new Error("Token decimals out of bounds");
    return { token, atoken, decimals };
  });
  const valueCalls = [tvlCall(oracle, "0x8c89b64f")];
  for (const asset of assets) valueCalls.push(tvlCall(asset.token, "0x70a08231", asset.atoken), tvlCall(oracle, "0xb3596f07", asset.token));
  const values = await tvlBatch(url, valueCalls, block.number);
  const unit = BigInt(`0x${tvlWord(values[0])}`);
  if (unit !== 100000000n) throw new Error("USD oracle base currency unit changed");
  // Exact fixed-point sum at 18 decimal places; only the public numeric field is approximate.
  let total = 0n;
  for (let i = 0; i < assets.length; i++) {
    const amount = BigInt(`0x${tvlWord(values[1 + i * 2])}`);
    const price = BigInt(`0x${tvlWord(values[2 + i * 2])}`);
    if (amount > 0n && price === 0n) throw new Error("Nonzero reserve lacks a price");
    total += amount * price * 10n ** 18n / (10n ** BigInt(assets[i].decimals) * unit);
  }
  const exact = `${total / 10n ** 18n}.${(total % 10n ** 18n).toString().padStart(18, "0")}`;
  const tvl = Number(exact);
  if (!Number.isFinite(tvl) || tvl < 0 || tvl > 1e13) throw new Error("TVL outside response range");
  const name = `Aave V3 ${scope.chain}${scope.core ? " core" : ""}`;
  const summary = `${name} has net-held pool TVL of $${exact} USD at block ${Number(BigInt(block.number))}, according to reserve balances and the Aave USD oracle. ${TVL_METHOD}`;
  return { intent: "TVL_LOOKUP", kind: "protocol_pool", name, protocol_or_chain: name, chain: scope.chain, chain_id: scope.id,
    tvl_usd: tvl, tvl_usd_decimal: exact, chain_tvl_usd: tvl, supported: true, summary, readings: summary,
    source: "Aave pool contracts and Aave USD oracle via PublicNode", source_url: url, pool_address: scope.pool, oracle_address: oracle,
    block_number: Number(BigInt(block.number)), block_hash: block.hash, reserve_count: count,
    methodology: TVL_METHOD, numeric_precision: "18-decimal fixed-point per-reserve truncation; tvl_usd is an IEEE-754 approximation",
    attribution: "Independent FinWire analytics from public blockchain state; not an Aave Labs product or endorsement.",
    as_of: new Date(at).toISOString(), fetched_at: new Date().toISOString(), cache_ttl_seconds: TVL_TTL_MS / 1000 };
}
async function tvlPool(scope) {
  const key = new Request(`https://telegraph-fin.margyn.workers.dev/__source-cache/aave-tvl-v2/${scope.id}/${scope.pool}`);
  const fresh = packet => packet && Date.now() - packet.at >= 0 && Date.now() - packet.at < TVL_TTL_MS && Date.now() - Date.parse(packet.value.as_of) < 120000;
  const local = TVL_CACHE.get(scope.pool + scope.id);
  if (fresh(local)) return local.value;
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) {
    const hit = await cache.match(key);
    if (hit) {
      try {
        const packet = await hit.json();
        if (fresh(packet)) { TVL_CACHE.set(scope.pool + scope.id, packet); return packet.value; }
      } catch (_) { /* Expired or invalid cache is not truth. */ }
    }
  }
  const id = scope.pool + scope.id;
  if (TVL_PENDING.has(id)) return TVL_PENDING.get(id);
  const promise = (async () => {
    const value = await tvlReadPool(scope);
    const packet = { at: Date.now(), value };
    TVL_CACHE.set(id, packet);
    if (cache) {
      try { await cache.put(key, new Response(JSON.stringify(packet), { headers: { "content-type": "application/json", "cache-control": "public, max-age=60" } })); } catch (_) { /* Cache storage failure must not discard a sourced answer. */ }
    }
    return value;
  })();
  TVL_PENDING.set(id, promise);
  try { return await promise; } finally { TVL_PENDING.delete(id); }
}
async function tvlLookup(entity, chainHint = "") {
  const ethereumScope = tvlEthereumScope(entity, chainHint);
  if (ethereumScope) {
    try { return await tvlEthereum(ethereumScope); }
    catch (error) { return { ...tvlUnavailable(entity, "The complete Ethereum market snapshot did not complete; no partial total is published."), error: "source_unavailable", detail: String(error.message || error).slice(0, 160) }; }
  }
  const scope = tvlScope(entity, chainHint);
  if (!scope) return tvlUnavailable(entity);
  try { return await tvlPool(scope); }
  catch (error) { return { ...tvlUnavailable(entity, "The block-pinned contract reads did not complete; no partial total is published."), error: "source_unavailable", detail: String(error.message || error).slice(0, 160) }; }
}
__name(tvlLookup, "tvlLookup");
var STOCK_STOP = /* @__PURE__ */ new Set([
  "THE",
  "AND",
  "FOR",
  "USD",
  "PRICE",
  "STOCK",
  "SHARE",
  "QUOTE",
  "WHAT",
  "IS",
  "OF",
  "HOW",
  "NYSE",
  "INC",
  "CORP",
  "LTD",
  "CO",
  "NASDAQ"
]);
var STOCK_FILLER = new RegExp("\\b(?:what|whats|whatis|is|the|a|an|current|currently|price|quote|stock|share|shares|equity|of|for|how|much|worth|today|now|latest|please|tell|me|show|give|trading|at)\\b", "gi");
function extractStock(raw, qSym) {
  let sym = (qSym || "").trim();
  if (sym) return sym.toUpperCase();
  const s = String(raw || "").trim();
  if (!s || TEMPLATE.test(s)) return "AAPL";
  const dollar = s.match(/\$([A-Za-z]{1,5})\b/);
  if (dollar) return dollar[1].toUpperCase();
  if (!/\s/.test(s)) return s.toUpperCase();
  const upper = (s.match(/\b[A-Z]{1,5}\b/g) || []).filter((t) => !STOCK_STOP.has(t));
  if (upper.length) return upper[0];
  const lc = s.toLowerCase();
  for (const name of Object.keys(COMPANIES)) if (new RegExp(`\\b${name}\\b`).test(lc)) return COMPANIES[name];
  const cleaned = lc.replace(STOCK_FILLER, " ").replace(/[^a-z0-9.\s]/g, " ").replace(/\s+/g, " ").trim();
  const tok = cleaned.split(" ").filter(Boolean).pop();
  return tok ? tok.toUpperCase() : "AAPL";
}
__name(extractStock, "extractStock");
var STOCK_FEEDS = {
  AAPL: { addr: "0x8d0CC5f38f9E802475f2CFf4F9fc7000C2E1557c", name: "Apple" },
  AMZN: { addr: "0xd6a77691f071E98Df7217BED98f38ae6d2313EBA", name: "Amazon" },
  COIN: { addr: "0x950DC95D4E537A14283059bADC2734977C454498", name: "Coinbase" },
  GOOGL: { addr: "0x1D1a83331e9D255EB1Aaf75026B60dFD00A252ba", name: "Alphabet" },
  META: { addr: "0xcd1bd86fDc33080DCF1b5715B6FCe04eC6F85845", name: "Meta Platforms" },
  MSFT: { addr: "0xDde33fb9F21739602806580bdd73BAd831DcA867", name: "Microsoft" },
  NVDA: { addr: "0x4881A4418b5F2460B21d6F08CD5aA0678a7f262F", name: "NVIDIA" },
  SPY: { addr: "0x46306F3795342117721D8DEd50fbcF6DF2b3cc10", name: "SPDR S&P 500 ETF Trust" },
  TSLA: { addr: "0x3609baAa0a9b1f0FE4d6CC01884585d0e191C3E3", name: "Tesla" }
};
var STOCK_ALIAS = {
  GOOG: "GOOGL",
  FB: "META",
  APPLE: "AAPL",
  AMAZON: "AMZN",
  ALPHABET: "GOOGL",
  GOOGLE: "GOOGL",
  MICROSOFT: "MSFT",
  NVIDIA: "NVDA",
  TESLA: "TSLA",
  COINBASE: "COIN",
  "S&P": "SPY",
  SP500: "SPY"
};
async function rpcCall(rpcs, to, data, timeoutMs = 4e3) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] });
  const one = /* @__PURE__ */ __name(async (url) => {
    const r = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!r.ok) throw new Error(`rpc http ${r.status}`);
    const d = await r.json();
    if (d.error) throw new Error(`rpc ${d.error.message || "error"}`);
    if (!d.result || d.result === "0x") throw new Error("rpc empty result");
    return d.result;
  }, "one");
  return Promise.any(rpcs.map(one)).catch((e) => {
    throw e && e.errors && e.errors[0] || e;
  });
}
__name(rpcCall, "rpcCall");
async function chainlinkRead(addr) {
  const [round, decHex] = await Promise.all([
    rpcCall(ARB_RPCS, addr, "0xfeaf968c"),
    rpcCall(ARB_RPCS, addr, "0x313ce567").catch(() => null)
  ]);
  const b = round.slice(2);
  const roundId = BigInt("0x" + b.slice(0, 64));
  const raw = BigInt("0x" + b.slice(64, 128));
  const updatedAt = Number(BigInt("0x" + b.slice(192, 256)));
  const decimals = decHex ? Number(BigInt(decHex)) : 8;
  if (raw <= 0n) throw new Error("feed answered zero");
  return { price: Number(raw) / 10 ** decimals, updatedAt, decimals, roundId };
}
__name(chainlinkRead, "chainlinkRead");
async function chainlinkRecent(addr, roundId, back = 4) {
  const ids = [];
  for (let i = 1; i <= back; i++) if (roundId - BigInt(i) > 0n) ids.push(roundId - BigInt(i));
  const reads = await Promise.all(ids.map((id) => rpcCall(
    ARB_RPCS,
    addr,
    `0x9a6fc8f5${id.toString(16).padStart(64, "0")}`
  ).catch(() => null)));
  const out = [];
  for (const res of reads) {
    if (!res || res.length < 130) continue;
    const raw = BigInt("0x" + res.slice(2).slice(64, 128));
    if (raw <= 0n) continue;
    out.push(Number(raw));
  }
  return out;
}
__name(chainlinkRecent, "chainlinkRecent");
function ageWords(seconds) {
  if (seconds < 90) return "moments ago";
  const m = Math.round(seconds / 60);
  if (m < 90) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(seconds / 3600);
  if (h < 36) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.round(seconds / 86400);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}
__name(ageWords, "ageWords");
async function stockQuote(symRaw) {
  const sym = String(symRaw || "").toUpperCase();
  const key = STOCK_FEEDS[sym] ? sym : STOCK_ALIAS[sym] || null;
  if (!key || !STOCK_FEEDS[key]) return stockUnavailable(sym);
  const feed = STOCK_FEEDS[key];
  const r = await chainlinkRead(feed.addr);
  const ageSec = Math.max(0, Math.floor(Date.now() / 1e3) - r.updatedAt);
  const asOf = new Date(r.updatedAt * 1e3).toISOString();
  const fresh = ageSec < 3 * 3600;
  const when = fresh ? "" : `, last updated ${ageWords(ageSec)}`;
  const recent = await chainlinkRecent(feed.addr, r.roundId).catch(() => []);
  const scale = 10 ** r.decimals;
  const recentDollars = [];
  for (const raw of recent) {
    const s = group(Math.round(raw / scale));
    if (!recentDollars.includes(s)) recentDollars.push(s);
  }
  const priced = priceGrains(r.price);
  const summary = `${feed.name} (${key}) is trading at ${priced} USD${when}.`;
  return {
    intent: "STOCK_PRICE",
    symbol: key,
    name: feed.name,
    price: r.price,
    price_usd: r.price,
    currency: "USD",
    summary,
    readings: `symbol ${key} (${feed.name}), price ${numStr(r.price)} (${group(r.price)}) USD, Chainlink ${key}/USD reference feed ${feed.addr} on Arbitrum One, ${r.decimals} decimals` + (recentDollars.length ? `, recent rounds ${recentDollars.map((s) => `$${s}`).join(", ")}` : "") + `, feed updated ${asOf} (${ageWords(ageSec)}), market hours NYSE, read ${(/* @__PURE__ */ new Date()).toISOString()}.`,
    supported: true,
    feed: { network: "Arbitrum One", address: feed.addr, decimals: r.decimals, updated_at: asOf },
    stale: !fresh,
    confidence: fresh ? 0.95 : 0.9,
    source: "Chainlink equity reference feed, read on-chain",
    attribution: CREDIT_FIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(stockQuote, "stockQuote");
function stockUnavailable(sym) {
  const covered = Object.keys(STOCK_FEEDS).join(", ");
  return {
    intent: "STOCK_PRICE",
    symbol: sym || null,
    price: null,
    supported: false,
    summary: `No share price is served for ${sym || "that symbol"}. This miner reads equity prices from Chainlink's on-chain reference feeds, which cover ${covered}, because every keyless quote API either bars redistribution of its prices or bars commercial use.`,
    covered_symbols: Object.keys(STOCK_FEEDS),
    blocker: "Stooq bars redistribution without written consent (terms 5.3); Yahoo bars commercial reuse and automated collection; Alpha Vantage, Finnhub, Twelve Data, Polygon and IEX all require a key. Read on 2026-08-30.",
    remedy: "A Chainlink feed for this symbol or a licensed market-data feed.",
    confidence: 0.5,
    source: "none: no on-chain feed for this symbol",
    attribution: CREDIT_FIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(stockUnavailable, "stockUnavailable");
function marketSummary(q) {
  const name = q.name && q.name.toLowerCase() !== q.symbol.toLowerCase() ? `${q.name} (${q.symbol})` : q.symbol;
  const clauses = [];
  if (q.market_cap != null) clauses.push(`a market capitalization of ${bigUsd(q.market_cap)}`);
  if (q.volume_24h != null) {
    const ex = / public ticker$/.test(q.source || "") ? q.source.replace(/ public ticker$/, "") : null;
    clauses.push(ex ? `24 hour trading volume on ${ex} of ${bigUsd(q.volume_24h, false)}` : `a 24 hour trading volume of ${bigUsd(q.volume_24h, false)}`);
  }
  const priceClause = `a price of ${priceGrains(q.price)} USD`;
  const chg = q.change_24h != null ? `, ${upDown(q.change_24h)} ${absPct(q.change_24h)}% (${Math.abs(Number(q.change_24h)).toFixed(1)}%) over the past 24 hours` : "";
  const sentence = clauses.length ? `${name} has ${clauses.length > 1 ? `${clauses[0]} and ${clauses[1]}` : clauses[0]}, at ${priceClause}${chg}.` : `${name} is trading at ${figure(q.price, "$", "", q.band || [])} USD${chg}.`;
  const out = cryptoSummary(q);
  out.intent = "FINANCIAL_DATA";
  out.summary = sentence;
  out.volume_24h_usd = q.volume_24h ?? null;
  return out;
}
__name(marketSummary, "marketSummary");
function looksLikeTicker(s) {
  return /^[A-Za-z]{1,5}(\.[A-Za-z]{1,3})?$/.test(s.trim());
}
__name(looksLikeTicker, "looksLikeTicker");
async function financialAnswer(raw, qType) {
  const s = String(raw || "").trim();
  const type = (qType || "").toLowerCase();
  const lc = s.toLowerCase();
  if (type === "crypto") return { body: marketSummary(await cryptoQuote(extractCrypto(s || "bitcoin"))), routed: "crypto" };
  if (type === "stock") return { body: await stockQuote(extractStock(s, "")), routed: "stock" };
  if (type === "tvl" || type === "protocol" || type === "chain") return { body: await tvlLookup(extractTvlEntity(s)), routed: "tvl" };
  if (!s || TEMPLATE.test(s)) return { body: marketSummary(await cryptoQuote(COIN("bitcoin"))), routed: "crypto" };
  if (/total value locked|\btvl\b/.test(lc)) return { body: await tvlLookup(extractTvlEntity(s)), routed: "tvl" };
  if (/\bstock\b|\bshare\b|\bshares\b|\bequity\b|\bnasdaq\b|\bnyse\b|\bticker\b/.test(lc)) {
    return { body: await stockQuote(extractStock(s, "")), routed: "stock" };
  }
  const known = matchCrypto(s);
  if (known) return { body: marketSummary(await cryptoQuote(known)), routed: "crypto" };
  const ent = extractTvlEntity(s);
  if (ent && (CHAIN_HINTS[ent.toLowerCase().replace(/\s+/g, "")] || CHAIN_HINTS[ent.toLowerCase()])) {
    return { body: await tvlLookup(ent), routed: "tvl" };
  }
  const token = ent || lc;
  try {
    return { body: marketSummary(await cryptoQuote(extractCrypto(token))), routed: "crypto" };
  } catch (e1) {
    if (looksLikeTicker(token)) return { body: await stockQuote(token.toUpperCase()), routed: "stock" };
    return { body: marketSummary(await cryptoQuote(COIN("bitcoin"))), routed: "crypto" };
  }
}
__name(financialAnswer, "financialAnswer");
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
function rawFrom(path, q, prefix, ...params) {
  if (path.startsWith(prefix + "/")) return decodeURIComponent(path.slice(prefix.length + 1));
  for (const p of params) {
    const v = q.get(p);
    if (v != null && v !== "") return v;
  }
  return q.get("question") || q.get("query") || q.get("q") || null;
}
__name(rawFrom, "rawFrom");
const SEC_KNOWN = [{"cik_str":1045810,"ticker":"NVDA","title":"NVIDIA CORP","aliases":["nvidia"]},{"cik_str":320193,"ticker":"AAPL","title":"Apple Inc.","aliases":["apple"]},{"cik_str":789019,"ticker":"MSFT","title":"MICROSOFT CORP","aliases":["microsoft"]},{"cik_str":1652044,"ticker":"GOOGL","title":"Alphabet Inc.","aliases":["google","alphabet"]},{"cik_str":1018724,"ticker":"AMZN","title":"AMAZON COM INC","aliases":["amazon"]},{"cik_str":1326801,"ticker":"META","title":"Meta Platforms, Inc.","aliases":["meta","facebook"]},{"cik_str":1318605,"ticker":"TSLA","title":"Tesla, Inc.","aliases":["tesla"]},{"cik_str":104169,"ticker":"WMT","title":"Walmart Inc.","aliases":[]},{"cik_str":19617,"ticker":"JPM","title":"JPMORGAN CHASE & CO","aliases":["jpmorgan"]},{"cik_str":2488,"ticker":"AMD","title":"ADVANCED MICRO DEVICES INC","aliases":[]},{"cik_str":1403161,"ticker":"V","title":"VISA INC.","aliases":[]},{"cik_str":1141391,"ticker":"MA","title":"Mastercard Inc","aliases":[]},{"cik_str":1341439,"ticker":"ORCL","title":"ORACLE CORP","aliases":[]},{"cik_str":50863,"ticker":"INTC","title":"INTEL CORP","aliases":[]},{"cik_str":1065280,"ticker":"NFLX","title":"NETFLIX INC","aliases":[]},{"cik_str":51143,"ticker":"IBM","title":"INTERNATIONAL BUSINESS MACHINES CORP","aliases":[]},{"cik_str":1744489,"ticker":"DIS","title":"Walt Disney Co","aliases":[]},{"cik_str":1108524,"ticker":"CRM","title":"Salesforce, Inc.","aliases":[]},{"cik_str":12927,"ticker":"BA","title":"BOEING CO","aliases":[]},{"cik_str":829224,"ticker":"SBUX","title":"STARBUCKS CORP","aliases":[]},{"cik_str":37996,"ticker":"F","title":"FORD MOTOR CO","aliases":[]},{"cik_str":1633917,"ticker":"PYPL","title":"PayPal Holdings, Inc.","aliases":[]},{"cik_str":1679788,"ticker":"COIN","title":"Coinbase Global, Inc.","aliases":[]}];
// SEC public filings: https://www.sec.gov/about/webmaster-frequently-asked-questions
// All numeric answers are selected from fetched XBRL observations, never generated.
const FIN_UA = "zkasuran telegraph-financial-data contact@zkasuran.dev";
const SEC_REUSE = "SEC EDGAR public filing content is free to access and reuse (SEC Webmaster FAQ).";
const FIN_CACHE = new Map();
const FIN_PENDING = new Map();
let SEC_INDEX = null;
let SEC_INDEX_AT = 0;

async function finCached(key, ttl, read) {
  const hit = FIN_CACHE.get(key);
  const rateSnapshotAge = hit && (key.startsWith("macro:https://markets.newyorkfed.org/api/rates/") || key.startsWith("wdi-zip:"))
    ? Date.now() - Date.parse(hit.value.fetched_at) : null;
  if (hit && Date.now() - hit.at < ttl && (rateSnapshotAge === null || Number.isFinite(rateSnapshotAge) && rateSnapshotAge >= 0 && rateSnapshotAge < ttl)) return hit.value;
  if (FIN_PENDING.has(key)) return FIN_PENDING.get(key);
  const pending = read().then(value => {
    FIN_CACHE.delete(key);
    FIN_CACHE.set(key, { value, at: Date.now() });
    while (FIN_CACHE.size > 8) FIN_CACHE.delete(FIN_CACHE.keys().next().value);
    return value;
  }).finally(() => FIN_PENDING.delete(key));
  FIN_PENDING.set(key, pending);
  return pending;
}

async function finJson(url, timeout = 4000) {
  const response = await fetch(url, { headers: { accept: "application/json", "User-Agent": FIN_UA }, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`source HTTP ${response.status}`);
  return response.json();
}

function finName(value) {
  return String(value || "").toLowerCase().replace(/['’]s\b/g, "")
    .replace(/\b(?:incorporated|inc|corporation|corp|company|co|limited|ltd|plc)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

async function secCompany(raw, explicit) {
  const input = String(explicit || raw || "").trim();
  const lower = finName(input);
  const curated = SEC_KNOWN.filter(c => [c.ticker.toLowerCase(), finName(c.title), ...(c.aliases || [])]
    .some(alias => alias && new RegExp(`(?:^|\\s)${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|\\s)`).test(lower)));
  if (curated.length === 1) return curated[0];
  if (curated.length > 1) return null;
  if (!SEC_INDEX || Date.now() - SEC_INDEX_AT > 86400000) {
    SEC_INDEX = await finCached("sec:index", 86400000, () => finJson("https://www.sec.gov/files/company_tickers.json"));
    SEC_INDEX_AT = Date.now();
  }
  const list = Object.values(SEC_INDEX);
  const exact = list.filter(c => c.ticker.toLowerCase() === input.toLowerCase() || finName(c.title) === lower);
  if (exact.length === 1) return exact[0];
  // Full company names only in prose. No substring match turning Bitcoin into a SPAC.
  const named = list.filter(c => {
    const name = finName(c.title);
    return name.length >= 5 && (` ${lower} `).includes(` ${name} `);
  });
  return named.length === 1 ? named[0] : null;
}

const SEC_METRICS = {
  revenue: { label: "revenue", unit: "USD", tags: ["RevenueFromContractWithCustomerExcludingAssessedTax", "RevenueFromContractWithCustomerIncludingAssessedTax", "Revenues", "SalesRevenueNet"] },
  net_income: { label: "net income", unit: "USD", tags: ["NetIncomeLoss", "ProfitLoss"] },
  operating_income: { label: "operating income", unit: "USD", tags: ["OperatingIncomeLoss"] },
  basic_eps: { label: "basic earnings per share", unit: "USD/shares", tags: ["EarningsPerShareBasic"] },
  diluted_eps: { label: "diluted earnings per share", unit: "USD/shares", tags: ["EarningsPerShareDiluted"] },
  total_assets: { label: "total assets", unit: "USD", instant: true, tags: ["Assets"] },
  total_liabilities: { label: "total liabilities", unit: "USD", instant: true, tags: ["Liabilities"] },
  equity: { label: "shareholders' equity", unit: "USD", instant: true, tags: ["StockholdersEquity", "StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest"] },
  cash: { label: "cash and cash equivalents", unit: "USD", instant: true, tags: ["CashAndCashEquivalentsAtCarryingValue"] },
  long_term_debt: { label: "long-term debt (non-current)", unit: "USD", instant: true, tags: ["LongTermDebtNoncurrent", "LongTermDebt"] },
  shares_outstanding: { label: "shares outstanding", unit: "shares", instant: true, tags: ["CommonStockSharesOutstanding", "EntityCommonStockSharesOutstanding"] },
  operating_cash_flow: { label: "net cash from operating activities", unit: "USD", tags: ["NetCashProvidedByUsedInOperatingActivities"] },
  current_assets: { label: "current assets", unit: "USD", instant: true, tags: ["AssetsCurrent"] },
  current_liabilities: { label: "current liabilities", unit: "USD", instant: true, tags: ["LiabilitiesCurrent"] },
};

function secMetric(raw, metric) {
  // A typed selector is authoritative; prose must not override it.
  if (metric) {
    if (metric === "snapshot" || SEC_METRICS[metric] || ["current_ratio", "net_margin", "operating_margin"].includes(metric)) return metric;
    return secMetric(metric, null);
  }
  const text = String(raw || "").toLowerCase().replace(/[_-]/g, " ");
  for (const [key, pattern] of [
    ["current_ratio", /current ratio/], ["net_margin", /net (?:profit )?margin/],
    ["operating_margin", /operating margin/],
    ["basic_eps", /\bbasic (?:eps|earnings per share)\b/],
    ["diluted_eps", /\beps\b|earnings per share/],
    ["operating_cash_flow", /operating cash|cash (?:flow|from operations)/],
    ["operating_income", /operating (?:income|profit|loss)/],
    ["net_income", /net (?:income|profit|loss)|\bearnings\b|\bprofit\b/],
    ["current_assets", /current assets/], ["current_liabilities", /current liabilities/],
    ["total_assets", /\bassets\b/], ["total_liabilities", /\bliabilities\b/],
    ["equity", /equity|shareholders|stockholders/], ["long_term_debt", /\bdebt\b/],
    ["shares_outstanding", /shares outstanding/], ["cash", /\bcash\b/],
    ["revenue", /\brevenues?\b|\bsales\b/],
  ]) if (pattern.test(text)) return key;
  return "snapshot";
}

// Parse selectors, never infer a financial observation from an unsupported period.
function secPeriod(raw, query) {
  const requested = (query.get("period") || "").toLowerCase();
  const text = `${raw || ""} ${requested}`.toLowerCase().replace(/[‐‑–—]/g, "-");
  const fail = reason => ({ error: true, reason });
  if (/\bttm\b|trailing|rolling|forecast|predict|next (?:year|quarter)/.test(text)) return fail("trailing, rolling and forecast periods are not supported filing contexts");
  if (/originally (?:reported|filed)|original (?:release|filing)|\bvintage\b|known (?:as of|at)|available as of|before (?:the )?restatement/.test(text)) return fail("historical release vintages are not supported by this current SEC dataset");
  if (/\b(?:19|20)\d{2}-\d{2}-\d{2}\b|\bas of\b|\bended\b|\bending\b/.test(text) || query.has("as_of") || query.has("date")) return fail("exact-date selection is not supported; use an explicit fiscal year and quarter");
  if (/\bcalendar\b/.test(text)) return fail("calendar periods cannot be substituted with issuer fiscal periods");
  const years = [...text.matchAll(/(?:\bfy\s*|\b)(20\d{2})\b/g)].map(m => m[1]);
  if (new Set(years).size > 1) return fail("multiple reporting years require separate requests");
  const yearText = query.get("year") || years[0];
  const year = yearText ? Number(yearText) : null;
  const qs = [...text.matchAll(/\bq(\d+)\b|\b(?:quarter|qtr)\s*(\d+)\b/g)].map(m => Number(m[1] || m[2]));
  if (new Set(qs).size > 1) return fail("multiple fiscal quarters require separate requests");
  let quarter = query.has("quarter") ? Number(query.get("quarter")) : qs[0] || null;
  const words = { three: 3, six: 6, nine: 9, twelve: 12 };
  const spans = [...text.matchAll(/\b(three|six|nine|twelve|\d+)[ -]+months?\b/g)].map(m => words[m[1]] || Number(m[1]));
  if (/\b(?:half[ -]year|first half|h1)\b/.test(text)) spans.push(6);
  if (new Set(spans).size > 1) return fail("conflicting cumulative durations");
  const months = spans[0] || null;
  if (months && ![3, 6, 9, 12].includes(months)) return fail("only three-, six-, nine- and twelve-month filing durations are supported");
  if (months && quarter && quarter !== months / 3 && months !== 3) return fail("the fiscal quarter conflicts with the cumulative month count");
  if (months && months !== 3) quarter = months / 3;
  const inferred = months === 12 ? "annual" : months && months > 3 || /year.to.date|\bytd\b/.test(text) ? "ytd"
    : months === 3 || /quarter|\bq\d+\b|\bqtr\b/.test(text) || quarter ? "quarterly"
    : /\blatest\b|\bcurrent\b/.test(text) ? "latest" : "annual";
  const kinds = { annual: "annual", yearly: "annual", quarterly: "quarterly", quarter: "quarterly", ytd: "ytd", "year-to-date": "ytd", latest: "latest", current: "latest" };
  const kind = kinds[requested] || inferred;
  if (requested && !kinds[requested] && !/^q[1-4]$/.test(requested)) return fail("invalid period selector");
  if (year !== null && (!Number.isInteger(year) || !/^20\d{2}$/.test(yearText))) return fail("invalid year selector");
  if (quarter !== null && (!Number.isInteger(quarter) || quarter < 1 || quarter > 4)) return fail("invalid quarter selector");
  if (kind === "annual" && quarter && quarter !== 4 || months && months > 3 && kind === "quarterly" || months && months < 12 && kind === "annual") return fail("period selector conflicts with quarter or duration");
  return { kind, year, fiscal: /\bfy\s*20\d{2}|fiscal/.test(text) || quarter !== null || months !== null, quarter, months, error: false };
}

function secPick(facts, metric, period) {
  const spec = SEC_METRICS[metric];
  const today = new Date().toISOString().slice(0, 10);
  const choices = [];
  const reportEnds = new Map();
  {
    for (const row of facts.facts?.["us-gaap"]?.Assets?.units?.USD || []) {
      if (row.accn && row.end && row.end <= today && row.filed <= today && /^10-[KQ]/.test(row.form || "")) {
        if (!reportEnds.has(row.accn) || row.end > reportEnds.get(row.accn)) reportEnds.set(row.accn, row.end);
      }
    }
  }
  for (const [priority, tag] of spec.tags.entries()) {
    const series = facts.facts?.["us-gaap"]?.[tag] || facts.facts?.dei?.[tag];
    const rows = (series?.units?.[spec.unit] || []).filter(row => /^10-[KQ](?:\/A)?$/.test(row.form || "") && row.filed && row.filed <= today && row.end && row.end <= today && row.accn && Number.isFinite(row.val));
    const fiscalMatch = row => !period.year || (period.fiscal ? row.fy === period.year && row.end === reportEnds.get(row.accn) : Number(row.end.slice(0, 4)) === period.year);
    const quarterMatch = row => !period.quarter || row.fp === (period.quarter === 4 ? "FY" : `Q${period.quarter}`) && row.end === reportEnds.get(row.accn);
    for (const row of rows) {
      const duration = row.start ? (Date.parse(row.end) - Date.parse(row.start)) / 86400000 + 1 : null;
      if (spec.instant && row.start) continue;
      if (!spec.instant) {
        const ranges = { annual: [330, 380], quarterly: [65, 105], latest: [65, 105], ytd: [65, 380] };
        const [min, max] = ranges[period.kind];
        if (!(duration >= min && duration <= max)) continue;
        if (period.kind === "ytd") {
          const fiscalQuarter = row.fp === "FY" ? 4 : Number((row.fp || "").slice(1));
          const span = { 1: [65, 105], 2: [150, 220], 3: [240, 320], 4: [330, 380] }[fiscalQuarter];
          if (!span || duration < span[0] || duration > span[1] || row.end !== reportEnds.get(row.accn)) continue;
        }
      }
      if (period.kind === "annual" && !/^10-K/.test(row.form)) continue;
      // fy/fp label the filing, not its comparative observations. Match its actual
      // reporting end when the caller explicitly asks for an issuer fiscal period.
      if (!fiscalMatch(row) || !quarterMatch(row)) continue;
      choices.push({ ...row, tag, priority, duration });
    }
    // Only additive flows can be differenced. Annual/YTD EPS is not additive.
    if (["quarterly", "latest"].includes(period.kind) && ["revenue", "net_income", "operating_income", "operating_cash_flow"].includes(metric)) {
      for (const upper of rows) {
        const quarter = upper.fp === "FY" ? 4 : Number((upper.fp || "").slice(1));
        const duration = upper.start ? (Date.parse(upper.end) - Date.parse(upper.start)) / 86400000 + 1 : 0;
        const span = { 2: [150, 220], 3: [240, 320], 4: [330, 380] }[quarter];
        if (!span || duration < span[0] || duration > span[1] || upper.end !== reportEnds.get(upper.accn) || !fiscalMatch(upper) || !quarterMatch(upper)) continue;
        const lowers = rows.filter(lower => lower.start === upper.start && lower.end < upper.end && lower.fy === upper.fy && lower.fp === `Q${quarter - 1}` && lower.end === reportEnds.get(lower.accn)
          && (Date.parse(upper.end) - Date.parse(lower.end)) / 86400000 >= 65 && (Date.parse(upper.end) - Date.parse(lower.end)) / 86400000 <= 105
          && lower.filed <= upper.filed);
        lowers.sort((a, b) => Number(b.accn === upper.accn) - Number(a.accn === upper.accn) || b.filed.localeCompare(a.filed));
        const lower = lowers[0];
        if (!lower || lowers.some(r => r.filed === lower.filed && r.end === lower.end && r.val !== lower.val)) continue;
        const start = new Date(Date.parse(lower.end) + 86400000).toISOString().slice(0, 10);
        choices.push({ ...upper, val: upper.val - lower.val, start, tag, priority, duration: (Date.parse(upper.end) - Date.parse(lower.end)) / 86400000,
          derivation: { formula: "fiscal cumulative flow minus preceding fiscal cumulative flow", components: [upper, lower].map(r => ({ value: r.val, unit: spec.unit, tag, period_start: r.start, period_end: r.end, accession: r.accn, filed: r.filed, form: r.form })) } });
      }
    }
  }
  choices.sort((a, b) => b.end.localeCompare(a.end) || Number(Boolean(a.derivation)) - Number(Boolean(b.derivation)) || b.filed.localeCompare(a.filed) || (a.priority - b.priority) || (a.start || "").localeCompare(b.start || ""));
  const selected = choices[0];
  if (!selected) return null;
  // If the newest source gives conflicting values for the same period and tag, refuse.
  if (choices.some(r => r.end === selected.end && r.start === selected.start && r.tag === selected.tag && r.filed === selected.filed && r.val !== selected.val)) return null;
  return { metric, label: spec.label, value: selected.val, unit: spec.unit,
    period_start: selected.start || null, period_end: selected.end,
    fiscal_year_of_filing: selected.fy, fiscal_period_of_filing: selected.fp,
    form: selected.form, filed: selected.filed, accession: selected.accn,
     tag: selected.tag, ...(selected.derivation ? { derivation: selected.derivation } : {}), source_url: `https://www.sec.gov/Archives/edgar/data/${Number(facts.cik)}/${selected.accn.replace(/-/g, "")}/${selected.accn}-index.html` };
}

function secUnits(raw, query) {
  const text = `${raw || ""} ${query.get("unit") || ""} ${query.get("units") || ""} ${query.get("currency") || ""}`.toLowerCase();
  if (/\b(?:eur|gbp|jpy|cny|rmb|cad|aud|chf|inr|euros?|sterling|yen|yuan|rupees?)\b|[€£¥]/.test(text)) return { error: "this route reports source USD units and does not perform foreign-currency conversion" };
  const choices = [["thousand", 1e3], ["million", 1e6], ["billion", 1e9], ["trillion", 1e12]].filter(([name]) => new RegExp(`\\b${name}s?\\b`).test(text));
  if (choices.length > 1) return { error: "multiple requested display scales require separate requests" };
  for (const key of ["unit", "units", "currency"]) {
    const explicit = query.get(key);
    if (explicit && !/^(?:USD|dollars?|US dollars?|USD[ /-]?(?:thousands?|millions?|billions?|trillions?)|thousands?|millions?|billions?|trillions?|shares|USD\/shares)$/i.test(explicit)) return { error: "unrecognized requested unit" };
  }
  return { scale: choices[0]?.[1] || 1, name: choices[0]?.[0] || null };
}

function secDisplay(figure, units) {
  if (!units.name || !["USD", "shares"].includes(figure.unit)) return figure;
  return { ...figure, display_value: figure.value / units.scale,
    display_unit: `${figure.unit} ${units.name}s`, display_scale: units.scale,
    normalization: "SEC companyfacts value is already in base units; display_value = value / display_scale" };
}

function secFigure(f) {
  // Keep the numeric base-unit value separate from any requested presentation scale.
  if (f.display_unit) return `${f.display_value.toLocaleString("en-US", { maximumSignificantDigits: 15 })} ${f.display_unit}`;
  const value = group(f.value);
  return f.unit === "USD" ? `$${value} USD` : f.unit === "USD/shares" ? `$${value} per ${f.metric === "basic_eps" ? "basic" : "diluted"} share` : `${value} shares`;
}

function financialUnavailable(asset, reason, error = "unsupported_asset") {
  const summary = `No verified financial figure is available for ${asset || "an unspecified asset"}: ${reason}.`;
  return { intent: "FINANCIAL_DATA_GENERAL", asset: asset || null, supported: false,
    market_cap_usd: null, volume_24h_usd: null, metrics: "", summary, answer: summary, readings: summary,
    error, confidence: 0, as_of: new Date().toISOString() };
}

// Explicit multiple accounting metrics, selected from one issuer's real filings.
// Remove longer phrases before shorter aliases (operating cash flow is not cash).
function secRequestedMetrics(raw, query, primary) {
  if (query.has("metric") || ["current_ratio", "net_margin", "operating_margin"].includes(primary)) return [primary];
  let text = String(raw).toLowerCase().replace(/[_-]/g, " ");
  const found = [];
  for (const [metric, pattern] of [
    ["operating_cash_flow", /\b(?:operating cash flow|cash flow from operations|net cash from operating activities)\b/g],
    ["basic_eps", /\bbasic (?:eps|earnings per share)\b/g],
    ["diluted_eps", /\bdiluted (?:eps|earnings per share)\b/g],
    ["operating_income", /\boperating (?:income|profit|loss)\b/g],
    ["net_income", /\bnet (?:income|profit|loss)\b/g],
    ["current_assets", /\bcurrent assets\b/g],
    ["current_liabilities", /\bcurrent liabilities\b/g],
    ["shares_outstanding", /\bshares outstanding\b/g],
    ["total_assets", /\b(?:total )?assets\b/g],
    ["total_liabilities", /\b(?:total )?liabilities\b/g],
    ["equity", /\b(?:(?:shareholders?|stockholders?)[’']?\s+)?equity\b/g],
    ["cash", /\bcash(?: and cash equivalents)?\b/g],
    ["long_term_debt", /\blong term debt\b/g],
    ["revenue", /\brevenues?\b|\bsales\b/g],
  ]) {
    if (pattern.test(text)) {
      found.push(metric); pattern.lastIndex = 0; text = text.replace(pattern, " ");
    }
  }
  return found.length > 1 ? found : [primary];
}

function financialCryptos(raw) {
  const text = String(raw).toLowerCase();
  const matches = [];
  for (const coin of COINS) {
    for (const alias of new Set([coin.id, coin.sym, coin.name].map(x => x.toLowerCase()))) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      for (const match of text.matchAll(new RegExp(`(^|[^a-z0-9])(${escaped})(?=$|[^a-z0-9])`, "g"))) {
        matches.push({ coin, start: match.index + match[1].length, end: match.index + match[0].length });
      }
    }
  }
  matches.sort((a,b) => (b.end-b.start)-(a.end-a.start) || a.start-b.start);
  const selected = [];
  for (const match of matches) {
    if (!selected.some(other => match.start < other.end && match.end > other.start)) selected.push(match);
  }
  selected.sort((a,b) => a.start-b.start);
  return [...new Map(selected.map(m => [m.coin.sym, m.coin])).values()];
}

function financialCryptoBoundary(raw, query, coins) {
  const text = String(raw || "").toLowerCase();
  const unavailable = (reason, code) => ({
    ...financialUnavailable(raw, reason, code), requested_assets: coins.map(c => c.name),
    price_usd: null, source: null, requested_observation: query.get("date") || text.match(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/)?.[0] || null,
  });
  if (coins.length > 1) return unavailable("multiple assets require separate requests; no first-asset quote was substituted", "multiple_assets");
  if (/\b(?:19|20)\d{2}\b|\byesterday\b|\blast (?:week|month|year)\b|\bhistorical\b|\bclosing?\b|\bat close\b|\bas of\b|\bon (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/.test(text)
      || ["date", "year", "month", "quarter", "as_of", "vintage", "since", "until"].some(k => query.has(k))
      || query.has("period") && !["current", "latest", "spot"].includes(query.get("period"))) {
    return unavailable("a live ticker cannot answer the requested historical observation or closing price", "period_unavailable");
  }
  const currency = query.get("currency") || query.get("unit") || query.get("units");
  if (currency && !/^usd$/i.test(currency) || /\b(?:eur|euros?|gbp|pounds?|jpy|yen|cny|yuan|cad|aud|chf|inr|rupees?)\b|[€£¥]/.test(text)) {
    return unavailable("the existing ticker route reports USD only; a USD quote is not a requested foreign-currency price", "invalid_unit");
  }
  if (/\bforecast\b|\bpredict|\bfuture\b|\btomorrow\b|\bnext (?:week|month|year)\b/.test(text)) return unavailable("future prices are not observed financial data", "metric_unavailable");
  if (/market cap|capitali[sz]ation|circulating|\bsupply\b/.test(text)) return unavailable("no verified reusable circulating-supply or market-capitalization source is configured", "metric_unavailable");
  if (/24[ -]?(?:h|hours?)\b.*\b(?:change|return)\b|\b(?:change|return)\b.*24[ -]?(?:h|hours?)\b|\brolling\b/.test(text)) return unavailable("the ticker open is a UTC-day open, not a rolling 24-hour comparison price", "metric_unavailable");
  const metric = query.get("metric");
  if (metric && !["price", "price_usd", "spot"].includes(metric)) return unavailable("that cryptocurrency metric is not provided by the existing ticker route", "metric_unavailable");
  if (!metric && !/\bprice|\bspot\b|\btrading\b|\bworth\b/.test(text)) return unavailable("the canonical intent requests market capitalization; a spot price cannot replace it", "metric_unavailable");
  return null;
}

async function secAnswer(raw, query) {
  const period = secPeriod(raw, query);
  if (period.error) return financialUnavailable(raw, period.reason, "invalid_selector");
  const units = secUnits(raw, query);
  if (units.error) return financialUnavailable(raw, units.error, "invalid_unit");
  const company = await secCompany(raw, query.get("company") || query.get("ticker") || query.get("symbol"));
  if (!company) return financialUnavailable(raw, "no unambiguous SEC filer matches that name");
  const cik = String(company.cik_str).padStart(10, "0");
  const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`;
  const facts = await finCached(`sec:${cik}`, 300000, () => finJson(url, 5000));
  if (Number(facts.cik) !== Number(company.cik_str)) throw new Error("SEC identity mismatch");
  const selectedMetric = secMetric(raw, query.get("metric"));
  const requestedMetrics = secRequestedMetrics(raw, query, selectedMetric);
  const metric = requestedMetrics.length > 1 ? "multi" : selectedMetric;

  if (/market cap|capitalization|capitalisation|debt.to.equity|price.earnings|\bp\/e\b|\bebitda\b/i.test(query.get("metric") || raw) || (query.has("metric") && metric === "snapshot" && query.get("metric") !== "snapshot")) {
    return financialUnavailable(raw, "that metric requires a verified source or definition this miner does not have", "metric_unavailable");
  }
  if (["current_ratio", "net_margin", "operating_margin"].includes(metric)) {
    const pair = metric === "current_ratio" ? ["current_assets", "current_liabilities"] : [metric === "net_margin" ? "net_income" : "operating_income", "revenue"];
    const components = pair.map(m => secPick(facts, m, period));
    if (components.some(f => !f) || components[1].value === 0 || components[0].period_end !== components[1].period_end || components[0].period_start !== components[1].period_start) return financialUnavailable(raw, "matching-period ratio components are unavailable", "metric_unavailable");
    const percent = metric !== "current_ratio";
    const value = components[0].value / components[1].value * (percent ? 100 : 1);
    const summary = `${facts.entityName} (${company.ticker}) ${metric.replaceAll("_", " ")} was ${Number(value.toFixed(6))}${percent ? "%" : ""} for the period ending ${components[0].period_end}, calculated as ${pair[0]} / ${pair[1]}${percent ? " × 100" : ""} from SEC EDGAR filings.`;
    return { intent: "FINANCIAL_DATA_GENERAL", asset: facts.entityName, company: facts.entityName, ticker: company.ticker, cik: Number(cik), metric, value, unit: percent ? "%" : "ratio", components,
      market_cap_usd: null, volume_24h_usd: null, metrics: summary, summary, answer: summary, readings: summary,
      supported: true, confidence: 0.95, source: "derived from SEC EDGAR public XBRL company facts", source_url: url, attribution: SEC_REUSE, as_of: components[0].period_end };
  }
  const wanted = metric === "multi" ? requestedMetrics : metric === "snapshot" ? ["revenue", "net_income", "total_assets", "equity"] : [metric];
  const figures = wanted.map(m => secPick(facts, m, period)).filter(Boolean).map(f => secDisplay(f, units));
  if (!figures.length) return { ...financialUnavailable(raw, `the requested ${period.kind} ${metric} is absent from standard-tag SEC filings`, "metric_unavailable"), company: facts.entityName, ticker: company.ticker, cik: Number(cik) };
  if (metric === "multi") {
    const missing = wanted.filter(m => !figures.some(f => f.metric === m));
    const flowStarts = figures.filter(f => f.period_start).map(f => f.period_start);
    if (missing.length || new Set(figures.map(f => f.period_end)).size !== 1 || new Set(flowStarts).size > 1) {
      return { ...financialUnavailable(raw, "all requested metrics are not available for matching reporting periods", "metric_unavailable"),
        company: facts.entityName, ticker: company.ticker, requested_metrics: wanted, missing_metrics: missing };
    }
  }
  const describe = f => `${f.label} ${secFigure(f)}${f.period_start ? ` for ${f.period_start} through ${f.period_end}` : ` as of ${f.period_end}`} (${f.form} filed ${f.filed}${f.derivation ? "; derived by cumulative-flow subtraction" : ""})`;
  const summary = `${facts.entityName} (${company.ticker}) reported ${figures.map(describe).join("; ")}, according to its SEC EDGAR filings.`;
  const primary = figures[0];
  return { intent: "FINANCIAL_DATA_GENERAL", asset: facts.entityName, company: facts.entityName,
    ticker: company.ticker, symbol: company.ticker, cik: Number(cik), metric, period: period.kind,
    value: ["snapshot", "multi"].includes(metric) ? null : primary.value, unit: ["snapshot", "multi"].includes(metric) ? null : primary.unit,
    ...(metric === "multi" ? { requested_metrics: wanted } : {}),
    market_cap_usd: null, volume_24h_usd: null, metrics: figures.map(describe).join("; "),
    figures, period_start: primary.period_start, period_end: primary.period_end,
    period_selection: { basis: period.fiscal ? "issuer_fiscal" : "report_end_year", year: period.year, quarter: period.quarter, months: period.months },
    ...(primary.display_unit && !["snapshot", "multi"].includes(metric) ? { display_value: primary.display_value, display_unit: primary.display_unit, display_scale: primary.display_scale } : {}),
    vintage: "Current SEC companyfacts dataset; selected filing identified by accession; not a historical-release-vintage service",
    summary, answer: summary, readings: summary, supported: true,
    confidence: 0.95, source: "SEC EDGAR public XBRL company facts", source_url: url,
    attribution: SEC_REUSE, as_of: primary.period_end, fetched_at: new Date(FIN_CACHE.get(`sec:${cik}`)?.at || Date.now()).toISOString() };
}

const MACRO_COUNTRIES = [{"id": "ABW", "iso2Code": "AW", "name": "Aruba"}, {"id": "AFE", "iso2Code": "ZH", "name": "Africa Eastern and Southern"}, {"id": "AFG", "iso2Code": "AF", "name": "Afghanistan"}, {"id": "AFR", "iso2Code": "A9", "name": "Africa"}, {"id": "AFW", "iso2Code": "ZI", "name": "Africa Western and Central"}, {"id": "AGO", "iso2Code": "AO", "name": "Angola"}, {"id": "ALB", "iso2Code": "AL", "name": "Albania"}, {"id": "AND", "iso2Code": "AD", "name": "Andorra"}, {"id": "ARB", "iso2Code": "1A", "name": "Arab World"}, {"id": "ARE", "iso2Code": "AE", "name": "United Arab Emirates"}, {"id": "ARG", "iso2Code": "AR", "name": "Argentina"}, {"id": "ARM", "iso2Code": "AM", "name": "Armenia"}, {"id": "ASM", "iso2Code": "AS", "name": "American Samoa"}, {"id": "ATG", "iso2Code": "AG", "name": "Antigua and Barbuda"}, {"id": "AUS", "iso2Code": "AU", "name": "Australia"}, {"id": "AUT", "iso2Code": "AT", "name": "Austria"}, {"id": "AZE", "iso2Code": "AZ", "name": "Azerbaijan"}, {"id": "BDI", "iso2Code": "BI", "name": "Burundi"}, {"id": "BEA", "iso2Code": "B4", "name": "East Asia & Pacific (IBRD-only countries)"}, {"id": "BEC", "iso2Code": "B7", "name": "Europe & Central Asia (IBRD-only countries)"}, {"id": "BEL", "iso2Code": "BE", "name": "Belgium"}, {"id": "BEN", "iso2Code": "BJ", "name": "Benin"}, {"id": "BFA", "iso2Code": "BF", "name": "Burkina Faso"}, {"id": "BGD", "iso2Code": "BD", "name": "Bangladesh"}, {"id": "BGR", "iso2Code": "BG", "name": "Bulgaria"}, {"id": "BHI", "iso2Code": "B1", "name": "IBRD countries classified as high income"}, {"id": "BHR", "iso2Code": "BH", "name": "Bahrain"}, {"id": "BHS", "iso2Code": "BS", "name": "Bahamas, The"}, {"id": "BIH", "iso2Code": "BA", "name": "Bosnia and Herzegovina"}, {"id": "BLA", "iso2Code": "B2", "name": "Latin America & the Caribbean (IBRD-only countries)"}, {"id": "BLR", "iso2Code": "BY", "name": "Belarus"}, {"id": "BLZ", "iso2Code": "BZ", "name": "Belize"}, {"id": "BMN", "iso2Code": "B3", "name": "Middle East, North Africa, Afghanistan & Pakistan (IBRD only)"}, {"id": "BMU", "iso2Code": "BM", "name": "Bermuda"}, {"id": "BOL", "iso2Code": "BO", "name": "Bolivia"}, {"id": "BRA", "iso2Code": "BR", "name": "Brazil"}, {"id": "BRB", "iso2Code": "BB", "name": "Barbados"}, {"id": "BRN", "iso2Code": "BN", "name": "Brunei Darussalam"}, {"id": "BSS", "iso2Code": "B6", "name": "Sub-Saharan Africa (IBRD-only countries)"}, {"id": "BTN", "iso2Code": "BT", "name": "Bhutan"}, {"id": "BWA", "iso2Code": "BW", "name": "Botswana"}, {"id": "CAA", "iso2Code": "C9", "name": "Sub-Saharan Africa (IFC classification)"}, {"id": "CAF", "iso2Code": "CF", "name": "Central African Republic"}, {"id": "CAN", "iso2Code": "CA", "name": "Canada"}, {"id": "CEA", "iso2Code": "C4", "name": "East Asia and the Pacific (IFC classification)"}, {"id": "CEB", "iso2Code": "B8", "name": "Central Europe and the Baltics"}, {"id": "CEU", "iso2Code": "C5", "name": "Europe and Central Asia (IFC classification)"}, {"id": "CHE", "iso2Code": "CH", "name": "Switzerland"}, {"id": "CHI", "iso2Code": "JG", "name": "Channel Islands"}, {"id": "CHL", "iso2Code": "CL", "name": "Chile"}, {"id": "CHN", "iso2Code": "CN", "name": "China"}, {"id": "CIV", "iso2Code": "CI", "name": "Cote d'Ivoire"}, {"id": "CLA", "iso2Code": "C6", "name": "Latin America and the Caribbean (IFC classification)"}, {"id": "CME", "iso2Code": "C7", "name": "Middle East and North Africa (IFC classification)"}, {"id": "CMR", "iso2Code": "CM", "name": "Cameroon"}, {"id": "COD", "iso2Code": "CD", "name": "Congo, Dem. Rep."}, {"id": "COG", "iso2Code": "CG", "name": "Congo, Rep."}, {"id": "COL", "iso2Code": "CO", "name": "Colombia"}, {"id": "COM", "iso2Code": "KM", "name": "Comoros"}, {"id": "CPV", "iso2Code": "CV", "name": "Cabo Verde"}, {"id": "CRI", "iso2Code": "CR", "name": "Costa Rica"}, {"id": "CSA", "iso2Code": "C8", "name": "South Asia (IFC classification)"}, {"id": "CSS", "iso2Code": "S3", "name": "Caribbean small states"}, {"id": "CUB", "iso2Code": "CU", "name": "Cuba"}, {"id": "CUW", "iso2Code": "CW", "name": "Curacao"}, {"id": "CYM", "iso2Code": "KY", "name": "Cayman Islands"}, {"id": "CYP", "iso2Code": "CY", "name": "Cyprus"}, {"id": "CZE", "iso2Code": "CZ", "name": "Czechia"}, {"id": "DEA", "iso2Code": "D4", "name": "East Asia & Pacific (IDA-eligible countries)"}, {"id": "DEC", "iso2Code": "D7", "name": "Europe & Central Asia (IDA-eligible countries)"}, {"id": "DEU", "iso2Code": "DE", "name": "Germany"}, {"id": "DJI", "iso2Code": "DJ", "name": "Djibouti"}, {"id": "DLA", "iso2Code": "D2", "name": "Latin America & the Caribbean (IDA-eligible countries)"}, {"id": "DMA", "iso2Code": "DM", "name": "Dominica"}, {"id": "DMN", "iso2Code": "D3", "name": "Middle East, North Africa, Afghanistan & Pakistan (IDA total)"}, {"id": "DNK", "iso2Code": "DK", "name": "Denmark"}, {"id": "DNS", "iso2Code": "N6", "name": "IDA countries in Sub-Saharan Africa not classified as fragile situations "}, {"id": "DOM", "iso2Code": "DO", "name": "Dominican Republic"}, {"id": "DSA", "iso2Code": "D5", "name": "South Asia (IDA-eligible countries)"}, {"id": "DSF", "iso2Code": "F6", "name": "IDA countries in Sub-Saharan Africa classified as fragile situations "}, {"id": "DSS", "iso2Code": "D6", "name": "Sub-Saharan Africa (IDA-eligible countries)"}, {"id": "DZA", "iso2Code": "DZ", "name": "Algeria"}, {"id": "EAP", "iso2Code": "4E", "name": "East Asia & Pacific (excluding high income)"}, {"id": "EAR", "iso2Code": "V2", "name": "Early-demographic dividend"}, {"id": "EAS", "iso2Code": "Z4", "name": "East Asia & Pacific"}, {"id": "ECA", "iso2Code": "7E", "name": "Europe & Central Asia (excluding high income)"}, {"id": "ECS", "iso2Code": "Z7", "name": "Europe & Central Asia"}, {"id": "ECU", "iso2Code": "EC", "name": "Ecuador"}, {"id": "EGY", "iso2Code": "EG", "name": "Egypt, Arab Rep."}, {"id": "EMU", "iso2Code": "XC", "name": "Euro area"}, {"id": "ERI", "iso2Code": "ER", "name": "Eritrea"}, {"id": "ESP", "iso2Code": "ES", "name": "Spain"}, {"id": "EST", "iso2Code": "EE", "name": "Estonia"}, {"id": "ETH", "iso2Code": "ET", "name": "Ethiopia"}, {"id": "EUU", "iso2Code": "EU", "name": "European Union"}, {"id": "FCV", "iso2Code": "F2", "name": "Fragility, Conflict, and Violence (FCV) situations"}, {"id": "FIN", "iso2Code": "FI", "name": "Finland"}, {"id": "FJI", "iso2Code": "FJ", "name": "Fiji"}, {"id": "FRA", "iso2Code": "FR", "name": "France"}, {"id": "FRO", "iso2Code": "FO", "name": "Faroe Islands"}, {"id": "FSM", "iso2Code": "FM", "name": "Micronesia, Fed. Sts."}, {"id": "FXS", "iso2Code": "6F", "name": "IDA countries classified as fragile situations, excluding Sub-Saharan Africa"}, {"id": "GAB", "iso2Code": "GA", "name": "Gabon"}, {"id": "GBR", "iso2Code": "GB", "name": "United Kingdom"}, {"id": "GEO", "iso2Code": "GE", "name": "Georgia"}, {"id": "GHA", "iso2Code": "GH", "name": "Ghana"}, {"id": "GIB", "iso2Code": "GI", "name": "Gibraltar"}, {"id": "GIN", "iso2Code": "GN", "name": "Guinea"}, {"id": "GMB", "iso2Code": "GM", "name": "Gambia, The"}, {"id": "GNB", "iso2Code": "GW", "name": "Guinea-Bissau"}, {"id": "GNQ", "iso2Code": "GQ", "name": "Equatorial Guinea"}, {"id": "GRC", "iso2Code": "GR", "name": "Greece"}, {"id": "GRD", "iso2Code": "GD", "name": "Grenada"}, {"id": "GRL", "iso2Code": "GL", "name": "Greenland"}, {"id": "GTM", "iso2Code": "GT", "name": "Guatemala"}, {"id": "GUM", "iso2Code": "GU", "name": "Guam"}, {"id": "GUY", "iso2Code": "GY", "name": "Guyana"}, {"id": "HIC", "iso2Code": "XD", "name": "High income"}, {"id": "HKG", "iso2Code": "HK", "name": "Hong Kong SAR, China"}, {"id": "HND", "iso2Code": "HN", "name": "Honduras"}, {"id": "HPC", "iso2Code": "XE", "name": "Heavily indebted poor countries (HIPC)"}, {"id": "HRV", "iso2Code": "HR", "name": "Croatia"}, {"id": "HTI", "iso2Code": "HT", "name": "Haiti"}, {"id": "HUN", "iso2Code": "HU", "name": "Hungary"}, {"id": "IBB", "iso2Code": "ZB", "name": "IBRD, including blend"}, {"id": "IBD", "iso2Code": "XF", "name": "IBRD only"}, {"id": "IBT", "iso2Code": "ZT", "name": "IDA & IBRD total"}, {"id": "IDA", "iso2Code": "XG", "name": "IDA total"}, {"id": "IDB", "iso2Code": "XH", "name": "IDA blend"}, {"id": "IDN", "iso2Code": "ID", "name": "Indonesia"}, {"id": "IDX", "iso2Code": "XI", "name": "IDA only"}, {"id": "IMN", "iso2Code": "IM", "name": "Isle of Man"}, {"id": "IND", "iso2Code": "IN", "name": "India"}, {"id": "INX", "iso2Code": "XY", "name": "Not classified"}, {"id": "IRL", "iso2Code": "IE", "name": "Ireland"}, {"id": "IRN", "iso2Code": "IR", "name": "Iran, Islamic Rep."}, {"id": "IRQ", "iso2Code": "IQ", "name": "Iraq"}, {"id": "ISL", "iso2Code": "IS", "name": "Iceland"}, {"id": "ISR", "iso2Code": "IL", "name": "Israel"}, {"id": "ITA", "iso2Code": "IT", "name": "Italy"}, {"id": "JAM", "iso2Code": "JM", "name": "Jamaica"}, {"id": "JOR", "iso2Code": "JO", "name": "Jordan"}, {"id": "JPN", "iso2Code": "JP", "name": "Japan"}, {"id": "KAZ", "iso2Code": "KZ", "name": "Kazakhstan"}, {"id": "KEN", "iso2Code": "KE", "name": "Kenya"}, {"id": "KGZ", "iso2Code": "KG", "name": "Kyrgyz Republic"}, {"id": "KHM", "iso2Code": "KH", "name": "Cambodia"}, {"id": "KIR", "iso2Code": "KI", "name": "Kiribati"}, {"id": "KNA", "iso2Code": "KN", "name": "St. Kitts and Nevis"}, {"id": "KOR", "iso2Code": "KR", "name": "Korea, Rep."}, {"id": "KWT", "iso2Code": "KW", "name": "Kuwait"}, {"id": "LAC", "iso2Code": "XJ", "name": "Latin America & Caribbean (excluding high income)"}, {"id": "LAO", "iso2Code": "LA", "name": "Lao PDR"}, {"id": "LBN", "iso2Code": "LB", "name": "Lebanon"}, {"id": "LBR", "iso2Code": "LR", "name": "Liberia"}, {"id": "LBY", "iso2Code": "LY", "name": "Libya"}, {"id": "LCA", "iso2Code": "LC", "name": "St. Lucia"}, {"id": "LCN", "iso2Code": "ZJ", "name": "Latin America & Caribbean "}, {"id": "LDC", "iso2Code": "XL", "name": "Least developed countries: UN classification"}, {"id": "LIC", "iso2Code": "XM", "name": "Low income"}, {"id": "LIE", "iso2Code": "LI", "name": "Liechtenstein"}, {"id": "LKA", "iso2Code": "LK", "name": "Sri Lanka"}, {"id": "LMC", "iso2Code": "XN", "name": "Lower middle income"}, {"id": "LMY", "iso2Code": "XO", "name": "Low & middle income"}, {"id": "LSO", "iso2Code": "LS", "name": "Lesotho"}, {"id": "LTE", "iso2Code": "V3", "name": "Late-demographic dividend"}, {"id": "LTU", "iso2Code": "LT", "name": "Lithuania"}, {"id": "LUX", "iso2Code": "LU", "name": "Luxembourg"}, {"id": "LVA", "iso2Code": "LV", "name": "Latvia"}, {"id": "MAC", "iso2Code": "MO", "name": "Macao SAR, China"}, {"id": "MAF", "iso2Code": "MF", "name": "St. Martin (French part)"}, {"id": "MAR", "iso2Code": "MA", "name": "Morocco"}, {"id": "MCO", "iso2Code": "MC", "name": "Monaco"}, {"id": "MDA", "iso2Code": "MD", "name": "Moldova"}, {"id": "MDE", "iso2Code": "M1", "name": "Middle East (developing only)"}, {"id": "MDG", "iso2Code": "MG", "name": "Madagascar"}, {"id": "MDV", "iso2Code": "MV", "name": "Maldives"}, {"id": "MEA", "iso2Code": "ZQ", "name": "Middle East, North Africa, Afghanistan & Pakistan"}, {"id": "MEX", "iso2Code": "MX", "name": "Mexico"}, {"id": "MHL", "iso2Code": "MH", "name": "Marshall Islands"}, {"id": "MIC", "iso2Code": "XP", "name": "Middle income"}, {"id": "MKD", "iso2Code": "MK", "name": "North Macedonia"}, {"id": "MLI", "iso2Code": "ML", "name": "Mali"}, {"id": "MLT", "iso2Code": "MT", "name": "Malta"}, {"id": "MMR", "iso2Code": "MM", "name": "Myanmar"}, {"id": "MNA", "iso2Code": "XQ", "name": "Middle East, North Africa, Afghanistan & Pakistan (excluding high income)"}, {"id": "MNE", "iso2Code": "ME", "name": "Montenegro"}, {"id": "MNG", "iso2Code": "MN", "name": "Mongolia"}, {"id": "MNP", "iso2Code": "MP", "name": "Northern Mariana Islands"}, {"id": "MOZ", "iso2Code": "MZ", "name": "Mozambique"}, {"id": "MRT", "iso2Code": "MR", "name": "Mauritania"}, {"id": "MUS", "iso2Code": "MU", "name": "Mauritius"}, {"id": "MWI", "iso2Code": "MW", "name": "Malawi"}, {"id": "MYS", "iso2Code": "MY", "name": "Malaysia"}, {"id": "NAC", "iso2Code": "XU", "name": "North America"}, {"id": "NAF", "iso2Code": "M2", "name": "North Africa"}, {"id": "NAM", "iso2Code": "NA", "name": "Namibia"}, {"id": "NCL", "iso2Code": "NC", "name": "New Caledonia"}, {"id": "NER", "iso2Code": "NE", "name": "Niger"}, {"id": "NGA", "iso2Code": "NG", "name": "Nigeria"}, {"id": "NIC", "iso2Code": "NI", "name": "Nicaragua"}, {"id": "NLD", "iso2Code": "NL", "name": "Netherlands"}, {"id": "NOR", "iso2Code": "NO", "name": "Norway"}, {"id": "NPL", "iso2Code": "NP", "name": "Nepal"}, {"id": "NRS", "iso2Code": "6X", "name": "Non-resource rich Sub-Saharan Africa countries"}, {"id": "NRU", "iso2Code": "NR", "name": "Naoero"}, {"id": "NXS", "iso2Code": "6N", "name": "IDA countries not classified as fragile situations, excluding Sub-Saharan Africa"}, {"id": "NZL", "iso2Code": "NZ", "name": "New Zealand"}, {"id": "OED", "iso2Code": "OE", "name": "OECD members"}, {"id": "OMN", "iso2Code": "OM", "name": "Oman"}, {"id": "OSS", "iso2Code": "S4", "name": "Other small states"}, {"id": "PAK", "iso2Code": "PK", "name": "Pakistan"}, {"id": "PAN", "iso2Code": "PA", "name": "Panama"}, {"id": "PER", "iso2Code": "PE", "name": "Peru"}, {"id": "PHL", "iso2Code": "PH", "name": "Philippines"}, {"id": "PLW", "iso2Code": "PW", "name": "Palau"}, {"id": "PNG", "iso2Code": "PG", "name": "Papua New Guinea"}, {"id": "POL", "iso2Code": "PL", "name": "Poland"}, {"id": "PRE", "iso2Code": "V1", "name": "Pre-demographic dividend"}, {"id": "PRI", "iso2Code": "PR", "name": "Puerto Rico (US)"}, {"id": "PRK", "iso2Code": "KP", "name": "Korea, Dem. People's Rep."}, {"id": "PRT", "iso2Code": "PT", "name": "Portugal"}, {"id": "PRY", "iso2Code": "PY", "name": "Paraguay"}, {"id": "PSE", "iso2Code": "PS", "name": "West Bank and Gaza"}, {"id": "PSS", "iso2Code": "S2", "name": "Pacific island small states"}, {"id": "PST", "iso2Code": "V4", "name": "Post-demographic dividend"}, {"id": "PYF", "iso2Code": "PF", "name": "French Polynesia"}, {"id": "QAT", "iso2Code": "QA", "name": "Qatar"}, {"id": "ROU", "iso2Code": "RO", "name": "Romania"}, {"id": "RRS", "iso2Code": "R6", "name": "Resource rich Sub-Saharan Africa countries"}, {"id": "RUS", "iso2Code": "RU", "name": "Russian Federation"}, {"id": "RWA", "iso2Code": "RW", "name": "Rwanda"}, {"id": "SAS", "iso2Code": "8S", "name": "South Asia"}, {"id": "SAU", "iso2Code": "SA", "name": "Saudi Arabia"}, {"id": "SDN", "iso2Code": "SD", "name": "Sudan"}, {"id": "SEN", "iso2Code": "SN", "name": "Senegal"}, {"id": "SGP", "iso2Code": "SG", "name": "Singapore"}, {"id": "SLB", "iso2Code": "SB", "name": "Solomon Islands"}, {"id": "SLE", "iso2Code": "SL", "name": "Sierra Leone"}, {"id": "SLV", "iso2Code": "SV", "name": "El Salvador"}, {"id": "SMR", "iso2Code": "SM", "name": "San Marino"}, {"id": "SOM", "iso2Code": "SO", "name": "Somalia, Fed. Rep."}, {"id": "SRB", "iso2Code": "RS", "name": "Serbia"}, {"id": "SSA", "iso2Code": "ZF", "name": "Sub-Saharan Africa (excluding high income)"}, {"id": "SSD", "iso2Code": "SS", "name": "South Sudan"}, {"id": "SSF", "iso2Code": "ZG", "name": "Sub-Saharan Africa "}, {"id": "SST", "iso2Code": "S1", "name": "Small states"}, {"id": "STP", "iso2Code": "ST", "name": "Sao Tome and Principe"}, {"id": "SUR", "iso2Code": "SR", "name": "Suriname"}, {"id": "SVK", "iso2Code": "SK", "name": "Slovak Republic"}, {"id": "SVN", "iso2Code": "SI", "name": "Slovenia"}, {"id": "SWE", "iso2Code": "SE", "name": "Sweden"}, {"id": "SWZ", "iso2Code": "SZ", "name": "Eswatini"}, {"id": "SXM", "iso2Code": "SX", "name": "Sint Maarten (Dutch part)"}, {"id": "SXZ", "iso2Code": "A4", "name": "Sub-Saharan Africa excluding South Africa"}, {"id": "SYC", "iso2Code": "SC", "name": "Seychelles"}, {"id": "SYR", "iso2Code": "SY", "name": "Syrian Arab Republic"}, {"id": "TCA", "iso2Code": "TC", "name": "Turks and Caicos Islands"}, {"id": "TCD", "iso2Code": "TD", "name": "Chad"}, {"id": "TEA", "iso2Code": "T4", "name": "East Asia & Pacific (IDA & IBRD countries)"}, {"id": "TEC", "iso2Code": "T7", "name": "Europe & Central Asia (IDA & IBRD countries)"}, {"id": "TGO", "iso2Code": "TG", "name": "Togo"}, {"id": "THA", "iso2Code": "TH", "name": "Thailand"}, {"id": "TJK", "iso2Code": "TJ", "name": "Tajikistan"}, {"id": "TKM", "iso2Code": "TM", "name": "Turkmenistan"}, {"id": "TLA", "iso2Code": "T2", "name": "Latin America & the Caribbean (IDA & IBRD countries)"}, {"id": "TLS", "iso2Code": "TL", "name": "Timor-Leste"}, {"id": "TMN", "iso2Code": "T3", "name": "Middle East, North Africa, Afghanistan & Pakistan (IDA & IBRD)"}, {"id": "TON", "iso2Code": "TO", "name": "Tonga"}, {"id": "TSA", "iso2Code": "T5", "name": "South Asia (IDA & IBRD)"}, {"id": "TSS", "iso2Code": "T6", "name": "Sub-Saharan Africa (IDA & IBRD countries)"}, {"id": "TTO", "iso2Code": "TT", "name": "Trinidad and Tobago"}, {"id": "TUN", "iso2Code": "TN", "name": "Tunisia"}, {"id": "TUR", "iso2Code": "TR", "name": "Turkiye"}, {"id": "TUV", "iso2Code": "TV", "name": "Tuvalu"}, {"id": "TZA", "iso2Code": "TZ", "name": "Tanzania"}, {"id": "UGA", "iso2Code": "UG", "name": "Uganda"}, {"id": "UKR", "iso2Code": "UA", "name": "Ukraine"}, {"id": "UMC", "iso2Code": "XT", "name": "Upper middle income"}, {"id": "URY", "iso2Code": "UY", "name": "Uruguay"}, {"id": "USA", "iso2Code": "US", "name": "United States"}, {"id": "UZB", "iso2Code": "UZ", "name": "Uzbekistan"}, {"id": "VCT", "iso2Code": "VC", "name": "St. Vincent and the Grenadines"}, {"id": "VEN", "iso2Code": "VE", "name": "Venezuela, RB"}, {"id": "VGB", "iso2Code": "VG", "name": "British Virgin Islands"}, {"id": "VIR", "iso2Code": "VI", "name": "Virgin Islands (U.S.)"}, {"id": "VNM", "iso2Code": "VN", "name": "Viet Nam"}, {"id": "VUT", "iso2Code": "VU", "name": "Vanuatu"}, {"id": "WLD", "iso2Code": "1W", "name": "World"}, {"id": "WSM", "iso2Code": "WS", "name": "Samoa"}, {"id": "XKX", "iso2Code": "XK", "name": "Kosovo"}, {"id": "XZN", "iso2Code": "A5", "name": "Sub-Saharan Africa excluding South Africa and Nigeria"}, {"id": "YEM", "iso2Code": "YE", "name": "Yemen, Rep."}, {"id": "ZAF", "iso2Code": "ZA", "name": "South Africa"}, {"id": "ZMB", "iso2Code": "ZM", "name": "Zambia"}, {"id": "ZWE", "iso2Code": "ZW", "name": "Zimbabwe"}];
// Official financial series. Values are read at request time, never model-generated.
const MACRO_TTL = 21600;
const NYFED_LICENSE = "https://www.newyorkfed.org/privacy/termsofuse";
const WB_LICENSE = "https://www.worldbank.org/ext/en/legal/terms-conditions/datasets";
const BLS_SERIES = {
  CUUR0000SA0: { label: "CPI-U, all items, U.S. city average", unit: "index (1982-84=100)", adjustment: "not seasonally adjusted" },
  CUSR0000SA0: { label: "CPI-U, all items, U.S. city average", unit: "index (1982-84=100)", adjustment: "seasonally adjusted" },
  CUUR0000SA0L1E: { label: "CPI-U, all items less food and energy, U.S. city average", unit: "index (1982-84=100)", adjustment: "not seasonally adjusted" },
  CUSR0000SA0L1E: { label: "CPI-U, all items less food and energy, U.S. city average", unit: "index (1982-84=100)", adjustment: "seasonally adjusted" },
  LNS14000000: { label: "U.S. civilian unemployment rate (U-3, age 16 and over)", unit: "percent", adjustment: "seasonally adjusted" },
};
const WB_METRICS = {
  gdp: { id: "NY.GDP.MKTP.CD", label: "GDP (current US$)", unit: "USD" },
  gdp_growth: { id: "NY.GDP.MKTP.KD.ZG", label: "GDP growth (annual %)", unit: "percent" },
  inflation: { id: "FP.CPI.TOTL.ZG", label: "Inflation, consumer prices (annual %)", unit: "percent" },
  unemployment: { id: "SL.UEM.TOTL.ZS", label: "Unemployment, total (% of total labor force) (modeled ILO estimate)", unit: "percent" },
};

function parseBlsTable(html, seriesId) {
  const text = s => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const catalog = html.match(/<table\b[^>]*\bid="catalog0"[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  const table = html.match(/<table\b[^>]*\bid="table0"[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  const spec = BLS_SERIES[seriesId];
  if (!catalog || !table || !spec || !text(catalog).includes(`Series Id: ${seriesId}`)) throw new Error("BLS table series identity mismatch");
  const metadata = text(catalog);
  if (spec.adjustment === "not seasonally adjusted" ? !/Not Seasonally Adjusted/i.test(metadata) : /Not Seasonally Adjusted/i.test(metadata) || !/Seasonally Adjusted/i.test(metadata)) throw new Error("BLS adjustment mismatch");
  if (seriesId.startsWith("CU") && !metadata.includes("1982-84=100")) throw new Error("BLS base period mismatch");
  const cells = r => [...r.matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)].map(m => text(m[1]));
  const header = cells(table.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i)?.[1] || "");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (header[0] !== "Year" || months.some((m, i) => header[i + 1] !== m)) throw new Error("BLS table month columns changed");
  const notes = {};
  const footer = table.match(/<tfoot\b[^>]*>([\s\S]*?)<\/tfoot>/i)?.[1] || "";
  for (const part of footer.split(/<br\s*\/?\s*>/i)) {
    const match = text(part).match(/^([A-Za-z0-9]+)\s*:\s*(.+)$/);
    if (match) notes[match[1]] = match[2];
  }
  const body = table.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i)?.[1] || "";
  const data = [];
  const years = new Set();
  for (const match of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const row = cells(match[1]);
    if (!/^\d{4}$/.test(row[0]) || row.length < 13) throw new Error("BLS table year row changed");
    if (years.has(row[0])) throw new Error("BLS table year duplicated");
    years.add(row[0]);
    for (let i = 1; i <= 12; i++) {
      if (!row[i]) continue; // Blank future/unpublished cells are not observations.
      const value = row[i].match(/^(-?\d+(?:\.\d+)?|-)(?:\(([A-Za-z0-9]+)\))?$/);
      if (!value || value[2] && !notes[value[2]]) throw new Error("BLS value/footnote syntax changed");
      data.push({ year: row[0], period: `M${String(i).padStart(2, "0")}`, value: value[1],
        footnotes: value[2] ? [{ code: value[2], text: notes[value[2]] }] : [{}] });
    }
  }
  if (!data.length) throw new Error("BLS table has no observations");
  return { Results: { series: [{ seriesID: seriesId, data }] }, table_metadata: metadata };
}

async function macroLoad(url, ttl = MACRO_TTL, timeout = 6000) {
  return finCached(`macro:${url}`, ttl * 1000, async () => {
    // Share a source snapshot across isolates in a Cloudflare location. Do not
    // query the limited keyless BLS API on every miner question.
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const key = new Request(url, { method: "GET" });
    const hit = cache && await cache.match(key);
    if (hit) {
      const packet = await hit.json();
      // A dated NY Fed URL may have been cached with the old six-hour TTL.
      // Honor the current request's shorter revision-window TTL as well.
      const age = Date.now() - Date.parse(packet.fetched_at);
      if (!url.startsWith("https://markets.newyorkfed.org/api/rates/") || Number.isFinite(age) && age >= 0 && age < ttl * 1000) return packet;
    }
    let value;
    if (url.startsWith("https://data.bls.gov/timeseries/")) {
      const response = await fetch(url, { headers: { "User-Agent": FIN_UA, accept: "text/html" }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`BLS table HTTP ${response.status}`);
      const html = await response.text();
      if (html.length > 500000) throw new Error("BLS table exceeds expected size");
      value = parseBlsTable(html, url.split("/").pop());
    } else value = await finJson(url, timeout);
    if (value.status && value.status !== "REQUEST_SUCCEEDED") throw new Error("BLS source rejected request");
    if (Array.isArray(value) && value[0]?.message) throw new Error("World Bank source rejected request");
    const packet = { data: value, fetched_at: new Date().toISOString() };
    if (cache) await cache.put(key, new Response(JSON.stringify(packet), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${ttl}` } }));
    return packet;
  });
}

function macroResult(fields, summary) {
  return { intent: "FINANCIAL_DATA_GENERAL", asset: fields.asset || "United States", supported: true,
    market_cap_usd: null, volume_24h_usd: null, ...fields,
    metrics: summary, summary, answer: summary, readings: summary };
}

function macroDate(raw, query) {
  const text = String(raw).toLowerCase();
  const iso = text.match(/\b(20\d{2})-(\d{2})(?:-(\d{2}))?\b/);
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const named = months.findIndex(m => new RegExp(`\\b(?:${m}|${m.slice(0, 3)})\\b`).test(text));
  const year = query.get("year") || iso?.[1] || text.match(/\b(20\d{2})\b/)?.[1] || null;
  const month = query.get("month") || iso?.[2] || (named >= 0 ? String(named + 1) : null);
  const day = iso?.[3] || null;
  const invalid = (year !== null && (!/^20\d{2}$/.test(year) || Number(year) > new Date().getUTCFullYear()))
    || (month !== null && (!/^\d{1,2}$/.test(month) || Number(month) < 1 || Number(month) > 12 || !year));
  return { year: year ? Number(year) : null, month: month ? Number(month) : null, day,
    observation: year && month ? `${year}-${String(month).padStart(2, "0")}${day ? `-${day}` : ""}` : null,
    invalid: Boolean(invalid) };
}

function macroVintage(raw, query) {
  return query.has("vintage") || query.has("as_of") || /as (?:originally|first) (?:released|reported)|first release|unrevised|\bvintage\b|known (?:on|as of)/i.test(raw);
}

function blsSelector(raw, query) {
  // The index base is metadata, not an observation year. Do not pick one of
  // several months/years or let a typed selector silently override the question.
  const text = String(raw).toLowerCase().replace(/\b1982\s*[-–]\s*84\s*=\s*100\b/g, "");
  const date = macroDate(text, query);
  const years = [...text.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m => m[0]);
  const months = [...text.matchAll(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/g)]
    .map(m => ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"].indexOf(m[1].slice(0,3)) + 1);
  for (const m of text.matchAll(/\b(?:19|20)\d{2}-(\d{2})(?:-(\d{2}))?\b/g)) months.push(Number(m[1]));
  if (query.has("year")) years.push(query.get("year"));
  if (query.has("month")) months.push(Number(query.get("month")));
  if (query.has("date")) {
    const match = query.get("date").match(/^((?:19|20)\d{2})-(\d{2})$/);
    if (!match) return { ...date, invalid:true };
    years.push(match[1]); months.push(Number(match[2]));
    date.year = date.year || Number(match[1]); date.month = date.month || Number(match[2]);
    date.observation = `${date.year}-${String(date.month).padStart(2,"0")}`;
  }
  if (new Set(years).size > 1 || new Set(months).size > 1 || years.some(y => !/^20\d{2}$/.test(y))
      || years.some(y => Number(y) > new Date().getUTCFullYear())
      || months.some(m => !Number.isInteger(m) || m < 1 || m > 12) || query.has("day")) date.invalid = true;
  return date;
}

function blsRevision(spec, unemployment = false) {
  if (unemployment) return "Current published seasonally adjusted U-3 snapshot, not a historical release vintage; source footnotes preserved.";
  return spec.adjustment === "seasonally adjusted"
    ? "Current CPI-U snapshot: BLS recalculates seasonal factors annually and may revise the prior five years of seasonally adjusted indexes; not a historical release vintage. Source footnotes preserved."
    : "Current CPI-U snapshot: not-seasonally-adjusted CPI-U indexes are final when issued except for corrections of errors; this route does not reconstruct historical release vintages. Source footnotes preserved.";
}

function blsAnnualAnswer(raw, date, seriesId, spec, packet, rows, yoy, basisPoints) {
  const numeric = r => r && /^\d+(?:\.\d+)?$/.test(r.value) && Number(r.value) > 0;
  const complete = year => {
    const selected = Array.from({ length:12 }, (_, i) => rows.find(r => r.observation === `${year}-${String(i+1).padStart(2,"0")}`));
    return selected.every(numeric) ? selected : null;
  };
  const year = date.year || [...new Set(rows.map(r => Number(r.year)))].sort((a,b) => b-a)
    .find(y => y < new Date().getUTCFullYear() && complete(y) && (!yoy || complete(y-1)));
  const current = year && year < new Date().getUTCFullYear() ? complete(year) : null;
  const prior = yoy && current ? complete(year-1) : null;
  if (!current || yoy && !prior) return { ...financialUnavailable(raw,
    "a complete closed calendar year requires all twelve numeric monthly observations; an unavailable month or neighboring year is not substituted", "period_unavailable"),
    series_id:seriesId, source_url:`https://data.bls.gov/timeseries/${seriesId}`, requested_observation:date.year || "latest complete calendar year" };
  // Apply the BLS published formula to observed index values, never a model estimate.
  const mean = selected => selected.reduce((sum,r) => sum + Number(r.value),0)/12;
  const currentMean = mean(current);
  const priorMean = prior && mean(prior);
  const value = yoy ? (currentMean/priorMean-1)*(basisPoints ? 10000 : 100) : currentMean;
  const unit = yoy ? basisPoints ? "basis points" : "percent" : spec.unit;
  const formula = yoy ? `(mean(current calendar-year monthly indexes) / mean(previous calendar-year monthly indexes) - 1) * ${basisPoints ? 10000 : 100}` : "sum(January through December monthly indexes) / 12";
  const components = [...current,...(prior || [])].map(r => ({ observation_period:r.observation, value:Number(r.value), reported_value:r.value, series_id:seriesId, footnotes:r.footnotes }));
  const annualMeans = [{ observation_period:String(year), value:currentMean, months:12 }, ...(prior ? [{ observation_period:String(year-1),value:priorMean,months:12 }] : [])];
  const summary = `${spec.label}, calendar-year annual average${yoy ? " change from the previous calendar-year average" : " index"}: ${Number(value.toFixed(yoy ? 4 : 6))}${unit === "percent" ? "%" : ` (${unit})`} for ${year}, ${spec.adjustment}. Calculated from all twelve published monthly indexes per year using the BLS formula; not a December-to-December change or a producer-published annual row. Source: U.S. Bureau of Labor Statistics, ${seriesId}.`;
  return macroResult({ metric:yoy ? "cpi_annual_average_change" : "cpi_annual_average_index", value,unit,series_id:seriesId,
    seasonal_adjustment:spec.adjustment, observation_period:String(year), as_of:String(year), period_start:`${year}-01`, period_end:`${year}-12`,
    source:"U.S. Bureau of Labor Statistics",source_url:`https://data.bls.gov/timeseries/${seriesId}`,
    methodology_url:"https://www.bls.gov/cpi/factsheets/calculating-percent-changes.htm",fetched_at:packet.fetched_at,
    calculation_kind:"derived_from_published_monthly_indexes", formula,components,annual_means:annualMeans,release_date:null,
    revision_policy:blsRevision(spec),footnotes:components.flatMap(c => c.footnotes),
    attribution:"U.S. Bureau of Labor Statistics; U.S. government data, public domain (17 USC 105)." },summary);
}

async function blsAnswer(raw, query, unemployment = false) {
  const text = raw.toLowerCase();
  const date = blsSelector(raw, query);
  const annual = /\bannual averages?\b|\bcalendar[ -]year averages?\b/.test(text) || query.get("period") === "annual_average";
  if (date.invalid || date.day || (annual ? date.month || unemployment : date.year && !date.month)
      || /\bquarter\b|\bq[1-4]\b/.test(text)
      || annual && query.has("period") && query.get("period") !== "annual_average"
      || query.has("period") && !["monthly","latest","current","annual_average"].includes(query.get("period"))) {
    return financialUnavailable(raw, "specify one valid month and year, latest monthly observation, or one CPI calendar-year annual average; conflicting and daily periods are not substituted", "invalid_selector");
  }
  if (/\b(?:eur|euros?|usd|dollars?|gbp|pounds?|yen|cny|renminbi|currency)\b/.test(text)
      || query.has("currency") || /\bcpi-w\b|\bchained\b|\bc-cpi\b/.test(text)) return financialUnavailable(raw,"this route provides CPI-U index levels and changes, not a monetary price or another CPI population definition","metric_unavailable");
  const core = /\bcore\b|less food and energy|excluding food and energy/.test(text);
  const mom = /month.over.month|month.on.month|monthly (?:change|inflation)|\bmom\b/.test(text);
  const explicitYoy = /year.over.year|year.on.year|12.month|\byoy\b/.test(text);
  const yoy = explicitYoy || /\binflation\b/.test(text) && !mom || annual && /\bchange\b/.test(text);
  const nsa = /not seasonally adjusted|unadjusted|\bnsa\b/.test(text);
  const explicitSa = /seasonally adjusted|\bsa\b/.test(text.replace(/not seasonally adjusted/g,""));
  const sa = !nsa && (explicitSa || mom);
  const basisPoints = /\bbasis points?\b|\bbps\b/.test(text) || [query.get("unit"),query.get("units")].includes("basis_points");
  if (nsa && explicitSa || mom && explicitYoy || annual && (mom || sa) || basisPoints && !yoy && !mom)
    return financialUnavailable(raw,"conflicting adjustments or changes, annual-average monthly changes, and basis-point index levels require a different request","invalid_selector");
  for (const key of ["unit","units"]) if (query.has(key) && !["index","percent","basis_points"].includes(query.get(key)))
    return financialUnavailable(raw,"unsupported requested CPI unit","metric_unavailable");
  if (query.has("unit") && query.has("units") && query.get("unit") !== query.get("units"))
    return financialUnavailable(raw,"conflicting requested units","invalid_selector");
  if ([query.get("unit"),query.get("units")].includes("index") && (mom || yoy)
      || [query.get("unit"),query.get("units")].includes("index") && unemployment
      || [query.get("unit"),query.get("units")].includes("percent") && !mom && !yoy && !unemployment)
    return financialUnavailable(raw,"the selected metric and requested unit disagree","invalid_selector");
  if (unemployment && (nsa || core || mom || yoy)) return financialUnavailable(raw, "the unemployment route provides the seasonally adjusted U-3 level, not that alternative definition", "metric_unavailable");
  const seriesId = unemployment ? "LNS14000000" : `${sa ? "CUSR" : "CUUR"}0000SA0${core ? "L1E" : ""}`;
  const spec = BLS_SERIES[seriesId];
  const year = date.year || new Date().getUTCFullYear();
  const end = new Date().getUTCFullYear();
  if (end - year > 8) return financialUnavailable(raw, "the requested month is outside this route's nine-year window", "period_unavailable");
  // Published table includes series metadata, footnotes and ten years of history.
  // The keyless JSON API rejected requests from production's shared egress.
  const url = `https://data.bls.gov/timeseries/${seriesId}`;
  const packet = await macroLoad(url);
  const series = packet.data.Results?.series?.find(s => s.seriesID === seriesId);
  if (!series) throw new Error("BLS series identity mismatch");
  const rows = series.data.filter(r => /^M(0[1-9]|1[0-2])$/.test(r.period))
    .map(r => ({ ...r, observation: `${r.year}-${r.period.slice(1)}` }))
    .sort((a, b) => b.observation.localeCompare(a.observation));
  if (new Set(rows.map(r => r.observation)).size !== rows.length) throw new Error("BLS monthly observations duplicated");
  if (annual) return blsAnnualAnswer(raw,date,seriesId,spec,packet,rows,yoy,basisPoints);
  // Never silently backfill a requested/missing period with an older observation.
  const row = date.observation ? rows.find(r => r.observation === date.observation) : rows[0];
  const numeric = r => r && /^-?\d+(?:\.\d+)?$/.test(r.value) && Number.isFinite(Number(r.value));
  if (!numeric(row)) return { ...financialUnavailable(raw, "the requested BLS observation is missing or unpublished", "period_unavailable"),
    series_id: seriesId, source_url: url, observation_period: row?.observation || date.observation, footnotes: row?.footnotes || [] };
  let value = Number(row.value);
  let unit = spec.unit;
  const components = [{ observation_period: row.observation, value, reported_value: row.value, series_id: seriesId, footnotes: row.footnotes }];
  let formula = null;
  const metric = unemployment ? "unemployment_rate" : mom ? "cpi_month_over_month" : yoy ? "cpi_year_over_year" : "cpi_index";
  if (!unemployment && (mom || yoy)) {
    const priorDate = new Date(`${row.observation}-01T00:00:00Z`);
    priorDate.setUTCMonth(priorDate.getUTCMonth() - (mom ? 1 : 12));
    const prior = rows.find(r => r.observation === priorDate.toISOString().slice(0, 7));
    if (!numeric(prior) || Number(prior.value) <= 0) return financialUnavailable(raw, "the exact comparison month is missing; no inflation change was calculated", "period_unavailable");
    components.push({ observation_period: prior.observation, value: Number(prior.value), reported_value: prior.value, series_id: seriesId, footnotes: prior.footnotes });
    value = (value / Number(prior.value) - 1) * (basisPoints ? 10000 : 100);
    unit = basisPoints ? "basis points" : "percent";
    formula = `(current index / comparison index - 1) * ${basisPoints ? 10000 : 100}`;
  }
  const description = unemployment ? spec.label : `${spec.label}${mom ? ", month-over-month change" : yoy ? ", year-over-year change" : ""}`;
  const display = unit === "percent" ? `${Number(value.toFixed(4))}%` : `${value} (${unit})`;
  const summary = `${description}: ${display} for ${row.observation}, ${spec.adjustment}. Source: U.S. Bureau of Labor Statistics, ${seriesId}.${formula ? ` Calculated from ${components[0].reported_value} / ${components[1].reported_value}; rounded only for display.` : ""}`;
  return macroResult({ metric, value, unit, series_id: seriesId, seasonal_adjustment: spec.adjustment,
    observation_period: row.observation, as_of: row.observation, source: "U.S. Bureau of Labor Statistics", source_url: url,
    metadata_url: `https://data.bls.gov/timeseries/${seriesId}`, fetched_at: packet.fetched_at,
    release_date: null, revision_policy: blsRevision(spec, unemployment),
    footnotes: row.footnotes, components, ...(formula ? { formula } : {}),
    attribution: "U.S. Bureau of Labor Statistics; U.S. government data, public domain (17 USC 105)." }, summary);
}

// Public NY Fed reference rates: exact observed dates, never nearest-day backfill.
const NYFED_RATE_PATTERN = /\bsofr\b|\beffr\b|\bobfr\b|\bbgcr\b|\btgcr\b|federal funds|fed funds|\bfed rate\b|\bfomc\b|secured overnight financing|overnight bank funding|broad general collateral|tri[ -]party general collateral/;
const NYFED_RATES = {
  SOFR: { label: "Secured Overnight Financing Rate (SOFR)", family: "secured" },
  EFFR: { label: "Effective federal funds rate (EFFR)", family: "unsecured" },
  OBFR: { label: "Overnight Bank Funding Rate (OBFR)", family: "unsecured" },
  BGCR: { label: "Broad General Collateral Rate (BGCR)", family: "secured" },
  TGCR: { label: "Tri-Party General Collateral Rate (TGCR)", family: "secured" },
  SOFRAI: { label: "SOFR Averages and Index", family: "secured" },
};

function nyfedDate(raw, query) {
  // The explicitly labelled producer index base is not a value-date selector.
  const text = String(raw).toLowerCase().replace(/\b2018-04-02\s*=\s*1(?:\.0+)?\b/g, "");
  const dates = [...text.matchAll(/\b(?:19|20)\d{2}-\d{2}-\d{2}\b/g)].map(m => m[0]);
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const monthName = months.map(m => `${m}|${m.slice(0,3)}`).join("|");
  for (const m of text.matchAll(new RegExp(`\\b(${monthName})\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+((?:19|20)\\d{2})\\b`, "g"))) {
    const month = months.findIndex(x => x === m[1] || x.slice(0,3) === m[1]) + 1;
    dates.push(`${m[3]}-${String(month).padStart(2,"0")}-${m[2].padStart(2,"0")}`);
  }
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthName})[,]?\\s+((?:19|20)\\d{2})\\b`, "g"))) {
    const month = months.findIndex(x => x === m[2] || x.slice(0,3) === m[2]) + 1;
    dates.push(`${m[3]}-${String(month).padStart(2,"0")}-${m[1].padStart(2,"0")}`);
  }
  if (query.has("date")) dates.push(query.get("date"));
  if (["year","month","day"].some(k => query.has(k))) {
    if (!["year","month","day"].every(k => query.has(k))) return { error: "specify a complete observation date, not a monthly or annual rate" };
    dates.push(`${query.get("year")}-${query.get("month").padStart(2,"0")}-${query.get("day").padStart(2,"0")}`);
  }
  const now = new Date();
  if (/\btoday\b|\byesterday\b/.test(text)) {
    if (/\byesterday\b/.test(text)) now.setUTCDate(now.getUTCDate()-1);
    dates.push(now.toISOString().slice(0,10));
  }
  const unique = [...new Set(dates)];
  if (unique.length > 1) return { error: "multiple or conflicting dates require separate requests" };
  const date = unique[0] || null;
  if (date) {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date || date > new Date().toISOString().slice(0,10)) return { error: "the requested observation date is invalid or in the future" };
    const years = [...new Set(text.match(/\b(?:19|20)\d{2}\b/g) || [])];
    if (years.some(y => y !== date.slice(0,4))) return { error: "conflicting observation years require separate requests" };
  } else if (/\b(?:19|20)\d{2}\b|\bhistorical\b|\blast (?:week|month|year)\b|\bquarter\b|\bq[1-4]\b/.test(text) || new RegExp(`\\b(?:${monthName})\\b`).test(text)) {
    return { error: "specify an exact daily observation date; monthly, quarterly and annual rates are not substituted" };
  }
  if (query.has("period") && !["daily","current","latest","spot"].includes(query.get("period"))) return { error: "only daily reference-rate observations are supported" };
  return { date };
}

function nyfedUnits(raw, query, index) {
  const text = String(raw).toLowerCase();
  const selected = new Set();
  const aliases = {
    percent: "percent", percentage: "percent", "%": "percent",
    bp: "basis points", bps: "basis points", basis_point: "basis points", basis_points: "basis points", "basis point": "basis points", "basis points": "basis points",
    fraction: "fraction", decimal: "fraction", decimal_fraction: "fraction", "decimal fraction": "fraction",
    index: "index", "index (2018-04-02=1)": "index",
  };
  for (const key of ["unit", "units"]) {
    if (!query.has(key)) continue;
    const unit = aliases[query.get(key).trim().toLowerCase()];
    if (!unit) return { error: "unsupported requested reference-rate unit" };
    selected.add(unit);
  }
  if (/\bbasis[ _-]points?\b|\bbps?\b/.test(text)) selected.add("basis points");
  if (/\bpercent(?:age)?\b|%/.test(text)) selected.add("percent");
  if (/\bdecimal(?:[ _-]fraction)?\b|\bfraction\b/.test(text)) selected.add("fraction");
  if (query.has("currency") || /\b(?:in|as|expressed in)\s+(?:usd|dollars?|eur|euros?|gbp|pounds?|jpy|yen|cny|yuan|cad|aud|chf|inr)\b|[€£¥$]|\bpercentage points?\b/.test(text))
    return { error: "a reference rate is not a monetary amount or a percentage-point change" };
  if (selected.size > 1) return { error: "conflicting requested reference-rate units" };
  const unit = [...selected][0] || (index ? "index" : "percent");
  if (index !== (unit === "index")) return { error: "an index level and an annual rate use different units" };
  return { unit: index ? "index (2018-04-02=1)" : unit,
    scale: unit === "basis points" ? 100 : unit === "fraction" ? .01 : 1 };
}

function nyfedTTL(date) {
  // Allow for weekends/holidays between a rate's value and publication dates.
  // Recent explicit-date queries need the same refresh as latest observations.
  return !date || Date.now() - Date.parse(`${date}T00:00:00Z`) < 7 * 86400000 ? 300 : 21600;
}

async function nyfedAnswer(raw, query) {
  const text = String(raw).toLowerCase();
  const unavailable = (reason, code="metric_unavailable") => financialUnavailable(raw, reason, code);
  const bases = [...text.matchAll(/\b((?:19|20)\d{2}-\d{2}-\d{2})\s*=\s*(\d+(?:\.\d+)?)\b/g)];
  if (bases.some(m => !/\bindex\b/.test(text) || m[1] !== "2018-04-02" || Number(m[2]) !== 1))
    return unavailable("the SOFR Index source base is 2018-04-02=1; a different base requires a separate rebasing calculation", "invalid_selector");
  const requested = nyfedDate(raw, query);
  if (requested.error) return unavailable(requested.error, "invalid_selector");
  if (/\bterm\b|\bforward\b|\bpredict|\bforecast|\btomorrow\b|\bnext (?:week|month|year)\b/.test(text)) return unavailable("forward-looking term rates and forecasts are not the NY Fed's observed overnight rates or backward-looking compounded averages");
  if (/\bvolume\b|\bpercentile\b|\bmedian\b|\bchange\b|\bgrowth\b|\bspread\b/.test(text)) return unavailable("this route reports reference-rate levels, target bounds, compounded SOFR averages and the SOFR Index, not that other statistic");
  const country = macroCountry(raw, query.get("country"));
  if (country && country.id !== "USA") return unavailable("these are U.S. dollar reference rates published by the New York Fed, not another country's local policy rate", "unsupported_asset");
  const types = [];
  for (const [type, re] of [
    ["SOFR", /\bsofr\b|secured overnight financing/],
    ["EFFR", /\beffr\b|federal funds|fed funds|\bfed rate\b|\bfomc\b/],
    ["OBFR", /\bobfr\b|overnight bank funding/],
    ["BGCR", /\bbgcr\b|broad general collateral/],
    ["TGCR", /\btgcr\b|tri[ -]party general collateral/],
  ]) if (re.test(text)) types.push(type);
  if (types.length !== 1) return unavailable("specify exactly one reference-rate series per request; one rate cannot substitute for multiple rates", "invalid_selector");
  const target = /target|fomc|policy rate/.test(text) || /\bfed(?:eral)? (?:funds )?rate\b/.test(text) && !/effective/.test(text);
  const index = /\bindex\b/.test(text);
  const average = /\baverages?\b|\bcompounded\b/.test(text);
  const units = nyfedUnits(raw, query, index);
  if (units.error) return unavailable(units.error, "invalid_unit");
  if (target && (types[0] !== "EFFR" || average || index)) return unavailable("only the federal funds series provides FOMC target bounds; the requested reference rate has no target range");
  if ((average || index) && types[0] !== "SOFR") return unavailable("the NY Fed's compounded averages and index apply to SOFR, not that reference-rate series");
  if (average && index) return unavailable("request SOFR compounded averages and the SOFR Index separately", "invalid_selector");
  const horizons = [...new Set([...text.matchAll(/\b(\d{1,3})[ -]?(?:day|days)\b/g)].map(m => Number(m[1])))];
  if (horizons.length && (!average || horizons.some(d => ![30,90,180].includes(d)))) return unavailable("published backward-looking SOFR averages cover 30, 90 or 180 calendar days; an unsupported tenor is not replaced with an overnight rate");
  const type = average || index ? "SOFRAI" : types[0];
  const spec = NYFED_RATES[type];
  const url = requested.date
    ? `https://markets.newyorkfed.org/api/rates/${spec.family}/${type.toLowerCase()}/search.json?startDate=${requested.date}&endDate=${requested.date}`
    : "https://markets.newyorkfed.org/api/rates/all/latest.json";
  const packet = await macroLoad(url, nyfedTTL(requested.date));
  if (!Array.isArray(packet.data.refRates)) throw new Error("NY Fed reference-rate source shape changed");
  const rows = packet.data.refRates.filter(r => r.type === type);
  if (rows.some(r => !/^\d{4}-\d{2}-\d{2}$/.test(r.effectiveDate)) || new Set(rows.map(r => r.effectiveDate)).size !== rows.length) throw new Error("NY Fed observation dates invalid or duplicated");
  const row = requested.date ? rows.find(r => r.effectiveDate === requested.date) : rows.sort((a,b) => b.effectiveDate.localeCompare(a.effectiveDate))[0];
  if (!row) return { ...unavailable("no observation was published for that exact date; no previous business day was substituted", "period_unavailable"), series_id:type, source_url:url, requested_observation:requested.date };
  const fields = target ? ["targetRateFrom","targetRateTo"] : index ? ["index"] : average ? (horizons.length ? horizons : [30,90,180]).map(d => `average${d}day`) : ["percentRate"];
  if (fields.some(k => !Number.isFinite(row[k])) || target && row.targetRateFrom > row.targetRateTo || index && row.index <= 0) throw new Error("NY Fed requested numeric fields missing or invalid");
  const unit = units.unit;
  const label = target ? "Federal funds target range" : index ? "SOFR Index" : average ? "SOFR compounded averages" : spec.label;
  const metric = target ? "federal_funds_target_range" : index ? "sofr_index" : average ? (fields.length === 1 ? `sofr_average_${horizons[0]}day` : "sofr_averages") : type.toLowerCase();
  const sourceValues = Object.fromEntries(fields.map(k => [k,row[k]]));
  // Exact presentation conversion of producer percent fields, not a new rate.
  const convert = value => units.scale === 1 ? value : Number((value * units.scale).toPrecision(15));
  const values = Object.fromEntries(fields.map(k => [k,convert(row[k])]));
  const display = value => unit === "percent" ? `${value}%` : `${value} (${unit})`;
  const rateText = target ? `${display(values.targetRateFrom)}–${display(values.targetRateTo)}` : index ? display(values.index) : average ? fields.map(k => `${k.match(/\d+/)[0]}-calendar-day: ${display(values[k])}`).join("; ") : display(values.percentRate);
  const context = target ? "The target range is distinct from the effective transaction rate." : index ? "This is an index level, not an annual percentage rate." : average ? "Annualized, backward-looking compounded SOFR over rolling calendar-day periods; not forward-looking term SOFR." : `Annual rate in ${unit}; this is an overnight transaction rate.`;
  const summary = `${label}: ${rateText}, effective ${row.effectiveDate}. Source: Federal Reserve Bank of New York${requested.date ? ", exact published daily observation" : ", latest published observation"}. ${context}`;
  return macroResult({ metric, value: target || fields.length > 1 ? null : values[fields[0]], unit, series_id:type,
    ...(target ? { lower_bound:values.targetRateFrom, upper_bound:values.targetRateTo } : {}),
    ...(average ? { compounded_averages:values, calendar_day_horizons:fields.map(k => Number(k.match(/\d+/)[0])), is_forward_looking:false } : {}),
    observation_period:row.effectiveDate, as_of:row.effectiveDate, revision_indicator:row.revisionIndicator,
    release_date:null,
    observation_date_definition:average || index ? "SOFR Averages/Index value date; published on this value date, one business day after the final included SOFR observation." : "Reference-rate value date (overnight transaction date), not the later publication or retrieval date.",
    revision_policy:"Current published NY Fed data, not a historical release vintage; the source revision indicator is retained. Same-publication-day revisions may occur at approximately 2:30 p.m. ET; later exceptional corrections are not assumed impossible. A blank indicator is not a promise of permanent finality.",
    revision_methodology_url:"https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates",
    source_values:sourceValues, source_unit:index ? "index (2018-04-02=1)" : "percent",
    normalization:{ formula:index || units.scale === 1 ? "value = source value" : `value = source percent value * ${units.scale}`, factor:units.scale },
    source:"Federal Reserve Bank of New York", source_url:url, source_observation:row,
    fetched_at:packet.fetched_at, license_url:NYFED_LICENSE,
    ...(average || index ? { methodology_url:"https://www.newyorkfed.org/markets/reference-rates/sofr-averages-and-index" } : {}),
    attribution:`© ${new Date().getUTCFullYear()} Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.`,
    reuse:`Source data remain subject to the same permissions, conditions and restrictions: ${NYFED_LICENSE}.`,
    modifications:`FinWire selected the requested series, fields and observation date and formatted the published values${units.scale !== 1 ? `; source percent values were multiplied by ${units.scale} to express ${unit}` : ""}. No rate was estimated or re-compounded.`,
    notice:`The ${label} is subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible for publication of the ${label} by FinWire, does not endorse any particular republication, and has no liability for your use. FinWire is not affiliated with the New York Fed. The New York Fed does not sanction, endorse, or recommend any products or services offered by FinWire.`,
    ...(["SOFR","SOFRAI","BGCR"].includes(type) ? { data_provider_notice:'The Secured Overnight Financing Rate (SOFR) Data and Broad General Collateral Rate (BGCR) Data are calculated using data provided under a license granted to the New York Fed by DTCC Solutions LLC ("Solutions"), an affiliate of The Depository Trust & Clearing Corporation. Solutions, its affiliates, and third parties from which they obtained data have no liability for the content of this material.' } : {}),
  }, summary);
}

function macroCountry(raw, explicit) {
  const clean = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  // Monetary units do not name a second economy. Consume longer country names
  // before overlapping names, e.g. South Africa before Africa.
  let text = ` ${clean(raw.replace(/world bank/gi, "").replace(/\b(?:US|U\.S\.|United States)\s*dollars?\b|\bUS\$/gi, " USD "))} `;
  const aliases = { USA: ["us", "u s", "usa", "u s a", "united states", "united states of america"], GBR: ["uk", "u k", "britain", "united kingdom"], DEU: ["germany"], KOR: ["south korea"] };
  const names = MACRO_COUNTRIES.flatMap(c => [clean(c.name), ...(aliases[c.id] || [])].map(name => ({ name, c })))
    .sort((a,b) => b.name.length-a.name.length);
  const hits = new Map();
  for (const {name,c} of names) {
    const needle = ` ${name} `;
    if (text.includes(needle)) { hits.set(c.id,c); text = text.split(needle).join(" "); }
  }
  // Prose "per capita" is not country code PER (Peru). Codes in prose are
  // uppercase; typed country selectors may use either case.
  for (const c of MACRO_COUNTRIES) if (new RegExp(`(?:^|[^a-zA-Z0-9])${c.id}(?=$|[^a-zA-Z0-9])`).test(raw)) hits.set(c.id,c);
  if (explicit) {
    const matches = MACRO_COUNTRIES.filter(c => [c.id.toLowerCase(),c.iso2Code.toLowerCase(),clean(c.name),...(aliases[c.id] || [])].includes(clean(explicit)));
    if (matches.length !== 1) return null;
    hits.set(matches[0].id,matches[0]);
  }
  return hits.size === 1 ? [...hits.values()][0] : null;
}

// Official WDI bulk CSV is an independent producer route when individual JSON
// observations time out. Only these three source-2, explicitly licensed series
// are enabled. No observed financial numbers are embedded in the worker.
const WDI_GDP = {
  gdp: { id:"NY.GDP.MKTP.CD", label:"GDP (current US$)", unit:"USD", license_at:"2026-11-15T05:41:05.848563+00:00", filtered:true },
  gdp_per_capita: { id:"NY.GDP.PCAP.CD", label:"GDP per capita (current US$)", unit:"USD/person", license_at:"2026-11-15T05:45:21.582883+00:00" },
  gdp_growth: { id:"NY.GDP.MKTP.KD.ZG", label:"GDP growth (annual %)", unit:"percent", license_at:"2026-11-15T05:45:24.929539+00:00" },
};
const WDI_LICENSE_RELEASE = "2026-11-11";
const WDI_LICENSE_FAILURES = new Map();

function wdiCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i=0;i<text.length;i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i+1] === '"') { cell += '"'; i++; }
      else if (quoted || !cell) quoted = !quoted;
      else throw new Error("WDI CSV unexpected quote");
    } else if (!quoted && (c === "," || c === "\n" || c === "\r")) {
      row.push(cell); cell="";
      if (c !== ",") { rows.push(row); row=[]; if (c === "\r" && text[i+1] === "\n") i++; }
    } else cell += c;
  }
  if (quoted) throw new Error("WDI CSV unterminated quote");
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const WDI_CRC_TABLE = Uint32Array.from({length:256},(_,byte) => {
  let crc=byte;
  for (let i=0;i<8;i++) crc=(crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc >>> 0;
});

function wdiCrc(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (crc >>> 8) ^ WDI_CRC_TABLE[(crc ^ byte) & 255];
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function wdiUnzip(bytes, id) {
  if (bytes.length > 1000000 || bytes.length < 22) throw new Error("WDI ZIP size invalid");
  const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end = bytes.length-22;
  while (end >= Math.max(0,bytes.length-65557) && v.getUint32(end,true) !== 0x06054b50) end--;
  if (end < 0 || v.getUint16(end+4,true) || v.getUint16(end+6,true)) throw new Error("WDI ZIP directory invalid");
  const count = v.getUint16(end+10,true), size = v.getUint32(end+12,true);
  let at = v.getUint32(end+16,true); const finish = at+size;
  if (count !== 3 || v.getUint16(end+8,true) !== count || finish !== end) throw new Error("WDI ZIP entry count invalid");
  const files = {};
  for (let i=0;i<count;i++) {
    if (at+46 > finish || v.getUint32(at,true) !== 0x02014b50) throw new Error("WDI ZIP entry invalid");
    const flags=v.getUint16(at+8,true), method=v.getUint16(at+10,true), crc=v.getUint32(at+16,true);
    const compressed=v.getUint32(at+20,true), expanded=v.getUint32(at+24,true);
    const length=v.getUint16(at+28,true), extra=v.getUint16(at+30,true), comment=v.getUint16(at+32,true), offset=v.getUint32(at+42,true);
    const name=new TextDecoder().decode(bytes.subarray(at+46,at+46+length));
    if (flags & 1 || method !== 8 || compressed > 500000 || expanded > 1000000 || at+46+length+extra+comment > finish
        || !new RegExp(`^(?:Metadata_(?:Indicator|Country)_)?API_${id.replaceAll(".","\\.")}_DS2_en_csv_v2_\\d+\\.csv$`).test(name) || files[name]) throw new Error("WDI ZIP source/name invalid");
    if (offset+30 > at || v.getUint32(offset,true) !== 0x04034b50 || v.getUint16(offset+8,true) !== method) throw new Error("WDI ZIP local header invalid");
    const localNameLength=v.getUint16(offset+26,true), start=offset+30+localNameLength+v.getUint16(offset+28,true);
    if (new TextDecoder().decode(bytes.subarray(offset+30,offset+30+localNameLength)) !== name || start+compressed > at) throw new Error("WDI ZIP local identity invalid");
    const stream=new Blob([bytes.subarray(start,start+compressed)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const reader=stream.getReader(), chunks=[]; let total=0;
    for (;;) { const {done,value}=await reader.read(); if (done) break; total += value.length; if (total > expanded) { await reader.cancel(); throw new Error("WDI ZIP expanded size invalid"); } chunks.push(value); }
    const data=new Uint8Array(total);let p=0;for (const chunk of chunks) { data.set(chunk,p);p+=chunk.length; }
    if (total !== expanded || wdiCrc(data) !== crc) throw new Error("WDI ZIP checksum invalid");
    files[name]=new TextDecoder("utf-8",{fatal:true}).decode(data).replace(/^\ufeff/,"");
    at += 46+length+extra+comment;
  }
  if (at !== finish) throw new Error("WDI ZIP directory trailing data");
  return files;
}

function wdiRead(files, spec) {
  const names=Object.keys(files), dataName=names.find(n => n.startsWith("API_")), metaName=names.find(n => n.startsWith("Metadata_Indicator_"));
  if (!dataName || !metaName) throw new Error("WDI files missing");
  const rows=wdiCsv(files[dataName]), meta=wdiCsv(files[metaName]);
  if (rows[0]?.[0] !== "Data Source" || rows[0]?.[1] !== "World Development Indicators" || rows[2]?.[0] !== "Last Updated Date" || !/^20\d{2}-\d{2}-\d{2}$/.test(rows[2]?.[1])
      || JSON.stringify(rows[4]?.slice(0,4)) !== JSON.stringify(["Country Name","Country Code","Indicator Name","Indicator Code"])
      || JSON.stringify(meta[0]?.slice(0,4)) !== JSON.stringify(["INDICATOR_CODE","INDICATOR_NAME","SOURCE_NOTE","SOURCE_ORGANIZATION"])
      || meta[1]?.[0] !== spec.id || meta[1]?.[1] !== spec.label || !meta[1]?.[2] || !meta[1]?.[3]) throw new Error("WDI metadata identity invalid");
  const years=rows[4].slice(4,-1);
  if (!years.length || years.some((y,i) => !/^(?:19|20)\d{2}$/.test(y) || i && Number(y) !== Number(years[i-1])+1)) throw new Error("WDI year columns invalid");
  const countries={};
  for (const row of rows.slice(5).filter(r => r.some(c => c))) {
    if (row.length !== rows[4].length || !/^[A-Z0-9]{3}$/.test(row[1]) || countries[row[1]] || row[2] !== spec.label || row[3] !== spec.id || row[row.length-1] !== "") throw new Error("WDI country identity/shape invalid");
    const values={};
    for (let i=0;i<years.length;i++) {
      const value=row[i+4];
      if (value && (!/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(Number(value)) || spec.unit !== "percent" && Number(value) <= 0)) throw new Error("WDI numeric observation invalid");
      values[years[i]]=value === "" ? null : Number(value);
    }
    countries[row[1]]={name:row[0],values};
  }
  if (Object.keys(countries).length < 200) throw new Error("WDI country table truncated");
  return {countries,years,source_updated_at:rows[2][1],definition:meta[1][2],data_provider:meta[1][3]};
}

async function wdiGdpSnapshot(spec) {
  const url=`https://api.worldbank.org/v2/en/indicator/${spec.id}?downloadformat=csv`;
  const packet=await finCached(`wdi-zip:${url}`,MACRO_TTL*1000,async () => {
    const cache=typeof caches !== "undefined" ? caches.default : null, key=new Request(url);
    const hit=cache && await cache.match(key);
    if (hit) { const saved=await hit.json(), age=Date.now()-Date.parse(saved.fetched_at); if (Number.isFinite(age) && age >= 0 && age < MACRO_TTL*1000 && saved.series_id === spec.id) return saved; }
    const response=await fetch(url,{headers:{"User-Agent":FIN_UA,accept:"application/zip"},signal:AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error(`WDI CSV HTTP ${response.status}`);
    const data=wdiRead(await wdiUnzip(new Uint8Array(await response.arrayBuffer()),spec.id),spec);
    const saved={...data,series_id:spec.id,fetched_at:new Date().toISOString()};
    if (cache) { try { await cache.put(key,new Response(JSON.stringify(saved),{headers:{"content-type":"application/json","cache-control":`public, max-age=${MACRO_TTL}`}})); } catch (_) { /* Best effort Cache API, never KV. */ } }
    return saved;
  });
  return {...packet,source_url:url};
}

async function wdiGdpLicense(spec, release) {
  const url=`https://api.worldbank.org/v2/sources/2/series/${spec.id}/${spec.filtered ? "metatypes/License_Type/" : ""}metadata?format=json`;
  let packet;
  if (!WDI_LICENSE_FAILURES.has(spec.id) || Date.now()-WDI_LICENSE_FAILURES.get(spec.id) >= 60000 || release !== WDI_LICENSE_RELEASE) {
    try { packet=await macroLoad(url,86400,2000); WDI_LICENSE_FAILURES.delete(spec.id); }
    catch (_) { WDI_LICENSE_FAILURES.set(spec.id,Date.now()); }
  }
  if (packet) {
    const source=packet.data?.source, concepts=source?.[0]?.concept, variables=concepts?.[0]?.variable;
    const licenses=variables?.[0]?.metatype?.filter(m => m.id === "License_Type");
    if (packet.data.pages !== 1 || source?.length !== 1 || source[0].id !== "2" || concepts?.length !== 1 || concepts[0].id !== "Series" || variables?.length !== 1 || variables[0].id !== spec.id
        || licenses?.length !== 1 || licenses[0].value !== "CC BY-4.0") throw new Error("WDI GDP licence missing or changed");
    return {url,mode:"live_metadata",fetched_at:packet.fetched_at};
  }
  // Permission is a recorded producer fact, usable only for the exact release
  // it was checked against. An explicit changed licence never reaches here.
  if (release !== WDI_LICENSE_RELEASE) throw new Error("WDI GDP release licence unverified");
  return {url,mode:"retained_metadata_same_release",fetched_at:spec.license_at};
}

async function wdiGdpAnswer(raw, query, country) {
  const unavailable=(reason,code="metric_unavailable") => financialUnavailable(raw,reason,code);
  if (!country) return unavailable("name exactly one country or economy for the annual indicator","unsupported_asset");
  const text=raw.toLowerCase();
  if (/\bppp\b|purchasing power|international dollars|\bconstant\b|\breal\b(?!\s+gdp\s+growth)|\bforecast\b|\bgnp\b|\bgni\b/.test(text)) return unavailable("this GDP route provides current-US-dollar totals/per-capita observations or annual real GDP growth, not a PPP or constant-price level");
  if (/originally|first (?:release|reported)|\barchive\b/.test(text)) return unavailable("historical release vintages are not available","vintage_unavailable");
  const date=macroDate(raw,query),years=[...text.matchAll(/\b(?:19|20)\d{2}\b/g)].map(m => m[0]);
  if (query.has("year")) years.push(query.get("year"));
  // macroDate's older monthly window is 2000+, but these annual producer tables
  // include earlier years. Preserve the exact selector instead of using latest.
  if (years.length) { date.year=Number(years[0]); date.invalid=years.some(y => !/^(?:19|20)\d{2}$/.test(y) || Number(y) < 1960 || Number(y) >= new Date().getUTCFullYear()); }
  if (date.invalid || new Set(years).size > 1 || date.month || date.day || ["date","day","quarter","since","until"].some(k => query.has(k)) || /\bquarter|\bq[1-4]\b|\bmonthly\b|\bdaily\b|\byesterday\b|\btomorrow\b|\b(?:19|20)\d{2}-\d{2}|\b(?:last|next) (?:year|month|week)\b|\bfiscal\b|\bfy\d|\bttm\b|\brolling\b|\btrailing\b/.test(text)
      || query.has("period") && !["annual","year","latest"].includes(query.get("period"))) return unavailable("only one exact calendar year or latest published annual observation is supported; conflicting periods are not substituted","invalid_selector");
  const growth=/\bgrowth\b|\bchange\b/.test(text), perCapita=/\bper capita\b|\bper person\b/.test(text);
  const metric=growth ? "gdp_growth" : perCapita ? "gdp_per_capita" : "gdp",spec=WDI_GDP[metric];
  if (growth && perCapita || query.has("metric") && ![metric,spec.id].includes(query.get("metric"))) return unavailable("conflicting or unavailable GDP metric selector","invalid_selector");
  const selectors=[query.get("unit"),query.get("units"),query.get("currency")].filter(Boolean).map(s => s.toLowerCase());
  const unitText=`${text} ${selectors.join(" ")}`;
  if (/\b(?:eur|euros?|gbp|pounds?|jpy|yen|cny|yuan|cad|aud|chf|inr|rupees?|local currency)\b|[€£¥]/.test(unitText)) return unavailable("this route does not substitute USD for a requested foreign or local currency","invalid_unit");
  const bps=/basis points?|\bbps\b/.test(unitText), pct=/\bpercent(?:age)?\b|%/.test(unitText);
  if (/\bfractions?\b|\bdecimals?\b|percentage points?|\b(?:difference|increase|decrease)\b|\b(?:volume|market cap|capitalization|capitalisation|revenue|net income|inflation|unemployment)\b/.test(text)) return unavailable("that transformation or additional financial metric cannot be substituted with one GDP observation");
  const scales=[["thousand",1e3],["million",1e6],["billion",1e9],["trillion",1e12]].filter(([name]) => new RegExp(`\\b${name}s?\\b`).test(unitText));
  if (bps && pct || scales.length > 1 || growth && scales.length || !growth && (bps || pct) || growth && /\busd\b|\bdollars?\b/.test(unitText)
      || selectors.some(s => growth ? !/^(?:percent|percentage|%|basis points?|bps)$/.test(s) : !/^(?:usd|dollars?|us dollars?|usd\/person|usd[ /-]?(?:thousands?|millions?|billions?|trillions?)|thousands?|millions?|billions?|trillions?)$/.test(s))) return unavailable("requested GDP unit is incompatible, conflicting or unknown","invalid_unit");
  const packet=await wdiGdpSnapshot(spec),row=packet.countries[country.id];
  const year=date.year ? String(date.year) : packet.years.slice().reverse().find(y => Number(y) < new Date().getUTCFullYear() && Number.isFinite(row?.values[y]));
  const value=row?.values[year];
  if (!Number.isFinite(value) || Number(year) >= new Date().getUTCFullYear()) return unavailable("the requested completed-year observation is missing; no neighboring year or zero was substituted","period_unavailable");
  const license=await wdiGdpLicense(spec,packet.source_updated_at), converted=growth && bps ? value*100 : value;
  const unit=growth && bps ? "basis points" : spec.unit;
  const displayScale=scales[0]?.[1] || 1, displayUnit=scales.length ? `${spec.unit} ${scales[0][0]}s` : unit;
  const summary=`${row.name} ${spec.label}: ${group(converted/displayScale)} ${displayUnit} for ${year}. Source: World Bank, World Development Indicators; dataset updated ${packet.source_updated_at}. This is an annual observation, not a live market value.`;
  return macroResult({asset:row.name,country_code:country.id,metric,value:converted,unit,series_id:spec.id,observation_period:year,as_of:year,
    source_updated_at:packet.source_updated_at,source:"World Bank: World Development Indicators",source_url:packet.source_url,
    source_snapshot_scope:"all_economies_complete_annual_series_csv",definition:packet.definition,data_provider:packet.data_provider,fetched_at:packet.fetched_at,
    source_value:value,source_unit:spec.unit,normalization:{formula:growth && bps ? "basis_points = source_percent * 100" : "value = source value",factor:growth && bps ? 100 : 1},
    ...(scales.length ? {display_value:converted/displayScale,display_unit:displayUnit,display_scale:displayScale} : {}),
    frequency:"annual",is_live:false,revision_policy:"Current WDI dataset vintage; historical national estimates may be revised. Retrieval date is not an observation or release date.",
    attribution:`World Bank WDI / ${packet.data_provider}; CC BY 4.0. Changes: selected country/year and formatted the published value${bps ? "; converted percent to basis points" : ""}; no endorsement implied.`,
    license:"CC BY 4.0 with World Bank dataset terms",license_url:WB_LICENSE,license_metadata_url:license.url,license_metadata_mode:license.mode,license_metadata_fetched_at:license.fetched_at},summary);
}

async function worldBankAnswer(raw, query, country) {
  if (/\bgdp\b|gross domestic product/i.test(raw)) return wdiGdpAnswer(raw,query,country);
  if (!country) return financialUnavailable(raw, "name one country or economy for the annual indicator", "unsupported_asset");
  const text = raw.toLowerCase();
  const date = macroDate(raw, query);
  if (date.invalid || date.month || /\bquarter|\bq[1-4]\b|\bppp\b|per capita|constant|real gdp(?! growth)/.test(text)) return financialUnavailable(raw, "the requested definition or subannual period is not one of this route's annual World Bank indicators", "metric_unavailable");
  if (/\bcpi\b.*\bindex\b|\bindex\b.*\bcpi\b|\b(?:eur|euros?|gbp|pounds?|yen|cny|renminbi|local currency)\b|\bcore\b|month.over.month|year.over.year|\byoy\b|\bmom\b/.test(text)) return financialUnavailable(raw, "a monthly index, inflation subseries or different currency cannot be substituted with an annual World Bank indicator", "metric_unavailable");
  const metric = /\bgdp\b|gross domestic product/.test(text) ? /growth|change/.test(text) ? "gdp_growth" : "gdp" : /unemployment/.test(text) ? "unemployment" : "inflation";
  const spec = WB_METRICS[metric];
  const end = new Date().getUTCFullYear();
  const start = date.year || end - 6;
  const url = `https://api.worldbank.org/v2/country/${country.id}/indicator/${spec.id}?format=json&date=${start}:${end}&per_page=100`;
  const packet = await macroLoad(url);
  const [meta, records] = packet.data;
  if (!Array.isArray(records) || meta.pages !== 1) throw new Error("World Bank series unavailable or truncated");
  const rows = records.filter(r => r.countryiso3code === country.id && r.indicator?.id === spec.id).sort((a, b) => b.date.localeCompare(a.date));
  const row = date.year ? rows.find(r => r.date === String(date.year)) : rows.find(r => Number.isFinite(r.value));
  if (!row || !Number.isFinite(row.value)) return financialUnavailable(raw, "the annual observation is missing; no neighboring year was substituted", "period_unavailable");
  const metadataURL = `https://api.worldbank.org/v2/indicator/${spec.id}?format=json`;
  const detail = await macroLoad(metadataURL, 86400);
  const indicator = detail.data[1]?.find(i => i.id === spec.id);
  if (!indicator || indicator.source?.id !== "2") throw new Error("World Bank metadata mismatch");
  const display = spec.unit === "USD" ? `${group(row.value)} USD` : `${Number(row.value.toFixed(6))}%`;
  const summary = `${row.country.value} ${spec.label}: ${display} for ${row.date}. Source: World Bank, World Development Indicators; dataset updated ${meta.lastupdated}. This is an annual observation, not a live market value.`;
  return macroResult({ asset: row.country.value, country_code: country.id, metric, value: row.value, unit: spec.unit,
    series_id: spec.id, observation_period: row.date, as_of: row.date, source_updated_at: meta.lastupdated,
    observation_status: row.obs_status, source: "World Bank: World Development Indicators", source_url: url,
    metadata_url: metadataURL, definition: indicator.sourceNote, data_provider: indicator.sourceOrganization,
    fetched_at: packet.fetched_at, revision_policy: "Current World Bank dataset vintage; revised national estimates may differ from earlier releases.",
    attribution: `The World Bank: World Development Indicators: ${indicator.sourceOrganization}`,
    license: "CC BY 4.0 with World Bank dataset terms", license_url: WB_LICENSE }, summary);
}

async function macroAnswer(raw, query) {
  const text = raw.toLowerCase();
  const kind = NYFED_RATE_PATTERN.test(text) || /\bcpi\b|consumer price|\binflation\b|\bunemployment\b|\bgdp\b|gross domestic product|\bsofr\b|\beffr\b|\bobfr\b|federal funds|fed funds|\bfed rate\b|\bfomc\b|secured overnight financing|overnight bank funding/.test(text);
  if (!kind) return null;
  if (/\bforecast|\bpredict|\bttm\b|trailing twelve|\bmedian\b/.test(text)) return financialUnavailable(raw, "the requested transformation or forecast is not a published observation supported by this route", "metric_unavailable");
  if (macroVintage(raw, query)) return financialUnavailable(raw, "historical release vintages are not available; current revised observations must not be labelled as originally released", "vintage_unavailable");
  const country = macroCountry(raw, query.get("country"));
  if (NYFED_RATE_PATTERN.test(text)) return nyfedAnswer(raw, query);
  if (/\bgdp\b|gross domestic product|world bank/.test(text) || country && country.id !== "USA") return worldBankAnswer(raw, query, country);
  if (!country && !/\bu-?3\b|\bcpi-u\b/.test(text)) return financialUnavailable(raw, "specify a country for the macroeconomic series", "unsupported_asset");
  return blsAnswer(raw, query, /unemployment/.test(text));
}

// Annual national listed-company market capitalization. No crypto proxy values.
const EQUITY_CAP_ID = "CM.MKT.LCAP.CD";
const EQUITY_CAP_META = "https://api.worldbank.org/v2/indicator/CM.MKT.LCAP.CD?format=json";
const EQUITY_CAP_LICENSE = "https://api.worldbank.org/v2/sources/2/series/CM.MKT.LCAP.CD/metatypes/License_Type/metadata?format=json";
const EQUITY_CAP_SOURCE_BACKOFF = new Map();
// Literal producer licence metadata retained with its HTTP receipt by the
// financial job, not a guessed/default licence. Only the already licensed WDI
// release may use this record during a transport outage. Prices are never
// embedded, and a newer release or explicit metadata change must validate live.
const EQUITY_CAP_LICENSE_SNAPSHOT = {
  data: {"page":1,"pages":1,"per_page":"5000","total":1,"source":[{"id":"2","name":"World Development Indicators","concept":[{"id":"Series","variable":[{"id":"CM.MKT.LCAP.CD","metatype":[{"id":"License_Type","value":"CC BY-4.0"}]}]}]}]},
  fetched_at: "2026-11-13T07:26:10.018084+00:00",
  source_updated_at: "2026-11-11"
};
let equityCapLicenseFailedAt = null;

function equityCapMetadata(packet) {
  // Do not turn empty, truncated, ambiguous or differently scoped metadata
  // into a default licence. The filtered public API must identify this series.
  if (packet?.pages !== 1 || !Array.isArray(packet.source) || packet.source.length !== 1 || packet.source[0].id !== "2") throw new Error("national equity licence source mismatch");
  const concepts = packet.source[0].concept;
  if (!Array.isArray(concepts) || concepts.length !== 1 || concepts[0].id !== "Series") throw new Error("national equity licence concept mismatch");
  const variables = concepts[0].variable;
  if (!Array.isArray(variables) || variables.length !== 1 || variables[0].id !== EQUITY_CAP_ID) throw new Error("national equity licence series mismatch");
  const types = variables[0].metatype;
  if (!Array.isArray(types) || types.length !== 1 || types[0].id !== "License_Type" || types[0].value !== "CC BY-4.0") throw new Error("national equity licence missing or changed");
  return { License_Type: types[0].value };
}

async function equityCapLicense(sourceUpdatedAt) {
  let packet;
  let sourceError;
  if (equityCapLicenseFailedAt === null || Date.now() - equityCapLicenseFailedAt >= 60000 || sourceUpdatedAt !== EQUITY_CAP_LICENSE_SNAPSHOT.source_updated_at) {
    try {
      packet = await macroLoad(EQUITY_CAP_LICENSE, 86400, 2000);
      equityCapLicenseFailedAt = null;
    } catch (error) {
      equityCapLicenseFailedAt = Date.now();
      sourceError = error;
    }
  }
  if (packet) {
    // Validation deliberately occurs outside the transport catch. An explicit
    // different/malformed licence cannot be hidden by the retained record.
    return { ...equityCapMetadata(packet.data), fetched_at: packet.fetched_at, mode: "live_metadata", source_updated_at: sourceUpdatedAt };
  }
  if (sourceUpdatedAt !== EQUITY_CAP_LICENSE_SNAPSHOT.source_updated_at) throw sourceError || new Error("unverified national equity dataset release");
  return { ...equityCapMetadata(EQUITY_CAP_LICENSE_SNAPSHOT.data), fetched_at: EQUITY_CAP_LICENSE_SNAPSHOT.fetched_at,
    mode: "retained_metadata_same_release", source_updated_at: EQUITY_CAP_LICENSE_SNAPSHOT.source_updated_at };
}

function equityCapRecords(packet, country, year, shared) {
  const [meta, records] = packet.data || [];
  if (meta?.sourceid !== "2" || meta.pages !== 1 || !Array.isArray(records) || records.length !== Number(meta.total)) throw new Error("national equity source missing or truncated");
  if (records.some(r => r.indicator?.id !== EQUITY_CAP_ID || !/^\d{4}$/.test(r.date) || year && r.date !== year || !shared && r.countryiso3code !== country.id)) throw new Error("national equity source identity mismatch");
  const rows = records.filter(r => r.countryiso3code === country.id);
  if (new Set(rows.map(r => r.date)).size !== rows.length) throw new Error("national equity source duplicated observations");
  return { packet, meta, rows };
}

async function equityCapSnapshot(country, year, span) {
  // A single bounded all-economy year snapshot serves many national questions,
  // including missing observations. Still require sourceid=2 in the response.
  // On an unavailable bulk route, use the same producer's country route.
  if (year) {
    const sharedURL = `https://api.worldbank.org/v2/country/all/indicator/${EQUITY_CAP_ID}?format=json&date=${year}&per_page=500`;
    const failedAt = EQUITY_CAP_SOURCE_BACKOFF.get(year);
    if (!failedAt || Date.now() - failedAt >= 60000) {
      try {
        const packet = await macroLoad(sharedURL, MACRO_TTL, 2500);
        const result = equityCapRecords(packet, country, year, true);
        EQUITY_CAP_SOURCE_BACKOFF.delete(year);
        return { ...result, url: sharedURL, snapshot_scope: "all_economies_one_year" };
      } catch (error) {
        EQUITY_CAP_SOURCE_BACKOFF.set(year, Date.now());
        while (EQUITY_CAP_SOURCE_BACKOFF.size > 8) EQUITY_CAP_SOURCE_BACKOFF.delete(EQUITY_CAP_SOURCE_BACKOFF.keys().next().value);
      }
    }
  }
  const url = `https://api.worldbank.org/v2/country/${country.id}/indicator/${EQUITY_CAP_ID}?format=json&source=2&date=${span}&per_page=100`;
  const packet = await macroLoad(url, MACRO_TTL, 4500);
  return { ...equityCapRecords(packet, country, year, false), url, snapshot_scope: "single_economy" };
}

async function equityCountry(raw, explicit) {
  const catalog = (await macroLoad("https://api.worldbank.org/v2/country?format=json&per_page=400", 86400)).data;
  if (catalog?.[0]?.pages !== 1 || !Array.isArray(catalog[1])) throw new Error("country catalogue unavailable or truncated");
  const countries = catalog[1].filter(c => c.region?.id && c.region.id !== "NA");
  const clean = value => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  let text = ` ${clean(String(raw).replace(/\b(?:US|U\.S\.)\s*dollars?\b|\bUS\$/gi, " USD "))} `;
  const aliases = {USA:["us","usa","united states of america"],GBR:["uk","britain"],DEU:["germany"],KOR:["south korea"]};
  const names = countries.flatMap(c => [clean(c.name), c.id.toLowerCase(), ...(aliases[c.id] || [])].map(name => ({name,c}))).sort((a,b) => b.name.length-a.name.length);
  const hits = new Map();
  for (const {name,c} of names) {
    const needle = ` ${name} `;
    if (text.includes(needle)) { hits.set(c.id,c); text = text.split(needle).join(" "); }
  }
  if (explicit) {
    const c = countries.find(c => [c.id,c.iso2Code].includes(explicit.toUpperCase()));
    if (!c) return null;
    hits.set(c.id,c);
  }
  return hits.size === 1 ? [...hits.values()][0] : null;
}

async function equityMarketAnswer(raw, query) {
  const text = String(raw || "").toLowerCase();
  const nationalScope = /\bstock markets?\b|\bequity markets?\b|\blisted domestic companies\b|\bdomestic equities\b/.test(text);
  const cap = /\bmarket cap(?:itali[sz]ation)?\b|\bmarket capitalisation\b|\bmarket value\b|\bcapitali[sz]ation\b/.test(text);
  if (!nationalScope || !cap) return null;
  const unsupported = (reason, code = "metric_unavailable") => financialUnavailable(raw, reason, code);
  const country = await equityCountry(raw, query.get("country"));
  if (!country) return unsupported("name exactly one country for national listed-domestic-company capitalization", "unsupported_asset");
  if (matchCrypto(raw) || Object.entries(COMPANIES).some(([name,ticker]) => new RegExp(`\\b(?:${name}|${ticker})\\b`, "i").test(raw))) {
    return unsupported("a national stock-market total cannot answer an individual company or cryptocurrency valuation");
  }
  if (macroVintage(raw, query) || /originally released|originally reported|archive edition/.test(text) || query.has("version") || query.has("vintage")) {
    return unsupported("this route reads the current WDI dataset vintage, not a historical release or archive edition", "vintage_unavailable");
  }
  if (/\blive\b|\bcurrent\b(?!\s+(?:us\s*)?dollars?\b|\s+us\$)|\btoday\b|\bnow\b|\bforecast\b|\bpredict|\bintraday\b/.test(text)) {
    return unsupported("the source reports year-end observations, not current, intraday or forecast market capitalization", "period_unavailable");
  }
  if (/\bgdp\b|\bpercent|\bratio\b|\bper capita\b|\bppp\b|\binflation\b|\bconstant\b|\breal\b|\bgrowth\b|\bchange\b|\bvolume\b|\bforeign\b|\bfree.float\b|\bindex\b|\bs&p\b|\bnyse\b|\bnasdaq\b/.test(text)) {
    return unsupported("the available series is an absolute national total for listed domestic companies in current US dollars, not that alternative metric or exchange subset");
  }
  if (/\b(?:eur|euros?|gbp|pounds?|jpy|yen|cny|renminbi|local currency|cad|aud|inr|rupees?)\b|[€£¥]/.test(text)) {
    return unsupported("this source reports USD using year-end exchange rates; it does not supply the requested alternative currency");
  }
  if (query.has("metric") && !["market_cap", "market_cap_usd", EQUITY_CAP_ID].includes(query.get("metric"))) return unsupported("conflicting metric selector", "invalid_selector");
  if (query.has("period") && !["annual", "year", "year_end"].includes(query.get("period"))) return unsupported("only annual year-end periods are available", "invalid_selector");
  if (["date", "month", "quarter", "currency"].some(k => query.has(k)) || /\bq[1-4]\b|\bquarter|\bmonth|\bdaily\b|\byesterday\b|\blast week\b|\bttm\b|\btrailing\b/.test(text)) return unsupported("only an exact calendar year or latest published annual observation is supported", "invalid_selector");
  const dates = [...new Set((text.match(/\b(?:19|20)\d{2}\b/g) || []))];
  const explicit = query.get("year");
  if (dates.length > 1 || explicit && dates.length && explicit !== dates[0]) return unsupported("multiple or conflicting years require separate requests", "invalid_selector");
  const year = explicit || dates[0];
  const parsed = macroDate(raw, query);
  if (parsed.month || parsed.day) return unsupported("monthly and daily observations cannot be replaced with a year-end total", "invalid_selector");
  const latest = !year && /\blatest\b|\bmost recent\b|\blast published\b/.test(text) && /\bannual\b|\byear.end\b|\byearly\b/.test(text);
  if (!year && !latest) return unsupported("specify a calendar year, or ask for the latest published annual observation", "invalid_selector");
  const end = new Date().getUTCFullYear() - 1;
  if (year && (!/^(?:19|20)\d{2}$/.test(year) || Number(year) < 1960 || Number(year) > end)) return unsupported("the requested completed calendar year is invalid or unpublished", "period_unavailable");
  const span = year || `${end - 6}:${end}`;
  const { url, packet, meta, rows, snapshot_scope } = await equityCapSnapshot(country, year, span);
  const row = year ? rows.find(r => r.date === year) : rows.filter(r => Number.isFinite(r.value)).sort((a,b) => b.date.localeCompare(a.date))[0];
  if (!row || !Number.isFinite(row.value) || row.value <= 0) return unsupported("the requested market-year observation is absent; no adjacent year or zero was substituted", "period_unavailable");
  if (row.value > 1e15) throw new Error("national equity value exceeds the intent's USD range");
  const detail = (await macroLoad(EQUITY_CAP_META, 86400)).data;
  const indicator = detail?.[1]?.find(i => i.id === EQUITY_CAP_ID && i.source?.id === "2");
  const license = await equityCapLicense(meta.lastupdated);
  if (!indicator || license.License_Type !== "CC BY-4.0") throw new Error("national equity metadata or data licence changed");
  const summary = `${row.country.value}: market capitalization of listed domestic companies was ${group(row.value)} USD at year-end ${row.date}. Source: World Bank WDI / ${indicator.sourceOrganization}. This is an annual national equity-market total, not a live quote or an individual asset valuation.`;
  return macroResult({ asset: `${row.country.value} listed domestic companies`, country_code: country.id,
    metric: "listed_domestic_companies_market_cap", market_cap_usd: row.value, value: row.value, unit: "USD",
    volume_24h_usd: null, market_scope: "national_listed_domestic_companies", frequency: "annual", is_live: false,
    series_id: EQUITY_CAP_ID, observation_period: row.date, as_of: `${row.date}-12-31`, source_updated_at: meta.lastupdated,
    observation_status: row.obs_status, source: "World Bank: World Development Indicators", source_url: url,
    metadata_url: EQUITY_CAP_META, definition: indicator.sourceNote, data_provider: indicator.sourceOrganization,
    fetched_at: packet.fetched_at, source_snapshot_scope: snapshot_scope, revision_policy: "Current WDI dataset vintage; historical annual estimates may be revised.",
    attribution: `World Bank WDI / ${indicator.sourceOrganization}; CC BY 4.0. Changes: selected country/year and formatted the published USD value; no endorsement implied.`,
    license: "CC BY 4.0 with World Bank dataset terms", license_url: WB_LICENSE, license_metadata_url: EQUITY_CAP_LICENSE,
    license_metadata_fetched_at: license.fetched_at, license_metadata_mode: license.mode,
    license_metadata_source_updated_at: license.source_updated_at }, summary);
}

async function improvedFinancialAnswer(raw, query) {
  const equity = !query.get("type") || query.get("type") === "macro" ? await equityMarketAnswer(raw, query) : null;
  if (equity) return { body: equity, routed: "equity_market" };
  const macro = !query.get('type') || query.get('type') === 'macro' ? await macroAnswer(String(raw || ''), query) : null;
  if (macro) return { body: macro, routed: 'macro' };
  const input = String(raw || "").trim();
  const type = (query.get("type") || "").toLowerCase();
  const coins = financialCryptos(input);
  const coin = coins[0] || matchCrypto(input);
  if (type === "crypto" || coin || !input || TEMPLATE.test(input)) {
    const boundary = financialCryptoBoundary(input, query, coins);
    if (boundary) return { body: boundary, routed: "crypto" };
  }
  const accounting = /revenue|net income|operating income|earnings|\beps\b|assets|liabilities|equity|cash|debt|shares outstanding/.test(input.toLowerCase()) || query.has("metric") || query.has("company") || query.has("ticker");
  if (type === "stock") return { body: await stockQuote(extractStock(input, query.get("symbol"))), routed: "stock" };
  if (["tvl", "protocol", "chain"].includes(type) || /total value locked|\btvl\b/i.test(input)) return { body: await tvlLookup(extractTvlEntity(input)), routed: "tvl" };
  if (/\bstock\b|\bshare price\b|\bnasdaq\b|\bnyse\b/i.test(input) && !accounting) return { body: await stockQuote(extractStock(input, "")), routed: "stock" };
  if (accounting || type === "company" || (!coin && Object.entries(COMPANIES).some(([name, ticker]) => new RegExp(`\\b(?:${name}|${ticker})\\b`, "i").test(input)))) {
    return { body: await secAnswer(input, query), routed: "accounting" };
  }
  if (type === "crypto" || coin || !input || TEMPLATE.test(input)) {
    const asset = coin || extractCrypto(input || "bitcoin");
    const quote = await cryptoQuote(asset);
    const body = marketSummary(quote);
    // One concise, source-labelled value; never a band of alternative candidate prices.
    const summary = `${quote.name} (${quote.symbol}) last traded at $${group(quote.price)} USD on ${quote.source.replace(" public ticker", "")}. This source does not report circulating supply or market capitalization.`;
    return { body: { ...body, asset: quote.name, summary, answer: summary, metrics: `price_usd=${quote.price}; exchange_volume_24h_usd=${quote.volume_24h ?? "unavailable"}`,
      readings: `${summary} Exchange volume at the last price: ${quote.volume_24h ?? "unavailable"} USD; observed ${body.as_of}.`,
      change_24h_percent: null, change_since_utc_open_percent: quote.change_24h,
      volume_scope: "single_exchange", volume_method: "base-asset 24h volume multiplied by last trade price",
      change_scope: "Kraken UTC-day open-to-last change, not a rolling 24h return",
      supported: true }, routed: "crypto" };
  }
  return { body: await secAnswer(input, query), routed: "accounting" };
}

var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return json({ ok: true, intents: ["CRYPTO_PRICE", "CURRENCY_EXCHANGE", "TVL_LOOKUP", "STOCK_PRICE", "FINANCIAL_DATA"] });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph finance miner",
        intents: {
          CRYPTO_PRICE: "/price/{symbol} or /price?symbol=BTC",
          CURRENCY_EXCHANGE: "/fx/{pair} or /fx?from=USD&to=EUR",
          TVL_LOOKUP: "/tvl?protocol=Aave V3 on Base (also Arbitrum, Polygon, Optimism, Avalanche, Gnosis, BSC, or Aave V3 Ethereum core); block-pinned net-held pool TVL, no unverified global or chain-wide total",
          STOCK_PRICE: "/stock/{symbol} or /stock?symbol=AAPL",
          FINANCIAL_DATA: "/financial/{query} or /financial?query=..."
        },
        data: "Kraken, Bitstamp and Gemini public tickers; Frankfurter (ECB reference rates); Chainlink equity reference feeds read on-chain. All keyless."
      });
    }
    if (path === "/price" || path.startsWith("/price/")) {
      const raw = rawFrom(path, q, "/price", "symbol", "ticker", "coin", "asset", "id");
      const asset = extractCrypto(raw);
      try {
        const body = await memoized(`p:${asset.id}`, async () => cryptoSummary(await cryptoQuote(asset)));
        return json(body, 200, 10);
      } catch (err) {
        return json({
          intent: "CRYPTO_PRICE",
          symbol: asset.sym,
          price_usd: null,
          summary: `A price for ${asset.sym} could not be read: none of the exchange tickers this miner uses list that pair against the US dollar right now.`,
          supported: true,
          confidence: 0.3,
          attribution: CREDIT_FIN,
          detail: String(err).slice(0, 160),
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
    }
    if (path === "/fx" || path.startsWith("/fx/")) {
      let inputs;
      try {
        const raw = rawFrom(path, q, "/fx", "pair", "symbols");
        inputs = extractFx(raw, q.get("from_currency") ?? q.get("from") ?? q.get("base"),
          q.get("to_currency") ?? q.get("to") ?? q.get("quote"), q.get("amount"));
      } catch (error) {
        return json({ error: "invalid_params", summary: error.message, converted_amount: null }, 400);
      }
      const { from, to, amount } = inputs;
      try {
        const quote = await fxQuote(from, to);
        return json(fxSummary(quote, amount), 200, 10);
      } catch (error) {
        return json({ intent: "CURRENCY_EXCHANGE_CONVERT", from, to, converted_amount: null, converted: null, rate: null,
          error: error.unsupportedCurrency ? "unsupported_currency" : "source_unavailable", supported: false,
          summary: error.message, attribution: FX_DISCLOSURE, as_of: new Date().toISOString()
        }, error.unsupportedCurrency ? 422 : 503);
      }
    }
    if (path === "/tvl" || path.startsWith("/tvl/")) {
      const raw = rawFrom(path, q, "/tvl", "protocol", "slug", "chain", "network");
      let entity;
      if (q.get("protocol") || q.get("slug")) entity = q.get("protocol") || q.get("slug");
      else if (q.get("chain") || q.get("network")) entity = q.get("chain") || q.get("network");
      else entity = extractTvlEntity(raw);
      const body = await tvlLookup(entity, q.get("chain") || q.get("network") || "");
      return json(body, body.error === "source_unavailable" ? 503 : 200, body.supported ? 5 : 10);
    }
    if (path === "/stock" || path.startsWith("/stock/")) {
      const raw = rawFrom(path, q, "/stock", "symbol", "ticker");
      const sym = extractStock(raw, q.get("symbol") || q.get("ticker"));
      try {
        const body = await memoized(`sq:${sym}`, () => stockQuote(sym));
        return json(body, 200, 10);
      } catch (err) {
        return json({
          intent: "STOCK_PRICE",
          symbol: sym,
          price: null,
          supported: true,
          summary: `A share price for ${sym} could not be read at this time: the Chainlink reference feed did not answer.`,
          detail: String(err && err.message || err).slice(0, 160),
          confidence: 0.3,
          source: "Chainlink equity reference feed, read on-chain",
          attribution: CREDIT_FIN,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
    }
    if (path === "/financial" || path.startsWith("/financial/")) {
      const raw = rawFrom(path, q, "/financial", "asset", "query", "symbol", "entity", "company", "ticker");
      try {
        const { body, routed } = await memoized(`fd:${JSON.stringify([raw, ...Array.from(q.entries()).sort((a, b) => a[0].localeCompare(b[0]))])}`, () => improvedFinancialAnswer(raw, q));
        return json({ ...body, intent: "FINANCIAL_DATA_GENERAL", resolved_intent: body.intent, routed, query: raw || "bitcoin", asset: body.asset || body.name || raw || "Bitcoin", metrics: body.metrics || body.summary || "" }, 200, 10);
      } catch (err) {
        return json({ ...financialUnavailable(raw, "the public source did not answer", "source_unavailable"), query: raw || null, detail: String(err).slice(0, 160) }, 200);
      }
    }
    return json({ error: "not found", usage: "/price?symbol=, /fx?from=&to=, /tvl?protocol=, /stock?symbol= or /financial?query=" }, 404);
  }
};
export {
  worker_default as default
};
