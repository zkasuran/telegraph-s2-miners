// Decode only observed, well-formed EIP-20/EIP-721/EIP-1155 compatible receipt logs.
// Event signatures do not prove that an arbitrary contract implements a standard.
import { multiTokenEvent } from './multi-token-events.mjs';
const APPROVAL='0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925';
const TRANSFER='0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const WORD=/^0x[0-9a-f]{64}$/i, ADDRESS=/^0x[0-9a-f]{40}$/i;
const ADDRESS_TOPIC=/^0x0{24}[0-9a-f]{40}$/i;
const addr=t=>'0x'+t.slice(-40).toLowerCase();
function event(log) {
  const t=log.topics || [], signature=t[0]?.toLowerCase();
  if (log.removed===true || !ADDRESS.test(log.address || '') ||
      ![APPROVAL,TRANSFER].includes(signature) || !ADDRESS_TOPIC.test(t[1] || '') ||
      !ADDRESS_TOPIC.test(t[2] || '')) return null;
  const index=WORD.test(log.logIndex || '') || /^0x[0-9a-f]+$/i.test(log.logIndex || '')
    ? Number(BigInt(log.logIndex)) : null;
  if (index!=null && !Number.isSafeInteger(index)) return null;
  const common={event:signature===APPROVAL ? 'Approval' : 'Transfer',contract:log.address,
    log_index:index};
  if (t.length===3 && WORD.test(log.data || '')) {
    const parties=signature===APPROVAL ? {owner:addr(t[1]),spender:addr(t[2])}
      : {from:addr(t[1]),to:addr(t[2])};
    return {...common,standard:'ERC20-compatible',...parties,
      amount_raw:BigInt(log.data).toString(),decimals:null,symbol:null};
  }
  if (t.length===4 && WORD.test(t[3] || '') && log.data==='0x') {
    const parties=signature===APPROVAL ? {owner:addr(t[1]),approved:addr(t[2])}
      : {from:addr(t[1]),to:addr(t[2])};
    return {...common,standard:'ERC721-compatible',...parties,token_id:BigInt(t[3]).toString()};
  }
  return null;
}
export function normalizeAnswer(body) {
  if (body.found!==true) return body;
  // Older finalized-cache records also need the current response semantics.
  // `value`, `value_exact`, and `value_wei` remain transaction-requested value.
  const requested=typeof body.value_exact==='string' ? body.value_exact : null;
  const successful=body.execution_status==='success', reverted=body.execution_status==='reverted';
  const transferred=reverted ? '0' : successful ? requested : null;
  const haveLogs=Array.isArray(body.logs);
  const decoded=haveLogs ? body.logs.map(log=>event(log) || multiTokenEvent(log)).filter(Boolean) : [];
  const out={...body,requested_value_native:requested==null ? null : Number(requested),
    requested_value_exact:requested,requested_value_wei:body.value_wei ?? null,
    value_eth:transferred==null ? null : Number(transferred),
    transferred_value_exact:transferred,
    transferred_value_wei:reverted ? '0' : successful ? body.value_wei ?? null : null,
    value_eth_semantics:'Executed top-level native value in whole native units, excluding fees and internal transfers; zero for receipt status 0, unknown without proven execution status.',
    value_semantics:'value, value_exact and value_wei are transaction-requested native value; value_eth is executed top-level native value.',
    approvals:haveLogs ? decoded.filter(e=>e.event==='Approval') : null,
    transfers:haveLogs ? decoded.filter(e=>['Transfer','TransferSingle','TransferBatch'].includes(e.event)) : null};
  out.token_transfers=haveLogs ? out.transfers.length : null;
  if (out.transfers?.some(e=>e.standard==='ERC1155-compatible'))
    out.token_transfers_semantics='Number of decoded receipt transfer-event logs, including TransferSingle and TransferBatch; a batch is one event with ordered token_ids/amounts_raw pairs, not one event per token.';
  out.approval_events=haveLogs ? out.approvals.length : null;
  if (typeof out.readings==='string') out.readings=out.readings.replace(/value_eth [^;]+/,
    'value_eth '+(transferred ?? 'unknown'));
  return out;
}
