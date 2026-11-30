// Bounded public-ledger locator with optional official Scan reference hints.
// A source receipt identifies the packet. Only a matching destination endpoint
// event supplies a receipt reference, then the existing two-service verifier runs.
import { decodeSent,decodeDelivered,layerZeroReceipts } from './layerzero-receipts.js';
import { keccakHex } from './account-proof-verifier.js';
import { requestLedger } from './request-ledger.js';
import { cachedReceiptAnswer,storeReceiptAnswer } from './receipt-answer-cache.js';
import { scanReference,referenceMatchesPacket } from './layerzero-reference.js';
const ENDPOINT='0x1a44076050125825900e736c501f859c50fe728c';
const EVENT=keccakHex(new TextEncoder().encode('PacketDelivered((uint32,bytes32,uint64),address)'));
const CONFIG={ethereum:{id:1,eid:30101},base:{id:8453,eid:30184},arbitrum:{id:42161,eid:30110},optimism:{id:10,eid:30111}};
const ALIASES={eth:'ethereum',mainnet:'ethereum','op mainnet':'optimism',op:'optimism','arbitrum one':'arbitrum'};
function fail(message,status=422){return Object.assign(new Error(message),{status});}
function fixed(v){if(typeof v!=='string'||!/^0x[0-9a-f]{64}$/i.test(v))throw fail('Invalid complete 32-byte transaction/GUID.');return v.toLowerCase();}
function optional(values,label){const v=[...new Set(values.filter(Boolean).map(s=>s.toLowerCase()))];if(v.length>1)throw fail('Conflicting '+label+'.');return v[0]||null;}
function val(q,k){return optional(q.getAll(k),k);}
function chain(s){s=s.trim().toLowerCase().replace(/[-_]/g,' ');const c=CONFIG[s]?s:ALIASES[s]||Object.keys(CONFIG).find(c=>String(CONFIG[c].id)===s);if(!CONFIG[c])throw fail('Unsupported LayerZero receipt chain: '+s);return c;}
export function parseLayerZeroDiscovery(q,blob=''){
 const text=[...new Set([q.get('question'),q.get('query'),q.get('q'),blob].filter(Boolean))].join(' ');
 if(!/\blayer\s*zero\b/i.test(text)&&q.get('mode')!=='layerzero_receipts')return null;
 const refs=prefix=>[...text.matchAll(new RegExp('\\b'+prefix+'\\s+(?:transaction|tx)(?:\\s+hash)?\\s*[:=]?\\s*(0x[0-9a-f]{64})\\b','gi'))].map(m=>m[1]);
  const dst=optional([val(q,'destination_tx'),...refs('destination')],'destination transaction');
  const transferText=text.replace(/\bdestination\s+(?:transaction|tx)(?:\s+hash)?\s*[:=]?\s*0x[0-9a-f]{64}\b/gi,' ');
  const transferRefs=[...transferText.matchAll(/\b(?:transfer(?:\s+(?:transaction|tx))?|(?:source\s+)?(?:transaction|tx))(?:\s+hash)?\s*[:=]?\s*(0x[0-9a-f]{64})\b/gi)].map(m=>m[1]);
  const src=optional([val(q,'source_tx'),val(q,'tx_hash'),...refs('source'),...transferRefs],'source transaction');
  const guid=optional([val(q,'guid'),...[...text.matchAll(/\bguid\s*[:=]?\s*(0x[0-9a-f]{64})\b/gi)].map(m=>m[1])],'GUID');
  if(src&&dst)return null;
  if(!src&&!dst&&!guid)return null;
 if(text.length>8192)throw fail('Question exceeds 8192 characters.');
 if(/\b(?:v1|merkle|proofs?|state[\s_-]*roots?|headers?|blocks?|storage|consensus|settlement|finalized|safe|historical|yesterday)\b|\b\d{4}-\d{2}-\d{2}\b/i.test(text)||['block','block_hash','block_number','block_height','block_tag','state_root','expected_root','proof','token','symbol','asset','to','data','chains','networks','chain','network'].some(k=>q.has(k)))throw fail('LayerZero receipt discovery does not verify supplied roots, history, finality or token credit.');
 const hashes=[...new Set((text.match(/\b0x[0-9a-f]{64}\b/gi)||[]).map(s=>s.toLowerCase()))];
 if(hashes.some(h=>![src,dst,guid].includes(h)))throw fail('Unassigned hash in the receipt question.');
 if(src)fixed(src);if(dst)fixed(dst);if(guid)fixed(guid);
  const paths=[...text.matchAll(/\bfrom\s+([a-z0-9 _-]+?)\s+to\s+([a-z0-9 _-]+?)(?=\s*[:;,.!?]|\s+(?:for|source|destination|using|with|nonce|been|has|was|is|have|were|executed|filled|delivered)\b|$)/gi)];
  // "transfer tx <hash> on Ethereum" scopes the origin, not the destination.
  // Preserve and reconcile every such explicit origin with structured selectors.
  const origins=[...text.matchAll(/\b(?:transfer(?:\s+(?:transaction|tx))?|(?:source\s+)?(?:transaction|tx))(?:\s+hash)?\s*[:=]?\s*(0x[0-9a-f]{64})\s+on\s+([a-z0-9 _-]+?)(?=\s*[:;,.!?]|\s+(?:execute|executed|deliver|delivered|was|is|has|did|for|with|using|to|from)\b|$)/gi)];
  if(origins.some(m=>m[1].toLowerCase()!==src))throw fail('Conflicting source transaction chain constraint.');
  const source=optional([val(q,'source_chain'),...paths.map(m=>m[1]),...origins.map(m=>m[2])].filter(Boolean).map(chain),'source chain');
 const destination=optional([val(q,'destination_chain'),...paths.map(m=>m[2])].filter(Boolean).map(chain),'destination chain');
  if(source&&source===destination)throw fail('Provide distinct supported source and destination chains.');
  // An absent chain is a discovery constraint, never a guessed fact. Preserve
  // supplied prose constraints even when their grammar is unsupported.
   let unscoped=text;
   for(const m of [...paths,...origins])unscoped=unscoped.replace(m[0],' ');
   if(/\bfrom\b|\bbetween\b|\bon\s+(?!(?:(?:its|the)\s+)?destination\b)[a-z0-9]/i.test(unscoped))throw fail('Preserve the source-chain constraint with source_chain or an explicit from/to pathway.');
   if(/\bto\b/i.test(unscoped))throw fail('Preserve the destination-chain constraint with destination_chain or an explicit from/to pathway.');
  if(/\b(?:wormhole|axelar|cctp|hop|synapse|cbridge|debridge|lifi|li\.fi|across\s+(?:bridge|protocol))\b/i.test(text))throw fail('Conflicting bridge protocols in LayerZero question.');
 const nonces=[val(q,'nonce'),...[...text.matchAll(/\bnonce\s*[:=#]?\s*([^\s;!?]+)/gi)].map(m=>m[1].replace(/[.,)]+$/,''))].filter(Boolean);
 if(nonces.some(n=>!/^\d+$/.test(n)||BigInt(n)>=1n<<64n)||new Set(nonces.map(n=>BigInt(n).toString())).size>1)throw fail('Invalid or conflicting uint64 nonce.');
 return {mode:'layerzero_receipts',source_tx:src,destination_tx:dst,source_chain:source,destination_chain:destination,guid,nonce:nonces.length?BigInt(nonces[0]).toString():null};
}
function quantity(v){if(typeof v!=='string'||!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v))throw fail('Invalid RPC quantity.',502);const n=Number(BigInt(v));if(!Number.isSafeInteger(n))throw fail('Oversized RPC quantity.',502);return n;}
function result(r){if(r?.error||r?.result==null)throw fail(r?.error?.message||'Public ledger locator unavailable.',502);return r.result;}
const selector=n=>'0x'+n.toString(16);
function header(h,n){if(quantity(h.number)!==n||!/^0x[0-9a-f]{64}$/i.test(h.hash)||quantity(h.timestamp)>Math.floor(Date.now()/1000)+60)throw fail('Invalid locator block header.',502);return {n,t:quantity(h.timestamp),hash:h.hash};}
function same(p,e){return ['src_eid','sender','nonce','receiver'].every(k=>p[k]===e[k]);}
export async function discoverMessage(input,transport,providers,reference=null){
  let packet=null,sourceTime=null,sourceURL=null;const errors=[],sourceProbes=[];
  sourceSearch:for(const c of input.source_chain?[input.source_chain]:Object.keys(CONFIG)){
  for(const url of input.source_chain?providers(c):[...new Set(providers(c))].slice(0,2)){
  try{
   const rows=await transport(url,[['eth_chainId',[]],['eth_getTransactionReceipt',[input.source_tx]]]);
    if(quantity(result(rows[0]))!==CONFIG[c].id)throw fail('Wrong source chain ID.',502);
    if(!rows[1]?.error&&Object.hasOwn(rows[1]||{},'result')){
     sourceProbes.push({chain:c,url,receipt_observed:rows[1].result!==null});
      if(rows[1].result===null)continue;
    }
   const receipt=result(rows[1]);if(fixed(receipt.transactionHash)!==input.source_tx||quantity(receipt.status)!==1||!Array.isArray(receipt.logs)||receipt.logs.length>4096)throw fail('Source receipt unavailable or reverted.',502);
    const packets=receipt.logs.map(decodeSent).filter(p=>p&&p.src_eid===CONFIG[c].eid&&(!input.destination_chain||p.dst_eid===CONFIG[input.destination_chain].eid)&&(!input.guid||p.guid===input.guid)&&(!input.nonce||p.nonce===input.nonce));
   if(packets.length!==1)throw fail('Source receipt has no unique packet for the requested pathway; supply a GUID.',422);
   const h=result((await transport(url,[['eth_getBlockByNumber',[receipt.blockNumber,false]]]))[0]);
   if(fixed(h.hash)!==fixed(receipt.blockHash))throw fail('Source header disagrees with receipt.',502);
    const destination=Object.keys(CONFIG).find(k=>CONFIG[k].eid===packets[0].dst_eid);
    if(!destination||destination===c)throw fail('Source packet destination is not a supported distinct EVM chain.');
    sourceTime=header(h,quantity(receipt.blockNumber)).t;packet=packets[0];sourceURL=url;
    input={...input,source_chain:c,destination_chain:destination};break sourceSearch;
  }catch(e){if(e.status===422)throw e;errors.push({url,error:String(e.message||e).slice(0,160)});}
  }}
  if(!packet)throw fail('Source packet unavailable; delivery remains unknown.',502);
  // Select a unique source packet before consulting a GUID locator. Sharing a
  // reference must never make a multi-packet question appear unambiguous.
  const packetKey=JSON.stringify({...input,guid:packet.guid,nonce:packet.nonce});
  const known=await cachedLocator(packetKey,{...input,guid:packet.guid,nonce:packet.nonce});
 if(known)return {...known,provenance:{...known.provenance,source_probes:sourceProbes,source_packet_reselected:true}};
 if(reference&&reference.input.source_tx===input.source_tx&&reference.input.source_chain===input.source_chain&&reference.input.destination_chain===input.destination_chain&&referenceMatchesPacket(reference,packet))return {input:reference.input,provenance:{...reference.provenance,source_probes:sourceProbes,source_packet_reselected:true}};
  // At most two destination services and 16 timestamp probes. Bound each
  // service's total search to 4000 blocks; smaller provider windows are batched
  // in groups of three (the observed free-plan batch cap) without increasing
  // the searched history.
 for(const url of providers(input.destination_chain).slice(0,2)){
  const probes=[],ranges=[];
  try{
   const rows=await transport(url,[['eth_chainId',[]],['eth_getBlockByNumber',['latest',false]]]);
   if(quantity(result(rows[0]))!==CONFIG[input.destination_chain].id)throw fail('Wrong destination chain ID.',502);
   const head=result(rows[1]),hi=header(head,quantity(head.number));let upper=hi,lower=null;
   if(sourceTime>hi.t)throw fail('Destination head precedes the source packet.',502);
   const anchor=Math.max(0,hi.n-65536),a=header(result((await transport(url,[['eth_getBlockByNumber',[selector(anchor),false]]]))[0]),anchor);
   const rate=(hi.t-a.t)/(hi.n-a.n);if(!(rate>0))throw fail('Non-increasing locator timestamps.',502);
   let guess=Math.max(0,Math.min(hi.n-1,Math.floor(hi.n-(hi.t-sourceTime)/rate)));
   for(let i=0;i<16;i++){
    const h=header(result((await transport(url,[['eth_getBlockByNumber',[selector(guess),false]]]))[0]),guess);probes.push(h);
    if(h.t<=sourceTime)lower=h;else upper=h;
    // We need a conservative earlier starting block, not an exact timestamp
    // boundary. Stop within 256 blocks to avoid needless public-RPC probes.
    if(lower&&upper.n-lower.n<=(url.includes('nodies.app')?1:256))break;
    if(lower){const dt=upper.t-lower.t;guess=Math.max(lower.n+1,Math.min(upper.n-1,dt>0?Math.floor(lower.n+(sourceTime-lower.t)*(upper.n-lower.n)/dt):Math.floor((lower.n+upper.n)/2)));}
     else {
      // Establish an earlier bracket instead of taking many tiny steps when
      // historical L2 block production differs from the recent average.
      const step=Math.max(1,Math.ceil((h.t-sourceTime)/rate))*2**Math.min(i,8);
      guess=Math.max(0,h.n-step);
     }
   }
   if(!lower||upper.n-lower.n>(url.includes('nodies.app')?1:256))throw fail('Timestamp locator exceeded its bounded probe budget.',502);
   let from=lower.n;
    const small=url.includes('arbitrum.drpc.org'),window=url.includes('nodies.app')?50:small?100:1000;
    const limit=url.includes('nodies.app')?4:Math.ceil(4000/window);
    for(let i=0;i<limit&&from<=hi.n;){
     const filters=[];
     for(let j=0;j<(small?3:1)&&i<limit&&from<=hi.n;j++,i++){
      const to=Math.min(hi.n,from+window-1);
      filters.push({address:ENDPOINT,topics:[EVENT],fromBlock:selector(from),toBlock:selector(to)});from=to+1;
     }
     const rows=await transport(url,filters.map(filter=>['eth_getLogs',[filter]]));
     const hashes=[];
     for(let j=0;j<filters.length;j++){
      const logs=result(rows[j]);ranges.push(filters[j]);
      if(!Array.isArray(logs)||logs.length>2048)throw fail('Destination log window is excessive.',502);
      for(const l of logs)if(!l.removed&&same(packet,decodeDelivered(l)||{}))hashes.push(fixed(l.transactionHash));
     }
     const unique=[...new Set(hashes)];
     if(unique.length>1)throw fail('Multiple delivery receipts match; provide the destination transaction.',502);
     if(unique.length===1)return {input:{...input,destination_tx:unique[0],guid:packet.guid},provenance:{source_url:sourceURL,destination_url:url,methods:['eth_chainId','eth_getTransactionReceipt','eth_getBlockByNumber','eth_getLogs'],source_timestamp:sourceTime,source_probes:sourceProbes,source_chain:input.source_chain,destination_chain:input.destination_chain,chain_discovery:'Origin located by receipt and chain ID; destination identified by the recomputed PacketSent pathway, not inferred from question wording.',probes,ranges,errors,scope:'Public RPC used only to locate a matching PacketDelivered receipt; the existing verifier separately checks both complete receipts, transaction inputs and canonical headers on two named RPC services. A bounded search miss never proves non-delivery.'}};
    }
    throw fail('No delivery receipt located within '+(limit*window)+' destination blocks; delivery remains unknown.',502);
  }catch(e){errors.push({url,error:String(e.message||e).slice(0,160)});}
 }
 throw fail('Bounded destination ledger discovery unavailable; delivery remains unknown. '+errors.map(e=>e.error).join('; ').slice(0,300),502);
}
const pending=new Map(),locators=new Map();
let drpcNext=0;
const LOCATOR_TTL=600000;
async function cachedLocator(key,input){
 let v=locators.get(key);
 if(!v){try{v=await (await globalThis.caches?.default?.match('https://telegraph-verify.margyn.workers.dev/__layerzero-locator-v1?input='+encodeURIComponent(key)))?.json();}catch{}}
 const age=Date.now()-Date.parse(v?.located_at);
  if(!v||!(age>=0&&age<LOCATOR_TTL)||v.input?.source_tx!==input.source_tx||!CONFIG[v.input?.source_chain]||!CONFIG[v.input?.destination_chain]||input.source_chain&&v.input.source_chain!==input.source_chain||input.destination_chain&&v.input.destination_chain!==input.destination_chain||input.guid&&v.input.guid!==input.guid||v.input.nonce!==input.nonce)return null;
 return {...v,provenance:{...v.provenance,locator_cache_age_seconds:age/1000,scope:v.provenance.scope+' Cached transaction references are discovery hints only; complete receipts and canonical headers are still checked by the verifier.'}};
}
async function storeLocator(key,located){
 const value={...located,located_at:new Date().toISOString()};
 if(locators.size>=128)locators.delete(locators.keys().next().value);locators.set(key,value);
 try{await globalThis.caches?.default?.put('https://telegraph-verify.margyn.workers.dev/__layerzero-locator-v1?input='+encodeURIComponent(key),new Response(JSON.stringify(value),{headers:{'content-type':'application/json','cache-control':'public, max-age=600'}}));}catch{}
}
export async function layerZeroDiscovery(input,transport,providers){
  // The existing Tenderly gateway returns the same historical delivery logs in
  // bounded 1000-block windows. Prefer it to dRPC's 100-block windows and paced
  // 2-method/second transport, which exceeded 30 seconds on a real cold request.
  // Keep dRPC as the second locator; both retain the original 4000-block bound,
  // provider cooldowns and independent two-service receipt verification.
  const suppliedProviders=providers;
  providers=c=>[...new Set([...(c==='arbitrum'?['https://arbitrum.gateway.tenderly.co','https://arbitrum.drpc.org']:[]),...suppliedProviders(c)])];
  const key=JSON.stringify(input),hit=await cachedReceiptAnswer('discovery',input);
  if(hit)return hit;
 if(pending.has(key))return pending.get(key);
  const task=(async()=>{
   // Preserve room under Workers' free-plan external subrequest limit, even
   // when provider failures cause fallback paths. No unbounded ledger scans.
   let requests=0;
    const boundedTransport=requestLedger(async(url,calls)=>{
     if(requests>=44)throw fail('Public ledger request budget exhausted; delivery remains unknown.',502);requests++;
     if(url==='https://arbitrum.drpc.org'){
      // Batch size and rate refusals were observed in real responses. Reserve
      // at most two method calls/second per isolate; original cooldown handling
      // still honors provider refusals and Retry-After across all modes.
      const at=Math.max(Date.now(),drpcNext);drpcNext=at+calls.length*500;
      if(at>Date.now())await new Promise(r=>setTimeout(r,at-Date.now()));
     }
     return transport(url,calls);
    });
   const cached=await cachedLocator(key,input);
   let reference=null,referenceError=null;
   if(!cached){try{reference=await scanReference(input);}catch(e){referenceError=e;}}
   if(!input.source_tx&&!reference)throw referenceError||fail('No source receipt reference available; delivery remains unknown.',502);
   const located=cached||(input.source_tx?await discoverMessage(input,boundedTransport,providers,reference):{input:reference.input,provenance:reference.provenance});
    // Discovery needs historical event windows, but receipt corroboration does
    // not. BlastAPI and dRPC returned the exact Arbitrum records in live audits;
    // keep the remaining services as fallbacks, without probing known archive
    // restrictions or rate refusals before the working pair on every request.
    const receiptProviders=c=>[...new Set([
      ...(c==='ethereum'?['https://rpc.mevblocker.io','https://eth-mainnet.public.blastapi.io','https://eth.drpc.org']:[]),
      ...(c==='arbitrum'?['https://arbitrum-one.public.blastapi.io','https://arbitrum.drpc.org']:[]),
      ...(c==='base'?['https://base-public.nodies.app','https://base-rpc.publicnode.com']:[]),
      ...providers(c)
    ])];
   const body=await layerZeroReceipts(located.input,boundedTransport,receiptProviders);
   if(reference&&body.verified&&!referenceMatchesPacket(reference,body.packet))throw fail('Scan reference and corroborated packet disagree.',502);
   if(!input.source_tx&&input.destination_tx&&!input.guid&&body.verified){
    const events=body.reads[1].logs.map(decodeDelivered).filter(e=>e&&e.src_eid===body.packet.src_eid&&(!input.nonce||e.nonce===input.nonce));
    if(events.length!==1)throw fail('Destination receipt has multiple possible messages; supply a GUID.',422);
   }
    located.provenance.rpc_batches=requests;
    const executed=body.application_execution_verified?true:null;
    const summary=(executed?'Executed on the destination: a successful matching EndpointV2.lzReceive transaction is corroborated. ':body.packet_delivered?'Packet delivery observed; application execution remains unproven. ':'Destination execution remains unknown. ')+body.summary;
    const answer={...body,bridge:'layerzero',kind:'transfer',executed,execution_ok:executed?1:null,
     verdict:executed?'executed':'execution_unproven',summary,answer:summary,readings:summary,message_discovery:located.provenance};
    if(body.verified){
     if(!cached)await storeLocator(key,located);
     // Publish only after full two-service verification; this is a reference
     // hint, not a cached verdict. Every use repeats packet selection and the
     // complete receipt/input/canonical-header checks.
     const packetInput={...located.input,destination_tx:null,guid:body.packet.guid,nonce:body.packet.nonce};
     await storeLocator(JSON.stringify(packetInput),{...located,input:{...located.input,nonce:body.packet.nonce}});
     const completed=await storeReceiptAnswer('discovery',input,answer);
     // A fully specified packet key is safe to share: GUID/pathway/nonce are
     // constraints, and generic discovery independently selects its packet.
     await storeReceiptAnswer('discovery',packetInput,completed);
     return completed;
    }return answer;
 })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
}
