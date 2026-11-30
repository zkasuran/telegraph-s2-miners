/** Exact publisher commit documents with source-bound CI; no patch execution.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 */
const MAX_BYTES = 1048576;
const UA = 'Telegraph-CodeWire-commit-document/1 (+https://github.com/zkasuran)';
function fail(code, message, status = 502) { throw Object.assign(new Error(message), {code, status}); }

export function documentIdentity(text, target) {
  const headers = [...text.matchAll(/^From ([a-f0-9]{40}) Mon Sep 17 00:00:00 2001\r?$/gm)];
  if (!/^[a-f0-9]{7,40}$/i.test(target.selector || '') || headers.length !== 1 || headers[0].index !== 0 ||
      !headers[0][1].toLowerCase().startsWith(target.selector.toLowerCase())) {
    fail('target_mismatch', 'The downloadable patch does not identify exactly the requested commit. Merge/series documents cannot substitute another commit.', 422);
  }
  const start = text.indexOf('\ndiff --git ');
  if (start < 0) fail('no_patch_evidence', 'The requested document publishes no Git diff section.', 422);
  return {commit: headers[0][1], diff: text.slice(start + 1)};
}

export function createCommitDocumentVerifier(verifyCommit, fetcher = fetch) {
  return async target => {
    if (target.kind !== 'commit_document' || !['patch','diff'].includes(target.format) ||
        !/^[a-f0-9]{7,40}$/i.test(target.selector) ||
        !/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(target.owner) ||
        !/^[A-Za-z0-9_.-]{1,100}$/.test(target.repo) || ['.','..'].includes(target.repo)) {
      fail('unsupported_target', 'An immutable GitHub commit .patch or .diff URL is required.', 422);
    }
    const deadline = Date.now() + 22000;
    const evidence = [];
    const commitURL = `https://github.com/${target.owner}/${target.repo}/commit/${target.selector}`;
    async function get(url) {
      const remaining = deadline - Date.now();
      if (remaining < 300) fail('source_timeout','The bounded commit-document lookup timed out.',504);
      const r = await fetcher(url, {headers:{'User-Agent':UA,Accept:'text/plain'}, redirect:'manual',
        signal:AbortSignal.timeout(Math.min(8000,remaining))});
      if (!r.ok) fail(r.status === 429 ? 'source_rate_limited':'source_unavailable',
        `Public commit document returned HTTP ${r.status}.`,r.status === 404 ? 404 : r.status === 429 ? 503 : 502);
      if ((r.url && r.url !== url) || !r.body || !/^text\/plain(?:;|$)/i.test(r.headers.get('content-type') || '')) {
        fail('invalid_source','The requested commit document is not an exact, plain-text publisher response.');
      }
      if (Number(r.headers.get('content-length')) > MAX_BYTES) fail('source_too_large','Commit document exceeds one MiB.',413);
      const reader = r.body.getReader(), chunks = []; let size = 0;
      for (;;) {
        const {value,done} = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); fail('source_too_large','Commit document exceeds one MiB.',413); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let at = 0;
      for (const chunk of chunks) { bytes.set(chunk,at); at += chunk.byteLength; }
      let text;
      try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
      catch { fail('invalid_source','Commit document is not valid UTF-8.'); }
      const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x => x.toString(16).padStart(2,'0')).join('');
      evidence.push({url,fetched_at:new Date().toISOString(),sha256,bytes:size});
      return text;
    }
    // GitHub may serve a parent patch for a merge URL. Bind the mbox full SHA
    // before consulting CI. A .diff has no SHA header, so independently fetch
    // its companion .patch and require the complete diff sections to agree.
    const patch = await get(commitURL + '.patch');
    const identity = documentIdentity(patch,target);
    const canonicalURL = `https://github.com/${target.owner}/${target.repo}/commit/${identity.commit}`;
    // A publisher-resolved abbreviation must also agree byte-for-byte with the
    // full-SHA document. Use only that resolved full SHA for subsequent CI.
    if (target.selector.length < 40) {
      const canonicalPatch = await get(canonicalURL + '.patch');
      documentIdentity(canonicalPatch,{...target,selector:identity.commit});
      if (canonicalPatch !== patch) {
        fail('inconsistent_evidence','The abbreviated patch differs from its resolved full-SHA publisher document.',422);
      }
    }
    if (target.format === 'diff' && await get(commitURL + '.diff') !== identity.diff) {
      fail('inconsistent_evidence','The complete .diff does not match the SHA-bound companion .patch.',422);
    }
    const remaining = deadline - Date.now();
    if (remaining < 2000) fail('source_timeout','No time remains for source-bound CI verification.',504);
    const body = await verifyCommit({owner:target.owner,repo:target.repo,kind:'commit',selector:identity.commit},{budgetMs:remaining});
    if (body.commit?.toLowerCase() !== identity.commit.toLowerCase() ||
        body.repository?.toLowerCase() !== `${target.owner}/${target.repo}`.toLowerCase() ||
        typeof body.passed !== 'boolean' || body.passed !== (body.conclusion === 'success') ||
        !Array.isArray(body.evidence) || !body.evidence.length) {
      fail('target_mismatch','CI evidence does not identify the exact downloaded patch commit.');
    }
    if (Date.now() > deadline) fail('source_timeout','The combined document/CI evidence budget expired.',504);
    const requested = commitURL + '.' + target.format;
    return {...body,requested_patch:requested,
      patch_document:{url:requested,format:target.format,commit:identity.commit,
        identity_source:commitURL+'.patch',diff_matches_companion_patch:target.format === 'diff',
        ...(target.selector.length < 40 ? {requested_ref:target.selector,canonical_url:canonicalURL+'.'+target.format,
          full_sha_patch_matches:true} : {}),
        verification:'Exact published commit document identity; the patch was not applied or executed.'},
      evidence:[...evidence,...body.evidence],source:requested,
      verification:'Exact SHA-bound publisher patch document and the reported CI scope. The downloaded patch was not applied or executed; semantic correctness and applicability to another baseline are not established. '+body.verification,
      semantic_patch_correctness:'not_established'};
  };
}
