// Repair canonical task/result transport; reuse the deployed public-resource validator.
// No existing module, provider policy, registered YAML or sibling route is changed.
import previous from './g71-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {decode} from './task-framing-entry.mjs';
import {assess as assessOutput} from './g70-entry.mjs';

const bytes=s=>new TextEncoder().encode(s).length;
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'no-store',
  'access-control-allow-origin':'*'}});

function standardTask(q) {
  const typed=taskInput(q),frame=typed?null:decode(q),value=typed||frame;
  if(!value)return null;
  const checked=assessOutput({task:value.task,output:value.result});
  // Established non-bundled task assessments keep their original scope and fields.
  if(!checked?.evidence?.bundled_resources?.length)return null;
  const {output,...proof}=checked.evidence;
  const verdict=proof.valid?'satisfies':'fails',score=10*Number(proof.valid);
  const reason=checked.reason.replace(/\boutput\b/g,'result');
  const answer={intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    headline:reason.slice(0,140),
    summary:JSON.stringify({verdict,reason,score,task:value.task,result:value.result,
      schema_json:proof.schema_json,valid:proof.valid}),
    evidence:{...proof,task:value.task,result:value.result},
    assessment_scope:checked.assessment_scope,
    reference_handling:checked.reference_handling,annotation_handling:checked.annotation_handling,
    verdict_kind:'computed sole formal schema compliance, not an observed human or model general-quality label',
    score_kind:checked.score_kind,sources:checked.sources,source:checked.source,model:checked.model,
    attribution:checked.attribution,licence:checked.licence,confidence:checked.confidence,
    confidence_kind:checked.confidence_kind,as_of:checked.as_of};
  if(frame)answer.transport_handling={kind:'explicit_task_result',input_key:frame.key,
    original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true,
    scope:'Existing lossless Task/Result decoder. No punctuation, whitespace or caller content is rewritten.'};
  return answer;
}

function typedEnvelope(q) {
  if(!q.has('task') || !q.has('result'))return null;
  // Existing explicit output-alias handling remains with the downloaded handler.
  if(q.has('output'))return null;
  const keys=[...q.keys()];
  if(keys.some(k=>q.getAll(k).length!==1))return {error:'Supply each task/result input field once.'};
  if(!q.get('task').trim())return {error:'Supply one non-empty task.'};
  // Include all additional fields, e.g. a supplied rubric or reference. Their
  // presence prevents sole-requirement validators from excluding instructions.
  const text=JSON.stringify(Object.fromEntries(q));
  if(bytes(text)>64000)return {error:'The task/result input exceeds the 64000-byte transport limit.'};
  return {text};
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method!=='GET' || url.pathname.replace(/\/+$/,'')!=='/task-quality')
    return previous.fetch(request,env,ctx);
  const answer=standardTask(url.searchParams);
  if(answer)return json(answer);
  const envelope=typedEnvelope(url.searchParams);
  if(!envelope)return previous.fetch(request,env,ctx);
  if(envelope.error)return json({error:'invalid_params',detail:envelope.error,summary:envelope.error},400);
  // Every established task parser already accepts this JSON envelope. When it
  // abstains, the base readText/cacheKey sees BOTH original task and result,
  // including an explicitly empty result. The existing upstream is called once.
  url.search=new URLSearchParams({text:envelope.text}).toString();
  return previous.fetch(new Request(url,request),env,ctx);
}};
export {standardTask,typedEnvelope};
