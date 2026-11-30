// Original exact NWS observation adapter, grounded in station_observation_time.
// No current/latest or older-value substitution for a requested record.
import {verifySensor as existing} from './nws-temporal.mjs';
import {roundingRequest, originalRatio, roundRatio} from './rounded-reading.mjs';
import {observedTime, fetchPublic, INTENT} from './sensor.mjs';
import {publicMetric, extractNWS} from './public-observations.mjs';
import {nativeMetric} from './native-units.mjs';

const SUBJECTS = ['question','query','q','text','input','content','data','readings','metrics'];
const fail = (reason, error = 'invalid_params') => ({intent:INTENT, ok:false, model_used:false,
  error, verdict:'Insufficient information', summary:`Insufficient information. ${reason}`,
  as_of:new Date().toISOString()});

// Only normalize the publisher's exact latest path alias. Every other URL
// continues through its existing validator, including queries and fragments.
function canonicalLatestURL(value) {
  return value.replace(/^(https:\/\/api\.weather\.gov\/stations\/[A-Z0-9]{4,7}\/observations\/latest)\/$/, '$1');
}

// Exact HTTPS publisher origin/path; timestamps may use ordinary percent encoding.
// Reject impossible calendar dates even in explicit numeric-offset timestamps.
export function recordURL(raw) {
  const u = new URL(raw);
  const path = u.pathname.match(/^\/stations\/([A-Z0-9]{4,7})\/observations\/([^/]+)$/);
  if (u.origin !== 'https://api.weather.gov' || u.username || u.password || u.search || u.hash || !path) {
    throw new Error('Use one exact NWS station observation URL without credentials, query arguments or fragments.');
  }
  const timestamp = decodeURIComponent(path[2]);
  const time = observedTime(timestamp);
  if (time === null || observedTime(timestamp.replace(/[+-]\d{2}:\d{2}$/, 'Z')) === null) {
    throw new Error('The NWS observation URL must end in a valid explicit observation timestamp.');
  }
  return {id:path[1], time, url:u.href};
}

export function recordRequest(q, now = Date.now()) {
  // Non-record requests retain the complete v31 path and validation unchanged.
  const hasRecord = [...q.values()].some(v => /https:\/\/api\.weather\.gov\/stations\/[^\s/]+\/observations\/(?!latest(?:[\s?.#]|$))[^\s]+/i.test(v));
  if (!hasRecord) return null;
  const keys = new Set();
  for (const [key,value] of q) {
    if (keys.has(key)) throw new Error(`Repeated ${key} parameters are not allowed for an exact observation.`);
    keys.add(key);
    if (!['sensor','metric','max_age_s',...SUBJECTS].includes(key)) throw new Error('Unknown parameters cannot be discarded from an exact observation request.');
    if (value.length > 20000) throw new Error('The sensor input exceeds 20,000 characters.');
    if (['sensor','metric'].includes(key) && new TextEncoder().encode(value).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  const subjects = SUBJECTS.filter(k => q.has(k));
  let sensor, metric;
  if (subjects.length) {
    if (subjects.length !== 1 || q.has('sensor') || q.has('metric')) throw new Error('Use one canonical request or one complete Read request, without secondary inputs.');
    const prose = q.get(subjects[0]).match(/^\s*Read\s+(.+?)\s+from\s+(?:(https:\/\/api\.weather\.gov\/[^\s`]+?)|`(https:\/\/api\.weather\.gov\/[^\s`]+)`)\s*[.]?\s*$/i);
    if (!prose) throw new Error('Use Read <quantity> from <exact NWS observation URL>.');
    metric = prose[1]; sensor = prose[2] ?? prose[3];
  } else {
    sensor = q.get('sensor'); metric = q.get('metric');
  }
  if (!sensor || !metric || new TextEncoder().encode(metric).length > 256) throw new Error('Supply one exact observation URL and one supported quantity.');
  const selected = recordURL(sensor);
  if (selected.time > now) throw new Error('The requested observation timestamp is in the future.');
  const spec = publicMetric(metric,'nws') || nativeMetric(metric,'nws')?.spec;
  if (!spec) throw new Error('Select one supported NWS quantity and compatible unit, without aggregate or calibration claims.');
  const age = q.get('max_age_s'), maxAge = age === null ? Infinity : Number(age);
  if (age !== null && (!/^\d+$/.test(age) || maxAge < 1 || maxAge > 21600)) throw new Error('max_age_s must be an integer from 1 to 21600 seconds.');
  return {...selected,spec,maxAge,requestedMetric:metric};
}

export function extractRecord(document, request, now = Date.now()) {
  const p = document?.properties;
  if (observedTime(p?.timestamp) !== request.time) throw new Error('The source timestamp does not match the exact requested observation.');
  // Both publisher resource identities must agree with the station and instant,
  // including an equivalent ISO offset spelling, before any value is accepted.
  for (const url of [document?.id,p?.['@id']]) {
    if (typeof url !== 'string') throw new Error('The publisher observation has no complete resource identity.');
    const actual = recordURL(url);
    if (actual.id !== request.id || actual.time !== request.time) throw new Error('The publisher resource identity does not match the requested observation.');
  }
  const reading = extractNWS(document,request.id,request.spec,now,request.maxAge);
  return {...reading,measurement_scope:'explicit_historical_observation_record',
    observation_selection:'exact_publisher_station_and_timestamp',
    requested_observed_at:new Date(request.time).toISOString(),
    timestamp_semantics:'Original requested publisher observation timestamp; not a current device heartbeat.'};
}

export async function verifySensor(q, fetcher = fetch) {
  if (q.has('sensor') && q.getAll('sensor').length === 1 && q.getAll('metric').length === 1 &&
      [...q.keys()].every(k => ['sensor','metric','max_age_s'].includes(k))) {
    const original = q.get('sensor'), canonical = canonicalLatestURL(original);
    if (canonical !== original) {
      q = new URLSearchParams(q);
      q.set('sensor',canonical);
    }
  }
  // Let the existing rounding path handle every non-record request.
  if (![...q.values()].some(v => /https:\/\/api\.weather\.gov\/stations\/[^\s/]+\/observations\/(?!latest(?:[\s?.#]|$))[^\s]+/i.test(v))) return existing(q,fetcher);
  let request, rounding;
  try {
    rounding = roundingRequest(q);
    request = recordRequest(rounding?.normalized || q);
    if (!request) return existing(q,fetcher);
  } catch (error) { return fail(error.message); }
  try {
    // Isolate/Cache API only. The cache key retains the exact URL bytes so no
    // current, historical, encoded or differently requested resource can collide.
    const response = await fetchPublic(`nws-record-${encodeURIComponent(request.url)}`,request.url,fetcher);
    const reading = extractRecord(JSON.parse(response.text),request);
    let answer = {intent:INTENT,ok:true,model_used:false,...reading,
      verdict:'Reading reported',source:'NOAA National Weather Service exact station observation',
      source_url:request.url,retrieved_at:response.retrieved_at,
      max_age_s:Number.isFinite(request.maxAge) ? request.maxAge : null,
      verification:'publisher_reported_not_independently_calibrated',
      summary:`${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; exact requested publisher observation, not current telemetry; QC ${reading.quality_control}${reading.quantity_kind === 'publisher_calculated_wind_chill_index' ? '; publisher-calculated wind-chill index, not measured air temperature' : reading.quantity_kind === 'publisher_calculated_heat_index' ? '; publisher-calculated heat index, not measured air temperature' : reading.accumulation_period_seconds ? '; publisher preceding-hour precipitation accumulation, not an instantaneous rate' : ''}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}. Calibration and operating range are not independently verified. Source: ${request.url}`,
      attribution:'NOAA/NWS. Public domain unless specifically noted; no NOAA endorsement.',
      license_url:'https://www.weather.gov/disclaimer',as_of:new Date().toISOString()};
    if (rounding) {
      const ratio = originalRatio(reading), rounded = roundRatio(ratio,rounding.places), prefix = `${reading.value} ${reading.unit}.`;
      answer = {...answer,value:rounded.value,original_value:reading.value,requested_metric:rounding.requestedMetric,
        rounded_value_text:rounded.text,
        rounding:{decimal_places:rounding.places,mode:'nearest_ties_to_even',
          basis:'original_publisher_decimal_and_exact_unit_conversion',
          exact_numerator:ratio[0].toString(),exact_denominator:ratio[1].toString(),
          rules_url:'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors',
          semantics:'Output formatting; original publisher value retained, not additional measurement accuracy.'},
        summary:`${rounded.text} ${reading.unit}.`+answer.summary.slice(prefix.length)+` Rounded to ${rounding.places} decimal places (ties to even); original publisher value ${reading.raw_value} ${reading.source_unit || reading.unit} retained. Output digits are formatting, not additional measurement accuracy.`};
    }
    return answer;
  } catch (error) { return fail(error.message,'source_unavailable_or_invalid'); }
}
