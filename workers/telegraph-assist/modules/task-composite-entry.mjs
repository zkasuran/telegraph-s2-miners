// Expose the deployed compositional validator to the task/result contract.
// Established handlers retain their complete response; unsupported work delegates.
import previous, {assess as outputAssess} from './g66-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {framedInput} from './frame-entry.mjs';
import {patternTask} from './task-pattern-entry.mjs';
import {dependencyTask} from './dependencies-entry.mjs';
import {referenceTask} from './refs-entry.mjs';
import {taskAnnotations} from './task-entry.mjs';
import {exactAssess, formalCheck} from './base-entry.mjs';
import {documentedTask} from './entry.mjs';

const FORMAL='Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ';
const PREFIXES=[FORMAL,
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES=['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.','.',''];

function compositeTask(q) {
  const frame=framedInput(q),value=taskInput(q)||frame;
  if (!value || new TextEncoder().encode(JSON.stringify(value)).length>64000) return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,''),normalizedValue={task,result:value.result};
  const typed=new URLSearchParams(normalizedValue);
  // Explicit typed normalization also covers the established newline frame path.
  if (exactAssess(normalizedValue) || formalCheck(normalizedValue) || documentedTask(typed) ||
      patternTask(typed) || dependencyTask(typed) || referenceTask(typed) || taskAnnotations(typed)) return null;
  const prefix=PREFIXES.find(p=>task.startsWith(p));
  if (!prefix) return null;
  const rest=task.slice(prefix.length);
  for (const suffix of PREFIXES.indexOf(prefix)<2 ? [''] : SUFFIXES) {
    if (suffix && !rest.endsWith(suffix)) continue;
    const raw=suffix ? rest.slice(0,-suffix.length) : rest;
    // This is a pure already-deployed assessment function, never a provider call.
    const answer=outputAssess({task:FORMAL+raw,output:value.result});
    if (answer?.model==='none; deterministic compositional JSON Schema validation' &&
        typeof answer.evidence?.valid==='boolean' && answer.evidence.output===value.result)
      return {value,frame,raw,answer};
  }
  return null;
}

function answerFor({value,frame,raw,answer}) {
  const {valid}=answer.evidence,verdict=valid?'satisfies':'fails',score=10*Number(valid);
  const reason=answer.reason.replace('JSON output','JSON result');
  const {output,...evidence}=answer.evidence;
  const result={
    intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    summary:JSON.stringify({verdict,reason,score,task:value.task,result:value.result,schema_json:raw,valid}),
    headline:reason.slice(0,140),
    evidence:{...evidence,task:value.task,result:value.result,
      findings:answer.errors.map(f=>({...f}))},
    assessment_scope:answer.assessment_scope,
    reference_handling:answer.reference_handling,annotation_handling:answer.annotation_handling,
    dependency_handling:answer.dependency_handling,
    verdict_kind:'computed sole formal task compliance, not an observed human or model quality label',
    score_kind:answer.score_kind,reason_scope:answer.reason_scope,
    sources:answer.sources,source:answer.source,model:answer.model,
    attribution:answer.attribution,licence:answer.licence,
    confidence:answer.confidence,confidence_kind:answer.confidence_kind,as_of:answer.as_of
  };
  if (frame) result.transport_handling={kind:'explicit_newline_task_result',input_key:frame.key,
    original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true,
    scope:'Established single Task line and explicit Result/Output line boundary; no rubric or punctuation is inferred.'};
  return result;
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
      const checked=compositeTask(url.searchParams);
      if (checked) return new Response(JSON.stringify(answerFor(checked)),{headers:{
        'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'
      }});
    }
    return previous.fetch(request,env,ctx);
  }
};
export {compositeTask,answerFor};
