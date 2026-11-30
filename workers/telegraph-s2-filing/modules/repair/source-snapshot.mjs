// Owner-authorized source-level reuse. A snapshot is not a new SEC retrieval.
const MAX_AGE = 300000;
const MAX_BYTES = 6000000;
let store;
const memory = new Map();
const memorySizes = new Map();
const observations = new WeakMap();
let memoryBytes = 0;
function retain(key, envelope, bytes) {
  memoryBytes -= memorySizes.get(key) || 0;
  memory.set(key, envelope); memorySizes.set(key, bytes); memoryBytes += bytes;
  while (memory.size > 16 || memoryBytes > 12000000) {
    const oldest = memory.keys().next().value;
    memoryBytes -= memorySizes.get(oldest); memorySizes.delete(oldest);
    memory.delete(oldest);
  }
}
const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const permitted = url => {
  // Fiscal metadata uses just this issuer-specific annual concept. Never cache
  // an arbitrary XBRL endpoint or turn an unverified calendar into a fallback.
  if (/^https:\/\/data\.sec\.gov\/api\/xbrl\/companyconcept\/CIK\d{10}\/us-gaap\/NetIncomeLoss\.json$/.test(url)) return true;
  if (url === 'https://www.sec.gov/files/company_tickers.json' || /^https:\/\/data\.sec\.gov\/submissions\/CIK\d{10}(?:-submissions-\d{3})?\.json$/.test(url)) return true;
  try {
    const u = new URL(url), keys = [...u.searchParams.keys()];
    return u.origin === 'https://efts.sec.gov' && u.pathname === '/LATEST/search-index' &&
      !u.username && !u.password && !u.hash && keys.length === 1 && keys[0] === 'keysTyped' &&
      u.searchParams.get('keysTyped').length > 0 && new TextEncoder().encode(u.searchParams.get('keysTyped')).byteLength <= 256;
  } catch { return false; }
};

export function bindSourceStore(binding) { store = binding; }

export async function rememberSource(url, record) {
  const now = Date.now();
  if (!permitted(url) || !Number.isFinite(record?.at) || record.at > now || now - record.at >= MAX_AGE || record.source_error) return;
  try {
    const key = 'sec-source-snapshot-v1-' + await sha(url);
    const object = record.data !== null && typeof record.data === 'object';
    const seen = object ? observations.get(record.data) : null;
    // A repeat of the same in-process fetched object is not a new observation.
    // Its already-generated envelope retains the original retrieval/expiry time.
    if (seen?.at === record.at && seen.key === key && memory.has(key)) return;
    const payload = JSON.stringify({url, at: record.at, data: record.data});
    const bytes = new TextEncoder().encode(payload).byteLength;
    if (bytes > MAX_BYTES + 1024) return;
    const hash = await sha(payload);
    const envelope = {version: 1, hash, payload};
    retain(key, envelope, bytes);
    if (object) observations.set(record.data, {at: record.at, key});
    // Short-lived source copies use the edge cache, never Workers KV. The
    // envelope's original retrieval time remains authoritative on recovery.
    if (typeof caches !== 'undefined') {
      await caches.default.put(new Request('https://telegraph-s2-filing.margyn.workers.dev/__verified-source-cache/' + key),
        new Response(JSON.stringify(envelope), {headers: {
          'content-type': 'application/json', 'cache-control': 'public, max-age=300',
        }}));
    }
  } catch { /* Storage cannot change a fresh source result. */ }
}

export async function recoverSource(url, error) {
  if (!permitted(url) || !['upstream_unavailable', 'upstream_timeout'].includes(error?.code) ||
      !/^(?:(?:SEC returned HTTP|SEC directory HTTP|ADR identity HTTP) (?:403|429|500|502|503|504)\b|SEC did not return valid JSON within the request time budget\.$|The SEC read exceeded the request time budget\.$)/.test(error.message || '')) return null;
  try {
    const key = 'sec-source-snapshot-v1-' + await sha(url), now = Date.now();
    let envelope = memory.get(key);
    // A stale memory entry must not mask a more recent persistent observation.
    if (envelope) {
      const p = JSON.parse(envelope.payload);
      if (!Number.isFinite(p.at) || p.at > now || now - p.at >= MAX_AGE) envelope = null;
    }
    if (!envelope && typeof caches !== 'undefined') {
      try {
        const response = await caches.default.match(new Request('https://telegraph-s2-filing.margyn.workers.dev/__verified-source-cache/' + key));
        if (response?.ok) {
          const text = await response.text();
          if (new TextEncoder().encode(text).byteLength <= MAX_BYTES + 1000000) envelope = JSON.parse(text);
        }
      } catch { /* A cache failure cannot turn source failure into evidence. */ }
    }
    if (!envelope && store) envelope = await store.get(key, 'json');
    if (envelope?.version !== 1 || typeof envelope.payload !== 'string' ||
        new TextEncoder().encode(envelope.payload).byteLength > MAX_BYTES + 1024 || envelope.hash !== await sha(envelope.payload)) return null;
    const p = JSON.parse(envelope.payload);
    if (p.url !== url || !Number.isFinite(p.at) || p.at > now || now - p.at >= MAX_AGE) return null;
    return {data: p.data, at: p.at, as_of: new Date(p.at).toISOString(), via: 'bounded_source_snapshot',
      source_error: {code: error.code, message: error.message}, bytes: new TextEncoder().encode(JSON.stringify(p.data)).byteLength};
  } catch { return null; }
}

export function discloseSources(answer, observations, now = Date.now()) {
  const recovered = observations.filter(o => o.source_error);
  if (!recovered.length) return answer;
  const oldest = Math.min(...observations.map(o => o.at));
  const age = (now - oldest) / 1000;
  // A long multi-source read may outlive a snapshot that was eligible earlier.
  if (!Number.isFinite(age) || age < 0 || age >= MAX_AGE / 1000) throw new Error('SEC source snapshot expired while validating the answer');
  answer.as_of = new Date(oldest).toISOString();
  answer.checked_at = new Date(now).toISOString();
  answer.confidence = Math.min(answer.confidence, 0.95);
  answer.freshness = {mode: 'bounded_source_snapshot_on_source_error', max_age_seconds: 300,
    snapshot_as_of: answer.as_of, age_seconds: age, checked_at: answer.checked_at,
    latest_upstream_verified: false, sources: observations.map(o => ({source: o.url, as_of: o.as_of,
      retrieved_via: o.via, recovered: !!o.source_error, ...(o.source_error ? {upstream_error: o.source_error} : {})})),
    policy: 'Count recomputed from complete SEC source metadata and revalidated issuer identity; reused sources are less than five minutes old, with all original issuer, date, form and history checks. Subsequent filings or corrections may not yet appear.'};
  answer.summary += `\nSnapshot notice: ${recovered.length} SEC source read(s) failed. The count is recomputed from previously retrieved complete SEC metadata; oldest source retrieval ${answer.as_of}, ${age.toFixed(1)} seconds old. No fresh SEC verification was possible for the reused source(s); subsequent filings or corrections may not yet appear. checked_at is local validation time.`;
  answer.limits += ' On temporary SEC failure only, complete source metadata less than five minutes old may be reused, with original timestamps and explicit source-by-source freshness.';
  return answer;
}
