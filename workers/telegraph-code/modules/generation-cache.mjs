// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Transport-only cache: observed provider answers, never reference solutions.
const TTL_MS = 600000;
const MAX_BYTES = 128000;

async function bounded(operation, milliseconds) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('optional cache timeout')), milliseconds); })
    ]);
  } finally { clearTimeout(timer); }
}

export function createGenerationCache({model, system, maxTokens, temperature}, options = {}) {
  const now = options.now || Date.now;
  const memory = new Map();
  const inflight = new Map();
  const remaining = body => {
    if (!body || body.error || body.intent !== 'CODE_GENERATION' || body.model !== model ||
        typeof body.summary !== 'string' || !body.summary.trim() ||
        typeof body.headline !== 'string' || !body.headline.trim() ||
        body.source !== 'MiniMax language model' ||
        typeof body.attribution !== 'string' || !body.attribution.trim()) return 0;
    const age = now() - Date.parse(body.as_of);
    return Number.isFinite(age) && age >= 0 ? Math.max(0, TTL_MS - age) : 0;
  };
  const remember = (key, body) => {
    if (remaining(body) <= 0 || new TextEncoder().encode(JSON.stringify(body)).length > MAX_BYTES) return;
    if (memory.size >= 128) memory.delete(memory.keys().next().value);
    memory.set(key, structuredClone(body));
  };
  return async function runGeneration({text, produce, ctx}) {
    // All provider-request configuration and the entire selected input participate.
    const bytes = new TextEncoder().encode(JSON.stringify([
      'generation-cache-v1', model, system, maxTokens, temperature, 'legacy-max_tokens', text
    ]));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const key = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    const hit = memory.get(key);
    if (remaining(hit) > 0) return {body:structuredClone(hit), cacheStatus:'memory-hit'};
    memory.delete(key);
    if (inflight.has(key)) return {body:structuredClone(await inflight.get(key)), cacheStatus:'coalesced'};
    if (inflight.size >= 8) throw new Error('generation request capacity reached; retry later');
    const pending = (async () => {
      const cache = options.cache !== undefined ? options.cache : typeof caches !== 'undefined' ? caches.default : null;
      const cacheKey = new Request('https://telegraph-code.margyn.workers.dev/__generation-cache-v1?key='+key);
      if (cache) {
        try {
          const body = await bounded(async () => {
            const stored = await cache.match(cacheKey);
            if (!stored || stored.status !== 200 || stored.headers.get('x-codewire-generation-key') !== key) return null;
            const reader = stored.body?.getReader();
            if (!reader) return null;
            let size = 0;
            const chunks = [];
            try {
              while (true) {
                const {done,value} = await bounded(() => reader.read(), 150);
                if (done) break;
                size += value.byteLength;
                if (size > MAX_BYTES) throw new Error('cached generation answer too large');
                chunks.push(value);
              }
              const data = new Uint8Array(size);
              let offset = 0;
              for (const chunk of chunks) { data.set(chunk,offset); offset += chunk.byteLength; }
              const parsed = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
              if (Number(stored.headers.get('x-codewire-generation-stored-ms')) !== Date.parse(parsed.as_of)) return null;
              return parsed;
            } finally { void reader.cancel().catch(() => {}); }
          }, 200);
          if (remaining(body) > 0) { remember(key,body); return {body,cacheStatus:'edge-hit'}; }
        } catch { /* Optional cache failure is a miss, never an answer. */ }
      }
      const body = await produce();
      remember(key,body);
      const ttl = Math.floor(remaining(body)/1000);
      const encoded = JSON.stringify(body);
      if (cache && ttl > 0 && new TextEncoder().encode(encoded).length <= MAX_BYTES) {
        const write = bounded(() => cache.put(cacheKey,new Response(encoded,{headers:{
          'content-type':'application/json; charset=utf-8', 'cache-control':`public, max-age=${ttl}`,
          'x-codewire-generation-key':key, 'x-codewire-generation-stored-ms':String(Date.parse(body.as_of))
        }})),200).catch(() => {});
        if (typeof ctx?.waitUntil === 'function') ctx.waitUntil(write);
        else await write;
      }
      return {body,cacheStatus:'miss'};
    })();
    inflight.set(key,pending.then(result => result.body));
    // Attach rejection handling immediately; the original promise still propagates failures.
    inflight.get(key).catch(() => {});
    try { return await pending; }
    finally { inflight.delete(key); }
  };
}
