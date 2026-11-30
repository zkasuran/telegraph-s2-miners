/** Publisher UI fallback for explicit first-attempt workflow comparisons.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 * No inferred test failures, exact start times, environments or code causality.
 */
import {navigation, jobRunCommit} from './public-ci.mjs';
import {CIError} from './patch-ci.mjs';
const UA = 'Telegraph-CodeWire-baseline-UI/1 (+https://github.com/zkasuran)';
function fail(message) { throw new CIError('ui_baseline_evidence_unavailable', message, 502); }
function escapeRE(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function clean(text) { return text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim(); }
function timestamp(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value || '') || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString() !== value.replace('Z', '.000Z')) fail('Public execution timestamp is invalid.');
  return value;
}
export function uiRunContext(html, target, ci) {
  // The public summary's trigger timestamp is an original-run creation bound;
  // never use it to infer a rerun's start. Exact first attempts only.
  if (target.attempt !== '1' || ci.run.run_attempt !== 1) fail('UI chronology fallback only supports explicit first attempts.');
  const repository = target.owner + '/' + target.repo;
  const base = '/' + repository + '/actions/runs/' + target.selector;
  navigation(html, base, '1');
  const page = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const start = page.indexOf('aria-label="Workflow run summary"');
  const end = page.indexOf('data-url="' + base + '/concurrency_banner_partial"', start);
  if (start < 0 || end < start) fail('The exact public run summary is missing.');
  const summary = page.slice(start,end);
  if (!summary.includes('data-url="' + base + '/summary_partial"')) fail('Run summary is not bound to its requested run.');
  const trigger = [...summary.matchAll(/Triggered via (pull request|push|schedule)\s*<relative-time\b[^>]*datetime="([^"]+)"/g)];
  if (trigger.length !== 1) fail('Public run event or original creation bound is missing or ambiguous.');
  // Keep the publisher's display label verbatim. A "pull request" display
  // alone does not distinguish pull_request from pull_request_target hooks.
  const event = trigger[0][1];
  const links = [...summary.matchAll(/<a\b[^>]*class="[^"]*\bbranch-name\b[^"]*"[^>]*href="\/([^/"<>]+\/[^/"<>]+)\/tree\/refs\/heads\/([^"<>]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  if (links.length > 1 || (links.length && /&|%|[\s?#]/.test(links[0][1] + links[0][2]))) fail('The public head repository and branch are ambiguous or unsupported.');
  const workflow = [...page.matchAll(new RegExp('<a\\b[^>]*href="(/' + escapeRE(repository) + '/actions/workflows/[^"<>?#]+)"[^>]*>[\\s\\S]*?<span\\b[^>]*class="PageHeader-parentLink-label"[^>]*>([\\s\\S]*?)</span>[\\s\\S]*?</a>', 'g'))];
  if (workflow.length !== 1 || clean(workflow[0][2]) !== ci.run.name || /&|%|\s/.test(workflow[0][1])) fail('Public workflow file identity is missing or ambiguous.');
  const prs = [...summary.matchAll(new RegExp('href="/' + escapeRE(repository) + '/pull/([1-9]\\d*)"', 'g'))];
  if ((event === 'pull request' && prs.length !== 1) || (event !== 'pull request' && prs.length)) fail('Public pull-request identity is missing or inconsistent.');
  if (!links.length && event !== 'pull request') fail('A non-PR run has no published head repository or branch.');
  return {workflow_path: workflow[0][1], public_trigger:event, head_repository:links[0]?.[1] || null, head_branch:links[0]?.[2] || null,
    pull_request: prs[0]?.[1] || null, created_at:timestamp(trigger[0][2]), run_attempt:1,
    context_binding:links.length ? 'published_head_repository_and_branch' : 'published_pull_request_identity_only',
    ...(event === 'pull request' ? {webhook_event:'not_established_from_public_display_label'} : {})};
}
export function uiJobCompletedAt(html, target, ci, job) {
  const repository = target.owner + '/' + target.repo;
  const base = '/' + repository + '/actions/runs/' + target.selector;
  // This existing parser validates exact navigation/selected job/attempt,
  // job name and success; if log-link SHA is present, it must also agree.
  const commit = jobRunCommit(html,base,repository,1,job);
  if (commit && commit !== ci.commit) fail('Baseline job log-link SHA disagrees with the bound run.');
  const page = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const sections = [...page.matchAll(/<section\b[^>]*aria-label="Check run summary"[^>]*class="[^"]*js-selected-check-run[^"]*"[^>]*>([\s\S]*?)<\/section>/g)];
  if (sections.length !== 1) fail('The selected baseline job summary is missing.');
  const header = [...sections[0][1].matchAll(new RegExp('<span\\b[^>]*data-url="/' + escapeRE(repository) + '/runs/' + job.id + '/header"[^>]*>\\s*succeeded\\s*<relative-time\\b[^>]*datetime="([^"<>]+)"', 'g'))];
  if (header.length !== 1) fail('The selected successful job has no unique published completion timestamp.');
  return timestamp(header[0][1]);
}
function counts(checks) {
  const result = new Map();
  for (const c of checks) result.set(c.name,(result.get(c.name)||0)+1);
  return [...result].sort(([a],[b])=>a.localeCompare(b));
}
export async function compareUIBaseline(target, baseline, current, pages, fetcher, evidence) {
  const getURL = t => `https://github.com/${t.owner}/${t.repo}/actions/runs/${t.selector}?attempt=1`;
  const before = uiRunContext(pages.get(getURL(target.baseline)) || '',target.baseline,baseline);
  const after = uiRunContext(pages.get(getURL(target.change)) || '',target.change,current);
  const reasons = [];
  if (before.workflow_path !== after.workflow_path) reasons.push('different_workflow');
  if (before.public_trigger !== after.public_trigger || before.head_branch !== after.head_branch || before.pull_request !== after.pull_request || before.context_binding !== after.context_binding) reasons.push('different_event_branch_or_pull_request');
  if (before.head_repository !== after.head_repository) reasons.push('different_head_repository');
  if (baseline.commit === current.commit) reasons.push('same_commit');
  if (JSON.stringify(counts(baseline.checks)) !== JSON.stringify(counts(current.checks))) reasons.push('different_job_name_multiplicities');
  if (!baseline.checks.length || baseline.run.conclusion !== 'success' || baseline.checks.some(j=>j.conclusion!=='success')) reasons.push('baseline_jobs_not_all_successful');
  const failures = current.checks.filter(j=>j.conclusion==='failure');
  const passing = current.run.conclusion==='success' && current.checks.every(j=>j.conclusion==='success');
  if (!passing && !(current.run.conclusion==='failure' && failures.length && current.checks.every(j=>['success','failure'].includes(j.conclusion)))) reasons.push('unsupported_current_outcomes');
  // When both summaries omit head identity, compare only runs explicitly
  // attached to the very same repository/PR. Do not fill absent branch/repo
  // fields from the current PR, actor, workflow repository or guessed values.
  if (before.context_binding==='published_pull_request_identity_only' && (!before.pull_request || before.pull_request!==after.pull_request)) reasons.push('missing_matching_pull_request_context');
  const result = {comparable:false,reasons,failing_jobs:failures,evidence_basis:'public_ui_first_attempt_execution_bounds',
    comparison_scope:before.context_binding==='published_pull_request_identity_only' ? 'same_published_PR_and_workflow_job_outcomes' : 'same_published_head_context_and_workflow_job_outcomes',
    baseline_context:before,current_context:after,baseline_completed_at:null,current_started_at:null,current_created_at:after.created_at,
    chronology:'Every baseline job must publish completion before the current first-attempt run was created. Exact current job start times are not inferred.'};
  if (reasons.length) return result;
  // Bound public traffic; do not pretend partial job timestamps prove order.
  if (baseline.checks.length > 20) fail('UI chronology fallback exceeds its 20-baseline-job bound.');
  const completed = [];
  for (const job of baseline.checks) {
    const url = job.url + '?attempt=1';
    let html = pages.get(url);
    if (!html) {
      const r = await fetcher(url,{headers:{'User-Agent':UA,Accept:'text/html'},redirect:'manual'});
      if (!r.ok || !r.body || !/text\/html/i.test(r.headers.get('content-type')||'') || Number(r.headers.get('content-length'))>1048576) fail('Public baseline job completion source is unavailable.');
      const reader = r.body.getReader(), chunks=[]; let size=0;
      for (;;) {
        const {value,done}=await reader.read(); if (done) break;
        size+=value.length;
        if (size>1048576) { await reader.cancel(); fail('Public baseline job page exceeds its byte bound.'); }
        chunks.push(value);
      }
      const bytes=new Uint8Array(size); let offset=0;
      for (const chunk of chunks) { bytes.set(chunk,offset); offset+=chunk.length; }
      evidence.push({url,fetched_at:new Date().toISOString(),bytes:size,
        sha256:[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('')});
      html=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    }
    const time=uiJobCompletedAt(html,target.baseline,baseline,job);
    if (Date.parse(time)<Date.parse(before.created_at)) fail('A job completion predates its first-attempt run creation.');
    completed.push({id:job.id,completed_at:time,url});
  }
  result.baseline_job_completions=completed;
  result.baseline_completed_at=new Date(Math.max(...completed.map(j=>Date.parse(j.completed_at)))).toISOString();
  if (Date.parse(result.baseline_completed_at)>=Date.parse(after.created_at)) result.reasons.push('baseline_not_completed_before_current_run_creation');
  result.comparable=!result.reasons.length;
  return result;
}
