// Cloud-only extension of the downloaded, immutable revision-2 arithmetic engine.
// All outputs are deterministic request arithmetic or attributed publisher facts.
import {cloudUsage as baselineCloudUsage, calculate} from "./cloud-base.mjs";

const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const ALIASES = ["question", "query", "q", "text", "input", "content"];
const CONTAINERS = ["data", "metrics", "readings"];
const UNITS = ["requests", "request", "instances", "instance", "vCPUs", "vCPU", "cores", "core",
  "KiB", "MiB", "GiB", "TiB", "KB", "MB", "GB", "TB", "B", "USD", "EUR", "GBP",
  "kWh", "MWh", "Wh", "kW", "MW", "W", "milliseconds", "seconds", "minutes", "hours", "ms", "s"];
const UNIT = `(?:${UNITS.join("|")})`;
const NUMBER = "[+-]?(?:(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?";
const LABEL = "(?:used|consumed|remaining|available|unused)";
const JOIN = "(?:out\\s+of|of|/)";

function unavailable(reason) {
  return {intent: INTENT, ok: false, verdict: "Insufficient information", error: "invalid_or_unavailable_reading",
    summary: `Insufficient information. ${reason}`, source: "No verified usage value available",
    model_used: false, as_of: new Date().toISOString()};
}

function equal(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a).sort();
  return keys.join("\0") === Object.keys(b).sort().join("\0") && keys.every(k => equal(a[k], b[k]));
}

// Canonical transport aliases are equally valid inside a JSON envelope. Objects
// differing only in key order represent the same reading, not a conflict.
function envelope(q) {
  const normalized = new URLSearchParams(q);
  let question = null, reading = null;
  const setQuestion = value => {
    if (typeof value !== "string") throw new Error("The question must be a string.");
    value = value.trim();
    if (question !== null && value && question !== value) throw new Error("Conflicting question aliases were supplied.");
    if (value) question = value;
  };
  for (const key of [...ALIASES, ...CONTAINERS]) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error(`Conflicting repeated ${key} parameters were supplied.`);
    const value = q.get(key)?.trim();
    if (!value) continue;
    let parsed;
    try { parsed = JSON.parse(value); } catch {
      if (/^[{[]/.test(value)) throw new Error("The supplied JSON envelope is malformed.");
    }
    if (parsed && typeof parsed === "object") {
      if (Array.isArray(parsed)) throw new Error("Supply one measurement object, not a batch.");
      const payload = parsed.params ?? parsed;
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("params must be a JSON object.");
      for (const alias of ALIASES) if (payload[alias] !== undefined) setQuestion(payload[alias]);
      const candidates = CONTAINERS.filter(k => payload[k] !== undefined).map(k => payload[k]);
      if (candidates.some(v => !v || typeof v !== "object" || Array.isArray(v))) throw new Error("metrics/data must be one JSON measurement object.");
      if (candidates.some(v => !equal(v, candidates[0]))) throw new Error("Conflicting metrics/data objects were supplied.");
      const row = candidates[0] || (Object.keys(payload).some(k => !ALIASES.includes(k)) ? payload : null);
      if (reading && row && !equal(reading, row)) throw new Error("Conflicting measurement objects were supplied.");
      reading ||= row;
      normalized.delete(key);
    } else if (ALIASES.includes(key)) setQuestion(value);
  }
  if (question !== null) {
    for (const alias of ALIASES) normalized.delete(alias);
    normalized.set("question", question);
  }
  if (reading) {
    for (const key of CONTAINERS) normalized.delete(key);
    normalized.set("metrics", JSON.stringify(reading));
  }
  return {normalized, question: question || [...q.values()].find(v => !v.trim().startsWith("{")) || "", reading};
}

function ratioReading(text) {
  const patterns = [
    // Used 6 of 60 requests; consumed 6 requests out of 60 requests.
    new RegExp(`\\b(?<label>${LABEL})\\s*(?:is|was|=|:)?\\s*(?<n>${NUMBER})\\s*(?<nu>${UNIT})?\\s*${JOIN}\\s*(?<d>${NUMBER})\\s*(?<du>${UNIT})\\b(?![\\w/])`, "gi"),
    // 6 requests used out of 60 requests.
    new RegExp(`(?<![\\w.,+\\-])(?<n>${NUMBER})\\s*(?<nu>${UNIT})\\s+(?<label>${LABEL})\\s+${JOIN}\\s*(?<d>${NUMBER})\\s*(?<du>${UNIT})?\\b(?![\\w/])`, "gi"),
    // 6/60 requests used; 54 of 60 requests remaining.
    new RegExp(`(?<![\\w.,+\\-])(?<n>${NUMBER})\\s*(?<nu>${UNIT})?\\s*${JOIN}\\s*(?<d>${NUMBER})\\s*(?<du>${UNIT})\\s+(?<label>${LABEL})\\b`, "gi")
  ];
  const matches = patterns.flatMap(p => [...text.matchAll(p)]);
  if (!matches.length) return null;
  let selected;
  for (const match of matches) {
    const {label, n, nu, d, du} = match.groups;
    const numeratorUnit = nu || du, denominatorUnit = du || nu;
    if (!UNITS.includes(numeratorUnit) || !UNITS.includes(denominatorUnit)) throw new Error("Ratio units must be explicit and case-sensitive.");
    const value = Number(n.replaceAll(",", "")), capacity = Number(d.replaceAll(",", ""));
    if (![value, capacity].every(v => Number.isFinite(v) && v >= 0 && v <= Number.MAX_SAFE_INTEGER)) throw new Error("Ratio readings must be finite non-negative numbers within supported precision.");
    const kind = /^(?:used|consumed)$/i.test(label) ? "used" : "remaining";
    const row = {resource: "request-specified resource", unit: denominatorUnit, capacity,
      [kind]: {value, unit: numeratorUnit}};
    // Let the immutable dimensional arithmetic engine check mixed units.
    const check = calculate(row, kind);
    if (selected && (check.value !== selected.check.value || check.unit !== selected.check.unit || capacity !== selected.row.capacity || kind !== selected.kind)) throw new Error("More than one ratio was supplied; select one resource explicitly.");
    selected = {row, check, kind, match};
  }
  // Explicit labelled readings outside the ratio must agree with its operands.
  // A partially parsed conflicting value must not be hidden by the new grammar.
  const rest = matches.reduce((s, m) => s.replace(m[0], " "), text);
  if (new RegExp(`\\b(?:used|consumed|usage|capacity|limit|budget|remaining|available|unused)\\s*(?:is|was|=|:)?\\s*${NUMBER}|${NUMBER}\\s*${UNIT}\\s+(?:used|consumed|capacity|limit|remaining|available|unused)\\b`, "i").test(rest)) {
    throw new Error("A ratio and additional labelled readings were supplied; use one structured measurement object to make their consistency explicit.");
  }
  return selected.row;
}

function decorate(answer, reading) {
  if (!answer.ok || !reading) return answer;
  const timestamp = reading.observed_at ?? reading.as_of ?? reading.timestamp;
  if (timestamp !== undefined) {
    if (typeof timestamp !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) || !Number.isFinite(Date.parse(timestamp))) {
      return unavailable("A supplied observation timestamp must be an explicit RFC3339 string.");
    }
    answer.observed_at = timestamp;
  }
  answer.inputs = Object.fromEntries(["used", "consumed", "capacity", "limit", "remaining", "available", "unit"].filter(k => reading[k] !== undefined).map(k => [k, reading[k]]));
  return answer;
}

export async function cloudUsage(q, fetcher = fetch) {
  if ([...q.values()].some(v => v.length > 8000)) return baselineCloudUsage(q, fetcher);
  try {
    const {normalized, question, reading} = envelope(q);
    const text = [...normalized.values()].filter(v => !v.trim().startsWith("{")).join("\n");
    const ratio = ratioReading(text);
    if (ratio && reading) throw new Error("A ratio and separate structured readings were supplied; select one authoritative measurement object.");
    if (ratio) {
      for (const key of [...ALIASES, ...CONTAINERS]) normalized.delete(key);
      normalized.set("question", question);
      normalized.set("metrics", JSON.stringify(ratio));
    }
    // Recognize the publisher's resource name without confusing code-search
    // quota counters with the separate search resource.
    if (!reading && !ratio && /\bgithub\b/i.test(question) && /\bcode[ -]search\b/i.test(question)) {
      normalized.set("question", question.replace(/\bcode[ -]search\b/gi, "code_search"));
    }
    const answer = await baselineCloudUsage(normalized, fetcher);
    return decorate(answer, reading || ratio);
  } catch (err) { return unavailable(err.message); }
}
