// Share the existing licensed exact-article retrieval path for complete multi-DOI
// findings requests. No scientific text, bibliography, or verdict is generated.
import {researchQuery as ordinaryQuery} from './factual_presentation.mjs';
import {researchSynthesis} from './synthesis_operation.mjs';

const normalize = value => String(value).normalize('NFC').replace(/\s+/g,' ').trim();
function invalid(message) {
  const error=new Error(message);error.name='InvalidResearchRequest';throw error;
}

export function multiDoiFindingsRequest(raw) {
  const question=normalize(raw);
  const interrogative=question.match(/^what\s+do\s+(?:the\s+)?(?:studies|papers|articles)\s+(?:with|identified\s+by)\s+(.+?)\s+(?:conclude|find|report)[.!?]*$/i);
  const imperative=question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:give|provide|list)\s+(?:the\s+)?(?:findings|conclusions)\s+from\s+(.+?)[.!?]*$/i);
  const match=interrogative || imperative;
  if (!match) return null;
  // Parse the entire identifier list. Unsupported title, source, date, population,
  // effect, formatting or comparison constraints remain in the ordinary route.
  let list=match[1].replace(/^DOIs\s*:?\s*/i,'').replace(/[.!?]+$/,'');
  const atom='(?:(?:DOI\\s*:?\\s*)|(?:https?:\\/\\/(?:dx\\.)?doi\\.org\\/))?10\\.\\d{4,9}\\/[^\\s,;"<>!?]+';
  const grammar=new RegExp('^'+atom+'(?:(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)'+atom+')+$','i');
  if (!grammar.test(list)) return null;
  const dois=[...list.matchAll(/10\.\d{4,9}\/[^\s,;"<>!?]+/gi)].map(m=>m[0].toLowerCase());
  if (dois.length<2 || dois.length>4) return null;
  if (new Set(dois).size!==dois.length) invalid('Multi-paper findings require distinct DOI identities.');
  return {question,dois,source_question:'Synthesize findings from '+dois.join(', ')};
}

export async function researchQuery(raw) {
  const plan=multiDoiFindingsRequest(raw);
  if (!plan) return ordinaryQuery(raw);
  const value=await researchSynthesis(plan.source_question);
  const complete=value.studies?.length===plan.dois.length && value.studies.every((p,i)=>
    p.doi===plan.dois[i] && p.conclusion && p.permission_text &&
    value.verification.some(v=>v.doi===p.doi && v.doi_agrees && v.title_agrees && v.year_agrees));
  if (!complete) {
    const error=new Error('Not every requested DOI passed the existing primary permission, exact identity and independent bibliographic checks.');
    error.reads=value.source_reads || [];throw error;
  }
  return {...value,intent:'RESEARCH_QUERY_GENERAL',question:plan.question,
    status:'multi_doi_primary_findings',
    request_interpretation:{...value.request_interpretation,question:plan.question,
      request_operation:'multi_doi_primary_findings',requested_dois:plan.dois,
      retrieval_question:plan.source_question,
      scope:'Complete two-to-four-DOI findings requests share the existing exact-work primary-article retrieval. Every requested DOI, source excerpt, permission and Crossref identity check is retained in order. The answer contains source-specific findings, not an inferred comparison, pooled effect or consensus.'}};
}
