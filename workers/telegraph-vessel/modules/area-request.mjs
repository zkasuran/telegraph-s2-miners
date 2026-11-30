// Explicit complete spatial retrieval only. Original production renders all AIS.
// Exact international lengths: NIST SP 811 B.8; NOAA corroborates 1 nmi=1.852 km.
const NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const UNITS = '(?:km|kilometres?|kilometers?|m|metres?|meters?|nmi|nautical miles?|mi|miles?)';
const RECORDS = '(?:vessels|ships|(?:vessel|ship)\\s+(?:telemetry|locations|positions|reports|records))';
const COMMAND = `(?:report|list|show|get|provide|retrieve|fetch)\\s+(?:the\\s+)?AIS\\s+${RECORDS}`;
const QUESTION = `(?:what\\s+(?:is\\s+(?:the\\s+)?)?AIS\\s+${RECORDS}(?:\\s+is\\s+available)?|which\\s+AIS\\s+(?:vessels|ships)\\s+are)`;
const PREFIX = `^\\s*(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?(?:${COMMAND}|${QUESTION})\\s+within\\s+(${NUMBER})\\s+(${UNITS})\\s+of\\s+`;
const AXIS = `(latitude|lat|longitude|lon|lng)\\s+(${NUMBER})(?:\\s+(north|south|east|west|[NSEW]))?`;
const SUFFIX = '\\s*[?.!]?\\s*$';
const FORMS = [
  new RegExp(`${PREFIX}${AXIS}\\s*(?:,\\s*(?:and\\s+)?|\\s+and\\s+|\\s+)${AXIS}${SUFFIX}`, 'i'),
  new RegExp(`${PREFIX}coordinates\\s*\\(\\s*${AXIS}\\s*,\\s*${AXIS}\\s*\\)${SUFFIX}`, 'i')
];

function coordinate(axis, literal, hemisphere) {
  const lat = /^(?:latitude|lat)$/i.test(axis);
  let value = Number(literal);
  if (hemisphere) {
    // A signed value plus a hemisphere has two sign conventions; do not guess.
    if (/^[+-]/.test(literal) || !(lat ? /^(?:n|north|s|south)$/i : /^(?:e|east|w|west)$/i).test(hemisphere)) return null;
    if (/^(?:s|south|w|west)$/i.test(hemisphere)) value = -value;
  }
  if (!Number.isFinite(value) || Math.abs(value) > (lat ? 90 : 180)) return null;
  return {axis: lat ? 'latitude' : 'longitude', value};
}

export function parseAreaRequest(raw) {
  if (String(raw).length > 400) return null;
  let m = null;
  for (const form of FORMS) { m = String(raw).match(form); if (m) break; }
  if (!m) return null;
  // Preserve established production behavior on its exact original grammar,
  // including the original range-error handling.
  const legacy = new RegExp(`${PREFIX.replace(`(${UNITS})`, '(km|kilometres?|kilometers?)')}latitude\\s+(${NUMBER})\\s*(?:,\\s*|\\s+)longitude\\s+(${NUMBER})${SUFFIX}`, 'i');
  if (legacy.test(String(raw))) return null;
  const amount = Number(m[1]), unit = m[2].toLowerCase();
  const factor = /^(?:nmi|nautical miles?)$/.test(unit) ? 1.852
    : /^(?:mi|miles?)$/.test(unit) ? 1.609344 : /^(?:m|metres?|meters?)$/.test(unit) ? 0.001 : 1;
  // Stable decimal rounding only removes floating-point multiplication noise.
  const radius = Number((amount * factor).toPrecision(15));
  const first = coordinate(m[3], m[4], m[5]), second = coordinate(m[6], m[7], m[8]);
  if (!first || !second || first.axis === second.axis || !Number.isFinite(radius) || radius <= 0 || radius > 50) {
    return {invalid: 'Supply one labelled latitude (-90..90), one labelled longitude (-180..180), and a radius greater than zero and at most 50 km after conversion. Do not combine a sign with a hemisphere or use a hemisphere on the wrong axis.'};
  }
  const axes = {[first.axis]: first.value, [second.axis]: second.value};
  return {...axes, radius, amount, unit, factor,
    canonical: `List AIS vessels within ${radius} km of latitude ${axes.latitude}, longitude ${axes.longitude}.`};
}

export function prepareAreaRequest(request) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '');
  if (request.method !== 'GET' || path !== '/vessel-telemetry-verify') return null;
  const q = url.searchParams, keys = ['question', 'query', 'q'].filter(k => q.get(k));
  if (keys.length !== 1 || q.getAll(keys[0]).length !== 1) return null;
  const raw = q.get(keys[0]), parsed = parseAreaRequest(raw);
  if (!parsed) return null;
  if (['mmsi', 'imo', 'vessel', 'name'].some(k => q.getAll(k).some(v => v.trim()))) {
    return {invalid: 'Do not combine an area request with a single-vessel identity constraint.'};
  }
  // Extra nonblank parameters may express filters or a different time. They
  // must not disappear when a new grammar form selects the existing renderer.
  const allowed = new Set([keys[0], 'mmsi', 'imo', 'vessel', 'name']);
  if ([...q].some(([k, v]) => !allowed.has(k) && v.trim())) {
    return {invalid: 'Supply the complete area request in one question parameter; additional nonblank parameters are not supported for area retrieval.'};
  }
  if (parsed.invalid) return parsed;
  q.set(keys[0], parsed.canonical);
  return {request: new Request(url, request), parsed, raw};
}

export async function describeAreaRequest(response, prepared) {
  if (!response.ok) return response;
  const a = await response.clone().json();
  if (a.query_scope !== 'area') return response;
  const p = prepared.parsed;
  a.request_interpretation = {kind: 'complete_labelled_area_retrieval', request_text: prepared.raw,
    canonical_request: p.canonical, original_radius: p.amount, original_radius_unit: p.unit,
    kilometres_per_original_unit: p.factor, normalized_radius_km: p.radius,
    coordinate_order: 'explicit axis labels; no unlabelled pair inferred',
    conversion_source_url: 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8'};
  a.attribution += ' Modified: explicit labelled coordinates and international distance units normalized without discarding any request condition.';
  return new Response(JSON.stringify(a, null, 1), {status: response.status, headers: response.headers});
}
