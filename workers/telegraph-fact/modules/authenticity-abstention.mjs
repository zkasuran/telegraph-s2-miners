// Evidence-bounded unknowns; no generated authenticity labels or probabilities.
export const AUTHENTICITY_VERSION = 'evidence-only-authenticity-v3';
const encoder = new TextEncoder();

export async function authenticityAbstention(text, status = 'not_established') {
  const reasons = status === 'empty_input'
    ? ['No nonempty text was supplied, so its authenticity could not be assessed.']
    : status === 'check_unavailable'
      ? ['The supported public-provenance check could not be completed; this does not establish that the supplied text is fabricated.']
      : status === 'input_limit'
        ? ['The supplied text exceeds the supported 8000-character provenance-check limit; no part of it has been authenticated.']
        : ['The supported signature check and bounded stored-transcript comparison did not establish authenticity of the complete supplied text. This is a limit of these checks, not evidence of fabrication or absence from all public sources.'];
  reasons.push('Human or AI authorship, edit history and any attribution remain unverified; no style-based authorship label or calibrated confidence probability is reported.');
  const bytes = encoder.encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return {intent: 'TEXT_AUTHENTICITY_CHECK_GENERAL', verdict: 'Unverifiable', reasons,
    summary: `Unverifiable. ${reasons.join(' ')}`,
    assessment_method: AUTHENTICITY_VERSION, provenance_status: status,
    evidence: [{kind: 'check_scope', status, scope: 'Supported clear-signed OpenPGP messages and bounded versioned public transcript snapshots only; no exhaustive search or authorship inference.'}],
    method_reference: {url: 'https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.100-4.pdf',
      sections: ['3.1.2', '3.2.2.4'], printed_pages: ['16–17', '28–29'],
      scope: 'Method limitations reference, not evidence about the authorship of this input.'},
    resolved_input_sha256: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join(''),
    input_bytes: bytes.length, as_of: new Date().toISOString()};
}
