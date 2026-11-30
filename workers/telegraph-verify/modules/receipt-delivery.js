// Exact-request delivery reuse in one named DO isolate's memory. No storage I/O.
// Worker isolate churn cannot make a successful ten-second answer disappear.
import { eligibleReceipt } from './receipt-answer-cache.js';
const TTL=10000,MAX_BYTES=524288,MAX_ENTRIES=128,MAX_TOTAL_BYTES=4194304;
function valid(value,key,now){
  const age=now-value?.completed_at;
  return value?.key===key&&Number.isFinite(value.completed_at)&&age>=0&&age<TTL&&
    value.body?.verification_completed_at===new Date(value.completed_at).toISOString()&&eligibleReceipt(value.body);
}
export async function memoryReceiptRequest(request,memory){
  const u=new URL(request.url),key=u.pathname.slice('/receipt-memory/'.length);
  if(!/^[a-f0-9]{64}$/.test(key))return new Response(null,{status:400});
  const now=Date.now();
  for(const [k,v] of memory)if(!valid(v,k,now))memory.delete(k);
  if(request.method==='GET'){
    const value=memory.get(key);
    return value?Response.json({...value.body,cache_age_seconds:(now-value.completed_at)/1000,cache_delivery:'shared_isolate_memory'}):new Response(null,{status:404});
  }
  if(request.method!=='PUT')return new Response(null,{status:405});
  const text=await request.text();if(text.length>MAX_BYTES)return new Response(null,{status:413});
  let value;try{value=JSON.parse(text);}catch{return new Response(null,{status:400});}
  if(!valid(value,key,Date.now()))return new Response(null,{status:400});
  const existing=memory.get(key);
  // Neither a delivery hit nor a delayed writer can refresh this observation.
  if(existing&&existing.completed_at>=value.completed_at)return new Response(null,{status:204});
  memory.delete(key);
  let bytes=text.length;for(const v of memory.values())bytes+=v.bytes;
  while(memory.size>=MAX_ENTRIES||bytes>MAX_TOTAL_BYTES){
    const oldest=memory.keys().next().value;if(oldest===undefined)break;
    bytes-=memory.get(oldest).bytes;memory.delete(oldest);
  }
  memory.set(key,{...value,bytes:text.length});return new Response(null,{status:204});
}
export function withReceiptDelivery(worker){
  return {async fetch(request,env,ctx){
    const u=new URL(request.url),binding=env?.BEACON_EVIDENCE;
    if(request.method!=='GET'||!u.pathname.startsWith('/crosschain')||!binding?.idFromName||!binding?.get)
      return worker.fetch(request,env,ctx);
    let durable,key;
    try{
      u.searchParams.sort();
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([u.href,request.headers.get('user-agent')||''])));
      key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      durable=binding.get(binding.idFromName('crosschain-receipt-memory-v1'));
      const hit=await durable.fetch('https://receipt-evidence.internal/receipt-memory/'+key,{signal:AbortSignal.timeout(1500)});
      if(hit.ok){
        const body=await hit.json(),value={key,body,completed_at:Date.parse(body.verification_completed_at)};
        if(valid(value,key,Date.now()))return new Response(JSON.stringify(body),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
      }
    }catch{/* Delivery memory is optional; perform the original verification. */}
    const response=await worker.fetch(request,env,ctx);
    if(!durable||!key||response.status!==200)return response;
    try{
      const text=await response.clone().text();if(text.length>MAX_BYTES)return response;
      const body=JSON.parse(text),value={key,body,completed_at:Date.parse(body.verification_completed_at)};
      if(valid(value,key,Date.now()))await durable.fetch('https://receipt-evidence.internal/receipt-memory/'+key,{
        method:'PUT',body:JSON.stringify(value),signal:AbortSignal.timeout(1500)
      });
    }catch{/* Preserve the already verified response on memory failure. */}
    return response;
  }};
}
