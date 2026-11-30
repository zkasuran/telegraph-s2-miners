// Derived from downloaded v1.4.6; parse 2D WGS84 geo URIs per RFC 5870.
// Resource bounds are from IGN navigation/getCapabilities, fetched 2026-11-06.
var ROOT = "https://data.geopf.fr";
var UA = "telegraph-s2-france-eta/1.4.7 (+https://github.com/zkasuran)";
var LICENCE = "https://github.com/etalab/licence-ouverte/blob/master/LO.md";
var memo = new Map();
var geocodes = new Map();
var recent = [];
var busy = false;
var nextRoute = 0;
var nextUpstream = 0;
var nextGeocode = 0;
var retried = new WeakSet();
var RESOURCE_BOUNDS = [-63.28125, -21.42148437, 55.8984375, 51.27109375];

function response(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      "cache-control": data.status === "ok" && typeof data.duration === "number" ? "public, max-age=10" : "no-store",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff"
    }
  });
}
function fail(code, message, details) {
  const error = new Error(message);
  error.code = code;
  error.details = details;
  throw error;
}
function normalized(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function nameKey(value) {
  return normalized(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function point(value) {
  // RFC 5870 sections 3.3/3.4: geo:latitude,longitude defaults to WGS84.
  // This surface-router accepts only two dimensions and an optional explicit
  // WGS84 CRS. It does not discard altitude, uncertainty or other parameters.
  if (/^geo:/i.test(value)) {
    const geo = /^geo:(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:;crs=wgs84)?$/i.exec(value);
    if (!geo) fail("INVALID_COORDINATES", "Use a two-dimensional geo:latitude,longitude URI, optionally followed by ;crs=wgs84. Altitude, uncertainty, other CRS values and additional parameters are not supported.");
    const coordinates = [Number(geo[2]), Number(geo[1])];
    if (!coordinates.every(Number.isFinite) || Math.abs(coordinates[0]) > 180 || Math.abs(coordinates[1]) > 90)
      fail("INVALID_COORDINATES", "A WGS84 geo URI must have latitude within -90 to 90 and longitude within -180 to 180 degrees.");
    return coordinates;
  }
  const match = /^([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)$/.exec(value);
  let coordinates;
  if (match) coordinates = [Number(match[1]), Number(match[2])];
  else {
    // Full degree/minute/second notation is unambiguous only with one
    // explicit latitude hemisphere and one explicit longitude hemisphere.
    // Convert the supplied numbers, never geocode malformed coordinate text.
    const component = String.raw`(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*["″]\s*([NSEW])`;
    const dms = new RegExp(`^${component}(?:\\s*[,;]\\s*|\\s+)${component}$`, "i").exec(value);
    if (dms) {
      const firstLatitude = /^[NS]$/i.test(dms[4]);
      const secondLatitude = /^[NS]$/i.test(dms[8]);
      if (firstLatitude === secondLatitude)
        fail("INVALID_COORDINATES", "Supply one N/S latitude and one E/W longitude, not two values on the same axis.");
      const convert = (degrees, minutes, seconds, direction) => {
        const d = Number(degrees), m = Number(minutes), s = Number(seconds);
        const maximum = /^[NS]$/i.test(direction) ? 90 : 180;
        if (m >= 60 || s >= 60 || d > maximum || (d === maximum && (m !== 0 || s !== 0)))
          fail("INVALID_COORDINATES", "DMS minutes and seconds must be less than 60; latitude is bounded by 90 degrees and longitude by 180 degrees.");
        // Stable to 12 decimal places (sub-micrometre angular quantization).
        // This removes representation noise from the base-60 conversion.
        const magnitude = Number((d + m / 60 + s / 3600).toFixed(12));
        return magnitude * (/^[SW]$/i.test(direction) ? -1 : 1);
      };
      const first = convert(...dms.slice(1, 5));
      const second = convert(...dms.slice(5, 9));
      coordinates = firstLatitude ? [second, first] : [first, second];
    } else {
    // Compass letters specify both axis and sign. Magnitudes are unsigned;
    // combining a sign with a hemisphere is refused rather than interpreted.
    const hemisphere = /^(\d+(?:\.\d+)?|\.\d+)\s*°?\s*([NSEW])(?:\s*[,;]\s*|\s+)(\d+(?:\.\d+)?|\.\d+)\s*°?\s*([NSEW])$/i.exec(value);
    if (hemisphere) {
      const firstLatitude = /^[NS]$/i.test(hemisphere[2]);
      const secondLatitude = /^[NS]$/i.test(hemisphere[4]);
      if (firstLatitude === secondLatitude)
        fail("INVALID_COORDINATES", "Supply one N/S latitude and one E/W longitude, not two values on the same axis.");
      const signed = (magnitude, direction) => Number(magnitude) * (/^[SW]$/i.test(direction) ? -1 : 1);
      const first = signed(hemisphere[1], hemisphere[2]);
      const second = signed(hemisphere[3], hemisphere[4]);
      coordinates = firstLatitude ? [second, first] : [first, second];
    } else {
      if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*(?:°|[NSEW]\b)/i.test(value))
        fail("INVALID_COORDINATES", "Use unsigned decimal degrees or complete degree/minute/second values, each followed by N/S or E/W. Signs, incomplete DMS values and trailing text are not accepted.");
      const labelled = /^(latitude|lat|longitude|lon|lng)(?:\s*[:=]\s*|\s+)([+-]?(?:\d+(?:\.\d+)?|\.\d+))(?:\s*[,;]\s*|\s+)(latitude|lat|longitude|lon|lng)(?:\s*[:=]\s*|\s+)([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/i.exec(value);
      if (!labelled) {
        if (/^(latitude|lat|longitude|lon|lng)(?:\s*[:=]|\s+[+\-.\d])/i.test(value))
          fail("INVALID_COORDINATES", "Supply one numeric latitude and one numeric longitude with explicit axis labels, or a bare longitude,latitude pair.");
        return null;
      }
      const firstLatitude = /^(latitude|lat)$/i.test(labelled[1]);
      const secondLatitude = /^(latitude|lat)$/i.test(labelled[3]);
      if (firstLatitude === secondLatitude)
        fail("INVALID_COORDINATES", "Each coordinate axis must occur exactly once: latitude and longitude.");
      coordinates = firstLatitude ? [Number(labelled[4]), Number(labelled[2])] : [Number(labelled[2]), Number(labelled[4])];
    }
    }
  }
  if (!coordinates.every(Number.isFinite) || Math.abs(coordinates[0]) > 180 || Math.abs(coordinates[1]) > 90)
    fail("INVALID_COORDINATES", "Coordinates must be longitude,latitude in decimal degrees.");
  return coordinates;
}
function mainland(coordinates) {
  return coordinates[0] >= -5.3 && coordinates[0] <= 9.8 && coordinates[1] >= 41.3 && coordinates[1] <= 51.2;
}
function resourceBounds(coordinates) {
  const [west, south, east, north] = RESOURCE_BOUNDS;
  if (coordinates[0] < west || coordinates[0] > east || coordinates[1] < south || coordinates[1] > north)
    fail("OUTSIDE_COVERAGE", "Point is outside IGN's published resource bounds. The network covers France, including overseas departments; the bounds are not a worldwide coverage guarantee.");
}
function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason || new Error("Aborted")); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
}
async function upstream(url, signal) {
  // A stalled fetch previously consumed the entire nine-second request budget.
  // Allow at most ONE retry across all upstream calls in a consumer request.
  // Both attempts still use normal provider pacing and the outer deadline.
  for (;;) {
    const attempt = new AbortController();
    const abort = () => attempt.abort(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; attempt.abort(); }, 4000);
    let transient = false;
    try {
      return await upstreamAttempt(url, attempt.signal);
    } catch (error) {
      transient = timedOut || error.retryable === true || error instanceof TypeError;
      if (signal.aborted || !transient || retried.has(signal)) {
        if (timedOut && !signal.aborted) fail("UPSTREAM_TIMEOUT", "An IGN attempt exceeded four seconds; no retry budget remains.");
        throw error;
      }
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
    }
    retried.add(signal);
    await pause(500, signal);
  }
}
async function upstreamAttempt(url, signal) {
  // IGN documents separate per-IP limits: geocoding 50/s, routing 5/s.
  // Remain sequential and conservative: geocoding >=300ms, routing >=1100ms
  // per isolate. These local budgets do not claim a global per-IP guarantee.
  const geocoding = new URL(url).pathname === "/geocodage/search";
  const wait = Math.max(0, (geocoding ? nextGeocode : nextUpstream) - Date.now());
  if (wait) await pause(wait, signal);
  if (signal.aborted) throw new Error("Aborted");
  if (geocoding) nextGeocode = Date.now() + 300;
  else nextUpstream = Date.now() + 1100;
  const res = await fetch(url, { signal, redirect: "manual", headers: { "user-agent": UA, accept: "application/json" } });
  if (!res.ok) {
    if (res.status === 429) {
      const retry = Number(res.headers.get("retry-after"));
      nextRoute = Math.max(nextRoute, Date.now() + Math.max(5000, Number.isFinite(retry) ? Math.min(retry * 1000, 60000) : 5000));
      nextUpstream = Math.max(nextUpstream, nextRoute);
      nextGeocode = Math.max(nextGeocode, nextRoute);
    }
    await res.body?.cancel();
    const error = new Error(`IGN returned HTTP ${res.status}.`);
    error.code = res.status === 429 ? "UPSTREAM_RATE_LIMIT" : "UPSTREAM_HTTP";
    error.retryable = [502, 503, 504].includes(res.status);
    throw error;
  }
  const contentType = res.headers.get("content-type") || "";
  if (!/^application\/(?:json|[\w.-]+\+json)(?:;|$)/i.test(contentType)) {
    await res.body?.cancel();
    fail("UPSTREAM_FORMAT", "IGN did not return JSON.");
  }
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 512 * 1024) {
        await reader.cancel();
        fail("UPSTREAM_SIZE", "IGN response exceeded the 512 KiB ceiling.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { fail("UPSTREAM_FORMAT", "IGN returned invalid JSON."); }
}
function validFeature(f) {
  return f?.geometry?.type === "Point" && Array.isArray(f.geometry.coordinates) &&
    f.geometry.coordinates.length === 2 && f.geometry.coordinates.every(Number.isFinite) &&
    typeof f.properties?.score === "number" && Number.isFinite(f.properties.score) &&
    f.properties.score >= 0 && f.properties.score <= 1;
}
async function locate(raw, signal) {
  let coordinates = point(raw);
  if (coordinates) {
    resourceBounds(coordinates);
    return { input: raw, coordinates, label: raw, method: "coordinates", coordinate_note: /^geo:/i.test(raw) ? "Two-dimensional WGS84 geo URI: RFC 5870 specifies latitude,longitude; converted to the router's longitude,latitude order. Uncertainty is unspecified, not zero; no address, building entrance or coordinate accuracy is inferred." : "Explicit axis labels or N/S and E/W hemispheres determine axis order; hemispheres determine sign. Complete degree/minute/second values are converted to decimal degrees, rounded to 12 decimal places. Bare pairs are longitude,latitude. No axis order or place coordinates are inferred." };
  }
  if (/^[\d\s.,+;-]+$/.test(raw)) fail("INVALID_COORDINATES", "Use longitude,latitude, with a comma separator.");
  const query = raw.replace(/,\s*France\s*$/i, "").trim();
  if (!query) fail("INVALID_PARAMETER", "Supply a place before the country qualifier.");
  const poiAllowed = /,\s*France\s*$/i.test(raw) || /^(tour|aeroport|gare|musee|chateau|pont|parc|hopital|universite|basilique|cathedrale|hotel|station)\b/.test(nameKey(query));
  const key = normalized(query);
  const cached = geocodes.get(key);
  if (cached && Date.now() - cached.time < 3600000 &&
    (cached.value.method !== "IGN POI geocoding" || poiAllowed)) return { ...cached.value, input: raw };
  const url = new URL(`${ROOT}/geocodage/search`);
  url.search = new URLSearchParams({ q: query, limit: "5", index: "address" });
  let data = await upstream(url.href, signal);
  if (!Array.isArray(data.features)) fail("UPSTREAM_FORMAT", "IGN geocoder returned no feature list.");
  const candidates = data.features.filter(f => validFeature(f) && typeof f.properties.label === "string");
  const exact = candidates.filter(f => normalized(f.properties.label) === normalized(query));
  let chosen;
  let index = "address";
  const leadingPostal = /^(\d{5})\s+(.+)$/.exec(query);
  const trailingPostal = /^(.+?)\s+(\d{5})$/.exec(query);
  const postal = leadingPostal ? { code: leadingPostal[1], name: leadingPostal[2] } :
    trailingPostal ? { code: trailingPostal[2], name: trailingPostal[1] } : null;
  const municipalities = postal ? candidates.filter(f => f.properties._type === "address" &&
    f.properties.type === "municipality" && nameKey(f.properties.label) === nameKey(postal.name)) : [];
  let postalMunicipality = false;
  if (municipalities.length) {
    const verified = municipalities.filter(f => f.properties.postcode === postal.code && f.properties.score >= 0.8);
    if (verified.length !== 1) fail("AMBIGUOUS_LOCATION", "IGN did not uniquely verify the municipality and supplied postal code. Supply a verified French place or longitude,latitude.");
    chosen = verified[0];
    postalMunicipality = true;
  } else if (exact.length > 1) fail("AMBIGUOUS_LOCATION", "Several IGN locations have this name. Supply a full French address or longitude,latitude.");
  else if (exact.length === 1) chosen = exact[0];
  else if (candidates.length && candidates[0].properties.score >= 0.8 &&
    (!candidates[1] || candidates[0].properties.score - candidates[1].properties.score >= 0.1)) chosen = candidates[0];
  if (!chosen) {
    if (!poiAllowed) fail("AMBIGUOUS_LOCATION", "IGN could not verify a French address or municipality. For a landmark, supply its type or append ', France'; locations outside the French network are unsupported.");
    url.searchParams.set("index", "poi");
    data = await upstream(url.href, signal);
    if (!Array.isArray(data.features)) fail("UPSTREAM_FORMAT", "IGN POI geocoder returned no feature list.");
    const matches = data.features.filter(f => validFeature(f) && f.properties._type === "poi" &&
      [f.properties.toponym, ...(Array.isArray(f.properties.name) ? f.properties.name : [])]
        .some(name => typeof name === "string" && nameKey(name) === nameKey(query)));
    if (matches.length !== 1) fail("AMBIGUOUS_LOCATION", "IGN could not resolve this place uniquely. Supply a full French address or longitude,latitude.");
    chosen = matches[0];
    index = "poi";
  }
  const numberMatch = /^(\d+[a-z]*)(?:\s+(bis|ter|quater|quinquies|sexies|septies|octies|nonies))?(?=\s)/i.exec(query);
  const number = numberMatch ? numberMatch[1] + (numberMatch[2] || "") : null;
  if (number && !postalMunicipality && (index !== "address" || chosen.properties.type !== "housenumber" ||
    normalized(String(chosen.properties.housenumber)).replace(/\s+/g, "") !== normalized(number)))
    fail("AMBIGUOUS_LOCATION", "IGN did not verify the requested street number. Supply a verified address or longitude,latitude.");
  coordinates = chosen.geometry.coordinates;
  resourceBounds(coordinates);
  const value = {
    input: raw, query, coordinates,
    label: index === "address" ? chosen.properties.label : chosen.properties.toponym,
    method: index === "address" ? "IGN geocoding" : "IGN POI geocoding",
    geocoder_score: chosen.properties.score,
    ...(index === "address" && chosen.properties.type === "housenumber" ? {
      house_number: chosen.properties.housenumber,
      house_number_note: "Source house-number value. A parsed requested number, when present, must match after whitespace normalization; this is not an independently verified building entrance."
    } : {}),
    ...(postalMunicipality ? {
      postal_code: chosen.properties.postcode,
      municipality_code: chosen.properties.citycode,
      precision_note: "Source municipality representative point. The postal code qualifies the municipality; it does not select a postal district, address or building entrance."
    } : {}),
    source: url.href,
    attribution: index === "address" ? "Source: IGN Geoplateforme geocoding, Base Adresse Nationale. Licence Ouverte 2.0." : "Source: IGN Geoplateforme geocoding, BD TOPO named places. Licence Ouverte 2.0.",
    license: LICENCE,
    retrieved_at: new Date().toISOString(),
    data_as_of: null,
    update_note: "The geocoder does not supply its dataset update date in this response."
  };
  if (geocodes.size >= 128) geocodes.delete(geocodes.keys().next().value);
  geocodes.set(key, { time: Date.now(), value });
  return value;
}
function separation(a, b) {
  const rad = Math.PI / 180;
  const x = Math.sin((b[1] - a[1]) * rad / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin((b[0] - a[0]) * rad / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, x)));
}
function roadAttributes(step) {
  const name = step?.attributes?.name;
  if (name && typeof name === "object" && !Array.isArray(name)) return name;
  // Mainland responses sometimes contain truncated JSON strings. Only complete
  // objects can establish a road type; never reconstruct or guess missing text.
  if (typeof name === "string") {
    try {
      const value = JSON.parse(name);
      if (value && typeof value === "object" && !Array.isArray(value)) return value;
    } catch {}
  }
  return null;
}
async function route(origin, destination, signal) {
  const from = await locate(origin, signal);
  const to = await locate(destination, signal);
  const extended = !mainland(from.coordinates) || !mainland(to.coordinates);
  const url = new URL(`${ROOT}/navigation/itineraire`);
  url.search = new URLSearchParams({
    resource: "bdtopo-valhalla", start: from.coordinates.join(","), end: to.coordinates.join(","),
    profile: "car", optimization: "fastest", getSteps: "true", getBbox: "false",
    geometryFormat: "polyline", timeUnit: "second", distanceUnit: "meter"
  });
  if (Date.now() < nextRoute) fail("RATE_LIMIT", "IGN routing is paced at least 1.1 seconds per Worker isolate. Retry later.");
  nextRoute = Date.now() + 1100;
  const data = await upstream(url.href, signal);
  if (data.resource !== "bdtopo-valhalla" || data.timeUnit !== "second" || data.distanceUnit !== "meter" || data.profile !== "car" || data.optimization !== "fastest" || data.crs !== "EPSG:4326" || typeof data.resourceVersion !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.resourceVersion) || typeof data.duration !== "number" || !Number.isFinite(data.duration) || data.duration < 1 || data.duration > 1000000 || typeof data.distance !== "number" || !Number.isFinite(data.distance) || data.distance <= 0)
    fail("UPSTREAM_SCHEMA", "IGN returned an invalid driving-duration response.");
  const snappedFrom = typeof data.start === "string" ? point(data.start) : null;
  const snappedTo = typeof data.end === "string" ? point(data.end) : null;
  if (!snappedFrom || !snappedTo || separation(from.coordinates, snappedFrom) > 1000 || separation(to.coordinates, snappedTo) > 1000)
    fail("NO_NEARBY_ROAD", "An endpoint is more than 1 km from the routed IGN road network.");
  const asOf = new Date().toISOString();
  const versionTime = Date.parse(`${data.resourceVersion}T00:00:00Z`);
  if (!Number.isFinite(versionTime) || versionTime > Date.now() + 86400000 || Date.now() - versionTime > 120 * 86400000)
    fail("STALE_SOURCE", "The IGN road-network version is unavailable or older than 120 days.");
  const portionsComplete = Array.isArray(data.portions) && data.portions.length > 0 &&
    data.portions.every(p => Array.isArray(p?.steps) && p.steps.length > 0);
  const steps = Array.isArray(data.portions) ? data.portions.flatMap(p => Array.isArray(p?.steps) ? p.steps : []) : [];
  const typedSteps = steps.map(step => ({ step, attributes: roadAttributes(step) }));
  const measured = step => typeof step?.duration === "number" && Number.isFinite(step.duration) && step.duration >= 0 &&
    typeof step?.distance === "number" && Number.isFinite(step.distance) && step.distance >= 0;
  const complete = portionsComplete && typedSteps.every(({ step, attributes }) =>
    typeof attributes?.nature === "string" && attributes.nature.trim() && measured(step));
  const crossings = typedSteps.filter(({ attributes }) => typeof attributes?.nature === "string" &&
    /\b(bac|maritime|ferry)\b/.test(normalized(attributes.nature))).map(({ step, attributes }) => ({
    nature: attributes.nature, name: typeof attributes.cpx_toponyme === "string" ? attributes.cpx_toponyme : null,
    duration_seconds: measured(step) ? step.duration : null, distance_meters: measured(step) ? step.distance : null
  }));
  if (crossings.length) fail("FERRY_REQUIRED", "IGN's car route contains a ferry or maritime crossing. Its source total is not reported as a driving-only ETA; sailing schedules and waiting time are unavailable.", {
    source: url.href, as_of: asOf, data_as_of: data.resourceVersion, origin: from, destination: to,
    crossings, route_duration_seconds: data.duration, route_distance_meters: data.distance,
    attribution: `Source: IGN Geoplateforme, BD TOPO; network update ${data.resourceVersion}. Licence Ouverte 2.0.`, license: LICENCE
  });
  if (extended && !complete)
    fail("UPSTREAM_SCHEMA", "IGN road-step types or measurements are unavailable; no driving-only ETA was inferred.");
  const crossingCheck = complete ?
    "No ferry/maritime road nature in the returned IGN steps; not an independent verification of the network." :
    "Incomplete IGN road-step metadata: no crossing was identified in readable types, but ferry absence is unverified.";
  const duration = Math.round(data.duration);
  const clock = `${Math.floor(duration / 3600)}h ${Math.floor(duration % 3600 / 60)}m ${duration % 60}s`;
  return {
    status: "ok", duration, unit: "seconds",
    summary: `${duration} seconds (${clock}), ${(data.distance / 1000).toFixed(1)} km by IGN car routing from ${from.label} to ${to.label}. IGN BD TOPO estimate, network ${data.resourceVersion}; live traffic is not included.${complete ? "" : " Road-step metadata is incomplete; ferry absence is unverified."}`,
    source: url.href, as_of: asOf, data_as_of: data.resourceVersion,
    attribution: `Source: IGN Geoplateforme, BD TOPO; network update ${data.resourceVersion}. Licence Ouverte 2.0.`,
    license: LICENCE, modification: "Driving duration rounded to the nearest whole second; summary distance rounded to 0.1 km.",
    location_note: "Route uses the resolved IGN points shown below. No airport terminal or building entrance was inferred.",
    crossing_check: crossingCheck,
    origin: from, destination: to, source_duration_seconds: data.duration, distance_meters: data.distance,
    snapped_origin: snappedFrom, snapped_destination: snappedTo
  };
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return response({ status: "ok", miner: "telegraph-s2-france-eta", version: "1.4.7", intents: ["ROUTE_ETA_GENERAL"], coverage: "France including overseas departments on the IGN network; no worldwide coverage", resource_bounds: RESOURCE_BOUNDS, bounds_note: "Published resource envelope, not a guarantee of a nearby road.", coordinate_input: "Bare longitude,latitude, an explicitly labelled latitude/lat and longitude/lon/lng pair, unsigned decimal degrees with one N/S and one E/W hemisphere, or complete degrees/minutes/seconds with those hemispheres; either axis order. DMS uses a degree symbol, ASCII or Unicode prime marks, and minutes/seconds less than 60. Two-dimensional RFC 5870 geo:latitude,longitude URIs are accepted with an optional ;crs=wgs84; altitude, uncertainty and additional parameters are unsupported.", recovery: "At most one transient upstream retry per request; four-second attempts, 500ms backoff, nine-second total deadline. HTTP429 is not retried." });
    if (url.pathname === "/__last") return response({ status: "ok", requests: recent.slice() });
    if (url.pathname !== "/eta") return response({ status: "error", error: { code: "NOT_FOUND", message: "Use /eta." } }, 404);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" } });
    const started = Date.now();
    let locked = false;
    let output;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      if (request.method !== "GET") fail("METHOD", "Use a GET request with origin and destination query strings.");
      if (url.href.length > 2048) fail("INPUT_SIZE", "Request URL exceeds 2048 characters.");
      if ([...url.searchParams.keys()].some(k => !["origin", "destination"].includes(k))) fail("UNKNOWN_PARAMETER", "Only origin and destination are accepted.");
      const values = ["origin", "destination"].map(name => {
        if (url.searchParams.getAll(name).length !== 1) fail("MISSING_PARAMETER", `Supply exactly one ${name} query parameter.`);
        const value = url.searchParams.get(name).trim();
        if (!value || new TextEncoder().encode(value).length > 256 || /[\u0000-\u001f\u007f]/.test(value))
          fail("INVALID_PARAMETER", `${name} must be a nonempty string of at most 256 UTF-8 bytes.`);
        return value;
      });
      const key = JSON.stringify(values);
      const cached = memo.get(key);
      if (cached && Date.now() - cached.time < 10000) output = cached.value;
      else {
        if (busy) fail("BUSY", "One request is already using this Worker isolate. Retry later.");
        busy = true; locked = true;
        output = await route(...values, controller.signal);
        if (memo.size >= 64) memo.delete(memo.keys().next().value);
        memo.set(key, { time: Date.now(), value: output });
      }
    } catch (error) {
      output = {
        status: "error", confidence: 0,
        error: { code: controller.signal.aborted ? "TIMEOUT" : error.code || "UPSTREAM_UNAVAILABLE", message: controller.signal.aborted ? "IGN request exceeded the 9-second total timeout." : error.code ? error.message : "The IGN service could not be read." },
        summary: error.code === "FERRY_REQUIRED" ? error.message : "Driving ETA is unavailable for this request; no duration was estimated.",
        source: "https://data.geopf.fr/navigation/itineraire", as_of: new Date().toISOString(),
        ...(error.details || {})
      };
    } finally { clearTimeout(timeout); if (locked) busy = false; }
    recent.push({ status: output.status, code: output.error?.code || null, latency_ms: Date.now() - started, upstream_retries: retried.has(controller.signal) ? 1 : 0 });
    if (recent.length > 16) recent.shift();
    return response(output);
  }
};
