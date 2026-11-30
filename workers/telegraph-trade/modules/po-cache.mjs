// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Short-lived, validated public-source snapshots. No KV and no stale fallback.
const ORIGIN = 'https://telegraph-trade.margyn.workers.dev';
export const REGISTRY_TTL_MS = 900_000;
const TTL_MS = REGISTRY_TTL_MS;

function cacheKey(po) {
  return new Request(`${ORIGIN}/__po-source-cache/v1/${encodeURIComponent(po)}`);
}

export async function readRegistryCache(po, source_url, validate) {
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return null;
    const response = await cache.match(cacheKey(po));
    if (!response?.ok) return null;
    const snapshot = await response.json();
    const age = Date.now() - snapshot.cachedAt;
    if (snapshot.version !== 1 || snapshot.source_url !== source_url ||
        !Number.isFinite(snapshot.cachedAt) || age < 0 || age >= TTL_MS ||
        snapshot.source_observed_at !== new Date(snapshot.cachedAt).toISOString() ||
        !snapshot.rows?.length || !validate(snapshot.rows)) return null;
    return { rows: snapshot.rows, source_url, cachedAt: snapshot.cachedAt,
      source_observed_at: snapshot.source_observed_at, cache_hit: true, cache_tier: 'edge' };
  } catch {
    // Cache availability and malformed cache entries cannot establish PO facts.
    return null;
  }
}

export async function writeRegistryCache(po, data, validate) {
  try {
    const cache = globalThis.caches?.default;
    if (!cache || !data.rows?.length || !validate(data.rows)) return;
    const age = Date.now() - data.cachedAt;
    if (!Number.isFinite(data.cachedAt) || age < 0 || age >= TTL_MS ||
        data.source_observed_at !== new Date(data.cachedAt).toISOString()) return;
    const maxAge = Math.floor((TTL_MS - age) / 1000);
    if (maxAge <= 0) return;
    await cache.put(cacheKey(po), new Response(JSON.stringify({ version: 1,
      rows: data.rows, source_url: data.source_url, cachedAt: data.cachedAt,
      source_observed_at: data.source_observed_at }), { headers: {
      'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${maxAge}`
    }}));
  } catch {
    // A failed cache write does not invalidate a successfully validated source.
  }
}
