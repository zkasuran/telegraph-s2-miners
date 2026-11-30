// Original decoder for request-supplied Azure Monitor Functions metering.
import {roundedRatio} from './meter-numbers.mjs';
// Unit definitions: Microsoft Learn functions-consumption-costs and
// monitor-functions-reference (CC-BY-4.0). No observations are embedded here.
const INTENT = 'CLOUD_RESOURCE_USAGE_GENERAL';
const DOC = 'https://learn.microsoft.com/en-us/azure/azure-functions/functions-consumption-costs';
const QUESTIONS = ['question', 'query', 'q', 'text', 'input', 'content'];
const DATA = ['data', 'metrics', 'readings'];
const KEYS = [...QUESTIONS, ...DATA];
const METRICS = [
  'OnDemandFunctionExecutionUnits', 'AlwaysReadyFunctionExecutionUnits', 'AlwaysReadyUnits',
  'FunctionExecutionUnits', 'OnDemandFunctionExecutionCount', 'AlwaysReadyFunctionExecutionCount',
  'FunctionExecutionCount'
];
// Preserve the provider's memory-time convention: 1024 MB = 1 billed GB;
// milliseconds to seconds is 1000. These are not SI byte-prefix substitutions.
const UNIT_DIVISORS = {'GB-seconds': 1024000, 'GB-s': 1024000,
  'MB-milliseconds': 1, 'MB-seconds': 1000, 'GB-milliseconds': 1024};
// Per-execution output uses the identical provider memory-time conversion as
// totals, followed by division by matched reported execution counts.
const PER_EXECUTION_DIVISORS = Object.fromEntries(Object.entries(UNIT_DIVISORS)
  .map(([unit, divisor]) => [unit + '/execution', divisor]));
const RATE_MILLISECONDS = {'executions/second': 1000, 'executions/minute': 60000, 'executions/hour': 3600000};
const MEMORY_TIME_RATES = {
  'GB-seconds/second': {divisor: 1024000, time: 1000},
  'GB-seconds/minute': {divisor: 1024000, time: 60000},
  'GB-seconds/hour': {divisor: 1024000, time: 3600000},
  'MB-milliseconds/second': {divisor: 1, time: 1000}
};
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const equal = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a).sort();
  return keys.join('\0') === Object.keys(b).sort().join('\0') && keys.every(k => equal(a[k], b[k]));
};
const fail = message => ({intent: INTENT, ok: false, error: 'invalid_azure_metering',
  verdict: 'Insufficient information', summary: `Insufficient information. ${message}`,
  source: 'No unambiguous Azure Functions metering value', model_used: false, as_of: new Date().toISOString()});

function envelope(q) {
  let question = '', body;
  const setQuestion = text => {
    if (typeof text !== 'string') throw new Error('The question must be a string.');
    text = text.trim();
    if (question && text && question !== text) throw new Error('Conflicting question aliases.');
    question ||= text;
  };
  const setBody = value => {
    if (!object(value)) throw new Error('Supply one native Azure Monitor response object.');
    if (body && !equal(body, value)) throw new Error('Conflicting supplied responses.');
    body ||= value;
  };
  for (const key of q.keys()) if (!KEYS.includes(key)) throw new Error('Unsupported Azure metering parameter: ' + key);
  for (const key of KEYS) {
    if (new Set(q.getAll(key).map(x => x.trim())).size > 1) throw new Error('Conflicting repeated ' + key + ' parameters.');
    const text = q.get(key)?.trim();
    if (!text) continue;
    if (text.length > 8000) throw new Error('A supplied value exceeds 8000 characters.');
    if (!/^[{[]/.test(text)) {
      if (!QUESTIONS.includes(key)) throw new Error('Data must contain a native JSON response.');
      setQuestion(text);
      continue;
    }
    const parsed = JSON.parse(text);
    if (!object(parsed)) throw new Error('The response or envelope must be a JSON object.');
    if (parsed.params && Object.keys(parsed).some(k => !['params', 'intent'].includes(k))) throw new Error('Conflicting fields outside params.');
    const payload = parsed.params ?? parsed;
    if (!object(payload)) throw new Error('params must be an object.');
    if (parsed.intent && parsed.intent !== INTENT) throw new Error('Wrong intent.');
    if (payload.intent && payload.intent !== INTENT) throw new Error('Wrong intent.');
    const containers = DATA.filter(k => Object.hasOwn(payload, k));
    if (containers.length) {
      if (Object.keys(payload).some(k => ![...KEYS, 'intent'].includes(k))) throw new Error('Do not mix native and envelope fields.');
      for (const alias of QUESTIONS) if (Object.hasOwn(payload, alias)) setQuestion(payload[alias]);
      for (const name of containers) setBody(payload[name]);
    } else {
      // A native response has metadata including cost, interval, namespace and value.
      // No scalar readings or caller overrides may be attached to it.
      setBody(payload);
    }
  }
  return {question, body};
}

function timestamp(text) {
  if (typeof text !== 'string') throw new Error('Timestamp must be an RFC3339 string.');
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/);
  if (!m) throw new Error('Use explicit RFC3339 timestamps with at most millisecond precision.');
  const year = +m[1], month = +m[2], day = +m[3];
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || +m[4] > 23 || +m[5] > 59 || +m[6] > 59 || +(m[10] || 0) > 23 || +(m[11] || 0) > 59) throw new Error('Invalid calendar timestamp.');
  const ms = Date.parse(text);
  if (!Number.isSafeInteger(ms)) throw new Error('Invalid timestamp.');
  return ms;
}

function intervalMillis(text, span) {
  if (text === 'FULL') return span;
  if (typeof text !== 'string') throw new Error('Supply the returned aggregation interval.');
  const iso = text.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d{1,3})?)S)?)?$/);
  const legacy = text.match(/^(\d+):([0-5]\d):([0-5]\d)$/);
  const seconds = iso ? +(iso[1] || 0) * 86400 + +(iso[2] || 0) * 3600 + +(iso[3] || 0) * 60 + +(iso[4] || 0)
    : legacy ? +legacy[1] * 3600 + +legacy[2] * 60 + +legacy[3] : NaN;
  const ms = seconds * 1000;
  if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error('Unsupported or empty aggregation interval.');
  return ms;
}

function selection(question) {
  // Names are selected before numeric extraction; Count and Units are different
  // quantities despite the API labeling both with the Count unit.
  let normalized = question;
  const rounding = normalized.match(/,?\s+rounded to (\d+) decimal places[?.]?$/i);
  let places = null;
  if (rounding) {
    places = Number(rounding[1]);
    if (places > 12) throw new Error('Request 0 to 12 decimal places.');
    normalized = normalized.slice(0, rounding.index);
  }
  for (const name of [...METRICS].sort((a, b) => b.length - a.length)) {
    const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
    normalized = normalized.replace(new RegExp('\\b' + words.join('[ _-]*') + '\\b', 'gi'), name);
  }
  const names = METRICS.join('|');
  const perExecutionUnits = Object.keys(PER_EXECUTION_DIVISORS).join('|');
  const pattern = new RegExp(`^(?:report|show|calculate|compute|what (?:is|are))\\s+(?:the\\s+)?(?:Azure(?: Functions)?\\s+)?(${names})(\\s+per execution)?(?:\\s+in\\s+(${perExecutionUnits}|GB-seconds/second|GB-seconds/minute|GB-seconds/hour|MB-milliseconds/second|GB-seconds|GB-s|MB-milliseconds|MB-seconds|GB-milliseconds|million executions|executions/second|executions/minute|executions/hour|executions))?(?:\\s+(for (?:the )?supplied response timespan|at bucket timestamp (\\S+?)|from (\\S+) to (\\S+?)))?[?.]?$`, 'i');
  const m = normalized.match(pattern);
  if (!m) throw new Error('Name one Azure Functions metric and request its supplied response timespan, one exact bucket timestamp, or from START to END at returned bucket boundaries; other time ranges, live readings and invoice amounts are not established.');
  const metric = METRICS.find(x => x.toLowerCase() === m[1].toLowerCase());
  const isUnits = metric.endsWith('Units');
  // An explicit /execution unit already asks for the paired ratio. Do not
  // require callers to repeat that denominator in the metric's wording.
  const perExecution = !!m[2] || Object.hasOwn(PER_EXECUTION_DIVISORS, m[3]);
  let unit = m[3] || (perExecution ? 'GB-seconds/execution' : isUnits ? 'GB-seconds' : 'executions');
  // Symbols are not case-insensitive byte/bit aliases.
  if (perExecution ? !['FunctionExecutionUnits', 'OnDemandFunctionExecutionUnits', 'AlwaysReadyFunctionExecutionUnits'].includes(metric) || !Object.hasOwn(PER_EXECUTION_DIVISORS, unit)
    : isUnits ? !Object.hasOwn(UNIT_DIVISORS, unit) && !Object.hasOwn(MEMORY_TIME_RATES, unit) : !['executions', 'million executions', ...Object.keys(RATE_MILLISECONDS)].includes(unit)) throw new Error('The requested unit is incompatible with this metric.');
  const point = m[5] || null;
  const range = m[6] ? {start: m[6], end: m[7]} : null;
  return {metric, unit, point, range, isUnits, places, perExecution,
    rate: Object.hasOwn(RATE_MILLISECONDS, unit), memoryTimeRate: Object.hasOwn(MEMORY_TIME_RATES, unit)};
}

function memoryTimeRate(body, requested) {
  const suffix = requested.range ? ` from ${requested.range.start} to ${requested.range.end}`
    : requested.point ? ` at bucket timestamp ${requested.point}` : ' for supplied response timespan';
  // Read additive native MB-millisecond totals with every existing identity,
  // completeness and whole-bucket check. Never average bucket rates or round
  // a converted numerator before dividing by the actual elapsed query window.
  const usage = azureMetering(new URLSearchParams({
    question: `Report Azure ${requested.metric} in MB-milliseconds${suffix}.`, metrics: JSON.stringify(body)}));
  if (!usage?.ok) throw new Error(usage?.summary || 'The selected memory-time total is unavailable.');
  const [queryStart, queryEnd] = body.timespan.split('/');
  const end = timestamp(queryEnd), grain = intervalMillis(body.interval, end - timestamp(queryStart));
  let windowStart = requested.range?.start || queryStart;
  let windowEnd = requested.range?.end || queryEnd;
  if (requested.point) {
    windowStart = usage.selected_points[0].timeStamp;
    const bucketEnd = timestamp(windowStart) + grain;
    windowEnd = bucketEnd < end ? new Date(bucketEnd).toISOString() : queryEnd;
  }
  const duration = timestamp(windowEnd) - timestamp(windowStart);
  if (!Number.isSafeInteger(duration) || duration <= 0) throw new Error('A rate needs an exact, strictly positive selected window duration.');
  const conversion = MEMORY_TIME_RATES[requested.unit];
  const numerator = BigInt(usage.raw_total) * BigInt(conversion.time);
  const denominator = BigInt(conversion.divisor) * BigInt(duration);
  const value = Number(numerator) / Number(denominator);
  if (!Number.isFinite(value) || (numerator > 0n && value === 0)) throw new Error('The rate exceeds supported numeric precision.');
  const rounded = requested.places === null ? null : roundedRatio(numerator, denominator, requested.places);
  return {...usage, value, unit: requested.unit, operation: 'window_memory_time_rate',
    exact_ratio: {numerator: numerator.toString(), denominator: denominator.toString()},
    formula: `sum(selected MB-millisecond totals) × ${conversion.time} / (${conversion.divisor} × selected window milliseconds)`,
    rate_window: {start: windowStart, end: windowEnd}, rate_window_milliseconds: duration,
    rate_time_unit_milliseconds: conversion.time, memory_time_unit_divisor: conversion.divisor,
    rate_boundary: 'start inclusive, end exclusive; whole supplied buckets; final bucket clipped to returned query end; no total prorating',
    scope: 'Window-average memory-time metering consumption rate; not measured resident memory, CPU utilization, per-execution duration or an invoice',
    ...(rounded === null ? {} : {rounded_decimal: rounded, decimal_places: requested.places,
      rounding: 'decimal half-up; presentation only, raw metering unchanged'}),
    summary: `${value} ${requested.unit}${rounded === null ? '' : ` (${rounded} ${requested.unit})`}. ${requested.metric}: ${usage.raw_total} MB-milliseconds over [${windowStart}, ${windowEnd}), ${duration / 1000} seconds; provider conversion 1024 MB-milliseconds = 1 GB-millisecond. Window-average memory-time consumption rate, not measured resident memory, CPU utilization or per-execution duration. Calculated from the supplied response, not independently verified live account telemetry or an invoice.`};
}

function executionRate(body, requested) {
  const suffix = requested.range ? ` from ${requested.range.start} to ${requested.range.end}`
    : requested.point ? ` at bucket timestamp ${requested.point}` : ' for supplied response timespan';
  // Reuse every count identity, completeness and whole-bucket check. The API's
  // Count aggregation is not an execution total; only the explicit total is used.
  const count = azureMetering(new URLSearchParams({
    question: `Report Azure ${requested.metric} in executions${suffix}.`, metrics: JSON.stringify(body)}));
  if (!count?.ok) throw new Error(count?.summary || 'The selected execution count is unavailable.');
  const [queryStart, queryEnd] = body.timespan.split('/');
  const end = timestamp(queryEnd), grain = intervalMillis(body.interval, end - timestamp(queryStart));
  let windowStart = requested.range?.start || queryStart;
  let windowEnd = requested.range?.end || queryEnd;
  if (requested.point) {
    windowStart = count.selected_points[0].timeStamp;
    const bucketEnd = timestamp(windowStart) + grain;
    // A final partial query bucket ends at the returned query edge. Do not pad
    // nine or thirty-two observed minutes to a full hour, or prorate its total.
    windowEnd = bucketEnd < end ? new Date(bucketEnd).toISOString() : queryEnd;
  }
  const duration = timestamp(windowEnd) - timestamp(windowStart);
  if (!Number.isSafeInteger(duration) || duration <= 0) throw new Error('A rate needs an exact, strictly positive selected window duration.');
  const numerator = BigInt(count.raw_total) * BigInt(RATE_MILLISECONDS[requested.unit]);
  const denominator = BigInt(duration);
  const value = Number(numerator) / Number(denominator);
  if (!Number.isFinite(value) || (numerator > 0n && value === 0)) throw new Error('The rate exceeds supported numeric precision.');
  const rounded = requested.places === null ? null : roundedRatio(numerator, denominator, requested.places);
  return {...count, value, unit: requested.unit, operation: 'window_execution_rate',
    exact_ratio: {numerator: numerator.toString(), denominator: denominator.toString()},
    formula: `sum(selected execution totals) × ${RATE_MILLISECONDS[requested.unit]} / selected window milliseconds`,
    rate_window: {start: windowStart, end: windowEnd}, rate_window_milliseconds: duration,
    rate_time_unit_milliseconds: RATE_MILLISECONDS[requested.unit],
    rate_boundary: 'start inclusive, end exclusive; whole supplied buckets; final bucket clipped to returned query end; no total prorating',
    scope: 'Window-average reported executions per time unit; not instantaneous throughput, execution duration, CPU use or an invoice',
    ...(rounded === null ? {} : {rounded_decimal: rounded, decimal_places: requested.places,
      rounding: 'decimal half-up; presentation only, raw metering unchanged'}),
    summary: `${value} ${requested.unit}${rounded === null ? '' : ` (${rounded} ${requested.unit})`}. ${requested.metric}: ${count.raw_total} reported executions over [${windowStart}, ${windowEnd}), ${duration / 1000} seconds. Window-average rate, not instantaneous throughput and not execution duration. Calculated from the supplied response, not independently verified live account telemetry or an invoice.`};
}

function perExecutionMetering(body, requested) {
  const countMetric = requested.metric.replace(/Units$/, 'Count');
  const suffix = requested.range ? ` from ${requested.range.start} to ${requested.range.end}`
    : requested.point ? ` at bucket timestamp ${requested.point}` : ' for supplied response timespan';
  const readMetric = (metric, unit) => {
    const result = azureMetering(new URLSearchParams({question: `Report Azure ${metric} in ${unit}${suffix}.`, metrics: JSON.stringify(body)}));
    if (!result?.ok) throw new Error(result?.summary || 'The paired metric is unavailable.');
    return result;
  };
  // Reuse the full native validation for BOTH series; no first-result choice,
  // resampling, elapsed-time proration or missing-count-to-zero substitution.
  const usage = readMetric(requested.metric, 'MB-milliseconds');
  const count = readMetric(countMetric, 'executions');
  if (usage.resource !== count.resource || usage.selected_points.length !== count.selected_points.length ||
      usage.selected_points.some((point, i) => timestamp(point.timeStamp) !== timestamp(count.selected_points[i].timeStamp))) {
    throw new Error('Execution units and counts must identify the same resource and identical selected bucket windows.');
  }
  if (count.raw_total <= 0) throw new Error('Memory-time per execution needs a strictly positive matching execution count; zero executions do not define an average.');
  const divisor = PER_EXECUTION_DIVISORS[requested.unit];
  const denominator = BigInt(count.raw_total) * BigInt(divisor);
  const value = usage.raw_total / Number(denominator);
  const rounded = requested.places === null ? null : roundedRatio(usage.raw_total, denominator, requested.places);
  const answer = {...usage, value, unit: requested.unit, operation: 'memory_time_per_execution',
    execution_count: count.raw_total, count_metric: countMetric, count_metric_id: count.metric_id,
    selected_count_points: count.selected_points,
    scope: 'Ratio of supplied memory-time totals to matching execution counts over identical selected buckets; not elapsed execution duration or an invoice',
    exact_ratio: {numerator: String(usage.raw_total), denominator: denominator.toString()},
    formula: 'sum(selected MB-millisecond totals) / (sum(matching execution counts)' + (divisor === 1 ? ')' : divisor === 1024000 ? ' × 1024 × 1000)' : ' × ' + divisor + ')'),
    pairing_scope: 'Same resource; identical selected bucket windows; ratio of sums, not unweighted mean of bucket ratios.',
    summary: `${value} ${requested.unit}${rounded === null ? '' : ` (${rounded} ${requested.unit})`}. ${requested.metric}: ${usage.raw_total} MB-milliseconds / (${count.raw_total} matching executions${divisor === 1 ? '' : divisor === 1024000 ? ' × 1024 × 1000' : ' × ' + divisor}); ${usage.timespan}${requested.range ? `, selected [${requested.range.start}, ${requested.range.end})` : requested.point ? `, bucket ${requested.point}` : ''}. Memory-time per reported execution, not execution duration or average memory. Supplied historical/account response, not independently verified live telemetry or an invoice.`};
  if (rounded !== null) Object.assign(answer, {rounded_decimal: rounded, decimal_places: requested.places,
    rounding: 'decimal half-up; presentation only, raw metering unchanged'});
  return answer;
}

export function azureMetering(q) {
  // Leave established cloud formats alone. Recognizable but malformed native
  // Azure input fails closed instead of reaching an unrelated health endpoint.
  if (![...q.values()].some(v => /Microsoft\.Web\/sites|"timeseries"\s*:/.test(v))) return null;
  try {
    const {question, body} = envelope(q);
    if (!object(body) || body.namespace !== 'Microsoft.Web/sites' || !Array.isArray(body.value) || !body.value.length || body.value.length > 64) throw new Error('Expected a Microsoft.Web/sites Azure Monitor response.');
    const allowed = ['cost', 'interval', 'namespace', 'resourceregion', 'timespan', 'value'];
    if (Object.keys(body).some(k => !allowed.includes(k))) throw new Error('Unsupported native response metadata or measurement overrides.');
    const requested = selection(question);
    if (requested.perExecution) return perExecutionMetering(body, requested);
    if (requested.memoryTimeRate) return memoryTimeRate(body, requested);
    if (requested.rate) return executionRate(body, requested);
    const span = typeof body.timespan === 'string' ? body.timespan.split('/') : [];
    if (span.length !== 2) throw new Error('Supply the returned start/end timespan.');
    const start = timestamp(span[0]), end = timestamp(span[1]);
    if (end <= start) throw new Error('The response timespan must have positive duration.');
    const grain = intervalMillis(body.interval, end - start);
    const matches = body.value.filter(x => object(x) && x.name?.value === requested.metric);
    if (matches.length !== 1) throw new Error('The selected metric is absent or duplicated.');
    const metric = matches[0];
    if (metric.errorCode !== undefined && metric.errorCode !== 'Success') throw new Error('The publisher reports a metric error.');
    if (metric.unit !== 'Count' || metric.type !== 'Microsoft.Insights/metrics') throw new Error('Unexpected native metric unit or type.');
    const suffix = '/providers/Microsoft.Insights/metrics/' + requested.metric;
    if (typeof metric.id !== 'string' || !metric.id.endsWith(suffix) || !/\/providers\/Microsoft\.Web\/sites\/[^/]+\/providers\/Microsoft\.Insights\/metrics\//.test(metric.id)) throw new Error('Metric identity does not match its resource and selector.');
    if (!Array.isArray(metric.timeseries) || metric.timeseries.length !== 1) throw new Error('Exactly one undimensioned series is required; series are not silently merged.');
    const series = metric.timeseries[0];
    if (!Array.isArray(series.metadatavalues) || series.metadatavalues.length || !Array.isArray(series.data) || !series.data.length || series.data.length > 1000) throw new Error('Supply one complete undimensioned series.');
    let previous;
    for (const row of series.data) {
      if (!object(row) || !Number.isSafeInteger(row.total) || row.total < 0) throw new Error('Every point must have an explicit non-negative integer total; null or missing totals are not zero.');
      const time = timestamp(row.timeStamp);
      if (time < start || time >= end) throw new Error('A bucket timestamp must lie within the returned non-empty query span.');
      if (previous === undefined ? time !== start : time - previous !== grain) throw new Error('Incomplete, duplicate, overlapping or unordered buckets cannot establish a total.');
      previous = time;
    }
    if (previous + grain < end || (body.interval === 'FULL' && series.data.length !== 1)) throw new Error('The response is missing bucket coverage.');
    let points = series.data;
    if (requested.point) {
      const time = timestamp(requested.point);
      points = points.filter(x => timestamp(x.timeStamp) === time);
      if (points.length !== 1) throw new Error('No unique supplied bucket exists at that timestamp; no interpolation or prorating is supported.');
    }
    if (requested.range) {
      const rangeStart = timestamp(requested.range.start), rangeEnd = timestamp(requested.range.end);
      const starts = series.data.map(x => timestamp(x.timeStamp));
      // Select additive totals only for whole returned buckets. In particular,
      // the final query edge is not extended by interval or prorated by duration.
      if (rangeStart < start || rangeEnd > end || rangeEnd <= rangeStart ||
          !starts.includes(rangeStart) || (rangeEnd !== end && !starts.includes(rangeEnd))) {
        throw new Error('The requested range must be non-empty and exactly aligned with supplied bucket starts or the returned query end; no interpolation or prorating is supported.');
      }
      points = points.filter(x => {
        const time = timestamp(x.timeStamp);
        return time >= rangeStart && time < rangeEnd;
      });
      if (!points.length) throw new Error('The requested range contains no supplied buckets.');
    }
    const total = points.reduce((sum, x) => sum + x.total, 0);
    if (!Number.isSafeInteger(total)) throw new Error('The total exceeds exact numeric precision.');
    const divisor = requested.isUnits ? UNIT_DIVISORS[requested.unit] : requested.unit === 'million executions' ? 1000000 : 1;
    const value = total / divisor;
    const rawUnit = requested.isUnits ? 'MB-milliseconds' : 'executions';
    const bucket = requested.point ? points[0].timeStamp : null;
    const scope = requested.range ? `whole returned buckets with starts in [${requested.range.start}, ${requested.range.end}); query span ${body.timespan}; no prorating` : bucket ? `bucket timestamp ${bucket} in returned query span ${body.timespan}` : `returned query span ${body.timespan}`;
    const rounded = requested.places === null ? null : roundedRatio(total, divisor, requested.places);
    return {intent: INTENT, ok: true, value, unit: requested.unit, metric: requested.metric,
      operation: requested.range ? 'range_total' : bucket ? 'bucket_total' : 'timespan_total', raw_total: total, raw_unit: rawUnit,
      exact_ratio: {numerator: total, denominator: divisor},
      formula: divisor === 1 ? 'sum(selected total values)' : divisor === 1000000 ? 'sum(selected execution counts) / 1000000' : divisor === 1024000 ? 'sum(selected MB-millisecond totals) / (1024 × 1000)' : 'sum(selected MB-millisecond totals) / ' + divisor,
      ...(rounded === null ? {} : {rounded_decimal: rounded, decimal_places: requested.places, rounding: 'decimal half-up; presentation only, raw metering unchanged'}),
      resource: metric.id.slice(0, -suffix.length), metric_id: metric.id,
      timespan: body.timespan, interval: body.interval, bucket_timestamp: bucket,
      ...(requested.range ? {requested_range: requested.range,
        selection_boundary: 'start inclusive, end exclusive; whole returned buckets only; no prorating',
        selected_range_duration_seconds: (timestamp(requested.range.end) - timestamp(requested.range.start)) / 1000,
        timestamp_scope: 'Selected bucket-start range within the returned query; aggregation grain is not execution duration or an independent observation timestamp.'} : {}),
      query_duration_seconds: (end - start) / 1000, selected_points: points,
      scope: 'returned query totals; interval is aggregation time grain, not per-execution duration',
      summary: `${value} ${requested.unit}${rounded === null ? '' : ` (${rounded} ${requested.unit})`}. ${requested.metric}: ${total} ${rawUnit}${divisor === 1 ? '' : ' / ' + divisor}; ${scope}. Calculated from the supplied response, not independently verified live account telemetry or an invoice.`,
      source: 'Request-supplied Azure Monitor response', source_response: body,
      unit_definition_url: DOC, verification: 'request_supplied_unverified', model_used: false,
      attribution: 'Microsoft Learn Azure Functions metering definitions, CC-BY-4.0; original decoder by zkasuran.',
      as_of: new Date().toISOString()};
  } catch (err) { return fail(err.message); }
}
