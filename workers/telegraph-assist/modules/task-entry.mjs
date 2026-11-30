// Extend the deployed annotation semantics to sole-schema task/result checks.
// All existing modules and non-task routes are delegated without alteration.
import original from './entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {formalCheck, exactAssess} from './base-entry.mjs';
import {annotationSchema, emit} from './annotations.mjs';
import {parseExact} from './schema.mjs';

const FORMAL = 'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ';
const PREFIXES = [FORMAL,
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES = ['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.', '.', ''];

function taskAnnotations(q) {
  const value = taskInput(q);
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  // Preserve all already-supported task answers, including their response scope.
  if (exactAssess({...value, task}) || formalCheck({...value, task})) return null;
  const prefix = PREFIXES.find(p => task.startsWith(p));
  if (!prefix) return null;
  const rest = task.slice(prefix.length);
  const suffixes = prefix === FORMAL || prefix.startsWith('Produce ') ? [''] : SUFFIXES;
  for (const suffix of suffixes) {
    if (suffix && !rest.endsWith(suffix)) continue;
    const raw = suffix ? rest.slice(0, -suffix.length) : rest;
    const schema = annotationSchema(raw);
    if (!schema) continue;
    const normalized = {task: FORMAL + schema.assertion_schema_json, result: value.result};
    const checked = formalCheck(normalized);
    if (checked && typeof checked.valid === 'boolean') return {value, schema, normalized, valid: checked.valid};
  }
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.pathname.replace(/\/+$/, '') !== '/task-quality')
      return original.fetch(request, env, ctx);
    const checked = taskAnnotations(url.searchParams);
    if (!checked) return original.fetch(request, env, ctx);
    if (url.searchParams.has('task')) url.searchParams.set('task', checked.normalized.task);
    else url.searchParams.set([...url.searchParams.keys()][0], JSON.stringify(checked.normalized));
    const response = await original.fetch(new Request(url, request), env, ctx);
    const answer = await response.json();
    if (response.status !== 200 || answer.intent !== 'TASK_EXECUTION_QUALITY_GENERAL' ||
        !answer.model?.startsWith('none; deterministic ') || answer.evidence?.valid !== checked.valid ||
        answer.evidence.result !== checked.value.result || answer.verdict !== (checked.valid ? 'satisfies' : 'fails') ||
        answer.score !== 10 * Number(checked.valid))
      throw new Error('Established task assessment did not match annotation proof');
    const summary = parseExact(answer.summary);
    answer.evidence = {...answer.evidence, task: checked.value.task, schema_json: checked.schema.schema_json,
      assertion_schema_json: checked.schema.assertion_schema_json, annotations: checked.schema.annotations};
    answer.summary = emit({...summary, schema_json: checked.schema.schema_json, result: checked.value.result});
    answer.annotation_handling = {
      scope: 'Only documented Draft 2020-12 metadata/content annotations in schema positions are excluded from instance-validity assertions. Original task, schema and result bytes are retained. No defaults are inserted; no content is decoded or validated.',
      annotations: checked.schema.annotations, defaults_inserted: false, content_validation_performed: false};
    answer.sources = [...new Set([...answer.sources, ...checked.schema.sources])];
    answer.assessment_scope = 'Sole stated JSON text/schema compliance requirement, including documented Draft 2020-12 annotation semantics. This is not factual, tone, safety, media-content or general-quality certification.';
    return new Response(JSON.stringify(answer), {status: response.status, headers: response.headers});
  }
};
export {taskAnnotations};
