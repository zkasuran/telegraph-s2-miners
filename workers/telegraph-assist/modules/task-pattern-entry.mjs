// Expose the already-deployed bounded pattern validator to task/result requests.
// Delegate every other route and unsupported request to the actual saved main.
import previous from './g65-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {framedInput} from './frame-entry.mjs';
import {check, parseExact, Decimal} from './schema-pattern.mjs';

const PREFIXES = [
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '
];
const SUFFIXES = ['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.', '.', ''];
const VALIDATION = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const ECMA = 'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns';
const SOURCES = [VALIDATION+'#section-6.3.3', CORE+'#section-10.3.2.2', CORE+'#section-10.3.2.3', ECMA];
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x) && !(x instanceof Decimal);

function hasPattern(s, depth=0) {
  if (!object(s) || depth>48) return false;
  if (Object.hasOwn(s,'pattern') || Object.hasOwn(s,'patternProperties')) return true;
  for (const k of ['properties'])
    if (object(s[k]) && Object.values(s[k]).some(v=>hasPattern(v,depth+1))) return true;
  for (const k of ['additionalProperties','propertyNames','items','contains','not','if','then','else'])
    if (Object.hasOwn(s,k) && hasPattern(s[k],depth+1)) return true;
  for (const k of ['prefixItems','allOf','anyOf','oneOf'])
    if (Array.isArray(s[k]) && s[k].some(v=>hasPattern(v,depth+1))) return true;
  return false;
}

function patternTask(q) {
  const frame=framedInput(q), value=taskInput(q) || frame;
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length>64000) return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  const prefix=PREFIXES.find(p=>task.startsWith(p));
  if (!prefix) return null;
  const rest=task.slice(prefix.length);
  for (const suffix of PREFIXES.indexOf(prefix)<2 ? [''] : SUFFIXES) {
    if (suffix && !rest.endsWith(suffix)) continue;
    const raw=suffix ? rest.slice(0,-suffix.length) : rest;
    try {
      // The supported-schema check runs before looking for a pattern. Never
      // traverse assertion data such as const/enum as if it were a subschema.
      const checked=check(raw,value.result);
      if (checked && hasPattern(parseExact(raw))) return {value,frame,raw,checked};
    } catch { /* Preserve established abstention on ambiguity or excess work. */ }
  }
  return null;
}

function answerFor({value,frame,raw,checked}) {
  const {valid,findings,findings_count}=checked;
  const verdict=valid ? 'satisfies' : 'fails', score=10*Number(valid);
  const reason=valid ? 'satisfies: the supplied JSON result validates against every assertion in the supplied supported schema.' :
    'fails: '+findings.slice(0,8).map(f=>`${f.instance_path || '/'} [${f.keyword}] ${f.detail}`).join(' ')+
    (findings_count>8 ? ` (${findings_count-8} additional findings.)` : '');
  const answer={
    intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    summary:JSON.stringify({verdict,reason,score,task:value.task,result:value.result,schema_json:raw,valid}),
    headline:reason.slice(0,140),
    evidence:{task:value.task,result:value.result,schema_json:raw,valid,
      findings:findings.map(f=>({...f,source:SOURCES})),findings_count,
      satisfied_requirements:Number(valid),total_requirements:1},
    assessment_scope:'Sole supplied JSON text/schema compliance requirement. pattern applies to strings only; every matching patternProperties schema applies independently together with properties; additionalProperties applies only to unmatched names. Unsupported syntax, ambiguous JSON, unknown keywords and excess work retain the established fallback.',
    verdict_kind:'computed sole formal task compliance, not an observed human or model quality label',
    score_kind:'10 times satisfied sole formal requirements (one); not a general quality grade or network scorer reward',
    reason_scope:'Computed assertions against original caller bytes; no factual, tone, citation, safety or general-quality certification.',
    pattern_handling:{engine:'bounded state-set automaton',flags:'none',case_sensitive:true,
      unanchored_by_default:true,code_unit_semantics:'ECMAScript UTF-16 without unicode flag',
      whole_pattern_native_execution:false,max_pattern_code_units:512,max_states:256,
      max_finite_repeat:64,assertion_work_budget:100000,
      subset:'Concatenated literals, dot, character classes, documented escapes, start/end anchors and bounded/optional/unbounded atom quantifiers. Groups, alternation, backreferences, lookaround and unsupported escapes abstain.'},
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic bounded JSON Schema pattern validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. Pattern semantics: Ecma International, ECMA-262.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; ECMA-262 copyright notice for referenced specification',
    confidence:1,confidence_kind:'deterministic compliance, not a calibrated quality probability',as_of:new Date().toISOString()
  };
  if (frame) answer.transport_handling={kind:'explicit_newline_task_result',input_key:frame.key,
    original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true,
    scope:'One explicit Task line and one Result/Output line boundary; framing only is removed, no task/result bytes, extra rubric or prose punctuation are inferred.'};
  return answer;
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
      const checked=patternTask(url.searchParams);
      if (checked) return new Response(JSON.stringify(answerFor(checked)),{headers:{
        'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'
      }});
    }
    return previous.fetch(request,env,ctx);
  }
};
export {patternTask,answerFor};
