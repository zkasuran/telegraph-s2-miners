// Original reader for caller-supplied Azure Blob storage metric buckets.
// Microsoft Azure REST API example/definitions: MIT, copyright Microsoft.
// Storage gauges are not additive execution counters or independently live data.
import {roundedRatio} from './meter-numbers.mjs';
const INTENT = 'CLOUD_RESOURCE_USAGE_GENERAL';
const DOC = 'https://learn.microsoft.com/en-us/azure/azure-monitor/reference/supported-metrics/microsoft-storage-storageaccounts-blobservices-metrics';
const QUESTIONS = ['question', 'query', 'q', 'text', 'input', 'content'];
const DATA = ['data', 'metrics', 'readings'];
const KEYS = [...QUESTIONS, ...DATA];
const DIVISORS = {bytes: 1, B: 1, KB: 1000, MB: 1000000, GB: 1000000000, TB: 1000000000000,
  KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776};
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const equal = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' &&
  Array.isArray(a) === Array.isArray(b) && Object.keys(a).sort().join('\0') === Object.keys(b).sort().join('\0') &&
  Object.keys(a).every(k => equal(a[k], b[k])));
const fail = message => ({intent: INTENT, ok: false, error: 'invalid_azure_storage',
  verdict: 'Insufficient information', summary: `Insufficient information. ${message}`,
  source: 'No unambiguous supplied Azure Blob storage bucket', model_used: false, as_of: new Date().toISOString()});

function envelope(q) {
  let question = '', body;
  const setQuestion = text => {
    if (typeof text !== 'string') throw new Error('The question must be a string.');
    text = text.trim();
    if (question && text && question !== text) throw new Error('Conflicting question aliases.');
    question ||= text;
  };
  const setBody = value => {
    if (!object(value)) throw new Error('Supply one native response object.');
    if (body && !equal(body, value)) throw new Error('Conflicting supplied responses.');
    body ||= value;
  };
  for (const key of q.keys()) if (!KEYS.includes(key)) throw new Error('Unsupported Azure storage parameter: ' + key);
  for (const key of KEYS) {
    if (new Set(q.getAll(key).map(x => x.trim())).size > 1) throw new Error('Conflicting repeated ' + key + ' parameters.');
    const text = q.get(key)?.trim();
    if (!text) continue;
    if (text.length > 8000) throw new Error('A supplied value exceeds 8000 characters.');
    if (!/^[{[]/.test(text)) {
      if (!QUESTIONS.includes(key)) throw new Error('Data must contain native JSON.');
      setQuestion(text); continue;
    }
    const parsed = JSON.parse(text);
    if (!object(parsed)) throw new Error('The response or envelope must be an object.');
    if (parsed.params && Object.keys(parsed).some(k => !['params', 'intent'].includes(k))) throw new Error('Conflicting fields outside params.');
    const payload = parsed.params ?? parsed;
    if (!object(payload)) throw new Error('params must be an object.');
    for (const value of [parsed.intent, payload.intent]) if (value !== undefined && value !== INTENT) throw new Error('Wrong intent.');
    const containers = DATA.filter(k => Object.hasOwn(payload, k));
    if (containers.length) {
      if (Object.keys(payload).some(k => ![...KEYS, 'intent'].includes(k))) throw new Error('Do not mix native and envelope fields.');
      for (const alias of QUESTIONS) if (Object.hasOwn(payload, alias)) setQuestion(payload[alias]);
      for (const name of containers) setBody(payload[name]);
    } else setBody(payload);
  }
  return {question, body};
}

function timestamp(text) {
  if (typeof text !== 'string') throw new Error('An explicit RFC3339 timestamp is required.');
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/);
  if (!m) throw new Error('Use RFC3339 timestamps with at most millisecond precision.');
  const y = +m[1], month = +m[2], day = +m[3];
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > days[month - 1] || +m[4] > 23 || +m[5] > 59 || +m[6] > 59 || +(m[10] || 0) > 23 || +(m[11] || 0) > 59) throw new Error('Invalid calendar timestamp.');
  const ms = Date.parse(text);
  if (!Number.isSafeInteger(ms)) throw new Error('Invalid timestamp.');
  return ms;
}

function intervalMillis(text, span) {
  if (text === 'FULL') return span;
  if (typeof text !== 'string') throw new Error('Supply the returned aggregation interval.');
  const m = text.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d{1,3})?)S)?)?$/);
  const ms = m ? (+(m[1] || 0) * 86400 + +(m[2] || 0) * 3600 + +(m[3] || 0) * 60 + +(m[4] || 0)) * 1000 : NaN;
  if (!Number.isSafeInteger(ms) || ms <= 0) throw new Error('Unsupported aggregation interval.');
  return ms;
}

function selection(question) {
  const m = question.match(/^(?:report|show|what is)\s+(?:the\s+)?(?:Azure(?: Blob storage)?\s+)?(BlobCapacity|BlobCount)\s+(average|minimum|maximum)\s+for tier\s+([A-Za-z][A-Za-z0-9_-]*)\s+in\s+(bytes|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|blobs)\s+at bucket timestamp\s+(\S+?)(?:,?\s+rounded to (\d+) decimal places)?[?.]?$/i);
  if (!m) throw new Error('Name one BlobCapacity or BlobCount returned aggregation (average/minimum/maximum), exact tier and bucket timestamp; range sums, interpolation, live readings and invoices are not established.');
  const metric = m[1].toLowerCase() === 'blobcapacity' ? 'BlobCapacity' : 'BlobCount';
  const unit = m[4], places = m[6] === undefined ? null : Number(m[6]);
  if (metric === 'BlobCapacity' ? !Object.hasOwn(DIVISORS, unit) : unit !== 'blobs') throw new Error('Use compatible, case-sensitive byte units or blobs.');
  if (places !== null && places > 12) throw new Error('Request 0 to 12 decimal places.');
  return {metric, aggregation: m[2].toLowerCase(), tier: m[3], unit, point: m[5], places};
}

export function azureStorage(q) {
  // The old Functions decoder recognized all timeseries. Intercept only native
  // storage identity/selector inputs; leave its established formats untouched.
  if (![...q.values()].some(v => /Microsoft\.Storage\/storageAccounts|\bBlob(?:Capacity|Count)\b/.test(v))) return null;
  try {
    const {question, body} = envelope(q);
    const requested = selection(question);
    if (!object(body) || !Array.isArray(body.value) || !body.value.length || body.value.length > 64) throw new Error('Supply a native Azure Monitor Blob storage response.');
    if (Object.keys(body).some(k => !['cost', 'interval', 'namespace', 'resourceregion', 'timespan', 'value'].includes(k))) throw new Error('Unsupported response metadata or overrides.');
    if (body.namespace !== undefined && body.namespace.toLowerCase() !== 'microsoft.storage/storageaccounts/blobservices') throw new Error('Wrong metric namespace.');
    const span = typeof body.timespan === 'string' ? body.timespan.split('/') : [];
    if (span.length !== 2) throw new Error('Supply the returned query timespan.');
    const start = timestamp(span[0]), end = timestamp(span[1]);
    if (end <= start) throw new Error('The query timespan must have positive duration.');
    const grain = intervalMillis(body.interval, end - start), wanted = timestamp(requested.point);
    if (wanted < start || wanted >= end || (wanted - start) % grain !== 0) throw new Error('Select one returned bucket start inside the query span, not the exclusive end or an interpolated time.');
    const metrics = body.value.filter(x => object(x) && x.name?.value === requested.metric);
    if (metrics.length !== 1) throw new Error('The selected metric is absent or duplicated.');
    const metric = metrics[0], rawUnit = requested.metric === 'BlobCapacity' ? 'Bytes' : 'Count';
    const suffix = '/providers/Microsoft.Insights/metrics/' + requested.metric;
    if (metric.type !== 'Microsoft.Insights/metrics' || metric.unit !== rawUnit ||
        (metric.errorCode !== undefined && metric.errorCode !== 'Success')) throw new Error('Unexpected native metric unit/type or publisher error.');
    if (typeof metric.id !== 'string' || !metric.id.endsWith(suffix) ||
        !/\/providers\/Microsoft\.Storage\/storageAccounts\/[^/]+\/blobServices\/[^/]+\/providers\/Microsoft\.Insights\/metrics\//.test(metric.id)) throw new Error('Metric identity does not match storage resource and selector.');
    if (!Array.isArray(metric.timeseries) || !metric.timeseries.length || metric.timeseries.length > 64) throw new Error('Supply native dimensioned series.');
    const candidates = metric.timeseries.filter(s => Array.isArray(s?.metadatavalues) && s.metadatavalues.some(d =>
      d?.name?.value?.toLowerCase() === 'tier' && d.value === requested.tier));
    if (candidates.length !== 1) throw new Error('Select one exact, unique supplied tier; tiers are not silently merged.');
    const series = candidates[0];
    if (series.metadatavalues.length !== 1) throw new Error('Extra dimensions require an explicit selector; no implicit rollup.');
    if (!Array.isArray(series.data) || !series.data.length || series.data.length > 1000) throw new Error('Supply bucket data for the selected tier.');
    let previous;
    for (const p of series.data) {
      if (!object(p)) throw new Error('Invalid bucket object.');
      const time = timestamp(p.timeStamp);
      if (time < start || time >= end || (time - start) % grain !== 0 || (previous !== undefined && time <= previous)) throw new Error('Invalid, duplicate, unordered or misaligned bucket timestamps.');
      previous = time;
    }
    const points = series.data.filter(p => timestamp(p.timeStamp) === wanted);
    if (points.length !== 1) throw new Error('No unique supplied bucket at that timestamp; no gap filling.');
    const point = points[0], raw = point[requested.aggregation];
    // No missing/null-to-zero or aggregation substitution. Fractional gauges
    // cannot be reconstructed exactly from binary floats by this bounded reader.
    if (!Number.isSafeInteger(raw) || raw < 0) throw new Error('The selected aggregation needs an explicit non-negative exact integer value.');
    const divisor = requested.metric === 'BlobCapacity' ? DIVISORS[requested.unit] : 1;
    const value = raw / divisor;
    const rounded = requested.places === null ? null : roundedRatio(raw, divisor, requested.places);
    const bucketEnd = Math.min(wanted + grain, end);
    const window = {start: point.timeStamp, end: bucketEnd === end ? span[1] : new Date(bucketEnd).toISOString()};
    return {intent: INTENT, ok: true, metric: requested.metric, aggregation: requested.aggregation, tier: requested.tier,
      value, unit: requested.unit, raw_value: raw, raw_unit: rawUnit, operation: 'storage_bucket_aggregation',
      exact_ratio: {numerator: String(raw), denominator: String(divisor)}, formula: `selected ${requested.aggregation} / ${divisor}`,
      ...(rounded === null ? {} : {rounded_decimal: rounded, decimal_places: requested.places,
        rounding: 'decimal half-up; presentation only, original gauge unchanged'}),
      resource: metric.id.slice(0, -suffix.length), metric_id: metric.id, timespan: body.timespan, interval: body.interval,
      bucket_timestamp: point.timeStamp, bucket_window: window,
      timestamp_scope: 'Returned aggregation bucket start, not an instantaneous observation or exact scrape time',
      selection_boundary: 'start inclusive, end exclusive; use returned time grain; final bucket clipped to query end; no prorating',
      selected_dimensions: series.metadatavalues, selected_point: point,
      scope: 'One supplied tier and returned bucket aggregation; storage-used gauge, not provisioned capacity or a time-summed quantity',
      summary: `${value} ${requested.unit}${rounded === null ? '' : ` (${rounded} ${requested.unit})`}. Azure ${requested.metric} ${requested.aggregation}, tier ${requested.tier}, bucket [${window.start}, ${window.end}), returned grain ${body.interval}: ${raw} ${rawUnit} / ${divisor}. Supplied storage-used gauge, not a time-summed quantity, provisioned limit or invoice; not independently verified live account telemetry.`,
      source: 'Request-supplied Azure Monitor Blob storage response', source_response: body,
      unit_definition_url: DOC, verification: 'request_supplied_unverified', model_used: false,
      attribution: 'Microsoft Azure REST API sample and definitions, MIT; original reader by zkasuran.', as_of: new Date().toISOString()};
  } catch (err) { return fail(err.message); }
}
