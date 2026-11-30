// B2B-only source transport. Bounded retries and caches of successful reads;
// no inferred company facts, stale-on-error data or public cache priming route.
import {publicCached} from './identity-cache.mjs';
const UA = 'telegraph-datawire-b2b/3.0 (public identity verification; zkasuran@gmail.com)';
const memory = new Map(), inflight = new Map();
const MAX_ENTRIES = 128, MAX_BYTES = 8 * 1024 * 1024;
let memoryBytes = 0;
function forget(key) {
  const record = memory.get(key);
  if (record) memoryBytes -= record.bytes;
  memory.delete(key);
}
const validData = value => value != null && !value.error;

export async function cachedIdentity(key, loader, valid = validData) {
  const now = Date.now(), hit = memory.get(key);
  if (hit && hit.expires > now && valid(hit.data)) {
    memory.delete(key); memory.set(key, hit); // LRU, without extending source expiry.
    return hit.data;
  }
  if (hit) forget(key);
  if (inflight.has(key)) return inflight.get(key);
  const pending = (async () => {
    const record = await publicCached('b2b-v3:' + key, 3600, async () => {
      const data = await loader();
      return {data, expires: Date.now() + 3600000};
    }, value => value?.expires > Date.now() && valid(value.data));
    const data = record.data;
    const bytes = valid(data) ? new TextEncoder().encode(JSON.stringify(data)).length : 0;
    if (bytes && bytes <= 128000) {
      forget(key);
      while (memory.size && (memory.size >= MAX_ENTRIES || memoryBytes + bytes > MAX_BYTES)) forget(memory.keys().next().value);
      memory.set(key, {data, expires: record.expires, bytes});
      memoryBytes += bytes;
    }
    return data;
  })();
  inflight.set(key, pending);
  try { return await pending; } finally { inflight.delete(key); }
}

export function createIdentityIO({fetcher = fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = Date.now} = {}) {
  const errors = [], recoveries = [];
  const deadline = now() + 22000;
  let retryBudget = 3;
  async function read(url, headers, kind) {
    let previous;
    for (let attempt = 0; attempt < 2; attempt++) {
      let status = null, retryable = false, delay = 600;
      try {
        const remaining = deadline - now();
        if (remaining <= 0) throw new Error('source_read_budget_exhausted');
        const response = await fetcher(url, {headers: {'user-agent': UA, accept: kind === 'json' ? 'application/json' : 'text/html,text/plain', ...headers},
          redirect: 'follow', signal: AbortSignal.timeout(Math.max(1, Math.min(10000, remaining)))});
        status = response.status;
        const retryAfter = response.headers.get('retry-after');
        if (retryAfter) {
          const seconds = Number(retryAfter);
          delay = Math.max(delay, Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - now());
          if (!Number.isFinite(delay)) delay = 600;
        }
        if (!response.ok) {
          retryable = [429, 500, 502, 503, 504].includes(status);
          await response.body?.cancel();
          throw new Error('http_' + status);
        }
        const data = kind === 'json' ? await response.json() : await response.text();
        if (data?.error) {
          const code = data.error.code || 'api_error';
          retryable = ['maxlag', 'ratelimited', 'readonly'].includes(code);
          if (code === 'maxlag') delay = Math.max(delay, 5000);
          throw new Error(String(code));
        }
        if (kind === 'text' && !data.trim()) throw new Error('empty_body');
        if (previous) recoveries.push({...previous, attempts: attempt + 1});
        return data;
      } catch (error) {
        previous = {source: url, status, reason: String(error.message), attempts: attempt + 1};
        retryable ||= status === null && error.message !== 'source_read_budget_exhausted';
        // Respect long Retry-After by declining now, never retrying sooner.
        if (attempt === 0 && retryable && retryBudget > 0 && delay <= 5000 && now() + delay + 500 < deadline) {
          retryBudget--;
          await sleep(delay);
          continue;
        }
        errors.push(previous);
        return null;
      }
    }
  }
  const io = {errors, recoveries,
    get: (url, headers = {}) => cachedIdentity(url, () => read(url, headers, 'json')),
    text: (url, headers = {}) => read(url, headers, 'text'),
    entities: async ids => {
      if (!ids.length) return {};
      const params = new URLSearchParams({action:'wbgetentities', ids:[...new Set(ids)].join('|'), props:'labels|aliases|claims', languages:'en|nb', format:'json'});
      const url = 'https://www.wikidata.org/w/api.php?' + params;
      // Keep exact statements (including ranks, qualifiers and references), but
      // discard unrelated properties before caching. Large search batches used
      // to exceed the cache cap and repeatedly redownload unchanged identities.
      const properties = ['P1278','P5531','P1128','P856','P1448','P249','P452','P159'];
      return cachedIdentity('identity-entities-v4:' + url, async () => {
        const payload = await read(url, {}, 'json');
        if (!payload?.entities) return null;
        return Object.fromEntries(Object.entries(payload.entities).map(([id, entity]) => [id, {
          ...entity, claims: Object.fromEntries(properties.filter(p => entity.claims?.[p]).map(p => [p, entity.claims[p]]))
        }]));
      });
    }};
  return io;
}
