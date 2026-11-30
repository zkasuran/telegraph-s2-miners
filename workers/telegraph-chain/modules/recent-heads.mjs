// Briefly reuse real provider observations, never extending their source time.
// The caller revalidates chain identity and the requested finalized checkpoint.
// Only Cache API and bounded isolate memory are written; KV is not involved.
const TTL=5000, LIMIT=64;
export function createRecentHeads(read,validate,getCache=()=>typeof caches==='undefined' ? null : caches.default,now=()=>Date.now()) {
  const memory=new Map();
  const inflight=new Map();
  function readOnce(key,url) {
    const existing=inflight.get(key);
    if(existing) return existing;
    // Share only the raw provider observation. Each caller must still validate
    // its own chain identity and finalized checkpoint against that observation.
    const pending=Promise.resolve().then(()=>read(url)).then(data=>({data,
      checked_at:new Date(now()).toISOString()}));
    if(inflight.size<LIMIT) {
      inflight.set(key,pending);
      const clear=()=>{if(inflight.get(key)===pending) inflight.delete(key);};
      pending.then(clear,clear);
    }
    return pending;
  }
  function remember(key,entry) {
    memory.delete(key);memory.set(key,entry);
    while(memory.size>LIMIT) memory.delete(memory.keys().next().value);
  }
  function usable(entry,chain,url,body) {
    const at=Date.parse(entry?.checked_at),time=now();
    if(entry?.chain!==chain || entry?.url!==url || !Number.isFinite(at) || at>time || time-at>=TTL) return null;
    try {return validate(entry.data,chain,body);} catch {return null;}
  }
  return async function recentHead(chain,url,body) {
    const key=chain+':'+url,cacheKey=new Request('https://telegraph-chain.margyn.workers.dev/_head-observation/g33/'+chain+'/'+encodeURIComponent(url));
    let cache=null,entry=memory.get(key),details=usable(entry,chain,url,body),storage='memory';
    try {cache=getCache();} catch { /* Cache availability is optional. */ }
    if(!details) {memory.delete(key);entry=null;}
    if(!entry && cache) {
      try {
        const hit=await cache.match(cacheKey);
        if(hit) {
          const candidate=await hit.json(),valid=usable(candidate,chain,url,body);
          if(valid) {entry=candidate;details=valid;storage='Cloudflare Cache API';remember(key,entry);}
        }
      } catch { /* Invalid/unavailable cache is not source evidence. */ }
    }
    if(entry) return {...details,checked_at:entry.checked_at,head_cache:{storage,age_ms:now()-Date.parse(entry.checked_at),max_age_ms:TTL}};
    const observation=await readOnce(key,url),fresh=validate(observation.data,chain,body);
    entry={chain,url,data:observation.data,checked_at:observation.checked_at};
    remember(key,entry);
    if(cache) {
      try {
        const text=JSON.stringify(entry);
        if(new TextEncoder().encode(text).length<=131072) await cache.put(cacheKey,new Response(text,{headers:{'content-type':'application/json','cache-control':'public, max-age=5'}}));
      } catch { /* A successful source observation survives cache-write failure. */ }
    }
    return {...fresh,checked_at:entry.checked_at};
  };
}
