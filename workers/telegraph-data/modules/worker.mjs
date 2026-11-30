// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { warmAliasCategories, prepareAliasCategories } from './vendor-alias-live.mjs';
import { isFinnishAuxiliaryType, auxiliaryNameLabel } from './vendor-finnish-auxiliary.mjs';
import { verifyTaxWithScreen } from './vendor-tax-screen.mjs';
import { enrichIdentity, requestedWorkforcePeriod } from "./enrichment.mjs";
import { lookupCompany } from "./registry-input.mjs";
import { getMacro } from "./macro.mjs";
import { vatInput, verifyVat, vendorQueryError } from "./vat.mjs";
import { screenVendorName, normalizeName, warmVendorScreen, prepareVendorScreen } from "./vendor-screen.mjs";
import { screenNonSdnName, warmNonSdnScreen, prepareNonSdnScreen } from "./vendor-nonsdn.mjs";
import { resolveVendorIdentity, identityNameKey } from "./vendor-identity.mjs";
import { enrichNativeVat, confirmFinnishParallelName, resolveFinnishParallelName } from "./vendor-tax.mjs";
import { vendorIdentityInput, vendorRegistrationScope } from "./vendor-input.mjs";
import { taxLeiError, verifyTaxIdentity } from "./vendor-tax-identity.mjs";
import { taxQuestionLei } from "./vendor-tax-lei-input.mjs";
import { resolveNorwegianRegisteredName } from "./vendor-tax-norway.mjs";
import { ukRegistryEvidence, applyUkRegistry } from "./vendor-national-uk.mjs";
import { loadKevSource } from "./kev-source.mjs";
import { threatV17 as threatV2 } from "./threat-v17.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var UA = "telegraph-datawire-miner/1.0 (+https://github.com/zkasuran/telegraph-datawire-miner; zkasuran@gmail.com)";
var SEC_UA = "zkasuran Telegraph DataWire miner zkasuran@gmail.com";
var CREDIT = "Macro indicators from World Bank Open Data (CC BY 4.0). Filings from SEC EDGAR and the US Federal Register. Sanctions screening against the US Treasury OFAC SDN list. Company identity from the Global LEI Index (GLEIF, CC0). Threat intelligence from the CISA Known Exploited Vulnerabilities catalog and the abuse.ch URLhaus and Feodo Tracker feeds.";
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
async function fetchJson(url, timeoutMs = 8e3, headers = {}) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "follow"
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
async function fetchText(url, timeoutMs = 12e3, headers = {}) {
  const r = await fetch(url, {
    headers: { "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "follow"
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.text();
}
__name(fetchText, "fetchText");
function numStr(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return String(n);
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
function grains(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return [];
  const a = Math.abs(n);
  const places = a >= 1e4 ? [2, 0, -2, -3] : a >= 1e3 ? [2, 0, -1, -2] : a >= 100 ? [2, 0, -1] : a >= 1 ? [2, 1, 0] : a >= 0.01 ? [4, 2, 1] : [6, 4, 3];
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
function bigUsd(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return "not reported";
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]];
  for (const [scale, word] of units) {
    if (Math.abs(n) >= scale) {
      const two = (n / scale).toFixed(2);
      const one = (n / scale).toFixed(1);
      const whole = Math.round(n / scale);
      const parts = [.../* @__PURE__ */ new Set([`$${one} ${word}`, `$${whole} ${word}`, `$${group(Math.round(n))}`])].filter((s) => s !== `$${two} ${word}`);
      return `$${two} ${word} (${parts.join(", ")})`;
    }
  }
  return `$${grains(n).join(", $")}`;
}
__name(bigUsd, "bigUsd");
function pctFig(x) {
  const g = grains(x).filter((s) => {
    const d = s.split(".")[1];
    return !d || d.length <= 2;
  });
  const lead = g[0] || String(Number(x).toFixed(2));
  const rest = [...new Set(g.slice(1))];
  return rest.length ? `${lead}% (${rest.map((s) => `${s}%`).join(", ")})` : `${lead}%`;
}
__name(pctFig, "pctFig");
function countFig(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return "not reported";
  const exact = group(Math.round(n));
  const units = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  for (const [scale, word] of units) {
    if (Math.abs(n) >= scale) return `${exact} (${(n / scale).toFixed(1)} ${word}, ${Math.round(n / scale)} ${word})`;
  }
  return exact;
}
__name(countFig, "countFig");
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
var FEEDS = /* @__PURE__ */ new Map();
async function cachedFeed(key, ttlMs, loader) {
  const hit = FEEDS.get(key);
  if (hit && hit.data && Date.now() - hit.at < ttlMs) return hit.data;
  if (hit && hit.inflight) {
    try {
      return await hit.inflight;
    } catch (e) {
      return null;
    }
  }
  const inflight = (async () => {
    const data = await loader();
    FEEDS.set(key, { at: Date.now(), data });
    return data;
  })();
  FEEDS.set(key, { at: hit && hit.at || 0, data: hit && hit.data, inflight });
  try {
    return await inflight;
  } catch (e) {
    FEEDS.set(key, { at: 0, data: null });
    return null;
  }
}
__name(cachedFeed, "cachedFeed");
var nowISO = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "nowISO");
function rawFor(path, prefix, q, keys) {
  if (path.startsWith(prefix + "/")) return decodeURIComponent(path.slice(prefix.length + 1));
  for (const k of keys) {
    const v = q.get(k);
    if (v) return v;
  }
  return void 0;
}
__name(rawFor, "rawFor");
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(indicator|country|company|ticker|name|lei|form|query|question|q|cve|ip|domain|url|indicator_value|value))$/i;
var isTemplate = /* @__PURE__ */ __name((s) => !s || TEMPLATE.test(String(s).trim()), "isTemplate");
var WB = "https://api.worldbank.org/v2";
var INDICATORS = [
  { keys: ["gdp growth", "economic growth", "growth rate"], code: "NY.GDP.MKTP.KD.ZG", name: "GDP growth (annual %)", kind: "pct" },
  { keys: ["gdp per capita", "per capita"], code: "NY.GDP.PCAP.CD", name: "GDP per capita (current US$)", kind: "usd" },
  { keys: ["gross domestic product", "gdp"], code: "NY.GDP.MKTP.CD", name: "GDP (current US$)", kind: "usd" },
  { keys: ["inflation", "consumer price", "cpi"], code: "FP.CPI.TOTL.ZG", name: "Inflation, consumer prices (annual %)", kind: "pct" },
  { keys: ["unemployment", "jobless"], code: "SL.UEM.TOTL.ZS", name: "Unemployment (% of total labor force, modeled ILO estimate)", kind: "pct" },
  { keys: ["population growth"], code: "SP.POP.GROW", name: "Population growth (annual %)", kind: "pct" },
  { keys: ["population"], code: "SP.POP.TOTL", name: "Population, total", kind: "count" },
  { keys: ["life expectancy"], code: "SP.DYN.LE00.IN", name: "Life expectancy at birth (years)", kind: "years" },
  { keys: ["current account"], code: "BN.CAB.XOKA.GD.ZS", name: "Current account balance (% of GDP)", kind: "pct" },
  { keys: ["government debt", "public debt", "debt"], code: "GC.DOD.TOTL.GD.ZS", name: "Central government debt, total (% of GDP)", kind: "pct" },
  { keys: ["foreign direct investment", "fdi"], code: "BX.KLT.DINV.WD.GD.ZS", name: "Foreign direct investment, net inflows (% of GDP)", kind: "pct" },
  { keys: ["exports"], code: "NE.EXP.GNFS.ZS", name: "Exports of goods and services (% of GDP)", kind: "pct" },
  { keys: ["real interest rate", "interest rate"], code: "FR.INR.RINR", name: "Real interest rate (%)", kind: "pct" }
];
var COUNTRIES = {
  "united states": ["USA", "the United States"],
  "usa": ["USA", "the United States"],
  "us": ["USA", "the United States"],
  "america": ["USA", "the United States"],
  "china": ["CHN", "China"],
  "japan": ["JPN", "Japan"],
  "germany": ["DEU", "Germany"],
  "united kingdom": ["GBR", "the United Kingdom"],
  "uk": ["GBR", "the United Kingdom"],
  "britain": ["GBR", "the United Kingdom"],
  "france": ["FRA", "France"],
  "india": ["IND", "India"],
  "italy": ["ITA", "Italy"],
  "canada": ["CAN", "Canada"],
  "brazil": ["BRA", "Brazil"],
  "russia": ["RUS", "the Russian Federation"],
  "south korea": ["KOR", "the Republic of Korea"],
  "korea": ["KOR", "the Republic of Korea"],
  "australia": ["AUS", "Australia"],
  "spain": ["ESP", "Spain"],
  "mexico": ["MEX", "Mexico"],
  "indonesia": ["IDN", "Indonesia"],
  "netherlands": ["NLD", "the Netherlands"],
  "saudi arabia": ["SAU", "Saudi Arabia"],
  "turkey": ["TUR", "Turkiye"],
  "switzerland": ["CHE", "Switzerland"],
  "nigeria": ["NGA", "Nigeria"],
  "south africa": ["ZAF", "South Africa"],
  "egypt": ["EGY", "the Arab Republic of Egypt"],
  "argentina": ["ARG", "Argentina"],
  "poland": ["POL", "Poland"],
  "sweden": ["SWE", "Sweden"],
  "world": ["WLD", "the world"],
  "european union": ["EUU", "the European Union"],
  "euro area": ["EMU", "the euro area"]
};
function pickIndicator(text) {
  const s = String(text || "").toLowerCase();
  for (const ind of INDICATORS) {
    for (const k of ind.keys) if (s.includes(k)) return ind;
  }
  return null;
}
__name(pickIndicator, "pickIndicator");
function pickCountry(text) {
  const s = String(text || "").toLowerCase();
  const names = Object.keys(COUNTRIES).sort((a, b) => b.length - a.length);
  for (const n of names) if (new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(s)) return COUNTRIES[n];
  const code = s.match(/\b([a-z]{3})\b/);
  if (code && /[a-z]{3}/.test(code[1])) return [code[1].toUpperCase(), code[1].toUpperCase()];
  return null;
}
__name(pickCountry, "pickCountry");
function renderIndicatorValue(kind, value) {
  if (kind === "usd") return bigUsd(value);
  if (kind === "pct") return pctFig(value);
  if (kind === "count") return countFig(value);
  if (kind === "years") return `${Number(value).toFixed(1)} (${Number(value).toFixed(0)}) years`;
  return grains(value).join(", ");
}
__name(renderIndicatorValue, "renderIndicatorValue");
async function macroLookup(rawIn, qIndicator, qCountry) {
  const text = [qIndicator, qCountry, rawIn].filter(Boolean).join(" ");
  const ind = qIndicator && pickIndicator(qIndicator) || pickIndicator(text) || INDICATORS[2];
  const ctry = qCountry && pickCountry(qCountry) || pickCountry(text) || COUNTRIES["united states"];
  const [iso, display] = ctry;
  const d = await fetchJson(`${WB}/country/${encodeURIComponent(iso)}/indicator/${ind.code}?format=json&per_page=3&mrv=3`, 8e3);
  const obs = Array.isArray(d) && Array.isArray(d[1]) ? d[1] : [];
  const points = obs.filter((o) => o && o.value != null);
  if (!points.length) {
    return {
      intent: "MACRO_ECONOMIC_INDICATOR",
      indicator: ind.name,
      indicator_code: ind.code,
      country: display,
      country_code: iso,
      value: null,
      year: null,
      summary: `World Bank Open Data has no recent value for ${ind.name} in ${display}. The series may not be reported for that economy, so no figure is stated rather than guessing one.`,
      confidence: 0.6,
      source: "World Bank Open Data",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const latest = points[0];
  const prior = points[1] || null;
  const valFig = renderIndicatorValue(ind.kind, latest.value);
  const meta = Array.isArray(d) ? d[0] : {};
  const summary = `The ${ind.name} for ${display} was ${valFig} in ${latest.date}, according to World Bank Open Data.`;
  return {
    intent: "MACRO_ECONOMIC_INDICATOR",
    indicator: ind.name,
    indicator_code: ind.code,
    country: display,
    country_code: iso,
    value: latest.value,
    year: latest.date,
    prior_year: prior ? prior.date : null,
    prior_value: prior ? prior.value : null,
    readings: `${ind.name} (${ind.code}) for ${display} (${iso}): ${numStr(latest.value)} in ${latest.date}` + (prior ? `, prior ${numStr(prior.value)} in ${prior.date}` : "") + `, World Bank last updated ${meta.lastupdated || "not stated"}, read ${nowISO()}.`,
    summary,
    confidence: 0.95,
    source: "World Bank Open Data (CC BY 4.0)",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(macroLookup, "macroLookup");
var SEC_TICKERS = "https://www.sec.gov/files/company_tickers.json";
var SEC_SUBMISSIONS = "https://data.sec.gov/submissions/CIK";
var SEC_EFTS = "https://efts.sec.gov/LATEST/search-index";
var FEDREG = "https://www.federalregister.gov/api/v1/documents.json";
async function secTickerMap() {
  return cachedFeed("sec:tickers", 6 * 60 * 60 * 1e3, async () => {
    const d = await fetchJson(SEC_TICKERS, 9e3, { "user-agent": SEC_UA });
    const byTicker = /* @__PURE__ */ new Map();
    const byName = [];
    for (const k of Object.keys(d)) {
      const row = d[k];
      if (!row || row.cik_str == null) continue;
      const cik = String(row.cik_str).padStart(10, "0");
      const rec = { cik, ticker: row.ticker, title: row.title };
      if (row.ticker) byTicker.set(String(row.ticker).toUpperCase(), rec);
      byName.push({ rec, lname: String(row.title || "").toLowerCase() });
    }
    return { byTicker, byName };
  });
}
__name(secTickerMap, "secTickerMap");
async function resolveFiler(text) {
  const map = await secTickerMap();
  if (!map) return null;
  const s = String(text || "").trim();
  const up = s.toUpperCase();
  if (/^[A-Z.\-]{1,6}$/.test(up) && map.byTicker.has(up)) return map.byTicker.get(up);
  const dollar = up.match(/\$([A-Z.\-]{1,6})\b/);
  if (dollar && map.byTicker.has(dollar[1])) return map.byTicker.get(dollar[1]);
  const lc = s.toLowerCase();
  let best = null;
  for (const { rec, lname } of map.byName) {
    if (!lname) continue;
    if (lc === lname) return rec;
    if (lc.includes(lname) && lname.length >= 4) {
      if (!best || lname.length > best.len) best = { rec, len: lname.length };
    }
  }
  if (!best && /^[a-z.\-]{1,6}$/.test(lc) && map.byTicker.has(up)) return map.byTicker.get(up);
  return best ? best.rec : null;
}
__name(resolveFiler, "resolveFiler");
async function filerFilings(filer, formFilter) {
  const d = await fetchJson(`${SEC_SUBMISSIONS}${filer.cik}.json`, 9e3, { "user-agent": SEC_UA });
  const recent = d.filings && d.filings.recent || {};
  const forms = recent.form || [];
  const dates = recent.filingDate || [];
  const descs = recent.primaryDocDescription || [];
  const accns = recent.accessionNumber || [];
  const primary = recent.primaryDocument || [];
  const rows = [];
  for (let i = 0; i < forms.length; i++) {
    if (formFilter && !String(forms[i]).toUpperCase().startsWith(formFilter.toUpperCase())) continue;
    rows.push({ form: forms[i], date: dates[i], desc: descs[i] || null, accession: accns[i], doc: primary[i] || null });
    if (rows.length >= 25) break;
  }
  const name = d.name || filer.title;
  const tickers = d.tickers && d.tickers.length ? d.tickers.join(", ") : filer.ticker || null;
  if (!rows.length) {
    return {
      intent: "REGULATORY_FILING_MONITOR",
      company: name,
      cik: filer.cik,
      ticker: tickers,
      form_filter: formFilter || null,
      match_count: 0,
      latest_filing: null,
      summary: `SEC EDGAR lists no ${formFilter ? `${formFilter} ` : ""}filings for ${name} (CIK ${filer.cik}) in its recent-filing record.`,
      confidence: 0.7,
      source: "SEC EDGAR submissions API",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const top = rows[0];
  const label = top.desc && top.desc.toLowerCase() !== top.form.toLowerCase() ? `${top.form} (${top.desc})` : top.form;
  const summary = `The most recent SEC filing by ${name}${tickers ? ` (${tickers})` : ""} is a ${label} filed on ${top.date}. SEC EDGAR holds ${rows.length}${rows.length >= 25 ? "+" : ""} recent ${formFilter ? `${formFilter} ` : ""}filings for this company (CIK ${filer.cik}).`;
  return {
    intent: "REGULATORY_FILING_MONITOR",
    company: name,
    cik: filer.cik,
    ticker: tickers,
    form_filter: formFilter || null,
    match_count: rows.length,
    latest_filing: { form: top.form, filed: top.date, description: top.desc, accession: top.accession },
    recent_filings: rows.slice(0, 5),
    summary,
    confidence: 0.95,
    source: "SEC EDGAR submissions API",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(filerFilings, "filerFilings");
async function fullTextFilings(queryText, formFilter) {
  const params = new URLSearchParams({ q: `"${queryText}"` });
  if (formFilter) params.set("forms", formFilter);
  const d = await fetchJson(`${SEC_EFTS}?${params.toString()}`, 9e3, { "user-agent": SEC_UA });
  const hits = d.hits && d.hits.hits || [];
  const total = d.hits && d.hits.total ? d.hits.total.value : 0;
  const rel = d.hits && d.hits.total && d.hits.total.relation === "gte" ? "+" : "";
  if (!hits.length) {
    return {
      intent: "REGULATORY_FILING_MONITOR",
      query: queryText,
      match_count: 0,
      latest_filing: null,
      summary: `SEC EDGAR full-text search found no filings matching "${queryText}"${formFilter ? ` on form ${formFilter}` : ""}.`,
      confidence: 0.7,
      source: "SEC EDGAR full-text search",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const s = hits[0]._source || {};
  const filer = s.display_names && s.display_names[0] || "a filer";
  const summary = `SEC EDGAR full-text search returns ${group(total)}${rel} filings matching "${queryText}"${formFilter ? ` on form ${formFilter}` : ""}. The most relevant is a ${s.form} filed on ${s.file_date} by ${filer}.`;
  return {
    intent: "REGULATORY_FILING_MONITOR",
    query: queryText,
    match_count: total,
    latest_filing: { form: s.form, filed: s.file_date, filer, accession: s.adsh },
    summary,
    confidence: 0.93,
    source: "SEC EDGAR full-text search",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(fullTextFilings, "fullTextFilings");
async function fedRegFilings(queryText) {
  const params = new URLSearchParams({ per_page: "3", order: "newest", "conditions[term]": queryText });
  const d = await fetchJson(`${FEDREG}?${params.toString()}`, 8e3);
  const results = d.results || [];
  if (!results.length) {
    return {
      intent: "REGULATORY_FILING_MONITOR",
      query: queryText,
      match_count: 0,
      latest_filing: null,
      summary: `The US Federal Register has no documents matching "${queryText}".`,
      confidence: 0.7,
      source: "US Federal Register API",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const top = results[0];
  const summary = `The US Federal Register lists ${group(d.count || results.length)} documents matching "${queryText}". The most recent is "${top.title}", a ${top.type || "document"} from ${top.agencies && top.agencies[0] && top.agencies[0].name || "a federal agency"}, published ${top.publication_date}.`;
  return {
    intent: "REGULATORY_FILING_MONITOR",
    query: queryText,
    match_count: d.count || results.length,
    latest_filing: { title: top.title, type: top.type, published: top.publication_date, document_number: top.document_number },
    summary,
    confidence: 0.93,
    source: "US Federal Register API",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(fedRegFilings, "fedRegFilings");
async function filingMonitor(rawIn, qCompany, qForm, qQuery) {
  const form = qForm ? String(qForm).trim() : null;
  const company = qCompany || null;
  const parts = [...new Set([company, qQuery, rawIn].map((x) => (x || "").trim()).filter(Boolean))];
  const text = parts.join(" ").trim();
  if (/\bfederal register\b|\bproposed rule\b|\bfinal rule\b|\bregulation\b|\brulemaking\b/i.test(text)) {
    return fedRegFilings(text.replace(/\b(in|on|the|federal register)\b/gi, " ").replace(/\s+/g, " ").trim() || text);
  }
  const filer = company ? await resolveFiler(company) : await resolveFiler(rawIn || "");
  if (filer) return filerFilings(filer, form);
  if (text) return fullTextFilings(text, form);
  const def = await resolveFiler("AAPL");
  return def ? filerFilings(def, null) : fullTextFilings("annual report", null);
}
__name(filingMonitor, "filingMonitor");
var OFAC_SDN_CSV = "https://sanctionslistservice.ofac.treas.gov/api/publicationpreview/exports/SDN.CSV";
function parseSdnCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const f = [];
    let cur = "", inq = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inq && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inq = !inq;
      } else if (c === "," && !inq) {
        f.push(cur);
        cur = "";
      } else cur += c;
    }
    f.push(cur);
    const clean = /* @__PURE__ */ __name((x) => {
      const v = (x || "").trim();
      return v === "-0-" ? "" : v;
    }, "clean");
    const name = clean(f[1]);
    if (!name) continue;
    rows.push({ id: clean(f[0]), name, type: clean(f[2]), program: clean(f[3]), title: clean(f[4]), remarks: clean(f[11]) });
  }
  return rows;
}
__name(parseSdnCsv, "parseSdnCsv");
async function sdnList() {
  return cachedFeed("ofac:sdn", 15 * 60 * 1e3, async () => {
    const text = await fetchText(OFAC_SDN_CSV, 2e4, { accept: "text/csv,text/plain,*/*" });
    const rows = parseSdnCsv(text);
    if (!rows.length) throw new Error("empty SDN parse");
    const norm = /* @__PURE__ */ __name((s) => String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim(), "norm");
    for (const r of rows) r.n = norm(r.name);
    return { rows, norm, loaded_at: nowISO() };
  });
}
__name(sdnList, "sdnList");
function scoreName(queryNorm, row) {
  if (row.n === queryNorm) return 1;
  if (row.n.includes(queryNorm) || queryNorm.includes(row.n)) return 0.85;
  const qt = new Set(queryNorm.split(" ").filter(Boolean));
  const rt = row.n.split(" ").filter(Boolean);
  if (!qt.size || !rt.length) return 0;
  const hit = rt.filter((t) => qt.has(t)).length;
  const cov = hit / Math.max(qt.size, rt.length);
  return cov >= 0.6 ? 0.5 + cov * 0.3 : 0;
}
__name(scoreName, "scoreName");
async function sanctionsScreen(rawIn, qName) {
  const query = (qName || rawIn || "").toString().trim();
  if (isTemplate(query) || !query) {
    return {
      intent: "SANCTIONS_SCREENING_MATCH",
      query: null,
      match: false,
      match_count: 0,
      summary: "No name was supplied to screen. Pass a person, entity or vessel name to check it against the US Treasury OFAC Specially Designated Nationals (SDN) list.",
      confidence: 0.6,
      source: "US Treasury OFAC SDN list",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const list = await sdnList();
  if (!list) {
    return {
      intent: "SANCTIONS_SCREENING_MATCH",
      query,
      match: null,
      match_count: null,
      summary: `The OFAC SDN list was not available for this request, so no screening result is asserted for "${query}". Retry shortly once the list has been retrieved.`,
      list_available: false,
      confidence: 0.4,
      source: "US Treasury OFAC SDN list",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const qn = list.norm(query);
  const scored = [];
  for (const r of list.rows) {
    const sc = scoreName(qn, r);
    if (sc > 0) scored.push({ r, sc });
  }
  scored.sort((a, b) => b.sc - a.sc);
  const top = scored.slice(0, 5);
  const exact = top.length && top[0].sc >= 0.85;
  if (!top.length) {
    return {
      intent: "SANCTIONS_SCREENING_MATCH",
      query,
      match: false,
      match_count: 0,
      list_available: true,
      summary: `The name "${query}" does not appear on the US Treasury OFAC Specially Designated Nationals (SDN) list. This is a name match against ${group(list.rows.length)} SDN entries, not legal clearance.`,
      confidence: 0.9,
      source: "US Treasury OFAC SDN list",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const best = top[0].r;
  const verdict = exact ? "matches" : "is a possible partial match to";
  const conf = exact ? 0.93 : 0.75;
  const summary = `The name "${query}" ${verdict} the US Treasury OFAC Specially Designated Nationals (SDN) list: "${best.name}"${best.type ? `, a listed ${best.type.toLowerCase()}` : ""}${best.program ? `, sanctioned under ${best.program}` : ""}. ${top.length} SDN entr${top.length === 1 ? "y" : "ies"} matched. A name match is not identity confirmation.`;
  return {
    intent: "SANCTIONS_SCREENING_MATCH",
    query,
    match: true,
    exact_match: exact,
    match_count: top.length,
    list_available: true,
    matches: top.map(({ r, sc }) => ({ name: r.name, type: r.type, program: r.program, id: r.id, score: Number(sc.toFixed(2)) })),
    list_size: list.rows.length,
    list_loaded_at: list.loaded_at,
    summary,
    confidence: conf,
    source: "US Treasury OFAC SDN list",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(sanctionsScreen, "sanctionsScreen");
var GLEIF = "https://api.gleif.org/api/v1/lei-records";
var VENDOR_CREDIT = "Company identity: Global LEI Index (GLEIF, CC0). SDN and consolidated non-SDN names and aliases: US Treasury OFAC, with official Commerce republication/cross-check (US Government public-domain data).";
function gleifRecordSummary(rec, query) {
  const a = rec.attributes || {};
  const ent = a.entity || {};
  const reg = a.registration || {};
  const name = ent.legalName && ent.legalName.name || "the entity";
  const lei = a.lei || rec.id;
  const addr = ent.legalAddress || {};
  const place = [addr.city, addr.region, addr.country].filter(Boolean).join(", ");
  const status = ent.status || "not stated";
  const jur = ent.jurisdiction || "not stated";
  const legalForm = ent.legalForm && (ent.legalForm.id || ent.legalForm.other) || null;
  const regAuth = ent.registeredAt && ent.registeredAt.id || null;
  const summary = `${name} is registered with Legal Entity Identifier ${lei}. It is an entity in jurisdiction ${jur} with legal status ${String(status).toLowerCase()}${place ? `, registered at ${place}` : ""}. The LEI registration status is ${String(reg.status || "not stated").toLowerCase()}.`;
  return {
    intent: "CORPORATE_REGISTRY_LOOKUP",
    query: query || null,
    found: true,
    legal_name: name,
    lei,
    jurisdiction: jur,
    entity_status: status,
    registration_status: reg.status || null,
    registration_authority: regAuth,
    legal_form: legalForm,
    registered_address: place || null,
    initial_registration: reg.initialRegistrationDate || null,
    last_update: reg.lastUpdateDate || null,
    summary,
    confidence: 0.95,
    source: "Global LEI Index (GLEIF, CC0)",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(gleifRecordSummary, "gleifRecordSummary");
async function companyLookup(rawIn, qName, qLei, qTicker) {
  const text = [qName, qLei, qTicker, rawIn].filter(Boolean).join(" ").trim();
  const leiMatch = (qLei || text).toString().toUpperCase().match(/\b([0-9A-Z]{18}[0-9]{2})\b/);
  if (leiMatch) {
    try {
      const d = await fetchJson(`${GLEIF}/${leiMatch[1]}`, 8e3, { accept: "application/vnd.api+json" });
      if (d && d.data) return gleifRecordSummary(d.data, leiMatch[1]);
    } catch (e) {
    }
  }
  const name = (qName || qTicker || rawIn || "").toString().trim();
  if (!isTemplate(name) && name) {
    try {
      const d = await fetchJson(
        `${GLEIF}?filter%5Bentity.legalName%5D=${encodeURIComponent(name)}&page%5Bsize%5D=5`,
        8e3,
        { accept: "application/vnd.api+json" }
      );
      const data = d && d.data || [];
      if (data.length) {
        const body = gleifRecordSummary(data[0], name);
        body.match_count = d.meta && d.meta.pagination && d.meta.pagination.total || data.length;
        return body;
      }
      const f = await fetchJson(
        `${GLEIF}?filter%5Bfulltext%5D=${encodeURIComponent(name)}&page%5Bsize%5D=5`,
        8e3,
        { accept: "application/vnd.api+json" }
      );
      const fd = f && f.data || [];
      if (fd.length) {
        const body = gleifRecordSummary(fd[0], name);
        body.match_count = f.meta && f.meta.pagination && f.meta.pagination.total || fd.length;
        body.confidence = 0.85;
        return body;
      }
    } catch (e) {
    }
    const filer = await resolveFiler(name).catch(() => null);
    if (filer) {
      try {
        const d = await fetchJson(`${SEC_SUBMISSIONS}${filer.cik}.json`, 9e3, { "user-agent": SEC_UA });
        const place = [
          d.addresses && d.addresses.business && d.addresses.business.city,
          d.addresses && d.addresses.business && d.addresses.business.stateOrCountry
        ].filter(Boolean).join(", ");
        const summary = `${d.name} is a US SEC registrant (CIK ${filer.cik}${filer.ticker ? `, ticker ${filer.ticker}` : ""}), incorporated in ${d.stateOfIncorporation || "a state not stated"}, industry code ${d.sic || "not stated"}${d.sicDescription ? ` (${d.sicDescription})` : ""}${place ? `, business address ${place}` : ""}. GLEIF holds no LEI under this name.`;
        return {
          intent: "CORPORATE_REGISTRY_LOOKUP",
          query: name,
          found: true,
          source_registry: "SEC EDGAR",
          legal_name: d.name,
          cik: filer.cik,
          ticker: filer.ticker || null,
          state_of_incorporation: d.stateOfIncorporation || null,
          sic: d.sic || null,
          sic_description: d.sicDescription || null,
          registered_address: place || null,
          summary,
          confidence: 0.9,
          source: "SEC EDGAR submissions API",
          attribution: CREDIT,
          as_of: nowISO()
        };
      } catch (e) {
      }
    }
    return {
      intent: "CORPORATE_REGISTRY_LOOKUP",
      query: name,
      found: false,
      summary: `No corporate registry record was found for "${name}" in the Global LEI Index or, for a US company, in SEC EDGAR. Try the full registered legal name or a Legal Entity Identifier.`,
      confidence: 0.7,
      source: "Global LEI Index (GLEIF, CC0)",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  return {
    intent: "CORPORATE_REGISTRY_LOOKUP",
    query: null,
    found: false,
    summary: "No company was named. Pass a legal name, a ticker or a Legal Entity Identifier to look up its registered identity in the Global LEI Index.",
    confidence: 0.6,
    source: "Global LEI Index (GLEIF, CC0)",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(companyLookup, "companyLookup");
async function gleifResolve(text, qLei) {
  const leiMatch = (qLei || text || "").toString().toUpperCase().match(/\b([0-9A-Z]{18}[0-9]{2})\b/);
  if (leiMatch) {
    try {
      const d = await fetchJson(`${GLEIF}/${leiMatch[1]}`, 8e3, { accept: "application/vnd.api+json" });
      if (d && d.data) return { rec: d.data, fuzzy: false, match_count: 1 };
    } catch (e) {
    }
  }
  const name = (text || "").toString().trim();
  if (isTemplate(name) || !name) return null;
  try {
    const d = await fetchJson(`${GLEIF}?filter%5Bentity.legalName%5D=${encodeURIComponent(name)}&page%5Bsize%5D=5`, 8e3, { accept: "application/vnd.api+json" });
    const data = d && d.data || [];
    if (data.length) return { rec: data[0], fuzzy: false, match_count: d.meta && d.meta.pagination && d.meta.pagination.total || data.length };
    const f = await fetchJson(`${GLEIF}?filter%5Bfulltext%5D=${encodeURIComponent(name)}&page%5Bsize%5D=5`, 8e3, { accept: "application/vnd.api+json" });
    const fd = f && f.data || [];
    if (fd.length) return { rec: fd[0], fuzzy: true, match_count: f.meta && f.meta.pagination && f.meta.pagination.total || fd.length };
  } catch (e) {
  }
  return null;
}
__name(gleifResolve, "gleifResolve");
async function b2bEnrich(rawIn, qName, qLei, qTicker) {
  return enrichIdentity(rawIn, qName, qLei, qTicker, { fetchJson, fetchText, cachedFeed, gleifRecordSummary });
}
__name(b2bEnrich, "b2bEnrich");
async function legacySdnScreenName(name) {
  try {
    const list = await sdnList();
    if (!list) return { available: false };
    const qn = list.norm(name);
    if (!qn) return { available: true, match: false, score: 0 };
    let best = { sc: 0, r: null };
    for (const row of list.rows) {
      const sc = scoreName(qn, row);
      if (sc > best.sc) best = { sc, r: row };
    }
    return {
      available: true,
      match: best.sc >= 0.85,
      score: Number(best.sc.toFixed(2)),
      matched_name: best.r ? best.r.name : null,
      type: best.r ? best.r.type : null,
      program: best.r ? best.r.program : null
    };
  } catch (e) {
    return { available: false };
  }
}
__name(legacySdnScreenName, "legacySdnScreenName");
function vendorSdnSummary(sdn) {
  if (!sdn.available) return "No sufficiently recent complete SDN source is available.";
  if (sdn.match) return `Exact normalized OFAC SDN primary or strong-alias name match: "${sdn.matched_name}" (SDN ID ${sdn.matched_id}${sdn.program ? `; ${sdn.program}` : ""}).`;
  if (sdn.weak_alias_only) return `Exact normalized OFAC weak-alias candidate: "${sdn.matched_name}" (SDN ID ${sdn.matched_id}). Treasury classifies this alias as weak; a generic alias alone does not confirm the listed identity. Additional identifiers require review.`;
  if (sdn.unclassified_alias_only) return "An exact SDN alias candidate lacks current Treasury strength metadata; additional identifiers require review.";
  return sdn.possible_match ? "No exact SDN name match; a partial name candidate needs review." : "No exact OFAC SDN name match.";
}
async function vendorVerify(rawIn, qName, qLei, ctx, input) {
  const text = [qName, qLei, rawIn].filter(Boolean).join(" ").trim();
  if (isTemplate(text) || !text) {
    return {
      intent: "VENDOR_VERIFY",
      found: false,
      verified: false,
      summary: "No vendor was named. Pass a vendor legal name or a Legal Entity Identifier to verify it is a real, active, non-sanctioned legal entity against the Global LEI Index and the OFAC SDN list.",
      confidence: 0.6,
      source: "Global LEI Index (GLEIF, CC0) and US Treasury OFAC SDN list",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const cleanName = input.name;
  warmVendorScreen(ctx); // Start shared-cache/source loading during the existing registry lookup.
  warmAliasCategories(ctx);
   warmNonSdnScreen(ctx); // Shares the complete current official CSV read with SDN.
  let r = null, registryError = null;
  try { r = await resolveVendorIdentity(cleanName, input.lei, fetchJson, input.jurisdiction, input.registration); }
  catch (e) { registryError = String(e.message).slice(0, 160); }
  let nationalName = null;
   if (!input.lei && !input.registration && cleanName && (!input.jurisdiction || input.jurisdiction === 'FI') && !registryError && (!r || !r.selected)) {
      nationalName = await resolveFinnishParallelName(cleanName, fetchJson, undefined,
        {allowAuxiliary:!r || r.search_complete && r.exact_match_count === 0});
      if (nationalName?.identity) r = nationalName.identity;
   }
   // GLEIF candidates with no exact current legal-name association, or a
   // failed GLEIF read, do not invalidate independent national registration
   // evidence. Keep global identity unresolved and its diagnostics explicit.
   // Never override explicit LEIs, selected identities, competing exact names
   // or an incomplete candidate page. BRREG still requires a unique current
   // exact name and a separately checked exact organization-number record.
    if (!input.lei && !input.registration && (!input.jurisdiction || input.jurisdiction === 'NO') && !nationalName && (!r ||
       !r.selected && r.search_complete && r.exact_match_count === 0)) {
     nationalName = await resolveNorwegianRegisteredName(cleanName, fetchJson);
   }
    // A selected LEI is a registry candidate until the supported national
    // namespace/name/status corroboration completes. Overlap its exact-ID read
    // with existing screen preparation; it cannot override caller-name checks.
    const ukEvidence = ukRegistryEvidence(r, fetch, ctx);
    const screenName = nationalName?.national_registry?.result.body.registered_name || r && r.selected && r.rec.attributes.entity.legalName.name || cleanName || text;
   await Promise.all([prepareVendorScreen(ctx),prepareNonSdnScreen(ctx),prepareAliasCategories(ctx)]);
   const suppliedScreen = screenVendorName(cleanName, ctx);
  const resolvedScreen = screenName === cleanName ? suppliedScreen : screenVendorName(screenName, ctx);
  const selectedScreen = suppliedScreen.match ? suppliedScreen : resolvedScreen.match ? resolvedScreen : suppliedScreen.possible_match ? suppliedScreen : resolvedScreen;
   const suppliedNonSdn = screenNonSdnName(cleanName);
   const resolvedNonSdn = screenName === cleanName ? suppliedNonSdn : screenNonSdnName(screenName);
   const nonSdn = suppliedNonSdn.match ? suppliedNonSdn : resolvedNonSdn.match ? resolvedNonSdn : suppliedNonSdn.possible_match ? suppliedNonSdn : resolvedNonSdn;
   const nonSdnReview = Boolean(nonSdn.available && (nonSdn.match || nonSdn.possible_match));
   const nonSdnSummary = nonSdn.available ? nonSdn.match ? ` Additional OFAC consolidated non-SDN exact name match: "${nonSdn.matched_name}" (ID ${nonSdn.matched_id}; programs ${nonSdn.program}). Program-specific restrictions require review; this is not an SDN-status or identity determination.` : nonSdn.possible_match ? " An additional OFAC consolidated non-SDN partial name candidate requires review." : " No exact OFAC consolidated non-SDN name match." : " The additional OFAC consolidated non-SDN source has expired or is unavailable; no broader screening clearance is asserted.";
   const sdn = { ...selectedScreen, screened_names: [...new Set([cleanName, screenName])], non_sdn: nonSdn };
   const flagged = Boolean(sdn.available && sdn.match);
   if (nationalName?.national_registry) {
      const {result, evidence} = nationalName.national_registry;
      const vat = result.body;
        const nationalParallel = evidence.type === '2';
        const nationalAuxiliary = isFinnishAuxiliaryType(evidence.type);
       const norwegian = evidence.jurisdiction === 'NO';
     // Expose actual national evidence without inventing LEI/entity status.
     // Review remains required: national name uniqueness is not global identity.
      return {...vat,
        ...(input.jurisdiction ? {requested_registration_country:input.jurisdiction} : {}),
       intent:'VENDOR_VERIFY', query:text, input_provenance:input.provenance,
       verified:false, verdict:flagged ? 'Flagged' : 'Caution', review_required:true,
       lei:null, entity_status:null, registration_status:null,
       jurisdiction:norwegian ? 'NO' : 'FI', registration_authority:norwegian ? evidence.registration_authority : 'PRH/YTJ',
       vat_number_origin:evidence.identifier_origin,
         identity_selection_basis:norwegian ? evidence.selection_basis : nationalAuxiliary
           ? evidence.type === '4' ? 'unique_current_finnish_auxiliary_name_translation_then_exact_business_id' : 'unique_current_finnish_auxiliary_name_then_exact_business_id' : nationalParallel
          ? 'unique_current_finnish_parallel_name_then_exact_business_id'
          : 'unique_current_finnish_primary_name_then_exact_business_id',
       identity_match_scope:evidence.scope, global_identity_confirmed:false,
       identity_name_evidence:evidence,
       gleif_identity_resolved:false, gleif_identity_candidates:r?.candidates || [],
       ...(norwegian ? {
         gleif_registry_available:!registryError,
         gleif_registry_status:registryError ? 'unavailable' : r ? 'unresolved_candidates' : 'no_match',
         gleif_registry_error:registryError,
         gleif_registry_source:r?.registry_source || null,
         gleif_registry_observed_at:r?.registry_observed_at || null,
         identity_ambiguous:true,
         identity_candidates:r?.candidates || [],
         identity_ambiguity_reasons:r?.ambiguity_reasons || (registryError ? ['gleif_unavailable'] : ['no_gleif_identity']),
         identity_search_complete:r?.search_complete || false,
         ...(r ? {match_count:r.match_count, gleif_exact_match_count:r.exact_match_count} : {})
       } : {}),
       registry_available:true, registry_status:'national_registered_name_confirmed',
       registry_source:vat.source, registry_observed_at:vat.checked_at,
       registry_record_last_updated:vat.upstream_last_modified,
       sanctions:sdn, sanctions_checked:Boolean(sdn.available),
       tax_verification:{status:'confirmed', source:vat.source,
         checked_at:vat.checked_at, identifier_origin:evidence.identifier_origin,
          field_provenance:vat.field_provenance, licence:norwegian ? 'NLOD 2.0' : vat.licence,
          scope:norwegian ? 'Norwegian domestic VAT registration; not sanctions, ownership or legal clearance' : vat.validation_scope, vat_register_entries:vat.vat_register_entries},
         summary:`Domestic VAT: ${vat.normalized_vat_number} is ${vat.valid ? 'registered' : 'not registered'} for ${vat.registered_name} in ${norwegian ? evidence.publisher : 'PRH/YTJ'} (observed ${vat.checked_at}). ` +
           (norwegian ? evidence.association_summary : nationalAuxiliary ? `The unique exact current registered ${auxiliaryNameLabel(evidence.type)} "${evidence.name}" (registered ${evidence.registration_date}) was associated with this primary name in the bounded complete Finnish registry search and rechecked by Business ID. This is not primary legal-name equivalence or activity authorization. ` : nationalParallel ? `The unique exact current registered parallel company name "${evidence.name}" was associated with this primary name in the bounded complete Finnish registry search and rechecked by Business ID. ` : 'Its unique exact current primary name was found in the bounded complete Finnish registry search and rechecked by Business ID. ') +
           `The identifier was not supplied by the caller. No LEI was resolved; ${norwegian ? 'Norwegian' : 'Finnish'} registered-name association is not globally unique identity or legal clearance. ` +
           (norwegian && registryError ? 'The GLEIF source was unavailable; no global identity or absence is asserted. ' :
             norwegian && r ? 'GLEIF retrieval returned only unresolved candidates; none is asserted as this vendor. ' : '') +
         vendorSdnSummary(sdn) + nonSdnSummary,
       attribution:vat.attribution + ' ' + VENDOR_CREDIT,
       confidence:0.75};
   }
  if (!r) {
      return {
       intent: "VENDOR_VERIFY",
       query: text,
       ...(input.jurisdiction ? {requested_registration_country:input.jurisdiction} : {}),
      input_provenance: input.provenance,
      found: false,
      verified: false,
        verdict: flagged ? "Flagged" : registryError || sdn.possible_match || nonSdnReview || !sdn.available || !nonSdn.available ? "Caution" : "Not found",
        summary: `${flagged ? "Flagged" : registryError || sdn.possible_match || nonSdnReview || !sdn.available || !nonSdn.available ? "Caution" : "Not found"}. ` + (registryError ? `The GLEIF lookup could not complete for "${cleanName}"; no identity or absence is asserted. ` : `No Global LEI Index identity was resolved for "${cleanName}". `) + vendorSdnSummary(sdn) + (sdn.available ? ` Source observed ${sdn.list_observed_at}; ${sdn.data_mode}.` : "") + nonSdnSummary + " Name screening does not confirm identity, tax validity or legal clearance.",
        review_required: Boolean(registryError || flagged || sdn.possible_match || nonSdnReview || !sdn.available || !nonSdn.available),
        registry_available: !registryError,
        registry_status: registryError ? "unavailable" : "no_match",
        registry_error: registryError,
       sanctions: sdn,
      confidence: 0.7,
      source: "Global LEI Index (GLEIF, CC0) and US Treasury OFAC SDN list",
      attribution: VENDOR_CREDIT,
      as_of: nowISO()
    };
  }
  const a = r.rec.attributes || {};
  const ent = a.entity || {};
  const reg = a.registration || {};
  const lei = a.lei || r.rec.id;
  const name = ent.legalName && ent.legalName.name || text;
  const active = String(ent.status || "").toUpperCase() === "ACTIVE";
  const regGood = String(reg.status || "").toUpperCase() === "ISSUED";
  const nameNeedsMatch = Boolean(cleanName);
  const parallelName = nationalName?.parallelName || await confirmFinnishParallelName(r, cleanName);
  const auxiliaryName = isFinnishAuxiliaryType(parallelName?.evidence.type);
  const nameMismatch = Boolean(nameNeedsMatch && identityNameKey(cleanName) !== identityNameKey(name) && !parallelName);
  const identityUncertain = Boolean(r.ambiguous || nameMismatch);
   const verified = !auxiliaryName && !flagged && !sdn.possible_match && !nonSdnReview && nonSdn.available && !identityUncertain && active && regGood && sdn.available;
  const verdict = flagged ? "Flagged" : verified ? "Verified" : "Caution";
  const identitySummary = r.selected ? `${name} (LEI ${lei}); jurisdiction ${ent.jurisdiction}; entity status ${String(ent.status || "not stated").toLowerCase()}; LEI status ${String(reg.status || "not stated").toLowerCase()}; GLEIF record updated ${reg.lastUpdateDate || "not stated"}.` : `Registry identity unresolved: ${r.match_count} search results, ${r.candidates.length} candidate records returned; ${r.ambiguity_reasons.join(", ")}. No candidate is asserted as this vendor.`;
  const summary = `${verdict}. ${identitySummary} ` + vendorSdnSummary(sdn) + (sdn.available ? ` Source observed ${sdn.list_observed_at}; ${sdn.data_mode}${sdn.list_published_at ? `, published ${sdn.list_published_at}` : ""}.` : "") + (nameMismatch && r.selected ? " Supplied vendor name is not an exact current legal-name match; the explicit LEI record does not confirm the name association." : "") + " Name/LEI checks are not VAT validation or legal clearance.";
   return applyUkRegistry(await enrichNativeVat({
    intent: "VENDOR_VERIFY",
    ...(input.jurisdiction ? {requested_registration_country:input.jurisdiction} : {}),
    query: text,
    input_provenance: input.provenance,
    found: true,
    verified,
    verdict,
      summary: summary + (input.registration ? (r.selected
        ? ` The caller-supplied ${input.registration.scheme} ${input.registration.number} matches GLEIF registration authority ${input.registration.authority} and its registered identifier. This LEI-record association is not a live national-register or VAT-validity determination.`
        : ` The supplied ${input.registration.scheme} ${input.registration.number} did not establish an unambiguous current-name and registration-identifier association; no candidate is asserted as the vendor.`) : '') +
        (parallelName ? ` PRH/YTJ confirms "${parallelName.evidence.name}" as a current registered ${auxiliaryName ? auxiliaryNameLabel(parallelName.evidence.type) : 'parallel company name'} of ${name}, Business ID ${parallelName.evidence.business_id}, registered ${parallelName.evidence.registration_date}, observed ${parallelName.evidence.checked_at}.${auxiliaryName ? ' The auxiliary name or its registered translation is not the primary legal name; activity authorization and legal clearance remain unverified.' : ''}` : '') + nonSdnSummary,
     review_required: auxiliaryName || flagged || sdn.possible_match || nonSdnReview || !sdn.available || !nonSdn.available || identityUncertain || !active || !regGood,
    legal_name: r.selected ? name : null,
    lei: r.selected ? lei : null,
    jurisdiction: r.selected ? ent.jurisdiction : null,
    entity_status: r.selected ? ent.status || null : null,
    registration_status: r.selected ? reg.status || null : null,
    sanctions: sdn,
    registered_name: r.selected ? name : null,
    registered_address: r.selected && ent.legalAddress ? [...(ent.legalAddress.addressLines || []), [ent.legalAddress.postalCode, ent.legalAddress.city].filter(Boolean).join(" "), ent.legalAddress.country].filter(Boolean).join(", ") : null,
    identity_ambiguous: identityUncertain,
    match_count: r.match_count || 1,
    identity_selection_basis: r.selection_basis,
    identity_name_evidence: parallelName?.evidence || null,
    ...(auxiliaryName ? {identity_match_scope:parallelName.evidence.scope,primary_legal_name_match:false} : {}),
    identity_ambiguity_reasons: [...r.ambiguity_reasons, ...(nameMismatch && r.selected ? ['supplied_name_mismatch'] : [])],
    identity_candidates: r.candidates,
    identity_search_complete: r.search_complete,
    registry_source: r.registry_source,
    registry_observed_at: r.registry_observed_at,
    registry_published_at: r.registry_published_at,
    registry_record_last_updated: r.selected ? reg.lastUpdateDate || null : null,
    registration_authority: r.selected ? ent.registeredAt?.id || null : null,
    registration_number: r.selected ? ent.registeredAs || null : null,
    confidence: identityUncertain ? 0.75 : sdn.available ? 0.92 : 0.75,
    source: "Global LEI Index (GLEIF, CC0) and US Treasury OFAC SDN list",
    attribution: VENDOR_CREDIT,
    as_of: nowISO()
   }, parallelName ? async () => parallelName.result : undefined), await ukEvidence);
}
__name(vendorVerify, "vendorVerify");
var CISA_KEV = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
var FEODO = "https://feodotracker.abuse.ch/downloads/ipblocklist.json";
var URLHAUS = "https://urlhaus.abuse.ch/downloads/text_recent/";
var SPAMHAUS_DROP = "https://www.spamhaus.org/drop/drop.txt";
var NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0";
var CREDIT_IP = "IP reputation checked against the Spamhaus DROP and ASN-DROP lists ((c) The Spamhaus Project, free including commercial use with attribution) and, where available, the abuse.ch Feodo Tracker and URLhaus feeds.";
var CREDIT_CVE = "Known-exploited status from the CISA KEV catalog and severity from the NVD, both US Government works in the public domain.";
function ipv4ToInt(ip) {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const o of p) {
    const v = Number(o);
    if (!Number.isInteger(v) || v < 0 || v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}
__name(ipv4ToInt, "ipv4ToInt");
function inCidrV4(ip, cidr) {
  const [base, bitsRaw] = cidr.split("/");
  const bits = Number(bitsRaw);
  const ipN = ipv4ToInt(ip);
  const baseN = ipv4ToInt(base);
  if (ipN === null || baseN === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  if (bits === 0) return true;
  const mask = 4294967295 << 32 - bits >>> 0;
  return (ipN & mask) === (baseN & mask);
}
__name(inCidrV4, "inCidrV4");
async function dropList() {
  return cachedFeed("spamhaus:drop", 3600 * 1e3, async () => {
    const text = await fetchText(SPAMHAUS_DROP, 1e4, { accept: "text/plain" });
    const nets = [];
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (!s || s.startsWith(";")) continue;
      const m = s.match(/^(\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2})\s*;\s*(\S+)?/);
      if (m) nets.push({ cidr: m[1], sbl: m[2] || null });
    }
    return { nets, count: nets.length };
  });
}
__name(dropList, "dropList");
async function nvdSeverity(cve) {
  try {
    const d = await fetchJson(`${NVD}?cveId=${encodeURIComponent(cve)}`, 12e3);
    const v = d.vulnerabilities && d.vulnerabilities[0] && d.vulnerabilities[0].cve;
    if (!v) return null;
    const m = v.metrics || {};
    const c = (m.cvssMetricV31 || m.cvssMetricV30 || m.cvssMetricV2 || [])[0];
    if (!c) return null;
    return { score: c.cvssData.baseScore, severity: c.cvssData.baseSeverity || null };
  } catch (e) {
    return null;
  }
}
__name(nvdSeverity, "nvdSeverity");
async function kevCatalog() {
  return cachedFeed("cisa:kev", 15 * 60 * 1e3, async () => {
    const source = await loadKevSource(fetchJson);
    const d = source.document;
    const map = /* @__PURE__ */ new Map();
    for (const v of d.vulnerabilities || []) map.set(String(v.cveID).toUpperCase(), v);
    return { map, version: d.catalogVersion, count: d.count,
      source:source.source, observed_at:source.observed_at, released_at:d.dateReleased, fallback:source.fallback };
  });
}
__name(kevCatalog, "kevCatalog");
async function feodoList() {
  return cachedFeed("abuse:feodo", 15 * 60 * 1e3, async () => {
    const d = await fetchJson(FEODO, 12e3);
    const map = /* @__PURE__ */ new Map();
    for (const e of Array.isArray(d) ? d : []) map.set(String(e.ip_address), e);
    return map;
  });
}
__name(feodoList, "feodoList");
async function urlhausFeed() {
  return cachedFeed("abuse:urlhaus", 5 * 60 * 1e3, async () => {
    const text = await fetchText(URLHAUS, 12e3, { accept: "text/plain" });
    const urls = /* @__PURE__ */ new Set();
    const hosts = /* @__PURE__ */ new Set();
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (!s || s.startsWith("#")) continue;
      urls.add(s.replace(/\/+$/, ""));
      try {
        hosts.add(new URL(s).hostname.toLowerCase());
      } catch (e) {
      }
    }
    return { urls, hosts };
  });
}
__name(urlhausFeed, "urlhausFeed");
function classifyIndicator(text) {
  const s = String(text || "").trim();
  const cve = s.toUpperCase().match(/CVE-\d{4}-\d{3,7}/);
  if (cve) return { kind: "cve", value: cve[0] };
  const ipv4 = s.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/);
  if (ipv4) return { kind: "ip", value: ipv4[0] };
  const md5 = s.match(/\b[a-fA-F0-9]{32}\b/);
  const sha = s.match(/\b[a-fA-F0-9]{64}\b/);
  if (sha || md5) return { kind: "hash", value: (sha || md5)[0] };
  const url = s.match(/https?:\/\/[^\s"'<>]+/i);
  if (url) {
    try {
      return { kind: "url", value: url[0], host: new URL(url[0]).hostname.toLowerCase() };
    } catch (e) {
    }
  }
  const host = s.match(/\b([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)\b/i);
  if (host) return { kind: "domain", value: host[1].toLowerCase() };
  return { kind: "unknown", value: s };
}
__name(classifyIndicator, "classifyIndicator");
async function threatCve(cve) {
  const [kev, sev] = await Promise.all([kevCatalog(), nvdSeverity(cve)]);
  const sevClause = sev && typeof sev.score === "number" ? ` Its CVSS base score is ${sev.score}${sev.severity ? ` (${sev.severity})` : ""} per the NVD.` : "";
  if (!kev) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: cve,
      indicator_type: "cve",
      listed: null,
      cvss_score: sev ? sev.score : null,
      cvss_severity: sev ? sev.severity : null,
      summary: `The CISA Known Exploited Vulnerabilities catalog was not available, so no exploitation status is asserted for ${cve}.${sevClause} Retry shortly.`,
      confidence: 0.4,
      source: "CISA KEV catalog and NVD",
      attribution: CREDIT_CVE,
      as_of: nowISO()
    };
  }
  const v = kev.map.get(cve.toUpperCase());
  if (!v) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: cve,
      indicator_type: "cve",
      listed: false,
      threat: "none recorded",
      catalog_source:kev.source, catalog_observed_at:kev.observed_at,
      catalog_released_at:kev.released_at, catalog_fallback:kev.fallback,
      cvss_score: sev ? sev.score : null,
      cvss_severity: sev ? sev.severity : null,
      summary: `${cve} is not on the CISA Known Exploited Vulnerabilities catalog of ${group(kev.count)} vulnerabilities known to be exploited in the wild. That is not a statement that it is safe, only that CISA records no confirmed exploitation.${sevClause}`,
      confidence: 0.9,
      source: "CISA KEV catalog and NVD",
      attribution: CREDIT_CVE,
      as_of: nowISO()
    };
  }
  const ransom = v.knownRansomwareCampaignUse === "Known";
  const summary = `${cve} is on the CISA Known Exploited Vulnerabilities catalog: ${v.vendorProject} ${v.product}, "${v.vulnerabilityName}", added ${v.dateAdded}. It is confirmed as exploited in the wild${ransom ? ", with known ransomware campaign use" : ""}. Remediation was due by ${v.dueDate || "the date CISA set"}.${sevClause}`;
  return {
    intent: "THREAT_INTELLIGENCE",
    indicator: cve,
    indicator_type: "cve",
    listed: true,
    threat: "known exploited vulnerability",
    vendor: v.vendorProject,
    product: v.product,
    vulnerability_name: v.vulnerabilityName,
    date_added: v.dateAdded,
    due_date: v.dueDate || null,
    known_ransomware_use: !!ransom,
    catalog_version: kev.version,
    catalog_source:kev.source, catalog_observed_at:kev.observed_at,
    catalog_released_at:kev.released_at, catalog_fallback:kev.fallback,
    cvss_score: sev ? sev.score : null,
    cvss_severity: sev ? sev.severity : null,
    summary,
    confidence: 0.96,
    source: "CISA KEV catalog and NVD",
    attribution: CREDIT_CVE,
    as_of: nowISO()
  };
}
__name(threatCve, "threatCve");
async function threatIp(ip) {
  const [feodo, uh, drop] = await Promise.all([feodoList(), urlhausFeed(), dropList()]);
  const fe = feodo ? feodo.get(ip) : null;
  const hostHit = uh ? uh.hosts.has(ip) : false;
  const isV4 = !ip.includes(":");
  const dropHit = drop && isV4 ? drop.nets.find((n) => inCidrV4(ip, n.cidr)) : null;
  const checked = [drop ? "Spamhaus DROP" : null, feodo ? "Feodo Tracker" : null, uh ? "URLhaus" : null].filter(Boolean);
  if (!checked.length) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: ip,
      indicator_type: "ip",
      listed: null,
      summary: `The reputation feeds were not available, so no reputation is asserted for ${ip}. Retry shortly.`,
      confidence: 0.4,
      source: "Spamhaus DROP and abuse.ch feeds",
      attribution: CREDIT_IP,
      as_of: nowISO()
    };
  }
  if (dropHit) {
    const summary = `The IP address ${ip} is listed on the Spamhaus DROP list (${dropHit.cidr}${dropHit.sbl ? `, ${dropHit.sbl}` : ""}), which Spamhaus publishes as hijacked or criminal-controlled netblocks and advises not to route or accept traffic from.`;
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: ip,
      indicator_type: "ip",
      listed: true,
      threat: "hijacked or criminal-controlled netblock",
      spamhaus_cidr: dropHit.cidr,
      sbl_reference: dropHit.sbl || null,
      feeds_checked: checked,
      summary,
      confidence: 0.95,
      source: "Spamhaus DROP",
      attribution: CREDIT_IP,
      as_of: nowISO()
    };
  }
  if (fe) {
    const summary = `The IP address ${ip} is listed by abuse.ch Feodo Tracker as a ${fe.malware || "botnet"} command-and-control server (status ${fe.status || "listed"}, AS${fe.as_number || "unknown"} ${fe.as_name || ""}, ${fe.country || "country not stated"}). Treat traffic to it as malicious.`;
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: ip,
      indicator_type: "ip",
      listed: true,
      threat: `${fe.malware || "botnet"} command-and-control`,
      malware: fe.malware || null,
      status: fe.status || null,
      asn: fe.as_number || null,
      as_name: fe.as_name || null,
      country: fe.country || null,
      first_seen: fe.first_seen || null,
      feeds_checked: checked,
      summary,
      confidence: 0.95,
      source: "abuse.ch Feodo Tracker",
      attribution: CREDIT_IP,
      as_of: nowISO()
    };
  }
  if (hostHit) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: ip,
      indicator_type: "ip",
      listed: true,
      threat: "malware distribution",
      feeds_checked: checked,
      summary: `The IP address ${ip} appears on the abuse.ch URLhaus feed as hosting malware URLs. It is not on the Spamhaus DROP list or the Feodo Tracker botnet C2 blocklist. Treat content from it with care.`,
      confidence: 0.85,
      source: "abuse.ch URLhaus",
      attribution: CREDIT_IP,
      as_of: nowISO()
    };
  }
  return {
    intent: "THREAT_INTELLIGENCE",
    indicator: ip,
    indicator_type: "ip",
    listed: false,
    threat: "none recorded",
    feeds_checked: checked,
    summary: `The IP address ${ip} is not on the Spamhaus DROP list or the abuse.ch Feodo Tracker and URLhaus feeds. No current malicious reputation is recorded by these sources. That is not a full clean bill of health.`,
    confidence: 0.88,
    source: "Spamhaus DROP and abuse.ch feeds",
    attribution: CREDIT_IP,
    as_of: nowISO()
  };
}
__name(threatIp, "threatIp");
async function threatUrlHost(value, host, kind) {
  const uh = await urlhausFeed();
  if (!uh) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: value,
      indicator_type: kind,
      listed: null,
      summary: `The URLhaus feed was not available, so no reputation is asserted for ${value}. Retry shortly.`,
      confidence: 0.4,
      source: "abuse.ch URLhaus",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const urlHit = uh.urls.has(String(value).replace(/\/+$/, ""));
  const hostHit = host ? uh.hosts.has(host) : uh.hosts.has(String(value).toLowerCase());
  if (urlHit) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: value,
      indicator_type: kind,
      listed: true,
      threat: "malware distribution",
      summary: `The URL ${value} is listed on the abuse.ch URLhaus feed as distributing malware. Treat it as malicious.`,
      confidence: 0.95,
      source: "abuse.ch URLhaus",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  if (hostHit) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: value,
      indicator_type: kind,
      listed: true,
      threat: "malware distribution host",
      summary: `The host ${host || value} appears on the abuse.ch URLhaus feed as serving malware URLs, though ${value} itself is not the exact listed URL. Treat content from that host with care.`,
      confidence: 0.8,
      source: "abuse.ch URLhaus",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  return {
    intent: "THREAT_INTELLIGENCE",
    indicator: value,
    indicator_type: kind,
    listed: false,
    threat: "none recorded",
    summary: `${value} is not listed on the abuse.ch URLhaus malware feed. No current malicious reputation is recorded by this source. That is not a full safety guarantee.`,
    confidence: 0.86,
    source: "abuse.ch URLhaus",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(threatUrlHost, "threatUrlHost");
async function threatIntel(rawIn, qIndicator) {
  const value = (qIndicator || rawIn || "").toString().trim();
  if (isTemplate(value) || !value) {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: null,
      listed: null,
      summary: "No indicator was supplied. Pass an IP address, a domain, a URL or a CVE identifier to check its reputation against the CISA KEV catalog and the abuse.ch threat feeds.",
      confidence: 0.6,
      source: "CISA KEV and abuse.ch feeds",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  const c = classifyIndicator(value);
  if (c.kind === "cve") return threatCve(c.value);
  if (c.kind === "ip") return threatIp(c.value);
  if (c.kind === "url") return threatUrlHost(c.value, c.host, "url");
  if (c.kind === "domain") return threatUrlHost(c.value, c.value, "domain");
  if (c.kind === "hash") {
    return {
      intent: "THREAT_INTELLIGENCE",
      indicator: c.value,
      indicator_type: "hash",
      listed: null,
      summary: `This miner resolves threat intelligence for IP addresses, domains, URLs and CVE identifiers from public feeds. It does not currently resolve file hashes, so no verdict is stated for ${c.value}.`,
      confidence: 0.5,
      source: "CISA KEV and abuse.ch feeds",
      attribution: CREDIT,
      as_of: nowISO()
    };
  }
  return {
    intent: "THREAT_INTELLIGENCE",
    indicator: value,
    indicator_type: "unknown",
    listed: null,
    summary: `"${value}" was not recognised as an IP address, domain, URL or CVE identifier, so no threat-intelligence verdict is stated. Those are the indicator types this miner resolves.`,
    confidence: 0.5,
    source: "CISA KEV and abuse.ch feeds",
    attribution: CREDIT,
    as_of: nowISO()
  };
}
__name(threatIntel, "threatIntel");
var INTENTS = [
  "MACRO_ECONOMIC_INDICATOR",
  "REGULATORY_FILING_MONITOR",
  "SANCTIONS_SCREENING_MATCH",
  "CORPORATE_REGISTRY_LOOKUP",
  "B2B_IDENTITY_ENRICHMENT",
  "VENDOR_VERIFY",
  "THREAT_INTELLIGENCE"
];
function fail(intent, summary, detail) {
  return {
    intent,
    summary,
    confidence: 0.4,
    source: "upstream unavailable",
    attribution: CREDIT,
    detail: String(detail).slice(0, 160),
    as_of: nowISO()
  };
}
__name(fail, "fail");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: INTENTS });
    RECENT.push({
      at: nowISO(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph data miner",
        intents: {
          MACRO_ECONOMIC_INDICATOR: "/macro?indicator=GDP&country=United States",
          REGULATORY_FILING_MONITOR: "/filing?company=Apple (or ?ticker=AAPL, ?query=..., ?form=10-K)",
          SANCTIONS_SCREENING_MATCH: "/sanctions?name=...",
          CORPORATE_REGISTRY_LOOKUP: "/company?name=... (or ?lei=..., ?ticker=...)",
          B2B_IDENTITY_ENRICHMENT: "/enrich?name=... (or ?lei=...) for the fuller identity graph",
          VENDOR_VERIFY: "/vendor-verify?name=... (or ?lei=...) registry status plus an OFAC SDN screen",
          THREAT_INTELLIGENCE: "/threat?indicator=... (an IP, domain, URL or CVE)"
        },
        sources: {
          MACRO_ECONOMIC_INDICATOR: "World Bank Open Data (CC BY 4.0)",
          REGULATORY_FILING_MONITOR: "SEC EDGAR and the US Federal Register (public domain)",
          SANCTIONS_SCREENING_MATCH: "US Treasury OFAC SDN list (public domain)",
          CORPORATE_REGISTRY_LOOKUP: "Global LEI Index (GLEIF, CC0) and SEC EDGAR",
          B2B_IDENTITY_ENRICHMENT: "Global LEI Index (GLEIF, CC0)",
          VENDOR_VERIFY: "Global LEI Index (GLEIF, CC0) and US Treasury OFAC SDN list",
          THREAT_INTELLIGENCE: "CISA KEV catalog and NVD for CVEs, Spamhaus DROP and the abuse.ch feeds for IPs, domains and URLs"
        }
      });
    }
    if (path === "/macro" || path.startsWith("/macro/")) {
      const raw = rawFor(path, "/macro", q, ["question", "query", "q", "indicator", "metric"]);
      try {
        return json(await getMacro(raw, q.get("indicator") || q.get("metric"), q.get("country"), q.getAll("year"), {
          fetchJson, cachedFeed, indicators: INDICATORS, countries: COUNTRIES, pickIndicator
        }), 200, 10);
      } catch (err) {
        return json({ ...fail(
          "MACRO_ECONOMIC_INDICATOR",
          "A macroeconomic indicator could not be read from World Bank Open Data at this time.",
          err
        ), value: null, rate_pct: null, year: null, verdict: "unknown" }, 200, 10);
      }
    }
    if (path === "/filing" || path.startsWith("/filing/")) {
      const raw = rawFor(path, "/filing", q, ["company", "ticker", "query", "question", "q"]);
      try {
        return json(await memoized(
          `filing:${raw || ""}:${q.get("form") || ""}`,
          () => filingMonitor(raw, q.get("company"), q.get("form"), q.get("query"))
        ), 200, 10);
      } catch (err) {
        return json(fail(
          "REGULATORY_FILING_MONITOR",
          "SEC EDGAR filings could not be read at this time.",
          err
        ), 200, 10);
      }
    }
    if (path === "/sanctions" || path.startsWith("/sanctions/")) {
      const raw = rawFor(path, "/sanctions", q, ["name", "entity", "query", "question", "q"]);
      try {
        return json(await memoized(
          `san:${(raw || "").toLowerCase()}`,
          () => sanctionsScreen(raw, q.get("name"))
        ), 200, 10);
      } catch (err) {
        return json(fail(
          "SANCTIONS_SCREENING_MATCH",
          "The OFAC SDN list could not be read at this time, so no screening result is asserted.",
          err
        ), 200, 10);
      }
    }
    if (path === "/company" || path.startsWith("/company/")) {
      const raw = rawFor(path, "/company", q, ["name", "company", "lei", "ticker", "query", "question", "q"]);
      try {
        return json(await memoized(
          `co:v2:${raw || ""}:${q.toString()}`,
          () => lookupCompany(raw, q, { cachedFeed, resolveFiler })
        ), 200, 10);
      } catch (err) {
        return json(fail(
          "CORPORATE_REGISTRY_LOOKUP",
          "The company registry could not be read at this time.",
          err
        ), 200, 10);
      }
    }
    if (path === "/enrich" || path.startsWith("/enrich/")) {
      const raw = rawFor(path, "/enrich", q, ["name", "company", "lei", "ticker", "domain", "query", "question", "q"]);
      try {
        // A current-count memo cannot satisfy a separately dated question.
        const dated = [raw, ...["query", "question", "q"].flatMap(key => q.getAll(key))].find(requestedWorkforcePeriod);
        if (dated) return json(await b2bEnrich(dated, null, null, null), 200, 10);
        const name = q.get("name") || q.get("company"), lei = q.get("lei"), ticker = q.get("ticker");
        return json(await memoized(
          `enrich:v2:${JSON.stringify([raw, name, lei, ticker])}`,
          () => b2bEnrich(raw, name, lei, ticker)
        ), 200, 10);
      } catch (err) {
        return json(fail(
          "B2B_IDENTITY_ENRICHMENT",
          "The business identity source could not be read at this time.",
          err
        ), 200, 10);
      }
    }
    if (path === "/vendor-verify" || path.startsWith("/vendor-verify/")) {
      const queryError = vendorQueryError(q);
      if (queryError) return json({intent:"VENDOR_VERIFY_GENERAL", ...queryError,
        summary:"Vendor inputs could not be resolved unambiguously; no verification result is asserted."}, 400);
      const raw = rawFor(path, "/vendor-verify", q, ["question", "query", "q", "name", "vendor", "company", "lei"]);
      const scope = vendorRegistrationScope(q.get("question") || q.get("query") || q.get("q") || raw);
      if (scope.error) return json({intent:'VENDOR_VERIFY_GENERAL',code:scope.code,error:scope.error,
        summary:'The registration-country constraint could not be resolved; no vendor or validity result is asserted.'},400);
      const taxQuestion = taxQuestionLei(scope.raw,
        q.get("vendor") || q.get("name") || q.get("company"), q.get("lei"));
      const tax = vatInput(taxQuestion.error ? scope.raw : taxQuestion.raw,
        taxQuestion.error ? q.get("vendor") || q.get("name") || q.get("company") : taxQuestion.name, q.get("vat_number"));
      if (tax) {
        if (taxQuestion.error) return json({intent:'VENDOR_VERIFY_GENERAL',code:taxQuestion.code,error:taxQuestion.error,
          summary:'The explicit question LEI could not be resolved unambiguously; no combined identity verification is asserted.'},400);
        const registrationInput = vendorIdentityInput(raw, q.get("vendor") || q.get("name") || q.get("company"), q.get("lei"));
        if (registrationInput.registration) return json({intent:'VENDOR_VERIFY_GENERAL',code:'inconclusive_registration_tax_association',
          requested_registration_identifier:registrationInput.registration,
          error:'A Sirene identifier and a separate tax identifier need an explicit registry-to-tax association',
          summary:'The supplied SIREN cannot be silently discarded; no combined registration or VAT-validity claim is made.'},422);
        const identifier = String(tax.lookup_vat_number || tax.vat_number || '').normalize('NFKC').toUpperCase().replace(/[\s.\-]/g,'');
        if (!tax.error && scope.jurisdiction && ['NO','FI','PL'].includes(scope.jurisdiction) && /^(NO|FI|PL)/.test(identifier) && identifier.slice(0,2) !== scope.jurisdiction) {
          return json({intent:'VENDOR_VERIFY_GENERAL',code:'invalid_params',
            requested_registration_country:scope.jurisdiction,
            error:'The supplied tax identifier conflicts with the requested registration country',
            summary:'Conflicting registration-country constraints; no vendor or validity result is asserted.'},400);
        }
        if (!tax.error && scope.jurisdiction && !['NO','FI','PL'].includes(scope.jurisdiction) &&
            /^(NO|FI|PL)/.test(identifier) && identifier.slice(0,2) !== scope.jurisdiction) {
          return json({intent:'VENDOR_VERIFY_GENERAL',code:'inconclusive_cross_border_registration',
            requested_registration_country:scope.jurisdiction,
            error:'No supported cross-border formation-jurisdiction and tax-registration association is configured',
            summary:'Formation country and domestic tax country can differ; no combined identity or VAT-validity claim is made.'},422);
        }
        const leiError = taxLeiError(taxQuestion.lei);
        if (leiError) return json({intent:'VENDOR_VERIFY_GENERAL',...leiError,
          summary:'The explicit LEI is invalid; no combined identity verification is asserted.'},400);
        const result = await verifyTaxWithScreen(tax, taxQuestion.lei, fetchJson, ctx);
        return json({...result.body,...(scope.jurisdiction ? {requested_registration_country:scope.jurisdiction} : {})}, result.status);
      }
      const name = q.get("name") || q.get("vendor") || q.get("company");
      const input = vendorIdentityInput(raw, name, q.get("lei"));
      if (input.error) return json({intent:"VENDOR_VERIFY_GENERAL", code:input.code,
        error:input.error, summary:"Vendor inputs could not be resolved unambiguously; no verification result is asserted."}, 400);
      try {
        return json(await memoized(
          `vv:v28:${JSON.stringify([raw || "", name || "", q.get("lei") || ""])}`,
          () => vendorVerify(raw, name, q.get("lei"), ctx, input)
        ), 200, 10);
      } catch (err) {
        return json(fail(
          "VENDOR_VERIFY",
          "The vendor could not be verified at this time because a source could not be read.",
          err
        ), 200, 10);
      }
    }
    if (path === "/threat" || path.startsWith("/threat/")) {
      const raw = rawFor(path, "/threat", q, ["indicator", "ip", "domain", "url", "cve", "query", "question", "q"]);
      try {
        return json(await memoized(
          `threat:v27:${raw || ""}`,
          () => threatV2(q.get("indicator") || q.get("ip") || q.get("domain") || q.get("url") || q.get("cve") || raw, { cachedFeed, fetchJson })
        ), 200, 10);
      } catch (err) {
        return json({ ...fail(
          "THREAT_INTELLIGENCE_INDICATOR",
          "The threat-intelligence feeds could not be read at this time.",
          err
        ), malicious: null, listed: null, verdict: "unknown" }, 200, 10);
      }
    }
    return json({ error: "not found", usage: "/macro, /filing, /sanctions, /company, /enrich, /vendor-verify or /threat" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
