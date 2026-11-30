// Reviewed official Commerce CSV, independently reconciled with its JSON export.
// A byte-for-byte complete re-fetch is required; changed exports cannot renew rows.
import reviewed from './commerce-reviewed.mjs';
const URL = 'https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.csv';
const KEY = 'https://telegraph-data.margyn.workers.dev/.well-known/internal-cache/commerce-exact-g51-v1';
const REFRESH = 15 * 60 * 1000, MAX_AGE = 24 * 3600 * 1000;
let evidence = null, inflight = null, lastAttempt = null, failure = null;

export function validateEvidence(value, now = Date.now()) {
  const observed = Date.parse(value?.observed_at), published = Date.parse(value?.published_at);
  if (value?.source !== URL || value?.sha256 !== reviewed.sha256 || value?.bytes !== reviewed.bytes ||
      !Number.isFinite(observed) || !Number.isFinite(published) ||
      observed > now + 60_000 || published > observed + 60_000 ||
      now - observed > REFRESH || now - published > MAX_AGE) return null;
  return {source:URL, sha256:reviewed.sha256, bytes:reviewed.bytes,
    observed_at:value.observed_at, published_at:value.published_at};
}

export async function revalidateCsv(response, now = Date.now()) {
  if (response.status !== 200 || !response.body) throw new Error(`Commerce CSV: HTTP ${response.status}`);
  const length = Number(response.headers.get('content-length'));
  const published = Date.parse(response.headers.get('last-modified'));
  const served = Date.parse(response.headers.get('date'));
  if (length !== reviewed.bytes || response.headers.has('content-range')) throw new Error('Commerce CSV is not the complete reviewed export');
  if (!Number.isFinite(published) || !Number.isFinite(served) ||
      now - published > MAX_AGE || published > now + 60_000 ||
      Math.abs(now - served) > REFRESH) throw new Error('Commerce CSV publication/HTTP date is not sufficiently recent');
  // One bounded buffer, no full-text decode, CSV parsing or large chunk copy.
  const body = new Uint8Array(reviewed.bytes);
  const reader = response.body.getReader();
  let bytes = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (bytes + value.byteLength > body.byteLength) throw new Error('Commerce CSV exceeds reviewed byte count');
      body.set(value, bytes); bytes += value.byteLength;
    }
  } finally { await reader.cancel().catch(() => {}); }
  if (bytes !== body.byteLength) throw new Error('Truncated Commerce CSV');
  const digest = await crypto.subtle.digest('SHA-256', body);
  const sha256 = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,'0')).join('');
  if (sha256 !== reviewed.sha256) throw new Error('Commerce CSV changed: reviewed records cannot be revalidated');
  // Timestamp only after the entire source has been received and checked.
  return {source:URL, sha256, bytes, observed_at:new Date(Date.now()).toISOString(),
    published_at:new Date(published).toISOString()};
}

async function cached() {
  if (typeof caches === 'undefined' || !caches.default) return null;
  try {
    const r = await caches.default.match(KEY);
    if (!r || Number(r.headers.get('content-length')) > 2048) return null;
    const text = await r.text();
    return text.length <= 2048 ? validateEvidence(JSON.parse(text)) : null;
  } catch { return null; }
}
async function store(value) {
  if (typeof caches === 'undefined' || !caches.default) return;
  try { await caches.default.put(KEY, new Response(JSON.stringify(value), {
    headers:{'content-type':'application/json','cache-control':'public, max-age=900'}})); }
  catch { /* Source evidence is independent of cache success. */ }
}

export async function readExactCommerce() {
  const fresh = validateEvidence(evidence);
  if (fresh) return fresh;
  if (inflight) return inflight;
  if (lastAttempt !== null && Date.now() - lastAttempt < REFRESH) throw new Error(failure || 'Commerce CSV revalidation unavailable');
  lastAttempt = Date.now();
  inflight = (async () => {
    try {
      let next = await cached();
      if (!next) {
        const r = await fetch(URL, {headers:{accept:'text/csv',
          'user-agent':'zkasuran-telegraph-vendor-g51/1.0 (bounded official CSV verification)'},
          signal:AbortSignal.timeout(12000), redirect:'manual'});
        next = await revalidateCsv(r);
        await store(next);
      }
      evidence = next; failure = null;
      return next;
    } catch (e) { failure = String(e.message).slice(0,180); throw e; }
    finally { inflight = null; }
  })();
  return inflight;
}

export function csvSnapshot(kind, observation) {
  const value = validateEvidence(observation);
  if (!value || !['sdn','non_sdn'].includes(kind)) throw new Error('No current complete Commerce CSV evidence');
  return {...reviewed[kind], observed_at:value.observed_at, published_at:value.published_at,
    mode:'live_commerce_csv_exact_revalidation', publisher:'US Department of Commerce International Trade Administration',
    sources:[URL, 'https://sanctionslist.ofac.treas.gov/Home/' + (kind === 'sdn' ? 'SdnList' : 'ConsolidatedList')],
    sha256:reviewed.sha256, original_observed_at:reviewed.observed_at,
    membership_sources_observed_at:value.observed_at,
    revalidation:value, upstream_last_updated:null};
}
