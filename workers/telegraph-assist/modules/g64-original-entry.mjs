// Reuse the downloaded worker's exact-copy checker for the corresponding intent.
import base, {assess as existingAssess, exactAssess, formalCheck} from './base-entry.mjs';
import {input, taskInput} from './saved-entry.mjs';
import {annotationAssess} from './annotations.mjs';

function exactOutputAssess(value) {
  if (!value || typeof value.task !== 'string' || typeof value.output !== 'string' ||
      new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const word = /^Return exactly the word [A-Za-z]+\.?$/.exec(value.task);
  if (!value.task.startsWith('Return exactly this text: ') && (!word || word[0] !== value.task)) return null;
  const checked = exactAssess({task: value.task, result: value.output});
  if (!checked) return null;
  const {result, ...evidence} = checked.evidence;
  const rating = checked.evidence.valid ? 'Excellent' : 'Fails';
  const finding = {keyword: 'exact_output', detail: checked.reason,
    expected_code_units: evidence.expected_code_units,
    output_code_units: evidence.result_code_units,
    first_mismatch_code_unit: evidence.first_mismatch_code_unit,
    source: checked.sources};
  return {
    intent: 'LLM_OUTPUT_EVALUATION_GENERAL', rating, score: checked.score,
    strengths: checked.evidence.valid ? [finding] : [],
    errors: checked.evidence.valid ? [] : [finding],
    summary: JSON.stringify({rating, score: checked.score, reason: checked.reason,
      task: value.task, output: value.output, expected: evidence.expected, valid: evidence.valid}),
    headline: checked.reason, reason: checked.reason,
    evidence: {...evidence, output: result, output_code_units: evidence.result_code_units},
    assessment_scope: checked.assessment_scope.replace('result', 'output'),
    rating_kind: 'computed single-task exact-text compliance; Excellent when satisfied, Fails otherwise; not an observed human or model quality grade',
    score_kind: checked.score_kind,
    reason_scope: 'Computed exact comparison of the supplied task literal and supplied output. No factual, citation, tone, safety or other quality claim is inferred.',
    sources: checked.sources, source: checked.source, model: checked.model,
    attribution: checked.attribution, confidence: checked.confidence,
    confidence_kind: checked.confidence_kind, as_of: checked.as_of
  };
}

function legacyAssess(value) { return existingAssess(value) || exactOutputAssess(value); }
function assess(value) { return annotationAssess(value, legacyAssess) || legacyAssess(value); }

const existing = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/evaluate-output') {
      const answer = exactOutputAssess(input(url.searchParams));
      if (answer) return new Response(JSON.stringify(answer), {headers: {
        'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
        'access-control-allow-origin': '*'
      }});
    }
    return base.fetch(request, env, ctx);
  }
};

// Normalize only whitespace surrounding an already-supported formal instruction.
// Never normalize the supplied result, literals inside the task, or unknown tasks.
function normalizedTask(q) {
  const value = taskInput(q);
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  if (task === value.task) return null;
  const normalized = {...value, task};
  const exact = exactAssess(normalized);
  const checked = exact ? {valid: exact.evidence.valid} : formalCheck(normalized);
  if (!checked || typeof checked.valid !== 'boolean') return null;
  return {original: value, normalized, valid: checked.valid};
}

// The base worker already documents these sole-schema instructions in
// typeOnlySchema. Route supported schemas to its established full validator,
// rather than dropping result when assertions other than type are present.
function documentedTask(q) {
  const value = taskInput(q);
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  // Already-established tasks retain their exact response, including old scopes.
  if (exactAssess({...value, task}) || formalCheck({...value, task})) return null;
  const prefixes = [
    'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
    'Validate the result against this JSON Schema Draft 2020-12 schema: ',
    'Validate this result against JSON Schema Draft 2020-12: '
  ];
  const prefix = prefixes.find(p => task.startsWith(p));
  if (!prefix) return null;
  const rest = task.slice(prefix.length);
  const suffixes = [
    '. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
    '. State the verdict and cite the supplied value.', '.', ''
  ];
  for (const suffix of suffixes) {
    if (suffix && !rest.endsWith(suffix)) continue;
    const raw = suffix ? rest.slice(0, -suffix.length) : rest;
    const normalized = {task: 'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ' + raw,
      result: value.result};
    const checked = formalCheck(normalized);
    // Unsupported schemas, duplicate names and excessive work cannot pass this
    // proof gate. No extra task words or result bytes are removed or inferred.
    if (checked && typeof checked.valid === 'boolean') return {
      original: value, normalized, valid: checked.valid,
      kind: 'documented_schema_alias', schema_json: raw
    };
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/evaluate-output') {
      const answer = annotationAssess(input(url.searchParams), legacyAssess);
      if (answer) return new Response(JSON.stringify(answer), {headers: {
        'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
        'access-control-allow-origin': '*'
      }});
    }
    if (request.method !== 'GET' || url.pathname.replace(/\/+$/, '') !== '/task-quality')
      return existing.fetch(request, env, ctx);
    const checked = normalizedTask(url.searchParams) || documentedTask(url.searchParams);
    if (!checked) return existing.fetch(request, env, ctx);
    if (url.searchParams.has('task')) url.searchParams.set('task', checked.normalized.task);
    else url.searchParams.set([...url.searchParams.keys()][0], JSON.stringify(checked.normalized));
    const response = await existing.fetch(new Request(url, request), env, ctx);
    const answer = await response.json();
    // The proof gate above must lead to the existing deterministic assessment.
    if (response.status !== 200 || answer.intent !== 'TASK_EXECUTION_QUALITY_GENERAL' ||
        !answer.model?.startsWith('none; deterministic ') ||
        answer.evidence?.valid !== checked.valid || answer.evidence?.result !== checked.original.result ||
        answer.verdict !== (checked.valid ? 'satisfies' : 'fails') || answer.score !== 10 * Number(checked.valid))
      throw new Error('Established deterministic task assessment did not match its proof');
    const summary = JSON.parse(answer.summary);
    if (Object.hasOwn(summary, 'task')) {
      summary.task = checked.original.task;
      answer.summary = JSON.stringify(summary);
    }
    answer.evidence = {...answer.evidence, task: checked.original.task};
    answer.input_handling = {
      scope: checked.kind === 'documented_schema_alias' ?
        'Existing documented sole-schema instruction and verdict/citation suffix mapped to the established formal validator only after schema support and supplied-result validation are proved. Original task, schema and result bytes are preserved in evidence.' :
        'Only surrounding ASCII space, tab, CR and LF on an explicitly supported task instruction are ignored for dispatch. Original task and result bytes are preserved in evidence.',
      normalized_task: checked.normalized.task, result_unchanged: true,
      ...(checked.kind ? {kind: checked.kind} : {})
    };
    return new Response(JSON.stringify(answer), {status: response.status, headers: response.headers});
  }
};
export {assess, exactOutputAssess, normalizedTask, documentedTask};
