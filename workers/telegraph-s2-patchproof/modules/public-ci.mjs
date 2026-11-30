/** Public requested Actions-page metadata, not generated patch verdicts.
 * SPDX-License-Identifier: MIT
 * No fixed repository/run catalog. Only links published by the requested page
 * are followed, restricted to that exact run on github.com.
 */
const UA = 'Telegraph-CodeWire-public-CI/3 (+https://github.com/zkasuran)';
const MAX_BYTES = 1048576;
function fail(code, message, status = 502) {
  throw Object.assign(new Error(message), {code, status});
}
function entity(text) {
  return text.replace(/&(?:amp|quot|apos|lt|gt|#39|#\d+|#x[\da-f]+);/gi, value => {
    const common = {'&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&#39;': "'"};
    if (common[value]) return common[value];
    const n = value.startsWith('&#x') ? parseInt(value.slice(3, -1), 16) : parseInt(value.slice(2, -1), 10);
    return Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd';
  });
}
function clean(text) { return entity(text.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim(); }
function attribute(tag, name) {
  const match = tag.match(new RegExp('(?:^|\\s)' + name + '="([^"]*)"'));
  return match ? entity(match[1]) : null;
}
function visible(html) { return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ''); }
function escapeRE(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

export function navigation(html, base, requestedAttempt, workflow = false) {
  const candidates = [...html.matchAll(/<script\b[^>]*data-target="react-partial.embeddedData"[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => { try { return JSON.parse(m[1]).props; } catch { return null; } })
    .filter(p => p?.jobGroupsFetchUrl && p.summaryHref === base);
  if (candidates.length !== 1) fail('invalid_source', 'Public run navigation does not uniquely identify the requested run.');
  const nav = candidates[0], jobsURL = new URL(nav.jobGroupsFetchUrl, 'https://github.com');
  const attempt = jobsURL.searchParams.get('attempt');
  // GitHub's workflow tab identifies the immutable run head, but its public
  // navigation omits the attempt. Job/status evidence is separately pinned.
  if (workflow && nav.workflowFileSelected === true && jobsURL.origin === 'https://github.com' &&
      jobsURL.pathname === base + '/job_groups_batch' && !jobsURL.search) return {attempt: null};
  if (jobsURL.origin !== 'https://github.com' || jobsURL.pathname !== base + '/job_groups_batch' ||
      !/^[1-9]\d*$/.test(attempt || '') || (requestedAttempt && requestedAttempt !== attempt) ||
      [...jobsURL.searchParams.keys()].some(k => k !== 'attempt')) {
    fail('target_mismatch', 'Public run navigation does not match the requested attempt.');
  }
  return {attempt: Number(attempt), jobsPath: jobsURL.pathname + jobsURL.search};
}

export function runMetadata(html, base) {
  const page = visible(html);
  const summaryStart = page.indexOf('aria-label="Workflow run summary"');
  const summaryEnd = page.indexOf('data-url="' + base + '/concurrency_banner_partial"', summaryStart);
  if (summaryStart < 0 || summaryEnd < summaryStart) fail('invalid_source', 'Public run summary is missing.');
  const summary = page.slice(summaryStart, summaryEnd);
  const labels = [...summary.matchAll(/>Status<\/span>\s*<span\b[^>]*>([^<]*)<\/span>/g)].map(m => clean(m[1]));
  if (labels.length !== 1) fail('invalid_source', 'Public run status is missing or ambiguous.');
  const states = {
    'Success': ['completed', 'success'], 'Failure': ['completed', 'failure'],
    'Cancelled': ['completed', 'cancelled'], 'Skipped': ['completed', 'skipped'],
    'Neutral': ['completed', 'neutral'], 'Timed out': ['completed', 'timed_out'],
    'Action required': ['completed', 'action_required'],
    'In progress': ['in_progress', null], 'Queued': ['queued', null],
    'Waiting': ['waiting', null], 'Pending': ['pending', null],
  };
  if (!Object.hasOwn(states, labels[0])) fail('invalid_source', 'Public run status is not supported; no conclusion was guessed.');
  const name = page.match(/<span\b[^>]*class="PageHeader-parentLink-label"[^>]*>([\s\S]*?)<\/span>/);
  if (!name || !clean(name[1])) fail('invalid_source', 'Public workflow name is missing.');
  const matrixPaths = [...page.matchAll(/data-update-url="([^"]*)"/g)].map(m => entity(m[1])).filter(p => p.includes('/graph/matrix/'));
  for (const path of matrixPaths) {
    const url = new URL(path, 'https://github.com');
    if (url.origin !== 'https://github.com' || !url.pathname.startsWith(base + '/graph/matrix/') ||
         // GitHub publishes both unpadded URL-safe tokens and padded Base64
         // matrix IDs. Padding is valid only at the end; origin, run, attempt
         // and query-key checks still bind every link to the requested source.
          // Long publisher Base64 IDs can contain an encoded line wrap. Follow
          // the exact published path; accept only %0A within the token, keeping
          // origin, run, attempt, query and padding validation intact.
          !/^[A-Za-z0-9_+-]+(?:%0[aA][A-Za-z0-9_+-]+)*={0,2}$/.test(url.pathname.slice((base + '/graph/matrix/').length)) ||
        url.searchParams.get('expanded') !== 'true' || !/^[1-9]\d*$/.test(url.searchParams.get('attempt') || '') ||
        [...url.searchParams.keys()].some(k => !['attempt', 'expanded'].includes(k))) {
      fail('target_mismatch', 'Matrix link is outside the requested run.');
    }
  }
  const [status, conclusion] = states[labels[0]];
  return {status, conclusion, name: clean(name[1]), matrixPaths: [...new Set(matrixPaths)]};
}

export function workflowCommit(html, repository) {
  const page = visible(html), root = '/' + repository;
  const commits = [...page.matchAll(new RegExp('href="' + escapeRE(root) + '/blob/([a-f0-9]{40})/\\.github/workflows/[^"<>]+"', 'g'))].map(m => m[1]);
  if (new Set(commits).size !== 1 || !commits.length || !page.includes('href="' + root + '/commit/' + commits[0] + '"')) {
    fail('invalid_source', 'Public workflow source does not uniquely identify its full commit SHA.');
  }
  return commits[0];
}

export function graphJobs(html, base) {
  const blocks = [...visible(html).matchAll(/<streaming-graph-job\b([^>]*)>([\s\S]*?)<\/streaming-graph-job>/g)];
  return blocks.map(([, attrs, body]) => {
    const link = [...body.matchAll(/<a\b[^>]*>/g)].map(m => attribute(m[0], 'href')).find(h => h?.startsWith(base + '/job/'));
    // Approval-gated workflows render unexecuted placeholder graph nodes.
    // They are not job records; the independently published total must still
    // match all retrieved actual IDs before returning any answer.
    if (!link) return null;
    const id = link?.slice((base + '/job/').length);
    const name = body.match(/<span\b[^>]*data-target="streaming-graph-job.name"[^>]*>([\s\S]*?)<\/span>/);
    const svg = body.match(/<svg\b[^>]*aria-label="([^"]*)"[^>]*>/);
    const concluded = attribute(attrs, 'data-concluded');
    const labels = {'completed successfully:': 'success', 'failed:': 'failure', 'cancelled:': 'cancelled', 'skipped:': 'skipped', 'neutral:': 'neutral', 'timed out:': 'timed_out'};
    const label = svg && entity(svg[1]).trim();
    if (!/^\d+$/.test(id || '') || !Number.isSafeInteger(Number(id)) || !name || !clean(name[1])) fail('invalid_source', 'Public graph job identity is missing.');
    if (concluded !== 'true' || !Object.hasOwn(labels, label)) fail('incomplete_evidence', 'A public graph job has no supported completed outcome.');
    return {id: Number(id), name: clean(name[1]), status: 'completed', conclusion: labels[label], url: 'https://github.com' + link};
  }).filter(Boolean);
}

export function createPublicRunVerifier(fetcher = fetch) {
  return async target => {
    const repository = target.owner + '/' + target.repo;
    const base = '/' + repository + '/actions/runs/' + target.selector;
    const evidence = [], start = Date.now();
    async function get(path, json = false) {
      if (Date.now() - start > 22000) fail('source_timeout', 'Bounded public Actions lookup timed out.');
      const url = new URL(path, 'https://github.com');
      if (url.origin !== 'https://github.com' ||
          (url.pathname !== base && !url.pathname.startsWith(base + '/'))) fail('target_mismatch', 'Public source link is outside the requested run.');
      const partial = json || url.pathname.includes('/graph/matrix/');
      const r = await fetcher(url.href, {headers: {'User-Agent': UA, Accept: json ? 'application/json' : 'text/html', ...(partial ? {'X-Requested-With': 'XMLHttpRequest'} : {})}, redirect: 'manual', signal: AbortSignal.timeout(8000)});
      const limited = r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after')));
      if (!r.ok) fail(limited ? 'source_rate_limited' : 'source_unavailable', `Public GitHub Actions source returned HTTP ${r.status}.`, r.status === 404 ? 404 : limited ? 503 : 502);
      if (Number(r.headers.get('content-length')) > MAX_BYTES || !r.body) fail('source_too_large', 'Public CI page exceeds the bounded source size or is empty.');
      const reader = r.body.getReader(), chunks = []; let size = 0;
      for (;;) {
        const {value, done} = await reader.read(); if (done) break;
        size += value.length;
        if (size > MAX_BYTES) { await reader.cancel(); fail('source_too_large', 'Public CI page exceeds the bounded source size.'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
      evidence.push({url: url.href, fetched_at: new Date().toISOString(), sha256, bytes: size});
      const text = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
      if (json) { try { return JSON.parse(text); } catch { fail('invalid_source', 'Public job-list metadata is not JSON.'); } }
      if (!/text\/html/i.test(r.headers.get('content-type') || '')) fail('invalid_source', 'Public run source is not HTML.');
      return text;
    }
    const html = await get(base + (target.attempt ? '?attempt=' + target.attempt : ''));
    const nav = navigation(html, base, target.attempt), run = runMetadata(html, base);
    // Attempt-pinned workflow tab identifies the source head, including PR runs
    // whose summary page does not expose a commit link.
    const workflow = await get(base + '/workflow?attempt=' + nav.attempt);
    navigation(workflow, base, String(nav.attempt), true);
    const commit = workflowCommit(workflow, repository);
    // Ask for the normal UI's complete first batch immediately. The default
    // batch is a preview and can omit most jobs; expanding every matrix and
    // then requesting the list repeats the same publisher data unnecessarily.
    const totals = await get(nav.jobsPath + '&batch=0&size=200', true);
    if (!Number.isInteger(totals.totalCount) || totals.totalCount < 0 || totals.totalCount > 500 || !Array.isArray(totals.jobGroups)) fail('incomplete_evidence', 'Public job total is missing or exceeds bounded coverage.');
    let jobs = graphJobs(html, base);
    for (const path of run.matrixPaths) {
      if (new URL(path, 'https://github.com').searchParams.get('attempt') !== String(nav.attempt)) fail('target_mismatch', 'Matrix attempt differs from the requested run.');
    }
    let unique = new Map();
    for (const job of jobs) {
      if (unique.has(job.id) && JSON.stringify(unique.get(job.id)) !== JSON.stringify(job)) fail('inconsistent_evidence', 'Public job records disagree.');
      unique.set(job.id, job);
    }
    jobs = [...unique.values()].sort((a, b) => a.id - b.id);
    {
      // The complete, attempt-bound public UI list supplies every actual job.
      // Cross-check every job exposed by the summary graph, without inferring
      // IDs/outcomes from its skipped or matrix placeholder nodes.
      const listed = new Map();
      const conclusions = ['success', 'failure', 'cancelled', 'skipped', 'neutral', 'timed_out', 'action_required', 'startup_failure'];
      for (let batch = 0; batch < 3; batch++) {
        const data = batch === 0 ? totals : await get(nav.jobsPath + '&batch=' + batch + '&size=200', true);
        if (data.totalCount !== totals.totalCount || !Array.isArray(data.jobGroups) ||
            typeof data.hasMore !== 'boolean') {
          fail('incomplete_evidence', 'Attempt-pinned public job-list pagination has no consistent total.');
        }
        const pageJobs = [];
        for (const group of data.jobGroups) {
          const sections = [group?.nonNested, group?.nested].filter(section => section != null);
          if (!sections.length || sections.some(section => !Array.isArray(section.jobs))) {
            fail('incomplete_evidence', 'Public job-list group has no supported job records.');
          }
          for (const section of sections) pageJobs.push(...section.jobs);
        }
        if ((!pageJobs.length && (totals.totalCount !== 0 || data.hasMore)) || pageJobs.length > 200) fail('incomplete_evidence', 'Public job-list batch is empty or exceeds its bound.');
        for (const row of pageJobs) {
          if (!row || !Number.isSafeInteger(row.id) || row.id <= 0 || listed.has(row.id) ||
              typeof row.displayName !== 'string' || !row.displayName.trim() || row.status !== 'completed' ||
              !conclusions.includes(row.conclusion) || row.href !== base + '/job/' + row.id) {
            fail('inconsistent_evidence', 'Public job identity, requested run or completed outcome is invalid.');
          }
          const job = {id: row.id, name: row.displayName, status: row.status, conclusion: row.conclusion, url: 'https://github.com' + row.href};
          if (unique.has(job.id) && JSON.stringify(unique.get(job.id)) !== JSON.stringify(job)) {
            fail('inconsistent_evidence', 'Public graph and attempt-pinned job-list records disagree.');
          }
          listed.set(job.id, job);
        }
        if (listed.size > totals.totalCount || (data.hasMore && listed.size >= totals.totalCount)) fail('inconsistent_evidence', 'Public job-list pagination exceeds its published total.');
        if (!data.hasMore) break;
        if (batch === 2) fail('incomplete_evidence', 'Public job-list pagination exceeds the bounded lookup.');
      }
      if ([...unique.keys()].some(id => !listed.has(id))) fail('inconsistent_evidence', 'Public job list omits an exposed graph job.');
      unique = listed;
      jobs = [...unique.values()].sort((a, b) => a.id - b.id);
    }
    if (jobs.length !== totals.totalCount) fail('incomplete_evidence', 'Retrieved public jobs do not match the published total; no partial success reported.');
    if (run.conclusion === 'success' && (!jobs.some(j => j.conclusion === 'success') || jobs.some(j => !['success', 'skipped', 'neutral'].includes(j.conclusion)))) fail('inconsistent_evidence', 'Public workflow success is not corroborated by completed jobs.');
    const conclusion = run.status !== 'completed' ? 'pending' : run.conclusion === 'action_required' ? 'failure' : run.conclusion;
    const passed = conclusion === 'success', pipeline = 'https://github.com' + base;
    const summary = run.conclusion === 'action_required' ? `The requested CI run requires action for commit ${commit} (GitHub conclusion: action_required); a pass is not established.` : passed ? `The requested CI checks passed for commit ${commit}.` : conclusion === 'pending' ? `The requested CI checks have not completed for commit ${commit}; a pass is not established.` : `The requested CI checks concluded ${conclusion} for commit ${commit}; they did not pass.`;
    return {intent: 'CODE_PATCH_VERIFY_GENERAL', conclusion, passed, commit, pipeline, headline: summary, summary,
      scope: 'requested_workflow_run', verification: 'Public CI execution records; not proof of semantic correctness or absence of all regressions.',
      checks: jobs, run: {id: Number(target.selector), name: run.name, run_attempt: nav.attempt, status: run.status, conclusion: run.conclusion, head_sha: commit, html_url: pipeline},
      evidence, source: evidence[0].url, source_transport: 'public_actions_pages', job_coverage: {published_total: totals.totalCount, retrieved: jobs.length, complete: true},
      attribution: 'GitHub public Actions run summary, workflow source tab and complete attempt-pinned public job-list batches, cross-checked with every job exposed by the summary graph; original project CI records.', as_of: new Date().toISOString()};
  };
}
