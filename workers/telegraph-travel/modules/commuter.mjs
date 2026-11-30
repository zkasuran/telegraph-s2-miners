// Official identity snapshot: api-v3.mbta.com/routes?filter[type]=2,
// fetched 2026-11-14; MassDOT Developers License Agreement §§3.1, 4.1.
import { parseMbta } from "./mbta.mjs";
import STATIONS from "./commuter-stations.mjs";
import { assertCurrentTravelRequest } from "./current-request.mjs";

export const COMMUTER_ROUTES = [
  ["CR-Fairmount", "Fairmount Line"],
  ["CR-NewBedford", "Fall River/New Bedford Line"],
  ["CR-Fitchburg", "Fitchburg Line"],
  ["CR-Worcester", "Framingham/Worcester Line"],
  ["CR-Franklin", "Franklin/Foxboro Line"],
  ["CR-Greenbush", "Greenbush Line"],
  ["CR-Haverhill", "Haverhill Line"],
  ["CR-Kingston", "Kingston Line"],
  ["CR-Lowell", "Lowell Line"],
  ["CR-Needham", "Needham Line"],
  ["CR-Newburyport", "Newburyport/Rockport Line"],
  ["CR-Providence", "Providence/Stoughton Line"],
  ["CR-Foxboro", "Foxboro Event Service"]
];
export const COMMUTER_URL = "https://api-v3.mbta.com/alerts?filter[route]=" + COMMUTER_ROUTES.map(([id]) => id).join(",");
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const IDENTITIES = COMMUTER_ROUTES.map(([id, name]) => ({ id, pattern: new RegExp(`\\b(?:${escape(id)}|${escape(name)})\\b`, "i") }));

export function readCommuter(raw) {
  if (!/\bmbta\b/i.test(raw)) return null;
  const ids = IDENTITIES.filter(({ pattern }) => pattern.test(raw)).map(({ id }) => id);
  if (!ids.length) return null;
  const reject = (message) => { throw Object.assign(new Error(message), { status: 422 }); };
  if (raw.length > 512) throw Object.assign(new Error("transit request too long"), { status: 400 });
  assertCurrentTravelRequest(raw, "MBTA commuter-rail");
  if (/\b(?:tomorrow|yesterday|next\s+\w+|last\s+\w+|tonight|later|ago)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\b|\b(?:on|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)\b|\b(?:in|over)\s+\d+\s*(?:hours?|days?|weeks?)\b|\b(?:was|were|will|resumed|reopened)\b/i.test(raw)) reject("Only current MBTA commuter-rail advisories are supported; historical, future and service-resumption claims are not established");
  // Exact official route names/IDs and one published commuter station only.
  // Resolve stations after removing route identities, so "Lowell Line" does
  // not accidentally select Lowell station. Shared-terminal children are
  // restricted to published vehicle_type=2 boarding stops in the identity table.
  const remainder = raw.replace(/\bmbta\b/gi, "").replace(/\bcommuter[ -]rail\b/gi, "");
  const routeFree = COMMUTER_ROUTES.reduce((s, [id, name]) => s.replace(new RegExp(`\\b(?:${escape(id)}|${escape(name)})\\b`, "gi"), ""), remainder).normalize("NFKC").replace(/\s+/g, " ");
  let matches = STATIONS.stations.map((station) => {
    const match = new RegExp(`\\b${escape(station.name)}\\b`, "i").exec(routeFree);
    return match ? { station, start: match.index, end: match.index + match[0].length } : null;
  }).filter(Boolean);
  matches = matches.filter((m) => !matches.some((other) => other.start <= m.start && other.end >= m.end && other.end - other.start > m.end - m.start));
  if (matches.length > 1) reject("Provide one exact MBTA commuter-rail station, not multiple stations");
  const station = matches[0]?.station;
  if (station && ids.some((id) => !station.routes.includes(id))) reject("The requested commuter-rail line does not serve the identified MBTA station");
  let withoutNames = station ? routeFree.replace(new RegExp(`(?:\\bat\\s+)?\\b${escape(station.name)}\\b(?:\\s+(?:station|stop)\\b)?`, "gi"), "") : routeFree;
  // Same narrow category exception as the subway parser: a SHUTTLE advisory
  // query is not a bus-route, bus-arrival or individual-vehicle request.
  withoutNames = withoutNames.replace(/\bshuttles?\s+bus(?:es)?\s+advisor(?:y|ies)\b/gi, "shuttle advisories");
  // These phrases request the current snapshot, not a station named Present
  // or Moment. Keep the raw question and resolved identity unchanged.
  withoutNames = withoutNames.replace(/\bat\s+(?:present|the\s+moment)\b/gi, "");
  if (/\b(?:flight|airport|bus|ferry|subway|metro|inbound|outbound|northbound|southbound|eastbound|westbound|platform|track|train\s*\d+|route\s*\d+|red|orange|blue|green|mattapan)\b/i.test(withoutNames)) reject("Provide a named MBTA commuter-rail route/station only; individual trains, directions and mixed modes are not established");
  if (!station && /\b(?:station|stop|at)\b/i.test(withoutNames)) reject("No exact supported MBTA commuter-rail station identified");
  if (station && /\bat\b\s+[a-z0-9]|\b(?:station|stop)\b\s+(?!clos(?:ed|ures?)\b|advisor(?:y|ies)\b)[a-z0-9]/i.test(withoutNames)) reject("An additional unsupported station selector was requested");
  if (/\bline\b|\bCR-[a-z]+\b/i.test(withoutNames)) reject("An unrecognized additional commuter-rail route was requested; use exact official route names or IDs");
  return { raw, routes: ids, mode: "commuter-rail", ...(station ? { station: { ...station, identity_snapshot_at: STATIONS.fetched_at, identity_source_sha256: STATIONS.sources_sha256 } } : {}) };
}

// Short-lived source bytes use Cache API and isolate memory, never Workers KV
// or additional Durable Object storage. Cache provenance survives edge reuse.
const TTL_MS = 30000;
let memory = null;
let inflight = null;
function valid(feed) {
  if (!feed || feed.url !== COMMUTER_URL || !Number.isFinite(feed.at) || Date.now() - feed.at < -2000 || Date.now() - feed.at >= TTL_MS) return false;
  try { parseMbta(feed.json); return true; } catch { return false; }
}
export async function commuterSource(ua) {
  if (valid(memory)) return memory;
  if (inflight) return inflight;
  inflight = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request("https://telegraph-travel.margyn.workers.dev/__source-cache/mbta-commuter-v1");
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit) {
          const feed = await hit.json();
          if (valid(feed)) { memory = feed; return feed; }
        }
      } catch { /* Cache failure must not replace a public source read. */ }
    }
    const response = await fetch(COMMUTER_URL, { headers: { "user-agent": ua, accept: "application/vnd.api+json" }, signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`MBTA commuter-rail HTTP ${response.status}`);
    const json = await response.text();
    if (json.length > 1000000) throw new Error("MBTA commuter-rail response too large");
    parseMbta(json);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
    const sha256 = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    const feed = { kind: "mbta-commuter", json, sha256, url: COMMUTER_URL, at: Date.now() };
    memory = feed;
    if (cache) {
      try { await cache.put(key, new Response(JSON.stringify(feed), { headers: { "content-type": "application/json", "cache-control": "public, max-age=30" } })); }
      catch { /* Fresh, verified bytes remain usable in isolate memory. */ }
    }
    return feed;
  })();
  try { return await inflight; } finally { inflight = null; }
}
