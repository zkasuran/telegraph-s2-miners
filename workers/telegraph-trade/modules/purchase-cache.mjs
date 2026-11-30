// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Whole public dataset, never a question cache. No Workers KV binding or writes.
const REGISTRY = 'https://data.cityofchicago.org/resource/gxzc-43gg.json';
const COLUMNS = 'invoice_code,vendor_description,vendor_code,invoice_description,amount_dollars,date_of_invoice,date_of_goods_received,date_of_check,fund_code';
const LIMIT = 10000;
const TTL = 45 * 60 * 1000;
const BACKOFF = 5 * 60 * 1000;
const KEY = new Request('https://telegraph-trade.margyn.workers.dev/__purchase-source-cache/v1');
const FAILURE_KEY = new Request(KEY.url + '/retry');
const UA = 'Telegraph-S2-zkasuran-purchase/6.0 (+https://github.com/zkasuran/telegraph-catalog-miners; whole-public-source refresh)';
let current, hydrated, pending, retryAt = 0;

export function sourceURL() {
  const url = new URL(REGISTRY);
  url.searchParams.set('$select', COLUMNS);
  url.searchParams.set('$order', 'invoice_code,vendor_code,fund_code');
  url.searchParams.set('$limit', String(LIMIT));
  return url.href;
}

function indexArchive(archive) {
  if (!archive || archive.source_url !== sourceURL() || !Number.isFinite(Date.parse(archive.source_observed_at)) ||
      !/^[a-f0-9]{64}$/.test(archive.source_sha256 || '') || !Array.isArray(archive.rows) ||
      !archive.rows.length || archive.rows.length >= LIMIT || archive.rows.length !== archive.row_count) throw new Error('Invalid complete source cache');
  const index = new Map();
  for (const row of archive.rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Invalid source row');
    // Keep incomplete published records: they make their invoice unknown, not
    // the thousands of unrelated complete invoices unavailable.
    if (typeof row.invoice_code !== 'string' || !row.invoice_code.trim()) continue;
    if (!index.has(row.invoice_code)) index.set(row.invoice_code, []);
    index.get(row.invoice_code).push(row);
  }
  return {...archive, index};
}

function fresh(archive) {
  const age = Date.now() - Date.parse(archive?.source_observed_at);
  return Number.isFinite(age) && age >= 0 && age < TTL;
}

async function hydrate() {
  if (!hydrated) hydrated = (async () => {
    try {
      const cache = globalThis.caches?.default;
      if (!cache) return;
      const cached = await cache.match(KEY);
      if (cached) {
        const archive = indexArchive(await cached.json());
        if (fresh(archive)) current = archive;
      }
      const failure = await cache.match(FAILURE_KEY);
      if (failure) {
        const value = (await failure.json()).retry_at;
        if (Number.isFinite(value) && value <= Date.now() + BACKOFF) retryAt = value;
      }
    } catch { /* Cache failure never changes the source verifier's fallback. */ }
  })();
  return hydrated;
}

export async function freshRecords(id) {
  await hydrate();
  if (!fresh(current)) return null;
  const rows = current.index.get(id) || [];
  const incomplete_identity = rows.some(row => typeof row.vendor_code !== 'string' || !row.vendor_code.trim() ||
                                             typeof row.vendor_description !== 'string' || !row.vendor_description.trim());
  return {rows, incomplete_identity, source_url: current.source_url,
          source_observed_at: current.source_observed_at, source_sha256: current.source_sha256,
          cache_hit: true, evidence_mode: 'complete_public_snapshot', snapshot_max_age_seconds: TTL / 1000};
}

async function refresh() {
  await hydrate();
  if (fresh(current) || Date.now() < retryAt) return;
  const observed = new Date().toISOString();
  try {
    const response = await fetch(sourceURL(), {headers: {'User-Agent': UA, Accept: 'application/json'},
                                               redirect: 'manual', signal: AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('Public source unavailable');
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 8 * 1024 * 1024) throw new Error('Public source too large');
    const rows = JSON.parse(new TextDecoder().decode(bytes));
    // Unfiltered, zero-offset SODA query with fewer rows than its limit is a
    // complete publication. At the limit we abstain rather than cache truncation.
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    const archive = {source_url: sourceURL(), source_observed_at: observed, source_sha256: sha256,
                     row_count: rows.length, rows};
    const indexed = indexArchive(archive);
    // Cache persistence is optional; validate before making data authoritative.
    current = indexed;
    const cache = globalThis.caches?.default;
    if (cache) {
      try {
        await cache.put(KEY, Response.json(archive, {headers: {'Cache-Control': `public, max-age=${TTL / 1000}`}}));
        await cache.delete(FAILURE_KEY);
      } catch { /* Valid isolate data is still usable when edge storage fails. */ }
    }
  } catch {
    retryAt = Date.now() + BACKOFF;
    try {
      await globalThis.caches?.default?.put(FAILURE_KEY, Response.json({retry_at: retryAt}, {headers: {'Cache-Control': `public, max-age=${BACKOFF / 1000}`}}));
    } catch { /* Backoff remains enforced in this isolate. */ }
  }
}

export function refreshPurchaseSnapshot(ctx) {
  if (!ctx?.waitUntil) return;
  if (!pending) pending = refresh().finally(() => {pending = null;});
  ctx.waitUntil(pending);
}
