// Registered short-sentence route. Estimates are never labels or benchmark lookups.
import { bgeRequest } from "./bge.mjs";
import { calibration, calibrationSha256 } from "./calibration.mjs";

const MODEL = "@cf/baai/bge-base-en-v1.5";
const ALIASES = [["text1", "text2"], ["sentence1", "sentence2"], ["a", "b"],
  ["s1", "s2"], ["source", "suspect"], ["left", "right"], ["first", "second"]];
const SINGLE = ["text", "question", "query", "q", "input", "content", "document", "passage", "body", "message", "prompt"];
const CACHE = new Map();
const MAX_BYTES = 500;
const CACHE_MS = 10000;

// Keep source extraction in the route, independent of the shared entrypoint.
const QUESTION_PREFIX = "(?:compare (?:the )?(?:semantic )?similarity (?:of|between)|what is (?:the )?(?:semantic )?similarity (?:of|between)|how similar(?: in meaning)? are)";
const JSON_QUOTED = '"(?:[^"\\\\]|\\\\.)*"';
const STRAIGHT_QUESTION = new RegExp("^" + QUESTION_PREFIX + "\\s+(" + JSON_QUOTED + ")\\s+and\\s+(" + JSON_QUOTED + ")\\s*[?.]?$", "i");
const CURLY_QUESTION = new RegExp("^" + QUESTION_PREFIX + "\\s+“([^“”]+)”\\s+and\\s+“([^“”]+)”\\s*[?.]?$", "i");
// Match the entire two-property string-valued document before decoding. Keeping
// both raw keys lets us reject duplicate decoded keys instead of JSON.parse's
// last-value-wins behavior. Objects never fall through to delimiter parsing.
const JSON_PAIR_OBJECT = new RegExp("^\\{\\s*(" + JSON_QUOTED + ")\\s*:\\s*(" + JSON_QUOTED + ")\\s*,\\s*(" + JSON_QUOTED + ")\\s*:\\s*(" + JSON_QUOTED + ")\\s*\\}$");

export function jsonObjectPair(text) {
  const match = text.match(JSON_PAIR_OBJECT);
  if (!match) return null;
  try {
    const [key1, value1, key2, value2] = match.slice(1).map(t => JSON.parse(t));
    const alias = ALIASES.find(([a, b]) => (key1 === a && key2 === b) || (key1 === b && key2 === a));
    if (!alias) return null;
    const pair = (key1 === alias[0] ? [value1, value2] : [value2, value1]).map(t => t.trim());
    return pair.every(Boolean) ? pair : null;
  } catch { return null; }
}

export function quotedQuestionPair(text) {
  let pair;
  const straight = text.match(STRAIGHT_QUESTION);
  if (straight) {
    try { pair = [JSON.parse(straight[1]), JSON.parse(straight[2])]; }
    catch { return null; }
  } else {
    const curly = text.match(CURLY_QUESTION);
    if (!curly) return null;
    pair = [curly[1], curly[2]];
  }
  pair = pair.map(t => t.trim());
  return pair.every(Boolean) ? pair : null;
}

export function readPair(params) {
  const present = ALIASES.filter(([a, b]) => params.has(a) || params.has(b));
  if (present.length > 1) return null;
  if (present.length === 1) {
    const [a, b] = present[0];
    if (params.getAll(a).length !== 1 || params.getAll(b).length !== 1) return null;
    const pair = [params.get(a).trim(), params.get(b).trim()];
    return pair.every(Boolean) ? pair : null;
  }
  const singles = SINGLE.filter(k => params.has(k));
  if (singles.length !== 1 || params.getAll(singles[0]).length !== 1) return null;
  const text = params.get(singles[0]).trim();
  if (text.startsWith("{")) return jsonObjectPair(text);
  // Decode the complete JSON document before delimiter parsing. Otherwise compact
  // arrays leak brackets/escapes into the measured source, and pretty arrays fail.
  // Invalid, nested or non-pair arrays must not fall through to partial parsing.
  if (text.startsWith("[")) {
    try {
      const pair = JSON.parse(text);
      if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(t => typeof t === "string")) return null;
      const trimmed = pair.map(t => t.trim());
      return trimmed.every(Boolean) ? trimmed : null;
    } catch { return null; }
  }
  const quotedPair = quotedQuestionPair(text);
  if (quotedPair) return quotedPair;
  const labelled = text.match(/^(?:sentence|text)\s*1\s*:\s*([\s\S]+?)\r?\n(?:sentence|text)\s*2\s*:\s*([\s\S]+)$/i);
  if (labelled) return [labelled[1].trim(), labelled[2].trim()];
  const pieces = text.split(/\r?\n\s*\r?\n| \|\|\| | \| |\t|","|" and "/);
  if (pieces.length !== 2) return null;
  const pair = pieces.map(t => t.trim().replace(/^"|"$/g, ""));
  return pair.every(Boolean) ? pair : null;
}

export function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 768 || b.length !== 768 ||
    !a.every(x => typeof x === "number" && Number.isFinite(x)) ||
    !b.every(x => typeof x === "number" && Number.isFinite(x))) throw new Error("invalid vectors");
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2;
  }
  if (![dot, aa, bb].every(Number.isFinite) || aa <= 0 || bb <= 0) throw new Error("invalid norms");
  const value = dot / Math.sqrt(aa) / Math.sqrt(bb);
  if (!Number.isFinite(value)) throw new Error("invalid cosine");
  return Math.max(-1, Math.min(1, value));
}

export function calibrate(value) {
  if (!Number.isFinite(value)) throw new Error("invalid cosine");
  if (calibration.kind === "affine")
    return Math.max(0, Math.min(1, calibration.intercept + calibration.slope * value));
  const { x, y } = calibration;
  if (value <= x[0]) return y[0];
  if (value >= x.at(-1)) return y.at(-1);
  let lo = 0, hi = x.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (x[mid] <= value) lo = mid; else hi = mid;
  }
  return y[lo] + (y[hi] - y[lo]) * (value - x[lo]) / (x[hi] - x[lo]);
}

export function markers(text) {
  return [...text.matchAll(/\b(?:not|no|never|nobody|nothing|without)\b|\b[\p{L}]+n['’]t\b/giu)]
    .map(m => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
}

// Exact lexical spans only. Do not compose quantities, resolve scope, or infer
// a contradiction from a number word, digit spelling, or negation marker.
const NUMBER_WORDS = "zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion";
const NUMBER_TOKEN = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + NUMBER_WORDS + "|[0-9]+(?:[.,][0-9]+)*)(?![\\p{L}\\p{N}_])", "giu");

export function numberMarkers(text) {
  return [...text.matchAll(NUMBER_TOKEN)]
    .map(m => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
}

function literalEvidence(pair, numbers, negations) {
  let evidence = `Sentence 1: ${JSON.stringify(pair[0])} Sentence 2: ${JSON.stringify(pair[1])} `;
  for (const [name, spans] of [["number-word/digit", numbers], ["negation", negations]]) {
    if (spans.text1.length || spans.text2.length) {
      evidence += `Literal ${name} spans (sentence 1 / sentence 2): ` +
        `${JSON.stringify(spans.text1.map(m => m.text))} / ${JSON.stringify(spans.text2.map(m => m.text))}. `;
    }
  }
  return evidence;
}

function respond(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "access-control-allow-origin": "*",
  }});
}

export async function similarityRequest(request, env) {
  const fail = (error, summary, status) => respond({ intent: "SEMANTIC_SIMILARITY_GENERAL",
    error, summary, measured: false, similarity: null, cosine_similarity: null,
    model: MODEL, as_of: new Date().toISOString() }, status);
  if (request.method !== "GET") return fail("method_not_allowed", "Use GET with two sentences.", 405);
  const pair = readPair(new URL(request.url).searchParams);
  if (!pair) return fail("pair_required", "Supply exactly two non-empty sentences with unambiguous parameters.", 400);
  if (pair.some(t => new TextEncoder().encode(t).length > MAX_BYTES))
    return fail("text_too_long", "Each sentence must be at most 500 UTF-8 bytes; no input was truncated.", 413);
  const key = JSON.stringify([...pair].sort()); // Full symmetric identity; no prefix collision.
  const hit = CACHE.get(key);
  // Cache only measurements; echoes, marker offsets and timestamps are recomputed.
  let raw = hit && Date.now() - hit.at < CACHE_MS ? hit.cosine : null;
  if (raw === null) {
    try {
      // Independent singleton inference requests may overlap. Preserve input order,
      // provider validation and the existing per-text cache/coalescing path.
      const vectors = await Promise.all(pair.map(async (text) => {
        const r = await bgeRequest(new URLSearchParams({ text }), env);
        if (!r.ok) throw new Error("embedding unavailable");
        const body = await r.json();
        if (body.input_text !== text || body.embedding_model !== MODEL || body.pooling !== "cls" || body.truncated !== false)
          throw new Error("embedding identity mismatch");
        return body.embedding;
      }));
      raw = cosine(...vectors);
      for (const [k, v] of CACHE) if (Date.now() - v.at >= CACHE_MS) CACHE.delete(k);
      if (CACHE.size >= 64) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(key, { at: Date.now(), cosine: raw });
    } catch {
      return fail("embedding_unavailable", "Valid provider embeddings could not be obtained; no substitute score was produced.", 502);
    }
  }
  const estimate = calibrate(raw);
  const numbers = { text1: numberMarkers(pair[0]), text2: numberMarkers(pair[1]) };
  const negations = { text1: markers(pair[0]), text2: markers(pair[1]) };
  return respond({
    intent: "SEMANTIC_SIMILARITY_GENERAL", measured: true, cosine_similarity: raw,
    similarity: estimate, score_kind: "public_human_STS_calibrated_estimate", calibration_sha256: calibrationSha256,
    summary: `The measured BGE embedding cosine is ${raw.toFixed(6)} on a -1 to 1 scale, and its STS-calibrated similarity estimate is ${estimate.toFixed(6)} on a 0 to 1 scale. ` +
      literalEvidence(pair, numbers, negations) +
      "The estimate uses a monotone calibration fitted to 100 public human-rated STS dev pairs; it is not a human rating, a verified contradiction verdict, or a confidence probability.",
    text1: pair[0], text2: pair[1], dimensions: 768, model: MODEL, pooling: "cls", truncated: false,
    negation_markers: negations, number_markers: numbers,
    number_marker_kind: "literal_English_number_words_or_ASCII_digit_spans",
    marker_offset_unit: "UTF-16_code_units", literal_features_only: true,
    source: "Cloudflare Workers AI embeddings and dev-only STS Benchmark human-score calibration",
    calibration_training_pairs: 100, calibration_domain: "English SNLI-derived short sentences",
    calibration_method: calibration.kind, as_of: new Date().toISOString(),
    attribution: "BAAI bge-base-en-v1.5 (MIT); calibration derived from STS Benchmark/SemEval 2017 and Stanford SNLI (CC-BY-SA-4.0), https://aclanthology.org/S17-2001/ and https://creativecommons.org/licenses/by-sa/4.0/. No generated labels or prose interpretation.",
  });
}
