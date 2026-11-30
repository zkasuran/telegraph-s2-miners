// FX-only canonical compatibility; rates continue to come from the existing feeds.
function inputError(message) {
  return Object.assign(new Error(message), { status: 400 });
}

const fiatNames = "US\\s+DOLLARS?|EUROS?|CANADIAN\\s+DOLLARS?|SWEDISH\\s+KRON(?:A|OR)";
const nameDirections = [
  // Quote first for per-unit wording. The denominator must be one unit.
  new RegExp(`\\b(${fiatNames})\\s+PER\\s+(?:(?:ONE|1)\\s+)?(${fiatNames})\\b(?![-_])`, "g"),
  new RegExp(`\\bHOW\\s+MANY\\s+(${fiatNames})\\s+(?:DOES|WILL|CAN)\\s+(?:ONE|1)\\s+(${fiatNames})\\s+(?:BUY|GET)\\b`, "g")
];
function fiatNameCode(name) {
  if (name.startsWith("US")) return "USD";
  if (name.startsWith("EURO")) return "EUR";
  return name.startsWith("CANADIAN") ? "CAD" : "SEK";
}

const fiatTerm = `(?:${fiatNames}|[A-Z]{3,4})`;
const qualifiedDollar = new RegExp(`\\bHOW\\s+MANY\\s+(${fiatTerm})\\s+(?:DOES|WILL|CAN)\\s+(US|CA)\\$\\s*1\\s+(?:BUY|GET)\\b`, 'g');
const worthIn = new RegExp(`\\b(?:ONE|1)\\s+(${fiatTerm})\\s+WORTH\\s+IN\\s+(${fiatTerm})\\b(?![-_])`, 'g');
const termCode = value => new RegExp(`^(?:${fiatNames})$`).test(value) ? fiatNameCode(value) : value;

// Normalize complete pairs for the supported USD reference-fixing routes.
// A left arrow points from the right code to the left code.
function referencePairText(value) {
  return String(value || "").trim().toUpperCase()
    .replace(/(?<![\w-])(USD|EUR|SEK|CAD)(?:\s*(→|←|->|<-)\s*)?(USD|EUR|SEK|CAD)(?![\w-])/g,
      (match, left, arrow, right) => {
        if (left === right || (left !== "USD" && right !== "USD")) return match;
        return arrow === "←" || arrow === "<-" ? `${right}/${left}` : `${left}/${right}`;
      });
}

function knownPairs(text, known) {
  return [...text.matchAll(/\b([A-Z]{3,4})\s*(?:[-/]|\b(?:VS|VERSUS|AGAINST|TO)\b)\s*([A-Z]{3,4})\b/g)].filter(m => known(m[1]) && known(m[2]));
}

function rateDirection(text, known) {
  // Per-unit wording names the quote before the base. Use only codes
  // already understood by the legacy pair resolver.
  // A literal single unit or a hyphenated adjective names the same rate.
  const per = [...text.matchAll(/\b([A-Z]{3,4})(?:\s+PER\s+(?:(?:ONE|1)\s+)?|-PER-)([A-Z]{3,4})\b/g),
    ...text.matchAll(/\bHOW\s+MANY\s+([A-Z]{3,4})\s+(?:DOES|WILL|CAN)\s+(?:ONE|1)\s+([A-Z]{3,4})\s+(?:BUY|GET)\b/g),
    ...[...text.matchAll(qualifiedDollar)].map(([, quote, prefix]) => [null, termCode(quote), prefix === 'US' ? 'USD' : 'CAD']),
    ...[...text.matchAll(worthIn)].map(([, base, quote]) => [null, termCode(quote), termCode(base)]),
    ...nameDirections.flatMap(pattern => [...text.matchAll(pattern)]
      .map(([, quote, base]) => [null, fiatNameCode(quote), fiatNameCode(base)])),
    ...[...text.matchAll(new RegExp(`\\bFROM\\s+(${fiatNames})\\s+TO\\s+(${fiatNames})\\b(?![-_])`, "g"))]
      .map(([, from, to]) => [null, fiatNameCode(to), fiatNameCode(from)])]
    .filter(m => known(m[1]) && known(m[2]));
  let directed;
  if (per.length) {
    directed = {base: per[0][2], quote: per[0][1]};
    const pairs = knownPairs(text, known);
    if (per.some(m => m[1] !== directed.quote || m[2] !== directed.base) ||
        pairs.some(m => m[1] !== directed.base || m[2] !== directed.quote))
      throw inputError("The named rate directions disagree.");
  }
  return directed;
}

export function fxInputs(raw, q, extractPair) {
  const pairValues = ["pair", "symbols"].flatMap(key => q.getAll(key)).filter(value => value.trim());
  const proseValues = ["question", "query", "q", "prompt"].flatMap(key => q.getAll(key)).filter(value => value.trim());
  const selected = String(raw || "").trim() || pairValues[0] || proseValues[0] || "";
  const legValues = keys => keys.flatMap(key => q.getAll(key)).map(value => value.trim()).filter(Boolean);
  const bases = legValues(["base", "from"]), quotes = legValues(["quote", "to"]);
  const base = bases[0], quote = quotes[0];
  const text = referencePairText(selected);
  const known = code => extractPair(code, null, null).base === code;
  const directed = rateDirection(text, known);
  if (!q.has("currency")) {
    const directions = [selected, ...pairValues, ...proseValues].flatMap(value => {
      const t = referencePairText(value), direction = rateDirection(t, known);
      return [...(direction ? [direction] : []), ...knownPairs(t, known).map(([, base, quote]) => ({base, quote}))];
    });
    const isUsdReference = ({base, quote}) =>
      (base === "USD" && ["EUR", "SEK", "CAD"].includes(quote)) ||
      (quote === "USD" && ["EUR", "SEK", "CAD"].includes(base));
    const explicit = directions.find(isUsdReference);
    if (explicit || directed) {
      const chosen = explicit || directed;
      if (directions.some(pair => pair.base !== chosen.base || pair.quote !== chosen.quote) ||
          bases.some(value => value.toUpperCase() !== chosen.base) ||
          quotes.some(value => value.toUpperCase() !== chosen.quote)) {
        throw inputError("The named rate direction disagrees with the pair selectors.");
      }
      return chosen;
    }
    const distinct = values => new Set(values.map(value => value.toUpperCase())).size;
    if (distinct(bases) > 1 || distinct(quotes) > 1) throw inputError("The currency leg selectors disagree.");
    return extractPair(selected, base, quote);
  }
  const currencies = q.getAll("currency").map(value => value.trim().toUpperCase());
  const currency = currencies[0];
  if (currencies.some(value => value !== currency)) throw inputError("Repeated currency selectors disagree.");
  if (!/^[A-Z]{3}$/.test(currency)) throw inputError("currency must be one ISO currency code priced per USD.");
  // rawFrom chooses one alias for legacy use. A supplied canonical currency
  // must also agree with any other explicit pair or direction in the request.
  const matchesCurrency = pair => pair.base === "USD" && pair.quote === currency;
  for (const value of pairValues) {
    const pair = referencePairText(value);
    if (!matchesCurrency(rateDirection(pair, known) || extractPair(pair, null, null))) {
      throw inputError("Explicit pair selectors disagree with the canonical USD/currency request.");
    }
  }
  for (const value of proseValues) {
    const other = referencePairText(value);
    const direction = rateDirection(other, known);
    if ((direction && !matchesCurrency(direction)) || knownPairs(other, known).some(([, baseCode, quoteCode]) => baseCode !== "USD" || quoteCode !== currency)) {
      throw inputError("The named pair disagrees with the canonical USD/currency request.");
    }
  }
  // Never silently prefer the canonical selector over a conflicting native pair.
  if (bases.some(value => value.toUpperCase() !== "USD")) {
    throw inputError("currency requests are USD-based; the base selector disagrees.");
  }
  if (quotes.some(value => value.toUpperCase() !== currency)) {
    throw inputError("currency and quote selectors disagree.");
  }
  if (selected) {
    // A quote-only label supplies no base. Only accept a complete neutral
    // rate request here; directional or additional wording stays strict.
    const quoteOnly = /^\s*(?:(?:PLEASE\s+)?(?:GIVE(?:\s+ME)?|SHOW(?:\s+ME)?|REPORT|PROVIDE)\s+|WHAT\s+IS\s+)?(?:THE\s+)?(?:(?:LATEST|CURRENT)\s+)?([A-Z]{3})\s+(?:EXCHANGE\s+)?RATE\s*[.!?]?\s*$/.exec(text);
    const named = directed || (quoteOnly?.[1] === currency ? {base: "USD", quote: currency} : extractPair(text, null, null));
    if (!matchesCurrency(named)) {
      throw inputError("The named pair disagrees with the canonical USD/currency request.");
    }
  }
  return { base: "USD", quote: currency };
}

export function fxFields(body) {
  const rate = body.mid_price;
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) {
    throw new Error("The public feed did not supply a finite positive exchange rate.");
  }
  // Present one rate as delivered by the source. Do not offer alternative
  // roundings that can be mistaken for different exchange rates.
  const preciseUsdReference = body.base === "USD" && ["EUR", "SEK"].includes(body.quote) &&
    body.bid === null && body.source === "Frankfurter, European Central Bank reference rates" &&
    /^\d{4}-\d{2}-\d{2}$/.test(body.fixing_date || "");
  return {
    ...body,
    ...(preciseUsdReference ? {
      summary: `The published USD/${body.quote} European Central Bank reference fixing is ${rate} ${body.quote} per USD, dated ${body.fixing_date}. This is a daily reference, not a live executable quote; no bid-ask spread is published.`
    } : {}),
    rate,
    rate_unit: `${body.quote} per ${body.base}`,
    fixing_date: body.fixing_date ?? null,
    ...(body.bid === null ? {
      data_notice: body.data_notice || "European Central Bank reference rates are available free of charge at https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml . Frankfurter converts the euro reference fixings to quote per base; USD/EUR is the reciprocal of the published USD per EUR fixing. This is a daily reference fixing, not a live tradable quote."
    } : {}),
    cache_age_seconds: Math.max(0, (Date.now() - Date.parse(body.as_of)) / 1000)
  };
}
