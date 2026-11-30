/** Source-backed regression evidence for the requested GitHub Actions run/check.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 * No model-generated findings, fixed run catalog, or inferred failure causality.
 */
import {handlePatchCI, parseTarget} from './patch-ci.mjs';
import {verifyPublicChange} from './public-change.mjs';
import {verifyRelocatedTarget} from './regression-relocation.mjs';
import {parseBaselineInput, createBaselineVerifier} from './regression-baseline.mjs';
const INTENT = 'REGRESSION_VERIFY_GENERAL';
const ALIASES = ['change', 'diff', 'patch', 'code', 'question', 'query', 'q', 'text', 'input', 'content', 'prompt', 'message'];
const REVISION = 'public-ci-evidence-v6-explicit-baseline';
export function parseRegressionTarget(text) {
  const native = parseTarget(text);
  if (native) return native;
  // The exact-commit checks page is itself a publisher-provided change URL.
  // Normalize only that page, preserving the original input in the response.
  // Keep the shared patch parser and its strict run/attempt/job rules intact.
  const value = text.trim().replace(/(^|[^`])(`+)(https:\/\/(?:github\.com|api\.github\.com)\/[^\s<>"'`]+)\2(?!`)/g, '$1$3');
  const urls = value.match(/https:\/\/(?:github\.com|api\.github\.com)\/[^\s<>"']+/g) || [];
  if (urls.length !== 1) return null;
  let url;
  try { url = new URL(urls[0].replace(/[),.;]+$/, '')); } catch { return null; }
  if (url.origin !== 'https://github.com' || url.username || url.password || url.port || url.search || url.hash) return null;
  const path = url.pathname.match(/^\/([^/]+)\/([^/]+)\/commit\/([a-f0-9]{7,40})\/checks\/?$/i);
  return path ? parseTarget(`https://github.com/${path[1]}/${path[2]}/commit/${path[3]}`) : null;
}
function response(body, status = 200, cache = 'none') {
  return new Response(JSON.stringify(body), {status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'x-codewire-regression-revision': REVISION, 'x-codewire-regression-cache': cache,
    ...(status === 405 ? {allow: 'GET'} : {})
  }});
}
function abstain(error, summary, status, extra = {}) {
  return response({intent: INTENT, verdict: 'inconclusive', error, headline: summary, summary,
    confidence: 0, failing_tests: [], ...extra, as_of: new Date().toISOString()}, status);
}

export function regressionEvidence(ci) {
  const checks = ci.checks;
  if (!['requested_workflow_run', 'requested_workflow_job'].includes(ci.scope) ||
      !Array.isArray(checks) || !Array.isArray(ci.evidence) || !ci.evidence.length ||
      !/^[a-f0-9]{40}$/i.test(ci.commit || '')) throw new Error('Incomplete CI identity or evidence.');
  const counts = {};
  for (const check of checks) {
    const state = check.status === 'completed' ? check.conclusion : 'pending';
    counts[state] = (counts[state] || 0) + 1;
  }
  const complete = ci.job_coverage?.complete === true &&
    ci.job_coverage.retrieved === checks.length && ci.job_coverage.published_total === checks.length;
  const passed = complete && ci.passed === true && ci.conclusion === 'success' &&
    (counts.success || 0) > 0 && checks.every(j => j.status === 'completed' &&
      ['success', 'skipped', 'neutral'].includes(j.conclusion));
  const subject = ci.scope === 'requested_workflow_job' ? 'requested CI job' : 'requested CI run';
  const headline = passed
    ? `Scoped CI pass: the ${subject} reports ${counts.success} successful checks and no failed checks for commit ${ci.commit}.`
    : `Regression attribution is inconclusive: the ${subject} reports ${ci.conclusion} for commit ${ci.commit}.`;
  const summary = headline + (passed
    ? ' This covers only these published CI checks; no before/after baseline or general absence of regressions is established.'
    : ' A recorded CI failure or incomplete run does not establish that this change introduced a regression without a comparable baseline.');
  return {intent: INTENT, verdict: passed ? 'pass' : 'inconclusive',
    ...(passed ? {regression_found: false} : {}), headline, summary, failing_tests: [],
    regression_scope: ci.scope, baseline_compared: false, causal_attribution: 'not_established',
    observed_ci: {conclusion: ci.conclusion, passed: ci.passed, check_counts: counts},
    checks, run: ci.run, ...(ci.job ? {job: ci.job} : {}), commit: ci.commit,
    pipeline: ci.pipeline, job_coverage: ci.job_coverage,
    ...(ci.workflow_job_coverage ? {workflow_job_coverage: ci.workflow_job_coverage} : {}),
    ...(ci.repository_resolution ? {repository_resolution: ci.repository_resolution} : {}),
    evidence: ci.evidence, source: ci.source, source_transport: ci.source_transport,
    verification: 'Publisher CI records bound to the requested run, attempt, commit and complete job list; no local tests were executed and individual assertions or software causality were not inferred.',
    attribution: ci.attribution, as_of: ci.as_of};
}

export function createRegressionHandler(ciHandler = handlePatchCI, changeVerifier = verifyPublicChange, relocationVerifier = verifyRelocatedTarget) {
  const baselineVerifier = createBaselineVerifier();
  return async function handleRegressionCI(request, ctx) {
    if (request.method !== 'GET') return abstain('method_not_allowed', 'Use GET with change or question.', 405);
    const url = new URL(request.url), q = url.searchParams;
    if (!url.search) return response({intent: INTENT, status: 'input_required', answer_produced: false,
      summary: 'Supply one public GitHub Actions run, job, Actions-backed check, commit (including its checks page) or PR URL as change. An explicit workflow-outcome comparison uses a JSON string with baseline and change URLs, each pinned with ?attempt=N.',
      usage: {method: 'GET', path: '/regression-verify', required_query_parameter: 'change', aliases: ALIASES.slice(1)}});
    const supplied = ALIASES.flatMap(key => q.getAll(key)).filter(value => value.trim());
    if (!supplied.length) return abstain('invalid_input', 'No change was supplied to verify.', 400);
    if (supplied.some(value => [...value].length > 20000)) return abstain('input_too_large', 'The complete regression input exceeds 20000 characters; no partial verification was performed.', 413);
    const parseInput = value => value.trim().startsWith('{') ? parseBaselineInput(value) : parseRegressionTarget(value);
    const target = parseInput(supplied[0]);
    const values = [...new Set(supplied)];
    // A commit and its checks page are the same exact regression target.
    // Keep the original alias-equivalence contract while retaining the page
    // kind for the single-source identity optimization below.
    const aliasIdentity = value => {
      const parsed = parseInput(value);
      return parsed?.kind === 'commit_checks' ? {...parsed, kind: 'commit'} : parsed;
    };
    if (values.length > 1 && (!target || values.slice(1).some(value =>
        JSON.stringify(aliasIdentity(value)) !== JSON.stringify(aliasIdentity(supplied[0]))))) {
      return abstain('ambiguous_input', 'Repeated change parameters and aliases must identify the same exact target, attempt and job.', 400);
    }
    if (!target) return abstain('unsupported_change',
      'This verifier needs one public GitHub Actions run, job, Actions-backed check, commit (including its checks page) or PR URL; inline diffs and unbound repository references do not supply executed regression evidence.', 422);
    let result, cache = 'miss';
    if (target.kind === 'baseline_comparison') {
      try { result = await baselineVerifier(target, url.origin, ctx); }
      catch (error) { return abstain(error.code || 'source_unavailable',
        'The requested baseline/current CI evidence could not establish a complete comparison.', error.status || 502,
        {detail: String(error.message || error).slice(0, 240), baseline_compared: false}); }
    } else if (['commit', 'pull', 'commit_checks'].includes(target.kind)) {
      try { result = await changeVerifier(target); }
      catch (error) {
        if (target.kind === 'commit_checks' && /^[a-f0-9]{40}$/i.test(target.selector) && error.code === 'target_mismatch') {
          try { result = await relocationVerifier(target); }
          catch (relocationError) { error = relocationError; }
        }
        if (!result) return abstain(error.code || 'source_unavailable',
          'Public change evidence could not establish a source-bound regression result.', error.status || 502,
          {detail: String(error.message || error).slice(0, 240), baseline_compared: false});
      }
    } else {
      // Retain the already deployed run/check implementation and cache contract.
      const native = new URL('/patch-verify', url.origin);
      native.searchParams.set('patch', supplied[0]);
      const ciResponse = await ciHandler(new Request(native, {method: 'GET'}), ctx);
      let ci = await ciResponse.json();
      if (!ciResponse.ok) {
        if (ci.error === 'source_unavailable' && /Public GitHub (?:Actions source|check page) returned HTTP (?:301|302|303|307|308)\./.test(ci.detail || '')) {
          try { ci = await relocationVerifier(target); cache = 'relocation'; }
          catch (error) { return abstain(error.code || 'source_unavailable',
            'Public CI relocation could not establish the requested exact result.', error.status || 502,
            {detail: String(error.message || error).slice(0, 240), baseline_compared: false}); }
        } else return abstain(ci.error || 'source_unavailable',
          'Public CI evidence could not establish a regression result for the requested change.', ciResponse.status,
          {detail: ci.detail, baseline_compared: false});
      }
      try { result = regressionEvidence(ci); }
      catch { return abstain('incomplete_evidence', 'The retrieved CI evidence did not establish a complete, source-bound result.', 502); }
      if (cache !== 'relocation') cache = ciResponse.headers.get('x-codewire-patch-cache') || 'miss';
    }
    const sha = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(supplied[0]));
    result.regression_input = {sha256: [...new Uint8Array(sha)].map(b => b.toString(16).padStart(2, '0')).join(''), encoding: 'UTF-8', source_preserved: true};
    return response(result, 200, cache);
  };
}
export const handleRegressionCI = createRegressionHandler();
