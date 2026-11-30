// Original parser of public NOAA NDBC standard meteorological reports.
// Schema/units/UTC/MM: https://www.ndbc.noaa.gov/measdes.shtml
// NWS public-domain terms: https://www.weather.gov/disclaimer
import {fetchPublic, observedTime, convertReading, INTENT} from "./sensor.mjs";

import {validUnitSpelling} from "./unit-symbols.mjs";

const METRICS = [
  {metric: "air temperature", field: "ATMP", unit: "°C", headerUnit: "degC", re: /\b(?:air temperature|atmp)\b/i},
  {metric: "sea temperature", field: "WTMP", unit: "°C", headerUnit: "degC", re: /\b(?:sea(?: surface)? temperature|water temperature|wtmp|sst)\b/i},
  {metric: "pressure", field: "PRES", unit: "hPa", headerUnit: "hPa", re: /\b(?:pressure(?: at sea level)?|sea level pressure|pres)\b/i},
  {metric: "wind speed", field: "WSPD", unit: "m/s", headerUnit: "m/s", re: /\b(?:wind speed|wspd)\b/i},
  {metric: "wind gust", field: "GST", unit: "m/s", headerUnit: "m/s", re: /\b(?:wind gust|gust speed|gst)\b/i},
  {metric: "wave height", field: "WVHT", unit: "m", headerUnit: "m", re: /\b(?:(?:significant )?wave height|wvht)\b/i},
  {metric: "dew point", field: "DEWP", unit: "°C", headerUnit: "degC", re: /\b(?:dew point(?: temperature)?|dewp)\b/i},
  {metric: "wind direction", field: "WDIR", unit: "degrees true", headerUnit: "degT", re: /\b(?:wind direction|wdir)\b/i},
  {metric: "dominant wave period", field: "DPD", unit: "s", headerUnit: "sec", re: /\b(?:dominant wave period|dpd)\b/i},
  {metric: "average wave period", field: "APD", unit: "s", headerUnit: "sec", re: /\b(?:average wave period|apd)\b/i},
  {metric: "wave direction", field: "MWD", unit: "degrees true", headerUnit: "degT", re: /\b(?:wave direction|mwd)\b/i}
];

export function ndbcID(text) {
  const value = String(text || "");
  const matches = [...value.matchAll(/\b(?:NOAA\s+)?NDBC\s+(?:(?:station|buoy)\s+)?([a-z0-9]{4,7})\b/gi)];
  const urls = [...value.matchAll(/https:\/\/www\.ndbc\.noaa\.gov\/data\/realtime2\/([a-z0-9]{4,7})\.txt\b/gi)];
  const ids = [...new Set([...matches, ...urls].map(m => m[1].toLowerCase()))];
  return ids.length === 1 ? ids[0] : null;
}

export function buoyMetric(text, canonical = true) {
  const value = String(text || "").trim();
  // PRES is reduced to sea level; a station-pressure request is a different quantity.
  if (/\b(?:station|surface|absolute)\s+pressure\b|\bpressure\s+(?:at|of)\s+(?:the\s+)?(?:station|sensor)\b/i.test(value)) return null;
  const matches = METRICS.filter(spec => spec.re.test(value));
  if (matches.length !== 1) return null;
  const spec = {...matches[0]};
  let rest = value.replace(spec.re, "");
  const units = [];
  const unitRules = [["°F", /\b(?:fahrenheit|degf)\b|°\s*f\b/i],
    ["K", /\b(?:kelvin|K)\b/i], ["°C", /\b(?:celsius|degc)\b|°\s*c\b/i],
    ["hPa", /\b(?:hpa|mbar|millibars?)\b/i], ["kPa", /\bkpa\b/i], ["Pa", /\bpa\b/i],
    ["m/s", /\bm\/s\b/i], ["km/h", /\bkm\/h\b/i], ["knots", /\bknots?\b/i], ["mph", /\bmph\b/i],
    ["m", /\b(?:m|metres?|meters?)\b/i], ["ft", /\b(?:ft|feet)\b/i],
    ["s", /\b(?:s|sec|seconds?)\b/i], ["degrees true", /\b(?:degT|degrees(?:\s+true)?)\b/i]];
  for (const [unit, re] of unitRules) {
    const match = rest.match(re);
    if (match) {
      if (!validUnitSpelling(match[0])) return null;
      units.push(unit); rest = rest.replace(re, "");
    }
  }
  if (units.length > 1 || (canonical && rest.replace(/\b(?:in)\b/gi, "").replace(/[\s()]/g, ""))) return null;
  if (!canonical && /\b(?:fahrenheit|kelvin|knots?|mph|feet|average|mean|median|maximum|minimum|historical|yesterday|forecast|at \d+ meters?)\b/i.test(rest)) return null;
  // Never silently discard an unrecognized explicit unit in the question transport.
  if (!canonical) {
    const clause = value.match(/\bin\s+(.+?)\s+(?:from|for|at)\b/i);
    if (clause && !unitRules.some(([, re]) => {
      const match = clause[1].trim().match(re);
      return match && match[0].length === clause[1].trim().length;
    })) return null;
  }
  spec.outputUnit = units[0] || spec.unit;
  if (spec.outputUnit !== spec.unit && !((spec.unit === "°C" && ["°F", "K"].includes(spec.outputUnit)) ||
    (spec.unit === "hPa" && ["Pa", "kPa"].includes(spec.outputUnit)) ||
    (spec.unit === "m/s" && ["km/h", "knots", "mph"].includes(spec.outputUnit)) ||
    (spec.unit === "m" && spec.outputUnit === "ft"))) return null;
  return spec;
}

export function extractBuoy(text, id, spec, now = Date.now(), maxAge = 7200) {
  const lines = String(text).trim().split(/\r?\n/);
  const fields = lines[0]?.replace(/^#/, "").trim().split(/\s+/);
  const units = lines[1]?.replace(/^#/, "").trim().split(/\s+/);
  const index = fields.indexOf(spec.field);
  if (fields.slice(0, 5).join(" ") !== "YY MM DD hh mm" || new Set(fields).size !== fields.length ||
    index < 5 || units.length !== fields.length || units[index] !== spec.headerUnit) {
    throw new Error("The NDBC source header or metric unit is unsupported.");
  }
  const rows = [];
  for (const line of lines.slice(2)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const cells = line.trim().split(/\s+/);
    if (cells.length !== fields.length || !/^\d{4}$/.test(cells[0]) ||
      cells.slice(1, 5).some(v => !/^\d{2}$/.test(v))) throw new Error("Malformed NDBC record.");
    const time = observedTime(`${cells[0]}-${cells[1]}-${cells[2]}T${cells[3]}:${cells[4]}:00Z`);
    if (time === null) throw new Error("Invalid NDBC observation timestamp.");
    if (cells[index] === "MM") continue;
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(cells[index])) throw new Error("Invalid NDBC measurement.");
    const value = Number(cells[index]);
    if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error("NDBC measurement is outside the numeric contract.");
    rows.push({value, time, raw: cells[index]});
  }
  rows.sort((a, b) => b.time - a.time);
  if (!rows.length) throw new Error(`No nonmissing ${spec.metric} observation is published for NDBC station ${id}.`);
  const newest = rows[0];
  if (rows.some(row => row.time === newest.time && row.value !== newest.value)) throw new Error("Conflicting simultaneous NDBC measurements.");
  if (newest.time > now + 60000) throw new Error("NDBC observation is future-dated.");
  if (now - newest.time > maxAge * 1000) throw new Error(`Latest nonmissing NDBC observation is stale (older than ${maxAge} seconds).`);
  return convertReading({sensor: `NOAA NDBC station ${id}`, metric: spec.metric, value: newest.value,
    raw_value: newest.raw, unit: spec.unit, observed_at: new Date(newest.time).toISOString(),
    age_seconds: Math.max(0, Math.floor((now - newest.time) / 1000)), source_field: spec.field}, spec);
}

export async function verifyBuoy(q, input, id, fetcher) {
  const spec = buoyMetric(input.metric || input.subject, Boolean(input.metric));
  const base = {intent: INTENT, sensor: `NOAA NDBC station ${id}`, model_used: false};
  const failure = (error, reason) => ({...base, ok: false, error, verdict: "Insufficient information",
    summary: `Insufficient information. ${reason}`, as_of: new Date().toISOString()});
  if (!spec) return failure("unsupported_metric", "Specify one supported NDBC measurement and unit; air and sea temperature are distinct quantities.");
  const ageText = q.get("max_age_s");
  const maxAge = ageText === null ? 7200 : Number(ageText);
  if (ageText !== null && (!/^\d+$/.test(ageText) || maxAge < 1 || maxAge > 21600)) {
    return failure("invalid_params", "NDBC max_age_s must be an integer from 1 to 21600 seconds; default 7200 for hourly reports.");
  }
  if (input.supplied) return failure("unsupported_supplied_data", "A Sensor.Community-format array cannot establish an NDBC observation.");
  try {
    const source = await fetchPublic(`ndbc-${id}`, `https://www.ndbc.noaa.gov/data/realtime2/${id}.txt`, fetcher);
    const reading = extractBuoy(source.text, id, spec, Date.now(), maxAge);
    return {...base, ok: true, ...reading, verdict: "Reading reported",
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; latest nonmissing publisher report${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ""}. ${spec.field === "PRES" ? "Pressure is reduced to sea level by the publisher. " : ""}Calibration and operating range are not independently verified. Source: ${source.source_url}`,
      source: "NOAA NDBC standard meteorological observations", source_url: source.source_url,
      retrieved_at: source.retrieved_at, verification: "publisher_reported_not_independently_calibrated",
      max_age_s: maxAge, attribution: "NOAA/NWS/NDBC and station operators. Public domain unless specifically noted; no NOAA endorsement.",
      license_url: "https://www.weather.gov/disclaimer", as_of: new Date().toISOString()};
  } catch (err) { return failure("source_unavailable_or_invalid", String(err.message)); }
}
