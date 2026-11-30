// Original exact-event adapter of public USGS ComCat estimates, not device calibration.
// Schema/units: USGS GeoJSON and ComCat event-term documentation fetched in out/raw.
// USGS-produced factual catalog values: DOI public-domain policy, no endorsement.
import {verifySensor as existing} from './usgs-url.mjs';
import {parseInput, fetchPublic, INTENT} from './sensor.mjs';

const HOST = 'https://earthquake.usgs.gov';
const fail = (reason, error = 'invalid_params') => ({intent: INTENT, ok: false,
  model_used: false, error, verdict: 'Insufficient information',
  summary: `Insufficient information. ${reason}`, as_of: new Date().toISOString()});

function eventID(text) {
  const value = String(text || '').trim();
  const name = value.match(/^USGS\s+earthquake\s+(?:event\s+)?([a-z0-9][a-z0-9_-]{3,39})$/i);
  const url = value.match(/^https:\/\/earthquake\.usgs\.gov\/(?:earthquakes\/eventpage\/([a-z0-9][a-z0-9_-]{3,39})\/?|earthquakes\/feed\/v1\.0\/detail\/([a-z0-9][a-z0-9_-]{3,39})\.geojson)$/);
  return name?.[1] || url?.[1] || url?.[2] || null;
}

export function earthquakeRequest(q) {
  const input = parseInput(q);
  const interested = [...q.values()].some(v => /\bUSGS\s+earthquake\b|https:\/\/earthquake\.usgs\.gov\//i.test(v));
  if (!interested) return null;
  for (const value of q.values()) if (value.length > 20000) throw new Error('The sensor input exceeds 20,000 characters.');
  for (const key of ['sensor', 'metric', 'max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
    if (key !== 'max_age_s' && q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) throw new Error(`${key} exceeds the canonical 256-byte limit.`);
  }
  const prose = input.subject.match(/^\s*Read\s+(.+?)\s+from\s+(.+?)\s*[.]?\s*$/i);
  const sensor = input.metric ? input.sensor : prose?.[2]?.replace(/[.]$/, '').trim();
  const metric = String(input.metric || prose?.[1] || '').trim();
  const id = eventID(sensor);
  if (!id || input.supplied || !metric || new TextEncoder().encode(String(sensor)).length > 256 || new TextEncoder().encode(metric).length > 256) {
    throw new Error('Supply one explicit USGS earthquake event ID and one catalog quantity; no event or device is inferred.');
  }
  if (input.metric && prose && (eventID(prose[2].replace(/[.]$/, '').trim()) !== id || prose[1].trim().toLowerCase() !== metric.toLowerCase())) {
    throw new Error('The canonical and question event or quantities disagree.');
  }
  // JSON envelopes and direct query fields must not silently override each other.
  let envelope;
  try { envelope = JSON.parse(input.subject); } catch { /* ordinary prose */ }
  if (envelope && typeof envelope === 'object') {
    const p = envelope.params || envelope;
    if ((q.has('sensor') && p.sensor !== undefined && eventID(p.sensor) !== id) ||
        (q.has('metric') && p.metric !== undefined && String(p.metric).trim().toLowerCase() !== metric.toLowerCase())) {
      throw new Error('The canonical and JSON event or quantities disagree.');
    }
  }
  if (input.subject && !prose && (!envelope || typeof envelope !== 'object')) throw new Error('Use an exact Read <quantity> from <event> request or canonical JSON; unrelated prose cannot establish an event reading.');
  const explicitDepthUnit = metric.match(/^depth\s+in\s+(\S+)$/i);
  if (explicitDepthUnit && !['km', 'm'].includes(explicitDepthUnit[1])) throw new Error('Depth unit symbols are case-sensitive; use km or m.');
  const specs = {
    magnitude: {metric: 'magnitude', field: 'properties.mag'},
    depth: {metric: 'depth', field: 'geometry.coordinates.2', unit: 'km'},
    'depth in km': {metric: 'depth', field: 'geometry.coordinates.2', unit: 'km'},
    'depth in m': {metric: 'depth', field: 'geometry.coordinates.2', unit: 'm'},
    latitude: {metric: 'latitude', field: 'geometry.coordinates.1', unit: 'degrees north'},
    longitude: {metric: 'longitude', field: 'geometry.coordinates.0', unit: 'degrees east'}
  };
  const spec = specs[metric.toLowerCase()];
  if (!spec) throw new Error('Select magnitude, depth (km or m), latitude or longitude; magnitude scales, aggregation and device readings are not substituted.');
  // Exact-event catalog queries can be historical. Preserve origin time; only an
  // explicit caller age limit imposes a current-reading requirement.
  const age = q.get('max_age_s');
  const maxAge = age === null ? null : Number(age);
  if (age !== null && (!/^\d+$/.test(age) || maxAge < 1 || maxAge > 604800)) throw new Error('max_age_s must be an integer from 1 to 604800 seconds.');
  return {id, spec, maxAge};
}

export function extractEarthquake(document, request, now = Date.now()) {
  const {id, spec, maxAge} = request;
  const p = document?.properties, geometry = document?.geometry;
  // ComCat ids is the publisher's comma-delimited set of all event associations.
  // A query for an alternate id returns the preferred Feature id. Resolve only
  // exact, case-sensitive members of the fetched record, never fuzzy matches.
  let associatedIDs;
  if (document?.id !== id && typeof p?.ids === 'string' && p.ids.length <= 4096 &&
      /^,(?:[a-z0-9][a-z0-9_-]{3,39},)+$/.test(p.ids)) {
    associatedIDs = p.ids.slice(1, -1).split(',');
  }
  const alias = associatedIDs?.includes(id) && associatedIDs.includes(document?.id);
  if (document?.type !== 'Feature' || (document.id !== id && !alias) || p?.type !== 'earthquake' ||
      !['automatic', 'reviewed'].includes(p.status) || typeof p.net !== 'string' || !p.net) {
    throw new Error('The public catalog does not establish the exact requested earthquake identity and status.');
  }
  if (![p.time, p.updated].every(t => Number.isSafeInteger(t) && Number.isFinite(new Date(t).getTime())) || p.updated < p.time || p.time > now + 60000 || p.updated > now + 60000) {
    throw new Error('The catalog origin or update timestamp is invalid or future-dated.');
  }
  if (maxAge !== null && now - p.time > maxAge * 1000) throw new Error(`The event origin is older than the requested ${maxAge}-second age limit.`);
  let raw, unit;
  if (spec.metric === 'magnitude') {
    if (typeof p.magType !== 'string' || !/^[A-Za-z][A-Za-z0-9_() -]{0,31}$/.test(p.magType)) throw new Error('The catalog does not declare the magnitude scale.');
    raw = p.mag; unit = `magnitude (${p.magType})`;
  } else {
    if (geometry?.type !== 'Point' || !Array.isArray(geometry.coordinates) || geometry.coordinates.length !== 3) throw new Error('The catalog geometry is not a three-coordinate Point.');
    raw = geometry.coordinates[Number(spec.field.split('.').at(-1))];
    unit = spec.metric === 'depth' ? 'km' : spec.unit;
    if ((spec.metric === 'latitude' && Math.abs(raw) > 90) || (spec.metric === 'longitude' && Math.abs(raw) > 180)) throw new Error('The catalog coordinate is outside its geographic range.');
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || Math.abs(raw) > 1e12) throw new Error('The selected catalog quantity is missing or nonnumeric; missing is not zero.');
  const converted = spec.metric === 'depth' && spec.unit === 'm';
  return {sensor: `USGS earthquake event ${id}`, metric: spec.metric,
    value: converted ? Number((raw * 1000).toFixed(6)) : raw, raw_value: raw,
    unit: converted ? 'm' : unit, source_field: spec.field, event_id: id,
    ...(alias ? {preferred_event_id: document.id, catalog_event_ids: associatedIDs,
      identity_resolution: 'exact_publisher_associated_event_id'} : {}),
    observed_at: new Date(p.time).toISOString(), catalog_updated_at: new Date(p.updated).toISOString(),
    catalog_review_status: p.status, catalog_network: p.net,
    ...(spec.metric === 'magnitude' ? {magnitude_type: p.magType} : {}),
    ...(converted ? {source_value: raw, source_unit: 'km', conversion: 'arithmetic_unit_conversion'} : {}),
    age_seconds: Math.max(0, Math.floor((now - p.time) / 1000)), max_age_s: maxAge,
    measurement_scope: 'identified_seismic_event_catalog_estimate_not_device_heartbeat'};
}

export async function verifySensor(q, fetcher = fetch) {
  let request;
  try { request = earthquakeRequest(q); }
  catch (error) { return fail(error.message); }
  if (!request) return existing(q, fetcher);
  try {
    const url = `${HOST}/fdsnws/event/1/query?format=geojson&eventid=${encodeURIComponent(request.id)}`;
    const source = await fetchPublic(`usgs-earthquake-${request.id}`, url, fetcher);
    const reading = extractEarthquake(JSON.parse(source.text), request);
    return {intent: INTENT, ok: true, model_used: false, ...reading,
      verdict: 'Catalog estimate reported', source: 'USGS ComCat preferred seismic event catalog',
      source_url: url, retrieved_at: source.retrieved_at,
      verification: 'publisher_reported_catalog_estimate_subject_to_revision',
      timestamp_semantics: 'observed_at is event origin time; catalog_updated_at is catalog revision time, neither is a current device heartbeat.',
      summary: `${reading.value} ${reading.unit}. ${reading.sensor} ${reading.metric}; origin time ${reading.observed_at}; catalog status ${reading.catalog_review_status}, updated ${reading.catalog_updated_at}${reading.conversion ? `; converted from ${reading.source_value} ${reading.source_unit}` : ''}.${reading.preferred_event_id ? ` Requested ID is a publisher-listed alias of preferred event ${reading.preferred_event_id}.` : ''} Publisher catalog estimate, subject to revision. Source: ${url}`,
      attribution: 'U.S. Geological Survey and originating seismic network; no USGS endorsement.',
      license_url: 'https://www.doi.gov/copyright', as_of: new Date().toISOString()};
  } catch (error) { return fail(error.message, 'source_unavailable_or_invalid'); }
}
