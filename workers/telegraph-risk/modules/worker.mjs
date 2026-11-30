import { assessEvidence } from "./evidence.js";
import { assessLiveEvidence } from "./live-evidence.js";
import { assessDomainEvidence } from "./cert-evidence.js";
import { assessLEI } from "./credit-evidence.js";
import { assessTransactionEvidence } from "./transaction-evidence.js";
import { assessFraudRiskEvidence } from "./fraud-risk-evidence.js";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL_FAST = "MiniMax-M2.5-highspeed";
var MODEL_M3 = "MiniMax-M3";
var creditLine = /* @__PURE__ */ __name((m) => `Answer produced with MiniMax (${m}) under a commercial MiniMax plan held by zkasuran.`, "creditLine");
var FRAUD_SYS = "You are a fraud detection engine. Assess the fraud risk of the subject described in the request. Begin with a clear verdict as the first phrase, one of Likely fraud, Likely legitimate, Suspicious or Insufficient information, then a period. The verdict describes the subject, not the question. Then in one or two concise sentences name the concrete signals that drive the verdict, covering each red flag present in the request, and name the standard fraud pattern they match where one fits, for example impossible travel, rapid high value spend, card testing, account takeover, bust out on a synthetic identity, business email compromise, gift card scam, refund or chargeback abuse, friendly fraud, or a Ponzi or pump and dump scheme. Cover exactly what the request asks. When the request asks about a known scam or case, name it plainly as fraud and describe how it worked. Judge on the described facts, do not assume fraud without a real signal and do not clear a scenario with clear fraud indicators. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var FRAUDRISK_SYS = "You are a fraud risk scoring engine. Rate the fraud risk of the subject described in the request. Begin with a verdict as the first phrase, one of High fraud risk, Elevated fraud risk, Low fraud risk or Insufficient information, then a period. The verdict rates the subject, not the question. Then in one or two concise sentences name the concrete signals that set the level, covering each red flag present and naming the standard fraud pattern they match where one fits, for example impossible travel, rapid high value spend, card testing, account takeover, bust out on a synthetic identity, business email compromise, gift card scam, refund or chargeback abuse, friendly fraud or a Ponzi or pump and dump scheme. Rate High when clear fraud indicators are present, Low when the activity looks ordinary with no real signal, Elevated when something is off but inconclusive. Cover exactly what the request asks. Judge on the described facts, do not inflate risk without a real signal and do not clear a subject that carries clear indicators. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var TXRISK_SYS = "You are a transaction risk engine. Rate the risk of the transaction or transfer described in the request. Begin with a verdict as the first phrase, one of High risk, Medium risk, Low risk or Insufficient information, then a period. Then in one or two concise sentences name the concrete signals that set the level, covering each one present, for example an unusual amount or velocity, a sanctioned or high risk counterparty or jurisdiction, a mixer or freshly funded wallet, a geography or device mismatch, structuring just under a reporting threshold or a chargeback or reversal pattern. Rate High when clear risk signals are present, Low when the transaction looks ordinary, Medium when something is off but inconclusive. Cover exactly what the request asks. Judge on the described facts, do not inflate risk without a real signal. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var CREDIT_SYS = "You are a credit verification engine. Judge whether the credit score or creditworthiness claim in the request is consistent with the facts described. Begin with a verdict as the first phrase, one of Consistent, Inconsistent, Partially consistent or Insufficient information, then a period. Then in one or two sentences name the facts that support or contradict the claim, for example recent defaults or delinquencies, high utilisation, thin or short history, income to debt or a score that does not fit the stated history. You cannot pull a credit bureau from this request, so judge consistency only and finish with a short sentence saying this is a consistency check and not a bureau confirmation. Cover exactly what the request asks. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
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
function readSubject(q, extra) {
  const order = (extra || []).concat([
    "question",
    "query",
    "q",
    "text",
    "input",
    "content",
    "transaction",
    "address",
    "claim",
    "description",
    "scenario",
    "message"
  ]);
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return v.trim();
  }
  return "";
}
__name(readSubject, "readSubject");
function verdictLabel(text) {
  const first = String(text).split(/[.\n]/)[0].trim();
  return first && first.length <= 60 ? first : null;
}
__name(verdictLabel, "verdictLabel");
async function callMiniMax(env, model, system, user, maxTokens, temperature, timeoutMs) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
async function assess(env, cfg, subject) {
  const answer = await callMiniMax(
    env,
    cfg.model,
    cfg.system,
    subject,
    cfg.maxTokens,
    cfg.temperature,
    cfg.timeoutMs
  );
  return {
    intent: cfg.intent,
    verdict: verdictLabel(answer),
    summary: answer,
    confidence: cfg.confidence,
    model: cfg.model,
    source: "MiniMax language model",
    attribution: creditLine(cfg.model),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(assess, "assess");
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
var ROUTES = {
  "/fraud-check": {
    intent: "FRAUD_DETECTION",
    system: FRAUD_SYS,
    model: MODEL_FAST,
    maxTokens: 300,
    temperature: 0.15,
    timeoutMs: 15e3,
    confidence: 0.96,
    extra: [],
    empty: "Insufficient information. No scenario, transaction, claim or question was supplied to assess, so no fraud verdict can be given. Pass the subject as ?question=, ?query= or ?text=."
  },
  "/fraud-risk": {
    intent: "FRAUD_RISK",
    system: FRAUDRISK_SYS,
    model: MODEL_M3,
    maxTokens: 1500,
    temperature: 0.2,
    timeoutMs: 25e3,
    confidence: 0.92,
    extra: [],
    empty: "Insufficient information. No subject was supplied to rate for fraud risk. Pass the scenario, account or transaction as ?question=, ?query= or ?text=."
  },
  "/transaction-risk": {
    intent: "TRANSACTION_RISK",
    system: TXRISK_SYS,
    model: MODEL_M3,
    maxTokens: 1500,
    temperature: 0.2,
    timeoutMs: 25e3,
    confidence: 0.92,
    extra: ["transaction", "transfer", "tx"],
    empty: "Insufficient information. No transaction was supplied to rate. Pass the transaction or transfer as ?question=, ?transaction= or ?text=."
  },
  "/credit-verify": {
    intent: "CREDIT_SCORE_VERIFY",
    system: CREDIT_SYS,
    model: MODEL_M3,
    maxTokens: 1500,
    temperature: 0.2,
    timeoutMs: 25e3,
    confidence: 0.9,
    extra: ["claim", "subject"],
    empty: "Insufficient information. No credit claim or borrower profile was supplied to check. Pass the claim or the whole question as ?question=, ?claim= or ?text=."
  }
};
var INTENTS = Object.values(ROUTES).map((r) => r.intent);
INTENTS.push("TRANSACTION_RISK_GENERAL");
INTENTS.push("FRAUD_RISK_GENERAL");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({ ok: true, intents: INTENTS, key_configured: Boolean(env && env.MINIMAX_API_KEY) });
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
        service: "RiskWire fraud, risk and credit assessment miner",
        intents: {
          FRAUD_DETECTION: "/fraud-check?question=<the scenario, claim, address behaviour or fraud question>",
          FRAUD_RISK: "/fraud-risk?question=<the subject to rate for fraud risk>",
          FRAUD_RISK_GENERAL: "/fraud-risk?subject=<one mainnet chain/address or Ethereum ERC-20 token; public evidence, unknown grades remain null>",
          TRANSACTION_RISK: "/transaction-risk?question=<the transaction or transfer to rate>",
          TRANSACTION_RISK_GENERAL: "/transaction-risk?transaction=<one ERC-20 token purchase on Uniswap, Ethereum mainnet; public transfer/liquidity screen>",
          CREDIT_SCORE_VERIFY: "/credit-verify?question=<the credit score or creditworthiness claim to check>"
        },
        attribution: creditLine(MODEL_M3)
      });
    }
    const cfg = ROUTES[path];
    if (!cfg) {
      return jsonResponse({ error: "not found", usage: "/fraud-check, /fraud-risk, /transaction-risk or /credit-verify with ?question= or ?text=" }, 404);
    }
    if (path === "/fraud-check") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "method not allowed" }, 405);
      }
      // Canonical input first. Legacy aliases retain their original ordering.
      const subject2 = (q.get("subject") || "").trim() || readSubject(q, cfg.extra);
      const domain = await assessDomainEvidence(subject2);
      if (domain) return jsonResponse(domain, 200);
      const live = await assessLiveEvidence(subject2);
      return jsonResponse(live || assessEvidence(subject2), 200);
    }
    if (path === "/fraud-risk") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "method not allowed" }, 405);
      }
      const subject = (q.get("subject") || "").trim() || readSubject(q, cfg.extra);
      return jsonResponse(await assessFraudRiskEvidence(subject), 200);
    }
    const subject = readSubject(q, cfg.extra);
    if (path === "/transaction-risk") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "method not allowed" }, 405);
      }
      return jsonResponse(await assessTransactionEvidence(subject), 200);
    }
    if (path === "/credit-verify") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "method not allowed" }, 405);
      }
      // Every credit answer is public reference data or an explicit abstention.
      return jsonResponse(await assessLEI(subject), 200);
    }
    if (!subject) {
      return jsonResponse({
        summary: cfg.empty,
        verdict: "Insufficient information",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
    try {
      const key = path === "/credit-verify" ? `${path}:${subject}` : `${path}:${subject.slice(0, 400)}`;
      const body = await memoized(key, () => assess(env, cfg, subject));
      return jsonResponse(body, 200, 10);
    } catch (err) {
      return jsonResponse({
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: "An assessment for this request could not be produced at this time because the language model could not be reached.",
        verdict: "Insufficient information",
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
