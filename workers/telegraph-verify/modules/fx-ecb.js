// A distinct, fixed-methodology ECB CAD route. Never alters the BoC route.
import { latestCad } from "./fx-cad.js";

export const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const FF_URL = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=CAD";
export const BOC_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=5";
const TTL_MS = 10000;
const NOTICE = `European Central Bank reference rates are available free of charge at ${ECB_URL} under https://www.ecb.europa.eu/services/disclaimer/html/index.en.html#c . CAD per USD is calculated as CAD per EUR divided by USD per EUR; Frankfurter performs the same conversion when used as a fallback. Bank of Canada daily-average data is available free of charge at ${BOC_URL} under https://www.bankofcanada.ca/terms/ section 1, and is reproduced without alteration only for an independent comparison. These different daily benchmarks are not live executable quotes and are never averaged. Any service fee is for retrieval, verification and formatting; both central banks' data can be obtained free of charge from the cited sites. Neither central bank endorses this service.`;

function dated(date, now) {
  const stamp = Date.parse(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !Number.isFinite(stamp) ||
      new Date(stamp).toISOString().slice(0, 10) !== date || now < stamp || now - stamp > 7 * 86400000) {
    throw new Error("The ECB observation date is invalid, future, or over seven days old.");
  }
  return date;
}

function positive(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0.0001 || value > 100000) {
    throw new Error("No finite positive exchange rate within the intent range.");
  }
  return value;
}

export function parseEcb(xml, now = Date.now()) {
  if (typeof xml !== "string" || xml.length > 65536 || /<!DOCTYPE|<!ENTITY/i.test(xml) ||
      !xml.includes('http://www.ecb.int/vocabulary/2002-08-01/eurofxref') ||
      !/<gesmes:name>\s*European Central Bank\s*<\/gesmes:name>/.test(xml)) {
    throw new Error("Unexpected ECB reference XML document.");
  }
  const dates = [...xml.matchAll(/<Cube\s+time\s*=\s*(['"])([^'"]+)\1\s*>([\s\S]*?)<\/Cube\s*>/g)];
  if (dates.length !== 1) throw new Error("Expected exactly one dated ECB daily reference set.");
  const date = dated(dates[0][2], now);
  const content = dates[0][3];
  const tags = [...content.matchAll(/<Cube\s+([^<>]*?)\s*\/>/g)];
  if (!tags.length || content.replace(/<Cube\s+([^<>]*?)\s*\/>/g, "").trim()) {
    throw new Error("Unexpected ECB reference set structure.");
  }
  const rates = new Map();
  for (const [, attrs] of tags) {
    const currency = attrs.match(/\bcurrency\s*=\s*(['"])([A-Z]{3})\1/);
    const rate = attrs.match(/\brate\s*=\s*(['"])(\d+(?:\.\d+)?)\1/);
    if (!currency || !rate || rates.has(currency[2]) ||
        attrs.replace(currency[0], "").replace(rate[0], "").trim()) {
      throw new Error("Malformed or duplicate ECB currency observation.");
    }
    rates.set(currency[2], positive(Number(rate[2])));
  }
  if (!rates.has("USD") || !rates.has("CAD")) throw new Error("ECB did not supply both USD and CAD euro fixings.");
  const usd = rates.get("USD"), cad = rates.get("CAD");
  return { rate: positive(cad / usd), date, source: "European Central Bank daily reference fixing",
    source_url: ECB_URL, transformation: "CAD per EUR / USD per EUR",
    calculation: { cad_per_eur: cad, usd_per_eur: usd } };
}

export function parseFrankfurter(data, now = Date.now()) {
  if (data?.base !== "USD" || data?.amount !== 1) throw new Error("Unexpected Frankfurter base or amount.");
  return { rate: positive(data?.rates?.CAD), date: dated(data?.date, now),
    source: "European Central Bank daily reference fixing via Frankfurter", source_url: FF_URL,
    transformation: "Frankfurter cross-rate conversion from ECB euro fixings" };
}

export function createEcbCadHandler(fetchImpl = (...args) => fetch(...args), clock = () => Date.now(), sharedCache = null) {
  let cached = null, pending = null;
  const cacheKey = new Request("https://telegraph-verify.margyn.workers.dev/__ecb-cad-verified-cache-v1");

  async function retrieve(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetchImpl(url, { headers: { "User-Agent": "VerifyWire-ECB-CAD/1.0 (Telegraph; official daily references with independent BoC check)" }, signal: AbortSignal.timeout(3000) });
      } catch (err) {
        if (attempt) throw err;
        await new Promise(resolve => setTimeout(resolve, 250));
        continue;
      }
      if (!response.ok) {
        if (!attempt && (response.status === 429 || response.status >= 500)) {
          await new Promise(resolve => setTimeout(resolve, 250));
          continue;
        }
        throw new Error(`Public reference source HTTP ${response.status}`);
      }
      const text = await response.text();
      if (text.length > 65536) throw new Error("Public reference response exceeds 64 KiB.");
      return text;
    }
    throw new Error("Public reference source unavailable.");
  }

  async function load() {
    let primary, primaryError;
    try {
      primary = parseEcb(await retrieve(ECB_URL), clock());
    } catch (err) {
      primaryError = String(err.message || err).slice(0, 160);
      primary = parseFrankfurter(JSON.parse(await retrieve(FF_URL)), clock());
    }
    let independent;
    try {
      const boc = latestCad(JSON.parse(await retrieve(BOC_URL)), clock());
      const differenceBps = Math.abs(primary.rate - boc.rate) / boc.rate * 10000;
      independent = { source: "Bank of Canada daily-average FXUSDCAD", source_url: BOC_URL,
        rate: boc.rate, rate_unit: "CAD per USD", fixing_date: boc.date,
        difference_bps: differenceBps, exact_agreement: primary.rate === boc.rate && primary.date === boc.date,
        status: differenceBps <= 100 ? "within_1_percent" : "disagreement",
        note: "Independent daily benchmarks have different methodologies and can differ. No averaging or substitution is performed." };
    } catch (err) {
      independent = { status: "unavailable", source_url: BOC_URL, error: String(err.message || err).slice(0, 160) };
    }
    if (independent.status === "disagreement") throw new Error("ECB and BoC daily benchmarks differ by more than 1%; no verified rate is asserted.");
    const at = clock();
    const body = { intent: "FX_NOW_CAD", pair: "USD/CAD", base: "USD", quote: "CAD",
      rate: primary.rate, mid_price: primary.rate, rate_unit: "CAD per USD", fixing_date: primary.date,
      rate_type: "daily_reference_fixing", source: primary.source, source_url: primary.source_url,
      transformation: primary.transformation, ...(primary.calculation ? { calculation: primary.calculation } : {}),
      source_status: primaryError ? "frankfurter_fallback" : "direct_ecb",
      ...(primaryError ? { primary_source_error: primaryError } : {}),
      cross_check: independent, bid: null, ask: null, spread: null,
      summary: `The latest published USD/CAD ECB reference fixing is ${primary.rate} CAD per USD, dated ${primary.date}. This is a daily reference, not a live executable quote; no bid-ask spread is published.`,
      data_notice: NOTICE, attribution: NOTICE, as_of: new Date(at).toISOString() };
    cached = { at, body };
    if (sharedCache) {
      try {
        await sharedCache.put(cacheKey, Response.json(body, { headers: { "Cache-Control": "public, max-age=10" } }));
      } catch {
        // Cache availability never substitutes for reading a real reference.
      }
    }
    return body;
  }

  async function loadOrReuse() {
    if (sharedCache) {
      try {
        const hit = await sharedCache.match(cacheKey);
        if (hit) {
          const body = await hit.json();
          const at = Date.parse(body.as_of);
          if (body.intent === "FX_NOW_CAD" && body.rate_unit === "CAD per USD" &&
              (body.source_url === ECB_URL || body.source_url === FF_URL) &&
              Number.isFinite(at) && clock() >= at && clock() - at < TTL_MS) {
            positive(body.rate);
            dated(body.fixing_date, clock());
            cached = { at, body };
            return body;
          }
        }
      } catch {
        // A missing, stale or invalid edge entry triggers fresh source reads.
      }
    }
    return load();
  }

  return async request => {
    const respond = (body, status = 200) => Response.json(body, { status, headers: {
      "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*"
    } });
    if (request.method !== "GET") return respond({ error: "method_not_allowed", summary: "Use GET with currency=CAD." }, 405);
    const q = new URL(request.url).searchParams;
    if ([...q.keys()].some(k => k !== "currency") || q.getAll("currency").length !== 1 || q.get("currency").trim().toUpperCase() !== "CAD") {
      return respond({ intent: "FX_NOW_CAD", rate: null, error: "invalid_params", summary: "This endpoint requires exactly one currency=CAD parameter." }, 400);
    }
    try {
      let body;
      if (cached && clock() >= cached.at && clock() - cached.at < TTL_MS) body = cached.body;
      else {
        if (!pending) pending = loadOrReuse().finally(() => { pending = null; });
        body = await pending;
      }
      return respond({ ...body, cache_age_seconds: Math.max(0, (clock() - Date.parse(body.as_of)) / 1000) });
    } catch (err) {
      return respond({ intent: "FX_NOW_CAD", rate: null, error: "rate_unavailable",
        summary: "No dated ECB USD/CAD reference could be verified; no rate is asserted.",
        detail: String(err.message || err).slice(0, 200), data_notice: NOTICE, as_of: new Date(clock()).toISOString() }, 502);
    }
  };
}

export const ecbCadResponse = createEcbCadHandler(undefined, undefined, typeof caches === "undefined" ? null : caches.default);
