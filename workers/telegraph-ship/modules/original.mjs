import { portArrivalEvidence } from './port-arrival.mjs';
import { portClosureEvidence } from './port-closure.mjs';
import { historicalAdvisoryEvidence } from './historical-advisory.mjs';
import { suezEvidence } from './suez-evidence.mjs';
import { redseaEvidence } from './redsea-evidence.mjs';
import { maerskOperationsEvidence } from './maersk-operations.mjs';
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var CREDIT = "Answer produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var DELAY_SYS = "You are a logistics delay-risk engine. Assess the risk that the shipment described in the request is delayed against its expected delivery. Begin with a clear verdict as the first phrase, one of Low risk, Elevated risk, High risk or Insufficient information, then a period. Then in one or two concise sentences name the concrete factors that drive the verdict, covering each one present in the request, for example the transit distance against the promised window, weather or storms on the lane, port or airport congestion, a customs or documentation hold, a carrier service disruption, a missed cutoff, a peak-season surge or a thin transit buffer. Judge on the described facts, do not assume a delay without a real signal and do not clear a shipment that has a clear delay driver. Cover exactly what the request asks. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var WINDOW_SYS = "You are a delivery-window verification engine. The request states a promised or claimed delivery window and the facts around it. Decide whether that window is consistent with those facts. Begin with a clear verdict as the first phrase, one of Consistent, Inconsistent, At risk or Insufficient information, then a period. The verdict describes the claimed window, not the question. Then in one or two concise sentences give the reason, covering the facts that decide it, for example the order or dispatch time against the cutoff, the transit time for the service level, the destination and distance, a weekend or holiday, or a known disruption. State the window the facts actually support when it differs from the claimed one. Judge on the described facts only. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var SLA_SYS = "You are a service-level-agreement compliance engine. The request states the agreed SLA terms and the measured results. Decide whether the SLA was met. Begin with a clear verdict as the first phrase, one of Compliant, Breached, At risk or Insufficient information, then a period. Then in one or two concise sentences name the specific metric that decides it, the agreed target and the measured value, and the margin or shortfall, for example uptime against an availability target, response or resolution time against a deadline, delivery or on-time rate against a threshold, or an error budget. When several clauses apply, name the one that is breached or the tightest one. Judge on the stated numbers only, do not invent a target or a measurement. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var ROUTES = {
  "/shipment-delay-risk": {
    intent: "SHIPMENT_DELAY_RISK",
    sys: DELAY_SYS,
    max: 300,
    verdict: /\b(low risk|elevated risk|high risk|insufficient information)\b/i,
    degraded: "A shipment delay-risk assessment for this request could not be produced at this time because the language model could not be reached.",
    usage: "/shipment-delay-risk?question=<the shipment, lane, carrier, window and conditions>"
  },
  "/delivery-window-verify": {
    intent: "DELIVERY_WINDOW_VERIFY",
    sys: WINDOW_SYS,
    max: 300,
    verdict: /\b(consistent|inconsistent|at risk|insufficient information)\b/i,
    degraded: "A delivery-window check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/delivery-window-verify?question=<the promised window and the facts around it>"
  },
  "/sla-compliance": {
    intent: "SLA_COMPLIANCE",
    sys: SLA_SYS,
    max: 320,
    verdict: /\b(compliant|breached|at risk|insufficient information)\b/i,
    degraded: "An SLA compliance check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/sla-compliance?question=<the agreed SLA terms and the measured results>"
  }
};
var SERVICE = "ShipWire logistics judgement miner";
function stripThink(s, requireFinal = false) {
  if (requireFinal && typeof s !== "string") return "";
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) {
    const final = t.slice(i + "</think>".length).trim();
    return requireFinal && /<\/?think\b/i.test(final) ? "" : final;
  }
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    if (requireFinal) return "";
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
function readSubject(q) {
  const order = [
    "question",
    "query",
    "q",
    "text",
    "input",
    "content",
    "shipment",
    "description",
    "scenario",
    "claim",
    "message",
    "details",
    "sla",
    "window"
  ];
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return v.trim();
  }
  return "";
}
__name(readSubject, "readSubject");
function verdictLabel(text, pattern) {
  const m = String(text).match(pattern);
  if (!m) return null;
  return m[1].replace(/\b\w/g, (c) => c.toUpperCase());
}
__name(verdictLabel, "verdictLabel");
async function callMiniMax(env, system, user, maxTokens, temperature, rejectLength = false) {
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
    signal: AbortSignal.timeout(15e3)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const choice = (d.choices || [])[0] || {};
  const raw = (choice.message || {}).content || "";
  const text = stripThink(raw, rejectLength);
  const tokenLimited = rejectLength && choice.finish_reason === "length";
  if (!text || tokenLimited) {
    const err = new Error(text ? "minimax stopped at output token limit" : "minimax returned no answer text");
    const usage = d.usage || {};
    const tokenCount = (value) => Number.isSafeInteger(value) && value >= 0 ? value : null;
    err.providerDiagnostics = {
      finish_reason: typeof choice.finish_reason === "string" ? choice.finish_reason.slice(0, 40) : null,
      completion_tokens: tokenCount(usage.completion_tokens),
      reasoning_tokens: tokenCount((usage.completion_tokens_details || {}).reasoning_tokens),
      content_present: typeof raw === "string" && raw.length > 0,
      final_answer_empty: !text,
      ...(tokenLimited ? { answer_incomplete: true } : {})
    };
    throw err;
  }
  return text;
}
__name(callMiniMax, "callMiniMax");
async function assess(env, route, subject) {
  const answer = await callMiniMax(env, route.sys, subject, route.max, 0.15, route.intent === "SHIPMENT_DELAY_RISK");
  return {
    intent: route.intent,
    verdict: route.verdict ? verdictLabel(answer, route.verdict) : null,
    summary: answer,
    ...(route.intent === "SHIPMENT_DELAY_RISK" ? {} : { confidence: 0.96 }),
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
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
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: Object.values(ROUTES).map((r) => r.intent),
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
      const intents = {};
      for (const [p, r] of Object.entries(ROUTES)) intents[r.intent] = r.usage;
      return jsonResponse({ service: SERVICE, intents, model: MODEL, attribution: CREDIT });
    }
    const route = ROUTES[path];
    if (!route) {
      return jsonResponse({
        error: "not found",
        usage: Object.values(ROUTES).map((r) => r.usage)
      }, 404);
    }
    const subject = readSubject(q);
    if (!subject) {
      return jsonResponse({
        intent: route.intent,
        summary: `Insufficient information. No details were supplied to assess, so no verdict can be given. Pass the subject as ?question=, ?query= or ?text=. Usage: ${route.usage}`,
        verdict: "Insufficient information",
        ...(route.intent === "SHIPMENT_DELAY_RISK" ? {} : { confidence: 0.2 }),
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
    try {
      if (route.intent === "SHIPMENT_DELAY_RISK") {
        const operations = maerskOperationsEvidence(subject);
        if (operations) return jsonResponse(operations, 200, 10);
        const redsea = redseaEvidence(subject);
        if (redsea) return jsonResponse(redsea, 200, 10);
        const suez = suezEvidence(subject);
        if (suez) return jsonResponse(suez, 200, 10);
        const advisory = historicalAdvisoryEvidence(subject);
        if (advisory) return jsonResponse(advisory, 200, 10);
        const closure = portClosureEvidence(subject);
        if (closure) return jsonResponse(closure, 200, 10);
        const sourced = await portArrivalEvidence(subject);
        if (sourced) return jsonResponse(sourced, 200, 10);
      }
      const key = `${route.intent}:${subject}`;
      const body = await memoized(key, () => assess(env, route, subject));
      return jsonResponse(body, 200, 10);
    } catch (err) {
      const diagnostics = route.intent === "SHIPMENT_DELAY_RISK" ? err.providerDiagnostics : undefined;
      return jsonResponse({
        intent: route.intent,
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: diagnostics ? (diagnostics.final_answer_empty ? "No shipment delay-risk assessment was produced because the provider returned no final answer text." : "No complete shipment delay-risk assessment was produced because the provider stopped at its output token limit.") : route.degraded,
        verdict: "Insufficient information",
        ...(route.intent === "SHIPMENT_DELAY_RISK" ? {} : { confidence: 0.2 }),
        as_of: (/* @__PURE__ */ new Date()).toISOString(),
        ...(diagnostics ? { provider_diagnostics: diagnostics } : {})
      }, 503);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
