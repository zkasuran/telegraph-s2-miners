// United States macro series from FRED (public CSV, no key): federal funds rate and target range, Treasury yields, federal debt, CPI, unemployment.
import { cached, fmtNum, UA } from "./util.mjs";

const SERIES = [
  { key: "target", re: /target range|federal funds target|fomc target/i, ids: ["DFEDTARL", "DFEDTARU"], label: "FOMC federal funds target range", fmt: "range" },
  { key: "effr", re: /effective federal funds|\beffr\b|fed(?:eral)? funds (?:effective )?rate|policy rate|overnight rate/i, ids: ["DFF"], label: "effective federal funds rate", fmt: "pct", agg: "mean" },
  { key: "dgs10", re: /10[- ]year (?:us |u\.s\. )?(?:treasury )?(?:yield|rate|note|constant maturity)/i, ids: ["DGS10"], label: "10-year Treasury constant maturity yield", fmt: "pct", agg: "mean" },
  { key: "dgs2", re: /2[- ]year (?:us |u\.s\. )?(?:treasury )?(?:yield|rate|note|constant maturity)/i, ids: ["DGS2"], label: "2-year Treasury constant maturity yield", fmt: "pct", agg: "mean" },
  { key: "debt", re: /total public debt|public debt outstanding|national debt|federal debt|debt to the penny|fiscal service/i, ids: ["GFDEBTN"], label: "total public debt outstanding", fmt: "debt", agg: "last", quarterly: true },
  { key: "cpi", re: /\bcpi\b|consumer price index/i, ids: ["CPIAUCSL"], label: "US CPI inflation (all urban consumers, year over year)", fmt: "yoy", agg: "last" },
  { key: "unrate", re: /unemployment rate/i, ids: ["UNRATE"], label: "US unemployment rate", fmt: "pct", agg: "last" },
];

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export function matchSeries(text) { return SERIES.find((s) => s.re.test(text)) || null; }
export function usContext(text) { return /\b(fomc|federal reserve|fed funds|federal funds|treasury|fiscal service|effr|u\.?s\.?(?:a)?\b|united states|american)\b/i.test(text); }

function range(text) {
  let m = new RegExp(`\\b(${MONTHS.join("|")})\\s+(?:\\d{1,2},?\\s+)?(20\\d{2})`, "i").exec(text);
  if (m) { const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1, y = Number(m[2]); const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); const p = (n) => String(n).padStart(2, "0"); return { from: `${y}-${p(mo)}-01`, to: `${y}-${p(mo)}-${p(last)}`, label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${y}` }; }
  m = /\bQ([1-4])\s*(20\d{2})\b/i.exec(text);
  if (m) { const q = Number(m[1]), y = Number(m[2]); const sm = (q - 1) * 3 + 1; const em = sm + 2; const last = new Date(Date.UTC(y, em, 0)).getUTCDate(); const p = (n) => String(n).padStart(2, "0"); return { from: `${y}-${p(sm)}-01`, to: `${y}-${p(em)}-${p(last)}`, label: `Q${q} ${y}`, quarter: true }; }
  m = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  if (m) return { from: m[1], to: m[1], label: m[1], day: true };
  m = /\b(20\d{2})\b/.exec(text);
  if (m) return { from: `${m[1]}-01-01`, to: `${m[1]}-12-31`, label: m[1], year: true };
  return null;
}

async function csv(id, from, to) {
  const q = from ? `&cosd=${from}&coed=${to}` : "";
  const text = await cached(`fred:${id}:${from}:${to}`, 30 * 60e3, async () => {
    const res = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}${q}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw Object.assign(new Error(`http ${res.status}`), { status: res.status });
    return res.text();
  });
  return text.trim().split("\n").slice(1).map((l) => l.split(",")).map(([d, v]) => ({ d, v: Number(v) })).filter((r) => isFinite(r.v));
}

const money = (millions) => { const v = millions * 1e6; return v >= 1e12 ? `$${fmtNum(v / 1e12, 3)} trillion` : `$${fmtNum(v / 1e9, 2)} billion`; };

export async function fredAnswer(text) {
  const all = SERIES.filter((x) => x.re.test(text));
  if (!all.length) return null;
  const parts = [];
  for (const s of all.slice(0, 3)) { const a = await one(text, s); if (a) parts.push(a); }
  if (!parts.length) return null;
  return { answer: parts.map((p) => p.answer).join(" "), value: parts[0].value, series: parts.map((p) => p.series).join(", ") };
}

async function one(text, s) {
  const r = range(text);
  const latest = !r;
  if (s.key === "target") {
    const [lo, up] = await Promise.all(s.ids.map((id) => csv(id, r?.from ? `${r.to.slice(0, 4)}-01-01` : null, r?.to || null)));
    const at = (rows) => (r ? rows.filter((x) => x.d <= r.to).pop() : rows[rows.length - 1]);
    const l = at(lo), u = at(up);
    if (!l || !u) return null;
    return { answer: `The FOMC target range for the federal funds rate ${r ? `at the end of ${r.label}` : "currently"} is ${fmtNum(l.v, 2)}% to ${fmtNum(u.v, 2)}% (observation ${u.d}).`, value: u.v, series: "DFEDTARL/DFEDTARU" };
  }
  const rows = await csv(s.ids[0], r?.from || null, r?.to || null);
  if (!rows.length) return null;
  if (s.fmt === "debt") {
    const pick = r ? rows.filter((x) => x.d >= r.from && x.d <= r.to).pop() || rows.filter((x) => x.d <= r.to).pop() : rows[rows.length - 1];
    if (!pick) return null;
    return { answer: `${s.label[0].toUpperCase()}${s.label.slice(1)} of the US federal government was ${money(pick.v)} for the quarter starting ${pick.d}${r?.label ? ` (${r.label})` : ""}, per FRED series GFDEBTN (US Treasury, Bureau of the Fiscal Service).`, value: pick.v * 1e6, series: "GFDEBTN" };
  }
  if (s.fmt === "yoy") {
    const all = await csv("CPIAUCSL", null, null);
    const idx = r ? all.map((x, i) => [x, i]).filter(([x]) => x.d <= r.to).pop()?.[1] : all.length - 1;
    if (idx == null || idx < 12) return null;
    const yoy = (all[idx].v / all[idx - 12].v - 1) * 100;
    return { answer: `US CPI inflation (all urban consumers, year over year) was ${fmtNum(yoy, 1)}% in ${all[idx].d.slice(0, 7)}, per FRED series CPIAUCSL.`, value: yoy, series: "CPIAUCSL" };
  }
  const inRange = r ? rows.filter((x) => x.d >= r.from && x.d <= r.to) : rows.slice(-1);
  const useRows = inRange.length ? inRange : rows.slice(-1);
  const mean = useRows.reduce((a, b) => a + b.v, 0) / useRows.length;
  const last = useRows[useRows.length - 1];
  if (r && !r.day && useRows.length > 1 && s.agg === "mean") {
    const lo = Math.min(...useRows.map((x) => x.v)), hi = Math.max(...useRows.map((x) => x.v));
    return { answer: `The ${s.label} averaged ${fmtNum(mean, 2)}% in ${r.label} (low ${fmtNum(lo, 2)}%, high ${fmtNum(hi, 2)}%, last ${fmtNum(last.v, 2)}% on ${last.d}), per FRED series ${s.ids[0]}.`, value: mean, series: s.ids[0] };
  }
  return { answer: `The ${s.label} was ${fmtNum(last.v, 2)}% ${r ? `on ${last.d}` : `on ${last.d} (latest)`}, per FRED series ${s.ids[0]}.`, value: last.v, series: s.ids[0] };
}
