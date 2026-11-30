// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Two Telegraph miners served beside the existing VesselWire routes.
//   GET /port-congestion?port=...                     LIVE_PORT_CONGESTION_GENERAL
//   GET /package-status?tracking_number=...&carrier=  PACKAGE_STATUS_GENERAL
// Port data: Fintraffic Digitraffic open AIS (CC BY 4.0) plus this miner's own
// 10-minute anchorage observations. Parcel data: each carrier's own tracking
// service. Answers never contain names, street addresses or contact details.

export const VERSION = '1.0.0';

const UA = 'zkasuran-telegraph-logistics/1.0 (+https://github.com/zkasuran/telegraph-catalog-miners)';
const DIGITRAFFIC = 'https://meri.digitraffic.fi/api/ais/v1/locations';
const DIGITRAFFIC_USER = 'zkasuran/telegraph-logistics';
const DIGITRAFFIC_CREDIT = 'Source: Fintraffic / digitraffic.fi, license CC 4.0 BY';
const FRESH_MS = 30 * 60 * 1000;
const STALE_MS = 25 * 60 * 1000;
const MIN_WAIT_MS = 10 * 60 * 1000;
const WEEK_MS = 7 * 24 * 3600 * 1000;
const KEEP_MS = 30 * 24 * 3600 * 1000;
const HOUR_MS = 3600 * 1000;
const MAX_PARAM_BYTES = 256;
const CARRIER_DEADLINE_MS = 6000;
const PORT_SOURCE_DEADLINE_MS = 6000;
const PORT_BODY_MAX_BYTES = 512 * 1024;
const PORT_DISTANCE_SLACK_KM = 0.15;
const SHIPX_RETRY_MIN_REMAINING_MS = 1000;
const CARRIER_BODY_MAX_BYTES = 1024 * 1024;
const ROWS_PER_UPSERT = 25; // D1 allows 100 bound parameters per statement.

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'access-control-allow-origin': '*',
  'x-logistics-version': VERSION,
};

// Reference points are harbour or anchorage-area centres. radius_km bounds the
// AIS area query, so it also bounds which anchored vessels are counted.
export const PORTS = [
  {id: 'FIHEL', name: 'Helsinki', country: 'FI', lat: 60.14, lon: 25.05, radius_km: 18,
    locodes: ['FIHEL', 'FIVSS'], aliases: ['helsinki', 'helsingfors', 'vuosaari', 'nordsjo', 'helsinki vuosaari']},
  {id: 'HAMINAKOTKA', name: 'HaminaKotka', country: 'FI', lat: 60.49, lon: 27.05, radius_km: 22,
    locodes: [], aliases: ['haminakotka', 'hamina kotka', 'kotka hamina']},
  {id: 'FIKTK', name: 'Kotka', country: 'FI', lat: 60.44, lon: 26.93, radius_km: 14,
    locodes: ['FIKTK'], aliases: ['kotka', 'mussalo', 'hietanen']},
  {id: 'FIHMN', name: 'Hamina', country: 'FI', lat: 60.54, lon: 27.17, radius_km: 12,
    locodes: ['FIHMN'], aliases: ['hamina', 'fredrikshamn']},
  {id: 'FISKV', name: 'Kilpilahti (Porvoo)', country: 'FI', lat: 60.30, lon: 25.55, radius_km: 12,
    locodes: ['FISKV', 'FIPRV'], aliases: ['kilpilahti', 'skoldvik', 'porvoo', 'borga', 'kilpilahti porvoo']},
  {id: 'FILOV', name: 'Loviisa', country: 'FI', lat: 60.43, lon: 26.25, radius_km: 10,
    locodes: ['FILOV', 'FIVKO'], aliases: ['loviisa', 'lovisa', 'valko', 'valkom']},
  {id: 'FIINK', name: 'Inkoo', country: 'FI', lat: 60.04, lon: 23.99, radius_km: 10,
    locodes: ['FIINK'], aliases: ['inkoo', 'inga']},
  {id: 'FIHKO', name: 'Hanko', country: 'FI', lat: 59.82, lon: 22.95, radius_km: 12,
    locodes: ['FIHKO'], aliases: ['hanko', 'hango', 'koverhar']},
  {id: 'FITKU', name: 'Turku', country: 'FI', lat: 60.435, lon: 22.21, radius_km: 14,
    locodes: ['FITKU'], aliases: ['turku', 'abo']},
  {id: 'FINLI', name: 'Naantali', country: 'FI', lat: 60.465, lon: 22.02, radius_km: 10,
    locodes: ['FINLI'], aliases: ['naantali', 'nadendal']},
  {id: 'FIUKI', name: 'Uusikaupunki', country: 'FI', lat: 60.79, lon: 21.37, radius_km: 10,
    locodes: ['FIUKI'], aliases: ['uusikaupunki', 'nystad']},
  {id: 'FIRAU', name: 'Rauma', country: 'FI', lat: 61.13, lon: 21.44, radius_km: 12,
    locodes: ['FIRAU'], aliases: ['rauma', 'raumo']},
  {id: 'FIPOR', name: 'Pori', country: 'FI', lat: 61.61, lon: 21.45, radius_km: 14,
    locodes: ['FIPOR', 'FITHK'], aliases: ['pori', 'bjorneborg', 'mantyluoto', 'tahkoluoto']},
  {id: 'FIKRS', name: 'Kristiinankaupunki', country: 'FI', lat: 62.27, lon: 21.33, radius_km: 10,
    locodes: ['FIKRS'], aliases: ['kristiinankaupunki', 'kristinestad']},
  {id: 'FIKAS', name: 'Kaskinen', country: 'FI', lat: 62.38, lon: 21.21, radius_km: 10,
    locodes: ['FIKAS'], aliases: ['kaskinen', 'kasko']},
  {id: 'FIVAA', name: 'Vaasa', country: 'FI', lat: 63.09, lon: 21.55, radius_km: 12,
    locodes: ['FIVAA'], aliases: ['vaasa', 'vasa', 'vaskiluoto']},
  {id: 'FIPRS', name: 'Pietarsaari', country: 'FI', lat: 63.71, lon: 22.69, radius_km: 12,
    locodes: ['FIPRS'], aliases: ['pietarsaari', 'jakobstad']},
  {id: 'FIKOK', name: 'Kokkola', country: 'FI', lat: 63.86, lon: 23.03, radius_km: 14,
    locodes: ['FIKOK'], aliases: ['kokkola', 'karleby', 'ykspihlaja']},
  {id: 'FIRAA', name: 'Raahe', country: 'FI', lat: 64.69, lon: 24.40, radius_km: 12,
    locodes: ['FIRAA'], aliases: ['raahe', 'brahestad']},
  {id: 'FIOUL', name: 'Oulu', country: 'FI', lat: 65.02, lon: 25.38, radius_km: 14,
    locodes: ['FIOUL'], aliases: ['oulu', 'uleaborg', 'vihreasaari', 'oritkari']},
  {id: 'FIKEM', name: 'Kemi', country: 'FI', lat: 65.67, lon: 24.52, radius_km: 12,
    locodes: ['FIKEM', 'FIAJO'], aliases: ['kemi', 'ajos']},
  {id: 'FITOR', name: 'Tornio', country: 'FI', lat: 65.79, lon: 24.15, radius_km: 10,
    locodes: ['FITOR'], aliases: ['tornio', 'tornea', 'roytta']},
  {id: 'FIMHQ', name: 'Mariehamn', country: 'FI', lat: 60.095, lon: 19.93, radius_km: 10,
    locodes: ['FIMHQ'], aliases: ['mariehamn', 'maarianhamina']},
  {id: 'EETLL', name: 'Tallinn', country: 'EE', lat: 59.445, lon: 24.77, radius_km: 10,
    locodes: ['EETLL'], aliases: ['tallinn', 'tallinna', 'reval', 'tallinn old city', 'vanasadam', 'old city tallinn']},
  {id: 'EEMUG', name: 'Muuga', country: 'EE', lat: 59.50, lon: 24.96, radius_km: 10,
    locodes: ['EEMUG'], aliases: ['muuga', 'tallinn muuga', 'muuga tallinn']},
];

const NOISE = new Set(['port', 'of', 'the', 'harbour', 'harbor', 'satama', 'hamn', 'sadam', 'terminal',
  'seaport', 'anchorage', 'roads', 'finland', 'suomi', 'estonia', 'eesti']);

export function normalizeName(value) {
  const words = String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const kept = words.filter(word => !NOISE.has(word));
  if (kept.length > 1 && ['fi', 'ee'].includes(kept[kept.length - 1])) kept.pop();
  return kept.join(' ');
}

const ALIASES = PORTS.flatMap(port => port.aliases.map(alias => ({alias, port})))
  .sort((a, b) => b.alias.length - a.alias.length);
const LOCODES = new Map(PORTS.flatMap(port => port.locodes.map(code => [code, port])));

function matchingPorts(value) {
  const raw = String(value || '').trim();
  const code = raw.replace(/\s+/g, '').toUpperCase();
  if (/^[A-Z]{5}$/.test(code) && LOCODES.has(code)) return [LOCODES.get(code)];
  const name = normalizeName(raw);
  if (!name) return [];
  const exact = ALIASES.find(item => item.alias === name);
  if (exact) return [exact.port];
  const padded = ` ${name} `;
  const ports = new Set(), spans = [];
  // Longest names come first. A nested alias in Tallinn Muuga or Hamina
  // Kotka is not another request, but a separate occurrence can be.
  for (const {alias, port} of ALIASES) {
    const needle = ` ${alias} `;
    for (let at = padded.indexOf(needle); at !== -1; at = padded.indexOf(needle, at + 1)) {
      const end = at + alias.length;
      if (spans.some(([start, stop]) => start <= at && end <= stop)) continue;
      spans.push([at, end]);
      ports.add(port);
    }
  }
  return [...ports];
}

export function resolvePort(value) {
  const matches = matchingPorts(value);
  return matches.length === 1 ? matches[0] : null;
}

export class UpstreamError extends Error {
  constructor(source, detail) {
    super(`${source} upstream failure: ${detail}`);
    this.source = source;
  }
}

function json(status, body) {
  return new Response(JSON.stringify(body), {status, headers: JSON_HEADERS});
}

function iso(value) {
  if (value === null || value === undefined || value === '') return null;
  const time = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function round(value, digits) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function byteLength(value) {
  return new TextEncoder().encode(value).length;
}

function agreesPortScope(port, geometry) {
  // Older records without geometry retain the provider's scope. An explicit
  // point must agree with that scope and use GeoJSON coordinate order.
  if (geometry === undefined) return true;
  const coords = geometry?.coordinates;
  if (geometry?.type !== 'Point' || !Array.isArray(coords) || coords.length < 2 || coords.length > 3 ||
      !coords.every(Number.isFinite) || Math.abs(coords[0]) > 180 || Math.abs(coords[1]) > 90) return false;
  const rad = Math.PI / 180;
  const a = Math.sin((coords[1] - port.lat) * rad / 2) ** 2 +
    Math.cos(port.lat * rad) * Math.cos(coords[1] * rad) * Math.sin((coords[0] - port.lon) * rad / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
  // Allow for small differences in distance constants at the edge. Do not
  // use a materially out-of-scope record to advance the anchorage state.
  return km <= port.radius_km + PORT_DISTANCE_SLACK_KM;
}

export async function readArea(port, deps) {
  const url = `${DIGITRAFFIC}?latitude=${port.lat}&longitude=${port.lon}&radius=${port.radius_km}`;
  // Digitraffic sends max-age=60, so a cached subrequest is at most a minute old.
  const controller = new AbortController();
  let timer, body;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        const error = new UpstreamError('digitraffic', 'port source deadline exceeded');
        controller.abort(error);
        reject(error);
      }, PORT_SOURCE_DEADLINE_MS);
    });
    const load = async () => {
      const response = await deps.fetch(url, {
        signal: controller.signal,
        headers: {'Digitraffic-User': DIGITRAFFIC_USER, accept: 'application/json', 'user-agent': UA},
      });
      controller.signal.throwIfAborted();
      requireCompleteResponse(response, 'digitraffic');
      // The header may describe compressed wire bytes. Bound the decoded
      // stream and never use a partial snapshot to update anchorage history.
      const text = await boundedBody(response, 'digitraffic', 'AIS', PORT_BODY_MAX_BYTES, false);
      controller.signal.throwIfAborted();
      return JSON.parse(text);
    };
    // Race the entire response, not just the time until headers arrive.
    body = await Promise.race([load(), timeout]);
  } finally {
    clearTimeout(timer);
  }
  if (!body || !Array.isArray(body.features)) throw new UpstreamError('digitraffic', 'unexpected response shape');
  const now = deps.now();
  const latestByVessel = new Map();
  for (const feature of body.features) {
    const p = feature?.properties;
    if (!p || !Number.isInteger(p.mmsi) || !Number.isFinite(p.timestampExternal)
        || now - p.timestampExternal > FRESH_MS || p.timestampExternal > now + 60000) continue;
    // Do not count a fresh report with conflicting identities or silently
    // drop it and archive anchorage on the basis of an incomplete snapshot.
    if (feature.mmsi !== undefined && feature.mmsi !== p.mmsi) {
      throw new UpstreamError('digitraffic', 'conflicting port feature MMSIs');
    }
    if (!agreesPortScope(port, feature.geometry)) {
      throw new UpstreamError('digitraffic', 'port feature geometry does not match the requested area');
    }
    const time = p.timestampExternal;
    const state = p.navStat === 1 ? 'anchored' : p.navStat === 5 ? 'moored' : 'other';
    const prior = latestByVessel.get(p.mmsi);
    if (!prior || time > prior.time) latestByVessel.set(p.mmsi, {time, state, conflict: false});
    else if (time === prior.time && state !== prior.state) prior.conflict = true;
  }
  const anchored = [];
  let moored = 0, latest = 0;
  for (const [mmsi, sample] of latestByVessel) {
    // Neither list order nor an earlier report can resolve a latest-time tie.
    // Do not publish a partial count or advance D1 state on that snapshot.
    if (sample.conflict) throw new UpstreamError('digitraffic', 'conflicting latest vessel states');
    if (sample.state === 'anchored') anchored.push(mmsi);
    if (sample.state === 'moored') moored++;
    latest = Math.max(latest, sample.time);
  }
  return {anchored: anchored.sort((a, b) => a - b), moored, inArea: latestByVessel.size, latest};
}

function upsertStatements(db, portId, mmsis, now) {
  const statements = [];
  for (let i = 0; i < mmsis.length; i += ROWS_PER_UPSERT) {
    const chunk = mmsis.slice(i, i + ROWS_PER_UPSERT);
    statements.push(db.prepare(`INSERT INTO port_anchor (port, mmsi, first_seen, last_seen) VALUES ${chunk.map(() => '(?, ?, ?, ?)').join(', ')}
      ON CONFLICT(port, mmsi) DO UPDATE SET last_seen = MAX(port_anchor.last_seen, excluded.last_seen)`).bind(...chunk.flatMap(m => [portId, m, now, now])));
  }
  return statements;
}

function closeStatements(db, portIds, now) {
  if (!portIds.length) return [];
  const marks = portIds.map(() => '?').join(', ');
  const cutoff = now - STALE_MS;
  return [
    db.prepare(`INSERT OR IGNORE INTO port_wait (port, mmsi, started, ended)
      SELECT port, mmsi, first_seen, last_seen FROM port_anchor
      WHERE port IN (${marks}) AND last_seen < ? AND last_seen - first_seen >= ?`).bind(...portIds, cutoff, MIN_WAIT_MS),
    db.prepare(`DELETE FROM port_anchor WHERE port IN (${marks}) AND last_seen < ?`).bind(...portIds, cutoff),
  ];
}

function observerStatement(db, now) {
  return db.prepare(`INSERT INTO port_observer (id, started, last_run, runs) VALUES (1, ?, ?, 1)
    ON CONFLICT(id) DO UPDATE SET last_run = MAX(port_observer.last_run, excluded.last_run), runs = runs + 1`).bind(now, now);
}

// Cron: one AIS read per covered port, then one D1 batch.
export async function observeAll(env, deps = defaultDeps()) {
  const now = deps.now();
  const results = await Promise.allSettled(PORTS.map(port => readArea(port, deps).then(area => ({port, area}))));
  const observed = results.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!env.LOGISTICS_DB) return {observed: observed.length, failed: results.length - observed.length, stored: false};
  const db = env.LOGISTICS_DB;
  // Archive expired observations before a returning vessel can refresh their
  // last_seen and make an unobserved gap look like continuous waiting.
  const statements = closeStatements(db, observed.map(({port}) => port.id), now);
  statements.push(...observed.flatMap(({port, area}) => upsertStatements(db, port.id, area.anchored, now)));
  statements.push(db.prepare('DELETE FROM port_wait WHERE ended < ?').bind(now - KEEP_MS));
  statements.push(observerStatement(db, now));
  await db.batch(statements);
  return {observed: observed.length, failed: results.length - observed.length, stored: true,
    anchored: observed.reduce((sum, {area}) => sum + area.anchored.length, 0)};
}

export function congestionLevel(waiting, hours) {
  if (waiting >= 12 || hours >= 72) return 'severe';
  if (waiting >= 6 || hours >= 24) return 'high';
  if (waiting >= 3 || hours >= 8) return 'moderate';
  return 'low';
}

async function portCongestion(url, env, deps) {
  const values = url.searchParams.getAll('port');
  if (values.length !== 1 || !values[0].trim()) return json(400, {error: 'exactly one non-empty port parameter is required'});
  if (byteLength(values[0]) > MAX_PARAM_BYTES) return json(400, {error: 'port is longer than 256 bytes'});
  const matches = matchingPorts(values[0]);
  if (matches.length > 1) {
    return json(409, {error: 'ambiguous_port: specify one port', matched_ports: matches.map(port => port.name).sort()});
  }
  const [port] = matches;
  if (!port) {
    return json(404, {error: `port_not_covered: ${values[0].trim().slice(0, 80)} is outside this miner's Finnish and Estonian AIS coverage`,
      covered_ports: PORTS.map(p => p.name)});
  }
  let area;
  try {
    area = await readArea(port, deps);
  } catch (error) {
    return json(502, {error: 'live AIS source unavailable, try again shortly', port: port.name});
  }
  const now = deps.now();
  let waitHours = 0;
  let completed = {count: 0, mean_hours: null};
  let observingSince = null;
  let stateOk = true;
  if (env.LOGISTICS_DB) {
    try {
      const db = env.LOGISTICS_DB;
      const writes = [...closeStatements(db, [port.id], now), ...upsertStatements(db, port.id, area.anchored, now)];
      if (writes.length) await db.batch(writes);
      const [anchors, waits, observer] = await db.batch([
        db.prepare('SELECT mmsi, first_seen FROM port_anchor WHERE port = ?').bind(port.id),
        db.prepare('SELECT COUNT(*) AS n, AVG(ended - started) AS mean_ms FROM port_wait WHERE port = ? AND ended >= ?').bind(port.id, now - WEEK_MS),
        db.prepare('SELECT started FROM port_observer WHERE id = 1'),
      ]);
      const firstSeen = new Map(anchors.results.map(row => [Number(row.mmsi), Number(row.first_seen)]));
      if (area.anchored.length) {
        const total = area.anchored.reduce((sum, mmsi) => sum + Math.max(0, now - (firstSeen.get(mmsi) ?? now)), 0);
        waitHours = round(total / area.anchored.length / HOUR_MS, 2);
      }
      const summary = waits.results[0] || {};
      completed = {count: Number(summary.n || 0), mean_hours: summary.n ? round(Number(summary.mean_ms) / HOUR_MS, 2) : null};
      observingSince = observer.results[0] ? iso(Number(observer.results[0].started)) : iso(now);
    } catch (error) {
      stateOk = false;
    }
  } else {
    stateOk = false;
  }
  if (!stateOk && area.anchored.length) {
    return json(503, {error: 'anchorage observation store unavailable, so the waiting time cannot be measured', port: port.name,
      vessels_waiting: area.anchored.length});
  }
  return json(200, {
    port: port.name,
    locode: port.locodes[0] || null,
    country: port.country,
    vessels_waiting: area.anchored.length,
    wait_hours: waitHours,
    congestion_level: congestionLevel(area.anchored.length, waitHours),
    as_of: iso(area.latest || now),
    vessels_moored: area.moored,
    vessels_in_area: area.inArea,
    radius_km: port.radius_km,
    completed_waits_7d: completed,
    observing_since: observingSince,
    method: `Vessels whose AIS navigational status is at anchor (navStat 1) within ${port.radius_km} km of the port reference point, positions newer than 30 minutes.`,
    wait_hours_basis: 'Mean time since each vessel now at anchor was first seen at anchor by this miner (polled every 10 minutes). A lower bound for vessels already at anchor when observation began. 0 when no vessel is waiting.',
    congestion_basis: 'severe: 12+ vessels waiting or 72+ hours; high: 6+ or 24+ hours; moderate: 3+ or 8+ hours; otherwise low.',
    source: DIGITRAFFIC_CREDIT,
    source_url: 'https://www.digitraffic.fi/en/marine-traffic/',
  });
}

// ---------------------------------------------------------------- parcels

const POCZTA_ENDPOINT = 'https://tt.poczta-polska.pl/Sledzenie/services/Sledzenie.SledzenieHttpSoap11Endpoint/';
// The default account Poczta Polska publishes for one-time tracking queries:
// https://www.poczta-polska.pl/en/dla-biznesu/wsparcie/integracje/systemy-sledzenia/system-sledzenia-wsdl-soap/
const POCZTA_USER = 'sledzeniepp';
const POCZTA_PASSWORD = 'PPSA';
const POCZTA_DELIVERED = new Set(['P_D', 'P_DS', 'P_S', 'P_ZPNA', 'P_OWP', 'P_OWU']);
const TRACKING_LINE_BREAK = /[\r\n\v\f\u2028\u2029]/;

function asciiTrackingNumber(compact) {
  return /^[A-Za-z0-9]{6,40}$/.test(compact) ? compact.toUpperCase() : null;
}

function carrierTrackingNumber(raw) {
  if (typeof raw !== 'string' || byteLength(raw) > MAX_PARAM_BYTES) return null;
  const text = raw.trim();
  if (TRACKING_LINE_BREAK.test(text)) return null;
  return asciiTrackingNumber(text.replace(/[\s-]+/g, ''));
}

function xmlEscape(value) {
  return value.replace(/[<>&'"]/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;'}[c]));
}

function xmlDecode(value, trim = true) {
  const text = value.replace(/&(lt|gt|amp|apos|quot|#\d+|#x[0-9a-f]+);/gi, (m, e) => {
    const named = {lt: '<', gt: '>', amp: '&', apos: "'", quot: '"'}[e.toLowerCase()];
    if (named) return named;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : m;
  });
  return trim ? text.trim() : text;
}

function element(xml, tag) {
  const match = new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tag}>`).exec(xml);
  return match ? match[1] : null;
}

function pocztaScanBlocks(history, xml) {
  const xsi = 'http://www.w3.org/2001/XMLSchema-instance';
  const envelope = /^\s*(?:<\?xml\s[^?]*\?>\s*)?<(?:[\w-]+:)?Envelope\b([^<>]*)>/.exec(xml)?.[1] || '';
  const attr = /\s+([\w:.-]+)\s*=\s*(['"])(.*?)\2/gs;
  const bound = [...envelope.matchAll(attr)].some(([, name, , value]) => name === 'xmlns:xsi' && value === xsi) &&
    [...xml.matchAll(/\sxmlns:xsi\s*=\s*(['"])(.*?)\1/gs)].every(match => match[2] === xsi);
  const openings = /<(?:[\w-]+:)?zdarzenie(?=[\s/>])/g;
  const pattern = /<((?:[\w-]+:)?zdarzenie)(?=[\s/>])([^<>]*?)(?:\/>|>([\s\S]*?)<\/\1\s*>)/g;
  const matches = [...history.matchAll(pattern)];
  if (matches.length !== [...history.matchAll(openings)].length) throw new UpstreamError('poczta-polska', 'incomplete tracking event');
  const blocks = [];
  for (const [, , attributes, content = ''] of matches) {
    // Skip only documented empty nil scans with the schema-instance binding.
    if (bound && /^\s+xsi:nil\s*=\s*(['"])(?:true|1)\1\s*$/.test(attributes) && /^[\t\n\r ]*$/.test(content)) continue;
    if (/\s[\w:.-]*:nil\s*=/.test(attributes) && !/^\s+xsi:nil\s*=\s*(['"])(?:false|0)\1\s*$/.test(attributes)) {
      throw new UpstreamError('poczta-polska', 'invalid nil tracking event');
    }
    blocks.push(content);
  }
  return blocks;
}

function requiredSingleton(xml, tag) {
  const openings = new RegExp(`<(?:[\\w-]+:)?${tag}(?=[\\s/>])`, 'g');
  const content = element(xml, tag);
  if (content === null || !openings.test(xml) || openings.test(xml)) {
    throw new UpstreamError('poczta-polska', `expected exactly one ${tag} container`);
  }
  return content;
}

function shipmentEcho(xml) {
  // Przesylka and DanePrzesylki each permit one optional numer. Count a
  // self-closing element too so an earlier matching echo cannot hide a second.
  const openings = /<(?:[\w-]+:)?numer(?=[\s/>])/g;
  if (openings.test(xml) && openings.test(xml)) {
    throw new UpstreamError('poczta-polska', 'more than one shipment number in a response container');
  }
  return element(xml, 'numer');
}

function withoutBlocks(xml, tags) {
  return tags.reduce((text, tag) => text.replace(new RegExp(`<(?:[\\w-]+:)?${tag}(?:\\s[^>]*)?(?:/>|>[\\s\\S]*?</(?:[\\w-]+:)?${tag}>)`, 'g'), ''), xml);
}

// Poczta Polska reports local time in Poland without an offset.
function warsawInstants(local) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(local || '').trim());
  if (!match) return [];
  const [, y, mo, d, h, mi, s] = match.map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, s || 0);
  const wall = new Date(asUtc);
  if (wall.getUTCFullYear() !== y || wall.getUTCMonth() !== mo - 1 || wall.getUTCDate() !== d ||
      wall.getUTCHours() !== h || wall.getUTCMinutes() !== mi || wall.getUTCSeconds() !== (s || 0)) return [];
  const formatter = new Intl.DateTimeFormat('en-US', {timeZone: 'Europe/Warsaw', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
  const offsetAt = instant => {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(instant))
      .filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - instant;
  };
  // Verify by round trip. A skipped hour has no instant and a repeated hour has two.
  const offsets = new Set([asUtc - 24 * HOUR_MS, asUtc, asUtc + 24 * HOUR_MS].map(offsetAt));
  return [...offsets].map(offset => asUtc - offset).filter(instant => instant + offsetAt(instant) === asUtc);
}

export function warsawIso(local) {
  const instants = warsawInstants(local);
  return instants.length === 1 ? new Date(instants[0]).toISOString() : null;
}

async function boundedBody(response, source, kind, limit, checkContentLength = true) {
  if (!response.body) throw new UpstreamError(source, `missing ${kind} response body`);
  if (checkContentLength && Number(response.headers.get('content-length')) > limit) {
    void response.body.cancel().catch(() => {});
    throw new UpstreamError(source, `${kind} response exceeds byte limit`);
  }
  const reader = response.body.getReader(), decoder = new TextDecoder('utf-8', {fatal: true});
  let text = '', size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > limit) {
        throw new UpstreamError(source, `${kind} response exceeds byte limit`);
      }
      text += decoder.decode(value, {stream: true});
    }
  } catch (error) {
    // Reject corrupt encoding and oversized bodies without waiting for cleanup.
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}

function carrierBody(response, carrier) {
  return boundedBody(response, carrier, 'tracking', CARRIER_BODY_MAX_BYTES);
}

function requireCompleteResponse(response, source) {
  if (response.status === 200) return;
  // A partial representation or accepted request is not a complete result.
  // Release these unused success bodies without waiting for cancellation.
  // Existing error replies keep their carrier-specific handling.
  if (response.status > 200 && response.status < 300) void response.body?.cancel().catch(() => {});
  throw new UpstreamError(source, response.status);
}

export async function pocztaLookup(number, env, deps) {
  const envelope = '<?xml version="1.0" encoding="utf-8"?>'
    + '<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:sled="http://sledzenie.pocztapolska.pl">'
    + '<soapenv:Header><wsse:Security soapenv:mustUnderstand="1" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">'
    + `<wsse:UsernameToken><wsse:Username>${POCZTA_USER}</wsse:Username>`
    + `<wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">${POCZTA_PASSWORD}</wsse:Password>`
    + '</wsse:UsernameToken></wsse:Security></soapenv:Header>'
    + `<soapenv:Body><sled:sprawdzPrzesylke><sled:numer>${xmlEscape(number)}</sled:numer></sled:sprawdzPrzesylke></soapenv:Body></soapenv:Envelope>`;
  const response = await deps.fetch(POCZTA_ENDPOINT, {method: 'POST', body: envelope,
    headers: {'content-type': 'text/xml; charset=utf-8', soapaction: 'urn:sprawdzPrzesylke', 'user-agent': UA}});
  requireCompleteResponse(response, 'poczta-polska');
  const xml = await carrierBody(response, 'poczta-polska');
  // The single-shipment SOAP response allows at most one return. Count empty
  // elements too so document order cannot choose a different parcel state.
  const returns = /<(?:[\w-]+:)?return(?=[\s/>])/g;
  if (!returns.test(xml) || returns.test(xml)) {
    throw new UpstreamError('poczta-polska', 'unexpected number of shipment returns');
  }
  const result = element(xml, 'return');
  if (result === null) throw new UpstreamError('poczta-polska', 'unexpected response shape');
  const outer = withoutBlocks(result, ['danePrzesylki']);
  // Przesylka has at most one xs:int result code. Count empty tags as
  // well so a second code cannot silently lose to the first one.
  const statusTags = /<(?:[\w-]+:)?status(?=[\s/>])/g;
  const field = element(outer, 'status');
  if (field === null || !statusTags.test(outer) || statusTags.test(outer)) {
    throw new UpstreamError('poczta-polska', 'expected exactly one shipment result code');
  }
  const text = xmlDecode(field, false).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '');
  const decimal = /^[+-]?[0-9]+$/.exec(text);
  const status = Number(text);
  if (decimal?.[0] !== text || !Number.isInteger(status) || status < -2147483648 || status > 2147483647) {
    throw new UpstreamError('poczta-polska', 'invalid shipment result code');
  }
  if (status === -1 || status === -2) return {found: false, invalid: status === -2,
    note: 'Poczta Polska lists only shipments with at least one event in the last 30 days.'};
  // Poczta documents status 1 as multiple shipments with the same number.
  if (status === 1) return {found: false, ambiguous: true};
  if (status !== 0) throw new UpstreamError('poczta-polska', `unexpected status (${status})`);
  // Each wrapper is singular. Only the individual scan element may repeat.
  const data = requiredSingleton(result, 'danePrzesylki');
  const history = requiredSingleton(data, 'zdarzenia');
  const identities = [shipmentEcho(outer), shipmentEcho(withoutBlocks(data, ['zdarzenia']))];
  if (identities.some(id => id !== null && carrierTrackingNumber(xmlDecode(id)) !== number)) {
    throw new UpstreamError('poczta-polska', 'shipment number does not match the request');
  }
  let latestUncertain = -Infinity;
  const dated = [];
  for (const block of pocztaScanBlocks(history, xml)) {
    const unit = element(block, 'jednostka');
    const own = withoutBlocks(block, ['jednostka', 'przyczyna']);
    // One scan has one timestamp, event code and status name. Nested unit
    // and reason fields are not evidence for the scan's own status.
    const local = xmlDecode(requiredSingleton(own, 'czas'));
    const code = xmlDecode(requiredSingleton(own, 'kod'));
    const status = xmlDecode(requiredSingleton(own, 'nazwa'));
    const instants = warsawInstants(local);
    if (!instants.length || !code || !status) throw new UpstreamError('poczta-polska', 'incomplete tracking event');
    if (instants.length > 1) {
      latestUncertain = Math.max(latestUncertain, ...instants);
      continue;
    }
    dated.push({instant: instants[0], event: {
      code,
      status,
      time: new Date(instants[0]).toISOString(),
      time_local: local,
      location: unit ? xmlDecode(element(unit, 'nazwa') || '') || null : null,
      final: xmlDecode(element(own, 'konczace') || '') === 'true',
    }});
  }
  // Carrier schema provides timestamps, not an ordering guarantee.
  dated.sort((a, b) => a.instant - b.instant);
  const newest = dated[dated.length - 1];
  // Omit a folded scan from the dated history only when every possible
  // instant for it is strictly older than the selected scan.
  if (!newest || newest.instant <= latestUncertain) {
    throw new UpstreamError('poczta-polska', 'no events establish the shipment status');
  }
  const latest = newest.event;
  if (dated.some(({instant, event}) => instant === newest.instant && POCZTA_DELIVERED.has(event.code) !== POCZTA_DELIVERED.has(latest.code))) {
    throw new UpstreamError('poczta-polska', 'conflicting delivery events at the latest scan time');
  }
  return {found: true, status: latest.status, delivered: POCZTA_DELIVERED.has(latest.code), last_update: latest.time,
    last_location: latest.location, events: dated.slice(-10).map(x => x.event)};
}

function shipxScanTime(value) {
  const match = typeof value === 'string' && /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?(Z|[+-]\d{2}:\d{2})$/i.exec(value);
  if (!match || match[0] !== value) return null;
  // Date.parse can roll invalid month-days into the next month. Verify the
  // local calendar before applying the explicit offset used for ordering.
  const wall = match[1].toUpperCase();
  const local = Date.parse(wall + 'Z');
  const fraction = (match[2] ?? '').padEnd(9, '0');
  const ms = Date.parse(`${wall}.${fraction.slice(0, 3)}${match[3].toUpperCase()}`);
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0, 19) !== wall || !Number.isFinite(ms)) return null;
  // Date.parse retains milliseconds only. Keep the remaining digits for
  // ordering without changing the API's ISO-millisecond output format.
  return BigInt(ms) * 1000000n + BigInt(fraction.slice(3));
}

function shipxStatus(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  // Strip only ASCII framing whitespace from status keys. Never fold case
  // or modify internal characters to turn another value into delivered.
  const token = value.replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '');
  return /^[a-z][a-z0-9_]*$/.test(token) ? token : value;
}

export async function inpostLookup(number, env, deps) {
  const url = `https://api-shipx-pl.easypack24.net/v1/tracking/${encodeURIComponent(number)}`;
  const options = {method: 'GET', headers: {accept: 'application/json', 'user-agent': UA}};
  let response = await deps.fetch(url, options);
  // Retry this read only once when the provider explicitly asks for no wait.
  // Keep the original deadline and signal. Do not retry quotas or parse errors.
  if (response.status === 503 && /^0+$/.test(response.headers.get('Retry-After') ?? '') &&
      deps.signal && !deps.signal.aborted && deps.deadline - deps.now() >= SHIPX_RETRY_MIN_REMAINING_MS) {
    void response.body?.cancel().catch(() => {});
    response = await deps.fetch(url, options);
  }
  if (response.status === 404) return {found: false};
  if (response.status === 400 || response.status === 422) return {found: false, invalid: true};
  requireCompleteResponse(response, 'inpost');
  const data = JSON.parse(await carrierBody(response, 'inpost'));
  // ShipX identifies the shipment in the body. Never attach an explicitly
  // different shipment's status to the requested number.
  if (data && Object.hasOwn(data, 'tracking_number')) {
    const id = data.tracking_number;
    if (carrierTrackingNumber(id) !== number) {
      throw new UpstreamError('inpost', 'tracking response identity mismatch');
    }
  }
  const details = Array.isArray(data && data.tracking_details) ? data.tracking_details : [];
  const latest = details[0] || null;
  const hasCurrentState = data != null && Object.hasOwn(data, 'status');
  const explicit = hasCurrentState ? shipxStatus(data.status) : null;
  // ShipX documents current state separately from historical scans. An
  // invalid current state is not absence and must not promote an old scan.
  if (hasCurrentState && explicit === null) throw new UpstreamError('inpost', 'invalid current tracking status');
  const latestStatus = shipxStatus(latest?.status);
  if (explicit === null) {
    const newest = shipxScanTime(latest?.datetime);
    if (newest === null) throw new UpstreamError('inpost', 'tracking history has no dated latest state');
    let preceding = newest;
    for (const scan of details) {
      const time = shipxScanTime(scan?.datetime);
      const scanStatus = shipxStatus(scan?.status);
      if (time === null || time > preceding || scanStatus === null ||
          (time === newest && scanStatus !== latestStatus)) {
        throw new UpstreamError('inpost', 'tracking history does not establish one latest state');
      }
      preceding = time;
    }
  }
  const status = explicit ?? latestStatus;
  if (!status) throw new UpstreamError('inpost', 'unexpected response shape');
  let lastUpdate;
  let events = details.slice(0, 10);
  if (explicit !== null) {
    // History is ancillary when ShipX reports a separate current status.
    // Find the newest usable scan even if the history violates its documented
    // order. Tied scans must all agree before one can time the current status.
    const validScan = scan => shipxStatus(scan?.status) !== null && shipxScanTime(scan.datetime) !== null;
    let latestTime = null, latestScan = null, agrees = false;
    for (const scan of details) {
      const scanState = shipxStatus(scan?.status);
      const time = scanState === null ? null : shipxScanTime(scan.datetime);
      if (time === null) continue;
      if (latestTime === null || time > latestTime) {
        latestTime = time;
        latestScan = scan;
        agrees = scanState === status;
      } else if (time === latestTime && scanState !== status) agrees = false;
    }
    const currentTime = shipxScanTime(data.updated_at);
    if (currentTime !== null && (latestTime === null || currentTime >= latestTime)) lastUpdate = iso(data.updated_at);
    else lastUpdate = agrees ? iso(latestScan.datetime) : null;
    events = events.filter(validScan);
  } else lastUpdate = iso(latest ? latest.datetime : data.updated_at);
  // ShipX's target locker is a destination, not a location from the scan.
  // Its tracking history does not supply an observed city or facility.
  return {found: true, status, delivered: status === 'delivered', last_update: lastUpdate,
    last_location: null,
    events: events.map(d => ({status: shipxStatus(d.status), time: iso(d.datetime)}))};
}

export async function dhlLookup(number, env, deps) {
  const response = await deps.fetch(`https://api-eu.dhl.com/track/shipments?trackingNumber=${encodeURIComponent(number)}`,
    {headers: {'DHL-API-Key': env.DHL_API_KEY, accept: 'application/json', 'user-agent': UA}});
  if (response.status === 404) return {found: false};
  if (!response.ok) throw new UpstreamError('dhl', response.status);
  const data = await response.json();
  const shipment = data && Array.isArray(data.shipments) ? data.shipments[0] : null;
  const s = shipment && shipment.status;
  if (!s) throw new UpstreamError('dhl', 'unexpected response shape');
  const place = s.location && s.location.address && s.location.address.addressLocality;
  return {found: true, status: s.description || s.status || s.statusCode, delivered: s.statusCode === 'delivered',
    last_update: iso(s.timestamp), last_location: typeof place === 'string' && place.trim() ? place.trim() : null,
    events: (Array.isArray(shipment.events) ? shipment.events : []).slice(0, 10)
      .map(e => ({status: e.description || e.status || e.statusCode || null, time: iso(e.timestamp)}))};
}

export const CARRIERS = [
  {id: 'inpost', name: 'InPost', lookup: inpostLookup, source: 'InPost public ShipX tracking (api-shipx-pl.easypack24.net)',
    aliases: ['inpost', 'in post', 'inpost pl', 'inpost poland', 'inpost polska', 'paczkomat', 'paczkomaty', 'paczkomaty inpost',
      'inpost paczkomaty', 'inpost courier', 'inpost kurier', 'easypack']},
  {id: 'poczta-polska', name: 'Poczta Polska', lookup: pocztaLookup, source: 'Poczta Polska S.A. tracking web service (tt.poczta-polska.pl)',
    aliases: ['poczta polska', 'polish post', 'poland post', 'polska poczta', 'pocztex', 'poczta', 'polish postal service', 'poczta polska sa']},
  {id: 'dhl', name: 'DHL', lookup: dhlLookup, requires: 'DHL_API_KEY', source: 'DHL Shipment Tracking - Unified API',
    aliases: ['dhl', 'dhl express', 'dhl parcel', 'dhl paket', 'dhl ecommerce', 'dhl e commerce', 'dhl freight', 'dhl global forwarding',
      'dhl supply chain', 'deutsche post', 'deutsche post dhl', 'dhl group']},
];

function carrierKey(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function activeCarriers(env) {
  return CARRIERS.filter(c => !c.requires || (typeof env[c.requires] === 'string' && env[c.requires].trim()));
}

// Consumer markets listed separately by InPost Group: https://inpost.eu/
const OTHER_INPOST_MARKETS = new Set([
  'uk', 'gb', 'great britain', 'united kingdom', 'italy', 'italia', 'it',
  'spain', 'espana', 'es', 'portugal', 'pt', 'france', 'fr',
  'belgium', 'belgie', 'belgique', 'be', 'netherlands', 'nederland', 'nl'
]);

export function resolveCarrier(value, env) {
  const key = carrierKey(value);
  if (!key) return {carrier: null};
  const padded = ` ${key} `;
  const matches = CARRIERS.filter(c => c.aliases.some(alias => padded.includes(` ${alias} `)));
  if (matches.length > 1) return {carrier: null, ambiguous: true};
  const [hit] = matches;
  if (!hit) return {carrier: null};
  // A legal suffix does not change an explicit UK carrier into Polish ShipX.
  if (hit.id === 'inpost' && /^in ?post (?:uk|united kingdom) (?:limited|ltd)$/.test(key)) return {carrier: null};
  // Don't replace a named foreign consumer market with Polish ShipX.
  // Require a whole qualifier so countries in shipment prose do not route it.
  if (hit.id === 'inpost' && hit.aliases.some(alias =>
    (key.startsWith(alias + ' ') && OTHER_INPOST_MARKETS.has(key.slice(alias.length + 1))) ||
    (key.endsWith(' ' + alias) && OTHER_INPOST_MARKETS.has(key.slice(0, -alias.length - 1))))) {
    return {carrier: null};
  }
  return activeCarriers(env).includes(hit) ? {carrier: hit} : {carrier: null, inactive: hit};
}

function single(url, name) {
  const values = url.searchParams.getAll(name);
  return values.length === 1 ? values[0] : null;
}

async function packageStatus(url, env, deps) {
  const rawNumber = single(url, 'tracking_number');
  const rawCarrier = single(url, 'carrier');
  if (rawNumber === null || rawCarrier === null) return json(400, {error: 'exactly one tracking_number and one carrier parameter are required'});
  if (byteLength(rawNumber) > MAX_PARAM_BYTES || byteLength(rawCarrier) > MAX_PARAM_BYTES) return json(400, {error: 'a parameter is longer than 256 bytes'});
  const copied = rawNumber.trim();
  // Formatting must not turn separate pasted lines into one parcel identity.
  if (TRACKING_LINE_BREAK.test(copied)) {
    return json(400, {error: 'tracking_number must contain one identifier on one line'});
  }
  const dispatchLabel = /^numer[ \t]+nadania(?:[ \t]+przesyłki)?[ \t]*:[ \t]*(.+)$/iu.exec(copied);
  const shipmentLabel = /^shipment[ \t]+number[ \t]*:[ \t]*(.+)$/i.exec(copied);
  if (!dispatchLabel && /^numer[ \t]+nadania(?=[ \t:]|$)/iu.test(copied)) {
    return json(400, {error: 'Separate the postal dispatch label and the tracking number with a colon'});
  }
  if (!shipmentLabel && /^shipment[ \t]+number(?=[ \t:]|$)/i.test(copied)) {
    return json(400, {error: 'Separate the postal shipment label and the tracking number with a colon'});
  }
  const label = dispatchLabel || shipmentLabel || /^(?:tracking[ \t]+number|numer[ \t]+przesyłki)[ \t]*:[ \t]*(.+)$/iu.exec(copied);
  const value = label?.[1] ?? copied;
  const hasDigit = /[0-9]/.test(value);
  // Interchange one ASCII or display hyphen only inside a single ID token.
  const display = hasDigit && /^[A-Za-z0-9]+[\u2010\u2011-][A-Za-z0-9]+$/.test(value);
  const plainLabel = hasDigit && /^[A-Za-z0-9]{6,40}$/.test(value);
  const compact = display ? value.replace(/[\u2010\u2011-]/, '')
    : label ? (plainLabel ? value : '') : copied.replace(/[\s-]+/g, '');
  // Check the carrier alphabet before case conversion can change the identity.
  const number = asciiTrackingNumber(compact);
  if (number === null) return json(400, {error: 'tracking_number must be 6 to 40 ASCII letters or digits'});
  const supported = activeCarriers(env).map(c => c.name);
  const {carrier, ambiguous} = resolveCarrier(rawCarrier, env);
  if (ambiguous) {
    return json(409, {error: 'ambiguous_carrier: specify one carrier', tracking_number: number, supported_carriers: supported});
  }
  if (!carrier) {
    return json(404, {error: `carrier_not_supported: ${rawCarrier.trim().slice(0, 60)} is not one of ${supported.join(', ')}`,
      tracking_number: number, supported_carriers: supported});
  }
  if (dispatchLabel && carrier.id !== 'poczta-polska') {
    return json(400, {error: 'Use the Poczta Polska dispatch label only for a Poczta Polska tracking number'});
  }
  if (shipmentLabel && carrier.id !== 'poczta-polska') {
    return json(400, {error: 'Use the Poczta Polska shipment label only for a Poczta Polska tracking number'});
  }
  let result;
  // One deadline covers carrier headers and body consumption.
  const controller = new AbortController();
  const deadline = deps.now() + CARRIER_DEADLINE_MS;
  const timer = setTimeout(() => controller.abort(), CARRIER_DEADLINE_MS);
  const scopedDeps = {...deps, deadline, signal: controller.signal,
    fetch: (input, init) => deps.fetch(input, {...init, signal: controller.signal})};
  try {
    result = await carrier.lookup(number, env, scopedDeps);
    controller.signal.throwIfAborted();
  } catch (error) {
    return json(502, {error: `${carrier.name} tracking service unavailable, try again shortly`, tracking_number: number, carrier: carrier.name});
  } finally {
    clearTimeout(timer);
  }
  if (result.ambiguous) {
    return json(409, {error: 'ambiguous_shipment: carrier reports multiple shipments with this number',
      tracking_number: number, carrier: carrier.name});
  }
  if (!result.found) {
    return json(404, {error: `tracking_number_not_found: ${carrier.name} has no shipment ${number}${result.invalid ? ' (number rejected as invalid)' : ''}`,
      tracking_number: number, carrier: carrier.name, ...(result.note ? {note: result.note} : {})});
  }
  return json(200, {
    tracking_number: number,
    carrier: carrier.name,
    status: result.status,
    delivered: result.delivered,
    last_location: result.last_location,
    last_update: result.last_update,
    events: result.events,
    as_of: iso(deps.now()),
    source: carrier.source,
    privacy: 'Carrier status, scan times and facility or city names only. No names, street addresses or contact details.',
  });
}

function defaultDeps() {
  return {fetch: (input, init) => fetch(input, init), now: () => Date.now()};
}

// Returns a Response for the routes below, or null so the caller can pass the
// request to the original Worker unchanged.
export async function handleLogistics(request, env = {}, ctx = null, deps = defaultDeps()) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const routes = new Set(['/port-congestion', '/port-congestion/ports', '/package-status', '/package-status/carriers', '/logistics/health']);
  if (!routes.has(path)) return null;
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, {error: 'use GET'});
  if (path === '/logistics/health') return json(200, {ok: true, version: VERSION, ports: PORTS.length, carriers: activeCarriers(env).map(c => c.name)});
  if (path === '/port-congestion/ports') {
    return json(200, {ports: PORTS.map(p => ({name: p.name, country: p.country, locodes: p.locodes, latitude: p.lat, longitude: p.lon, radius_km: p.radius_km})),
      source: DIGITRAFFIC_CREDIT});
  }
  if (path === '/package-status/carriers') return json(200, {carriers: activeCarriers(env).map(c => ({name: c.name, source: c.source}))});
  if (path === '/port-congestion') return portCongestion(url, env, deps);
  return packageStatus(url, env, deps);
}
