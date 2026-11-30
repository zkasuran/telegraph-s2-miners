// Ethereum receipt metrics are transaction facts, not balances or gas estimates.
// Reuse the deployed bounded, paced two-service transport; no answer persistence.
import {canonicalAccountChain, createMultichainVerifier} from './multichain-account.js';
const fail = message => Object.assign(new Error(message), {status:400});
const hash = /^0x[0-9a-f]{64}$/i;
const address = /^0x[0-9a-f]{40}$/i;
const quantity = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const bytes = /^0x(?:[0-9a-f]{2})*$/i;
const TRANSFER = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const hashKeys = ['hash','tx','tx_hash','transaction_hash'];
const textKeys = ['question','query','q','prompt'];
const texts = (q,blob) => [...new Set([String(blob || ''), ...textKeys.flatMap(k=>q.getAll(k))])].filter(Boolean);
const metrics = new Map([
  ['gas_used','gas_used'], ['receipt_status','receipt_status'],
  ['effective_gas_price_wei','effective_gas_price_wei'], ['gas_price_wei','effective_gas_price_wei'],
  ['effective_gas_price_gwei','effective_gas_price_gwei'], ['gas_price_gwei','effective_gas_price_gwei'],
  ['gas_fee_wei','gas_fee_wei'], ['execution_gas_fee_wei','gas_fee_wei'],
  ['first_transfer_amount_raw','first_transfer_amount_raw']
]);
export function receiptMetricRequest(q,blob,chain) {
  return chain==='ethereum' && (hashKeys.some(k=>q.has(k)) ||
    texts(q,blob).some(t=>/\b(?:tx|transaction|receipt)\b[\s\S]*\b0x[a-z0-9_]{40,}\b/i.test(t) ||
      /^\s*0x[0-9a-f]{64}\s*$/i.test(t)));
}
export function receiptMetricInputs(q,blob,textAnchors) {
  const all=texts(q,blob), prose=all.join(' ');
  if (canonicalAccountChain(q,prose)!=='ethereum') throw fail('The verified receipt metric reader requires Ethereum mainnet.');
  for (const key of ['chain_id','chainId']) for (const value of q.getAll(key))
    if (!/^(?:1|0x1)$/i.test(value.trim())) throw fail('Chain ID and Ethereum receipt selectors disagree.');
  if (['token','holder','account','address','contract','to','data','slot','storage'].some(k=>q.has(k)) ||
      /\b(?:native|token)\s+balance\b|\bstorage\s+slot\b|\bcalldata\b/i.test(prose))
    throw fail('A transaction receipt cannot substitute for account or contract state.');
  if (/\b(?:not|never|instead|except|exclude)\b|\b(?:don\x27t|do\s+not)\b/i.test(prose))
    throw fail('Request one positive transaction metric without conflicting exclusions.');
  if (/\b\d{4}-\d{2}-\d{2}\b|\b(?:yesterday|last\s+year)\b/i.test(prose))
    throw fail('Calendar-date transaction constraints require an explicit block-based request.');
  for (const key of textKeys) if (new Set(q.getAll(key).map(v=>v.trim())).size>1)
    throw fail('Repeated question selectors disagree.');
  const supplied=hashKeys.flatMap(k=>q.getAll(k)).map(v=>v.trim());
  const literals=all.flatMap(t=>t.match(/\b0x[a-z0-9_]{40,}\b/gi) || []);
  const hashes=[...supplied,...literals];
  if (!hashes.length || hashes.some(v=>!hash.test(v)) || new Set(hashes.map(v=>v.toLowerCase())).size!==1)
    throw fail('Supply one complete, consistent 32-byte Ethereum transaction hash.');
  const selected=[];
  for (const v of q.getAll('metric')) {
    const value=metrics.get(v.trim().toLowerCase());
    if (!value) throw fail('Unsupported transaction receipt metric.');
    selected.push(value);
  }
  if (new Set(selected).size>1) throw fail('Repeated receipt metric selectors disagree.');
  for (const t of all) {
    if (metrics.has(t.trim().toLowerCase())) continue;
    const price=/\b(?:effective\s+)?gas[-\s]+price\b/i.test(t);
    const fee=/\b(?:execution\s+)?gas[-\s]+fee\b/i.test(t);
    if (price) {
      const gwei=/\bgwei\b/i.test(t), wei=/\bwei\b/i.test(t);
      if (gwei && wei) throw fail('Gas-price units disagree; request wei or Gwei per gas.');
      selected.push(gwei?'effective_gas_price_gwei':'effective_gas_price_wei');
    }
    if (fee) {
      if (/\b(?:gwei|eth|ether)\b/i.test(t)) throw fail('This execution gas-fee metric is in exact wei; no different unit is inferred.');
      selected.push('gas_fee_wei');
    }
    if (/\b(?:receipt\s+status|transaction\s+status|succeed(?:ed)?|revert(?:ed)?)\b/i.test(t)) selected.push('receipt_status');
    if (/\bfirst\s+transfer\s+(?:log|event)\b/i.test(t)) selected.push('first_transfer_amount_raw');
    if (/\bgas[-\s]+used\b|\b(?:use|used|consume|consumed)\s+(?:in\s+)?gas\b|\bhow\s+much\s+gas\b/i.test(t)) selected.push('gas_used');
    if (/\b(?:total\s+fee|blob|l1\s+fee|confirmations?|nonce|balance|gas\s+limit|estimate)\b/i.test(t))
      throw fail('That metric is outside this receipt reader; execution gas fee is not total fee.');
  }
  const requested=[...new Set(selected)];
  // The original miner contract advertises gas used with the first Transfer-log
  // amount. Both are read from this one corroborated receipt, with no extra RPC.
  // This narrow compound read is not permission to mix arbitrary metrics.
  const includeFirstTransfer=requested.length===2 && requested.includes('gas_used') && requested.includes('first_transfer_amount_raw');
  if (requested.length>1 && !includeFirstTransfer) throw fail('Request one receipt metric, or gas used with the first Transfer-log raw amount.');
  const anchors=['block','height','block_number'].flatMap(k=>q.getAll(k));
  for (const t of all) anchors.push(...textAnchors(t,anchors.some(v=>v.trim().toLowerCase()!=='latest')));
  const tags=anchors.map(raw=>{
    let v=raw.trim();
    if (v.toLowerCase()==='latest') return 'latest';
    if (v.includes(',')) {
      if (!/^\d{1,3}(,\d{3})+$/.test(v)) throw fail('Invalid comma-grouped block height.');
      v=v.replace(/,/g,'');
    }
    if (!/^(?:\d+|0x[0-9a-f]+)$/i.test(v) || BigInt(v)>1000000000000n) throw fail('Invalid requested receipt block height.');
    return '0x'+BigInt(v).toString(16);
  });
  if (new Set(tags).size>1) throw fail('Block selectors disagree; no other receipt block is substituted.');
  return {chain:'ethereum',hash:hashes[0].toLowerCase(),tag:tags[0] || 'latest',metric:includeFirstTransfer?'gas_used':requested[0] || 'gas_used',includeFirstTransfer};
}
const number = v => {
  if (!quantity.test(v || '') || BigInt(v)>BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Malformed or inexact receipt integer.');
  return Number(BigInt(v));
};
const same = (a,b) => typeof a==='string' && typeof b==='string' && a.toLowerCase()===b.toLowerCase();
function header(h) {
  if (!h || !hash.test(h.hash || '') || !hash.test(h.stateRoot || '') || !hash.test(h.receiptsRoot || '') ||
      !quantity.test(h.number || '') || !quantity.test(h.timestamp || '') || !quantity.test(h.gasUsed || '') ||
      !Array.isArray(h.transactions) || h.transactions.some(t=>!hash.test(t))) throw new Error('Malformed receipt block header.');
  if (new Set(h.transactions.map(t=>t.toLowerCase())).size!==h.transactions.length) throw new Error('Duplicate block transaction hash.');
}
function validated(r,t,h,input) {
  header(h);
  if (!r || !t || !same(r.transactionHash,input.hash) || !same(t.hash,input.hash) ||
      !same(r.blockHash,h.hash) || !same(t.blockHash,h.hash) ||
      !same(r.blockNumber,h.number) || !same(t.blockNumber,h.number) ||
      !address.test(t.from || '') || t.to!==null && !address.test(t.to || '') ||
      !same(r.from,t.from) || (t.to===null ? r.to!==null : !same(r.to,t.to))) throw new Error('Mismatched transaction/receipt inclusion.');
  const index=number(r.transactionIndex), gas=number(r.gasUsed), status=number(r.status);
  if (index!==number(t.transactionIndex) || !same(h.transactions[index],input.hash) ||
      status>1 || gas>number(h.gasUsed) || gas>number(t.gas) || !quantity.test(r.effectiveGasPrice || '') ||
      !Array.isArray(r.logs)) throw new Error('Malformed transaction gas, status, position or logs.');
  let previous=-1;
  for (const l of r.logs) {
    const i=number(l.logIndex);
    if (l.removed!==false || !address.test(l.address || '') || !Array.isArray(l.topics) || l.topics.some(t=>!hash.test(t)) ||
        !bytes.test(l.data || '') || !same(l.blockHash,h.hash) || !same(l.blockNumber,h.number) ||
        !same(l.transactionHash,input.hash) || number(l.transactionIndex)!==index || i<=previous)
      throw new Error('Malformed, orphaned or unordered receipt logs.');
    previous=i;
  }
  return {gas,status,index,price:BigInt(r.effectiveGasPrice)};
}
function identity(r,t,h) {
  return JSON.stringify({hash:t.hash.toLowerCase(),from:t.from.toLowerCase(),to:t.to?.toLowerCase() ?? null,
    blockHash:h.hash.toLowerCase(),stateRoot:h.stateRoot.toLowerCase(),receiptsRoot:h.receiptsRoot.toLowerCase(),
    height:BigInt(h.number).toString(),time:BigInt(h.timestamp).toString(),gas:BigInt(r.gasUsed).toString(),
    gasPrice:BigInt(r.effectiveGasPrice).toString(),status:BigInt(r.status).toString(),index:BigInt(r.transactionIndex).toString(),
    transactions:h.transactions.map(t=>t.toLowerCase()),
    logs:r.logs.map(l=>({address:l.address.toLowerCase(),topics:l.topics.map(t=>t.toLowerCase()),data:l.data.toLowerCase(),index:BigInt(l.logIndex).toString()}))});
}
const gwei = n => {
  const f=(n%1000000000n).toString().padStart(9,'0').replace(/0+$/,'');
  return (n/1000000000n).toString()+(f?'.'+f:'');
};
export function createReceiptMetricVerifier(options={}) {
  const read=createMultichainVerifier({...options,blockOnly:true});
  return async input=>{
    const {config,anchor,check,observations,readPinned}=await read(input);
    const calls=[['eth_getTransactionReceipt',[input.hash]],['eth_getTransactionByHash',[input.hash]]];
    const states=await readPinned(calls);
    const receipts=states.map(s=>s.result[0]), txs=states.map(s=>s.result[1]);
    if (!receipts[0] || !quantity.test(receipts[0].blockNumber || '')) throw new Error('A mined receipt is unavailable; no zero gas or status is asserted.');
    const height=number(receipts[0].blockNumber);
    if (input.tag!=='latest' && height!==Number(BigInt(input.tag))) throw fail('The transaction was not included in the requested block; no other-block metric is substituted.');
    if (height>number(anchor.number)) throw new Error('Receipt is above the observed head.');
    const headers=height===number(anchor.number) ? [{result:[anchor],observed_at:observations[0]},{result:[check],observed_at:observations[1]}]
      : await readPinned([['eth_getBlockByNumber',[receipts[0].blockNumber,false]]]);
    const h=headers.map(s=>s.result[0]);
    const facts=receipts.map((r,i)=>validated(r,txs[i],h[i],input));
    if (identity(receipts[0],txs[0],h[0])!==identity(receipts[1],txs[1],h[1])) throw new Error('Public services disagree on the canonical transaction, receipt or ordered logs.');
    const {gas,status,index,price}=facts[0], fee=BigInt(gas)*price;
    const first=receipts[0].logs.find(l=>same(l.topics[0],TRANSFER) && l.topics.length===3 && hash.test(l.data) &&
      l.topics.slice(1).every(t=>/^0x0{24}[0-9a-f]{40}$/i.test(t)));
    const firstAny=receipts[0].logs.find(l=>same(l.topics[0],TRANSFER));
    if ((input.includeFirstTransfer || input.metric==='first_transfer_amount_raw') && (!first || first!==firstAny))
      throw new Error('The first Transfer log is not a complete fungible-shaped event; no different-log raw amount is substituted.');
    const values={gas_used:gas,effective_gas_price_wei:price.toString(),effective_gas_price_gwei:gwei(price),gas_fee_wei:fee.toString(),receipt_status:status,first_transfer_amount_raw:first?BigInt(first.data).toString():null};
    const units={gas_used:'gas',effective_gas_price_wei:'wei per gas',effective_gas_price_gwei:'Gwei per gas',gas_fee_wei:'wei',receipt_status:'receipt status (0=reverted, 1=succeeded)',first_transfer_amount_raw:'raw event base units'};
    const at=new Date((options.clock || Date.now)()).toISOString(), block=String(height),value=values[input.metric];
    const fact=input.metric==='receipt_status'?`had receipt status ${status} (${status?'succeeded':'reverted'})`:
      input.metric==='gas_used'?`used ${value} gas`:
      input.metric==='gas_fee_wei'?`incurred an execution gas fee of ${value} wei (gas used multiplied by effective gas price)`:
      input.metric==='first_transfer_amount_raw'?`emitted a first fungible-shaped Transfer log with raw amount ${value} at ${first.address}`:
      `paid an effective gas price of ${value} ${units[input.metric]}`;
    const transferClause=input.metric==='gas_used' ? (first
      ? ` Its first fungible-shaped Transfer log carried a raw amount of ${BigInt(first.data)} base units from contract ${first.address}.`
      : ' No complete fungible-shaped Transfer log was observed in that receipt.') : '';
    const summary=`At Ethereum mainnet block ${block}, transaction ${input.hash} ${fact}.${transferClause} Two named RPC services agree on its canonical block position, receipt fields and ordered logs.`;
    return {intent:'ONCHAIN_METRIC_VERIFY_GENERAL',chain:'ethereum',chain_id:1,metric:input.metric,hash:input.hash,
      block,block_number:height,block_hash:h[0].hash,state_root:h[0].stateRoot,receipts_root:h[0].receiptsRoot,
      block_timestamp:new Date(number(h[0].timestamp)*1000).toISOString(),transaction_index:index,
      requested_block:input.tag,block_anchor:input.tag==='latest'?'receipt inclusion at or below freshly observed head':'stated receipt inclusion block',
      value,unit:units[input.metric],gas_used:gas,effective_gas_price_wei:price.toString(),effective_gas_price_gwei:gwei(price),
      gas_fee_wei:fee.toString(),gas_fee_semantics:'gas_used * effective_gas_price; execution gas charge only, not total fee including blobs or other charges',
      receipt_status:status,transaction_succeeded:status===1,
      transfer_log:first?.address ?? null,first_transfer_amount_raw:first?BigInt(first.data).toString():null,
      first_transfer_event:first?{contract:first.address,from:'0x'+first.topics[1].slice(-40),to:'0x'+first.topics[2].slice(-40),amount_raw:BigInt(first.data).toString(),log_index:number(first.logIndex)}:null,
      summary,readings:summary+' Observed '+at+'.',verified:true,confidence:0.98,proof_verified:false,
      verification_mode:'two-rpc-canonical-receipt-inclusion',
      verification_scope:'Two named services witness execution header, transaction position and receipt/log fields. Receipt-trie, consensus and finality proofs are not independently validated.',
      source_independence:'Separate named public services; backend operator independence is not attested.',
      source:'Fresh transaction, receipt and canonical execution header on two public RPC services',
      sources:config.providers.map((url,i)=>({url,methods:calls.map(c=>c[0]),params:[input.hash],calls:calls.map(([method,params])=>({method,params})),
        block_header_params:[receipts[0].blockNumber,false],block_header_observed_at:headers[i].observed_at,observed_at:states[i].observed_at})),
      attribution:'Public Ethereum execution-chain receipt facts; exact wei/Gwei conversion and fee multiplication are deterministic.',as_of:at,anchor_reused:false};
  };
}
export const verifyReceiptMetric=createReceiptMetricVerifier();
