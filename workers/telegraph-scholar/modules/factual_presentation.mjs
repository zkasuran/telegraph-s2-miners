// Display instructions are not an entity name. Normalize only a complete tail
// attached to a factual operation already recognized by the production graph.
import {researchQuery as retrieve} from './research_identifiers.mjs';
import {structuredRequest} from './structured_relations.mjs';
import {relationRequest} from './encyclopedic_relations.mjs';

export function factualPresentation(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = {question, retrieval_question:question, display_instructions:[]};
  // Quoted identities and identifier-bound requests retain their own grammar.
  if (/https?:|\b(?:DOI|PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  const grammar = /[.?!;]\s*(?:please\s+)?(?:answer\s+in\s+(?:one\s+paragraph|plain\s+text)|respond\s+in\s+plain\s+text|(?:return|provide|give)\s+(?:the\s+)?answer\s+as\s+JSON|(?:return|provide|give)\s+a\s+(?:one[- ]paragraph|concise|short|brief)\s+answer|keep\s+(?:the\s+)?answer\s+brief|cite\s+(?:(?:the|your)\s+)?sources|(?:include|provide|show)\s+(?:sources|source\s+(?:urls|links)|links\s+to\s+the\s+sources))[.!?]*$/i;
  let retrieval_question = question;
  const display_instructions = [];
  for (let n = 0; n < 4; n++) {
    const directive = retrieval_question.match(grammar);
    if (!directive) break;
    display_instructions.unshift(retrieval_question.slice(directive.index + 1).trim());
    // Keep the question's punctuation, but not a presentation-only semicolon.
    retrieval_question = retrieval_question.slice(0, directive.index +
      (/[.?!]/.test(retrieval_question[directive.index]) ? 1 : 0)).trim();
  }
  // Validate after consuming the entire bounded tail. Extra scientific, temporal,
  // source or formatting constraints cannot be discarded piecemeal.
  if (!display_instructions.length || grammar.test(retrieval_question) ||
      !(structuredRequest(retrieval_question) || relationRequest(retrieval_question))) return unchanged;
  return {question, retrieval_question, display_instructions};
}

export async function researchQuery(raw) {
  const parsed = factualPresentation(raw);
  if (!parsed.display_instructions.length) return retrieve(raw);
  const result = await retrieve(parsed.retrieval_question);
  return {...result, question:parsed.question,
    request_interpretation:{...result.request_interpretation,
      retrieval_question:parsed.retrieval_question,
      factual_display_instructions:parsed.display_instructions,
      response_contract:'Native JSON envelope, plain-text factual paragraph and bounded brief, with complete source citations and qualifications retained.',
      presentation_scope:'Only complete delimited display instructions were excluded from an already supported exact factual lookup. The original question is retained. No entity, property, source value, date, calendar, qualifier, identity check or quotation is changed.'}};
}
