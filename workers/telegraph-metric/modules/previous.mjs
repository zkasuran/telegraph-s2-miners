// Thin route override on the exact downloaded DEPLOYED MetricWire script.
import legacy from "./legacy.mjs";
import { loanRequest } from "./loan.js";
import { historical, readSource, unavailable, INTENT, VERSION } from "./historical.mjs";
const json = body => new Response(JSON.stringify(body), { headers: {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
  "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS",
  "x-content-type-options": "nosniff" } });
let latest = null, latestPending = null;

function requestedHeight(url) {
  const path = url.pathname.replace(/\/+$/, "");
  const values = url.searchParams.getAll("block_height");
  if (values.length > 1) throw new Error("duplicate_block_height");
  const heights = [];
  if (values.length) {
    if (!/^(0|[1-9][0-9]{0,8})$/.test(values[0]) || Number(values[0]) > 1e8) throw new Error("invalid_block_height");
    heights.push(Number(values[0]));
  }
  const questions = [];
  if (path !== "/hashprice") questions.push(decodeURIComponent(path.slice(11)));
  for (const key of ["question", "query", "q"]) {
    const all = url.searchParams.getAll(key);
    if (all.length > 1) throw new Error("duplicate_question");
    questions.push(...all);
  }
  for (const question of questions) {
    if (question.length > 1024) throw new Error("question_too_long");
    if (/[{}]|%7b|%7d/i.test(question)) throw new Error("unfilled_template");
    if (/\b(ethereum|litecoin|dogecoin|bitcoin\s+cash|bch|ltc|testnet|signet)\b/i.test(question)) throw new Error("unsupported_network");
    let found = false;
    const regex = /\b(?:block\s*(?:(?:height|number|no\.?)\s*)?|height\s*)#?\s*(\d{1,3}(?:,\d{3})+|\d+)(?![\d,]|\.\d)/gi;
    for (const match of question.matchAll(regex)) {
      const n = Number(match[1].replaceAll(",", ""));
      if (!Number.isSafeInteger(n) || n > 1e8) throw new Error("invalid_block_height");
      heights.push(n); found = true;
    }
    if (!found && /\b(block|height|historical|yesterday|last\s+(?:week|month)|\d{4}-\d{2}-\d{2})\b/i.test(question)) throw new Error("explicit_block_height_required");
  }
  const distinct = [...new Set(heights)];
  if (distinct.length > 1) throw new Error("conflicting_block_heights");
  return distinct.length ? distinct[0] : null;
}

async function current(origin, ctx) {
  if (latest && Date.now() >= latest.at && Date.now() - latest.at < 10000) return { ...latest.value, current_cache: { hit: true, age_seconds: (Date.now() - latest.at) / 1000 } };
  if (latestPending) return latestPending;
  latestPending = (async () => {
    const tipUrl = "https://blockstream.info/api/blocks/tip/height";
    const text = await readSource(tipUrl, "text", Date.now() + 5000);
    if (!/^(0|[1-9][0-9]{0,8})$/.test(text)) throw new Error("invalid_tip_height");
    const value = await historical(Number(text), origin, ctx);
    if (value.status !== "ok") return value;
    value.query_mode = "latest_verified_block";
    value.tip_source = tipUrl;
    value.tip_checked_at = new Date().toISOString();
    value.summary = "Latest verified " + value.summary;
    value.usd_unavailable_reason = "No independently checked BTC/USD source with established redistribution permission is used; no USD value is estimated.";
    value.network_hashrate_ehs = value.hashrate_eh_s;
    value.network_hashrate_ths = value.hashrate_eh_s * 1e6;
    // Distinct names prevent a single block's expected revenue posing as measured daily revenue.
    value.expected_daily_network_revenue_btc = value.block_reward_sats * 144 / 1e8;
    value.daily_revenue_btc = null;
    value.daily_revenue_usd = null;
    latest = { at: Date.now(), value };
    return { ...value, current_cache: { hit: false, age_seconds: 0 } };
  })();
  try { return await latestPending; } finally { latestPending = null; }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/loan" || path.startsWith("/loan/")) return json(await loanRequest(request));
    if (path !== "/hashprice" && !path.startsWith("/hashprice/")) return legacy.fetch(request, env, ctx);
    if (request.method === "OPTIONS") return json({ status: "ready", intent: INTENT, version: VERSION });
    if (request.method !== "GET") return json(unavailable("method_not_allowed"));
    if (request.url.length > 4096 || [...url.searchParams].length > 16) return json(unavailable("invalid_params"));
    try {
      const height = requestedHeight(url);
      const value = height === null ? await current(url.origin, ctx) : await historical(height, url.origin, ctx);
      return json({ ...value, version: VERSION });
    } catch (e) {
      return json(unavailable(/^[a-z_0-9]{1,64}$/.test(e.message) ? e.message : "request_or_source_error"));
    }
  }
};
