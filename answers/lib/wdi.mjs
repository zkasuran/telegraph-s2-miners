// World Development Indicators by series code, country and year, with the archive editions the questions can pin.
import { getJsonHedged } from "./util.mjs";
import { WDI_CATALOG } from "./wdi-catalog.mjs";

export const WDI_CODE = /\b([A-Z]{2}\.[A-Z0-9]{2,6}(?:\.[A-Z0-9]{1,6}){1,4})\b/;

// Phrases that name a series without its code.
export const WDI_NAMES = [
  { code: "CM.MKT.LCAP.CD", re: /(market (capitali[sz]ation|value) of (the )?listed (domestic )?(companies|firms))|(listed[- ](domestic[- ])?(company|companies|firm)[a-z ]*(capitali[sz]ation|market value))|domestic listed[- ]company capitali[sz]ation|year[- ]end (domestic )?listed/i, label: "market capitalization of listed domestic companies (current US$)", fmt: "usd" },
  { code: "CM.MKT.LCAP.GD.ZS", re: /market capitali[sz]ation of listed domestic companies \(% of gdp\)/i, label: "market capitalization of listed domestic companies (% of GDP)", fmt: "pct" },
];

export async function wdiValue(iso3, code, year, { version = null } = {}) {
  if (version) {
    try {
      const d = await getJsonHedged(`https://api.worldbank.org/v2/sources/57/country/${iso3}/series/${code}/version/${version}/data?format=json&per_page=100`, { hedgeMs: 3500, timeout: 10000 });
      const rows = d?.source?.data || [];
      const hit = rows.find((r) => r.variable?.some((v) => v.concept === "Time" && v.id === `YR${year}`));
      const name = rows[0]?.variable?.find((v) => v.concept === "Series")?.value;
      if (hit && hit.value !== null && hit.value !== undefined) return { value: Number(hit.value), year: String(year), name: name || code, edition: `WDI archive ${version}` };
    } catch { /* fall back to the live series */ }
  }
  const base = `https://api.worldbank.org/v2/country/${iso3}/indicator/${code}?format=json`;
  const d = await getJsonHedged(year ? `${base}&date=${year}` : `${base}&mrnev=1`, { hedgeMs: 3000, timeout: 9000 });
  const row = (d[1] || []).find((r) => r.value !== null && r.value !== undefined);
  if (!row) return null;
  return { value: Number(row.value), year: String(row.date), name: row.indicator?.value || code, edition: "WDI current release" };
}

// Find a World Bank series for a free-text description: token overlap with the series titles, weighted by how rare each word is.
const STOP = new Set("what was were the of in for and or a an is are did does do how much many which who whom country year latest annual value rate level total per cent percent percentage share figure number data report reported show showed according world bank wdi development indicators indicator series average official recorded measure measured".split(" "));
const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9% ]+/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w));
let idx = null;
function build() {
  if (idx) return idx;
  const df = new Map();
  const rows = WDI_CATALOG.map(([code, name]) => { const w = new Set(words(name)); for (const t of w) df.set(t, (df.get(t) || 0) + 1); return { code, name, w }; });
  idx = { rows, df, n: rows.length };
  return idx;
}
const SYN = { jobless: "unemployment", joblessness: "unemployment", cpi: "inflation", prices: "inflation", gdp: "gdp", co2: "co2", carbon: "co2", electricity: "electricity", internet: "internet", schooling: "school", enrolment: "enrollment", enrollment: "enrollment", poverty: "poverty", mortality: "mortality", birth: "birth", fertility: "fertility", literacy: "literacy", military: "military", exports: "exports", imports: "imports", remittances: "remittances", tourism: "tourism", forest: "forest", renewable: "renewable", "life": "life" };
export function searchIndicator(question, countryWords = []) {
  const ix = build();
  const cw = new Set(countryWords.map((w) => String(w).toLowerCase()));
  const q = [...new Set(words(question).filter((w) => !cw.has(w)).map((w) => SYN[w] || w))];
  if (!q.length) return null;
  const wantsFemale = /\b(female|women|girls)\b/i.test(question), wantsMale = /\b(male|men|boys)\b/i.test(question);
  let best = null;
  for (const r of ix.rows) {
    let s = 0, hit = 0;
    for (const t of q) if (r.w.has(t)) { s += Math.log(1 + ix.n / (ix.df.get(t) || 1)); hit++; }
    if (!hit) continue;
    s /= Math.sqrt(r.w.size + 2);
    const n = r.name.toLowerCase();
    if (!wantsFemale && /female/.test(n)) s *= 0.6;
    if (!wantsMale && /\bmale\b/.test(n) && !/female/.test(n)) s *= 0.6;
    if (/modeled ilo estimate|national estimate/.test(n) && !/national|modeled/.test(question.toLowerCase())) s *= 0.97;
    if (!best || s > best.s) best = { s, hit, code: r.code, name: r.name };
  }
  return best && best.hit >= Math.min(2, q.length) && best.s > 0.9 ? best : null;
}
