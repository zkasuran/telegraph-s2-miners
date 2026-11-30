// EIP-1155 receipt-event observations. A matching signature/layout does not
// establish contract compliance, current ownership, metadata, or internal calls.
const SINGLE='0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62';
const BATCH='0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb';
const ADDRESS=/^0x[0-9a-f]{40}$/i, ADDRESS_TOPIC=/^0x0{24}[0-9a-f]{40}$/i;
const MAX_PAIRS=4096;
const addr=t=>'0x'+t.slice(-40).toLowerCase();
export function multiTokenEvent(log) {
  if (!log || typeof log!=='object' || log.removed===true || !ADDRESS.test(log.address || '')) return null;
  const t=log.topics,signature=Array.isArray(t) && typeof t[0]==='string' ? t[0].toLowerCase() : null;
  if (![SINGLE,BATCH].includes(signature) || t.length!==4 || !t.slice(1).every(v=>ADDRESS_TOPIC.test(v))) return null;
  if (typeof log.data!=='string' || log.data.length>2+(4+2*MAX_PAIRS)*64 || !/^0x(?:[0-9a-f]{64})*$/i.test(log.data)) return null;
  const data=log.data.slice(2),words=data.length/64;
  const word=i=>BigInt('0x'+data.slice(i*64,(i+1)*64));
  let ids,amounts;
  if (signature===SINGLE) {
    if (words!==2) return null;
    ids=[word(0).toString()];amounts=[word(1).toString()];
  } else {
    // Canonical ABI head/tail layout: offsets count bytes from the data start.
    // Bound lengths before conversion/allocation; reject overlap, holes, trailing
    // words and mismatched ID/amount lists instead of inventing missing amounts.
    if (words<4 || word(0)!==64n) return null;
    const n=word(2);
    if (n>BigInt(MAX_PAIRS) || word(1)!==96n+32n*n || BigInt(words)!==4n+2n*n) return null;
    const count=Number(n),amountStart=3+count;
    if (word(amountStart)!==n) return null;
    ids=Array.from({length:count},(_,i)=>word(3+i).toString());
    amounts=Array.from({length:count},(_,i)=>word(amountStart+1+i).toString());
  }
  let index=null;
  if (log.logIndex!=null) {
    if (typeof log.logIndex!=='string' || !/^0x[0-9a-f]+$/i.test(log.logIndex)) return null;
    index=Number(BigInt(log.logIndex));if (!Number.isSafeInteger(index)) return null;
  }
  return {event:signature===SINGLE ? 'TransferSingle' : 'TransferBatch',contract:log.address,
    log_index:index,standard:'ERC1155-compatible',operator:addr(t[1]),from:addr(t[2]),to:addr(t[3]),
    token_ids:ids,amounts_raw:amounts,decimals:null,symbol:null};
}
export function multiTokenSummary(body) {
  const events=Array.isArray(body.transfers) ? body.transfers.filter(e=>e.standard==='ERC1155-compatible') : [];
  if (!events.length) return '';
  const e=events[0],pair=e.token_ids.length
    ? `first pair token ID ${e.token_ids[0]}, amount ${e.amounts_raw[0]} raw units`
    : 'an empty ID/amount list';
  return `Receipt logs include ${events.length} ERC-1155-compatible transfer events; first ${e.event} log at contract ${e.contract} records ${pair} from ${e.from} to ${e.to}. All ID/amount pairs and operators are in transfers; event compatibility does not establish current ownership or token metadata.`;
}
