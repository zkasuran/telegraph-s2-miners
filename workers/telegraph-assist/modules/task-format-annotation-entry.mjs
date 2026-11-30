// Reuse the deployed output assessor for bounded task/result format annotations.
// The registered transports and original shared-worker module graph are retained.
import previous from './output-envelope-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {envelopeAlias} from './task-output-envelope-entry.mjs';
import {decode} from './task-framing-entry.mjs';
import {assess} from './g68-entry.mjs';
import {parseExact} from './schema.mjs';

const PREFIXES=[
  'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: '];
const DIALECT='https://json-schema.org/draft/2020-12/schema';
const FORMAT_RULE='https://json-schema.org/draft/2020-12/json-schema-validation#section-7.2.1';

function formatTask(q) {
  const params=envelopeAlias(q)||q;
  const typed=taskInput(params),frame=typed?null:decode(params),value=typed||frame;
  if(!value || new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  const prefix=PREFIXES.find(p=>task.startsWith(p));
  if(!prefix)return null;
  const raw=task.slice(prefix.length);
  let schema;
  try {schema=parseExact(raw);} catch {return null;}
  // The complete task prefix already names the dialect. An explicit $schema
  // must agree. Keep other assertions and custom vocabularies on existing routes.
  if(!schema || typeof schema!=='object' || Array.isArray(schema) ||
      Object.keys(schema).some(k=>!['$schema','format','type'].includes(k)) ||
      (Object.hasOwn(schema,'$schema') && schema.$schema!==DIALECT) || typeof schema.format!=='string')return null;
  const typeSupplied=Object.hasOwn(schema,'type');
  const legacy=!typeSupplied && schema.$schema===DIALECT;
  const checked=assess({task,output:value.result});
  if(!checked || checked.evidence?.output!==value.result ||
      typeof checked.evidence?.valid!=='boolean' ||
      checked.annotation_handling?.format_assertion_performed!==false ||
      !checked.evidence.annotations?.some(a=>a.keyword==='format'))return null;
  const {output,...proof}=checked.evidence;
  const valid=proof.valid,verdict=valid?'satisfies':'fails',score=checked.score;
  const reason=legacy ? (valid ?
    'satisfies: the original result is JSON that validates against the supplied format-only Draft 2020-12 schema. No type assertion is supplied; format is annotation-only in the declared default dialect, so semantic format validity is not asserted.' :
    checked.reason.replace(/\boutput\b/g,'result')) :
    (valid ? (typeSupplied ? 'satisfies: the supplied JSON result meets the declared type assertion.' :
      'satisfies: the supplied result is JSON and no type assertion is supplied.') : checked.reason.replace(/\boutput\b/g,'result')) +
      ' Format is annotation-only in the named Draft 2020-12 dialect; semantic format validity is not asserted.';
  const sources=[...new Set([...checked.sources,FORMAT_RULE])];
  const answer={intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    summary:JSON.stringify({verdict,reason,score,task:value.task,result:value.result,schema_json:raw,valid}),
    headline:reason.slice(0,140),evidence:{...proof,task:value.task,result:value.result},
    assessment_scope:legacy ? 'Sole JSON text/schema compliance for a schema containing only $schema (the explicit standard Draft 2020-12 dialect) and a string-valued format annotation. No semantic email/date/URI/regex correctness, required type, custom vocabulary or general task-quality claim is made. All caller characters are preserved.' :
      'Sole JSON text/schema compliance for the named Draft 2020-12 dialect, bounded to an optional type assertion and a string-valued format annotation. No semantic format validity or general task-quality claim is made. All caller characters are preserved.',
    annotation_handling:checked.annotation_handling,reference_handling:checked.reference_handling,
    verdict_kind:'computed sole formal schema compliance, not an observed human or model quality label',
    score_kind:checked.score_kind,reason_scope:'Computed supported-schema assessment from the unchanged deployed output validator; default format semantics from the cited specification.',
    sources,source:FORMAT_RULE,model:checked.model,attribution:checked.attribution,
    licence:checked.licence,confidence:checked.confidence,confidence_kind:checked.confidence_kind,as_of:checked.as_of};
  if(frame)answer.transport_handling={kind:'explicit_task_result',input_key:frame.key,
    original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true};
  return answer;
}

// Normalize only the structured alias transports. The downstream validators
// retain the exact task and result, including empty results and whitespace.
function structuredAliases(path,q) {
  if(!q.has('task'))return null;
  const taskQuality=path==='/task-quality';
  if(taskQuality ? !q.has('result')||!q.has('output') :
      path!=='/evaluate-output'||!q.has('answer')&&!q.has('response'))return null;
  const canonical=taskQuality?'result':'output';
  const keys=taskQuality?['result','output']:['output','answer','response'];
  const values=keys.flatMap(key=>q.getAll(key));
  if(q.getAll('task').length!==1 || keys.some(key=>q.getAll(key).length>1) || new Set(values).size!==1)
    return {error:'Supply one task and agreeing output aliases.'};
  // The evaluation fallback drops extra fields. Never normalize a request
  // into a narrower assessment by hiding caller-supplied criteria.
  if(!taskQuality && [...q.keys()].some(key=>key!=='task'&&!keys.includes(key)))
    return {error:'Supply only task and output aliases in a structured evaluation.'};
  const params=new URLSearchParams(q);
  for(const key of keys)params.delete(key);
  params.set(canonical,values[0]);
  return {params};
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  const path=url.pathname.replace(/\/+$/,'');
  if(request.method==='GET') {
    const alias=structuredAliases(path,url.searchParams);
    if(alias?.error)return Response.json({error:'invalid_params',detail:alias.error,summary:alias.error},{status:400,headers:{
      'cache-control':'no-store','access-control-allow-origin':'*'}});
    if(alias) {
      url.search=alias.params.toString();
      request=new Request(url,request);
    }
  }
  if(request.method==='GET' && path==='/task-quality') {
    const answer=formatTask(url.searchParams);
    if(answer)return new Response(JSON.stringify(answer),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {formatTask};
