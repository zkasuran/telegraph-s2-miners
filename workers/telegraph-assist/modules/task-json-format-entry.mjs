// Assess a sole explicit JSON-format instruction against the original result.
// All established worker modules and sibling routes remain the fallback.
import previous from './g70-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {decode} from './task-framing-entry.mjs';

const JSON_STANDARD='https://www.rfc-editor.org/rfc/rfc8259';
const PARSE_STANDARD='https://tc39.es/ecma262/multipage/structured-data.html#sec-json.parse';
const RULE='A JSON generator produces JSON text. The resulting text MUST strictly conform to the JSON grammar.';
const SOURCES=[JSON_STANDARD+'#section-2',JSON_STANDARD+'#section-10',PARSE_STANDARD];

function formatRequirement(task) {
  if(typeof task!=='string')return null;
  // The whole instruction must match. Never certify unstated semantic/content
  // requirements from a substring such as "JSON" inside an arbitrary task.
  const match=/^(?:Return|Output|Produce) (?:only )?(?:a )?(?:valid )?JSON(?: (value|text|object|array))?(?: only)?\.?$/.exec(task.trim());
  return match?{required_root_type:['object','array'].includes(match[1])?match[1]:null}:null;
}

function assessJSONFormat(q) {
  const typed=taskInput(q),frame=typed?null:decode(q),value=typed||frame;
  if(!value || typeof value.result!=='string' ||
      new TextEncoder().encode(JSON.stringify({task:value.task,result:value.result})).length>64000)return null;
  const requirement=formatRequirement(value.task);
  if(!requirement)return null;
  let parsed,json_syntax_valid=true;
  try {parsed=JSON.parse(value.result);}
  catch(error) {
    // Only actual grammar errors establish noncompliance. Runtime/resource
    // errors abstain rather than being presented as an incorrect result.
    if(!(error instanceof SyntaxError))return null;
    json_syntax_valid=false;
  }
  const root_type=json_syntax_valid?(parsed===null?'null':Array.isArray(parsed)?'array':typeof parsed):null;
  const root_type_valid=json_syntax_valid && (!requirement.required_root_type || root_type===requirement.required_root_type);
  const valid=json_syntax_valid && root_type_valid,verdict=valid?'satisfies':'fails',score=10*Number(valid);
  const reason=!json_syntax_valid?
    'fails: the original result is not one complete JSON text under RFC 8259. The entire supplied string, including punctuation, whitespace and any extra text, is checked.':
    !root_type_valid?`fails: the original result is valid JSON with root type ${root_type}, but the sole instruction requires a JSON ${requirement.required_root_type}.`:
    `satisfies: the original result is one complete JSON text with root type ${root_type}${requirement.required_root_type?', matching the required root type':''}. No additional content requirement is stated.`;
  const evidence={task:value.task,result:value.result,valid,json_syntax_valid,root_type,
    required_root_type:requirement.required_root_type,root_type_valid,
    result_utf8_bytes:new TextEncoder().encode(value.result).length,
    satisfied_requirements:Number(valid),total_requirements:1};
  const answer={intent:'TASK_EXECUTION_QUALITY_GENERAL',verdict,reason,score,
    summary:JSON.stringify({verdict,reason,score,...evidence}),headline:reason.slice(0,140),evidence,rule:RULE,
    assessment_scope:'Sole explicit JSON syntax and optional root object/array requirement. The whole instruction must match the disclosed grammar. Original result characters are never unquoted, trimmed, corrected, rewritten or inferred. Duplicate names and escaped unpaired surrogates are not forbidden by the JSON grammar. No unique-name, numeric-range, Unicode-interoperability, schema, semantic-content, factuality, tone or general-quality claim is made.',
    verdict_kind:'computed sole formal JSON-format compliance, not an observed human or model quality label',
    score_kind:'10 times satisfaction of the sole explicit format requirement; not a general quality grade or network scorer reward',
    sources:SOURCES,source:SOURCES[0],model:'none; deterministic whole-result JSON grammar validation',
    attribution:'JSON grammar: RFC 8259, T. Bray. JSON.parse conformance: Ecma International, ECMA-262. Task/result characters are caller-supplied.',
    licence:'RFC quotation: IETF Trust Legal Provisions 5.0, section 3.c.iii. No conformance examples or labels are embedded in the worker.',
    confidence:1,confidence_kind:'deterministic formal compliance, not a calibrated quality probability',as_of:new Date().toISOString()};
  if(frame)answer.transport_handling={kind:'explicit_task_result',input_key:frame.key,original_query:frame.frame,
    separator:frame.separator,task_unchanged:true,result_unchanged:true,
    scope:'Existing lossless Task/Result or Task/Output framing, with one unambiguous boundary outside JSON strings.'};
  return answer;
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
    const answer=assessJSONFormat(url.searchParams);
    if(answer)return new Response(JSON.stringify(answer),{headers:{
      'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
  }
  return previous.fetch(request,env,ctx);
}};
export {formatRequirement,assessJSONFormat};
