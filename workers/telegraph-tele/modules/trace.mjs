// Original adapter for caller-supplied Google clusterdata-2011-2 task_usage rows.
// Field positions: fetched official schema.csv. Meaning: fetched v2.1 format.
// No dataset records, evaluation labels or source values are embedded here.
const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const SOURCE = "https://github.com/google/cluster-data/blob/master/ClusterData2011_2.md";
const SCHEMA = "https://storage.googleapis.com/clusterdata-2011-2/schema.csv";
const FIELDS = {
  "CPU rate": [5, "CPU"],
  "canonical memory usage": [6, "memory"],
  "assigned memory usage": [7, "memory"],
  "unmapped page cache": [8, "memory"],
  "total page cache": [9, "memory"],
  "maximum memory usage": [10, "memory"],
  "disk I/O time": [11, "disk I/O time"],
  "local disk space usage": [12, "disk space"],
  "maximum CPU rate": [13, "CPU"],
  "maximum disk IO time": [14, "disk I/O time"],
  "sampled CPU usage": [19, "CPU"]
};
const ALIASES = {"mean CPU usage rate": "CPU rate", "mean CPU usage": "CPU rate",
  "mean disk I/O time": "disk I/O time", "mean local disk space used": "local disk space usage",
  "maximum CPU usage": "maximum CPU rate", "maximum disk I/O time": "maximum disk IO time",
  "unmapped page cache memory usage": "unmapped page cache", "total page cache memory usage": "total page cache"};
const missing = reason => ({intent: INTENT, ok: false, verdict: "Insufficient information",
  error: "invalid_or_unavailable_reading", summary: `Insufficient information. ${reason}`,
  source: "No verified usage value available", model_used: false, as_of: new Date().toISOString()});

export function traceUsage(q) {
  const keys = ["question", "query", "q", "text", "input", "content", "data", "metrics", "readings"];
  const values = keys.flatMap(k => q.getAll(k)).filter(v => v.trim());
  // The established adapter handles multi-parameter envelopes and conflicts.
  if (values.length !== 1 || values[0].length > 8000) return null;
  const text = values[0].trim();
  if (!/\bGoogle\b/i.test(text) || !/\bclusterdata-2011-2\b/.test(text) || !/\btask_usage\b/.test(text) || !/\bCSV\s+row\s*:/i.test(text)) return null;
  try {
    const pieces = text.split(/\bCSV\s+row\s*:/i);
    if (pieces.length !== 2) throw new Error("Supply exactly one task_usage CSV row.");
    const [question, csv] = [pieces[0], pieces[1].trim()];
    const request = question.match(/\b(?:report|show|what is)\s+(.+?)\s+in\s+(?:published\s+)?normali[sz]ed\s+units\b/i);
    if (!request) throw new Error("Name one task_usage metric and request its published normalized units; physical host capacity is not supplied by this row.");
    let field = Object.keys(FIELDS).find(k => k.toLowerCase() === request[1].trim().toLowerCase());
    field ||= Object.entries(ALIASES).find(([k]) => k.toLowerCase() === request[1].trim().toLowerCase())?.[1];
    if (!field) throw new Error("Select one supported CPU, memory or disk usage field, not an ambiguous aggregate.");
    if (/\b(?:percent|percentage|GiB|MiB|GB|MB|bytes|cores|vCPUs|current|live|today)\b|%/i.test(question)) throw new Error("This historical normalized row does not supply live usage, physical resource units or host-relative percentages.");
    const cells = csv.split(",");
    if (cells.length !== 20 || cells.some(c => c !== c.trim())) throw new Error("A v2.1 task_usage row must contain exactly 20 unquoted CSV fields.");
    for (let i = 0; i < 5; i++) {
      if (!/^\d+$/.test(cells[i]) || BigInt(cells[i]) > 9223372036854775807n) throw new Error("Trace timestamps and identifiers must be explicit non-negative 64-bit integer strings.");
    }
    if (BigInt(cells[1]) <= BigInt(cells[0])) throw new Error("The measurement interval must end after it starts.");
    for (const [pattern, index] of [[/\bjob(?: ID)?\s*(?:=|:)?\s*(\d+)/gi, 2], [/\btask(?: index)?\s*(?:=|:)?\s*(\d+)/gi, 3], [/\bmachine(?: ID)?\s*(?:=|:)?\s*(\d+)/gi, 4]]) {
      if ([...question.matchAll(pattern)].some(m => BigInt(m[1]) !== BigInt(cells[index]))) throw new Error("The requested record identity conflicts with the supplied CSV row.");
    }
    if (!/^[01]$/.test(cells[18])) throw new Error("The aggregation type must be the explicit published 0/1 marker.");
    const [index, dimension] = FIELDS[field];
    const decimal = cells[index];
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(decimal)) throw new Error("The requested metric is missing or not a non-negative published decimal.");
    const value = Number(decimal);
    if (!Number.isFinite(value) || value > Number.MAX_SAFE_INTEGER) throw new Error("The requested metric exceeds supported numeric precision.");
    const identity = {job_id: cells[2], task_index: cells[3], machine_id: cells[4]};
    const normalization = `Scaled relative to the largest ${dimension} machine capacity in the trace, not this task's host capacity.`;
    const aggregateNote = /maximum/.test(field) && cells[18] === "1" ? " Publisher aggregation marker 1 means sub-container maxima were summed, not necessarily a simultaneous outer-container peak." : "";
    return {intent: INTENT, ok: true, value, original_decimal: decimal, unit: `normalized ${dimension}`,
      resource: field, operation: "reported_trace_field", formula: `task_usage CSV column ${index + 1}`,
      record: identity, trace_interval_us: {start: cells[0], end: cells[1]}, aggregation_type: Number(cells[18]),
      summary: `${decimal} normalized ${dimension}. ${field}, job ${identity.job_id}, task ${identity.task_index}, machine ${identity.machine_id}, trace interval [${cells[0]}, ${cells[1]}) microseconds. Historical May 2011 Google trace; ${normalization}${aggregateNote} Supplied row, not independently verified telemetry.`,
      normalization, source: "Request-supplied Google task_usage row", source_url: SOURCE, schema_url: SCHEMA,
      verification: "request_supplied_unverified", model_used: false,
      attribution: "Google cluster-data, CC-BY 4.0; original fields selected without changing published normalization.",
      as_of: new Date().toISOString()};
  } catch (err) { return missing(err.message); }
}
