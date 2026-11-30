// The registered summary signal is a concise reading of verified fields.
// Full event, calldata, fee and provenance details remain in the response.
const LABELS={ethereum:'Ethereum',base:'Base',arbitrum:'Arbitrum One',optimism:'Optimism',
  polygon:'Polygon',sepolia:'Ethereum Sepolia','base-sepolia':'Base Sepolia',
  bsc:'BNB Smart Chain',avalanche:'Avalanche C-Chain',gnosis:'Gnosis',scroll:'Scroll'};
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const DECIMAL=/^\d+(?:\.\d+)?$/;
function wholeWei(value) {
  if (typeof value!=='string' || !/^\d+$/.test(value)) return null;
  const n=BigInt(value),scale=10n**18n;
  const fraction=(n%scale).toString().padStart(18,'0').replace(/0+$/,'');
  return (n/scale).toString()+(fraction ? '.'+fraction : '');
}
export function compactSummary(b) {
  if (b.found!==true) return b.summary;
  const chain=LABELS[b.chain] || b.chain,clauses=[];
  if (Number.isSafeInteger(b.block_number)) {
    clauses.push(`${chain} transaction ${b.tx_hash} is ${b.status} in block ${b.block_number}${b.canonical!==true ? ' at source observation '+b.as_of : ''}`);
  } else if (b.status==='pending') {
    clauses.push(`${chain} transaction ${b.tx_hash} is pending with no inclusion block`);
  } else return b.summary;
  if (b.execution_status==='success') clauses.push(b.provenance?.explorer?.execution_source ? 'execution succeeded according to an independently matched explorer record; RPC receipt unavailable' : 'receipt execution succeeded');
  else if (b.execution_status==='reverted') clauses.push('execution reverted');
  else if (b.execution_status==='unknown_pre_byzantium') clauses.push('execution unknown: historical receipt has no status bit');
  else clauses.push('completed execution is unverified');
  if (ADDRESS.test(b.from || '')) clauses.push(`sender ${b.from}`);
  if (ADDRESS.test(b.to || '')) clauses.push(`recipient ${b.to}`);
  else if (b.to===null && b.to_field_state!=='missing') clauses.push('contract creation requested');
  else clauses.push('recipient unavailable');
  if (typeof b.transferred_value_exact==='string' && DECIMAL.test(b.transferred_value_exact)) {
    clauses.push(`top-level native value transferred ${b.transferred_value_exact} ${b.symbol}, excluding fees and internal transfers`);
  } else if (typeof b.requested_value_exact==='string' && DECIMAL.test(b.requested_value_exact)) {
    clauses.push(`requested native value ${b.requested_value_exact} ${b.symbol}; completed transfer unverified`);
  }
  if (Number.isSafeInteger(b.gas_used)) clauses.push(`gas used ${b.gas_used}`);
  const fee=wholeWei(b.fee_wei);
  if (b.fee_complete===true && fee!==null) clauses.push(`receipt-accounted fee ${fee} ${b.symbol}`);
  else if (wholeWei(b.execution_fee_wei)!==null) clauses.push(`known execution fee ${wholeWei(b.execution_fee_wei)} ${b.symbol}; total fee unavailable`);
  if (typeof b.timestamp==='string' && Number.isFinite(Date.parse(b.timestamp))) clauses.push(`block time ${b.timestamp}`);
  if (ADDRESS.test(b.contract_created || '')) clauses.push(`created contract ${b.contract_created}`);
  if (b.canonical!==true) clauses.push('current canonicality and finality unverified');
  if (b.provenance?.transaction_sources===1 && !b.provenance?.explorer?.execution_source) clauses.push('one available RPC transaction source; independent corroboration unavailable');
  return clauses.join('; ')+'.';
}
export function readableAnswer(body) {
  const result={...body,detailed_summary:body.summary,summary:compactSummary(body)};
  // Put mapped fields, execution, fee and timestamp before unbounded logs/input.
  const first=['block_number','status','tx_hash','chain','from','to','value_eth','summary',
    'execution_status','gas_used','fee','fee_wei','fee_complete','timestamp','symbol',
    'canonical','finalized','found','chain_id','block_hash','transaction_index'];
  const ordered={};
  for (const key of first) if (Object.hasOwn(result,key)) ordered[key]=result[key];
  for (const [key,value] of Object.entries(result)) if (!Object.hasOwn(ordered,key)) ordered[key]=value;
  return ordered;
}
