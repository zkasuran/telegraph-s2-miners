// Downloaded g32 entry; bounded grammar rejection and request-specific reasons.
import previous, {assess as typeAssess} from './previous-entry.mjs';
import {parseExact, check, supported, budget} from './schema.mjs';

const STANDARD = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const RULE = 'Validation keywords in a schema impose requirements for successful validation of an instance. These keywords are all assertions without any annotation behavior.';
const JSON_STANDARD = 'https://www.rfc-editor.org/rfc/rfc8259#section-2';
const JSON_RULE = 'A JSON generator produces JSON text. The resulting text MUST strictly conform to the JSON grammar.';
const PREFIXES = ['Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '];

function input(q) {
  if ([...q.keys()].some(k => q.getAll(k).length !== 1)) return null;
  if (q.has('task')) {
    if ([...q.keys()].some(k => !['task', 'output'].includes(k)) || !q.has('output')) return null;
    return {task: q.get('task'), output: q.get('output')};
  }
  const keys = [...q.keys()];
  if (keys.length !== 1 || !['text', 'query', 'question', 'q', 'input', 'content'].includes(keys[0])) return null;
  try {
    const value = parseExact(q.get(keys[0]));
    return value && Object.keys(value).length === 2 && typeof value.task === 'string' && typeof value.output === 'string' ?
      {task: value.task, output: value.output} : null;
  } catch { return null; }
}

function assess(value) {
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const prefix = PREFIXES.find(p => value.task.startsWith(p));
  if (!prefix) return null;
  const raw = value.task.slice(prefix.length);
  let result;
  try { result = check(raw, value.output); } catch { return null; }
  if (!result) return null;
  const existing = typeAssess(value);
  if (existing) return existing;
  const {valid, findings, findings_count} = result;
  const rating = valid ? 'Excellent' : 'Fails', score = 10 * Number(valid);
  const summary = JSON.stringify({rating, score, valid, schema_json: raw, output: value.output});
  return {
    intent: 'LLM_OUTPUT_EVALUATION_GENERAL', rating, score,
    strengths: valid ? [{keyword: 'schema', detail: 'The supplied instance validates against every supported assertion in the supplied schema.', source: STANDARD}] : [],
    errors: findings.map(f => ({...f, source: [STANDARD, CORE]})),
    summary, headline: summary.slice(0, 140),
    evidence: {task: value.task, output: value.output, schema_json: raw, valid,
      satisfied_requirements: Number(valid), total_requirements: 1, findings_count},
    assessment_scope: 'Sole task requirement: JSON Schema Draft 2020-12 validation. Unknown assertions, references, ambiguity and excess work are excluded.',
    rating_kind: 'computed single-task schema compliance; Excellent when satisfied, Fails otherwise',
    score_kind: '10 times satisfied formal tasks divided by total formal tasks; not a human or model quality label',
    reason: RULE, reason_scope: 'Exact validation specification section 6 excerpt; assertions and applicators use the cited validation/core specifications.',
    sources: [STANDARD, CORE], source: STANDARD,
    model: 'none; deterministic structural JSON Schema validation',
    attribution: 'JSON Schema Draft 2020-12; A. Wright, H. Andrews, B. Hutton, G. Dennis; IETF Internet-Drafts draft-bhutton-json-schema-validation-01 and draft-bhutton-json-schema-01.',
    licence: 'IETF Trust Legal Provisions 5.0, section 3.c.iii',
    confidence: 1, confidence_kind: 'deterministic assertion check, not a calibrated probability',
    as_of: new Date().toISOString()
  };
}

function taskInput(q) {
  if ([...q.keys()].some(k => q.getAll(k).length !== 1)) return null;
  if (q.has('task')) {
    if ([...q.keys()].some(k => !['task', 'result'].includes(k)) || !q.has('result')) return null;
    return {task: q.get('task'), result: q.get('result')};
  }
  const keys = [...q.keys()];
  if (keys.length !== 1 || !['text', 'query', 'question', 'q', 'input', 'content'].includes(keys[0])) return null;
  try {
    const value = parseExact(q.get(keys[0]));
    return value && Object.keys(value).length === 2 && typeof value.task === 'string' && typeof value.result === 'string' ?
      {task: value.task, result: value.result} : null;
  } catch { return null; }
}

function taskCheck(raw, result) {
  try { return check(raw, result); }
  catch (error) {
    // Parser/validator resource limits and duplicate names are not syntax verdicts.
    if (/complexity limit|work limit/i.test(error.message)) return null;
    try { if (!supported(parseExact(raw), budget())) return null; } catch { return null; }
    try { JSON.parse(result); return null; }
    catch (syntax) {
      if (!(syntax instanceof SyntaxError)) return null;
      return {valid: false, findings_count: 1, json_syntax_valid: false,
        findings: [{instance_path: '', keyword: 'json_syntax',
          detail: 'The supplied result is not a JSON text under the RFC 8259 grammar (JSON-text = ws value ws).'}]};
    }
  }
}

function taskAssess(value) {
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const prefix = PREFIXES.find(p => value.task.startsWith(p));
  const judgePrefix = 'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ';
  const judgeSuffix = '. State the verdict and cite the supplied value. Do not infer a value that was not supplied.';
  let raw;
  if (prefix) raw = value.task.slice(prefix.length);
  else if (value.task.startsWith(judgePrefix) && value.task.endsWith(judgeSuffix)) {
    raw = value.task.slice(judgePrefix.length, -judgeSuffix.length);
    // Preserve the established type response for every parseable result.
    try {
      const schema = parseExact(raw);
      if (schema && Object.hasOwn(schema, 'type') && Object.keys(schema).every(k => ['type', '$schema'].includes(k))) {
        try { JSON.parse(value.result); return null; } catch { /* Syntax check below. */ }
      }
    } catch { return null; }
  } else return null;
  const checked = taskCheck(raw, value.result);
  if (!checked) return null;
  const {valid, findings, findings_count} = checked;
  const verdict = valid ? 'satisfies' : 'fails';
  const syntaxFailure = checked.json_syntax_valid === false;
  const sources = syntaxFailure ? [JSON_STANDARD, STANDARD, CORE] : [STANDARD, CORE];
  const reason = valid ? 'satisfies: the supplied JSON result validates against every supported assertion in the supplied schema.' :
    'fails: ' + findings.slice(0, 8).map(f => `${f.instance_path || '/'} [${f.keyword}] ${f.detail}`).join(' ') +
      (findings_count > 8 ? ` (${findings_count - 8} additional findings; see evidence.)` : '');
  // Existing YAMLs expose summary as their signal; include the actual reason there.
  const summary = JSON.stringify({verdict, reason, valid, schema_json: raw, result: value.result});
  return {
    intent: 'TASK_EXECUTION_QUALITY_GENERAL', verdict, reason,
    reason_scope: 'Computed assertion findings for the supplied task/result; not a model-written judgment.',
    rule: syntaxFailure ? JSON_RULE : RULE,
    summary, headline: reason.slice(0, 140),
    evidence: {task: value.task, result: value.result, schema_json: raw, valid,
      ...(syntaxFailure ? {json_syntax_valid: false} : {}),
      findings: findings.map(f => ({...f, source: f.keyword === 'json_syntax' ? [JSON_STANDARD] : [STANDARD, CORE]})), findings_count},
    assessment_scope: 'Sole task requirement: JSON text satisfying JSON Schema Draft 2020-12. Unknown assertions, references, duplicate keys, ambiguity and excess work are excluded.',
    verdict_kind: 'computed formal task compliance, not an observed human or model quality label',
    sources, source: sources[0],
    model: 'none; deterministic JSON grammar and structural and numerical JSON Schema validation',
    attribution: 'JSON Schema Draft 2020-12; A. Wright, H. Andrews, B. Hutton, G. Dennis; IETF Internet-Drafts draft-bhutton-json-schema-validation-01 and draft-bhutton-json-schema-01. JSON grammar: RFC 8259, T. Bray.',
    licence: 'IETF Trust Legal Provisions 5.0, section 3.c.iii',
    confidence: 1, confidence_kind: 'deterministic assertion check, not a calibrated probability',
    as_of: new Date().toISOString()
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');
    if (path === '/evaluate-output' || path === '/task-quality') {
      const body = path === '/evaluate-output' ? assess(input(url.searchParams)) : taskAssess(taskInput(url.searchParams));
      if (body) return new Response(JSON.stringify(body), {headers: {
        'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
        'access-control-allow-origin': '*'
      }});
    }
    return previous.fetch(request, env, ctx);
  }
};
export {input, assess, taskInput, taskCheck, taskAssess};
