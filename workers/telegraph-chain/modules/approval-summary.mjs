// Explain decoded receipt authorizations, never inferred current allowances.
const ADDRESS=/^0x[0-9a-f]{40}$/i, UINT=/^\d+$/;
const EXACT=/^\d+(?:\.\d+)?$/;
export function approvalSummary(body,request) {
  if(body.found!==true || !Array.isArray(body.approvals) || !body.approvals.length) return null;
  const q=new URL(request.url).searchParams;
  const text=['query','question','q','prompt'].map(k=>q.get(k) || '').join(' ');
  const named=[...text.matchAll(/(?:^|[^a-z0-9])(0x[0-9a-f]{40})(?![a-z0-9])/gi)].map(m=>m[1].toLowerCase());
  const events=body.approvals.filter(e=>e.event==='Approval' && ADDRESS.test(e.contract || '') && ADDRESS.test(e.owner || ''));
  const contracts=events.filter(e=>named.includes(e.contract.toLowerCase()));
  const parties=events.filter(e=>[e.owner,e.spender,e.approved].some(a=>typeof a==='string' && named.includes(a.toLowerCase())));
  const scoped=contracts.length ? contracts : parties.length ? parties : events;
  const parts=[];
  for(const e of scoped.slice(0,4)) {
    if(e.standard==='ERC20-compatible' && ADDRESS.test(e.spender || '') && UINT.test(e.amount_raw || '')) {
      const metadata=body.token_metadata?.find(m=>m.contract.toLowerCase()===e.contract.toLowerCase() && m.block_hash===body.block_hash && m.decimals===e.decimals);
      const verified=metadata && metadata.decimals_sources?.length>=1 && ['independent-agreement','single-source-reading'].includes(metadata.decimals_verification);
      const amount=verified && EXACT.test(e.amount_exact || '')
        ? `${e.amount_exact} whole-token units${e.symbol ? ' ('+e.symbol+')' : ''} (${e.amount_raw} raw units), using contract-reported decimals() at block end with ${metadata.decimals_verification==='independent-agreement' ? 'independent source agreement' : 'one available source; independent corroboration unavailable'}`
        : `${e.amount_raw} raw units; contract decimals are unavailable`;
      parts.push(`Approval log ${e.log_index} at token contract ${e.contract}: owner ${e.owner} authorized spender ${e.spender} for ${amount}.`);
    } else if(e.standard==='ERC721-compatible' && ADDRESS.test(e.approved || '') && UINT.test(e.token_id || '')) {
      parts.push(`Approval log ${e.log_index} at contract ${e.contract}: owner ${e.owner}, approved address ${e.approved}, token ID ${e.token_id}.`);
    }
  }
  if(!parts.length) return null;
  parts.push('These are logged authorizations, not token transfers, net balance changes or verified current allowances; later state can differ.');
  if(scoped.length>4) parts.push(`${scoped.length} matching Approval events are retained in approvals; at most four are described here.`);
  return parts.join(' ');
}
