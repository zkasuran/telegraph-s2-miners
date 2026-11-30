/** Public commit/PR CI evidence, including complete job lists for each shown run.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 * Identity parsing derives from our own Season-II regression verifier (g3).
 * No inferred test assertions, model findings, or baseline causality.
 */
import {createPublicRunVerifier} from './public-ci.mjs';
const UA='Telegraph-CodeWire-public-change/1 (+https://github.com/zkasuran)';
const MAX_BYTES=1048576, MAX_RUNS=8;
const fail=(code,message,status=502)=>{throw Object.assign(new Error(message),{code,status});};
const escapeRE=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function payloads(html,key) {
  const values=[];
  for (const m of html.matchAll(/<script\b[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let value; try { value=JSON.parse(m[1]); } catch { continue; }
    if (value?.payload?.[key]) values.push(value.payload[key]);
  }
  if (values.length!==1) fail('invalid_source','The publisher did not uniquely identify this change.');
  return values[0];
}
export function changeIdentity(html,target,finalURL) {
  const path=new URL(finalURL).pathname;
  if (target.kind==='pull') {
    const location=path.match(/^\/([^/]+\/[^/]+)\/pull\/([1-9]\d*)$/);
    const {pullRequest:pr,repository:repo,urls}=payloads(html,'pullRequestsLayoutRoute');
    const repository=`${repo?.ownerLogin}/${repo?.name}`;
    if (!location || location[1].toLowerCase()!==repository.toLowerCase() || location[2]!==target.selector ||
        String(pr?.number)!==target.selector || urls?.conversation!==`/${repository}/pull/${target.selector}` ||
        !/^[a-f0-9]{40}$/i.test(pr?.headSha || '')) fail('target_mismatch','The requested PR and its exact head commit could not be bound.');
    return {repository,commit:pr.headSha.toLowerCase(),pull_request:{number:pr.number,state:pr.state,head_sha:pr.headSha.toLowerCase()}};
  }
  const location=path.match(/^\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{7,40})$/i);
  const {commit,repo}=payloads(html,'commitRoute');
  const repository=`${repo?.ownerLogin}/${repo?.name}`;
  if (!location || !repo?.public || repo.private || location[1].toLowerCase()!==repository.toLowerCase() ||
      !/^[a-f0-9]{40}$/i.test(commit?.oid || '') || !commit.oid.toLowerCase().startsWith(target.selector.toLowerCase()) ||
      commit.url!==`/${repository}/commit/${commit.oid}`) fail('target_mismatch','The requested commit could not be resolved without guessing.');
  return {repository,commit:commit.oid.toLowerCase()};
}
export function checksIdentity(html,target,finalURL) {
  // A caller-supplied full commit checks URL already identifies an immutable
  // head. Bind it to the publisher's exact checks-page metadata instead of
  // downloading the unrelated (and potentially very large) commit diff page.
  const repository=`${target.owner}/${target.repo}`;
  const page=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const published=[...page.matchAll(/name="apple-itunes-app"[^>]*app-argument=https:\/\/github\.com\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{40})\/checks/gi)];
  const path=new URL(finalURL).pathname.match(/^\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{40})\/checks\/?$/i);
  if(target.kind!=='commit_checks' || !/^[a-f0-9]{40}$/i.test(target.selector) ||
      new URL(finalURL).origin!=='https://github.com' || !path || published.length!==1 ||
      path[1].toLowerCase()!==repository.toLowerCase() || path[2].toLowerCase()!==target.selector.toLowerCase() ||
      published[0][1].toLowerCase()!==repository.toLowerCase() || published[0][2].toLowerCase()!==target.selector.toLowerCase()) {
    fail('target_mismatch','The requested full commit and publisher checks-page identity disagree.');
  }
  return {repository:path[1],commit:path[2].toLowerCase()};
}
export function checkIndex(html,identity,{maxRuns=MAX_RUNS}={}) {
  // Restrict parsing to the publisher's checks sidebar, not comments or logs.
  const page=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const published=page.match(/name="apple-itunes-app"[^>]*app-argument=https:\/\/github\.com\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{40})\/checks/i);
  if (!published || published[1].toLowerCase()!==identity.repository.toLowerCase() || published[2].toLowerCase()!==identity.commit) fail('target_mismatch','The checks index is not for the requested exact commit.');
  const sidebar=page.match(/<aside\b[^>]*aria-label="Check suites"[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  if (!sidebar) fail('no_ci_evidence','The exact commit has no published check-suite index.',422);
  const suites=[...sidebar.matchAll(/<details\b[^>]*id="sidebar_check_suite_([1-9]\d*)"[^>]*>([\s\S]*?)<\/details>/g)];
  if (!suites.length) fail('no_ci_evidence','No public CI suites are available for the requested commit.',422);
  const runs=[],ids=new Set(); let external=0;
  for (const suite of suites) {
    const summary=suite[2].match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/)?.[1] || '';
    const links=[...summary.matchAll(/<a\b[^>]*href="\/([^/]+\/[^/]+)\/actions\/runs\/([1-9]\d*)"/g)];
    if (!links.length) { external++; continue; }
    if (links.length!==1 || links[0][1].toLowerCase()!==identity.repository.toLowerCase() || ids.has(links[0][2]) || !Number.isSafeInteger(Number(links[0][2]))) fail('inconsistent_evidence','CI suite run identities are duplicated or contradictory.');
    ids.add(links[0][2]);
    // Every visible job is corroborated against the full native run list below.
    const jobs=[...suite[2].matchAll(new RegExp('href="/'+escapeRE(identity.repository)+'/actions/runs/'+links[0][2]+'/job/([1-9]\\d*)"','g'))].map(m=>m[1]);
    const rows=[...suite[2].matchAll(/<div\b[^>]*class="([^"]*)"[^>]*>/g)].filter(m=>m[1].split(/\s+/).includes('checks-list-item'));
    const visible=[];
    for(let i=0;i<rows.length;i++) {
      const row=suite[2].slice(rows[i].index,rows[i+1]?.index ?? suite[2].length);
      const job=row.match(new RegExp('href="/'+escapeRE(identity.repository)+'/actions/runs/'+links[0][2]+'/job/([1-9]\\d*)"'));
      const states=[...row.matchAll(/aria-label="This job (succeeded|failed|was skipped|was cancelled|was neutral)"/g)];
      if(job && states.length===1)visible.push({id:job[1],conclusion:{succeeded:'success',failed:'failure','was skipped':'skipped','was cancelled':'cancelled','was neutral':'neutral'}[states[0][1]]});
    }
    runs.push({id:links[0][2],suite_id:suite[1],visible_jobs:[...new Set(jobs)],visible_outcomes:visible});
  }
  return {runs,suites:suites.length,external,complete:suites.length<25 && runs.length<=maxRuns && runs.length>0};
}
export function createPublicChangeVerifier(fetcher=fetch,{maxRuns=MAX_RUNS,preferSummaryHead=false}={}) {
  return async target=>{
    const evidence=[],started=Date.now(),deadline=started+22000;
    async function get(url) {
      const original=url;
      for (let redirects=0;redirects<=2;redirects++) {
        if (Date.now()>deadline-300) fail('source_timeout','The bounded change evidence budget expired.',504);
        const r=await fetcher(url,{headers:{'User-Agent':UA,Accept:'text/html'},redirect:'manual',signal:AbortSignal.timeout(Math.min(8000,deadline-Date.now()))});
        if ([301,302,303,307,308].includes(r.status)) {
          const next=new URL(r.headers.get('location') || '',url);
          if (redirects===2 || next.origin!=='https://github.com' || next.username || next.password || next.hash) fail('source_redirect','The publisher redirect could not be validated.');
          await r.body?.cancel(); url=next.href; continue;
        }
        if (!r.ok) fail(r.status===429?'source_rate_limited':'source_unavailable',`Public change source returned HTTP ${r.status}.`,r.status===404?404:r.status===429?503:502);
        if (!/text\/html/i.test(r.headers.get('content-type') || '') || !r.body || Number(r.headers.get('content-length'))>MAX_BYTES) fail('invalid_source','Public change evidence is not bounded HTML.');
        const reader=r.body.getReader(),chunks=[];let size=0;
        for (;;) {
          const {value,done}=await reader.read();if(done)break;
          size+=value.length;if(size>MAX_BYTES){await reader.cancel();fail('source_too_large','Public change evidence exceeds its bounded size.');}chunks.push(value);
        }
        const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
        const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
        evidence.push({url:original,...(url!==original?{final_url:url}:{}),fetched_at:new Date().toISOString(),sha256,bytes:size});
        return {html:new TextDecoder('utf-8',{fatal:true}).decode(bytes),url};
      }
    }
    const directChecks=target.kind==='commit_checks' && /^[a-f0-9]{40}$/i.test(target.selector);
    const requested=`https://github.com/${target.owner}/${target.repo}/${target.kind==='pull'?'pull':'commit'}/${target.selector}${directChecks?'/checks':''}`;
    const page=await get(requested),identity=directChecks?checksIdentity(page.html,target,page.url):changeIdentity(page.html,target,page.url);
    const indexPage=directChecks?page:await get(`https://github.com/${identity.repository}/commit/${identity.commit}/checks`);
    const index=checkIndex(indexPage.html,identity,{maxRuns}),workflows=[],checks=[];
    let incompleteReason=index.complete?null:(maxRuns===MAX_RUNS?'The published suite index reaches the 25-suite cap, exceeds eight Actions runs, or contains no Actions run.':`The published suite index reaches the 25-suite cap, exceeds ${maxRuns} Actions runs, or contains no Actions run.`);
    if(index.complete) {
      const [owner,repo]=identity.repository.split('/');
      const verifyRun=createPublicRunVerifier(async(url,options)=>{
        if(Date.now()>deadline-300)fail('source_timeout','The bounded change evidence budget expired.',504);
        return fetcher(url,{...options,signal:AbortSignal.timeout(Math.min(8000,deadline-Date.now()))});
      },{preferSummaryHead});
      for(const run of index.runs) {
        try {
          await new Promise(resolve=>setTimeout(resolve,150));
          const native=await verifyRun({owner,repo,kind:'run',selector:run.id});
          if(native.commit!==identity.commit || run.visible_jobs.some(id=>!native.checks.some(j=>String(j.id)===id)) ||
             run.visible_outcomes.some(v=>!native.checks.some(j=>String(j.id)===v.id && j.status==='completed' && j.conclusion===v.conclusion))) fail('inconsistent_evidence','The exact-commit checks index and full run job records disagree.');
          if(checks.some(j=>native.checks.some(n=>n.id===j.id)))fail('inconsistent_evidence','A job identity appears in multiple runs.');
          workflows.push({run:native.run,job_coverage:native.job_coverage});checks.push(...native.checks);evidence.push(...native.evidence);
        } catch(error) {
          incompleteReason=error.message || 'A complete run could not be verified.';break;
        }
      }
    }
    const complete=!incompleteReason && workflows.length===index.runs.length && workflows.every(w=>w.job_coverage.complete);
    const passed=complete && checks.some(j=>j.status==='completed' && j.conclusion==='success') &&
      workflows.every(w=>w.run.status==='completed' && w.run.conclusion==='success') && checks.every(j=>j.status==='completed' && ['success','skipped','neutral'].includes(j.conclusion));
    const counts={};for(const j of checks){const state=j.status==='completed'?j.conclusion:'pending';counts[state]=(counts[state] || 0)+1;}
    const summary=passed?`Scoped CI pass: ${counts.success} published Actions jobs across ${workflows.length} runs passed for commit ${identity.commit}. No before/after baseline or general absence of regressions is established.`:
      `Regression attribution is inconclusive for commit ${identity.commit}. ${incompleteReason || 'The published CI includes failures or unsupported outcomes; no comparable baseline establishes a newly introduced regression.'}`;
    return {intent:'REGRESSION_VERIFY_GENERAL',verdict:passed?'pass':'inconclusive',...(passed?{regression_found:false}:{}),headline:summary,summary,failing_tests:[],
      regression_scope:'published_actions_runs_for_exact_commit',baseline_compared:false,causal_attribution:'not_established',
      commit:identity.commit,repository:identity.repository,...(identity.pull_request?{pull_request:identity.pull_request}:{}),
      checks,workflows,observed_failures:checks.filter(j=>j.conclusion==='failure'),observed_ci:{passed,check_counts:counts},
      job_coverage:{retrieved:checks.length,complete},workflow_coverage:{published:index.runs.length,retrieved:workflows.length,complete,suite_count:index.suites,external_suites_excluded:index.external},
      ...(incompleteReason?{incomplete_reason:incompleteReason}:{}),evidence,source:requested,source_transport:'public_change_and_actions_pages',
      verification:'Publisher PR/commit identity and check-suite index, with complete native run/attempt/job evidence where coverage is complete. No local tests, individual assertions, external check outcomes, merge-commit tests or baseline causality were inferred.',
      attribution:'GitHub public PR/commit/checks pages and complete attempt-bound Actions job lists; original project CI records.',as_of:evidence.at(-1).fetched_at};
  };
}
export const verifyPublicChange=createPublicChangeVerifier();
