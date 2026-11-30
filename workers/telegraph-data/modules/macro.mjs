// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// World Bank facts only. Explicit dates select that observation, never MRV.
const WB = "https://api.worldbank.org/v2";
const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim().replace(/^the /, "");
const escapeRE = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function requestedYear(explicit, text, prose) {
  if (Array.isArray(explicit)) {
    if (new Set(explicit).size > 1) return { error: "Conflicting year parameters; supply one observation year." };
    explicit = explicit[0];
  }
  const yearTokens = input => String(input || "").match(/\b(?:19\d{2}|20\d{2}|2100)\b/g) || [];
  if (explicit != null && explicit !== "") {
    if (!/^\d{4}$/.test(String(explicit)) || Number(explicit) < 1960 || Number(explicit) > 2100) {
      return { error: "Year must be an integer from 1960 through 2100." };
    }
    if (yearTokens(prose).some(year => year !== String(explicit))) {
      return { error: "The requested observation year conflicts with the year parameter." };
    }
    return { year: String(explicit) };
  }
  const years = [...new Set(yearTokens(text))];
  if (years.length > 1) return { error: "Specify one observation year; a multi-year request is ambiguous." };
  if (years.length === 1) {
    if (Number(years[0]) < 1960) return { error: "Year must be from 1960 through 2100." };
    return { year: years[0] };
  }
  if (/\blast year\b/i.test(text)) return { year: String(new Date().getUTCFullYear() - 1) };
  if (/\bthis year\b/i.test(text)) return { year: String(new Date().getUTCFullYear()) };
  return { year: null };
}

function countryPair(input, rows, aliases) {
  // A display label is usable only when the name and code independently
  // resolve to the same single catalog row. Do not discard qualifiers.
  if (input.length > 256) return null;
  const pair = /^(.+?)\s*\(([a-z]{2,3})\)$/.exec(input);
  if (!pair) return null;
  const name = pair[1].trim();
  const alias = Object.hasOwn(aliases, name) ? aliases[name][0] : null;
  const named = rows.filter(r => name === norm(r.name) || alias === r.id);
  const coded = rows.filter(r => pair[2] === norm(r.id) || pair[2] === norm(r.iso2Code));
  return named.length === 1 && coded.length === 1 && named[0] === coded[0] ? named[0] : null;
}

async function countryFor(country, text, io) {
  if (!country && String(text || "").length > 4096) return null;
  const data = await io.cachedFeed("macro:countries", 86400000, () => io.fetchJson(`${WB}/country?format=json&per_page=400`, 10000));
  const rows = Array.isArray(data?.[1]) ? data[1] : [];
  if (!rows.length) throw new Error("World Bank country catalog unavailable");
  const matches = new Map();
  const aliases = io.countries;
  if (country) {
    const input = norm(country);
    const alias = aliases[input]?.[0];
    return rows.find(r => input === norm(r.name) || input === norm(r.id) || input === norm(r.iso2Code) || alias === r.id) || countryPair(input, rows, aliases);
  }
  const input = norm(text);
  const spans = [];
  function collectName(label, row) {
    if (!label) return;
    for (const hit of input.matchAll(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escapeRE(label)}(?![\\p{L}\\p{M}\\p{N}])`, 'gu'))) {
      spans.push({ start: hit.index, end: hit.index + hit[0].length, row });
    }
  }
  for (const [alias, [id]] of Object.entries(aliases)) {
    const row = rows.find(r => r.id === id);
    if (row) collectName(alias, row);
  }
  for (const row of rows) {
    collectName(norm(row.name), row);
    // ISO codes in prose must be uppercase; "and" is not Andorra.
    const codes = [row.id, row.iso2Code].filter(c => c && c.length >= 2);
    if (codes.some(c => new RegExp(`(^|[^A-Za-z])${escapeRE(c)}([^A-Za-z]|$)`).test(String(text)))) matches.set(row.id, row);
  }
  // Prefer a longer country name only at the same mention. An independently
  // named country elsewhere or a same-span alias conflict is still ambiguous.
  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  let widest = null;
  for (const span of spans) {
    if (widest && span.end <= widest.end && (span.start !== widest.start || span.end !== widest.end)) continue;
    matches.set(span.row.id, span.row);
    widest = span;
  }
  return matches.size === 1 ? [...matches.values()][0] : null;
}

export async function getMacro(raw, indicator, country, year, io) {
  const text = [raw, indicator].filter(Boolean).join(" ");
  const exact = String(indicator || "").trim().toUpperCase();
  const ind = io.indicators.find(i => i.code === exact) || io.pickIndicator(indicator || text);
  const base = { intent: "MACRO_ECONOMIC_INDICATOR", indicator: ind?.name || indicator || null,
    indicator_code: ind?.code || null, country: country || null, country_code: null,
    value: null, rate_pct: null, year: null, unit: ind?.kind === "pct" ? "percent" : null,
    frequency: "annual", source: "World Bank World Development Indicators",
    attribution: `The World Bank: World Development Indicators${ind?.code === "SL.UEM.TOTL.ZS" ? ": ILO Modelled Estimates database (ILOEST), International Labour Organization (ILO)" : ""}. CC BY 4.0. Values selected and formatted; observation values unchanged. https://data.worldbank.org/summary-terms-of-use`,
    as_of: new Date().toISOString() };
  const refused = (summary, status = "invalid_request") => ({ ...base, summary, answer: summary,
    verdict: status, confidence: 0.4 });
  if (!ind) return refused("Name a supported macroeconomic indicator; no series was guessed.");
  const when = requestedYear(year, text, raw === indicator ? null : raw);
  if (when.error) return refused(when.error);
  base.requested_year = when.year;
  if (when.year && Number(when.year) > new Date().getUTCFullYear()) {
    return refused(`No historical observation is asserted for future year ${when.year}; this endpoint does not forecast.`, "not_available");
  }
  const c = await countryFor(country, text, io);
  if (!c) return refused(`The country ${country ? JSON.stringify(country) : "in this question"} was not resolved unambiguously in the World Bank catalog; no other country was substituted.`);
  base.country = c.name;
  base.country_code = c.id;
  const params = new URLSearchParams({ format: "json", per_page: "5" });
  if (when.year) params.set("date", when.year);
  else params.set("mrnev", "5");
  const sourceUrl = `${WB}/country/${encodeURIComponent(c.id)}/indicator/${ind.code}?${params}`;
  base.source_url = sourceUrl;
  base.observation_url = `https://data.worldbank.org/indicator/${ind.code}?locations=${c.iso2Code}`;
  // Cache public annual source data, including failures only for this call.
  // Return a fresh checked timestamp and the actual source-read time separately.
  const snapshot = await io.cachedFeed("macro:data:" + sourceUrl, 300000, async () => {
    let data;
    for (let attempt = 0; attempt < 2; attempt++) {
      try { data = await io.fetchJson(sourceUrl, 10000); break; }
      catch (error) {
        if (attempt) throw error;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    if (!Array.isArray(data) || !Array.isArray(data[1])) throw new Error("World Bank response did not contain observations");
    return { data, fetched_at: new Date().toISOString() };
  });
  if (!snapshot) return refused(`The World Bank source for ${ind.name} in ${c.name} could not be read; no value is asserted.`, "unknown");
  base.source_fetched_at = snapshot.fetched_at;
  base.dataset_last_updated = snapshot.data[0]?.lastupdated || null;
  const points = snapshot.data[1].filter(p => p && typeof p.value === "number" && Number.isFinite(p.value) &&
    p.indicator?.id === ind.code && p.countryiso3code === c.id && (!when.year || p.date === when.year))
    .sort((a, b) => Number(b.date) - Number(a.date));
  const observation = points[0];
  if (!observation) return refused(`World Bank ${ind.code} has no reported value for ${c.name}${when.year ? ` in ${when.year}` : " in the recent observations"}; no year or value was substituted.`, "not_available");
  base.value = observation.value;
  base.year = observation.date;
  base.indicator = observation.indicator.value || ind.name;
  if (ind.code === "SL.UEM.TOTL.ZS") {
    if (base.value < 0 || base.value > 100) throw new Error("Out-of-range unemployment observation");
    base.rate_pct = base.value;
  }
  base.unit = ind.kind === "pct" ? "percent" : ind.kind === "usd" ? "current US dollars" : ind.kind === "years" ? "years" : "people";
  const valueText = ind.kind === "pct" ? `${base.value}%` : ind.kind === "usd" ? `${base.value.toLocaleString("en-US")} current US dollars` : `${base.value} ${base.unit}`;
  const summary = `${base.indicator} for ${c.name} (${c.id}) was ${valueText} in ${base.year}, according to World Bank Open Data (${ind.code}, annual series).`;
  return { ...base, summary, answer: summary, verdict: "reported", confidence: 0.95,
    prior_year: when.year ? null : points[1]?.date || null,
    prior_value: when.year ? null : points[1]?.value ?? null,
    readings: `${ind.code}: ${base.value} ${base.unit} for ${c.id} in ${base.year}; source ${sourceUrl}; dataset updated ${base.dataset_last_updated || "not stated"}.` };
}
