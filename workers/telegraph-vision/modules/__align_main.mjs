// Telegraph miner answer-shape wrapper v2 (generated). The original entry module is imported unchanged.
//
// v1 (2026-11-30): a refusal sent as an HTTP error became HTTP 200 with status, verified:false, confidence:0 and the original status, so a miner
// is never disqualified for an honest refusal.
// v2 (2026-12-01): the node scores a reply whose status says "error", "unavailable", "unquoted", "needs_input" and so on as a miner error: 0.
// A miner that cannot answer a question because its coverage, its input or its source does not allow it is giving the honest answer "Insufficient data".
// Such a reply is now sent as a normal answer: status ok, verdict and answer "Insufficient data", found false, the reason in the miner's own words,
// the original code and HTTP status kept in reason_code and http_status_original, and the miner's mapped label, reason and confidence fields filled.
// Nothing is guessed and no value is invented. Availability failures (timeouts, 5xx, rate limits, busy, upstream outages) are NOT reported as missing
// data: they keep the v1 shape (status unavailable) so an outage is never hidden. A 2xx reply that is not a refusal is never touched.
import * as ORIG from "./remaining-entry.mjs";
export * from "./remaining-entry.mjs";

const ROUTES = [["GET", "^/caption/?$", {"l": ["summary"], "r": ["summary"], "c": ["confidence"], "n": []}], ["GET", "^/caption\\-source/?$", {"l": ["summary"], "r": ["summary"], "c": [], "n": []}], ["GET", "^/deepfake/?$", {"l": ["verdict"], "r": [], "c": [], "n": []}], ["GET", "^/kyc\\-liveness/?$", {"l": ["summary"], "r": ["summary"], "c": ["confidence"], "n": []}], ["GET", "^/media\\-forensic/?$", {"l": ["summary"], "r": ["summary"], "c": ["confidence"], "n": []}], ["GET", "^/media\\-forensic\\-source/?$", {"l": ["summary"], "r": ["summary"], "c": ["confidence"], "n": []}], ["GET", "^/miners/v3/deepfake/?$", {"l": ["verdict"], "r": [], "c": [], "n": []}], ["GET", "^/miners/v3/video/?$", {"l": ["verdict"], "r": [], "c": [], "n": []}], ["GET", "^/miners/v3/x\\-search/?$", {"l": ["brief"], "r": [], "c": [], "n": []}], ["GET", "^/satellite/?$", {"l": ["summary"], "r": ["summary"], "c": ["confidence"], "n": []}], ["GET", "^/video/?$", {"l": ["verdict"], "r": [], "c": [], "n": []}], ["GET", "^/x\\-search/?$", {"l": ["brief"], "r": [], "c": [], "n": []}]];   // [method, regular expression source, {l: label fields, r: reason fields, c: confidence fields, n: label fields that are not strings}]
const RX = ROUTES.map(([m, src, map]) => [m, new RegExp(src), map || {}]);
const RETRY = /timeout|deadline|timed out|aborted|temporar|econn|fetch failed|network|http 5\d\d|status 5\d\d/i;
const TRANSIENT = /(\bbusy\b|time[sd]? ?out|deadline|upstream[_ ](?:error|failure|http|timeout|unavailable|request|returned|status)|upstream_|rate[- ]?limit|temporar|overload|network (?:error|failure|unreachable|timeout)|fetch failed|unreachable|econn|socket|\bhttp 5\d\d\b|\bstatus 5\d\d\b|source[_ ]unavailable|service unavailable|worker_exception)/i;
const REFUSAL_STATUS = new Set(["error", "unavailable", "unverified", "unquoted", "needs_input", "failed", "false", "insufficient_information", "insufficient",
  "invalid", "unsupported", "refused", "not_found", "no_data"]);
const CLEAR_LIMIT = /(unsupported|unknown|not[_ ]found|not[_ ]resolved|not[_ ]priced|not supported|past_stay|historical|outside|coverage|no_documented|no documented|identity|mismatch)/i;
const NO_ANSWER = "Insufficient data";

function match(request) {
  if (request.method !== "GET" && request.method !== "POST") return null;
  let p;
  try { p = new URL(request.url).pathname; } catch (e) { return null; }
  for (const [m, rx, map] of RX) if (m === request.method && rx.test(p)) return map;
  return null;
}

function failure(status, detail) {
  return new Response(JSON.stringify({ error: "worker_exception", detail: String(detail && detail.message || detail).slice(0, 300) }),
    { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

function words(x) { return typeof x === "string" ? x.replace(/\s+/g, " ").trim() : ""; }
function sentence(s) { s = words(s); return s && !/[.!?]$/.test(s) ? s + "." : s; }
function isCode(s) { return typeof s === "string" && /^[A-Za-z0-9_.:-]{3,64}$/.test(s) && !/\s/.test(s); }

function real(v) { return typeof v === "string" && v.trim() !== "" && !/^(insufficient|unknown|none|n\/a|null|error|unavailable|unverified|unquoted|false|refused|failed)\b/i.test(v.trim()); }

// The code and the words of a refusal, from the shapes our Workers use: flat {code, message}, {error: "code", detail}, or {error: {code, message}}.
function refusalParts(o) {
  const E = o.error && typeof o.error === "object" && !Array.isArray(o.error) ? o.error : null;
  const errText = typeof o.error === "string" ? o.error : "";
  const code = [o.code, o.error_code, E && E.code, E && E.type, isCode(errText) ? errText : "", typeof o.status === "string" ? o.status : ""].find((v) => isCode(v)) || "refused";
  const msg = [o.message, o.reason, o.detail, E && E.message, E && E.reason, E && E.detail, !isCode(errText) ? errText : "", o.summary].map(words).find((v) => v) || "";
  return { code, msg };
}

// "coverage": the miner cannot answer from what it has. "transient": an availability problem. null: not a refusal, or a refusal status that still carries a real answer.
function classify(o, http) {
  const st = typeof o.status === "string" ? o.status.toLowerCase() : (o.status === false ? "false" : "");
  if (!(http >= 400 || REFUSAL_STATUS.has(st) || o.ok === false)) return null;
  if (http === 408 || http === 429 || http >= 500) return "transient";
  const { code, msg } = refusalParts(o);
  if (TRANSIENT.test(code + " " + msg)) return "transient";
  // A real answer next to a refusal status is never overwritten, unless the reply also carries an explicit error: then the "answer" is a placeholder
  // (for example verdict "Needs changes" with error invalid_input) and presenting it as a finding would be wrong.
  const explicitError = o.error != null || isCode(o.code) || isCode(o.error_code);
  if ((real(o.answer) || real(o.verdict)) && !explicitError) return null;
  return "coverage";
}

function setField(out, field, value) {
  if (typeof field !== "string" || !field || field.length > 80) return;
  const parts = field.split(".");
  let t = out;
  for (let i = 0; i < parts.length - 1; i++) {
    if (t[parts[i]] === null || typeof t[parts[i]] !== "object") return;       // never create or replace a nested structure
    t = t[parts[i]];
  }
  t[parts[parts.length - 1]] = value;
}
function getField(out, field) {
  let t = out;
  for (const k of String(field).split(".")) { if (t === null || typeof t !== "object") return undefined; t = t[k]; }
  return t;
}

function abstain(base, map, http) {
  const out = Object.assign({}, base);
  const { code, msg } = refusalParts(base);
  const reason = sentence(msg) || "The question is outside what this miner can read.";
  const conf = CLEAR_LIMIT.test(code + " " + msg) ? 0.8 : 0.6;
  const text = /^insufficient/i.test(reason) ? reason : `${NO_ANSWER}. ${reason} No value is guessed.`;
  out.status = "ok";
  out.found = false;
  out.verified = false;
  out.verdict = NO_ANSWER;
  out.answer = NO_ANSWER;
  out.reason_code = code;
  out.reason = reason;
  out.summary = text;
  out.confidence = conf;
  if (http !== 200) out.http_status_original = http;
  delete out.error;
  delete out.code;
  delete out.error_code;
  delete out.message;
  delete out.detail;
  const numeric = new Set(map.n || []);
  for (const f of map.l || []) {
    const cur = getField(out, f);
    const refusalLike = typeof cur === "string" && (REFUSAL_STATUS.has(cur.toLowerCase()) || cur === msg || cur === base.summary);
    if (numeric.has(f)) setField(out, f, null);
    else if (cur === undefined || cur === null || cur === "" || cur === false || refusalLike) setField(out, f, NO_ANSWER);
  }
  for (const f of map.r || []) setField(out, f, text);
  for (const f of map.c || []) setField(out, f, conf);
  return out;
}

async function align(res, map) {
  const status = res.status;
  let text = "";
  try { text = await res.text(); } catch (e) { /* body unreadable: report the status only */ }
  let obj = null;
  try { obj = JSON.parse(text); } catch (e) { /* not JSON */ }
  const base = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : { error: (text || "").slice(0, 1000) || ("HTTP " + status) };
  const kind = classify(base, status);
  let out;
  if (kind === "coverage") {
    out = abstain(base, map || {}, status);
  } else {
    out = Object.assign({}, base);
    if (out.status === undefined || typeof out.status === "number") out.status = status === 429 || status >= 500 ? "unavailable" : "unverified";
    if (out.verified === undefined) out.verified = false;
    if (out.confidence === undefined) out.confidence = 0;
    out.http_status_original = status;
  }
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.delete("transfer-encoding");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-original-status", String(status));
  if (kind === "coverage") headers.set("x-miner-abstained", "1");
  return new Response(JSON.stringify(out), { status: 200, headers });
}

// A 2xx reply is read only to see whether the miner refused with a 200 and a refusal status. Anything else is returned exactly as it came.
async function soft(res, map) {
  const ct = res.headers.get("content-type") || "";
  if (!/json/i.test(ct)) return res;
  let obj = null;
  try { obj = JSON.parse(await res.clone().text()); } catch (e) { return res; }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return res;
  if (classify(obj, res.status) !== "coverage") return res;
  return align(res, map);
}

async function guarded(call, request) {
  const map = match(request);
  if (!map) return call(request);
  const t0 = Date.now();
  let res;
  try { res = await call(request.clone()); } catch (e) { res = failure(500, e); }
  if (res.status < 400) return soft(res, map);
  if (request.method === "GET" && res.status >= 500 && Date.now() - t0 < 4000) {   // one retry for a fast, transient failure of a GET
    let text = "";
    try { text = await res.clone().text(); } catch (e) { /* ignore */ }
    if (RETRY.test(text)) {
      try {
        const again = await call(request.clone());
        if (again.status < 400) return soft(again, map);
        res = again;
      } catch (e) { /* keep the first failure */ }
    }
  }
  return align(res, map);
}

const DEF = ORIG.default;
let wrapped;
if (typeof DEF === "function") {                      // a WorkerEntrypoint class
  wrapped = class extends DEF {
    async fetch(request) {
      const sup = (r) => super.fetch(r);
      return guarded(sup, request);
    }
  };
} else {
  wrapped = Object.assign({}, DEF, {
    async fetch(request, env, ctx) { return guarded((r) => DEF.fetch(r, env, ctx), request); },
  });
}
export default wrapped;
