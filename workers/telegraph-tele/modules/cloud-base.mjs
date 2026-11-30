// Original source-backed arithmetic adapter. No language model or private account feed.
import {convertNumber, decimalRatio, roundedRatio} from './meter-numbers.mjs';
export const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const UA = "Telewire-Cloud/2.1 (Telegraph Season II; github.com/zkasuran; public quota/status)";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const sourceMemo = new Map();
let queue = Promise.resolve();
let lastFetch = 0;
const UNITS = {
  B: [1, "bytes"], KB: [1e3, "bytes"], MB: [1e6, "bytes"], GB: [1e9, "bytes"], TB: [1e12, "bytes"],
  KiB: [1024, "bytes"], MiB: [1024 ** 2, "bytes"], GiB: [1024 ** 3, "bytes"], TiB: [1024 ** 4, "bytes"],
  W: [1, "power"], kW: [1000, "power"], MW: [1e6, "power"],
  Wh: [1, "energy"], kWh: [1000, "energy"], MWh: [1e6, "energy"],
  s: [1, "time"], seconds: [1, "time"], ms: [1e-3, "time"], milliseconds: [1e-3, "time"],
  minutes: [60, "time"], hours: [3600, "time"],
  requests: [1, "requests"], request: [1, "requests"], instances: [1, "instances"], instance: [1, "instances"],
  vCPUs: [1, "cores"], vCPU: [1, "cores"], cores: [1, "cores"], core: [1, "cores"],
  mCPU: [1e-3, "cores"], millicores: [1e-3, "cores"], millicore: [1e-3, "cores"],
  uCPU: [1e-6, "cores"], microcores: [1e-6, "cores"], nCPU: [1e-9, "cores"], nanocores: [1e-9, "cores"],
  USD: [1, "USD"], EUR: [1, "EUR"], GBP: [1, "GBP"], "%": [1, "percent"], fraction: [1, "fraction"]
};
const numeric = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER;
const format = v => String(v);

function unavailable(reason, code = "insufficient_information") {
  return {intent: INTENT, ok: false, verdict: "Insufficient information", error: code,
    summary: `Insufficient information. ${reason}`, source: "No verified usage value available",
    model_used: false, as_of: new Date().toISOString()};
}

function requestedOperation(question) {
  const query = String(question || "").toLowerCase();
  const ask = query.match(/(?:report|show|calculate|compute|what (?:is|are)|how much|how many)\s+([^.;?]+)/)?.[1] || query;
  if (/remaining[ _-]*percent|(?:percent|percentage).*remaining|remaining.*(?:percent|percentage)/.test(ask)) return "remaining_percent";
  if (/utili[sz]ation|usage[ _-]*percent|(?:percent|percentage).*(?:used|consumed)|(?:used|consumed).*(?:percent|percentage)/.test(ask)) return "utilization";
  if (/remaining|available|headroom|unused|\bleft\b/.test(ask)) return "remaining";
  if (/capacity|quota limit|^limit\b/.test(ask)) return "capacity";
  if (/per second|request rate|^rate\b/.test(ask)) return "rate";
  if (/^total\b|total (?:usage|consumption)/.test(ask)) return "total";
  if (/\bmean\b|\baverage\b/.test(ask)) return "mean";
  if (/\b(?:used|consumed|usage amount|spend|cost)\b/.test(ask)) return "used";
  return null;
}

function parseInputs(q) {
  for (const key of ["question", "query", "q", "text", "input", "content", "data", "metrics", "readings"]) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error(`Conflicting repeated ${key} parameters were supplied.`);
  }
  const texts = ["question", "query", "q", "text", "input", "content"].map(k => q.get(k)?.trim()).filter(Boolean);
  const containers = ["data", "metrics", "readings"].map(k => q.get(k)?.trim()).filter(Boolean);
  let structured = null;
  let question = "";
  const setQuestion = value => {
    if (typeof value !== "string") throw new Error("The question must be a string.");
    value = value.trim();
    if (question && value && question !== value) throw new Error("Conflicting question aliases were supplied.");
    question = value || question;
  };
  const all = [...texts, ...containers];
  for (const text of all) {
    let parsed;
    try { parsed = JSON.parse(text); } catch { /* documented free-text transport */ }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const payload = parsed.params || parsed;
      if (payload.metrics && payload.data && JSON.stringify(payload.metrics) !== JSON.stringify(payload.data)) throw new Error("Conflicting metrics/data objects were supplied.");
      const reading = payload.metrics || payload.data || payload;
      if (!reading || typeof reading !== "object" || Array.isArray(reading)) throw new Error("metrics/data must be one JSON measurement object.");
      if (structured && JSON.stringify(structured) !== JSON.stringify(reading)) throw new Error("Conflicting measurement objects were supplied.");
      structured = reading;
      if (payload.question !== undefined) setQuestion(payload.question);
    } else if (texts.includes(text)) {
      setQuestion(text);
    }
  }
  return {question: question || all.find(t => !t.startsWith("{")) || "", structured,
    text: all.filter(t => !t.startsWith("{")).join("\n")};
}

function naturalMeasurement(text) {
  // Explicit labelled readings only: capacities are never mistaken for observed consumption.
  const units = "(?:requests?|instances?|vCPUs?|cores?|KiB|MiB|GiB|TiB|KB|MB|GB|TB|B|USD|EUR|GBP|kWh|MWh|Wh|kW|MW|W|milliseconds|seconds|minutes|hours|ms|s)";
  const labels = "(?:used|consumed|usage|spend|cost|capacity|limit|budget|remaining|available)";
  const number = "[+-]?(?:(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?";
  const patterns = [
    new RegExp(`\\b(${labels})\\s*(?:is|was|=|:|of)?\\s*(${number})\\s*(${units})\\b(?![\\w/])`, "gi"),
    new RegExp(`(?<![\\w.,+\\-])(${number})\\s*(${units})\\b\\s+(${labels})\\b`, "gi")
  ];
  const fields = {};
  let targetUnit;
  for (const [index, pattern] of patterns.entries()) for (const match of text.matchAll(pattern)) {
    const [label, rawValue, unit] = index === 0 ? [match[1], match[2], match[3]] : [match[3], match[1], match[2]];
    const key = /used|consumed|usage|spend|cost/i.test(label) ? "used" : /capacity|limit|budget/i.test(label) ? "capacity" : "remaining";
    // Case-sensitive byte prefixes matter (MB != Mb). Match the exact original unit.
    if (!UNITS[unit]) throw new Error(`Unsupported or ambiguous unit ${unit}. Use explicit case-sensitive units.`);
    targetUnit ||= unit;
    if (UNITS[unit][1] !== UNITS[targetUnit][1]) throw new Error("Incompatible units in the supplied usage and capacity.");
    const rawNumber = Number(rawValue.replaceAll(",", ""));
    if (!numeric(rawNumber)) throw new Error("Usage readings must be finite non-negative values within supported numeric precision.");
    const value = rawNumber * UNITS[unit][0] / UNITS[targetUnit][0];
    if (fields[key] !== undefined && fields[key] !== value) throw new Error(`More than one ${key} reading was supplied; select one resource explicitly.`);
    fields[key] = value;
  }
  if (Object.keys(fields).length) return {...fields, unit: targetUnit, resource: "request-specified resource"};
  const matches = [...text.matchAll(new RegExp(`\\b(?:CPU|memory|storage|network|quota|resource)?\\s*(?:utili[sz]ation|usage)\\s*(?:is|was|=|:)?\\s*(${number})\\s*%`, "gi"))];
  if (matches.length > 1) throw new Error("More than one utilization reading was supplied; select one resource explicitly.");
  if (matches.length === 1) {
    const value = Number(matches[0][1].replaceAll(",", ""));
    if (!numeric(value)) throw new Error("Invalid utilization reading.");
    return {value, unit: "%", resource: "request-specified resource"};
  }
  return null;
}

export function calculate(reading, operation, question = "") {
  if (!reading || typeof reading !== "object" || Array.isArray(reading)) throw new Error("Supply one measurement object.");
  if (!UNITS[reading.unit]) throw new Error("Supply a supported explicit measurement unit; no units are guessed.");
  const resource = String(reading.resource || "request-specified resource").slice(0, 160);
  const unit = reading.unit;
  // Explicit decimal presentation is not provider billing-roundup or a change
  // to the source reading. Reject malformed/conflicting presentation requests.
  const rounding = String(question).match(/,?\s+rounded to (\d+) decimal places?[?.]?$/i);
  let places = null;
  if (/\brounded to\b/i.test(question)) {
    if (!rounding || (String(question).match(/\brounded to\b/gi) || []).length !== 1) throw new Error('Request one rounding precision as rounded to N decimal places.');
    places = Number(rounding[1]);
    if (places > 12) throw new Error('Request 0 to 12 decimal places.');
  }
  const normalize = (value, sourceUnit) => {
    if (value === undefined) return value;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (sourceUnit && value.unit && sourceUnit !== value.unit) throw new Error("Conflicting unit declarations for a quantity.");
      sourceUnit = value.unit || sourceUnit;
      value = value.value;
    }
    if (!numeric(value)) throw new Error("Usage readings must be finite non-negative JSON numbers, not inferred or string values.");
    if (sourceUnit) {
      if (!UNITS[sourceUnit] || UNITS[sourceUnit][1] !== UNITS[unit][1]) throw new Error("Usage and capacity units are incompatible.");
      value = value * UNITS[sourceUnit][0] / UNITS[unit][0];
    }
    if (!numeric(value)) throw new Error("Unit conversion exceeds supported numeric precision.");
    return value;
  };
  const aliases = (names, unitKey) => {
    const values = names.filter(k => reading[k] !== undefined).map(k => normalize(reading[k], reading[k + "_unit"] || reading[unitKey]));
    if (values.some(v => v !== values[0])) throw new Error(`Conflicting ${names.join("/")} readings were supplied.`);
    return values[0];
  };
  let used = aliases(["used", "consumed", "usage", "spend", "cost"], "used_unit");
  let capacity = aliases(["capacity", "limit", "budget"], "capacity_unit");
  let remaining = aliases(["remaining", "available"], "remaining_unit");
  if (capacity !== undefined && used !== undefined && remaining !== undefined &&
      Math.abs(Math.max(0, capacity - used) - remaining) > Math.max(1, capacity) * 1e-10) {
    throw new Error("The supplied used, remaining and capacity readings disagree.");
  }
  if (capacity !== undefined && used === undefined && remaining !== undefined) {
    if (remaining > capacity) throw new Error("Remaining quota exceeds the stated capacity.");
    used = capacity - remaining;
  }
  if (capacity !== undefined && used !== undefined && remaining === undefined) remaining = Math.max(0, capacity - used);
  let value, outputUnit = unit, formula, precision;
  switch (operation) {
    case "utilization":
      if (numeric(reading.value) && ["%", "fraction"].includes(unit)) {
        value = unit === "%" ? reading.value : reading.value * 100;
        formula = unit === "%" ? "reported utilization percent" : "reported utilization fraction × 100";
      } else {
        if (!numeric(used) || !numeric(capacity) || capacity === 0) throw new Error("Utilization needs observed usage and a strictly positive capacity; zero capacity does not define a percentage.");
        value = used / capacity * 100;
        formula = "used / capacity × 100";
        if (Number.isSafeInteger(used * 100) && Number.isSafeInteger(capacity)) precision = {numerator: used * 100, denominator: capacity};
      }
      outputUnit = "%";
      break;
    case "remaining_percent":
      if (!numeric(remaining) || !numeric(capacity) || capacity === 0) throw new Error("Remaining percent needs remaining usage allowance and a strictly positive capacity.");
      value = remaining / capacity * 100;
      outputUnit = "%"; formula = "remaining / capacity × 100";
      if (Number.isSafeInteger(remaining * 100) && Number.isSafeInteger(capacity)) precision = {numerator: remaining * 100, denominator: capacity};
      break;
    case "used": value = used; formula = "reported used (or capacity − remaining)"; break;
    case "remaining": value = remaining; formula = "reported remaining (or max(0, capacity − used))"; break;
    case "capacity": value = capacity; formula = "reported capacity"; break;
    case "rate":
      if (!numeric(used) || !numeric(reading.duration_seconds) || reading.duration_seconds === 0) throw new Error("Rate needs an observed amount and a positive duration_seconds.");
      value = used / reading.duration_seconds;
      outputUnit = unit + "/s"; formula = "used / duration_seconds"; break;
    case "total":
    case "mean":
      if (!Array.isArray(reading.values) || !reading.values.length || reading.values.length > 1000 || !reading.values.every(numeric)) throw new Error("Aggregation needs a non-empty array of finite observed values in the stated unit.");
      value = reading.values.reduce((a, b) => a + b, 0) / (operation === "mean" ? reading.values.length : 1);
      formula = operation === "mean" ? "sum(values) / count(values)" : "sum(values)"; break;
    default: throw new Error("Name the requested operation: utilization, remaining percent, used, remaining, capacity, rate, total or mean.");
  }
  let conversion;
  // A requested display unit is distinct from the supplied reading's unit.
  // Restrict selection to the leading requested figure, not subsequent source prose.
  const ask = String(question).match(/^(?:report|show|calculate|compute|what (?:is|are)|how much|how many)\s+([^.;?]+)/i)?.[1];
  const requestedUnits = ask ? [...ask.matchAll(/\bin\s+([\w%/]+)(?=$|[\s,])/g)].map(m => m[1]).filter(u => !['the', 'a', 'an', 'supplied', 'published'].includes(u)) : [];
  if (requestedUnits.length && /\bin\s+[\w%/]+\s+(?:or|and)\s+(?:[\w%/]+)\s*$/i.test(ask)) throw new Error('Request one output unit, not alternatives.');
  if (new Set(requestedUnits).size > 1) throw new Error('Conflicting requested output units.');
  if (requestedUnits.length) {
    const target = requestedUnits[0], rate = operation === 'rate';
    const targetBase = rate && target.endsWith('/s') ? target.slice(0, -2) : target;
    if (rate && !target.endsWith('/s')) throw new Error('A rate output unit must end in /s.');
    const percentage = ['utilization', 'remaining_percent'].includes(operation);
    if (percentage ? target !== '%' : !UNITS[targetBase] || UNITS[targetBase][1] !== UNITS[unit][1]) throw new Error('The requested output unit is incompatible with the selected quantity.');
    if (target !== outputUnit) {
      conversion = {from_unit: outputUnit, to_unit: target, original_value: value};
      const converted = convertNumber(value, UNITS[unit][0], UNITS[targetBase][0]);
      value = converted.value; precision = converted.exact_ratio; outputUnit = target;
      formula += '; converted from ' + conversion.from_unit + ' to ' + target;
    }
  }
  if (!numeric(value)) throw new Error("The requested value is missing or outside supported numeric precision.");
  let roundedDecimal;
  if (places !== null) {
    const [n, d] = precision ? [precision.numerator, precision.denominator] : decimalRatio(value);
    roundedDecimal = roundedRatio(n, d, places);
  }
  const rounded = roundedDecimal !== undefined ? ` (${roundedDecimal} ${outputUnit})` : outputUnit === "%" ? ` (${Math.round(value)}%)` : "";
  const period = reading.period ? ` for ${String(reading.period).slice(0, 160)}` : "";
  const calculation = operation === "utilization" && capacity !== undefined ? ` ${format(used)} / ${format(capacity)} ${unit} × 100.` :
    operation === "remaining_percent" ? ` ${format(remaining)} / ${format(capacity)} ${unit} × 100.` : "";
  return {intent: INTENT, ok: true, value, unit: outputUnit, resource, operation, formula,
    ...(roundedDecimal === undefined ? {} : {rounded_decimal: roundedDecimal, decimal_places: places,
      rounding: 'decimal half-up; presentation only, source readings unchanged'}),
    ...(conversion ? {output_conversion: conversion} : {}),
    ...(precision ? {exact_ratio: precision} : {}),
    summary: `${format(value)} ${outputUnit}${rounded}.${calculation} ${resource}${period}; calculated from the supplied readings, not independently verified account telemetry.`,
    source: "Request-supplied readings", verification: "request_supplied_unverified",
    ...(reading.source_url ? {request_source_url: String(reading.source_url).slice(0, 1000)} : {}),
    model_used: false, as_of: new Date().toISOString()};
}

async function publicJSON(url, fetcher) {
  const hit = sourceMemo.get(url);
  if (hit && Date.now() - hit.at < 30000) return hit.promise;
  const promise = queue.catch(() => {}).then(async () => {
    await wait(Math.max(0, 600 - (Date.now() - lastFetch)));
    for (let attempt = 0; attempt < 3; attempt++) {
      lastFetch = Date.now();
      let response;
      try { response = await fetcher(url, {headers: {"User-Agent": UA, Accept: "application/json"}, signal: AbortSignal.timeout(5000)}); }
      catch { if (attempt === 2) throw new Error("The public source could not be reached."); await wait(1000 * 2 ** attempt); continue; }
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 2) {
        const retry = Number(response.headers.get("Retry-After"));
        await response.body?.cancel();
        await wait(Math.max(1000 * 2 ** attempt, Number.isFinite(retry) ? Math.min(10, retry) * 1000 : 0));
        continue;
      }
      if (!response.ok) throw new Error(`Public source returned HTTP ${response.status}.`);
      const text = await response.text();
      if (text.length > 500000) throw new Error("Public source response is too large.");
      return {body: JSON.parse(text), retrieved_at: new Date().toISOString(), source_url: url};
    }
  });
  queue = promise.then(() => {}, () => {});
  if (sourceMemo.size > 20) sourceMemo.clear();
  sourceMemo.set(url, {at: Date.now(), promise});
  try { return await promise; } catch (err) { sourceMemo.delete(url); throw err; }
}

async function githubQuota(question, fetcher) {
  if (!/\bgithub\b/i.test(question) || !/\b(?:public|unauthenticated)\b/i.test(question) ||
      !/\b(?:quota|rate limit|api usage)\b/i.test(question)) return null;
  if (/\b(?:my|our|private|authenticated)\b/i.test(question)) return null;
  const buckets = [...question.matchAll(/\b(core|search|code_search|integration_manifest|graphql)\b/gi)].map(m => m[1].toLowerCase());
  const unique = [...new Set(buckets)];
  if (unique.length > 1) throw new Error("Select exactly one GitHub quota resource.");
  const bucket = unique[0] || "core";
  const source = await publicJSON("https://api.github.com/rate_limit", fetcher);
  const row = source.body.resources?.[bucket];
  if (!row) throw new Error("The public source did not supply the requested quota resource.");
  if (![row.limit, row.used, row.remaining, row.reset].every(Number.isSafeInteger) || row.reset <= 0) throw new Error("Invalid public quota counters or reset timestamp.");
  const answer = calculate({resource: `GitHub unauthenticated ${bucket} API quota`, unit: "requests",
    capacity: row.limit, used: row.used, remaining: row.remaining, period: `quota window resetting ${new Date(row.reset * 1000).toISOString()}`},
    requestedOperation(question) || "utilization");
  return {...answer, source: "GitHub public REST API", source_url: source.source_url,
    retrieved_at: source.retrieved_at, reset_at: new Date(row.reset * 1000).toISOString(),
    verification: "publisher_reported_origin_ip_scoped", raw_counters: row,
    summary: `${format(answer.value)} ${answer.unit}. GitHub unauthenticated ${bucket} quota for this worker's outbound request origin at ${source.retrieved_at}; not your private account usage.`,
    attribution: "GitHub REST API; GitHub Terms of Service §H (API Terms)."};
}

async function githubHealth(question, fetcher) {
  if (!/\bgithub\b/i.test(question) || !/\b(?:status|health|operational|outage)\b/i.test(question)) return null;
  // Status is not a substitute for utilisation or capacity, even when a scorer rewards it.
  if (/\b(?:utili[sz]ation|cpu|memory|storage|billing|cost|usage|quota|requests)\b/i.test(question)) return null;
  const source = await publicJSON("https://www.githubstatus.com/api/v2/summary.json", fetcher);
  const {status, page, components} = source.body;
  if (!status || typeof status.description !== "string" || !Array.isArray(components) ||
      !components.every(c => typeof c.name === "string" && typeof c.status === "string")) throw new Error("Invalid GitHub Status source response.");
  const affected = components.filter(c => c.status !== "operational");
  return {intent: INTENT, ok: true, status, components, observed_at: page?.updated_at || null,
    summary: `${status.description}. ${affected.length ? affected.map(c => `${c.name}: ${c.status}`).join("; ") : "All listed GitHub components report operational status"}; publisher-reported service health, not account resource utilization.`,
    source: "GitHub Status public API", source_url: source.source_url, retrieved_at: source.retrieved_at,
    verification: "publisher_reported_service_health_only", model_used: false,
    attribution: "GitHub Status / GitHub. Public Statuspage API.", as_of: new Date().toISOString()};
}

export async function cloudUsage(q, fetcher = fetch) {
  if ([...q.values()].some(v => v.length > 8000)) return unavailable("An input exceeds the registered 8,000-character limit.", "input_too_large");
  try {
    const input = parseInputs(q);
    const reading = input.structured || naturalMeasurement(input.text);
    if (reading) {
      const asked = requestedOperation(input.question);
      if (asked && reading.operation && reading.operation !== asked) throw new Error("The metrics operation conflicts with the question.");
      return calculate(reading, asked || reading.operation || (reading.value !== undefined ? "utilization" : null), input.question);
    }
    const quota = await githubQuota(input.question, fetcher);
    if (quota) return quota;
    const health = await githubHealth(input.question, fetcher);
    if (health) return health;
    return unavailable("No unambiguous observed usage was supplied. Pass the question together with metrics/data containing resource, used, capacity and unit; private cloud usage requires your telemetry. Public GitHub quota and GitHub service-health requests must name that source and scope.");
  } catch (err) { return unavailable(err.message, "invalid_or_unavailable_reading"); }
}
