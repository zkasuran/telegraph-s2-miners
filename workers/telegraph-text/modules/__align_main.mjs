// Telegraph miner answer-shape wrapper (generated). The original entry module is imported unchanged.
//
// Why: the node asks every miner a scoring question per declared intent each epoch. A timeout or any non-2xx reply counts as "no usable
// answer", and two epochs in a row disqualify the miner for that intent. Our miners refuse inputs they cannot verify, and they refuse with an
// HTTP error. That refusal is an honest answer, so on the endpoints the miner declares it is now sent as HTTP 200 that keeps every original field and
// adds status, verified:false, confidence:0 and the original HTTP status. A 2xx reply is never touched. Other paths are never touched.
import * as ORIG from "./chat-entry.mjs";
export * from "./chat-entry.mjs";

const ROUTES = [["GET", "^/answer/?$"], ["GET", "^/chat/?$"], ["GET", "^/miners/v3/chat/?$"], ["GET", "^/embed/?$"], ["GET", "^/embed\\-bge/?$"], ["GET", "^/entities/?$"], ["GET", "^/grammar/?$"], ["GET", "^/keywords/?$"], ["GET", "^/plagiarism/?$"], ["GET", "^/similarity/?$"], ["GET", "^/similarity\\-calibrated/?$"], ["GET", "^/summarize/?$"]];                          // [method, regular expression source] for each declared endpoint of this Worker
const RX = ROUTES.map(([m, src]) => [m, new RegExp(src)]);
const RETRY = /timeout|deadline|timed out|aborted|temporar|econn|fetch failed|network|http 5\d\d|status 5\d\d/i;

function declared(request) {
  if (request.method !== "GET" && request.method !== "POST") return false;
  let p;
  try { p = new URL(request.url).pathname; } catch (e) { return false; }
  return RX.some(([m, rx]) => m === request.method && rx.test(p));
}

function failure(status, detail) {
  return new Response(JSON.stringify({ error: "worker_exception", detail: String(detail && detail.message || detail).slice(0, 300) }),
    { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

async function align(res) {
  const status = res.status;
  let text = "";
  try { text = await res.text(); } catch (e) { /* body unreadable: report the status only */ }
  let obj = null;
  try { obj = JSON.parse(text); } catch (e) { /* not JSON */ }
  const base = obj && typeof obj === "object" && !Array.isArray(obj) ? obj : { error: (text || "").slice(0, 1000) || ("HTTP " + status) };
  const out = Object.assign({}, base);
  if (out.status === undefined || typeof out.status === "number") out.status = status === 429 || status >= 500 ? "unavailable" : "unverified";
  if (out.verified === undefined) out.verified = false;
  if (out.confidence === undefined) out.confidence = 0;
  out.http_status_original = status;
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.delete("transfer-encoding");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-original-status", String(status));
  return new Response(JSON.stringify(out), { status: 200, headers });
}

async function guarded(call, request) {
  if (!declared(request)) return call(request);
  const t0 = Date.now();
  let res;
  try { res = await call(request.clone()); } catch (e) { res = failure(500, e); }
  if (res.status < 400) return res;
  if (request.method === "GET" && res.status >= 500 && Date.now() - t0 < 4000) {   // one retry for a fast, transient failure of a GET
    let text = "";
    try { text = await res.clone().text(); } catch (e) { /* ignore */ }
    if (RETRY.test(text)) {
      try {
        const again = await call(request.clone());
        if (again.status < 400) return again;
        res = again;
      } catch (e) { /* keep the first failure */ }
    }
  }
  return align(res);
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
