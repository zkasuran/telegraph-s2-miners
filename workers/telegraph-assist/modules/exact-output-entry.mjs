// Extend only whitespace-tolerant dispatch for an already supported exact task.
// Full original graph, including the newer task/result main, is preserved.
import previous from './task-result-entry.mjs';
import {input} from './saved-entry.mjs';
import {exactAssess} from './base-entry.mjs';
import {exactOutputAssess} from './g64-original-entry.mjs';

function assessExactOutput(value) {
  if(!value || typeof value.task!=='string' || typeof value.output!=='string')return null;
  if(new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  // Existing exact requests must retain their original fields and wording.
  if(exactOutputAssess(value))return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  if(task===value.task)return null;
  const checked=exactAssess({task,result:value.output});
  if(!checked)return null;
  const {result,result_code_units,...proof}=checked.evidence;
  const valid=proof.valid,rating=valid?'Excellent':'Fails',score=checked.score;
  const reason=checked.reason.replace(/\bresult\b/g,'output');
  const evidence={...proof,task:value.task,output:value.output,output_code_units:result_code_units};
  const finding={keyword:'exact_text',instance_path:'',detail:reason,source:checked.sources};
  return {intent:'LLM_OUTPUT_EVALUATION_GENERAL',rating,score,reason,
    strengths:valid?[finding]:[],errors:valid?[]:[finding],evidence,
    summary:JSON.stringify({rating,score,reason,...evidence}),headline:reason.slice(0,140),
    assessment_scope:checked.assessment_scope.replace(/\bresult\b/g,'output'),
    rating_kind:'computed sole explicit exact-text compliance; not an observed human or model general-quality label',
    score_kind:checked.score_kind,reason_scope:checked.reason_scope.replace(/\bresult\b/g,'output'),
    sources:checked.sources,source:checked.source,model:checked.model,
    attribution:checked.attribution.replace(/\bresult\b/g,'output'),
    input_handling:{task_unchanged:true,output_unchanged:true,normalized_task:task,
      scope:'Only surrounding ASCII space, tab, CR and LF on an already-supported sole exact-text task are ignored for dispatch. Original task/output and literal content remain in evidence.'},
    confidence:checked.confidence,confidence_kind:checked.confidence_kind,as_of:checked.as_of};
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/evaluate-output') {
    const answer=assessExactOutput(input(url.searchParams));
    if(answer)return new Response(JSON.stringify(answer),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store',
      'access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {assessExactOutput};
