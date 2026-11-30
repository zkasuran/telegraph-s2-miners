// Real Workers AI inference. No substitute vectors, fabricated confidence or LLM prose.
import { embeddingInput } from "./embedding.mjs";
import { bgeInputLimit } from "./bge-limits.mjs";

const MODEL = "@cf/baai/bge-base-en-v1.5";
const DIMENSIONS = 768;
const CACHE_MS = 60000;
const CACHE = new Map();
const PENDING = new Map();

function respond(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}

export function validateBge(data) {
  const vector = data?.data?.[0];
  if (!Array.isArray(data?.data) || data.data.length !== 1 ||
      !Array.isArray(vector) || vector.length !== DIMENSIONS ||
      !vector.every(value => typeof value === "number" && Number.isFinite(value))) {
    throw new Error("invalid embedding shape or coordinates");
  }
  if (data.shape !== undefined && (!Array.isArray(data.shape) || data.shape.length !== 2 ||
      data.shape[0] !== 1 || data.shape[1] !== DIMENSIONS)) throw new Error("invalid provider shape");
  let norm = 0;
  for (const value of vector) norm = Math.hypot(norm, value);
  if (!Number.isFinite(norm) || norm === 0) throw new Error("invalid embedding norm");
  return { vector, norm };
}

export async function bgeRequest(params, env) {
  const text = embeddingInput(params);
  const fail = (error, summary, status) => respond({
    intent: "EMBEDDING_GENERATION_GENERAL", error, summary,
    model: MODEL, as_of: new Date().toISOString(),
  }, status);
  if (!text.trim()) return fail("text_required", "Supply non-empty text to embed.", 400);
  const limits = bgeInputLimit(text);
  const bytes = limits.bytes;
  if (!limits.allowed) return fail("text_too_long", "Text must fit a conservative 512-token BERT bound including special tokens and 8000 characters. ASCII words use WordPiece; non-ASCII chunks use UTF-8-byte bounds. No embedding was produced or text truncated.", 413);
  if (!env?.EMBEDDING_AI?.run) return fail("provider_not_configured", "Workers AI is not configured; no embedding was produced.", 503);
  const cached = CACHE.get(text);
  if (cached && Date.now() - cached.at < CACHE_MS) return respond(cached.body);
  if (PENDING.has(text)) {
    try { return respond(await PENDING.get(text)); }
    catch { return fail("embedding_provider_failed", "A valid embedding could not be obtained from Workers AI; no substitute vector was produced.", 502); }
  }
  const inference = (async () => {
    const result = await env.EMBEDDING_AI.run(MODEL, { text: [text], pooling: "cls" });
    const { vector, norm } = validateBge(result);
    const asOf = new Date().toISOString();
    const body = {
      intent: "EMBEDDING_GENERATION_GENERAL",
      summary: `Generated a ${DIMENSIONS}-dimensional embedding for the supplied text using BAAI bge-base-en-v1.5 with CLS pooling on Cloudflare Workers AI. The complete vector is in embedding; its measured L2 norm is ${norm.toFixed(6)}. The exact input was not truncated.`,
      embedding: vector, dimensions: DIMENSIONS, l2_norm: norm,
      embedding_model: MODEL, model: MODEL, source: "Cloudflare Workers AI inference",
      input_text: text, input_chars: text.length, input_bytes: bytes,
      input_token_upper_bound: limits.token_upper_bound, token_limit_method: limits.token_limit_method,
      tokenizer_sha256: limits.tokenizer_sha256,
      truncated: false, pooling: "cls", as_of: asOf,
      attribution: "BAAI bge-base-en-v1.5 (MIT), served by Cloudflare Workers AI. Vector returned by real provider inference; dimensions and L2 norm computed and checked from that vector.",
    };
    for (const [key, value] of CACHE) if (Date.now() - value.at >= CACHE_MS) CACHE.delete(key);
    if (CACHE.size >= 64) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(text, { at: Date.now(), body });
    return body;
  })();
  PENDING.set(text, inference);
  try {
    return respond(await inference);
  } catch {
    return fail("embedding_provider_failed", "A valid embedding could not be obtained from Workers AI; no substitute vector was produced.", 502);
  } finally {
    PENDING.delete(text);
  }
}
