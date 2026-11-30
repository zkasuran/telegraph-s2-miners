// Supplied source excerpts are checked against fetched primary text, never used
// as an authority themselves. Ordinary requests retain the existing route.
import { researchSynthesis as ordinarySynthesis } from './synthesis_recency.mjs';

const normalized = value => String(value).normalize('NFC').replace(/\s+/g, ' ').trim();
const PREFIX = /^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?(?:following\s+|these\s+)(?:(?:source|sourced|article)\s+)?excerpts\s*:\s*/i;

export function suppliedExcerpts(raw) {
  const question = String(raw ?? '').normalize('NFC').trim();
  const prefix = question.match(PREFIX);
  if (!prefix) return null;
  // A bounded off-chain supplied-text input. The ordinary 2048-byte limit and
  // all scientific constraint handling are unchanged for ordinary questions.
  if (new TextEncoder().encode(question).length > 8192)
    throw new TypeError('Supplied-excerpt question exceeds 8192 UTF-8 bytes.');
  let values;
  try { values = JSON.parse(question.slice(prefix[0].length)); }
  catch (_) { throw new TypeError('After the supplied-excerpt instruction, provide a complete JSON array of DOI/excerpt objects; no trailing constraint is discarded.'); }
  if (!Array.isArray(values) || values.length < 2 || values.length > 6)
    throw new TypeError('Supply two to six distinct DOI/excerpt objects.');
  const excerpts = values.map(value => {
    if (!value || Array.isArray(value) || typeof value !== 'object' ||
        Object.keys(value).length !== 2 || !Object.hasOwn(value, 'doi') || !Object.hasOwn(value, 'excerpt') ||
        typeof value.doi !== 'string' || typeof value.excerpt !== 'string')
      throw new TypeError('Each source must contain only the string fields doi and excerpt.');
    const doi = value.doi.trim().toLowerCase(), excerpt = normalized(value.excerpt);
    if (!/^10\.\d{4,9}\/[^\s,"<>]+$/.test(doi) || !excerpt || !/[.!?]["')]*$/.test(excerpt))
      throw new TypeError('Supply a DOI and a nonempty complete source-sentence excerpt.');
    return {doi, excerpt};
  });
  if (new Set(excerpts.map(p => p.doi)).size !== excerpts.length)
    throw new TypeError('Each supplied source must have a distinct DOI.');
  return {question, excerpts, source_question: 'Synthesize findings from ' + excerpts.map(p => p.doi).join(', ')};
}

export async function researchSynthesis(raw) {
  const supplied = suppliedExcerpts(raw);
  if (!supplied) return ordinarySynthesis(raw);
  // Resolve only DOI identities through the existing exact-work route. It
  // verifies primary PMCID/DOI/title, CC BY permission, full main-abstract text,
  // and independent Crossref bibliography. No user URL is fetched.
  const value = await ordinarySynthesis(supplied.source_question);
  const verification = supplied.excerpts.map((p, index) => {
    const study = value.studies[index];
    const corroborated = value.verification.some(v => v.doi === p.doi &&
      v.doi_agrees && v.title_agrees && v.year_agrees);
    if (study?.doi !== p.doi || !corroborated ||
        !normalized(study.conclusion).includes(p.excerpt))
      throw new TypeError('Supplied excerpt for ' + p.doi + ' does not match the independently verified primary abstract excerpt; no supplied claim was accepted.');
    return {doi: p.doi, source_index: index + 1, source_url: study.url,
      matches_primary_excerpt: true,
      method: 'Exact contiguous source text after NFC and whitespace normalization; scientific words and numbers are not rewritten.'};
  });
  return {...value, question: supplied.question,
    request_interpretation: {...value.request_interpretation, question: supplied.question,
      supplied_excerpts: {source_count: supplied.excerpts.length, verification,
        scope: 'Every supplied excerpt matches the fetched, licensed primary abstract excerpt for its DOI. The answer retains the complete verified source excerpt as context; no cross-study consensus is generated.'}}};
}
