// Render only already observed facts in the requested units. No upstream calls,
// new evidence claims or estimates. Full original output remains available.
import { isFinalizedObservation } from './finality.mjs';
const UINT=/^\d+$/;
const integer=v=>Number.isSafeInteger(v) && v>=0;
const timestamp=v=>typeof v==='string' && Number.isFinite(Date.parse(v));
function units(raw,decimals) {
  if (typeof raw!=='string' || !UINT.test(raw)) return null;
  const n=BigInt(raw),scale=10n**BigInt(decimals);
  const tail=(n%scale).toString().padStart(decimals,'0').replace(/0+$/,'');
  return (n/scale).toString()+(tail ? '.'+tail : '');
}
export async function signalRequest(request) {
  if (request.method!=='POST') return request;
  // The presentation parser already validates the body and query conflicts.
  // Apply that same accepted context to response shaping and token enrichment.
  const body=await request.clone().json(),params=body.params ?? body,url=new URL(request.url);
  for (const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
  return new Request(url,{method:'GET',headers:request.headers});
}
export function requestedDetails(body,request) {
  if (body.found!==true) return null;
  const p=new URL(request.url).searchParams;
  const question=['query','question','q','prompt'].map(k=>p.get(k) || '').join(' ');
  const parts=[];
  const wei=/\bwei\b/i.test(question),gasPrice=/\bgas\s+price\b|\beffective\s+(?:gas\s+)?price\b/i.test(question);
  if (wei && /\b(?:values?|amounts?|native|ether)\b/i.test(question) && !gasPrice) {
    const requested=units(body.requested_value_wei,0),executed=units(body.transferred_value_wei,0);
    parts.push(requested===null ? 'Requested native value in wei is unavailable.' : `Requested native value: ${requested} wei.`);
    if (/\b(?:executed|transferred|transfer|sent|received)\b/i.test(question))
      parts.push(executed===null ? 'Executed top-level native value in wei is unverified.' : `Executed top-level native value: ${executed} wei, excluding fees and internal transfers.`);
  }
  if (gasPrice) {
    const unit=wei ? 'wei' : 'gwei',price=units(body.effective_gas_price_wei,wei ? 0 : 9);
    parts.push(price===null ? `Effective gas price in ${unit} is unavailable.` : `Receipt effective gas price: ${price} ${unit}.`);
  }
  if (wei && /\b(?:fees?|cost)\b/i.test(question) && !gasPrice) {
    const fee=units(body.fee_wei,0),known=units(body.known_fee_components_wei,0);
    parts.push(body.fee_complete===true && fee!==null ? `Receipt-accounted total fee: ${fee} wei.` : known!==null ? `Known receipt-accounted fee components: ${known} wei; total fee unavailable.` : 'Total transaction fee in wei is unavailable.');
  }
  if (/\bconfirmations?\b/i.test(question)) {
    // Fresh reads attribute the head to finality.sources; cached refreshes use
    // confirmations.sources. An unavailable refresh must not reuse an old head.
    const provenance=body.provenance;
    const readings=provenance?.confirmations ? provenance.confirmations.sources : provenance?.finality?.sources;
    const sources=readings?.filter(s=>s.ok===true && integer(s.head) && timestamp(s.checked_at)) || [];
    const selected=sources.length ? sources.reduce((a,b)=>a.head<=b.head ? a : b) : null;
    const count=selected && integer(body.block_number) ? selected.head-body.block_number+1 : null;
    parts.push(integer(count) && count===body.confirmations && body.confirmations_as_of===selected.checked_at
      ? `${count} confirmations as of ${selected.checked_at}, counting the inclusion block; observed head ${selected.head}, inclusion block ${body.block_number}.`
      : 'Confirmation count is unavailable from a validated timestamped head; it is not estimated.');
  }
  if (/\b(?:finalized|finalised|finality|finalization|finalisation|checkpoint)\b/i.test(question)) {
    const proof=body.provenance?.finality;
    const checkpoint=isFinalizedObservation(body) ? proof.sources.find(s=>s.finalized_number===body.finalized_at_source_read && timestamp(s.checked_at)) : null;
    parts.push(checkpoint ? `Finalized at the recorded source observation ${checkpoint.checked_at}: inclusion block ${body.block_number}; finalized checkpoint block ${body.finalized_at_source_read}. This is the recorded checkpoint, not a claim about the latest checkpoint.`
      : 'Finalized inclusion is not established by the available source observations.');
  }
  if (/\bnonce\b/i.test(question))
    parts.push(integer(body.nonce) ? `Transaction nonce: ${body.nonce}, from the selected RPC record at ${body.as_of}.` : 'Transaction nonce is unavailable from the selected source record.');
  return parts.length ? parts.join(' ') : null;
}
