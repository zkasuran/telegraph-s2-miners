// Original ABI reader. Deployment identities: fetched official endpoint metadata.
// Public RPC ledger records only; no LayerZero Scan API or indexer is used.
import { keccakHex } from './account-proof-verifier.js';
import { cachedReceiptAnswer,storeReceiptAnswer } from './receipt-answer-cache.js';
const ENDPOINT='0x1a44076050125825900e736c501f859c50fe728c';
const CONFIG={ethereum:{id:1,eid:30101},base:{id:8453,eid:30184},arbitrum:{id:42161,eid:30110},optimism:{id:10,eid:30111}};
const ALIASES={eth:'ethereum',mainnet:'ethereum','op mainnet':'optimism',op:'optimism','arbitrum one':'arbitrum'};
const SENT=keccakHex(new TextEncoder().encode('PacketSent(bytes,bytes,address)'));
const DELIVERED=keccakHex(new TextEncoder().encode('PacketDelivered((uint32,bytes32,uint64),address)'));
const RECEIVE=keccakHex(new TextEncoder().encode('lzReceive((uint32,bytes32,uint64),address,bytes32,bytes,bytes)')).slice(0,10);
function failure(message,status=422){return Object.assign(new Error(message),{status});}
function hex(v,bytes){
 if(typeof v!=='string'||!new RegExp('^0x[0-9a-f]{'+bytes*2+'}$','i').test(v))throw failure('Invalid fixed-width ledger field.',502);
 return v.toLowerCase();
}
function bytes(v){
 if(typeof v!=='string'||!/^0x(?:[0-9a-f]{2})*$/i.test(v)||v.length>262146)throw failure('Invalid or oversized ABI data.',502);
 return v.slice(2).toLowerCase();
}
function word(h,i){const w=h.slice(i*64,(i+1)*64);if(w.length!==64)throw failure('Truncated ABI word.',502);return w;}
function bounded(w,bits){const n=BigInt('0x'+w);if(n>=1n<<BigInt(bits))throw failure('ABI integer outside its declared width.',502);return n;}
function address(w){if(!/^0{24}[0-9a-f]{40}$/.test(w))throw failure('Noncanonical ABI address.',502);return '0x'+w.slice(24);}
function dynamic(h,i,min){
 const at=Number(bounded(word(h,i),32));
 if(at<min||at%32||at*2+64>h.length)throw failure('Invalid ABI dynamic offset.',502);
 const size=Number(bounded(h.slice(at*2,at*2+64),32));
 const start=at*2+64,end=start+size*2,pad=start+Math.ceil(size/32)*64;
 if(pad>h.length||!/^(?:00)*$/.test(h.slice(end,pad)))throw failure('Invalid ABI dynamic length or padding.',502);
 return h.slice(start,end);
}
function qvalue(q,key){const values=[...new Set(q.getAll(key).filter(Boolean))];if(values.length>1)throw failure('Conflicting repeated '+key);return values[0];}
function unique(values,label){const v=[...new Set(values.filter(Boolean).map(s=>s.toLowerCase()))];if(v.length!==1)throw failure('Provide one unambiguous '+label);return v[0];}
function chain(value){value=value.trim().toLowerCase().replace(/[-_]/g,' ');const c=CONFIG[value]?value:ALIASES[value]||Object.keys(CONFIG).find(c=>String(CONFIG[c].id)===value);if(!CONFIG[c])throw failure('Unsupported LayerZero receipt chain: '+value);return c;}
export function parseLayerZero(q,blob=''){
 const text=[...new Set([q.get('question'),q.get('query'),q.get('q'),blob].filter(Boolean))].join(' ');
 if(!/\blayer\s*zero\b/i.test(text)&&q.get('mode')!=='layerzero_receipts')return null;
 if(text.length>8192)throw failure('Question exceeds 8192 characters.');
 if(/\b(?:v1|merkle|proofs?|state[\s_-]*roots?|headers?|blocks?|storage|consensus|settlement|finalized|safe|historical|yesterday)\b|\b\d{4}-\d{2}-\d{2}\b/i.test(text)||['block','block_hash','block_number','block_height','block_tag','state_root','expected_root','proof','token','symbol','asset','to','data','chains','networks','chain','network'].some(k=>q.has(k)))throw failure('LayerZero V2 receipt observations require explicit source/destination chains and do not verify supplied roots, historical/finality constraints or other metrics.');
 const refs=(prefix)=>[...text.matchAll(new RegExp('\\b'+prefix+'\\s+(?:transaction|tx)(?:\\s+hash)?\\s*[:=]?\\s*(0x[0-9a-f]{64})\\b','gi'))].map(m=>m[1]);
 const src=unique([qvalue(q,'source_tx'),...refs('source')],'source transaction hash');
 const dst=unique([qvalue(q,'destination_tx'),...refs('destination')],'destination transaction hash');
 hex(src,32);hex(dst,32);if(src===dst)throw failure('Source and destination transaction hashes must differ.');
  const paths=[...text.matchAll(/\bfrom\s+([a-z0-9 _-]+?)\s+to\s+([a-z0-9 _-]+?)(?=\s*[:;,.!?]|\s+(?:source|destination|using|with|nonce|been|has|was|is|have|were|executed|filled|delivered)\b|$)/gi)];
 const source=unique([qvalue(q,'source_chain'),...paths.map(m=>m[1])].map(v=>v?chain(v):v),'source chain');
 const destination=unique([qvalue(q,'destination_chain'),...paths.map(m=>m[2])].map(v=>v?chain(v):v),'destination chain');
 if(source===destination)throw failure('Cross-chain receipts require distinct chains.');
 const allHashes=[...new Set(text.match(/\b0x[0-9a-f]{64}\b/gi)||[])].map(s=>s.toLowerCase());
 const gids=[qvalue(q,'guid'),...[...text.matchAll(/\bguid\s*[:=]?\s*(0x[0-9a-f]{64})\b/gi)].map(m=>m[1])].filter(Boolean);
 if(new Set(gids.map(s=>s.toLowerCase())).size>1)throw failure('Conflicting GUIDs.');
 const guid=gids.length?hex(gids[0],32):null;
 if(allHashes.some(h=>![src,dst,guid].includes(h)))throw failure('Unassigned hash in the receipt question.');
 const nonces=[qvalue(q,'nonce'),...[...text.matchAll(/\bnonce\s*[:=#]?\s*([^\s;!?]+)/gi)].map(m=>m[1].replace(/[.,)]+$/,''))].filter(Boolean);
 if(nonces.some(n=>!/^\d+$/.test(n)||BigInt(n)>=1n<<64n)||new Set(nonces.map(n=>BigInt(n).toString())).size>1)throw failure('Invalid or conflicting uint64 nonce.');
 return {mode:'layerzero_receipts',source_tx:src,destination_tx:dst,source_chain:source,destination_chain:destination,guid,nonce:nonces.length?BigInt(nonces[0]).toString():null};
}
export function decodeSent(log){
 if(log.address?.toLowerCase()!==ENDPOINT||log.topics?.length!==1||log.topics[0].toLowerCase()!==SENT)return null;
 const h=bytes(log.data);address(word(h,2));dynamic(h,1,96);
 const p=dynamic(h,0,96);if(p.length<226||p.slice(0,2)!=='01')throw failure('Unsupported LayerZero packet encoding.',502);
 const sender=p.slice(26,90),receiver=p.slice(98,162);
 address(sender);address(receiver);
 const packet={nonce:BigInt('0x'+p.slice(2,18)).toString(),src_eid:Number(BigInt('0x'+p.slice(18,26))),sender:'0x'+sender,
  dst_eid:Number(BigInt('0x'+p.slice(90,98))),receiver:'0x'+receiver,guid:'0x'+p.slice(162,226),message:'0x'+p.slice(226),log_index:log.logIndex};
 const hash=keccakHex(Uint8Array.from(p.slice(2,162).match(/../g),v=>parseInt(v,16)));
 if(hash!==packet.guid)throw failure('Packet GUID disagrees with its nonce/pathway.',502);
 return packet;
}
export function decodeDelivered(log){
 if(log.address?.toLowerCase()!==ENDPOINT||log.topics?.length!==1||log.topics[0].toLowerCase()!==DELIVERED)return null;
 const h=bytes(log.data);if(h.length!==256)throw failure('Invalid PacketDelivered ABI size.',502);
 // Origin.sender is bytes32, including non-EVM senders in unrelated events;
 // only the destination receiver is an ABI address. Pathway equality below
 // still checks the complete sender word against the requested source packet.
 const receiver=address(word(h,3));
 return {src_eid:Number(bounded(word(h,0),32)),sender:'0x'+word(h,1),nonce:bounded(word(h,2),64).toString(),receiver:'0x'+receiver.slice(2).padStart(64,'0'),log_index:log.logIndex};
}
function payload(rpc){if(rpc?.error||rpc?.result==null)throw failure(rpc?.error?.message||'Ledger record unavailable.',502);return rpc.result;}
function quantity(v){if(typeof v!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v))throw failure('Invalid RPC quantity.',502);return BigInt(v);}
function normalizeRecord(receipt,tx,h,c,hash){
 if(hex(receipt.transactionHash,32)!==hash||hex(tx.hash,32)!==hash||hex(receipt.blockHash,32)!==hex(tx.blockHash,32)||hex(h.hash,32)!==receipt.blockHash.toLowerCase()||quantity(h.number)!==quantity(receipt.blockNumber)||quantity(tx.blockNumber)!==quantity(receipt.blockNumber))throw failure('Receipt/transaction/canonical header disagree.',502);
 if(h.timestamp==null||quantity(h.timestamp)>BigInt(Math.floor(Date.now()/1000)+60))throw failure('Invalid block timestamp.',502);
 const status=quantity(receipt.status);if(status>1n||!Array.isArray(receipt.logs)||receipt.logs.length>4096)throw failure('Invalid receipt status or logs.',502);
 const logs=receipt.logs.map(l=>{
  if(l.removed===true||hex(l.transactionHash,32)!==hash||hex(l.blockHash,32)!==receipt.blockHash.toLowerCase()||quantity(l.blockNumber)!==quantity(receipt.blockNumber))throw failure('Receipt log identity mismatch.',502);
  return {address:hex(l.address,20),topics:l.topics.map(t=>hex(t,32)),data:'0x'+bytes(l.data),logIndex:'0x'+quantity(l.logIndex).toString(16),transactionHash:hash,blockHash:receipt.blockHash.toLowerCase(),blockNumber:'0x'+quantity(receipt.blockNumber).toString(16)};
 });
 if(new Set(logs.map(l=>l.logIndex)).size!==logs.length)throw failure('Duplicate receipt log index.',502);
 return {chain:c,chain_id:CONFIG[c].id,transaction_hash:hash,block_number:quantity(h.number).toString(),block_hash:hex(h.hash,32),state_root:hex(h.stateRoot,32),block_timestamp:new Date(Number(quantity(h.timestamp))*1000).toISOString(),receipt_status:Number(status),
  transaction_to:tx.to==null?null:hex(tx.to,20),transaction_input:'0x'+bytes(tx.input),logs};
}
async function read(c,hash,transport,providers){
 let accepted=null;const sources=[],errors=[];
 for(const url of providers(c)){
  try{
   const rows=await transport(url,[['eth_chainId',[]],['eth_getTransactionReceipt',[hash]],['eth_getTransactionByHash',[hash]]]);
   if(quantity(payload(rows[0]))!==BigInt(CONFIG[c].id))throw failure('Wrong RPC chain ID.',502);
   const receipt=payload(rows[1]),tx=payload(rows[2]);
   const hdr=payload((await transport(url,[['eth_getBlockByNumber',[receipt.blockNumber,false]]]))[0]);
   const record=normalizeRecord(receipt,tx,hdr,c,hash);
   if(accepted&&JSON.stringify(accepted)!==JSON.stringify(record))return {chain:c,ok:false,error:'Independent public RPC records disagree.',sources,errors};
   accepted=record;sources.push({url,methods:['eth_chainId','eth_getTransactionReceipt','eth_getTransactionByHash','eth_getBlockByNumber'],hash,block:receipt.blockNumber,canonical_header_checked:true});
   if(sources.length===2)break;
  }catch(e){errors.push({url,error:String(e.message||e).slice(0,180)});}
 }
 return accepted?{...accepted,ok:true,corroborated:sources.length===2,sources,errors}:{chain:c,ok:false,error:'Requested receipt unavailable.',sources,errors};
}
function same(packet,event){return ['src_eid','sender','nonce','receiver'].every(k=>packet[k]===event[k]);}
export function directReceive(record,packet){
 if(record.transaction_to!==ENDPOINT||!record.transaction_input.startsWith(RECEIVE))return false;
 try{
  const h=bytes('0x'+record.transaction_input.slice(10));if(h.length<448)return false;
  const event={src_eid:Number(bounded(word(h,0),32)),sender:'0x'+word(h,1),nonce:bounded(word(h,2),64).toString(),receiver:'0x'+address(word(h,3)).slice(2).padStart(64,'0')};
  dynamic(h,6,224);
  return same(packet,event)&&'0x'+word(h,4)===packet.guid&&'0x'+dynamic(h,5,224)===packet.message;
 }catch{return false;}
}
const pending=new Map();
export async function layerZeroReceipts(input,transport,providers){
 const key=JSON.stringify(input),hit=await cachedReceiptAnswer('pair',input);
 if(hit)return hit;
 if(pending.has(key))return pending.get(key);
 const task=(async()=>{
  const as_of=new Date().toISOString();
  const source=await read(input.source_chain,input.source_tx,transport,providers);
  const destination=await read(input.destination_chain,input.destination_tx,transport,providers);
  const complete=source.ok&&destination.ok,corroborated=complete&&source.corroborated&&destination.corroborated;
  let status='unavailable',matched=[],execution=false;
  if(complete){
   if(source.receipt_status!==1)status='source_reverted';
   else if(destination.receipt_status!==1)status='destination_reverted';
   else{
    const packets=source.logs.map(decodeSent).filter(Boolean),events=destination.logs.map(decodeDelivered).filter(Boolean);
    matched=packets.filter(p=>p.src_eid===CONFIG[input.source_chain].eid&&p.dst_eid===CONFIG[input.destination_chain].eid&&(!input.guid||p.guid===input.guid)&&(!input.nonce||p.nonce===input.nonce)&&events.some(e=>same(p,e)));
    status=matched.length===1?'delivery_event_matched':matched.length>1?'ambiguous':'mismatch';
    if(matched.length===1)execution=directReceive(destination,matched[0]);
   }
  }
  const verified=status==='delivery_event_matched'&&corroborated;
  const packet=matched.length===1?matched[0]:null;
  const summary=packet?`LayerZero V2 PacketSent and PacketDelivered agree for GUID ${packet.guid}, nonce ${packet.nonce}, from ${input.source_chain} (EID ${packet.src_eid}) to ${input.destination_chain} (EID ${packet.dst_eid}); sender ${packet.sender}, receiver ${packet.receiver}. Source transaction ${input.source_tx}, block ${source.block_number}; destination transaction ${input.destination_tx}, block ${destination.block_number}. ${corroborated?'Both receipts, transaction inputs and canonical headers corroborated by two public RPC services per chain.':'Second-service corroboration incomplete.'} ${execution?'The successful destination transaction directly invokes EndpointV2.lzReceive with matching origin, GUID, receiver and message.':'Application execution unproven: PacketDelivered can also be emitted by clear(), so the event alone does not prove lzReceive or token arrival.'}`:`LayerZero V2 receipt-pair observation: ${status}. No matching unique delivery event is verified for the specified transactions and chains. ${complete?'Both receipts were read.':'One or both requested receipts are unavailable.'}`;
  const body={intent:'CROSS_CHAIN_STATE_VERIFY_GENERAL',mode:'layerzero_receipts',status,complete,verified,independently_verified:verified,
   chains:[input.source_chain,input.destination_chain],chains_verified:[source,destination].filter(r=>r.ok).length,
   source_chain:input.source_chain,destination_chain:input.destination_chain,source_tx:input.source_tx,destination_tx:input.destination_tx,
   packet,packet_delivered:status==='delivery_event_matched',application_execution_verified:verified&&execution,
   reads:[source,destination],unreachable:[source,destination].filter(r=>!r.ok).map(r=>r.chain),
   source:'Direct public JSON-RPC receipts, transactions and canonical execution headers; no indexer status used.',
   source_independence:'Separate named public RPC services; backend infrastructure independence is not attested.',
   verification_scope:'Receipt and event consistency, not a Merkle inclusion, consensus, finality, rollup-settlement or token-credit proof. PacketDelivered also occurs on application clear().',
   attribution:'Public EVM ledger data; LayerZero EndpointV2 event ABI (MIT); deployment metadata: LayerZero Labs.',
   confidence:verified?0.97:complete?0.6:0.2,summary,answer:summary,readings:summary,as_of,cache_age_seconds:0};
   return storeReceiptAnswer('pair',input,body);
 })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
}
