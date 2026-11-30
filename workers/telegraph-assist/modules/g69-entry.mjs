import previous from './task-framing-entry.mjs';
import {assess as establishedAssess} from './g68-entry.mjs';
import {input} from './saved-entry.mjs';
import {checkReferences} from './reference-graph.mjs';

const PREFIXES=['Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '];
const CORE='https://json-schema.org/draft/2020-12/json-schema-core';
const SOURCES=[CORE+'#section-8.2.3.1',CORE+'#section-8.2.3.2',CORE+'#section-7.1',CORE+'#section-11',
  'https://json-schema.org/draft/2020-12/json-schema-validation',
  'https://www.rfc-editor.org/rfc/rfc6901#section-6',
  'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns'];

function assess(value){
  const old=establishedAssess(value);if(old)return old;
  if(!value || typeof value.task!=='string' || typeof value.output!=='string' ||
    new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,''),prefix=PREFIXES.find(p=>task.startsWith(p));
  if(!prefix)return null;
  const result=checkReferences(task.slice(prefix.length),value.output);if(!result)return null;
  const {valid,findings,findings_count}=result,rating=valid?'Excellent':'Fails',score=10*Number(valid);
  const reason=valid?'satisfies: the original JSON output validates against the sole supplied supported schema, including recursive and dynamically scoped in-document references.':
    'fails: '+findings.slice(0,8).map(f=>`${f.instance_path||'/'} [${f.keyword}] ${f.detail}`).join(' ')+
    (findings_count>8?` (${findings_count-8} additional findings.)`:'');
  return {intent:'LLM_OUTPUT_EVALUATION_GENERAL',rating,score,reason,
    strengths:valid?[{keyword:'schema',detail:reason,source:SOURCES}]:[],
    errors:findings.map(f=>({...f,source:SOURCES})),
    summary:JSON.stringify({rating,score,reason,task:value.task,output:value.output,schema_json:result.schema_json,valid}),
    headline:reason.slice(0,140),evidence:{task:value.task,output:value.output,...result,satisfied_requirements:Number(valid),total_requirements:1},
    assessment_scope:'Sole supplied JSON Schema Draft 2020-12 compliance. Bounded recursive references and outer-first dynamic anchors only within the supplied document. Same-instance coverage retained; format assertions disabled in the standard dialect. This does not certify arbitrary factuality, reasoning, tone, citations, safety or semantic format validity.',
    reference_handling:{references:result.references,remote_fetches:0,instance_modified:false,
      resource_scope:'Caller-supplied lexical resource bases; dynamic evaluation stack restored after every branch. Only an initially matching dynamic anchor triggers outer-first dynamic lookup.',
      recursion_policy:'Recursion may descend to a different instance path. Revisiting a schema at the same active instance path or excess work abstains, never fabricates validity.'},
    annotation_handling:{annotations:result.annotations,defaults_inserted:false,content_validation_performed:false,format_assertion_performed:false,schema_annotation_inventory_not_instance_results:true},
    rating_kind:'computed sole formal schema compliance; not an observed human or model general-quality label',
    score_kind:'10 times satisfied sole formal requirement (one); not a general quality grade or network scorer reward',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic bounded recursive JSON Schema validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. JSON Pointer: P. Bryan, K. Zyp, M. Nottingham.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; referenced normative specifications',
    confidence:1,confidence_kind:'deterministic formal compliance, not a calibrated quality probability',as_of:new Date().toISOString()};
}
export default {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/evaluate-output'){
    const value=input(url.searchParams);
    if(!establishedAssess(value)){
      const answer=assess(value);if(answer)return new Response(JSON.stringify(answer),{headers:{
        'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
    }
  }
  return previous.fetch(request,env,ctx);
}};
export {assess};
