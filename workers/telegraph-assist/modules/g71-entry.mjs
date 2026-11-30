// Bridge the actually deployed sole-JSON-format validator to output evaluation.
// Every old module is retained verbatim; sibling routes use the downloaded main.
import previous, {assessJSONFormat} from './task-json-format-entry.mjs';
import {input} from './saved-entry.mjs';

function assessOutputJSONFormat(value) {
  if(!value || typeof value.task!=='string' || typeof value.output!=='string')return null;
  const checked=assessJSONFormat(new URLSearchParams({task:value.task,result:value.output}));
  if(!checked)return null;
  const {valid,json_syntax_valid,root_type,required_root_type,root_type_valid,
    result_utf8_bytes,satisfied_requirements,total_requirements}=checked.evidence;
  const rating=valid?'Excellent':'Fails',score=10*Number(valid);
  const reason=checked.reason.replace(/\bresult\b/g,'output');
  const evidence={task:value.task,output:value.output,valid,json_syntax_valid,root_type,
    required_root_type,root_type_valid,output_utf8_bytes:result_utf8_bytes,
    satisfied_requirements,total_requirements};
  const keyword=json_syntax_valid?'root_type':'json_syntax';
  const finding={keyword,instance_path:'',detail:reason,source:checked.sources};
  return {intent:'LLM_OUTPUT_EVALUATION_GENERAL',rating,score,reason,
    strengths:valid?[{keyword:'json_format',detail:reason,source:checked.sources}]:[],
    errors:valid?[]:[finding],
    summary:JSON.stringify({rating,score,reason,...evidence}),headline:reason.slice(0,140),evidence,
    rule:checked.rule,assessment_scope:checked.assessment_scope.replace(/\bresult\b/g,'output'),
    rating_kind:'computed sole explicit JSON syntax/root-type compliance, not an observed human or model general-quality label',
    score_kind:checked.score_kind,sources:checked.sources,source:checked.source,model:checked.model,
    attribution:checked.attribution.replace('Task/result','Task/output'),licence:checked.licence,
    confidence:checked.confidence,confidence_kind:checked.confidence_kind,as_of:checked.as_of};
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/evaluate-output') {
    const answer=assessOutputJSONFormat(input(url.searchParams));
    if(answer)return new Response(JSON.stringify(answer),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {assessOutputJSONFormat};
