// MACRO_ECONOMIC_INDICATOR_GENERAL: World Bank indicators by country and year. Concept questions go to the language model.
import { getJson, getJsonHedged, cached, readInput, ok, abstain, fmtNum, fmtInt } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";
import { COUNTRIES } from "./countries.mjs";
import { fredAnswer, matchSeries, usContext } from "./fred.mjs";
import { searchIndicator, wdiValue } from "./wdi.mjs";

const INDICATORS = [
  { code: "NY.GDP.PCAP.CD", re: /gdp per capita|per[- ]capita gdp|income per capita/i, label: "GDP per capita in current US dollars", fmt: "usd0" },
  { code: "NY.GDP.MKTP.KD.ZG", re: /(real|annual)\s+gdp\s+growth|gdp\s+growth|economic growth|growth rate of (the )?(real )?(gdp|economy)|grow(th)? of the economy/i, label: "real GDP growth rate", fmt: "pct" },
  { code: "FP.CPI.TOTL.ZG", re: /consumer price inflation|inflation|\bcpi\b|cost of living|price level (?:change|growth)|rate of price (?:rise|increase)/i, label: "annual consumer price inflation", fmt: "pct" },
  { code: "SL.UEM.TOTL.ZS", re: /unemploy|jobless|out of work|without (?:a )?job/i, label: "unemployment rate", fmt: "pct" },
  { code: "SP.POP.TOTL", re: /population|inhabitants|how many people live/i, label: "population", fmt: "count" },
  { code: "SP.DYN.LE00.IN", re: /life expectancy/i, label: "life expectancy at birth in years", fmt: "years" },
  { code: "BN.CAB.XOKA.GD.ZS", re: /current account (balance|deficit|surplus)/i, label: "current account balance as a share of GDP", fmt: "pct" },
  { code: "GC.DOD.TOTL.GD.ZS", re: /(central )?government debt|public debt|debt[- ]to[- ]gdp/i, label: "central government debt as a share of GDP", fmt: "pct" },
  { code: "NE.EXP.GNFS.ZS", re: /exports? of goods and services|exports? (as a )?(share|% )/i, label: "exports of goods and services as a share of GDP", fmt: "pct" },
  { code: "NE.IMP.GNFS.ZS", re: /imports? of goods and services|imports? (as a )?(share|% )/i, label: "imports of goods and services as a share of GDP", fmt: "pct" },
  { code: "FR.INR.RINR", re: /real interest rate/i, label: "real interest rate", fmt: "pct" },
  { code: "FR.INR.LEND", re: /lending (interest )?rate/i, label: "lending interest rate", fmt: "pct" },
  { code: "SI.POV.GINI", re: /gini/i, label: "Gini index", fmt: "num1" },
  { code: "BX.KLT.DINV.WD.GD.ZS", re: /foreign direct investment|\bfdi\b/i, label: "foreign direct investment, net inflows as a share of GDP", fmt: "pct" },
  { code: "NY.GDP.MKTP.CD", re: /\bgdp\b|gross domestic product|size of (the )?economy|economy size/i, label: "GDP in current US dollars", fmt: "usd" },
];

const ALIASES = { "united states of america": "USA", "usa": "USA", "u.s.": "USA", "us": "USA", "america": "USA", "the us": "USA", "uk": "GBR", "britain": "GBR", "great britain": "GBR", "england": "GBR", "russia": "RUS", "south korea": "KOR", "republic of korea": "KOR", "korea": "KOR", "north korea": "PRK", "turkey": "TUR", "turkiye": "TUR", "t\u00fcrkiye": "TUR", "egypt": "EGY", "iran": "IRN", "venezuela": "VEN", "vietnam": "VNM", "laos": "LAO", "syria": "SYR", "yemen": "YEM", "czech republic": "CZE", "czechia": "CZE", "slovakia": "SVK", "kyrgyzstan": "KGZ", "gambia": "GMB", "the gambia": "GMB", "bahamas": "BHS", "the bahamas": "BHS", "hong kong": "HKG", "macao": "MAC", "macau": "MAC", "ivory coast": "CIV", "cote d'ivoire": "CIV", "c\u00f4te d'ivoire": "CIV", "dr congo": "COD", "democratic republic of the congo": "COD", "democratic republic of congo": "COD", "republic of the congo": "COG", "congo": "COG", "eswatini": "SWZ", "swaziland": "SWZ", "cape verde": "CPV", "cabo verde": "CPV", "burma": "MMR", "micronesia": "FSM", "uae": "ARE", "united arab emirates": "ARE", "palestine": "PSE", "brunei": "BRN", "east timor": "TLS", "timor-leste": "TLS", "timor leste": "TLS", "saint lucia": "LCA", "st lucia": "LCA", "saint kitts and nevis": "KNA", "saint vincent and the grenadines": "VCT", "north macedonia": "MKD", "macedonia": "MKD", "slovak republic": "SVK", "euro area": "EMU", "eurozone": "EMU", "european union": "EUU", "the eu": "EUU", "world": "WLD", "the world": "WLD", "global": "WLD" };

const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]s\b/g, "").replace(/[^a-z0-9.-]+/g, " ").replace(/[.-]+(?=\s|$)/g, "").replace(/\s+/g, " ").trim();

const DISPLAY = { USA: "the United States", GBR: "the United Kingdom", RUS: "Russia", KOR: "South Korea", PRK: "North Korea", EGY: "Egypt", IRN: "Iran", TUR: "Turkey", VEN: "Venezuela", VNM: "Vietnam", LAO: "Laos", SYR: "Syria", YEM: "Yemen", SVK: "Slovakia", KGZ: "Kyrgyzstan", GMB: "The Gambia", BHS: "The Bahamas", HKG: "Hong Kong", MAC: "Macao", COD: "the Democratic Republic of the Congo", COG: "the Republic of the Congo", ARE: "the United Arab Emirates", FSM: "Micronesia", BRN: "Brunei", LCA: "Saint Lucia", KNA: "Saint Kitts and Nevis", VCT: "Saint Vincent and the Grenadines", PSE: "Palestine", NLD: "the Netherlands", PHL: "the Philippines", CZE: "Czechia" };
let table = null;
function countryTable() {
  if (table) return table;
  table = new Map();
  for (const [iso3, , name] of COUNTRIES) {
    const keys = new Set([norm(name), norm(name.split(",")[0])]);
    for (const k of keys) if (k && !table.has(k)) table.set(k, iso3);
  }
  for (const [k, iso3] of Object.entries(ALIASES)) table.set(norm(k), iso3);
  return table;
}

export async function findCountry(text) {
  const cleaned = String(text).replace(/world bank(?:'s|\u2019s)?|world development indicators|world economic outlook|world factbook|world health organi[sz]ation/gi, " ").replace(/\bWorld\s+(?=[A-Z][a-z])/g, " ");
  const t = " " + norm(cleaned) + " ";
  let best = null;
  for (const [k, iso3] of countryTable()) if (t.includes(" " + k + " ") && (!best || k.length > best.key.length)) best = { key: k, iso3 };
  if (!best) return null;
  const row = COUNTRIES.find((c) => c[0] === best.iso3);
  return { iso3: best.iso3, name: DISPLAY[best.iso3] || row[2].split(",")[0] };
}

export function findIndicator(text) {
  for (const ind of INDICATORS) if (ind.re.test(text)) return ind;
  return null;
}

function fmtValue(v, fmt) {
  if (fmt === "pct") return `${fmtNum(v, 1)}%`;
  if (fmt === "usd") { const a = Math.abs(v); return a >= 1e12 ? `$${fmtNum(v / 1e12, 2)} trillion` : a >= 1e9 ? `$${fmtNum(v / 1e9, 2)} billion` : `$${fmtNum(v / 1e6, 2)} million`; }
  if (fmt === "usd0") return `$${fmtInt(v)}`;
  if (fmt === "count") return v >= 1e6 ? `${fmtInt(v)} (about ${fmtNum(v / 1e6, 2)} million)` : fmtInt(v);
  if (fmt === "years") return `${fmtNum(v, 1)} years`;
  return fmtNum(v, 1);
}


const NEEDS_CATALOG = /\b(share of|% of|percent of|per capita|per 1,?000|per 100,?000|expenditure|spending|emissions?|access to|users|enrol|literacy|mortality|fertility|electricity|forest|renewable|poverty|tourism|remittances?|research|patent|military|school|energy|water|sanitation|vaccin|immuni[sz]ation|labou?r force|trade|reserves|tax|credit|broadband|mobile|internet|carbon|co2|land area|agricultur|births?|deaths?|migrants?|urban|rural)\b/i;

// Any World Development Indicators series, found by the words of the question.
async function catalogAnswer(question, params, country) {
  const hit = searchIndicator(question, [country.name, ...String(country.name).split(/\s+/)]);
  if (!hit) return null;
  const ym2 = /\b(19[6-9]\d|20[0-4]\d)\b/.exec(params.year ? `${params.year} ${question}` : question);
  try {
    let r = await wdiValue(country.iso3, hit.code, ym2 ? Number(ym2[1]) : null);
    let missing = null;
    if (!r && ym2) { missing = ym2[1]; r = await wdiValue(country.iso3, hit.code, null); }
    if (!r) return null;
    const nm = r.name;
    const pct = /%|percent/i.test(nm), usd = /US\$/i.test(nm);
    const shown = usd ? (Math.abs(r.value) >= 1e9 ? `$${fmtNum(r.value / 1e9, 2)} billion` : `$${fmtNum(r.value, 2)}`) : pct ? `${fmtNum(r.value, 1)}%` : Math.abs(r.value) >= 1e6 ? fmtInt(r.value) : fmtNum(r.value, 2);
    const label = nm.replace(/\s*\((current |constant )?US\$[^)]*\)/i, "").replace(/^./, (c) => c.toLowerCase());
    const answer = (missing ? `The World Bank has no value for ${label} in ${country.name} for ${missing}. The latest published value is ${shown} for ${r.year}.` : `${country.name} recorded ${shown} for ${label} in ${r.year}.`).replace(/^the /, "The ");
    return ok({ answer, summary: `${answer} Source: World Bank WDI series ${hit.code}, ${r.edition}, exact value ${r.value}.`, confidence: missing ? 0.7 : 0.85, rate_pct: pct ? r.value : null, value: r.value, indicator_code: hit.code, country_iso3: country.iso3, year: Number(r.year), source: "World Bank Open Data" });
  } catch { return null; }
}

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = [question, params.country, params.indicator, params.year].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No question was given.", "no_input");
  // United States series that the World Bank does not carry: policy rate, Treasury yields, federal debt, monthly CPI and unemployment.
  {
    const fs = matchSeries(text);
    const us = usContext(text);
    const other = fs && ["cpi", "unrate"].includes(fs.key) ? !us : false;
    if (fs && !other && (us || !["cpi", "unrate"].includes(fs.key))) {
      try {
        const f = await fredAnswer(text);
        if (f) return ok({ answer: f.answer, summary: `${f.answer} Source: FRED (Federal Reserve Bank of St. Louis), series ${f.series}.`, confidence: 0.95, rate_pct: f.value, value: f.value, series: f.series, source: "FRED" });
      } catch { /* the World Bank path or the model follows */ }
    }
  }
  const ind = findIndicator(params.indicator ? `${params.indicator} ${question}` : question);
  const country = await findCountry(params.country ? `${params.country} ${question}` : question).catch(() => null);
  if (country && (!ind || NEEDS_CATALOG.test(question))) { const c = await catalogAnswer(question, params, country); if (c) return c; }
  if (!ind || !country) return conceptAnswer(question || text, ctx);
  const ym = /\b(19[6-9]\d|20[0-4]\d)\b/.exec(params.year ? `${params.year} ${question}` : question);
  const year = ym ? Number(ym[1]) : null;
  const base = `https://api.worldbank.org/v2/country/${country.iso3}/indicator/${ind.code}?format=json`;
  let rows;
  try {
    const d = await getJsonHedged(year ? `${base}&date=${year}` : `${base}&mrnev=1`, { hedgeMs: 3000, timeout: 9000 });
    rows = d[1] || [];
  } catch (e) { return abstain("The World Bank API did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  let row = rows.find((r) => r.value !== null && r.value !== undefined);
  if (!row && year) {
    // The year may not be published yet: name the latest value instead of guessing.
    try {
      const d = await getJsonHedged(`${base}&mrnev=1`, { hedgeMs: 3000, timeout: 9000 });
      const last = (d[1] || []).find((r) => r.value != null);
      return ok({ answer: `The World Bank has no published value for ${country.name}'s ${ind.label} in ${year}.`, summary: `The World Bank has no published value for ${country.name}'s ${ind.label} in ${year}.${last ? ` The latest published value is ${fmtValue(last.value, ind.fmt)} for ${last.date}.` : ""}`, confidence: 0.6, found: false, indicator_code: ind.code, source: "World Bank Open Data" });
    } catch { return abstain("No value is published for that year.", "no_value"); }
  }
  if (!row) return abstain("The World Bank has no value for that indicator and country.", "no_value");
  const v = row.value;
  const shown = fmtValue(v, ind.fmt);
  const answer = `${country.name} recorded ${shown} for ${ind.label} in ${row.date}.`.replace(/^the /, "The ");
  return ok({ answer, summary: `${answer} Source: World Bank Open Data, indicator ${ind.code} (${row.indicator?.value || ind.label}), exact value ${v}.`, confidence: 0.95, rate_pct: ind.fmt === "pct" ? v : null, value: v, unit: ind.fmt, indicator_code: ind.code, country_iso3: country.iso3, year: Number(row.date), source: "World Bank Open Data" });
}

async function conceptAnswer(question, ctx) {
  if (!llmReady() || !allow(ctx.ip || "x")) return abstain("The question names no country and World Bank indicator I can read.", "no_indicator");
  try {
    const r = await chat({ system: "You are a precise macroeconomics and financial-data analyst. Answer the question in two to four factual sentences. Name the data series, agency or mechanism involved. If the question needs a figure you cannot know for certain, say so instead of guessing.", user: question, maxTokens: 350 });
    return ok({ answer: r.text, summary: r.text, confidence: 0.7, ai_generated: true, model: MODEL, source: "language model answer, no live data" });
  } catch (e) { return abstain("The language model did not answer.", "llm_unavailable"); }
}
