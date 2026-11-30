// Original v5 transport/selection extension. Existing v4 engines stay byte-identical.
import {cloudUsage as version4} from "./cloud-v4.mjs";
import {traceUsage} from "./trace.mjs";

const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const QUESTIONS = ["question", "query", "q", "text", "input", "content"];
const DATA = ["data", "metrics", "readings"];
const KEYS = [...QUESTIONS, ...DATA];
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const same = (a, b) => {
  if (a === b) return true;
  if (!object(a) || !object(b)) return false;
  const keys = Object.keys(a).sort();
  return keys.join("\0") === Object.keys(b).sort().join("\0") && keys.every(k => same(a[k], b[k]));
};
const missing = reason => ({intent: INTENT, ok: false, verdict: "Insufficient information",
  error: "invalid_or_unavailable_reading", summary: `Insufficient information. ${reason}`,
  source: "No verified usage value available", model_used: false, as_of: new Date().toISOString()});

function envelope(q) {
  let question = "", reading;
  const setQuestion = value => {
    if (typeof value !== "string") throw new Error("The question must be a string.");
    value = value.trim();
    if (question && value && question !== value) throw new Error("Conflicting question aliases were supplied.");
    question ||= value;
  };
  const setReading = value => {
    if (!object(value)) throw new Error("Supply one JSON measurement object, not a batch.");
    if (reading && !same(reading, value)) throw new Error("Conflicting measurement objects were supplied.");
    reading ||= value;
  };
  for (const key of KEYS) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error(`Conflicting repeated ${key} parameters were supplied.`);
    const value = q.get(key)?.trim();
    if (!value) continue;
    if (!/^[{[]/.test(value)) {
      if (!QUESTIONS.includes(key)) throw new Error("Structured measurements cannot be mixed with free-text data readings.");
      setQuestion(value);
      continue;
    }
    const parsed = JSON.parse(value);
    if (!object(parsed)) throw new Error("A JSON envelope must be an object.");
    const payload = parsed.params ?? parsed;
    if (!object(payload)) throw new Error("params must be a JSON object.");
    for (const alias of QUESTIONS) if (payload[alias] !== undefined) setQuestion(payload[alias]);
    const containers = DATA.filter(k => payload[k] !== undefined);
    if (containers.length) {
      if (Object.keys(payload).some(k => ![...KEYS, "params", "intent"].includes(k))) throw new Error("Do not mix envelope and measurement fields; put readings inside metrics/data.");
      for (const name of containers) setReading(payload[name]);
    } else {
      const fields = Object.fromEntries(Object.entries(payload).filter(([k]) => !QUESTIONS.includes(k) && k !== "intent"));
      if (Object.keys(fields).length) setReading(fields);
    }
  }
  return {question, reading};
}

function selectResource(reading, question) {
  if (!object(reading.resources) || !Object.keys(reading.resources).length || Object.keys(reading.resources).length > 64) throw new Error("resources must be a non-empty object of at most 64 named readings.");
  const allowed = ["resources", "resource", "operation", "observed_at", "as_of", "timestamp", "period", "source_url"];
  if (Object.keys(reading).some(k => !allowed.includes(k))) throw new Error("Do not mix a resource collection with scalar readings or unknown selection fields.");
  const selections = [...question.matchAll(/\bfor\s+resource\s+"([^"\n]+)"/gi)].map(m => m[1]);
  if ([...question.matchAll(/\bfor\s+resource\b/gi)].length !== selections.length) throw new Error("A question's resource selector must use the explicit for resource \"name\" form.");
  if (reading.resource !== undefined) {
    if (typeof reading.resource !== "string" || !reading.resource.trim()) throw new Error("The resource selector must be a non-empty string.");
    selections.push(reading.resource);
  }
  const unique = [...new Set(selections)];
  if (unique.length !== 1) throw new Error("Select exactly one resource by metrics.resource or an explicit for resource \"name\" instruction; conflicting selections are refused.");
  const resource = unique[0];
  if (!Object.hasOwn(reading.resources, resource) || !object(reading.resources[resource])) throw new Error("The selected resource has no supplied measurement object.");
  const selected = {...reading.resources[resource]};
  if (selected.resource !== undefined && selected.resource !== resource) throw new Error("The selected reading's resource conflicts with its collection key.");
  selected.resource = resource;
  for (const key of allowed.slice(2)) if (reading[key] !== undefined) {
    if (selected[key] !== undefined && !same(selected[key], reading[key])) throw new Error(`Conflicting collection and selected-resource ${key} declarations.`);
    selected[key] = reading[key];
  }
  const times = ["observed_at", "as_of", "timestamp"].filter(k => selected[k] !== undefined).map(k => selected[k]);
  if (times.some(t => t !== times[0])) throw new Error("Conflicting observation timestamps were supplied.");
  return selected;
}

function structuredTrace(reading, question) {
  if (reading.dataset !== "clusterdata-2011-2" || reading.table !== "task_usage") throw new Error("A trace row must explicitly identify Google clusterdata-2011-2 and task_usage.");
  const allowed = ["dataset", "table", "csv_row", "metric", "source_url"];
  if (Object.keys(reading).some(k => !allowed.includes(k))) throw new Error("Unsupported trace fields: physical units, live timestamps and scalar overrides cannot be added to a historical normalized row.");
  if (typeof reading.csv_row !== "string") throw new Error("csv_row must be the original single CSV row string, retaining decimal precision and 64-bit identifiers.");
  const requests = [...question.matchAll(/\b(?:report|show|what is)\s+(.+?)\s+in\s+(?:published\s+)?normali[sz]ed\s+units\b/gi)];
  if (requests.length > 1) throw new Error("Select exactly one trace metric, not multiple requested figures.");
  const request = requests[0];
  if (question && !request) throw new Error("Request one trace metric in published normalized units; a supplied row does not establish current private-account usage.");
  let metric = reading.metric;
  if (metric !== undefined && (typeof metric !== "string" || !metric.trim())) throw new Error("metric must explicitly name one published trace field.");
  if (request && metric !== undefined && request[1].trim().toLowerCase() !== metric.trim().toLowerCase()) throw new Error("The requested metric conflicts with the trace selector.");
  metric ||= request?.[1];
  if (!metric || /[\n.;:]/.test(metric)) throw new Error("Name one unambiguous trace metric.");
  // The original source-backed engine validates field positions, units, identity,
  // interval and missing values. Retain the question so live/physical claims are refused.
  const text = `Google clusterdata-2011-2 task_usage: report ${metric} in published normalized units. ${question} CSV row: ${reading.csv_row}`;
  const answer = traceUsage(new URLSearchParams({question: text}));
  if (!answer) throw new Error("The supplied trace row could not be read.");
  if (reading.source_url !== undefined) {
    if (typeof reading.source_url !== "string" || reading.source_url.length > 1000) throw new Error("source_url must be a bounded string.");
    answer.request_source_url = reading.source_url;
  }
  return answer;
}

export async function cloudUsage(q, fetcher = fetch) {
  // Only intercept the new structured formats. Every established v4 request
  // follows the downloaded v4 implementation, including its input-size checks.
  if ([...q.values()].some(v => v.length > 8000) || ![...q.values()].some(v => /"(?:resources|csv_row)"\s*:/.test(v))) return version4(q, fetcher);
  try {
    const {question, reading} = envelope(q);
    if (!reading) throw new Error("No structured measurement was supplied.");
    if (reading.resources !== undefined && reading.csv_row !== undefined) throw new Error("Select one measurement format, not both a resource collection and trace row.");
    if (reading.resources !== undefined) {
      const selected = selectResource(reading, question);
      const answer = await version4(new URLSearchParams({question, metrics: JSON.stringify(selected)}), fetcher);
      if (answer.ok) answer.selection = {resource: selected.resource, supplied_resources: Object.keys(reading.resources)};
      return answer;
    }
    if (reading.csv_row !== undefined) return structuredTrace(reading, question);
    return version4(q, fetcher);
  } catch (err) { return missing(err.message); }
}
