/** Source-backed requested commit checks-page scope, not semantic patch truth.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 */
import {createPublicChangeVerifier} from './public-change.mjs';

export function workflowConclusion(run) {
  if (run.status !== 'completed') return 'pending';
  // The intent's v4 enum has no approval/startup state. Match the requested-run
  // and REST routes' established no-pass projection, while keeping the native
  // value in workflows[].run.conclusion. Failure here does not mean tests ran.
  if (['action_required', 'startup_failure'].includes(run.conclusion)) return 'failure';
  if (['success', 'failure', 'cancelled', 'skipped', 'neutral', 'timed_out'].includes(run.conclusion)) return run.conclusion;
  throw Object.assign(new Error('Completed workflow conclusion is not supported by the intent contract.'),
    {code: 'invalid_source', status: 502});
}

export function createCommitChecksVerifier(fetcher = fetch) {
  // The publisher caps this page at 25 suites. Stay below that cap and require
  // every shown Actions run's full attempt-bound job list within the time bound.
  const review = createPublicChangeVerifier(fetcher, {maxRuns: 24, preferSummaryHead: true});
  return async target => {
    // Preserve commit_checks so a full SHA binds directly to the publisher's
    // checks-page identity. Abbreviated SHAs still use normal commit resolution.
    const body = await review(target);
    if (!body.workflow_coverage.complete || !body.job_coverage.complete) {
      throw Object.assign(new Error(body.incomplete_reason || 'Complete published Actions coverage was not established.'),
        {code: 'incomplete_evidence', status: 503});
    }
    const native = body.workflows.map(w => w.run);
    const outcomes = native.map(workflowConclusion);
    let conclusion = 'pending';
    for (const value of ['failure', 'timed_out', 'cancelled', 'pending', 'success', 'skipped', 'neutral']) {
      if (outcomes.includes(value)) { conclusion = value; break; }
    }
    if (conclusion === 'success' && !body.observed_ci.passed) {
      throw Object.assign(new Error('Published workflow success is not corroborated by every complete job list.'),
        {code: 'inconsistent_evidence', status: 502});
    }
    const passed = conclusion === 'success';
    const pipeline = `https://github.com/${body.repository}/commit/${body.commit}/checks`;
    const nonExecution = native.filter(r => ['action_required', 'startup_failure'].includes(r.conclusion));
    const headline = nonExecution.length ? `The published Actions scope has canonical result ${conclusion} for commit ${body.commit}; ${nonExecution.length} workflow(s) require approval or could not start, so a pass is not established.` : `The ${native.length} Actions workflows published on the requested commit checks page concluded ${conclusion} for commit ${body.commit}.`;
    const nativeNote = nonExecution.length ? ` ${nonExecution.length} workflow(s) report native approval/startup states (${[...new Set(nonExecution.map(r => r.conclusion))].join(', ')}), represented as canonical failure because a pass is not established; this does not assert that any test executed or failed.` : '';
    const summary = headline + nativeNote + ` Complete attempt-bound job lists cover ${body.checks.length} jobs. This is the scope of the fetched checks page, not the current all-provider aggregate CI verdict or proof that the patch is semantically correct. External checks, legacy statuses, omitted suites, workflow supersession and a before/after regression baseline are not established.`;
    // Approval-gated workflows can legitimately publish no jobs. The primary
    // REST commit route exposes workflow/check/status records in `checks`, so
    // preserve real workflow records here rather than losing that field on a
    // transport fallback. The type and native conclusion distinguish these
    // from executed jobs; zero job coverage remains explicitly zero.
    const checks = body.checks.length ? body.checks : native.map(run => ({
      id: run.id, name: run.name, status: run.status, conclusion: run.conclusion,
      url: run.html_url, kind: 'workflow_run', run_attempt: run.run_attempt,
    }));
    return {intent: 'CODE_PATCH_VERIFY_GENERAL', conclusion, passed, commit: body.commit, repository: body.repository,
      pipeline, headline, summary, scope: 'published_actions_runs_on_requested_commit_checks_page',
      checks, workflows: body.workflows,
      job_coverage: body.job_coverage, workflow_coverage: body.workflow_coverage,
      aggregate_commit_verdict: 'not_established', semantic_patch_correctness: 'not_established',
      evidence: body.evidence, source: pipeline, source_transport: 'public_commit_checks_and_actions_pages',
      verification: 'Exact publisher commit identity, its checks sidebar, and every linked Actions run with complete attempt-bound native job evidence. Only this published Actions scope is concluded.',
      attribution: body.attribution, as_of: body.as_of};
  };
}
