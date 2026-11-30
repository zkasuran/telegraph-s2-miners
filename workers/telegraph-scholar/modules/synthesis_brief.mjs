// Bounded source extraction, not scientific rewriting. A short methods sentence
// is not a findings answer. All accepted prose remains one complete source sentence.
import { queryTerms, covers, compactTopic } from './synthesis_findings.mjs';
const generic = new Set('the a an of on in for and or to is are was were with without study studies research evidence review systematic meta analysis effect effects findings results conclusion conclusions clinical trial trials'.split(' '));
const terms = value => [...new Set(String(value || '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(w => w && !generic.has(w)))];

export function synthesisBrief(findings, text, question = '') {
  const subjectTerms = queryTerms(question);
  const candidates = [];
  for (let index = 0; index < findings.length; index++) {
    const study = findings[index], titleTerms = terms(study.title);
    const sentences = text(study.conclusion).split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/);
    for (let position = 0; position < sentences.length; position++) {
      const sentence = sentences[position];
      if ([...sentence].length > 80 || !/[.!?]["')]*$/.test(sentence)) continue;
      // A bounded field must not turn a sample-specific number into an unscoped
      // quantity. Numeric results remain in the full attributed excerpt.
      if (/\d/.test(sentence)) continue;
      // Article-title overlap alone can select unrelated background (e.g. a
      // diabetes sentence for an intermittent-fasting question). Require the
      // requested subject too, without rewriting any scientific text.
      // DOI-only requests have no lexical topic; the caller leaves it empty.
      if (subjectTerms.length && (!covers(sentence, subjectTerms) ||
          !compactTopic(sentence, subjectTerms))) continue;
      // Exclude methodology, registration, metadata and sentences whose subject
      // requires the preceding sentence. Never shorten qualifications or effects.
      if (/\b(?:assessed|evaluated|searched|registered|registration|protocol|reviewed|investigated|examined|conducted|collected|measured|calculated|objective|purpose|screening|eligibility|database|databases|funding|supplementary|copyright|doi number)\b/i.test(sentence) ||
          /^(?:["'(]*)(?:It|They|This|These|Those|We|Our|Here)\b/i.test(sentence)) continue;
      const words = new Set(terms(sentence));
      const overlap = titleTerms.filter(w => words.has(w)).length;
      if (!overlap) continue;
      candidates.push({sentence, source_index: index + 1, source_url: study.url,
        excerpt_kind: study.excerpt_kind, position, overlap});
    }
  }
  candidates.sort((a, b) => Number(b.excerpt_kind === 'primary_abstract_conclusion') -
    Number(a.excerpt_kind === 'primary_abstract_conclusion') || b.overlap - a.overlap ||
    a.source_index - b.source_index || a.position - b.position);
  const chosen = candidates[0];
  return chosen ? {brief: chosen.sentence, brief_source_index: chosen.source_index,
    brief_source_url: chosen.source_url, brief_extraction: subjectTerms.length ?
      'Complete source sentence with requested-topic coverage; no scientific paraphrase or truncation.' :
      'Complete source sentence; no scientific paraphrase or truncation.',
    brief_complete: false,
    brief_limitation: 'The brief quotes one source sentence; the full cross-source findings and qualifications remain in answer.'} :
    {brief: 'See the cited findings from ' + findings.length + ' verified source' + (findings.length===1 ? '' : 's') + '; this brief is incomplete.',
      brief_source_index: null, brief_source_url: null, brief_complete: false,
      brief_extraction: 'Source-count and response-scope statement only; no scientific answer was generated.',
      brief_limitation: 'No complete, relevant non-methods source sentence was selected within 80 characters; consult the attributed findings.'};
}
