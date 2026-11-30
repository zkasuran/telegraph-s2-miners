// Original explicit-rounding adapter. NIST SP811 Appendix B.7.1: ties to even.
// Publisher decimals and exact unit factors are retained; format is not accuracy.
// Identified ComCat estimates keep their catalog-specific verification status.
import {verifySensor as existing} from './quake.mjs';
import {parseInput} from './sensor.mjs';
const INTENT = 'SENSOR_TELEMETRY_VERIFY_GENERAL';
const RULES = 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors';
const fail = reason => ({intent:INTENT, ok:false, model_used:false, error:'invalid_params',
  verdict:'Insufficient information', summary:`Insufficient information. ${reason}`, as_of:new Date().toISOString()});

function decimal(raw) {
  const text = String(raw).trim();
  const m = text.match(/^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
  if (!m || text.length > 100) throw new Error('No supported original publisher decimal is available for rounding.');
  const exponent = Number(m[4] || 0) - (m[3] || '').length;
  if (!Number.isInteger(exponent) || Math.abs(exponent) > 100) throw new Error('The publisher decimal exponent is outside supported bounds.');
  let numerator = BigInt(m[2] + (m[3] || '')) * (m[1] === '-' ? -1n : 1n), denominator = 1n;
  if (exponent >= 0) numerator *= 10n ** BigInt(exponent);
  else denominator = 10n ** BigInt(-exponent);
  return [numerator, denominator];
}
const multiply = ([n,d], [a,b]) => [n*a,d*b];
const add = ([n,d], [a,b]) => [n*b+a*d,d*b];

export function originalRatio(reading) {
  const value = decimal(reading.raw_value);
  const from = reading.source_unit || reading.unit, to = reading.unit;
  if (from === to) return value;
  if (from === '°C' && to === '°F') return add(multiply(value,[9n,5n]),[32n,1n]);
  if (from === '°C' && to === 'K') return add(value,[27315n,100n]);
  const pressure = {Pa:[1n,1n],hPa:[100n,1n],kPa:[1000n,1n]};
  const wind = {'m/s':[1n,1n],'km/h':[5n,18n],knots:[463n,900n],mph:[1397n,3125n]};
  const length = {m:[1n,1n],ft:[381n,1250n],km:[1000n,1n],mi:[201168n,125n],mm:[1n,1000n],in:[127n,5000n]};
  for (const units of [pressure,wind,length]) {
    if (Object.hasOwn(units,from) && Object.hasOwn(units,to)) {
      const [a,b] = units[from], [c,d] = units[to];
      return multiply(value,[a*d,b*c]);
    }
  }
  if (from === 'km' && to === 'm') return multiply(value,[1000n,1n]);
  if (from === 'ft³/s' && to === 'm³/s') return multiply(value,[55306341n,1953125000n]);
  throw new Error('The original publisher unit does not establish an exact supported rounding conversion.');
}

export function roundRatio([n,d], places) {
  if (!Number.isInteger(places) || places < 0 || places > 6 || d <= 0n) throw new Error('Request 0 to 6 decimal places.');
  const negative = n < 0n, magnitude = (negative ? -n : n) * 10n ** BigInt(places);
  let scaled = magnitude / d;
  const remainder = magnitude % d;
  if (2n*remainder > d || (2n*remainder === d && scaled % 2n === 1n)) scaled++;
  const digits = scaled.toString().padStart(places+1,'0');
  const text = (negative && scaled !== 0n ? '-' : '') + (places ? digits.slice(0,-places)+'.'+digits.slice(-places) : digits);
  const value = Number(text);
  if (!Number.isFinite(value) || Math.abs(value) > 1e12) throw new Error('The rounded reading exceeds the intent numeric format.');
  return {value,text};
}

export function roundingRequest(q) {
  const input = parseInput(q);
  const selected = String(input.metric || input.subject || '');
  if (!/\bround(?:ed|ing)?\b/i.test(selected)) return null;
  if ([...q.values()].some(v => v.length > 20000)) throw new Error('The sensor input exceeds 20,000 characters.');
  for (const key of ['sensor','metric','max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
    if (key !== 'max_age_s' && q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  if (input.supplied) throw new Error('Explicit rounding requires a fetched publisher reading, not request-supplied records.');
  // Only transform the entire selected metric or an entire Read transport. The
  // original identity, unit, history, QC, method and freshness guards run next.
  let metric, subjectKey, prose;
  if (q.has('metric')) {
    if (input.subject) throw new Error('Supply rounding through one canonical metric or one complete Read request.');
    metric = q.get('metric');
  } else {
    subjectKey = ['question','query','q','text','input','content','data','readings','metrics'].find(k => q.get(k)?.trim());
    prose = input.subject.match(/^(\s*Read\s+)(.+?)(\s+from\s+.+?)\s*$/i);
    if (!prose) throw new Error('Use Read <quantity> rounded to N decimal places from <explicit publisher identity>.');
    if (input.metric) throw new Error('Embedded request objects are not supported for explicit rounding.');
    metric = prose[2];
  }
  if ((metric.match(/\bround(?:ed|ing)?\b/gi) || []).length !== 1) throw new Error('Supply exactly one rounding instruction.');
  const suffix = metric.match(/^(.+?)\s+rounded\s+to\s+([0-6])\s+decimal\s+places?$/i);
  if (!suffix) throw new Error('End the quantity with rounded to N decimal places, where N is 0 to 6.');
  // No secondary input may disappear during normalization.
  if ([...q.entries()].some(([k,v]) => k !== (subjectKey || 'metric') && /\bround(?:ed|ing)?\b/i.test(v))) throw new Error('Conflicting rounding instructions.');
  const normalized = new URLSearchParams(q);
  if (subjectKey) normalized.set(subjectKey,prose[1]+suffix[1]+prose[3]);
  else normalized.set('metric',suffix[1]);
  return {normalized, places:Number(suffix[2]), requestedMetric:metric};
}

export async function verifySensor(q, fetcher = fetch) {
  let request;
  try { request = roundingRequest(q); } catch (err) { return fail(err.message); }
  if (!request) return existing(q,fetcher);
  const reading = await existing(request.normalized,fetcher);
  if (!reading.ok) return reading;
  const observation = reading.verification === 'publisher_reported_not_independently_calibrated';
  const catalog = reading.verification === 'publisher_reported_catalog_estimate_subject_to_revision' &&
    reading.measurement_scope === 'identified_seismic_event_catalog_estimate_not_device_heartbeat' &&
    typeof reading.event_id === 'string' && reading.source_url ===
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid=${encodeURIComponent(reading.event_id)}`;
  if ((!observation && !catalog) || !reading.source_url) return fail('Explicit rounding requires a fetched publisher observation or an identified publisher catalog estimate.');
  try {
    const ratio = originalRatio(reading), rounded = roundRatio(ratio,request.places);
    const prefix = `${reading.value} ${reading.unit}.`;
    if (!reading.summary.startsWith(prefix)) throw new Error('The publisher result has an unsupported summary shape for explicit rounding.');
    return {...reading, value:rounded.value, requested_metric:request.requestedMetric,
      original_value:reading.value, rounded_value_text:rounded.text,
      rounding:{decimal_places:request.places,mode:'nearest_ties_to_even',
        basis:'original_publisher_decimal_and_exact_unit_conversion',
        exact_numerator:ratio[0].toString(),exact_denominator:ratio[1].toString(),
        semantics:'Requested output formatting; raw_value is retained and no additional measurement accuracy is claimed.',
        rules_url:RULES},
      summary:`${rounded.text} ${reading.unit}.`+reading.summary.slice(prefix.length)+` Rounded to ${request.places} decimal places (ties to even); original publisher value ${reading.raw_value} ${reading.source_unit || reading.unit} retained. Output digits are formatting, not additional measurement accuracy.`};
  } catch (err) { return fail(err.message); }
}
