// Block aggregates are header facts, not account balances or account nonces.
// Two named sources freshly witness the same explicit execution block.
import {canonicalAccountChain, createMultichainVerifier} from './multichain-account.js';

const fail = message => Object.assign(new Error(message), {status: 400});
const quantity = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const hash = /^0x[0-9a-f]{64}$/i;
const selectors = new Map([
  ['block_gas', 'gas_used'], ['block_gas_used', 'gas_used'], ['gas_used', 'gas_used'],
  ['block_gas_limit', 'gas_limit'], ['gas_limit', 'gas_limit'],
  ['block_tx_count', 'transaction_count'], ['block_transaction_count', 'transaction_count'],
  ['block_base_fee', 'base_fee_gwei'], ['base_fee', 'base_fee_gwei'], ['base_fee_gwei', 'base_fee_gwei'],
]);
const subjectKeys = ['address', 'account', 'holder', 'token', 'hash', 'tx', 'tx_hash', 'to', 'contract', 'data', 'slot', 'storage'];
const texts = (q, blob) => [...new Set([blob, ...['question', 'query', 'q'].flatMap(k => q.getAll(k))])].map(String);
export function blockMetricRequest(q, blob) {
  if (subjectKeys.some(k => q.has(k))) return false;
  if (q.getAll('metric').some(m => selectors.has(m.trim().toLowerCase()))) return true;
  return texts(q, blob).some(t => /\bblock(?:[-\s]+(?:number|height))?\b/i.test(t) &&
    (/\bgas\b|\bbase[-\s]+fee\b/i.test(t) || /\btransactions?\b/i.test(t))) &&
    !texts(q, blob).some(t => /\b0x[a-z0-9_]{40,}\b|\b(?:account|wallet|receipt|transfer|token)\b/i.test(t));
}
export function blockMetricInputs(q, blob, textAnchors) {
  const all = texts(q, blob);
  if (subjectKeys.some(k => q.has(k)) || all.some(t => /\b0x[a-z0-9_]{40,}\b|\b(?:account|wallet|receipt|transfer|token)\b/i.test(t)))
    throw fail('A block aggregate cannot substitute for an account, transaction or token metric.');
  const metrics=[];
  for (const raw of q.getAll('metric')) {
    const key=raw.trim().toLowerCase();
    if (selectors.has(key)) metrics.push(selectors.get(key));
    else if (/^[a-z_]+$/i.test(key)) throw fail('Unsupported block aggregate metric.');
  }
  for (const t of all) {
    if (/\bgas[-\s]+limit\b/i.test(t)) metrics.push('gas_limit');
    if (/\bbase[-\s]+fee\b/i.test(t)) metrics.push('base_fee_gwei');
    if (/\btransactions?\b/i.test(t)) metrics.push('transaction_count');
    if (/\bgas\b/i.test(t) && !/\bgas[-\s]+limit\b|\bbase[-\s]+fee\b/i.test(t)) metrics.push('gas_used');
  }
  if (new Set(metrics).size !== 1) throw fail('Request one unambiguous block aggregate metric.');
  const anchors=['block','height','block_number'].flatMap(k => q.getAll(k));
  for (const t of all) anchors.push(...textAnchors(t, anchors.some(v => v.trim().toLowerCase() !== 'latest')));
  if (!anchors.length) throw fail('A block aggregate requires an explicit block height or latest.');
  const tags=anchors.map(raw => {
    let v=raw.trim();
    if (v.toLowerCase()==='latest') return 'latest';
    if (v.includes(',')) {
      if (!/^\d{1,3}(,\d{3})+$/.test(v)) throw fail('Invalid comma-grouped block height.');
      v=v.replace(/,/g,'');
    }
    if (!/^(\d+|0x[0-9a-f]+)$/i.test(v) || BigInt(v)>1000000000000n) throw fail('Invalid block height.');
    return '0x'+BigInt(v).toString(16);
  });
  if (new Set(tags).size!==1) throw fail('Block selectors disagree; no other block is substituted.');
  return {chain:canonicalAccountChain(q,blob), tag:tags[0], metric:metrics[0]};
}
const units = n => {
  const f=(n%1000000000n).toString().padStart(9,'0').replace(/0+$/,'');
  return (n/1000000000n).toString()+(f?'.'+f:'');
};
export function createBlockMetricVerifier(options={}) {
  const read=createMultichainVerifier({...options, blockOnly:true});
  return async input => {
    const {chain,config,anchor,check,observations}=await read(input);
    for (const h of [anchor,check]) {
      if (!quantity.test(h.gasUsed || '') || !quantity.test(h.gasLimit || '') ||
          BigInt(h.gasUsed)>BigInt(h.gasLimit) || BigInt(h.gasLimit)>BigInt(Number.MAX_SAFE_INTEGER) ||
          !Array.isArray(h.transactions) || h.transactions.some(t => typeof t !== 'string' || !hash.test(t)) ||
          new Set(h.transactions.map(t => t.toLowerCase())).size !== h.transactions.length ||
          h.baseFeePerGas != null && !quantity.test(h.baseFeePerGas)) throw new Error('Malformed block aggregate fields.');
    }
    if (BigInt(anchor.gasUsed)!==BigInt(check.gasUsed) || BigInt(anchor.gasLimit)!==BigInt(check.gasLimit) ||
        (anchor.baseFeePerGas == null)!==(check.baseFeePerGas == null) ||
        anchor.baseFeePerGas != null && BigInt(anchor.baseFeePerGas)!==BigInt(check.baseFeePerGas) ||
        anchor.transactions.length!==check.transactions.length ||
        anchor.transactions.some((t,i) => t.toLowerCase()!==check.transactions[i].toLowerCase()))
      throw new Error('RPC services disagree on block gas, base fee or ordered transactions.');
    if (input.metric==='base_fee_gwei' && anchor.baseFeePerGas == null) throw new Error('This block has no baseFeePerGas field; no zero is substituted.');
    const gas=Number(BigInt(anchor.gasUsed)), limit=Number(BigInt(anchor.gasLimit)), count=anchor.transactions.length;
    const baseWei=anchor.baseFeePerGas == null ? null : BigInt(anchor.baseFeePerGas);
    const baseGwei=baseWei == null ? null : units(baseWei);
    const value=input.metric==='gas_used' ? gas : input.metric==='gas_limit' ? limit : input.metric==='transaction_count' ? count : baseGwei;
    const unit=input.metric==='base_fee_gwei' ? 'Gwei per gas' : input.metric==='transaction_count' ? 'transactions in block' : 'gas';
    const height=BigInt(anchor.number).toString();
    const fact=input.metric==='gas_used' ? `used ${gas} gas` : input.metric==='gas_limit' ? `had a gas limit of ${limit}` :
      input.metric==='transaction_count' ? `contained ${count} transactions` : `had a base fee of ${baseGwei} Gwei per gas`;
    const now=options.clock || Date.now;
    return {intent:'ONCHAIN_METRIC_VERIFY_GENERAL',chain,chain_id:config.id,metric:input.metric,
      block:height,block_number:Number(height),block_hash:anchor.hash,state_root:anchor.stateRoot,
      block_timestamp:new Date(Number(BigInt(anchor.timestamp))*1000).toISOString(),block_anchor:input.tag==='latest'?'latest resolved to explicit height':'stated',
      value,unit,gas_used:gas,gas_limit:limit,block_tx_count:count,
      base_fee_wei:baseWei?.toString() ?? null,base_fee_gwei:baseGwei,
      summary:`${config.label} block ${height} ${fact}. Two named RPC services agree on its hash, state root, timestamp, gas fields and ordered transaction hashes.`,
      verified:true,confidence:0.98,proof_verified:false,verification_mode:'two-rpc-same-execution-block',
      verification_scope:'Execution-block fields witnessed by two named public RPC services; no independent consensus or finality proof is claimed.',
      source:'Fresh eth_getBlockByNumber on two named public RPC services',
      source_independence:'Separate named public services; backend operator independence is not attested.',
      sources:config.providers.map((url,i)=>({url,method:'eth_getBlockByNumber',params:[i?anchor.number:input.tag,false],observed_at:observations[i]})),
      as_of:new Date(now()).toISOString(),anchor_reused:false};
  };
}
export const verifyBlockMetric=createBlockMetricVerifier();
