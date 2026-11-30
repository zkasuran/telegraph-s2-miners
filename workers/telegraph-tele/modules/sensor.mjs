// Original adapter. Source data: Sensor.Community, DbCL 1.0 / ODbL 1.0.
// Unit/mapping evidence: out/raw/sensor-firmware.body and api-docs-english.body.
import {ndbcID, verifyBuoy} from "./ndbc.mjs";
import {publicID, verifyPublicObservation} from "./public-observations.mjs";
import {coopsID, verifyCOOPS} from "./coops.mjs";
import {validUnitSpelling} from "./unit-symbols.mjs";
export const INTENT = "SENSOR_TELEMETRY_VERIFY_GENERAL";
const HOST = "https://data.sensor.community";
const UA = "Telewire-Sensor/2.0 (Telegraph Season II; operator github.com/zkasuran)";
const SOURCE_CACHE = new Map();
let upstreamQueue = Promise.resolve();
let lastUpstream = 0;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const ALIASES = {
  temperature: {field: "temperature", unit: "°C", names: ["temperature", "airtemperature", "temperaturec", "temperaturecelsius", "temp", "tempc"]},
  humidity: {field: "humidity", unit: "%", names: ["humidity", "relativehumidity", "humiditypercent", "rh"]},
  pressure: {field: "pressure", unit: "Pa", names: ["pressure", "pressurepa", "airpressure", "stationpressure", "barometricpressure"]},
  // SPS30 firmware explicitly maps P0 to PM1.0 and P4 to PM4.0 mass
  // concentration. These fields are not universal across sensor types.
  PM1: {field: "P0", unit: "µg/m³", names: ["pm1", "p0"], sensorTypes: ["SPS30"]},
  PM4: {field: "P4", unit: "µg/m³", names: ["pm4", "pm40", "p4"], sensorTypes: ["SPS30"]},
  PM10: {field: "P1", unit: "µg/m³", names: ["pm10", "p1"]},
  "PM2.5": {field: "P2", unit: "µg/m³", names: ["pm25", "p2"]}
};

export function metricSpec(text) {
  let requested = String(text || "").trim();
  // Sea-level reduction is not a unit conversion; the public field is station pressure.
  if (/\b(?:sea|water|surface|dew|average|mean|maximum|minimum)\b/i.test(requested)) return null;
  const conversions = [];
  for (const [unit, re] of [["°F", /\b(?:fahrenheit|degf)\b|°\s*f\b/i],
    ["K", /\b(?:kelvin|K)\b/i], ["hPa", /\b(?:hpa|mbar|millibar(?:s)?)\b/i],
    ["kPa", /\bkpa\b/i], ["Pa", /\bpa\b/i], ["°C", /\b(?:celsius|degc)\b|°\s*c\b/i],
    ["µg/m³", /(?:µ|μ|u)g\s*\/\s*m(?:³|\^?3)(?=$|[\s).,;])/i],
    ["%", /\bpercent\b|%/i]]) {
    const match = requested.match(re);
    if (match) {
      if (!validUnitSpelling(match[0])) return null;
      conversions.push(unit); requested = requested.replace(re, "");
    }
  }
  if (conversions.length > 1) return null;
  // Preserve the decimal particle cutoff before generic punctuation removal:
  // PM1.0 is PM1, never PM10. Do not merge neighboring particle fractions.
  const name = requested.toLowerCase().replace(/\bpm[\s_-]*1[.,]0\b/g, "pm1")
    .replace(/\bin\b/g, "").replace(/[\s_.()°%-]/g, "");
  const hit = Object.entries(ALIASES).find(([, spec]) => spec.names.includes(name));
  if (!hit) return null;
  const outputUnit = conversions[0] || hit[1].unit;
  if (outputUnit !== hit[1].unit && !((hit[0] === "temperature" && ["°F", "K"].includes(outputUnit)) ||
    (hit[0] === "pressure" && ["hPa", "kPa"].includes(outputUnit)))) return null;
  return {metric: hit[0], ...hit[1], outputUnit};
}

function inferredMetric(text) {
  // These requests are readings, not unit-conversion or aggregation requests.
  if (/\b(?:sea|water|surface|dew|average|mean|maximum|minimum)\b/i.test(text)) return null;
  const hits = [];
  for (const [metric, re] of [
    ["temperature", /\b(?:temperature|temp)\b/i],
    ["humidity", /\b(?:humidity|rh)\b/i],
    ["pressure", /\bpressure\b/i],
    ["PM1", /\b(?:pm[\s_-]*1(?:[.,]0)?|p0)\b(?![.,]\d)/i],
    ["PM4", /\b(?:pm[\s_-]*4(?:[.,]0)?|p4)\b(?![.,]\d)/i],
    ["PM10", /\b(?:pm[\s._-]*10|p1)\b/i],
    ["PM2.5", /\b(?:pm[\s._-]*2[.,]?5|p2)\b/i]
  ]) if (re.test(text)) hits.push(metric);
  const units = text.match(/\b(?:fahrenheit|kelvin|K|hpa|kpa|pa|mbar|millibars?|celsius|degc|degf)\b|°\s*[cf]\b/gi) || [];
  if (hits.length !== 1) return null;
  const clause = text.match(/\bin\s+(.+?)\s+(?:from|for|at)\b/i);
  if (clause) return metricSpec(`${hits[0]} ${clause[1].trim()}`);
  return metricSpec(`${hits[0]} ${units.join(" ")}`);
}

export function sensorID(text, canonical = false) {
  const value = String(text || "").trim();
  if (canonical && /^[1-9]\d{0,8}$/.test(value)) return value;
  const matches = [...value.matchAll(/sensor\s*[.]\s*community\s*(?:sensor\s*)?(?:api\s*[- ]?\s*id\s*)?[:#=-]?\s*([1-9]\d{0,8})\b/gi)];
  const urls = [...value.matchAll(/https:\/\/(?:(?:data\.sensor\.community\/airrohr)|(?:api\.sensor\.community))\/v1\/sensor\/([1-9]\d{0,8})\/?(?=$|[\s.,;])/gi)];
  const ids = [...new Set([...matches, ...urls].map(m => m[1]))];
  return ids.length === 1 ? ids[0] : null;
}

export function parseInput(q) {
  const subject = ["question", "query", "q", "text", "input", "content", "data", "readings", "metrics"]
    .map(key => q.get(key)).find(value => value && value.trim()) || "";
  let supplied;
  try { supplied = JSON.parse(subject); } catch { /* natural-language transport */ }
  const params = supplied && !Array.isArray(supplied) ? supplied.params || supplied : {};
  const sensor = q.get("sensor") || params.sensor;
  const metric = q.get("metric") || params.metric;
  return {
    subject,
    sensor: sensor || subject,
    metric,
    id: sensor ? sensorID(sensor, true) : sensorID(subject),
    spec: metric ? metricSpec(metric) : inferredMetric(subject),
    supplied: Array.isArray(supplied) ? supplied : Array.isArray(supplied?.readings) ? supplied.readings : null
  };
}

export function observedTime(raw) {
  if (typeof raw !== "string") return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
    ? raw.replace(" ", "T") + "Z" : raw;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(normalized)) return null;
  const time = Date.parse(normalized);
  if (!Number.isFinite(time)) return null;
  // JS normalizes impossible dates such as February 30; reject them.
  if (normalized.endsWith("Z") && new Date(time).toISOString().slice(0, 19) !== normalized.slice(0, 19)) return null;
  return time;
}

function unavailable(reason, code = "insufficient_information", extra = {}) {
  return {
    intent: INTENT, ok: false, error: code, verdict: "Insufficient information",
    summary: `Insufficient information. ${reason}`, ...extra,
    as_of: new Date().toISOString()
  };
}

function numericValue(raw) {
  if (typeof raw !== "number" && (typeof raw !== "string" || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw.trim()))) {
    throw new Error("The source value is not a valid number.");
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error("The source value is outside the intent's numeric format.");
  return value;
}

export function convertReading(reading, spec) {
  const outputUnit = spec.outputUnit || reading.unit;
  if (outputUnit === reading.unit) return reading;
  let value;
  if (reading.unit === "°C" && outputUnit === "°F") value = reading.value * 9 / 5 + 32;
  else if (reading.unit === "°C" && outputUnit === "K") value = reading.value + 273.15;
  else if (reading.unit === "Pa" && outputUnit === "hPa") value = reading.value / 100;
  else if (reading.unit === "Pa" && outputUnit === "kPa") value = reading.value / 1000;
  else if (reading.unit === "hPa" && outputUnit === "Pa") value = reading.value * 100;
  else if (reading.unit === "hPa" && outputUnit === "kPa") value = reading.value / 10;
  else if (["knots", "km/h", "m/s", "mph"].includes(reading.unit) && ["knots", "km/h", "m/s", "mph"].includes(outputUnit)) {
    const metresPerSecond = {"knots": 1852 / 3600, "km/h": 1 / 3.6, "m/s": 1, "mph": 1609.344 / 3600};
    value = reading.value * metresPerSecond[reading.unit] / metresPerSecond[outputUnit];
  }
  else if (reading.unit === "ft" && outputUnit === "m") value = reading.value * 0.3048;
  else if (reading.unit === "m" && outputUnit === "ft") value = reading.value / 0.3048;
  // NIST SP811: kilo = 10^3; international statute mile = 1609.344 m.
  else if (reading.unit === "m" && outputUnit === "km") value = reading.value / 1000;
  else if (reading.unit === "m" && outputUnit === "mi") value = reading.value / 1609.344;
  // Precipitation depth: SI milli = 10^-3; international inch = 25.4 mm.
  else if (reading.unit === "mm" && outputUnit === "m") value = reading.value / 1000;
  else if (reading.unit === "mm" && outputUnit === "in") value = reading.value / 25.4;
  else if (reading.unit === "ft³/s" && outputUnit === "m³/s") value = reading.value * 0.028316846592;
  else throw new Error("Unsupported unit conversion.");
  return {...reading, value: Number(value.toFixed(6)), unit: outputUnit,
    source_value: reading.value, source_unit: reading.unit, conversion: "arithmetic_unit_conversion"};
}

export function extractReading(records, id, spec, now = Date.now(), maxAge = 600) {
  if (!Array.isArray(records)) throw new Error("The source did not return a measurement array.");
  const rows = records.filter(row => String(row?.sensor?.id) === id &&
    Array.isArray(row.sensordatavalues) && row.sensordatavalues.some(v => v.value_type === spec.field));
  if (!rows.length) throw new Error(`No ${spec.metric} measurement is available for Sensor.Community sensor ${id}.`);
  const dated = rows.map(row => ({row, time: observedTime(row.timestamp)}));
  if (dated.some(item => item.time === null)) throw new Error("A source measurement has an invalid timestamp.");
  dated.sort((a, b) => b.time - a.time);
  const {row, time} = dated[0];
  if (time > now + 60000) throw new Error("The newest source measurement is future-dated.");
  if (now - time > maxAge * 1000) throw new Error(`The latest ${spec.metric} measurement is stale (older than ${maxAge} seconds).`);
  const values = row.sensordatavalues.filter(v => v.value_type === spec.field);
  const rawValues = values.map(v => v.value);
  const numeric = rawValues.map(numericValue);
  if (!numeric.every(v => v === numeric[0])) throw new Error("The newest measurement contains conflicting values.");
  for (const item of dated.filter(item => item.time === time)) {
    const other = item.row.sensordatavalues.filter(v => v.value_type === spec.field);
    if (other.some(v => numericValue(v.value) !== numeric[0])) {
      throw new Error("Simultaneous source records disagree.");
    }
  }
  if (spec.sensorTypes && dated.filter(item => item.time === time).some(item =>
    !spec.sensorTypes.includes(item.row.sensor.sensor_type?.name))) {
    throw new Error("The source sensor type does not establish this particulate mass fraction and unit.");
  }
  // P1/P2 are counts for some sensor types (e.g. PPD42NS), not mass concentration.
  if (["P1", "P2"].includes(spec.field) && !/^(?:SDS011|PMS\d+|PMSx003|SPS30|NPM)$/.test(row.sensor.sensor_type?.name || "")) {
    throw new Error("The source sensor type does not establish a supported mass-concentration unit.");
  }
  return {
    sensor: `Sensor.Community sensor ${id}`, metric: spec.metric, value: numeric[0],
    raw_value: rawValues[0], unit: spec.unit, observed_at: new Date(time).toISOString(),
    ...(spec.sensorTypes ? {source_field: spec.field, quantity_kind: "particulate_mass_concentration"} : {}),
    observation_id: row.id ?? null, sensor_type: row.sensor.sensor_type?.name || null,
    age_seconds: Math.max(0, Math.floor((now - time) / 1000))
  };
}

export async function fetchPublic(key, url, fetcher) {
  const cached = SOURCE_CACHE.get(key);
  if (cached && Date.now() - cached.at < 60000) return cached.promise;
  // Global sequential dispatch and 600-ms spacing per isolate, plus rate-limit backoff.
  const promise = upstreamQueue.catch(() => {}).then(async () => {
    const edgeCache = globalThis.caches?.default;
    const cacheKey = new Request(`https://telegraph-tele.margyn.workers.dev/__public-sensor-cache/v3/${key}`);
    const decode = text => {
      if (text.length > 2e6) throw new Error("The source response exceeds the supported size.");
      return text;
    };
    if (edgeCache) {
      const response = await edgeCache.match(cacheKey);
      if (response) return {text: decode(await response.text()), source_url: url,
        retrieved_at: response.headers.get("X-Telewire-Retrieved-At")};
    }
    await wait(Math.max(0, 600 - (Date.now() - lastUpstream)));
    for (let attempt = 0; attempt < 3; attempt++) {
      lastUpstream = Date.now();
      let response;
      try {
        response = await fetcher(url, {headers: {"User-Agent": UA, Accept: "application/json"},
          signal: AbortSignal.timeout(7000)});
      } catch (err) {
        if (attempt === 2) throw new Error("The public sensor source could not be reached.");
        await wait(1000 * 2 ** attempt);
        continue;
      }
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 2) {
        const retry = Number(response.headers.get("Retry-After"));
        await response.body?.cancel();
        await wait(Math.max(1000 * 2 ** attempt, Number.isFinite(retry) ? Math.min(retry, 10) * 1000 : 0));
        continue;
      }
      if (!response.ok) throw new Error(`The public source returned HTTP ${response.status}.`);
      const text = await response.text();
      decode(text);
      const retrieved_at = new Date().toISOString();
      if (edgeCache) {
        try {
          await edgeCache.put(cacheKey, new Response(text, {headers: {
            "Content-Type": "application/json", "Cache-Control": "public, max-age=60",
            "X-Telewire-Retrieved-At": retrieved_at
          }}));
        } catch { /* A cache failure must not discard a real source response. */ }
      }
      return {text, source_url: url, retrieved_at};
    }
  });
  upstreamQueue = promise.then(() => {}, () => {});
  if (SOURCE_CACHE.size >= 200) SOURCE_CACHE.delete(SOURCE_CACHE.keys().next().value);
  SOURCE_CACHE.set(key, {at: Date.now(), promise});
  try {
    const source = await promise;
    const entry = SOURCE_CACHE.get(key);
    if (entry?.promise === promise && source.retrieved_at) entry.at = Date.parse(source.retrieved_at);
    return source;
  } catch (err) { SOURCE_CACHE.delete(key); throw err; }
}

export async function verifySensor(q, fetcher = fetch) {
  if ([...q.values()].some(value => value.length > 20000)) return unavailable("The sensor input exceeds 20,000 characters.", "input_too_large");
  const input = parseInput(q);
  // Validate all public identities before source-specific helpers reduce them to one.
  // Otherwise two SC IDs disappear as null and a third NDBC ID can be accepted.
  const identities = new Set();
  for (const text of [String(input.sensor || ""), input.subject]) {
    for (const m of text.matchAll(/sensor\s*[.]\s*community\s*(?:sensor\s*)?(?:api\s*[- ]?\s*id\s*)?[:#=-]?\s*([1-9]\d{0,8})\b/gi)) identities.add(`sc:${m[1]}`);
    for (const m of text.matchAll(/https:\/\/(?:(?:data\.sensor\.community\/airrohr)|(?:api\.sensor\.community))\/v1\/sensor\/([1-9]\d{0,8})\/?(?=$|[\s.,;])/gi)) identities.add(`sc:${m[1]}`);
    for (const m of text.matchAll(/\b(?:NOAA\s+)?NDBC\s+(?:(?:station|buoy)\s+)?([a-z0-9]{4,7})\b/gi)) identities.add(`ndbc:${m[1].toLowerCase()}`);
    for (const m of text.matchAll(/https:\/\/www\.ndbc\.noaa\.gov\/data\/realtime2\/([a-z0-9]{4,7})\.txt\b/gi)) identities.add(`ndbc:${m[1].toLowerCase()}`);
    const p = publicID(text), c = coopsID(text);
    if (p?.conflict || c?.conflict) return unavailable("The request identifies multiple public devices or sources; select exactly one.", "invalid_params");
    if (p) identities.add(`${p.source}:${p.id}`);
    if (c) identities.add(`coops:${c.id}`);
  }
  if (/^[1-9]\d{0,8}$/.test(String(input.sensor || "").trim())) identities.add(`sc:${input.id}`);
  if (identities.size > 1) return unavailable("The request identifies multiple public devices or sources; select exactly one.", "invalid_params");
  for (const key of ["sensor", "metric"]) {
    if (q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) {
      return unavailable(`${key} exceeds the canonical 256-byte limit.`, "input_too_large");
    }
  }
  for (const key of ["sensor", "metric", "max_age_s"]) {
    if (new Set(q.getAll(key)).size > 1) return unavailable(`Conflicting ${key} parameters.`, "invalid_params");
  }
  const buoy = ndbcID(input.sensor);
  const publicIdentity = publicID(input.sensor);
  const coastalIdentity = coopsID(input.sensor);
  if (coastalIdentity?.conflict || (coastalIdentity && (publicIdentity || buoy || input.id))) {
    return unavailable("The request identifies multiple public devices or sources; select exactly one.", "invalid_params");
  }
  if (coastalIdentity) return verifyCOOPS(q, input, coastalIdentity, fetcher);
  if (publicIdentity?.conflict || (publicIdentity && (buoy || input.id))) {
    return unavailable("The request identifies multiple public devices or sources; select exactly one.", "invalid_params");
  }
  if (publicIdentity) return verifyPublicObservation(q, input, publicIdentity, fetcher);
  if (buoy && input.id) return unavailable("The request identifies both Sensor.Community and NDBC devices; select one source.", "invalid_params");
  if (buoy) return verifyBuoy(q, input, buoy, fetcher);
  if (!input.id || !input.spec) return unavailable(
    "Supply an explicit Sensor.Community sensor ID, NOAA NDBC station, NWS station, USGS site, or NOAA CO-OPS station with one supported metric. No measurement or threshold is inferred for an unidentified device.");
  const maxAgeText = q.get("max_age_s");
  const maxAge = maxAgeText === null ? 600 : Number(maxAgeText);
  if (maxAgeText !== null && (!/^\d+$/.test(maxAgeText) || !Number.isInteger(maxAge) || maxAge < 1 || maxAge > 3600)) {
    return unavailable("max_age_s must be an integer between 1 and 3600 seconds.", "invalid_params");
  }
  const extra = {sensor: `Sensor.Community sensor ${input.id}`, metric: input.spec.metric};
  try {
    const source = input.supplied ? {records: input.supplied, supplied: true} :
      await fetchPublic(`sc-${input.id}`, `${HOST}/airrohr/v1/sensor/${input.id}/`, fetcher);
    const records = source.records || JSON.parse(source.text);
    const reading = convertReading(extractReading(records, input.id, input.spec, Date.now(), maxAge), input.spec);
    return {
      intent: INTENT, ok: true, model_used: false, ...reading,
      verdict: "Reading reported",
       summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; ${source.supplied ? "request-supplied, unverified" : "latest individual publisher reading"}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ""}. Calibration and operating range are not independently verified.${source.source_url ? ` Source: ${source.source_url}` : ""}`,
      source: source.supplied ? "Request-supplied Sensor.Community-format readings" : "Sensor.Community public sensor feed",
      source_url: source.source_url || null, retrieved_at: source.retrieved_at || null,
      verification: source.supplied ? "request_supplied_unverified" : "publisher_reported_not_independently_calibrated",
      attribution: "Sensor.Community contributors; database contents DbCL 1.0, database ODbL 1.0.",
      license_url: "https://opendatacommons.org/licenses/odbl/1-0/",
      as_of: new Date().toISOString()
    };
  } catch (err) { return unavailable(String(err.message), "source_unavailable_or_invalid", extra); }
}
