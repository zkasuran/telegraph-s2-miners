import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const tmpl = fs.readFileSync(new URL("./wrapper2.tmpl.mjs", import.meta.url), "utf8");
fs.mkdirSync("/tmp/wraptest2", { recursive: true });
const dir = fs.mkdtempSync("/tmp/wraptest2/w-");
let n = 0;
async function load(origSrc, routes) {
  const d = path.join(dir, "c" + (n++)); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, "orig.mjs"), origSrc);
  fs.writeFileSync(path.join(d, "main.mjs"), tmpl.replace(/__ORIG__/g, "./orig.mjs").replace("__ROUTES__", JSON.stringify(routes)));
  return import(path.join(d, "main.mjs"));
}
const R = (p, m = "GET") => new Request("https://x.workers.dev" + p, { method: m });
const MAP = { l: ["quantity", "verdict_label"], r: ["summary"], c: ["confidence"], n: ["quantity"] };
const ROUTES = [["GET", "^/ask/?$", MAP], ["GET", "^/t/[^/]+/?$", {}], ["POST", "^/post/?$", MAP]];
globalThis.__calls = 0;

const ORIG = `
export class Gate { constructor(){} }
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...h } });
export default {
  async fetch(req) {
    const u = new URL(req.url); globalThis.__calls++;
    if (u.pathname === "/ask") { const q = u.searchParams.get("q");
      if (q === "ok") return J({ answer: 42, status: "ok" }, 200, { "x-keep": "1" });
      if (q === "past") return J({ status: "error", code: "past_stay", message: "Historical availability is not supplied." }, 422);
      if (q === "unquoted") return J({ status: "unquoted", code: "UNSUPPORTED_ORIGIN", message: "This origin/lane is not priced. Metropolitan France origins are supported." });
      if (q === "needs") return J({ status: "needs_input", code: "TWO_TEAMS_REQUIRED", message: "Name exactly both teams using full names or recognized aliases." });
      if (q === "busy") return J({ status: "unavailable", code: "busy", message: "This instance is busy, so no source request was made." });
      if (q === "e503") return J({ error: "upstream_http_error", detail: "The rate source did not return a successful response." }, 503);
      if (q === "text") return new Response("plain failure", { status: 503 });
      if (q === "throw") throw new Error("boom");
      if (q === "real") return J({ status: "unverified", answer: "Likely human", confidence: 0.4 });
      if (q === "strcode") return J({ error: "unsupported_origin" }, 422);
      if (q === "okfalse") return J({ ok: false, message: "No unambiguous rule was established." });
      if (q === "plain200") return new Response("hello", { status: 200, headers: { "content-type": "text/plain" } });
      if (q === "nesterr") return J({ status: "error", error: { code: "past_stay", message: "Historical availability is not supplied." } }, 422);
      if (q === "nesterr502") return J({ status: "error", error: { code: "upstream_unavailable", message: "The upstream request failed; availability is unknown." } }, 502);
      if (q === "frnet") return J({ status: "error", confidence: 0, error: { code: "AMBIGUOUS_LOCATION", message: "IGN could not verify a French address or municipality. Locations outside the French network are not covered." }, summary: "Driving ETA is unavailable for this request; no duration was estimated." });
      if (q === "dcarchive") return J({ intent: "X", facility: "Empa", ok: false, verdict: "Insufficient information", verification_status: "unavailable", summary: "Insufficient information. This endpoint reports only explicitly identified published historical measurements." });
      if (q === "placeholder") return J({ verdict: "Needs changes", vulnerability_count: null, issues: [], status: "unavailable", error: { code: "invalid_input", message: "Pass one exact dependency as npm:name@version." }, summary: "Pass one exact dependency as npm:name@version.", confidence: 0 });
      if (q === "nested") return J({ status: "error", code: "x_unknown", result: { v: null }, message: "Not in the catalogue." });
      if (q === "flaky") { return globalThis.__calls % 2 ? J({ error: "upstream_unavailable", detail: "The source exceeded its response deadline." }, 503) : J({ answer: "second", status: "ok" }); }
    }
    if (u.pathname.startsWith("/t/")) return J({ error: "nf" }, 404);
    if (u.pathname === "/post") return J({ error: "bad", code: "invalid_params", message: "Supply exactly one hotel." }, 400);
    return new Response("not found", { status: 404 });
  },
  async scheduled() { return "ran"; }
};`;
const m = await load(ORIG, ROUTES);
const call = async (p, method = "GET") => { const r = await m.default.fetch(R(p, method), {}, {}); const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch (e) { /* text */ } return { r, b, t }; };

assert.equal(typeof m.Gate, "function", "named export kept");
assert.equal(typeof m.default.scheduled, "function", "scheduled kept");

let { r, b } = await call("/ask?q=ok");
assert.equal(r.status, 200); assert.deepEqual(b, { answer: 42, status: "ok" }); assert.equal(r.headers.get("x-keep"), "1"); assert.equal(r.headers.get("x-miner-abstained"), null);

({ r, b } = await call("/ask?q=past"));
assert.equal(r.status, 200, "4xx refusal is a 200 abstention"); assert.equal(b.status, "ok"); assert.equal(b.found, false); assert.equal(b.verified, false);
assert.equal(b.verdict, "Insufficient data"); assert.equal(b.answer, "Insufficient data"); assert.equal(b.reason_code, "past_stay");
assert.equal(b.reason, "Historical availability is not supplied."); assert.equal(b.summary, "Insufficient data. Historical availability is not supplied. No value is guessed.");
assert.equal(b.confidence, 0.8); assert.equal(b.http_status_original, 422); assert.equal(b.quantity, null, "numeric label stays null"); assert.equal(b.verdict_label, "Insufficient data");
assert.ok(!("error" in b) && !("code" in b) && !("message" in b), "refusal keys are replaced by reason_code and reason");
assert.equal(r.headers.get("x-original-status"), "422"); assert.equal(r.headers.get("x-miner-abstained"), "1");

({ r, b } = await call("/ask?q=unquoted"));
assert.equal(r.status, 200); assert.equal(b.status, "ok"); assert.equal(b.reason_code, "UNSUPPORTED_ORIGIN"); assert.equal(b.confidence, 0.8); assert.equal(b.http_status_original, undefined, "a soft 200 has no original status");
assert.match(b.summary, /^Insufficient data\. This origin\/lane is not priced/); assert.equal(r.headers.get("x-miner-abstained"), "1");

({ b } = await call("/ask?q=needs"));
assert.equal(b.status, "ok"); assert.equal(b.confidence, 0.6, "input shortfall is less certain than a coverage limit"); assert.equal(b.reason_code, "TWO_TEAMS_REQUIRED");

({ r, b } = await call("/ask?q=busy"));
assert.equal(r.status, 200); assert.equal(b.status, "unavailable", "a busy instance is an outage, not missing data"); assert.equal(b.code, "busy"); assert.equal(r.headers.get("x-miner-abstained"), null);

({ r, b } = await call("/ask?q=e503"));
assert.equal(r.status, 200); assert.equal(b.status, "unavailable"); assert.equal(b.http_status_original, 503); assert.equal(b.confidence, 0); assert.equal(b.verified, false);
({ r, b } = await call("/ask?q=text")); assert.equal(b.status, "unavailable"); assert.equal(b.error, "plain failure");
({ r, b } = await call("/ask?q=throw")); assert.equal(r.status, 200); assert.equal(b.status, "unavailable"); assert.match(b.detail, /boom/);

({ r, b } = await call("/ask?q=real"));
assert.equal(b.answer, "Likely human"); assert.equal(b.status, "unverified", "a real answer next to a refusal status is left alone"); assert.equal(r.headers.get("x-miner-abstained"), null);

({ b } = await call("/ask?q=strcode")); assert.equal(b.reason_code, "unsupported_origin"); assert.equal(b.status, "ok"); assert.equal(b.summary, "Insufficient data. The question is outside what this miner can read. No value is guessed.");
({ b } = await call("/ask?q=okfalse")); assert.equal(b.status, "ok"); assert.equal(b.reason, "No unambiguous rule was established.");
const pl = await call("/ask?q=plain200"); assert.equal(pl.r.status, 200); assert.equal(pl.t, "hello", "non JSON 2xx untouched");
({ b } = await call("/ask?q=nested")); assert.deepEqual(b.result, { v: null }, "nested structures are never replaced"); assert.equal(b.status, "ok");

({ r, b } = await call("/ask?q=nesterr"));
assert.equal(b.status, "ok"); assert.equal(b.reason_code, "past_stay"); assert.equal(b.reason, "Historical availability is not supplied."); assert.equal(b.confidence, 0.8); assert.ok(!("error" in b));
({ r, b } = await call("/ask?q=nesterr502")); assert.equal(b.status, "error", "a nested upstream failure is an outage and keeps its own status"); assert.equal(b.http_status_original, 502); assert.equal(r.headers.get("x-miner-abstained"), null);
({ r, b } = await call("/ask?q=frnet"));
assert.equal(b.status, "ok", "the words French network are not a network outage"); assert.equal(b.reason_code, "AMBIGUOUS_LOCATION"); assert.equal(r.headers.get("x-miner-abstained"), "1");
({ r, b } = await call("/ask?q=dcarchive")); assert.equal(b.status, "ok"); assert.equal(b.verdict, "Insufficient data"); assert.equal(b.reason_code, "refused"); assert.match(b.summary, /^Insufficient information\. This endpoint/);
({ r, b } = await call("/ask?q=placeholder")); assert.equal(b.status, "ok"); assert.equal(b.verdict, "Insufficient data", "a placeholder verdict next to an explicit error is replaced"); assert.equal(b.reason_code, "invalid_input");
globalThis.__calls = 0; ({ b } = await call("/ask?q=flaky")); assert.equal(b.answer, "second", "one retry of a fast transient failure");

({ r, b } = await call("/t/abc")); assert.equal(r.status, 200, "templated path"); assert.equal(b.status, "ok"); assert.equal(b.http_status_original, 404); assert.equal(b.verdict, "Insufficient data");
({ r, b } = await call("/post", "POST")); assert.equal(r.status, 200, "declared POST"); assert.equal(b.reason_code, "invalid_params"); assert.equal(b.status, "ok");
({ r } = await call("/post", "GET")); assert.equal(r.status, 400, "undeclared method untouched (the raw 400 passes through)");
({ r } = await call("/nope")); assert.equal(r.status, 404, "undeclared path untouched");
r = await m.default.fetch(R("/ask?q=past", "HEAD"), {}, {}); assert.equal(r.status, 422, "HEAD untouched");

const k = await load(`export default class { constructor(c,e){ this.e=e } async fetch(req){ return new Response(JSON.stringify({error:"x"}),{status:500}) } }`, ROUTES);
const inst = new k.default({}, {}); r = await inst.fetch(R("/ask")); b = await r.json(); assert.equal(r.status, 200); assert.equal(b.http_status_original, 500); assert.equal(b.status, "unavailable");
console.log("wrapper v2 tests passed:", n, "modules loaded");
