// Preserve the actual downloaded main and every established scoped assessment.
import previous from './task-reference-entry.mjs';
import {assess as establishedAssess} from './g69-entry.mjs';
import {input} from './saved-entry.mjs';
import {checkWithStandards} from './standard-graph.mjs';

const PREFIXES=['Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '];
const CORE='https://json-schema.org/draft/2020-12/json-schema-core';
const SOURCES=[CORE+'#section-8.2.3.1',CORE+'#section-8.2.3.2',CORE+'#section-8.1',
  'https://json-schema.org/draft/2020-12/json-schema-validation',
  'https://json-schema.org/draft/2020-12/schema'];

function assess(value){
  const old=establishedAssess(value);if(old)return old;
  if(!value || typeof value.task!=='string' || typeof value.output!=='string' ||
    new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,''),prefix=PREFIXES.find(p=>task.startsWith(p));
  if(!prefix)return null;
  const result=checkWithStandards(task.slice(prefix.length),value.output);if(!result)return null;
  if(!result.references.some(r=>r.target_schema_path.startsWith('/$bundled/')))return null;
  const {valid,findings,findings_count}=result,rating=valid?'Excellent':'Fails',score=10*Number(valid);
  const reason=valid?'satisfies: the original JSON output validates against the sole supplied schema, resolving references to the disclosed published Draft 2020-12 standard metaschemas.':
    'fails: '+findings.slice(0,8).map(f=>`${f.instance_path||'/'} [${f.keyword}] ${f.detail}`).join(' ')+
    (findings_count>8?` (${findings_count-8} additional findings.)`:'');
  return {intent:'LLM_OUTPUT_EVALUATION_GENERAL',rating,score,reason,
    strengths:valid?[{keyword:'schema',detail:reason,source:SOURCES}]:[],
    errors:findings.map(f=>({...f,source:SOURCES})),
    summary:JSON.stringify({rating,score,reason,task:value.task,output:value.output,schema_json:result.schema_json,valid}),
    headline:reason.slice(0,140),evidence:{task:value.task,output:value.output,...result,satisfied_requirements:Number(valid),total_requirements:1},
    assessment_scope:'Sole supplied JSON Schema Draft 2020-12 compliance, including fixed published standard metaschemas. Original instance and schema bytes retained. Format is annotation-only in this dialect; URI, regex and other semantic format validity are not certified. No general factuality, tone, citations, reasoning or safety grade is inferred.',
    reference_handling:{references:result.references,bundled_resources:result.bundled_resources,remote_fetches:0,instance_modified:false,
      resource_scope:'Caller-supplied lexical resources plus eight disclosed official standard metaschemas. Dynamic scope is outer-first and restored after branches. No arbitrary remote resource or custom vocabulary is loaded.'},
    annotation_handling:{annotations:result.annotations,defaults_inserted:false,content_validation_performed:false,format_assertion_performed:false,schema_annotation_inventory_not_instance_results:true},
    rating_kind:'computed sole formal schema compliance; not an observed human or model general-quality label',
    score_kind:'10 times satisfied sole formal requirement (one); not a general quality grade or network scorer reward',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic JSON Schema validation with published standard resources',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis; JSON Schema specification contributors.',
    licence:'Standard schema files: repository licence in SOURCE_CARD.json. Normative specifications: IETF Trust Legal Provisions 5.0, section 3.c.iii.',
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
