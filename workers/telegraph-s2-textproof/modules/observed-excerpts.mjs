import parentAnswers from './observed-fragments-data.mjs';
import { metadata } from './observed-corpus-data.mjs';

const wordCharacter = /[\p{L}\p{N}\p{M}_]/u;

export function excerptOccurrences(text, index, parents = parentAnswers) {
  const matches = [];
  for (const [parentDigest, parent] of Object.entries(parents)) {
    const occurrences = index[parentDigest];
    if (!Array.isArray(occurrences) || !occurrences.length) continue;
    let offset = parent.indexOf(text);
    while (offset >= 0) {
      // Do not turn a truncated word into an observed complete passage. Unicode
      // code points on either side matter, including non-BMP letters.
      const before = Array.from(parent.slice(0, offset)).at(-1) ?? '';
      const after = Array.from(parent.slice(offset + text.length))[0] ?? '';
      const first = Array.from(text)[0] ?? '';
      const last = Array.from(text).at(-1) ?? '';
      if (!(wordCharacter.test(before) && wordCharacter.test(first)) &&
          !(wordCharacter.test(last) && wordCharacter.test(after))) {
        matches.push(...occurrences.map(row => ({ ...row,
          normalized_parent_answer_sha256: parentDigest,
          normalized_match_offset_utf16: offset,
          normalized_parent_characters_utf16: parent.length
        })));
        break;
      }
      offset = parent.indexOf(text, offset + 1);
    }
  }
  return matches;
}

export async function observedExcerptAnswer(input, index) {
  const text = input.text.normalize('NFC').replace(/\p{White_Space}+/gu, ' ').replace(/^ +| +$/g, '');
  if (text.length < metadata.minimum_characters || text.split(' ').length < metadata.minimum_words) return null;
  const occurrences = excerptOccurrences(text, index);
  if (!occurrences.length) return null;
  const labels = [...new Set(occurrences.map(row => row.reported_origin))];
  const reported = labels.length === 1 ? labels[0] : 'conflicting human/ChatGPT';
  const scope = input.scope === 'passage' ? 'complete supplied passage' : 'extracted quotation only';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const key = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return {
    verdict: 'Unverifiable',
    summary: `Unverifiable for submitted-copy authorship: the ${scope} occurs within published HC3 answers whose parent records report ${reported} origin. A matching excerpt is source correspondence, not an origin prediction.`,
    source: metadata.source_url,
    as_of: metadata.as_of,
    confidence: 0,
    confidence_scope: 'Full-request authenticity remains unverified; no calibrated authorship or AI probability is asserted.',
    reasons: [
      `The entire normalized ${scope} occurs as a boundary-aligned contiguous excerpt in published HC3 wiki_csai answer records. No unmatched words, case or punctuation were discarded. Source: ${metadata.source_url}`,
      `The corpus collectors report ${reported} origin for the matching parent answer records. Those labels apply to the parent records, not to this excerpt or the submitted copy; a human or AI can reproduce either text.`,
      'Neither AI origin nor human origin establishes factual truth, correct attribution, original composition, authorized reuse or plagiarism. No Authentic or Fabricated verdict is inferred.',
      ...(input.scope !== 'passage' ? ['Only the extracted quotation matched; surrounding assertions and attribution remain unchecked.'] : []),
      ...(labels.length > 1 ? ['All matching parent records and their conflicting origin labels are retained; no label was selected as the answer.'] : []),
      'NFC and Unicode White_Space folding only; exact contiguous matching with Unicode word boundaries. Source offsets use UTF-16 code units of the normalized parent answer.',
      'Confidence scope: 0 for a full-request authenticity conclusion. Published-source correspondence is documented separately and is not an authorship or AI probability.',
      `Attribution: ${metadata.attribution} Licence: ${metadata.license}`
    ],
    checked_at: new Date().toISOString(),
    method: 'Complete supplied passage, boundary-aligned published-corpus excerpt verification',
    published_overlap: true,
    verified_scope: input.scope,
    originality: 'Not established',
    plagiarism: 'Not established',
    authorship: 'Unverified',
    checked_candidates: [],
    evidence_status: 'observed_corpus_excerpt_match',
    normalization: metadata.normalization.replace('exact complete-answer SHA-256 equality', 'exact contiguous excerpt equality with Unicode word boundaries'),
    evidence: {
      dataset: 'HC3', split: 'wiki_csai', revision: metadata.revision,
      source_provider: 'Hello-SimpleAI / Guo et al. (2023)', source_sha256: metadata.source_sha256,
      matched_text: input.text, normalized_excerpt_sha256: key,
      full_answer_match: false, full_supplied_passage_match: true,
      match_kind: 'contiguous_excerpt', reported_origins: labels,
      reported_origin_scope: 'Matching published parent answer records only; excerpt and submitted-copy origin not established.',
      occurrences,
      independent_origin_attestation: false,
      submitted_copy_origin: 'Unverified',
      collection_method_source: 'https://arxiv.org/abs/2301.07597',
      attribution: metadata.attribution, license: metadata.license
    },
    license: metadata.license,
    copyright_policy: metadata.copyright_policy
  };
}
