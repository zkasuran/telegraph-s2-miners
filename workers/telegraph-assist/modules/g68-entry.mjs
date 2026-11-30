// Preserve the freshly downloaded task-evaluated entry and all established routes.
import previous from './task-evaluated-entry.mjs';
import {assess as establishedAssess} from './g67-entry.mjs';
import {input} from './saved-entry.mjs';
import {resourceSchema} from './resource-schema.mjs';
import {check} from './unevaluated-validator.mjs';

const PREFIXES=[
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '
];
const CORE='https://json-schema.org/draft/2020-12/json-schema-core';
const VALIDATION='https://json-schema.org/draft/2020-12/json-schema-validation';
const SOURCES=[CORE+'#section-11',CORE+'#section-11.2',CORE+'#section-11.3',
  CORE+'#section-10.2.1',CORE+'#section-10.2.2',CORE+'#section-10.3',
  CORE+'#section-7.7.1.2',CORE+'#section-8.2.3.1',VALIDATION,VALIDATION+'#section-7.1',VALIDATION+'#section-7.2.1',
  'https://www.rfc-editor.org/rfc/rfc6901#section-6',
  'https://tc39.es/ecma262/multipage/text-processing.html#sec-patterns'];

function assess(value) {
  const existing=establishedAssess(value);
  if (existing) return existing;
  if (!value || typeof value.task!=='string' || typeof value.output!=='string' ||
      new TextEncoder().encode(JSON.stringify(value)).length>64000) return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,''),prefix=PREFIXES.find(p=>task.startsWith(p));
  if (!prefix) return null;
  const normalized=resourceSchema(task.slice(prefix.length));
  if (!normalized) return null;
  let result;try { result=check(normalized.resolved_schema_json,value.output); } catch { return null; }
  if (!result) return null;
  const {valid,findings,findings_count}=result,rating=valid?'Excellent':'Fails',score=10*Number(valid);
  const reason=valid?'satisfies: the original JSON output validates against every supplied supported assertion, including in-document resource/anchor references and unevaluated property/item constraints.':
    'fails: '+findings.slice(0,8).map(f=>`${f.instance_path || '/'} [${f.keyword}] ${f.detail}`).join(' ')+
    (findings_count>8?` (${findings_count-8} additional findings.)`:'');
  return {
    intent:'LLM_OUTPUT_EVALUATION_GENERAL',rating,score,reason,
    strengths:valid?[{keyword:'schema',detail:reason,source:SOURCES}]:[],
    errors:findings.map(f=>({...f,source:SOURCES})),
    summary:JSON.stringify({rating,score,reason,task:value.task,output:value.output,schema_json:normalized.schema_json,valid}),
    headline:reason.slice(0,140),
    evidence:{task:value.task,output:value.output,...normalized,valid,findings_count,
      satisfied_requirements:Number(valid),total_requirements:1,
      ...(valid?{evaluated_properties:result.evaluated_properties,evaluated_items:result.evaluated_items}:{})},
    assessment_scope:'Sole supplied JSON Schema Draft 2020-12 compliance requirement, including bounded in-document resource IDs and named anchors, same-instance unevaluated property/item tracking, and standard-dialect format annotations with format assertions disabled. This does not certify email/date/URI or other format semantics. Unknown assertions, custom vocabularies, absent resources, recursive/dynamic references, unsupported patterns, duplicate IDs/anchors/names and excess work abstain.',
    evaluated_handling:{scope:'Coverage remains at each original instance location. All successful anyOf branches, the sole successful oneOf branch, valid if/active branch, dependentSchemas, local references, properties/patternProperties/additionalProperties, prefixItems/items and matching contains indices contribute. Failed branches, not, propertyNames and nested instance locations do not contribute parent coverage.',
      defaults_inserted:false,instance_modified:false,root_coverage_only:true,failed_schema_annotations_discarded:true},
    reference_handling:{references:normalized.references,definition_maps:normalized.definitions,remote_fetches:0,
      resource_scope:'References resolve only to indexed schemas in the supplied document. Each nested resource ID changes its descendants base URI; sibling scope is restored. No retrieval base is invented.',findings_scope:'Original instance paths; findings describe the disclosed expanded schema. Each reference and every sibling assertion applies independently.'},
    annotation_handling:{annotations:normalized.annotations || [],defaults_inserted:false,content_validation_performed:false,format_assertion_performed:false,format_dialect:"Draft 2020-12 default Format-Annotation",schema_annotation_inventory_not_instance_results:true},
    rating_kind:'computed sole formal schema compliance; not an observed human or model general-quality label',
    score_kind:'10 times satisfied sole formal requirement (one); not a general quality grade or network scorer reward',
    reason_scope:'Computed assertions from original caller bytes. No factual, tone, citation, safety or general semantic certification.',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic JSON Schema in-document resource validation',
    attribution:'JSON Schema Draft 2020-12: A. Wright, H. Andrews, B. Hutton, G. Dennis. JSON Pointer: P. Bryan, K. Zyp, M. Nottingham. ECMAScript: Ecma International.',
    licence:'IETF Trust Legal Provisions 5.0, section 3.c.iii; ECMA-262 copyright notice for referenced specification',
    confidence:1,confidence_kind:'deterministic compliance, not a calibrated quality probability',as_of:new Date().toISOString()
  };
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/evaluate-output') {
      const value=input(url.searchParams);
      if (!establishedAssess(value)) {
        const answer=assess(value);
        if (answer) return new Response(JSON.stringify(answer),{headers:{
          'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'
        }});
      }
    }
    return previous.fetch(request,env,ctx);
  }
};
export {assess};
