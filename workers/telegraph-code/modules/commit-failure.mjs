/** Public exact-commit failure witness when the normal REST transport is down.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 * A source-bound published failure is a workflow-scoped observation. It never
 * establishes the current aggregate commit verdict, a pass, or patch correctness.
 */
import {changeIdentity, checkIndex} from './public-change.mjs';
import {createPublicRunVerifier} from './public-ci.mjs';
const UA = 'Telegraph-CodeWire-commit-failure/1 (+https://github.com/zkasuran)';
const MAX_BYTES = 1048576;
function fail(code, message, status = 502) { throw Object.assign(new Error(message), {code, status}); }

export function failureWitness(identity, index, body, requested, evidence) {
  const entry = index.runs.find(run => String(body.run?.id) === run.id);
  if (!entry || body.commit !== identity.commit || body.run.head_sha !== identity.commit ||
      body.run.status !== 'completed' || body.run.conclusion !== 'failure' ||
      body.conclusion !== 'failure' || body.passed !== false || !body.job_coverage?.complete ||
      entry.visible_jobs.some(id => !body.checks.some(job => String(job.id) === id)) ||
      entry.visible_outcomes.some(item => !body.checks.some(job => String(job.id) === item.id &&
        job.status === 'completed' && job.conclusion === item.conclusion))) {
    fail('inconsistent_evidence', 'The exact commit index and complete failed workflow evidence do not agree.');
  }
  const headline = `The patch commit ${identity.commit} has a published CI workflow failure: ${body.run.name}.`;
  const summary = headline + ' This is a failing-workflow witness, not a current aggregate commit verdict. The current aggregate CI result, supersession by other workflow runs, complete all-provider coverage and semantic patch correctness remain unestablished.' +
    (body.checks.length === 0 ? ' The workflow publishes zero executed jobs; no executed test failure is claimed.' : ' The selected workflow job list is complete.');
  return {...body, headline, summary, requested_patch: requested, repository: identity.repository,
    ...(identity.pull_request ? {pull_request: identity.pull_request} : {}),
    scope: identity.pull_request ? 'pull_request_head_failure_witness' : 'requested_commit_failure_witness',
    failing_workflow: body.run,
    workflow_coverage: {published_in_index: index.runs.length, retrieved: 1, complete: false,
      index_suite_count: index.suites, external_suites_unverified: index.external},
    evidence: [...evidence, ...body.evidence], source: requested,
    source_transport: 'public_commit_failure_witness',
    verification: 'Exact publisher commit/PR identity, a linked check-suite run, and its full attempt-bound public job list. Only the selected published workflow failure is established, not the current aggregate commit result or supersession. Other runs, external checks, legacy statuses and semantic correctness remain unverified.',
    attribution: 'GitHub public commit/PR and check-suite index plus attempt-bound Actions summary, workflow source and job-list records; original project CI publications.'};
}

export function createFailureVerifier(fetcher = fetch) {
  return async (target, {budgetMs = 18000} = {}) => {
    if (!['commit', 'pull'].includes(target.kind)) fail('unsupported_target', 'A failure witness requires an exact commit or pull request.', 422);
    const evidence = [], deadline = Date.now() + Math.min(18000, budgetMs);
    const boundedFetch = async (url, options) => {
      if (Date.now() > deadline - 300) fail('source_timeout', 'Bounded public failure-witness lookup timed out.', 504);
      return fetcher(url, {...options, signal: AbortSignal.timeout(Math.min(6000, deadline - Date.now()))});
    };
    async function get(url) {
      const r = await boundedFetch(url, {headers: {'User-Agent': UA, Accept: 'text/html'}, redirect: 'manual'});
      // Strict no-redirect identity: a rename remains on the original REST path.
      if (!r.ok) fail(r.status === 429 ? 'source_rate_limited' : 'source_unavailable',
        `Public failure-witness source returned HTTP ${r.status}.`, r.status === 404 ? 404 : r.status === 429 ? 503 : 502);
      if (!r.body || !/text\/html/i.test(r.headers.get('content-type') || '') ||
          Number(r.headers.get('content-length')) > MAX_BYTES) fail('invalid_source', 'Failure-witness evidence is not bounded HTML.');
      const reader = r.body.getReader(), chunks = []; let size = 0;
      for (;;) {
        const {value, done} = await reader.read(); if (done) break;
        size += value.length;
        if (size > MAX_BYTES) { await reader.cancel(); fail('source_too_large', 'Failure-witness source exceeds its bound.'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
      evidence.push({url, fetched_at: new Date().toISOString(), sha256, bytes: size});
      return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    }
    const requested = `https://github.com/${target.owner}/${target.repo}/${target.kind === 'pull' ? 'pull' : 'commit'}/${target.selector}`;
    const identity = changeIdentity(await get(requested), target, requested);
    if (identity.repository.toLowerCase() !== `${target.owner}/${target.repo}`.toLowerCase()) {
      fail('target_mismatch', 'The public change identifies a different repository.');
    }
    const index = checkIndex(await get(`https://github.com/${identity.repository}/commit/${identity.commit}/checks`), identity);
    const [owner, repo] = identity.repository.split('/');
    const verifyRun = createPublicRunVerifier(boundedFetch);
    const inspected = [];
    for (const entry of index.runs.slice(0, 8)) {
      await new Promise(resolve => setTimeout(resolve, 150));
      let body;
      try { body = await verifyRun({owner, repo, kind: 'run', selector: entry.id}); }
      catch (error) {
        // A contradictory source must not be ignored to search for another one.
        if (['target_mismatch', 'inconsistent_evidence', 'invalid_source'].includes(error.code)) throw error;
        inspected.push({run_id: entry.id, error: error.code || 'source_unavailable'});
        continue;
      }
      if (body.commit !== identity.commit) fail('target_mismatch', 'The linked workflow has a different head commit.');
      if (body.run.conclusion === 'failure') return failureWitness(identity, index, body, requested, evidence);
      inspected.push({run_id: entry.id, conclusion: body.run.conclusion});
    }
    fail('no_failure_witness', 'No source-bound failed workflow was established within the bounded lookup; neither success nor failure was guessed.', 503);
  };
}

export function withFailureFallback(primary, fallback) {
  return async target => {
    const started = Date.now();
    try { return await primary(target); }
    catch (error) {
      if (!['commit', 'pull'].includes(target.kind) ||
          !['source_rate_limited', 'source_unavailable', 'source_timeout'].includes(error.code)) throw error;
      const budgetMs = Math.min(18000, 22000 - (Date.now() - started));
      if (budgetMs < 2000) throw error;
      try {
        const body = await fallback(target, {budgetMs});
        return {...body, primary_transport_error: {code: error.code, status: error.status},
          transport_note: 'REST was unavailable; the returned negative verdict is independently bound to the public workflow failure witness.'};
      } catch (fallbackError) {
        if (['target_mismatch', 'inconsistent_evidence', 'invalid_source'].includes(fallbackError.code)) throw fallbackError;
        // Preserve the real original error; an unavailable witness is no verdict.
        throw error;
      }
    }
  };
}
