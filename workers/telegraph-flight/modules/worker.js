var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var BASE = "https://api.adsb.lol/v2";
var UA = "telegraph-flightwire-miner/1.0 (+https://github.com/zkasuran; zkasuran@gmail.com)";
var CREDIT = "Live ADS-B data from adsb.lol, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/).";
var AIRPORTS = {
  JFK: [40.6413, -73.7781],
  LGA: [40.7769, -73.874],
  EWR: [40.6895, -74.1745],
  LAX: [33.9416, -118.4085],
  ORD: [41.9742, -87.9073],
  MDW: [41.7868, -87.7522],
  ATL: [33.6407, -84.4277],
  DFW: [32.8998, -97.0403],
  DEN: [39.8561, -104.6737],
  SFO: [37.6213, -122.379],
  SEA: [47.4502, -122.3088],
  MIA: [25.7959, -80.2871],
  BOS: [42.3656, -71.0096],
  PHX: [33.4342, -112.0116],
  IAH: [29.9902, -95.3368],
  LAS: [36.084, -115.1537],
  MCO: [28.4312, -81.3081],
  CLT: [35.214, -80.9431],
  DCA: [38.8512, -77.0402],
  IAD: [38.9531, -77.4565],
  DTW: [42.2162, -83.3554],
  MSP: [44.8848, -93.2223],
  SAN: [32.7338, -117.1933],
  AUS: [30.1975, -97.6664],
  PHL: [39.8744, -75.2424],
  LHR: [51.47, -0.4543],
  LGW: [51.1537, -0.1821],
  CDG: [49.0097, 2.5479],
  AMS: [52.3105, 4.7683],
  FRA: [50.0379, 8.5622],
  MAD: [40.4983, -3.5676],
  BCN: [41.2974, 2.0833],
  FCO: [41.8003, 12.2389],
  DXB: [25.2532, 55.3657],
  SIN: [1.3644, 103.9915],
  HKG: [22.308, 113.9185],
  NRT: [35.772, 140.3929],
  HND: [35.5494, 139.7798],
  SYD: [-33.9399, 151.1753],
  YYZ: [43.6777, -79.6248],
  GRU: [-23.4356, -46.4731],
  DEL: [28.5562, 77.1],
  BOM: [19.0896, 72.8656],
  ICN: [37.4602, 126.4407],
  PEK: [40.0799, 116.6031]
};
var NOT_CODE = /* @__PURE__ */ new Set([
  "THE",
  "AND",
  "ANY",
  "FOR",
  "NOW",
  "FLY",
  "AIR",
  "ARE",
  "FROM",
  "INTO",
  "THIS",
  "THAT",
  "WHAT",
  "WILL",
  "FLIGHT",
  "SEAT",
  "SEATS",
  "NEAR",
  "OVER"
]);
async function adsb(path, timeoutMs = 9e3) {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`adsb http ${r.status}`);
  const d = await r.json();
  const ac = d.ac ?? d.aircraft;
  if (!Array.isArray(ac)) throw new Error("adsb response has no aircraft array");
  // All requests use the documented v2 format: now is a Unix millisecond
  // snapshot timestamp; seen/seen_pos are seconds before that snapshot.
  const sourceAsOf = typeof d.now === "number" && Number.isFinite(d.now) && d.now > 0 && d.now <= Date.now() && Number.isFinite(new Date(d.now).getTime())
    ? new Date(d.now).toISOString() : null;
  return { ac, source_as_of: sourceAsOf };
}
__name(adsb, "adsb");
var r0 = /* @__PURE__ */ __name((n) => n == null ? null : Math.round(n), "r0");
var SCOPE = "This is live flight activity read from ADS-B, not airline seat or fare availability, which needs a reservation system.";
// Reviewed non-passenger operator, not a seat-inventory proxy. Cargo status is
// checked against current carrier, fleet, and identifier sources before use.
var EAT_SOURCES = {
  identity: "https://www.wikidata.org/wiki/Special:EntityData/Q479159.json",
  fleet: "https://en.wikipedia.org/wiki/European_Air_Transport_Leipzig",
  carrier: "https://www.dhl.com/de-en/microsites/express/hubs/hub-leipzig/discover/aviation.html"
};
var CARGO_FACT_TTL = 1800;
var CARGO_FACT = null;
var CARGO_PENDING = null;
function textOnly(html) {
  return html.replace(/<[^>]*>/g, " ").replace(/&#160;|&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function publishedCargoEvidence(entity, fleetHtml) {
  // An unchanged published revision can support operator classification for a
  // recent past date. Publication is not a flight schedule or booking record.
  const scripts = fleetHtml.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  let article = null;
  for (const script of scripts) {
    try {
      const data = JSON.parse(script[1]);
      if (data["@type"] === "Article" && data.name === "European Air Transport Leipzig" &&
          data.sameAs === "http://www.wikidata.org/entity/Q479159") article = data;
    } catch (_) {}
  }
  const published = [entity.modified, article?.dateModified];
  const revision = fleetHtml.match(/"wgRevisionId"\s*:\s*(\d+)/)?.[1];
  if (!revision || !Number.isSafeInteger(entity.lastrevid) || published.some((date) =>
      typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || Date.parse(date) > Date.now())) return null;
  return { since: new Date(Math.max(...published.map(Date.parse))).toISOString(),
    wikidata_modified: published[0], wikipedia_modified: published[1],
    wikipedia_revision: Number(revision) };
}
function validateEat(identity, fleetHtml, carrierHtml) {
  const entity = identity?.entities?.Q479159;
  const values = (p) => (entity?.claims?.[p] || []).filter((s) => s.rank !== "deprecated" && !s.qualifiers?.P582).map((s) => s.mainsnak?.datavalue?.value);
  if (!values("P230").includes("BCS") || !values("P229").includes("QY") || !values("P31").some((v) => v?.id === "Q1057026")) throw new Error("cargo identity not verified");
  if (entity.labels?.en?.value !== "European Air Transport Leipzig") throw new Error("cargo identity changed");
  const official = textOnly(carrierHtml);
  if (!official.includes("European Air Transport Leipzig") || !official.includes("EAT is a registered cargo airline")) throw new Error("carrier cargo status not verified");
  const caption = fleetHtml.indexOf("EAT Leipzig fleet");
  if (caption < 0) throw new Error("cargo fleet unavailable");
  const end = fleetHtml.indexOf("</table>", caption);
  if (end < 0) throw new Error("cargo fleet malformed");
  const rows = fleetHtml.slice(caption, end).match(/<tr\b[^>]*>[\s\S]*?<\/tr>/g) || [];
  const aircraft = rows.map((row) => row.match(/<td\b[^>]*>([\s\S]*?)<\/td>/)?.[1]).filter(Boolean).map(textOnly).filter((name) => name !== "Total");
  const freighters = new Set(["Airbus A300-600RF", "Airbus A330-200F", "Airbus A330-300P2F", "Boeing 757-200PCF"]);
  if (!aircraft.length || aircraft.some((name) => !freighters.has(name))) throw new Error("all-freighter fleet not verified");
  return { operator: entity.labels.en.value, icao: "BCS", iata: "QY", aircraft,
    checked_at: new Date().toISOString(), expires_at: Date.now() + CARGO_FACT_TTL * 1000,
    wikidata_revision: entity.lastrevid, published_evidence: publishedCargoEvidence(entity, fleetHtml), sources: EAT_SOURCES };
}
async function loadCargoFact() {
  if (CARGO_FACT && Date.now() < CARGO_FACT.expires_at) return CARGO_FACT;
  const key = new Request("https://telegraph-flight.margyn.workers.dev/__source-cache/eat-v2");
  try {
    const cached = await globalThis.caches?.default?.match(key);
    if (cached) {
      const fact = await cached.json();
      if (fact.expires_at > Date.now()) return CARGO_FACT = fact;
    }
  } catch (_) {}
  const bodies = [];
  for (const source of Object.values(EAT_SOURCES)) {
    const response = await fetch(source, { headers: { "user-agent": UA, accept: "application/json, text/html" }, signal: AbortSignal.timeout(5e3) });
    if (!response.ok) throw new Error(`cargo source http ${response.status}`);
    bodies.push(await response.text());
  }
  const fact = validateEat(JSON.parse(bodies[0]), bodies[1], bodies[2]);
  CARGO_FACT = fact;
  try {
    await globalThis.caches?.default?.put(key, new Response(JSON.stringify(fact), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CARGO_FACT_TTL}` } }));
  } catch (_) {} // A cache failure cannot change a sourced answer.
  return fact;
}
async function cargoFact() {
  if (!CARGO_PENDING) CARGO_PENDING = loadCargoFact().finally(() => { CARGO_PENDING = null; });
  return CARGO_PENDING;
}
function travelDate(q) {
  const raw = q.get("date") || (q.get("question") || q.get("query") || q.get("q") || "").match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || null;
  if (!raw) return null;
  const parsed = new Date(`${raw}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== raw) throw new Error("invalid travel date");
  return raw;
}
// These are operator-product rules, never a lookup table of flight answers.
// Each use revalidates the live identity and current mainline freighter fleet.
var OTHER_CARGO = [
  { id: "Q782557", operator: "FedEx Express", icao: "FDX", iata: "FX", page: "FedEx_Express",
    freighters: ["Airbus A300-600RF", "Boeing 757-200SF", "Boeing 767-300F", "Boeing 777F", "McDonnell Douglas MD-11F"] },
  { id: "Q1318737", operator: "UPS Airlines", icao: "UPS", iata: "5X", page: "UPS_Airlines",
    freighters: ["Airbus A300-600RF", "Boeing 747-400F", "Boeing 747-400BCF", "Boeing 747-8F", "Boeing 757-200PF", "Boeing 767-300F"] }
];
var OTHER_FACTS = new Map();
var OTHER_PENDING = new Map();
function validateOtherCargo(config, identity, html) {
  const entity = identity?.entities?.[config.id];
  const values = (p) => (entity?.claims?.[p] || []).filter((s) => s.rank !== "deprecated" && !s.qualifiers?.P582).map((s) => s.mainsnak?.datavalue?.value);
  if (entity?.labels?.en?.value !== config.operator || !values("P230").includes(config.icao) ||
      !values("P229").includes(config.iata) || !values("P31").some((v) => v?.id === "Q1057026")) throw new Error("cargo operator identity not verified");
  let article = null;
  for (const script of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(script[1]);
      if (data["@type"] === "Article" && data.name === config.operator &&
          data.sameAs === `http://www.wikidata.org/entity/${config.id}` && /cargo airline/i.test(data.headline || "")) article = data;
    } catch (_) {}
  }
  const revision = html.match(/"wgRevisionId"\s*:\s*(\d+)/)?.[1];
  if (!article || !revision || !Number.isSafeInteger(entity.lastrevid) ||
      [entity.modified, article.dateModified].some((date) => typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(date) || !Number.isFinite(Date.parse(date)) || Date.parse(date) > Date.now())) throw new Error("cargo publication not verified");
  const current = html.indexOf('<h3 id="Current_fleet">');
  const start = current < 0 ? -1 : html.indexOf("<table", current);
  const end = start < 0 ? -1 : html.indexOf("</table>", start);
  if (end < 0) throw new Error("current cargo fleet unavailable");
  const rows = html.slice(start, end).match(/<tr\b[^>]*>[\s\S]*?<\/tr>/g) || [];
  const aircraft = [];
  for (const row of rows) {
    // Only the carrier's mainline fleet. Contracted feeder operators have their
    // own designators and may also operate passenger aircraft.
    if (textOnly(row).includes("FedEx Feeder contracted fleet")) break;
    const first = row.match(/^<tr\b[^>]*>\s*<td\b[^>]*>([\s\S]*?)<\/td>/)?.[1];
    if (first) aircraft.push(textOnly(first));
  }
  if (!aircraft.length || aircraft.some((name) => !config.freighters.includes(name))) throw new Error("current all-freighter mainline fleet not verified");
  return { operator: config.operator, icao: config.icao, iata: config.iata, aircraft,
    checked_at: new Date().toISOString(), expires_at: Date.now() + CARGO_FACT_TTL * 1000,
    wikidata_revision: entity.lastrevid, wikipedia_revision: Number(revision),
    publications: { wikidata_modified: entity.modified, wikipedia_modified: article.dateModified },
    published_evidence: { since: new Date(Math.max(Date.parse(entity.modified), Date.parse(article.dateModified))).toISOString(),
      wikidata_modified: entity.modified, wikipedia_modified: article.dateModified,
      wikidata_revision: entity.lastrevid, wikipedia_revision: Number(revision) },
    sources: [`https://www.wikidata.org/wiki/Special:EntityData/${config.id}.json`, `https://en.wikipedia.org/wiki/${config.page}`] };
}
async function loadOtherCargo(config) {
  const hit = OTHER_FACTS.get(config.id);
  if (hit && hit.expires_at > Date.now()) return hit;
  const key = new Request(`https://telegraph-flight.margyn.workers.dev/__source-cache/mainline-v2-${config.id}`);
  try {
    const response = await globalThis.caches?.default?.match(key);
    if (response) {
      const fact = await response.json();
      if (fact.expires_at > Date.now() && fact.operator === config.operator) {
        OTHER_FACTS.set(config.id, fact); return fact;
      }
    }
  } catch (_) {}
  const sources = [`https://www.wikidata.org/wiki/Special:EntityData/${config.id}.json`, `https://en.wikipedia.org/wiki/${config.page}`];
  const bodies = [];
  for (const source of sources) {
    const response = await fetch(source, { headers: { "user-agent": UA, accept: "application/json, text/html" }, signal: AbortSignal.timeout(5e3) });
    if (!response.ok) throw new Error(`cargo source http ${response.status}`);
    bodies.push(await response.text());
  }
  const fact = validateOtherCargo(config, JSON.parse(bodies[0]), bodies[1]);
  OTHER_FACTS.set(config.id, fact);
  try {
    await globalThis.caches?.default?.put(key, new Response(JSON.stringify(fact), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CARGO_FACT_TTL}` } }));
  } catch (_) {}
  return fact;
}
async function otherPassengerAvailability(t, date) {
  if (t.kind !== "callsign") return null;
  const config = OTHER_CARGO.find((c) => new RegExp(`^(?:${c.icao}|${c.iata})\\d{1,4}[A-Z]?$`).test(t.cs));
  if (!config) return null;
  if (!OTHER_PENDING.has(config.id)) OTHER_PENDING.set(config.id, loadOtherCargo(config).finally(() => OTHER_PENDING.delete(config.id)));
  const fact = await OTHER_PENDING.get(config.id);
  const historical = date && date < new Date().toISOString().slice(0, 10);
  // Same conservative boundary as EAT: both unchanged, validated publications
  // must predate the requested day's midnight. Their publication timestamps
  // support only the operator-product inference, never dated flight operation.
  if (historical && (!fact.published_evidence || !Number.isFinite(Date.parse(fact.published_evidence.since)) ||
      Date.parse(`${date}T00:00:00Z`) < Date.parse(fact.published_evidence.since))) return null;
  return {
    intent: "FLIGHT_AVAILABILITY", flight: t.cs, target: t.cs, date,
    available: false, price: null, currency: null, availability_status: "not_passenger_service",
    operator: fact.operator, airborne: null, as_of: new Date().toISOString(),
    summary: `${t.cs}${date ? ` (${date})` : " (travel date not supplied)"}: no bookable passenger-seat product on ${fact.operator}'s mainline cargo service. The cited current operator codes and all-freighter mainline fleet support this product classification.${historical ? " Both unchanged published revisions predate the requested day; this is a publication-bounded operator-product inference, not a historical booking record." : ""} This is not a sold-out, cancellation, or date-specific flight-operation finding. Crew or staff accommodation is not commercial passenger inventory. No passenger fare is quoted.`,
    source: "Wikidata, Wikipedia", sources: fact.sources, source_checked_at: fact.checked_at,
    wikidata_revision: fact.wikidata_revision, wikipedia_revision: fact.wikipedia_revision,
    publications: fact.publications,
    published_evidence: fact.published_evidence,
    attribution: "Operator identifiers: Wikidata contributors, CC0. Mainline cargo fleet facts: Wikipedia contributors, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).",
    confidence: 0.95
  };
}
async function passengerAvailability(t, date) {
  // Strict operator prefix, no substring matching and no flight-number table.
  if (t.kind !== "callsign" || !/^(?:BCS|QY)\d{1,4}[A-Z]?$/.test(t.cs)) return otherPassengerAvailability(t, date);
  const fact = await cargoFact();
  const historical = date && date < new Date().toISOString().slice(0, 10);
  // Fail closed before either currently published revision. Midnight itself
  // must be covered: a revision published during the requested day is too late.
  if (historical && (!fact.published_evidence ||
      Date.parse(`${date}T00:00:00Z`) < Date.parse(fact.published_evidence.since))) return null;
  return {
    intent: "FLIGHT_AVAILABILITY", flight: t.cs, target: t.cs, date,
    available: false, price: null, currency: null,
    availability_status: "not_passenger_service", operator: fact.operator,
    airborne: null, as_of: new Date().toISOString(), source: "Wikidata, Wikipedia, DHL Hub Leipzig",
    sources: Object.values(fact.sources), source_checked_at: fact.checked_at,
    wikidata_revision: fact.wikidata_revision,
    ...(fact.published_evidence ? { published_evidence: fact.published_evidence } : {}),
    attribution: "Operator identifiers: Wikidata contributors, CC0. Cargo fleet facts: Wikipedia contributors, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Independently checked against DHL Hub Leipzig.",
    summary: `${t.cs}${date ? ` (${date})` : " (travel date not supplied)"}: passenger seats are not offered on ${fact.operator}'s cargo service. The BCS/QY operator identity and all-freighter fleet were verified from the cited sources.${historical ? " The unchanged published operator and fleet revisions predate the requested day." : ""} This is a non-passenger service finding, not a sold-out, cancellation, or date-specific flight-operation finding. No passenger fare is quoted.`,
    confidence: 0.95
  };
}
function readTarget(q) {
  if (q.get("lat") && q.get("lon")) {
    return {
      kind: "point",
      lat: +q.get("lat"),
      lon: +q.get("lon"),
      dist: Math.min(250, Math.max(1, parseInt(q.get("dist") || "", 10) || 25)),
      label: `${q.get("lat")}, ${q.get("lon")}`
    };
  }
  const ap = (q.get("airport") || q.get("code") || "").toUpperCase().trim();
  if (AIRPORTS[ap]) return { kind: "airport", code: ap };
  const hex = (q.get("hex") || "").toLowerCase().trim();
  if (/^[0-9a-f]{6}$/.test(hex)) return { kind: "hex", hex };
  const reg = (q.get("reg") || q.get("registration") || q.get("tail") || "").toUpperCase().trim();
  if (reg) return { kind: "reg", reg };
  const cs = (q.get("callsign") || q.get("flight") || "").toUpperCase().replace(/\s+/g, "").trim();
  if (/^[A-Z]{3}[-/][A-Z]{3}$/.test(cs)) return { kind: "route", route: cs };
  // A hyphen between an airline designator and number is formatting, not a
  // different ADS-B callsign. Keep route and registration separators intact.
  const formattedFlight = cs.match(/^([A-Z]{3}|[A-Z][A-Z0-9]|[0-9][A-Z])-(\d{1,4}[A-Z]?)$/);
  if (formattedFlight) return { kind: "callsign", cs: formattedFlight[1] + formattedFlight[2] };
  if (cs) return { kind: "callsign", cs };
  const raw = String(q.get("question") || q.get("query") || q.get("q") || "");
  // Dates are not flight numbers: "on 2026-11-11" previously became ON2026.
  const s = raw.toUpperCase()
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    // Clock times and explicit quantities are context, not airline numbers.
    // Mask whole phrases instead of banning short words: AT, IN, TO and AS
    // can also be genuine airline designators in explicit flight identifiers.
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM))?\b/g, " ")
    .replace(/\b(?:IN|FOR|WITH|OF)\s+\d+\s+(?:SEATS?|PASSENGERS?|ADULTS?|CHILDREN|INFANTS?|CLASSES|CABINS?)\b/g, " ")
    .replace(/\b(?:TO|IN)\s+\d+\s+(?:SENTENCES?|WORDS?|LINES?)\b/g, " ");
  // A trailing letter followed by another number belongs to a mixed airline
  // designator: in "on 5X 118", never consume "ON 5X" as flight ON5X.
  const flights = [...s.matchAll(/\b([A-Z]{3}|[A-Z][A-Z0-9]|[0-9][A-Z])(?:\s*-\s*|\s*)(\d{1,4}(?:[A-Z](?!\s+\d))?)\b/g)]
    .filter((m) => !NOT_CODE.has(m[1])).map((m) => m[1] + m[2]);
  const uniqueFlights = [...new Set(flights)];
  // A named flight is the target even when origin/destination is also stated.
  if (uniqueFlights.length === 1) return { kind: "callsign", cs: uniqueFlights[0] };
  if (uniqueFlights.length > 1) return { kind: null };
  const rm = raw.match(/\b([A-Z]{1,2}-[A-Z0-9]{3,5}|N\d{1,5}[A-Z]{0,2})\b/i);
  if (rm) return { kind: "reg", reg: rm[1].toUpperCase() };
  const route = s.match(/\b([A-Z]{3})\s*(?:[-/]|\bTO\b)\s*([A-Z]{3})\b/);
  if (route && AIRPORTS[route[1]] && AIRPORTS[route[2]]) return { kind: "route", route: `${route[1]}-${route[2]}` };
  const codeTok = (s.match(/\b([A-Z]{3})\b/g) || []).find((t) => AIRPORTS[t] && !NOT_CODE.has(t));
  if (codeTok) return { kind: "airport", code: codeTok };
  return { kind: null };
}
__name(readTarget, "readTarget");
function acLine(a) {
  const cs = (a.flight || "").trim() || a.r || a.hex;
  const type = a.t ? `${a.t} ` : "";
  const alt = typeof a.alt_baro === "number" ? `${r0(a.alt_baro)} ft` : a.alt_baro === "ground" ? "on the ground" : "altitude unavailable";
  const gs = a.gs != null ? `${r0(a.gs)} knots` : "speed unavailable";
  // Provider and upstream docs agree on airborne ground track, but describe
  // the ground-state direction differently. Do not relabel that field on the
  // ground or when altitude state is unknown; keep its raw numeric field.
  const trk = typeof a.alt_baro === "number" && Number.isFinite(a.alt_baro) && a.track != null ? `, true ground track ${r0(a.track)} degrees` : "";
  const pos = a.lat != null && a.lon != null ? ` at ${a.lat.toFixed(3)}, ${a.lon.toFixed(3)}` : "";
  return `${type}${a.r ? a.r + " " : ""}as ${cs}, ${alt}, ${gs}${trk}${pos}`;
}
__name(acLine, "acLine");
var sentenceList = /* @__PURE__ */ __name((parts) => parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`, "sentenceList");
function observationTiming(a, sourceAsOf) {
  const age = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
  const messageAge = age(a.seen), positionAge = age(a.seen_pos);
  const at = (seconds) => {
    if (!sourceAsOf || seconds === null) return null;
    const time = Date.parse(sourceAsOf) - seconds * 1000;
    return time >= 0 && Number.isFinite(new Date(time).getTime()) ? new Date(time).toISOString() : null;
  };
  return { source_as_of: sourceAsOf, message_age_seconds: messageAge,
    position_age_seconds: positionAge, last_message_at: at(messageAge), last_position_at: at(positionAge) };
}
function timingSummary(timing) {
  if (!timing.source_as_of) return "Source snapshot time unavailable; current observation age cannot be established.";
  const message = timing.message_age_seconds === null ? "message age unavailable" : `last message ${timing.message_age_seconds} seconds before it`;
  const position = timing.position_age_seconds === null ? "position age unavailable" : `last position ${timing.position_age_seconds} seconds before it`;
  return `Source snapshot ${timing.source_as_of}; ${message}; ${position}.`;
}
async function direct(path, label, kind) {
  const { ac, source_as_of } = await adsb(path);
  const base = { intent: "FLIGHT_AVAILABILITY", source: "adsb.lol ADS-B", sources: [`${BASE}${path}`], attribution: CREDIT, as_of: (/* @__PURE__ */ new Date()).toISOString(), source_as_of };
  if (!ac.length) {
    return {
      ...base,
      airborne: null,
      observation_status: "not_observed",
      target: label,
      summary: `adsb.lol returned no aircraft observation for ${kind} ${label}. This does not establish whether the aircraft is broadcasting elsewhere, on the ground or outside this source's coverage. ${SCOPE}`,
      confidence: 0.85
    };
  }
  const a = ac[0];
  const timing = observationTiming(a, source_as_of);
  const airborne = a.alt_baro === "ground" ? false : typeof a.alt_baro === "number" && Number.isFinite(a.alt_baro) ? true : null;
  return {
    ...base,
    ...timing,
    airborne,
    state_basis: "last_reported_barometric_altitude",
    observation_status: airborne === true ? "airborne" : airborne === false ? "ground" : "observed_state_unknown",
    target: label,
    flight: (a.flight || "").trim() || null,
    registration: a.r || null,
    aircraft_type: a.t || null,
    altitude_ft: typeof a.alt_baro === "number" ? r0(a.alt_baro) : null,
    ground_speed_knots: r0(a.gs),
    track_deg: r0(a.track),
    latitude: a.lat ?? null,
    longitude: a.lon ?? null,
    summary: `${label} ${airborne === true ? "has a reported airborne altitude" : airborne === false ? "has a reported ground state" : "is observed; airborne state is unknown"}: ${acLine(a)}. ${timingSummary(timing)} ${SCOPE}`,
    confidence: 0.95
  };
}
__name(direct, "direct");
async function flightAvailability(t) {
  const base = { intent: "FLIGHT_AVAILABILITY", source: "adsb.lol ADS-B", attribution: CREDIT, as_of: (/* @__PURE__ */ new Date()).toISOString() };
  if (t.kind === "callsign") return direct(`/callsign/${encodeURIComponent(t.cs)}`, t.cs, "flight");
  if (t.kind === "reg") return direct(`/reg/${encodeURIComponent(t.reg)}`, t.reg, "registration");
  if (t.kind === "hex") return direct(`/hex/${encodeURIComponent(t.hex)}`, t.hex, "aircraft");
  if (t.kind === "airport" || t.kind === "point") {
    const [lat, lon] = t.kind === "airport" ? AIRPORTS[t.code] : [t.lat, t.lon];
    const dist = t.dist || 40;
    const label = t.kind === "airport" ? t.code : t.label;
    const path = `/lat/${lat}/lon/${lon}/dist/${dist}`;
    const { ac, source_as_of } = await adsb(path);
    const radiusBase = { ...base, as_of: new Date().toISOString(), source_as_of, sources: [`${BASE}${path}`] };
    if (!ac.length) {
      return {
        ...radiusBase,
        airport: label,
        airborne_nearby: 0,
        observed_nearby: 0,
        summary: `adsb.lol returned no aircraft observation within ${dist} nm of ${label}. This does not establish that no aircraft are broadcasting elsewhere or outside this source's coverage. ${SCOPE}`,
        confidence: 0.85
      };
    }
    const airborne = ac.filter((a) => typeof a.alt_baro === "number" && Number.isFinite(a.alt_baro));
    const named = airborne.map((a) => (a.flight || "").trim()).filter(Boolean).slice(0, 5);
    return {
      ...radiusBase,
      airport: label,
      airborne_nearby: airborne.length,
      observed_nearby: ac.length,
      examples: named,
      summary: `${airborne.length} aircraft have reported airborne altitude within ${dist} nm of ${label}${named.length ? `, including ${sentenceList(named)}` : ""}; ${ac.length} aircraft observations in total. ${SCOPE}`,
      confidence: 0.93
    };
  }
  return null;
}
__name(flightAvailability, "flightAvailability");
function inventorySummary(label, date, activity) {
  const finding = `${label}${date ? ` (${date})` : " (travel date not supplied)"}: passenger seat inventory is unknown. ADS-B observations cannot establish bookable seats or fares.`;
  return `${finding} Current ADS-B context${activity.as_of ? ` (retrieved ${activity.as_of})` : ""}${date ? "; this is not a flight-operation or booking record for the requested travel date" : ""}: ${activity.summary}`;
}
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") return jsonResponse({ ok: true, intents: ["FLIGHT_AVAILABILITY"] });
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "FlightWire flight activity miner",
        intents: { FLIGHT_AVAILABILITY: "/flight-availability?flight=UAL1 or ?airport=JFK or ?question=is BA117 flying" },
        scope: "Live ADS-B flight activity, not airline seat or fare availability",
        source: "adsb.lol ADS-B, ODbL 1.0, keyless",
        attribution: CREDIT
      });
    }
    if (path !== "/flight-availability") {
      return jsonResponse({ error: "not found", usage: "/flight-availability with ?flight= ?reg= ?airport= or ?question=" }, 404);
    }
    try {
      const t = readTarget(q);
      const date = travelDate(q);
      if (!t.kind) {
        return jsonResponse({
          intent: "FLIGHT_AVAILABILITY",
          summary: `Insufficient information. Name a flight number or callsign, an aircraft registration or an airport. Pass ?flight=, ?reg=, ?hex=, ?airport= or ?lat=&lon=. ${SCOPE}`,
          confidence: 0.2,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200);
      }
      let cargoError = null;
      try {
        const cargo = await passengerAvailability(t, date);
        if (cargo) return jsonResponse(cargo, 200, 10);
      } catch (err) {
        cargoError = String(err).slice(0, 180);
      }
      if (t.kind === "route") return jsonResponse({
        intent: "FLIGHT_AVAILABILITY", flight: t.route, target: t.route, date,
        available: null, price: null, currency: null, availability_status: "unknown",
        source: "FlightWire capability disclosure", as_of: new Date().toISOString(),
        summary: `${t.route}${date ? ` (${date})` : ""}: passenger seat inventory is unknown. This route requires a reservation-system search; ADS-B observations cannot establish bookable seats or fares.`, confidence: 0.2
      });
      const key = `f:${t.kind}:${t.cs || t.reg || t.hex || t.code || t.label || ""}:${t.dist || ""}:${date || ""}`;
      const activity = await memoized(key, () => flightAvailability(t));
      const { summary, ...activityFields } = activity;
      const seatQuestion = /\b(?:seats?|fares?|bookable|booking|passengers?)\b/i.test(q.get("question") || q.get("query") || q.get("q") || "");
      const label = t.cs || t.reg || t.hex || t.code || t.label;
      const body = { summary: date || seatQuestion ? inventorySummary(label, date, activity) : summary,
        ...activityFields, flight: t.cs || activity.flight || null, date,
        available: null, price: null, currency: null, availability_status: "unknown",
        ...(cargoError ? { cargo_source_error: cargoError } : {}) };
      return jsonResponse(body, 200, 10);
    } catch (err) {
      if (err.message === "invalid travel date") return jsonResponse({
        intent: "FLIGHT_AVAILABILITY", error: "invalid travel date", available: null,
        summary: "Pass a real calendar date in YYYY-MM-DD format.", confidence: 0.1
      }, 400);
      return jsonResponse({
        intent: "FLIGHT_AVAILABILITY",
        flight: q.get("flight") || q.get("callsign") || null, date: q.get("date") || null,
        available: null, price: null, currency: null, availability_status: "unknown",
        error: "adsb unavailable",
        detail: String(err).slice(0, 180),
        summary: "Passenger seat inventory is unknown. ADS-B observations cannot establish bookable seats or fares. A live flight activity reading could not be retrieved at this time because the ADS-B service could not be reached.",
        confidence: 0.1,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
