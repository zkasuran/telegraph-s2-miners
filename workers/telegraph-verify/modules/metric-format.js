// Separate terminal output instructions from blockchain subject/anchor parsing.
// Project actual JSON values by their original byte spans: never round numbers,
// invent missing facts, change verification, or rewrite source timestamps.
const TEXT_KEYS = ['question', 'query', 'q', 'metric'];
const FIELDS = new Set([
  'intent', 'metric', 'chain', 'chain_id', 'address', 'block', 'block_number',
  'block_hash', 'state_root', 'receipts_root', 'block_timestamp', 'verified',
  'proof_verified', 'verification_mode', 'verification_scope', 'source', 'sources',
  'as_of', 'unit', 'value', 'value_uint', 'balance_gwei', 'balance_gwei_exact',
  'balance_eth', 'balance_wei', 'balance_native', 'native_symbol', 'tx_count',
  'tx_count_exact', 'tx_count_unit', 'tx_count_semantics', 'gas_used', 'gas_limit',
  'block_tx_count', 'base_fee_gwei', 'base_fee_wei', 'contract_address', 'calldata',
  'slot', 'token_address', 'holder', 'decimals', 'symbol', 'transaction_hash',
  'receipt_status', 'effective_gas_price_wei', 'gas_fee_wei',
  'first_transfer_amount_raw', 'first_transfer', 'finality_status',
  'balance_observed_at', 'balance_evidence_reused', 'served_at',
]);
const fail = message => Object.assign(new Error(message), {status: 422});
const jsonCommand = /\b(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\b/i;

function extract(text) {
  // Opt out of a JSON summary, not the API's outer response envelope.
  const optOut = /(^|[.!?;])\s*(?:please\s+)?(?:do\s+not|don't)\s+(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:a\s+)?json(?:\s+object)?\s*[.!?]?\s*$/i.exec(text);
  if (optOut) {
    const prefix = text.slice(0, optOut.index + optOut[1].length).trimEnd();
    if (jsonCommand.test(prefix)) throw fail('Conflicting JSON output instructions.');
    return {text: prefix, fields: false};
  }
  const start = jsonCommand.exec(text);
  if (!start) return {text, fields: null};
  // Require a distinct terminal clause. Never remove a chain/height/verdict
  // override, a negated instruction, or text following the requested key list.
  if (start.index && !/[.!?;]\s*$/.test(text.slice(0, start.index)))
    throw fail('JSON output must be a separate terminal formatting clause.');
  const suffix = text.slice(start.index);
  if (/^(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\s*[.!?]?\s*$/i.test(suffix))
    return {text: text.slice(0, start.index).trimEnd(), fields: []};
  const match = /^(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\s+(?:with|containing)\s+(?:(?:only|exactly)\s+)?(?:(?:these|the)\s+)?(?:keys|fields)(?:\s*:\s*|\s+)([\s\S]+)$/i.exec(suffix);
  if (!match) throw fail('Specify JSON output with a terminal comma-separated list of existing top-level keys.');
  const list = match[1].trim().replace(/[.!?]$/, '').trim();
  const key = '(?:[a-z][a-z0-9_]*|"[a-z][a-z0-9_]*"|\'[a-z][a-z0-9_]*\'|`[a-z][a-z0-9_]*`)';
  // Recognize a list delimiter only between complete names. Do not strip
  // conditions or infer fields from free-form trailing prose.
  const separator = '(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)';
  if (list.length > 2048 || !new RegExp('^' + key + '(?:' + separator + key + ')*$').test(list))
    throw fail('JSON output keys must be a flat comma-separated list without factual overrides.');
  const fields = list.split(new RegExp(separator)).map(k => k.trim().replace(/^["'`]|["'`]$/g, ''));
  if (fields.length > 32 || new Set(fields).size !== fields.length || fields.some(k => !FIELDS.has(k)))
    throw fail('Duplicate, recursive or unsupported JSON output key.');
  return {text: text.slice(0, start.index).trimEnd(), fields};
}

export function metricFormatInput(request) {
  const url = new URL(request.url);
  if (!(url.pathname === '/metric' || url.pathname.startsWith('/metric/')) || request.method !== 'GET')
    return {request, fields: null};
  let fields = null;
  const accept = parsed => {
    if (parsed.fields !== null) {
      if (fields !== null && JSON.stringify(fields) !== JSON.stringify(parsed.fields))
        throw fail('Conflicting JSON output instructions.');
      fields = parsed.fields;
    }
    return parsed.text;
  };
  for (const key of TEXT_KEYS) {
    const values = url.searchParams.getAll(key);
    if (values.length) {
      url.searchParams.delete(key);
      for (const value of values) url.searchParams.append(key, accept(extract(value)));
    }
  }
  if (url.pathname.startsWith('/metric/')) {
    const text = decodeURIComponent(url.pathname.slice('/metric/'.length));
    const cleaned = accept(extract(text));
    if (cleaned !== text) url.pathname = '/metric/' + encodeURIComponent(cleaned);
  }
  return {request: fields === null ? request : new Request(url.toString(), request), fields: fields === false ? null : fields};
}

// The body has already passed JSON.parse. Scan only top-level value spans,
// respecting escaped strings and nested arrays/objects, so decimal bytes survive.
function valueSpans(raw) {
  const spans = new Map();
  let i = raw.indexOf('{') + 1;
  const whitespace = () => { while (/\s/.test(raw[i] || '') && i < raw.length) i++; };
  const stringEnd = start => {
    let j = start + 1;
    while (j < raw.length) { if (raw[j] === '\\') j += 2; else if (raw[j++] === '"') return j; }
    throw fail('Malformed observed JSON string.');
  };
  while (i < raw.length) {
    whitespace();
    if (raw[i] === '}') break;
    if (raw[i] !== '"') throw fail('Observed response must be a JSON object.');
    const keyEnd = stringEnd(i), key = JSON.parse(raw.slice(i, keyEnd));
    i = keyEnd; whitespace();
    if (raw[i++] !== ':') throw fail('Malformed observed JSON field.');
    whitespace(); const start = i; let depth = 0;
    while (i < raw.length) {
      const char = raw[i];
      if (char === '"') { i = stringEnd(i); continue; }
      if (!depth && (char === ',' || char === '}')) break;
      if (char === '{' || char === '[') depth++;
      if (char === '}' || char === ']') depth--;
      i++;
    }
    if (spans.has(key)) throw fail('Duplicate observed JSON field.');
    spans.set(key, {start, end: i, raw: raw.slice(start, i).trimEnd()});
    if (raw[i] === ',') i++; else break;
  }
  return spans;
}

export async function metricFormatResponse(response, fields) {
  if (fields === null || !response.ok) return response;
  const raw = await response.clone().text(), body = JSON.parse(raw);
  // A legacy unsupported response must retain its failure, not become an answer.
  if (!body || Array.isArray(body) || body.verified !== true) return response;
  const spans = valueSpans(raw);
  const selected = fields.length ? fields : [...spans.keys()].filter(k => FIELDS.has(k));
  if (selected.some(k => !spans.has(k) || body[k] === undefined))
    throw fail('A requested JSON field is unavailable for this observed metric.');
  const summary = '{' + selected.map(k => JSON.stringify(k) + ':' + spans.get(k).raw).join(',') + '}';
  const target = spans.get('summary');
  if (!target) throw fail('The observed response has no registered summary signal.');
  const encoded = raw.slice(0, target.start) + JSON.stringify(summary) + raw.slice(target.end);
  const headers = new Headers(response.headers);
  headers.delete('content-length'); headers.delete('etag');
  headers.set('cache-control', 'no-store');
  return new Response(encoded, {status: response.status, headers});
}

export function withMetricFormat(worker) {
  return {async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'GET' || !(path === '/metric' || path.startsWith('/metric/')))
      return worker.fetch(request, env, ctx);
    try {
      const input = metricFormatInput(request);
      return await metricFormatResponse(await worker.fetch(input.request, env, ctx), input.fields);
    } catch (error) {
      if (error.status !== 422) throw error;
      return Response.json({intent: 'ONCHAIN_METRIC_VERIFY_GENERAL', verified: false,
        error: 'invalid_output_format', summary: error.message}, {status: 422,
        headers: {'cache-control': 'no-store', 'access-control-allow-origin': '*'}});
    }
  }};
}
