// Exact-height request parsing. No source values or evaluation examples here.
export const PARSER_VERSION = '3.4.0';
const fail = code => { throw new Error(code); };
const parseInteger = token => {
  if (!/^(0|[1-9][0-9]{0,8}|[1-9][0-9]{0,2}(?:,[0-9]{3}){1,2})$/.test(token)) fail('invalid_block_height');
  const n = Number(token.replaceAll(',', ''));
  if (!Number.isSafeInteger(n) || n > 100000000) fail('invalid_block_height');
  return n;
};

// A flat JSON output shape is a formatting instruction, not an unfilled input.
// Accept only known answer fields with null or their actual type as placeholders,
// immediately following an explicit JSON response instruction. Literal values,
// nested objects, unknown fields and unresolved input templates are not masked.
const outputTypes = {
  block_height:'integer', hashprice_sats_per_ph_day:'number', hashrate_eh_s:'number',
  hashprice_usd_per_ph_day:'number', difficulty:'number', block_reward_sats:'integer',
  subsidy_sats:'integer', fees_sats:'integer', summary:'string', block_hash:'string',
  block_time:'string', as_of:'string', confidence:'number', source:'string'
};
function heightParsingText(question) {
  return question.replace(/\{[^{}]*\}/g, (fragment, offset) => {
    const prefix = question.slice(0, offset);
    if (!/\b(?:return|respond|answer|output|format)\b[^{}.!?;]{0,100}\bjson\b[^{}.!?;]{0,100}[:\s]*$/i.test(prefix)) return fragment;
    let shape;
    try { shape = JSON.parse(fragment); } catch { return fragment; }
    const entries = Object.entries(shape);
    if ((fragment.match(/(?:^|[,{])\s*"(?:[^"\\]|\\.)*"\s*:/g) || []).length !== entries.length) return fragment;
    if (!entries.length || !entries.every(([key, value]) =>
      Object.hasOwn(outputTypes, key) && (value === null || value === outputTypes[key]))) return fragment;
    return ' '.repeat(fragment.length);
  });
}

export function requestedHeight(url) {
  const explicit = url.searchParams.getAll('block_height'), heights = [];
  if (explicit.length > 1) fail('duplicate_block_height');
  if (explicit.length) {
    // The canonical integer query does not allow grouping separators.
    if (!/^(0|[1-9][0-9]{0,8})$/.test(explicit[0])) fail('invalid_block_height');
    heights.push(parseInteger(explicit[0]));
  }
  const path = url.pathname.replace(/\/+$/, ''), questions = [];
  if (path !== '/hashprice') {
    const suffix = decodeURIComponent(path.slice('/hashprice/'.length));
    if (/^[+#\-0-9]/.test(suffix)) heights.push(parseInteger(suffix.replace(/^#/, '')));
    else questions.push(suffix);
  }
  for (const key of ['question', 'query', 'q']) {
    const values = url.searchParams.getAll(key);
    if (values.length > 1) fail('duplicate_question');
    questions.push(...values);
  }
  for (const originalQuestion of questions) {
    if (originalQuestion.length > 1024) fail('question_too_long');
    if (/\b(ethereum|litecoin|dogecoin|bitcoin\s+cash|bch|ltc|testnet|signet)\b/i.test(originalQuestion)) fail('unsupported_network');
    const question = heightParsingText(originalQuestion);
    if (/[{}]|%7b|%7d/i.test(question)) fail('unfilled_template');
    // "Block height of N" names the same explicit height as "block height N".
    // Consume only a complete connector; validate the entire numeric token below.
    const expressions = [/\b(?:block(?:\s+(?:height|number|no\.?))?|height)\b\s*(?:of\s+)?(?:[:=]\s*)?#?\s*([+\-]?\d[^\s?!;]*)/gi];
    // This is the published intent questionTemplate, scoped to Bitcoin hashprice.
    if (/\b(bitcoin|btc)\b/i.test(question) && /\bhash\s*price\b/i.test(question)) {
      expressions.push(/\b(?:at|as\s+of)\s*(?:[:=]\s*)?#?\s*([+\-]?\d[^\s?!;]*)/gi);
    }
    let found = false;
    for (const expression of expressions) {
      for (const match of question.matchAll(expression)) {
        // Only sentence delimiters are removed; no scientific notation, suffix,
        // decimal fraction, malformed comma grouping or range can be truncated.
        const token = match[1].replace(/\)$/, '').replace(/[.,:]$/, '');
         heights.push(parseInteger(token)); found = true;
        // A range/list must continue this height expression. An unrelated
        // "to 6 decimal places" instruction is not a second block height.
        const continuation = question.slice(match.index + match[0].length);
        if (/^\s*(?:[,)]\s*)?(?:and|or|to|through)\s*#?\s*[+\-]?\d/i.test(continuation)) fail('ambiguous_block_heights');
      }
    }
    if (!found && /\b(block|height|historical|was|backtest|yesterday|last\s+(?:week|month)|\d{4}-\d{2}-\d{2})\b/i.test(question)) fail('explicit_block_height_required');
  }
  const distinct = [...new Set(heights)];
  if (distinct.length > 1) fail('conflicting_block_heights');
  return distinct.length ? distinct[0] : null;
}
