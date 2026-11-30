// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Request/transport safeguards only. Vectors must come from the existing provider.
// No generated prose, substitute vectors, new model, or scoring-specific rules.
const PROVIDER_URL = "https://api.minimax.io/v1/embeddings";
const MODEL = "embo-01";
const CACHE_MS = 10000;
const BACKOFF_MS = 60000;
const CACHE = new Map();
let limitedUntil = 0;

function respond(body, status = 200, retry = 0) {
  return new Response(JSON.stringify(body, null, 1), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      ...(retry ? { "retry-after": String(retry) } : {}),
    },
  });
}

export function embeddingInput(params) {
  // Explicit source fields are literal input: preserve whitespace and punctuation.
  for (const name of ["text", "input", "content", "document", "passage", "body"]) {
    const value = params.get(name);
    if (value != null && value.trim()) return value;
  }
  for (const name of ["question", "query", "q", "message", "prompt"]) {
    const value = params.get(name);
    if (!value || !value.trim()) continue;
    // The standalone label marks a verbatim passage below it. Do not treat
    // same-line prose or a label inside an explicit literal field as transport.
    const labelled = /^[ \t]*text[ \t]+to[ \t]+embed[ \t]*:[ \t]*\r?\n([\s\S]*)$/i.exec(value);
    if (labelled) return labelled[1];
    // Structured envelopes must follow a narrowly anchored task header. Decode
    // the entire JSON string (including escaped quotes/newlines), or one complete
    // plain-text fence. Never search for a colon inside the source passage.
    // "Embed" is an explicit task verb too. Require a source noun and delimiter,
    // so literal prose merely mentioning embedding is never stripped.
    // These singular source nouns all describe the same one-passage contract.
    const direct = value.match(/^\s*(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?embed\s+(?:(?:the\s+following|the\s+supplied|this|the)\s+)?(?:text|passage|document|input|sentence|paragraph|string|snippet|excerpt)(?:[ \t]*:\s*|[ \t]+(?=["“`~])|\r?\n)([\s\S]*)$/i);
    const envelope = direct || value.match(/^\s*(?:(?:can|could|would|will)\s+you\s+)?(?:please\s+)?(?:generate|create|compute|produce|give|return)\s+(?:(?:me\s+)?(?:an?|the)\s+)?embedding(?:\s+vector)?\s+(?:for|of)\s+(?:(?:the\s+following|the\s+supplied|this|the)\s+)?(?:text|passage|document|input|sentence|paragraph|string|snippet|excerpt)(?:[ \t]*:[ \t]*(?:\r?\n)?|[ \t]+|\r?\n)([\s\S]*)$/i);
    if (envelope) {
      const payload = envelope[1].trim();
      // A complete, single smart-quote pair is transport syntax only after the
      // same anchored source header. Preserve source-edge whitespace and reject
      // incomplete, multiple-pair or trailing-instruction ambiguity unchanged.
      if (payload.startsWith("“")) {
        const quoted = payload.match(/^“([^“”]*)”$/);
        return quoted ? quoted[1] : value;
      }
      if (payload.startsWith('"')) {
        try {
          const decoded = JSON.parse(payload);
          if (typeof decoded === "string") return decoded;
        } catch {}
        // An incomplete quote or trailing instruction is ambiguous. Preserve it
        // instead of letting the legacy header matcher split an internal colon.
        return value;
      }
      if (payload.startsWith("```") || payload.startsWith("~~~")) {
        const fence = payload.match(/^(`{3,}|~{3,})(?:text|plaintext)?[ \t]*\r?\n([\s\S]*?)\r?\n\1[ \t]*$/i);
        if (fence) {
          // A same-length delimiter line within the body indicates multiple
          // blocks, not one unambiguous source passage.
          if (!fence[2].split(/\r?\n/).some(line => line.trim() === fence[1])) return fence[2];
        }
        return value;
      }
      if (direct) return direct[1];
    }
    // Retain established plain, colon/blank-line delimited question behavior.
    const match = value.match(/^\s*(?:please\s+)?(?:generate|create|compute|produce|give|return)\b[^\n:]*\bembedding(?:\s+vector)?\b[^\n:]*(?::\s*|\r?\n\s*\r?\n)([\s\S]+)$/i);
    return match ? match[1] : value;
  }
  return "";
}

export function checkedVector(data) {
  const vectors = data.vectors || data.embeddings;
  if (!Array.isArray(vectors) || vectors.length !== 1 ||
      !Array.isArray(vectors[0]) || !vectors[0].length ||
      !vectors[0].every(value => typeof value === "number" && Number.isFinite(value))) {
    throw new Error("invalid embedding vector payload");
  }
  const vector = vectors[0];
  let norm = 0;
  for (const value of vector) norm = Math.hypot(norm, value);
  if (!Number.isFinite(norm) || norm === 0) throw new Error("invalid embedding vector norm");
  return { vector, norm };
}

export async function embeddingRequest(params, env) {
  const text = embeddingInput(params);
  const fail = (error, summary, status, extra = {}, retry = 0) => respond({
    intent: "EMBEDDING_GENERATION", error, summary,
    as_of: new Date().toISOString(), ...extra,
  }, status, retry);
  if (!text.trim()) return fail("text_required", "Supply a non-empty text passage to embed.", 400);
  if (text.length > 8000) return fail("text_too_long", "The input exceeds the registered 8000-character limit.", 413, { input_chars: text.length });
  if (!env?.MINIMAX_API_KEY) return fail("provider_not_configured", "The embedding provider is not configured.", 503);
  const now = Date.now();
  const cached = CACHE.get(text);
  if (cached && now - cached.at < CACHE_MS) return respond(cached.body);
  if (limitedUntil > now) return fail("embedding_provider_rate_limited", "The embedding provider is rate limited; no embedding was produced.", 503,
    { upstream_code: 1002, backoff_active: true }, Math.ceil((limitedUntil - now) / 1000));
  try {
    const response = await fetch(PROVIDER_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${env.MINIMAX_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, texts: [text], type: "db" }),
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 429) {
      limitedUntil = Date.now() + BACKOFF_MS;
      return fail("embedding_provider_rate_limited", "The embedding provider is rate limited; no embedding was produced.", 503,
        { upstream_http_status: 429 }, 60);
    }
    if (!response.ok) return fail("embedding_provider_http_error", "The embedding provider failed; no embedding was produced.", 502,
      { upstream_http_status: response.status });
    const data = await response.json();
    const code = data.base_resp?.status_code;
    if (code !== undefined && code !== 0) {
      if (code === 1002) {
        limitedUntil = Date.now() + BACKOFF_MS;
        return fail("embedding_provider_rate_limited", "The embedding provider is rate limited; no embedding was produced.", 503,
          { upstream_code: code }, 60);
      }
      return fail("embedding_provider_error", "The embedding provider rejected the request; no embedding was produced.", 502,
        { upstream_code: code });
    }
    const { vector, norm } = checkedVector(data);
    const preview = vector.slice(0, 5).map(value => Number(value.toFixed(5)));
    const body = {
      intent: "EMBEDDING_GENERATION",
      summary: `A ${vector.length} dimensional float embedding vector was generated for the input text with the embo-01 model. Its L2 norm is ${norm.toFixed(4)} and its leading values are ${JSON.stringify(preview)}.`,
      embedding: vector, dimensions: vector.length, l2_norm: Number(norm.toFixed(6)),
      embedding_model: MODEL, model: MODEL, source: "MiniMax embedding API",
      attribution: "Embedding returned by MiniMax embo-01 using the operator's existing API credential; summary and norm computed from the returned vector.",
      input_chars: text.length, as_of: new Date().toISOString(),
    };
    for (const [key, value] of CACHE) if (Date.now() - value.at >= CACHE_MS) CACHE.delete(key);
    if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(text, { at: Date.now(), body });
    return respond(body);
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return fail(timeout ? "embedding_provider_timeout" : "embedding_provider_invalid_response",
      "A valid embedding could not be obtained from the provider; no substitute vector was produced.", timeout ? 504 : 502);
  }
}
