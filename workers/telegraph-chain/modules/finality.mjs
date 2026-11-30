// RPC observation checks, not a cryptographic finality proof. See the captured
// Execution API specification and EIP-658 in out/raw/.
export const PROOF_VERSION = 2;
const HASH = /^0x[0-9a-f]{64}$/i;
export function quantity(value) {
  if (typeof value !== 'string' || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(value)) {
    throw new Error('RPC quantity must be a canonical nonnegative hex string');
  }
  const n=Number(BigInt(value));
  if (!Number.isSafeInteger(n)) throw new Error('RPC quantity exceeds safe integer range');
  return n;
}
export function parseCanonical(data, expected) {
  if (!Array.isArray(data)) throw new Error(data?.error?.message || 'Canonical block RPC did not return a batch');
  const ids=new Map(data.map(x=>[x.id,x]));
  if (ids.size!==data.length) throw new Error('Canonical block RPC returned duplicate ids');
  const entry=ids.get(1);
  if (entry?.error || !entry?.result) throw new Error(entry?.error?.message || 'Canonical block unavailable');
  const block=entry.result;
  if (!HASH.test(block.hash) || quantity(block.number)!==expected.block_number || !Array.isArray(block.transactions)) {
    throw new Error('Canonical block identity or transaction list missing');
  }
  if (block.hash.toLowerCase()!==expected.block_hash.toLowerCase()) {
    const e=new Error('Canonical block hash disagrees with transaction inclusion');
    e.code='source_disagreement'; throw e;
  }
  const matches=block.transactions.flatMap((h,i)=>typeof h==='string' && h.toLowerCase()===expected.tx_hash ? [i] : []);
  if (matches.length!==1 || (expected.transaction_index!=null && matches[0]!==expected.transaction_index)) {
    const e=new Error('Canonical block transaction membership/index disagrees');
    e.code='source_disagreement'; throw e;
  }
  const headEntry=ids.get(2), finalEntry=ids.get(3);
  const head=headEntry && !headEntry.error && headEntry.result!=null ? quantity(headEntry.result) : null;
  if (head!=null && head<expected.block_number) throw new Error('RPC head is behind canonical inclusion');
  let finalized=null, finalized_number=null, finalized_hash=null;
  if (finalEntry && !finalEntry.error && finalEntry.result!=null) {
    finalized_number=quantity(finalEntry.result.number);
    finalized_hash=finalEntry.result.hash;
    if (!HASH.test(finalized_hash) || (head!=null && finalized_number>head)) {
      throw new Error('Finalized checkpoint identity/head is invalid');
    }
    if (finalized_number===expected.block_number && finalized_hash.toLowerCase()!==block.hash.toLowerCase()) {
      const e=new Error('Finalized checkpoint disagrees with canonical block');
      e.code='source_disagreement'; throw e;
    }
    finalized=finalized_number>=expected.block_number;
  }
  return {canonical:true,block_number:expected.block_number,block_hash:block.hash.toLowerCase(),
    transaction_index:matches[0],timestamp:new Date(quantity(block.timestamp)*1000).toISOString(),
    head,finalized,finalized_number,finalized_hash,
    ...(finalEntry?.error ? {finality_error:finalEntry.error.message} : {})};
}
export function isFinalizedObservation(body) {
  const p=body?.provenance?.finality;
  return body?.canonical===true && body.finalized===true && p?.version===PROOF_VERSION &&
    p.tx_hash===body.tx_hash && p.chain===body.chain && p.block_hash===body.block_hash &&
    p.block_number===body.block_number && p.transaction_index===body.transaction_index &&
    Number.isSafeInteger(body.block_number) && body.block_number>=0 &&
    Number.isSafeInteger(body.finalized_at_source_read) && body.block_number<=body.finalized_at_source_read &&
    Array.isArray(p.sources) && p.sources.length>0 && p.sources.every(s=>s.ok===true &&
      s.canonical===true && s.finalized===true && s.block_hash===body.block_hash &&
      s.block_number===body.block_number && s.transaction_index===body.transaction_index &&
      Number.isSafeInteger(s.finalized_number) && s.finalized_number>=body.finalized_at_source_read);
}
