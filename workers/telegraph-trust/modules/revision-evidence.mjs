// Source-correspondence observations, never generated authorship labels.
import { RFC_REVISIONS } from './rfc-revisions.mjs';
export const REVISION_VERSION = 'trustwire-rfc-documented-revisions-v1';
const normalize = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const encoder = new TextEncoder();

export async function revisionEvidence(text) {
  if (text.length > 8000) return null;
  const needle = normalize(text);
  if (needle.length < 48) return null;
  const found = RFC_REVISIONS.map(record => {
    const original = record.original_normalized.includes(needle);
    const corrected = record.corrected_normalized.includes(needle);
    if (!original && !corrected) return null;
    const relation = needle === record.original_normalized ? 'complete_original_erratum_excerpt'
      : needle === record.corrected_normalized ? 'complete_corrected_erratum_excerpt'
      : original && corrected ? 'shared_passage_in_original_and_correction'
      : original ? 'passage_in_original_erratum_excerpt' : 'passage_in_corrected_erratum_excerpt';
    return { record, original, corrected, relation };
  }).filter(Boolean);
  if (!found.length) return null;
  const bytes = encoder.encode(text);
  const inputHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  const evidence = found.map(({record:r, original, corrected, relation}) => ({
    kind: 'documented_rfc_revision_correspondence', rfc: r.rfc, section: r.section,
    errata_id: r.errata_id, errata_url: r.errata_url, errata_status: r.status,
    errata_type: r.type, errata_reported_at: r.reported_at, errata_record_updated_at: r.updated_at,
    errata_submitter: r.submitter, errata_verifier: r.verifier,
    relation, complete_input_match: true,
    matches_original_excerpt: original, matches_corrected_excerpt: corrected,
    original_excerpt: r.original_text, documented_corrected_excerpt: r.corrected_text,
    original_excerpt_sha256: r.original_normalized_sha256,
    corrected_excerpt_sha256: r.corrected_normalized_sha256,
    original_source: r.original_source, original_distribution: r.original_distribution,
    revision_source: r.revision_source, errata_source: r.errata_source,
    comparison: 'Complete input after Unicode NFC and collapsed whitespace; case, punctuation, digits and operators retained',
    original_corroboration: 'Separately fetched RFC Editor and IETF Datatracker services agree on the original passage; common publisher, not independent authorship attestation',
    revision_corroboration: 'The verified errata JSON correction also occurs in the RFC Editor inline-errata publication; same publisher, not independent editorial verification',
    observation: 'Versioned fetched snapshots, not request-time source freshness or proof of the submitted copy\'s edit history',
    legal_notice_and_authorship: r.legal_notice_and_authorship, licence: r.licence
  }));
  const reasons = found.map(({record:r, original, corrected, relation}) => {
    const observation = relation === 'complete_original_erratum_excerpt'
      ? 'The complete input matches the original excerpt recorded for this verified erratum.'
      : relation === 'complete_corrected_erratum_excerpt'
      ? 'The complete input matches the documented corrected excerpt recorded for this verified erratum.'
      : original && corrected
      ? 'The complete input is present in both the original and the documented correction, so this shared passage cannot distinguish the versions.'
      : original ? 'The complete input occurs in the recorded original excerpt.'
      : 'The complete input occurs in the recorded corrected excerpt.';
    return `RFC ${r.rfc}, section ${r.section}, verified erratum ${r.errata_id}: ${observation} ` +
      `Original publication: ${r.original_source.url}; separately fetched IETF Datatracker: ${r.original_distribution.url}. ` +
      `Documented correction: ${r.errata_url}; inline-errata publication: ${r.revision_source.url}. ` +
      'A correction does not make the originally published quotation fabricated, and a passage shared by both versions does not prove revision status.';
  });
  reasons.push('These source observations establish published wording and a documented correction, not who made this submitted copy, human or AI composition, originality, factual accuracy, surrounding attribution, or its actual edit history. General authenticity remains unverifiable.');
  const descriptions = found.map(({record:r, relation}) => `RFC ${r.rfc} section ${r.section}, verified erratum ${r.errata_id}: ${relation.replaceAll('_', ' ')}`);
  const summary = `Unverifiable. Published-text evidence: ${descriptions.join('; ')}. ` +
    'Both the original wording and the documented correction are available in attributed public sources. ' +
    'An authentic publication can contain an error; a verified correction is not evidence of fabricated or AI-authored text. ' +
    `Sources: ${evidence.map(e => e.errata_url).join('; ')}. ` +
    'This is snapshot correspondence, not proof of this copy\'s authorship, attribution, truth or edit history.';
  return {intent:'TEXT_AUTHENTICITY_CHECK_GENERAL', verdict:'Unverifiable', summary, reasons, evidence,
    assessment_method:REVISION_VERSION, provenance_status:'documented_revision_correspondence',
    scope:`Complete-input comparison with ${RFC_REVISIONS.length} verified original/corrected RFC errata from five fixed publications; no general authorship inference or exhaustive search`,
    resolved_input_sha256:inputHash, input_bytes:bytes.length,
    source:'RFC Editor original publications, verified errata, inline-errata publications and IETF Datatracker distribution',
    attribution:'IETF Trust and RFC document authors, as retained in evidence; errata submitters/verifiers as recorded; comparison implementation: zkasuran.',
    as_of:new Date().toISOString()};
}
