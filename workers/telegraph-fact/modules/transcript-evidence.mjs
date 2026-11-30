// Original FactWire code: literal evidence, never a human/AI reference label.
import { TRANSCRIPT_CORPUS } from './transcript-corpus.mjs';

export const TRANSCRIPT_VERSION = 'public-government-transcript-v1';
const normalize = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const tokens = text => (text.toLowerCase().match(/[a-z0-9]+/g) || []).join(' ');
const encoder = new TextEncoder();
const hash = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))),
  byte => byte.toString(16).padStart(2, '0')).join('');
const corpus = TRANSCRIPT_CORPUS.map(record => ({...record,
  comparable: normalize(record.primary.text),
  independent: record.independent.map(source => ({...source, comparable: tokens(source.text)}))}));

function evidence(source, match, offset) {
  return {source: source.role, url: source.url, fetched_at: source.fetched_at,
    source_sha256: source.source_sha256, extracted_text_sha256: source.extracted_text_sha256,
    observation: 'Versioned fetched transcript snapshot, not a request-time source fetch.',
    full_passage_matches: match, ...(offset >= 0 ? {normalized_text_offset: offset} : {})};
}

export async function transcriptEvidence(text) {
  if (typeof text !== 'string' || text.length > 8000) return null;
  const needle = normalize(text);
  // Small generic fragments do not identify a publication reliably. These
  // bounds limit scope; no probabilistic confidence is inferred from length.
  if (needle.length < 64 || tokens(needle).split(' ').length < 8) return null;
  for (const record of corpus) {
    const offset = record.comparable.indexOf(needle);
    if (offset < 0) continue;
    // Compare the complete supplied text, not a selected quote inside a longer
    // question. Preserve case and punctuation. No fuzzy matching or rewriting.
    const otherNeedle = tokens(needle);
    const observations = record.independent.map(source => ({source,
      match: (' ' + source.comparable + ' ').includes(' ' + otherNeedle + ' ')}));
    const agrees = observations.some(item => item.match);
    const reasons = [
      `The complete supplied passage occurs in the fetched public transcript at ${record.primary.url}, after Unicode NFC and whitespace normalization; case and punctuation are preserved.`,
      agrees
        ? 'An independently fetched host also contains the full passage under a disclosed lowercase alphanumeric-token comparison; this does not establish byte identity.'
        : 'The independently fetched transcription coverage does not contain the full passage under the disclosed token comparison; a transcription difference or incomplete coverage remains unresolved.',
      'Publication correspondence does not establish how this submitted copy was produced, human/AI authorship, its edit history or the truth of any surrounding attribution. General text authenticity remains unverifiable.'
    ];
    return {intent: 'TEXT_AUTHENTICITY_CHECK_GENERAL', verdict: 'Unverifiable', reasons,
      summary: `Unverifiable. ${reasons.join(' ')}`,
      assessment_method: TRANSCRIPT_VERSION, source_correspondence: 'full_passage_match',
      corroboration: agrees ? 'token_agreement' : 'unresolved',
      scope: 'Literal correspondence with versioned public-government transcripts only; no authorship or factual-truth inference.',
      evidence: [evidence(record.primary, true, offset), ...observations.map(item => evidence(item.source, item.match, -1))],
      resolved_input_sha256: await hash(text), normalized_input_sha256: await hash(needle),
      as_of: new Date().toISOString()};
  }
  return null;
}
