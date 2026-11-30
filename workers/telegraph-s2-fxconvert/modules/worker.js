var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
var PROVIDERS = [
  { url: ECB_URL, type: "xml", timeout: 1400 },
  { url: "https://api.frankfurter.app/latest", type: "json", timeout: 1100 },
  { url: "https://api.frankfurter.dev/v1/latest?base=EUR", type: "json", timeout: 1100 }
];
var UA = "zkasuran-telegraph-s2-fxconvert/1.0 (attributed ECB currency conversion; cached public GETs)";
var CODES = "EUR USD JPY CZK DKK GBP HUF PLN RON SEK CHF ISK NOK TRY AUD BRL CAD CNY HKD IDR ILS INR KRW MXN MYR NZD PHP SGD THB ZAR".split(" ");
var TTL_MS = 3e5;
var MAX_AGE_MS = 7 * 864e5;
var CACHE_KEY = new Request("https://telegraph-s2-fxconvert.cache/eur-reference-v1");
var memory;
var inFlight;
var FxError = class extends Error {
  static {
    __name(this, "FxError");
  }
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
};
function fraction(value) {
  const match = String(value).match(/^(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/);
  if (!match) throw new Error("Invalid nonnegative decimal");
  const exponent = Number(match[3] || 0) - (match[2] || "").length;
  if (Math.abs(exponent) > 400) throw new Error("Decimal exponent outside supported range");
  const integer = BigInt(match[1] + (match[2] || ""));
  return exponent >= 0 ? [integer * 10n ** BigInt(exponent), 1n] : [integer, 10n ** BigInt(-exponent)];
}
__name(fraction, "fraction");
function rationalNumber(numerator, denominator) {
  if (numerator === 0n) return 0;
  if (denominator <= 0n) throw new Error("Invalid denominator");
  let exponent = numerator.toString().length - denominator.toString().length;
  if (exponent >= 0 ? numerator < denominator * 10n ** BigInt(exponent) : numerator * 10n ** BigInt(-exponent) < denominator) exponent--;
  const places = 16 - exponent;
  const n = places >= 0 ? numerator * 10n ** BigInt(places) : numerator;
  const d = places >= 0 ? denominator : denominator * 10n ** BigInt(-places);
  const rounded = (n * 2n + d) / (2n * d);
  return Number(`${rounded}e${-places}`);
}
__name(rationalNumber, "rationalNumber");
function convert(amount, base, quote) {
  const [a, ad] = fraction(amount);
  const [b, bd] = fraction(base);
  const [q, qd] = fraction(quote);
  return {
    converted_amount: rationalNumber(a * q * bd, ad * qd * b),
    rate: rationalNumber(q * bd, qd * b)
  };
}
__name(convert, "convert");
function parseECB(text) {
  const date = text.match(/<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>/)?.[1];
  const rates = { EUR: "1" };
  for (const match of text.matchAll(/<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"](\d+(?:\.\d+)?)['"]\s*\/>/g)) {
    if (Object.hasOwn(rates, match[1])) throw new Error("Duplicate rate in ECB feed");
    rates[match[1]] = match[2];
  }
  return validateTable({ date, rates });
}
__name(parseECB, "parseECB");
function validateTable(table) {
  const dateMS = Date.parse(`${table.date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(table.date || "") || !Number.isFinite(dateMS) || dateMS > Date.now() || Date.now() - dateMS > MAX_AGE_MS) {
    throw new Error("Undated, future, or stale reference rates");
  }
  if (!table.rates || Object.keys(table.rates).length < 10 || Number(table.rates.EUR) !== 1) throw new Error("Invalid EUR reference table");
  for (const [code, value] of Object.entries(table.rates)) {
    if (!/^[A-Z]{3}$/.test(code) || !(Number(value) > 0) || !Number.isFinite(Number(value))) throw new Error("Invalid reference observation");
    fraction(value);
  }
  return table;
}
__name(validateTable, "validateTable");
async function fetchTable(provider) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), provider.timeout);
  try {
    const response = await fetch(provider.url, {
      signal: controller.signal,
      redirect: "manual",
      headers: { "User-Agent": UA, Accept: provider.type === "xml" ? "application/xml" : "application/json" }
    });
    if (!response.ok) throw new Error(`Upstream HTTP ${response.status}`);
    if (Number(response.headers.get("Content-Length")) > 65536) throw new Error("Upstream response too large");
    const text = await response.text();
    if (text.length > 65536) throw new Error("Upstream response too large");
    let table;
    if (provider.type === "xml") table = parseECB(text);
    else {
      const data = JSON.parse(text);
      if (data.base !== "EUR" || Number(data.amount) !== 1) throw new Error("Mirror base/amount mismatch");
      table = validateTable({ date: data.date, rates: { ...data.rates, EUR: "1" } });
    }
    return { ...table, source: provider.url, fetched_at: (/* @__PURE__ */ new Date()).toISOString(), expires: Date.now() + TTL_MS };
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchTable, "fetchTable");
async function loadTable(ctx) {
  if (memory?.expires > Date.now()) {
    validateTable(memory);
    return memory;
  }
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const edge = globalThis.caches?.default;
    if (edge) {
      try {
        const cached = await edge.match(CACHE_KEY);
        if (cached) {
          const table = await cached.json();
          validateTable(table);
          if (table.expires > Date.now()) {
            memory = table;
            return table;
          }
        }
      } catch {
      }
    }
    const failures = [];
    for (const provider of PROVIDERS) {
      try {
        const table = await fetchTable(provider);
        memory = table;
        if (edge && ctx?.waitUntil) ctx.waitUntil(edge.put(CACHE_KEY, Response.json(table, { headers: { "Cache-Control": "public, max-age=300" } })).catch(() => {
        }));
        return table;
      } catch (error) {
        failures.push({ source: provider.url, reason: String(error.message).slice(0, 180) });
      }
    }
    throw new FxError(503, "upstream_unavailable", "ECB reference feed and its mirrors did not provide a fresh valid table.", failures);
  })();
  try {
    return await inFlight;
  } finally {
    inFlight = void 0;
  }
}
__name(loadTable, "loadTable");
var headers = {
  "Access-Control-Allow-Origin": "*",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
function json(body, status = 200) {
  return Response.json(body, { status, headers });
}
__name(json, "json");
function capabilities() {
  return json({
    status: "ready",
    intent: "CURRENCY_EXCHANGE_CONVERT",
    required_params: ["from_currency", "to_currency", "amount"],
    supported_currencies: CODES,
    summary: "Supply two supported currency codes and an amount for an attributed ECB reference-rate conversion.",
    source: ECB_URL,
    data_notice: "ECB data is available free of charge at the source URL; conversions are derived calculations."
  });
}
__name(capabilities, "capabilities");
var worker_default = {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: { code: "method_not_allowed", message: "Use GET." } }, 405);
    try {
      const url = new URL(request.url);
      if (url.pathname === "/" || url.pathname === "/health") return capabilities();
      if (url.pathname !== "/convert") throw new FxError(404, "not_found", "Use /convert.");
      const params = ["from_currency", "to_currency", "amount"];
      if (params.every((p) => !url.searchParams.has(p)) || params.every((p) => url.searchParams.get(p) === `{${p}}`)) return capabilities();
      if (params.some((p) => url.searchParams.getAll(p).length !== 1)) throw new FxError(400, "invalid_params", "Provide each of from_currency, to_currency and amount exactly once.");
      const from = url.searchParams.get("from_currency").trim().toUpperCase();
      const to = url.searchParams.get("to_currency").trim().toUpperCase();
      if (!CODES.includes(from) || !CODES.includes(to)) throw new FxError(422, "unsupported_currency", "Currency is outside this miner's ECB reference-rate coverage; see /health.");
      const rawAmount = url.searchParams.get("amount").trim();
      const amount = Number(rawAmount);
      if (rawAmount.length > 64 || !/^\d+(?:\.\d*)?(?:[eE][+-]?\d+)?$/.test(rawAmount) || !Number.isFinite(amount) || amount < 0 || amount > 1e15) {
        throw new FxError(400, "invalid_amount", "amount must be a finite nonnegative decimal number no larger than 1000000000000000.");
      }
      const table = await loadTable(ctx);
      if (!Object.hasOwn(table.rates, from) || !Object.hasOwn(table.rates, to)) throw new FxError(422, "unpublished_currency", "The latest ECB reference table does not publish the requested currency.");
      const result = convert(String(amount), table.rates[from], table.rates[to]);
      if (!Number.isFinite(result.converted_amount)) throw new FxError(422, "conversion_overflow", "The converted amount cannot be represented as a finite JSON number.");
      return json({
        converted_amount: result.converted_amount,
        from_currency: from,
        to_currency: to,
        amount,
        rate: result.rate,
        unit: to,
        kind: "daily_reference_rate",
        as_of: table.date,
        fetched_at: table.fetched_at,
        source: table.source,
        source_name: "European Central Bank euro foreign exchange reference rates",
        original_source: ECB_URL,
        source_observations: { base: "EUR", from_rate: table.rates[from], to_rate: table.rates[to] },
        derivation: "amount \xD7 (EUR-to-target reference rate / EUR-to-source reference rate); rounded once to JSON-number precision, not currency minor units",
        summary: `${amount} ${from} converts to ${result.converted_amount} ${to} using ECB reference rates dated ${table.date}, before fees or spreads.`,
        data_notice: "ECB data is available free of charge at the original_source URL; this conversion is a derived calculation."
      });
    } catch (error) {
      return json({ error: { code: error.code || "internal_error", message: error instanceof FxError ? error.message : "Conversion could not be completed.", ...error.details ? { sources: error.details } : {} } }, error.status || 500);
    }
  }
};
export {
  ECB_URL,
  convert,
  worker_default as default,
  fraction,
  parseECB,
  rationalNumber
};
//# sourceMappingURL=worker.js.map
