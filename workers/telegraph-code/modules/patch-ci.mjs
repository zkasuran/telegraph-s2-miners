/** Requested public CI verification. No generated verdicts or executed input.
 * SPDX-License-Identifier: MIT
 */
import {createPublicRunVerifier} from './public-ci.mjs';
import {createPublicCheckVerifier} from './public-check.mjs';
import {createFailureVerifier, withFailureFallback} from './commit-failure.mjs';
import {createCommitChecksVerifier} from './commit-checks.mjs';
import {parseCircleTarget, createCircleVerifier} from './circleci-build.mjs';
import {createCommitDocumentVerifier} from './commit-document.mjs';
const API = 'https://api.github.com';
const UA = 'Telegraph-CodeWire-requested-CI/1 (+https://github.com/zkasuran)';
const MAX_BYTES = 1048576;
const memory = new Map();
const inflight = new Map();
export class CIError extends Error {
  constructor(code, message, status = 502) { super(message); this.code = code; this.status = status; }
}
export function parseTarget(text) {
  // A whole question can quote its URL as a Markdown code span. Remove only
  // matching complete backtick delimiters; malformed spans and URL suffixes
  // still reach strict target validation, and multiple targets stay multiple.
  const value = text.trim().replace(/(^|[^`])(`+)(https:\/\/(?:github\.com|api\.github\.com)\/[^\s<>"'`]+)\2(?!`)/g, '$1$3');
  const urls = value.match(/https:\/\/(?:github\.com|api\.github\.com)\/[^\s<>"']+/g) || [];
  let owner, repo, kind, selector, attempt, job, format, jobName, expectedCommit;
  if (urls.length === 1) {
    const start = value.indexOf(urls[0]);
    const before = value.slice(0, start).trim();
    const after = value.slice(start + urls[0].length).trim();
    const named = /^(?:did (?:the )?job named "([^"\r\n]{1,200})" pass in (?:this |the )?(?:CI |workflow )?run|verify (?:the )?job named "([^"\r\n]{1,200})" (?:in|at) (?:this |the )?(?:CI |workflow )?run)$/i.exec(before);
    const commitClause = /^(?:verify|check) (?:the )?(?:CI |workflow )?(?:result|status|outcome) for commit ([a-f0-9]{40}) at$/i.exec(before);
    let url;
    const link = named || commitClause ? urls[0].replace(/[?.!]+$/, '') : urls[0].replace(/[),.;]+$/, '');
    try { url = new URL(link); } catch { return null; }
    if (url.hash || url.username || url.password || url.port) return null;
    const parts = url.pathname.replace(/\/$/, '').split('/').slice(1);
    if (url.hostname === 'api.github.com') {
      if (parts.shift() !== 'repos') return null;
    }
    [owner, repo] = parts.splice(0, 2);
    if (parts[0] === 'actions' && parts[1] === 'runs' && /^[1-9]\d*$/.test(parts[2] || '')) {
      kind = 'run'; selector = parts[2];
      if (parts.length === 5 && parts[3] === 'attempts' && /^[1-9]\d*$/.test(parts[4])) attempt = parts[4];
      else if (url.hostname === 'github.com' && parts.length === 5 && parts[3] === 'job' && /^[1-9]\d*$/.test(parts[4])) job = parts[4];
      else if (parts.length !== 3) return null;
    } else if (url.hostname === 'api.github.com' && parts[0] === 'actions' &&
               parts[1] === 'jobs' && parts.length === 3 && /^[1-9]\d*$/.test(parts[2])) {
      // Actions publishes this job ID as its check ID. The public verifier
      // still requires the exact selected check and complete run's job with
      // that ID, matching repository, commit and native outcome.
      kind = 'check'; selector = parts[2];
    } else if (((url.hostname === 'api.github.com' && parts[0] === 'check-runs') ||
                (url.hostname === 'github.com' && parts[0] === 'runs')) &&
               parts.length === 2 && /^[1-9]\d*$/.test(parts[1])) {
      kind = 'check'; selector = parts[1];
    } else if (url.hostname === 'github.com' && parts[0] === 'commit' && parts.length === 2 &&
               /^([a-f0-9]{7,40})\.(patch|diff)$/i.test(parts[1])) {
      const match = /^([a-f0-9]{7,40})\.(patch|diff)$/i.exec(parts[1]);
      kind = 'commit_document'; selector = match[1]; format = match[2].toLowerCase();
    } else if (['commit', 'commits'].includes(parts[0]) &&
               (parts.length === 2 || (url.hostname === 'github.com' && parts[0] === 'commit' && parts.length === 3 && parts[2] === 'checks')) &&
               /^[a-f0-9]{7,40}$/i.test(parts[1])) {
      kind = parts.length === 3 ? 'commit_checks' : 'commit'; selector = parts[1];
    } else if (['pull', 'pulls'].includes(parts[0]) && parts.length === 2 && /^[1-9]\d*$/.test(parts[1])) {
      kind = 'pull'; selector = parts[1];
    } else return null;
    // GitHub's run UI publishes ?attempt=N. Preserve that exact attempt in
    // source navigation and cache identity; never silently use the latest one.
    if (url.search) {
      const entries = [...url.searchParams.entries()];
      if (kind !== 'run' || url.hostname !== 'github.com' || entries.length !== 1 ||
          entries[0][0] !== 'attempt' || !/^[1-9]\d*$/.test(entries[0][1]) ||
          !Number.isSafeInteger(Number(entries[0][1])) ||
          (attempt && attempt !== entries[0][1])) return null;
      attempt = entries[0][1];
    }
    // Bind explicit qualifiers only in bounded questions about an Actions
    // run. The URL remains the publisher target and supplies no job by name.
    if (named || commitClause) {
      if (kind !== 'run' || !/^[?.!]*$/.test(after)) return null;
      if (named) {
        if (!attempt) return null;
        jobName = named[1] ?? named[2];
        if (!jobName.trim() || jobName !== jobName.trim()) return null;
      }
      if (commitClause) {
        expectedCommit = commitClause[1].toLowerCase();
      }
    }
  } else if (urls.length === 0) {
    const match = value.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)@([a-f0-9]{7,40})$/i);
    if (!match) return null;
    [, owner, repo, selector] = match; kind = 'commit';
  } else return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(owner || '') ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repo || '') || ['.', '..'].includes(repo)) return null;
  if (!['commit', 'commit_checks', 'commit_document'].includes(kind) && !Number.isSafeInteger(Number(selector))) return null;
  if (attempt && !Number.isSafeInteger(Number(attempt))) return null;
  if (job && !Number.isSafeInteger(Number(job))) return null;
  return {owner, repo, kind, selector, ...(attempt ? {attempt} : {}), ...(job ? {job} : {}), ...(format ? {format} : {}),
    ...(jobName ? {jobName} : {}), ...(expectedCommit ? {expectedCommit} : {})};
}
function conclusion(record) {
  if (record.status !== 'completed') return 'pending';
  if (['success', 'failure', 'cancelled', 'skipped', 'neutral', 'timed_out'].includes(record.conclusion)) return record.conclusion;
  if (['action_required', 'startup_failure'].includes(record.conclusion)) return 'failure';
  // Unknown conclusions cannot become successful checks.
  return 'pending';
}
function aggregate(records) {
  const values = records.map(conclusion);
  for (const value of ['failure', 'timed_out', 'cancelled', 'pending', 'success', 'skipped', 'neutral']) {
    if (values.includes(value)) return value;
  }
  throw new CIError('no_ci_evidence', 'No public CI checks were found for this exact commit.', 422);
}
function latest(records, key) {
  const map = new Map();
  for (const row of records) {
    const name = key(row), old = map.get(name);
    if (!old || Number(row.id) > Number(old.id)) map.set(name, row);
  }
  return [...map.values()];
}
export function createVerifier(fetcher = fetch) {
  return async function verify(target, {budgetMs = 22000} = {}) {
    const evidence = [], started = Date.now();
    const root = `/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`;
    async function get(path) {
      const remaining = Math.min(22000, budgetMs) - (Date.now() - started);
      if (remaining < 300) throw new CIError('source_timeout', 'The bounded public CI lookup timed out.');
      const url = API + path;
      const r = await fetcher(url, {headers: {'User-Agent': UA, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28'}, redirect: 'manual', signal: AbortSignal.timeout(Math.min(8000, remaining))});
      if (!r.ok) {
        const status = r.status === 404 ? 404 : r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0') ? 503 : 502;
        throw new CIError(status === 503 ? 'source_rate_limited' : 'source_unavailable', `Public GitHub CI source returned HTTP ${r.status}.`, status);
      }
      if (Number(r.headers.get('content-length')) > MAX_BYTES) throw new CIError('source_too_large', 'CI source exceeds the bounded response size.');
      const reader = r.body.getReader(); let size = 0; const chunks = [];
      for (;;) {
        const {value, done} = await reader.read(); if (done) break;
        size += value.byteLength; if (size > MAX_BYTES) { await reader.cancel(); throw new CIError('source_too_large', 'CI source exceeds the bounded response size.'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      let body; try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new CIError('invalid_source', 'CI source did not return valid JSON.'); }
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
      evidence.push({url, fetched_at: new Date().toISOString(), sha256: hash, bytes: size});
      return {body, more: /rel="next"/.test(r.headers.get('link') || '')};
    }
    async function pages(path, field) {
      let result = [], expected;
      for (let page = 1; page <= 5; page++) {
        const {body, more} = await get(path + (path.includes('?') ? '&' : '?') + `per_page=100&page=${page}`);
        if (!Array.isArray(body[field])) throw new CIError('invalid_source', `CI source is missing ${field}.`);
        result.push(...body[field]);
        if (field === 'jobs' && (!Number.isInteger(body.total_count) || body.total_count < 0 ||
            (expected !== undefined && expected !== body.total_count))) {
          throw new CIError('incomplete_evidence', 'Attempt-pinned job pagination has no consistent total.');
        }
        if (typeof body.total_count === 'number') expected = body.total_count;
        if (expected !== undefined && result.length > expected) throw new CIError('inconsistent_evidence', 'CI records exceed their published total.');
        if (!more && body[field].length < 100 && (expected === undefined || result.length >= expected)) return result;
        if (!more && expected !== undefined && result.length >= expected) return result;
      }
      throw new CIError('incomplete_evidence', 'CI pagination exceeds the bounded lookup; no partial success is reported.');
    }
    let commit, records, pipeline, scope;
    if (target.kind === 'run') {
      const runPath = root + `/actions/runs/${target.selector}` + (target.attempt ? `/attempts/${target.attempt}` : '');
      const run = (await get(runPath)).body;
      if (String(run.id) !== target.selector || !/^[a-f0-9]{40}$/i.test(run.head_sha || '') ||
          run.html_url !== `https://github.com/${target.owner}/${target.repo}/actions/runs/${target.selector}` ||
          run.url !== API + root + `/actions/runs/${target.selector}` ||
          typeof run.name !== 'string' || !run.name.trim() ||
          (target.attempt && String(run.run_attempt) !== target.attempt)) throw new CIError('target_mismatch', 'GitHub did not identify the requested run and commit.');
      commit = run.head_sha;
      const attempt = run.run_attempt;
      if (!Number.isInteger(attempt) || attempt < 1) throw new CIError('invalid_source', 'GitHub run attempt is missing.');
      records = await pages(root + `/actions/runs/${run.id}/attempts/${attempt}/jobs`, 'jobs');
      if (new Set(records.map(j => j.id)).size !== records.length || records.some(j =>
          !Number.isSafeInteger(j.id) || j.id < 1 || j.run_id !== run.id || j.run_attempt !== attempt ||
          j.head_sha !== commit || j.run_url !== run.url || typeof j.name !== 'string' || !j.name.trim() ||
          j.html_url !== run.html_url + `/job/${j.id}`)) {
        throw new CIError('target_mismatch', 'CI jobs do not match the requested run, attempt and commit.');
      }
      const result = conclusion(run);
      if (result === 'success' && (!records.length || !records.some(j => conclusion(j) === 'success') || ['failure', 'timed_out', 'cancelled', 'pending'].includes(aggregate(records)))) {
        throw new CIError('inconsistent_evidence', 'Workflow success could not be corroborated by its jobs.');
      }
      pipeline = run.html_url; scope = 'requested_workflow_run';
      const body = resultBody(result, commit, pipeline, records, evidence, scope);
      body.run = {id: run.id, name: run.name, run_attempt: attempt, status: run.status, conclusion: run.conclusion, head_sha: commit, html_url: pipeline};
      body.job_coverage = {published_total: records.length, retrieved: records.length, complete: true};
      if (run.conclusion === 'action_required') body.headline = body.summary = `The requested CI run requires action for commit ${commit} (GitHub conclusion: action_required); a pass is not established.`;
      if (run.conclusion === 'startup_failure') body.headline = body.summary = `The requested CI run could not start for commit ${commit} (GitHub conclusion: startup_failure); it did not pass.`;
      return body;
    }
    let ref = target.selector;
    if (target.kind === 'pull') {
      const pr = (await get(root + `/pulls/${target.selector}`)).body;
      if (String(pr.number) !== target.selector || !/^[a-f0-9]{40}$/i.test(pr.head?.sha || '')) throw new CIError('target_mismatch', 'The requested pull request head could not be identified.');
      ref = pr.head.sha; scope = 'pull_request_head_commit';
    } else scope = 'requested_commit';
    const resolved = (await get(root + `/commits/${encodeURIComponent(ref)}`)).body;
    if (!/^[a-f0-9]{40}$/i.test(resolved.sha || '') || !resolved.sha.toLowerCase().startsWith(ref.toLowerCase())) throw new CIError('target_mismatch', 'The requested commit could not be resolved.');
    commit = resolved.sha;
    const runs = latest(await pages(root + `/actions/runs?head_sha=${commit}`, 'workflow_runs'), r => r.workflow_id);
    if (runs.some(r => r.head_sha !== commit)) throw new CIError('target_mismatch', 'Workflow results do not match the requested commit.');
    const checks = latest(await pages(root + `/commits/${commit}/check-runs?filter=latest`, 'check_runs'), r => `${r.app?.id}:${r.name}`);
    if (checks.some(r => r.head_sha !== commit)) throw new CIError('target_mismatch', 'Check results do not match the requested commit.');
    const status = (await get(root + `/commits/${commit}/status?per_page=100`)).body;
    if (status.sha !== commit || !Array.isArray(status.statuses) || !Number.isInteger(status.total_count) || status.total_count !== status.statuses.length) throw new CIError('incomplete_evidence', 'Legacy commit status coverage is incomplete.');
    const statuses = status.statuses.map(s => ({id: s.id, name: s.context, html_url: s.target_url, status: s.state === 'pending' ? 'in_progress' : 'completed', conclusion: s.state === 'success' ? 'success' : ['error', 'failure'].includes(s.state) ? 'failure' : null}));
    records = [...runs, ...checks, ...statuses]; pipeline = resolved.html_url;
    // g43: keep source-derived coverage fields available on the successful REST
    // branch as on the public-page branch. These APIs did not retrieve complete
    // attempt-specific workflow job lists; do not claim that coverage or semantics.
    const body = resultBody(aggregate(records), commit, pipeline, records, evidence, scope);
    const published = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/commit\/[a-f0-9]{40}$/i.exec(resolved.html_url || '');
    if (!published || published[1].toLowerCase() !== `${target.owner}/${target.repo}`.toLowerCase()) {
      throw new CIError('target_mismatch', 'Published commit URL does not identify the requested repository.');
    }
    body.repository = published[1];
    body.workflows = runs.map(r => ({run: {id: r.id, name: r.name, run_attempt: r.run_attempt,
      status: r.status, conclusion: r.conclusion, head_sha: r.head_sha, html_url: r.html_url},
      job_coverage: {complete: false, reason: 'Attempt-specific workflow jobs not retrieved by this REST commit route'}}));
    body.job_coverage = {complete: false, reason: 'Run, check and status records retrieved; complete attempt-specific workflow job lists not retrieved'};
    body.workflow_coverage = {retrieved: runs.length, complete: false,
      scope: 'Latest indexed run per workflow; complete attempt-specific job coverage not established'};
    body.aggregate_commit_verdict = 'observed_run_check_status_records_only';
    body.semantic_patch_correctness = 'not_established';
    // Transport metadata is part of the commit response contract on both the
    // primary and fallback branches. A recovered REST route is not an error:
    // state that explicitly rather than dropping the fallback's public fields
    // or inventing a quota failure. Keep the narrower job-coverage declaration.
    body.source_transport = 'github_rest_actions_checks_status_api';
    body.requested_patch = `https://github.com/${target.owner}/${target.repo}/${target.kind === 'pull' ? 'pull' : 'commit'}/${target.selector}`;
    body.primary_transport_error = {occurred: false, code: 'none'};
    body.transport_note = 'The primary GitHub REST lookup succeeded; no primary transport error occurred. Run, check and legacy status records were retrieved. Complete attempt-specific workflow job coverage and semantic patch correctness remain unestablished.';
    return body;
  };
}
function resultBody(result, commit, pipeline, records, evidence, scope) {
  const passed = result === 'success';
  const summary = passed ? `The requested CI checks passed for commit ${commit}.` : result === 'pending' ? `The requested CI checks have not completed for commit ${commit}; a pass is not established.` : `The requested CI checks concluded ${result} for commit ${commit}; they did not pass.`;
  return {intent: 'CODE_PATCH_VERIFY_GENERAL', conclusion: result, passed, commit, pipeline,
    headline: summary, summary, scope, verification: 'Public CI execution records; not proof of semantic correctness or absence of all regressions.',
    checks: records.map(r => ({id: r.id, name: r.name, status: r.status, conclusion: r.conclusion, url: r.html_url})),
    evidence, source: evidence[0].url, attribution: 'GitHub public Actions, Checks and Commit Status APIs; original project CI records.', as_of: new Date().toISOString()};
}
const verify = createVerifier();
const verifyCommit = withFailureFallback(verify, createFailureVerifier());
const verifyPublicRun = createPublicRunVerifier();
const verifyCircleBuild = createCircleVerifier();
export function withUnnamedRunFallback(publicRun, restRun) {
  return async target => {
    const started = Date.now();
    try { return await publicRun(target); }
    catch (error) {
      // Dynamic Actions runs need not publish a workflow-name header or a
      // workflow-file tab. Do not guess either from the visible run title.
      // Only this known presentation failure permits the complete REST path.
      if (target.kind !== 'run' || error.code !== 'invalid_source' ||
          error.message !== 'Public workflow name is missing.' || Date.now() - started > 4000) throw error;
      const body = await restRun(target, {budgetMs: 22000 - (Date.now() - started)});
      return {...body, source_transport: 'rest_actions_after_missing_public_workflow_name',
        transport_note: 'The public run page omitted its workflow-name header. Exact run, attempt, commit and complete job evidence were retrieved from the GitHub Actions REST API; no workflow name or result was inferred from the page title.'};
    }
  };
}
const verifyRequestedRun = withUnnamedRunFallback(verifyPublicRun, verify);
const verifyCommitChecks = createCommitChecksVerifier();
// A bare immutable commit may have complete public Checks-page evidence even
// when REST is quota-denied and its unrelated commit-diff page is unavailable.
// Preserve the primary all-provider REST result when available. The fallback
// concludes only the existing explicitly published Actions-page scope.
export function withExactCommitChecksFallback(primary, publicChecks) {
  return async target => {
    const started = Date.now();
    try { return await primary(target); }
    catch (error) {
      if (target.kind !== 'commit' || !/^[a-f0-9]{7,40}$/i.test(target.selector) ||
          !['source_rate_limited', 'source_unavailable', 'source_timeout'].includes(error.code)) throw error;
      const budgetMs = 22000 - (Date.now() - started);
      if (budgetMs < 2000) throw error;
      try {
        const body = await publicChecks({...target, kind: 'commit_checks'}, {budgetMs});
        const repository = `${target.owner}/${target.repo}`;
        if (!/^[a-f0-9]{40}$/i.test(body.commit || '') || !body.commit.toLowerCase().startsWith(target.selector.toLowerCase()) ||
            body.repository?.toLowerCase() !== repository.toLowerCase() ||
            body.scope !== 'published_actions_runs_on_requested_commit_checks_page' ||
            !body.workflow_coverage?.complete || !body.job_coverage?.complete ||
            typeof body.passed !== 'boolean' || body.passed !== (body.conclusion === 'success')) {
          throw new CIError('inconsistent_evidence', 'The exact-commit public fallback lacks matching identity and complete scoped evidence.');
        }
        return {...body, requested_patch: `https://github.com/${repository}/commit/${target.selector}`,
          primary_transport_error: {code: error.code, status: error.status},
          transport_note: 'REST was unavailable. The publisher resolves any abbreviated SHA before the exact Checks page and linked Actions runs are read. The result covers only that published page. Current all-provider aggregate CI, workflow supersession and semantic patch correctness remain unestablished.'};
      } catch (fallbackError) {
        // Integrity disagreement remains an integrity error. Missing or capped
        // evidence must never replace unavailable primary evidence with a pass.
        if (['target_mismatch', 'inconsistent_evidence', 'invalid_source'].includes(fallbackError.code)) throw fallbackError;
        throw error;
      }
    }
  };
}
const verifyExactCommitPublic = withExactCommitChecksFallback(verify, (target, {budgetMs}) => {
  const deadline = Date.now() + budgetMs;
  const boundedFetch = (url, options) => {
    const remaining = deadline - Date.now();
    if (remaining < 300) throw new CIError('source_timeout', 'The combined exact-commit evidence budget expired.', 504);
    return fetch(url, {...options, signal: AbortSignal.timeout(Math.min(8000, remaining))});
  };
  return createCommitChecksVerifier(boundedFetch)(target);
});
// Keep the previous failure-witness route when neither REST nor complete
// public-page coverage is available, within its original combined time budget.
const verifyExactCommit = withFailureFallback(verifyExactCommitPublic, createFailureVerifier());
// The document and every subsequent CI fetch share one absolute source budget.
// Existing direct commit/run paths are unchanged. No detached lookup continues
// past the document route's deadline and no incomplete source becomes a pass.
const verifyCommitDocument = createCommitDocumentVerifier((target, {budgetMs}) => {
  const deadline = Date.now() + budgetMs;
  const boundedFetch = (url, options) => {
    const remaining = deadline - Date.now();
    if (remaining < 300) throw new CIError('source_timeout','The combined commit-document source budget expired.',504);
    return fetch(url,{...options,signal:AbortSignal.timeout(Math.min(8000,remaining))});
  };
  const primary = createVerifier(boundedFetch);
  const publicChecks = createCommitChecksVerifier(boundedFetch);
  return withFailureFallback(withExactCommitChecksFallback(primary, publicChecks),createFailureVerifier(boundedFetch))(target);
});
const verifyPublicCheck = createPublicCheckVerifier(verifyRequestedRun, requestedJob);
export function requestedJob(body, target) {
  if (target.expectedCommit && (body.commit?.toLowerCase() !== target.expectedCommit ||
      body.run?.head_sha?.toLowerCase() !== target.expectedCommit))
    throw new CIError('target_mismatch', 'The published attempt tested a different commit; no result is inferred for the requested commit.', 422);
  if (!target.job && !target.jobName) return body;
  if (String(body.run?.id) !== target.selector ||
      (target.attempt && String(body.run?.run_attempt) !== target.attempt)) {
    throw new CIError('target_mismatch', 'The job source does not match the requested run and attempt.');
  }
  if (target.jobName && (!body.job_coverage?.complete || body.job_coverage.published_total !== body.checks?.length ||
      body.job_coverage.retrieved !== body.checks?.length))
    throw new CIError('incomplete_evidence', 'Named job selection requires the complete published job list.');
  const matches = body.checks.filter(job => target.jobName ? job.name === target.jobName : String(job.id) === target.job);
  if (matches.length !== 1) {
    if (target.jobName) throw new CIError('job_not_unique', 'The exact job name does not identify one job in this attempt. Supply its job URL.', 422);
    throw new CIError('job_not_found', 'The requested job is not present in this complete run attempt. Supply ?attempt=N for an older attempt.', 404);
  }
  const job = matches[0];
  const jobId = target.job || String(job.id);
  const runPath = /^https:\/\/github\.com\/([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+)\/actions\/runs\/([1-9]\d*)$/.exec(body.run.html_url);
  const expectedURL = `${body.run.html_url}/job/${jobId}`;
  if (!runPath || runPath[1].toLowerCase() !== `${target.owner}/${target.repo}`.toLowerCase() ||
      runPath[2] !== target.selector || !Number.isSafeInteger(job.id) || job.id < 1 || String(job.id) !== jobId ||
      job.url !== expectedURL || job.status !== 'completed' ||
      !['success', 'failure', 'cancelled', 'skipped', 'neutral', 'timed_out'].includes(job.conclusion)) {
    throw new CIError('inconsistent_evidence', 'The requested job identity or completed outcome could not be corroborated.');
  }
  const passed = job.conclusion === 'success';
  const headline = passed ? `The requested CI job ${job.name} passed for commit ${body.commit}.` :
    `The requested CI job ${job.name} concluded ${job.conclusion} for commit ${body.commit}; it did not pass.`;
  return {...body, conclusion: job.conclusion, passed, pipeline: job.url,
    headline, summary: `${headline} This is a single-job result; the parent workflow's recorded conclusion is ${body.run.conclusion}.`,
    scope: 'requested_workflow_job', checks: [job], job,
    workflow_job_coverage: body.job_coverage,
    job_coverage: {published_total: 1, retrieved: 1, complete: true},
    verification: 'Public CI execution record for the requested job only; not a claim that the entire workflow passed or that a patch is semantically correct.'};
}
export function sourceLifetime(body) {
  if (body?.scope === 'requested_circleci_build' && body.run?.lifecycle === 'finished') return 300000;
  if (body?.scope === 'published_actions_runs_on_requested_commit_checks_page' &&
      body.workflow_coverage?.complete && body.job_coverage?.complete) return 120000;
  return ['requested_workflow_run', 'requested_workflow_job'].includes(body?.scope) && body.run?.status === 'completed' &&
    !['action_required', 'startup_failure'].includes(body.run?.conclusion) ? 300000 : 10000;
}
export async function handlePatchCI(request, ctx) {
   const response = (body, status = 200, cacheStatus = 'miss') => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-codewire-patch-revision': 'requested-ci-v24-resolved-document', 'x-codewire-patch-cache': cacheStatus, ...(status === 405 ? {allow: 'GET'} : {})}});
  if (request.method !== 'GET') return response({error: 'method_not_allowed', detail: 'Use GET with patch.'}, 405);
  const q = new URL(request.url).searchParams;
  const keys = ['patch', 'diff', 'code', 'change', 'question', 'query', 'q', 'text', 'input', 'content', 'prompt', 'message'];
  const supplied = keys.flatMap(k => q.getAll(k)).filter(v => v.trim());
  const text = supplied[0] || '';
   if (!text) return response({error: 'invalid_input', detail: 'Supply one requested public GitHub workflow run, commit, pull request or exact CircleCI build as patch.'}, 400);
  if (supplied.some(value => [...value].length > 20000)) return response({error: 'input_too_large', detail: 'The complete input exceeds 20000 characters.'}, 413);
   const parseInput = value => {
     const circle = parseCircleTarget(value);
     if (circle) return circle;
     // An invalid/multiple CircleCI target must not silently select a different
     // GitHub URL quoted in the same question as its replacement CI target.
     if (/https?:\/\/(?:circleci\.com|app\.circleci\.com)(?:[/:?#]|$)/i.test(value)) return null;
     return parseTarget(value);
   };
   const target = parseInput(text);
  // Builders can supply both an extracted patch URL and its surrounding
  // question. Accept them only when every distinct value independently resolves
  // to the exact same repository, target kind, selector, attempt and job.
  // An unparseable value must never be discarded in favor of another alias.
  const values = [...new Set(supplied.map(value => value.trim()))];
  if (values.length > 1 && (!target || values.slice(1).some(value =>
       JSON.stringify(parseInput(value)) !== JSON.stringify(target)))) {
    return response({error: 'ambiguous_input', detail: 'Supply one patch target; repeated parameters and aliases must agree.'}, 400);
  }
    if (!target) return response({error: 'unsupported_patch', detail: 'Supply one public GitHub Actions run or job URL (including the Actions job API URL), Actions-backed check-run URL, commit URL (including SHA-resolved .patch/.diff documents), pull request URL, owner/repo@commit, or exact public CircleCI build URL. An inline diff has no public CI execution evidence.'}, 422);
  const key = JSON.stringify(target), hit = memory.get(key);
  if (hit && Date.now() >= hit.at && Date.now() - hit.at < sourceLifetime(hit.body)) return response(hit.body, 200, 'memory');
  // Completed records have a bounded five-minute snapshot lifetime; approval
  // and mutable/pending records retain ten seconds. Hits never renew source age.
  const cache = typeof caches === 'undefined' ? null : caches.default;
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(x => x.toString(16).padStart(2, '0')).join('');
    const cacheKey = new Request(`https://telegraph-code.margyn.workers.dev/__patch-ci-cache-v${target.kind === 'commit_document' ? target.selector.length < 40 ? 14 : 13 : 12}/${hash}`);
  const cacheIO = work => Promise.race([Promise.resolve().then(work), new Promise(resolve => setTimeout(() => resolve(null), 200))]);
  if (cache) {
    try {
      const cached = await cacheIO(() => cache.match(cacheKey));
      if (cached) {
        const text = await cacheIO(() => cached.text());
        if (typeof text === 'string' && text.length <= 128000) {
          const envelope = JSON.parse(text), body = envelope.body, at = Date.parse(body?.evidence?.[0]?.fetched_at);
          if (envelope.target === key && body?.intent === 'CODE_PATCH_VERIFY_GENERAL' && !body.error &&
              typeof body.passed === 'boolean' && body.passed === (body.conclusion === 'success') &&
              (!target.jobName || body.scope === 'requested_workflow_job' && body.job?.name === target.jobName) &&
              (!target.expectedCommit || body.commit?.toLowerCase() === target.expectedCommit && body.run?.head_sha?.toLowerCase() === target.expectedCommit) &&
               Number.isFinite(at) && Date.now() >= at && Date.now() - at < sourceLifetime(body)) {
            if (memory.size >= 128) memory.delete(memory.keys().next().value);
            memory.set(key, {body, at}); return response(body, 200, 'edge');
          }
        }
      }
    } catch { /* Optional edge failure is a miss, not a CI verdict. */ }
  }
  try {
    if (!inflight.has(key)) {
      if (inflight.size >= 64) throw new CIError('busy', 'Public CI verification capacity is temporarily full.', 503);
       inflight.set(key, (['circleci_build', 'circleci_job'].includes(target.kind) ? verifyCircleBuild(target) : target.kind === 'commit_document' ? verifyCommitDocument(target) : target.kind === 'run' ? verifyRequestedRun(target).then(body => requestedJob(body, target)) : target.kind === 'check' ? verifyPublicCheck(target) : target.kind === 'commit_checks' ? verifyCommitChecks(target) : target.kind === 'commit' ? verifyExactCommit(target) : verifyCommit(target)).then(body => {
        if (memory.size >= 128) memory.delete(memory.keys().next().value);
        memory.set(key, {body, at: Date.parse(body.evidence[0].fetched_at)}); return body;
      }).finally(() => inflight.delete(key)));
    }
    const body = await inflight.get(key);
    const remaining = Math.floor((Date.parse(body.evidence[0].fetched_at) + sourceLifetime(body) - Date.now()) / 1000);
    if (cache && remaining > 0) {
      const write = Promise.resolve().then(() => cache.put(cacheKey, new Response(JSON.stringify({target: key, body}), {headers: {'content-type': 'application/json', 'cache-control': `public, max-age=${remaining}`}}))).catch(() => {});
      // A bounded foreground wait must not cancel the cache write when this
      // request ends. Cloudflare keeps the real operation alive via waitUntil.
      if (typeof ctx?.waitUntil === 'function') ctx.waitUntil(write);
      else await cacheIO(() => write);
    }
    return response(body);
  } catch (error) {
    return response({error: error.code || 'source_unavailable', detail: error instanceof CIError ? error.message : `Public CI evidence could not be retrieved: ${String(error.message || error).slice(0, 160)}`, intent: 'CODE_PATCH_VERIFY_GENERAL', as_of: new Date().toISOString()}, error.status || 502);
  }
}
