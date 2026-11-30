// Accept the registered legacy output alias for a complete task/result envelope.
// Delegate to the freshly downloaded main; no validator or caller value changes.
import previous from './exact-output-entry.mjs';
import {taskInput} from './saved-entry.mjs';

function envelopeAlias(q) {
  if([...q.keys()].length!==1 || q.getAll('output').length!==1)return null;
  const text=q.get('output');
  if(new TextEncoder().encode(text).length>64000)return null;
  const params=new URLSearchParams({text});
  // The established exact JSON parser rejects duplicate names, extra criteria,
  // non-string fields, incomplete envelopes and parser/resource excess.
  return taskInput(params)?params:null;
}

export default {async fetch(request,env,ctx) {
  const url=new URL(request.url);
  if(request.method==='GET' && url.pathname.replace(/\/+$/,'')==='/task-quality') {
    const params=envelopeAlias(url.searchParams);
    if(params) {
      // Rename only the transport key. Original envelope characters, including
      // whitespace and an explicitly empty result, reach existing dispatch.
      url.search=params.toString();
      return previous.fetch(new Request(url,request),env,ctx);
    }
  }
  return previous.fetch(request,env,ctx);
}};
export {envelopeAlias};
