// Answer the published inclusion-block question first. Every clause uses
// validated source fields; receipt details stay in detailed_summary/structured JSON.
const LABELS={ethereum:'Ethereum',base:'Base',arbitrum:'Arbitrum One',optimism:'Optimism',
  polygon:'Polygon',sepolia:'Ethereum Sepolia','base-sepolia':'Base Sepolia',
  bsc:'BNB Smart Chain',avalanche:'Avalanche C-Chain',gnosis:'Gnosis',scroll:'Scroll'};
export function inclusionSummary(body) {
  if (body.found!==true) return body.summary;
  const chain=LABELS[body.chain] || body.chain;
  if (!Number.isSafeInteger(body.block_number)) {
    if (body.status==='pending') return `No inclusion block yet on ${chain}: transaction ${body.tx_hash} is pending; completed execution is unverified.`;
    return body.summary;
  }
  const observation=body.canonical===true ? '' : ` at source observation ${body.as_of}`;
  let execution='execution is unverified';
  if (body.execution_status==='success') execution=body.provenance?.explorer?.execution_source
    ? 'execution succeeded according to an independently matched explorer record; RPC receipt unavailable'
    : 'receipt execution succeeded';
  else if (body.execution_status==='reverted') execution=body.provenance?.explorer?.execution_source
    ? 'execution reverted according to an independently matched explorer record; RPC receipt unavailable'
    : 'receipt execution reverted';
  else if (body.execution_status==='unknown_pre_byzantium') execution='historical receipt has no execution-status bit';
  const qualifier=body.canonical===true ? '' : '; current canonicality and finality are unverified';
  const corroboration=body.provenance?.transaction_sources===1 && !body.provenance?.explorer?.execution_source
    ? '; one available RPC transaction source, independent corroboration unavailable' : '';
  return `Included in block ${body.block_number} on ${chain}${observation}: transaction ${body.tx_hash} is ${body.status}; ${execution}${qualifier}${corroboration}.`;
}
