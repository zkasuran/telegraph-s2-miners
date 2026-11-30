// A registered summary signal can itself be JSON when the question asks for it.
// Select only observed fields. Unknown/unavailable values are null, never guessed.
const DEFAULT_KEYS=['tx_hash','status','from','to','block_number','value_eth'];
const UINT=/^\d+$/;
const ADDRESS=/^0x[0-9a-f]{40}$/i, HASH=/^0x[0-9a-f]{64}$/i;
const count=v=>Number.isSafeInteger(v) && v>=0 ? v : null;
const wei=v=>typeof v==='string' && UINT.test(v) ? v : null;
const address=v=>typeof v==='string' && ADDRESS.test(v) ? v : null;
const hash=v=>typeof v==='string' && HASH.test(v) ? v : null;
const time=v=>typeof v==='string' && Number.isFinite(Date.parse(v)) ? v : null;
const decimal=v=>typeof v==='string' && /^\d+(?:\.\d+)?$/.test(v) ? v : null;
const amount=v=>typeof v==='number' && Number.isFinite(v) && v>=0 ? v : null;
export function jsonKeys(request) {
  const params=new URL(request.url).searchParams;
  const text=['query','question','q','prompt'].map(k=>params.get(k) || '').join(' ');
  if (!/\b(?:return|respond|output|give|provide|format)\b[^.!?]{0,100}\bjson\b|\bjson\s+(?:object|only)\b/i.test(text)) return null;
  if (/\b(?:not|no|don't)\s+(?:(?:return|respond|output|give|provide)\s+(?:in\s+)?)?json\b/i.test(text)) return null;
  // Handle an explicit flat object schema or a bounded keys/fields/properties
  // list. Do not harvest identifiers elsewhere in the question or source text.
  const schema=/\{([^{}]{1,1024})\}/.exec(text);
  let keys;
  if (schema) keys=[...schema[1].matchAll(/["']([A-Za-z_][A-Za-z0-9_]*)["']\s*:/g)].map(m=>m[1]);
  else {
    const list=/\b(?:keys|fields|properties)\s*(?::|=|are|named)?\s*([^.!?;\n]{1,512})/i.exec(text);
    if (list) {
      // Require just identifiers with list punctuation and the conjunction and.
      const values=list[1].trim();
      if (/^[A-Za-z0-9_\s,`"'\[\]-]+$/.test(values))
        keys=(values.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter(k=>k.toLowerCase()!=='and');
    }
  }
  if (!keys?.length) return DEFAULT_KEYS;
  keys=[...new Set(keys)];
  return keys.length<=20 && keys.every(k=>k.length<=64) ? keys : null;
}
export function jsonSummary(body,request) {
  const keys=jsonKeys(request);
  if (!keys || body.found!==true) return null;
  const params=new URL(request.url).searchParams;
  const question=['query','question','q','prompt'].map(k=>params.get(k) || '').join(' ');
  // Match the natural inclusion formatter: indices are zero-based; a position
  // is one-based only when explicitly requested. A block time requires mined
  // inclusion and an exact integral conversion, never the source/served time.
  const mined=count(body.block_number)!==null;
  const index=mined ? count(body.transaction_index) : null;
  const oneBased=/\b(?:one|1)[- ]based\b/i.test(question);
  const milliseconds=mined && time(body.timestamp)!==null ? count(Date.parse(body.timestamp)) : null;
  const values=Object.assign(Object.create(null),{
    tx_hash:hash(body.tx_hash),hash:hash(body.tx_hash),chain:typeof body.chain==='string' ? body.chain : null,
    chain_id:count(body.chain_id),status:['confirmed','reverted','pending','not_found'].includes(body.status) ? body.status : null,
    execution_status:['success','reverted','unknown','unknown_pre_byzantium','unknown_receipt_unavailable','unknown_missing_status','pending'].includes(body.execution_status) ? body.execution_status : null,
    from:address(body.from),to:address(body.to),block_number:count(body.block_number),block_hash:hash(body.block_hash),
    transaction_index:count(body.transaction_index),nonce:count(body.nonce),gas_used:count(body.gas_used),
    transaction_position:index===null ? null : count(index+(oneBased ? 1 : 0)),
    timestamp_unix_seconds:milliseconds===null ? null : count(milliseconds/1000),
    timestamp_unix_milliseconds:milliseconds,
    input:typeof body.input==='string' && /^0x(?:[0-9a-f]{2})*$/i.test(body.input) ? body.input : null,
    method_selector:typeof body.method_selector==='string' && /^0x[0-9a-f]{8}$/i.test(body.method_selector) ? body.method_selector : null,
    calldata_bytes:count(body.calldata_bytes),
    calldata_kind:['initialization_code','recipient_input','empty','unknown'].includes(body.calldata_kind) ? body.calldata_kind : null,
    value_eth:amount(body.value_eth),value_exact:decimal(body.value_exact),
    requested_value_exact:decimal(body.requested_value_exact),transferred_value_exact:decimal(body.transferred_value_exact),
    value_wei:wei(body.value_wei),requested_value_wei:wei(body.requested_value_wei),
    transferred_value_wei:wei(body.transferred_value_wei),
    effective_gas_price_wei:wei(body.effective_gas_price_wei),
    gas_price_gwei:amount(body.gas_price_gwei),execution_fee_wei:wei(body.execution_fee_wei),
    l1_fee_wei:wei(body.l1_fee_wei),blob_fee_wei:wei(body.blob_fee_wei),
    known_fee_components_wei:wei(body.known_fee_components_wei),
    fee_wei:body.fee_complete===true ? wei(body.fee_wei) : null,
    fee:body.fee_complete===true ? amount(body.fee) : null,
    fee_complete:typeof body.fee_complete==='boolean' ? body.fee_complete : null,
    timestamp:time(body.timestamp),as_of:time(body.as_of),served_at:time(body.served_at),
    confirmations:time(body.confirmations_as_of) ? count(body.confirmations) : null,
    confirmations_as_of:time(body.confirmations_as_of),
    symbol:typeof body.symbol==='string' && /^[A-Za-z0-9]{1,16}$/.test(body.symbol) ? body.symbol : null,
    contract_created:address(body.contract_created),
    canonical:typeof body.canonical==='boolean' ? body.canonical : null,
    finalized:typeof body.finalized==='boolean' ? body.finalized : null,
    token_transfers:count(body.token_transfers),approval_events:count(body.approval_events)
  });
  const answer=Object.create(null);
  for (const key of keys) answer[key]=Object.hasOwn(values,key) ? values[key] : null;
  return JSON.stringify(answer);
}
