// Short-lived, fully corroborated receipt observations. Cache API is not KV.
// The ten-second lifetime starts after verification completes, never refreshes
// on a hit, and preserves the original observation and completion timestamps.
const TTL=10000,MAX_ENTRIES=128,MAX_BYTES=524288;
const memory=new Map();
export function eligibleReceipt(body){
  return body?.intent==='CROSS_CHAIN_STATE_VERIFY_GENERAL'&&body.mode==='layerzero_receipts'&&
    body.verified===true&&body.complete===true&&body.independently_verified===true&&
    body.status==='delivery_event_matched'&&body.packet_delivered===true&&
    Array.isArray(body.reads)&&body.reads.length===2&&body.reads.every(r=>
      r?.ok===true&&r.corroborated===true&&r.receipt_status===1&&
      Array.isArray(r.sources)&&r.sources.length===2&&new Set(r.sources.map(s=>s?.url)).size===2&&
      r.sources.every(s=>typeof s?.url==='string'&&s.url.startsWith('https://')&&s.canonical_header_checked===true));
}
function identity(namespace,input){return JSON.stringify([namespace,input]);}
function url(key){return 'https://telegraph-verify.margyn.workers.dev/__receipt-answer-v1?key='+encodeURIComponent(key);}
function remember(key,value){
  if(memory.size>=MAX_ENTRIES)memory.delete(memory.keys().next().value);
  memory.set(key,value);
}
export async function cachedReceiptAnswer(namespace,input){
  const key=identity(namespace,input);let value=memory.get(key),delivery='isolate';
  if(!value){
    try{
      const response=await globalThis.caches?.default?.match(url(key));
      if(response){
        const text=await response.text();
        if(text.length<=MAX_BYTES){value=JSON.parse(text);delivery='cache_api';}
      }
    }catch{}
  }
  const age=Date.now()-value?.completed_at;
  if(!value||value.key!==key||!(age>=0&&age<TTL)||!eligibleReceipt(value.body)||
    value.body.verification_completed_at!==new Date(value.completed_at).toISOString()){
    memory.delete(key);return null;
  }
  remember(key,value);
  return {...structuredClone(value.body),cache_age_seconds:age/1000,cache_delivery:delivery};
}
export async function storeReceiptAnswer(namespace,input,body){
  if(!eligibleReceipt(body))return body;
  const completed_at=body.verification_completed_at?Date.parse(body.verification_completed_at):Date.now();
  const age=Date.now()-completed_at,key=identity(namespace,input);
  if(!(age>=0&&age<TTL))return body;
  const answer={...body,verification_completed_at:new Date(completed_at).toISOString(),cache_age_seconds:age/1000};
  const value={key,completed_at,body:structuredClone(answer)},text=JSON.stringify(value);
  if(text.length>MAX_BYTES)return answer;
  remember(key,value);
  try{
    await globalThis.caches?.default?.put(url(key),new Response(text,{headers:{
      'content-type':'application/json','cache-control':'public, max-age=10'
    }}));
  }catch{}
  return answer;
}
