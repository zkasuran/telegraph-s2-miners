// Independent Esplora client. Bitcoin mainnet only; no keys, writes or estimates.
// Header hashes and Merkle membership are verified, not inferred from a height.
import {namedChains} from './presentation.mjs';
import {jsonKeys} from './json-summary.mjs';
const PROVIDERS=['https://blockstream.info/api','https://mempool.space/api'];
const BACKOFF=new Map(),HEX=/^[0-9a-f]{64}$/i,HEX_BYTES=/^(?:[0-9a-f]{2})*$/i;
const ALIASES=new Set(['bitcoin','btc','bitcoin mainnet','bitcoin (btc)']);
const UINT=v=>Number.isSafeInteger(v) && v>=0;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const normalized=v=>String(v ?? '').trim().toLowerCase();
const txid=v=>typeof v==='string' && /^(?:0x)?[0-9a-f]{64}$/i.test(v) ? v.replace(/^0x/i,'').toLowerCase() : null;
const bytes=h=>Uint8Array.from(h.match(/../g).map(b=>parseInt(b,16)));
const hex=b=>[...b].map(v=>v.toString(16).padStart(2,'0')).join('');
async function sha256d(b){return new Uint8Array(await crypto.subtle.digest('SHA-256',await crypto.subtle.digest('SHA-256',b)));}
const reversed=h=>bytes(h).reverse();
export async function verifyMembership(t,block,proof) {
  const s=t.status;
  if (!s.confirmed || !block || !proof || block.id!==s.block_hash || block.height!==s.block_height || block.timestamp!==s.block_time ||
      !HEX.test(block.merkle_root || '') || ![block.version,block.timestamp,block.bits,block.nonce].every(v=>UINT(v) && v<=0xffffffff) ||
      !HEX.test(block.previousblockhash || '') || proof.block_height!==s.block_height || !UINT(proof.pos) ||
      !Array.isArray(proof.merkle) || proof.merkle.length>32 || proof.merkle.some(h=>!HEX.test(h)) || proof.pos>=2**proof.merkle.length)
    throw new Error('Invalid Bitcoin block/proof record');
  const header=new Uint8Array(80),view=new DataView(header.buffer);
  view.setUint32(0,block.version,true);header.set(reversed(block.previousblockhash),4);header.set(reversed(block.merkle_root),36);
  view.setUint32(68,block.timestamp,true);view.setUint32(72,block.bits,true);view.setUint32(76,block.nonce,true);
  if (hex((await sha256d(header)).reverse())!==block.id) throw new Error('Bitcoin header hash mismatch');
  let root=reversed(t.txid),position=proof.pos;
  for(const sibling of proof.merkle){
    const combined=new Uint8Array(64),other=reversed(sibling);
    combined.set(position%2 ? other : root);combined.set(position%2 ? root : other,32);
    root=await sha256d(combined);position=Math.floor(position/2);
  }
  if(hex(root.reverse())!==block.merkle_root)throw new Error('Bitcoin Merkle membership mismatch');
  return {block_hash:block.id,block_number:block.height,transaction_index:proof.pos,merkle_root:block.merkle_root,header_hash_verified:true,merkle_membership_verified:true};
}
export function validateTransaction(t,hash) {
  if(!t || t.txid!==hash || !UINT(t.version) || !UINT(t.locktime) || !UINT(t.size) || !UINT(t.weight) || !UINT(t.fee) ||
      !Array.isArray(t.vin) || !t.vin.length || !Array.isArray(t.vout) || !t.vout.length || typeof t.status?.confirmed!=='boolean')throw new Error('Invalid Bitcoin transaction');
  for(const v of t.vout)if(!UINT(v.value) || typeof v.scriptpubkey!=='string' || !HEX_BYTES.test(v.scriptpubkey) ||
      (v.scriptpubkey_address!=null && typeof v.scriptpubkey_address!=='string'))throw new Error('Invalid Bitcoin output');
  for(const v of t.vin)if(typeof v.is_coinbase!=='boolean' || !HEX.test(v.txid || '') || !UINT(v.vout) || !UINT(v.sequence) ||
      typeof v.scriptsig!=='string' || !HEX_BYTES.test(v.scriptsig) ||
      (v.witness!=null && (!Array.isArray(v.witness) || v.witness.some(w=>typeof w!=='string' || !HEX_BYTES.test(w)))) ||
      (v.prevout!=null && (!UINT(v.prevout.value) || typeof v.prevout.scriptpubkey!=='string' || !HEX_BYTES.test(v.prevout.scriptpubkey))))throw new Error('Invalid Bitcoin input');
  if(t.status.confirmed && (!UINT(t.status.block_height) || !HEX.test(t.status.block_hash || '') || !UINT(t.status.block_time)))throw new Error('Invalid Bitcoin inclusion');
  if(t.vin.every(v=>!v.is_coinbase && v.prevout)){
    const input=t.vin.reduce((a,v)=>a+BigInt(v.prevout.value),0n),output=t.vout.reduce((a,v)=>a+BigInt(v.value),0n);
    if(input-output!==BigInt(t.fee))throw new Error('Bitcoin input/output fee mismatch');
  }
  return t;
}
function ledger(t){return JSON.stringify({
  ...Object.fromEntries(['txid','version','locktime','size','weight','fee'].map(k=>[k,t[k]])),
  vin:t.vin.map(v=>({txid:v.txid,vout:v.vout,scriptsig:v.scriptsig,witness:v.witness ?? null,is_coinbase:v.is_coinbase,sequence:v.sequence,
    prevout:v.prevout ? {scriptpubkey:v.prevout.scriptpubkey,value:v.prevout.value,address:v.prevout.scriptpubkey_address ?? null} : null})),
  vout:t.vout.map(v=>({scriptpubkey:v.scriptpubkey,value:v.value,address:v.scriptpubkey_address ?? null}))});}
function btc(satoshi){const n=BigInt(satoshi),tail=(n%100000000n).toString().padStart(8,'0').replace(/0+$/,'');return (n/100000000n).toString()+(tail ? '.'+tail : '');}
const response=(body,status=200)=>new Response(JSON.stringify({...body,served_at:new Date().toISOString()}),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*','x-chainwire-revision':'g47-bitcoin-merkle-json-v2'}});
const error=(code,message,status=400,evidence=[])=>response({error:{code,message},evidence},status);
async function get(provider,path,deadline,text=false){
  const remaining=deadline-Date.now();if(remaining<100)throw new Error('Bitcoin lookup deadline exhausted');
  const r=await fetch(provider+path,{headers:{'accept':text ? 'text/plain' : 'application/json','user-agent':'Telegraph-ChainWire/4.0 (read-only Bitcoin proof verification)'},signal:AbortSignal.timeout(Math.min(3000,remaining))});
  if(r.status===404)return null;
  if(!r.ok){
    if(r.status===429){const retry=Number(r.headers.get('retry-after'));BACKOFF.set(provider,{until:Date.now()+Math.max(30000,Number.isFinite(retry) ? retry*1000 : 0),error:'HTTP429'});}
    throw new Error('HTTP '+r.status);
  }
  const raw=await r.text();if(raw.length>2000000)throw new Error('Bitcoin source response exceeds bound');
  return text ? raw.trim() : JSON.parse(raw);
}
async function lookup(hash,request){
  const deadline=Date.now()+12000,observations=[],transactions=[];
  for(const provider of PROVIDERS){
    if(observations.length)await sleep(150);
    const at=new Date().toISOString(),start=Date.now(),row={url:provider,checked_at:at,ok:false};
    const backoff=BACKOFF.get(provider);
    if(backoff?.until>Date.now()){observations.push({...row,error:backoff.error,skipped:'observed provider backoff'});continue;}
    try{
      const t=await get(provider,'/tx/'+hash,deadline);
      if(!t){observations.push({...row,ok:true,not_found:true,latency_ms:Date.now()-start});continue;}
      validateTransaction(t,hash);const current={url:provider,tx:t,proof:null};transactions.push(current);
      row.transaction_available=true;
      if(t.status.confirmed){
        await sleep(150);const canonical=await get(provider,'/block-height/'+t.status.block_height,deadline,true);
        if(canonical!==t.status.block_hash)throw new Error('Bitcoin canonical block mismatch');
        await sleep(150);const block=await get(provider,'/block/'+t.status.block_hash,deadline);
        await sleep(150);const proof=await get(provider,'/tx/'+hash+'/merkle-proof',deadline);
        current.proof=await verifyMembership(t,block,proof);row.proof=current.proof;
      }
      row.ok=true;BACKOFF.delete(provider);
    }catch(e){row.error=String(e.message).slice(0,180);if(/timeout|aborted|fetch failed/i.test(row.error))BACKOFF.set(provider,{until:Date.now()+30000,error:row.error});}
    observations.push({...row,latency_ms:Date.now()-start});
  }
  if(!transactions.length){
    if(observations.length===2 && observations.every(s=>s.ok && s.not_found))return response({intent:'ONCHAIN_TX_LOOKUP_GENERAL',chain:'bitcoin',tx_hash:hash,hash,found:false,status:'not_found',block_number:null,from:null,to:null,value_eth:null,summary:`Bitcoin transaction ${hash} was not found by both public operators at their recorded observations.`,provenance:{sources:observations}});
    return error('upstream_unavailable','No available Bitcoin transaction source; an outage is not absence',502,observations);
  }
  const first=ledger(transactions[0].tx);
  if(transactions.some(s=>ledger(s.tx)!==first))return error('source_disagreement','Bitcoin transaction records disagree',502,observations);
  const mined=transactions.filter(s=>s.tx.status.confirmed);
  if(mined.some(s=>JSON.stringify(s.tx.status)!==JSON.stringify(mined[0].tx.status)))return error('source_disagreement','Bitcoin inclusion records disagree',502,observations);
  const selected=mined[0] || transactions[0],t=selected.tx,s=t.status,proofs=transactions.filter(s=>s.proof);
  if(proofs.some(p=>p.proof.transaction_index!==proofs[0].proof.transaction_index))return error('source_disagreement','Bitcoin Merkle proof positions disagree',502,observations);
  if(observations.some(s=>/canonical block mismatch|header hash mismatch|Merkle membership mismatch/.test(s.error || '')))return error('source_disagreement','Bitcoin canonical/header/membership validation failed',502,observations);
  const total=t.vout.reduce((a,v)=>a+BigInt(v.value),0n).toString(),at=observations.find(s=>s.url===selected.url).checked_at;
  const body={intent:'ONCHAIN_TX_LOOKUP_GENERAL',tx_hash:hash,hash,chain:'bitcoin',found:true,status:s.confirmed ? 'confirmed' : 'pending',
    block_number:s.confirmed ? s.block_height : null,block_hash:s.confirmed ? s.block_hash : null,
    transaction_index:selected.proof?.transaction_index ?? proofs[0]?.proof.transaction_index ?? null,
    timestamp:s.confirmed ? new Date(s.block_time*1000).toISOString() : null,
    from:null,to:null,value_eth:null,canonical:proofs.length ? true : null,finalized:null,
    execution_status:'not_applicable_utxo',symbol:'BTC',fee_satoshis:String(t.fee),fee_btc:btc(t.fee),
    input_count:t.vin.length,output_count:t.vout.length,total_output_satoshis:total,total_output_btc:btc(total),
    value_semantics:'UTXO output sum includes possible change, not a proven payment amount. There is no single EVM-style sender, recipient or top-level transferred value.',
    finality_semantics:'Bitcoin has probabilistic proof-of-work finality; no irreversible finalized flag is asserted.',
    inputs:t.vin.map((v,i)=>({index:i,previous_tx_hash:v.txid,previous_output_index:v.vout,is_coinbase:v.is_coinbase,
      previous_output_address:v.prevout?.scriptpubkey_address ?? null,previous_output_satoshis:v.prevout ? String(v.prevout.value) : null})),
    outputs:t.vout.map((v,i)=>({index:i,address:v.scriptpubkey_address ?? null,scriptpubkey:v.scriptpubkey,value_satoshis:String(v.value),value_btc:btc(v.value)})),
    as_of:at,provenance:{transaction_sources:transactions.length,membership_sources:proofs.length,
      verification:proofs.length ? 'SHA256d-block-header-and-Merkle-membership; canonical-height-hash-matched' : 'source-recorded inclusion; canonical membership unverified',sources:observations}};
  body.summary=`Bitcoin transaction ${hash} is ${body.status}${s.confirmed ? ' in block '+s.block_height+'; block time '+body.timestamp : ' with no inclusion block'}. Fee ${body.fee_satoshis} satoshis (${body.fee_btc} BTC). ${body.input_count} inputs and ${body.output_count} outputs; output sum ${body.total_output_btc} BTC includes possible change and is not a proven payment amount. ${proofs.length ? 'Block-header hash and Merkle membership verified against '+proofs.length+' public operator(s).' : 'Canonical membership is unverified.'} No single sender/recipient or irreversible finality is inferred.`;
  const keys=jsonKeys(request);
  if(keys){const allowed=new Set(['tx_hash','hash','chain','status','block_number','block_hash','transaction_index','timestamp','from','to','value_eth','fee_satoshis','fee_btc','input_count','output_count','total_output_satoshis','total_output_btc','canonical','finalized','as_of']);const shaped=Object.create(null);for(const key of keys)shaped[key]=allowed.has(key) && Object.hasOwn(body,key) ? body[key] : null;body.summary=JSON.stringify(shaped);}
  return response(body);
}
export async function bitcoinResponse(request){
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'');
  if(path!=='/tx' && !path.startsWith('/tx/'))return null;
  if(!['GET','POST'].includes(request.method))return null;
  const p=Object.fromEntries(url.searchParams);let conflict=null;
  for(const key of url.searchParams.keys())if(new Set(url.searchParams.getAll(key)).size>1)conflict='Repeated query values disagree';
  if(request.method==='POST'){
    let body;try{body=await request.clone().json();}catch{return null;}
    const values=body?.params ?? body;if(!values || typeof values!=='object' || Array.isArray(values))return null;
    for(const [k,v] of Object.entries(values)){if(p[k]!=null && String(p[k])!==String(v))conflict='Query and body values disagree';p[k]=v;}
  }
  const question=['query','question','q','prompt'].map(k=>p[k] || '').join(' ');
  const explicit=['chain','network','chain_id','chainId'].filter(k=>p[k]!=null && String(p[k]).trim()).map(k=>normalized(p[k]));
  let decoded;try{decoded=decodeURIComponent(path);}catch{return null;}
  const segments=decoded.split('/').filter(Boolean);if(segments.length===3)explicit.push(normalized(segments[1]));
  const mentions=/\bbitcoin\b|\bon\s+btc\b|\bbtc\s+(?:transaction|chain|network)\b/i.test(question);
  if(!explicit.some(v=>ALIASES.has(v)) && !mentions)return null;
  if(conflict)return error('conflicting_parameters',conflict);
  if(/\b(?:bitcoin\s+(?:testnet|signet|regtest)|bitcoin\s+cash)\b/i.test(question))return error('unsupported_chain','Only Bitcoin mainnet is supported');
  if(explicit.some(v=>!ALIASES.has(v)) || namedChains(question).length || /\b(?:solana|tron|litecoin)\b/i.test(question))return error('conflicting_parameters','Bitcoin and other network selectors disagree');
  const hashes=[];
  for(const key of ['tx_hash','txHash','hash','tx','transaction_hash','transactionHash','txhash'])if(p[key]!=null){const h=txid(p[key]);if(!h)return error('invalid_tx_hash','Supply one complete Bitcoin transaction ID');hashes.push(h);}
  if(segments.length===3 || segments.length===2 && txid(segments[1])){const h=txid(segments.at(-1));if(!h)return error('invalid_tx_hash','Invalid Bitcoin transaction path');hashes.push(h);}
  for(const m of question.matchAll(/(?:^|[^a-z0-9])((?:0x)?[a-f0-9]{64})(?![a-z0-9])/gi))hashes.push(txid(m[1]));
  if(!hashes.length)return error('invalid_tx_hash','A complete Bitcoin transaction ID is required');
  if(new Set(hashes).size!==1)return error('conflicting_parameters','Bitcoin transaction IDs disagree');
  const context=new URL(request.url);for(const [k,v] of Object.entries(p))context.searchParams.set(k,v);
  return lookup(hashes[0],new Request(context,{method:'GET'}));
}
