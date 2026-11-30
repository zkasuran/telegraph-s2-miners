// Render the canonical account nonce from the authenticated account leaf.
// No new upstream request, cache, persisted answer, or guessed count is needed.
import { verifyAccountProof } from './account-proof-verifier.js';

const NONCE = /\b(?:nonce|tx_count|transaction_count)\b|\btransaction\s+count\b/i;
const BALANCE = /\b(?:balance|native_balance)\b/i;
const error = message => Object.assign(new Error(message), { status: 400 });

export function requestsAccountNonce(q, blob) {
  return [blob, ...['metric', 'question', 'query', 'q'].flatMap(key => q.getAll(key))]
    .some(text => NONCE.test(String(text)));
}

export function accountMetricSelection(q, blob) {
  const selections = [];
  for (const value of q.getAll('metric')) {
    const text = value.trim();
    if (/^(?:balance|native_balance)$/i.test(text)) selections.push('balance');
    else if (/^(?:tx_count|nonce|transaction_count)$/i.test(text)) selections.push('tx_count');
    else if (/^[a-z_]+$/i.test(text)) throw error('Native account metric must be balance or tx_count (account nonce).');
  }
  for (const text of [blob, ...['question', 'query', 'q'].flatMap(key => q.getAll(key))]) {
    if (NONCE.test(String(text))) selections.push('tx_count');
    if (BALANCE.test(String(text))) selections.push('balance');
  }
  // Both facts are available at one authenticated state. Preserve them rather
  // than ignoring a second explicit selector or substituting one for the other.
  return selections.includes('tx_count') ? 'tx_count' : 'balance';
}

export async function accountMetricAnswer(answer, selection) {
  if (answer.verified !== true || answer.proof_verified !== true)
    throw new Error('An authenticated account observation is required for nonce reporting.');
  const account = await verifyAccountProof(answer.state_root, answer.address, answer.account_proof);
  if (account.balance_wei !== answer.balance_wei)
    throw new Error('Authenticated account balance disagrees with the response.');
  const nonce = BigInt(account.nonce);
  if (nonce > 1000000000000n) {
    if (selection === 'tx_count') throw new Error('Account nonce exceeds the canonical tx_count range.');
    return answer;
  }
  const count = Number(nonce);
  const explanation = 'Account nonce is the schema\'s tx_count, not a count of transfers or received transactions.';
  const nonceSentence = `At Ethereum mainnet block ${answer.block}, ${answer.address} had account nonce (tx_count) ${count}.`;
  return {
    ...answer,
    metric: selection === 'tx_count' ? 'tx_count' : answer.metric,
    tx_count: count,
    tx_count_exact: nonce.toString(),
    tx_count_unit: 'account nonce',
    tx_count_semantics: explanation,
    tx_count_source: { ...answer.sources[0], authenticated_field: 'RLP account leaf nonce' },
    summary: selection === 'tx_count'
      ? `${nonceSentence} ${explanation} Native balance at the same state: ${answer.balance_gwei_exact} Gwei (${answer.balance_eth} ETH).`
      : `${answer.summary} Account nonce (tx_count): ${count}.`,
  };
}
