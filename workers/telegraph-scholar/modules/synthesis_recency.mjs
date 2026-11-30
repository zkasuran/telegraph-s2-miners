// Request syntax only: recency findings instructions must not become article
// keywords. Preserve the recency marker and every substantive word in the tail.
import { synthesisRequest } from './synthesis.mjs';
import { researchSynthesis as ordinarySynthesis } from './synthesis_operation.mjs';

export function recencyFindingsRequest(raw) {
  const original = synthesisRequest(raw).question;
  const prefix = original.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?(recent|latest|newest)\s+(?:(?:key|main)\s+)?(?:(?:research|scientific)\s+)?findings\s+(?:from\s+(?:multiple\s+)?studies\s+)?(?:on|about|for|regarding|concerning)(?:\s+|$)/i);
  if (!prefix) return null;
  const subject = original.slice(prefix[0].length);
  if (!subject.trim() || !/[\p{L}\p{N}]/u.test(subject))
    throw new TypeError('Supply the subject after the synthesis instruction.');
  const recency = prefix[1].toLowerCase();
  return {question: original, operation_prefix: prefix[0].trim(), subject,
    recency_instruction: recency,
    normalized_question: 'Synthesize ' + recency + ' research evidence on ' + subject};
}

export async function researchSynthesis(raw) {
  const parsed = recencyFindingsRequest(raw);
  if (!parsed) return ordinarySynthesis(raw);
  const value = await ordinarySynthesis(parsed.normalized_question);
  return {...value, question: parsed.question,
    request_interpretation: {...value.request_interpretation, question: parsed.question,
      synthesis_preamble: parsed.operation_prefix,
      recency_findings_normalization: {
        method: 'Complete anchored recency-findings request grammar; no scientific content rewritten.',
        operation_prefix: parsed.operation_prefix, recency_instruction: parsed.recency_instruction,
        subject_preserved_verbatim: parsed.subject, normalized_question: parsed.normalized_question}}};
}
