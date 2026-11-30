var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var INTENT = "COMMERCE_PURCHASE_VERIFY_GENERAL";
var SOURCE = "https://data.cincinnati-oh.gov/resource/qrj9-83t8.json";
var DATASET = "https://data.cincinnati-oh.gov/Efficient-Service-Delivery/City-of-Cincinnati-Vendor-Payments/qrj9-83t8";
var UA = "Telegraph-S2-CincyPay/1.0 (zkasuran; public purchase payment verification)";
var TTL_MS = 6e5;
var MAX_LINES = 500;
var MAX_BODY_BYTES = 1e6;
var REF_PATTERN = /^[A-Z][A-Z0-9]{5,63}$/;
var PURCHASE_CATEGORIES = /* @__PURE__ */ new Set([
  "7311",
  "7316",
  "7329",
  "7332",
  "7333",
  "7335",
  "7337",
  "7341",
  "7342",
  "7343",
  "7354",
  "7359",
  "7361",
  "7362",
  "7369",
  "7371",
  "7372",
  "7373",
  "7374",
  "7379",
  "7383",
  "7385",
  "7391",
  "7392",
  "7398",
  "7399",
  "7418",
  "7288"
]);
function normalizeMerchant(value) {
  return value.trim().replace(/\s+/gu, " ").toUpperCase();
}
__name(normalizeMerchant, "normalizeMerchant");
function micros(value) {
  if (typeof value !== "string" || !/^-?\d{1,13}(?:\.\d{1,6})?$/.test(value)) return null;
  const negative = value.startsWith("-");
  const [whole, fraction = ""] = value.replace(/^-/, "").split(".");
  const result = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, "0"));
  return negative ? -result : result;
}
__name(micros, "micros");
function moneyText(value) {
  const fraction = (value % 1000000n).toString().padStart(6, "0");
  const trimmed = fraction.replace(/0+$/, "");
  return `${value / 1000000n}.${trimmed.padEnd(2, "0")}`;
}
__name(moneyText, "moneyText");
function unknown(base, status, summary, extra = {}) {
  return { ...base, status, summary, ...extra };
}
__name(unknown, "unknown");
function validDate(date, observedAt) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?$/.test(date)) return false;
  const day = date.slice(0, 10);
  const timestamp = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === day && day <= observedAt.slice(0, 10);
}
__name(validDate, "validDate");
function interpret(rows, orderId, merchant, envelope) {
  const base = {
    order_id: orderId,
    merchant,
    reference_type: "cincinnati_payment_transaction",
    verification_scope: "recorded_purchase_payment",
    source: envelope.source_url,
    source_dataset: DATASET,
    as_of: envelope.fetched_at,
    as_of_basis: "upstream_observation_time",
    source_fetched_at: envelope.fetched_at,
    source_http_last_modified: envelope.last_modified,
    source_attempts: envelope.attempts ?? 1
  };
  if (!Array.isArray(rows)) throw new Error("Invalid source response shape");
  if (rows.length === 0) return unknown(base, "not_found_in_public_ledger", "This payment reference was not found in Cincinnati's public ledger; purchase existence elsewhere is unknown.");
  if (rows.length > MAX_LINES) return unknown(base, "too_many_lines", "The payment reference exceeds the complete-lookup limit, so no total or confirmation is asserted.");
  const vendors = /* @__PURE__ */ new Set();
  const dates = /* @__PURE__ */ new Set();
  const checks = /* @__PURE__ */ new Set();
  const lineNumbers = /* @__PURE__ */ new Set();
  let total = 0n;
  for (const row of rows) {
    if (row.trans_id !== orderId || typeof row.vendor_name !== "string" || !row.vendor_name.trim() || !/^[1-9]\d{0,8}$/.test(row.trans_line_no ?? "") || lineNumbers.has(row.trans_line_no) || typeof row.check_no !== "string" || !/^\d{1,32}$/.test(row.check_no) || /^0+$/.test(row.check_no) || !validDate(row.record_date, envelope.fetched_at)) {
      return unknown(base, "inconsistent_payment_record", "The ledger contains missing, duplicate or inconsistent payment identifiers or dates, so the reference cannot be confirmed.");
    }
    vendors.add(normalizeMerchant(row.vendor_name));
    dates.add(row.record_date.slice(0, 10));
    checks.add(row.check_no);
    lineNumbers.add(row.trans_line_no);
    const value = micros(row.amount);
    if (value === null || value <= 0n) return unknown(base, "nonpositive_or_invalid_payment", "The reference includes a zero, negative or invalid payment line, so a completed purchase payment is not confirmed.");
    total += value;
  }
  if (vendors.size !== 1 || dates.size !== 1 || checks.size !== 1) {
    return unknown(base, "ambiguous_payment_reference", "The reference has multiple vendor, check or recording-date identities, so it cannot safely identify one purchase payment.");
  }
  if (total > 1000000000000n * 1000000n) {
    return unknown(base, "amount_out_of_range", "The recorded payment exceeds the intent's amount range, so no total or confirmation is returned.");
  }
  const identity = { matched_merchant: rows[0].vendor_name, record_date: [...dates][0], check_no: [...checks][0], line_count: rows.length };
  if (!vendors.has(normalizeMerchant(merchant))) {
    return {
      ...base,
      ...identity,
      verified: false,
      status: "merchant_mismatch",
      summary: `No: Cincinnati payment reference ${orderId} names ${rows[0].vendor_name}, which does not exactly match the stated merchant.`
    };
  }
  if (rows.some((row) => !PURCHASE_CATEGORIES.has(row.exp_acct_cat))) {
    return unknown(base, "purchase_category_not_confirmed", "The recorded payment includes a category outside the documented purchase allowlist, so it is not asserted to be a purchase.", identity);
  }
  const lineItems = rows.map((row) => ({
    line_no: row.trans_line_no,
    amount: Number(micros(row.amount)) / 1e6,
    expense_category: row.exp_acct_cat,
    description: row.exp_acct_cat_desc ?? null,
    department: row.dept_desc ?? null
  })).sort((a, b) => Number(a.line_no) - Number(b.line_no));
  return {
    ...base,
    ...identity,
    verified: true,
    status: "purchase_payment_recorded",
    amount: Number(moneyText(total)),
    currency: "USD",
    amount_basis: "sum_of_all_recorded_payment_lines_for_reference; not_an_invoice_or_private_order_total",
    line_items: lineItems,
    summary: `Yes: Cincinnati records ${rows.length} purchase-payment line${rows.length === 1 ? "" : "s"} totalling USD ${moneyText(total)} to ${rows[0].vendor_name} under reference ${orderId} on ${identity.record_date}; bank clearance and private-order details are not published.`
  };
}
__name(interpret, "interpret");
function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
function createMiner({ fetchImpl = /* @__PURE__ */ __name((...args) => globalThis.fetch(...args), "fetchImpl"), now = /* @__PURE__ */ __name(() => Date.now(), "now"), cache = /* @__PURE__ */ __name(() => globalThis.caches?.default, "cache") } = {}) {
  const memory = /* @__PURE__ */ new Map();
  const pending = /* @__PURE__ */ new Map();
  function remember(key, envelope) {
    if (memory.size >= 16) memory.delete(memory.keys().next().value);
    memory.set(key, envelope);
  }
  __name(remember, "remember");
  function fresh(value) {
    const age = now() - Date.parse(value?.fetched_at);
    return value && Array.isArray(value.rows) && age >= 0 && age < TTL_MS;
  }
  __name(fresh, "fresh");
  async function lookup(orderId, origin, ctx) {
    const sourceUrl = new URL(SOURCE);
    sourceUrl.searchParams.set("$where", `trans_id = '${orderId}'`);
    sourceUrl.searchParams.set("$order", "trans_line_no");
    sourceUrl.searchParams.set("$limit", String(MAX_LINES + 1));
    const key = `${origin}/__source_cache/v1/${orderId}`;
    const cached = memory.get(key);
    if (fresh(cached)) return { envelope: cached, cacheStatus: "memory" };
    memory.delete(key);
    const edge = cache();
    if (edge) {
      try {
        const hit = await edge.match(new Request(key));
        const envelope = hit ? await hit.json() : null;
        if (fresh(envelope) && envelope.source_url === sourceUrl.href) {
          remember(key, envelope);
          return { envelope, cacheStatus: "edge" };
        }
      } catch {
      }
    }
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      async function readSource(timeoutMs) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const response = await fetchImpl(sourceUrl.href, {
            headers: { "User-Agent": UA, "Accept": "application/json" },
            signal: controller.signal,
            redirect: "manual"
          });
          if (!response.ok) {
            const error = new Error(`Source HTTP ${response.status}`);
            error.retryable = [500, 502, 503, 504].includes(response.status);
            await response.body?.cancel();
            throw error;
          }
          const reader = response.body.getReader();
          const chunks = [];
          let size = 0;
          for (; ; ) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > MAX_BODY_BYTES) {
              await reader.cancel();
              throw new Error("Source response exceeds size limit");
            }
            chunks.push(value);
          }
          const bytes = new Uint8Array(size);
          let offset = 0;
          for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
          }
          const rows = JSON.parse(new TextDecoder().decode(bytes));
          if (!Array.isArray(rows)) throw new Error("Invalid source response shape");
          return {
            rows,
            fetched_at: new Date(now()).toISOString(),
            source_url: sourceUrl.href,
            last_modified: response.headers.get("Last-Modified")
          };
        } finally {
          clearTimeout(timer);
        }
      }
      __name(readSource, "readSource");
      let envelope;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          envelope = { ...await readSource(attempt === 1 ? 6e3 : 5e3), attempts: attempt };
          break;
        } catch (error) {
          if (attempt === 2 || !(error?.retryable || error?.name === "AbortError")) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1e3));
        }
      }
      remember(key, envelope);
      if (edge) {
        const writing = edge.put(new Request(key), new Response(JSON.stringify(envelope), {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${TTL_MS / 1e3}` }
        })).catch(() => {
        });
        if (ctx?.waitUntil) ctx.waitUntil(writing);
        else await writing;
      }
      return { envelope, cacheStatus: "upstream" };
    })();
    pending.set(key, work);
    try {
      return await work;
    } finally {
      pending.delete(key);
    }
  }
  __name(lookup, "lookup");
  return {
    async fetch(request, _env, ctx) {
      const url = new URL(request.url);
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS" } });
      if (!["GET", "HEAD"].includes(request.method)) return json({ status: "method_not_allowed", summary: "Use GET with order_id and merchant." }, 405);
      if (["/", "/health", "/intents"].includes(url.pathname)) return json({ status: "ok", name: "CincyPay", intents: [INTENT], source: SOURCE, license: "Public Domain", cache_ttl_seconds: TTL_MS / 1e3 });
      if (url.pathname !== "/verify") return json({ status: "not_found", summary: "Use /verify?order_id=...&merchant=... or /health." }, 404);
      const orderId = (url.searchParams.get("order_id") ?? "").trim();
      const merchant = (url.searchParams.get("merchant") ?? "").trim();
      const base = {
        order_id: orderId,
        merchant,
        source: SOURCE,
        source_dataset: DATASET,
        as_of: null,
        as_of_basis: "no_source_observation",
        verification_scope: "recorded_purchase_payment"
      };
      if (!orderId || !merchant || /[{}]/.test(orderId + merchant)) return json(unknown(base, "insufficient_information", "Supply the exact public Cincinnati TRANS_ID and complete VENDOR_NAME to verify a recorded purchase payment."));
      if (new TextEncoder().encode(orderId).length > 256 || new TextEncoder().encode(merchant).length > 256 || /[\u0000-\u001f\u007f]/.test(orderId + merchant)) {
        return json(unknown(base, "invalid_input", "Each parameter must be at most 256 UTF-8 bytes and contain no control characters."), 400);
      }
      if (!REF_PATTERN.test(orderId)) return json(unknown(base, "unsupported_reference", "This verifier needs an exact alphanumeric Cincinnati payment TRANS_ID; other merchant orders cannot be authenticated here."));
      try {
        const { envelope, cacheStatus } = await lookup(orderId, url.origin, ctx);
        return json({ ...interpret(envelope.rows, orderId, merchant, envelope), cache: cacheStatus });
      } catch (error) {
        return json({
          ...unknown(base, "source_unavailable", "The official Cincinnati ledger could not be read within the bounded request; no purchase verdict is asserted."),
          code: "SOURCE_UNAVAILABLE",
          source_error: String(error?.message ?? "Source request failed").slice(0, 240)
        }, 503);
      }
    }
  };
}
__name(createMiner, "createMiner");
var index_default = createMiner();
export {
  DATASET,
  INTENT,
  PURCHASE_CATEGORIES,
  SOURCE,
  createMiner,
  index_default as default,
  interpret,
  micros,
  normalizeMerchant
};
//# sourceMappingURL=index.js.map
