// A JSON-format instruction describes output keys, not an asset or network.
// Only bounded flat identifier lists are masked during subject validation.
// Every serialized value comes from the actual pinned wallet response.
const DEFAULT_KEYS = ['address', 'chain', 'balance', 'token_symbol', 'as_of'];
const JSON_REQUEST = /\b(?:return|respond|output|give|provide|format)\b[^.!?]{0,100}\bjson\b|\bjson\s+(?:object|only)\b|\b(?:in|as)\s+(?:a\s+)?json\b/i;
const NO_JSON = /\b(?:not|no|don't|do\s+not)\s+(?:(?:return|respond|output|give|provide)\s+(?:in\s+)?)?json\b/i;

export function walletFormat(question) {
  const text = String(question);
  const instruction = JSON_REQUEST.exec(text);
  if (!instruction || NO_JSON.test(text)) return null;
  // "Balance in JSON" specifies serialization, not a token named JSON. Mask
  // only that bounded phrase, retaining every surrounding subject/selector.
  // Preserve offsets so flat output-list masking below still uses original text.
  const subjectText = text.replace(/\b(?:in|as)\s+(?:a\s+)?json(?:\s+(?:object|format))?(?:\s+only)?\b/ig,
    phrase => ' '.repeat(phrase.length));
  const offset = instruction.index + instruction[0].length;
  const list = /\b(?:keys|fields|properties)\s*(?::|=|are|named)?\s*([^.!?;\n]{1,512})/i.exec(text.slice(offset));
  if (!list) return { keys: DEFAULT_KEYS, text: subjectText };
  const values = list[1].trim();
  // Separators are mandatory: a trailing natural-language subject instruction
  // cannot be swallowed as a list of output keys and evade conflict validation.
  const bare = values.replace(/[`"'\[\]]/g, '');
  if (!/^[A-Za-z_][A-Za-z0-9_]*(?:\s*(?:,\s*(?:and\s+)?|\s+and\s+)[A-Za-z_][A-Za-z0-9_]*)*\s*$/i.test(bare)) return null;
  const keys = [...new Set((values.match(/[A-Za-z_][A-Za-z0-9_]*/g) || []).filter(k => k.toLowerCase() !== 'and'))];
  if (!keys.length || keys.length > 20 || keys.some(k => k.length > 64)) return null;
  const start = offset + list.index;
  return { keys, text: subjectText.slice(0, start) + ' '.repeat(list[0].length) + subjectText.slice(start + list[0].length) };
}

export function walletQuestionText(question) {
  const text = walletFormat(question)?.text ?? String(question);
  // Numeric/numerical immediately before "balance" describes its representation.
  // Normalize only that bounded grammar position; structured token selectors,
  // wallet/network/block identities and following asset units remain untouched.
  return text.replace(/\b(?:numeric|numerical)\s+balance\b/ig, 'balance');
}

export function walletJsonSummary(body, question) {
  const format = walletFormat(question);
  if (!format) return null;
  const values = Object.assign(Object.create(null), body, {
    nonce: body.transaction_count,
    block_number: body.block,
    // Native ETH aliases must never relabel an ERC-20 or another native coin.
    balance_wei: body.token === null && body.token_symbol === 'ETH' ? body.balance_raw : null,
    balance_eth: body.token === null && body.token_symbol === 'ETH' ? body.balance : null
  });
  const answer = Object.create(null);
  for (const key of format.keys) {
    // Summary/confidence are not independent facts and recursive summaries are
    // excluded. Unavailable/unrecognized facts stay null, never zero or guessed.
    answer[key] = key !== 'summary' && Object.hasOwn(values, key) && values[key] !== undefined ? values[key] : null;
  }
  return JSON.stringify(answer);
}
