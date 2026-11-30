// Evidence-only presentation layer over the downloaded production verifier.
import original from './worker.js';

function text(value, limit = 220) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
}

export function summarize(answer) {
  const file = answer.evidence?.find(e => e.type === 'fetched_asset');
  const c2pa = answer.evidence?.find(e => e.type === 'c2pa');
  if (!file || !c2pa || !answer.summary || !answer.verdict) return answer;
  const active = c2pa.active_manifest_validation;
  const failures = [...new Set((active?.failure ?? []).map(s => s.code))];
  const successes = new Set((active?.success ?? []).map(s => s.code));
  const bindingMismatch = c2pa.active_binding_mismatch;
  const bindingMatch = ['assertion.dataHash.match', 'assertion.bmffHash.match', 'assertion.boxesHash.match'].some(code => successes.has(code));
  let provenance;
  if (c2pa.status === 'no_embedded_manifest') {
    provenance = 'no embedded C2PA manifest was found; absence of provenance does not establish whether the media is authentic or fabricated';
  } else if (c2pa.status !== 'embedded_manifest_read') {
    provenance = `C2PA verification is unavailable (${text(c2pa.diagnostic, 160) || 'no validation result'}); authenticity cannot be inferred`;
  } else {
    const signature = failures.includes('claimSignature.mismatch') ? 'INVALID'
      : c2pa.signature_validated ? 'VALIDATED' : 'NOT ESTABLISHED';
    const binding = bindingMismatch ? 'MISMATCH' : bindingMatch ? 'MATCH' : 'NOT REPORTED';
    provenance = `active C2PA claim signature ${signature}, asset hash ${binding}; signer identity is not trusted (no trust anchors supplied)`;
    if (failures.includes('assertion.hashedURI.mismatch')) {
      provenance += '; assertion data fails its signed hash, so affected declarations cannot be relied on';
    }
    const integrityCodes = failures.filter(code => code !== 'signingCredential.untrusted');
    if (integrityCodes.length) provenance += `; validator failures: ${integrityCodes.slice(0, 4).map(code => text(code, 100)).join(', ')}`;
    provenance += c2pa.signed_binding_mismatch
      ? '; Manipulated refers to bytes differing from the verified signed binding, not a fabricated scene'
      : '; scene authenticity remains inconclusive';
  }

  const details = [`Inspected ${text(file.media_type, 40)}, ${file.bytes} bytes`];
  // Only carry declarations into the summary when signature, asset binding and
  // assertion checks all support them; never infer scene truth from an action.
  if (c2pa.signature_validated && bindingMatch && !bindingMismatch && c2pa.binding_assertion_hash_validated
      && !failures.some(code => code.startsWith('assertion.') || code === 'claimSignature.mismatch')) {
    const actions = (c2pa.actions ?? []).map(a => text(a.action, 100)).filter(Boolean);
    if (actions.length) details.push(`signer-declared actions: ${actions.slice(0, 4).join(', ')}`);
  }
  const source = answer.evidence.find(e => e.type === 'source_record');
  if (source?.status === 'catalog_url_match') {
    details.push(`NASA lists this exact URL (no catalog byte digest); catalog description: ${JSON.stringify(text(source.description, 300))}`);
  } else if (source?.status === 'exact_byte_match') {
    details.push('the bytes match the Commons catalog SHA-1, establishing file identity rather than scene truth');
    if (source.description) details.push(`Commons description: ${JSON.stringify(text(source.description, 220))}`);
  } else if (source?.status === 'hash_mismatch') {
    details.push('the bytes differ from the Commons catalog SHA-1; source-file identity is not established');
  } else if (source?.status === 'lookup_unavailable') {
    details.push(`source catalog lookup unavailable: ${text(source.diagnostic, 140)}`);
  }
  return {...answer, summary: `${answer.verdict}: ${provenance}. ${details.join('; ')}.`};
}

export default {
  async fetch(request, env, ctx) {
    const response = await original.fetch(request, env, ctx);
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return response;
    const answer = await response.clone().json();
    const enriched = summarize(answer);
    if (enriched === answer) return response;
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(JSON.stringify(enriched), {status: response.status, headers});
  }
};
