// Optional, source-attributed end-of-block ERC-20 metadata. No KV.
// Matching event signatures do not establish ERC-20 compliance or token identity.
const NETWORKS={
  celo:{id:42220,rpcs:['https://forno.celo.org','https://celo-rpc.publicnode.com']},
  ethereum:{id:1,rpcs:['https://eth-mainnet.public.blastapi.io','https://eth.drpc.org']},
  // Both archive operators independently match canonical block-hash-pinned
  // metadata. Pruned/latest-only providers cannot substitute latest state.
  arbitrum:{id:42161,rpcs:['https://arbitrum-one.public.blastapi.io','https://arbitrum.meowrpc.com','https://gateway.tenderly.co/public/arbitrum']},
  base:{id:8453,rpcs:['https://base.drpc.org','https://base-mainnet.public.blastapi.io','https://base-rpc.publicnode.com']}
};
const ADDRESS=/^0x[0-9a-f]{40}$/i, HEX=/^0x(?:[0-9a-f]{2})*$/i;
const CACHE=new Map(), BACKOFF=new Map(), SCHEDULE=new Map(), TTL=600000, MAX_CONTRACTS=4, BUDGET=5500;
const PROVIDER_GAP=2000;
const UA='Telegraph-S2-ChainWire/3.1 (block-pinned token metadata)';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const question=request=>['query','question','q','prompt'].map(k=>new URL(request.url).searchParams.get(k) || '').join(' ');
export function wantsTokenAmounts(request) {
  const text=question(request);
  // Frozen legacy miners send hash/chain only: a general lookup includes events.
  return !text.trim() || /\b(?:tokens?|erc[- ]?20|transfers?|transferred|amounts?|units?|approvals?|approved|allowances?|authorizations?|spender)\b|\bhow\s+much\b/i.test(text);
}
export function decodeDecimals(raw) {
  if(typeof raw!=='string' || !/^0x[0-9a-f]{64}$/i.test(raw)) return null;
  const n=BigInt(raw);return n<=255n ? Number(n) : null;
}
export function decodeSymbol(raw) {
  if(typeof raw!=='string' || !HEX.test(raw) || raw.length>258) return null;
  const hex=raw.slice(2);let bytes;
  if(hex.length===64) {
    const words=hex.match(/../g),end=words.indexOf('00');
    if(end>=0 && words.slice(end).some(b=>b!=='00')) return null;
    bytes=words.slice(0,end<0 ? words.length : end).map(b=>parseInt(b,16));
  } else {
    if(hex.length<192 || hex.length%64!==0 || BigInt('0x'+hex.slice(0,64))!==32n) return null;
    const len=BigInt('0x'+hex.slice(64,128));if(len<1n || len>32n) return null;
    if(hex.length!==192) return null;
    const data=hex.slice(128),n=Number(len);
    if(!/^0*$/.test(data.slice(n*2))) return null;
    bytes=data.slice(0,n*2).match(/../g).map(b=>parseInt(b,16));
  }
  // symbol() is contract-reported UTF-8, not necessarily ASCII. Preserve
  // observed G$ / USD₮ exactly; reject invalid encoding, controls, bidi marks,
  // whitespace and narration delimiters. This establishes no issuer identity.
  let text;
  try {text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(new Uint8Array(bytes));}
  catch {return null;}
  return /^[\p{L}\p{N}\p{Sc}][\p{L}\p{N}\p{Sc}._+\-]{0,31}$/u.test(text || '') ? text : null;
}
export function wholeAmount(raw,decimals) {
  if(typeof raw!=='string' || !/^\d+$/.test(raw) || !Number.isInteger(decimals) || decimals<0 || decimals>255) return null;
  if(decimals===0) return BigInt(raw).toString();
  const n=BigInt(raw),scale=10n**BigInt(decimals),tail=(n%scale).toString().padStart(decimals,'0').replace(/0+$/,'');
  return (n/scale).toString()+(tail ? '.'+tail : '');
}
function selectedContracts(body,request) {
  // Approval amounts use the same contract-reported denomination as Transfer
  // amounts. Never infer an allowance from calldata or a Transfer event.
  const events=[...body.transfers,...(Array.isArray(body.approvals) ? body.approvals : [])];
  const available=[...new Set(events.filter(e=>e.standard==='ERC20-compatible' && ADDRESS.test(e.contract)).map(e=>e.contract.toLowerCase()))];
  const named=[...question(request).matchAll(/(?:^|[^a-z0-9])(0x[0-9a-f]{40})(?![a-z0-9])/gi)].map(m=>m[1].toLowerCase());
  const requested=available.filter(c=>named.includes(c));
  return (requested.length ? requested : available).slice(0,MAX_CONTRACTS);
}
async function read(url,contracts,body,deadline) {
  // One bounded batch per provider, not one transport request per event/token.
  // Reserve spaced slots synchronously so concurrent worker requests also wait.
  if(BACKOFF.get(url)?.until>Date.now()) throw new Error('observed metadata provider backoff');
  const now=Date.now(),slot=Math.max(now,SCHEDULE.get(url) || now);
  if(slot>=deadline) throw new Error('optional metadata scheduling deadline exhausted');
  SCHEDULE.set(url,slot+PROVIDER_GAP);
  if(slot>now) await sleep(slot-now);
  if(BACKOFF.get(url)?.until>Date.now()) throw new Error('observed metadata provider backoff');
  const timeout=Math.min(2000,deadline-Date.now());
  if(timeout<=0) throw new Error('optional metadata deadline exhausted');
  const at=new Date().toISOString(),start=Date.now();
  const methods=[['eth_chainId',[]]];
  for(const contract of contracts) for(const data of ['0x313ce567','0x95d89b41'])
    methods.push(['eth_call',[{to:contract,data},{blockHash:body.block_hash,requireCanonical:true}]]);
  const payload=methods.map(([method,params],i)=>({jsonrpc:'2.0',id:i+1,method,params}));
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','user-agent':UA},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout)});
  if(!response.ok) {
    const retry=response.headers.get('retry-after'),seconds=/^\d+$/.test(retry || '') ? Number(retry) : 0;
    if(response.status===429) BACKOFF.set(url,{until:Date.now()+Math.max(30000,seconds*1000),error:'HTTP 429'});
    throw new Error('HTTP '+response.status);
  }
  const data=await response.json();
  if(!Array.isArray(data) || data.length!==payload.length) throw new Error('Invalid metadata batch');
  const ids=new Map(data.map(r=>[r.id,r]));
  if(ids.size!==payload.length || payload.some(r=>ids.get(r.id)?.jsonrpc!=='2.0')) throw new Error('Invalid metadata response ids/envelopes');
  if(ids.get(1).error || ids.get(1).result!==('0x'+body.chain_id.toString(16))) throw new Error('Metadata chain identity mismatch');
  return contracts.map((contract,i)=>{
    const d=ids.get(2+i*2),s=ids.get(3+i*2);
    const errors=[d,s].filter(r=>r.error).map(r=>String(r.error.message || 'eth_call failed').slice(0,180));
    if(errors.some(e=>/quota|capacity|rate|daily|limit|usage/i.test(e))) BACKOFF.set(url,{until:Date.now()+300000,error:errors.join('; ')});
    return {contract,url,checked_at:at,latency_ms:Date.now()-start,decimals:d.error ? null : decodeDecimals(d.result),symbol:s.error ? null : decodeSymbol(s.result),errors};
  });
}
export async function enrichTokenAmounts(body,request) {
  const network=NETWORKS[body.chain];
  if(!wantsTokenAmounts(request) || !network || body.chain_id!==network.id || body.found!==true || body.canonical!==true || !Number.isSafeInteger(body.block_number) || !/^0x[0-9a-f]{64}$/i.test(body.block_hash || '') || !Array.isArray(body.transfers)) return body;
  const contracts=selectedContracts(body,request);if(!contracts.length) return body;
  // Four dRPC chunks need three two-second gaps. Keep the existing budget for
  // smaller lookups; bound large lookups without silently dropping the last token.
  const budget=contracts.length>=3 && network.rpcs.some(url=>new URL(url).hostname.endsWith('.drpc.org')) ? BUDGET+3000 : BUDGET;
  const records=[],failures=[],deadline=Date.now()+budget,needed=[],readings=new Map();
  for(const contract of contracts) {
    // Chain identity is part of the cache key; hashes alone cannot select a chain.
    const key=body.chain_id+':'+body.block_hash.toLowerCase()+':'+contract,cached=CACHE.get(key);
    if(cached && Date.now()-cached.at<TTL) {records.push({...cached.record,cache:'end-of-block metadata; original source times retained'});continue;}
    CACHE.delete(key);needed.push(contract);readings.set(contract,[]);
  }
  const complete=observations=>['decimals','symbol'].every(field=>{
    const known=observations.filter(o=>o[field]!==null);
    return known.length>=2 && known.every(o=>o[field]===known[0][field]);
  });
  for(const url of network.rpcs) {
    const pending=needed.filter(contract=>!complete(readings.get(contract)));
    if(!pending.length) break;
    const cooldown=BACKOFF.get(url);
    if(cooldown?.until>Date.now()) {
      for(const contract of pending) failures.push({contract,url,error:cooldown.error,skipped:'observed metadata provider backoff'});
      continue;
    }
    // Observed dRPC free-plan HTTP400 above three methods: one chain identity
    // plus one contract's decimals/symbol. Meow retains its five-method limit.
    const chunkSize=new URL(url).hostname.endsWith('.drpc.org') ? 1 : url==='https://arbitrum.meowrpc.com' ? 2 : MAX_CONTRACTS;
    for(let i=0;i<pending.length;i+=chunkSize) {
      const chunk=pending.slice(i,i+chunkSize);
      try {
        const rows=await read(url,chunk,body,deadline);
        for(const row of rows) readings.get(row.contract).push(row);
      } catch(e) {
        const error=String(e.message).slice(0,180);
        for(const contract of chunk) failures.push({contract,url,error,checked_at:new Date().toISOString()});
        // A timeout is not evidence of rate limiting and does not suppress a
        // different contract. Explicit transport/capacity failures do back off.
        if(/fetch failed|429/i.test(error) && !(BACKOFF.get(url)?.until>Date.now())) BACKOFF.set(url,{until:Date.now()+30000,error});
      }
    }
  }
  for(const contract of needed) {
    const observations=readings.get(contract),key=body.chain_id+':'+body.block_hash.toLowerCase()+':'+contract;
    const fields={};
    for(const field of ['decimals','symbol']) {
      const known=observations.filter(o=>o[field]!==null);
      if(known.length>=1 && known.every(o=>o[field]===known[0][field])) {
        fields[field]=known[0][field];
        if(known.length===1) failures.push({contract,field,error:'independent corroboration unavailable; contract-reported single-source reading'});
      }
      else {
        fields[field]=null;
        failures.push({contract,field,error:known.length>=2 ? 'independent metadata source disagreement' : 'two matching valid metadata readings unavailable'});
      }
    }
    const record={contract,chain_id:body.chain_id,block_number:body.block_number,block_hash:body.block_hash,decimals:fields.decimals,symbol:fields.symbol,
      basis:'Contract-reported metadata at canonical end-of-block state, not proof of ERC-20 compliance or issuer identity. Metadata can differ within a block.',
      sources:observations,decimals_sources:fields.decimals===null ? [] : observations.filter(o=>o.decimals!==null).map(o=>o.url),symbol_sources:fields.symbol===null ? [] : observations.filter(o=>o.symbol!==null).map(o=>o.url)};
    for(const field of ['decimals','symbol']) record[field+'_verification']=fields[field]===null ? 'unavailable-or-disagreed' : record[field+'_sources'].length>=2 ? 'independent-agreement' : 'single-source-reading';
    records.push(record);
    if(body.finalized===true && fields.decimals!==null && fields.symbol!==null && record.decimals_sources.length>=2 && record.symbol_sources.length>=2) {
      CACHE.set(key,{at:Date.now(),record});while(CACHE.size>64) CACHE.delete(CACHE.keys().next().value);
    }
  }
  const byContract=new Map(records.map(r=>[r.contract,r]));
  const normalizeEvent=e=>{
    const metadata=byContract.get(String(e.contract).toLowerCase());
    if(e.standard!=='ERC20-compatible' || metadata?.decimals==null) return e;
    return {...e,decimals:metadata.decimals,symbol:metadata.symbol,amount_exact:wholeAmount(e.amount_raw,metadata.decimals),
      amount_semantics:e.event==='Approval'
        ? 'Logged authorization amount divided exactly by 10^contract-reported end-of-block decimals; not a transfer or current allowance.'
        : 'Receipt event amount divided exactly by 10^contract-reported end-of-block decimals; not net balance change.',
      metadata_block_number:metadata.block_number,metadata_block_hash:metadata.block_hash,metadata_verification:metadata.decimals_verification};
  };
  const transfers=body.transfers.map(normalizeEvent);
  const approvals=Array.isArray(body.approvals) ? body.approvals.map(normalizeEvent) : body.approvals;
  return {...body,transfers,approvals,token_metadata:records,token_metadata_failures:failures,
    token_metadata_coverage:{contracts_requested:contracts.length,contract_limit:MAX_CONTRACTS,decimals_available:records.filter(r=>r.decimals!==null).length,decimals_corroborated:records.filter(r=>r.decimals!==null && r.decimals_sources.length>=2).length}};
}
export function tokenAmountSummary(body,request) {
  if(!Array.isArray(body.transfers) || !wantsTokenAmounts(request)) return null;
  const named=[...question(request).matchAll(/(?:^|[^a-z0-9])(0x[0-9a-f]{40})(?![a-z0-9])/gi)].map(m=>m[1].toLowerCase());
  const scoped=body.transfers.filter(e=>e.standard==='ERC20-compatible' && named.includes(e.contract.toLowerCase()));
  const events=(scoped.length ? scoped : body.transfers).filter(e=>e.standard==='ERC20-compatible' && typeof e.amount_exact==='string');
  if(!events.length) return null;
  // Named-contract questions retain up to eight matching events. General
  // summaries first cover distinct contracts instead of repeating one token
  // three times and hiding every other normalized token in the same receipt.
  const limit=scoped.length ? 8 : 3, selected=[];
  if(!scoped.length) {
    const seen=new Set();
    for(const event of events) if(!seen.has(event.contract.toLowerCase())) {
      seen.add(event.contract.toLowerCase());selected.push(event);if(selected.length===limit) break;
    }
  }
  for(const event of events) if(selected.length<limit && !selected.includes(event)) selected.push(event);
  const parts=selected.map(e=>`Transfer log ${e.log_index}: ${e.amount_exact} whole-token units${e.symbol ? ' ('+e.symbol+')' : ''} at ${e.contract}, from ${e.from} to ${e.to}`);
   const corroborated=selected.every(e=>e.metadata_verification==='independent-agreement');
   parts.push(`Amounts use ${corroborated ? 'two agreeing contract decimals() readings' : 'contract-reported decimals(); some metadata has only one available source, with independent corroboration unavailable'} at block ${body.block_number}'s end state; source URLs and verification levels are in token_metadata; raw events remain in transfers and are not net balance changes`);
  if(events.length>selected.length) parts.push(`${events.length} matching normalized events are in transfers; ${selected.length} representative events shown here`);
  return parts.join('. ')+'.';
}
