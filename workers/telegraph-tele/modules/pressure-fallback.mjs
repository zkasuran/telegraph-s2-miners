// Original, narrowly scoped fallback for NOAA's actually published METAR slp.
// Public AWC OpenAPI: slp is sea-level pressure in hectopascals, not altimeter.
// Federal NOAA/NWS public-domain terms; see out/raw/{awc-schema,nws-terms}.body.
import {verifySensor as existing} from './sensor-public.mjs';
import {parseInput, fetchPublic, convertReading, INTENT} from './sensor.mjs';
import {publicID, publicMetric, inferredPublicMetric} from './public-observations.mjs';

export function extractMETARPressure(records, id, spec, now = Date.now(), maxAge = 7200) {
  if (spec.field !== 'seaLevelPressure' || !['Pa', 'hPa', 'kPa'].includes(spec.outputUnit)) {
    throw new Error('METAR sea-level pressure is not a station-pressure or altimeter substitute.');
  }
  if (!Array.isArray(records) || !records.length) throw new Error('No NOAA METAR reports are available.');
  if (records.some(r => r?.icaoId !== id || !Number.isInteger(r.obsTime) ||
      typeof r.rawOb !== 'string' || !new RegExp(`\\b${id}\\b`).test(r.rawOb))) {
    throw new Error('The NOAA METAR report identity or timestamp is invalid.');
  }
  const sorted = [...records].sort((a, b) => b.obsTime - a.obsTime);
  const newest = sorted[0], time = newest.obsTime * 1000;
  if (!Number.isFinite(time) || time > now + 60000) throw new Error('The latest NOAA METAR report is future-dated or invalid.');
  if (now - time > maxAge * 1000) throw new Error(`The latest NOAA METAR report is stale (older than ${maxAge} seconds).`);
  // Do not walk back to an older report when a newer SPECI omits this quantity.
  const value = newest.slp;
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e12) {
    throw new Error('The latest NOAA METAR report has no numeric sea-level pressure; missing is not zero.');
  }
  if (sorted.some(r => r.obsTime === newest.obsTime && r.slp !== value)) {
    throw new Error('Simultaneous NOAA METAR sea-level pressure reports conflict.');
  }
  return convertReading({sensor: `NWS station ${id}`, metric: 'sea level pressure',
    value, unit: 'hPa', raw_value: value, source_field: 'slp',
    observed_at: new Date(time).toISOString(), raw_report: newest.rawOb,
    metar_quality_flags: newest.qcField ?? null, station_name: newest.name || null,
    age_seconds: Math.max(0, Math.floor((now - time) / 1000))}, spec);
}

export async function verifySensor(q, fetcher = fetch) {
  const answer = await existing(q, fetcher);
  if (answer.ok || answer.error !== 'source_unavailable_or_invalid') return answer;
  const input = parseInput(q), identity = publicID(input.sensor);
  if (!identity || identity.conflict || identity.source !== 'nws' || input.supplied) return answer;
  const spec = input.metric ? publicMetric(input.metric, 'nws') : inferredPublicMetric(input.subject, 'nws');
  if (!spec || spec.field !== 'seaLevelPressure') return answer;
  const reason = answer.summary.replace(/^Insufficient information\.\s*/, '');
  if (!/could not be reached|HTTP (?:403|429|500|502|503|504)|^NWS has no numeric sea level pressure value in this observation; missing is not zero\.$|^The publisher observation is stale \(older than \d+ seconds\)\.$/.test(reason)) return answer;
  const ageText = q.get('max_age_s'), maxAge = ageText === null ? 7200 : Number(ageText);
  if (ageText !== null && (!/^\d+$/.test(ageText) || maxAge < 1 || maxAge > 21600)) return answer;
  const url = `https://aviationweather.gov/api/data/metar?ids=${identity.id}&format=json&hours=3`;
  try {
    const source = await fetchPublic(`noaa-metar-${identity.id}`, url, fetcher);
    const reading = extractMETARPressure(JSON.parse(source.text), identity.id, spec, Date.now(), maxAge);
    return {intent: INTENT, ok: true, model_used: false, ...reading,
      verdict: 'Reading reported', source: 'NOAA Aviation Weather Center METAR observations',
      source_url: url, retrieved_at: source.retrieved_at, max_age_s: maxAge,
      source_fallback: true, primary_source_error: reason,
      verification: 'publisher_reported_not_independently_calibrated',
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} sea level pressure, observed ${reading.observed_at}; NOAA METAR publisher slp report, used because the primary NWS service did not provide this quantity${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}. Instrument calibration and the publisher sea-level reduction are not independently verified. Source: ${url}`,
      attribution: 'NOAA/NWS/Aviation Weather Center. Public domain unless specifically noted; no NOAA endorsement.',
      license_url: 'https://www.weather.gov/disclaimer', as_of: new Date().toISOString()};
  } catch (error) {
    return {...answer, summary: `${answer.summary} NOAA METAR sea-level pressure fallback: ${error.message}`};
  }
}
