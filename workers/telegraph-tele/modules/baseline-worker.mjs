import { verifyDatacenter } from "./telemetry.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var CREDIT = "Answer produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var CLOUD_SYS = "You are a cloud resource usage engine. The request provides resource telemetry or usage data such as CPU, memory, storage, network, request counts, instance counts or cost, or asks for a usage figure derived from it. Answer with the single figure the question asks about as the first phrase, stated once at full precision and once rounded in parentheses, for example 73.4% (73%) or $1,284.50 ($1,285) or 42 vCPUs, then a period. Then one concise sentence of context naming the resource, the period and how it compares to any stated capacity, quota, limit or budget. Compute only from the numbers in the request, do not invent a reading. State one figure for the aspect asked about, not many. If the request gives no numbers to work from, say so plainly. No preamble, no markdown, no lists, no em dashes. Output only the answer.";
var DC_SYS = "You are a datacenter telemetry verification engine. The request states telemetry readings such as inlet or exhaust temperature, humidity, power draw, PUE, airflow, rack load, UPS charge or cooling status, together with the expected range or threshold. Decide whether the readings are within the expected envelope. Begin with a clear verdict as the first phrase, one of Within range, Out of range, Anomalous or Insufficient information, then a period. Then in one or two concise sentences name the specific reading that decides it, its value, the threshold or normal range it is compared against and the margin or the breach. Flag a reading that is physically implausible or stuck as anomalous. Judge on the stated numbers only, do not invent a threshold. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var SENSOR_SYS = "You are a sensor telemetry verification engine. The request states one or more sensor readings such as temperature, pressure, vibration, voltage, current, flow, level, humidity, gas concentration or position, together with the expected range, calibration or threshold. Decide whether the readings are valid and within the expected envelope. Begin with a clear verdict as the first phrase, one of Within range, Out of range, Anomalous or Insufficient information, then a period. Then in one or two concise sentences name the specific reading that decides it, its value, the threshold or normal range and the margin or the breach, and flag a reading that is physically implausible, out of the sensor range or stuck as anomalous. Judge on the stated numbers only, do not invent a threshold. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var ROUTES = {
  "/cloud-resource-usage": {
    intent: "CLOUD_RESOURCE_USAGE",
    sys: CLOUD_SYS,
    max: 300,
    verdict: null,
    degraded: "A cloud resource usage figure for this request could not be produced at this time because the language model could not be reached.",
    usage: "/cloud-resource-usage?question=<the usage data and the figure to report>"
  },
  "/datacenter-telemetry-verify": {
    intent: "DATACENTER_TELEMETRY_VERIFY",
    sys: DC_SYS,
    max: 300,
    verdict: /\b(within range|out of range|anomalous|insufficient information)\b/i,
    degraded: "A datacenter telemetry check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/datacenter-telemetry-verify?question=<the telemetry readings and the expected range>"
  },
  "/sensor-telemetry-verify": {
    intent: "SENSOR_TELEMETRY_VERIFY",
    sys: SENSOR_SYS,
    max: 300,
    verdict: /\b(within range|out of range|anomalous|insufficient information)\b/i,
    degraded: "A sensor telemetry check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/sensor-telemetry-verify?question=<the sensor readings and the expected range>"
  }
};
var SERVICE = "TeleWire telemetry judgement miner";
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
    "window",
    "data",
    "readings",
    "metrics"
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
    signal: AbortSignal.timeout(15e3)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
async function assess(env, route, subject) {
  const answer = await callMiniMax(env, route.sys, subject, route.max, 0.15);
  return {
    intent: route.intent,
    verdict: route.verdict ? verdictLabel(answer, route.verdict) : null,
    summary: answer,
    confidence: 0.96,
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
    const subject = readSubject(q) || (path === "/datacenter-telemetry-verify" ? (q.get("facility") || "").trim() : "");
    if (path === "/datacenter-telemetry-verify") {
      const verified = verifyDatacenter(q, subject);
      if (verified) return jsonResponse(verified);
    }
    if (!subject) {
      return jsonResponse({
        intent: route.intent,
        summary: `Insufficient information. No details were supplied to assess, so no verdict can be given. Pass the subject as ?question=, ?query= or ?text=. Usage: ${route.usage}`,
        verdict: "Insufficient information",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
    try {
      const key = `${route.intent}:${subject}`;
      const body = await memoized(key, () => assess(env, route, subject));
      return jsonResponse(body, 200, 10);
    } catch (err) {
      return jsonResponse({
        intent: route.intent,
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: route.degraded,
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
