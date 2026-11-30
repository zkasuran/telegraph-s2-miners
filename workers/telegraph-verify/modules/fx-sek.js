// Fixed ECB methodology for the existing USD/SEK route. Public observations only.
// Read the origin first; Riksbank/Frankfurter are equivalent ECB delivery fallbacks.
export const FF_URL = "https://api.frankfurter.dev/v1/latest?base=USD&symbols=SEK";
export const ECB_URL = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const BOC_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD,FXSEKCAD/json?recent=3";
export const RIKSBANK_URL = "https://api.riksbank.se/swea/v1/Observations/Latest/SEKUSDPMI";
const MAX_AGE_MS = 7 * 86400000;
const NOTICE = `Source: European Central Bank daily reference rates. ECB information is available free of charge at ${ECB_URL}; reuse follows https://www.ecb.europa.eu/services/disclaimer/html/index.en.html#c . Direct ECB conversion computes SEK per EUR divided by USD per EUR; this calculation is ours. Equivalent ECB delivery fallbacks are Sveriges Riksbank at ${RIKSBANK_URL} and Frankfurter at ${FF_URL}. Riksbank's API FAQ permits data to be freely adapted and used without particular permission or agreement, including commercial use; its exchange-rate series has used ECB rates since 2023. These are delivery alternatives, not independent market-price estimates. Independent comparison: Bank of Canada indicative daily averages, available free at ${BOC_URL}, under https://www.bankofcanada.ca/terms/ section 1; our analytical cross rate is CAD per USD divided by CAD per SEK. The two benchmarks have different methodologies, are never averaged, and need not agree exactly. Any service fee is for retrieval, verification and formatting; source information is freely available. No source institution endorses this service. This is a dated daily reference fixing, not a live executable quote.`;

export function validDate(value, now) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Missing ISO fixing date.");
  const stamp = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== value ||
      !Number.isFinite(now) || now < stamp || now - stamp > MAX_AGE_MS) {
    throw new Error("Fixing date is invalid, future, or more than seven days old.");
  }
  return value;
}

function positive(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0.0001 || value > 100000) {
    throw new Error("Source rate is outside the intent's numeric range.");
  }
  return value;
}

export function parseFrankfurter(data, now = Date.now()) {
  if (data?.base !== "USD" || data?.amount !== 1) throw new Error("Unexpected Frankfurter base or amount.");
  return { rate: positive(data?.rates?.SEK), date: validDate(data?.date, now),
    source: "Frankfurter, European Central Bank reference rates", source_url: FF_URL,
    transformation: "Frankfurter conversion of ECB euro reference rates", source_status: "frankfurter" };
}

export function parseEcb(xml, now = Date.now()) {
  if (typeof xml !== "string" || xml.length > 65536 || /<!DOCTYPE|<!ENTITY/i.test(xml) ||
      !xml.includes("http://www.ecb.int/vocabulary/2002-08-01/eurofxref") ||
      !/<gesmes:name>\s*European Central Bank\s*<\/gesmes:name>/.test(xml)) {
    throw new Error("Unexpected ECB reference XML.");
  }
  const sets = [...xml.matchAll(/<Cube\s+time\s*=\s*(['"])([^'"]+)\1\s*>([\s\S]*?)<\/Cube\s*>/g)];
  if (sets.length !== 1) throw new Error("Expected one dated ECB daily reference set.");
  const date = validDate(sets[0][2], now);
  const content = sets[0][3];
  const tags = [...content.matchAll(/<Cube\s+([^<>]*?)\s*\/>/g)];
  if (!tags.length || content.replace(/<Cube\s+([^<>]*?)\s*\/>/g, "").trim()) {
    throw new Error("Unexpected ECB daily reference structure.");
  }
  const rates = new Map();
  for (const [, attrs] of tags) {
    const currency = attrs.match(/\bcurrency\s*=\s*(['"])([A-Z]{3})\1/);
    const rate = attrs.match(/\brate\s*=\s*(['"])(\d+(?:\.\d+)?)\1/);
    if (!currency || !rate || rates.has(currency[2]) ||
        attrs.replace(currency[0], "").replace(rate[0], "").trim()) {
      throw new Error("Malformed or duplicate ECB observation.");
    }
    rates.set(currency[2], positive(Number(rate[2])));
  }
  if (!rates.has("USD") || !rates.has("SEK")) throw new Error("ECB USD or SEK observation missing.");
  const usd = rates.get("USD"), sek = rates.get("SEK");
  return { rate: positive(sek / usd), date, source: "European Central Bank daily reference fixing",
    source_url: ECB_URL, transformation: "SEK per EUR / USD per EUR", source_status: "direct_ecb_fallback",
    calculation: { sek_per_eur: sek, usd_per_eur: usd } };
}

export function parseBoc(data, now = Date.now()) {
  if (data?.seriesDetail?.FXUSDCAD?.metadata?.unit !== "Canadian dollars per US dollar" ||
      data?.seriesDetail?.FXSEKCAD?.metadata?.unit !== "Canadian dollars per Swedish krona" ||
      !Array.isArray(data.observations)) throw new Error("Unexpected BoC series units or observations.");
  const rows = data.observations.filter(r => r?.FXUSDCAD?.v != null && r?.FXSEKCAD?.v != null)
    .sort((a, b) => String(b.d).localeCompare(String(a.d)));
  if (!rows.length) throw new Error("No complete BoC daily cross-rate observation.");
  const row = rows[0], date = validDate(row.d, now);
  for (const value of [row.FXUSDCAD.v, row.FXSEKCAD.v]) {
    if (typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test(value)) throw new Error("Invalid BoC numeric observation.");
  }
  const usd = positive(Number(row.FXUSDCAD.v)), sek = positive(Number(row.FXSEKCAD.v));
  return { rate: positive(usd / sek), date, calculation: { cad_per_usd: usd, cad_per_sek: sek } };
}

export function parseRiksbank(data, now = Date.now()) {
  return { rate: positive(data?.value), date: validDate(data?.date, now),
    source: "Sveriges Riksbank, ECB-derived indicative USD/SEK reference rate",
    source_url: RIKSBANK_URL, source_status: "riksbank_ecb_delivery_fallback",
    transformation: "Published SEKUSDPMI observation; no numerical modification" };
}

export function createSekFx(fetchImpl = (...args) => fetch(...args), clock = () => Date.now(),
                            pause = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  let pending = null;
  async function retrieve(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetchImpl(url, { headers: { "User-Agent": "VerifyWire-SEK/2.0 (Telegraph; public ECB references with independent BoC comparison)" }, signal: AbortSignal.timeout(url === BOC_URL || url === FF_URL ? 1000 : 1500) });
      } catch (err) {
        // A timed-out delivery should fail over, not consume another timeout.
        throw err;
      }
      if (!response.ok) {
        if (!attempt && (response.status === 429 || response.status >= 500)) {
          await pause(350);
          continue;
        }
        throw new Error(`Public FX source HTTP ${response.status}`);
      }
      const text = await response.text();
      if (text.length > 65536) throw new Error("FX source exceeds 64 KiB.");
      return text;
    }
    throw new Error("FX source unavailable.");
  }
  async function load() {
    let primary;
    const deliveryErrors = [];
    for (const [url, parser] of [
      [ECB_URL, text => ({ ...parseEcb(text, clock()), source_status: "direct_ecb_primary" })],
      [RIKSBANK_URL, text => parseRiksbank(JSON.parse(text), clock())],
      [FF_URL, text => parseFrankfurter(JSON.parse(text), clock())]
    ]) {
      if (deliveryErrors.length) await pause(350);
      try {
        primary = parser(await retrieve(url));
        break;
      } catch (err) {
        deliveryErrors.push({ source_url: url, error: String(err.message || err).slice(0, 160) });
      }
    }
    if (!primary) throw new Error("No valid dated ECB reference delivery available.");
    await pause(350);
    let comparison;
    try {
      const boc = parseBoc(JSON.parse(await retrieve(BOC_URL)), clock());
      const difference = Math.abs(primary.rate - boc.rate) / boc.rate * 10000;
      comparison = { source: "Bank of Canada indicative daily averages (LSEG-derived)", source_url: BOC_URL,
        rate: boc.rate, rate_unit: "SEK per USD", fixing_date: boc.date, calculation: boc.calculation,
        difference_bps: difference, same_date: primary.date === boc.date,
        status: primary.date !== boc.date ? "different_fixing_dates" : difference <= 100 ? "within_1_percent" : "disagreement",
        note: "Independent underlying daily-average methodology; comparison only, never used to modify the ECB rate." };
    } catch (err) {
      comparison = { source_url: BOC_URL, status: "unavailable", error: String(err.message || err).slice(0, 160) };
    }
    const asOf = new Date(clock()).toISOString();
    const summary = `The latest published USD/SEK ECB reference fixing is ${primary.rate} SEK per USD, dated ${primary.date}. This is a daily reference, not a live executable quote; no bid-ask spread is published.`;
    return { intent: "FX_NOW", pair: "USD/SEK", base: "USD", quote: "SEK", mid_price: primary.rate,
      rate: primary.rate, rate_unit: "SEK per USD", fixing_date: primary.date, rate_type: "daily_reference_fixing",
      bid: null, ask: null, spread: null, confidence: 0.95, source: primary.source, source_url: primary.source_url,
      source_status: primary.source_status, transformation: primary.transformation,
      ...(primary.calculation ? { calculation: primary.calculation } : {}),
      ...(deliveryErrors.length ? { delivery_errors: deliveryErrors } : {}), cross_check: comparison,
      summary, readings: `pair USD/SEK, mid ${primary.rate}, spread not published by a daily reference fixing, source ECB reference rate dated ${primary.date}, read ${asOf}.`,
      data_notice: NOTICE, attribution: NOTICE, as_of: asOf };
  }
  // The shared worker already caches successful reads for ten seconds. Coalesce
  // simultaneous refreshes so a burst does not fan out to public FX endpoints.
  return () => {
    if (!pending) pending = load().finally(() => { pending = null; });
    return pending;
  };
}

export const sekFx = createSekFx();
