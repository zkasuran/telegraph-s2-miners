// Requested inclusion coordinates use only the already validated RPC/block
// observations. No new calls, estimates, finality claims or cached timestamps.
const HASH=/^0x[0-9a-f]{64}$/i;
const integer=v=>Number.isSafeInteger(v) && v>=0;
export function inclusionDetails(body,request) {
  const params=new URL(request.url).searchParams;
  const question=['query','question','q','prompt'].map(k=>params.get(k) || '').join(' ');
  const blockHash=/\bblock[_ -]+hash\b/i.test(question);
  const index=/\btransaction[_ -]+(?:index|position)\b|\bposition\s+(?:within|in)\s+(?:the\s+)?block\b/i.test(question);
  const unix=/\bunix\b/i.test(question) && /\b(?:time|timestamp|seconds?|milliseconds?)\b/i.test(question);
  if (!blockHash && !index && !unix) return null;
  const mined=body.found===true && integer(body.block_number);
  const parts=[];
  if (blockHash) parts.push(mined && HASH.test(body.block_hash || '')
    ? `Containing block hash: ${body.block_hash}.`
    : 'Containing block hash is unavailable; no mined block hash is asserted.');
  if (index) {
    const oneBased=/\b(?:one|1)[- ]based\b/i.test(question);
    const position=integer(body.transaction_index) ? body.transaction_index+(oneBased ? 1 : 0) : null;
    parts.push(mined && integer(position)
      ? oneBased ? `One-based transaction position within the block: ${position} (RPC zero-based transaction index ${body.transaction_index}).`
        : `Zero-based transaction index within the block: ${position}.`
      : 'Transaction position within a mined block is unavailable.');
  }
  if (unix) {
    const milliseconds=/\bmilliseconds?\b/i.test(question);
    const parsed=typeof body.timestamp==='string' ? Date.parse(body.timestamp) : NaN;
    const value=milliseconds ? parsed : parsed/1000;
    parts.push(mined && integer(value)
      ? `Block timestamp: ${value} Unix ${milliseconds ? 'milliseconds' : 'seconds'}.`
      : `Block timestamp in Unix ${milliseconds ? 'milliseconds' : 'seconds'} is unavailable.`);
  }
  // Keep the full existing source-derived signal. The missing requested fields
  // go first, so bounded readers see them without discarding observed context.
  return parts.join(' ');
}
