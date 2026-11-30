// Source counts constrain retrieval, not article vocabulary. A suffix is only
// consumed when it is a complete request directive; the scientific tail stays.
const numbers = {one:1, two:2, three:3, four:4, five:5, six:6};
export function sourceCountDirective(question) {
  const unchanged = {retrieval_question:question, requested_source_count:null};
  if (/\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  const separate = question.match(/[.?!;]\s*(?:please\s+)?(?:use|include|cite|draw\s+on|base\s+(?:the\s+)?(?:answer|synthesis)\s+on)\s+(?:exactly\s+)?(\d+|one|two|three|four|five|six)\s+(?:distinct\s+)?(?:sources|studies|articles|papers)[.!?]*$/i);
  // "using exactly two sources" is an unambiguous terminal count instruction.
  // Require exactly: bare "using two studies" can describe an experiment.
  // Unsupported numeric counts reach the same rejection as separate directives.
  const inline = question.match(/\s+using\s+exactly\s+(\d+|one|two|three|four|five|six)\s+(?:distinct\s+)?(?:sources|studies|articles|papers)[.!?]*$/i);
  const m = separate || inline;
  if (!m) return unchanged;
  const n = numbers[m[1].toLowerCase()] ?? Number(m[1]);
  if (!Number.isInteger(n) || n < 1 || n > 6) throw new TypeError('Supply a source count from one to six; the bounded primary checks do not truncate a larger request.');
  const end = m.index + (separate && /[.?!]/.test(question[m.index]) ? 1 : 0);
  const retrieval_question = question.slice(0,end).trim();
  if (!/[\p{L}\p{N}]/u.test(retrieval_question)) throw new TypeError('Supply the scientific subject before the source count.');
  return {retrieval_question,requested_source_count:n,source_count_instruction:m[0].trim()};
}
