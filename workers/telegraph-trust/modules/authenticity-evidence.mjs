// TrustWire's evidence-bounded text check. No generated authorship labels.
import { STATUTES } from './statutory-snapshots.mjs';

export const AUTH_VERSION = 'trustwire-statute-correspondence-v3';
const normalize = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const tokens = text => (text.toLowerCase().match(/[a-z0-9]+/g) || []).join(' ');
const encoder = new TextEncoder();
const corpus = STATUTES.map(record => ({...record, normalized: normalize(record.primary.text)}));

export async function authenticityEvidence(text) {
  if (text.includes('-----BEGIN PGP SIGNED MESSAGE-----')) {
    const { signedEvidence } = await import('./signed-evidence.mjs');
    return signedEvidence(text);
  }
  if (text.length <= 8000) {
    const { revisionEvidence } = await import('./revision-evidence.mjs');
    const revision = await revisionEvidence(text);
    if (revision) return revision;
  }
  const bytes = encoder.encode(text);
  const inputHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const needle = normalize(text);
  const words = tokens(needle);
  const eligible = text.length <= 8000 && needle.length >= 48 && words.split(' ').length >= 8;
  const matches = eligible ? corpus.filter(record => record.normalized.includes(needle)) : [];
  const evidence = matches.map(record => {
    const corroborated = (' ' + record.independent.tokens + ' ').includes(' ' + words + ' ');
    return {
      kind: 'published_text_correspondence', title: record.title, edition: record.edition,
      primary: {url: record.primary.url, fetched_at: record.primary.fetched_at,
        source_sha256: record.primary.source_sha256, extracted_text_sha256: record.primary.extracted_text_sha256,
        complete_passage_match: true, normalized_offset: record.normalized.indexOf(needle)},
      independent: {url: record.independent.url, fetched_at: record.independent.fetched_at,
        source_sha256: record.independent.source_sha256, complete_token_match: corroborated},
      comparison: {primary: 'Unicode NFC and collapsed whitespace; case and punctuation retained',
        independent: 'Lowercase ASCII alphanumeric tokens; punctuation and spacing not compared'},
      observation: 'Fetched versioned document snapshot; not a request-time upstream fetch',
      licence: {name: 'U.S. federal statutory text, public domain',
        url: 'https://www.govinfo.gov/about#copyright', attribution: 'U.S. Congress; U.S. Government Publishing Office; Cornell Legal Information Institute statutory transcription'}
    };
  });
  let reasons;
  if (!needle) {
    reasons = ['No nonempty text was supplied, so no authenticity check was possible.'];
  } else if (text.length > 8000) {
    reasons = ['The complete input exceeds the supported 8000-character limit; no portion was authenticated.'];
  } else if (evidence.length) {
    reasons = evidence.map(item => `The GPO ${item.edition} transcript of ${item.title} states: ${JSON.stringify(needle)}. The entire supplied passage matches this published statutory wording under the stated normalization. Source: ${item.primary.url}. ` +
      (item.independent.complete_token_match
        ? `A separately fetched Cornell statutory transcription at ${item.independent.url} agrees on the complete alphanumeric-token sequence.`
        : `The separately fetched Cornell statutory transcription at ${item.independent.url} does not corroborate the complete token sequence; a version or transcription difference remains unresolved.`));
  } else {
    reasons = ['The bounded comparison with four stored U.S. copyright-law sections did not establish published-text correspondence for the entire input. An absent match does not show fabrication or absence from other sources.'];
  }
  reasons.push('Publication correspondence does not establish who produced this submitted copy, human or AI authorship, edit history, originality, or the truth of any surrounding attribution. General authenticity is unverifiable on the available evidence.');
  const summary = evidence.length
    ? `Unverifiable. The complete passage matches published statutory wording in ${evidence.map(item => `${item.title} (GPO ${item.edition})`).join('; ')}. ` +
      (evidence.every(item => item.independent.complete_token_match)
        ? 'A separately fetched Cornell LII transcription agrees on the complete alphanumeric-token sequence. '
        : 'Independent transcription agreement is unresolved. ') +
      'This establishes publication correspondence, not the authorship, edit history, originality or attribution of this submitted copy.'
    : `Unverifiable. ${reasons.join(' ')}`;
  return {intent: 'TEXT_AUTHENTICITY_CHECK_GENERAL', verdict: 'Unverifiable',
    summary, reasons, evidence,
    assessment_method: AUTH_VERSION,
    provenance_status: evidence.length ? 'published_passage_match' : !needle ? 'empty_input' : text.length > 8000 ? 'input_limit' : 'not_established',
    scope: 'Complete-input correspondence with four versioned public statutory sections; no general authorship inference or exhaustive search',
    resolved_input_sha256: inputHash, input_bytes: bytes.length,
    source: 'Public statutory transcriptions and deterministic comparison',
    attribution: 'Statutory text: U.S. Congress; Government Publishing Office. Independent transcription: Cornell LII. Comparison implementation: zkasuran.',
    as_of: new Date().toISOString()};
}
