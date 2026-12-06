import * as hashprice from "../lib/hashprice.mjs";
import * as payment from "../lib/payment.mjs";
import * as macro from "../lib/macro.mjs";
import * as validator from "../lib/validator.mjs";
import * as cve from "../lib/cve.mjs";
import * as yieldMod from "../lib/yield.mjs";
import * as finance from "../lib/finance.mjs";
import * as research from "../lib/research.mjs";
import * as knowledge from "../lib/knowledge.mjs";
import * as code from "../lib/code.mjs";
import * as filing from "../lib/filing.mjs";
import * as audit from "../lib/audit.mjs";
import { abstain } from "../lib/util.mjs";
import { ROUTES33 } from "../lib/routes33.mjs";

export const config = { maxDuration: 40 };

const ROUTES = { hashprice, payment, macro, validator, cve, yield: yieldMod, finance, research, knowledge, code, filing, audit, ...ROUTES33 };
const INFO = {
  service: "telegraph-answers",
  routes: Object.keys(ROUTES).map((r) => `/${r}`),
  note: "GET /<route>?question=... or the named parameters. Every route answers HTTP 200 JSON with answer, summary and confidence.",
};

export default async function handler(req, res) {
  const url = new URL(req.url, "https://x.test");
  let route = (url.searchParams.get("route") || url.pathname).replace(/^\/?(api\/)?(index)?/, "").replace(/^\/+|\/+$/g, "");
  url.searchParams.delete("route");
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "x";
  let out;
  try {
    if (!route || route === "health") out = { ...INFO, ok: true };
    else if (!ROUTES[route]) out = abstain(`No route ${route}.`, "unknown_route");
    else {
      console.log(JSON.stringify({ route, q: url.search.slice(0, 400), ua: String(req.headers["user-agent"] || "").slice(0, 60) }));
      out = await ROUTES[route].handle(url, { ip });
    }
  } catch (e) {
    out = abstain("Internal error while reading the source.", "internal_error", { error: String(e?.message || e).slice(0, 160) });
  }
  if (out && typeof out === "object") {
    if (out.answer && !out.reason) out.reason = out.answer;
    if (!out.verdict) out.verdict = out.found === false ? "not_found" : "found";
  }
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(out));
}
