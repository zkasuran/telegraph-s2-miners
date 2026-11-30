// Original bounded NWS observation-window adapter. No current-for-history substitution.
// Public contract: https://api.weather.gov/openapi.json, /stations/{stationId}/observations.
import {verifySensor as existing, roundingRequest, originalRatio, roundRatio} from './rounded-reading.mjs';
import {parseInput, observedTime, fetchPublic, INTENT} from './sensor.mjs';
import {publicID, publicMetric, extractNWS} from './public-observations.mjs';
import {nativeMetric} from './native-units.mjs';

const fail = (reason, error = 'invalid_params') => ({intent:INTENT, ok:false, model_used:false,
  error, verdict:'Insufficient information', summary:`Insufficient information. ${reason}`,
  as_of:new Date().toISOString()});
const windowTime = raw => observedTime(raw) !== null &&
  observedTime(raw.replace(/[+-]\d{2}:\d{2}$/, 'Z')) !== null ? observedTime(raw) : null;

export function windowRequest(q, now = Date.now()) {
  if (![...q.values()].some(v => /https:\/\/api\.weather\.gov(?=[/:?#]|$)/i.test(v))) return null;
  for (const [key, value] of q) {
    if (value.length > 20000) throw new Error('The sensor input exceeds 20,000 characters.');
    if (['sensor','metric'].includes(key) && new TextEncoder().encode(value).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  for (const key of ['sensor','metric','max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
  }
  const urls = [], normalized = new URLSearchParams();
  for (const [key, value] of q) {
    normalized.append(key, value.replace(/https:\/\/api\.weather\.gov(?=[/:?#]|$)[^\s"'<>\\]*/gi, raw => {
      const token = raw.replace(/[.]$/, ''), suffix = raw.slice(token.length), u = new URL(token);
      const match = u.pathname.match(/^\/stations\/([A-Z0-9]{4,7})(?:\/observations(?:\/latest)?)?$/);
      if (u.origin !== 'https://api.weather.gov' || u.username || u.password || u.hash || !match) {
        throw new Error('Use an exact NWS station/current URL or the documented bounded station observation-collection URL.');
      }
      const fields = new Map();
      for (const [k,v] of u.searchParams) {
        if (!['start','end','limit'].includes(k) || fields.has(k)) throw new Error('Unknown or repeated NWS URL arguments cannot be silently discarded.');
        fields.set(k,v);
      }
      if (!fields.size) { urls.push({id:match[1], token, current:true}); return `NWS station ${match[1]}${suffix}`; }
      if (u.pathname !== `/stations/${match[1]}/observations` || !fields.has('start') || !fields.has('end')) {
        throw new Error('A dated NWS request needs both start and end on the observation-collection endpoint.');
      }
      const start = windowTime(fields.get('start')), end = windowTime(fields.get('end'));
      if (start === null || end === null || start >= end || end - start > 86400000 || end > now) {
        throw new Error('Supply a valid past NWS observation window of at most 24 hours; start must precede end.');
      }
      const limit = fields.has('limit') ? Number(fields.get('limit')) : 30;
      if (fields.has('limit') && (!/^[1-9]\d*$/.test(fields.get('limit')) || limit > 30)) {
        throw new Error('The NWS historical response limit must be 1 to 30 observations.');
      }
      const args = new URLSearchParams({start:new Date(start).toISOString(), end:new Date(end).toISOString(), limit:String(limit)});
      const url = `https://api.weather.gov/stations/${match[1]}/observations?${args}`;
      urls.push({id:match[1], token, url, start, end, limit, current:false});
      return `NWS station ${match[1]}${suffix}`;
    }));
  }
  if (!urls.some(u => !u.current)) return null;
  if (new Set(urls.map(u => u.url || u.token)).size !== 1) throw new Error('Select one NWS observation window; current and historical or different windows cannot be blended.');
  const input = parseInput(normalized), selected = urls[0];
  if (input.supplied) throw new Error('Request-supplied records do not establish a public NWS observation.');
  // Validate every original transport before its URL/time clauses disappear.
  for (const text of [...normalized.values(), String(input.sensor || ''), input.subject]) {
    if (/sensor\s*[.]\s*community|\b(?:USGS|NDBC|CO-OPS|opensensemap)\b|ndbc\.noaa\.gov|waterservices\.usgs\.gov|tidesandcurrents\.noaa\.gov/i.test(text)) {
      throw new Error('A bounded NWS request must identify one station and publisher.');
    }
    const id = publicID(text);
    if (id?.conflict || (id && (id.source !== 'nws' || id.id !== selected.id))) throw new Error('The NWS window and explicit station identities conflict.');
  }
  const identity = publicID(input.sensor);
  if (!identity || identity.conflict || identity.source !== 'nws' || identity.id !== selected.id) throw new Error('The NWS URL does not unambiguously identify the selected station.');
  const subjectKeys = ['question','query','q','text','input','content','data','readings','metrics'].filter(k => q.get(k)?.trim());
  let metric = input.metric;
  if (subjectKeys.length) {
    if (subjectKeys.length !== 1 || q.has('sensor') || q.has('metric')) throw new Error('Use one canonical sensor/metric request or one complete Read request for a NWS window.');
    const prose = input.subject.match(/^\s*Read\s+(.+?)\s+from\s+(.+?)\s*[.]?\s*$/i);
    if (!prose) throw new Error('Use Read <quantity> from <explicit bounded NWS collection URL>.');
    metric = prose[1];
  }
  const spec = publicMetric(metric, 'nws') || nativeMetric(metric, 'nws')?.spec;
   if (!spec) throw new Error('Select one supported NWS publisher quantity and unit; no locally calculated historical aggregates.');
  const age = q.get('max_age_s'), maxAge = age === null ? Infinity : Number(age);
  if (age !== null && (!/^\d+$/.test(age) || maxAge < 1 || maxAge > 21600)) throw new Error('max_age_s must be an integer from 1 to 21600 seconds.');
  return {...selected, spec, maxAge, requested_urls:[...new Set(urls.map(u => u.token))]};
}

export function extractWindow(document, request, now = Date.now()) {
  if (document?.type !== 'FeatureCollection' || !Array.isArray(document.features) || !document.features.length) throw new Error('No NWS observations were returned for the requested window.');
  const rows = document.features.map(d => {
    const p = d?.properties, time = observedTime(p?.timestamp);
    if (d?.type !== 'Feature' || p?.stationId !== request.id || p.station !== `https://api.weather.gov/stations/${request.id}` || time === null) throw new Error('A returned NWS observation has invalid station identity or time.');
    if (time < request.start || time > request.end) throw new Error('A NWS observation lies outside the explicitly requested window.');
    return {document:d, time};
  }).sort((a,b) => b.time-a.time);
  const newest = rows[0], q = newest.document.properties[request.spec.field];
  if (rows.some(r => r.time === newest.time && JSON.stringify(r.document.properties[request.spec.field]) !== JSON.stringify(q))) throw new Error('Simultaneous NWS observations disagree on the requested quantity or QC.');
  // Never fall back to an older numeric report, a current report, or METAR here.
  const reading = extractNWS(newest.document, request.id, request.spec, now, request.maxAge);
  return {...reading, measurement_scope:'explicit_bounded_historical_observation',
    observation_selection:'newest_observation_in_returned_bounded_collection',
    window_start:new Date(request.start).toISOString(), window_end:new Date(request.end).toISOString(),
     timestamp_semantics:'Original observation timestamp within the requested window; not a current device heartbeat.',
     ...(request.spec.interval ? {
       accumulation_ending_at:reading.observed_at,
       interval_scope:'Publisher preceding-hour accumulation ending at the selected observation timestamp; the hour may extend before window_start. Not accumulation over the requested observation window.'
     } : {})};
}

export async function verifySensor(q, fetcher = fetch) {
  let request, rounding;
  try {
    // Rounding normalizes only the full quantity; the original time URL survives.
    rounding = roundingRequest(q);
    request = windowRequest(rounding?.normalized || q);
  } catch (error) { return fail(error.message); }
  if (!request) return existing(q, fetcher);
  try {
    const cacheKey = `nws-window-${request.id}-${request.start}-${request.end}-${request.limit}`;
    const response = await fetchPublic(cacheKey, request.url, fetcher);
    const reading = extractWindow(JSON.parse(response.text), request);
    let answer = {intent:INTENT, ok:true, model_used:false, ...reading,
      verdict:'Reading reported', source:'NOAA National Weather Service bounded station observation collection',
      source_url:request.url, requested_sensor_urls:request.requested_urls, retrieved_at:response.retrieved_at,
      max_age_s:Number.isFinite(request.maxAge) ? request.maxAge : null,
      verification:'publisher_reported_not_independently_calibrated',
       summary:`${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}, observed ${reading.observed_at}; newest returned observation in the explicitly requested window ${reading.window_start} to ${reading.window_end}, not current telemetry; QC ${reading.quality_control}${reading.quantity_kind === 'publisher_calculated_wind_chill_index' ? '; publisher-calculated wind-chill index, not measured air temperature' : reading.quantity_kind === 'publisher_calculated_heat_index' ? '; publisher-calculated heat index, not measured air temperature' : reading.accumulation_period_seconds ? '; publisher preceding-hour precipitation accumulation ending at that observation, not an instantaneous rate or accumulation over the requested observation window; the hour may extend before window_start' : ''}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}. Calibration and operating range are not independently verified. Source: ${request.url}`,
      attribution:'NOAA/NWS. Public domain unless specifically noted; no NOAA endorsement.',
      license_url:'https://www.weather.gov/disclaimer', as_of:new Date().toISOString()};
    if (rounding) {
      const ratio = originalRatio(reading), rounded = roundRatio(ratio, rounding.places), prefix = `${reading.value} ${reading.unit}.`;
      answer = {...answer, value:rounded.value, original_value:reading.value, requested_metric:rounding.requestedMetric,
        rounded_value_text:rounded.text, rounding:{decimal_places:rounding.places, mode:'nearest_ties_to_even',
          basis:'original_publisher_decimal_and_exact_unit_conversion', exact_numerator:ratio[0].toString(), exact_denominator:ratio[1].toString(),
          rules_url:'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors',
          semantics:'Output formatting; raw_value is retained and no additional measurement accuracy is claimed.'},
        summary:`${rounded.text} ${reading.unit}.` + answer.summary.slice(prefix.length) + ` Rounded to ${rounding.places} decimal places (ties to even); original publisher value ${reading.raw_value} ${reading.source_unit || reading.unit} retained. Output digits are formatting, not additional measurement accuracy.`};
    }
    return answer;
  } catch (error) { return fail(error.message, 'source_unavailable_or_invalid'); }
}
