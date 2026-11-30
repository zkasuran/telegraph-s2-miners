// Original public Prometheus demo node-exporter gauge reader. No private host,
// arbitrary PromQL, generated measurements, or inference of CPU percentages.
import {roundedRatio} from './meter-numbers.mjs';
const INTENT = 'CLOUD_RESOURCE_USAGE_GENERAL';
const API = 'https://prometheus.demo.prometheus.io/api/v1/query';
const KEYS = ['question', 'query', 'q', 'text', 'input', 'content', 'metrics', 'data', 'readings'];
const METRICS = ['node_memory_MemTotal_bytes', 'node_memory_MemAvailable_bytes', 'node_memory_MemFree_bytes',
  'node_memory_SwapTotal_bytes', 'node_memory_SwapFree_bytes', 'process_resident_memory_bytes',
  'process_virtual_memory_bytes', 'process_open_fds', 'process_max_fds'];
const QUERY = '{__name__=~"' + METRICS.join('|') + '",job="node",instance="demo.prometheus.io:9100"}';
const FS_KEYS = ['size_bytes', 'free_bytes', 'avail_bytes', 'files', 'files_free', 'readonly', 'device_error'];
const FS_METRICS = FS_KEYS.map(k => 'node_filesystem_' + k);
const FS_QUERY = '{__name__=~"' + FS_METRICS.join('|') + '",job="node",instance="demo.prometheus.io:9100",mountpoint="/"}';
const FILESYSTEM = {
  'total space': ['size', ['size_bytes'], 'bytes'],
  'free space': ['free', ['free_bytes'], 'bytes'],
  'available space': ['available', ['avail_bytes'], 'bytes'],
  'used space': ['used', ['size_bytes', 'free_bytes'], 'bytes'],
  'space utilization (size minus free)': ['used_percent', ['size_bytes', 'free_bytes'], '%'],
  'total inodes': ['inodes', ['files'], 'inodes'],
  'free inodes': ['free_inodes', ['files_free'], 'inodes'],
  'used inodes': ['used_inodes', ['files', 'files_free'], 'inodes'],
  'inode utilization': ['inode_percent', ['files', 'files_free'], '%']
};
const ALIASES = {
  'total memory': METRICS[0], 'available memory': METRICS[1], 'free memory': METRICS[2],
  'total swap': METRICS[3], 'free swap': METRICS[4], 'node exporter resident memory': METRICS[5],
  'node exporter virtual memory': METRICS[6], 'node exporter open file descriptors': METRICS[7],
  'node exporter file descriptor limit': METRICS[8]
};
// NIST SI and binary prefixes. Byte/bit and prefix case are not interchangeable.
const BYTE_DIVISORS = {bytes: 1, B: 1, KB: 1000, MB: 1000000, GB: 1000000000, TB: 1000000000000,
  KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const fail = (reason, source) => ({intent: INTENT, ok: false, error: 'invalid_or_unavailable_prometheus_reading',
  verdict: 'Insufficient information', summary: `Insufficient information. ${reason}`,
  source: source ? 'Public Prometheus demo node exporter' : 'No verified public Prometheus reading',
  ...(source ? {source_url: source.url, source_response: source.body, retrieved_at: source.retrieved_at} : {}),
  model_used: false, as_of: new Date().toISOString()});

function questionFrom(q) {
  let question = '';
  const set = text => {
    if (typeof text !== 'string') throw new Error('The question must be a string.');
    text = text.trim();
    if (question && text && question !== text) throw new Error('Conflicting question aliases.');
    question ||= text;
  };
  for (const key of q.keys()) if (!KEYS.includes(key)) throw new Error('Unsupported public Prometheus parameter: ' + key);
  for (const key of KEYS) {
    const values = q.getAll(key).map(v => v.trim()).filter(Boolean);
    if (new Set(values).size > 1) throw new Error('Conflicting repeated ' + key + ' parameters.');
    const text = values[0];
    if (!text) continue;
    if (text.length > 8000) throw new Error('The supplied question exceeds 8000 characters.');
    if (!/^[{[]/.test(text)) { set(text); continue; }
    const parsed = JSON.parse(text);
    if (!object(parsed)) throw new Error('Supply one question envelope.');
    if (parsed.params !== undefined && (!object(parsed.params) || Object.keys(parsed).some(k => !['params', 'intent'].includes(k)))) throw new Error('Invalid params envelope.');
    const payload = parsed.params ?? parsed;
    if ((parsed.intent && parsed.intent !== INTENT) || (payload.intent && payload.intent !== INTENT)) throw new Error('Wrong intent.');
    if (Object.keys(payload).some(k => !KEYS.includes(k) && k !== 'intent')) throw new Error('Public host data cannot substitute for supplied private measurements.');
    for (const alias of KEYS) if (Object.hasOwn(payload, alias)) set(payload[alias]);
  }
  return question;
}

function select(question) {
  const rounding = question.match(/,?\s+rounded to (\d+) decimal places?[?.]?$/i);
  let places = null;
  if (/\brounded to\b/i.test(question)) {
    if (!rounding || (question.match(/\brounded to\b/gi) || []).length !== 1) throw new Error('Request one precision as rounded to N decimal places after the public host.');
    places = Number(rounding[1]);
    if (places > 12) throw new Error('Request 0 to 12 decimal places.');
    question = question.slice(0, rounding.index);
  }
  const m = question.match(/^(?:report|show|what is)\s+(?:the\s+)?(.+?)\s+for\s+(?:the\s+)?public\s+(?:node\.)?demo\.prometheus\.io[?.]?$/i);
  if (!m) throw new Error('Name one supported gauge for public demo.prometheus.io; other hosts, time windows, private usage and CPU percentages are not established.');
  let quantity = m[1], unit;
  const converted = quantity.match(/^(.+?) in (bytes|B|KB|MB|GB|TB|KiB|MiB|GiB|TiB)$/);
  if (converted) { quantity = converted[1]; unit = converted[2]; }
  const fs = quantity.match(/^root filesystem (.+)$/i);
  if (fs) {
    const selection = FILESYSTEM[fs[1].toLowerCase()];
    if (!selection || (unit && selection[2] !== 'bytes')) throw new Error('Select one root-filesystem space or inode quantity with compatible units. Utilization must identify size minus free.');
    return {filesystem: true, operation: 'filesystem_' + selection[0],
      keys: [...selection[1], 'device_error', 'readonly'].map(k => 'node_filesystem_' + k),
      unit: unit ?? selection[2], label: fs[1].toLowerCase(), places};
  }
  const metric = METRICS.find(k => k === quantity) ?? ALIASES[quantity.toLowerCase()];
  if (metric) {
    const count = metric.endsWith('fds');
    if (count && unit) throw new Error('File descriptors cannot be converted into bytes.');
    return {metric, keys: [metric], unit: count ? 'file descriptors' : unit ?? 'bytes', operation: 'gauge', places};
  }
  const derived = {
    'memory utilization (memtotal minus memavailable)': {keys: METRICS.slice(0, 2), unit: '%', operation: 'memory_percent'},
    'swap used': {keys: METRICS.slice(3, 5), unit: unit ?? 'bytes', operation: 'swap_used'},
    'swap utilization': {keys: METRICS.slice(3, 5), unit: '%', operation: 'swap_percent'}
  }[quantity.toLowerCase()];
  if (!derived || (unit && derived.unit === '%')) throw new Error('Unsupported or ambiguous gauge or unit; select one quantity, not a batch.');
  return {...derived, places};
}

function presentation(answer, selection, operands) {
  if (selection.places === null) return answer;
  // Source byte/count gauges were validated as exact non-negative safe integers.
  // Round the rational built from those originals, never the floating-point
  // displayed value, and never change the source readings or their timestamps.
  let numerator = BigInt(operands[0]);
  if (operands.length === 2) numerator -= BigInt(operands[1]);
  let denominator = BigInt(BYTE_DIVISORS[selection.unit] ?? 1);
  if (selection.unit === '%') {
    numerator *= 100n;
    denominator *= BigInt(operands[0]);
  }
  const rounded = roundedRatio(numerator, denominator, selection.places);
  return {...answer, rounded_decimal: rounded, decimal_places: selection.places,
    exact_ratio: {numerator: numerator.toString(), denominator: denominator.toString()},
    rounding: 'decimal half-up; presentation only, source readings unchanged',
    summary: answer.summary.replace(`${answer.value} ${answer.unit}.`, `${answer.value} ${answer.unit} (${rounded} ${answer.unit}).`)};
}

function samples(source, selection) {
  const body = source.body;
  if (!object(body) || body.status !== 'success' || body.data?.resultType !== 'vector' || !Array.isArray(body.data.result) || body.data.result.length > 32) throw new Error('Expected a successful bounded instant vector.');
  if (body.warnings?.length || body.infos?.length) throw new Error('Publisher query annotations prevent an unqualified measurement.');
  const picked = selection.keys.map(key => {
    const rows = body.data.result.filter(row => row.metric?.__name__ === key);
    if (rows.length !== 1) throw new Error('A requested gauge is missing or duplicated.');
    const row = rows[0];
    if (row.metric.job !== 'node' || row.metric.instance !== 'demo.prometheus.io:9100') throw new Error('Unexpected publisher series identity.');
    if (!Array.isArray(row.value) || row.value.length !== 2 || row.histogram !== undefined || typeof row.value[0] !== 'number' || !Number.isFinite(row.value[0])) throw new Error('Expected one float gauge sample with an evaluation timestamp.');
    const raw = row.value[1];
    if (typeof raw !== 'string' || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)) throw new Error('Missing or non-finite gauge value.');
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < 0) throw new Error('Gauge count or byte reading is outside exact supported numeric precision.');
    const age = Date.now() / 1000 - row.value[0];
    if (age < -5 || age > 60) throw new Error('The instant-query evaluation timestamp is stale or in the future.');
    return row;
  });
  if (picked.some(row => row.value[0] !== picked[0].value[0])) throw new Error('Derived quantities require the same query evaluation timestamp.');
  return picked;
}

function filesystemResult(source, selection) {
  // All inputs come from one bounded query. Check every gauge and identity so
  // separate devices, errors, missing counters or inconsistent snapshots cannot
  // be silently combined. No assumption about /dev names or filesystem types.
  const all = samples(source, {keys: FS_METRICS});
  const identity = row => Object.fromEntries(Object.entries(row.metric).filter(([k]) => k !== '__name__').sort(([a], [b]) => a.localeCompare(b)));
  const filesystem = identity(all[0]);
  if (filesystem.mountpoint !== '/' || typeof filesystem.device !== 'string' || !filesystem.device ||
      typeof filesystem.fstype !== 'string' || !filesystem.fstype || filesystem.device_error ||
      all.some(row => JSON.stringify(identity(row)) !== JSON.stringify(filesystem))) throw new Error('Root filesystem samples must have one identical complete mount/device identity.');
  const values = Object.fromEntries(all.map(row => [row.metric.__name__.slice('node_filesystem_'.length), Number(row.value[1])]));
  if (values.device_error !== 0 || ![0, 1].includes(values.readonly)) throw new Error('The exporter reports a filesystem error or an invalid read-only flag.');
  if (values.avail_bytes > values.free_bytes || values.free_bytes > values.size_bytes || values.files_free > values.files) throw new Error('Filesystem free, available or inode counts exceed their source totals.');
  const picked = selection.keys.map(key => all.find(row => row.metric.__name__ === key));
  const operands = picked.slice(0, -2).map(row => Number(row.value[1]));
  let value = operands[0], formula = 'publisher-reported gauge';
  if (operands.length === 2) {
    value = operands[0] - operands[1];
    formula = selection.operation.includes('inode') ? 'files - files_free' : 'size_bytes - free_bytes';
    if (selection.unit === '%') {
      if (operands[0] === 0) throw new Error('Zero filesystem capacity does not define utilization.');
      value = value / operands[0] * 100;
      formula = '(' + formula + ') / ' + (selection.operation.includes('inode') ? 'files' : 'size_bytes') + ' × 100';
    }
  }
  const divisor = BYTE_DIVISORS[selection.unit] ?? 1;
  value /= divisor;
  if (divisor !== 1) formula += ' / ' + divisor;
  const evaluated = new Date(picked[0].value[0] * 1000).toISOString();
  const scope = selection.label.includes('inode') ? 'file-node counts, not a count of user files' :
    selection.operation === 'filesystem_available' ? 'space available to non-root users, distinct from all free space' :
    'space used is size minus all free space; non-root available space is a separate gauge';
  return presentation({intent: INTENT, ok: true, value, unit: selection.unit, operation: selection.operation, formula,
    resource: 'demo.prometheus.io:9100', job: 'node', filesystem, read_only: values.readonly === 1,
    selected_samples: picked, source_response: source.body, source: 'Public Prometheus demo node exporter',
    source_url: source.url, retrieved_at: source.retrieved_at, source_evaluated_at: evaluated,
    timestamp_scope: 'Instant-query evaluation time; underlying scrape can predate it within the Prometheus lookback, not an exact observation timestamp.',
    verification: 'publisher_reported_public_demo_telemetry', model_used: false,
    summary: `${value} ${selection.unit}. Root filesystem ${selection.label} on ${filesystem.device} (${filesystem.fstype}, mount /) at demo.prometheus.io:9100; ${formula}; ${scope}. Public query evaluated ${evaluated}, retrieved ${source.retrieved_at}; underlying scrape may predate evaluation. Not your private cloud account.`,
    as_of: new Date().toISOString()}, selection, operands);
}

export function createPrometheusPublic() {
  const cache = new Map();
  let cooldown = 0, queue = Promise.resolve(), lastFetch = 0;
  async function publicSource(fetcher, query = QUERY) {
    const memo = cache.get(query);
    if (memo && Date.now() - memo.at < 15000) return memo.promise;
    if (Date.now() < cooldown) throw new Error('The public source is rate limited; retry later.');
    const url = API + '?query=' + encodeURIComponent(query);
    const promise = queue.catch(() => {}).then(async () => {
      if (Date.now() < cooldown) throw new Error('The public source is rate limited; retry later.');
      for (let attempt = 0; attempt < 2; attempt++) {
        await wait(Math.max(0, 700 - (Date.now() - lastFetch)));
        let response;
        lastFetch = Date.now();
        try { response = await fetcher(url, {headers: {'User-Agent': 'Telewire-Cloud/21 (Telegraph S2; github.com/zkasuran; bounded public telemetry)', Accept: 'application/json'}, signal: AbortSignal.timeout(5000)}); }
        catch { if (attempt) throw new Error('The public Prometheus source could not be reached.'); await wait(1000); continue; }
        if (response.status === 429) {
          const raw = response.headers.get('Retry-After'), seconds = raw === null ? NaN : Number(raw);
          cooldown = Number.isFinite(seconds) ? Date.now() + Math.max(30, seconds) * 1000 : Math.max(Date.now() + 30000, Date.parse(raw) || 0);
          await response.body?.cancel(); throw new Error('The public source is rate limited; retry later.');
        }
        if ([500, 502, 503, 504].includes(response.status) && !attempt) { await response.body?.cancel(); await wait(1000); continue; }
        if (!response.ok) throw new Error('Public Prometheus returned HTTP ' + response.status + '.');
        const text = await response.text();
        if (text.length > 50000) throw new Error('Publisher query response exceeds the bounded gauge limit.');
        return {body: JSON.parse(text), url, retrieved_at: new Date().toISOString()};
      }
    });
    queue = promise.then(() => {}, () => {});
    const entry = {at: Date.now(), promise};
    cache.set(query, entry);
    try { const source = await promise; entry.at = Date.now(); return source; }
    catch (err) { if (cache.get(query) === entry) cache.delete(query); throw err; }
  }
  return async function prometheusPublic(q, fetcher = fetch) {
    if (![...q.values()].some(v => /(?:node\.)?demo\.prometheus\.io/i.test(v))) return null;
    let source;
    try {
      const selection = select(questionFrom(q));
      source = await publicSource(fetcher, selection.filesystem ? FS_QUERY : QUERY);
      if (selection.filesystem) return filesystemResult(source, selection);
      const picked = samples(source, selection), values = picked.map(row => Number(row.value[1]));
      let value = values[0], formula = 'publisher-reported gauge';
      if (selection.operation !== 'gauge') {
        if (values[1] > values[0]) throw new Error('The available/free quantity exceeds its total in this source snapshot.');
        value = values[0] - values[1];
        formula = selection.operation === 'memory_percent' ? '(MemTotal - MemAvailable) / MemTotal × 100' : selection.operation === 'swap_percent' ? '(SwapTotal - SwapFree) / SwapTotal × 100' : 'SwapTotal - SwapFree';
        if (selection.operation.endsWith('percent')) {
          if (values[0] === 0) throw new Error('Zero total capacity does not define a utilization percentage.');
          value = value / values[0] * 100;
        }
      }
      const divisor = BYTE_DIVISORS[selection.unit] ?? 1;
      value /= divisor;
      if (divisor !== 1) formula += ' / ' + divisor;
      const metric = selection.metric ?? selection.operation;
      const process = selection.keys.some(k => k.startsWith('process_'));
      const detail = process ? 'the node-exporter process, not all host processes' : selection.operation === 'memory_percent' ? 'used memory defined as MemTotal minus Linux MemAvailable (an available-memory estimate), not total minus MemFree' : 'the publicly monitored demo host';
      return presentation({intent: INTENT, ok: true, value, unit: selection.unit, metric, operation: selection.operation, formula,
        resource: 'demo.prometheus.io:9100', job: 'node', selected_samples: picked, source_response: source.body,
        source: 'Public Prometheus demo node exporter', source_url: source.url, retrieved_at: source.retrieved_at,
        source_evaluated_at: new Date(picked[0].value[0] * 1000).toISOString(),
        timestamp_scope: 'Instant-query evaluation time; underlying scrape can predate it within the Prometheus lookback, not an exact observation timestamp.',
        verification: 'publisher_reported_public_demo_telemetry', model_used: false,
        summary: `${value} ${selection.unit}. ${metric} for ${detail} at demo.prometheus.io:9100; ${formula}. Public Prometheus query evaluated ${new Date(picked[0].value[0] * 1000).toISOString()}, retrieved ${source.retrieved_at}; underlying scrape may predate evaluation. Not your private cloud account.`,
        as_of: new Date().toISOString()}, selection, values);
    } catch (err) { return fail(err.message, source); }
  };
}
export const prometheusPublic = createPrometheusPublic();
