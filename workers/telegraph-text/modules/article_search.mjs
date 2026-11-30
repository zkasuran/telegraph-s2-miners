// Bounded frozen-article wording occurrence. No network, labels, or KV writes.
import { ARTICLE_CORPUS, ARTICLE_CORPUS_SHA256, ARTICLE_WITNESSES } from './article_corpus.mjs';
import { lexicalTokens } from './lexical.mjs';

const MIN_UNITS = 8;
const MAX_SPANS = 12;

function publishedContexts(text, sourceId) {
  const literal = text.trim();
  return ARTICLE_WITNESSES.filter(w => w.text.includes(literal) &&
    w.metadata.source_links.some(link => link.source_id === sourceId)).map(w => ({
      ...w.metadata,
      source_link: w.metadata.source_links.find(link => link.source_id === sourceId),
      verification: 'The complete trimmed submitted text occurs literally in this fetched article body, whose page links the matched source. A related-news link is distinguished from a sources-bibliography entry. This is published context, not proof of valid span-level attribution, authorship, permission, chronology of copying, or plagiarism.'
    }));
}

export function searchArticleSources(text, compare) {
  const units = [...lexicalTokens(text)];
  const base = { corpus_sha256: ARTICLE_CORPUS_SHA256, corpus_source_count: ARTICLE_CORPUS.length,
    source_manifest: ARTICLE_CORPUS.map(s => s.metadata),
    minimum_span_lexical_units: MIN_UNITS, span_limit: MAX_SPANS,
    scope: 'Two frozen human-published English astronomy article bodies (NASA and Wikinews). This is a small, explicitly bounded wording-occurrence corpus, not web search. NFC/lowercase contiguous lexical matches of at least eight units are displayed. No synonym, semantic-paraphrase, calibrated probability or plagiarism judgment is made. Source offsets refer to retained paragraph-extracted article text, not raw HTML. Every emitted span is round-trip verified against its named hash-bound source.',
    matches: [] };
  if (text.trim().length < 40 || units.length < MIN_UNITS) {
    return { ...base, status: 'not_searched_short_passage', sources_checked: 0 };
  }
  const candidates = [];
  let truncated = false;
  for (const source of ARTICLE_CORPUS) {
    const result = compare(source.text, text);
    truncated ||= result.evidence_truncated;
    for (const span of result.evidence) {
      if (span.lexical_units < MIN_UNITS) continue;
      const sourceText = source.text.slice(span.source_start, span.source_end);
      const suspectText = text.slice(span.suspect_start, span.suspect_end);
      const a = Array.from(lexicalTokens(sourceText), t => t.value);
      const b = Array.from(lexicalTokens(suspectText), t => t.value);
      if (sourceText !== span.source_text || suspectText !== span.suspect_text ||
          a.length !== span.lexical_units || a.length !== b.length || a.some((v, i) => v !== b[i])) {
        throw new Error('Article source evidence failed round-trip verification');
      }
      candidates.push({ ...source.metadata, ...span,
        match: sourceText === suspectText ? 'verbatim' : 'normalized_lexical_sequence',
        full_passage_lexical_match: span.lexical_units === units.length,
        offset_unit: 'UTF-16 code units',
        published_context: publishedContexts(text, source.metadata.source_id),
        verification: 'This complete contiguous lexical span occurs in the retained text extracted from the fetched source HTML, bound by both HTML and extracted-text SHA-256. Original source/suspect spelling and offsets are retained. Only wording occurrence is verified; meaning, copying direction, citation validity, permission and plagiarism are not inferred.' });
    }
  }
  candidates.sort((a,b) => b.lexical_units-a.lexical_units || a.suspect_start-b.suspect_start || a.source_id.localeCompare(b.source_id));
  const matches = candidates.slice(0,MAX_SPANS);
  const covered = new Uint8Array(units.length);
  for (const match of matches) {
    for (let i=0;i<units.length;i++) {
      if (units[i].start>=match.suspect_start && units[i].end<=match.suspect_end) covered[i]=1;
    }
  }
  return { ...base, status:'searched', sources_checked:ARTICLE_CORPUS.length, matches,
    evidence_truncated:truncated || candidates.length>MAX_SPANS,
    suspect_total_lexical_units:units.length,
    suspect_matched_lexical_units_in_displayed_spans:covered.reduce((sum,n)=>sum+n,0),
    complete_passage_match_found:matches.some(m=>m.full_passage_lexical_match),
    evidence_scope:'Up to 12 longest contiguous spans from the existing exact supplied-text comparator per source, then 12 longest across sources. Each suspect lexical unit in displayed spans is counted once. Shorter shared fragments and unlisted sources can be missed; this count is not a plagiarism percentage.' };
}
