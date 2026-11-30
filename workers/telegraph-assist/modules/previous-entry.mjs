// g58: preserve evaluated bytes and assess a bounded, formal output requirement.
// Existing shared-worker routes are delegated to the saved deployed module.
import original from './worker.js';

const TYPES = new Set(['null', 'boolean', 'object', 'array', 'number', 'string', 'integer']);
const STANDARD = 'https://json-schema.org/draft/2020-12/json-schema-validation#section-6.1.1';
const RULE = 'If the value of "type" is a string, then an instance validates successfully if its type matches the type represented by the value of the string.';
const UNION_RULE = 'If the value of "type" is an array, then an instance validates successfully if its type matches any of the types indicated by the strings in the array.';
const INTEGER_RULE = '"integer" which matches any number with a zero fractional part.';
const ATTRIBUTION = 'IETF Internet-Draft draft-bhutton-json-schema-validation-01, JSON Schema Draft 2020-12, section 6.1.1; A. Wright, H. Andrews and B. Hutton.';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'access-control-allow-origin': '*'
  }});
}

function input(q) {
  if ([...q.keys()].some(k => q.getAll(k).length !== 1)) return null;
  if (q.has('task')) {
    if ([...q.keys()].some(k => !['task', 'output'].includes(k))) return null;
    if (!q.has('output')) return null;
    return {task: q.get('task'), output: q.get('output')};
  }
  const keys = [...q.keys()];
  if (keys.length !== 1 || !['text', 'query', 'question', 'q', 'input', 'content'].includes(keys[0])) return null;
  try {
    const raw = q.get(keys[0]);
    const names = [...raw.matchAll(/("(?:\\.|[^"\\])*"[ \t\r\n]*):/g)].map(m => JSON.parse(m[1]));
    if (new Set(names).size !== names.length) return null;
    const obj = JSON.parse(raw);
    if (!obj || Array.isArray(obj) || Object.keys(obj).length !== 2 ||
        typeof obj.task !== 'string' || typeof obj.output !== 'string') return null;
    return {task: obj.task, output: obj.output};
  } catch { return null; }
}

function schemaTask(task) {
  const prefixes = [
    'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
    'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '
  ];
  const prefix = prefixes.find(p => task.startsWith(p));
  if (!prefix) return null;
  const raw = task.slice(prefix.length);
  let schema;
  try { schema = JSON.parse(raw); } catch { return null; }
  if (!schema || Array.isArray(schema) || typeof schema !== 'object') return null;
  // A repeated schema keyword is ambiguous, even when JSON.parse accepts it.
  const names = [...raw.matchAll(/("(?:\\.|[^"\\])*"[ \t\r\n]*):/g)].map(m => JSON.parse(m[1]));
  if (new Set(names).size !== names.length) return null;
  if (Object.keys(schema).some(k => !['type', '$schema'].includes(k))) return null;
  if (Object.hasOwn(schema, '$schema') && schema.$schema !== 'https://json-schema.org/draft/2020-12/schema') return null;
  const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (!allowed.length || allowed.some(t => !TYPES.has(t)) || new Set(allowed).size !== allowed.length) return null;
  return {schema, allowed};
}

function integerLexeme(raw) {
  const m = /^-?(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(raw);
  if (!m) return false;
  const fraction = m[2] || '', digits = m[1] + fraction;
  if (/^0+$/.test(digits)) return true;
  const trailingZeros = (digits.match(/0*$/) || [''])[0].length;
  return BigInt(m[3] || '0') >= BigInt(fraction.length - trailingZeros);
}

function assess(value) {
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const requirement = schemaTask(value.task);
  if (!requirement) return null;
  let parsed;
  // Invalid JSON is left to the existing integration: the sourced conformance
  // suite here establishes type validity, not a general JSON syntax diagnostic.
  try { parsed = JSON.parse(value.output); } catch { return null; }
  const type = parsed === null ? 'null' : Array.isArray(parsed) ? 'array' : typeof parsed;
  const integer = type === 'number' && integerLexeme(value.output.trim());
  const valid = requirement.allowed.some(t => t === type || (t === 'integer' && integer));
  const finding = {keyword: 'type', expected: requirement.schema.type, actual_json_type: type,
    integer, valid, source: STANDARD};
  // Explicit scoring policy: one formal requirement, 10 * satisfied/total.
  // These are computed compliance labels, never an observed human quality grade.
  const score = 10 * Number(valid);
  const rating = valid ? 'Excellent' : 'Fails';
  const summary = JSON.stringify({rating, score, valid, schema: requirement.schema, output: value.output});
  return {
    intent: 'LLM_OUTPUT_EVALUATION_GENERAL', rating, score,
    strengths: valid ? [finding] : [], errors: valid ? [] : [finding],
    summary, headline: summary.slice(0, 140),
    evidence: {task: value.task, output: value.output, schema: requirement.schema, valid,
      actual_json_type: type, integer, satisfied_requirements: Number(valid), total_requirements: 1},
    assessment_scope: 'Sole task requirement: output JSON Schema Draft 2020-12 type assertion. No additional criteria accepted.',
    rating_kind: 'computed single-requirement compliance; Excellent when satisfied, Fails otherwise',
    score_kind: '10 times satisfied formal requirements divided by total formal requirements; not a human or model quality label',
    reason: Array.isArray(requirement.schema.type) ? UNION_RULE : RULE,
    integer_rule: INTEGER_RULE, sources: [STANDARD], source: STANDARD,
    model: 'none; deterministic formal output validation', attribution: ATTRIBUTION,
    licence: 'IETF Trust Legal Provisions 5.0, section 3.c.iii',
    confidence: 1, confidence_kind: 'deterministic assertion check, not a calibrated probability',
    as_of: new Date().toISOString()
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.replace(/\/+$/, '') !== '/evaluate-output') return original.fetch(request, env, ctx);
    const q = url.searchParams;
    const value = input(q);
    const checked = assess(value);
    if (checked) return json(checked);
    let forwarded = request;
    if (q.has('task')) {
      if (q.getAll('task').length !== 1 || !q.get('task').trim()) return json({error: 'invalid_params', detail: 'Supply one non-empty task.'}, 400);
      const aliases = ['output', 'answer', 'response'];
      const key = aliases.find(k => q.has(k));
      if (!key || q.getAll(key).length !== 1) return json({error: 'invalid_params', detail: 'Supply one output; an explicitly empty output is preserved.'}, 400);
      const complete = {task: q.get('task'), output: q.get(key)};
      const text = JSON.stringify(complete);
      if (new TextEncoder().encode(text).length > 64000) return json({error: 'invalid_params', detail: 'The evaluation input exceeds the 64000-byte transport limit.'}, 400);
      // Original readEvaluation trims direct fields, but does not alter bytes
      // inside a complete legacy JSON envelope. The memo also sees those bytes.
      url.search = new URLSearchParams({text}).toString();
      forwarded = new Request(url, request);
    }
    const response = await original.fetch(forwarded, env, ctx);
    const body = await response.clone().json();
    if (body.error === 'model unavailable') return json(body, 502);
    return response;
  }
};

export {input, schemaTask, integerLexeme, assess};
