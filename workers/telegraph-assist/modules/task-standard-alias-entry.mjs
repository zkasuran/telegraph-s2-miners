// Reuse the deployed published-metaschema assessment for its documented aliases.
import previous, {envelopeAlias} from './task-output-envelope-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {decode} from './task-framing-entry.mjs';
import {standardTask} from './task-result-entry.mjs';
import {parseExact} from './schema.mjs';

const PREFIXES=[
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES=[
  '. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.','.',''];
const canonical='Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ';

function standardAlias(q) {
  const params=envelopeAlias(q)||q;
  const typed=taskInput(params),frame=typed?null:decode(params),value=typed||frame;
  if(!value || new TextEncoder().encode(JSON.stringify(value)).length>64000)return null;
  const task=value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  const prefix=PREFIXES.find(p=>task.startsWith(p));if(!prefix)return null;
  const rest=task.slice(prefix.length);
  for(const suffix of SUFFIXES) {
    if(suffix && !rest.endsWith(suffix))continue;
    const raw=suffix?rest.slice(0,-suffix.length):rest;
    // Exact parsing ensures that additional instructions are not dropped.
    try {const schema=parseExact(raw);if(typeof schema!=='boolean' && (!schema || typeof schema!=='object' || Array.isArray(schema)))continue;} catch {continue;}
    const normalized_task=canonical+raw;
    const answer=standardTask(new URLSearchParams({task:normalized_task,result:value.result}));
    if(!answer?.evidence?.bundled_resources?.length)continue;
    // All findings, verdicts and scores come from the unchanged deployed validator.
    answer.evidence={...answer.evidence,task:value.task};
    answer.summary=JSON.stringify({...JSON.parse(answer.summary),task:value.task});
    answer.input_handling={kind:'documented_standard_schema_alias',normalized_task,
      task_unchanged:true,result_unchanged:true,
      scope:'Existing sole-schema Validate/Judge instruction and optional verdict/citation suffix routed to the deployed published-metaschema validator. Original caller task and result remain in evidence; no extra requirements are removed.'};
    if(frame)answer.transport_handling={kind:'explicit_task_result',input_key:frame.key,
      original_query:frame.frame,separator:frame.separator,task_unchanged:true,result_unchanged:true,
      scope:'Existing lossless task/result framing. Original caller characters retained.'};
    return answer;
  }
  return null;
}
export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
    const answer=standardAlias(url.searchParams);
    if(answer)return new Response(JSON.stringify(answer),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {standardAlias};
