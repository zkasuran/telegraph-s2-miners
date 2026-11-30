import corpusIndex, { metadata } from './observed-corpus-data.mjs';
import { observedExcerptAnswer } from './observed-excerpts.mjs';

export function corpusNormalize(text) {
  return text.normalize('NFC').replace(/\p{White_Space}+/gu, ' ').replace(/^ +| +$/g, '');
}

export async function observedCorpusAnswer(input, index = corpusIndex) {
  const text = corpusNormalize(input.text);
  if (text.length < metadata.minimum_characters || text.split(' ').length < metadata.minimum_words) return null;
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const digest = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  const occurrences = index[digest];
  if (!Array.isArray(occurrences) || !occurrences.length) return observedExcerptAnswer(input, index);
  const labels = [...new Set(occurrences.map(row => row.reported_origin))];
  const reported = labels.length === 1 ? labels[0] : 'conflicting human/ChatGPT labels';
  const scope = input.scope === 'passage' ? 'complete supplied passage' : 'extracted quotation only';
  const reasons = [
    `The ${scope} matches a complete published HC3 wiki_csai answer under NFC and whitespace folding. Exact full-answer SHA-256: ${digest}. Source: ${metadata.source_url}`,
    `HC3 reports ${reported} origin for the matching answer occurrence${occurrences.length === 1 ? '' : 's'}. These are the corpus collectors' observed labels, not a new classifier prediction or independent verification of their collection process.`,
    'The HC3 paper describes human Wikipedia explanations and separately collected ChatGPT responses. A human or AI can reproduce either text; the submitted copy\'s authorship, AI use, originality, factual truth and attribution remain unverified.',
    'AI-generated does not mean fabricated; a human corpus label does not establish factual truth. No Fabricated or Authentic verdict is inferred from either label.',
    ...(input.scope !== 'passage' ? ['Only the extracted quotation matched; surrounding claims and attribution were not checked.'] : []),
    ...(labels.length > 1 ? ['The published corpus associates this same complete text with more than one origin label; all conflicting occurrences are retained.'] : []),
    'Confidence scope: 0 for a full-request authenticity conclusion. The exact corpus correspondence is documented separately, not an authorship or AI probability.',
    `Attribution: ${metadata.attribution} Licence: ${metadata.license}`
  ];
  return {
    verdict: 'Unverifiable',
    summary: `Unverifiable for submitted-copy authorship: the ${scope} matches a published HC3 answer reported as ${reported}; this is corpus provenance, not proof of how this copy was produced.`,
    source: metadata.source_url,
    as_of: metadata.as_of,
    confidence: 0,
    confidence_scope: 'Full-request authenticity remains unverified; no calibrated authorship or AI probability is asserted.',
    reasons,
    checked_at: new Date().toISOString(),
    method: 'Exact complete-answer published-corpus SHA-256 verification',
    published_overlap: true,
    verified_scope: input.scope,
    originality: 'Not established',
    plagiarism: 'Not established',
    authorship: 'Unverified',
    checked_candidates: [],
    evidence_status: 'observed_corpus_match',
    normalization: metadata.normalization,
    evidence: {
      dataset: 'HC3', split: 'wiki_csai', revision: metadata.revision,
      source_provider: 'Hello-SimpleAI / Guo et al. (2023)', source_sha256: metadata.source_sha256,
      matched_text: input.text, normalized_answer_sha256: digest,
      full_answer_match: true, reported_origins: labels,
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
