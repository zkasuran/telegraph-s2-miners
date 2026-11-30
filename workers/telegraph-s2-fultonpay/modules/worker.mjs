var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/index.js
var INTENT = "COMMERCE_PURCHASE_VERIFY_GENERAL";
var UPSTREAM = "https://data.fultoncountyga.gov/resource/mxhc-krcg.json";
var DATASET = "https://data.fultoncountyga.gov/Tax-Finance/Vendor-Payments/mxhc-krcg";
var TTL_SECONDS = 600;
var MAX_ROWS = 101;
var PURCHASE_CATEGORIES = /* @__PURE__ */ new Set([
  "Uniforms",
  "Professional Services",
  "Interpreter/Translator",
  "Court Rep & Other Trans Serv",
  "Software License",
  "Buildings-Maint & Repair",
  "Activity Monitoring",
  "Office Supplies",
  "Maintenance Supplies",
  "Garage Parts",
  "Equipment Non-Capitalizable",
  "Books-Library",
  "Office Furnishings",
  "Lab Supplies",
  "Bottled Water",
  "Equipment",
  "Pharmacy/Med Supplies",
  "Training Supplies",
  "Books-Judges Law",
  "Books-Law Library",
  "Inventory Supplies",
  "Recreational Supplies",
  "Chemicals",
  "Inmate Clothing",
  "Inmate Bedding/Linen",
  "Gasoline",
  "Printing",
  "Vehicle Maintenance & Repairs",
  "Food Services",
  "Security Service",
  "Waste Disposal Service",
  "Cleaning Service",
  "Office Equip Repair & Maint",
  "Computer Hardware Maintenance"
]);
var memory = /* @__PURE__ */ new Map();
var inFlight = /* @__PURE__ */ new Map();
var normalizeMerchant = /* @__PURE__ */ __name((value) => value.trim().replace(/\s+/gu, " ").toUpperCase(), "normalizeMerchant");
var sqlLiteral = /* @__PURE__ */ __name((value) => "'" + value.replaceAll("'", "''") + "'", "sqlLiteral");
function sourceURL(orderId) {
  const url = new URL(UPSTREAM);
  url.searchParams.set("$where", `vendor_invoice_no=${sqlLiteral(orderId)}`);
  url.searchParams.set("$limit", String(MAX_ROWS));
  return url.toString();
}
__name(sourceURL, "sourceURL");
function unknown(base, status, summary, extra = {}) {
  return { ...base, status, summary, ...extra };
}
__name(unknown, "unknown");
function calendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T00:00:00\.000$/.test(value)) return null;
  const date = value.slice(0, 10);
  const parsed = /* @__PURE__ */ new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date ? date : null;
}
__name(calendarDate, "calendarDate");
function evaluate(rows, orderId, merchant, provenance) {
  const base = {
    intent: INTENT,
    order_id: orderId,
    merchant,
    source: provenance.url,
    source_name: "Fulton County Government \u2014 Vendor Payments",
    source_dataset: DATASET,
    licence: "CC-BY-4.0",
    licence_url: "https://creativecommons.org/licenses/by/4.0/",
    attribution: "Fulton County Government; fields selected and verification derived by zk-fultonpay",
    as_of: provenance.as_of,
    as_of_basis: provenance.as_of_basis,
    source_fetched_at: provenance.fetched_at,
    generated_at: (/* @__PURE__ */ new Date()).toISOString(),
    verification_scope: "Public vendor invoice and cleared-payment record; no private retail order access, item-level receipt authentication or card authorization check."
  };
  if (!Array.isArray(rows) || rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))) {
    throw new Error("upstream_schema");
  }
  if (rows.length >= MAX_ROWS) return unknown(base, "ambiguous", "The invoice search reached its result limit, so a complete payment check is unavailable.");
  if (rows.some((r) => r.vendor_invoice_no !== orderId || typeof r.vendor_legal_name !== "string")) {
    throw new Error("upstream_schema");
  }
  const matches = rows.filter((r) => normalizeMerchant(r.vendor_legal_name) === normalizeMerchant(merchant));
  if (!matches.length) return unknown(base, "not_in_public_ledger", "No exact invoice and vendor match was found in this public ledger; the purchase remains unverified.");
  if (matches.length !== 1) return unknown(base, "ambiguous", "Multiple public payment records match this invoice and vendor; the canonical inputs do not identify one purchase.", { matching_records: matches.length });
  const row = matches[0];
  if (!PURCHASE_CATEGORIES.has(row.object_name)) {
    return unknown(base, "unsupported_expense", "The invoice matches a public payment, but its expense category does not establish a supported goods or services purchase.");
  }
  const amountText = row.amount;
  if (typeof amountText !== "string" || !/^\d+(?:\.\d{1,6})?$/.test(amountText)) {
    return unknown(base, "unsupported_amount", "The public payment record has no usable positive purchase amount.");
  }
  const amount = Number(amountText);
  if (!(amount > 0 && amount <= 1e12)) return unknown(base, "unsupported_amount", "The public payment record has no usable positive purchase amount.");
  const invoiceDate = calendarDate(row.vendor_invoice_date);
  const disbursementDate = calendarDate(row.disb_date);
  const clearanceDate = calendarDate(row.check_clearance_or_cancel_date);
  const today = base.generated_at.slice(0, 10);
  const evidence = {
    vendor: row.vendor_legal_name,
    vendor_code: row.vendor_code,
    invoice_id: row.vendor_invoice_no,
    invoice_date: invoiceDate,
    payment_document: row.payment_document,
    disbursement_document: row.dis_doc_id,
    check_no: row.check_no,
    payment_status: row.check_status,
    payment_type: row.payment_type,
    payment_amount: amountText,
    payment_currency: "USD",
    disbursement_date: disbursementDate,
    clearance_or_cancel_date: clearanceDate,
    expense_category: row.object_name
  };
  if (!invoiceDate || !disbursementDate || !clearanceDate || invoiceDate > disbursementDate || disbursementDate > clearanceDate || clearanceDate > today || !row.payment_document || !row.dis_doc_id || !row.check_no || !row.vendor_code) {
    return unknown(base, "incomplete_payment_evidence", "The invoice matches, but its identifiers or payment dates do not establish a completed cleared payment.", { evidence });
  }
  if (row.check_status !== "Paid") {
    return unknown(
      base,
      row.check_status === "Cancelled" ? "cancelled_payment" : "payment_not_confirmed",
      `The invoice matches, but the county reports payment status ${JSON.stringify(row.check_status)} rather than Paid; a completed purchase is unverified.`,
      { evidence }
    );
  }
  return {
    ...base,
    verified: true,
    status: row.check_status,
    amount: null,
    currency: null,
    amount_basis: "The ledger publishes a payment amount in evidence.payment_amount and its currency in evidence.payment_currency; the original order total and its currency are not independently established.",
    summary: `Fulton County records invoice ${JSON.stringify(orderId)} for ${JSON.stringify(row.vendor_legal_name)} as Paid for ${amountText} USD, cleared on ${clearanceDate}.`,
    evidence
  };
}
__name(evaluate, "evaluate");
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
async function readEnvelope(url, ctx) {
  const now = Date.now();
  const hit = memory.get(url);
  if (hit && hit.expires > now) return hit.value;
  memory.delete(url);
  const cache = globalThis.caches?.default;
  const cacheKey = new Request("https://telegraph-s2-fultonpay.margyn.workers.dev/__source_cache/v2?url=" + encodeURIComponent(url));
  if (cache) {
    const saved = await cache.match(cacheKey);
    if (saved) {
      const value = await saved.json();
      if (Date.parse(value.fetched_at) + TTL_SECONDS * 1e3 > now) {
        memory.set(url, { value, expires: Date.parse(value.fetched_at) + TTL_SECONDS * 1e3 });
        return value;
      }
    }
  }
  if (inFlight.has(url)) return inFlight.get(url);
  if (inFlight.size >= 2) throw new Error("upstream_busy");
  const promise = (async () => {
    const fetchedAt = (/* @__PURE__ */ new Date()).toISOString();
    const res = await fetch(url, { signal: AbortSignal.timeout(12e3), headers: {
      Accept: "application/json",
      "User-Agent": "Telegraph-S2-FultonPay/1.0 (zkasuran; public invoice verification; max 101 records)"
    } });
    if (!res.ok) throw new Error("upstream_http_" + res.status);
    if (!res.headers.get("content-type")?.includes("application/json")) throw new Error("upstream_content_type");
    if (res.headers.get("x-soda2-data-out-of-date") === "true") throw new Error("upstream_out_of_date");
    const text = await res.text();
    if (text.length > 512e3) throw new Error("upstream_too_large");
    const rows = JSON.parse(text);
    if (!Array.isArray(rows) || rows.length > MAX_ROWS) throw new Error("upstream_schema");
    const lastModified = res.headers.get("x-soda2-truth-last-modified") || res.headers.get("last-modified");
    const parsed = lastModified ? Date.parse(lastModified) : NaN;
    const value = {
      rows,
      url,
      fetched_at: fetchedAt,
      as_of: Number.isFinite(parsed) ? new Date(parsed).toISOString() : fetchedAt,
      as_of_basis: Number.isFinite(parsed) ? "upstream_dataset_last_modified" : "source_fetch_time"
    };
    memory.set(url, { value, expires: Date.now() + TTL_SECONDS * 1e3 });
    while (memory.size > 128) memory.delete(memory.keys().next().value);
    if (cache && ctx?.waitUntil) {
      const response = new Response(JSON.stringify(value), { headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=${TTL_SECONDS}`
      } });
      ctx.waitUntil(cache.put(cacheKey, response).catch(() => {
      }));
    }
    return value;
  })();
  inFlight.set(url, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(url);
  }
}
__name(readEnvelope, "readEnvelope");
var index_default = {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS"
    } });
    if (request.method !== "GET") return json({ error: "Use GET", code: "method_not_allowed" }, 405);
    if (!["/", "/health", "/verify"].includes(url.pathname)) return json({ error: "Unknown path", code: "not_found" }, 404);
    const orderId = url.searchParams.get("order_id");
    const merchant = url.searchParams.get("merchant");
    if (url.pathname !== "/verify" || !orderId && !merchant || orderId === "{order_id}" || merchant === "{merchant}") {
      return json({
        status: "ready",
        intents: [INTENT],
        source: DATASET,
        summary: "Supply an exact public Fulton County vendor invoice ID and full vendor name to check its cleared-payment record.",
        params: ["order_id", "merchant"],
        licence: "CC-BY-4.0"
      });
    }
    if ([orderId, merchant].some((v) => !v || v.length > 256 || !v.trim() || /[\u0000-\u001f\u007f]/u.test(v))) {
      return json({ error: "order_id and merchant must be nonempty strings of at most 256 characters without control characters", code: "invalid_params" }, 400);
    }
    try {
      const upstream = sourceURL(orderId);
      const envelope = await readEnvelope(upstream, ctx);
      return json(evaluate(envelope.rows, orderId, merchant, envelope));
    } catch (error) {
      return json({
        order_id: orderId,
        status: "source_unavailable",
        code: "source_unavailable",
        source: sourceURL(orderId),
        generated_at: (/* @__PURE__ */ new Date()).toISOString(),
        summary: "The public payment source is unavailable or unusable; no purchase-verification value can be returned.",
        error: String(error?.message || "upstream_error").slice(0, 100)
      }, 503);
    }
  }
};
export {
  DATASET,
  INTENT,
  UPSTREAM,
  index_default as default,
  evaluate,
  sourceURL
};
