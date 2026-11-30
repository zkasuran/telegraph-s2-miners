var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var CREDIT = {
  power: "Day-ahead electricity prices from Energy-Charts (Fraunhofer ISE), CC BY 4.0, data from Bundesnetzagentur | SMARD.de.",
  macro: "Macro indicators from World Bank Open Data (https://data.worldbank.org/), CC BY 4.0.",
  loan: "Lending rates from World Bank Open Data (https://data.worldbank.org/), CC BY 4.0.",
  hash: "Bitcoin network stats and BTC price from mempool.space (public chain data), with the Kraken public market as the price fallback.",
  aqi: "Air quality computed from Sensor.Community citizen sensors (https://sensor.community/), Open Database Licence (ODbL).",
  shelf: "Shelf prices from Open Prices, Open Food Facts (https://prices.openfoodfacts.org/), Open Database Licence (ODbL)."
};
var KRAKEN = "https://api.kraken.com/0/public";
var ENERGY_CHARTS = "https://api.energy-charts.info";
var WORLDBANK = "https://api.worldbank.org/v2";
var MEMPOOL = "https://mempool.space/api";
var BLOCKSTREAM = "https://blockstream.info/api";
var SENSOR_COMMUNITY = "https://data.sensor.community";
var OPEN_PRICES = "https://prices.openfoodfacts.org/api/v1";
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(symbol|ticker|pair|base|quote|from|to|zone|country|indicator|product|code|query|question|q|city|location))$/i;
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
var pct2 = /* @__PURE__ */ __name((n) => {
  const v = Number(n);
  return (v > 0 ? "+" : "") + v.toFixed(2);
}, "pct2");
var roundTo = /* @__PURE__ */ __name((x, dp) => Number(Number(x).toFixed(dp)), "roundTo");
var nowIso = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "nowIso");
async function fetchJson(url, timeoutMs = 5e3, headers = {}) {
  const r = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
async function fetchText(url, timeoutMs = 5e3, headers = {}) {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.text();
}
__name(fetchText, "fetchText");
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
function pctLevel(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "not reported";
  const a = Math.abs(v);
  const places = a >= 100 ? [2, 1, 0, -1] : a >= 10 ? [2, 1, 0] : [2, 1, 0];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const p of places) {
    const step = 10 ** -p;
    const w = p >= 0 ? Number(v.toFixed(p)) : Math.round(v / step) * step;
    if (w === 0 && v !== 0) continue;
    const s = p > 0 ? w.toFixed(p) : String(w);
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  const lead = `${out[0]}%`;
  const rest = out.slice(1).map((s) => `${s}%`);
  return rest.length ? `${lead} (${rest.join(", ")})` : lead;
}
__name(pctLevel, "pctLevel");
async function btcPriceUsd() {
  try {
    const d = await fetchJson(`${MEMPOOL}/v1/prices`, 5e3);
    const p = Number(d && d.USD);
    if (Number.isFinite(p) && p > 0) return { price: p, src: "mempool.space price index" };
    throw new Error("mempool no USD price");
  } catch (e) {
    const d = await fetchJson(`${KRAKEN}/Ticker?pair=XBTUSD`, 4e3);
    const row = d && d.result ? Object.values(d.result)[0] : null;
    const last = row ? Number(row.c && row.c[0]) : NaN;
    if (!Number.isFinite(last) || last <= 0) throw new Error("no BTC price");
    return { price: last, src: "Kraken public ticker" };
  }
}
__name(btcPriceUsd, "btcPriceUsd");
var POWER_ZONES = {
  germany: "DE-LU",
  de: "DE-LU",
  "de-lu": "DE-LU",
  luxembourg: "DE-LU",
  austria: "AT",
  at: "AT",
  france: "FR",
  fr: "FR",
  belgium: "BE",
  be: "BE",
  netherlands: "NL",
  nl: "NL",
  holland: "NL",
  switzerland: "CH",
  ch: "CH",
  spain: "ES",
  es: "ES",
  portugal: "PT",
  pt: "PT",
  poland: "PL",
  pl: "PL",
  czech: "CZ",
  cz: "CZ",
  czechia: "CZ",
  hungary: "HU",
  hu: "HU",
  denmark: "DK1",
  dk: "DK1",
  dk1: "DK1",
  dk2: "DK2",
  finland: "FI",
  fi: "FI",
  norway: "NO1",
  no: "NO1",
  sweden: "SE1",
  se: "SE1",
  italy: "IT-North",
  it: "IT-North",
  greece: "GR",
  gr: "GR",
  ireland: "IE",
  ie: "IE",
  romania: "RO",
  ro: "RO",
  bulgaria: "BG",
  bg: "BG"
};
var POWER_ZONE_CODES = /* @__PURE__ */ new Set([
  "DE-LU",
  "AT",
  "FR",
  "BE",
  "NL",
  "CH",
  "ES",
  "PT",
  "PL",
  "CZ",
  "HU",
  "DK1",
  "DK2",
  "FI",
  "NO1",
  "NO2",
  "NO3",
  "NO4",
  "NO5",
  "SE1",
  "SE2",
  "SE3",
  "SE4",
  "IT-North",
  "IT-Centre-North",
  "GR",
  "IE",
  "RO",
  "BG",
  "SI",
  "SK",
  "HR"
]);
function extractZone(raw, qZone) {
  const z = (qZone || "").trim();
  if (z) {
    const up2 = z.toUpperCase();
    return POWER_ZONE_CODES.has(up2) ? up2 : POWER_ZONES[z.toLowerCase()] || up2;
  }
  const s = String(raw || "").trim();
  if (!s || TEMPLATE.test(s)) return "DE-LU";
  const up = s.toUpperCase().replace(/[^A-Z0-9-]/g, " ");
  for (const code of POWER_ZONE_CODES) if (new RegExp(`\\b${code}\\b`).test(up)) return code;
  const lc = s.toLowerCase();
  for (const name of Object.keys(POWER_ZONES)) if (new RegExp(`\\b${name}\\b`).test(lc)) return POWER_ZONES[name];
  return "DE-LU";
}
__name(extractZone, "extractZone");
async function powerPrice(zone) {
  const d = await fetchJson(`${ENERGY_CHARTS}/price?bzn=${encodeURIComponent(zone)}`, 6e3);
  const ts = d.unix_seconds || [];
  const px = d.price || [];
  const rows = [];
  for (let i = 0; i < ts.length; i++) if (px[i] != null && Number.isFinite(Number(px[i]))) rows.push([Number(ts[i]), Number(px[i])]);
  if (!rows.length) throw new Error(`no price series for ${zone}`);
  const now = Math.floor(Date.now() / 1e3);
  let cur = rows[0];
  for (const r of rows) {
    if (r[0] <= now) cur = r;
    else break;
  }
  const vals = rows.map((r) => r[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const mwh = cur[1];
  const kwh = mwh / 1e3;
  const ct = kwh * 100;
  const slotIso = new Date(cur[0] * 1e3).toISOString();
  const summary = `The day-ahead wholesale electricity price in the ${zone} bidding zone is approximately ${figure(mwh, "", " EUR/MWh", [min, max])}, which is about ${figure(roundTo(ct, 2), "", " euro cents per kWh")} (${figure(roundTo(kwh, 4), "", " EUR/kWh")}), for the hour beginning ${slotIso.slice(0, 16).replace("T", " ")} UTC. Across the day the price ranges from ${figure(roundTo(min, 2), "", " EUR/MWh")} to ${figure(roundTo(max, 2), "", " EUR/MWh")}, averaging ${figure(roundTo(avg, 2), "", " EUR/MWh")}.`;
  return {
    intent: "GRID_POWER_PRICE",
    zone,
    unit: "EUR/MWh",
    price_eur_mwh: roundTo(mwh, 4),
    price_eur_kwh: roundTo(kwh, 6),
    price_ct_kwh: roundTo(ct, 4),
    day_min_eur_mwh: roundTo(min, 4),
    day_max_eur_mwh: roundTo(max, 4),
    day_avg_eur_mwh: roundTo(avg, 4),
    slot_start: slotIso,
    summary,
    confidence: 0.95,
    source: "Energy-Charts (Fraunhofer ISE), day-ahead spot",
    readings: `zone ${zone}, price ${numStr(mwh)} EUR/MWh (${numStr(kwh)} EUR/kWh, ${numStr(ct)} ct/kWh), slot ${slotIso}, day min ${numStr(min)}, day max ${numStr(max)}, day avg ${numStr(roundTo(avg, 4))} EUR/MWh, ${rows.length} hourly slots, ${d.license_info || "CC BY 4.0"}, read ${nowIso()}.`,
    attribution: CREDIT.power,
    as_of: nowIso()
  };
}
__name(powerPrice, "powerPrice");
var COUNTRIES = {
  "united states": "US",
  usa: "US",
  us: "US",
  america: "US",
  "united kingdom": "GB",
  uk: "GB",
  britain: "GB",
  gb: "GB",
  germany: "DE",
  de: "DE",
  france: "FR",
  fr: "FR",
  italy: "IT",
  it: "IT",
  spain: "ES",
  es: "ES",
  japan: "JP",
  jp: "JP",
  china: "CN",
  cn: "CN",
  india: "IN",
  in: "IN",
  canada: "CA",
  ca: "CA",
  australia: "AU",
  au: "AU",
  brazil: "BR",
  br: "BR",
  mexico: "MX",
  mx: "MX",
  russia: "RU",
  ru: "RU",
  "south korea": "KR",
  korea: "KR",
  kr: "KR",
  netherlands: "NL",
  nl: "NL",
  switzerland: "CH",
  ch: "CH",
  sweden: "SE",
  se: "SE",
  norway: "NO",
  no: "NO",
  poland: "PL",
  pl: "PL",
  turkey: "TR",
  tr: "TR",
  "south africa": "ZA",
  za: "ZA",
  indonesia: "ID",
  id: "ID",
  nigeria: "NG",
  argentina: "AR",
  ar: "AR",
  "saudi arabia": "SA",
  sa: "SA",
  "euro area": "EMU",
  eurozone: "EMU",
  "european union": "EUU",
  eu: "EUU",
  world: "WLD",
  ireland: "IE",
  ie: "IE",
  portugal: "PT",
  pt: "PT"
};
function extractCountry(s) {
  const lc = String(s || "").toLowerCase();
  for (const name of Object.keys(COUNTRIES).sort((a, b) => b.length - a.length)) {
    if (new RegExp(`\\b${name}\\b`).test(lc)) return COUNTRIES[name];
  }
  const code = (String(s || "").toUpperCase().match(/\b[A-Z]{2,3}\b/g) || []).find((c) => c !== "GDP" && c !== "USD" && c !== "CPI");
  return code || "US";
}
__name(extractCountry, "extractCountry");
async function wbObs(iso, code) {
  const d = await fetchJson(`${WORLDBANK}/country/${encodeURIComponent(iso)}/indicator/${code}?format=json&per_page=10&mrv=8`, 6e3);
  const rows = Array.isArray(d) && Array.isArray(d[1]) ? d[1] : [];
  for (const r of rows) {
    if (r && r.value != null && Number.isFinite(Number(r.value))) {
      return {
        value: Number(r.value),
        year: r.date,
        indicator: r.indicator && r.indicator.value,
        country: r.country && r.country.value,
        iso
      };
    }
  }
  throw new Error(`no observation for ${code} in ${iso}`);
}
__name(wbObs, "wbObs");
var MACRO_INDICATORS = [
  [/gdp\s*per\s*cap|per\s*capita/, { code: "NY.GDP.PCAP.CD", kind: "usd", name: "GDP per capita (current US$)" }],
  [/gdp\s*growth|economic\s*growth|growth\s*rate/, { code: "NY.GDP.MKTP.KD.ZG", kind: "pct", name: "GDP growth (annual %)" }],
  [/\bgdp\b|gross\s*domestic/, { code: "NY.GDP.MKTP.CD", kind: "usdbig", name: "GDP (current US$)" }],
  [/unemploy/, { code: "SL.UEM.TOTL.ZS", kind: "pct", name: "Unemployment, total (% of labor force)" }],
  [/populat/, { code: "SP.POP.TOTL", kind: "count", name: "Population, total" }],
  [/debt/, { code: "GC.DOD.TOTL.GD.ZS", kind: "pct", name: "Central government debt, total (% of GDP)" }],
  [/current\s*account/, { code: "BN.CAB.XOKA.GD.ZS", kind: "pct", name: "Current account balance (% of GDP)" }],
  [/real\s*interest/, { code: "FR.INR.RINR", kind: "pct", name: "Real interest rate (%)" }],
  [/inflation|cpi|consumer\s*price|prices/, { code: "FP.CPI.TOTL.ZG", kind: "pct", name: "Inflation, consumer prices (annual %)" }]
];
function pickMacro(s) {
  const lc = String(s || "").toLowerCase();
  for (const [re, ind] of MACRO_INDICATORS) if (re.test(lc)) return ind;
  return { code: "FP.CPI.TOTL.ZG", kind: "pct", name: "Inflation, consumer prices (annual %)" };
}
__name(pickMacro, "pickMacro");
function macroFigure(value, kind) {
  if (kind === "pct") return pctLevel(value);
  if (kind === "usdbig") return bigUsd(value);
  if (kind === "usd") return priceGrains(value);
  return figure(value);
}
__name(macroFigure, "macroFigure");
async function macroIndicator(country, raw) {
  const ind = pickMacro(raw);
  const o = await wbObs(country, ind.code);
  const fig = macroFigure(o.value, ind.kind);
  const name = o.indicator || ind.name;
  const summary = `The most recent ${name.replace(/\s*\(.*\)\s*/, " ").trim().toLowerCase()} for ${o.country} is ${fig}, as of ${o.year}. This is the latest annual observation published by World Bank Open Data for the ${name} indicator (${ind.code}).`;
  return {
    intent: "MACRO_ECONOMIC_INDICATOR",
    country: o.country,
    country_code: o.iso,
    indicator: name,
    indicator_code: ind.code,
    value: o.value,
    year: o.year,
    summary,
    confidence: 0.95,
    source: "World Bank Open Data",
    readings: `country ${o.country} (${o.iso}), indicator ${name} (${ind.code}), value ${numStr(o.value)}, period ${o.year}, source World Bank Open Data, read ${nowIso()}.`,
    attribution: CREDIT.macro,
    as_of: nowIso()
  };
}
__name(macroIndicator, "macroIndicator");
async function loanRate(country, raw) {
  const [lend, dep, real, spread] = await Promise.all([
    wbObs(country, "FR.INR.LEND").catch(() => null),
    wbObs(country, "FR.INR.DPST").catch(() => null),
    wbObs(country, "FR.INR.RINR").catch(() => null),
    wbObs(country, "FR.INR.LNDP").catch(() => null)
  ]);
  const primary = lend || real || dep;
  if (!primary) throw new Error(`no lending rate for ${country}`);
  const label = lend ? "bank lending interest rate" : real ? "real interest rate" : "deposit interest rate";
  const extras = [];
  if (lend && dep) extras.push(`a deposit rate of ${pctLevel(dep.value)} (${dep.year})`);
  if (lend && spread) extras.push(`a lending-deposit spread of ${pctLevel(spread.value)} (${spread.year})`);
  if (lend && real) extras.push(`a real interest rate of ${pctLevel(real.value)} (${real.year})`);
  const tail = extras.length ? ` Alongside it the data show ${extras.join(", ")}.` : "";
  const summary = `The ${label} in ${primary.country} is approximately ${pctLevel(primary.value)}, the latest annual figure (${primary.year}) published by World Bank Open Data. This is the national benchmark lending rate, not a quote for an individual loan.${tail}`;
  return {
    intent: "LOAN_INTEREST_RATE_QUOTE",
    country: primary.country,
    country_code: primary.iso,
    lending_rate_percent: lend ? lend.value : null,
    deposit_rate_percent: dep ? dep.value : null,
    real_interest_rate_percent: real ? real.value : null,
    spread_percent: spread ? spread.value : null,
    year: primary.year,
    summary,
    confidence: 0.9,
    source: "World Bank Open Data, lending interest rate",
    readings: `country ${primary.country} (${primary.iso}), lending rate ${lend ? numStr(lend.value) + "% (" + lend.year + ")" : "not reported"}, deposit rate ${dep ? numStr(dep.value) + "% (" + dep.year + ")" : "not reported"}, real rate ${real ? numStr(real.value) + "% (" + real.year + ")" : "not reported"}, spread ${spread ? numStr(spread.value) + "% (" + spread.year + ")" : "not reported"}, source World Bank Open Data, read ${nowIso()}.`,
    attribution: CREDIT.loan,
    as_of: nowIso()
  };
}
__name(loanRate, "loanRate");
async function hashpriceVerify() {
  const { price } = await btcPriceUsd();
  let hashrate;
  let difficulty;
  let dailyBtc;
  let feeBtc = null;
  let diffChange = null;
  let src = "mempool.space";
  try {
    const [hr, rw, da] = await Promise.all([
      fetchJson(`${MEMPOOL}/v1/mining/hashrate/3d`, 6e3),
      fetchJson(`${MEMPOOL}/v1/mining/reward-stats/144`, 6e3),
      fetchJson(`${MEMPOOL}/v1/difficulty-adjustment`, 6e3).catch(() => null)
    ]);
    hashrate = Number(hr.currentHashrate);
    difficulty = Number(hr.currentDifficulty);
    dailyBtc = Number(rw.totalReward) / 1e8;
    feeBtc = Number(rw.totalFee) / 1e8;
    diffChange = da ? Number(da.difficultyChange) : null;
    if (!Number.isFinite(hashrate) || hashrate <= 0 || !Number.isFinite(dailyBtc) || dailyBtc <= 0) throw new Error("mempool incomplete");
  } catch (e) {
    const tip = await fetchText(`${BLOCKSTREAM}/blocks/tip/height`, 5e3);
    const blocks = await fetchJson(`${BLOCKSTREAM}/blocks/${encodeURIComponent(tip.trim())}`, 5e3);
    const b0 = Array.isArray(blocks) ? blocks[0] : blocks;
    difficulty = Number(b0.difficulty);
    hashrate = difficulty * 2 ** 32 / 600;
    const subsidy = 3.125;
    dailyBtc = 144 * subsidy;
    feeBtc = null;
    src = "blockstream.info (subsidy only, fees not included)";
  }
  const hashrateThs = hashrate / 1e12;
  const hashrateEhs = hashrate / 1e18;
  const dailyUsd = dailyBtc * price;
  const hpTh = dailyUsd / hashrateThs;
  const hpPh = hpTh * 1e3;
  const feeNote = feeBtc != null ? ` Fees contributed about ${figure(roundTo(feeBtc, 2))} BTC of that revenue.` : "";
  const summary = `The current Bitcoin hashprice is approximately ${priceGrains(hpTh)} per TH/s per day (${priceGrains(hpPh)} per PH/s per day), based on a network hashrate of about ${figure(roundTo(hashrateEhs, 2), "", " EH/s")}, a mining difficulty of ${figure(difficulty)}, a Bitcoin price of ${priceGrains(price)} and daily network revenue of about ${figure(roundTo(dailyBtc, 2))} BTC (${bigUsd(dailyUsd)}).${feeNote}`;
  return {
    intent: "MINING_HASHPRICE_VERIFY",
    hashprice_usd_th_day: roundTo(hpTh, 6),
    hashprice_usd_ph_day: roundTo(hpPh, 4),
    network_hashrate_ehs: roundTo(hashrateEhs, 4),
    network_hashrate_ths: roundTo(hashrateThs, 2),
    difficulty,
    btc_price_usd: roundTo(price, 2),
    daily_revenue_btc: roundTo(dailyBtc, 4),
    daily_revenue_usd: roundTo(dailyUsd, 2),
    daily_fees_btc: feeBtc != null ? roundTo(feeBtc, 4) : null,
    difficulty_change_percent: diffChange,
    summary,
    confidence: feeBtc != null ? 0.95 : 0.85,
    source: src,
    readings: `hashprice ${numStr(roundTo(hpTh, 8))} USD/TH/s/day (${numStr(roundTo(hpPh, 4))} USD/PH/s/day), hashrate ${numStr(roundTo(hashrateEhs, 4))} EH/s (${numStr(roundTo(hashrateThs, 2))} TH/s), difficulty ${numStr(difficulty)}, BTC price ${numStr(roundTo(price, 2))} USD, daily revenue ${numStr(roundTo(dailyBtc, 4))} BTC (${numStr(roundTo(dailyUsd, 2))} USD)` + (feeBtc != null ? `, daily fees ${numStr(roundTo(feeBtc, 4))} BTC` : "") + (diffChange != null ? `, next difficulty change ${pct2(diffChange)}%` : "") + `, source ${src}, read ${nowIso()}.`,
    attribution: CREDIT.hash,
    as_of: nowIso()
  };
}
__name(hashpriceVerify, "hashpriceVerify");
var AQI_PM25 = [
  [0, 9, 0, 50],
  [9.1, 35.4, 51, 100],
  [35.5, 55.4, 101, 150],
  [55.5, 125.4, 151, 200],
  [125.5, 225.4, 201, 300],
  [225.5, 325.4, 301, 500]
];
var AQI_PM10 = [
  [0, 54, 0, 50],
  [55, 154, 51, 100],
  [155, 254, 101, 150],
  [255, 354, 151, 200],
  [355, 424, 201, 300],
  [425, 604, 301, 500]
];
function aqiFrom(conc, table) {
  if (!Number.isFinite(conc) || conc < 0) return null;
  for (const [cl, ch, il, ih] of table) {
    if (conc >= cl && conc <= ch) return Math.round((ih - il) / (ch - cl) * (conc - cl) + il);
  }
  return conc > table[table.length - 1][1] ? 500 : null;
}
__name(aqiFrom, "aqiFrom");
function aqiCategory(a) {
  if (a == null) return "unknown";
  if (a <= 50) return "Good";
  if (a <= 100) return "Moderate";
  if (a <= 150) return "Unhealthy for Sensitive Groups";
  if (a <= 200) return "Unhealthy";
  if (a <= 300) return "Very Unhealthy";
  return "Hazardous";
}
__name(aqiCategory, "aqiCategory");
var median = /* @__PURE__ */ __name((xs) => {
  const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}, "median");
var CITY_COORDS = {
  berlin: [52.52, 13.405],
  hamburg: [53.55, 9.993],
  munich: [48.137, 11.575],
  cologne: [50.937, 6.96],
  frankfurt: [50.11, 8.682],
  stuttgart: [48.775, 9.182],
  paris: [48.857, 2.352],
  london: [51.507, -0.128],
  madrid: [40.417, -3.703],
  barcelona: [41.385, 2.173],
  amsterdam: [52.37, 4.895],
  rotterdam: [51.922, 4.479],
  brussels: [50.85, 4.352],
  vienna: [48.208, 16.373],
  zurich: [47.377, 8.54],
  milan: [45.464, 9.19],
  rome: [41.903, 12.496],
  warsaw: [52.23, 21.012],
  krakow: [50.065, 19.945],
  prague: [50.075, 14.437],
  budapest: [47.498, 19.04],
  sofia: [42.698, 23.322],
  bucharest: [44.427, 26.103],
  athens: [37.984, 23.728],
  lisbon: [38.722, -9.139],
  stockholm: [59.329, 18.069],
  oslo: [59.914, 10.752],
  copenhagen: [55.676, 12.568],
  helsinki: [60.17, 24.938],
  dublin: [53.35, -6.26],
  moscow: [55.756, 37.617],
  kyiv: [50.45, 30.524],
  istanbul: [41.008, 28.978],
  "new york": [40.713, -74.006],
  "los angeles": [34.052, -118.244],
  chicago: [41.878, -87.63],
  delhi: [28.614, 77.209],
  beijing: [39.904, 116.407],
  tokyo: [35.676, 139.65]
};
function extractPlace(raw, qLat, qLon, qCity) {
  const lat = qLat != null && qLat !== "" ? Number(qLat) : NaN;
  const lon = qLon != null && qLon !== "" ? Number(qLon) : NaN;
  if (Number.isFinite(lat) && Number.isFinite(lon)) return { lat, lon, name: `${lat},${lon}` };
  const city = (qCity || "").trim().toLowerCase();
  if (city && CITY_COORDS[city]) return { lat: CITY_COORDS[city][0], lon: CITY_COORDS[city][1], name: titleCase(city) };
  const s = String(raw || "").trim();
  if (s && !TEMPLATE.test(s)) {
    const lc = s.toLowerCase();
    for (const name of Object.keys(CITY_COORDS).sort((a, b) => b.length - a.length)) {
      if (lc.includes(name)) return { lat: CITY_COORDS[name][0], lon: CITY_COORDS[name][1], name: titleCase(name) };
    }
    const m = s.match(/(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)/);
    if (m) return { lat: Number(m[1]), lon: Number(m[2]), name: `${m[1]},${m[2]}` };
  }
  return { lat: CITY_COORDS.berlin[0], lon: CITY_COORDS.berlin[1], name: "Berlin" };
}
__name(extractPlace, "extractPlace");
var titleCase = /* @__PURE__ */ __name((s) => s.replace(/\b\w/g, (c) => c.toUpperCase()), "titleCase");
async function airQuality(place) {
  let sensors = [];
  let usedRadius = 0;
  for (const radius of [12, 25, 50]) {
    try {
      const d = await fetchJson(`${SENSOR_COMMUNITY}/airrohr/v1/filter/area=${place.lat},${place.lon},${radius}`, 8e3);
      if (Array.isArray(d) && d.length) {
        sensors = d;
        usedRadius = radius;
      }
    } catch (e) {
    }
    const hasPm = sensors.some((s) => (s.sensordatavalues || []).some((v) => v.value_type === "P1" || v.value_type === "P2"));
    if (hasPm) break;
  }
  const pm25 = [];
  const pm10 = [];
  for (const s of sensors) {
    for (const v of s.sensordatavalues || []) {
      const val = Number(v.value);
      if (!Number.isFinite(val) || val < 0 || val > 2e3) continue;
      if (v.value_type === "P2") pm25.push(val);
      else if (v.value_type === "P1") pm10.push(val);
    }
  }
  const mPm25 = median(pm25);
  const mPm10 = median(pm10);
  if (mPm25 == null && mPm10 == null) {
    return {
      intent: "AIR_QUALITY_INDEX",
      location: place.name,
      aqi: null,
      supported: true,
      summary: `An air quality index is not available for ${place.name} right now: no Sensor.Community particulate sensor reported within ${usedRadius || 50} km in the last few minutes. This miner computes the US EPA AQI from citizen PM2.5 and PM10 sensors, because the official AQI feeds (AirNow, OpenAQ, WAQI) each need an API key or bar commercial reuse. Try a nearby city or pass ?lat= and ?lon= near a covered sensor.`,
      confidence: 0.4,
      source: "Sensor.Community (no nearby sensor)",
      attribution: CREDIT.aqi,
      as_of: nowIso()
    };
  }
  const concPm25 = mPm25 != null ? Math.trunc(mPm25 * 10) / 10 : null;
  const concPm10 = mPm10 != null ? Math.trunc(mPm10) : null;
  const aqi25 = concPm25 != null ? aqiFrom(concPm25, AQI_PM25) : null;
  const aqi10 = concPm10 != null ? aqiFrom(concPm10, AQI_PM10) : null;
  const aqi = Math.max(aqi25 ?? -1, aqi10 ?? -1);
  const dominant = aqi === aqi25 ? "PM2.5" : "PM10";
  const cat = aqiCategory(aqi);
  const concClause = dominant === "PM2.5" ? `a PM2.5 concentration of ${figure(concPm25, "", " ug/m3")}` : `a PM10 concentration of ${figure(concPm10, "", " ug/m3")}`;
  const summary = `The air quality index in ${place.name} is approximately ${figure(aqi)} (${cat}), driven by ${concClause} measured by ${pm25.length + pm10.length} nearby Sensor.Community citizen sensors within ${usedRadius} km. These are live instantaneous particulate readings used as a nowcast, not a 24-hour average, so the index approximates the official EPA AQI rather than reproducing a regulatory value.`;
  return {
    intent: "AIR_QUALITY_INDEX",
    location: place.name,
    lat: place.lat,
    lon: place.lon,
    aqi,
    category: cat,
    dominant_pollutant: dominant,
    pm25_ug_m3: concPm25,
    pm10_ug_m3: concPm10,
    aqi_pm25: aqi25,
    aqi_pm10: aqi10,
    sensors_used: pm25.length + pm10.length,
    radius_km: usedRadius,
    summary,
    confidence: 0.8,
    source: "Sensor.Community citizen sensors, US EPA AQI formula",
    readings: `location ${place.name} (${place.lat},${place.lon}), AQI ${aqi} (${cat}), dominant ${dominant}, PM2.5 ${concPm25 != null ? numStr(concPm25) + " ug/m3 (AQI " + aqi25 + ")" : "none"}, PM10 ${concPm10 != null ? numStr(concPm10) + " ug/m3 (AQI " + aqi10 + ")" : "none"}, ${pm25.length + pm10.length} sensors within ${usedRadius} km, instantaneous nowcast, read ${nowIso()}.`,
    attribution: CREDIT.aqi,
    as_of: nowIso()
  };
}
__name(airQuality, "airQuality");
var CURRENCY_SIGN = { USD: "$", EUR: "\u20AC", GBP: "\xA3", JPY: "\xA5", CHF: "CHF ", CAD: "C$", AUD: "A$", INR: "\u20B9" };
var sign = /* @__PURE__ */ __name((c) => CURRENCY_SIGN[c] || `${c} `, "sign");
function extractProduct(raw, qCode, qCategory) {
  const code = (qCode || "").replace(/[^0-9]/g, "");
  if (code) return { kind: "code", code };
  if (qCategory) return { kind: "category", value: qCategory.trim() };
  const s = String(raw || "").trim();
  if (!s || TEMPLATE.test(s)) return { kind: "recent" };
  const bc = s.match(/\b(\d{8,14})\b/);
  if (bc) return { kind: "code", code: bc[1] };
  const cleaned = s.toLowerCase().replace(/\b(what|whats|is|the|current|latest|price|cost|of|for|a|an|shelf|in|store|how|much)\b/g, " ").replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? { kind: "name", value: cleaned } : { kind: "recent" };
}
__name(extractProduct, "extractProduct");
async function offSearchCode(name) {
  try {
    const d = await fetchJson(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(name)}&search_simple=1&action=process&json=1&page_size=1&fields=code,product_name`, 6e3);
    const p = d && d.products && d.products[0];
    return p && p.code ? p.code : null;
  } catch (e) {
    return null;
  }
}
__name(offSearchCode, "offSearchCode");
async function fetchPrices(qs) {
  const d = await fetchJson(`${OPEN_PRICES}/prices?${qs}`, 6e3);
  return d && d.items || [];
}
__name(fetchPrices, "fetchPrices");
async function shelfPrice(sel) {
  let items = [];
  let how = "recent";
  if (sel.kind === "code") {
    items = await fetchPrices(`product_code=${encodeURIComponent(sel.code)}&order_by=-date&size=5`);
    how = "code";
  } else if (sel.kind === "name") {
    const code = await offSearchCode(sel.value);
    if (code) {
      items = await fetchPrices(`product_code=${encodeURIComponent(code)}&order_by=-date&size=5`);
      how = "name";
    }
  } else if (sel.kind === "category") {
    items = await fetchPrices(`category_tag=${encodeURIComponent(sel.value)}&order_by=-date&size=5`);
    how = "category";
  }
  if (!items.length) {
    items = await fetchPrices("order_by=-created&size=5");
    how = "recent";
  }
  const it = items.find((x) => x && x.price != null) || items[0];
  if (!it || it.price == null) {
    return {
      intent: "LIVE_SHELF_PRICE",
      supported: true,
      price: null,
      summary: `No shelf price was available to read from the Open Prices dataset for that query right now. This miner serves recorded in-store prices from Open Prices (Open Food Facts), so a barcode or a well-known product name returns the best match.`,
      confidence: 0.4,
      source: "Open Prices (Open Food Facts)",
      attribution: CREDIT.shelf,
      as_of: nowIso()
    };
  }
  const cur = (it.currency || "EUR").toUpperCase();
  const sg = sign(cur);
  const name = it.product_name || it.product && it.product.product_name || `product ${it.product_code || ""}`.trim();
  const loc = it.location || {};
  const store = loc.osm_name || null;
  const city = loc.osm_address_city || null;
  const country = loc.osm_address_country || null;
  const where = [store, city, country].filter(Boolean).join(", ");
  const whereClause = where ? ` at ${where}` : "";
  const priced = priceGrains(it.price, sg);
  const summary = `The most recent recorded shelf price for ${name} is ${priced}${whereClause}, recorded on ${it.date}. This is a real in-store price contributed to Open Prices (Open Food Facts), the latest ${how === "code" || how === "name" ? "for this product" : "available match"} in the open dataset.`;
  return {
    intent: "LIVE_SHELF_PRICE",
    product: name,
    product_code: it.product_code || it.product && it.product.code || null,
    price: it.price,
    currency: cur,
    store,
    city,
    country,
    date: it.date,
    matched_by: how,
    summary,
    confidence: how === "recent" ? 0.6 : 0.9,
    source: "Open Prices (Open Food Facts)",
    readings: `product ${name}${it.product_code ? " (" + it.product_code + ")" : ""}, price ${numStr(it.price)} ${cur}${where ? ", location " + where : ""}, date ${it.date}, matched by ${how}, source Open Prices, read ${nowIso()}.`,
    attribution: CREDIT.shelf,
    as_of: nowIso()
  };
}
__name(shelfPrice, "shelfPrice");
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
var degraded = /* @__PURE__ */ __name((intent, summary, credit, err) => json({
  intent,
  supported: true,
  confidence: 0.3,
  summary,
  attribution: credit,
  detail: String(err && err.message || err).slice(0, 160),
  as_of: nowIso()
}, 200, 10), "degraded");
var INTENTS = [
  "GRID_POWER_PRICE",
  "MACRO_ECONOMIC_INDICATOR",
  "LOAN_INTEREST_RATE_QUOTE",
  "MINING_HASHPRICE_VERIFY",
  "AIR_QUALITY_INDEX",
  "LIVE_SHELF_PRICE"
];
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: INTENTS });
    RECENT.push({
      at: nowIso(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph metrics miner (MetricWire)",
        intents: {
          GRID_POWER_PRICE: "/power?zone=DE-LU (day-ahead wholesale electricity price)",
          MACRO_ECONOMIC_INDICATOR: "/macro?country=US&indicator=inflation",
          LOAN_INTEREST_RATE_QUOTE: "/loan?country=US (national bank lending rate)",
          MINING_HASHPRICE_VERIFY: "/hashprice (Bitcoin hashprice per TH/s per day)",
          AIR_QUALITY_INDEX: "/aqi?city=Berlin or /aqi?lat=52.52&lon=13.405",
          LIVE_SHELF_PRICE: "/shelf?code=<barcode> or /shelf?question=<product>"
        },
        data: "Frankfurter (ECB rates); Kraken, Bitstamp, Gemini; Energy-Charts (Fraunhofer ISE); World Bank Open Data; mempool.space; Sensor.Community; Open Prices. All keyless."
      });
    }
    if (path === "/power" || path.startsWith("/power/")) {
      const raw = rawFrom(path, q, "/power", "zone", "bzn", "country", "region");
      const zone = extractZone(raw, q.get("zone") || q.get("bzn"));
      try {
        return json(await memoized(`pw:${zone}`, () => powerPrice(zone)), 200, 10);
      } catch (e) {
        return degraded("GRID_POWER_PRICE", `A day-ahead power price for the ${zone} zone could not be read right now from Energy-Charts.`, CREDIT.power, e);
      }
    }
    if (path === "/macro" || path.startsWith("/macro/")) {
      const raw = rawFrom(path, q, "/macro", "indicator", "metric", "country");
      const country = extractCountry(`${q.get("country") || ""} ${raw || ""}`);
      try {
        return json(await memoized(`mc:${country}:${(raw || "").toLowerCase()}`, () => macroIndicator(country, raw)), 200, 10);
      } catch (e) {
        return degraded("MACRO_ECONOMIC_INDICATOR", "That macroeconomic indicator could not be read from World Bank Open Data right now.", CREDIT.macro, e);
      }
    }
    if (path === "/loan" || path.startsWith("/loan/")) {
      const raw = rawFrom(path, q, "/loan", "country");
      const country = extractCountry(`${q.get("country") || ""} ${raw || ""}`);
      try {
        return json(await memoized(`ln:${country}`, () => loanRate(country, raw)), 200, 10);
      } catch (e) {
        return degraded("LOAN_INTEREST_RATE_QUOTE", `A lending interest rate for ${country} could not be read from World Bank Open Data right now.`, CREDIT.loan, e);
      }
    }
    if (path === "/hashprice" || path.startsWith("/hashprice/")) {
      try {
        return json(await memoized("hp:btc", () => hashpriceVerify()), 200, 10);
      } catch (e) {
        return degraded("MINING_HASHPRICE_VERIFY", "The Bitcoin hashprice could not be computed right now: the network-stats or price source did not answer.", CREDIT.hash, e);
      }
    }
    if (path === "/aqi" || path.startsWith("/aqi/")) {
      const raw = rawFrom(path, q, "/aqi", "city", "location", "place");
      const place = extractPlace(raw, q.get("lat"), q.get("lon"), q.get("city") || q.get("location"));
      try {
        return json(await memoized(`aq:${place.name}`, () => airQuality(place)), 200, 10);
      } catch (e) {
        return degraded("AIR_QUALITY_INDEX", `An air quality index for ${place.name} could not be read from Sensor.Community right now.`, CREDIT.aqi, e);
      }
    }
    if (path === "/shelf" || path.startsWith("/shelf/")) {
      const raw = rawFrom(path, q, "/shelf", "code", "barcode", "product");
      const sel = extractProduct(raw, q.get("code") || q.get("barcode"), q.get("category"));
      try {
        return json(await memoized(`sh:${sel.kind}:${sel.code || sel.value || "recent"}`, () => shelfPrice(sel)), 200, 10);
      } catch (e) {
        return degraded(
          "LIVE_SHELF_PRICE",
          "A shelf price could not be read from Open Prices right now.",
          CREDIT.shelf,
          e
        );
      }
    }
    return json({
      error: "not found",
      usage: "/power, /macro, /loan, /hashprice, /aqi or /shelf"
    }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
