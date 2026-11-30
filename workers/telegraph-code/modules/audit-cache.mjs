// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Transport only: no audit findings or model answers are created here.
const digest = async text => Array.from(new Uint8Array(await crypto.subtle.digest(
  'SHA-256', new TextEncoder().encode(text))), b => b.toString(16).padStart(2, '0')).join('');

export function createAuditCache({intent, model, catalogSha256, ttlMs = 10000,
  budgetMs = 100, maxEntries = 200, inflightLimit = 8,
  origin = 'https://telegraph-code.margyn.workers.dev'}) {
  const memory = new Map(), inflight = new Map();
  async function bounded(operation) {
    let timer;
    try {
      return await Promise.race([
        Promise.resolve().then(operation).catch(() => null),
        new Promise(resolve => { timer = setTimeout(() => resolve(null), budgetMs); })
      ]);
    } finally { clearTimeout(timer); }
  }
  function remaining(body, expected) {
    if (!body || body.error || body.intent !== intent || body.model !== model ||
        typeof body.summary !== 'string' || !body.summary.trim() ||
        body.audit_input?.source_preserved !== true || body.audit_input.encoding !== 'UTF-8' ||
        body.audit_input.sha256 !== expected.sha256 ||
        body.audit_input.unicode_characters !== expected.characters ||
        body.audit_input.line_segments !== expected.lines ||
        body.source_verification?.catalog_sha256 !== catalogSha256) return 0;
    const at = Date.parse(body.as_of), now = Date.now();
    return Number.isFinite(at) && now >= at ? Math.max(0, at + ttlMs - now) : 0;
  }
  function remember(key, body, expected) {
    if (remaining(body, expected) <= 0) return;
    if (memory.size >= maxEntries) memory.delete(memory.keys().next().value);
    memory.set(key, structuredClone(body));
  }
  async function readBody(response) {
    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks = []; let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > 131072) return null;
        chunks.push(part.value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    } finally { void reader.cancel().catch(() => {}); }
  }
  return async function audit({key, text, produce, ctx}) {
    const expected = {sha256: await digest(text), characters: Array.from(text).length,
      lines: text.split(/\r\n|\r|\n/).length};
    const hit = memory.get(key);
    if (remaining(hit, expected) > 0) return {body: structuredClone(hit), cacheStatus: 'memory-hit'};
    memory.delete(key);
    if (inflight.has(key)) {
      const result = await inflight.get(key);
      return {body: structuredClone(result.body), cacheStatus: 'coalesced'};
    }
    if (inflight.size >= inflightLimit) throw new Error('audit request capacity reached; retry later');
    const pending = (async () => {
      const cache = typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey = new Request(`${origin}/__audit-cache-v5?key=${encodeURIComponent(key)}`);
      if (cache) {
        const storedBody = await bounded(async () => {
          const stored = await cache.match(cacheKey);
          if (!stored || !stored.ok) return null;
          const body = await readBody(stored);
          if (Number(stored.headers.get('x-codewire-audit-stored-ms')) !== Date.parse(body?.as_of) ||
              remaining(body, expected) <= 0) return null;
          return body;
        });
        if (storedBody) {
          remember(key, storedBody, expected);
          return {body: structuredClone(storedBody), cacheStatus: 'edge-hit'};
        }
      }
      const body = await produce();
      remember(key, body, expected);
      const ttl = Math.floor(remaining(body, expected) / 1000);
      if (cache && ttl > 0) {
        const write = Promise.resolve().then(() => cache.put(cacheKey, new Response(JSON.stringify(body), {headers: {
          'content-type': 'application/json', 'cache-control': `public, max-age=${ttl}`,
          'x-codewire-audit-stored-ms': String(Date.parse(body.as_of))
        }}))).catch(() => {});
        // Preserve worker lifetime while removing optional cache writes from
        // the response critical path. Cache failure never invalidates an answer.
        if (typeof ctx?.waitUntil === 'function') ctx.waitUntil(write);
        else await bounded(() => write);
      }
      return {body, cacheStatus: 'miss'};
    })();
    inflight.set(key, pending);
    try { return await pending; }
    finally { inflight.delete(key); }
  };
}
