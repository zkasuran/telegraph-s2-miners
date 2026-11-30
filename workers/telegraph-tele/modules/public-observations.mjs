// Original parsers of public NWS quantitative values and USGS WaterML JSON.
// Terms and schema evidence: out/raw/{nws-terms,doi-terms,usgs-iv-docs,nws-api-docs}.body.
import {fetchPublic, observedTime, convertReading, INTENT} from "./sensor.mjs";

import {validUnitSpelling} from "./unit-symbols.mjs";

const NWS = [
  {metric: "temperature", field: "temperature", unit: "°C", code: "wmoUnit:degC", names: ["temperature", "air temperature"]},
  {metric: "wind chill", field: "windChill", unit: "°C", code: "wmoUnit:degC", names: ["wind chill", "wind chill index", "windchill"]},
  {metric: "heat index", field: "heatIndex", unit: "°C", code: "wmoUnit:degC", names: ["heat index", "heatindex"]},
  {metric: "precipitation last hour", field: "precipitationLastHour", unit: "mm", code: "wmoUnit:mm", names: ["precipitation last hour", "precipitationlasthour"], interval: 3600},
  {metric: "humidity", field: "relativeHumidity", unit: "%", code: "wmoUnit:percent", names: ["humidity", "relative humidity", "relativehumidity"]},
  {metric: "barometric pressure", field: "barometricPressure", unit: "Pa", code: "wmoUnit:Pa", names: ["pressure", "barometric pressure", "station pressure", "barometricpressure"]},
  {metric: "sea level pressure", field: "seaLevelPressure", unit: "Pa", code: "wmoUnit:Pa", names: ["sea level pressure", "pressure at sea level", "sealevelpressure"]},
  {metric: "wind speed", field: "windSpeed", unit: "km/h", code: "wmoUnit:km_h-1", names: ["wind speed", "windspeed"]},
  {metric: "wind direction", field: "windDirection", unit: "degrees", code: "wmoUnit:degree_(angle)", names: ["wind direction", "winddirection"]},
  {metric: "wind gust", field: "windGust", unit: "km/h", code: "wmoUnit:km_h-1", names: ["wind gust", "windgust"]},
  {metric: "dew point", field: "dewpoint", unit: "°C", code: "wmoUnit:degC", names: ["dew point", "dew point temperature", "dewpoint"]},
  {metric: "visibility", field: "visibility", unit: "m", code: "wmoUnit:m", names: ["visibility"]},
];
const USGS = [
  {metric: "water temperature", field: "00010", unit: "°C", code: "deg C", names: ["water temperature", "temperature", "00010"]},
  {metric: "streamflow", field: "00060", unit: "ft³/s", code: "ft3/s", names: ["streamflow", "discharge", "flow", "00060"]},
  {metric: "gage height", field: "00065", unit: "ft", code: "ft", names: ["gage height", "gauge height", "water level", "00065"]},
  {metric: "specific conductance", field: "00095", unit: "µS/cm at 25 °C", code: "uS/cm @25C", names: ["specific conductance", "00095"]},
  {metric: "dissolved oxygen", field: "00300", unit: "mg/L", code: "mg/l", names: ["dissolved oxygen", "00300"]},
  {metric: "pH", field: "00400", unit: "standard units", code: "std units", names: ["ph", "00400"]},
  {metric: "turbidity", field: "63680", unit: "FNU", code: "FNU", names: ["turbidity", "63680"]},
];

// Deterministic SI/international conversions, not substitutions of measurement scope.
const UNIT_PATTERN = /\b(?:Fahrenheit|Celsius|Kelvin|K|hPa|kPa|Pa|knots|mph|feet|ft|millimeters|millimetres|mm|inches|meters|metres|m3\/s|m\/s|km\/h|kilometers|kilometres|km|statute miles|miles|mi|percent|degrees)\b|m³\/s|°[CF]\b|\bm\b|%/gi;
const UNIT_NAMES = {fahrenheit: "°F", celsius: "°C", kelvin: "K", k: "K", "°f": "°F", "°c": "°C", hpa: "hPa", kpa: "kPa", pa: "Pa",
  knots: "knots", mph: "mph", "m/s": "m/s", "km/h": "km/h", feet: "ft", ft: "ft", meters: "m", metres: "m", m: "m", "m3/s": "m³/s", "m³/s": "m³/s",
  kilometers: "km", kilometres: "km", km: "km", "statute miles": "mi", miles: "mi", mi: "mi",
  millimeters: "mm", millimetres: "mm", mm: "mm", inches: "in", percent: "%", "%": "%", degrees: "degrees"};

export function publicID(text) {
  const value = String(text || "");
  const ids = [];
  for (const match of value.matchAll(/\b(?:NOAA\s+)?(?:NWS|National Weather Service)\s+(?:station\s+)?([a-z0-9]{4,7})\b/gi)) {
    ids.push({source: "nws", id: match[1].toUpperCase()});
  }
  for (const match of value.matchAll(/https:\/\/api\.weather\.gov\/stations\/([a-z0-9]{4,7})(?:\/observations(?:\/latest)?)?(?=$|[\s?.])/gi)) {
    ids.push({source: "nws", id: match[1].toUpperCase()});
  }
  for (const match of value.matchAll(/\bUSGS\s+(?:(?:site|station|gage|gauge)\s+)?(\d{8,15})\b/gi)) {
    ids.push({source: "usgs", id: match[1]});
  }
  const unique = [...new Map(ids.map(id => [`${id.source}:${id.id}`, id])).values()];
  return unique.length > 1 ? {conflict: true} : unique[0] || null;
}

export function publicMetric(text, source) {
  let value = String(text || "").trim();
  let method = null;
  if (source === "usgs") {
    const match = value.match(/\s+method\s+([1-9]\d{0,8})$/i);
    if (match) { method = match[1]; value = value.slice(0, match.index); }
  }
  let outputUnit;
  const match = value.match(/\s+(?:in\s+)?(Fahrenheit|Celsius|Kelvin|K|°F|°C|hPa|kPa|Pa|knots|mph|m\/s|km\/h|feet|ft|millimeters|millimetres|mm|inches|meters|metres|m|m3\/s|m³\/s|kilometers|kilometres|km|statute miles|miles|mi|percent|%|degrees)$/i);
  if (match) {
    if (!validUnitSpelling(match[1]) || (match[1].toLowerCase() === "ft" && match[1] !== "ft")) return null;
    const key = match[1].toLowerCase();
    outputUnit = UNIT_NAMES[key];
    value = value.slice(0, match.index);
  }
  const specs = source === "nws" ? NWS : USGS;
  const spec = specs.find(spec => spec.names.includes(value.toLowerCase().trim()));
  if (!spec) return null;
  outputUnit ||= spec.unit;
  if (outputUnit !== spec.unit && !((spec.unit === "°C" && ["°F", "K"].includes(outputUnit)) ||
    (spec.unit === "Pa" && ["hPa", "kPa"].includes(outputUnit)) ||
    (spec.unit === "km/h" && ["m/s", "knots", "mph"].includes(outputUnit)) ||
    (spec.field === "visibility" && ["km", "mi"].includes(outputUnit)) ||
    (spec.field === "precipitationLastHour" && ["m", "in"].includes(outputUnit)) ||
    (spec.unit === "m" && outputUnit === "ft") ||
    (spec.unit === "ft" && outputUnit === "m") || (spec.unit === "ft³/s" && outputUnit === "m³/s"))) return null;
  return {...spec, outputUnit, method};
}

export function inferredPublicMetric(text, source) {
  const value = String(text || "");
  // The registered Read <quantity> from <source> transport must validate the
  // complete quantity just like canonical input. Alias-only inference otherwise
  // discards unrecognized suffix units (e.g. radians) and returns native degrees.
  // Existing native-unit normalization runs before this parser.
  const reading = value.match(/^\s*Read\s+(.+?)\s+from\s+.+?\s*[.]?\s*$/i);
  // Read one current quantity, never silently reinterpret an aggregation, history or other unit.
  if (/\b(?:average|mean|median|minimum|maximum|yesterday|historical|forecast|difference|daily)\b|\bat\s+\d+\s*(?:m\b|meters?\b)/i.test(value)) return null;
  const specs = source === "nws" ? NWS : USGS;
  const hits = [];
  for (const spec of specs) for (const name of spec.names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const match of value.matchAll(new RegExp(`\\b${escaped}\\b`, "gi"))) {
      hits.push({spec, start: match.index, end: match.index + match[0].length});
    }
  }
  // Longer aliases own their span: "dew point temperature" is not two metrics.
  const selected = [];
  for (const hit of hits.sort((a, b) => (b.end - b.start) - (a.end - a.start))) {
    if (!selected.some(other => hit.start < other.end && hit.end > other.start)) selected.push(hit);
  }
  const fields = [...new Set(selected.map(hit => hit.spec.field))];
  if (fields.length !== 1) return null;
  const spec = selected[0].spec;
  const units = value.match(UNIT_PATTERN) || [];
  if (units.length > 1 || units.some(unit => !validUnitSpelling(unit) || (unit.toLowerCase() === "ft" && unit !== "ft"))) return null;
  const methods = [...value.matchAll(/\bmethod\s+([1-9]\d{0,8})\b/gi)].map(m => m[1]);
  if (methods.length > 1 || (/\bmethod\b/i.test(value) && methods.length !== 1) || (methods.length && source !== "usgs")) return null;
  // An explicit unit clause must be recognized, rather than silently ignored.
  const clause = value.match(/\bin\s+(.+?)\s+(?:from|for|at)\b/i);
  if (clause && !Object.hasOwn(UNIT_NAMES, clause[1].replace(/\s+method\s+[1-9]\d{0,8}$/i, "").trim().toLowerCase())) return null;
  // Validate the complete named quantity only after all original whole-request
  // guards. History/multiple quantities or conflicting units after the station
  // must not disappear when the Read transport is recognized.
  if (reading && !publicMetric(reading[1], source)) return null;
  return publicMetric(`${spec.metric}${units.length ? ` ${units[0]}` : ""}${methods.length ? ` method ${methods[0]}` : ""}`, source);
}

function validAge(time, now, maxAge) {
  if (time === null) throw new Error("The publisher observation timestamp is invalid.");
  if (time > now + 60000) throw new Error("The publisher observation is future-dated.");
  if (now - time > maxAge * 1000) throw new Error(`The publisher observation is stale (older than ${maxAge} seconds).`);
}

export function extractNWS(document, id, spec, now = Date.now(), maxAge = 7200) {
  const p = document?.properties;
  if (document?.type !== "Feature" || p?.stationId !== id || p.station !== `https://api.weather.gov/stations/${id}`) {
    throw new Error("The NWS record does not establish the requested station identity.");
  }
  const time = observedTime(p.timestamp);
  validAge(time, now, maxAge);
  const q = p[spec.field];
  if (!q || q.unitCode !== spec.code) throw new Error("The NWS measurement unit is missing or unsupported.");
  if (typeof q.value !== "number" || !Number.isFinite(q.value) || Math.abs(q.value) > 1e12) {
    throw new Error(`NWS has no numeric ${spec.metric} value in this observation; missing is not zero.`);
  }
  if (!["V", "C", "S"].includes(q.qualityControl)) throw new Error("The NWS measurement does not have a supported nonrejected quality-control flag.");
  if (spec.interval && q.value < 0) throw new Error("The publisher precipitation accumulation is negative.");
  return convertReading({sensor: `NWS station ${id}`, metric: spec.metric, value: q.value,
    raw_value: q.value, unit: spec.unit, source_unit_code: q.unitCode, source_field: spec.field,
    observed_at: new Date(time).toISOString(), observation_id: p["@id"] || null,
    quality_control: q.qualityControl, station_name: p.stationName || null,
    age_seconds: Math.max(0, Math.floor((now - time) / 1000)),
    ...(spec.interval ? {
      quantity_kind: "publisher_reported_precipitation_accumulation",
      accumulation_period_seconds: spec.interval,
      timestamp_semantics: "publisher observation timestamp; preceding-hour accumulation, not an instantaneous rate",
      definition_url: "https://api.weather.gov/openapi.json"
    } : {}),
    ...(spec.field === "windChill" ? {
      quantity_kind: "publisher_calculated_wind_chill_index",
      definition_url: "https://www.weather.gov/safety/cold-wind-chill-chart"
    } : {}),
    ...(spec.field === "heatIndex" ? {
      quantity_kind: "publisher_calculated_heat_index",
      definition_url: "https://www.weather.gov/safety/heat-index"
    } : {})}, spec);
}

export function extractNWSAccumulation(document, id, spec, now = Date.now(), maxAge = 7200) {
  if (document?.type !== "FeatureCollection" || !Array.isArray(document.features) || !spec.interval) {
    throw new Error("The NWS accumulation response is not an observation collection.");
  }
  // Subhourly station observations commonly omit hourly accumulation. Select the
  // newest report containing the quantity, never sum, interpolate or use missing
  // as zero. Validate that newest numeric report before considering its value:
  // rejected QC, wrong units, future/stale times cannot reveal an older value.
  const reports = document.features.filter(d => {
    const p = d?.properties;
    if (d?.type !== "Feature" || p?.stationId !== id || p.station !== `https://api.weather.gov/stations/${id}` || observedTime(p.timestamp) === null) {
      throw new Error("The NWS collection record identity or timestamp is invalid.");
    }
    const q = p[spec.field];
    if (!q || q.value === null) return false;
    if (typeof q.value !== "number" || !Number.isFinite(q.value)) {
      throw new Error("The NWS collection quantity is nonnumeric.");
    }
    return true;
  }).sort((a, b) => observedTime(b.properties.timestamp) - observedTime(a.properties.timestamp));
  if (!reports.length) throw new Error(`NWS has no numeric ${spec.metric} report in the station collection; missing is not zero.`);
  const newest = reports[0], q = newest.properties[spec.field];
  if (reports.some(d => observedTime(d.properties.timestamp) === observedTime(newest.properties.timestamp) &&
    (d.properties[spec.field].value !== q.value || d.properties[spec.field].unitCode !== q.unitCode || d.properties[spec.field].qualityControl !== q.qualityControl))) {
    throw new Error("Simultaneous NWS accumulation reports conflict.");
  }
  const reading = extractNWS(newest, id, spec, now, maxAge);
  return {...reading, observation_selection: "latest_available_publisher_hourly_report",
    accumulation_ending_at: reading.observed_at,
    interval_scope: "preceding hour ending at the publisher observation time; not necessarily the hour ending now"};
}

export function extractUSGS(document, id, spec, now = Date.now(), maxAge = 7200) {
  const series = document?.value?.timeSeries;
  if (!Array.isArray(series)) throw new Error("The USGS response is not WaterML timeSeries JSON.");
  const candidates = [];
  for (const s of series) {
    if (!s.sourceInfo?.siteCode?.some(code => code.value === id && code.network === "NWIS") ||
      !s.variable?.variableCode?.some(code => code.value === spec.field && code.network === "NWIS")) continue;
    if (s.variable.unit?.unitCode !== spec.code) throw new Error("The USGS field unit is missing or unsupported.");
    for (const group of s.values || []) {
      const methods = group.method || [];
      if (methods.length !== 1 || !Number.isInteger(methods[0].methodID)) throw new Error("USGS method identity is ambiguous.");
      const method = methods[0];
      if (spec.method && String(method.methodID) !== spec.method) continue;
      for (const observation of group.value || []) {
        if (typeof observation.value !== "string" || !/^[+-]?\d+(?:\.\d+)?$/.test(observation.value)) {
          throw new Error("The USGS value is not a valid numeric reading.");
        }
        const number = Number(observation.value);
        if (number === s.variable.noDataValue) continue;
        if (!Number.isFinite(number) || Math.abs(number) > 1e12) throw new Error("The USGS value exceeds the numeric contract.");
        const time = observedTime(observation.dateTime);
        if (time === null) throw new Error("The USGS observation timestamp is invalid.");
        const qualifiers = observation.qualifiers || [];
        if (!qualifiers.every(code => ["A", "P"].includes(code))) throw new Error("USGS has a special or unsupported observation qualifier.");
        candidates.push({number, raw: observation.value, time, method, qualifiers,
          site_name: s.sourceInfo.siteName, value_type: s.variable.valueType});
      }
    }
  }
  if (!candidates.length) throw new Error("No nonmissing USGS observation matches this site, metric and method.");
  // NWIS includes discontinued instruments' last readings (sometimes years old).
  // Only fresh nonfuture methods can be candidates for a current quantity.
  const active = candidates.filter(c => c.time <= now + 60000 && now - c.time <= maxAge * 1000);
  if (!active.length) {
    candidates.sort((a, b) => b.time - a.time);
    validAge(candidates[0].time, now, maxAge);
  }
  if (new Set(active.map(c => c.method.methodID)).size > 1) {
    throw new Error("Multiple USGS measurement methods are published; specify the method ID rather than blend distinct instruments.");
  }
  active.sort((a, b) => b.time - a.time);
  const newest = active[0];
  if (active.some(c => c.time === newest.time && c.number !== newest.number)) throw new Error("Simultaneous USGS observations conflict.");
  validAge(newest.time, now, maxAge);
  return convertReading({sensor: `USGS site ${id}`, metric: spec.metric, value: newest.number, unit: spec.unit,
    raw_value: newest.raw, observed_at: new Date(newest.time).toISOString(),
    source_field: spec.field, source_unit_code: spec.code, method_id: newest.method.methodID,
    method_description: newest.method.methodDescription, qualifiers: newest.qualifiers,
    provisional: newest.qualifiers.includes("P"), value_type: newest.value_type,
    site_name: newest.site_name, age_seconds: Math.max(0, Math.floor((now - newest.time) / 1000))}, spec);
}

export function extractMETAR(document, id, spec, now = Date.now(), maxAge = 7200) {
  // NOAA publishes these independent METAR reports; altimeter and SLP are not station pressure.
  const fields = {temperature: ["temp", "°C"], dewpoint: ["dewp", "°C"], windDirection: ["wdir", "degrees true"], windSpeed: ["wspd", "knots"], windGust: ["wgst", "knots"]};
  const field = fields[spec.field];
  if (!field) throw new Error("The NOAA METAR fallback cannot establish this NWS quantity without changing its scope.");
  if (!Array.isArray(document) || !document.length) throw new Error("No NOAA METAR reports are available.");
  if (document.some(row => row.icaoId !== id || !Number.isInteger(row.obsTime) || typeof row.rawOb !== "string" || !row.rawOb.includes(id))) {
    throw new Error("The NOAA METAR report identity or timestamp is invalid.");
  }
  const rows = [...document].sort((a, b) => b.obsTime - a.obsTime);
  const newest = rows[0];
  const time = newest.obsTime * 1000;
  validAge(Number.isFinite(time) ? time : null, now, maxAge);
  const value = newest[field[0]];
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error("The latest NOAA METAR quantity is missing or nonnumeric.");
  if (rows.some(row => row.obsTime === newest.obsTime && row[field[0]] !== value)) throw new Error("Simultaneous NOAA METAR reports conflict.");
  if (spec.field === "windGust") {
    // AWC OpenAPI METARproperties.wgst: reported gust in knots, nullable.
    // Cross-check the main wind group, not the peak-wind remark or sustained
    // speed. A missing gust in the newest report never becomes zero or a
    // historical gust, and a contradictory JSON/raw report cannot be served.
    const gusts = [...newest.rawOb.split(/\bRMK\b/)[0].matchAll(/\b(?:\d{3}|VRB)\d{2,3}G(\d{2,3})KT\b/g)];
    if (!Number.isInteger(value) || value < 0 || gusts.length !== 1 || Number(gusts[0][1]) !== value) {
      throw new Error("The NOAA METAR gust is not corroborated by its raw wind group.");
    }
  }
  let reading = {sensor: `NWS station ${id}`, metric: spec.metric, value, unit: field[1], raw_value: value,
    source_field: field[0], observed_at: new Date(time).toISOString(), raw_report: newest.rawOb,
    metar_quality_flags: newest.qcField ?? null, station_name: newest.name || null,
    age_seconds: Math.max(0, Math.floor((now - time) / 1000))};
  return spec.field === "windDirection" ? reading : convertReading(reading, spec);
}

export async function verifyPublicObservation(q, input, identity, fetcher) {
  const {source, id} = identity;
  const base = {intent: INTENT, sensor: source === "nws" ? `NWS station ${id}` : `USGS site ${id}`, model_used: false};
  const failure = reason => ({...base, ok: false, error: "source_unavailable_or_invalid", verdict: "Insufficient information",
    summary: `Insufficient information. ${reason}`, as_of: new Date().toISOString()});
  const spec = input.metric ? publicMetric(input.metric, source) : inferredPublicMetric(input.subject, source);
  if (!spec) return failure(`Specify exactly one supported ${source.toUpperCase()} metric and unit.`);
  const ageText = q.get("max_age_s");
  const maxAge = ageText === null ? 7200 : Number(ageText);
  if (ageText !== null && (!/^\d+$/.test(ageText) || maxAge < 1 || maxAge > 21600)) return failure("max_age_s must be an integer from 1 to 21600 seconds.");
  if (input.supplied) return failure("Request-supplied arrays do not establish an NWS or USGS observation.");
  const url = source === "nws" ? `https://api.weather.gov/stations/${id}/observations${spec.interval ? "?limit=30" : "/latest"}` :
    `https://waterservices.usgs.gov/nwis/iv/?format=json&sites=${id}&parameterCd=00010,00060,00065,00095,00300,00400,63680&siteStatus=all`;
  try {
    const response = await fetchPublic(`${source}-${id}${spec.interval ? "-hourly-accumulation" : ""}`, url, fetcher);
    const document = JSON.parse(response.text);
    const reading = source === "nws" ? (spec.interval ? extractNWSAccumulation : extractNWS)(document, id, spec, Date.now(), maxAge) : extractUSGS(document, id, spec, Date.now(), maxAge);
    return {...base, ok: true, ...reading, verdict: "Reading reported", source_url: url,
      source: source === "nws" ? "NOAA National Weather Service station observations" : "USGS NWIS instantaneous-values service",
      retrieved_at: response.retrieved_at, max_age_s: maxAge,
      verification: "publisher_reported_not_independently_calibrated",
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; ${spec.field === "windChill" ? "publisher-calculated wind-chill index, not measured air temperature" : spec.field === "heatIndex" ? "publisher-calculated heat index, not measured air temperature" : spec.interval ? "latest available publisher-reported preceding-hour precipitation accumulation ending at that observation time, not an instantaneous rate or necessarily the hour ending now" : "publisher report"}${source === "usgs" ? `, method ${reading.method_id}${reading.provisional ? "; provisional, subject to revision" : ""}` : `, QC ${reading.quality_control}`}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ""}. Calibration and operating range are not independently verified. Source: ${url}`,
      attribution: source === "nws" ? "NOAA/NWS. Public domain unless specifically noted; no NOAA endorsement." : "U.S. Geological Survey. Federal agency data; no USGS endorsement. Preserve provisional flags and measurement methods.",
      license_url: source === "nws" ? "https://www.weather.gov/disclaimer" : "https://www.doi.gov/copyright",
      as_of: new Date().toISOString()};
  } catch (err) {
    const reason = String(err.message);
    // Do not retry access denials or disguise traffic. Use a different openly documented NOAA service.
    if (source === "nws" && /could not be reached|HTTP (?:403|429|500|502|503|504)|^NWS has no numeric .+ value in this observation; missing is not zero\.$|^The publisher observation is stale \(older than \d+ seconds\)\.$/.test(reason) &&
      ["temperature", "dewpoint", "windDirection", "windSpeed", "windGust"].includes(spec.field)) {
      try {
        const alternateURL = `https://aviationweather.gov/api/data/metar?ids=${id}&format=json&hours=3`;
        const alternate = await fetchPublic(`noaa-metar-${id}`, alternateURL, fetcher);
        const reading = extractMETAR(JSON.parse(alternate.text), id, spec, Date.now(), maxAge);
        return {...base, ok: true, ...reading, verdict: "Reading reported",
          source: "NOAA Aviation Weather Center METAR observations", source_url: alternateURL,
          retrieved_at: alternate.retrieved_at, max_age_s: maxAge, source_fallback: true, primary_source_error: reason,
          verification: "publisher_reported_not_independently_calibrated",
           summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; NOAA METAR publisher report, used because the primary NWS service did not provide this quantity${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ""}. Calibration and operating range are not independently verified. Source: ${alternateURL}`,
          attribution: "NOAA/NWS/Aviation Weather Center. Public domain unless specifically noted; no NOAA endorsement.",
          license_url: "https://www.weather.gov/disclaimer", as_of: new Date().toISOString()};
      } catch (alternateError) { return failure(`${reason} NOAA METAR fallback: ${alternateError.message}`); }
    }
    return failure(reason);
  }
}
