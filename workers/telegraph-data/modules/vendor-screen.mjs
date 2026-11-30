// Treasury SDN data only. Snapshot provenance and bounded age are visible to callers.
// Live refresh runs once per isolate per interval, never once per user query.
import snapshot from './ofac-snapshot.mjs';
import { readCommerceSdn, cachedCommerceSdn } from './vendor-commerce.mjs';
import { readCurrentCommerce, currentSnapshot } from './vendor-commerce-current.mjs';
import { normalizeName, buildIndex, candidates } from './vendor-index.mjs';
import { aliasCategory } from './vendor-alias-category.mjs';
export { normalizeName } from './vendor-index.mjs';
const ROOT = 'https://sanctionslistservice.ofac.treas.gov/api/publicationpreview/exports/';
const UA = 'zkasuran-telegraph-vendor-screen/3.0 (public Treasury SDN verification)';
const MAX_AGE = 24 * 60 * 60 * 1000;
const REFRESH = 15 * 60 * 1000;
let current = snapshot;
let lastAttempt = 0;
let inflight = null;
let lastFailure = null;
let lastDirectFailure = null;
const INDEXES = new WeakMap();

export function csvRows(text) {
  text = text.replace(/\x1a\s*$/, ''); // Treasury files end with a DOS EOF marker.
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) { row.push(field); field = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); if (row.some(x => x.trim())) rows.push(row);
      row = []; field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('Unterminated CSV field');
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

export function parseLists(primary, aliases) {
  const clean = v => String(v || '').trim() === '-0-' ? '' : String(v || '').trim();
  const rows = csvRows(primary).map(r => {
    if (r.length !== 12 || !/^\d+$/.test(r[0]) || !r[1]) throw new Error('Invalid SDN CSV row');
    return [r[0], r[1].trim(), clean(r[2]), clean(r[3]), []];
  });
  const ids = new Map(rows.map(r => [r[0], r]));
  if (ids.size !== rows.length || !rows.length) throw new Error('Empty or duplicate SDN identifiers');
  let count = 0;
  for (const a of csvRows(aliases)) {
    if (a.length !== 5 || !/^\d+$/.test(a[0]) || !/^\d+$/.test(a[1]) || !a[3]) throw new Error('Invalid alias CSV row');
    const parent = ids.get(a[0]);
    if (!parent) throw new Error('Alias lacks a primary entry; inconsistent source generation');
    parent[4].push([a[1], a[3].trim(), clean(a[2])]); count++;
  }
  return {rows, alias_count:count};
}

async function readFile(name) {
  const r = await fetch(ROOT + name, {headers:{accept:'text/csv', 'user-agent':UA},
    signal:AbortSignal.timeout(8000), redirect:'follow'});
  if (!r.ok) throw new Error(`Treasury ${name}: HTTP ${r.status}`);
  const text = await r.text();
  if (text.length > 15_000_000) throw new Error('Treasury response exceeds bound');
  return text;
}

function refresh(ctx) {
  if (!ctx?.waitUntil || inflight || Date.now() - lastAttempt < REFRESH) return;
  lastAttempt = Date.now();
  inflight = (async () => {
    try {
      let next = await cachedCommerceSdn(snapshot.rows.length);
      if (!next) try { next = currentSnapshot('sdn', await readCurrentCommerce()); }
      catch (e) { lastFailure = String(e.message).slice(0, 180); }
      if (!next) try {
        const primary = await readFile('SDN.CSV');
        const aliases = await readFile('ALT.CSV');
        const parsed = parseLists(primary, aliases);
        next = {...parsed, observed_at:new Date().toISOString(), mode:'live',
          sources:[ROOT+'SDN.CSV', ROOT+'ALT.CSV']};
        lastDirectFailure = null;
      } catch (e) {
        lastDirectFailure = String(e.message).slice(0, 180);
        next = await readCommerceSdn(snapshot.rows.length);
      }
      // Complete, validated source replacement only; never re-date old rows.
      if (next.rows.length < snapshot.rows.length * 0.8) throw new Error('Unexpectedly incomplete SDN list');
      INDEXES.delete(current); // Imported fallback remains reachable; release its old name/token index.
      current = next;
      lastFailure = null;
    } catch (e) { lastFailure = String(e.message).slice(0, 180); }
    finally { inflight = null; }
  })();
  ctx.waitUntil(inflight);
}

export function screenSnapshot(name, data = current, now = Date.now(), classifyAliases = true) {
  const sourceTime = Date.parse(data.observed_at);
  const age = now - sourceTime;
  const publicationAge = data.published_at ? now - Date.parse(data.published_at) : null;
  const evidence = {sources:data.sources, list_observed_at:data.observed_at,
    list_size:data.rows.length, alias_count:data.alias_count,
    data_mode:data.mode || 'bundled_snapshot', max_age_seconds:MAX_AGE/1000,
    publisher:data.publisher || 'US Treasury OFAC', list_published_at:data.published_at || null,
    upstream_last_updated:data.upstream_last_updated || null,
    shared_cache_hit:Boolean(data.cache_hit), source_revalidation:data.revalidation || null,
    publication_age_seconds:publicationAge === null ? null : Math.max(0, Math.floor(publicationAge/1000)),
    age_seconds:Math.max(0, Math.floor(age/1000)), snapshot_sha256:data.sha256 || null};
  if (!Number.isFinite(age) || age < -60_000 || age > MAX_AGE ||
      (publicationAge !== null && (!Number.isFinite(publicationAge) || publicationAge < -60_000 || publicationAge > MAX_AGE))) {
    return {...evidence, available:false, match:null, error:'No sufficiently recent complete SDN list is available'};
  }
  const query = normalizeName(name);
  if (!query) return {...evidence, available:false, match:null, error:'No name supplied'};
  let index = data.compact_index || INDEXES.get(data);
  if (!index) {
    index = buildIndex(data.rows);
    INDEXES.set(data, index);
  }
  const found = candidates(query, data, index);
  const matches = found.matches.map(m => classifyAliases ? {...m, ...aliasCategory(m, now)} : m);
  const reliable = m => m.match_kind === 'exact_primary' || (m.match_kind === 'exact_alias' && m.alias_category === 'strong');
  // Keep every candidate; prioritize primary/strong names over weak-only signals.
  matches.sort((a, b) => Number(reliable(b)) - Number(reliable(a)));
  const strongMatch = found.exact && (!classifyAliases || matches.some(reliable)), top = matches[0];
  const weakOnly = classifyAliases && found.exact && matches.length > 0 && matches.every(m => m.alias_category === 'weak');
  return {...evidence, available:true, match:strongMatch, possible_match:!strongMatch && matches.length > 0,
    weak_alias_only:weakOnly, unclassified_alias_only:found.exact && !strongMatch && !weakOnly,
    score:strongMatch ? 1 : 0, matched_name:top?.matched_name || null,
    type:top?.type || null, program:top?.program || null,
    matched_id:top?.id || null, match_count:matches.length,
    matches:matches.slice(0,5), exact_match:found.exact,
    coverage:'OFAC SDN primary names and aliases only; not other lists, ownership or identity clearance'};
}

export function screenVendorName(name, ctx) {
  refresh(ctx);
  return {...screenSnapshot(name), refresh_in_progress:Boolean(inflight), refresh_error:lastFailure,
    direct_source_error:lastDirectFailure};
}

export function warmVendorScreen(ctx) { refresh(ctx); }

export async function prepareVendorScreen(ctx) {
  refresh(ctx);
  const now = Date.now(), age = now - Date.parse(current.observed_at);
  const publishedAge = current.published_at ? now - Date.parse(current.published_at) : 0;
  if (!inflight || Number.isFinite(age) && age >= -60_000 && age <= MAX_AGE &&
      Number.isFinite(publishedAge) && publishedAge >= -60_000 && publishedAge <= MAX_AGE) return;
  // A cold isolate must finish cache/source hydration before screening against
  // an already expired fallback. Failure remains explicit after a bounded wait.
  let timer;
  try { await Promise.race([inflight,new Promise(resolve => { timer=setTimeout(resolve,13500); })]); }
  finally { clearTimeout(timer); }
}
