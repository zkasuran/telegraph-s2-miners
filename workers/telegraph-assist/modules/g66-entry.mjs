// Delegate established routes to the actual downloaded main module.
import previous from './task-pattern-entry.mjs';
import {assess as establishedAssess} from './g65-entry.mjs';
import {input} from './saved-entry.mjs';
import {referenceSchema} from './composite-schema.mjs';
import {check} from './composite-validator.mjs';

const PREFIXES = [
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '
];
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const VALIDATION = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const SOURCES = [CORE+'#section-8.2.3.1', CORE+'#section-8.2.4', CORE+'#section-10.2.2.4',
  CORE+'#section-10.3.2.2', CORE+'#section-10.3.2.3', CORE+'#section-8.3',
  VALIDATION+'#section-6.3.3', VALIDATION+'#section-9', VALIDATION+'#section-8.1',
  'https://www.rfc-editor.org/rfc/rfc6901#section-6',
  'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns'];

function assess(value) {
  const existing = establishedAssess(value);
  if (existing) return existing;
  if (!value || typeof value.task !== 'string' || typeof value.output !== 'string' ||
      new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  const prefix = PREFIXES.find(p => task.startsWith(p));
  if (!prefix) return null;
  const normalized = referenceSchema(task.slice(prefix.length));
  if (!normalized) return null;
  let checked;
  try { checked = check(normalized.resolved_schema_json, value.output); } catch { return null; }
  if (!checked) return null;
  const {valid, findings, findings_count} = checked;
  const rating = valid ? 'Excellent' : 'Fails', score = 10 * Number(valid);
  const reason = valid ? 'satisfies: the original supplied JSON output validates against every assertion in the supplied supported schema.' :
    'fails: ' + findings.slice(0,8).map(f => `${f.instance_path || '/'} [${f.keyword}] ${f.detail}`).join(' ') +
    (findings_count > 8 ? ` (${findings_count-8} additional findings.)` : '');
  return {
    intent:'LLM_OUTPUT_EVALUATION_GENERAL', rating, score, reason,
    strengths: valid ? [{keyword:'schema',detail:reason,source:SOURCES}] : [],
    errors:findings.map(f => ({...f,source:SOURCES})),
    summary:JSON.stringify({rating,score,reason,task:value.task,output:value.output,
      schema_json:normalized.schema_json,valid}),
    headline:reason.slice(0,140),
    evidence:{task:value.task,output:value.output,...normalized,valid,findings_count,
      satisfied_requirements:Number(valid),total_requirements:1},
    assessment_scope:'Sole supplied JSON Schema Draft 2020-12 compliance requirement. Bounded pattern/patternProperties, acyclic local JSON Pointer references, documented annotations and dependentSchemas compose. Unknown assertions, unsupported patterns/resource scopes, ambiguous JSON and excess work abstain.',
    reference_handling:{references:normalized.references,definition_maps:normalized.definitions,
      remote_fetches:0,instance_modified:false,
      findings_scope:'Instance paths refer to the original output; findings describe the disclosed resolved assertion schema. Each $ref and its sibling assertions apply independently.'},
    annotation_handling:{annotations:normalized.annotations || [],defaults_inserted:false,
      content_validation_performed:false,annotation_data_traversed_as_assertions:false},
    dependency_handling:'Each present dependentSchemas key applies its subschema to the whole object independently; absent triggers do nothing.',
    rating_kind:'computed single-task schema compliance; not an observed human or model quality grade',
    score_kind:'10 times satisfied sole formal requirements (one); not a general quality grade or network scorer reward',
    reason_scope:'Computed assertions against original caller bytes; no factual, tone, citation, safety or general-quality certification.',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic compositional JSON Schema validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. ECMAScript: Ecma International. JSON Pointer: P. Bryan, K. Zyp, M. Nottingham.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; ECMA-262 copyright notice for referenced specification',
    confidence:1,confidence_kind:'deterministic compliance, not a calibrated quality probability',
    as_of:new Date().toISOString()
  };
}

export default {
  async fetch(request,env,ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/,'') === '/evaluate-output') {
      const value = input(url.searchParams);
      if (!establishedAssess(value)) {
        const answer = assess(value);
        if (answer) return new Response(JSON.stringify(answer),{headers:{
          'content-type':'application/json; charset=utf-8','cache-control':'no-store',
          'access-control-allow-origin':'*'
        }});
      }
    }
    return previous.fetch(request,env,ctx);
  }
};
export {assess};
