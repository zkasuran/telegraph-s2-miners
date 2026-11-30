// Original read-only ABI interpreter. Public deployment facts are documented
// in across-config.json; V3SpokePoolInterface.sol is MIT. Indexer discovery
// locates a source transaction only; every verdict still comes from RPC state.
import { keccakHex } from './account-proof-verifier.js';
import { decodeSent } from './layerzero-receipts.js';
import { layerZeroDiscovery } from './layerzero-discovery.js';
import { requestLedger } from './request-ledger.js';
import { cachedReceiptAnswer,storeReceiptAnswer } from './receipt-answer-cache.js';
const CONFIG={
 ethereum:{id:1,address:'0x5c7bcd6e7de5423a257d81b442095a1a6ced35c5'},
 base:{id:8453,address:'0x09aea4b2242abc8bb4bb78d537a67a245a7bec64'},
 arbitrum:{id:42161,address:'0xe35e9842fceaca96570b734083f4a58e8f7c5f2a'},
 optimism:{id:10,address:'0x6f26bf09b1c792e3228e5467807a900a503c0281'}
};
const hashText=s=>keccakHex(new TextEncoder().encode(s));
const SENT=hashText('FundsDeposited(bytes32,bytes32,uint256,uint256,uint256,uint256,uint32,uint32,uint32,bytes32,bytes32,bytes32,bytes)');
const LEGACY=hashText('V3FundsDeposited(address,address,uint256,uint256,uint256,uint32,uint32,uint32,uint32,address,address,address,bytes)');
const HASH=hashText('getV3RelayHash((bytes32,bytes32,bytes32,bytes32,bytes32,uint256,uint256,uint256,uint256,uint32,uint32,bytes))').slice(0,10);
const STATUS=hashText('fillStatuses(bytes32)').slice(0,10);
function fail(message,status=422){return Object.assign(new Error(message),{status});}
function fixed(value,size){if(typeof value!=='string'||!new RegExp('^0x[0-9a-f]{'+size*2+'}$','i').test(value))throw fail('Invalid fixed-width ledger field.',502);return value.toLowerCase();}
function quantity(v){if(typeof v!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v))throw fail('Invalid RPC quantity.',502);return BigInt(v);}
function uint(word,bits=256){if(!/^[0-9a-f]{64}$/i.test(word)||BigInt('0x'+word)>=1n<<BigInt(bits))throw fail('Invalid ABI integer width.',502);return BigInt('0x'+word);}
function word(h,i){const v=h.slice(i*64,(i+1)*64);if(v.length!==64)throw fail('Truncated ABI record.',502);return v;}
function encoded(n){const v=BigInt(n);if(v<0n||v>=1n<<256n)throw fail('Integer outside uint256.');return v.toString(16).padStart(64,'0');}
function payload(row){if(row?.error||row?.result==null)throw fail(row?.error?.message||'Ledger record unavailable.',502);return row.result;}
function qvalue(q,k){const values=[...new Set(q.getAll(k).filter(Boolean))];if(values.length>1)throw fail('Conflicting repeated '+k);return values[0];}
function unique(values,label,required=true){const v=[...new Set(values.filter(Boolean).map(s=>s.toLowerCase()))];if(v.length>1||required&&v.length!==1)throw fail('Provide one unambiguous '+label);return v[0]||null;}
function chain(v){v=v.trim().toLowerCase().replace(/[-_]/g,' ');const aliases={eth:'ethereum',mainnet:'ethereum','op mainnet':'optimism',op:'optimism','arbitrum one':'arbitrum'};const c=CONFIG[v]?v:aliases[v]||Object.keys(CONFIG).find(c=>String(CONFIG[c].id)===v);if(!c)throw fail('Unsupported Across chain: '+v);return c;}
export function parseAcross(q,blob=''){
 const text=[...new Set([q.get('question'),q.get('query'),q.get('q'),blob].filter(Boolean))].join(' ');
  const explicit=/\bacross\s+(?:protocol|bridge|deposits?|transfer)\b/i.test(text)||q.get('mode')==='across_fill';
 // A caller need not know which bridge emitted its source receipt. Only a
 // corroborated deposit event at an audited SpokePool can establish Across.
 // Preserve named-protocol routing; a generic transfer never defaults to USDC.
 const discover=!explicit&&/\b(?:bridge|cross[ -]chain)\s+(?:transfer|transaction|tx)\b/i.test(text)&&
   !/\b(?:layerzero|wormhole|axelar|cctp|stargate|hop|synapse|cbridge|portal|debridge|lifi|li\.fi)\b/i.test(text);
 if(!explicit&&!discover)return null;
 if(text.length>8192)throw fail('Question exceeds 8192 characters.');
 if(/\b(?:merkle|proofs?|state[\s_-]*roots?|headers?|blocks?|storage|consensus|settlement|finalized|safe|historical|yesterday|refund|speed.?up|token\s+(?:credit|arrival))\b|\b\d{4}-\d{2}-\d{2}\b/i.test(text)||['block','block_hash','block_number','block_height','block_tag','state_root','expected_root','proof','token','symbol','asset','to','data','chains','networks','chain','network','destination_tx','guid','nonce'].some(k=>q.has(k)))throw fail('Across mode verifies the original deposit relay fill status only; supplied roots, history/finality, refunds, token-credit claims and other metrics are unsupported.');
  const refs=[...text.matchAll(/\b(?:source\s+)?(?:transaction|tx|transfer)(?:\s+hash)?\s*[:=]?\s*(0x[0-9a-f]{64})\b/gi)].map(m=>m[1]);
  const tx=unique([qvalue(q,'source_tx'),qvalue(q,'tx_hash'),...refs],'source transaction hash',false);if(tx)fixed(tx,32);
 if((text.match(/\b0x[0-9a-f]{64}\b/gi)||[]).some(h=>h.toLowerCase()!==tx))throw fail('Unassigned hash in Across question.');
  const paths=[...text.matchAll(/\bfrom\s+([a-z0-9 _-]+?)\s+to\s+([a-z0-9 _-]+?)(?=\s*[:;,.!?]|\s+(?:source|destination|using|with|deposit|been|has|was|is|have|were|executed|filled)\b|$)/gi)];
  const source=unique([qvalue(q,'source_chain'),qvalue(q,'origin_chain_id'),...paths.map(m=>m[1])].filter(Boolean).map(chain),'source chain',false);
 const destination=unique([qvalue(q,'destination_chain'),...paths.map(m=>m[2])].filter(Boolean).map(chain),'destination chain',false);
  if(source&&source===destination)throw fail('Across cross-chain verification needs distinct chains.');
 const ids=[qvalue(q,'deposit_id'),...[...text.matchAll(/\bdeposit\s+(?:id|number)\s*[:=#]?\s*([^\s;!?]+)/gi)].map(m=>m[1].replace(/[.,)]+$/,''))].filter(Boolean);
 if(ids.some(s=>!/^\d+$/.test(s)||BigInt(s)>=1n<<256n)||new Set(ids.map(s=>BigInt(s).toString())).size>1)throw fail('Invalid or conflicting uint256 deposit id.');
  if(!tx&&(!explicit||!ids.length||!source))throw fail('Provide a source transaction hash, or an Across deposit id and source chain.');
  // An omitted origin can be located, but a supplied prose chain constraint
  // must never be discarded because it did not fit the supported pathway form.
  if(!source&&/\bfrom\b|\bbetween\b|\bon\s+(?!(?:the\s+)?destination\b)[a-z]/i.test(text))throw fail('Preserve the requested source chain explicitly with source_chain or a from/to pathway.');
  return {mode:'across_fill',source_chain:source,destination_chain:destination,source_tx:tx,deposit_id:ids.length?BigInt(ids[0]).toString():null,...(discover?{auto_detect_bridge:true}:{})};
}
const discoveryCooldown={until:0};
export async function discoverDeposit(input){
  if(input.source_tx)return {input,discovery:null};
  if(Date.now()<discoveryCooldown.until)throw fail('Across discovery service requested cooldown.',502);
  const url=new URL('https://app.across.to/api/deposit/status');
  url.searchParams.set('depositId',input.deposit_id);url.searchParams.set('originChainId',String(CONFIG[input.source_chain].id));
  const r=await fetch(url,{headers:{'User-Agent':'VerifyWire-CrossChain/20 (Telegraph S2; read-only deposit discovery)','Accept':'application/json'},signal:AbortSignal.timeout(4500),redirect:'manual'});
  if(r.status===429){
    const retry=r.headers.get('retry-after'),seconds=retry===null?NaN:Number(retry),date=Date.parse(retry||'');
    discoveryCooldown.until=Math.max(Date.now()+30000,Number.isFinite(seconds)?Date.now()+seconds*1000:Number.isFinite(date)?date:0);
  }
  if(!r.ok)throw fail('Across deposit discovery HTTP '+r.status,502);
  // Bound streamed responses; a caller cannot choose an indexer URL or redirect.
  const reader=r.body.getReader(),chunks=[];let size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>131072){await reader.cancel();throw fail('Across discovery response too large.',502);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const body=JSON.parse(new TextDecoder().decode(bytes));
  const id=body.depositId;
  if(typeof id!=='string'||!/^\d+$/.test(id)||BigInt(id).toString()!==input.deposit_id||String(body.originChainId)!==String(CONFIG[input.source_chain].id))throw fail('Across discovery returned another deposit or source chain.',502);
  const tx=unique([body.depositTxHash,body.depositTxnRef].filter(Boolean),'discovered source transaction hash');fixed(tx,32);
  return {input:{...input,source_tx:tx},discovery:{url:String(url),origin_chain_id:CONFIG[input.source_chain].id,deposit_id:input.deposit_id,source_tx:tx,scope:'Official indexer used only to locate the source transaction; API fill status is not used for the verdict.'}};
}
export function decodeDeposit(log,c){
 if(log.address?.toLowerCase()!==CONFIG[c].address||!log.topics?.length||![SENT,LEGACY].includes(log.topics[0].toLowerCase()))return null;
 if(log.topics.length!==4||typeof log.data!=='string'||!/^0x(?:[0-9a-f]{2})*$/i.test(log.data)||log.data.length>131074)throw fail('Invalid deposit ABI record.',502);
 const h=log.data.slice(2).toLowerCase(),legacy=log.topics[0].toLowerCase()===LEGACY;
 const offset=uint(word(h,9),32);if(offset!==320n)throw fail('Noncanonical deposit message offset.',502);
 const size=Number(uint(word(h,10),32)),end=704+size*2,padded=704+Math.ceil(size/32)*64;
 if(size>65536||h.length!==padded||!/^(?:00)*$/.test(h.slice(end,padded)))throw fail('Invalid deposit message length/padding.',502);
 const as32=v=>{v=fixed(v,32);if(legacy&&!/^0x0{24}[0-9a-f]{40}$/.test(v))throw fail('Noncanonical legacy address.',502);return v;};
 const inputToken=as32('0x'+word(h,0)),outputToken=as32('0x'+word(h,1));
 const depositor=as32(log.topics[3]),recipient=as32('0x'+word(h,7)),exclusiveRelayer=as32('0x'+word(h,8));
 const destinationId=uint(fixed(log.topics[1],32).slice(2)).toString();
 const destination=Object.keys(CONFIG).find(k=>String(CONFIG[k].id)===destinationId);
 const depositId=uint(fixed(log.topics[2],32).slice(2),legacy?32:256).toString();
 return {depositor,recipient,exclusiveRelayer,inputToken,outputToken,inputAmount:uint(word(h,2)).toString(),outputAmount:uint(word(h,3)).toString(),originChainId:String(CONFIG[c].id),destinationChainId:destinationId,destination_chain:destination||null,depositId,quoteTimestamp:uint(word(h,4),32).toString(),fillDeadline:uint(word(h,5),32).toString(),exclusivityDeadline:uint(word(h,6),32).toString(),message:'0x'+h.slice(704,end),log_index:log.logIndex,event:legacy?'V3FundsDeposited':'FundsDeposited'};
}
export function relayEncoding(d){
 const bytes=d.message.slice(2);if(!/^(?:[0-9a-f]{2})*$/.test(bytes))throw fail('Invalid relay message.');
 const tail=encoded(bytes.length/2)+bytes.padEnd(Math.ceil(bytes.length/64)*64,'0');
 const fields=['depositor','recipient','exclusiveRelayer','inputToken','outputToken'].map(k=>fixed(d[k],32).slice(2));
 fields.push(...['inputAmount','outputAmount','originChainId','depositId','fillDeadline','exclusivityDeadline'].map(k=>encoded(d[k])),encoded(384));
 const tuple=fields.join('')+tail;
 const calldata=HASH+encoded(32)+tuple;
 const raw=encoded(64)+encoded(d.destinationChainId)+tuple;
 const relay_hash=keccakHex(Uint8Array.from(raw.match(/../g),v=>parseInt(v,16)));
 return {calldata,relay_hash,status_calldata:STATUS+relay_hash.slice(2)};
}
function canonicalHeader(h,selector){
 const number=quantity(h.number),ts=quantity(h.timestamp);
 if(number>BigInt(Number.MAX_SAFE_INTEGER)||ts>BigInt(Math.floor(Date.now()/1000)+60)||selector.startsWith('0x')&&number!==BigInt(selector))throw fail('Invalid canonical block height/time.',502);
 return {block_number:number.toString(),block_hash:fixed(h.hash,32),state_root:fixed(h.stateRoot,32),block_timestamp:new Date(Number(ts)*1000).toISOString()};
}
function receiptRecord(r,h,c,tx){
 if(fixed(r.transactionHash,32)!==tx||fixed(r.blockHash,32)!==fixed(h.hash,32)||quantity(r.blockNumber)!==quantity(h.number)||quantity(r.status)>1n||!Array.isArray(r.logs)||r.logs.length>4096)throw fail('Source receipt/header identity mismatch.',502);
 const logs=r.logs.map(l=>{
   if(l.removed===true||fixed(l.transactionHash,32)!==tx||fixed(l.blockHash,32)!==fixed(h.hash,32)||quantity(l.blockNumber)!==quantity(h.number)||!Array.isArray(l.topics)||l.topics.length>4)throw fail('Source log identity mismatch.',502);
   if(typeof l.data!=='string'||!/^0x(?:[0-9a-f]{2})*$/i.test(l.data)||l.data.length>131074)throw fail('Invalid source log bytes.',502);
   return {address:fixed(l.address,20),topics:l.topics.map(t=>fixed(t,32)),data:l.data.toLowerCase(),logIndex:'0x'+quantity(l.logIndex).toString(16),transactionHash:tx,blockHash:fixed(h.hash,32),blockNumber:'0x'+quantity(h.number).toString(16)};
 });
 if(new Set(logs.map(l=>l.logIndex)).size!==logs.length)throw fail('Duplicate source log index.',502);
 return {chain:c,chain_id:CONFIG[c].id,transaction_hash:tx,receipt_status:Number(quantity(r.status)),...canonicalHeader(h,r.blockNumber),logs};
}
async function sourceRecord(input,transport,providers){
 const c=input.source_chain,sources=[],errors=[];let accepted=null;
 for(const url of providers(c)){
   try{
     const rows=await transport(url,[['eth_chainId',[]],['eth_getTransactionReceipt',[input.source_tx]]]);
     if(quantity(payload(rows[0]))!==BigInt(CONFIG[c].id))throw fail('Wrong source RPC chain ID.',502);
     const r=payload(rows[1]),h=payload((await transport(url,[['eth_getBlockByNumber',[r.blockNumber,false]]]))[0]);
     const record=receiptRecord(r,h,c,input.source_tx);
     if(accepted&&JSON.stringify(record)!==JSON.stringify(accepted))return {chain:c,ok:false,error:'Source public RPC records disagree.',sources,errors};
     accepted=record;sources.push({url,methods:['eth_chainId','eth_getTransactionReceipt','eth_getBlockByNumber'],transaction_hash:input.source_tx,block_hash:record.block_hash,header_params:[r.blockNumber,false]});
     if(sources.length===2)break;
   }catch(e){errors.push({url,error:String(e.message||e).slice(0,180)});}
 }
  return accepted?{...accepted,ok:true,corroborated:sources.length===2,sources,errors}:{chain:c,ok:false,error:'Source receipt unavailable.',sources,errors};
}
export async function discoverSourceChain(input,transport,providers){
  if(input.source_chain)return {input,discovery:null};
  const probes=[],errors=[];
  // Four fixed supported networks, at most two existing public services each.
  // This is a transaction locator, not an exhaustive claim about other chains.
  for(const c of Object.keys(CONFIG)){
    for(const url of [...new Set(providers(c))].slice(0,2)){
      try{
        const rows=await transport(url,[['eth_chainId',[]],['eth_getTransactionReceipt',[input.source_tx]]]);
        if(quantity(payload(rows[0]))!==BigInt(CONFIG[c].id))throw fail('Locator RPC returned another chain.',502);
        if(rows[1]?.error||!Object.prototype.hasOwnProperty.call(rows[1]||{},'result'))throw fail('Locator receipt unavailable.',502);
        const r=rows[1].result;
        probes.push({chain:c,url,receipt_observed:r!==null});
        // A provider may return null for an existing historical transaction.
        // Consult the second already-budgeted locator service before moving to
        // another chain; null is not corroborated evidence of chain absence.
        if(r===null)continue;
        const h=payload((await transport(url,[['eth_getBlockByNumber',[r.blockNumber,false]]]))[0]);
        const record=receiptRecord(r,h,c,input.source_tx);
        const deposits=record.logs.map(l=>decodeDeposit(l,c)).filter(Boolean);
        const packets=input.auto_detect_bridge?record.logs.map(decodeSent).filter(Boolean):[];
        if(record.receipt_status!==1||!deposits.length&&!packets.length)break;
        // Independent full-record agreement is mandatory before using the hint.
        const resolved={...input,source_chain:c},source=await sourceRecord(resolved,transport,providers);
        if(!source.ok||!source.corroborated)throw fail('Located source receipt/header does not agree on two public services.',502);
        return {input:resolved,source,discovery:{source_chain:c,source_tx:input.source_tx,probes,errors,
          scope:'Source transaction located among Ethereum, Base, Arbitrum and Optimism by a successful deposit event at the audited Across SpokePool. The full source receipt and canonical header agree on two named public RPC services. Other chains and protocol absence are not inferred.'}};
      }catch(e){errors.push({chain:c,url,error:String(e.message||e).slice(0,180)});}
    }
  }
  throw fail('No corroborated Across source deposit located on the four supported chains; destination execution remains unknown.',502);
}
async function destinationState(d,encoding,transport,providers){
 const c=d.destination_chain,sources=[],errors=[];let accepted=null;
 for(const url of providers(c)){
   try{
     const selector=accepted?'0x'+BigInt(accepted.block_number).toString(16):'latest';
     const first=await transport(url,[['eth_chainId',[]],['eth_getBlockByNumber',[selector,false]]]);
     if(quantity(payload(first[0]))!==BigInt(CONFIG[c].id))throw fail('Wrong destination RPC chain ID.',502);
     const h=canonicalHeader(payload(first[1]),selector);
     if(accepted&&JSON.stringify(h)!==JSON.stringify(Object.fromEntries(Object.keys(h).map(k=>[k,accepted[k]]))))return {chain:c,ok:false,error:'Destination canonical headers disagree.',sources,errors};
     const pin={blockHash:h.block_hash,requireCanonical:true};
     const calls=[encoding.calldata,encoding.status_calldata].map(data=>['eth_call',[{to:CONFIG[c].address,data},pin]]);
     const rows=await transport(url,calls),actualHash=fixed(payload(rows[0]),32),raw=fixed(payload(rows[1]),32),status=uint(raw.slice(2));
      if(actualHash!==encoding.relay_hash)return {chain:c,ok:false,error:'Destination relay hash disagrees with the exact source deposit/pathway.',sources,errors};
     if(status>2n)throw fail('Unknown destination fill status.',502);
     if(accepted&&accepted.fill_status_code!==Number(status))return {chain:c,ok:false,error:'Destination public RPC fill status disagrees.',sources,errors};
     accepted={chain:c,chain_id:CONFIG[c].id,contract_address:CONFIG[c].address,...h,relay_hash:actualHash,fill_status_code:Number(status),fill_status:['unfilled','requested_slow_fill','filled'][Number(status)]};
     sources.push({url,methods:['eth_chainId','eth_getBlockByNumber','eth_call'],header_params:[selector,false],state_params:calls.map(c=>c[1]),block_hash:h.block_hash});
     if(sources.length===2)break;
   }catch(e){errors.push({url,error:String(e.message||e).slice(0,180)});}
 }
 return accepted?{...accepted,ok:true,corroborated:sources.length===2,sources,errors}:{chain:c,ok:false,error:'Destination relay status unavailable.',sources,errors};
}
const cache=new Map(),pending=new Map();
export async function acrossFill(input,transport,providers){
 if(input.auto_detect_bridge){
  const observed=await cachedReceiptAnswer('bridge',input);
  if(observed)return observed;
 }
 const key=JSON.stringify(input),hit=cache.get(key),now=Date.now();
 if(hit&&now-Date.parse(hit.as_of)>=0&&now-Date.parse(hit.as_of)<10000)return {...hit,cache_age_seconds:(now-Date.parse(hit.as_of))/1000};
  if(pending.has(key))return pending.get(key);
  const requestedInput=input;
   const task=(async()=>{
    let rpcBatches=0;
    const batchLimit=requestedInput.auto_detect_bridge?44:32;
    const countedTransport=requestedInput.auto_detect_bridge||!requestedInput.source_chain?(...args)=>{if(rpcBatches>=batchLimit)throw fail('Bridge source discovery RPC budget exhausted; execution remains unknown.',502);rpcBatches++;return transport(...args);}:transport;
    // Source selection and the eventual complete verifier may need the same
    // records. Reuse fresh successes without spending a second external batch;
    // the existing budget still counts every actual transport call.
    const activeTransport=requestedInput.auto_detect_bridge||!requestedInput.source_chain?requestLedger(countedTransport):countedTransport;
    const as_of=new Date().toISOString(),resolved=await discoverDeposit(requestedInput),located=await discoverSourceChain(resolved.input,activeTransport,providers),input=located.input,source=located.source||await sourceRecord(input,activeTransport,providers);
    if(resolved.discovery&&(!source.ok||!source.corroborated))throw fail('Indexer-discovered source receipt/header must agree on two public RPC services.',502);
    if(input.auto_detect_bridge&&(!source.ok||!source.corroborated))throw fail('Bridge discovery requires the exact source receipt and canonical header to agree on two public RPC services.',502);
    if(input.auto_detect_bridge&&source.receipt_status!==1)throw fail('Source transaction reverted; no successful supported bridge deposit is established.');
   let deposit=null,destination=null,status='unavailable',encoding=null;
   if(source.ok){
     if(source.receipt_status!==1)status='source_reverted';
     else{
       const deposits=source.logs.map(l=>decodeDeposit(l,input.source_chain)).filter(Boolean).filter(d=>(!input.deposit_id||d.depositId===input.deposit_id)&&(!input.destination_chain||d.destination_chain===input.destination_chain));
        if(deposits.length!==1)status=deposits.length?'ambiguous':'no_matching_deposit';
       else{
         deposit=deposits[0];
         if(!deposit.destination_chain||deposit.destination_chain===input.source_chain)throw fail('Deposit destination is not a supported distinct EVM chain.');
          encoding=relayEncoding(deposit);destination=await destinationState(deposit,encoding,activeTransport,providers);
         if(destination.ok)status=destination.fill_status;
      }
    }
    if(input.auto_detect_bridge&&!deposit){
     const chains={ethereum:30101,base:30184,arbitrum:30110,optimism:30111};
     const packets=source.logs.map(decodeSent).filter(p=>p&&p.src_eid===chains[input.source_chain]&&(!input.destination_chain||p.dst_eid===chains[input.destination_chain]));
     if(status==='ambiguous'||packets.length!==1)throw fail('No single matching supported bridge packet in this source receipt; supply a protocol and GUID.');
     const packet=packets[0],destination=Object.keys(chains).find(c=>chains[c]===packet.dst_eid);
     if(packet.src_eid!==chains[input.source_chain]||!destination||destination===input.source_chain||input.destination_chain&&destination!==input.destination_chain)throw fail('LayerZero packet does not match the requested pathway.');
     // The generic locator is evidence only. The same original two-service
     // complete-receipt verifier checks both chains before any verdict.
     const ledgerProviders=c=>[...new Set([
      ...(c==='ethereum'?['https://rpc.mevblocker.io','https://eth-mainnet.public.blastapi.io']:[]),
      ...(c==='base'?['https://base.gateway.tenderly.co','https://base-public.nodies.app']:[]),
      ...(c==='arbitrum'?['https://arbitrum.gateway.tenderly.co','https://arb1.arbitrum.io/rpc']:[]),
      ...providers(c)
     ])];
     const answer=await layerZeroDiscovery({mode:'layerzero_receipts',source_tx:input.source_tx,destination_tx:null,source_chain:input.source_chain,destination_chain:destination,guid:packet.guid,nonce:packet.nonce},activeTransport,ledgerProviders);
     return storeReceiptAnswer('bridge',requestedInput,{...answer,bridge_discovery:'LayerZero identified from a unique PacketSent in the independently corroborated source receipt; no protocol inferred from wording.',source_chain_discovery:located.discovery?{...located.discovery,rpc_batches:rpcBatches}:null,bridge_discovery_rpc_batches:rpcBatches});
    }
   }
    if(resolved.discovery&&!deposit)throw fail('Discovered transaction has no single matching Across deposit at the audited SpokePool.');
    const complete=!!(source.ok&&deposit&&destination?.ok),corroborated=complete&&source.corroborated&&destination.corroborated;
   const executed=complete?status==='filled':null;
   const scope='Original Across relay fill status only. A filled relay may use updated recipient, amount or message. No destination transaction, exact token credit, refund, finality, consensus or Merkle inclusion proof is asserted.';
   const summary=complete?`Across deposit ${deposit.depositId} from ${input.source_chain} to ${deposit.destination_chain}: ${status==='filled'?'filled on the destination':'not filled; '+status}. Relay hash ${encoding.relay_hash}; destination SpokePool fillStatuses=${destination.fill_status_code} at block ${destination.block_number} (${destination.block_timestamp}, hash ${destination.block_hash}). Source transaction ${input.source_tx}, canonical block ${source.block_number}. ${corroborated?'Source receipt/header and exact destination relay hash/fill state each agree on two public RPC services.':'Independent-source corroboration incomplete.'} ${scope}`:`Across source transaction ${input.source_tx}: ${status}. ${source.ok?'Source receipt read.':'Source receipt unavailable.'} No destination execution is asserted. ${scope}`;
    const body={intent:'CROSS_CHAIN_STATE_VERIFY_GENERAL',mode:'across_fill',bridge:'across',status,complete,verified:corroborated,independently_verified:corroborated,executed,execution_ok:executed===null?null:executed?1:0,source_tx:input.source_tx,source_chain:input.source_chain,destination_chain:deposit?.destination_chain||input.destination_chain,deposit_id:deposit?.depositId||input.deposit_id,relay_hash:encoding?.relay_hash||null,deposit,reads:[source,...(destination?[destination]:[])],chains:[input.source_chain,...(deposit?[deposit.destination_chain]:input.destination_chain?[input.destination_chain]:[])],chains_verified:[source,destination].filter(r=>r?.ok).length,unreachable:[source,destination].filter(r=>r&&!r.ok).map(r=>r.chain),source:'Direct public RPC source deposit receipts and destination SpokePool getV3RelayHash/fillStatuses, pinned by canonical block hash; no indexer status.',source_independence:'Separate named public RPC services; backend infrastructure independence is not attested.',verification_scope:scope,attribution:'Public EVM ledger data; MIT V3SpokePoolInterface ABI; official Across proxy-address metadata.',confidence:corroborated?0.97:complete?0.6:0.2,summary,answer:summary,readings:summary,as_of,cache_age_seconds:0};
    if(input.auto_detect_bridge)body.bridge_discovery='Across identified by a matching deposit event from the audited source SpokePool, with source receipt/header agreement on two public RPC services; not inferred from the question.';
    if(resolved.discovery)body.deposit_discovery=resolved.discovery;
    if(located.discovery)body.source_chain_discovery={...located.discovery,rpc_batches:rpcBatches};
    if(corroborated){if(cache.size>=64)cache.delete(cache.keys().next().value);cache.set(key,body);}return body;
 })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
}
