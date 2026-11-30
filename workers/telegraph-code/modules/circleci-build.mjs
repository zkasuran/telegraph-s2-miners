/** Exact public CircleCI build records, never a latest-build guess.
 * SPDX-License-Identifier: MIT
 */
const ORIGIN = 'https://circleci.com';
const MAX_BYTES = 1048576;
const UUID = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
class CircleError extends Error {
  constructor(code, message, status = 502) { super(message); this.code = code; this.status = status; }
}
export function parseCircleTarget(text) {
  const urls = text.trim().match(/https?:\/\/[^\s<>"'`]+/g) || [];
  if (urls.length !== 1) return null;
  let url;
  try { url = new URL(urls[0].replace(/[),.;]+$/, '')); } catch { return null; }
  if (url.username || url.password || url.port || url.search || url.hash) return null;
  const path = url.pathname.replace(/\/$/, '');
  if (url.origin === 'https://app.circleci.com') {
    const job = new RegExp(`^/workflow/(${UUID})/job/(${UUID})$`, 'i').exec(path);
    return job ? {kind: 'circleci_job', workflow: job[1].toLowerCase(), selector: job[2].toLowerCase()} : null;
  }
  if (url.origin !== ORIGIN) return null;
  let m = /^\/(gh|bb)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/([1-9]\d*)$/.exec(path);
  let vcs, owner, repo, selector;
  if (m) [, vcs, owner, repo, selector] = m, vcs = vcs === 'gh' ? 'github' : 'bitbucket';
  else {
    m = /^\/api\/v1\.1\/project\/(github|bitbucket)\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/([1-9]\d*)$/.exec(path);
    if (!m) return null;
    [, vcs, owner, repo, selector] = m;
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(owner) ||
      !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(repo) ||
      !Number.isSafeInteger(Number(selector))) return null;
  return {owner, repo, kind: 'circleci_build', selector, vcs};
}
function projectURL(target) {
  return `https://${target.vcs === 'github' ? 'github.com' : 'bitbucket.org'}/${target.owner}/${target.repo}`;
}
export function projectBuild(body, target, evidence) {
  const fail = (code, message) => { throw new CircleError(code, message); };
  const pipeline = `${ORIGIN}/${target.vcs === 'github' ? 'gh' : 'bb'}/${target.owner}/${target.repo}/${target.selector}`;
  if (body?.build_num !== Number(target.selector) || body.build_url !== pipeline ||
      body.username !== target.owner || body.reponame !== target.repo || body.vcs_type !== target.vcs ||
      ![projectURL(target), projectURL(target) + '.git'].includes(body.vcs_url) ||
      !/^[a-f0-9]{40}$/i.test(body.vcs_revision || '')) {
    fail('target_mismatch', 'The CircleCI source does not identify the requested repository, build and full commit.');
  }
  if (body.oss !== true) fail('unsupported_source', 'Only public open-source CircleCI build evidence is supported.');
  if (typeof body.failed !== 'boolean' || typeof body.canceled !== 'boolean' || typeof body.timedout !== 'boolean') {
    fail('invalid_source', 'CircleCI build outcome flags are missing.');
  }
  if (!Array.isArray(body.steps) || body.steps.length > 1000 || body.steps.some(s =>
      typeof s.name !== 'string' || !s.name.trim() || !Array.isArray(s.actions) || !s.actions.length)) {
    fail('incomplete_evidence', 'Published CircleCI step records are missing or malformed.');
  }
  const actions = body.steps.flatMap(s => s.actions.map(a => ({...a, name: s.name})));
  if (actions.length > 2000 || actions.some(a => !Number.isInteger(a.step) || a.step < 0 ||
      !Number.isInteger(a.index) || a.index < 0 || typeof a.status !== 'string' ||
      (a.exit_code != null && !Number.isInteger(a.exit_code))) ||
      new Set(actions.map(a => `${a.step}:${a.index}`)).size !== actions.length) {
    fail('invalid_source', 'CircleCI action identities or exit codes are invalid.');
  }
  let conclusion;
  if (body.lifecycle === 'finished') {
    if (!Number.isFinite(Date.parse(body.start_time)) || !Number.isFinite(Date.parse(body.stop_time)) ||
        Date.parse(body.stop_time) < Date.parse(body.start_time)) fail('invalid_source', 'Completed build timestamps are invalid.');
    if (body.status === 'success' && body.outcome === 'success') {
      if (body.failed || body.canceled || body.timedout || !actions.some(a => a.status === 'success') ||
          actions.some(a => !['success', 'skipped'].includes(a.status) || a.failed === true ||
            a.canceled === true || a.timedout === true || (a.exit_code != null && a.exit_code !== 0))) {
        fail('inconsistent_evidence', 'CircleCI build success conflicts with its published action records.');
      }
      conclusion = 'success';
    } else if (body.status === 'failed' && body.outcome === 'failed' && body.failed && !body.canceled && !body.timedout) {
      if (!actions.some(a => a.status === 'failed' && (a.failed === true || (a.exit_code != null && a.exit_code !== 0)))) {
        fail('incomplete_evidence', 'The failed build has no published failed-action witness.');
      }
      conclusion = 'failure';
    } else if (body.status === 'timedout' && body.outcome === 'failed' && body.timedout && !body.canceled) {
      conclusion = 'timed_out';
    } else if (body.status === 'canceled' && body.outcome === 'canceled' && body.canceled && !body.timedout) {
      conclusion = 'cancelled';
    } else fail('invalid_source', 'The completed CircleCI outcome is unknown or inconsistent; no verdict is inferred.');
  } else if (['queued', 'scheduled', 'not_running', 'running'].includes(body.status) &&
      ['queued', 'scheduled', 'not_running', 'running'].includes(body.lifecycle) && body.outcome === null &&
      !body.failed && !body.canceled && !body.timedout && body.stop_time == null) {
    conclusion = 'pending';
  } else fail('invalid_source', 'CircleCI lifecycle and outcome do not establish a supported result.');
  const passed = conclusion === 'success';
  const name = typeof body.workflows?.job_name === 'string' && body.workflows.job_name.trim() ? body.workflows.job_name : `build ${body.build_num}`;
  const summary = `The requested CircleCI job ${name} ${passed ? 'passed' : conclusion === 'pending' ? 'has not completed; a pass is not established' : `concluded ${conclusion}; it did not pass`} for commit ${body.vcs_revision}.`;
  return {intent: 'CODE_PATCH_VERIFY_GENERAL', conclusion, passed, commit: body.vcs_revision, pipeline,
    headline: summary, summary, scope: 'requested_circleci_build', repository: `${target.owner}/${target.repo}`,
    verification: 'Public execution evidence for the requested CircleCI job only; not an aggregate workflow verdict or proof of semantic patch correctness.',
    semantic_patch_correctness: 'not_established', aggregate_commit_verdict: 'not_established',
    run: {id: body.build_num, name, status: body.status, conclusion: body.outcome,
      lifecycle: body.lifecycle, head_sha: body.vcs_revision, html_url: pipeline},
    checks: actions.map(a => ({id: `${a.step}:${a.index}`, name: a.name, status: a.status,
      conclusion: a.status, exit_code: a.exit_code ?? null, url: pipeline})),
    job_coverage: {published_total: 1, retrieved: 1, complete: true},
    action_coverage: {retrieved: actions.length, scope: 'Published actions of this exact CircleCI build'},
    workflow_coverage: {complete: false, reason: 'Other jobs in the parent CircleCI workflow were not retrieved'},
    evidence, source: evidence[0].url, source_transport: 'circleci_public_exact_build_api',
    attribution: 'CircleCI public v1.1 exact-build API; original project CI execution records.', as_of: evidence[0].fetched_at};
}
export function createCircleVerifier(fetcher = fetch) {
  return async target => {
    const evidence = [], deadline = Date.now() + 16000;
    async function get(url) {
      const remaining = deadline - Date.now();
      if (remaining < 300) throw new CircleError('source_timeout', 'The bounded CircleCI job lookup timed out.', 504);
      const r = await fetcher(url, {headers: {'User-Agent': 'Telegraph-CodeWire-exact-CircleCI/2 (+https://github.com/zkasuran)', Accept: 'application/json'},
        redirect: 'manual', signal: AbortSignal.timeout(Math.min(8000, remaining))});
      if (!r.ok) throw new CircleError([403, 429].includes(r.status) ? 'source_rate_limited' : 'source_unavailable',
        `Public CircleCI build source returned HTTP ${r.status}.`, r.status === 404 ? 404 : [403, 429].includes(r.status) ? 503 : 502);
      if (Number(r.headers.get('content-length')) > MAX_BYTES) throw new CircleError('source_too_large', 'CircleCI response exceeds the bounded size.');
      const chunks = [], reader = r.body.getReader(); let size = 0;
      for (;;) {
        const {value, done} = await reader.read(); if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); throw new CircleError('source_too_large', 'CircleCI response exceeds the bounded size.'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let at = 0;
      for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length; }
      let body;
      try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new CircleError('invalid_source', 'CircleCI did not return valid JSON.'); }
      const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2, '0')).join('');
      evidence.push({url, fetched_at: new Date().toISOString(), sha256, bytes: size});
      return body;
    }
    let buildTarget = target, selected;
    if (target.kind === 'circleci_job') {
      // Resolve only the requested UUID through the documented public workflow
      // API. Pagination is bounded and never becomes a latest-project guess.
      let token, complete = false;
      const tokens = new Set(), ids = new Set(), matches = [];
      for (let page = 0; page < 5; page++) {
        const url = `${ORIGIN}/api/v2/workflow/${target.workflow}/job` +
          (token ? `?page-token=${encodeURIComponent(token)}` : '');
        const list = await get(url);
        if (!Array.isArray(list?.items) || list.items.length > 1000 ||
            (list.next_page_token != null && typeof list.next_page_token !== 'string')) {
          throw new CircleError('invalid_source', 'CircleCI workflow job pagination is malformed.');
        }
        for (const job of list.items) {
          if (typeof job?.id !== 'string' || !new RegExp(`^${UUID}$`, 'i').test(job.id) ||
              ids.has(job.id.toLowerCase()) || ids.size >= 2000) {
            throw new CircleError('invalid_source', 'CircleCI workflow job identities are invalid or duplicated.');
          }
          ids.add(job.id.toLowerCase());
          if (job.id.toLowerCase() === target.selector) matches.push(job);
        }
        // The documented workflow endpoint returns only items; some API
        // versions also publish next_page_token. Follow it only when present.
        if (list.next_page_token == null) { complete = true; break; }
        token = list.next_page_token;
        if (!token || token.length > 512 || tokens.has(token)) {
          throw new CircleError('invalid_source', 'CircleCI workflow pagination token is invalid or repeated.');
        }
        tokens.add(token);
      }
      if (!complete) throw new CircleError('incomplete_evidence', 'CircleCI workflow job pagination exceeds the bounded lookup.');
      if (matches.length !== 1) throw new CircleError('job_not_found', 'The exact requested CircleCI job is not present in the published workflow.', 404);
      selected = matches[0];
      const project = /^(gh|bb)\/([A-Za-z0-9][A-Za-z0-9_.-]{0,99})\/([A-Za-z0-9][A-Za-z0-9_.-]{0,99})$/.exec(selected.project_slug || '');
      if (!project || selected.type !== 'build' || !Number.isSafeInteger(selected.job_number) || selected.job_number < 1 ||
          typeof selected.name !== 'string' || !selected.name.trim()) {
        throw new CircleError('unsupported_source', 'The requested CircleCI job has no supported public build identity.');
      }
      buildTarget = {owner: project[2], repo: project[3], kind: 'circleci_build',
        selector: String(selected.job_number), vcs: project[1] === 'gh' ? 'github' : 'bitbucket'};
    }
    const url = `${ORIGIN}/api/v1.1/project/${buildTarget.vcs}/${encodeURIComponent(buildTarget.owner)}/${encodeURIComponent(buildTarget.repo)}/${buildTarget.selector}`;
    const build = await get(url);
    const body = projectBuild(build, buildTarget, evidence);
    if (!selected) return body;
    const status = {success: 'success', failed: 'failure', canceled: 'cancelled', timedout: 'timed_out',
      running: 'pending', queued: 'pending', not_running: 'pending', scheduled: 'pending'}[selected.status];
    if (build.workflows?.workflow_id?.toLowerCase() !== target.workflow ||
        build.workflows?.job_id?.toLowerCase() !== target.selector ||
        build.workflows?.job_name !== selected.name || status !== body.conclusion) {
      throw new CircleError('inconsistent_evidence', 'CircleCI workflow and exact-build records disagree on the requested job identity or outcome.');
    }
    return {...body, pipeline: `https://app.circleci.com/workflow/${target.workflow}/job/${target.selector}`,
      build_pipeline: body.pipeline, requested_patch: `https://app.circleci.com/workflow/${target.workflow}/job/${target.selector}`,
      requested_job: {id: target.selector, workflow_id: target.workflow, job_number: selected.job_number,
        project_slug: selected.project_slug, name: selected.name, status: selected.status},
      source_transport: 'circleci_public_workflow_job_and_exact_build_apis'};
  };
}
