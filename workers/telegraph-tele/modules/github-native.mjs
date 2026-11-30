import {nativeOperation} from "./native-operation.mjs";
// Original publisher-native transport. Counters are supplied, never generated.
const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const SOURCE = "https://api.github.com/rate_limit";
const QUESTIONS = ["question", "query", "q", "text", "input", "content"];
const DATA = ["metrics", "data", "readings"];
const BUCKETS = ["core", "search", "code_search", "integration_manifest", "graphql",
  "dependency_snapshots", "code_scanning_upload", "actions_runner_registration"];
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const equal = (a,b) => a === b || (object(a) && object(b) &&
  Object.keys(a).sort().join("\0") === Object.keys(b).sort().join("\0") && Object.keys(a).every(k => equal(a[k],b[k])));
const missing = reason => ({intent: INTENT, ok: false, error: "invalid_or_unavailable_reading",
  verdict: "Insufficient information", summary: `Insufficient information. ${reason}`,
  source: "No verified usage value available", model_used: false, as_of: new Date().toISOString()});

function envelope(q) {
  let question = "", reading;
  const setQuestion = value => {
    if (typeof value !== "string") throw new Error("The question must be a string.");
    value = value.trim();
    if (question && value && value !== question) throw new Error("Conflicting question aliases.");
    question ||= value;
  };
  const setReading = value => {
    if (!object(value)) throw new Error("Supply one JSON response object, not a batch.");
    if (reading && !equal(reading,value)) throw new Error("Conflicting response objects.");
    reading ||= value;
  };
  for (const key of [...QUESTIONS,...DATA]) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error("Conflicting repeated parameters.");
    const value = q.get(key)?.trim();
    if (!value) continue;
    if (!value.startsWith("{")) {
      // A verbatim question can carry the original JSON after an explicit marker.
      const marker = value.match(/\b(?:JSON|response)\s*:\s*(?=\{)/i);
      if (marker) {
        setQuestion(value.slice(0,marker.index));
        setReading(JSON.parse(value.slice(marker.index + marker[0].length)));
      } else if (QUESTIONS.includes(key)) setQuestion(value);
      else throw new Error("A native response must be JSON.");
      continue;
    }
    const parsed = JSON.parse(value), payload = parsed.params ?? parsed;
    if (!object(payload)) throw new Error("A JSON envelope must be an object.");
    for (const alias of QUESTIONS) if (payload[alias] !== undefined) setQuestion(payload[alias]);
    const containers = DATA.filter(k => payload[k] !== undefined);
    if (containers.length) {
      if (Object.keys(payload).some(k => ![...QUESTIONS,...DATA,"intent"].includes(k))) throw new Error("Do not mix response and envelope fields.");
      for (const name of containers) setReading(payload[name]);
    } else setReading(Object.fromEntries(Object.entries(payload).filter(([k]) => !QUESTIONS.includes(k) && k !== "intent")));
  }
  return {question,reading};
}


export function githubNative(q) {
  const values = [...q.values()];
  if (values.some(v => v.length > 8000) || !values.some(v => /"resources"\s*:/.test(v) && /"reset"\s*:/.test(v) && /"limit"\s*:/.test(v))) return null;
  try {
    const {question,reading} = envelope(q);
    if (!reading || !object(reading.resources)) throw new Error("Supply the original GitHub resources object.");
    if (reading.source_url !== undefined && reading.source_url !== SOURCE) throw new Error("This decoder only supports the GitHub /rate_limit source URL.");
    if (reading.source_url !== SOURCE && !/\bgithub\b/i.test(question)) throw new Error("Explicitly identify the supplied GitHub /rate_limit response.");
    if (reading.source_url !== SOURCE && !/(?:\/rate_limit|rate[ -]limit\s+response)/i.test(question)) throw new Error("Explicitly identify the supplied GitHub /rate_limit response.");
    if (/\b(?:cpu|memory|storage|billing|live|current)\b/i.test(question)) throw new Error("A supplied quota snapshot is not live private-cloud resource telemetry.");
    const allowed = ["resources","rate","resource","source_url","operation","observed_at"];
    if (Object.keys(reading).some(k => !allowed.includes(k))) throw new Error("Do not mix native response and scalar override fields.");
    const names = Object.keys(reading.resources);
    if (!names.length || names.length > 64) throw new Error("Invalid resource collection size.");
    const selectors = [...question.matchAll(/\bfor\s+resource\s+"([^"\n]+)"/gi)].map(m => m[1]);
    if ([...question.matchAll(/\bfor\s+resource\b/gi)].length !== selectors.length) throw new Error("Use an explicit quoted resource selector.");
    if (reading.resource !== undefined) selectors.push(reading.resource);
    const unique = [...new Set(selectors)];
    if (unique.length !== 1 || !BUCKETS.includes(unique[0]) || !Object.hasOwn(reading.resources,unique[0])) throw new Error("Select exactly one known, supplied GitHub resource.");
    const resource = unique[0], row = reading.resources[resource];
    const validate = r => {
      if (!object(r) || Object.keys(r).some(k => !["used","limit","remaining","reset"].includes(k)) ||
        ![r.used,r.limit,r.remaining,r.reset].every(x => Number.isSafeInteger(x) && x >= 0) ||
        r.used + r.remaining !== r.limit || !Number.isFinite(new Date(r.reset * 1000).getTime())) throw new Error("Invalid or inconsistent native quota counters/reset.");
    };
    validate(row);
    if (reading.rate !== undefined) {
      validate(reading.rate);
      if (!object(reading.resources.core) || !equal(reading.rate,reading.resources.core)) throw new Error("The legacy rate alias disagrees with the core resource.");
    }
    if (reading.observed_at !== undefined && (typeof reading.observed_at !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(reading.observed_at) || !Number.isFinite(Date.parse(reading.observed_at)))) throw new Error("Invalid explicit observation timestamp.");
    const op = nativeOperation(question,reading.operation,resource), counterUnit = resource === "graphql" ? "points" : "requests";
    if (["utilization","remaining_percent"].includes(op) && row.limit === 0) throw new Error("Zero quota capacity does not define a percentage.");
    const value = op === "used" ? row.used : op === "capacity" ? row.limit : op === "remaining" ? row.remaining :
      op === "reset" ? row.reset : (op === "utilization" ? row.used : row.remaining) / row.limit * 100;
    const unit = op === "reset" ? "Unix seconds" : ["utilization","remaining_percent"].includes(op) ? "%" : counterUnit;
    const formula = op === "utilization" ? "used / limit × 100" : op === "remaining_percent" ? "remaining / limit × 100" : `reported ${op === "capacity" ? "limit" : op}`;
    return {intent: INTENT, ok: true, value, unit, resource: `GitHub ${resource} quota`, operation: op, formula,
      reset_at: new Date(row.reset * 1000).toISOString(), raw_counters: {...row},
      ...(reading.observed_at ? {observed_at: reading.observed_at} : {}),
      summary: `${value} ${unit} (${op === "capacity" ? "allowed per quota window" : op === "utilization" ? "of quota used" : op === "remaining_percent" ? "of quota remaining" : op === "reset" ? "UTC reset timestamp" : op}). GitHub ${resource} quota from the supplied /rate_limit snapshot; ${formula}. ${resource === "graphql" ? "GraphQL quotas count points, not requests. " : ""}Reset ${new Date(row.reset * 1000).toISOString()}; not independently verified current/private account telemetry.`,
      source: "Request-supplied GitHub /rate_limit response", request_source_url: SOURCE,
      verification: "request_supplied_unverified", model_used: false, as_of: new Date().toISOString(),
      attribution: "GitHub REST/GraphQL API documentation (CC-BY 4.0); GitHub API Terms §H."};
  } catch (err) {return missing(err.message);}
}

// Correct the actual public GraphQL response's unit without a second API call.
export function correctPublicGraphql(answer) {
  if (answer.ok && answer.verification === "publisher_reported_origin_ip_scoped" &&
    answer.source_url === SOURCE && answer.resource === "GitHub unauthenticated graphql API quota" && answer.unit === "requests") {
    return {...answer, unit: "points", summary: `${answer.value} points. GitHub unauthenticated graphql quota for this worker's outbound request origin at ${answer.retrieved_at}; GraphQL quotas count points, not requests; not your private account usage.`};
  }
  return answer;
}
