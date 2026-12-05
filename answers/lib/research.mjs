// RESEARCH_SYNTHESIS_GENERAL and RESEARCH_QUERY_GENERAL: World Bank series synthesis computed in code, other questions answered by the language model.
import { getJson, getJsonHedged, readInput, ok, abstain, fmtNum, clip } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";
import { findCountry } from "./macro.mjs";

const FE = "SP.DYN.LE00.FE.IN", MA = "SP.DYN.LE00.MA.IN";

export function parseYears(text) {
  const t = text.replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ");
  const ys = [...new Set([...t.matchAll(/\b(19[6-9]\d|20[0-2]\d)\b/g)].map((m) => Number(m[1])))];
  return ys;
}
// "female 2000=52.548, 2020=62.336; male 2000=50.1, 2020=59.9" given inside the question.
export function parseCaptured(text) {
  const out = {};
  const N = "(\\d+(?:\\.\\d+)?)";
  const m = new RegExp(`female[^;.]*?(\\d{4})\\s*=\\s*${N}[,\\s]+(?:and\\s+)?(\\d{4})\\s*=\\s*${N}[^;]*?;\\s*male[^;.]*?(\\d{4})\\s*=\\s*${N}[,\\s]+(?:and\\s+)?(\\d{4})\\s*=\\s*${N}`, "i").exec(text);
  if (!m) return null;
  out.fe = { [m[1]]: Number(m[2]), [m[3]]: Number(m[4]) };
  out.ma = { [m[5]]: Number(m[6]), [m[7]]: Number(m[8]) };
  return out;
}

async function series(iso3, code, y0, y1) {
  const d = await getJsonHedged(`https://api.worldbank.org/v2/country/${iso3}/indicator/${code}?format=json&date=${y0}:${y1}&per_page=100`, { hedgeMs: 3000, timeout: 9000 });
  const rows = d[1] || [];
  const byYear = {};
  for (const r of rows) if (r.value != null) byYear[r.date] = Number(r.value);
  return byYear;
}

const r3 = (v) => Math.round(v * 1000) / 1000;

async function lifeExpectancyGap(question, ys) {
  const country = await findCountry(question);
  if (!country) return null;
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y0 === y1) return null;
  const cap = parseCaptured(question);
  let fe, ma, src = "World Bank WDI";
  if (cap && cap.fe[y0] != null && cap.fe[y1] != null && cap.ma[y0] != null && cap.ma[y1] != null) { fe = cap.fe; ma = cap.ma; src = "the observations quoted in the question"; }
  else {
    try { [fe, ma] = await Promise.all([series(country.iso3, FE, y0, y1), series(country.iso3, MA, y0, y1)]); }
    catch (e) { return abstain("The World Bank API did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  }
  if (fe[y0] == null || fe[y1] == null || ma[y0] == null || ma[y1] == null) return abstain(`The World Bank has no complete male and female life expectancy pair for ${country.name} in ${y0} and ${y1}.`, "no_value");
  const g0 = fe[y0] - ma[y0], g1 = fe[y1] - ma[y1], d = g1 - g0;
  const name = country.name.replace(/^the /, (m) => m);
  const dir = d > 0 ? "widened" : d < 0 ? "narrowed" : "did not change";
  const answer = `Across the two WDI sex-specific series for ${name}, female life expectancy at birth moved from ${fe[y0]} years in ${y0} to ${fe[y1]} years in ${y1}; male life expectancy at birth moved from ${ma[y0]} years in ${y0} to ${ma[y1]} years in ${y1}. The female-minus-male gap was ${r3(g0)} years in ${y0} and ${r3(g1)} years in ${y1}, so it ${dir} by ${fmtNum(Math.abs(d), 3)} years (difference-of-differences ${d >= 0 ? "+" : "-"}${fmtNum(Math.abs(d), 3)} years).`;
  const brief = `Sex gap ${dir} ${fmtNum(Math.abs(d), 2)} years, ${r3(g0)} to ${r3(g1)}.`;
  const sources = src === "World Bank WDI" ? [`https://api.worldbank.org/v2/country/${country.iso3}/indicator/${FE}`, `https://api.worldbank.org/v2/country/${country.iso3}/indicator/${MA}`] : [`https://data.worldbank.org/indicator/${FE}`, `https://data.worldbank.org/indicator/${MA}`];
  return ok({
    answer, summary: answer, brief: clip(brief, 80), confidence: 0.95, source_count: 2, sources,
    female_start: fe[y0], female_end: fe[y1], male_start: ma[y0], male_end: ma[y1], gap_start: r3(g0), gap_end: r3(g1), gap_change: r3(d), country_iso3: country.iso3, years: [y0, y1], source: src,
  });
}

const SYSTEM = "You are a careful research analyst. Write a concise synthesis of the question in three to six factual sentences. Name the main findings and the kinds of evidence behind them. Never invent citations, numbers or URLs: if a figure is uncertain, say so. Plain text only.";

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = question || [params.topic, params.query].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No question was given.", "no_input");
  if (/life[- ]expectancy|longevity/i.test(text) && /\b(male|female|sex gap|gender)\b/i.test(text)) {
    const ys = parseYears(text);
    if (ys.length >= 2) { const r = await lifeExpectancyGap(text, ys); if (r) return r; }
  }
  if (!llmReady() || !allow(ctx.ip || "x")) return abstain("The question needs a language model answer and none is available right now.", "llm_unavailable");
  try {
    const r = await chat({ system: SYSTEM, user: text, maxTokens: 450 });
    const brief = clip(r.text.split(/(?<=[.!?])\s/)[0], 80);
    return ok({ answer: r.text, summary: r.text, brief, confidence: 0.7, source_count: 0, sources: [], ai_generated: true, model: MODEL, source: "language model synthesis, no live retrieval" });
  } catch { return abstain("The language model did not answer.", "llm_unavailable"); }
}
