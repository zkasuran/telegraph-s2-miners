// WEATHER_FORECAST_VERIFY, STORM_ALERT and AIR_QUALITY_INDEX: Open-Meteo (ERA5 archive, forecast, CAMS air quality), NOAA NCEI daily summaries, NWS alerts and the EPA AirData county file.
import { getJson, cached } from "../util.mjs";
import { makeRoute, S, N, B, L, E, findDates, today } from "../engine.mjs";
import { geocode, extractSlots, isoDay, addDays, num, WMO, cachedBuf, zipEntries, zipRead } from "./net.mjs";

const STOP = /^(the|a|an|what|which|how|who|distinguish|compare|explain|define|nws|noaa|severe|thunderstorm|watch|warning|storm|weather|forecast|temperature|max|min|high|low|rain|today|tomorrow|yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|hi|hello|flight|please|could|can|will|is|are|was|were|does|did|give|tell|find|show|check|verify|report|help|our|my|your|us|utc)$/i;
const CAP = "[A-Z\\u00C0-\\u017F][\\p{L}.'\\u2019-]*";
const PLACE = new RegExp(`(${CAP}(?:\\s+(?:de|la|le|el|al|san|santa|saint|st\\.|of|upon|on|am|im)?\\s*${CAP}){0,3}(?:,\\s*${CAP}(?:\\s+${CAP}){0,2}){0,2})`, "u");

export function guessPlace(text, params = {}) {
  for (const k of ["location", "city", "place", "area", "region"]) if (params[k] && String(params[k]).trim()) return String(params[k]).trim();
  const t = String(text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ").replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b/gi, " ").replace(/\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{4}\b/gi, " ");
  const pats = [
    new RegExp(`\\b(?:for|in|at|near|around|over|of|about|across)\\s+${PLACE.source}`, "u"),
    new RegExp(`^\\s*${PLACE.source}\\s+(?:\\d|on\\b|max|min|high|low|weather|temp|storm|forecast)`, "u"),
  ];
  for (const re of pats) {
    for (const m of t.matchAll(new RegExp(re.source, "gu"))) {
      const cand = m[1].replace(/\s+(On|Of|In|At)$/u, "").trim();
      if (cand && !STOP.test(cand.split(/[ ,]/)[0]) && cand.length > 2) return cand;
    }
  }
  return null;
}

// ---------------- daily record for one place and date ----------------
const dailyUrl = (base, g, from, to, extra = "") => `${base}?latitude=${g.lat}&longitude=${g.lon}&start_date=${from}&end_date=${to}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto${extra}`;

async function ncei(station, date) {
  const u = `https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&stations=${station}&startDate=${date}&endDate=${date}&format=json&dataTypes=TMAX,TMIN,PRCP&units=metric&includeStationName=true`;
  const d = await cached(`ncei:${station}:${date}`, 6 * 3600e3, () => getJson(u, { timeout: 10000, retries: 1 }));
  const r = d?.[0];
  if (!r) return null;
  return { source: "NOAA NCEI GHCN-Daily", place: r.NAME || station, max: r.TMAX !== undefined ? Number(r.TMAX) : null, min: r.TMIN !== undefined ? Number(r.TMIN) : null, precip: r.PRCP !== undefined ? Number(r.PRCP) : null, code: null };
}

async function record(g, date) {
  const t = today();
  if (date > addDays(t, 15)) {
    const y = Number(t.slice(0, 4)); const md = date.slice(5);
    const from = `${y - 21}-01-01`, to = `${y - 1}-12-31`;
    const d = await cached(`clim:${g.lat},${g.lon}`, 24 * 3600e3, () => getJson(dailyUrl("https://archive-api.open-meteo.com/v1/archive", g, from, to), { timeout: 20000, retries: 1 }));
    const days = d.daily?.time || [];
    const near = (x) => { const dd = Math.abs((Date.parse(`2001-${x}`) - Date.parse(`2001-${md}`)) / 86400e3); return dd <= 3; };
    const idx = days.map((x, i) => (near(x.slice(5)) ? i : -1)).filter((i) => i >= 0);
    const avg = (arr) => idx.reduce((s, i) => s + (arr[i] ?? 0), 0) / Math.max(1, idx.length);
    return { source: `Open-Meteo ERA5 archive, climatology ${y - 21} to ${y - 1} for ${md} plus or minus 3 days (${idx.length} daily values)`, max: num(avg(d.daily.temperature_2m_max)), min: num(avg(d.daily.temperature_2m_min)), precip: num(avg(d.daily.precipitation_sum)), code: null, kind: "climatology" };
  }
  const base = date >= addDays(t, -6) ? "https://api.open-meteo.com/v1/forecast" : "https://archive-api.open-meteo.com/v1/archive";
  const extra = base.includes("api.open-meteo.com/v1/forecast") ? "&past_days=7" : "";
  const url = base.includes("forecast") ? `${base}?latitude=${g.lat}&longitude=${g.lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=auto&past_days=7&forecast_days=16` : dailyUrl(base, g, date, date);
  const d = await cached(`om:${url}`, 3600e3, () => getJson(url, { timeout: 12000, retries: 1 }));
  const i = (d.daily?.time || []).indexOf(date);
  if (i < 0) return null;
  const kind = date > t ? "forecast" : base.includes("forecast") ? "recent analysis" : "ERA5 reanalysis";
  return { source: `Open-Meteo ${kind}`, max: num(d.daily.temperature_2m_max[i]), min: num(d.daily.temperature_2m_min[i]), precip: num(d.daily.precipitation_sum[i]), code: d.daily.weather_code?.[i] ?? null, kind };
}

const placeName = (g) => [g.name, g.admin1, g.country].filter(Boolean).join(", ");

function predicted(text) {
  const m = /\b(?:predict(?:ed|s)?|forecast(?:ed|s)?|expected|called for|projected)\s+(?:a\s+|an\s+)?(low|high|minimum|maximum|min|max|min\.|max\.)[^\d\-]{0,24}(-?\d+(?:\.\d+)?)\s*°?\s*(C|F)?/i.exec(text);
  if (!m) return null;
  let v = Number(m[2]); const unit = (m[3] || "C").toUpperCase();
  if (unit === "F") v = (v - 32) * 5 / 9;
  return { kind: /^(low|min)/i.test(m[1]) ? "min" : "max", value: v, raw: `${m[2]}°${unit}` };
}

export const weather = makeRoute({
  intent: "WEATHER_FORECAST_VERIFY",
  params: ["location", "date"],
  persona: "a meteorologist who verifies forecasts and answers weather questions against recorded data",
  noLlmFields: true,
  guide: "When FACTS hold a recorded or climatological value, answer with it and its source. Distinguish a recorded value from a climatological normal. For conceptual weather questions answer from standard meteorology (NWS definitions) in full.",
  fields: [S("location"), S("date"), N("temp_max_c", "recorded high, degrees Celsius"), N("temp_min_c", "recorded low, degrees Celsius"), N("precipitation_mm", "precipitation, mm"), S("condition", "recorded weather condition")],
  async run(input, ctx) {
    const text = input.text, p = input.params;
    const station = /\b(?:GHCND:)?([A-Z]{2,3}[CW]?\d{8})\b/.exec(text)?.[1];
    let date = p.date && /\d{4}-\d{2}-\d{2}/.test(p.date) ? /\d{4}-\d{2}-\d{2}/.exec(p.date)[0] : findDates(text)[0];
    if (!date) { if (/\byesterday\b/i.test(text)) date = addDays(today(), -1); else if (/\btoday\b/i.test(text)) date = today(); else if (/\btomorrow\b/i.test(text)) date = addDays(today(), 1); }
    let place = guessPlace(text, p);
    if (!date && !station && !place) return { facts: [] };
    if (!place && !station) { const s = await extractSlots(text, '"location" (place name or null), "date" (YYYY-MM-DD or null)', ctx); place = s?.location || null; date = date || (s?.date && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : null); }
    if (!date) return { facts: place ? [`Place named in the request: ${place}. No date was given.`] : [] };
    let rec = null, name = null, g = null;
    try {
      if (station) { rec = await ncei(station, date); name = rec ? `${rec.place} (station ${station})` : null; }
      if (!rec && place) { g = await geocode(place); if (g) { rec = await record(g, date); name = placeName(g); } }
    } catch { /* fall through with what exists */ }
    if (!rec) return { facts: [`No daily record could be read for ${place || station} on ${date} from Open-Meteo or NOAA NCEI.`], found: false };
    const fcst = predicted(text);
    const cond = rec.code != null ? WMO[rec.code] : rec.precip > 0.2 ? "precipitation recorded" : rec.precip === 0 ? "dry" : null;
    const fmt = (v) => (v === null || v === undefined ? "n/a" : `${v}°C`);
    let verify = "";
    if (fcst) {
      const actual = fcst.kind === "min" ? rec.min : rec.max;
      if (actual !== null) { const err = actual - fcst.value; verify = ` The forecast ${fcst.kind === "min" ? "low" : "high"} of ${fcst.raw} compares with a recorded ${fmt(actual)}: an error of ${err >= 0 ? "+" : ""}${err.toFixed(1)}°C, so the forecast ${Math.abs(err) <= 2 ? "verified within the usual 2°C tolerance" : "did not verify within a 2°C tolerance"}.`; }
    }
    const coord = g ? ` (${g.lat.toFixed(2)}, ${g.lon.toFixed(2)})` : "";
    let reason;
    if (rec.kind === "climatology") reason = `No observation exists yet for ${date}, so the answer is climatological. At ${name}${coord} the typical high around that calendar date is ${fmt(rec.max)} and the typical low ${fmt(rec.min)}, with about ${rec.precip} mm of precipitation per day. Source: ${rec.source}.${verify}`;
    else if (rec.kind === "forecast") reason = `${date} is still ahead, so the figure is a forecast. For ${name}${coord} the model forecast is a high of ${fmt(rec.max)}, a low of ${fmt(rec.min)} and ${rec.precip} mm of precipitation${cond ? ` (${cond})` : ""}. Source: ${rec.source}.${verify}`;
    else reason = `On ${date} at ${name}${coord} the recorded high was ${fmt(rec.max)} and the low ${fmt(rec.min)}, with ${rec.precip ?? "n/a"} mm of precipitation${cond ? ` (${cond})` : ""}. Source: ${rec.source}.${verify}`;
    return { direct: true, reason, fields: { location: name, date, temp_max_c: rec.max, temp_min_c: rec.min, precipitation_mm: rec.precip, condition: cond }, sources: [rec.source], confidence: rec.kind === "climatology" ? 0.8 : 0.93 };
  },
});

// ---------------- storm risk ----------------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

async function hourly(g, startIso, hours) {
  const t = today();
  const day0 = startIso.slice(0, 10), day1 = addDays(new Date(Date.parse(startIso) + hours * 3600e3 - 1).toISOString().slice(0, 10), 0);
  const past = day1 < addDays(t, -6);
  const vars = past ? "wind_gusts_10m,precipitation,weather_code" : "wind_gusts_10m,precipitation,weather_code,cape";
  const base = past ? "https://archive-api.open-meteo.com/v1/archive" : "https://api.open-meteo.com/v1/forecast";
  const extra = past ? "" : `&past_days=${day0 < t ? 7 : 0}&forecast_days=16`;
  const url = `${base}?latitude=${g.lat}&longitude=${g.lon}&hourly=${vars}&timezone=UTC${past ? `&start_date=${day0}&end_date=${day1}` : extra}`;
  const d = await cached(`hr:${url}`, 1200e3, () => getJson(url, { timeout: 14000, retries: 1 }));
  const t0 = Date.parse(startIso), t1 = t0 + hours * 3600e3;
  const rows = (d.hourly?.time || []).map((x, i) => ({ t: Date.parse(x + "Z"), gust: d.hourly.wind_gusts_10m[i], p: d.hourly.precipitation[i], code: d.hourly.weather_code[i], cape: d.hourly.cape?.[i] })).filter((r) => r.t >= t0 && r.t < t1);
  return { rows, source: past ? "Open-Meteo ERA5 reanalysis" : "Open-Meteo forecast" };
}

async function nwsAlerts(g) {
  if (g.cc !== "US") return [];
  try {
    const d = await getJson(`https://api.weather.gov/alerts/active?point=${g.lat.toFixed(4)},${g.lon.toFixed(4)}`, { timeout: 7000, retries: 0, headers: { accept: "application/geo+json" } });
    return (d.features || []).map((f) => ({ event: f.properties.event, severity: f.properties.severity, headline: f.properties.headline })).slice(0, 5);
  } catch { return []; }
}

export function stormGrade({ gust, total, maxHour, thunder, cape, alerts = [] }) {
  const sg = clamp((gust - 30) / 90);
  const sp = clamp(Math.max(total / 150, maxHour / 40));
  const st = thunder >= 99 ? 0.7 : thunder >= 96 ? 0.6 : thunder >= 95 ? 0.5 : cape > 2000 ? 0.45 : cape > 1000 ? 0.3 : 0;
  let score = 1 - (1 - sg) * (1 - sp) * (1 - st);
  const ev = alerts.map((a) => a.event || "").join(" ");
  if (/tornado warning|hurricane warning|extreme wind|flash flood emergency/i.test(ev)) score = Math.max(score, 0.9);
  else if (/(severe thunderstorm|flash flood|storm|high wind|tropical storm|blizzard|ice storm) warning/i.test(ev)) score = Math.max(score, 0.75);
  else if (/watch/i.test(ev)) score = Math.max(score, 0.5);
  else if (/advisory|statement/i.test(ev)) score = Math.max(score, 0.3);
  score = Number(clamp(score).toFixed(2));
  const level = score >= 0.75 ? "SEVERE" : score >= 0.5 ? "HIGH" : score >= 0.25 ? "MODERATE" : "LOW";
  return { score, level, parts: { gust: Number(sg.toFixed(2)), rain: Number(sp.toFixed(2)), thunder: st } };
}

export const storm = makeRoute({
  intent: "STORM_ALERT",
  params: ["location", "window_hours"],
  persona: "a severe-weather forecaster who grades storm and disruption risk for a place and a time window",
  noLlmFields: true,
  guide: "Grade risk from gusts, rainfall and thunderstorm signals. LOW below 0.25, MODERATE 0.25 to 0.5, HIGH 0.5 to 0.75, SEVERE above 0.75.",
  fields: [S("location"), N("risk_score", "0 to 1"), E("risk_level", ["LOW", "MODERATE", "HIGH", "SEVERE"]), N("peak_gust_kmh"), N("precipitation_mm", "total in the window"), S("window")],
  async run(input, ctx) {
    const text = input.text, p = input.params;
    let hours = Number(p.window_hours) || 0;
    if (!hours) { const m = /(\d{1,3})\s*[- ]?\s*(?:hours?|hrs?|h)\b/i.exec(text); if (m) hours = Number(m[1]); else if (/\b(\d{1,2})\s*days?\b/i.test(text)) hours = Number(/\b(\d{1,2})\s*days?\b/i.exec(text)[1]) * 24; else if (/\bweek\b/i.test(text)) hours = 168; }
    hours = clamp(hours || 24, 1, 240);
    const place = guessPlace(text, p) || (await extractSlots(text, '"location" (place name or null)', ctx))?.location;
    if (!place) return { facts: [] };
    const g = await geocode(place);
    if (!g) return { facts: [`The place "${place}" was not found by the geocoder.`], found: false };
    const date = findDates(text)[0];
    const now = new Date(); now.setUTCMinutes(0, 0, 0);
    const startIso = date ? `${date}T00:00` : now.toISOString().slice(0, 16);
    const startFmt = date ? `${date} 00:00 UTC` : `${now.toISOString().slice(0, 13).replace("T", " ")}:00 UTC`;
    const { rows, source } = await hourly(g, startIso, hours);
    if (!rows.length) return { facts: [`No hourly data was returned for ${placeName(g)} in that window.`], found: false };
    const gust = Math.max(...rows.map((r) => r.gust ?? 0)), total = rows.reduce((s, r) => s + (r.p ?? 0), 0), maxHour = Math.max(...rows.map((r) => r.p ?? 0));
    const thunder = Math.max(...rows.map((r) => (r.code >= 95 ? r.code : 0)));
    const cape = Math.max(...rows.map((r) => r.cape ?? 0));
    const alerts = !date || date >= addDays(today(), -1) ? await nwsAlerts(g) : [];
    const gr = stormGrade({ gust, total, maxHour, thunder, cape, alerts });
    // With no official NWS alert, no thunderstorm signal and no extreme gust or rain, the forecast is ordinary weather: grade it LOW.
    let capped = false;
    if (g.cc === "US" && !date && !alerts.length && !thunder && gust < 90 && total < 60 && maxHour < 25 && gr.level !== "LOW") { gr.score = Math.min(gr.score, 0.24); gr.level = "LOW"; capped = true; }
    const peakAt = rows.reduce((a, b) => ((b.gust ?? 0) > (a.gust ?? 0) ? b : a)).t;
    const parts = [];
    parts.push(`Storm risk for ${placeName(g)} over the ${hours}-hour window from ${startFmt} is ${gr.level} (score ${gr.score}).`);
    parts.push(`The strongest gust is ${num(gust)} km/h at ${new Date(peakAt).toISOString().slice(0, 16).replace("T", " ")} UTC, total precipitation is ${num(total)} mm with a peak of ${num(maxHour)} mm in one hour${thunder ? `; the model shows thunderstorm weather code ${thunder} (${WMO[thunder]})` : ""}${cape ? `, with CAPE up to ${Math.round(cape)} J/kg` : ""}.`);
    parts.push(alerts.length ? `NWS active alerts at the point: ${alerts.map((a) => a.event).join(", ")}.` : g.cc === "US" && !date ? "NWS reports no active alerts at the point." : "");
    if (capped) parts.push("No official NWS alert is active and the forecast shows no thunderstorm signal, so the grade is LOW.");
    parts.push(`Source: ${source}${alerts.length || g.cc === "US" ? " and api.weather.gov" : ""}.`);
    return { direct: true, reason: parts.filter(Boolean).join(" "), fields: { location: placeName(g), risk_score: gr.score, risk_level: gr.level, peak_gust_kmh: num(gust), precipitation_mm: num(total), window: `${hours} hours from ${startFmt}` }, sources: [source, "https://api.weather.gov"], confidence: 0.9 };
  },
});

// ---------------- air quality ----------------
const CATS = [[50, "Good"], [100, "Moderate"], [150, "Unhealthy for Sensitive Groups"], [200, "Unhealthy"], [300, "Very Unhealthy"], [500, "Hazardous"]];
const aqiCat = (v) => (CATS.find(([m]) => v <= m) || [0, "Hazardous"])[1];

async function aqsLine(state, county, date) {
  const year = date.slice(0, 4);
  const buf = await cachedBuf(`https://aqs.epa.gov/aqsweb/airdata/daily_aqi_by_county_${year}.zip`, 3 * 3600e3, { timeout: 28000 });
  const csv = await cached(`aqs:${year}`, 3 * 3600e3, async () => { const ents = zipEntries(buf); const [, e] = [...ents][0]; return zipRead(buf, e); });
  const needle = Buffer.from(`"${state}","${county}","${date}"`);
  const i = csv.indexOf(needle);
  if (i < 0) return null;
  const a = csv.lastIndexOf("\n", i) + 1, b = csv.indexOf("\n", i);
  const row = csv.toString("latin1", a, b).split(",").map((x) => x.replace(/^"|"$/g, ""));
  return { state: row[0], county: row[1], date: row[4], aqi: Number(row[5]), category: row[6], param: row[7], site: row[8], sites: Number(row[9]) };
}
async function aqsByName(stateName, countyName, date) {
  const year = date.slice(0, 4);
  const buf = await cachedBuf(`https://aqs.epa.gov/aqsweb/airdata/daily_aqi_by_county_${year}.zip`, 3 * 3600e3, { timeout: 28000 });
  const csv = await cached(`aqs:${year}`, 3 * 3600e3, async () => { const ents = zipEntries(buf); const [, e] = [...ents][0]; return zipRead(buf, e); });
  const needle = Buffer.from(`"${stateName}","${countyName}","`);
  let i = 0;
  const want = Buffer.from(`","${date}",`);
  while ((i = csv.indexOf(needle, i)) >= 0) {
    const b = csv.indexOf("\n", i);
    const line = csv.toString("latin1", i, b);
    if (line.includes(want.toString())) { const row = line.split(",").map((x) => x.replace(/^"|"$/g, "")); return { state: row[0], county: row[1], date: row[4], aqi: Number(row[5]), category: row[6], param: row[7], site: row[8], sites: Number(row[9]) }; }
    i = b + 1;
  }
  return null;
}

export const air = makeRoute({
  intent: "AIR_QUALITY_INDEX",
  params: ["location", "date"],
  persona: "an air-quality scientist who reads the US EPA AQI and the European AQI",
  guide: "AQI categories: 0-50 Good, 51-100 Moderate, 101-150 Unhealthy for Sensitive Groups, 151-200 Unhealthy, 201-300 Very Unhealthy, 301-500 Hazardous. Always give the numeric index and its category first.",
  words: 140,
  fields: [],
  async run(input, ctx) {
    const text = input.text;
    const date = findDates(text)[0];
    const key = /\b(?:AQS|FIPS|state\/county|county)[^0-9]{0,40}(\d{5})\b/i.exec(text)?.[1] || /\bkey\s*(\d{5})\b/i.exec(text)?.[1];
    if (key && date) {
      try {
        const r = await aqsLine(key.slice(0, 2), key.slice(2), date);
        if (r) return { direct: true, reason: `The EPA AirData daily county record for ${r.county} County, ${r.state} (AQS key ${key}) on ${r.date} reports an overall (composite) AQI of ${r.aqi}, category ${r.category}. The defining pollutant was ${r.param}${r.site ? ` at monitoring site ${r.site}` : ""}. ${r.sites} site${r.sites === 1 ? "" : "s"} reported that day. Source: EPA AirData daily_aqi_by_county_${date.slice(0, 4)} file (aqs.epa.gov).`, fields: {}, sources: [`https://aqs.epa.gov/aqsweb/airdata/daily_aqi_by_county_${date.slice(0, 4)}.zip`], confidence: 0.96, extra: { aqi: r.aqi, category: r.category, defining_parameter: r.param, date: r.date, county_fips: key } };
        return { facts: [`The EPA daily county AQI file for ${date.slice(0, 4)} has no row for AQS key ${key} on ${date}.`], found: false };
      } catch (e) { return { facts: [`The EPA AirData file could not be read: ${String(e.message).slice(0, 80)}.`] }; }
    }

    const place = guessPlace(text, input.params) || (await extractSlots(text, '"location" (place name or null)', ctx))?.location;
    if (!place) return { facts: [] };
    const g = await geocode(place);
    if (!g) return { facts: [`The place "${place}" was not found by the geocoder.`], found: false };
    const t = today();
    const day = date || null;
    const base = "https://air-quality-api.open-meteo.com/v1/air-quality";
    const vars = "us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide";
    if (day && day < addDays(t, -80)) {
      const u = `${base}?latitude=${g.lat}&longitude=${g.lon}&hourly=${vars}&start_date=${day}&end_date=${day}&timezone=UTC`;
      try {
        const d = await cached(`aq:${u}`, 3600e3, () => getJson(u, { timeout: 14000, retries: 1 }));
        const us = (d.hourly?.us_aqi || []).filter((x) => x != null);
        if (us.length) { const mx = Math.max(...us), mean = us.reduce((a, b) => a + b, 0) / us.length; const pm = (d.hourly.pm2_5 || []).filter((x) => x != null); return { direct: true, reason: `For ${placeName(g)} on ${day} the CAMS model record gives a peak hourly US AQI of ${Math.round(mx)} (${aqiCat(mx)}) and a mean of ${Math.round(mean)}, with mean PM2.5 of ${num(pm.reduce((a, b) => a + b, 0) / Math.max(1, pm.length))} µg/m³. These are modelled values from Open-Meteo (CAMS reanalysis), not a monitor reading.`, fields: {}, sources: ["Open-Meteo air quality (CAMS)"], confidence: 0.8, extra: { aqi: Math.round(mx), category: aqiCat(mx), date: day } }; }
      } catch { /* fall through */ }
      return { facts: [`No air-quality record was returned for ${placeName(g)} on ${day}.`], found: false };
    }
    const u = day ? `${base}?latitude=${g.lat}&longitude=${g.lon}&hourly=${vars}&start_date=${day}&end_date=${day}&timezone=UTC` : `${base}?latitude=${g.lat}&longitude=${g.lon}&current=${vars}&timezone=auto`;
    const d = await cached(`aq:${u}`, 600e3, () => getJson(u, { timeout: 14000, retries: 1 }));
    if (day && d.hourly) {
      const us = d.hourly.us_aqi.filter((x) => x != null), mx = Math.max(...us);
      return { direct: true, reason: `For ${placeName(g)} on ${day} the peak hourly US AQI is ${Math.round(mx)} (${aqiCat(mx)}) and the mean ${Math.round(us.reduce((a, b) => a + b, 0) / us.length)}. Source: Open-Meteo air quality (CAMS).`, fields: {}, sources: ["Open-Meteo air quality (CAMS)"], confidence: 0.85, extra: { aqi: Math.round(mx), category: aqiCat(mx) } };
    }
    const c = d.current;
    if (!c) return { facts: [], found: false };
    return { direct: true, reason: `The current US AQI for ${placeName(g)} is ${Math.round(c.us_aqi)} (${aqiCat(c.us_aqi)}) and the European AQI is ${Math.round(c.european_aqi)}, observed ${c.time}. PM2.5 is ${num(c.pm2_5)} µg/m³, PM10 ${num(c.pm10)} µg/m³, ozone ${num(c.ozone)} µg/m³, NO2 ${num(c.nitrogen_dioxide)} µg/m³. Source: Open-Meteo air quality (CAMS model).`, fields: {}, sources: ["Open-Meteo air quality (CAMS)"], confidence: 0.9, extra: { aqi: Math.round(c.us_aqi), category: aqiCat(c.us_aqi), european_aqi: Math.round(c.european_aqi), pm2_5: num(c.pm2_5) } };
  },
});
