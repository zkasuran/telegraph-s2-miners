/** Explicit publisher CI baseline comparisons, never general code causality.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 */
import {parseTarget, CIError} from './patch-ci.mjs';
import {createPublicRunVerifier} from './public-ci.mjs';
import {compareUIBaseline} from './regression-ui-baseline.mjs';
import {relocationTarget} from './regression-relocation.mjs';
const UA = 'Telegraph-CodeWire-baseline-audit/1 (+https://github.com/zkasuran)';
export function parseBaselineInput(text) {
  if (!text.trim().startsWith('{')) return null;
  let value;
  try { value = JSON.parse(text); } catch { return null; }
  if (!value || Object.keys(value).sort().join(',') !== 'baseline,change' ||
      [...text.matchAll(/"(?:baseline|change)"\s*:/g)].length !== 2 ||
      typeof value.baseline !== 'string' || typeof value.change !== 'string') return null;
  const baseline = parseTarget(value.baseline), change = parseTarget(value.change);
  // Each value must itself be one native URL, not surrounding arbitrary code.
  if (![value.baseline, value.change].every(v => /^https:\/\/[^\s]+$/.test(v)) ||
      !baseline || !change || baseline.kind !== 'run' || change.kind !== 'run' ||
      baseline.job || change.job || !baseline.attempt || !change.attempt ||
      baseline.selector === change.selector) return null;
  // Input namespaces may differ after a repository rename or ownership move.
  // Equality is established from the publisher-resolved identities in verify,
  // never from guessed aliases or a hard-coded repository mapping.
  return {kind: 'baseline_comparison', baseline, change, urls: value};
}
function counts(checks) {
  const result = new Map();
  for (const c of checks) result.set(c.name, (result.get(c.name) || 0) + 1);
  return [...result].sort(([a], [b]) => a.localeCompare(b));
}
export function compareBaseline(baseline, current, before, after) {
  const reasons = [];
  if (before.workflow_id !== after.workflow_id || before.path !== after.path) reasons.push('different_workflow');
  if (before.event !== after.event || before.head_branch !== after.head_branch) reasons.push('different_event_or_branch');
  if (before.head_repository?.full_name !== after.head_repository?.full_name || !before.head_repository?.full_name) reasons.push('different_or_missing_head_repository');
  if (before.head_sha === after.head_sha) reasons.push('same_commit');
  const finish = Math.max(...before.jobs.map(j => Date.parse(j.completed_at)));
  const start = Math.min(...after.jobs.map(j => Date.parse(j.started_at)));
  if (!Number.isFinite(finish) || !Number.isFinite(start) || finish > start) reasons.push('baseline_not_completed_before_current_jobs');
  if (JSON.stringify(counts(baseline.checks)) !== JSON.stringify(counts(current.checks))) reasons.push('different_job_name_multiplicities');
  if (!baseline.checks.length || before.conclusion !== 'success' || baseline.checks.some(j => j.conclusion !== 'success')) reasons.push('baseline_jobs_not_all_successful');
  const failures = current.checks.filter(j => j.conclusion === 'failure');
  const passing = current.conclusion === 'success' && current.checks.every(j => j.conclusion === 'success');
  if (!passing && !(current.conclusion === 'failure' && failures.length && current.checks.every(j => ['success', 'failure'].includes(j.conclusion)))) reasons.push('unsupported_current_outcomes');
  return {comparable: !reasons.length, reasons, failing_jobs: failures,
    baseline_completed_at: Number.isFinite(finish) ? new Date(finish).toISOString() : null,
    current_started_at: Number.isFinite(start) ? new Date(start).toISOString() : null};
}
export function createBaselineVerifier(fetcher = fetch) {
  const memory = new Map(), inflight = new Map();
  const verify = async target => {
    const evidence = [], deadline = Date.now() + 22000;
    const boundedFetch = (url, options) => {
      const remaining = deadline - Date.now();
      if (remaining < 300) throw new CIError('source_timeout', 'The combined baseline lookup timed out.', 504);
      return fetcher(url, {...options, signal: AbortSignal.any([options.signal, AbortSignal.timeout(remaining)].filter(Boolean))});
    };
    const pages = new Map(), resolved = {...target}, resolutions = {};
    async function get(url) {
      const remaining = deadline - Date.now();
      if (remaining < 300) throw new CIError('source_timeout', 'The combined baseline lookup timed out.', 504);
      let r;
      try { r = await fetcher(url, {headers: {'User-Agent': UA, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}, redirect: 'manual', signal: AbortSignal.timeout(Math.min(8000, remaining))}); }
      catch (error) { throw new CIError('baseline_metadata_unavailable', `Publisher baseline metadata transport failed: ${error.name || 'network error'}.`, 502); }
      if (!r.ok) throw new CIError('baseline_metadata_unavailable', `Publisher baseline metadata returned HTTP ${r.status}.`, r.status === 429 || r.status === 403 ? 503 : 502);
      if (!r.body || Number(r.headers.get('content-length')) > 1048576) throw new CIError('source_too_large', 'Baseline metadata exceeds its size bound.');
      const reader = r.body.getReader(), chunks = []; let size = 0;
      for (;;) {
        const {done, value} = await reader.read(); if (done) break;
        size += value.length;
        if (size > 1048576) { await reader.cancel(); throw new CIError('source_too_large', 'Baseline metadata exceeds its size bound.'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      evidence.push({url, fetched_at: new Date().toISOString(), bytes: size,
        sha256: [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('')});
      try { return {body: JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)), more: /rel="next"/.test(r.headers.get('link') || '')}; }
      catch { throw new CIError('invalid_source', 'Baseline metadata is not valid JSON.'); }
    }
    async function run(which) {
      let t = target[which];
      let firstURL = `https://github.com/${t.owner}/${t.repo}/actions/runs/${t.selector}?attempt=${t.attempt}`;
      const redirects = [], seen = new Set();
      let terminal;
      // Resolve only publisher-declared namespace moves. Preserve the exact
      // resource and attempt, then reuse the terminal page in the full verifier.
      for (let hop = 0; hop <= 2; hop++) {
        if (seen.has(firstURL)) throw new CIError('source_redirect', 'Baseline repository relocation forms a loop.');
        seen.add(firstURL);
        const r = await boundedFetch(firstURL, {headers: {'User-Agent': UA, Accept: 'text/html'}, redirect: 'manual', signal: AbortSignal.timeout(8000)});
        if (![301, 302, 303, 307, 308].includes(r.status)) { terminal = r; break; }
        const location = r.headers.get('location');
        await r.body?.cancel();
        if (hop === 2) throw new CIError('source_redirect', 'Baseline repository relocation exceeds two redirects.');
        t = relocationTarget(firstURL, location, t);
        const next = new URL(location, firstURL).href;
        redirects.push({url: firstURL, status: r.status, location: next, fetched_at: new Date().toISOString()});
        firstURL = next;
      }
      resolved[which] = t;
      const verifyRun = createPublicRunVerifier((url, options) => {
        if (terminal && String(url) === firstURL) { const r = terminal; terminal = null; return r; }
        return boundedFetch(url, options);
      }, {onPublicPage: (url, text) => pages.set(url, text)});
      const body = await verifyRun(t);
      const expected = `https://github.com/${t.owner}/${t.repo}/actions/runs/${t.selector}`;
      if (body.scope !== 'requested_workflow_run' || String(body.run?.id) !== t.selector ||
          String(body.run?.run_attempt) !== t.attempt || body.run?.html_url !== expected ||
          !/^[a-f0-9]{40}$/i.test(body.commit || '') || !body.job_coverage?.complete ||
          body.job_coverage.retrieved !== body.checks?.length || body.job_coverage.published_total !== body.checks?.length ||
          !body.checks.length || !body.evidence?.length || body.checks.some(j => j.status !== 'completed')) {
        throw new CIError('incomplete_evidence', 'Baseline comparison requires complete, exact run/attempt/job evidence.');
      }
      if (redirects.length) resolutions[which] = {requested: `${target[which].owner}/${target[which].repo}`,
        resolved: `${t.owner}/${t.repo}`, resource_preserved: true, redirects};
      evidence.push(...body.evidence); return body;
    }
    const current = await run('change'), baseline = await run('baseline');
    if (resolved.baseline.owner.toLowerCase() !== resolved.change.owner.toLowerCase() ||
        resolved.baseline.repo.toLowerCase() !== resolved.change.repo.toLowerCase()) {
      throw new CIError('target_mismatch', 'Baseline and current publisher relocations resolve to different repositories.');
    }
    let comparison, metadataError;
    async function metadata(which, ci) {
      const t = resolved[which], root = `https://api.github.com/repos/${t.owner}/${t.repo}/actions/runs/${t.selector}`;
      const m = (await get(root + '/attempts/' + t.attempt)).body;
      if (String(m.id) !== t.selector || String(m.run_attempt) !== t.attempt || m.head_sha !== ci.commit ||
          m.html_url !== ci.run.html_url || m.status !== 'completed' || m.conclusion !== ci.run.conclusion ||
          !Number.isSafeInteger(m.workflow_id) || !m.path || !m.event || !m.head_branch) throw new CIError('target_mismatch', 'REST metadata disagrees with the exact public run identity.');
      let jobs = [], total;
      for (let page = 1; page <= 5; page++) {
        const {body, more} = await get(root + `/attempts/${t.attempt}/jobs?per_page=100&page=${page}`);
        if (!Array.isArray(body.jobs) || !Number.isInteger(body.total_count) || body.total_count < 0 ||
            body.total_count > 500 || (total !== undefined && total !== body.total_count)) throw new CIError('incomplete_evidence', 'REST job pagination has no consistent bounded total.');
        total = body.total_count; jobs.push(...body.jobs);
        if (jobs.length > total) throw new CIError('inconsistent_evidence', 'REST jobs exceed their total.');
        if (!more) break;
        if (page === 5) throw new CIError('incomplete_evidence', 'REST job pagination exceeds its bound.');
      }
      const facts = rows => rows.map(j => [j.id, j.name, j.status, j.conclusion, j.html_url || j.url]).sort((a,b) => a[0]-b[0]);
      if (jobs.length !== total || new Set(jobs.map(j => j.id)).size !== jobs.length ||
          jobs.some(j => j.run_id !== m.id || String(j.run_attempt) !== t.attempt || j.head_sha !== ci.commit ||
            !Number.isFinite(Date.parse(j.started_at)) || !Number.isFinite(Date.parse(j.completed_at)) ||
            Date.parse(j.completed_at) < Date.parse(j.started_at)) ||
          JSON.stringify(facts(jobs)) !== JSON.stringify(facts(ci.checks))) throw new CIError('inconsistent_evidence', 'REST jobs and public attempt-bound outcomes disagree or lack valid execution times.');
      return {...m, jobs};
    }
    try { comparison = compareBaseline(baseline, current, await metadata('baseline', baseline), await metadata('change', current)); }
    catch (error) {
      // Missing metadata preserves actual observations but cannot produce a label.
      // Integrity disagreement remains an error, never an evidence-bearing pass.
      if (!['baseline_metadata_unavailable', 'source_timeout'].includes(error.code)) throw error;
      metadataError = {code: error.code, detail: error.message};
      comparison = {comparable: false, reasons: [error.code], failing_jobs: []};
      try { comparison = await compareUIBaseline(resolved, baseline, current, pages, boundedFetch, evidence); }
      catch (uiError) {
        // Missing, unsupported or contradictory UI evidence never becomes a label.
        metadataError.ui_fallback = {code: uiError.code || 'source_unavailable', detail: String(uiError.message || uiError).slice(0,240)};
      }
    }
    const found = comparison.comparable && comparison.failing_jobs.length > 0;
    const summary = comparison.comparable
      ? `Scoped CI outcome comparison: ${found ? comparison.failing_jobs.length + ' previously successful jobs now report failure' : 'the same named jobs report success in both runs'}. This is a published workflow-outcome comparison, not proof of code causality, identical environments or the absence of all software regressions.`
      : `The requested runs were retrieved, but regression attribution is inconclusive: ${comparison.reasons.join(', ')}. Published jobs are retained; no regression label is inferred from incomparable or missing evidence.`;
    return {intent: 'REGRESSION_VERIFY_GENERAL', verdict: comparison.comparable ? found ? 'fail' : 'pass' : 'inconclusive',
      ...(comparison.comparable ? {regression_found: found} : {}), headline: summary.split('. ')[0] + '.', summary,
      regression_scope: 'explicit_baseline_workflow_job_outcomes', baseline_compared: comparison.comparable,
      causal_attribution: 'not_established', comparison, failing_tests: [],
      ...(found ? {failing_jobs: comparison.failing_jobs.map(j => ({id: j.id, name: j.name, url: j.url}))} : {}),
      checks: current.checks, run: current.run, commit: current.commit, pipeline: current.pipeline,
      job_coverage: current.job_coverage, observed_ci: {conclusion: current.conclusion, passed: current.passed},
      baseline: {run: baseline.run, commit: baseline.commit, checks: baseline.checks, job_coverage: baseline.job_coverage},
      ...(Object.keys(resolutions).length ? {repository_resolution: resolutions} : {}),
      ...(metadataError ? {metadata_error: metadataError} : {}), evidence, source: evidence[0].url,
      source_transport: comparison.evidence_basis || 'public_github_actions_with_rest_attempt_metadata',
      verification: comparison.evidence_basis
        ? 'Exact public first-attempt runs and complete job lists; matching workflow-file links, publisher trigger labels, job-name multiplicities and published context: either both head repository/branch links or both exact same repository/PR references when both summaries omit head links. Missing head identity and exact webhook event remain unestablished. Distinct executed commits and all-successful baseline jobs individually completed before current run creation are required. Original-run creation is a lower bound, never an inferred exact job start. No local tests or code causality established.'
        : 'Two explicit attempt-bound publisher runs and complete job lists; comparable labels require matching workflow, event, branch, head repository, job-name multiplicities, a distinct commit, an all-successful baseline completed before current jobs, and REST/UI identity/outcome agreement. No local tests or individual assertions inferred.',
      attribution: 'GitHub public Actions pages and REST API; original project CI records.', as_of: new Date().toISOString()};
  };
  return async target => {
    const key = JSON.stringify(target), hit = memory.get(key), now = Date.now();
    if (hit && now >= hit.at && now - hit.at < (hit.body.metadata_error && !hit.body.comparison.comparable ? 10000 : 120000)) return structuredClone(hit.body);
    if (inflight.has(key)) return structuredClone(await inflight.get(key));
    if (inflight.size >= 16) throw new CIError('busy', 'Baseline verification capacity is currently full.', 503);
    const work = verify(target).then(body => {
      if (memory.size >= 64) memory.delete(memory.keys().next().value);
      memory.set(key, {body, at: Date.now()}); return body;
    }).finally(() => inflight.delete(key));
    inflight.set(key, work); return structuredClone(await work);
  };
}
