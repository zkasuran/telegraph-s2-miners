// CAD-only daily benchmark reader. All numbers are fetched, never hard-coded.
const BOC_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=5";
const TERMS = "https://www.bankofcanada.ca/terms/";
const TTL_MS = 10000;
let cached = null;
let pending = null;

function validDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date || "") &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}

export function latestCad(data, now = Date.now()) {
  const series = data?.seriesDetail?.FXUSDCAD;
  if (series?.label !== "USD/CAD" || !/Canadian dollars per US dollar/i.test(series?.metadata?.unit || "")) {
    throw new Error("BoC did not identify the expected CAD-per-USD series.");
  }
  const observations = Array.isArray(data.observations) ? data.observations : [];
  const rows = observations.filter(row => validDate(row?.d)).sort((a, b) => b.d.localeCompare(a.d));
  const row = rows[0];
  // A missing newest value is an error, rather than silently selecting an old rate.
  const text = row?.FXUSDCAD?.v;
  const rate = typeof text === "string" && /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
  if (!Number.isFinite(rate) || rate <= 0 || rate > 100000) throw new Error("BoC has no valid newest CAD fixing.");
  const age = now - Date.parse(row.d + "T00:00:00Z");
  if (age < 0 || age > 7 * 86400000) throw new Error("BoC CAD observation date is future or over seven days old.");
  return { rate, date: row.d };
}

export function compareCad(primary, independent, now = Date.now()) {
  if (!validDate(independent?.date) || !Number.isFinite(independent?.rate) || independent.rate <= 0) {
    throw new Error("No independent dated ECB CAD rate was available.");
  }
  const age = now - Date.parse(independent.date + "T00:00:00Z");
  if (age < 0 || age > 7 * 86400000) throw new Error("Independent ECB observation is stale or future.");
  const differenceBps = Math.abs(primary.rate - independent.rate) / independent.rate * 10000;
  // Different methodologies and fixing dates: proximity, not exact agreement.
  if (differenceBps > 100) throw new Error("BoC and independent ECB CAD benchmarks differ by over 1%.");
  return {
    source: independent.source || "European Central Bank reference fixing via Frankfurter",
    source_url: independent.source_url || "https://api.frankfurter.dev/v1/latest?base=USD&symbols=CAD",
    ...(independent.transformation ? { transformation: independent.transformation } : {}),
    ...(independent.calculation ? { calculation: independent.calculation } : {}),
    ...(independent.primary_source_error ? { primary_source_error: independent.primary_source_error } : {}),
    rate: independent.rate,
    rate_unit: "CAD per USD",
    fixing_date: independent.date,
    difference_bps: differenceBps,
    exact_agreement: primary.rate === independent.rate && primary.date === independent.date,
    status: "within_1_percent",
    note: "Independent daily benchmarks; different methodologies and dates can produce different rates. No averaging is performed."
  };
}

export async function cadFx(base, quote, fetchJson, fiatRate, directEcbReference) {
  let feed;
  if (cached && Date.now() - cached.at < TTL_MS) {
    feed = cached.feed;
  } else {
    if (!pending) {
      pending = (async () => {
        const data = await fetchJson(BOC_URL, 5000, {
          "User-Agent": "VerifyWire-CAD/1.0 (Telegraph; Bank of Canada daily FX with independent ECB verification)"
        });
        const primary = latestCad(data);
        let independent;
        if (directEcbReference) {
          try {
            independent = await directEcbReference();
          } catch (err) {
            independent = { ...await fiatRate("USD", "CAD"),
              primary_source_error: String(err.message || err).slice(0, 160) };
          }
        } else {
          independent = await fiatRate("USD", "CAD");
        }
        const crossCheck = compareCad(primary, independent);
        const result = { ...primary, crossCheck, as_of: new Date().toISOString() };
        cached = { at: Date.now(), feed: result };
        return result;
      })().finally(() => { pending = null; });
    }
    feed = await pending;
  }
  const inverse = base === "CAD";
  const rate = inverse ? 1 / feed.rate : feed.rate;
  const notice = `Bank of Canada data is obtained from ${BOC_URL} and is available there free of charge. Source terms: ${TERMS}. Values are ${inverse ? "converted by taking the reciprocal" : "reproduced without alteration"}. Independent comparison uses European Central Bank reference rates from ${feed.crossCheck.source_url}, converted from euro fixings to CAD per USD; ECB rates are available free of charge at https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml under https://www.ecb.europa.eu/services/disclaimer/html/index.en.html#c . Neither central bank endorses this service.`;
  return {
    intent: "FX_NOW", pair: `${base}/${quote}`, base, quote,
    mid_price: rate, fixing_date: feed.date, bid: null, ask: null, spread: null,
    rate_type: "daily_average_reference", source: "Bank of Canada Valet FXUSDCAD daily average",
    source_url: BOC_URL, source_rate: feed.rate, source_rate_unit: "CAD per USD",
    transformation: inverse ? "reciprocal" : "none", cross_check: feed.crossCheck,
    summary: `The latest published ${base}/${quote} Bank of Canada daily-average reference rate is ${rate} ${quote} per ${base}, dated ${feed.date}. This is not a live executable quote; no bid-ask spread is published.`,
    confidence: 0.95, data_notice: notice, attribution: notice,
    readings: `FXUSDCAD ${feed.rate} CAD per USD, observation ${feed.date}; independent ECB fixing ${feed.crossCheck.rate} CAD per USD dated ${feed.crossCheck.fixing_date}; ${feed.crossCheck.difference_bps} bps difference.`,
    as_of: feed.as_of
  };
}
