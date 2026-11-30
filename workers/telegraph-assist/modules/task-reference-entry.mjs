// Adapt the actual deployed bounded reference graph validator to task/result.
import previous from './g69-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {decode} from './task-framing-entry.mjs';
import {exactAssess,formalCheck} from './base-entry.mjs';
import {normalizedTask,documentedTask} from './entry.mjs';
import {taskAnnotations} from './task-entry.mjs';
import {referenceTask} from './refs-entry.mjs';
import {dependencyTask} from './dependencies-entry.mjs';
import {patternTask} from './task-pattern-entry.mjs';
import {compositeTask} from './task-composite-entry.mjs';
import {evaluatedTask} from './task-evaluated-entry.mjs';
import {checkReferences} from './reference-graph.mjs';

const PREFIXES=[
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES=['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.','.',''];
const CORE='https://json-schema.org/draft/2020-12/json-schema-core';
const SOURCES=[CORE+'#section-8.2.3.1',CORE+'#section-8.2.3.2',CORE+'#section-7.1',CORE+'#section-11',
  'https://json-schema.org/draft/2020-12/json-schema-validation',
  'https://www.rfc-editor.org/rfc/rfc6901#section-6',
  'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns'];

function established(value,q) {
  const checks=[()=>exactAssess(value)?.evidence,()=>formalCheck(value),()=>normalizedTask(q),
    ()=>documentedTask(q),()=>taskAnnotations(q),()=>referenceTask(q),()=>dependencyTask(q),
    ()=>patternTask(q)?.checked,()=>compositeTask(q)?.answer?.evidence,()=>evaluatedTask(q)?.answer?.evidence];
  return checks.some(check=>typeof check()?.valid==='boolean');
}

function referenceGraphTask(q) {
  const typed=taskInput(q),frame=typed?null:decode(q),value=typed||frame;
  if(!value || typeof value.task!=='string' || typeof value.result!=='string' ||
    new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,''),prefix=PREFIXES.find(p=>task.startsWith(p));
  if(!prefix)return null;
  const native=new URLSearchParams({task:value.task,result:value.result});
  if(established(value,native))return null;
  const rest=task.slice(prefix.length);
  for(const suffix of PREFIXES.indexOf(prefix)<2?['']:SUFFIXES) {
    if(suffix && !rest.endsWith(suffix))continue;
    const raw=suffix?rest.slice(0,-suffix.length):rest;
    const checked=checkReferences(raw,value.result);
    if(checked && checked.references.length)return {value,frame,checked};
  }
  return null;
}

function answerFor({value,frame,checked}) {
  const {valid,findings,findings_count}=checked,verdict=valid?'satisfies':'fails',score=10*Number(valid);
  const reason=valid?'satisfies: the original JSON result validates against the sole supplied supported schema, including bounded recursive and dynamically scoped in-document references.':
    'fails: '+findings.slice(0,8).map(f=>`${f.instance_path||'/'} [${f.keyword}] ${f.detail}`).join(' ')+
    (findings_count>8?` (${findings_count-8} additional findings.)`:'');
  const answer={intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    summary:JSON.stringify({verdict,reason,score,task:value.task,result:value.result,schema_json:checked.schema_json,valid}),
    headline:reason.slice(0,140),
    evidence:{task:value.task,result:value.result,...checked,
      findings:findings.map(f=>({...f,source:SOURCES})),satisfied_requirements:Number(valid),total_requirements:1},
    assessment_scope:'Sole supplied JSON Schema Draft 2020-12 compliance requirement. Bounded recursive references and outer-first dynamic anchors only in the supplied document. Same-instance coverage retained; format assertions disabled in the standard dialect. Unknown assertions, missing resources, same-instance reference cycles, unsupported patterns, ambiguous JSON and excess work abstain. This does not certify arbitrary factuality, reasoning, tone, citations, safety or semantic format validity.',
    reference_handling:{references:checked.references,remote_fetches:0,instance_modified:false,
      resource_scope:'Caller-supplied lexical resource bases; dynamic evaluation stack restored after every branch. Only an initially matching dynamic anchor triggers outer-first dynamic lookup.',
      recursion_policy:'Recursion may descend to a different instance path. Revisiting a schema at the same active instance path or excess work abstains.'},
    annotation_handling:{annotations:checked.annotations,defaults_inserted:false,content_validation_performed:false,format_assertion_performed:false,schema_annotation_inventory_not_instance_results:true},
    verdict_kind:'computed sole formal task compliance, not an observed human or model quality label',
    score_kind:'10 times satisfied sole formal requirement (one); not a general quality grade or network scorer reward',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic bounded recursive JSON Schema validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. JSON Pointer: P. Bryan, K. Zyp, M. Nottingham.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; referenced normative specifications',
    confidence:1,confidence_kind:'deterministic formal compliance, not a calibrated quality probability',as_of:new Date().toISOString()};
  if(frame)answer.transport_handling={kind:'explicit_task_result',input_key:frame.key,
    original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true,
    scope:'Established lossless single Task/Result boundary outside JSON strings; original task/result punctuation and whitespace retained.'};
  return answer;
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
    const checked=referenceGraphTask(url.searchParams);
    if(checked)return new Response(JSON.stringify(answerFor(checked)),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {referenceGraphTask,answerFor};
