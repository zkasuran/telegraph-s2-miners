// Official public Scan API supplies references only. Its status/verification
// labels never supply a verdict: the existing two-service ledger reader does.
import { keccakHex } from './account-proof-verifier.js';
const CONFIG={ethereum:{eid:30101},base:{eid:30184},arbitrum:{eid:30110},optimism:{eid:30111}};
const memory=new Map(),pending=new Map(),TTL=600000,MAX_BYTES=262144;
let cooldown=0;
function fail(message,status=502){return Object.assign(new Error(message),{status});}
function fixed(v,n){if(typeof v!=='string'||!new RegExp('^0x[0-9a-f]{'+n*2+'}$','i').test(v))throw fail('Invalid Scan reference field.');return v.toLowerCase();}
function integer(v,bits){if(typeof v==='number'&&!Number.isSafeInteger(v)||!/^\d+$/.test(String(v)))throw fail('Invalid Scan reference integer.');const n=BigInt(v);if(n>=1n<<BigInt(bits))throw fail('Oversized Scan reference integer.');return n;}
function matches(v,input){return ['source_tx','destination_tx','source_chain','destination_chain','guid','nonce'].every(k=>!input[k]||input[k]===v.input[k]);}
export function selectScanReference(body,input,url){
  if(!Array.isArray(body?.data)||body.data.length>128)throw fail('Invalid or excessive Scan reference list.');
  const candidates=[];
  for(const row of body.data){
    const p=row.pathway,source=Object.keys(CONFIG).find(c=>CONFIG[c].eid===p?.srcEid),destination=Object.keys(CONFIG).find(c=>CONFIG[c].eid===p?.dstEid);
    if(!source||!destination||source===destination)continue;
    const src=fixed(row.source?.tx?.txHash,32),guid=fixed(row.guid,32),nonce=integer(p.nonce,64).toString();
    const sender='0x'+fixed(p.sender?.address,20).slice(2).padStart(64,'0'),receiver='0x'+fixed(p.receiver?.address,20).slice(2).padStart(64,'0');
    const packed=BigInt(nonce).toString(16).padStart(16,'0')+p.srcEid.toString(16).padStart(8,'0')+sender.slice(2)+p.dstEid.toString(16).padStart(8,'0')+receiver.slice(2);
    if(keccakHex(Uint8Array.from(packed.match(/../g),v=>parseInt(v,16)))!==guid)throw fail('Scan GUID disagrees with its nonce/pathway.');
    const dst=row.destination?.tx?.txHash?fixed(row.destination.tx.txHash,32):null;
    const value={input:{mode:'layerzero_receipts',source_tx:src,destination_tx:dst,source_chain:source,destination_chain:destination,guid,nonce},packet:{guid,nonce,src_eid:p.srcEid,dst_eid:p.dstEid,sender,receiver},provenance:{url,method:'GET',located_at:new Date().toISOString(),scope:'Official Scan API used only to locate receipt references. API status, finality and execution labels are not used; both full receipts, inputs and canonical headers must agree on two named public RPC services per chain.'}};
    if(matches(value,input))candidates.push(value);
  }
  // Do not hide unresolved messages by filtering them out before uniqueness.
  if(candidates.length!==1)throw fail('Scan has no unique message for these references; supply a GUID or complete receipt pair.',422);
  if(!candidates[0].input.destination_tx)throw fail('No destination receipt reference is available; delivery remains unknown.');
  return candidates[0];
}
export function referenceMatchesPacket(reference,packet){return ['guid','nonce','src_eid','dst_eid','sender','receiver'].every(k=>reference.packet[k]===packet?.[k]);}
export async function scanReference(input){
  const key=JSON.stringify(input),cached=memory.get(key),now=Date.now();
  if(cached&&now-cached.at>=0&&now-cached.at<TTL)return structuredClone(cached.value);
  if(now<cooldown)throw fail('Scan requested a cooldown; delivery remains unknown.');
  if(pending.has(key))return pending.get(key);
  const task=(async()=>{
    const id=input.guid||input.source_tx||input.destination_tx;if(!id)throw fail('No message reference supplied.',422);fixed(id,32);
    const url='https://scan.layerzero-api.com/v1/messages/'+(input.guid?'guid/':'tx/')+id;
    const r=await fetch(url,{headers:{'User-Agent':'VerifyWire-CrossChain/32 (Telegraph S2; read-only reference lookup)','Accept':'application/json'},signal:AbortSignal.timeout(3500),redirect:'manual'});
    if(r.status===429){const h=r.headers.get('retry-after'),n=Number(h),date=Date.parse(h||'');cooldown=Math.max(Date.now()+30000,h!==null&&Number.isFinite(n)?Date.now()+n*1000:Number.isFinite(date)?date:0);}
    if(!r.ok)throw fail('Scan reference lookup HTTP '+r.status);
    const reader=r.body.getReader(),chunks=[];let size=0;
    for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>MAX_BYTES){await reader.cancel();throw fail('Scan reference response exceeds the size limit.');}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    const value=selectScanReference(JSON.parse(new TextDecoder().decode(bytes)),input,url);
    if(memory.size>=128)memory.delete(memory.keys().next().value);memory.set(key,{at:Date.now(),value});return structuredClone(value);
  })();pending.set(key,task);try{return await task;}finally{pending.delete(key);}
}
