// Human-readable transaction details computed only from the validated payload.
// No token metadata, method names, fee components or execution facts are guessed.
const LABELS={ethereum:'Ethereum',base:'Base',arbitrum:'Arbitrum One',optimism:'Optimism',
  polygon:'Polygon',sepolia:'Ethereum Sepolia','base-sepolia':'Base Sepolia',
  bsc:'BNB Smart Chain',avalanche:'Avalanche C-Chain',gnosis:'Gnosis',scroll:'Scroll'};
const DECIMAL=/^\d+(?:\.\d+)?$/;
const INTEGER=/^\d+$/;
const ADDRESS=/^0x[0-9a-f]{40}$/i;
function decimalWei(value, scale=18) {
  if (typeof value!=='string' || !INTEGER.test(value)) return null;
  const n=BigInt(value), d=10n**BigInt(scale);
  const tail=(n%d).toString().padStart(scale,'0').replace(/0+$/,'');
  return (n/d).toString()+(tail ? '.'+tail : '');
}
function exact(value) {return typeof value==='string' && DECIMAL.test(value) ? value : null;}
export function transactionSummary(b) {
  if (b.found!==true) return b.summary;
  const chain=LABELS[b.chain] || b.chain, parts=[];
  if (Number.isSafeInteger(b.block_number)) {
    parts.push(`Block ${b.block_number} on ${chain}: transaction ${b.tx_hash} is ${b.status}${b.canonical!==true ? ' at the recorded source observation' : ''}.`);
  } else if (b.status==='pending') {
    parts.push(`Transaction ${b.tx_hash} on ${chain} is pending; no inclusion block or completed transfer is established.`);
  } else return b.summary;
  if (b.execution_status==='success') parts.push(b.provenance?.explorer?.execution_source
    ? 'Execution succeeded according to the independently matched explorer record; the RPC receipt was unavailable.'
    : 'Receipt execution succeeded.');
  else if (b.execution_status==='reverted') parts.push('Execution reverted; the requested native value was not transferred.');
  else if (b.execution_status==='unknown_pre_byzantium') parts.push('Execution outcome is unknown: this historical receipt has no consensus execution-status bit.');
  else if (b.status!=='pending') parts.push('Execution outcome is unknown because the receipt or execution-status bit is unavailable.');
  if (ADDRESS.test(b.from || '')) parts.push(`Sender ${b.from}.`);
  if (ADDRESS.test(b.to || '')) parts.push(`Recipient ${b.to}.`);
  else if (b.to===null && b.to_field_state!=='missing') parts.push('Contract creation was requested.');
  else parts.push('The recipient field is unavailable; contract creation is not established.');
  const requested=exact(b.requested_value_exact ?? b.value_exact), executed=exact(b.transferred_value_exact);
  if (requested!==null) parts.push(`Requested native value ${requested} ${b.symbol}.`);
  if (executed!==null) parts.push(`Executed top-level native value ${executed} ${b.symbol}, excluding fees and internal transfers.`);
  if (Number.isSafeInteger(b.gas_used)) parts.push(`Gas used ${b.gas_used}.`);
  const price=decimalWei(b.effective_gas_price_wei,9);
  if (price!==null) parts.push(`Effective gas price ${price} gwei.`);
  const fee=decimalWei(b.fee_wei);
  if (b.fee_complete===true && fee!==null) {
    parts.push(`Receipt-accounted fee ${fee} ${b.symbol} (${b.fee_wei} wei).`);
    if (typeof b.l1_fee_wei==='string' && INTEGER.test(b.l1_fee_wei)) parts.push(`Included L1 data fee ${b.l1_fee_wei} wei.`);
    if (typeof b.blob_fee_wei==='string' && INTEGER.test(b.blob_fee_wei)) parts.push(`Included blob fee ${b.blob_fee_wei} wei.`);
  } else if (typeof b.execution_fee_wei==='string' && INTEGER.test(b.execution_fee_wei)) {
    parts.push(`Known execution fee ${b.execution_fee_wei} wei; the complete fee is unavailable.`);
  }
  if (b.chain==='celo' && ADDRESS.test(b.fee_currency || '')) {
    parts.push(`Fee currency selector ${b.fee_currency}; this is separate from native CELO transaction value.`);
    if (typeof b.execution_fee_raw==='string' && INTEGER.test(b.execution_fee_raw))
      parts.push(`Gas-used times effective gas price: ${b.execution_fee_raw} fee-currency accounting units; adapter conversion and the final token debit are not established.`);
  }
  if (typeof b.timestamp==='string' && Number.isFinite(Date.parse(b.timestamp))) parts.push(`Block time ${b.timestamp}.`);
  if (ADDRESS.test(b.contract_created || '')) parts.push(`Created contract ${b.contract_created}.`);
  if (Array.isArray(b.transfers)) {
    const label=b.transfers.some(e=>e.standard==='ERC1155-compatible') ? 'token-transfer' : 'Transfer';
    parts.push(`Receipt ${label} events ${b.transfers.length}.`);
    for (const e of b.transfers.slice(0,2)) {
      if (e.standard==='ERC20-compatible' && typeof e.amount_raw==='string' && INTEGER.test(e.amount_raw)) {
        const normalized=exact(e.amount_exact);
        const metadata=b.token_metadata?.find(m=>m.contract===e.contract && m.block_hash===b.block_hash && m.decimals===e.decimals && m.decimals_sources?.length>=1);
        const amount=normalized!==null && metadata
          ? `${normalized} whole-token units (${e.amount_raw} raw units), using ${metadata.decimals_sources.length>=2 ? 'two agreeing decimals() readings' : 'one contract decimals() reading; independent corroboration unavailable'} at block end; not a net balance change`
          : `${e.amount_raw} raw units; token decimals are not established`;
        parts.push(`Transfer log: contract ${e.contract}, ${amount}, from ${e.from} to ${e.to}.`);
      } else if (e.standard==='ERC721-compatible' && typeof e.token_id==='string' && INTEGER.test(e.token_id))
        parts.push(`Transfer log: contract ${e.contract}, token ID ${e.token_id} from ${e.from} to ${e.to}.`);
    }
    if (b.transfers.length>2) parts.push('Remaining Transfer events are in the structured transfers field.');
  } else parts.push('Receipt logs are unavailable; Transfer event counts are unknown.');
  if (Array.isArray(b.approvals) && b.approvals.length)
    parts.push(`Receipt Approval events ${b.approvals.length}; logged authorizations are not transfers or current allowances.`);
  if (b.method_selector && !b.contract_created) parts.push(`Calldata selector ${b.method_selector}; no method name is inferred.`);
  if (b.canonical!==true) parts.push(`Source observation ${b.as_of}; current canonicality and finality are unverified.`);
  if (b.provenance?.transaction_sources===1 && !b.provenance?.explorer?.execution_source)
    parts.push('Transaction facts have one available RPC source; independent cross-checking was unavailable.');
  return parts.join(' ');
}
