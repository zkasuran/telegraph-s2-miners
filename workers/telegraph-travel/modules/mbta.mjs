// Route IDs/names verified against api-v3.mbta.com/routes?filter[type]=0,1.
// Data use: MassDOT Developers License Agreement §§3.1, 4.1.
import STATIONS from "./stations.mjs";
import { assertCurrentTravelRequest } from "./current-request.mjs";
export const MBTA_URL = "https://api-v3.mbta.com/alerts?filter[route]=Red,Orange,Blue,Green-B,Green-C,Green-D,Green-E,Mattapan";
export const MBTA_CREDIT = "Data provided by MassDOT and the Massachusetts Bay Transportation Authority (MBTA).";
const ROUTES = ["Red", "Orange", "Blue", "Green-B", "Green-C", "Green-D", "Green-E", "Mattapan"];

// SHUTTLE is a published MBTA effect, distinct from SUSPENSION and station
// issues. Only explicit advisory-category wording selects it; this never
// establishes a replacement bus's arrival, route, or individual operation.
function shuttleAdvisoryRequested(raw) {
  return /\bshuttles?(?:\s+bus(?:es)?)?\s+advisor(?:y|ies)\b/i.test(raw);
}

// Keep every explicitly named Green Line branch. A multi-branch request must
// neither silently discard the later branch nor expand to all Green branches.
function greenBranchPatterns() {
  const list = "([bcde](?:\\s*(?:,|/|&|\\band\\b|\\bor\\b|\\+)\\s*[bcde])*)";
  return [
    new RegExp(`\\bgreen(?:\\s+line)?\\s+${list}(?:\\s+branch(?:es)?)?\\b`, "gi"),
    new RegExp(`\\bgreen(?:\\s+line)?\\s+branch(?:es)?\\s+${list}\\b`, "gi"),
    new RegExp(`\\b${list}\\s+branch(?:es)?\\b`, "gi")
  ];
}
function greenBranchesRequested(raw) {
  const patterns = greenBranchPatterns();
  return [...new Set(patterns.flatMap((pattern) => [...raw.matchAll(pattern)]
    .flatMap((match) => match[1].match(/\b[bcde]\b/gi) || [])))];
}

export function readTransit(raw) {
  // Only explicit MBTA parent station selectors qualify. Do not reinterpret
  // boarding stops, numeric IDs, URLs or free text as a whole station.
  if (!/\bmbta\b/i.test(raw) || !/\bplace-/i.test(raw)) return readTransitNames(raw);
  if (raw.length > 512) throw Object.assign(new Error("transit request too long"), { status: 400 });
  const selectors = [...raw.matchAll(/\b(?:station|stop)(?:\s+id\s*:?\s+|\s+)(place-[a-z0-9]{1,48})(?=$|\s|[?,.!;])/gi)];
  const reject = message => { throw Object.assign(new Error(message), { status: 422 }); };
  if (selectors.length !== 1 || (raw.match(/\bplace-/gi) || []).length !== 1)
    reject("Specify one exact MBTA parent station ID under station or stop");
  const match = selectors[0], station = STATIONS.stations.find(s => s.id === match[1]);
  if (!station) reject("Unknown MBTA parent station ID");
  const before = raw.slice(0, match.index), after = raw.slice(match.index + match[0].length);
  if (/\b(?:station|stop)\b/i.test(before + " " + after)) reject("Specify one MBTA station only");
  const resolved = readTransitNames(before + station.name + " station" + after);
  if (resolved?.station?.id !== station.id) reject("The parent station ID conflicts with the request");
  return {...resolved, raw};
}

function readTransitNames(raw) {
  if (!/\bmbta\b|\bboston\b.*\b(?:subway|red line|orange line|blue line|green line|mattapan)\b/i.test(raw)) return null;
  assertCurrentTravelRequest(raw, "MBTA subway");
  // This source is a current advisory snapshot, not a historical status feed.
  // Match the existing FAA current-only contract for past-tense status requests.
  if (/\b(?:tomorrow|yesterday|next week|last week)\b|\b\d{4}-\d{2}-\d{2}\b/i.test(raw)
      || /\b(?:was|were)\b[^?]*\b(?:closed|delayed|disrupted|suspended|cancelled|canceled)\b/i.test(raw)) throw Object.assign(new Error("Only current MBTA subway advisories are supported"), { status: 422 });
  if (raw.length > 512) throw Object.assign(new Error("transit request too long"), { status: 400 });
  // Resolve only exact published station names; never infer station identity
  // from a model or silently answer about the entire line instead.
  const normalized = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  let matches = STATIONS.stations.map((s) => {
    const name = s.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (ROUTES.includes(s.name) && !new RegExp(`\\b${name}\\s+(?:station|stop)\\b|\\bat\\s+${name}\\b`, "i").test(normalized)) return null;
    const match = new RegExp(`(?:^|\\b)${name}(?:\\b|$)`, "i").exec(normalized);
    return match ? { station: s, start: match.index, end: match.index + match[0].length } : null;
  }).filter(Boolean);
  matches = matches.filter((m) => !matches.some((other) => other.start <= m.start && other.end >= m.end && other.end - other.start > m.end - m.start));
  if (new Set(matches.map((m) => m.station.name)).size > 1) throw Object.assign(new Error("Provide one MBTA subway station, not multiple stations"), { status: 422 });
  matches = matches.map((m) => m.station);
  if (matches.length > 1) matches = matches.filter((s) => s.routes.some((r) => new RegExp(`\\b${r}\\b`, "i").test(raw)));
  if (matches.length > 1) throw Object.assign(new Error("Ambiguous MBTA station name; provide its subway branch"), { status: 422 });
  const station = matches[0] && (/\b(?:station|stop|at)\b/i.test(raw) || !ROUTES.includes(matches[0].name)) ? matches[0] : null;
  const transportText = shuttleAdvisoryRequested(raw)
    ? raw.replace(/\bshuttles?\s+bus(?:es)?\s+advisor(?:y|ies)\b/gi, "shuttle advisories")
    : raw;
  const unsupported = /\b(?:flight|commuter|bus|ferry)\b/i.test(transportText) || /\bairport\b/i.test(raw) && station?.name !== "Airport";
  if (unsupported) throw Object.assign(new Error("Only MBTA subway lines/stations are supported; bus, commuter rail, ferry and mixed-airport queries are not supported"), { status: 422 });
  // "Red Line station closures" names an alert category, not an unnamed
  // station. A remaining station selector still requires an exact identity.
  const identityText = raw.replace(/(^|\b(?:mbta|boston|line|branch(?:es)?|network|subway|red|orange|blue|mattapan|Green-[BCDE]|any|active|current|ongoing|reported|published|or|and)(?:\s*[:;-]\s*|\s+))(?:stations?|stops?)\s+clos(?:ed|ures?)\b|\bclosed\s+(?:stations?|stops?)\b/gi, "$1");
  if (/\b(?:station|stop)\b/i.test(identityText) && !station) throw Object.assign(new Error("No exact supported MBTA subway station identified"), { status: 422 });
  // Whole-line advisories also contain station/direction-specific entities.
  // Without direction/platform/train identity resolution they cannot answer a
  // qualified line request any more than a qualified station request.
  if (/\b(?:(?:in|out|north|south|east|west)[ -]?bound|platform|track|train\s*\d+)\b|\bdirection(?:[ _-]id)?\s*[:=]?\s*\d+\b/i.test(raw)) throw Object.assign(new Error("Line/station advisories are supported; a specific direction, platform or train is not established"), { status: 422 });
  const routeText = station ? normalized.replace(new RegExp(station.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "") : raw;
  let routes = ROUTES.filter((id) => new RegExp(`\\b${id}\\b`, "i").test(routeText));
  const branches = greenBranchesRequested(routeText);
  if (branches.length) routes.push(...branches.map((branch) => "Green-" + branch.toUpperCase()));
  else if (/\bgreen(?:\s+line)?\b/i.test(routeText) && !routes.some((r) => r.startsWith("Green-"))) routes.push(...ROUTES.filter((r) => r.startsWith("Green-")));
  routes = [...new Set(routes)];
  // A recognized route/station does not license ignoring a second, unmatched
  // selector. Remove only the identities resolved above, then reject leftover
  // explicit station/line/branch selectors instead of borrowing known notices.
  let unresolved = normalized;
  if (station) unresolved = unresolved.replace(new RegExp(`(?:\\bat\\s+)?(?:^|\\b)${station.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\b|$)(?:\\s+(?:station|stop)\\b)?`, "i"), "");
  for (const pattern of greenBranchPatterns()) unresolved = unresolved.replace(pattern, "");
  // An exact branch ID may take the same route noun as Red or Blue.
  unresolved = unresolved.replace(/\bGreen-[BCDE](?:\s+(?:branch(?:es)?|lines?))?\b|\b(?:red|orange|blue|mattapan)(?:\s+lines?)?\b|\bgreen(?:\s+line)?\b/gi, "");
  const selectorText = unresolved.replace(/\bat\s+(?:present|the\s+moment)\b|\ball\s+lines\b/gi, "");
  if (/\bat\s+[a-z0-9]/i.test(selectorText)) throw Object.assign(new Error("An unmatched MBTA subway station selector was requested; provide one exact supported station"), { status: 422 });
  // Network/all-lines wording does not license discarding an unresolved line
  // or branch and returning unrelated notices for the whole MBTA network.
  if (/\blines?\b|\bbranch(?:es)?\b/i.test(selectorText)) throw Object.assign(new Error("An unmatched subway line or branch was requested; every named route must be supported"), { status: 422 });
  if (station) {
    if (!branches.length && /\bgreen(?:\s+line)?\b/i.test(routeText) && !/\bGreen-[BCDE]\b/i.test(routeText)) {
      if (!station.routes.some((r) => r.startsWith("Green-"))) throw Object.assign(new Error("The requested Green Line does not serve the identified MBTA station"), { status: 422 });
      routes = routes.filter((r) => !r.startsWith("Green-") || station.routes.includes(r));
    }
    if (routes.length && routes.some((r) => !station.routes.includes(r))) throw Object.assign(new Error("The requested subway line does not serve the identified MBTA station"), { status: 422 });
    return { raw, routes: routes.length ? routes : station.routes, station };
  }
  if (!routes.length && !/\b(?:network|subway|all lines)\b/i.test(raw)) throw Object.assign(new Error("Specify an MBTA subway line or MBTA subway network"), { status: 422 });
  return { raw, routes: routes.length ? routes : ROUTES };
}

export function periodBounds(period) {
  const parse = (value, fallback) => {
    if (value === null || value === undefined) return fallback;
    if (typeof value !== "string" || !/(?:Z|[+-]\d\d:\d\d)$/.test(value)) throw new Error("MBTA validity timestamp lacks timezone");
    const n = Date.parse(value);
    if (!Number.isFinite(n)) throw new Error("Invalid MBTA validity timestamp");
    return n;
  };
  const start = parse(period.start, -Infinity), end = parse(period.end, Infinity);
  if (end <= start) throw new Error("Invalid MBTA validity interval");
  return { start, end };
}

export function periodActive(period, at) {
  const { start, end } = periodBounds(period);
  return start <= at && at < end;
}

export function parseMbta(text) {
  const body = JSON.parse(text);
  if (!Array.isArray(body.data) || body.errors || body.links?.next) throw new Error("Incomplete MBTA advisory response");
  const ids = new Set();
  for (const row of body.data) {
    const a = row.attributes;
    if (row.type !== "alert" || !row.id || ids.has(row.id) || !a || typeof a.header !== "string" || !a.header || typeof a.effect !== "string" || !Array.isArray(a.active_period) || !a.active_period.length || !Array.isArray(a.informed_entity)) throw new Error("Malformed MBTA advisory");
    ids.add(row.id);
    if (a.closed_timestamp && (typeof a.closed_timestamp !== "string" || !/(?:Z|[+-]\d\d:\d\d)$/.test(a.closed_timestamp) || !Number.isFinite(Date.parse(a.closed_timestamp)))) throw new Error("Invalid MBTA closed timestamp");
    a.active_period.forEach((period) => {
      // The publisher resets a closed notice's interval to Unix epoch zero.
      // Observed on alert 1045515. This sentinel cannot make an open notice
      // valid, and a closed notice must never be active or upcoming.
      if (a.closed_timestamp && Date.parse(period.start) === 0 && Date.parse(period.end) === 0) return;
      periodBounds(period);
    });
  }
  return body.data;
}

export async function fetchMbtaSource(ua) {
  const response = await fetch(MBTA_URL, { headers: { "user-agent": ua, accept: "application/vnd.api+json" }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`MBTA HTTP ${response.status}`);
  const json = await response.text();
  if (json.length > 1000000) throw new Error("MBTA response too large");
  parseMbta(json);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  const sha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  return { kind: "mbta", json, sha256, url: MBTA_URL, at: Date.now() };
}

export function transitAnswer(sel, feed, at = Date.now(), includeSource = false) {
  const mode = sel.mode === "commuter-rail" ? "commuter-rail" : "subway";
  const scope = transitEventScope(sel.raw, sel.station);
  const selected = parseMbta(feed.json).filter((row) => row.attributes.informed_entity.some((e) => matchesTransitEntity(sel, e)));
  const convert = (row) => {
    const a = row.attributes;
    return { id: row.id, effect: a.effect, header: a.header, description: a.description,
      active_period: a.active_period, active_period_utc: a.active_period.map((p) => ({ start: p.start == null ? null : new Date(Date.parse(p.start)).toISOString(), end: p.end == null ? null : new Date(Date.parse(p.end)).toISOString() })),
      routes: [...new Set(a.informed_entity.map((e) => e.route).filter((r) => sel.routes.includes(r)))],
       informed_entity: a.informed_entity, updated_at: a.updated_at,
      ...(a.closed_timestamp ? { closed_timestamp: a.closed_timestamp } : {}),
      active: !a.closed_timestamp && a.active_period.some((p) => periodActive(p, at)),
      source_url: `https://api-v3.mbta.com/alerts/${row.id}` };
  };
  const advisories = selected.map(convert);
  // Notices and extra service do not establish a disruption. All other effects
  // retain their published scope; station issues are not line-wide suspension.
  const serviceActive = advisories.filter((a) => a.active && !["NOTICE", "EXTRA_SERVICE"].includes(a.effect));
  if (serviceActive.some((a) => a.effect === "UNKNOWN_EFFECT")) throw new Error("MBTA advisory has unknown effect; disruption cannot be determined");
  const inScope = (a) => scope.effects === null || scope.effects.includes(a.effect);
  const active = serviceActive.filter(inScope);
  const otherActive = serviceActive.filter((a) => !inScope(a));
  const upcoming = advisories.filter((a) => inScope(a) && !a.active && !a.closed_timestamp && a.active_period.some((p) => periodBounds(p).start > at));
  const disrupted = active.length > 0;
  const reason = active.length ? active.map((a) => a.header).join(" ") : `No active ${scope.label} advisory is published for the checked MBTA ${sel.station ? mode + " station and selected lines" : mode + " lines"}.`;
  const status = active.length === 1 ? active[0].effect : disrupted ? "MBTA disruption reported" : scope.effects ? "No requested MBTA advisory reported" : "No MBTA disruption reported";
  const summary = `Status: ${status}. ${sel.station ? `Station: ${sel.station.name}. ` : ""}Route: MBTA ${sel.routes.join(", ")}. Reason: ${reason} ${otherActive.length ? `${otherActive.length} other active service-affecting advisories listed separately; this result is limited to the requested ${scope.label} category. ` : ""}${upcoming.length ? `${upcoming.length} future advisories listed separately. ` : ""}Source: MBTA, fetched ${new Date(feed.at).toISOString()}. Advisory scope can be station/direction-specific; individual train arrival is not established.${feed.refresh_error ? " Refresh failed; source is within the five-minute freshness limit." : ""}`;
  return { intent: "TRAVEL_DISRUPTION_GENERAL", route_or_flight: sel.raw,
    disrupted, status, delay_minutes: null,
    reason, summary, answer: summary, signal: summary, verdict: disrupted ? "Disrupted" : "No disruption reported",
    source: "MBTA V3 public service alerts", source_url: feed.url, source_sha256: feed.sha256, attribution: MBTA_CREDIT,
    checked_at: new Date(feed.at).toISOString(), source_age_seconds: Math.max(0, Math.floor((at - feed.at) / 1000)),
    source_state: feed.refresh_error ? "recent-source-fallback" : "verified-snapshot", ...(feed.refresh_error ? { source_refresh_error: feed.refresh_error } : {}),
      as_of: new Date(at).toISOString(), routes: sel.routes, active_advisories: active, upcoming_advisories: upcoming,
     ...(scope.effects ? { checked_effects: scope.effects, other_active_advisories: otherActive } : {}),
     ...(sel.station ? { station: { id: sel.station.id, name: sel.station.name, source_url: `https://api-v3.mbta.com/stops/${sel.station.id}`, identity_snapshot_at: sel.station.identity_snapshot_at || STATIONS.fetched_at, identity_source_sha256: sel.station.identity_source_sha256 || STATIONS.sources_sha256 }, checked_scope: "station-and-selected-lines" } : {}),
    informational_advisories: advisories.filter((a) => a.active && ["NOTICE", "EXTRA_SERVICE"].includes(a.effect)),
    ...(advisories.some((a) => a.closed_timestamp) ? { closed_advisories: advisories.filter((a) => a.closed_timestamp) } : {}),
    confidence: feed.refresh_error ? 0.8 : 0.9,
    ...(includeSource ? { source_json: feed.json } : {}) };
}

// These are the public MBTA effect enums, not deductions from advisory prose.
// Preserve broad status unless the request explicitly names these categories.
export function transitEventScope(raw = "", station = null) {
  const effects = [];
  const labels = [];
  if (/\b(?:suspensions?|suspended)\b|\bno[- ]service\s+advisor(?:y|ies)\b/i.test(raw)) { effects.push("SUSPENSION", "NO_SERVICE"); labels.push("suspension/no-service"); }
  // Canonical questions need not put "station" next to "closed". Resolve the
  // exact official station first, then scope its whole-station closure query.
  // A component closure (stairs/entrance/lift/etc.) is not a whole-station one.
  const component = /\b(?:stairs?|staircases?|escalators?|elevators?|lifts?|entrances?|exits?|platforms?|tracks?|ramps?|passageways?|footbridges?|bridges?)\b/i.test(raw);
  const stationClosure = /\b(?:stations?|stops?)\s+clos(?:ed|ures?)\b|\bclosed\s+(?:stations?|stops?)\b/i.test(raw)
    || (station && /\bclos(?:ed|ures?)\b/i.test(raw) && !component);
  if (stationClosure) { effects.push("STATION_CLOSURE", "STOP_CLOSURE"); labels.push("station/stop closure"); }
   // Only explicit advisory-category requests select DELAY/CANCELLATION here.
   // A general delay question can include suspension or replacement service;
   // do not turn that broad question into a claim about individual trains.
    if (/\badvisor(?:y|ies)\b/i.test(raw)) {
      if (/\bdelays?\b/i.test(raw)) { effects.push("DELAY"); labels.push("delay"); }
      if (/\bcancellations?\b/i.test(raw)) { effects.push("CANCELLATION"); labels.push("cancellation"); }
      if (shuttleAdvisoryRequested(raw)) { effects.push("SHUTTLE"); labels.push("shuttle"); }
   }
  const broad = !effects.length || /\b(?:all|any|other)\s+(?:MBTA\s+)?(?:disruptions?|service[- ]affecting\s+advisories)\b|\b(?:or|and)\s+(?:(?:otherwise|also)\s+)?disrupted\b/i.test(raw);
  return { effects: broad ? null : effects, label: broad ? "service-affecting" : labels.join(" or ") };
}

export function matchesTransitEntity(sel, entity) {
  if (!sel.station) return sel.routes.includes(entity.route);
  const stationStop = sel.station.stop_ids.includes(entity.stop);
  const route = entity.route ? sel.routes.includes(entity.route) : stationStop || [0, 1].includes(entity.route_type);
  return route && (!entity.stop || stationStop);
}
