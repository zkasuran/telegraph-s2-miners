// Bounded request grammar over the downloaded production implementation.
// Preambles describe the requested operation, not required article vocabulary.
import { researchQuery as retrieve } from './research_presentation.mjs';

export function researchRequest(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = {question, retrieval_question: question, research_preamble: null};
  // Courtesy words are request grammar, not part of a concept's name. Consume
  // the unhandled "would you" form only before a supported descriptive operation.
  // "Can/could you" and "please" already work downstream. Keep the complete
  // topic/constraint tail; identifier-bound requests retain their own grammar.
  if (!/\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) {
    const courtesy = question.match(/^would\s+you\s+(?:please\s+)?(?=(?:explain|define|describe|tell\s+me\s+about)\s+\S)/i);
    if (courtesy) return {question, retrieval_question: question.slice(courtesy[0].length),
      research_preamble: courtesy[0].trim(), request_operation: 'descriptive_request'};
  }
  // An authors-as-subject finding request is not an author-list lookup. Require
  // the complete request to identify just one DOI; compound metadata, scientific
  // constraints, quoted identities and multi-work requests retain their grammar.
  const finding = question.match(/^what\s+(?:did|do)\s+(?:the\s+)?authors\s+(?:conclude|find|report|observe)\s+(?:in|for)\s+(?:doi\s*:?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?10\.\d{4,9}\/[^\s"<>]+[.!?]*$/i);
  if (finding && (question.match(/\b10\.\d{4,9}\//g) || []).length === 1) {
    return {question, retrieval_question: question.replace(/\b(?:the\s+)?authors\b/i, 'the identified paper'),
      research_preamble: finding[0], request_operation: 'doi_primary_findings'};
  }
  // Identifiers and quoted titles have their own identity-bound grammar.
  if (/\b10\.\d{4,9}\/|\b(?:PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  // "Please research X" is a request to retrieve evidence, not encyclopedia
  // vocabulary. Bare "Research X" uses the same operation, except common noun
  // phrases and statements about research itself, which retain their semantics.
  const imperative = question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?research\s+/i);
  if (imperative) {
    const topic = question.slice(imperative[0].length);
    if (/[\p{L}\p{N}]/u.test(topic) &&
        !/^(?:methods?|methodology|ethics|design|questions?|proposals?|projects?|funding|integrity|and\s+development|in|on|of|for|into|about|is|was|has|shows|suggests)\b/i.test(topic))
      return {question, retrieval_question: 'What does research evidence say about ' + topic,
        research_preamble: imperative[0].trim(), request_operation: 'imperative_evidence_retrieval'};
  }
  const discovery = question.match(/^(?:can|could|would)\s+you\s+(?:please\s+)?(?=(?:find|search(?:\s+for)?|list|locate|suggest)\s+)/i);
  if (discovery) return {question, retrieval_question: question.slice(discovery[0].length),
    research_preamble: discovery[0].trim(), request_operation: 'bibliographic_discovery'};
  const overview = question.match(/^(?:(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:give|provide)\s+(?:me\s+)?(?:a\s+)?research\s+overview\s+(?:of|on|about)|what\s+have\s+(?:research\s+)?studies\s+found\s+(?:on|about))\s+/i);
  const prefix = overview ||
    question.match(/^(?:what\s+(?:does\s+(?:the\s+)?(?:(?:scientific\s+)?literature|published\s+research|research)\s+(?:say|report)|do\s+(?:research\s+)?studies\s+(?:say|report|show)|are\s+(?:the\s+)?research\s+findings|conclusions\s+have\s+studies\s+drawn)\s+(?:on|about)|(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?summari[sz]e\s+(?:the\s+)?research(?:\s+evidence)?\s+(?:on|about))\s+/i);
  if (!prefix) return unchanged;
  const topic = question.slice(prefix[0].length);
  if (!topic.trim() || !/[\p{L}\p{N}]/u.test(topic)) return unchanged;
  return {question, retrieval_question: 'What does research evidence say about ' + topic,
    research_preamble: prefix[0].trim(), ...(!overview ? {expanded_evidence_preamble: true} : {})};
}

export async function researchQuery(raw) {
  const parsed = researchRequest(raw);
  if (!parsed.research_preamble) return retrieve(raw);
  const result = await retrieve(parsed.retrieval_question);
  return {...result, question: parsed.question,
    request_interpretation: {...result.request_interpretation,
      retrieval_question: result.request_interpretation?.retrieval_question || parsed.retrieval_question,
      research_request_preamble: parsed.research_preamble,
      ...(parsed.request_operation ? {request_operation: parsed.request_operation} : {}),
        scope: parsed.request_operation === 'imperative_evidence_retrieval' ?
          'Only a complete leading research imperative and optional courtesy words were normalized to an evidence request. The complete topic, scientific, population, source and date constraints are retained. Existing primary identity, permission and intact-excerpt checks apply; no findings or consensus are generated.' :
          parsed.request_operation === 'doi_primary_findings' ?
         'A complete single-DOI authors-as-subject finding request is routed to the existing licensed primary-abstract lookup instead of an author-list projection. The exact DOI and requested finding operation are retained. Full attributed source sections, identity and permission checks remain intact; no conclusion is inferred from bibliographic metadata.' :
         parsed.request_operation === 'descriptive_request' ?
         'Only leading courtesy words before a supported explain, define, describe or tell-me-about operation were removed. The complete operation and topic, scientific, population, source and date constraints are retained; the existing source lookup, permissions and intact quotations are unchanged.' :
         parsed.request_operation ?
        'Only the leading polite modal request was removed before the existing discovery operation. The complete operation, counts, topic, population, source, access, type, ordering and date constraints remain intact. Bibliographic records are projected from fetched public sources, not inferred findings.' :
        parsed.expanded_evidence_preamble ?
        'Only an exact literature-report, research-summary or studies-finding request prefix was normalized. The complete topic and scientific, population, source and date constraints remain in the retrieval question. Complete attributed source excerpts are retained; no synthetic finding or generalized verdict is inferred.' :
        'Only an exact research-overview or studies-found request prefix was normalized. The complete topic and scientific, population, source and date constraints remain in the retrieval question. Complete attributed source excerpts are retained; no synthetic finding or generalized verdict is inferred.'}};
}
