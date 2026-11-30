import AIRPORTS from "./airports.mjs";
import { readTransit, parseMbta, fetchMbtaSource, transitAnswer } from "./mbta.mjs";
import { readCommuter, commuterSource } from "./commuter.mjs";
import { assertCurrentTravelRequest } from "./current-request.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var FAA = "https://nasstatus.faa.gov/api/airport-status-information";
var UA = "telegraph-travelwire-miner/1.0 (+https://github.com/zkasuran; zkasuran@gmail.com)";
var CREDIT = "Data from the FAA National Airspace System status service (nasstatus.faa.gov), a public service of the United States Government.";
var CITY_CODE = {
  "new york": ["JFK", "LGA", "EWR"],
  "newark": ["EWR"],
  "chicago": ["ORD", "MDW"],
  "los angeles": ["LAX"],
  "san francisco": ["SFO"],
  "dallas": ["DFW"],
  "fort worth": ["DFW"],
  "atlanta": ["ATL"],
  "boston": ["BOS"],
  "miami": ["MIA"],
  "seattle": ["SEA"],
  "denver": ["DEN"],
  "houston": ["IAH", "HOU"],
  "phoenix": ["PHX"],
  "philadelphia": ["PHL"],
  "san diego": ["SAN"],
  "las vegas": ["LAS"],
  "orlando": ["MCO"],
  "washington": ["DCA", "IAD"],
  "detroit": ["DTW"],
  "minneapolis": ["MSP"],
  "austin": ["AUS"],
  "charlotte": ["CLT"],
  "newark liberty": ["EWR"],
  "san jose": ["SJC"],
  "portland": ["PDX"],
  "nashville": ["BNA"]
};
var NOT_CODE = /* @__PURE__ */ new Set([
  "THE",
  "AND",
  "ARE",
  "ANY",
  "FOR",
  "NOW",
  "FLY",
  "AIR",
  "GET",
  "HOW",
  "WHY",
  "YES",
  "NOT",
  "CAN",
  "WAS",
  "ETA",
  "FROM",
  "INTO",
  "THIS",
  "THAT",
  "WHAT",
  "WILL",
  "DELAY",
  "TODAY"
  , "FAA", "NAS", "USA", "UTC", "GMT", "ATC", "GDP", "IATA", "ICAO", "WITH", "HAVE", "DOES", "NEED", "RISK", "SNOW", "RAIN", "ALL"
]);
var tag = /* @__PURE__ */ __name((block, name) => {
  const m = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1].trim().replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" })[entity]) : null;
}, "tag");
var blocks = /* @__PURE__ */ __name((xml, name) => {
  const out = [];
  const re = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, "gi");
  let m;
  while ((m = re.exec(xml)) !== null) out.push(m[1]);
  return out;
}, "blocks");
function cleanReason(s) {
  if (!s) return null;
  let r = String(s).replace(/\s+/g, " ").trim();
  const m = r.match(/^WX:\s*(.*)$/i);
  if (m) r = `weather, ${m[1].charAt(0).toLowerCase()}${m[1].slice(1)}`;
  return r;
}
__name(cleanReason, "cleanReason");
var andList = /* @__PURE__ */ __name((parts) => parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`, "andList");
var noDot = /* @__PURE__ */ __name((s) => s ? String(s).replace(/\.\s*$/, "").trim() : s, "noDot");
function parseFaa(xml) {
  if (!/<AIRPORT_STATUS_INFORMATION\b[^>]*>[\s\S]*<\/AIRPORT_STATUS_INFORMATION>\s*$/i.test(xml) || /<!DOCTYPE|<!ENTITY/i.test(xml)) {
    throw new Error("invalid FAA XML document");
  }
  const groundDelays = blocks(xml, "Ground_Delay").map((b) => ({
    arpt: tag(b, "ARPT"),
    reason: cleanReason(tag(b, "Reason")),
    avg: tag(b, "Avg"),
    max: tag(b, "Max")
  })).filter((d) => d.arpt);
  // FAA's actual ground-stop child is Program, scoped to Ground_Stop_List.
  // Keep compatibility with the previously observed Ground_Stop shape.
  const stopRecords = blocks(xml, "Ground_Stop_List").flatMap((list) => {
    const records = [...blocks(list, "Program"), ...blocks(list, "Ground_Stop")];
    const remainder = list.replace(/<(Program|Ground_Stop)>[\s\S]*?<\/\1>/gi, "").trim();
    if (remainder) throw new Error("Unrecognized FAA ground-stop record");
    return records;
  });
  const groundStops = stopRecords.map((b) => ({
    arpt: tag(b, "ARPT"),
    reason: cleanReason(tag(b, "Reason")),
    endTime: tag(b, "End_Time") || tag(b, "EndTime"),
    end_time_utc: faaEndTime(tag(b, "End_Time") || tag(b, "EndTime"), tag(xml, "Update_Time"))
  })).filter((d) => d.arpt);
  const arrDep = blocks(xml, "Delay").map((b) => {
    const sub = b.match(/<Arrival_Departure\b[^>]*Type="([^"]*)"[\s\S]*?<\/Arrival_Departure>/i);
    if (!sub) return null;
    return {
      arpt: tag(b, "ARPT"),
      reason: cleanReason(tag(b, "Reason")),
      type: sub[1],
      min: tag(sub[0], "Min"),
      max: tag(sub[0], "Max"),
      trend: tag(sub[0], "Trend")
    };
  }).filter((d) => d && d.arpt);
  const closures = blocks(xml, "Airport").map((b) => ({
    arpt: tag(b, "ARPT"),
    reason: tag(b, "Reason"),
    start: tag(b, "Start"),
    reopen: tag(b, "Reopen")
  })).filter((d) => d.arpt);
  const updated = tag(xml, "Update_Time");
  const updatedAt = Date.parse(updated);
  if (!Number.isFinite(updatedAt) || Date.now() - updatedAt > 15 * 60000 || updatedAt - Date.now() > 2 * 60000) throw new Error("FAA timestamp missing, stale or future");
  // A nonempty record that does not parse must not become a clean result.
  for (const name of ["Ground_Delay", "Ground_Stop", "Delay", "Airport"]) {
    if (blocks(xml, name).some((b) => !/^[A-Z0-9]{3,4}$/.test(tag(b, "ARPT") || ""))) throw new Error("FAA record missing airport");
  }
  if (stopRecords.length !== groundStops.length || stopRecords.some((b) => !/^[A-Z0-9]{3,4}$/.test(tag(b, "ARPT") || ""))) throw new Error("FAA ground-stop airport unparseable");
  if (arrDep.length !== blocks(xml, "Delay").length) throw new Error("FAA arrival/departure record unparseable");
  return { groundDelays, groundStops, arrDep, closures, updated };
}
__name(parseFaa, "parseFaa");
function faaEndTime(value, updated) {
  if (!value) return null;
  const m = value.match(/^(\d{1,2}):(\d{2})\s*(am|pm)\s+(EST|EDT|CST|CDT|MST|MDT|PST|PDT|AKST|AKDT|HST|UTC|GMT)$/i);
  if (!m || +m[1] < 1 || +m[1] > 12 || +m[2] > 59) return null;
  const offset = { EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, AKST: -9, AKDT: -8, HST: -10, UTC: 0, GMT: 0 }[m[4].toUpperCase()];
  const reference = Date.parse(updated);
  if (!Number.isFinite(reference)) return null;
  const local = new Date(reference + offset * 3600000);
  const hour = +m[1] % 12 + (m[3].toLowerCase() === "pm" ? 12 : 0);
  const candidate = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hour, +m[2]) - offset * 3600000;
  // An FAA time-only field lacks a date. Resolve the closest local day to the
  // feed's own timestamp, never repeatedly roll an expired time into tomorrow.
  const nearest = [candidate - 86400000, candidate, candidate + 86400000].sort((a, b) => Math.abs(a - reference) - Math.abs(b - reference))[0];
  if (Math.abs(nearest - reference) === 43200000) return null;
  return new Date(nearest).toISOString();
}
const TRAVEL_FIELDS = ["route_or_flight", "airport", "code", "iata", "question", "query", "q", "location"];
function readTravelInput(q) {
  let supplied = false;
  for (const key of TRAVEL_FIELDS) {
    const values = q.getAll(key);
    supplied ||= values.length > 0;
    const nonempty = values.filter(value => value.trim());
    if (!nonempty.length) continue;
    const first = nonempty[0];
    if (nonempty.some(value => value.trim() !== first.trim()))
      throw Object.assign(new Error("Supply one consistent travel selector value."), { status: 422, selectorError: true });
    return first;
  }
  if (supplied) throw Object.assign(new Error("Supply a nonempty travel selector."), { status: 422, selectorError: true });
  return "";
}
function readAirport(q, raw = readTravelInput(q)) {
  const s = raw.trim();
  if (s.length > 512) throw Object.assign(new Error("airport request too long"), { status: 400 });
  assertCurrentTravelRequest(s, "FAA airport");
  // FAA airport advisories cannot establish airline cancellations. Do not
  // reuse either an airport restriction or a quiet feed as flight evidence.
  if (/\bcancel(?:led|ed|lations?)\b/i.test(s)) throw Object.assign(new Error("The FAA airport feed does not establish cancellations. Check the airline for flight status or the issuing source for a canceled advisory."), { status: 422 });
  // This source contains airport-level traffic management, not flight records.
  // A numbered flight must not inherit an airport advisory as its own status.
  if (/\b(?:flight\s+(?:[A-Z]{2,3}\s*)?\d{1,4}|[A-Z]{2,3}\s?\d{1,4})\b/i.test(s)) throw Object.assign(new Error("Individual flight status is not established by the FAA airport feed; check the airline for the numbered flight"), { status: 422 });
   // Unsupported rail modes must be rejected before airport-name/city lookup
   // or the generic "network" fallback. "Central" is also an airport name;
   // that identity does not make a London Underground query an FAA query.
   // Supported MBTA requests have already been dispatched by readTransit.
   if (/\b(?:subway|metro|transit|train|rail|railway|railroad|station|tram|tube|underground|overground|monorail|trolley|bus|ferry)\b/i.test(s)) throw Object.assign(new Error("Unsupported public-transport query; FAA status is airport-only. MBTA subway line queries are supported with an explicit MBTA or Boston line name."), { status: 422 });
  if (/\b(tomorrow|yesterday|next week|last week)\b/i.test(s) || /\b\d{4}-\d{2}-\d{2}\b/.test(s) || /\b(?:was|were)\b[^?]*\b(?:closed|delayed|disrupted)\b/i.test(s)) throw Object.assign(new Error("Only current FAA airport status is supported"), { status: 422 });
  // Exact code pairs require both identifiers. Do not let the later free-text
  // matcher silently discard an unknown endpoint. In prose, uppercase labels
  // distinguish the code form from short city names such as Reno.
  const compact = /^([a-z][a-z0-9]{2,3})\s*[-/]\s*([a-z][a-z0-9]{2,3})$/i.exec(s);
  const questionPair = /^are\s+([a-z][a-z0-9]{2,3})\s+(?:and|or)\s+([a-z][a-z0-9]{2,3})\s+(?:currently\s+)?(?:disrupted|delayed|closed|under\s+(?:an?|the)\s+(?:active\s+)?ground[ -](?:stop|delay\s+program))(?:\s+right\s+now)?\s*\??$/i.exec(s)?.slice(1);
  const pair = compact?.slice(1) || (questionPair?.every(token => /^[A-Z][A-Z0-9]{2,3}$/.test(token)) ? questionPair : null);
  if (pair) {
    const airports = pair.map(token => AIRPORTS.codes[token.toUpperCase()]);
    if (airports.some(a => !a)) throw Object.assign(new Error("Every route endpoint must identify a supported airport"), { status: 422 });
    if (airports.some(a => !["US", "PR", "VI", "GU", "AS", "MP"].includes(a[2]))) throw Object.assign(new Error("FAA feed covers US/NAS airports only; this request includes an unsupported airport"), { status: 422 });
    const codes = [...new Set(airports.map(a => a[0]))];
    return { codes, label: codes.join(", "), raw: s };
  }
  // Resolve each leg on its own. Validating the destination and then applying
  // the single-airport code preference to the entire string can drop that leg.
  const isProse = /\b(?:due|want|need|check|how|there|the|are|is|does|under|flight|flights)\b/i.test(s);
  const asksRoute = /^is\s+the\s+route\s+from\b/i.test(s);
  const wrapped = asksRoute && /^is\s+the\s+route\s+from\s+([\w '().,-]{2,80}?)\s+to\s+([\w '().,-]{2,80}?)\s+(?:currently\s+)?disrupted(?:\s+right\s+now)?\s*\??$/i.exec(s);
  if (asksRoute && (!wrapped || wrapped.slice(1).some(leg => /\s+to\s+/i.test(leg)))) {
    throw Object.assign(new Error("Specify one current route with two supported airport endpoints"), { status: 422 });
  }
  const route = wrapped ? wrapped.slice(1) : !isProse && /->|→/.test(s) ? s.split(/\s*(?:->|→)\s*/) :
    !isProse ? s.match(/^([\w '().,-]{2,80})\s+to\s+([\w '().,-]{2,80})$/i)?.slice(1) : null;
  if (route) {
    if (route.length > 4 || route.some(leg => !/^[\w '().,-]{2,80}$/.test(leg.trim()))) {
      throw Object.assign(new Error("Provide two to four supported airport endpoints"), { status: 422 });
    }
    const codes = [];
    for (const leg of route) {
      const resolved = readAirport(new URLSearchParams({ airport: leg.trim() }));
      if (!resolved.codes?.length) throw Object.assign(new Error("Every route endpoint must identify a supported airport"), { status: 422 });
      for (const code of resolved.codes) if (!codes.includes(code)) codes.push(code);
    }
    return { codes, label: codes.join(", "), raw: s };
  }
  let selected = [];
  const explicitCodes = [];
  const spans = [];
  {
    const low = s.toLowerCase();
    for (const { codes, pattern } of AIRPORT_NAME_PATTERNS) {
      const match = pattern.exec(low);
      if (match && !spans.some(([start, end]) => match.index < end && match.index + match[0].length > start)) {
        selected.push(...codes.map((c) => AIRPORTS.codes[c]));
        spans.push([match.index, match.index + match[0].length]);
      }
    }
  }
  for (const match of s.matchAll(/\b[A-Za-z0-9]{3,4}\b/g)) {
    const token = match[0];
    if (spans.some(([start, end]) => match.index < end && match.index + token.length > start)) continue;
    const key = token.toUpperCase();
    const codeContext = token === key || s.length <= 4 || new RegExp(`\\b(?:airport|at|from|to)\\s+${token}\\b`, "i").test(s) || /^[a-z0-9]{3,4}\s*(?:to|[-/→])\s*[a-z0-9]{3,4}$/i.test(s);
    if (codeContext && !NOT_CODE.has(key) && AIRPORTS.codes[key]) {
      selected.push(AIRPORTS.codes[key]);
      explicitCodes.push(AIRPORTS.codes[key]);
    }
  }
  if (explicitCodes.length && !/\b(?:to|and)\b|→/i.test(s)) selected = explicitCodes;
  if (selected.some((a) => !["US", "PR", "VI", "GU", "AS", "MP"].includes(a[2]))) throw Object.assign(new Error("FAA feed covers US/NAS airports only; this request includes an unsupported airport"), { status: 422 });
  const codes = [...new Set(selected.map((a) => a[0]))];
  if (!codes.length && s && !/\b(network|nationwide|across the us|united states|all airports)\b/i.test(s)) throw Object.assign(new Error("No supported airport identified; provide a US airport code or city"), { status: 422 });
  return { codes: codes.length ? codes : null, label: codes.join(", ") || "US NAS network", raw: s };
}
__name(readAirport, "readAirport");
// Build once per isolate from the deployed, public-domain identity table.
// A typographic apostrophe or omitted initial's period must not change airport
// identity. Only names already containing that punctuation gain the equivalent
// spelling; exact city and other name patterns preserve their original scope.
const AIRPORT_NAME_PATTERNS = [...Object.entries(AIRPORTS.names), ...Object.entries(AIRPORTS.cities)]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, codes]) => {
    const escape = (part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exact = escape(name);
    const equivalent = /[.'’‘ʼ]/.test(name)
      ? name.split(/[\s.'’‘ʼ]+/).filter(Boolean).map(escape).join("[\\s.'’‘ʼ]+")
      : exact;
    return { codes, pattern: new RegExp(`(?:^|\\b)(?:${exact}|${equivalent})(?:\\b|$)`) };
  });
function closureState(c, at) {
  const r = c.reason || "";
  // FAA 7930.2U 4-2-1: EST is an estimate suffix on the UTC validity
  // group, not Eastern Standard Time; the notice still expires at that group.
  const range = r.match(/\b(\d{10})-(\d{10}(?:EST)?|PERM)\b/);
  const timestamp = (s) => Date.UTC(2000 + +s.slice(0, 2), +s.slice(2, 4) - 1, +s.slice(4, 6), +s.slice(6, 8), +s.slice(8, 10));
  if (range && (at < timestamp(range[1]) || (range[2] !== "PERM" && at >= timestamp(range[2])))) return "inactive";
  const daily = r.match(/\bDLY\s+(\d{4})-(\d{4})\b/);
  if (daily) {
    const minutes = new Date(at).getUTCHours() * 60 + new Date(at).getUTCMinutes();
    const start = +daily[1].slice(0, 2) * 60 + +daily[1].slice(2);
    const end = +daily[2].slice(0, 2) * 60 + +daily[2].slice(2);
    if (!(start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end)) return "inactive";
  }
  return /CLSD TO\b/i.test(r) ? "restricted" : "closed";
}
function eventScope(raw = "") {
  // A question about one named FAA program is not a question about every
  // disruption. Preserve broad airport status when no event category is named,
  // or when the caller explicitly asks about other/all disruptions too.
   const gs = /\bground[ -]stop(?:s|ped)?\b/i.test(raw);
  const gd = /\b(?:ground[ -]delay(?:\s+programs?)?|GDP)\b/i.test(raw);
  const combined = /\b(?:arrival\s*(?:\/|and|or|-)\s*departure|departure\s*(?:\/|and|or|-)\s*arrival)\s+delays?\b/i.test(raw);
   // Canonical route_or_flight accepts full questions. Plurals and a separated
   // subject/predicate ("arrivals at ORD delayed") still select the published
   // arrival category, rather than accidentally reporting departure delays.
   const delayWord = /\bdelay(?:s|ed)?\b/i.test(raw);
    const arrival = combined || (delayWord && /\b(?:arrivals?|inbound)\b/i.test(raw));
    const departure = combined || (delayWord && /\b(?:departures?|outbound)\b/i.test(raw));
   // A natural inbound-delay question includes destination ground programs:
   // those hold inbound flights at their origins. Preserve the existing narrow
   // literal "arrival delay" category, which explicitly names FAA's category.
   const inbound = arrival && !combined && !/\barrival\s+delays?\b/i.test(raw);
   const cl = /\bclos(?:ed|ures?)\b|\bNOTAMs?\b|\brestrict(?:ed|ions?)\b/i.test(raw);
   const broad = !(gs || gd || arrival || departure || cl) || /\b(?:all|any|other)\s+(?:FAA\s+)?disruptions?\b/i.test(raw)
     || /\bor\s+otherwise\s+disrupted\b|\band\s+otherwise\s+disrupted\b/i.test(raw);
   // FAA's Airport Closures list also contains restricted-use NOTAMs. An
   // explicit whole-airport closure question must not turn "CLSD TO NON SKED
   // TRANSIENT GA" into a claim that the whole airport is closed. Keep literal
   // category/NOTAM/restriction requests and broad disruption queries intact.
    const wholeClosure = cl && !broad && /\bclosed\b|\b(?:whole[- ]airport|full[- ]airport)\s+closures?\b/i.test(raw)
      && !/\bclos(?:ed|ures?)\s+to\b|\bNOTAMs?\b|\brestrict(?:ed|ions?)\b/i.test(raw);
    // "NON SKED TRANSIENT GA" is narrower than scheduled passenger/cargo
    // operations. Preserve the existing commercial/airline filter, accepting
    // qualified scheduled-flight wording without matching "non scheduled" GA.
     const scheduledFlights = scheduledFlightsRequested(raw);
     const scheduledScope = /\b(?:airlines?|commercial)\b/i.test(raw) || scheduledFlights;
     return { gs: broad || gs || inbound, gd: broad || gd || inbound, arrival: broad || arrival, departure: broad || departure, cl: broad || cl,
      ...(wholeClosure ? { whole_closure: true } : {}),
      ...(scheduledScope ? { scheduled_operations: true } : {}),
     label: broad ? "ground stop, ground delay program, arrival/departure delay or applicable closure" :
        andList([(gs || inbound) && "ground stop", (gd || inbound) && "ground delay program", arrival && "arrival delay", departure && "departure delay", cl && (wholeClosure ? "whole-airport closure" : "applicable closure/restriction")].filter(Boolean)) };
}
function scheduledFlightsRequested(raw) {
  return /\bscheduled\s+(?:(?:passenger|cargo|airline)\s+)?flights?\b/i.test(raw)
    && !/\bnon[ -]scheduled\b/i.test(raw);
}
function excludesScheduledOperations(c, raw) {
  // These two actually observed limited-use classes explicitly say NON SKED.
  // Other restricted-use notices remain applicable unless established otherwise.
  return /\bCLSD TO NON SKED TRANSIENT GA ACFT\b/i.test(c.reason || "")
     || scheduledFlightsRequested(raw) && /\bCLSD TO NON SKED INTL AIR CARRIERS?\b/i.test(c.reason || "");
}
function forAirport(p, code, raw = "") {
  const at = Date.now();
  const scope = eventScope(raw);
  return {
    gd: scope.gd ? p.groundDelays.filter((d) => d.arpt === code) : [],
    gs: scope.gs ? p.groundStops.filter((d) => d.arpt === code && (!d.end_time_utc || at < Date.parse(d.end_time_utc))) : [],
    ad: p.arrDep.filter((d) => d.arpt === code && ((scope.arrival && /arrival/i.test(d.type)) || (scope.departure && /departure/i.test(d.type)))),
      cl: scope.cl ? p.closures.filter((d) => d.arpt === code && closureState(d, at) !== "inactive" && (!scope.whole_closure || closureState(d, at) === "closed") && !(scope.scheduled_operations && closureState(d, at) === "restricted" && excludesScheduledOperations(d, raw))) : []
  };
}
__name(forAirport, "forAirport");
function airportSentence(code, d) {
  const parts = [];
  for (const g of d.gs) parts.push(`a ground stop${g.reason ? ` due to ${g.reason}` : ""}${g.endTime ? ` until ${g.endTime}${g.end_time_utc ? ` (${g.end_time_utc})` : ""}` : ""}`);
  for (const g of d.gd) parts.push(`a ground delay program averaging ${g.avg}${g.max ? ` and up to ${g.max}` : ""}${g.reason ? ` due to ${g.reason}` : ""}`);
  for (const a of d.ad) parts.push(`${a.type ? a.type.toLowerCase() : ""} delays of ${a.min} to ${a.max}${a.trend ? ` and ${a.trend.toLowerCase()}` : ""}${a.reason ? ` due to ${a.reason}` : ""}`);
  for (const c of d.cl) parts.push(`${closureState(c, Date.now()) === "restricted" ? "a restricted-use NOTAM" : "an active closure"}${c.reason ? ` (${c.reason})` : ""}`);
  return parts;
}
__name(airportSentence, "airportSentence");
var FEED = null;
var FEED_HISTORY = new Map();
const REFRESH_MS = 60000;
const MAX_SOURCE_AGE_MS = 5 * 60000;
const SOURCE_MEMO_MS = 10000;
const SOURCE_MEMO = new Map();
const SOURCE_INFLIGHT = new Map();
async function fetchFaaSource() {
  const errors = [];
  for (const url of [FAA, "https://www.fly.faa.gov/flyfaa/xmlAirportStatus.jsp"]) {
    try {
      const response = await fetch(url, { headers: { "user-agent": UA, accept: "application/xml, text/xml" }, signal: AbortSignal.timeout(6000) });
      if (!response.ok) throw new Error(`FAA HTTP ${response.status}`);
      const xml = await response.text();
      if (xml.length > 500000) throw new Error("FAA feed too large");
      parseFaa(xml);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(xml));
      const sha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
      return { xml, url, sha256, at: Date.now() };
    } catch (err) {
      errors.push(String(err));
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  throw new Error(errors.join("; "));
}

// One named object serves the whole worker, regardless of client edge/isolate.
// Only source bytes and their original provenance are persisted, never verdicts.
class FaaSource {
  constructor(ctx) {
    this.ctx = ctx;
    this.feed = null;
    this.inflight = null;
    this.nextRefresh = 0;
    this.refreshError = null;
    this.kind = "faa";
    this.loaded = Promise.all([ctx.storage.get("source"), ctx.storage.get("refresh"), ctx.storage.get("kind")]).then(([feed, refresh, kind]) => {
      this.kind = kind || feed?.kind || "faa";
      this.feed = feed || null;
      this.nextRefresh = refresh?.nextRefresh || 0;
      this.refreshError = refresh?.error || null;
    });
  }
  async ensureAlarm() {
    if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + REFRESH_MS);
  }
  usable(feed) {
    if (!feed || !Number.isFinite(feed.at) || Date.now() - feed.at < -2000 || Date.now() - feed.at >= MAX_SOURCE_AGE_MS) return false;
    try { this.kind === "mbta" ? parseMbta(feed.json) : parseFaa(feed.xml); return true; } catch { return false; }
  }
  async snapshot() {
    await this.loaded;
    if (this.usable(this.feed) && Date.now() - this.feed.at < REFRESH_MS && !this.refreshError) return this.feed;
    if (this.inflight) return this.inflight;
    if (Date.now() < this.nextRefresh) {
      if (this.usable(this.feed)) return { ...this.feed, refresh_error: this.refreshError };
      throw new Error(this.refreshError || "FAA refresh backoff; no recent valid source");
    }
    this.inflight = (async () => {
      this.nextRefresh = Date.now() + REFRESH_MS;
      await this.ctx.storage.put("refresh", { nextRefresh: this.nextRefresh, error: this.refreshError });
      try {
        const feed = this.kind === "mbta" ? await fetchMbtaSource(UA) : await fetchFaaSource();
        await this.ctx.storage.put("source", feed);
        this.feed = feed;
        this.refreshError = null;
        await this.ctx.storage.put("refresh", { nextRefresh: this.nextRefresh, error: null });
        return feed;
      } catch (err) {
        this.refreshError = String(err);
        await this.ctx.storage.put("refresh", { nextRefresh: this.nextRefresh, error: this.refreshError });
        if (this.usable(this.feed)) return { ...this.feed, refresh_error: this.refreshError };
        throw err;
      }
    })();
    try { return await this.inflight; } finally { this.inflight = null; }
  }
  async fetch(request) {
    try {
      await this.loaded;
      const kind = new URL(request.url).pathname === "/mbta" ? "mbta" : "faa";
      if (kind !== this.kind && this.feed) throw new Error("Source object type mismatch");
      this.kind = kind;
      await this.ctx.storage.put("kind", kind);
      await this.ensureAlarm();
      return jsonResponse(await this.snapshot());
    } catch (err) { return jsonResponse({ error: String(err) }, 503); }
  }
  async alarm() {
    await this.loaded;
    try { await this.snapshot(); } catch { /* No verdict is produced on a failed refresh. */ }
    finally { await this.ctx.storage.setAlarm(Date.now() + REFRESH_MS); }
  }
}
async function sourceSnapshot(env, kind) {
  if (!env?.FAA_SOURCE) throw new Error("Source binding unavailable");
  const hit = SOURCE_MEMO.get(kind);
  const at = Date.now();
  // Cache only exact source bytes, never answers. Stop reusing a snapshot at
  // its existing one-minute refresh boundary; fallbacks always consult storage.
  if (hit && at - hit.received >= 0 && at - hit.received < SOURCE_MEMO_MS && at - hit.feed.at >= -2000 && at - hit.feed.at < REFRESH_MS && !hit.feed.refresh_error) return hit.feed;
  if (SOURCE_INFLIGHT.has(kind)) return SOURCE_INFLIGHT.get(kind);
  const pending = (async () => {
    const source = env.FAA_SOURCE.get(env.FAA_SOURCE.idFromName(kind === "mbta" ? "mbta-subway-live-v1" : "faa-nas-live-v1"));
    const response = await source.fetch(kind === "mbta" ? "https://source.internal/mbta" : "https://faa-source.internal/source");
    const feed = await response.json();
    if (!response.ok) throw new Error(feed.error || "Travel source unavailable");
    if (!Number.isFinite(feed.at) || Date.now() - feed.at < -2000 || Date.now() - feed.at >= MAX_SOURCE_AGE_MS) throw new Error("Travel source exceeds five-minute freshness bound");
    kind === "mbta" ? parseMbta(feed.json) : parseFaa(feed.xml);
    SOURCE_MEMO.set(kind, { feed, received: Date.now() });
    return feed;
  })();
  SOURCE_INFLIGHT.set(kind, pending);
  try { return await pending; } finally { SOURCE_INFLIGHT.delete(kind); }
}
async function liveFeed(env) {
  const feed = await sourceSnapshot(env, "faa");
  FEED = { ...feed, p: parseFaa(feed.xml) };
  FEED_HISTORY.set(FEED.sha256, FEED);
  if (FEED_HISTORY.size > 3) FEED_HISTORY.delete(FEED_HISTORY.keys().next().value);
  return FEED;
}
function durationMinutes(s) {
  if (!s) return null;
  const hours = String(s).match(/(\d+(?:\.\d+)?)\s*hours?/i);
  const minutes = String(s).match(/(\d+(?:\.\d+)?)\s*minutes?/i);
  return hours || minutes ? (hours ? +hours[1] * 60 : 0) + (minutes ? +minutes[1] : 0) : null;
}
async function disruption(q, env) {
  const raw = readTravelInput(q);
  const commuter = readCommuter(raw);
  if (commuter) {
    const feed = await commuterSource(UA);
    return transitAnswer(commuter, feed, Date.now(), q.get("include_source") === "1");
  }
  const transit = readTransit(raw);
  if (transit) {
    const feed = await sourceSnapshot(env, "mbta");
    return transitAnswer(transit, feed, Date.now(), q.get("include_source") === "1");
  }
  const sel = readAirport(q, raw);
  const scope = eventScope(sel.raw);
  const cleanReason = `No active FAA ${scope.label} listed for the checked airports.`;
  const feed = await liveFeed(env);
  const p = feed.p;
  const base = {
    intent: "TRAVEL_DISRUPTION_GENERAL",
    route_or_flight: sel.raw || sel.label,
    source: "FAA National Airspace System status",
    source_url: feed.url,
    source_sha256: feed.sha256,
    attribution: CREDIT,
    feed_updated: p.updated,
     checked_at: new Date(feed.at).toISOString(),
     source_age_seconds: Math.max(0, Math.floor((Date.now() - feed.at) / 1000)),
     source_state: feed.refresh_error ? "recent-source-fallback" : "verified-snapshot",
     ...(feed.refresh_error ? { source_refresh_error: feed.refresh_error } : {}),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
  const codes = sel.codes || [...new Set([...p.groundDelays, ...p.groundStops, ...p.arrDep, ...p.closures].map((x) => x.arpt))];
  const results = codes.map((code) => {
    const events = forAirport(p, code, sel.raw);
    const parts = airportSentence(code, events);
    const averages = events.gd.map((g) => durationMinutes(g.avg)).filter((n) => n !== null);
    return { airport: code, airport_name: AIRPORTS.codes[code]?.[1] || code, disrupted: parts.length > 0,
       status: events.gs.length ? "Ground stop" : events.gd.length ? "Ground delay program" : events.ad.length ? `${events.ad[0].type || "Arrival/departure"} delays` : events.cl.length ? (events.cl.some((c) => closureState(c, Date.now()) === "closed") ? "Closed" : "Restricted") : scope.whole_closure ? "No requested FAA event reported" : "No FAA disruption reported",
      reason: parts.length ? andList(parts) : `No active FAA ${scope.label} listed.`,
      delay_minutes: averages.length === 1 ? averages[0] : null, events,
      inactive_ground_stops: p.groundStops.filter((d) => d.arpt === code && d.end_time_utc && Date.now() >= Date.parse(d.end_time_utc)),
       inactive_notams: p.closures.filter((c) => c.arpt === code && closureState(c, Date.now()) === "inactive"),
        ...(scope.whole_closure || scope.scheduled_operations ? { other_active_notams: p.closures.filter((c) => c.arpt === code && closureState(c, Date.now()) === "restricted" && (scope.whole_closure || excludesScheduledOperations(c, sel.raw))) } : {}) };
  });
  const affected = results.filter((r) => r.disrupted);
  const disrupted = affected.length > 0;
  const reason = disrupted ? affected.map((r) => `${r.airport}: ${r.reason}`).join("; ") : cleanReason;
   const status = results.length === 1 ? results[0].status : disrupted ? "FAA disruption reported" : "No FAA disruption reported";
    const otherNotams = scope.whole_closure || scope.scheduled_operations ? results.flatMap((r) => r.other_active_notams) : [];
    const summary = `Status: ${status}. Airport: ${sel.label}. Reason: ${reason}${otherNotams.length ? `${/[.!?]$/.test(reason) ? "" : "."} ${otherNotams.length} active restricted-use NOTAMs listed separately; they do not establish ${scope.whole_closure ? "a whole-airport closure" : "a restriction on scheduled operations"}.` : ""} Source: FAA NAS, updated ${new Date(Date.parse(p.updated)).toISOString()}.${feed.refresh_error ? ` Refresh unavailable; source fetched ${base.checked_at}, age ${base.source_age_seconds}s (limit 300s).` : ""} Airport-level status; individual flight status is not established.`;
  return {
    intent: base.intent,
    route_or_flight: base.route_or_flight,
    disrupted,
    status,
    delay_minutes: results.length === 1 ? results[0].delay_minutes : null,
    reason,
    summary,
    answer: summary,
    signal: summary,
    ...base,
    verdict: disrupted ? "Disrupted" : "No disruption reported",
    airport: sel.label,
    checked_event_types: scope,
    airports_affected: affected.length,
     airport_statuses: results,
      ...(scope.whole_closure || scope.scheduled_operations ? { other_active_notams: otherNotams } : {}),
    confidence: feed.refresh_error ? 0.8 : disrupted ? 0.95 : 0.9,
    ...(q.get("include_source") === "1" ? { source_xml: feed.xml } : {})
  };
}
__name(disruption, "disruption");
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
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
     if (path === "/health") return jsonResponse({ ok: true, version: "s2-travel-direction-scope-g13-20261112", intents: ["TRAVEL_DISRUPTION_GENERAL"] });
    if (path === "/source") {
      try {
        const digest = q.get("sha256");
        const feed = digest ? FEED_HISTORY.get(digest) : await liveFeed(env);
        if (!feed) return jsonResponse({ error: "source snapshot not retained on this worker instance" }, 409);
        return new Response(feed.xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store", "x-source-url": feed.url, "x-source-sha256": feed.sha256 } });
      } catch (err) { return jsonResponse({ error: "FAA source unavailable", detail: String(err) }, 503); }
    }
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
        service: "TravelWire travel disruption miner",
        intents: { TRAVEL_DISRUPTION_GENERAL: "/travel-disruption?airport=ORD or ?route_or_flight=ORD" },
        coverage: "United States airports (FAA National Airspace System) and explicit MBTA/Boston subway line and named-station advisories",
        source: "FAA NAS status, US Government open data",
        attribution: CREDIT
      });
    }
    if (path !== "/travel-disruption") {
      return jsonResponse({ error: "not found", usage: "/travel-disruption with ?airport= or ?question=" }, 404);
    }
    try {
      const body = await disruption(q, env);
      return jsonResponse(body);
    } catch (err) {
      return jsonResponse({
        intent: "TRAVEL_DISRUPTION_GENERAL",
        route_or_flight: err.selectorError ? null : q.get("route_or_flight") || q.get("airport") || q.get("question"),
        error: err.status ? "unsupported or invalid request" : "travel status unavailable",
        status: "Unknown",
        detail: String(err).slice(0, 180),
        summary: err.status ? String(err.message) : "A live travel disruption check could not be completed because a fresh, valid public status feed could not be retrieved.",
        confidence: 0.1,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, err.status || 503);
    }
  }
};
export {
  worker_default as default,
   FaaSource, parseFaa, readAirport, closureState, durationMinutes, faaEndTime, forAirport, eventScope, sourceSnapshot
};
//# sourceMappingURL=worker.js.map
