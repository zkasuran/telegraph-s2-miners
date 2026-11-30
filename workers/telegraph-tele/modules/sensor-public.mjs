// Original adapter of keyless OpenSenseMap publisher measurements (PDDL 1.0).
// v15.1: explicit unit names and micro spellings; SI symbols remain case-sensitive.
import {verifySensor as existing} from './sensor-averages.mjs';
import {parseInput, observedTime, fetchPublic, convertReading} from './sensor.mjs';

const HOST = 'https://api.opensensemap.org';
const normalize = value => String(value || '').normalize('NFC').trim().toLowerCase();
const fail = (reason, error = 'invalid_params') => ({
  intent: 'SENSOR_TELEMETRY_VERIFY_GENERAL', ok: false, model_used: false,
  error, verdict: 'Insufficient information', summary: `Insufficient information. ${reason}`,
  as_of: new Date().toISOString()
});

export function openSenseRequest(q) {
  const input = parseInput(q);
  const values = [...q.values()].map(String);
  const texts = [String(input.sensor || ''), input.subject, ...values];
  if (!texts.some(t => /\bopensensemap\b|https:\/\/api\.opensensemap\.org/i.test(t))) return null;
  if (values.some(v => v.length > 20000)) throw new Error('The sensor input exceeds 20,000 characters.');
  for (const key of ['sensor', 'metric', 'max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
    if (key !== 'max_age_s' && q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  if (texts.some(t => /sensor\s*[.]\s*community|\b(?:NDBC|USGS|NWS|NOAA)\b|ndbc\.noaa\.gov|weather\.gov|waterservices\.usgs\.gov|tidesandcurrents\.noaa\.gov/i.test(t))) {
    throw new Error('The request identifies multiple publishers or devices; select one OpenSenseMap box and sensor.');
  }
  const boxes = new Set(), sensors = new Set(), pairs = new Set();
  for (const text of texts) {
    for (const m of text.matchAll(/\bopensensemap\s+box\s+([^\s.,;"'{}]+)/gi)) {
      if (!/^[a-f0-9]{24}$/i.test(m[1])) throw new Error('An explicit OpenSenseMap box ID must contain exactly 24 hexadecimal characters.');
      boxes.add(m[1].toLowerCase());
    }
    for (const m of text.matchAll(/\bsensor\s+([^\s.,;"'{}]+)/gi)) {
      if (!/^[a-f0-9]{24}$/i.test(m[1])) throw new Error('An explicit OpenSenseMap sensor ID must contain exactly 24 hexadecimal characters.');
      sensors.add(m[1].toLowerCase());
    }
    for (const m of text.matchAll(/https:\/\/api\.opensensemap\.org\/boxes\/([a-f0-9]{24})(?:\/sensors\/([a-f0-9]{24}))?(?=$|[\s.,;])/gi)) {
      boxes.add(m[1].toLowerCase());
      if (m[2]) { sensors.add(m[2].toLowerCase()); pairs.add(`${m[1].toLowerCase()}/${m[2].toLowerCase()}`); }
    }
    for (const m of text.matchAll(/https:\/\/api\.opensensemap\.org\/boxes\/([^\s.,;"']+)/gi)) {
      if (!/^[a-f0-9]{24}(?:\/sensors\/[a-f0-9]{24})?$/i.test(m[1])) throw new Error('The explicit OpenSenseMap box or sensor URL is malformed.');
    }
  }
  if (boxes.size !== 1 || sensors.size > 1 || pairs.size > 1 || input.supplied) {
    throw new Error('Supply exactly one explicit OpenSenseMap box ID and at most one sensor ID. Request-only records cannot establish a public reading.');
  }
  const prose = input.subject.match(/^\s*Read\s+(.+?)\s+from\s+(.+?)\s*[.]?\s*$/i);
  let metric = input.metric || prose?.[1];
  if (input.metric && prose && normalize(prose[1]) !== normalize(input.metric)) throw new Error('The canonical and question quantities disagree.');
  if (typeof metric !== 'string' || !metric.trim() || new TextEncoder().encode(metric).length > 256) {
    throw new Error('Supply one metric: the exact publisher sensor title, or a supported quantity alias.');
  }
  if (/\b(?:average|mean|maximum|minimum|sea|calibrat(?:ed|ion))\b/i.test(metric)) throw new Error('This route reports the selected sensor lastMeasurement, not an aggregate, sea-level reduction or calibration assessment.');
  const age = q.get('max_age_s');
  const maxAge = age === null ? 600 : Number(age);
  if (age !== null && (!/^\d+$/.test(age) || !Number.isInteger(maxAge) || maxAge < 1 || maxAge > 7200)) throw new Error('max_age_s must be an integer between 1 and 7200 seconds.');
  return {box: [...boxes][0], sensor: [...sensors][0] || null, metric: metric.trim(), maxAge};
}

const aliases = [
  ['Temperatur', ['temperature', 'air temperature'], ['°C', '°F', 'K']],
  ['rel. Luftfeuchte', ['humidity', 'relative humidity'], ['%']],
  ['Luftdruck', ['pressure', 'barometric pressure'], ['hPa', 'Pa', 'kPa']],
  ['Beleuchtungsstärke', ['illuminance'], ['lx']],
  ['UV-Intensität', ['UV intensity'], ['μW/cm²']],
  ['Windgeschwindigkeit', ['wind speed'], ['m/s', 'km/h', 'knots', 'mph']],
  ['Feinstaub PM2,5', ['PM2.5'], ['µg/m³']],
  ['Feinstaub PM10', ['PM10'], ['µg/m³']]
];

// NIST SP811 §§6.1.2, 6.2.2, 9.1–9.5; Tables 1,2,3,5,9 and Appendix B.
// Symbols are exact. Only full unit words use ordinary case-insensitive text.
// µ (micro sign) and μ (Greek mu) designate the same micro prefix here; no
// compatibility/case folding of the rest of a publisher unit is permitted.
const unitSymbol = value => String(value).normalize('NFC').trim().replace(/µ/g, 'μ');
const unitSymbols = new Map([
  ...['°C', '°F', 'K', 'hPa', 'Pa', 'kPa', 'm/s', 'km/h', 'knots', 'mph'].map(u => [u, u]),
  ['degC', '°C'], ['degF', '°F'], ['mbar', 'hPa']
]);
const unitWords = new Map([
  ['celsius', '°C'], ['degree celsius', '°C'], ['degrees celsius', '°C'],
  ['fahrenheit', '°F'], ['degree fahrenheit', '°F'], ['degrees fahrenheit', '°F'],
  ['kelvin', 'K'], ['kelvins', 'K'], ['percent', '%'],
  ['pascal', 'Pa'], ['pascals', 'Pa'], ['hectopascal', 'hPa'], ['hectopascals', 'hPa'],
  ['kilopascal', 'kPa'], ['kilopascals', 'kPa'], ['millibar', 'hPa'], ['millibars', 'hPa'],
  ['meter per second', 'm/s'], ['meters per second', 'm/s'],
  ['metre per second', 'm/s'], ['metres per second', 'm/s'],
  ['kilometer per hour', 'km/h'], ['kilometers per hour', 'km/h'],
  ['kilometre per hour', 'km/h'], ['kilometres per hour', 'km/h'],
  ['knot', 'knots'], ['knots', 'knots'], ['mph', 'mph'],
  ['mile per hour', 'mph'], ['miles per hour', 'mph']
]);
function requestedUnit(text, native) {
  const symbol = unitSymbol(text);
  if (symbol === unitSymbol(native)) return native;
  return unitSymbols.get(symbol) || unitWords.get(normalize(text)) || null;
}

// Metadata selects identity, never the first numeric value or freshest duplicate.
// Exact titles are kept intact, including a title that happens to contain "in".
function matchesQuantity(channel, metric) {
  if (typeof channel?.title !== 'string' || !channel.title.trim()) return false;
  if (normalize(metric) === normalize(channel.title)) return true;
  const suffix = metric.match(/^(.+?)\s+in\s+(.+)$/i) || metric.match(/^(.+?)\s+(K)$/i);
  const quantity = suffix?.[1] || metric;
  if (normalize(quantity) === normalize(channel.title)) return true;
  return aliases.some(([title, names]) => normalize(title) === normalize(channel.title) && names.some(n => normalize(n) === normalize(quantity)));
}

export function extractOpenSense(box, request, now = Date.now()) {
  if (!box || box._id !== request.box || !Array.isArray(box.sensors)) throw new Error('The public source did not return the requested box.');
  const channels = request.sensor ? box.sensors.filter(s => s?._id === request.sensor) : box.sensors.filter(s => matchesQuantity(s, request.metric));
  if (channels.length !== 1) throw new Error(request.sensor ? 'The public box does not contain exactly one selected sensor.' : 'The requested quantity does not identify exactly one publisher channel; supply an explicit sensor ID.');
  const channel = channels[0];
  if (typeof channel._id !== 'string' || !/^[a-f0-9]{24}$/.test(channel._id) || box.sensors.filter(s => s?._id === channel._id).length !== 1) throw new Error('The selected publisher channel has no unique valid sensor ID.');
  if (typeof channel.title !== 'string' || !channel.title.trim() || typeof channel.unit !== 'string' || !channel.unit.trim()) throw new Error('The publisher did not declare a sensor title and unit.');
  let requested = request.metric, outputUnit = channel.unit;
  const suffix = normalize(requested) === normalize(channel.title) ? null : (requested.match(/^(.+?)\s+in\s+(.+)$/i) || requested.match(/^(.+?)\s+(K)$/i));
  if (suffix) {
    requested = suffix[1];
    outputUnit = requestedUnit(suffix[2], channel.unit);
    if (!outputUnit) throw new Error('The requested unit is neither the declared native unit nor a supported conversion. Unit symbols are case-sensitive.');
  }
  const known = aliases.find(([title, names]) => normalize(title) === normalize(channel.title) && [title, ...names].some(n => normalize(n) === normalize(requested)));
  if (normalize(requested) !== normalize(channel.title) && !known) throw new Error('The selected sensor title does not match the requested quantity.');
  if (outputUnit !== channel.unit && (!known || !known[2].includes(outputUnit) || !known[2].includes(channel.unit))) throw new Error('The declared source unit does not establish the requested conversion.');
  const measurement = channel.lastMeasurement;
  const time = observedTime(measurement?.createdAt);
  if (time === null) throw new Error('The selected source measurement has no valid createdAt timestamp.');
  if (time > now + 60000) throw new Error('The source measurement is future-dated.');
  if (now - time > request.maxAge * 1000) throw new Error(`The selected source measurement is stale (older than ${request.maxAge} seconds).`);
  const raw = measurement.value;
  if (typeof raw !== 'number' && (typeof raw !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw.trim()))) throw new Error('The source measurement value is not a number.');
  const value = Number(raw);
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error('The source value is outside the intent numeric format.');
  const reading = {sensor: `OpenSenseMap box ${request.box} sensor ${channel._id}`, metric: channel.title,
    requested_metric: request.metric, value, unit: channel.unit, raw_value: raw,
    observed_at: new Date(time).toISOString(), box_id: box._id, sensor_id: channel._id,
    sensor_type: typeof channel.sensorType === 'string' ? channel.sensorType : null,
    age_seconds: Math.max(0, Math.floor((now - time) / 1000)),
    ...(!request.sensor ? {channel_selection:'unique_publisher_title_or_supported_alias'} : {})};
  return convertReading(reading, {outputUnit});
}

export async function verifySensor(q, fetcher = fetch) {
  let request;
  try { request = openSenseRequest(q); }
  catch (error) { return fail(error.message); }
  if (!request) return existing(q, fetcher);
  try {
    const url = `${HOST}/boxes/${request.box}`;
    const source = await fetchPublic(`osm-box-${request.box}`, url, fetcher);
    const reading = extractOpenSense(JSON.parse(source.text), request);
    return {intent: 'SENSOR_TELEMETRY_VERIFY_GENERAL', ok: true, model_used: false, ...reading,
      verdict: 'Reading reported', source: 'OpenSenseMap public box sensor lastMeasurement',
      source_url: url, retrieved_at: source.retrieved_at,
      timestamp_semantics: 'Publisher lastMeasurement.createdAt; instrument clock and ingestion time are not independently established.',
      verification: 'publisher_reported_not_independently_calibrated',
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}; publisher lastMeasurement timestamp ${reading.observed_at}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}. This is the selected channel report, not calibration assurance or a derived aggregate. Source: ${url}`,
      attribution: 'OpenSenseMap contributors; sensor data Public Domain Dedication and License 1.0.',
      license_url: 'https://opendatacommons.org/licenses/pddl/1-0/', as_of: new Date().toISOString()};
  } catch (error) { return fail(error.message, 'source_unavailable_or_invalid'); }
}
