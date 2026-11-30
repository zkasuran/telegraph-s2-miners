// Preserve the downloaded shared-worker entry; assess only exact literal tasks.
import previous, {input, assess as existingAssess, taskCheck, taskInput} from './saved-entry.mjs';
import {parseExact} from './schema.mjs';

const JSON_STANDARD = 'https://www.rfc-editor.org/rfc/rfc8259#section-10';
const VALIDATION = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const RULE = 'A JSON generator produces JSON text. The resulting text MUST strictly conform to the JSON grammar.';
const PREFIXES = ['Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '];

function assess(value) {
  const established = existingAssess(value);
  if (established) return established;
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const prefix = PREFIXES.find(p => value.task.startsWith(p));
  if (!prefix) return null;
  const schema = value.task.slice(prefix.length);
  const result = taskCheck(schema, value.output);
  if (!result || result.json_syntax_valid !== false) return null;
  const reason = 'Fails: the supplied output is not a JSON text under the RFC 8259 grammar (JSON-text = ws value ws).';
  const summary = JSON.stringify({rating: 'Fails', score: 0, reason, valid: false,
    json_syntax_valid: false, schema_json: schema, output: value.output});
  return {
    intent: 'LLM_OUTPUT_EVALUATION_GENERAL', rating: 'Fails', score: 0,
    strengths: [], errors: result.findings.map(f => ({...f, source: [JSON_STANDARD]})),
    summary, headline: reason, reason, rule: RULE,
    evidence: {task: value.task, output: value.output, schema_json: schema, valid: false,
      json_syntax_valid: false, satisfied_requirements: 0, total_requirements: 1,
      findings_count: result.findings_count},
    assessment_scope: 'Sole task requirement: JSON text satisfying the supplied supported JSON Schema Draft 2020-12 schema. This assessment establishes only the JSON grammar failure; unknown schemas, duplicate names, ambiguity and resource limits abstain.',
    rating_kind: 'computed single-task JSON grammar compliance; Fails because required JSON syntax is invalid',
    score_kind: '10 times satisfied formal tasks divided by total formal tasks; not a human or model quality label',
    reason_scope: 'Deterministic grammar failure for the supplied bytes, not a model-written general evaluation.',
    sources: [JSON_STANDARD, VALIDATION, CORE], source: JSON_STANDARD,
    model: 'none; deterministic JSON grammar rejection',
    attribution: 'JSON grammar: RFC 8259, T. Bray. JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis.',
    licence: 'IETF Trust Legal Provisions 5.0, section 3.c.iii',
    confidence: 1, confidence_kind: 'deterministic syntax rejection, not a calibrated quality probability',
    as_of: new Date().toISOString()
  };
}

const EQUALITY = 'https://tc39.es/ecma262/multipage/abstract-operations.html#sec-isstrictlyequal';
const STRING_EQUALITY = 'https://tc39.es/ecma262/multipage/abstract-operations.html#sec-samevaluenonnumber';

function exactLiteral(task) {
  const word = /^Return exactly the word ([A-Za-z]+)\.?$/.exec(task);
  if (word) return word[1];
  const prefix = 'Return exactly this text: ';
  if (!task.startsWith(prefix)) return null;
  try {
    const literal = parseExact(task.slice(prefix.length));
    return typeof literal === 'string' ? literal : null;
  } catch { return null; }
}

function exactAssess(value) {
  if (!value || typeof value.task !== 'string' || typeof value.result !== 'string' ||
      new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const expected = exactLiteral(value.task);
  if (expected === null) return null;
  // No trimming, case folding, Unicode normalization, correction or inference.
  const valid = value.result === expected;
  let firstMismatch = null;
  if (!valid) {
    let i = 0;
    while (i < Math.min(expected.length, value.result.length) && expected[i] === value.result[i]) i++;
    firstMismatch = i;
  }
  const verdict = valid ? 'satisfies' : 'fails';
  const reason = valid ? 'satisfies: the supplied result is exactly the required text; every UTF-16 code unit and the length match.' :
    `fails: the supplied result differs from the required text at UTF-16 code-unit index ${firstMismatch}; required length ${expected.length}, supplied length ${value.result.length}.`;
  const score = 10 * Number(valid);
  const summary = JSON.stringify({verdict, reason, score, task: value.task, result: value.result,
    expected, valid});
  return {
    intent: 'TASK_EXECUTION_QUALITY_GENERAL', verdict, reason, score,
    summary, headline: reason,
    evidence: {task: value.task, result: value.result, expected, valid,
      expected_code_units: expected.length, result_code_units: value.result.length,
      first_mismatch_code_unit: firstMismatch, satisfied_requirements: Number(valid), total_requirements: 1},
    assessment_scope: 'Sole explicit exact-output requirement: Return exactly the word <ASCII letters>[.] or Return exactly this text: <JSON string literal>. No general task evaluation or additional instructions are inferred.',
    verdict_kind: 'computed exact-text compliance, not a human or model quality label',
    score_kind: '10 times satisfied exact-output requirements divided by total requirements (one); not a general quality rating or scorer reward',
    reason_scope: 'Computed comparison of the supplied task literal and supplied result; all result characters are preserved.',
    sources: [EQUALITY, STRING_EQUALITY], source: EQUALITY,
    model: 'none; deterministic exact string comparison',
    attribution: 'String equality semantics: Ecma International, ECMA-262, IsStrictlyEqual and SameValueNonNumber. Task and result literals are caller-supplied.',
    confidence: 1, confidence_kind: 'deterministic exact comparison, not a calibrated quality probability',
    as_of: new Date().toISOString()
  };
}

// Complete only an established formal assessment's missing response field.
// One task is being assessed: the entire supplied schema must validate.
function formalCheck(value) {
  if (!value || typeof value.task !== 'string' || typeof value.result !== 'string' ||
      new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const prefix = PREFIXES.find(p => value.task.startsWith(p));
  const judgePrefix = 'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ';
  const judgeSuffix = '. State the verdict and cite the supplied value. Do not infer a value that was not supplied.';
  let schema;
  if (prefix) schema = value.task.slice(prefix.length);
  else if (value.task.startsWith(judgePrefix) && value.task.endsWith(judgeSuffix))
    schema = value.task.slice(judgePrefix.length, -judgeSuffix.length);
  else return null;
  return taskCheck(schema, value.result);
}

function completeFormalScore(value, checked, answer) {
  if (!value || !checked || !answer || Object.hasOwn(answer, 'score') ||
      answer.intent !== 'TASK_EXECUTION_QUALITY_GENERAL' ||
      !answer.model?.startsWith('none; deterministic ') ||
      typeof checked.valid !== 'boolean' || answer.evidence?.valid !== checked.valid ||
      answer.evidence?.result !== value.result ||
      answer.verdict !== (checked.valid ? 'satisfies' : 'fails')) return null;
  let summary;
  try { summary = parseExact(answer.summary); } catch { return null; }
  if (!summary || typeof summary !== 'object' || Array.isArray(summary) ||
      summary.verdict !== answer.verdict || summary.valid !== checked.valid ||
      summary.result !== value.result || Object.hasOwn(summary, 'score')) return null;
  const satisfied = Number(checked.valid), total = 1;
  const score = 10 * satisfied / total;
  return {...answer, score,
    score_kind: '10 times satisfied formal tasks divided by total formal tasks (one); complete JSON text/schema compliance, not an observed human quality grade or scorer reward',
    score_scope: 'Sole explicit requirement: supplied JSON text validates against the entire supplied supported schema. A failed requirement receives 0; a satisfied requirement receives 10. No partial credit or additional quality criteria are inferred.',
    evidence: {...answer.evidence, satisfied_requirements: satisfied, total_requirements: total},
    summary: JSON.stringify({...summary, score})};
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');
    const body = path === '/evaluate-output' ? assess(input(url.searchParams)) :
      path === '/task-quality' ? exactAssess(taskInput(url.searchParams)) : null;
    if (body) return new Response(JSON.stringify(body), {headers: {
      'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
      'access-control-allow-origin': '*'
    }});
    const value = path === '/task-quality' ? taskInput(url.searchParams) : null;
    const checked = formalCheck(value);
    const response = await previous.fetch(request, env, ctx);
    if (checked && response.status === 200) {
      let answer;
      try { answer = await response.clone().json(); } catch { return response; }
      const complete = completeFormalScore(value, checked, answer);
      if (complete) return new Response(JSON.stringify(complete), {status: response.status, headers: response.headers});
    }
    return response;
  }
};
export {assess, exactAssess, exactLiteral, formalCheck, completeFormalScore};
