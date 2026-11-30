// Decode explicit task/result boundaries only after an established pure proof.
// Downloaded worker modules, models, validators and non-task routes are intact.
import previous from './g68-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {exactAssess, formalCheck} from './base-entry.mjs';
import {normalizedTask, documentedTask} from './entry.mjs';
import {taskAnnotations} from './task-entry.mjs';
import {referenceTask} from './refs-entry.mjs';
import {dependencyTask} from './dependencies-entry.mjs';
import {framedInput} from './frame-entry.mjs';
import {patternTask} from './task-pattern-entry.mjs';
import {compositeTask} from './task-composite-entry.mjs';
import {evaluatedTask} from './task-evaluated-entry.mjs';

const ALIASES=new Set(['text','query','question','q','input','content','output']);
const bytes=s=>new TextEncoder().encode(s).length;

function decode(q) {
  const keys=[...q.keys()];
  if (keys.length!==1 || !ALIASES.has(keys[0]) || q.getAll(keys[0]).length!==1) return null;
  const frame=q.get(keys[0]);
  if (bytes(frame)>8000 || !frame.startsWith('Task: ')) return null;
  // Strings inside a JSON schema/task literal cannot become transport markers.
  // Count both inline and newline boundaries; multiple markers are ambiguous.
  const boundaries=[];
  let quoted=false,escaped=false;
  for (let i=6;i<frame.length;i++) {
    const c=frame[i];
    if (quoted) {
      if (escaped) escaped=false;
      else if (c==='\\') escaped=true;
      else if (c==='"') quoted=false;
      continue;
    }
    if (c==='"') {quoted=true;continue;}
    const marker=/^(?:\r?\n| )(?:Result|Output): /.exec(frame.slice(i));
    if (marker) {boundaries.push({index:i,separator:marker[0]});i+=marker[0].length-1;}
  }
  if (boundaries.length!==1) return null;
  const {index,separator}=boundaries[0],task=frame.slice(6,index),result=frame.slice(index+separator.length);
  if (/\r?\n(?:Task|Rubric|Context|Instructions|Reference|Result|Output):(?: |\r?$)/m.test(task+'\n'+result)) return null;
  return {key:keys[0],frame,task,result,separator};
}

function proof(q) {
  // Established decoders keep their answers byte-for-byte (apart from timestamps).
  if (taskInput(q) || framedInput(q)) return null;
  const value=decode(q);
  if (!value) return null;
  const typed=new URLSearchParams({task:value.task,result:value.result});
  const exact=exactAssess(value);
  const checks=[()=>exact?.evidence,()=>formalCheck(value),()=>normalizedTask(typed),
    ()=>documentedTask(typed),()=>taskAnnotations(typed),()=>referenceTask(typed),()=>dependencyTask(typed),
    ()=>patternTask(typed)?.checked,()=>compositeTask(typed)?.answer?.evidence,
    ()=>evaluatedTask(typed)?.answer?.evidence];
  for (const check of checks) {
    const checked=check();
    if (typeof checked?.valid==='boolean') return {...value,typed,valid:checked.valid};
  }
  return null;
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method!=='GET' || url.pathname.replace(/\/+$/,'')!=='/task-quality')
      return previous.fetch(request,env,ctx);
    const checked=proof(url.searchParams);
    if (!checked) return previous.fetch(request,env,ctx);
    url.search=checked.typed.toString();
    const response=await previous.fetch(new Request(url,request),env,ctx);
    const answer=await response.json();
    if (response.status!==200 || answer.intent!=='TASK_EXECUTION_QUALITY_GENERAL' ||
        !answer.model?.startsWith('none; deterministic ') || answer.evidence?.valid!==checked.valid ||
        answer.evidence?.task!==checked.task || answer.evidence?.result!==checked.result ||
        answer.verdict!==(checked.valid?'satisfies':'fails') || answer.score!==10*Number(checked.valid))
      throw new Error('Established task response did not match lossless framing proof');
    answer.transport_handling={kind:'explicit_task_result',input_key:checked.key,
      original_query:checked.frame,separator:checked.separator,task_unchanged:true,result_unchanged:true,
      scope:'One explicit Task prefix and one Result/Output boundary outside JSON strings, including multiline schema tasks and inline frames. All task/result bytes, punctuation and whitespace are retained. Only existing proven deterministic tasks dispatch; ambiguous headings and unsupported requirements use the established handler.'};
    return new Response(JSON.stringify(answer),{status:response.status,headers:response.headers});
  }
};
export {decode,proof};
