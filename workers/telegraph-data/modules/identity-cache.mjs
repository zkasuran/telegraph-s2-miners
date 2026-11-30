// Cross-isolate edge cache for successfully read public identity data only.
// Timestamps remain inside cached records; cache hits do not become new reads.
const VERSION = 'identity-public-v2';
export async function publicCached(key, ttlSeconds, loader, valid = value => value != null && !value.error) {
  let cache, request;
  try {
    if (typeof caches !== 'undefined' && caches.default) {
      cache = caches.default;
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
      const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
      request = new Request(`https://telegraph-data.margyn.workers.dev/__identity_cache/${VERSION}/${hash}`);
      const hit = await cache.match(request);
      if (hit) {
        const record = await hit.json();
        if (record.expires_at > Date.now() && valid(record.data)) return record.data;
      }
    }
  } catch { /* A cache outage must not remove access to the source. */ }
  const data = await loader();
  if (cache && request && valid(data)) {
    const body = JSON.stringify({expires_at: Date.now() + ttlSeconds * 1000, data});
    if (body.length <= 1500000) {
      try {
        await cache.put(request, new Response(body, {headers: {'content-type': 'application/json', 'cache-control': `public, max-age=${ttlSeconds}`}}));
      } catch { /* Return the real read even when cache storage is unavailable. */ }
    }
  }
  return data;
}
