// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Normalize factual request wording before exact identity-bound retrieval.
// These rules contain no entities, source values or answer text.
import {researchQuery as retrieve} from './multi_doi_findings.mjs';
import {structuredRequest} from './structured_relations.mjs';
import {relationRequest} from './encyclopedic_relations.mjs';
import {factualPresentation} from './factual_presentation.mjs';

export function factualRequest(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  const unchanged = {question, retrieval_question:question, normalizations:[]};
  // DOI/title-bound and scientific requests keep their established grammar.
  if (/https?:|\b(?:DOI|PMID|PMC\d+|arxiv)\b|["“”]/i.test(question)) return unchanged;
  let retrieval = question;
  const normalizations = [];
  const courtesy = retrieval.match(/^(?:(?:can|could|would)\s+you\s+(?:please\s+)?(?:tell\s+me\s+)?|(?:please\s+)?tell\s+me\s+|please\s+)(?=(?:who|when|what|on\s+what\s+date)\b)/i);
  if (courtesy) {
    retrieval = retrieval.slice(courtesy[0].length);
    normalizations.push('leading_factual_courtesy');
  }
  // Only equivalent relation wording is normalized. Molecular/empirical formula,
  // first discovery, sole authorship and year-only questions are not synonyms.
  const rules = [
    [/^What is the atomic number (?:of|for) the element ([\p{L}]+)[?!.]*$/iu, m => `What is the atomic number of ${m[1]}?`, 'atomic_number_element_prefix'],
    [/^What is the atomic number for (.+?)[?!.]*$/i, m => `What is the atomic number of ${m[1]}?`, 'atomic_number_for'],
    [/^What is (.+?)['’]s atomic number[?!.]*$/i, m => `What is the atomic number of ${m[1]}?`, 'atomic_number_possessive'],
    [/^What is the chemical symbol of (.+?)[?!.]*$/i, m => `What is the chemical symbol for ${m[1]}?`, 'chemical_symbol_of'],
    [/^On what date was (.+?) born[?!.]*$/i, m => `When was ${m[1]} born?`, 'birth_date_question'],
    [/^On what date did (.+?) die[?!.]*$/i, m => `When did ${m[1]} die?`, 'death_date_question'],
    [/^Who is the author of (.+?)[?!.]*$/i, m => `Who wrote ${m[1]}?`, 'authorship_question']
  ];
  for (const [pattern, render, name] of rules) {
    const m = retrieval.match(pattern);
    if (m) {retrieval = render(m); normalizations.push(name); break;}
  }
  const factual = factualPresentation(retrieval).retrieval_question;
  if (!normalizations.length || !(structuredRequest(factual) || relationRequest(factual))) return unchanged;
  return {question, retrieval_question:retrieval, normalizations};
}

export async function researchQuery(raw) {
  const plan = factualRequest(raw);
  if (!plan.normalizations.length) return retrieve(raw);
  const result = await retrieve(plan.retrieval_question);
  return {...result, question:plan.question,
    request_interpretation:{...result.request_interpretation,
      retrieval_question:result.request_interpretation?.retrieval_question || plan.retrieval_question,
      factual_request_normalizations:plan.normalizations,
      factual_request_scope:'Leading courtesy words and complete equivalent factual relation wording are normalized only when the entire remaining request matches an existing exact factual grammar. The subject, relation, dates, qualifiers, primary identity checks, intact source quotations and source values are retained.'}};
}
