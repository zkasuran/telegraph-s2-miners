var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var INTENT = "GRID_POWER_PRICE_GENERAL";
var HUBS = Object.freeze({ NP15: "TH_NP15_GEN-APND", SP15: "TH_SP15_GEN-APND", ZP26: "TH_ZP26_GEN-APND" });
var ALIASES = Object.freeze({
  ...HUBS,
  TH_NP15_GEN: HUBS.NP15,
  TH_SP15_GEN: HUBS.SP15,
  TH_ZP26_GEN: HUBS.ZP26,
  DLAP_PGAE: "DLAP_PGAE-APND",
  DLAP_SCE: "DLAP_SCE-APND",
  DLAP_SDGE: "DLAP_SDGE-APND",
  TH_PACE_GEN: "TH_PACE_GEN-APND"
});
var memory = /* @__PURE__ */ new Map();
var inflight = /* @__PURE__ */ new Map();
var failures = /* @__PURE__ */ new Map();
var cooldowns = /* @__PURE__ */ new Map();
var outages = /* @__PURE__ */ new Map();
var MAX_BYTES = 1e5;
var CACHE_VERSION = 4;
var ANSWER_BUDGET_MS = 4e3;
var OUTAGE_BACKOFF_MS = 5e3;
var PriceError = class extends Error {
  static {
    __name(this, "PriceError");
  }
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
function normalizeNode(value) {
  if (typeof value !== "string" || value.length > 100) throw new PriceError(400, "invalid_node", "Supply a CAISO pricing node or hub.");
  const node = value.trim().toUpperCase().replace(/^CAISO[\s:/-]+/, "").replace(/\s+(?:TRADING HUB|HUB)$/, "");
  if (ALIASES[node]) return ALIASES[node];
  if (/^[A-Z0-9][A-Z0-9_.-]{1,99}$/.test(node) && (node.endsWith("-APND") || node.includes("_"))) return node;
  throw new PriceError(422, "unsupported_node_or_zone", "Use a listed alias or the exact CAISO operator pricing-node identifier.");
}
__name(normalizeNode, "normalizeNode");
function normalizeInterval(value) {
  if (typeof value !== "string" || value.length > 64 || !/^\d{4}-\d{2}-\d{2}[Tt](?:[01]\d|2[0-3]):[0-5]\d:00(?:\.0{1,9})?(?:[Zz]|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) {
    throw new PriceError(400, "invalid_interval", "Use an RFC3339 timestamp with a known UTC offset resolving to an exact UTC settlement hour.");
  }
  value = value.toUpperCase();
  const ms = Date.parse(value), date = /* @__PURE__ */ new Date(value.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(ms) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value.slice(0, 10) || ms % 36e5 || value.endsWith("-00:00")) {
    throw new PriceError(400, "invalid_interval", "Supply a real date, known UTC offset and exact UTC hour.");
  }
  if (ms > Date.now() + 48 * 36e5) throw new PriceError(422, "interval_not_published", "Day-ahead prices are not published this far into the future.");
  return new Date(ms).toISOString().replace(".000Z", "Z");
}
__name(normalizeInterval, "normalizeInterval");
function sourceURL(publisher, node, interval) {
  const day = interval.slice(0, 10);
  if (publisher === "kardashev") {
    const url2 = new URL("https://data.kardashevlabs.org/lmp");
    url2.search = new URLSearchParams({ iso: "CAISO", node_id: node, market: "DA", start: day, end: day, limit: "96" }).toString();
    return url2.toString();
  }
  const end = new Date(Date.parse(day + "T00:00:00Z") + 864e5).toISOString().replace(".000Z", "Z");
  const url = new URL("https://api.dryos.ai/v1/datasets/caiso-dam-lmp/query");
  url.search = new URLSearchParams({ node, start: day + "T00:00:00Z", end, limit: "24" }).toString();
  return url.toString();
}
__name(sourceURL, "sourceURL");
function validateRows(body, publisher, node, day) {
  const dry = publisher === "dryos", rows = dry ? body?.rows : body;
  if (!Array.isArray(rows) || rows.length > (dry ? 24 : 96) || dry && (body.dataset !== "caiso-dam-lmp" || body.count !== rows.length)) {
    throw new PriceError(502, "invalid_upstream", "Price source returned an invalid bounded daily series.");
  }
  const byTime = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const ts = dry ? row?.interval_start_utc : row?.ts, price = dry ? row?.lmp_total : row?.lmp;
    const validTime = typeof ts === "string" && /^\d{4}-\d{2}-\d{2}[Tt](?:[01]\d|2[0-3]):00:00(?:\.0{1,9})?(?:[Zz]|\+00:00)$/.test(ts);
    const ms = validTime ? Date.parse(ts.toUpperCase()) : NaN;
    if (row?.iso !== "CAISO" || (dry ? row.node : row.node_id) !== node || (dry ? row.market !== "DAM" : row.market !== "DA") || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== ts.slice(0, 10) || ts.slice(0, 10) !== day || typeof price !== "number" || !Number.isFinite(price) || price < -2e3 || price > 2e4) {
      throw new PriceError(502, "invalid_upstream", "Source row does not identify a valid exact CAISO DAM interval and price.");
    }
    if (dry) {
      const components = ["lmp_energy", "lmp_congestion", "lmp_loss", "lmp_ghg"].map((k) => row[k]);
      if (components.some((x) => typeof x !== "number" || !Number.isFinite(x)) || Math.abs(price - components.reduce((a, b) => a + b, 0)) > 5e-5) {
        throw new PriceError(502, "inconsistent_upstream", "The published total does not reconcile with the four CAISO price components.");
      }
    }
    if (byTime.has(ms) && byTime.get(ms).price !== price) throw new PriceError(502, "conflicting_upstream", "Source published conflicting prices for one interval.");
    byTime.set(ms, { interval: new Date(ms).toISOString().replace(".000Z", "Z"), price, collected_at: dry ? row.collected_at_utc : null });
  }
  return [...byTime.values()].sort((a, b) => a.interval.localeCompare(b.interval));
}
__name(validateRows, "validateRows");
function cacheTTL(publisher, rows, day, now = Date.now()) {
  if (rows.length < 24) return 60;
  return 300;
}
__name(cacheTTL, "cacheTTL");
function publisherOrder(node, interval, now = Date.now()) {
  if (!Object.values(HUBS).includes(node)) return ["dryos"];
  return Date.parse(interval) < now - 7 * 864e5 ? ["dryos", "kardashev"] : ["kardashev", "dryos"];
}
__name(publisherOrder, "publisherOrder");
function retryDelay(value, now = Date.now()) {
  if (!value) return 36e5;
  const ms = /^\d+$/.test(value) ? Number(value) * 1e3 : Date.parse(value) - now;
  return Number.isFinite(ms) && ms >= 0 ? Math.max(6e4, ms) : 36e5;
}
__name(retryDelay, "retryDelay");
function remember(map, key, value) {
  if (!map.has(key) && map.size >= 64) map.delete(map.keys().next().value);
  map.set(key, value);
}
__name(remember, "remember");
function bounded(promise, milliseconds, cancel = () => {
}, code = "upstream_unavailable") {
  let timer;
  return Promise.race([promise, new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      cancel();
      reject(new PriceError(503, code, code === "answer_deadline" ? "The answer-wide source-check deadline was reached." : "The source exceeded its response deadline."));
    }, milliseconds);
  })]).finally(() => clearTimeout(timer));
}
__name(bounded, "bounded");
async function readBody(response, signal) {
  if (Number(response.headers.get("Content-Length")) > MAX_BYTES) {
    response.body?.cancel().catch(() => {
    });
    throw new PriceError(502, "invalid_upstream", "Source response exceeds the byte limit.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader(), decoder = new TextDecoder();
  const cancel = /* @__PURE__ */ __name(() => reader.cancel().catch(() => {
  }), "cancel");
  signal?.addEventListener("abort", cancel, { once: true });
  let bytes = 0, text = "";
  try {
    if (signal?.aborted) throw new PriceError(503, "upstream_unavailable", "The source request timed out.");
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new PriceError(502, "invalid_upstream", "Source response exceeds the byte limit.");
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal?.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
__name(readBody, "readBody");
function quotaKey(publisher) {
  return new Request("https://telegraph-s2-caisodam.margyn.workers.dev/_cache/v4/quota?" + new URLSearchParams({ publisher }));
}
__name(quotaKey, "quotaKey");
async function publisherCooling(cache, publisher) {
  if (cooldowns.get(publisher) > Date.now()) return true;
  if (!cache) return false;
  try {
    const hit = await bounded(cache.match(quotaKey(publisher)), 100);
    if (!hit) return false;
    const control = new AbortController();
    const marker = JSON.parse(await bounded(readBody(hit, control.signal), 150, () => control.abort()));
    if (marker.version === CACHE_VERSION && marker.publisher === publisher && Number.isFinite(marker.until) && Number.isFinite(marker.recorded_ms) && marker.recorded_ms <= Date.now() && marker.until > Date.now()) {
      cooldowns.set(publisher, marker.until);
      return true;
    }
  } catch {
  }
  return false;
}
__name(publisherCooling, "publisherCooling");
function recordQuota(cache, publisher, delay, ctx) {
  const recorded_ms = Date.now(), until = recorded_ms + delay;
  cooldowns.set(publisher, until);
  if (cache && ctx?.waitUntil) {
    const marker = { version: CACHE_VERSION, publisher, recorded_ms, until };
    const write = Promise.resolve().then(() => cache.put(quotaKey(publisher), new Response(JSON.stringify(marker), { headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${Math.min(86400, Math.ceil(delay / 1e3))}`
    } }))).catch(() => {
    });
    ctx.waitUntil(bounded(write, 5e3).catch(() => {
    }));
  }
}
__name(recordQuota, "recordQuota");
function outageKey(publisher) {
  return new Request("https://telegraph-s2-caisodam.margyn.workers.dev/_cache/v4/outage?" + new URLSearchParams({ publisher }));
}
__name(outageKey, "outageKey");
async function publisherOutage(cache, publisher) {
  if (outages.get(publisher) > Date.now()) return true;
  if (!cache) return false;
  try {
    const hit = await bounded(cache.match(outageKey(publisher)), 100);
    if (!hit) return false;
    const control = new AbortController();
    const marker = JSON.parse(await bounded(readBody(hit, control.signal), 150, () => control.abort()));
    const now = Date.now();
    if (marker.version === CACHE_VERSION && marker.publisher === publisher && Number.isFinite(marker.recorded_ms) && Number.isFinite(marker.until) && marker.recorded_ms <= now && marker.until > now && marker.until - marker.recorded_ms === OUTAGE_BACKOFF_MS) {
      outages.set(publisher, marker.until);
      return true;
    }
  } catch {
  }
  return false;
}
__name(publisherOutage, "publisherOutage");
function recordOutage(cache, publisher, ctx) {
  const recorded_ms = Date.now(), until = recorded_ms + OUTAGE_BACKOFF_MS;
  outages.set(publisher, until);
  if (cache && ctx?.waitUntil) {
    const marker = { version: CACHE_VERSION, publisher, recorded_ms, until };
    const write = Promise.resolve().then(() => cache.put(outageKey(publisher), new Response(JSON.stringify(marker), { headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=5"
    } }))).catch(() => {
    });
    ctx.waitUntil(bounded(write, 5e3).catch(() => {
    }));
  }
}
__name(recordOutage, "recordOutage");
async function retrieve(publisher, node, interval, ctx, deadline, retryShared = true) {
  const url = sourceURL(publisher, node, interval), day = interval.slice(0, 10), now = Date.now(), cached = memory.get(url);
  if (cached && now >= cached.fetched_ms && now < cached.expires_ms) return { ...cached, cache: "memory" };
  if (inflight.has(url)) {
    const shared = inflight.get(url);
    try {
      return await shared;
    } catch (error) {
      if (!retryShared || error.code !== "answer_deadline" || deadline - Date.now() < 100) throw error;
      if (inflight.get(url) === shared) inflight.delete(url);
      return retrieve(publisher, node, interval, ctx, deadline, false);
    }
  }
  if (failures.get(url)?.until > now) throw failures.get(url).error;
  if (inflight.size >= 16) throw new PriceError(503, "busy", "Retry shortly; upstream concurrency is bounded.");
  const cache = globalThis.caches?.default;
  const key = new Request("https://telegraph-s2-caisodam.margyn.workers.dev/_cache/v4?" + new URLSearchParams({ url }));
  const task = (async () => {
    if (cache) {
      try {
        const hit = await bounded(cache.match(key), 100);
        if (hit) {
          const control = new AbortController();
          const data2 = JSON.parse(await bounded(readBody(hit, control.signal), 150, () => control.abort()));
          if (data2.version === CACHE_VERSION && data2.publisher === publisher && data2.node === node && data2.day === day && Number.isFinite(data2.fetched_ms) && Number.isFinite(data2.expires_ms) && Date.now() >= data2.fetched_ms && Date.now() < data2.expires_ms) {
            data2.rows = validateRows(data2.body, publisher, node, day);
            if (data2.expires_ms - data2.fetched_ms > 0 && data2.expires_ms - data2.fetched_ms <= cacheTTL(publisher, data2.rows, day, data2.fetched_ms) * 1e3) {
              remember(memory, url, data2);
              return { ...data2, cache: "edge" };
            }
          }
        }
      } catch {
      }
    }
    if (await publisherCooling(cache, publisher)) throw new PriceError(503, "upstream_quota", "Publisher quota backoff is active; retry after its cooldown.");
    if (await publisherOutage(cache, publisher)) throw new PriceError(503, "upstream_backoff", "Publisher transport/5xx backoff is active for at most five seconds; cached observations and the other collector remain available.");
    const available = deadline - Date.now();
    if (available <= 0) throw new PriceError(503, "answer_deadline", "No time remains for another source request.");
    const fetchBudget = Math.min(3e3, available);
    const controller = new AbortController();
    const load = (async () => {
      const response = await fetch(url, { signal: controller.signal, headers: {
        "User-Agent": "TelegraphS2-GridPrice/9.0 (zkasuran; cached CAISO public observations)",
        "Accept": "application/json"
      } });
      if (!response.ok) {
        response.body?.cancel().catch(() => {
        });
        if (response.status === 429) recordQuota(cache, publisher, retryDelay(response.headers.get("Retry-After")), ctx);
        const error = new PriceError(503, response.status === 429 ? "upstream_quota" : "upstream_unavailable", `Price publisher returned HTTP ${response.status}.`);
        error.outage = response.status >= 500 && response.status <= 599;
        throw error;
      }
      let body;
      try {
        body = JSON.parse(await readBody(response, controller.signal));
      } catch (error) {
        if (error instanceof PriceError) throw error;
        throw new PriceError(502, "invalid_upstream", "Price publisher returned non-JSON data.");
      }
      const rows = validateRows(body, publisher, node, day), fetched_ms = Date.now();
      return { version: CACHE_VERSION, publisher, node, day, body, rows, fetched_ms, expires_ms: fetched_ms + cacheTTL(publisher, rows, day, fetched_ms) * 1e3 };
    })();
    let data;
    try {
      data = await bounded(load, fetchBudget, () => controller.abort(), fetchBudget < 3e3 ? "answer_deadline" : "upstream_unavailable");
    } catch (error) {
      if (!(error instanceof PriceError) || error.code === "upstream_unavailable" && error.outage !== false) recordOutage(cache, publisher, ctx);
      if (error instanceof PriceError) throw error;
      throw new PriceError(503, "upstream_unavailable", "The price publisher could not complete a bounded request.");
    }
    remember(memory, url, data);
    failures.delete(url);
    if (cache && ctx?.waitUntil) ctx.waitUntil(bounded(Promise.resolve().then(() => cache.put(key, new Response(JSON.stringify(data), { headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${(data.expires_ms - data.fetched_ms) / 1e3}`
    } }))), 5e3).catch(() => {
    }));
    return { ...data, cache: "upstream" };
  })();
  inflight.set(url, task);
  try {
    return await task;
  } catch (error) {
    if (!["answer_deadline", "upstream_backoff"].includes(error.code)) remember(failures, url, { error, until: Date.now() + 3e4 });
    throw error;
  } finally {
    if (inflight.get(url) === task) inflight.delete(url);
  }
}
__name(retrieve, "retrieve");
function corroborate(observations, attempts) {
  if (observations.length === 2 && observations[0].row.price.toFixed(6) !== observations[1].row.price.toFixed(6)) {
    throw new PriceError(502, "publisher_disagreement", "Independent collectors disagree on the exact requested CAISO DAM node/hour; no price is returned.");
  }
  return {
    status: observations.length === 2 ? "corroborated" : "single_source",
    precision_decimals: 6,
    checked_at: (/* @__PURE__ */ new Date()).toISOString(),
    attempts,
    observations: observations.map((data) => ({
      publisher: data.publisher,
      source: data.url,
      lmp_usd_per_mwh: Number(data.row.price.toFixed(6)),
      as_of: new Date(data.fetched_ms).toISOString(),
      cache: data.cache
    }))
  };
}
__name(corroborate, "corroborate");
async function priceFor(node, interval, ctx) {
  const errors = [], observations = [], attempts = [], deadline = Date.now() + ANSWER_BUDGET_MS;
  for (const publisher of publisherOrder(node, interval)) {
    try {
      const available = deadline - Date.now();
      if (available <= 0) throw new PriceError(503, "answer_deadline", "No time remains for another source check.");
      const data = await bounded(retrieve(publisher, node, interval, ctx, deadline), available, () => {
      }, "answer_deadline");
      const row = data.rows.find((r) => r.interval === interval);
      attempts.push({ publisher, status: row ? "observed" : "missing" });
      if (row) observations.push({ ...data, row, url: sourceURL(publisher, node, interval) });
    } catch (error) {
      errors.push(error);
      attempts.push({ publisher, status: "unavailable", code: error.code || "upstream_unavailable" });
    }
  }
  if (observations.length) return { ...observations[0], verification: corroborate(observations, attempts) };
  if (errors.length) throw errors[0];
  throw new PriceError(404, "price_not_available", "Neither public publisher has the exact requested CAISO DAM node/interval; no substitute price is returned.");
}
__name(priceFor, "priceFor");
var index_default = {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: { code: "method_not_allowed", message: "Use GET." } }, 405);
    const url = new URL(request.url);
    if (["/", "/health"].includes(url.pathname)) return json({
      status: "ok",
      name: "telegraph-s2-caisodam",
      version: "9.0.0",
      intents: [INTENT],
      market: "DAM",
      currency: "USD",
      hubs: HUBS,
      aliases: ALIASES,
      publishers: ["Kardashev Labs", "Dryos"],
      verification: "Compare both collectors for supported hubs within one answer-wide deadline; reject conflicts, disclose single-source coverage.",
      answer_budget_ms: ANSWER_BUDGET_MS,
      upstream_budget_ms: 3e3,
      publisher_outage_backoff_ms: OUTAGE_BACKOFF_MS,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (url.pathname !== "/price") return json({ error: { code: "not_found", message: "Use /price." } }, 404);
    const nodeInput = url.searchParams.get("node_or_zone"), intervalInput = url.searchParams.get("interval_start");
    const unique = url.searchParams.getAll("node_or_zone").length === 1 && url.searchParams.getAll("interval_start").length === 1;
    if (url.search === "" || unique && url.searchParams.size === 2 && nodeInput === "{node_or_zone}" && intervalInput === "{interval_start}") {
      return json({
        status: "ready",
        intents: [INTENT],
        required_params: ["node_or_zone", "interval_start"],
        lmp_usd_per_mwh: null,
        summary: "Supply an exact CAISO node and hourly settlement start for a published USD/MWh day-ahead price.",
        source: "https://www.dryos.ai/data/caiso/dam-lmp",
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    try {
      if (!unique || request.url.length > 2048 || url.searchParams.size !== 2) throw new PriceError(400, "invalid_params", "Supply both required parameters exactly once, with no other fields.");
      const node = normalizeNode(nodeInput), interval = normalizeInterval(intervalInput), data = await priceFor(node, interval, ctx);
      const price = Number(data.row.price.toFixed(6)), publisher = data.publisher === "dryos" ? "Dryos" : "Kardashev Labs";
      return json({
        lmp_usd_per_mwh: price,
        node_or_zone: node,
        market: "DAM",
        interval_start: interval,
        currency: "USD",
        intents: [INTENT],
        summary: `California ISO day-ahead LMP at ${node} for ${interval} is ${price.toFixed(6)} USD per MWh, published by ${publisher}.`,
        source: data.url,
        source_operator: "California Independent System Operator",
        source_publisher: publisher,
        as_of: new Date(data.fetched_ms).toISOString(),
        as_of_kind: "upstream_retrieval_time",
        collected_at: data.row.collected_at,
        interval_end: new Date(Date.parse(interval) + 36e5).toISOString().replace(".000Z", "Z"),
        cache: data.cache,
        verification: data.verification
      });
    } catch (error) {
      const status = error instanceof PriceError ? error.status : 500;
      return json({ lmp_usd_per_mwh: null, intents: [INTENT], error: {
        code: error.code || "internal_error",
        message: status === 500 ? "Unable to process this request." : error.message
      } }, status);
    }
  }
};
export {
  cacheTTL,
  corroborate,
  index_default as default,
  normalizeInterval,
  normalizeNode,
  publisherOrder,
  retryDelay,
  sourceURL,
  validateRows
};
//# sourceMappingURL=index.js.map
