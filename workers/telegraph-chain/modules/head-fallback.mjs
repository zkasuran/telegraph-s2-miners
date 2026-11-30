// An unavailable current head must not erase confirmations while a real,
// independently canonical-matched public source remains available. This is a
// head-only fallback: transaction/receipt corroboration counts stay unchanged.
const URL_RPC='https://arbitrum.drpc.org';
const UA='Telegraph-S2-ChainWire/2.0 (public read-only transaction lookup)';
const TTL=5000,LIMIT=64,MEMORY=new Map(),PENDING=new Map();
let backoffUntil=0;
const quantity=v=>typeof v==='string' && /^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v) && Number.isSafeInteger(Number(BigInt(v))) ? Number(BigInt(v)) : null;
function valid(observation,body) {
  const at=Date.parse(observation?.checked_at),checkpoint=Math.max(body.block_number,...(body.provenance?.finality?.sources || []).map(s=>s.finalized_number || 0));
  return observation?.tx_hash===body.tx_hash && observation.block_hash===body.block_hash &&
    observation.chain_id===42161 && observation.transaction_index===body.transaction_index &&
    Number.isSafeInteger(observation.head) && observation.head>=checkpoint &&
    /^0x[0-9a-f]{64}$/i.test(observation.head_hash || '') && Number.isFinite(at) && at<=Date.now() && Date.now()-at<TTL;
}
async function read(body) {
  const key=body.tx_hash+':'+body.block_hash,cacheKey=new Request('https://telegraph-chain.margyn.workers.dev/_arbitrum-head-fallback/g45/'+key);
  let cache=null;try {cache=typeof caches==='undefined' ? null : caches.default;}catch{}
  let observation=MEMORY.get(key);
  if (!valid(observation,body)) {
    MEMORY.delete(key);observation=null;
    if(cache)try {const hit=await cache.match(cacheKey);if(hit){const stored=await hit.json();if(valid(stored,body))observation=stored;}}catch{}
  }
  if(observation)return observation;
  if(Date.now()<backoffUntil)throw Error('Observed fallback-provider backoff');
  const res=await fetch(URL_RPC,{method:'POST',headers:{'content-type':'application/json','user-agent':UA},signal:AbortSignal.timeout(2500),body:JSON.stringify([
    {jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]},
    {jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['latest',false]},
    {jsonrpc:'2.0',id:3,method:'eth_getBlockByNumber',params:['0x'+body.block_number.toString(16),false]}
  ])});
  if(!res.ok){
    if(res.status===429){const retry=res.headers.get('retry-after');const duration=/^\d+$/.test(retry || '') ? Number(retry)*1000 : Date.parse(retry || '')-Date.now();backoffUntil=Date.now()+Math.max(30000,Number.isFinite(duration) ? duration : 0);}
    throw Error('HTTP '+res.status);
  }
  const data=await res.json();if(!Array.isArray(data) || data.length!==3)throw Error('Invalid fallback RPC batch');
  const ids=new Map(data.map(v=>[v.id,v]));if(ids.size!==3 || data.some(v=>v.jsonrpc!=='2.0' || v.error))throw Error('Fallback RPC result unavailable');
  const chain=quantity(ids.get(1)?.result),head=ids.get(2)?.result,block=ids.get(3)?.result;
  if(chain!==42161 || quantity(block?.number)!==body.block_number || block?.hash?.toLowerCase()!==body.block_hash ||
    !Array.isArray(block?.transactions) || block.transactions[body.transaction_index]?.toLowerCase()!==body.tx_hash)throw Error('Fallback canonical inclusion mismatch');
  observation={chain_id:chain,tx_hash:body.tx_hash,block_hash:block.hash.toLowerCase(),transaction_index:body.transaction_index,
    head:quantity(head?.number),head_hash:head?.hash,checked_at:new Date().toISOString()};
  if(!valid(observation,body))throw Error('Fallback head is behind finalized inclusion or malformed');
  MEMORY.delete(key);MEMORY.set(key,observation);while(MEMORY.size>LIMIT)MEMORY.delete(MEMORY.keys().next().value);
  if(cache)try {await cache.put(cacheKey,new Response(JSON.stringify(observation),{headers:{'content-type':'application/json','cache-control':'public, max-age=5'}}));}catch{}
  return observation;
}
export async function restoreConfirmations(body) {
  if(body?.chain!=='arbitrum' || body.chain_id!==42161 || body.found!==true || body.canonical!==true || body.finalized!==true ||
    body.confirmations!==null || !Number.isSafeInteger(body.block_number) || !Number.isSafeInteger(body.transaction_index) ||
    !/^0x[0-9a-f]{64}$/i.test(body.tx_hash || '') || !/^0x[0-9a-f]{64}$/i.test(body.block_hash || ''))return body;
  let observation,error;
  try {
    const key=body.tx_hash+':'+body.block_hash;let promise=PENDING.get(key);
    if(!promise){promise=read(body);if(PENDING.size<LIMIT){PENDING.set(key,promise);const clear=()=>{if(PENDING.get(key)===promise)PENDING.delete(key);};promise.then(clear,clear);}}
    observation=await promise;
  }catch(e){error=String(e.message).slice(0,180);if(/timeout|aborted|fetch failed/i.test(error))backoffUntil=Date.now()+30000;}
  const previous=body.provenance?.confirmations || {},sources=[...(previous.sources || []),{url:URL_RPC,ok:!!observation,head_fallback:true,
    ...(observation ? {head:observation.head,block_hash:observation.head_hash,canonical_block_hash:observation.block_hash,
      transaction_index:observation.transaction_index,checked_at:observation.checked_at} : {error,checked_at:new Date().toISOString()})}];
  return {...body,...(observation ? {confirmations:observation.head-body.block_number+1,confirmations_as_of:observation.checked_at} : {}),
    provenance:{...body.provenance,confirmations:{...previous,verification:observation ? 'single-provider-head-with-independent-canonical-inclusion-match' : previous.verification,sources}}};
}
