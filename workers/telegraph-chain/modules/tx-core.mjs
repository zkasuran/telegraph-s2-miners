// Cache only source-validated finalized positives; preserve the downloaded
// reader, its public exports and sibling routes. Short-lived writes use Cache API.
import previous, { hasCurrentCacheSchema, refreshCachedConfirmations } from './tx-core-original.mjs';
import { isFinalizedObservation } from './finality.mjs';
export * from './tx-core-original.mjs';
const TTL=600000, LIMIT=64;
const CHAINS={ethereum:1,base:8453,arbitrum:42161,optimism:10,polygon:137,sepolia:11155111,'base-sepolia':84532,bsc:56,avalanche:43114,gnosis:100,scroll:534352,linea:59144,sonic:146,unichain:130,zksync:324,celo:42220};
const PROVIDERS={celo:['https://forno.celo.org','https://celo-rpc.publicnode.com'],unichain:['https://mainnet.unichain.org','https://unichain-rpc.publicnode.com'],ethereum:['https://eth-mainnet.public.blastapi.io','https://eth.drpc.org','https://gateway.tenderly.co/public/mainnet','https://1rpc.io/eth','https://rpc.flashbots.net'],
 base:['https://base-mainnet.public.blastapi.io','https://1rpc.io/base','https://base.drpc.org','https://gateway.tenderly.co/public/base','https://mainnet.base.org'],
 arbitrum:['https://arbitrum.drpc.org','https://gateway.tenderly.co/public/arbitrum','https://arb1.arbitrum.io/rpc'],
 optimism:['https://optimism-rpc.publicnode.com','https://optimism.drpc.org','https://gateway.tenderly.co/public/optimism','https://1rpc.io/op','https://mainnet.optimism.io'],
 polygon:['https://gateway.tenderly.co/public/polygon','https://1rpc.io/matic','https://polygon.drpc.org'],
 sepolia:['https://ethereum-sepolia-rpc.publicnode.com','https://gateway.tenderly.co/public/sepolia'],
 'base-sepolia':['https://base-sepolia-rpc.publicnode.com','https://gateway.tenderly.co/public/base-sepolia','https://base-sepolia.drpc.org','https://sepolia.base.org'],
  bsc:['https://bsc-rpc.publicnode.com','https://bsc-dataseed.bnbchain.org'],avalanche:['https://avalanche-c-chain-rpc.publicnode.com','https://avalanche.drpc.org'],
  gnosis:['https://rpc.gnosischain.com','https://gnosis-rpc.publicnode.com'],
   scroll:['https://scroll-rpc.publicnode.com','https://rpc.scroll.io'],
    linea:['https://linea-rpc.publicnode.com','https://rpc.linea.build'],
     sonic:['https://sonic-rpc.publicnode.com','https://rpc.soniclabs.com'],
     zksync:['https://mainnet.era.zksync.io','https://zksync.drpc.org']};
function subject(request) {
  const u=new URL(request.url);
  // tx-entry has validated aliases/question consistency before this layer.
  if (request.method!=='GET' || u.pathname!=='/tx') return null;
  const chain=u.searchParams.get('chain'),hash=u.searchParams.get('tx_hash');
  if (!Object.hasOwn(CHAINS,chain) || !/^0x[0-9a-f]{64}$/.test(hash || '')) return null;
  return {chain,hash,key:new Request('https://telegraph-chain.margyn.workers.dev/_finalized-cache/g25/'+chain+'/'+hash)};
}
export function admissible(entry,s,now) {
  const b=entry?.body,readAt=Date.parse(b?.as_of);
  return Number.isFinite(entry?.at) && entry.at<=now && now-entry.at<TTL &&
    Number.isFinite(readAt) && readAt<=now && now-readAt<TTL &&
    b?.tx_hash===s.hash && b.chain===s.chain && b.chain_id===CHAINS[s.chain] && b.found===true &&
    ['confirmed','reverted'].includes(b.status) && isFinalizedObservation(b) && hasCurrentCacheSchema(b) &&
    b.to_field_state!=='missing' && b.receipt_field_states.logs==='value' && Array.isArray(b.logs) &&
    !['unknown_receipt_unavailable','unknown_missing_status'].includes(b.execution_status) &&
    Array.isArray(b.source) && b.source.length>0 && b.source.every(u=>PROVIDERS[s.chain].includes(u)) &&
    b.provenance.finality.sources.every(o=>PROVIDERS[s.chain].includes(o.url));
}
const api=()=>typeof caches==='undefined' ? null : caches.default;
export function createFinalizedReader(reader=previous,refresh=refreshCachedConfirmations,getCache=api,now=()=>Date.now()) {
  const memory=new Map();
  function remember(key,entry) {
    memory.delete(key);memory.set(key,entry);
    while(memory.size>LIMIT) memory.delete(memory.keys().next().value);
  }
  return {async fetch(request,env,ctx) {
    const s=subject(request);
    if (!s) return reader.fetch(request,env,ctx);
    const key=s.chain+':'+s.hash;
    let entry=memory.get(key),storage='memory',cache=null;
    try {cache=getCache();} catch { /* Retain original read path. */ }
    if (!admissible(entry,s,now())) {memory.delete(key);entry=null;}
    if (!entry && cache) {
      try {
        const hit=await cache.match(s.key);
        if (hit) {
          const candidate=await hit.json();
          if(admissible(candidate,s,now())) {entry=candidate;storage='Cloudflare Cache API';remember(key,entry);}
        }
      } catch { /* Cache failure never establishes absence. */ }
    }
    if(entry) {
      const original=entry.body;
      let fresh;
      try {fresh=await refresh(s.chain,original);} catch {fresh=null;}
      if(fresh) {
        const result={...fresh,served_at:new Date(now()).toISOString(),
          confirmations_at_source_read:original.confirmations_at_source_read ?? original.confirmations,
          provenance:{...fresh.provenance,cache:{finalized:true,storage,
            age_seconds:(now()-entry.at)/1000,source_checked_at:original.as_of,
            policy:'finalized immutable facts; confirmations are attributed to timestamped provider heads in confirmations_as_of'}}};
        return new Response(JSON.stringify(result),{headers:{'content-type':'application/json; charset=utf-8',
          'cache-control':'no-store','access-control-allow-origin':'*','x-chainproof-finalized-cache':'g25-hit'}});
      }
    }
    const reply=await reader.fetch(request,env,ctx);
    if(reply.ok) {
      try {
        const body=await reply.clone().json(),candidate={at:now(),body};
        if(admissible(candidate,s,now()) && new TextEncoder().encode(JSON.stringify(candidate)).length<=131072) {
          remember(key,candidate);
          if(cache) await cache.put(s.key,new Response(JSON.stringify(candidate),{
            headers:{'content-type':'application/json','cache-control':'public, max-age=600'}})).catch(()=>{});
        }
      } catch { /* Preserve source reply if cache admission/write fails. */ }
    }
    return reply;
  }};
}
export default createFinalizedReader();
