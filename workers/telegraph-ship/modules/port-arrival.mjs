// Fintraffic / Digitraffic CC BY 4.0 source-only evidence, not shipment risk labels.
const SOURCE = 'https://meri.digitraffic.fi/api/port-call/v1/port-calls';
const UA = 'zkasuran-port-arrival-evidence/20.0 (Telegraph; bounded source lookup; +https://telegraph-ship.margyn.workers.dev/)';
const snapshots = new Map();
const inFlight = new Map();
const TTL = 30_000;

function reference(subject) {
  const namedSource = /\b(?:Fintraffic|Digitraffic|Portnet)\b/i.test(subject);
  // A complete source-neutral record signature can establish lookup scope too.
  // Anchor the whole request so another source, vessel, deadline or assertion
  // cannot be silently ignored. All references and observations are subsequently
  // matched against the live source; this syntax does not attest caller facts.
  const stamp = '\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(?:\\.\\d{1,3})?(?:Z|[+-]\\d\\d:\\d\\d)';
  const recordSignature = new RegExp(`^Port[ -]call\\s+\\d{5,10}\\s+at\\s+FI[A-Z]{3},\\s*IMO\\s+\\d{7}:\\s*recorded cargo arrival;\\s*ETA\\s+${stamp};\\s*ATA\\s+${stamp}\\.?$`, 'i');
  if (!namedSource && !recordSignature.test(subject)) return null;
  const noCommitment = /\bno\s+(?:(?:shipment|cargo)\s+)?(?:delivery\s+commitment|promised\s+(?:delivery|window)|delivery\s+deadline)\b/i.test(subject);
  // A bounded source lookup also works without a caller's explicit negative clause.
  // Decline additional delivery terms that this vessel record cannot verify.
  if (!noCommitment && /\b(?:delivery|commitment|commitments|promised|promise|deadline|deadlines|window|windows|sla)\b/i.test(subject)) return null;
  // These require evidence beyond a completed vessel arrival, or an old snapshot.
  if (/\b(?:archived|historical|original|forecast|customs|weather|storm|congestion|cutoff|hold|guaranteed|deliver\s+by)\b/i.test(subject)) return null;
  // Accept quoted source JSON keys and IDs as well as existing prose notation.
  const ids = [...subject.matchAll(/\b(?:port[\s-]*call|call)(?:\s*(?:id|number))?\s*["']?\s*[:#=]?\s*["']?\s*(\d{5,10})\b/gi)].map(m => m[1]);
  const ports = [...subject.matchAll(/\b(FI[A-Z]{3})\b/gi)].map(m => m[1].toUpperCase());
  const imos = [...subject.matchAll(/\bIMO(?:[\s-]*(?:Lloyds|number|id))?\s*["']?\s*[:#=]?\s*["']?\s*(\d{7})\b/gi)].map(m => m[1]);
  // Source IDs or IMOs can locate a port when exactly one current call matches
  // every supplied reference; never pick a visit based on name or nearest ETA.
  if (new Set(ids).size > 1 || new Set(ports).size > 1 || new Set(imos).size > 1) return null;
  if (!ids.length && !imos.length) return null;
  return {id: ids.length ? Number(ids[0]) : null, imo: imos.length ? Number(imos[0]) : null, port: ports[0] ?? null};
}

function utc(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) && new Date(t).toISOString() === value ? t : null;
}


function observationTime(value) {
  // RFC 3339 sections 4.2/4.3/5.6: subtract numeric offsets from local clocks.
  // -00:00 gives a known UTC instant without asserting a known local offset.
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d):(\d\d)(?:\.(\d{1,3}))?(Z|[+-]\d\d:\d\d)$/.exec(value);
  if (!m || +m[2] > 23 || +m[3] > 59 || +m[4] > 59) return null;
  const local = `${m[1]}T${m[2]}:${m[3]}:${m[4]}.${(m[5] || '').padEnd(3, '0')}Z`;
  const clock = Date.parse(local);
  if (!Number.isFinite(clock) || new Date(clock).toISOString() !== local) return null;
  let offset = 0;
  if (m[6] !== 'Z') {
    const hours = +m[6].slice(1, 3), minutes = +m[6].slice(4, 6);
    if (hours > 23 || minutes > 59) return null;
    offset = (hours * 60 + minutes) * 60_000 * (m[6][0] === '+' ? 1 : -1);
  }
  return clock - offset;
}

function lookupUrl(ref, subject) {
  const url = new URL(SOURCE);
  if (ref.port) url.searchParams.set('locode', ref.port);
  // The unbounded/current listing drops older calls. When an exact ETA is
  // supplied, use the documented UTC day filters to retrieve that visit.
  // This only locates candidates: the ID, port, IMO and every supplied ETA/ATA
  // still have to match the fetched record below. Never guess a visit by date.
  const values = [...subject.matchAll(/\bETA\b["']?\s*[:=]?\s*["']?\s*(\d[^\s;,)"']*)/gi)]
    .map(m => observationTime(m[1].replace(/\.$/, '')));
  if ((ref.port || ref.imo) && values.length && !values.includes(null) && new Set(values).size === 1) {
    const start = Math.floor(values[0] / 86_400_000) * 86_400_000;
    url.searchParams.set('etaFrom', new Date(start).toISOString());
    url.searchParams.set('etaTo', new Date(start + 86_400_000).toISOString());
    if (ref.imo) url.searchParams.set('imo', String(ref.imo));
  }
  return url.href;
}

async function snapshot(sourceUrl) {
  const hit = snapshots.get(sourceUrl);
  if (hit && Date.now() - hit.fetchedAt < TTL) return hit;
  if (inFlight.has(sourceUrl)) return inFlight.get(sourceUrl);
  const pending = (async () => {
    const response = await fetch(sourceUrl, {
      headers: {'User-Agent': UA, 'Accept': 'application/json'},
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`port-call source HTTP ${response.status}`);
    const doc = await response.json();
    if (!doc || !Array.isArray(doc.portCalls)) throw new Error('invalid port-call source');
    const value = {doc, fetchedAt: Date.now()};
    if (snapshots.size >= 60) snapshots.clear();
    snapshots.set(sourceUrl, value);
    return value;
  })();
  inFlight.set(sourceUrl, pending);
  try { return await pending; } finally { inFlight.delete(sourceUrl); }
}

function deltaMinutes(ms) {
  // Preserve exact elapsed minutes without rounding source timestamps.
  let a = ms, b = 60_000;
  const gcd = (x, y) => { while (y) [x, y] = [y, x % y]; return x; };
  const d = gcd(Math.abs(a), b); a /= d; b /= d;
  return b === 1 ? String(a) : `${a}/${b}`;
}

export async function portArrivalEvidence(subject) {
  const ref = reference(subject);
  if (!ref) return null;
  try {
    const sourceUrl = lookupUrl(ref, subject);
    const {doc, fetchedAt} = await snapshot(sourceUrl);
    const calls = doc.portCalls.filter(c => (ref.id === null || c.portCallId === ref.id)
      && (ref.imo === null || c.imoLloyds === ref.imo) && (!ref.port || c.portToVisit === ref.port));
    if (calls.length !== 1) return null;
    const c = calls[0];
    if (typeof c.portToVisit !== 'string' || !/^FI[A-Z]{3}$/.test(c.portToVisit)) return null;
    if (c.arrivalWithCargo !== true || typeof c.vesselName !== 'string' || !c.vesselName.trim() || !Number.isSafeInteger(c.imoLloyds) || c.imoLloyds <= 0) return null;
    // Do not choose among multiple berth events or infer event identity from names.
    const areas = (c.portAreaDetails || []).filter(a => a.eta && a.etaTimestamp && a.ata && a.ataTimestamp);
    if (areas.length !== 1) return null;
    const a = areas[0];
    const eta = utc(a.eta), etaUpdate = utc(a.etaTimestamp), ata = utc(a.ata), ataUpdate = utc(a.ataTimestamp);
    // Both field updates must be observed; ETA may be revised after the actual event.
    if ([eta, etaUpdate, ata, ataUpdate].includes(null) || !(etaUpdate <= fetchedAt && ata <= ataUpdate && ataUpdate <= fetchedAt)) return null;
    const etaRecordedAfterArrival = etaUpdate > ata;
    // Match complete supplied observations, then compare instants without rounding.
    // Never accept a valid UTC prefix followed by a contradictory/malformed offset.
    for (const [label, expected] of [['ETA', eta], ['ATA', ata]]) {
      // Source JSON uses quoted eta/ata keys and values; validate those too.
      const quotedPrefix = `["']${label}["']\\s*:`;
      const quoted = [...subject.matchAll(new RegExp(`${quotedPrefix}\\s*(?:["']([^"']*)["']|([^\\s,}]+))`, 'gi'))];
      if (quoted.some(m => observationTime(m[1] ?? m[2]) !== expected)) return null;
      if (new RegExp(quotedPrefix, 'i').test(subject) && !quoted.length) return null;
      const prefix = `\\b${label}\\b["']?\\s*[:=]?\\s*["']?\\s*`;
      const matches = [...subject.matchAll(new RegExp(`${prefix}(\\d[^\\s;,)"']*)`, 'gi'))];
      if (matches.some(m => observationTime(m[1].replace(/\.$/, '')) !== expected)) return null;
      if (new RegExp(`${prefix}\\d`, 'i').test(subject) && !matches.length) return null;
    }
    const signed = deltaMinutes(ata - eta);
    const chronology = etaRecordedAfterArrival ? '; the ETA field was updated after arrival, so this difference cannot measure pre-arrival forecast error' : '';
    return {
      intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information',
      // Explicit success/provenance envelope: a sourced observation is not a provider failure.
      error: false,
      detail: 'Public port-call evidence was verified; no language-model provider was invoked.',
      model: 'none',
      provider_diagnostics: {invoked: false, reason: 'verified_public_port_call', source_http_status: 200},
      summary: `Insufficient information for shipment delay risk. Fintraffic records ${c.vesselName} at ${c.portToVisit} arriving ${signed} signed minutes against the recorded ETA (ATA ${a.ata}; ETA ${a.eta}), which does not establish a shipment delivery commitment or delay cause${chronology}.`,
      factors: [{kind: 'observed_port_arrival', port_call_id: c.portCallId, port: c.portToVisit,
        port_area: a.portAreaCode ?? null, berth: a.berthCode ?? null, imo: c.imoLloyds,
        eta: a.eta, eta_updated_at: a.etaTimestamp, ata: a.ata, ata_updated_at: a.ataTimestamp,
        actual_minus_recorded_eta_minutes: signed,
        ...(etaRecordedAfterArrival ? {eta_recorded_after_arrival: true} : {})}],
      source: SOURCE, source_lookup: sourceUrl, as_of: new Date(fetchedAt).toISOString(),
      attribution: 'Fintraffic / Digitraffic, CC BY 4.0; selected fields and calculated elapsed minutes.',
      license: 'https://creativecommons.org/licenses/by/4.0/',
      scope: 'Recorded vessel arrival, not an archived forecast or a shipment delivery commitment.'
    };
  } catch (_) {
    // Existing registered handler remains available for unsupported/source-unavailable scope.
    return null;
  }
}
