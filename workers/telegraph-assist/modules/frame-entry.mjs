// Lossless explicit newline Task/Result framing for the registered legacy query.
// Dispatch requires a proof from the already-deployed deterministic task checks.
import original from './refs-entry.mjs';
import {exactAssess, formalCheck} from './base-entry.mjs';
import {normalizedTask, documentedTask} from './entry.mjs';
import {taskAnnotations} from './task-entry.mjs';
import {referenceTask} from './refs-entry.mjs';

const ALIASES = new Set(['text','query','question','q','input','content','output']);
const bytes = s => new TextEncoder().encode(s).length;

function framedInput(q) {
  const keys=[...q.keys()];
  if (keys.length!==1 || !ALIASES.has(keys[0]) || q.getAll(keys[0]).length!==1) return null;
  const frame=q.get(keys[0]);
  if (bytes(frame)>8000 || !frame.startsWith('Task: ')) return null;
  // A single explicit line boundary; same-line punctuation is not interpreted.
  const boundaries=[...frame.matchAll(/\r?\n(?:Result|Output): /g)];
  if (boundaries.length!==1) return null;
  const boundary=boundaries[0], task=frame.slice(6,boundary.index);
  const result=frame.slice(boundary.index+boundary[0].length);
  // Additional headings are ambiguous instructions, not part of this grammar.
  if (/\r?\n(?:Task|Rubric|Context|Instructions|Reference|Result|Output):(?: |\r?$)/m.test(task+'\n'+result)) return null;
  // The task occupies exactly one line; results can be multiline JSON or text.
  if (/[\r\n]/.test(task)) return null;
  return {key:keys[0],frame,task,result,separator:boundary[0]};
}

function framedProof(q) {
  const value=framedInput(q);
  if (!value) return null;
  const typed=new URLSearchParams({task:value.task,result:value.result});
  const exact=exactAssess(value);
  const checked=exact ? {valid:exact.evidence.valid} : formalCheck(value) ||
    normalizedTask(typed) || documentedTask(typed) || taskAnnotations(typed) || referenceTask(typed);
  if (!checked || typeof checked.valid!=='boolean') return null;
  return {...value,valid:checked.valid,typed};
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method!=='GET' || url.pathname.replace(/\/+$/,'')!=='/task-quality')
      return original.fetch(request,env,ctx);
    const checked=framedProof(url.searchParams);
    if (!checked) return original.fetch(request,env,ctx);
    url.search=checked.typed.toString();
    const response=await original.fetch(new Request(url,request),env,ctx);
    const answer=await response.json();
    if (response.status!==200 || answer.intent!=='TASK_EXECUTION_QUALITY_GENERAL' ||
        !answer.model?.startsWith('none; deterministic ') || answer.evidence?.valid!==checked.valid ||
        answer.evidence?.task!==checked.task || answer.evidence?.result!==checked.result ||
        answer.verdict!==(checked.valid?'satisfies':'fails') || answer.score!==10*Number(checked.valid))
      throw new Error('Established task assessment did not match framing proof');
    answer.transport_handling={kind:'explicit_newline_task_result',input_key:checked.key,
      original_query:checked.frame,separator:checked.separator,task_unchanged:true,result_unchanged:true,
      scope:'One Task line followed by one Result or Output line marker. Framing syntax only is removed; task and result bytes are preserved exactly. Sole already-supported deterministic tasks only. No prose punctuation, extra rubric, missing result or unknown assertion is inferred.'};
    return new Response(JSON.stringify(answer),{status:response.status,headers:response.headers});
  }
};
export {framedInput,framedProof};
