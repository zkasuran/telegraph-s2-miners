var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var CREDIT = "Answer produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var FARE_SYS = "You are an airline fare-rule verification engine. The request states fare conditions or ticket rules and asks whether an action is permitted, for example a change, a cancellation, a refund, a no-show, a name change, seat selection or a baggage allowance. Decide using only the stated rules. Begin with a clear verdict as the first phrase, one of Permitted, Not permitted, Permitted with a fee, Conditional or Insufficient information, then a period. Then in one or two concise sentences name the specific rule that decides it and any fee, deadline or condition it carries, for example a change fee, a fare difference, a cancellation window, a non-refundable basis or a validity limit. When the request makes a claim about the fare, say plainly whether the stated rules support it. Judge on the stated rules only, do not invent a fee or a condition. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var RETURN_SYS = "You are a return-policy verification engine. The request states a store or product return and refund policy and a scenario, and asks whether a return, refund, exchange or warranty claim is allowed. Decide using only the stated policy. Begin with a clear verdict as the first phrase, one of Eligible, Not eligible, Eligible with conditions or Insufficient information, then a period. Then in one or two concise sentences name the specific clause that decides it, for example the return window and whether it has passed, the item condition or packaging requirement, a restocking fee, a final-sale or non-returnable category, proof of purchase or who pays return shipping. When the request makes a claim about the policy, say plainly whether the stated terms support it. Judge on the stated policy only. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var TRANSIT_SYS = "You are a travel transit-protection engine. The request describes a multi-leg journey with a connection or layover and asks whether the transit is protected, that is whether the onward connection is locked in rather than at risk. Decide using only the stated itinerary. Begin with a clear verdict as the first phrase, one of Protected, Not protected, At risk or Insufficient information, then a period. Then in one or two concise sentences name the factors that decide it, for example the connection time against the minimum connection time, a single ticket or protected through-fare versus separate tickets, a change of airport or terminal, whether baggage is checked through, a same carrier or alliance transfer, and any transit visa requirement. Judge on the stated facts only, do not assume a protection that is not supported. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
var ROUTES = {
  "/fare-rule-verify": {
    intent: "FARE_RULE_VERIFY",
    sys: FARE_SYS,
    max: 320,
    verdict: /\b(permitted with a fee|not permitted|permitted|conditional|insufficient information)\b/i,
    degraded: "A fare-rule check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/fare-rule-verify?question=<the fare rules and the action to check>"
  },
  "/return-policy-verify": {
    intent: "RETURN_POLICY_VERIFY",
    sys: RETURN_SYS,
    max: 320,
    verdict: /\b(eligible with conditions|not eligible|eligible|insufficient information)\b/i,
    degraded: "A return-policy check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/return-policy-verify?question=<the return policy and the scenario>"
  },
  "/transit-lock": {
    intent: "TRAVEL_TRANSIT_LOCK",
    sys: TRANSIT_SYS,
    max: 320,
    verdict: /\b(protected|not protected|at risk|insufficient information)\b/i,
    degraded: "A transit-protection check for this request could not be produced at this time because the language model could not be reached.",
    usage: "/transit-lock?question=<the itinerary and the connection to check>"
  }
};
var SERVICE = "TripWire travel and commerce policy miner";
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
    const subject = readSubject(q);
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
      const key = `${route.intent}:${subject.slice(0, 400)}`;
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
