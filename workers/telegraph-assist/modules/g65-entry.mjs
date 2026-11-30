// Keep the actual downloaded main module, including the sibling repair chain.
import previous from './repair-entry.mjs';
import {assess as establishedAssess} from './entry.mjs';
import {input} from './saved-entry.mjs';
import {check} from './schema-pattern.mjs';

const PREFIXES = [
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '
];
const VALIDATION = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const REGEX = 'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns';

function assess(value) {
  const existing = establishedAssess(value);
  if (existing) return existing;
  if (!value || typeof value.task !== 'string' || typeof value.output !== 'string' ||
      new TextEncoder().encode(JSON.stringify(value)).length > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
  const prefix = PREFIXES.find(p => task.startsWith(p));
  if (!prefix) return null;
  const schema = task.slice(prefix.length);
  let checked;
  try {checked = check(schema, value.output);} catch {return null;}
  if (!checked) return null;
  const {valid, findings, findings_count} = checked;
  const rating = valid ? 'Excellent' : 'Fails', score = 10 * Number(valid);
  const reason = valid ? 'satisfies: the supplied JSON output validates against every assertion in the supplied supported schema.' :
    'fails: ' + findings.slice(0, 8).map(f => `${f.instance_path || '/'} [${f.keyword}] ${f.detail}`).join(' ') +
    (findings_count > 8 ? ` (${findings_count - 8} additional findings.)` : '');
  const sources = [VALIDATION+'#section-6.3.3', CORE+'#section-10.3.2.2', CORE+'#section-10.3.2.3', REGEX];
  return {
    intent: 'LLM_OUTPUT_EVALUATION_GENERAL', rating, score, reason,
    strengths: valid ? [{keyword:'schema', detail:reason, source:sources}] : [],
    errors: findings.map(f => ({...f, source:sources})),
    summary: JSON.stringify({rating, score, reason, task:value.task, output:value.output, schema_json:schema, valid}),
    headline: reason.slice(0, 140),
    evidence: {task:value.task, output:value.output, schema_json:schema, valid,
      findings_count, satisfied_requirements:Number(valid), total_requirements:1},
    assessment_scope: 'Sole supplied JSON Schema Draft 2020-12 compliance requirement. pattern applies to strings only; every matching patternProperties schema applies independently, together with properties; additionalProperties applies only to unmatched names. Unsupported syntax, ambiguous JSON, unknown keywords and excess work abstain.',
    rating_kind: 'computed single-task JSON Schema compliance; Excellent when satisfied, Fails otherwise; not an observed human or model quality grade',
    score_kind: '10 times satisfied sole formal requirements (one); not a general quality grade or network scorer reward',
    reason_scope: 'Computed assertions against original caller bytes; no factual, tone, citation, safety or general-quality certification.',
    pattern_handling: {engine:'bounded state-set automaton', flags:'none', case_sensitive:true,
      unanchored_by_default:true, code_unit_semantics:'ECMAScript UTF-16 without unicode flag',
      whole_pattern_native_execution:false, max_pattern_code_units:512, max_states:256,
      max_finite_repeat:64, assertion_work_budget:100000,
      subset:'Concatenated literals, dot, character classes, documented escapes, start/end anchors and bounded/optional/unbounded atom quantifiers. Groups, alternation, backreferences, lookaround and unsupported escapes abstain.'},
    sources, source:sources[0], model:'none; deterministic bounded JSON Schema pattern validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. Pattern semantics: Ecma International, ECMA-262.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; ECMA-262 copyright notice for referenced specification',
    confidence:1, confidence_kind:'deterministic compliance, not a calibrated quality probability',
    as_of:new Date().toISOString()
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/evaluate-output') {
      const value = input(url.searchParams);
      if (!establishedAssess(value)) {
        const answer = assess(value);
        if (answer) return new Response(JSON.stringify(answer), {headers:{
          'content-type':'application/json; charset=utf-8', 'cache-control':'no-store',
          'access-control-allow-origin':'*'
        }});
      }
    }
    return previous.fetch(request, env, ctx);
  }
};
export {assess};
