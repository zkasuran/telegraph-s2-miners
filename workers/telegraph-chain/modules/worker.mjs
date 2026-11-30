// Preserve the downloaded presentation/request parser and shared intent routes.
import original, { summarize } from './presentation.mjs';
import { normalizeAnswer } from './answer-fields.mjs';
import { transactionSummary } from './transaction-summary.mjs';
import { readableAnswer } from './compact-summary.mjs';
import { inclusionSummary } from './inclusion-summary.mjs';
import { signalSummary, wantsTransactionDetails } from './signal-summary.mjs';
import { multiTokenSummary } from './multi-token-events.mjs';
import { enrichExecution, corroborateAbsence } from './explorer.mjs';
import { enrichTokenAmounts, tokenAmountSummary } from './token-metadata.mjs';
import { restoreConfirmations } from './head-fallback.mjs';
import { requestedDetails, signalRequest } from './requested-details.mjs';
import { jsonSummary } from './json-summary.mjs';
import { bitcoinResponse } from './bitcoin.mjs';
import { approvalSummary } from './approval-summary.mjs';
import { calldataFields, calldataSummary, calldataOnly } from './calldata.mjs';
import { inclusionDetails } from './inclusion-details.mjs';

export default {
  async fetch(request, env, ctx) {
    const bitcoin = await bitcoinResponse(request);
    if (bitcoin) return bitcoin;
    const observed = await original.fetch(request, env, ctx);
    const headers = new Headers(observed.headers);
    headers.set('x-chainproof-build', 'g22-base-sepolia-sources-v1');
    headers.set('x-chainwire-revision', 'g59-json-inclusion-units-v1');
    const reply = new Response(observed.body, { status: observed.status, headers });
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path !== '/tx' && !path.startsWith('/tx/')) return reply;
    if (!reply.ok) {
      if (reply.status!==502) return reply;
      const body=await reply.clone().json(),result=await corroborateAbsence(body);
      if (result===body) return reply;
      // Timestamp actual response completion; keep source observation as_of.
      return new Response(JSON.stringify({...result,served_at:new Date().toISOString()}),{status:result.status==='not_found' ? 200 : reply.status,headers:reply.headers});
    }
    const body = await restoreConfirmations(await enrichExecution(await reply.json()));
    const contextRequest = await signalRequest(request);
    const result = await enrichTokenAmounts(calldataFields(normalizeAnswer(body)), contextRequest);
    if (result.provenance?.explorer?.execution_source) {
      result.summary = summarize(result)
        .replace('Its receipt reports successful execution.', 'Its independently matched explorer record reports successful execution; the RPC receipt was unavailable.')
        .replace('Execution reverted; the requested value was not transferred.', 'Its independently matched explorer record reports reverted execution; the requested value was not transferred and the RPC receipt was unavailable.')
        .replace('Transaction facts have one available RPC source; independent cross-checking was unavailable.',
          'RPC transaction facts were independently matched to the explorer transaction and canonical block records.');
      result.readings = `block_number ${result.block_number}; status ${result.status}; tx_hash ${result.tx_hash}; from ${result.from}; to ${result.to ?? 'null'}; value_eth ${result.transferred_value_exact ?? 'unknown'}; gas_used ${result.gas_used ?? 'unknown'}; execution_status ${result.execution_status}; execution source ${result.provenance.explorer.execution_source}.`;
    }
    result.summary = transactionSummary(result);
    const answer = readableAnswer(result);
    answer.summary = wantsTransactionDetails(contextRequest) ? signalSummary(result, contextRequest) : inclusionSummary(result);
    const calldata = calldataSummary(result, contextRequest);
    if (calldata) answer.summary = inclusionSummary(result)+' '+calldata+(calldataOnly(contextRequest) ? '' : ' '+answer.summary);
    const requested = requestedDetails(result, contextRequest);
    if (requested) answer.summary = requested + ' ' + answer.summary;
    const tokenAmounts = tokenAmountSummary(result, contextRequest);
    if (tokenAmounts) answer.detailed_summary += ' ' + tokenAmounts;
    const approvals = approvalSummary(result, contextRequest);
    if (approvals) answer.detailed_summary += ' ' + approvals;
    const multiToken = multiTokenSummary(result);
    if (multiToken) {
      answer.summary += ' ' + multiToken;
      answer.detailed_summary += ' ' + multiToken;
    }
    const coordinates = inclusionDetails(result, contextRequest);
    if (coordinates) answer.summary = coordinates+' '+answer.summary;
    const formatted = jsonSummary(result, contextRequest);
    if (formatted) answer.summary = formatted;
    return new Response(JSON.stringify(answer), { status: reply.status, headers: reply.headers });
  }
};
