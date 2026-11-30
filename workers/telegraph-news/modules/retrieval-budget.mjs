// Per-invocation accounting: source verification takes precedence over optional
// shared caching. Count redirect hops as real fetches, including failed attempts.
const MAX_OPERATIONS = 44, MAX_CACHE_OPERATIONS = 32, MAX_REDIRECTS = 3;
export class RetrievalBudget {
  constructor() {
    this.fetches = 0; this.cacheCalls = 0; this.deferredCache = 0; this.redirects = 0;
    this.pendingWrites = new Map(); this.completedWrites = 0;
  }
  async cacheCall(final, method, ...args) {
    if (!globalThis.caches?.default) return undefined;
    // Source persistence is optional. Queue it until every publisher read and
    // publication-date check has finished, so early writes cannot starve later
    // cache lookups or real source verification. Bound retained response bodies.
    if (!final && method === 'put') {
      const key = args[0].url;
      if (this.pendingWrites.size >= 24 && !this.pendingWrites.has(key)) { this.deferredCache++; return undefined; }
      this.pendingWrites.set(key, args); return undefined;
    }
    if (this.cacheCalls >= MAX_CACHE_OPERATIONS - (final ? 0 : 1) || this.fetches + this.cacheCalls >= MAX_OPERATIONS - (final ? 0 : 8)) {
      this.deferredCache++; return undefined;
    }
    this.cacheCalls++;
    return globalThis.caches.default[method](...args);
  }
  cache(method, ...args) { return this.cacheCall(false, method, ...args); }
  cacheFinal(method, ...args) { return this.cacheCall(true, method, ...args); }
  async flush() {
    // Keep one operation for the complete-answer write. Source-body persistence
    // now spends only the budget left AFTER all evidence has been obtained.
    for (const args of this.pendingWrites.values()) {
      if (this.fetches + this.cacheCalls >= MAX_OPERATIONS - 1 || this.cacheCalls >= MAX_CACHE_OPERATIONS - 1) {
        this.deferredCache++; continue;
      }
      try { await this.cacheFinal('put', ...args); this.completedWrites++; }
      catch { /* Successfully fetched source remains usable when cache fails. */ }
    }
    this.pendingWrites.clear();
  }
  async fetch(url, options) {
    let target = new URL(url);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (this.fetches + this.cacheCalls >= MAX_OPERATIONS) throw new Error('Source request budget exhausted; no unverified result used');
      this.fetches++;
      const r = await fetch(target.href, { ...options, redirect: 'manual' });
      if (![301, 302, 303, 307, 308].includes(r.status)) return r;
      const location = r.headers.get('location'); await r.body?.cancel();
      if (!location || hop === MAX_REDIRECTS) throw new Error('Source redirect chain exceeds bounded retrieval policy');
      const next = new URL(location, target);
      if (next.protocol !== 'https:' || next.username || next.password) throw new Error('Invalid public-source redirect');
      target = next; this.redirects++;
    }
  }
  snapshot() {
    return { fetch_calls: this.fetches, cache_calls: this.cacheCalls, deferred_optional_cache_calls: this.deferredCache,
      redirect_hops: this.redirects, max_operations: MAX_OPERATIONS, max_optional_cache_calls: MAX_CACHE_OPERATIONS,
      completed_source_cache_writes: this.completedWrites,
      measurement_phase: 'source retrieval and optional source persistence complete; final answer persistence may add one cache call',
      policy: 'Read verified sources first; persist source bodies only with remaining budget, reserving one final answer operation below the 50-operation platform limit.' };
  }
}
