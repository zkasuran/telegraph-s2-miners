// Optional, explicitly attributed independent explorer observations. An
// explorer response is never relabelled as an RPC receipt or invented quorum.
const EXPLORERS = { optimism: 'https://optimism.blockscout.com' };
const UA = 'Telegraph-S2-ChainWire/3.0 (read-only source-attributed transaction lookup)';
const BACKOFF = new Map();
const CACHE = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const ADDRESS = /^0x[0-9a-f]{40}$/i, HASH = /^0x[0-9a-f]{64}$/i;
const equal = (a,b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
const ABSENCE_ORIGIN='https://base-sepolia.blockscout.com';
export function applyAbsence(body, observation) {
  const nulls=(body.provenance?.sources || []).filter(s=>s.ok===true && s.transaction_available===false);
  if (body.chain!=='base-sepolia' || body.error?.code!=='upstream_unavailable' || !HASH.test(body.tx_hash || '') ||
      !nulls.length || observation.status!==404 || observation.message!=='Not found' ||
      observation.url!==ABSENCE_ORIGIN+'/api/v2/transactions/'+body.tx_hash) return body;
  return {intent:'ONCHAIN_TX_LOOKUP_GENERAL',hash:body.tx_hash,tx_hash:body.tx_hash,chain:body.chain,chain_id:84532,
    symbol:'ETH',found:false,status:'not_found',block_number:null,from:null,to:null,value_eth:null,
    summary:`At source read ${observation.checked_at}, transaction ${body.tx_hash} had no record in a chain-ID-checked RPC lookup and the independent Base Sepolia Blockscout explorer. This is a chain-scoped no-record observation, not proof of permanent absence or absence on other chains.`,
    source:[...nulls.map(s=>s.url),observation.url],as_of:observation.checked_at,confidence:0.9,
    confidence_basis:'Two separately operated, explicitly attributed no-record observations; not a permanent-absence claim',
    provenance:{...body.provenance,verification:'rpc-null-and-independent-explorer-no-record',transaction_sources:nulls.length+1,
      sources:[...(body.provenance?.sources || []),observation],explorer:{no_record_source:observation.url,
        checked_at:observation.checked_at,http_status:404,rpc_null_sources:nulls.map(s=>s.url)}}};
}
export async function corroborateAbsence(body) {
  if (body.chain!=='base-sepolia' || body.error?.code!=='upstream_unavailable' || !HASH.test(body.tx_hash || '') ||
      !(body.provenance?.sources || []).some(s=>s.ok===true && s.transaction_available===false) ||
      (BACKOFF.get(ABSENCE_ORIGIN) || 0)>Date.now()) return body;
  const url=ABSENCE_ORIGIN+'/api/v2/transactions/'+body.tx_hash,start=Date.now(),checked_at=new Date().toISOString();
  let observation={url,checked_at,type:'Blockscout REST API',ok:false,transaction_available:null};
  try {
    const reply=await fetch(url,{headers:{'user-agent':UA,'accept':'application/json'},signal:AbortSignal.timeout(5000)});
    observation={...observation,status:reply.status,latency_ms:Date.now()-start};
    if (reply.status===404 && (reply.headers.get('content-type') || '').includes('application/json')) {
      const data=await reply.json();
      if (data.message==='Not found') {
        observation={...observation,ok:true,transaction_available:false,message:data.message};
        return applyAbsence(body,observation);
      }
    }
    if (reply.status===429 || reply.status===403) {
      const retry=reply.headers.get('retry-after'),seconds=retry!=null && /^\d+$/.test(retry) ? Number(retry) : 60;
      BACKOFF.set(ABSENCE_ORIGIN,Date.now()+Math.max(60000,seconds*1000));
    }
  } catch(err) {
    observation={...observation,status:0,latency_ms:Date.now()-start,error:String(err.message).slice(0,180)};
    BACKOFF.set(ABSENCE_ORIGIN,Date.now()+60000);
  }
  return {...body,provenance:{...body.provenance,explorer:{no_record_corroboration_unavailable:true,sources:[observation]}}};
}
function decimal(value) {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]*)$/.test(value)) throw new Error('Explorer quantity is not an exact decimal integer');
  return BigInt(value);
}
function safe(value) {
  const n = Number(decimal(value));
  if (!Number.isSafeInteger(n)) throw new Error('Explorer quantity is not a safe integer');
  return n;
}
function whole(value, places=18) {
  const n=BigInt(value),scale=10n**BigInt(places);
  const fraction=(n%scale).toString().padStart(places,'0').replace(/0+$/,'');
  return (n/scale).toString()+(fraction ? '.'+fraction : '');
}
async function read(url, attempts, deadline) {
  const start=Date.now(),checked_at=new Date().toISOString();
  const remaining=deadline-Date.now();
  if (remaining<=0) throw new Error('Explorer enrichment deadline expired');
  let reply;
  try {
    reply=await fetch(url,{headers:{'user-agent':UA,'accept':'application/json'},signal:AbortSignal.timeout(Math.min(5000,remaining))});
  } catch(err) {
    attempts.push({url,checked_at,latency_ms:Date.now()-start,status:0,ok:false,type:'Blockscout REST API',error:String(err.message).slice(0,180)});
    throw err;
  }
  const record={url,checked_at,latency_ms:Date.now()-start,status:reply.status,ok:reply.ok,type:'Blockscout REST API'};
  attempts.push(record);
  if (!reply.ok) {
    const retry=reply.headers.get('retry-after');
    const seconds=retry!=null && /^\d+$/.test(retry) ? Number(retry) : 60;
    BACKOFF.set(new URL(url).origin,Date.now()+Math.max(60000,seconds*1000));
    throw new Error('Explorer HTTP '+reply.status);
  }
  return reply.json();
}
export function matchExplorer(body, tx, block) {
  if (!equal(tx.hash,body.tx_hash) || tx.block_number !== body.block_number || tx.position !== body.transaction_index ||
      !equal(tx.from?.hash,body.from) || (body.to===null ? tx.to!==null : !equal(tx.to?.hash,body.to)) ||
      decimal(tx.value).toString()!==body.value_wei || !equal(tx.raw_input,body.input))
    throw new Error('Explorer transaction facts disagree with the RPC transaction');
  if (block.height !== body.block_number || !equal(block.hash,body.block_hash) || block.type!=='block' ||
      !Number.isFinite(Date.parse(block.timestamp)) || Date.parse(block.timestamp)!==Date.parse(body.timestamp) ||
      Date.parse(tx.timestamp)!==Date.parse(body.timestamp))
    throw new Error('Explorer block identity/time disagree with canonical RPC inclusion');
  const success=tx.status==='ok' && tx.result==='success';
  const reverted=tx.status==='error' && tx.result!=='success' && typeof tx.result==='string';
  if (tx.is_pending_update!==false || (!success && !reverted)) throw new Error('Explorer execution outcome is not established');
  if (tx.created_contract!=null && !ADDRESS.test(tx.created_contract.hash || '')) throw new Error('Invalid explorer created contract');
  if (!HASH.test(block.hash)) throw new Error('Malformed explorer block hash');
  return success ? 'success' : 'reverted';
}
export function applyExplorer(body, tx, block, logs, provenance) {
  const execution=matchExplorer(body,tx,block);
  const out={...body,execution_status:execution,status:execution==='reverted' ? 'reverted' : 'confirmed',
    status_basis:'Canonical RPC inclusion with independently matched Blockscout execution observation; RPC receipt unavailable',
    gas_used:safe(tx.gas_used),contract_created:tx.created_contract?.hash ?? null,
    provenance:{...body.provenance,explorer:{...provenance,transaction_cross_checked:true,execution_source:provenance.transaction_url,
      receipt_was_unavailable:true,field_sources:{execution_status:provenance.transaction_url,gas_used:provenance.transaction_url,
        contract_created:provenance.transaction_url}}}};
  // Total fee is accepted only when every actually observed component agrees.
  // Optimism system deposits (type 126) have no separate chargeable blob fee.
  if (tx.gas_price!=null && tx.l1_fee!=null && tx.fee?.type==='actual') {
    const gas=decimal(tx.gas_price),executionFee=decimal(tx.gas_used)*gas,l1=decimal(tx.l1_fee),total=decimal(tx.fee.value);
    if (total===executionFee+l1 && tx.type!==3) {
      Object.assign(out,{effective_gas_price_wei:gas.toString(),gas_price_gwei:Number(whole(gas,9)),
        execution_fee_wei:executionFee.toString(),l1_fee_wei:l1.toString(),known_fee_components_wei:total.toString(),
        fee_wei:total.toString(),fee:Number(whole(total)),fee_complete:true,fee_source:provenance.transaction_url});
    }
  }
  // Only a complete, validated raw-log page establishes all event counts.
  if (logs && logs.next_page_params===null && Array.isArray(logs.items) && logs.items.every(l=>
      ADDRESS.test(l.address?.hash || '') && /^0x(?:[0-9a-f]{2})*$/i.test(l.data || '') &&
      Array.isArray(l.topics) && l.topics.filter(t=>t!==null).every(t=>HASH.test(t)) &&
      Number.isSafeInteger(l.index) && l.index>=0)) {
    out.logs=logs.items.map(l=>({address:l.address.hash,data:l.data,topics:l.topics.filter(t=>t!==null),
      logIndex:'0x'+l.index.toString(16),transactionHash:body.tx_hash,blockHash:body.block_hash,
      blockNumber:'0x'+body.block_number.toString(16),removed:false}));
    out.provenance.explorer.field_sources.logs=provenance.logs_url;
    out.logs_source=provenance.logs_url;
  }
  return out;
}
export async function enrichExecution(body) {
  const origin=EXPLORERS[body.chain];
  if (!origin || body.found!==true || body.canonical!==true || body.execution_status!=='unknown_receipt_unavailable' ||
      !Number.isSafeInteger(body.block_number) || !Number.isSafeInteger(body.transaction_index) ||
      (BACKOFF.get(origin) || 0)>Date.now()) return body;
  const key=body.chain+':'+body.tx_hash+':'+body.block_hash,hit=CACHE.get(key);
  if (hit && Date.now()-hit.at<600000) {
    return applyExplorer(body,hit.tx,hit.block,hit.logs,{...hit.provenance,cache:'immutable canonical observation; original explorer timestamps retained'});
  }
  const attempts=[],deadline=Date.now()+7000,transaction_url=origin+'/api/v2/transactions/'+body.tx_hash;
  const block_url=origin+'/api/v2/blocks/'+body.block_number,logs_url=transaction_url+'/logs';
  try {
    const tx=await read(transaction_url,attempts,deadline);await sleep(150);
    const block=await read(block_url,attempts,deadline);matchExplorer(body,tx,block);
    await sleep(150);
    let logs=null;
    try {logs=await read(logs_url,attempts,deadline);} catch { /* Execution observation remains valid without logs. */ }
    const provenance={transaction_url,block_url,logs_url,checked_at:new Date().toISOString(),sources:attempts};
    const out=applyExplorer(body,tx,block,logs,provenance);
    if (body.finalized===true) {
      CACHE.set(key,{at:Date.now(),tx,block,logs,provenance});
      while (CACHE.size>32) CACHE.delete(CACHE.keys().next().value);
    }
    return out;
  } catch (err) {
    BACKOFF.set(origin,Math.max(BACKOFF.get(origin) || 0,Date.now()+60000));
    return {...body,provenance:{...body.provenance,explorer:{enrichment_unavailable:true,
      error:String(err.message).slice(0,180),sources:attempts}}};
  }
}
