// Original NOAA CO-OPS parser. Federal data, attributed; see LICENSES.md.
import {fetchPublic, observedTime, INTENT} from "./sensor.mjs";
import {validUnitSpelling} from "./unit-symbols.mjs";
const SPECS = [
  {metric: "water level", product: "water_level", field: "v", unit: "m", names: ["water level", "water height", "tide height"], flags: 4},
  {metric: "air temperature", product: "air_temperature", field: "v", unit: "°C", names: ["air temperature"], flags: 3},
  {metric: "water temperature", product: "water_temperature", field: "v", unit: "°C", names: ["water temperature", "sea temperature"], flags: 3},
  {metric: "barometric pressure", product: "air_pressure", field: "v", unit: "hPa", names: ["barometric pressure", "air pressure", "station pressure", "pressure"], flags: 3},
  // Request english wind units: NOAA's documented native output is knots.
  {metric: "wind speed", product: "wind", field: "s", unit: "knots", names: ["wind speed"], flags: 2},
  {metric: "wind gust", product: "wind", field: "g", unit: "knots", names: ["wind gust", "wind gust speed"], flags: 2},
  {metric: "wind direction", product: "wind", field: "d", unit: "degrees", names: ["wind direction"], flags: 2},
];
const DATUMS = ["MHHW", "MHW", "MTL", "MSL", "MLW", "MLLW", "NAVD", "STND", "IGLD"];
const UNITS = [["°C", "Celsius|°C"], ["°F", "Fahrenheit|°F"], ["K", "Kelvin|K"],
  ["hPa", "hPa|mbar|millibars?"], ["kPa", "kPa"], ["Pa", "Pa"],
  ["m", "m|meters?|metres?"], ["ft", "ft|feet"], ["knots", "knots?|kt"],
  ["m/s", "m/s"], ["km/h", "km/h|kph"], ["mph", "mph"], ["degrees", "degrees"]];

export function coopsID(text) {
  const value = String(text || "");
  const ids = [...value.matchAll(/\b(?:NOAA\s+)?(?:CO[ -]?OPS|tidesandcurrents)\s+(?:(?:station|sensor)\s+)?(\d{7})\b/gi)].map(m => m[1]);
  // Reconstruct allowlisted URLs, never fetch a user-supplied URL verbatim.
  for (const m of value.matchAll(/https:\/\/api\.tidesandcurrents\.noaa\.gov\/(?:api\/prod\/datagetter\?[^\s]*?\bstation=|mdapi\/prod\/webapi\/stations\/)(\d{7})\b/gi)) ids.push(m[1]);
  const unique = [...new Set(ids)];
  return unique.length > 1 ? {conflict: true} : unique.length ? {id: unique[0], source: "coops"} : null;
}

export function coopsMetric(text, ordinary = false) {
  let value = String(text || "").trim().replace(/_/g, " ");
  if (/\b(?:forecast|prediction|predicted|average|mean|median|maximum|minimum|yesterday|historical|daily|sea level pressure|pressure at sea level)\b/i.test(value)) return null;
  const datumHits = [...value.matchAll(new RegExp(`\\b(${DATUMS.join("|")})\\b`, "gi"))];
  if (datumHits.length > 1) return null;
  const datum = datumHits[0]?.[1].toUpperCase() || null;
  if (datum) value = value.replace(new RegExp(`\\b${datum}\\b`, "i"), "").replace(/\b(?:datum|relative to|above)\b/gi, "");
  let outputUnit = null;
  for (const [unit, pattern] of UNITS) {
    const re = new RegExp(`(?:^|\\s)(?:in\\s+)?(${pattern})(?=$|[\\s.,;])`, "gi");
    const hits = [...value.matchAll(re)];
    if (hits.length > 1 || (hits.length && outputUnit) || hits.some(hit => !validUnitSpelling(hit[1]))) return null;
    if (hits.length) { outputUnit = unit; value = value.replace(re, " "); }
  }
  value = value.trim().replace(/\s+/g, " ").toLowerCase();
  // After recognised units are removed, never overlook a different requested unit.
  if (/\b(?:cm|mm|inch|inches|yards?|fathoms?|percent|psi|k|f|c|degc|degf)\b|\b(?:ft|feet|meters?|metres?|km|m)\s*\/\s*\w+|°\s*[cfk]/i.test(value)) return null;
  let spec;
  if (!ordinary) spec = SPECS.find(s => s.names.includes(value));
  else {
    const hits = [];
    for (const s of SPECS) for (const name of s.names) {
      for (const m of value.matchAll(new RegExp(`\\b${name}\\b`, "g"))) hits.push({s, at: m.index, end: m.index + m[0].length});
    }
    const selected = [];
    for (const hit of hits.sort((a,b) => (b.end-b.at) - (a.end-a.at))) {
      if (!selected.some(other => hit.at < other.end && hit.end > other.at)) selected.push(hit);
    }
    if (new Set(selected.map(h => h.s.field + h.s.product)).size !== 1) return null;
    spec = selected[0]?.s;
  }
  if (!spec || (spec.product === "water_level" ? !datum : datum)) return null;
  outputUnit ||= spec.unit;
  const allowed = {"°C": ["°C", "°F", "K"], hPa: ["hPa", "Pa", "kPa"], m: ["m", "ft"], knots: ["knots", "m/s", "km/h", "mph"], degrees: ["degrees"]};
  if (!allowed[spec.unit].includes(outputUnit)) return null;
  return {...spec, outputUnit, datum};
}

export function coopsURL(id, spec) {
  const params = new URLSearchParams({product: spec.product, station: id, date: "latest",
    units: spec.product === "wind" ? "english" : "metric", time_zone: "gmt", format: "json", application: "TelewireSensor"});
  if (spec.datum) params.set("datum", spec.datum);
  return `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${params}`;
}

export function coopsConvert(value, unit, output) {
  if (unit === output) return value;
  let converted;
  if (unit === "°C" && output === "°F") converted = value * 9 / 5 + 32;
  else if (unit === "°C" && output === "K") converted = value + 273.15;
  else if (unit === "hPa" && output === "Pa") converted = value * 100;
  else if (unit === "hPa" && output === "kPa") converted = value / 10;
  else if (unit === "m" && output === "ft") converted = value / 0.3048;
  else if (unit === "knots" && output === "m/s") converted = value * 1852 / 3600;
  else if (unit === "knots" && output === "km/h") converted = value * 1.852;
  else if (unit === "knots" && output === "mph") converted = value * 1852 / 1609.344;
  else throw new Error("Unsupported conversion; datum changes are not unit conversions.");
  return Number(converted.toFixed(6));
}

export function extractCOOPS(document, id, spec, now = Date.now(), maxAge = 1800) {
  if (document?.error) throw new Error(`NOAA CO-OPS: ${String(document.error.message || "publisher error")}`);
  if (document?.metadata?.id !== id || !Array.isArray(document.data) || !document.data.length) throw new Error("The NOAA record does not establish this station and observation series.");
  const rows = document.data.map(row => {
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(row.t || "")) throw new Error("Invalid NOAA timestamp.");
    const time = observedTime(row.t.replace(" ", "T") + ":00Z");
    if (time === null) throw new Error("Invalid NOAA calendar date.");
    return {row, time};
  }).sort((a,b) => b.time - a.time);
  const {row, time} = rows[0];
  if (time > now + 60000 || now - time > maxAge * 1000) throw new Error("The latest NOAA observation is future-dated or stale.");
  const numeric = raw => {
    if (typeof raw !== "string" || !/^[+-]?\d+(?:\.\d+)?$/.test(raw)) throw new Error("The latest NOAA measurement is missing or nonnumeric.");
    const value = Number(raw);
    if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error("The measurement exceeds the canonical numeric format.");
    return value;
  };
  const value = numeric(row[spec.field]);
  for (const same of rows.filter(r => r.time === time)) {
    if (numeric(same.row[spec.field]) !== value) throw new Error("Simultaneous NOAA observations conflict.");
    const flags = typeof same.row.f === "string" ? same.row.f.split(",") : [];
    const outlierCount = spec.product === "water_level" ? flags.shift() : null;
    if ((outlierCount !== null && !/^\d+$/.test(outlierCount)) || flags.length !== spec.flags - (outlierCount !== null ? 1 : 0) || !flags.every(f => f === "0")) throw new Error("The latest NOAA observation has nonzero or unknown publisher tolerance flags.");
    if (spec.product === "water_level" && !["p", "v"].includes(same.row.q)) throw new Error("The water-level quality designation is unsupported.");
  }
  if (spec.field === "d" && (value < 0 || value > 360)) throw new Error("The wind direction is outside its documented angular domain.");
  if (spec.product === "wind" && spec.field !== "d" && value < 0) throw new Error("The wind magnitude is negative.");
  const reading = {sensor: `NOAA CO-OPS station ${id}`, station_name: document.metadata.name || null,
    metric: spec.metric, value: coopsConvert(value, spec.unit, spec.outputUnit), unit: spec.outputUnit,
    raw_value: row[spec.field], source_field: spec.field, source_product: spec.product,
    observed_at: new Date(time).toISOString(), age_seconds: Math.max(0, Math.floor((now-time)/1000)),
    quality_flags: row.f, quality_control: "publisher_tolerance_flags_zero", datum: spec.datum};
  if (spec.outputUnit !== spec.unit) Object.assign(reading, {source_value: value, source_unit: spec.unit, conversion: "arithmetic_unit_conversion"});
  if (spec.product === "water_level") Object.assign(reading, {quality: row.q, preliminary: row.q === "p", outlier_sample_count: Number(row.f.split(",")[0]), standard_deviation_m: row.s === "" ? null : numeric(row.s)});
  return reading;
}

export async function verifyCOOPS(q, input, identity, fetcher) {
  const failure = reason => ({intent: INTENT, sensor: `NOAA CO-OPS station ${identity.id}`, ok: false,
    error: "source_unavailable_or_invalid", verdict: "Insufficient information", model_used: false,
    summary: `Insufficient information. ${reason}`, as_of: new Date().toISOString()});
  const spec = coopsMetric(input.metric || input.subject, !input.metric);
  if (!spec) return failure("Select one observed CO-OPS quantity and supported unit. Water level requires an explicit datum such as MLLW; pressure is station barometric pressure, not a sea-level reduction.");
  if (input.supplied) return failure("Request-only readings cannot establish a CO-OPS publisher observation.");
  const age = q.get("max_age_s");
  if (age !== null && (!/^\d+$/.test(age) || Number(age) < 1 || Number(age) > 21600)) return failure("max_age_s must be an integer from 1 to 21600 seconds.");
  const maxAge = age === null ? 1800 : Number(age);
  const url = coopsURL(identity.id, spec);
  try {
    const source = await fetchPublic(`coops-${identity.id}-${spec.product}-${spec.datum || "none"}`, url, fetcher);
    const reading = extractCOOPS(JSON.parse(source.text), identity.id, spec, Date.now(), maxAge);
    return {intent: INTENT, ok: true, model_used: false, ...reading, verdict: "Reading reported",
      source: "NOAA Center for Operational Oceanographic Products and Services", source_url: url,
      retrieved_at: source.retrieved_at, max_age_s: maxAge, verification: "publisher_reported_not_independently_calibrated",
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}${spec.datum ? ` relative to ${spec.datum}` : ""}, observed ${reading.observed_at}; NOAA publisher report, quality flags ${reading.quality_flags}${reading.preliminary ? "; preliminary, subject to verification" : ""}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ""}. Calibration is not independently verified. Source: ${url}`,
      attribution: "NOAA/NOS/CO-OPS federal data. No NOAA endorsement. Preserve datum and preliminary quality designations.",
      license_url: "https://www.weather.gov/disclaimer", as_of: new Date().toISOString()};
  } catch (error) { return failure(String(error.message)); }
}
