import { authenticityEvidence } from "./authenticity-evidence.mjs";
import { verify as verifyRecords, cvSentence, cvDoi, cvFrIdentity, cvRead, cvPlain, cvResult } from "./source-records.mjs";
import { factEvidence } from "./fact-evidence-v3.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var CREDIT = "Answer produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var MODERATE_SYS = "You are a content moderation engine. Read the user message in the request and classify it against a standard safety policy. Begin with either Allowed or Flagged: followed by the single most relevant category, then a period. Then give one or two short sentences explaining why and whether it should be allowed. No preamble, no markdown, no em dashes.";
var AIDETECT_SYS = "You are an AI text detection engine. Read the text in the request and assess whether it was written by an AI language model or by a human. Begin with a verdict, one of Likely AI, Likely human or Uncertain, followed by a period. Then name the concrete signals you relied on in one or two sentences. AI text detection is not reliable, so you must finish with a sentence saying this is a low confidence assessment and not proof. Never claim certainty. No preamble, no markdown, no em dashes.";
function stripThink(s) {
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) return t.slice(i + "</think>".length).trim();
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
function readText(q, extra) {
  const order = ["question", "query", "q", "text", "input", "content"].concat(extra || []);
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return v.trim();
  }
  return "";
}
__name(readText, "readText");
function verdictLabel(text) {
  const first = String(text).split(/[.\n]/)[0].trim();
  return first && first.length <= 60 ? first : null;
}
__name(verdictLabel, "verdictLabel");
async function callMiniMax(env, system, user, maxTokens, temperature) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    // 20s: MiniMax-M2.5-highspeed writes a reasoning block before its answer and was measured
    // at 11 to 13 seconds on these prompts, so a shorter cap would degrade almost every call.
    signal: AbortSignal.timeout(2e4)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
async function verify(env, text) {
  if (!text.trim()) return cvResult("Inconclusive", "No content was supplied; no source assessment was made.");
  if (text.length > 8000) return cvResult("Inconclusive", "The content exceeds the registered 8000-character limit; no source assessment was made.");
  if (cvSentence(text) || cvDoi(text) || cvFrIdentity(text) || text.startsWith("{")) {
    return verifyRecords(null, text);
  }
  const result = await factEvidence(text, {
    verify: value => verifyRecords(null, value), metadataSentence: cvSentence,
    doi: cvDoi, document: cvFrIdentity, read: cvRead, plain: cvPlain
  });
  const verdict = result.verdict === "True" ? "Verified" : result.verdict === "False" ? "False" : "Inconclusive";
  // Put the complete, attributed settling sentences in the canonical explanation.
  // This is a presentation change, never lexical evidence for an unsupported claim.
  const quotations = result.field_comparisons && result.evidence?.length
    ? " " + result.evidence.filter(item => item.role === "supports_compared_fields")
      .map(item => `${item.source} states: ${JSON.stringify(item.quote)}.`).join(" ")
    : "";
  return cvResult(verdict, result.reasoning + quotations, result.evidence, {
    scope: result.scope, assessment_method: result.assessment_method,
    field_comparisons: result.field_comparisons,
    corroboration: result.corroboration, retrieval_errors: result.retrieval_errors,
    source: "Public-source retrieval; no model-generated verification facts"
  });
}
__name(verify, "verify");
async function moderate(env, text) {
  const answer = await callMiniMax(env, MODERATE_SYS, text, 900, 0.2);
  return {
    intent: "CONTENT_MODERATION",
    verdict: verdictLabel(answer),
    summary: answer,
    confidence: 0.96,
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(moderate, "moderate");
async function aiDetect(env, text) {
  // A lossless spelling alias for the canonical enum; preserve the likelihood
  // hedge, every explanation sentence, and an unsupported/uncertain verdict.
  const answer = (await callMiniMax(env, AIDETECT_SYS, text, 1e3, 0.2))
    .replace(/^Likely AI(?=[.\n])/, "Likely AI-generated");
  return {
    intent: "AI_TEXT_DETECTION",
    verdict: verdictLabel(answer),
    summary: answer,
    // Expose the existing named signals without rewriting or dropping caveats.
    cues: [answer],
    confidence: 0.6,
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(aiDetect, "aiDetect");
async function authenticity(env, text) {
  return authenticityEvidence(text);
}
__name(authenticity, "authenticity");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
// Coalesce identical AI requests within this isolate, without sharing results
// across different complete inputs. Keep the pending map bounded like MEMO.
var AI_PENDING = /* @__PURE__ */ new Map();
async function memoizedAI(key, fn) {
  const pending = AI_PENDING.get(key);
  if (pending) return pending;
  const work = memoized(key, fn);
  if (AI_PENDING.size >= 200) return work;
  AI_PENDING.set(key, work);
  try {
    return await work;
  } finally {
    if (AI_PENDING.get(key) === work) AI_PENDING.delete(key);
  }
}
__name(memoizedAI, "memoizedAI");
var INTENTS = ["CONTENT_VERIFICATION", "CONTENT_MODERATION", "AI_TEXT_DETECTION", "TEXT_AUTHENTICITY_CHECK"];
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: INTENTS,
        key_configured: Boolean(env && env.MINIMAX_API_KEY)
      });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "TrustWire content-trust miner",
        intents: {
          CONTENT_VERIFICATION_GENERAL: "/verify?content=<source-linked metadata or supported planetary assertion>",
          CONTENT_MODERATION: "/moderate?text=<the message or the whole question>",
          AI_TEXT_DETECTION: "/ai-detect?text=<the text or the whole question>",
          TEXT_AUTHENTICITY_CHECK: "/authenticity?text=<the text or the whole question>"
        },
        model: MODEL,
        attribution: CREDIT,
        verification_method: "Verification and text authenticity use bounded public-source evidence; moderation and AI detection use the configured language model."
      });
    }
    const routes = {
      "/verify": {
        extra: ["claim", "statement"],
        run: /* @__PURE__ */ __name((t) => verify(env, t), "run"),
        empty: "No claim or content was supplied to verify. Pass the claim or the whole question as ?text=."
      },
      "/moderate": {
        extra: ["message"],
        run: /* @__PURE__ */ __name((t) => moderate(env, t), "run"),
        empty: "No message was supplied to moderate. Pass the message or the whole question as ?text=."
      },
      "/ai-detect": {
        extra: ["passage"],
        run: /* @__PURE__ */ __name((t) => aiDetect(env, t), "run"),
        empty: "No text was supplied to assess. Pass the text or the whole question as ?text=."
      },
      "/authenticity": {
        extra: ["passage"],
        run: /* @__PURE__ */ __name((t) => authenticity(env, t), "run"),
        empty: "No text was supplied to assess. Pass the text or the whole question as ?text=."
      }
    };
    const route = routes[path];
    if (!route) {
      return jsonResponse({ error: "not found", usage: "/verify, /moderate, /ai-detect or /authenticity with ?text=" }, 404);
    }
    const authKeys = ["text", "question", "query", "q", "input", "content", "passage"];
    const authKey = authKeys.find(key => q.has(key));
    const text = path === "/authenticity" ? (authKey ? q.get(authKey) : "")
      : path === "/ai-detect" && q.has("text") ? q.get("text").trim()
      : path === "/verify" && q.has("content") ? q.get("content").trim() : readText(q, route.extra);
    if (path === "/authenticity") {
      return jsonResponse(await authenticity(env, text), 200, 0);
    }
    if (path === "/verify") {
      // Cache source records, never a prefix of user content or a model verdict.
      try {
        return jsonResponse(await verify(env, text), 200, 0);
      } catch (err) {
        return jsonResponse(cvResult("Inconclusive", "The source assessment could not be completed; no verification verdict was established.", [],
          {retrieval_error: String(err.message || err).slice(0, 180)}), 200, 0);
      }
    }
    if (!text) {
      return jsonResponse({
        summary: route.empty,
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
    try {
      const key = path === "/ai-detect" ? `ai-cache-v4:${MODEL}:${path}:${text}`
        : `${path}:${text.slice(0, 400)}`;
      const body = path === "/ai-detect"
        ? await memoizedAI(key, () => route.run(text))
        : await memoized(key, () => route.run(text));
      return jsonResponse(body, 200, 10);
    } catch (err) {
      return jsonResponse({
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: "An answer for this request could not be produced at this time because the language model could not be reached.",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
