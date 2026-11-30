// Exact evidence-request preambles and citation-display instructions are request
// grammar, not scientific title/abstract terms. Preserve every substantive tail.
import { researchQuery as retrieve } from './research.mjs';

export function evidencePresentation(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = { question, retrieval_question: question, evidence_preamble: null };
  // Identity-bound, quoted and reference requests keep their original semantics.
  if (/\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  // A courtesy modal is consumed only together with a complete supported
  // evidence-request preamble. Scientific ability/causality questions bypass it.
  const prefix = question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:(?:summarize|summarise|review)\s+(?:the\s+)?(?:(?:research|scientific)\s+)?evidence\s+(?:on|about|for)|(?:give|provide)\s+(?:an\s+overview|a\s+summary)\s+of\s+(?:the\s+)?(?:(?:research|scientific)\s+)?evidence\s+(?:on|about|for)|explain\s+what\s+(?:the\s+)?(?:research\s+)?evidence\s+says\s+about|what\s+does\s+(?:the\s+)?(?:research\s+)?evidence\s+tell\s+us\s+about)\s+/i);
  if (!prefix) return unchanged;
  const topic = question.slice(prefix[0].length);
  if (!topic.trim() || !/[\p{L}\p{N}]/u.test(topic)) return unchanged;
  return { question, retrieval_question: 'What does research evidence say about ' + topic,
    evidence_preamble: prefix[0].trim() };
}

// Original deployed g28 citation grammar is retained byte-for-byte in this function.
export function researchPresentation(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = { question, retrieval_question: question, cite_sources: false };
  if (!/^(?:what|how|why|does|do|is|are|can|could|whether|explain|describe)\b/i.test(question) ||
      /\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  const directive = question.match(/[.?!;]\s*(?:please\s+)?(?:cite\s+(?:(?:the|your)\s+)?sources|(?:include|provide|show)\s+(?:sources|source\s+(?:urls|links)|links\s+to\s+the\s+sources|references))[.!?]*$/i);
  if (!directive) return unchanged;
  const end = directive.index + (/[.?!]/.test(question[directive.index]) ? 1 : 0);
  const retrieval_question = question.slice(0, end).trim();
  if (!retrieval_question || !/\b(?:evidence|trials?|meta[- ]?analys[ie]s|studies|efficacy|risk|mortality|affect|improve|reduce|increase|cause|prevent|associated|compared|versus)\b/i.test(retrieval_question)) return unchanged;
  return { question, retrieval_question, cite_sources: true, instruction: question.slice(directive.index + 1).trim() };
}

// Strip only a complete, delimited, whitelisted presentation instruction. A
// scientific/source/date restriction is never partially consumed. Identifier and
// quoted-title requests bypass this grammar, just as in the existing wrappers.
export function answerPresentation(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = { question, retrieval_question: question, answer_instructions: [] };
  if (/\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  const scientific = /\b(?:evidence|trials?|meta[- ]?analys[ie]s|studies|efficacy|risk|mortality|affect|improve|reduce|increase|cause|prevent|associated|compared|versus)\b/i;
  const grammar = /[.?!;]\s*(?:please\s+)?(?:answer\s+in\s+(?:one\s+paragraph|plain\s+text)|(?:return|provide|give)\s+(?:the\s+)?answer\s+as\s+JSON|(?:return|provide|give)\s+a\s+(?:one[- ]paragraph|concise|short|brief)\s+answer|respond\s+in\s+plain\s+text|keep\s+(?:the\s+)?answer\s+brief|use\s+bullet\s+points)[.!?]*$/i;
  let retrieval_question = question;
  const answer_instructions = [];
  // Repeated exact directives may compose with the existing citation grammar.
  // If the bounded parser cannot consume the entire presentation tail, retrieve
  // the original question, rather than quietly dropping only one restriction.
  for (let n = 0; n < 4; n++) {
    const directive = retrieval_question.match(grammar);
    if (!directive) break;
    const end = directive.index + (/[.?!]/.test(retrieval_question[directive.index]) ? 1 : 0);
    const next = retrieval_question.slice(0, end).trim();
    if (!scientific.test(next)) return unchanged;
    answer_instructions.unshift(retrieval_question.slice(directive.index + 1).trim());
    retrieval_question = next;
  }
  if (!answer_instructions.length || grammar.test(retrieval_question)) return unchanged;
  return { question, retrieval_question, answer_instructions };
}

async function originalResearchQuery(raw) {
  const evidence = evidencePresentation(raw);
  const parsed = researchPresentation(evidence.retrieval_question);
  const result = await retrieve(parsed.retrieval_question);
  if (evidence.evidence_preamble) {
    return { ...result, question: evidence.question,
      brief_limitation: result.brief_limitation || 'The bounded brief is a single source excerpt and may supply only background; the full attributed evidence and its limitations appear in the answer.',
      request_interpretation: {
      retrieval_question: parsed.retrieval_question,
      evidence_request_preamble: evidence.evidence_preamble,
      ...(parsed.cite_sources ? { citation_instruction: parsed.instruction } : {}),
      scope: 'Only an exact evidence-request preamble and optional exact citation-display instruction were normalized. The complete scientific topic, constraints, source permissions and quotations are retained; no generalized conclusion or synthetic summary is inferred.'
    } };
  }
  if (!parsed.cite_sources) return result;
  return { ...result, question: parsed.question, request_interpretation: {
    retrieval_question: parsed.retrieval_question,
    citation_instruction: parsed.instruction,
    scope: 'Only an exact trailing citation-display instruction was excluded from scientific retrieval; source citations and complete quotations are retained.'
  } };
}

export async function researchQuery(raw) {
  // Handle trailing citation requests first so either order composes with answer
  // formatting. Leave all original no-format paths exactly as deployed.
  const citation = researchPresentation(evidencePresentation(raw).retrieval_question);
  let format = answerPresentation(raw);
  if (!format.answer_instructions.length && citation.cite_sources) {
    const inner = answerPresentation(citation.retrieval_question);
    if (inner.answer_instructions.length) format = { ...inner, question: String(raw).normalize('NFC').replace(/\s+/g, ' ').trim() };
  }
  if (!format.answer_instructions.length) return originalResearchQuery(raw);
  const result = await originalResearchQuery(format.retrieval_question);
  return { ...result, question: format.question,
    brief_limitation: result.brief_limitation || 'The bounded brief is a single source excerpt and may supply only background; the full attributed evidence and its limitations appear in the answer.',
    request_interpretation: {
      ...result.request_interpretation,
      retrieval_question: result.request_interpretation?.retrieval_question || format.retrieval_question,
      answer_format_instructions: format.answer_instructions,
      ...(citation.cite_sources ? { citation_instruction: citation.instruction } : {}),
      response_contract: 'Native JSON envelope with plain-text answer and structured source excerpts; complete quotations and scientific qualifications are retained, including when a concise answer is requested.',
      scope: 'Only exact delimited answer-format instructions, supported evidence preambles and source-citation instructions are excluded from scientific retrieval. No scientific topic, population, date or source restriction is removed and no finding is rewritten.'
    } };
}
