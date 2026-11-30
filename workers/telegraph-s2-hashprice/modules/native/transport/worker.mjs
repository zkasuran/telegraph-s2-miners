// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Copyright (c) 2026 zkasuran. Third-party data retains its own terms.
// Candidate additive /truth/v2 routes. This module has not been deployed.
import { withSportsLease } from '../sports-lease.mjs';
export const LIMITS = Object.freeze({ bytes: 1048576, timeoutMs: 10000,
  requestBytes: 2048, records: 4096, depth: 16, text: 256,
  freshMs: 300000, metadataMs: 86400000, futureMs: 30000 });
export class Refusal extends Error {
  constructor(code, status = 422) { super(code); this.code = code; this.status = status; }
}
const fail = (code, status) => { throw new Refusal(code, status); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const integer = value => Number.isSafeInteger(value);
const stamp = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T[^ ]+(?:Z|[+-]\d{2}:\d{2})$/.test(value)) fail('invalid_time');
  const result = Date.parse(value);
  if (!Number.isFinite(result)) fail('invalid_time');
  return result;
};
function fresh(value, now, ceiling = LIMITS.freshMs) {
  if (!finite(value) || !finite(now) || value < 0 || value > now + LIMITS.futureMs || now - value > ceiling) fail('stale_or_future_source', 503);
}
function text(value) {
  if (typeof value !== 'string' || value.length > LIMITS.text || /[\u0000-\u001f]/.test(value)) fail('invalid_text');
  return value.trim().normalize('NFC');
}
function checkTree(value, depth = 0, count = { value: 0 }) {
  if (++count.value > 50000 || depth > LIMITS.depth) fail('json_structure_ceiling');
  if (typeof value === 'number' && !finite(value)) fail('invalid_number');
  if (object(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) fail('unsafe_key');
      checkTree(child, depth + 1, count);
    }
  } else if (Array.isArray(value)) {
    if (value.length > LIMITS.records) fail('record_ceiling');
    for (const child of value) checkTree(child, depth + 1, count);
  }
}
export function parseJSON(raw) {
  if (new TextEncoder().encode(raw).length > LIMITS.bytes) fail('body_ceiling', 502);
  let data;
  try { data = JSON.parse(raw); } catch { fail('invalid_json', 502); }
  checkTree(data);
  return data;
}
export async function readBounded(response, signal) {
  if (!response.body) fail('empty_body', 502);
  const reader = response.body.getReader();
  const chunks = []; let size = 0;
  const abort = () => { void reader.cancel(); };
  signal?.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      if (signal?.aborted) fail('upstream_timeout', 504);
      const { done, value } = await reader.read();
      if (signal?.aborted) fail('upstream_timeout', 504);
      if (done) break;
      size += value.byteLength;
      if (size > LIMITS.bytes) { await reader.cancel(); fail('body_ceiling', 502); }
      chunks.push(value);
    }
    const joined = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(joined); }
    catch { fail('invalid_utf8', 502); }
  } finally {
    signal?.removeEventListener('abort', abort);
    reader.releaseLock();
  }
}
const HOSTS = new Set(['meri.digitraffic.fi', 'nasstatus.faa.gov', 'lichess.org']);
const LICHESS_GUARD = { busy: false, blockedUntil: 0 };
export async function upstream(url, fetcher, now, timeoutMs = LIMITS.timeoutMs, guard = LICHESS_GUARD) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !HOSTS.has(parsed.hostname) || parsed.port || parsed.username || parsed.password) fail('upstream_not_allowed');
  const lichess = parsed.hostname === 'lichess.org';
  if (lichess && (guard.busy || guard.blockedUntil > now)) fail('upstream_rate_limited', 429);
  if (lichess) guard.busy = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Workers accepts manual mode. Reject every redirect before consuming it.
    const response = await fetcher(url, { redirect: 'manual', signal: controller.signal,
      headers: { Accept: '*/*', 'Accept-Encoding': 'gzip',
        'User-Agent': 'zkasuran-transport-evaluation/2.0 (+https://github.com/zkasuran)',
        'Digitraffic-User': 'zkasuran/transport-truth-v2' } });
    if (response.status >= 300 && response.status < 400) fail('upstream_redirect', 502);
    if (lichess && response.status === 429) {
      const retry = response.headers.get('retry-after') || '';
      const seconds = /^\d+$/.test(retry) ? Number(retry) : null;
      const deadline = seconds === null ? Date.parse(retry) :
        Number.isSafeInteger(seconds) && seconds <= 86400000 ? now + seconds * 1000 : Infinity;
      // Never shorten a provider's longer cooldown. Unrepresentable durations
      // stay refused for this isolate instead of becoming an immediate retry.
      guard.blockedUntil = Math.max(Date.now() + 60000, Number.isNaN(deadline) ? Date.now() + 60000 : deadline);
      await guard.onRateLimit?.(response.headers.get('retry-after'));
      await response.body?.cancel();
      fail('upstream_rate_limited', 429);
    }
    const raw = await readBounded(response, controller.signal);
    if (!response.ok) fail('upstream_status_' + response.status, 502);
    const date = Date.parse(response.headers.get('date') || '');
    fresh(date, now);
    return { raw, date, contentType: response.headers.get('content-type') || '' };
  } catch (error) {
    if (error instanceof Refusal) throw error;
    fail(controller.signal.aborted ? 'upstream_timeout' : 'upstream_unavailable', 503);
  } finally { clearTimeout(timer); if (lichess) guard.busy = false; }
}

export function normalizeVessel(collection, metadata, mmsi, now) {
  if (!/^\d{9}$/.test(mmsi)) fail('invalid_mmsi', 400);
  if (!object(collection) || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features) || collection.features.length > LIMITS.records) fail('invalid_ais_collection');
  fresh(stamp(collection.dataUpdatedTime), now);
  const matches = collection.features.filter(f => object(f) && String(f.properties?.mmsi) === mmsi);
  if (matches.length !== 1) fail(matches.length ? 'ambiguous_ais_identity' : 'vessel_not_reported', 404);
  const feature = matches[0], props = feature.properties;
  if (!object(props) || !object(feature.geometry) || feature.geometry.type !== 'Point' || String(feature.mmsi) !== mmsi || !Array.isArray(feature.geometry.coordinates) || feature.geometry.coordinates.length !== 2) fail('ais_identity_or_geometry');
  const [longitude, latitude] = feature.geometry.coordinates;
  if (!finite(longitude) || !finite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) fail('invalid_position');
  // REST timestamp is the AIS second-of-minute. timestampExternal is epoch ms.
  if (!integer(props.timestampExternal) || !integer(props.timestamp) || props.timestamp < 0 || props.timestamp > 63) fail('invalid_ais_time');
  fresh(props.timestampExternal, now);
  const telemetry = (value, limit, unavailable) => {
    if (!finite(value) || value < 0 || value > Math.max(limit, unavailable)) fail('invalid_ais_number');
    if (value === unavailable) return null;
    if (value > limit) fail('invalid_ais_number');
    return value;
  };
  if (!object(metadata) || String(metadata.mmsi) !== mmsi || !integer(metadata.timestamp)) fail('metadata_identity');
  const metadataAge = now - metadata.timestamp;
  const metadataFresh = metadataAge >= -LIMITS.futureMs && metadataAge <= LIMITS.metadataMs;
  if (!integer(metadata.draught) || metadata.draught < 0 || metadata.draught > 255) fail('invalid_draught');
  return { mmsi, name: text(metadata.name), longitude, latitude,
    speed_knots: telemetry(props.sog, 102.2, 102.3), course_degrees: telemetry(props.cog, 359.9, 360),
    heading_degrees: telemetry(props.heading, 359, 511),
    draught_m: metadataFresh && metadata.draught > 0 && metadata.draught < 255 ? metadata.draught / 10 : null,
    draught_lower_bound_m: metadataFresh && metadata.draught === 255 ? 25.5 : null,
    destination: metadataFresh ? text(metadata.destination) || null : null,
    observed_at: new Date(props.timestampExternal).toISOString(), metadata_at: new Date(metadata.timestamp).toISOString(),
    metadata_fresh: metadataFresh, positioning_time_available: props.timestamp < 60,
    attribution: 'Source: Fintraffic / digitraffic.fi, license CC 4.0 BY',
    license_url: 'https://creativecommons.org/licenses/by/4.0/',
    changes: 'AIS unavailable values and timestamps normalized. Reported AIS only.',
    source_url: `https://meri.digitraffic.fi/api/ais/v1/locations?mmsi=${mmsi}`,
    independent_position_verification: false, canonical_format_defined: false };
}

// Small non-expanding XML parser for the FAA format, never a general XML loader.
export function parseFAA(raw) {
  if (new TextEncoder().encode(raw).length > LIMITS.bytes || /<!|<\?/.test(raw) || /&(?!(?:amp|lt|gt|quot|apos);)/.test(raw)) fail('unsafe_xml');
  const root = { tag: '', children: [], text: '' }, stack = [root];
  let offset = 0, tokens = 0;
  for (const match of raw.matchAll(/<[^>]*>|[^<]+/g)) {
    if (match.index !== offset || ++tokens > 20000) fail('invalid_xml');
    offset += match[0].length;
    const value = match[0];
    if (value.startsWith('</')) {
      const tag = value.slice(2, -1);
      if (stack.length <= 1 || stack.pop().tag !== tag) fail('invalid_xml');
    } else if (value.startsWith('<')) {
      const tag = /^<([A-Za-z_]+)(?: Type="(Arrival|Departure)")?>$/.exec(value);
      if (!tag || stack.length > LIMITS.depth) fail('invalid_xml');
      const child = { tag: tag[1], direction: tag[2], children: [], text: '' };
      stack.at(-1).children.push(child); stack.push(child);
    } else { stack.at(-1).text += value.replace(/&(amp|lt|gt|quot|apos);/g, (_, key) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[key]); }
  }
  if (offset !== raw.length || stack.length !== 1 || root.children.length !== 1 || root.children[0].tag !== 'AIRPORT_STATUS_INFORMATION') fail('invalid_xml');
  const document = root.children[0];
  const updates = document.children.filter(n => n.tag === 'Update_Time');
  if (updates.length !== 1) fail('invalid_faa_update');
  const updated = Date.parse(updates[0].text);
  if (!finite(updated)) fail('invalid_faa_update');
  const active = new Set();
  const children = (node, tag) => node.children.filter(n => n.tag === tag);
  const field = (node, tag) => children(node, tag)[0]?.text.trim();
  for (const group of children(document, 'Delay_type')) {
    const name = field(group, 'Name');
    if (name === 'Ground Delay Programs' || name === 'Ground Stops') {
      for (const list of group.children.filter(n => n.tag !== 'Name')) {
        for (const record of list.children) { const airport = field(record, 'ARPT'); if (!/^[A-Z]{3}$/.test(airport || '')) fail('invalid_airport'); active.add(airport); }
      }
    } else if (name === 'General Arrival/Departure Delay Info') {
      for (const list of children(group, 'Arrival_Departure_Delay_List')) {
        for (const record of children(list, 'Delay')) {
          if (children(record, 'Arrival_Departure').some(n => n.direction === 'Departure')) {
            const airport = field(record, 'ARPT'); if (!/^[A-Z]{3}$/.test(airport || '')) fail('invalid_airport'); active.add(airport);
          }
        }
      }
    }
    // Closures (including the private-plane exceptions), arrival delays and
    // deicing are outside the exact currently configured comparator question.
  }
  return { updated, active };
}
export function normalizeFAA(events, xml, airport, now, fetchedAt) {
  if (!/^[A-Z]{3}$/.test(airport)) fail('airport_only_no_flight_inference', 400);
  if (!Array.isArray(events) || events.length > LIMITS.records) fail('invalid_faa_events');
  const seen = new Set();
  for (const row of events) {
    if (!object(row) || !/^[A-Z]{3}$/.test(row.airportId || '') || seen.has(row.airportId) || ['groundStop', 'groundDelay', 'departureDelay'].some(key => !(key in row))) fail('invalid_faa_population');
    seen.add(row.airportId);
  }
  fresh(fetchedAt, now); fresh(xml.updated, now);
  if (Math.abs(xml.updated - fetchedAt) > LIMITS.freshMs) fail('faa_snapshot_skew', 503);
  const selected = events.filter(row => object(row) && row.airportId === airport);
  if (selected.length > 1) fail('ambiguous_airport');
  let active = false;
  for (const row of selected) {
    for (const category of ['groundStop', 'groundDelay', 'departureDelay']) {
      if (!(category in row)) fail('missing_faa_category');
      const event = row[category];
      if (event === null) continue;
      if (!object(event) || event.airportId !== airport) fail('faa_event_identity');
      const startValue = event.startTime ?? event.eventTime ?? event.sourceTimeStamp;
      const endValue = event.endTime ?? event.expTime;
      if (!startValue) fail('missing_event_time');
      const start = stamp(startValue);
      if (endValue) {
        const end = stamp(endValue); if (end <= start) fail('invalid_event_window');
        active ||= start <= now && now < end;
      } else { fresh(start, now); active = true; }
    }
  }
  if (active !== xml.active.has(airport)) fail('faa_feed_disagreement', 503);
  return { route_or_flight: airport, disrupted: active,
    status: active ? 'program_active' : 'no_configured_program',
    as_of: new Date(xml.updated).toISOString(), attribution: 'FAA NAS program status facts',
    cross_format_agreement: true, independent_collection: false,
    source_url: 'https://nasstatus.faa.gov/api/airport-events' };
}

export function normalizeSports(player, playerId, now, fetchedAt) {
  if (!/^\d{1,10}$/.test(playerId) || !object(player) || String(player.fideId) !== playerId) fail('player_identity');
  fresh(fetchedAt, now);
  if (!finite(player.score) || !integer(player.played) || player.played < 0 || player.score < 0 || player.score > player.played || !integer(player.score * 2)) fail('invalid_points');
  if (!Array.isArray(player.games) || player.games.length !== player.played || player.games.length > 200) fail('incomplete_game_results');
  const points = { '0': 0, '1/2': 0.5, '1': 1 }, games = new Set(); let sum = 0;
  for (const game of player.games) {
    if (!object(game) || typeof game.id !== 'string' || games.has(game.id) || !Object.hasOwn(points, game.points)) fail('ambiguous_game_results');
    games.add(game.id); sum += points[game.points];
  }
  if (sum !== player.score) fail('cumulative_points_disagreement');
  return { competition: 'German chess Bundesliga 2026/27', broadcast_id: 'jJzJv14g',
    player_id: playerId, cumulative_points: player.score,
    played: player.played, game_points_sum: sum, fetched_at: new Date(fetchedAt).toISOString(),
    source_url: `https://lichess.org/broadcast/jJzJv14g/players/${playerId}`,
    attribution: 'Lichess broadcast API, numeric game-result facts',
    canonical_format_defined: false, scope: 'Participant competition points, not team match score or ultimate winner' };
}
const HEADERS = Object.freeze({ 'content-type': 'application/json; charset=utf-8',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff', 'cache-control': 'no-store',
  'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()' });
export function jsonResponse(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: HEADERS }); }
function param(url, name, allowed) {
  if (url.href.length > LIMITS.requestBytes || [...url.searchParams.keys()].some(key => !allowed.includes(key)) || url.searchParams.getAll(name).length !== 1) fail('invalid_query', 400);
  return text(url.searchParams.get(name));
}
export async function handle(request, fetcher = globalThis.fetch, now = Date.now(), participants = [], env = {}) {
  try {
    if (request.method !== 'GET') fail('method_not_allowed', 405);
    const url = new URL(request.url), path = url.pathname;
    if (path === '/truth/v2/vessel') {
      const mmsi = param(url, 'mmsi', ['mmsi']);
      if (!/^\d{9}$/.test(mmsi)) fail('invalid_mmsi', 400);
      const location = await upstream(`https://meri.digitraffic.fi/api/ais/v1/locations?mmsi=${mmsi}`, fetcher, now);
      const metadata = await upstream(`https://meri.digitraffic.fi/api/ais/v1/vessels/${mmsi}`, fetcher, now);
      return jsonResponse(normalizeVessel(parseJSON(location.raw), parseJSON(metadata.raw), mmsi, now));
    }
    if (path === '/truth/v2/disruption') {
      const airport = param(url, 'route_or_flight', ['route_or_flight']).toUpperCase();
      if (!['ATL', 'JFK', 'ORD'].includes(airport)) fail('outside_configured_keys', 400);
      const xml = await upstream('https://nasstatus.faa.gov/api/airport-status-information', fetcher, now);
      const events = await upstream('https://nasstatus.faa.gov/api/airport-events', fetcher, now);
      return jsonResponse(normalizeFAA(parseJSON(events.raw), parseFAA(xml.raw), airport, now, events.date));
    }
    if (path === '/truth/v2/sports') {
      const id = param(url, 'player_id', ['player_id']);
      if (!participants.includes(id)) fail('unsupported_participant', 400);
      return await withSportsLease(env.SPORTS_DB, async guard => {
        const source = await upstream(`https://lichess.org/broadcast/jJzJv14g/players/${id}`, fetcher, Date.now(), LIMITS.timeoutMs, guard);
        return jsonResponse(normalizeSports(parseJSON(source.raw), id, Date.now(), source.date));
      });
    }
    fail('route_not_found', 404);
  } catch (error) {
    return jsonResponse({ error: error instanceof Refusal ? error.code : 'invalid_source', candidate: true }, error instanceof Refusal ? error.status : 502);
  }
}
