// Use only the freshly downloaded worker's established, bounded schema proofs.
// This adds output-route coverage; it does not infer an open-ended quality label.
import {referenceSchema, boundedEmit} from './refs-entry.mjs';
import {dependencySchema} from './dependencies-entry.mjs';
import {parseExact} from './schema.mjs';

const PREFIXES = [
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '
];
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const POINTER = 'https://www.rfc-editor.org/rfc/rfc6901#section-6';
const bytes = value => new TextEncoder().encode(value).length;

function outputAssess(value, establishedAssess) {
  if (!value || typeof value.task !== 'string' || typeof value.output !== 'string' ||
      bytes(JSON.stringify(value)) > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  const prefix = PREFIXES.find(p => task.startsWith(p));
  if (!prefix) return null;
  const raw = task.slice(prefix.length);
  // Each proof refuses unsupported keywords, remote/recursive references,
  // duplicate names and excess work. Never combine transformations that could
  // alter JSON Pointer targets or annotation scope.
  const reference = referenceSchema(raw);
  const dependency = reference ? null : dependencySchema(raw);
  const rewritten = reference?.resolved_schema_json || dependency?.assertion_schema_json || raw;
  if (!reference && !dependency && task === value.task) return null;
  const normalized = {task: prefix + rewritten, output: value.output};
  const answer = establishedAssess(normalized);
  if (!answer || answer.intent !== 'LLM_OUTPUT_EVALUATION_GENERAL' ||
      !answer.model?.startsWith('none; deterministic ') ||
      typeof answer.evidence?.valid !== 'boolean' || answer.evidence.output !== value.output ||
      answer.rating !== (answer.evidence.valid ? 'Excellent' : 'Fails') ||
      answer.score !== 10 * Number(answer.evidence.valid) ||
      !Array.isArray(answer.strengths) || !Array.isArray(answer.errors)) return null;
  const valid = answer.evidence.valid;
  const summary = parseExact(answer.summary);
  const reason = valid ? 'satisfies: the supplied JSON output validates against every assertion in the supplied supported schema.' :
    'fails: ' + answer.errors.slice(0, 8).map(f => `${f.instance_path || '/'} [${f.keyword}] ${f.detail || 'The supplied assertion fails.'}`).join(' ');
  answer.reason = reason;
  answer.headline = reason.slice(0, 140);
  answer.reason_scope = 'Computed JSON text/schema compliance from the original supplied output; findings refer to the disclosed assertion schema. No factual, tone, safety or general-quality claim is inferred.';
  answer.evidence = {...answer.evidence, task: value.task, output: value.output, schema_json: raw,
    ...(reference ? {resolved_schema_json: rewritten, references: reference.references} : {}),
    ...(dependency ? {assertion_schema_json: rewritten, dependencies: dependency.dependencies} : {})};
  answer.summary = boundedEmit({...summary, rating: answer.rating, score: parseExact(String(answer.score)),
    reason, task: value.task, schema_json: raw, output: value.output, valid}, 256000);
  answer.assessment_scope = 'Sole stated JSON text/schema compliance requirement, including only the disclosed bounded same-document references or conditional schema dependencies. This is not general factual, citation, tone, safety or task-quality certification.';
  answer.rating_kind = 'computed single-task JSON text/schema compliance; Excellent when satisfied, Fails otherwise; not an observed human or model quality grade';
  answer.score_kind = '10 times satisfied sole formal requirements (one); not an observed human quality label or network scorer reward';
  answer.input_handling = {task_unchanged: true, output_unchanged: true,
    normalized_task: normalized.task,
    scope: 'Only surrounding ASCII instruction whitespace and a proved validity-equivalent schema representation change for dispatch; original task, schema and output bytes are retained in evidence.'};
  if (reference) {
    answer.reference_handling = {references: reference.references, definition_maps: reference.definitions,
      remote_fetches: 0, instance_modified: false,
      scope: 'Established bounded acyclic same-document JSON Pointer resolution; references apply independently of sibling assertions. $defs does not itself assert instance validity.',
      findings_scope: 'Instance paths are original; assertion findings describe the disclosed resolved schema.'};
    answer.sources = [...new Set([...answer.sources, CORE+'#section-8.2.3.1', CORE+'#section-8.2.4', POINTER])];
    if (reference.root_id !== undefined) {
      answer.evidence.root_id = reference.root_id;
      answer.reference_handling.root_resource_identifier = reference.root_id;
      answer.sources.push(CORE+'#section-8.2.1');
    }
    if (reference.annotations) {
      answer.evidence.annotations = reference.annotations;
      answer.annotation_handling = {annotations: reference.annotations, defaults_inserted: false,
        content_validation_performed: false, scope: 'Documented nonassertive annotations are excluded only at schema positions, preserving assertion data and original output bytes.'};
      answer.sources.push(CORE+'#section-8.3', 'https://json-schema.org/draft/2020-12/json-schema-validation#section-9',
        'https://json-schema.org/draft/2020-12/json-schema-validation#section-8.1');
    }
  }
  if (dependency) {
    answer.dependency_handling = {dependencies: dependency.dependencies, remote_fetches: 0, instance_modified: false,
      scope: 'Established dependentSchemas proof: each dependent schema applies independently to the entire object instance when its trigger property is present.',
      findings_scope: 'Instance paths are original; assertion findings describe the disclosed rewritten schema.'};
    answer.sources = [...new Set([...answer.sources, CORE+'#section-10.2.2.4', CORE+'#section-10.2.2.1', CORE+'#section-10.2.1.1'])];
  }
  return answer;
}

export {outputAssess};
