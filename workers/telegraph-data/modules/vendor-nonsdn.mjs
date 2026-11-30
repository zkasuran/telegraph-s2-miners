// Prefer the complete structurally parsed current official Commerce export.
// Exact reviewed Treasury XML remains a fail-closed fallback, never re-dated facts.
import snapshot from './non-sdn-snapshot.mjs';
import { screenSnapshot } from './vendor-screen.mjs';
import { readCurrentCommerce, currentSnapshot } from './vendor-commerce-current.mjs';
const URL = 'https://sanctionslistservice.ofac.treas.gov/api/publicationpreview/exports/CONSOLIDATED.XML';
const KEY = 'https://telegraph-data.margyn.workers.dev/.well-known/internal-cache/non-sdn-exact-v1';
const REFRESH = 15 * 60 * 1000, MAX_AGE = 24 * 3600 * 1000;
const MAX_BYTES = 2_000_000;
let current = snapshot, inflight = null, lastAttempt = null, failure = null, changed = false;

export function validationEvidence(value, now = Date.now()) {
  const at = Date.parse(value?.observed_at);
  if (value?.source !== URL || value?.sha256 !== snapshot.sha256 ||
      !Number.isFinite(at) || at > now + 60_000 || now - at > REFRESH ||
      value?.bytes !== 1_078_429) return null;
  return {observed_at:value.observed_at, source:URL, sha256:value.sha256, bytes:value.bytes};
}

export async function revalidateExport(response, now = Date.now()) {
  if (!response.ok || !response.body) throw new Error(`Treasury consolidated: HTTP ${response.status}`);
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('Non-SDN body exceeds bound');
  const reader = response.body.getReader(), chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new Error('Non-SDN body exceeds bound');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const body = new Uint8Array(bytes); let offset = 0;
  for (const c of chunks) { body.set(c, offset); offset += c.byteLength; }
  const digest = await crypto.subtle.digest('SHA-256', body);
  const sha256 = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2,'0')).join('');
  if (sha256 !== snapshot.sha256) {
    const error = new Error('Treasury export changed: reviewed snapshot cannot be revalidated');
    error.changedSource = true; throw error;
  }
  return {observed_at:new Date(now).toISOString(), source:URL, sha256, bytes};
}

function applyEvidence(evidence, cacheHit = false) {
  // Keep the original rows/index object; no parsing or rebuilding a large feed.
  current = {...snapshot, observed_at:evidence.observed_at,
    mode:'live_treasury_exact_revalidation', cache_hit:cacheHit,
    original_observed_at:snapshot.observed_at, revalidation:evidence};
  changed = false;
}
async function cachedEvidence() {
  if (typeof caches === 'undefined' || !caches.default) return null;
  try {
    const r=await caches.default.match(KEY);
    if (!r || Number(r.headers.get('content-length'))>2048) return null;
    const text=await r.text();
    if (text.length>2048) return null;
    return validationEvidence(JSON.parse(text));
  } catch { return null; }
}
async function storeEvidence(evidence) {
  if (typeof caches === 'undefined' || !caches.default) return;
  try { await caches.default.put(KEY,new Response(JSON.stringify(evidence),{
    headers:{'content-type':'application/json','cache-control':'public, max-age=900'}})); }
  catch { /* Valid source observation does not depend on caching. */ }
}
export function warmNonSdnScreen(ctx) {
  if (!ctx?.waitUntil || inflight || lastAttempt !== null && Date.now()-lastAttempt<REFRESH) return;
  lastAttempt=Date.now();
  inflight=(async()=>{
    try {
      // Both sanctions screens share one bounded CSV fetch and parsed source cache.
      // Its rows are Commerce's actual republication, never re-dated
      // Treasury rows or inferred alias IDs/strength categories.
      try {
        current = currentSnapshot('non_sdn', await readCurrentCommerce());
        changed = false; failure = null;
        return;
      } catch (e) { failure = String(e.message).slice(0,180); }
      let evidence=await cachedEvidence();
      const cacheHit=Boolean(evidence);
      if (!evidence) {
        const r=await fetch(URL,{headers:{accept:'application/xml',
          'user-agent':'zkasuran-telegraph-nonsdn/16.0 (bounded official export revalidation)'},
          signal:AbortSignal.timeout(5000),redirect:'follow'});
        evidence=await revalidateExport(r);
      }
      applyEvidence(evidence,cacheHit); failure=null;
      if (!cacheHit) await storeEvidence(evidence);
    } catch(e) {
      failure=String(e.message).slice(0,180);
      if (e.changedSource) {
        changed=true;
        try { if (typeof caches!=='undefined' && caches.default) await caches.default.delete(KEY); } catch {}
      }
    } finally { inflight=null; }
  })();
  ctx.waitUntil(inflight);
}
export function screenNonSdnName(name, data = current, now = Date.now()) {
  const result=screenSnapshot(name,data,now,false);
  const unavailable=changed && data===current ? {available:false,match:null,
    matched_id:null,matched_name:null,matches:[],match_count:0,exact_match:null,
    possible_match:null,error:'Current Treasury export differs from reviewed snapshot'} : {};
  return {...result,...unavailable,
    list_last_changed:data.list_last_changed,
    membership_sources:unavailable.available===false ? [] : data.memberships[result.matched_id] || [],
    membership_sources_observed_at:data.memberships_observed_at || snapshot.observed_at,
    original_observed_at:data.original_observed_at || data.observed_at,
    source_revalidation:data.revalidation || null,
    refresh_in_progress:Boolean(inflight),refresh_error:failure,
    changed_source_requires_rebuild:changed,
    coverage:'OFAC consolidated non-SDN primary names and aliases; program-specific review only, not SDN status, VAT validity, identity or ownership clearance',
    freshness_basis:data.mode === 'live_commerce_csv_parsed'
      ? 'Complete current official Commerce CSV structurally parsed with exact HTTP byte count, current publication and bounded counts; every name/program/membership comes from this fetch; Treasury change date and alias strength are not supplied by CSV'
      : 'Exact complete Treasury XML re-fetched and SHA-256 checked against the reviewed export; list_last_changed and original observation remain separate; source changes require a reviewed rebuild',
    max_age_seconds:MAX_AGE/1000};
}

export async function prepareNonSdnScreen(ctx) {
  warmNonSdnScreen(ctx);
  const now = Date.now(), age = now - Date.parse(current.observed_at);
  const publishedAge = current.published_at ? now - Date.parse(current.published_at) : 0;
  if (!inflight || !changed && Number.isFinite(age) && age >= -60_000 && age <= MAX_AGE &&
      Number.isFinite(publishedAge) && publishedAge >= -60_000 && publishedAge <= MAX_AGE) return;
  let timer;
  try { await Promise.race([inflight,new Promise(resolve => { timer=setTimeout(resolve,13500); })]); }
  finally { clearTimeout(timer); }
}
