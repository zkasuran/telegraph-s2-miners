// The frozen YAML maps summary to both the label and reason. Expose the actual
// transaction details there, rather than only an inclusion-height sentence.
import { compactSummary } from './compact-summary.mjs';
import { tokenAmountSummary } from './token-metadata.mjs';
import { approvalSummary } from './approval-summary.mjs';
import { inclusionSummary } from './inclusion-summary.mjs';
const ADDRESS=/^0x[0-9a-f]{40}$/i;
const INTEGER=/^\d+$/;
export function wantsTransactionDetails(request) {
  const params=new URL(request.url).searchParams;
  const question=['query','question','q','prompt'].map(k=>params.get(k) || '').join(' ');
  // The legacy primary sends only hash/chain, yet advertises parties, value,
  // gas, fee and time in its summary signal. A missing question requests a
  // general lookup, not a height-only answer. Use only already observed facts.
  if (!question.trim()) return true;
  // Hashes and network names alone do not request a broader narrative. An
  // explicit question about parties, effects, fees or time does. Height-only
  // questions retain the existing inclusion answer even on the context route.
  return /\b(?:who|whom|sender|recipient|sent|send|receive[dr]?|transferred?|transfers?|amount|value|fee|fees|cost|gas|timestamp|date|when|approvals?|allowances?|authorizations?|owner|spender|operator|calldata|method)\b|\bwhat\s+(?:did|does|happened)\b/i.test(question);
}
export function signalSummary(body, request) {
  const summary=compactSummary(body);
  if (body.found!==true || !Number.isSafeInteger(body.block_number)) return summary;
  const approvals=request ? approvalSummary(body,request) : null;
  const params=request ? new URL(request.url).searchParams : null;
  const question=params ? ['query','question','q','prompt'].map(k=>params.get(k) || '').join(' ') : '';
  // Give authorization questions their actual requested facts immediately after
  // inclusion/execution; unrelated fee/party narration remains in detailed_summary.
  if(approvals && /\b(?:approvals?|approved|allowances?|authorizations?|spender)\b/i.test(question))
    return inclusionSummary(body)+' '+approvals;
  if (!Array.isArray(body.transfers))
    return summary+' Receipt logs unavailable; token-transfer event count is unknown.';
  const tokenAmounts=request ? tokenAmountSummary(body,request) : null;
  // Token-amount-only questions need denominations and logged amounts before
  // unrelated gas/fee/Approval detail consumes the bounded summary window.
  // Mixed requests and hash-only general lookups retain their full signal.
  const tokenQuestion=/\b(?:tokens?|erc[- ]?20|transfers?|transferred)\b/i.test(question) &&
    /\b(?:amounts?|quantit(?:y|ies)|denominations?|units?)\b|\bhow\s+much\b/i.test(question);
  const otherDetails=/\b(?:native|ether|fees?|cost|gas|timestamp|date|when|nonce|calldata|method|approvals?|allowances?|authorizations?|spender|confirmations?|finali[sz]ed)\b/i.test(question);
  if(tokenAmounts && tokenQuestion && !otherDetails)
    return inclusionSummary(body)+' '+tokenAmounts+` Receipt token-transfer events ${body.transfers.length}.`;
  // Core inclusion/execution facts must precede potentially long event lists
  // for bounded signal readers. Complete event details remain in transfers.
  const parts=[summary,...(tokenAmounts ? [tokenAmounts] : []),`Receipt token-transfer events ${body.transfers.length}.`];
  const first=body.transfers.find(e=>e.standard==='ERC20-compatible' || e.standard==='ERC721-compatible');
  if (!tokenAmounts && first && [first.contract,first.from,first.to].every(v=>ADDRESS.test(v || ''))) {
    if (first.standard==='ERC20-compatible' && typeof first.amount_raw==='string' && INTEGER.test(first.amount_raw))
      parts.push(`First Transfer log: ${first.amount_raw} raw units at ${first.contract} from ${first.from} to ${first.to}; token decimals are not established.`);
    else if (first.standard==='ERC721-compatible' && typeof first.token_id==='string' && INTEGER.test(first.token_id))
      parts.push(`First Transfer log: token ID ${first.token_id} at ${first.contract} from ${first.from} to ${first.to}.`);
    if (body.transfers.length>1) parts.push('All observed transfer events are in transfers.');
  }
  if (approvals) parts.push(approvals);
  else if (Array.isArray(body.approvals) && body.approvals.length)
    parts.push(`Receipt Approval events ${body.approvals.length}; logged authorizations are not transfers or current allowances.`);
  return parts.join(' ');
}
