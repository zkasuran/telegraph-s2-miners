var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// memo.js
var entries = /* @__PURE__ */ new Map();
var bytes = 0;
function memoGet(key) {
  const entry = entries.get(key);
  if (!entry) return null;
  if (entry.until <= Date.now()) {
    entries.delete(key);
    bytes -= entry.size;
    return null;
  }
  entries.delete(key);
  entries.set(key, entry);
  return entry.value;
}
__name(memoGet, "memoGet");
function memoPut(key, value, ttl) {
  const size = new TextEncoder().encode(value).byteLength;
  if (size > 2e6) return;
  if (entries.has(key)) {
    bytes -= entries.get(key).size;
    entries.delete(key);
  }
  while (entries.size && (entries.size >= 32 || bytes + size > 8e6)) {
    const oldest = entries.keys().next().value;
    bytes -= entries.get(oldest).size;
    entries.delete(oldest);
  }
  entries.set(key, { value, size, until: Date.now() + ttl * 1e3 });
  bytes += size;
}
__name(memoPut, "memoPut");

// public-ui.js
var ORIGIN = "https://telegraph-s2-regr-ci.margyn.workers.dev";
var UA = "Telegraph-S2-zkasuran-regression-verifier/1.0 (public CI verification)";
var text = /* @__PURE__ */ __name((s) => s.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim(), "text");
// Follow only HTTPS redirects on the original publisher, with a bounded budget.
// GitHub uses these for renamed repositories and expanded short commit SHAs.
async function publisherGet(url, options) {
  const origin = new URL(url).origin;
  for (let redirects = 0; redirects <= 2; redirects++) {
    const response = await fetch(url, { ...options, method: "GET", redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, finalUrl: url };
    const location = response.headers.get("location");
    const next = location ? new URL(location, url) : null;
    if (redirects === 2 || !next || next.origin !== origin || next.protocol !== "https:" || next.username || next.password) {
      throw new Error("The public evidence redirect could not be verified.");
    }
    await response.body?.cancel();
    url = next.href;
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
}
async function readPublicPage(url, ctx, deadline) {
  const key = new Request(ORIGIN + "/__public_evidence_v2?url=" + encodeURIComponent(url));
  const cache = globalThis.caches?.default;
  const memory = memoGet("public-v2:" + url);
  const hit = memory ? new Response(memory) : cache ? await cache.match(key) : null;
  if (hit) return hit.json();
  const left = deadline - Date.now();
  if (left < 300) throw new Problem("The public evidence time budget was reached.", 504, "upstream_timeout");
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), Math.min(5000, left));
  let html, finalUrl;
  try {
    const result = await publisherGet(url, { signal: control.signal, headers: { "User-Agent": UA } });
    finalUrl = result.finalUrl;
    if (!result.response.ok) throw new Problem(`Public CI page returned HTTP ${result.response.status}.`, result.response.status === 429 ? 429 : 502, "upstream_error");
    html = await result.response.text();
    if (html.length > 2e6) throw new Problem("Public CI page exceeds the size limit.", 422, "coverage_limit");
  } catch (error) {
    if (error instanceof Problem) throw error;
    throw new Problem(error.name === "AbortError" ? "The public CI page did not answer before the timeout." : "The public CI page could not be verified.", error.name === "AbortError" ? 504 : 502, "upstream_error");
  } finally {
    clearTimeout(timer);
  }
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  const entry = { html, meta: {
    url, final_url: finalUrl, publisher: "GitHub Actions", representation: "public GitHub CI HTML",
    fetched_at: new Date().toISOString(),
    sha256: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join(""),
    terms: "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#h-api-terms"
  } };
  // Completed runs can be rerun; never cache mutable CI claims for an hour.
  const value = JSON.stringify(entry);
  memoPut("public-v2:" + url, value, 120);
  if (cache) ctx.waitUntil(cache.put(key, new Response(value, { headers: { "cache-control": "public, max-age=120" } })));
  return entry;
}
function parsePublicRun(html, repo, id) {
  const start = html.indexOf('aria-label="Workflow run summary"');
  const stop = html.indexOf('aria-label="Workflow run graph"', start);
  if (start < 0 || stop < 0) throw new Error("The public workflow summary is unavailable.");
  const summary = html.slice(start, stop);
  const publishedId = summary.match(/data-url="\/[^/]+\/[^/]+\/actions\/runs\/([0-9]+)\/summary_partial"/)?.[1];
  if (publishedId !== String(id)) throw new Error("The public summary does not identify the requested run.");
  const status = summary.match(/>Status<\/span>\s*<span[^>]*>([^<]+)<\/span>/)?.[1]?.trim();
  const created = summary.match(/Triggered via\s+([a-z_ ]+?)\s*<relative-time[^>]*datetime="([^"]+)"/);
  const sha = summary.match(/\/commit\/([a-f0-9]{40})"/)?.[1];
  const branch = summary.match(/class="[^"]*branch-name[^"]*"[^>]*title="([^"]+)"/)?.[1];
  const workflow = html.slice(stop).match(/\/actions\/runs\/[0-9]+\/workflow">([^<]+)<\/a>/)?.[1];
  const attempt = html.match(/job_groups_batch\?attempt=([0-9]+)/)?.[1];
  if (!status || !created || !workflow || !attempt) throw new Error("The public workflow summary is incomplete.");
  const conclusion = { Success: "success", Failure: "failure", Cancelled: "cancelled", Skipped: "skipped" }[status] || null;
  // The summary can say Success while a rendered job still says running.
  // Read only publisher-rendered graph components, not annotations or comments.
  const graphJobs = [...html.slice(stop).matchAll(/<streaming-graph-job\b[^>]*>([\s\S]*?)<\/streaming-graph-job>/g)];
  const graphStates = graphJobs.flatMap((job) => [...job[1].matchAll(/<svg\b[^>]*aria-label="([^"]+)"/g)].map((m) => text(m[1]).replace(/:\s*$/, "").toLowerCase()));
  const pendingGraphChecks = graphStates.filter((s) => /currently running|queued|waiting|in progress/.test(s)).length;
  const contradictoryGraphChecks = conclusion === "success" ? graphStates.filter((s) => /^(failed|cancelled|canceled|timed out)$/.test(s)).length : 0;
  return {
    repository: repo,
    run_id: Number(id),
    head_sha: sha || null,
    head_branch: branch ? text(branch) : null,
    event: created[1].trim().replace(/\s+/g, "_"),
    created_at: created[2],
    workflow: text(workflow),
    run_attempt: Number(attempt),
    conclusion,
    reported_status: status,
    pending_graph_checks: pendingGraphChecks,
    contradictory_graph_checks: contradictoryGraphChecks,
    graph_consistent: pendingGraphChecks === 0 && contradictoryGraphChecks === 0,
    source: `https://github.com/${repo}/actions/runs/${id}`
  };
}
__name(parsePublicRun, "parsePublicRun");
async function verifyPublicRun(target, ctx, deadline = Date.now() + 15e3) {
  const sources = [];
  const read = /* @__PURE__ */ __name(async ({ repo, id }) => {
    const url = `https://github.com/${repo}/actions/runs/${id}`;
    const { html, meta } = await readPublicPage(url, ctx, deadline);
    sources.push(meta);
    return parsePublicRun(html, repo, id);
  }, "read");
  const head = await read(target.current);
  let base = null;
  if (target.baseline) {
    await new Promise((r) => setTimeout(r, 180));
    base = await read(target.baseline);
  }
  const consistent = head.graph_consistent && (!base || base.graph_consistent);
  // Creation order alone does not establish that a baseline finished before the
  // new run started, nor that its passing checks were retained. Detailed REST
  // comparisons can establish those facts; public summaries alone cannot.
  const observed = consistent && !base && head.conclusion === "success" ? false : null;
  return {
    ...observed === null ? {} : { regression_found: observed },
    verdict: observed === null ? "inconclusive" : observed ? "fail" : "pass",
    summary: observed === null ? !consistent ? "The public workflow summary and rendered job states include pending or contradictory evidence; no regression verdict is established." : base ? "Public workflow summaries do not establish baseline completion chronology and retained check coverage; the requested regression comparison is inconclusive." : `The ${head.workflow} workflow reports ${head.reported_status.toLowerCase()}, but no comparable baseline was established; a new regression and individual failed tests are not established.` : `The ${head.workflow} workflow reports success; this is a workflow-level CI verdict, not individual test verification.`,
    source: head.source,
    as_of: sources[0].fetched_at,
    as_of_kind: "retrieval_time",
    intent: "REGRESSION_VERIFY_GENERAL",
    method: "public-workflow-summary-v1",
    evidence_level: "workflow_summary",
    failing_tests: [],
    ...head,
    baseline: base,
    sources,
    retrieved_at: sources[0].fetched_at,
    scope: "Public workflow outcome only; summaries do not establish baseline completion chronology or retained check coverage. No individual assertions or job/step details are inferred."
  };
}
__name(verifyPublicRun, "verifyPublicRun");

function parsePublicCommitIdentity(html, ref, finalUrl) {
  const location = new URL(finalUrl);
  const pagePath = location.pathname.match(/^\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{7,40})$/i);
  if (!pagePath) throw new Problem("The public page does not identify a commit.", 422, "inconsistent_evidence");
  const routes = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1])?.payload?.commitRoute).filter(Boolean);
  if (routes.length !== 1) throw new Problem("The public commit identity is missing or ambiguous.", 422, "inconsistent_evidence");
  const { commit, repo } = routes[0];
  const repository = `${repo?.ownerLogin}/${repo?.name}`;
  if (!repo?.public || repo.private || repository.toLowerCase() !== pagePath[1].toLowerCase() ||
      !/^[a-f0-9]{40}$/i.test(commit?.oid || "") || !commit.oid.toLowerCase().startsWith(ref.toLowerCase()) ||
      commit.url !== `/${repository}/commit/${commit.oid}`) {
    throw new Problem("The published full SHA does not match the requested commit.", 422, "inconsistent_evidence");
  }
  return { repository, head_sha: commit.oid.toLowerCase() };
}
function parsePublicPullIdentity(html, number, finalUrl) {
  const path = new URL(finalUrl).pathname.match(/^\/([^/]+\/[^/]+)\/pull\/([0-9]+)$/i);
  if (!path || path[2] !== String(number)) throw new Problem("The public page does not identify the requested pull request.", 422, "inconsistent_evidence");
  const layouts = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1])?.payload?.pullRequestsLayoutRoute).filter(Boolean);
  if (layouts.length !== 1) throw new Problem("The public pull-request identity is missing or ambiguous.", 422, "inconsistent_evidence");
  const { pullRequest: pr, repository: repo, urls } = layouts[0];
  const repository = `${repo?.ownerLogin}/${repo?.name}`;
  if (repository.toLowerCase() !== path[1].toLowerCase() || String(pr?.number) !== String(number) ||
      urls?.conversation !== `/${repository}/pull/${number}` || !/^[a-f0-9]{40}$/i.test(pr?.headSha || "")) {
    throw new Problem("The public head SHA cannot be bound to the requested pull request.", 422, "inconsistent_evidence");
  }
  return { repository, head_sha: pr.headSha.toLowerCase(), number: Number(number), state: pr.state,
    head_repository: pr.headRepositoryOwnerLogin && pr.headRepositoryName ? `${pr.headRepositoryOwnerLogin}/${pr.headRepositoryName}` : null };
}
async function verifyPublicPull(target, change, ctx, deadline) {
  const page = await readPublicPage(`https://github.com/${target.repo}/pull/${target.ref}`, ctx, deadline);
  const identity = parsePublicPullIdentity(page.html, target.ref, page.meta.final_url);
  await new Promise((resolve) => setTimeout(resolve, 180));
  const result = await verifyPublicCommit({ kind: "commit", repo: identity.repository, ref: identity.head_sha }, change, ctx, deadline);
  return { ...result, pull_request: { ...identity, source: page.meta.final_url, snapshot_at: page.meta.fetched_at },
    sources: [page.meta, ...result.sources],
    scope: result.scope + " The PR head is the exact SHA published at the recorded snapshot time; merge-commit tests are not inferred." };
}
function parsePublicChecks(html, ref, finalUrl) {
  const location = new URL(finalUrl);
  const pagePath = location.pathname.match(/^\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{7,40})\/checks$/i);
  const published = html.match(/name="apple-itunes-app"[^>]*app-argument=https:\/\/github\.com\/([^/]+\/[^/]+)\/commit\/([a-f0-9]{40})\/checks/i);
  if (!pagePath || !published || pagePath[1].toLowerCase() !== published[1].toLowerCase() || !published[2].toLowerCase().startsWith(ref.toLowerCase())) {
    throw new Problem("The public checks page does not identify the requested commit.", 422, "inconsistent_evidence");
  }
  const sidebar = html.match(/<aside\b[^>]*aria-label="Check suites"[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  if (!sidebar) throw new Problem("The public commit check suites are unavailable.", 422, "no_ci_evidence");
  const suites = [...sidebar.matchAll(/<details[^>]*id="sidebar_check_suite_([0-9]+)"[^>]*>([\s\S]*?)<\/details>/g)];
  if (!suites.length) throw new Problem("No public check suites were found for the commit.", 422, "no_ci_evidence");
  const runs = new Map();
  let unsupported = 0;
  let incompleteChecks = 0;
  for (const suite of suites) {
    const summary = suite[2].match(/<summary[^>]*>([\s\S]*?)<\/summary>/)?.[1];
    const link = summary?.match(/<a href="\/([^/]+\/[^/]+)\/actions\/runs\/([0-9]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) { unsupported++; continue; }
    if (link[1].toLowerCase() !== published[1].toLowerCase()) throw new Problem("A check suite points to another repository.", 422, "inconsistent_evidence");
    const workflow = text(link[3]);
    const rowStarts = [...suite[2].matchAll(/<div\b[^>]*class="([^"]*)"[^>]*>/g)]
      .filter((m) => m[1].split(/\s+/).includes("checks-list-item")).map((m) => m.index);
    const checks = rowStarts.map((start, index) => {
      const row = suite[2].slice(start, rowStarts[index + 1] ?? suite[2].length);
      const jobs = [...row.matchAll(/<a\b[^>]*href="\/([^/]+\/[^/]+)\/actions\/runs\/([0-9]+)\/job\/([0-9]+)"[^>]*>([\s\S]*?)<\/a>/g)];
      const states = [...row.matchAll(/aria-label="This job (succeeded|failed|was skipped|was cancelled|was neutral)"/g)];
      if (jobs.length !== 1 || states.length !== 1 || jobs[0][1].toLowerCase() !== published[1].toLowerCase() || jobs[0][2] !== link[2]) return null;
      const conclusion = { succeeded: "success", failed: "failure", "was skipped": "skipped", "was cancelled": "cancelled", "was neutral": "neutral" }[states[0][1]];
      return { job_id: jobs[0][3], run_id: jobs[0][2], name: text(jobs[0][4]), status: "completed", conclusion,
        source: `https://github.com/${jobs[0][1]}/actions/runs/${jobs[0][2]}/job/${jobs[0][3]}` };
    });
    const jobLinks = [...suite[2].matchAll(/href="\/[^/]+\/[^/]+\/actions\/runs\/[0-9]+\/job\/[0-9]+"/g)].length;
    const completedIcons = [...suite[2].matchAll(/aria-label="This job (?:succeeded|failed|was skipped|was cancelled|was neutral)"/g)].length;
    if (/aria-label="In progress"/i.test(suite[2]) || !jobLinks || completedIcons < jobLinks) incompleteChecks++;
    // Equal names (and even equal workflow IDs) do not establish supersession.
    // Separate runs can be independently triggered for the same SHA; retain
    // every published run, including a lower-ID failure beside a higher-ID pass.
    if (runs.has(link[2])) throw new Problem("A public workflow run is duplicated across check suites.", 422, "inconsistent_evidence");
    runs.set(link[2], { repo: link[1], id: link[2], workflow,
      checks: checks.filter(Boolean), check_rows_complete: jobLinks > 0 && checks.length === jobLinks && checks.every(Boolean) });
  }
  // The UI exposes only the first 25 suites. A full page is not full coverage.
  return { repository: published[1], head_sha: published[2].toLowerCase(),
    suite_count: suites.length, coverage_complete: suites.length < 25,
    unsupported_suite_count: unsupported, incomplete_check_suite_count: incompleteChecks, runs: [...runs.values()],
    checks: [...runs.values()].flatMap((run) => run.checks),
    check_rows_complete: [...runs.values()].every((run) => run.check_rows_complete) };
}
async function verifyPublicCommit(target, change, ctx, deadline) {
  const identitySources = [];
  let repository = target.repo;
  let ref = target.ref;
  if (ref.length < 40) {
    // GitHub's /checks route requires a full SHA; resolve a short SHA through
    // the public commit page's structured publisher payload, not a guessed URL.
    const identityPage = await readPublicPage(`https://github.com/${repository}/commit/${ref}`, ctx, deadline);
    const identity = parsePublicCommitIdentity(identityPage.html, ref, identityPage.meta.final_url);
    repository = identity.repository;
    ref = identity.head_sha;
    identitySources.push(identityPage.meta);
    await new Promise((resolve) => setTimeout(resolve, 180));
  }
  const url = `https://github.com/${repository}/commit/${ref}/checks`;
  const page = await readPublicPage(url, ctx, deadline);
  const facts = parsePublicChecks(page.html, target.ref, page.meta.final_url);
  const base = { intent: "REGRESSION_VERIFY_GENERAL", verdict: "inconclusive", failing_tests: [], change,
    source: page.meta.final_url, as_of: page.meta.fetched_at, as_of_kind: "retrieval_time",
     method: "public-commit-workflows-v4", evidence_level: "workflow_summary",
    head_sha: facts.head_sha, repository: facts.repository, suite_count: facts.suite_count,
    unsupported_suite_count: facts.unsupported_suite_count, sources: [...identitySources, page.meta],
     checks: facts.checks, observed_failures: facts.checks.filter((check) => check.conclusion === "failure"),
     scope: "Public GitHub Actions workflow outcomes for this commit only; distinct runs are not assumed to supersede each other. External check suites, individual assertions and code causality are not verified." };
  if (!facts.coverage_complete || !facts.runs.length || facts.runs.length > 8) {
    return { ...base, coverage_complete: false, observed_runs: facts.runs,
      summary: "The public checks page is truncated or exceeds the bounded eight-workflow verification limit; no regression verdict is established." };
  }
  if (facts.incomplete_check_suite_count) return { ...base, coverage_complete: true, checks_complete: false,
    incomplete_check_suite_count: facts.incomplete_check_suite_count, observed_runs: facts.runs,
    summary: "The public commit checks page includes in-progress or unclassified check states; a complete regression verdict is not established." };
  if (facts.check_rows_complete && facts.checks.length && new Set(facts.checks.map((check) => check.job_id)).size === facts.checks.length) {
    const successes = facts.checks.filter((check) => check.conclusion === "success");
    const passed = successes.length > 0 && facts.checks.every((check) => GOOD.has(check.conclusion));
    return { ...base, ...passed ? { regression_found: false, verdict: "pass" } : {},
      method: "public-commit-check-states-v4", evidence_level: "ci_check", coverage_complete: true,
      checks_complete: true, checks: facts.checks, workflows: facts.runs, retrieved_at: base.as_of,
      observed_failures: facts.checks.filter((check) => check.conclusion === "failure"),
      scope: "Every published GitHub Actions run shown for this exact commit; distinct runs are not assumed to supersede each other. External suites, individual assertions, merge-commit tests and code causality are not verified.",
      summary: passed ? `No regression was observed in the ${successes.length} passing public Actions checks shown for this exact commit across ${facts.runs.length} workflows; this is a scoped CI check verdict.` :
        "Public CI checks include failures or unsupported outcomes; without a comparable baseline a regression verdict is inconclusive." };
  }
  const workflows = [];
  for (const run of facts.runs) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    const result = await verifyPublicRun({ current: run, baseline: null }, ctx, deadline);
    // PR-run summaries omit the SHA. In that case the commit-specific checks
    // page, not a guessed summary field, establishes this run's commit binding.
    if (result.head_sha && result.head_sha !== facts.head_sha) throw new Problem("A public workflow does not match the requested commit.", 422, "inconsistent_evidence");
    result.commit_binding_source = page.meta.final_url;
    workflows.push(result);
    base.sources.push(...result.sources);
  }
  const passed = workflows.every((w) => w.verdict === "pass");
  return { ...base, ...passed ? { regression_found: false, verdict: "pass" } : {},
    coverage_complete: true, workflows, observed_failures: workflows.filter((w) => w.conclusion === "failure"),
    retrieved_at: base.sources.map((s) => s.fetched_at).sort().at(-1),
    summary: passed ? `No regression was observed in the ${workflows.length} public Actions workflows shown for this exact commit; individual tests and external checks are not verified.` :
      "At least one public workflow is incomplete or failed; without a comparable baseline a regression verdict is inconclusive." };
}

// worker.js
var INTENT = "REGRESSION_VERIFY_GENERAL";
var UA2 = "Telegraph-S2-zkasuran-regression-verifier/1.0 (public CI verification)";
var API = "https://api.github.com";
var OWNER = "[A-Za-z0-9][A-Za-z0-9-]{0,38}";
var REPO = "[A-Za-z0-9_.-]{1,100}";
var RUN = new RegExp(`https://github\\.com/(${OWNER})/(${REPO})/actions/runs/([0-9]+)(?=$|[\\s/?#])`, "gi");
var REF = new RegExp(`https://github\\.com/(${OWNER})/(${REPO})/(commit|pull)/([A-Za-z0-9]+)(?=$|[\\s/?#])`, "i");
var COMPACT = new RegExp(`(?:^|\\s)(${OWNER})/(${REPO})@([a-f0-9]{7,40})(?:\\s|$)`, "i");
var GOOD = /* @__PURE__ */ new Set(["success", "neutral", "skipped"]);
var Problem = class extends Error {
  static {
    __name(this, "Problem");
  }
  constructor(message, status = 422, code = "unverifiable") {
    super(message);
    this.status = status;
    this.code = code;
  }
};
function parseChange(change) {
  const runs = [...change.matchAll(RUN)].map((m) => ({ repo: `${m[1]}/${m[2]}`, id: m[3] }));
  const refs = [...change.matchAll(new RegExp(REF.source, "gi"))];
  const compactRefs = [...change.matchAll(new RegExp(COMPACT.source, "gi"))];
  if (refs.length > 1 || compactRefs.length > 1 || refs.length && compactRefs.length || runs.length && (refs.length || compactRefs.length)) {
    throw new Problem("Supply one unambiguous change target, or two Actions run URLs in baseline -> current order.", 400, "ambiguous_change");
  }
  if (/\/actions\/runs\/[0-9]+\/attempts\/[0-9]+/i.test(change)) {
    throw new Problem("Attempt-specific run URLs are not supported; this verifier reads the latest published run attempt.", 422, "unsupported_attempt");
  }
  if (runs.length > 2) throw new Problem("Supply one CI run, or baseline -> current CI run.", 400, "ambiguous_change");
  if (runs.length) {
    if (runs.length === 2 && runs[0].repo.toLowerCase() !== runs[1].repo.toLowerCase()) {
      throw new Problem("Baseline and current run must belong to the same repository.", 400, "repository_mismatch");
    }
    return { kind: "run", current: runs.at(-1), baseline: runs.length === 2 ? runs[0] : null };
  }
  const ref = refs[0];
  if (ref && (ref[3] === "commit" && /^[a-f0-9]{7,40}$/i.test(ref[4]) || ref[3] === "pull" && /^[0-9]+$/.test(ref[4]))) {
    return { kind: ref[3], repo: `${ref[1]}/${ref[2]}`, ref: ref[4] };
  }
  const compact = change.match(COMPACT);
  if (compact) return { kind: "commit", repo: `${compact[1]}/${compact[2]}`, ref: compact[3] };
  throw new Problem("Supply a public github.com Actions run, commit, pull-request URL, or owner/repo@commit SHA.", 422, "unsupported_change");
}
__name(parseChange, "parseChange");
function facts(jobs) {
  return jobs.map((j) => ({
    name: j.name,
    status: j.status,
    conclusion: j.conclusion,
    head_sha: j.head_sha,
    run_id: j.run_id,
    run_attempt: j.run_attempt,
    source: j.html_url,
    completed_at: j.completed_at,
    failing_steps: (j.steps || []).filter((s) => s.conclusion === "failure").map((s) => ({ name: s.name, number: s.number }))
  }));
}
__name(facts, "facts");
function comparable(base, head) {
  return base && head && base.id !== head.id && base.workflow_id === head.workflow_id && base.head_branch === head.head_branch && base.event === head.event && Boolean(base.head_repository?.full_name) && base.head_repository.full_name.toLowerCase() === head.head_repository?.full_name?.toLowerCase() && base.status === "completed" && base.created_at < head.created_at && base.updated_at <= head.created_at;
}
__name(comparable, "comparable");
function decide(jobs, baselineJobs = null, baseline = null, current = null) {
  const checks = facts(jobs);
  const failed = checks.filter((j) => j.conclusion === "failure");
  const complete = checks.length > 0 && checks.every((j) => j.status === "completed" && j.conclusion);
  const base = {
    verdict: "inconclusive",
    failing_tests: [],
    checks,
    observed_failures: failed,
    scope: "Published GitHub Actions job outcomes; code causality and individual test assertions are not established."
  };
  if (!complete || current && current.status !== "completed") return { ...base, summary: "Regression verification is inconclusive because the selected CI jobs or run are absent or incomplete." };
  if (baselineJobs && !comparable(baseline, current)) {
    return { ...base, summary: "Regression verification is inconclusive because the baseline differs in workflow, branch, source repository, event, or chronology." };
  }
  if (baselineJobs && (!baselineJobs.length || baselineJobs.some((j) => j.status !== "completed" || !j.conclusion))) {
    return { ...base, summary: "The baseline CI job evidence is absent or incomplete; the requested regression comparison is inconclusive." };
  }
  if (!failed.length && checks.every((j) => GOOD.has(j.conclusion)) && checks.some((j) => j.conclusion === "success")) {
    if (baselineJobs) {
      const currentNames = new Map();
      for (const j of checks.filter((j) => j.conclusion === "success")) currentNames.set(j.name, (currentNames.get(j.name) || 0) + 1);
      const removed = baselineJobs.filter((j) => {
        if (j.conclusion !== "success") return false;
        const count = currentNames.get(j.name) || 0;
        if (count) currentNames.set(j.name, count - 1);
        return count === 0;
      });
      if (removed.length) return {
        ...base,
        missing_baseline_checks: removed.map((j) => j.name),
        summary: "The current CI checks passed, but regression verification is inconclusive because previously passing checks are absent or skipped."
      };
    }
    return {
      ...base,
      regression_found: false,
      verdict: "pass",
      summary: `No regression was observed in the ${checks.filter((j) => j.conclusion === "success").length} passing CI checks; this verdict covers only the published jobs that executed.`
    };
  }
  if (!baselineJobs) return {
    ...base,
    summary: "CI failures were reported, but regression verification is inconclusive without an earlier comparable baseline."
  };
  // Matching failures on the same SHA do not establish a code-change regression.
  // They can arise from external inputs, flaky jobs or CI configuration at run time.
  if (baseline.head_sha === current.head_sha) return { ...base,
    summary: "CI outcomes differ for the same commit SHA; a code-change regression is not established." };
  const regressions = failed.filter((j) => {
    const sameName = baselineJobs.filter((b) => b.name === j.name);
    return failed.filter((c) => c.name === j.name).length === 1 && checks.filter((c) => c.name === j.name).length === 1 && sameName.length === 1 && sameName[0].status === "completed" && sameName[0].conclusion === "success";
  }).map((j) => ({
    name: j.name,
    kind: "ci_check",
    source: j.source,
    failing_steps: j.failing_steps,
    baseline_conclusion: "success",
    current_conclusion: "failure",
    baseline_source: baselineJobs.find((b) => b.name === j.name).html_url
  }));
  if (regressions.length) return {
    ...base,
    regression_found: true,
    verdict: "fail",
    failing_tests: regressions,
    summary: `A CI check regression was observed in ${regressions.map((j) => j.name).join(", ")}, which passed in the earlier comparable baseline and now failed; its root cause is not established.`
  };
  return { ...base, summary: "CI failures were reported, but no failed check has a uniquely matched successful baseline, so regression verification is inconclusive." };
}
__name(decide, "decide");
function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  } });
}
__name(json, "json");
function publicSource(url) {
  return { url, publisher: "GitHub Actions", terms: "https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#h-api-terms" };
}
__name(publicSource, "publicSource");
async function makeClient(ctx, deadline) {
  const sources = [];
  const fetched = /* @__PURE__ */ new Map();
  let calls = 0;
  const get = /* @__PURE__ */ __name(async (path) => {
    const url = API + path;
    if (fetched.has(url)) return fetched.get(url);
    const key = new Request("https://telegraph-s2-regr-ci.margyn.workers.dev/__evidence_v2?url=" + encodeURIComponent(url), { method: "GET" });
    const cache = globalThis.caches?.default;
    const memory = memoGet(url);
    const cached = memory ? new Response(memory) : cache ? await cache.match(key) : null;
    let data, meta;
    if (cached) {
      const entry = await cached.json();
      data = entry.data;
      meta = entry.meta;
    } else {
      const quotaKey = new Request("https://telegraph-s2-regr-ci.margyn.workers.dev/__github_quota");
      const quotaMemory = memoGet("github-quota");
      const knownQuota = quotaMemory ? new Response(quotaMemory) : cache ? await cache.match(quotaKey) : null;
      if (knownQuota) {
        const { until } = await knownQuota.json();
        if (until > Date.now()) {
          const limited = new Problem("GitHub's keyless API quota is exhausted; retry after the reset.", 429, "upstream_rate_limit");
          limited.retryAfter = Math.ceil((until - Date.now()) / 1e3);
          throw limited;
        }
      }
      if (calls >= 12) throw new Problem("The bounded public-API request budget was reached.", 422, "coverage_limit");
      if (calls++) await new Promise((resolve) => setTimeout(resolve, 180));
      const left = deadline - Date.now();
      if (left < 300) throw new Problem("Upstream verification exceeded its time budget.", 504, "upstream_timeout");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(left, 3500));
      try {
        const { response, finalUrl } = await publisherGet(url, {
          signal: controller.signal,
          headers: { "User-Agent": UA2, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
        });
        if (!response.ok) {
          const limited = response.status === 429 || response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0";
          const problem = new Problem(
            limited ? "GitHub's keyless API quota is exhausted; retry after the reset." : `GitHub returned HTTP ${response.status}.`,
            limited ? 429 : response.status === 404 ? 422 : 502,
            limited ? "upstream_rate_limit" : "upstream_error"
          );
          if (limited) {
            const reset = Number(response.headers.get("x-ratelimit-reset"));
            const retry = Number(response.headers.get("retry-after"));
            problem.retryAfter = Math.max(1, Number.isFinite(retry) && retry > 0 ? retry : Number.isFinite(reset) && reset > 0 ? Math.ceil(reset - Date.now() / 1e3) : 60);
            memoPut("github-quota", JSON.stringify({ until: Date.now() + problem.retryAfter * 1e3 }), problem.retryAfter);
            if (cache) ctx.waitUntil(cache.put(quotaKey, new Response(
              JSON.stringify({ until: Date.now() + problem.retryAfter * 1e3 }),
              { headers: { "cache-control": `public, max-age=${problem.retryAfter}` } }
            )));
          }
          throw problem;
        }
        const text2 = await response.text();
        if (text2.length > 2e6) throw new Problem("Public CI response exceeds the verification size limit.", 422, "coverage_limit");
        data = JSON.parse(text2);
        const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text2));
        meta = {
          ...publicSource(url),
          final_url: finalUrl,
          sha256: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join(""),
          fetched_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        memoPut(url, JSON.stringify({ data, meta }), 120);
        if (cache) ctx.waitUntil(cache.put(key, new Response(JSON.stringify({ data, meta }), {
          headers: { "content-type": "application/json", "cache-control": "public, max-age=120" }
        })));
      } catch (error) {
        if (error instanceof Problem) throw error;
        throw new Problem(
          error.name === "AbortError" ? "GitHub did not answer before the timeout." : `The public CI response could not be verified (${error.name}: ${error.message}).`,
          error.name === "AbortError" ? 504 : 502,
          "upstream_error"
        );
      } finally {
        clearTimeout(timer);
      }
    }
    sources.push(meta);
    fetched.set(url, data);
    return data;
  }, "get");
  const jobs = /* @__PURE__ */ __name(async (repo, id) => {
    const found = [];
    for (let page = 1; page <= 3; page++) {
      const p = await get(`/repos/${repo}/actions/runs/${id}/jobs?per_page=100&page=${page}`);
      if (!Array.isArray(p.jobs) || !Number.isInteger(p.total_count)) throw new Problem("Malformed public CI job list.", 502, "upstream_error");
      found.push(...p.jobs);
      if (found.length >= p.total_count) {
        if (found.length !== p.total_count || found.some((j) => String(j.run_id) !== String(id) || typeof j.name !== "string") || new Set(found.map((j) => j.id)).size !== found.length || new Set(found.map((j) => j.head_sha)).size > 1 || new Set(found.map((j) => j.run_attempt)).size > 1) {
          throw new Problem("Public CI job coverage could not be established.", 422, "coverage_limit");
        }
        return found;
      }
    }
    throw new Problem("This run has more than 300 jobs; verification would be incomplete.", 422, "coverage_limit");
  }, "jobs");
  return { get, jobs, sources };
}
__name(makeClient, "makeClient");
async function verifyRun(repo, id, explicitBaseline, client, knownHead = null) {
  // Commit lookup already supplied this full run record from the exact-SHA list.
  // Reuse it; still bind every fetched job to its SHA and attempt below.
  const head = knownHead || await client.get(`/repos/${repo}/actions/runs/${id}`);
  const currentJobs = await client.jobs(repo, id);
  if (currentJobs.some((j) => j.head_sha !== head.head_sha || j.run_attempt !== head.run_attempt)) {
    throw new Problem("The run changed while its published CI evidence was being read.", 422, "inconsistent_evidence");
  }
  let preliminary = decide(currentJobs, null, null, head);
  const evidence = {
    repository: repo,
    run_id: Number(id),
    head_sha: currentJobs[0]?.head_sha || null,
    workflow: currentJobs[0]?.workflow_name || null,
    source: `${API}/repos/${repo}/actions/runs/${id}/jobs?per_page=100&page=1`
  };
  if (!explicitBaseline && (preliminary.verdict === "pass" || !preliminary.observed_failures.length)) {
    return { ...preliminary, ...evidence };
  }
  let baseline;
  if (explicitBaseline) {
    baseline = await client.get(`/repos/${repo}/actions/runs/${explicitBaseline.id}`);
  } else {
    const q = new URLSearchParams({
      branch: head.head_branch || "",
      event: head.event,
      status: "completed",
      created: `<${head.created_at}`,
      per_page: "30"
    });
    const history = await client.get(`/repos/${repo}/actions/workflows/${head.workflow_id}/runs?${q}`);
    baseline = (history.workflow_runs || []).filter((b) => comparable(b, head)).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)[0];
  }
  if (!comparable(baseline, head)) {
    return {
      ...preliminary,
      regression_found: void 0,
      verdict: "inconclusive",
      ...evidence,
      summary: "Regression verification is inconclusive because an earlier run with the same workflow, branch, source repository, and event could not be established."
    };
  }
  const baselineJobs = await client.jobs(repo, baseline.id);
  if (baselineJobs.some((j) => j.head_sha !== baseline.head_sha || j.run_attempt !== baseline.run_attempt)) {
    throw new Problem("The baseline changed while its published CI evidence was being read.", 422, "inconsistent_evidence");
  }
  return {
    ...decide(currentJobs, baselineJobs, baseline, head),
    ...evidence,
    baseline: {
      run_id: baseline.id,
      head_sha: baseline.head_sha,
      source: baseline.html_url,
      created_at: baseline.created_at,
      conclusion: baseline.conclusion
    },
    chronology: { current_created_at: head.created_at, baseline_updated_at: baseline.updated_at },
    baseline_checks: facts(baselineJobs)
  };
}
__name(verifyRun, "verifyRun");
async function verify(change, ctx, deadline = Date.now() + 15e3) {
  const target = parseChange(change);
  const client = await makeClient(ctx, deadline);
  let result;
  if (target.kind === "run") {
    result = await verifyRun(target.current.repo, target.current.id, target.baseline, client);
  } else {
    let sha;
    if (target.kind === "pull") {
      const pr = await client.get(`/repos/${target.repo}/pulls/${target.ref}`);
      sha = pr.head?.sha;
    } else {
      const commit = await client.get(`/repos/${target.repo}/commits/${target.ref}`);
      sha = commit.sha;
    }
    if (!/^[a-f0-9]{40}$/i.test(sha || "")) throw new Problem("GitHub did not supply an exact commit SHA.", 502, "upstream_error");
    const list = await client.get(`/repos/${target.repo}/actions/runs?head_sha=${sha}&per_page=100`);
    if (!Array.isArray(list.workflow_runs) || !Number.isInteger(list.total_count) || list.total_count !== list.workflow_runs.length) {
      throw new Problem("Complete public workflow-run coverage could not be established.", 422, "coverage_limit");
    }
    const runs = /* @__PURE__ */ new Map();
    for (const r of list.workflow_runs) {
      if (r.head_sha !== sha) throw new Problem("Published CI evidence does not match the requested commit.", 422, "inconsistent_evidence");
      if (!Number.isSafeInteger(r.id) || runs.has(r.id)) throw new Problem("Published workflow run IDs are missing or duplicated.", 422, "inconsistent_evidence");
      runs.set(r.id, r);
    }
    if (!runs.size) throw new Problem("No published Actions runs were found for this exact commit.", 422, "no_ci_evidence");
    if (list.total_count > 100 || runs.size > 8) throw new Problem("This change exceeds the bounded eight-run verification limit; supply an exact CI run URL.", 422, "coverage_limit");
    const workflows = [];
    for (const run of runs.values()) {
      const workflow = await verifyRun(target.repo, run.id, null, client, run);
      if (workflow.head_sha !== sha) throw new Problem("Published CI jobs do not match the requested commit.", 422, "inconsistent_evidence");
      workflows.push(workflow);
    }
    const failed = workflows.some((w) => w.regression_found === true);
    const passed = workflows.every((w) => w.verdict === "pass");
    result = {
      verdict: failed ? "fail" : passed ? "pass" : "inconclusive",
      ...failed || passed ? { regression_found: failed } : {},
      failing_tests: workflows.flatMap((w) => w.failing_tests),
      workflows,
      head_sha: sha,
      checks: workflows.flatMap((w) => w.checks),
      summary: failed ? "A comparable published CI check changed from passing to failing for this commit; code causality is not established." : passed ? "No regression was observed in the published CI jobs for this exact commit; coverage is limited to the reported workflows." : "Regression verification is inconclusive because at least one published workflow lacks completed, comparable evidence."
    };
  }
  const times = (result.checks || []).map((j) => j.completed_at).filter(Boolean).sort();
  return {
    ...Object.hasOwn(result, "regression_found") ? { regression_found: result.regression_found } : {},
    verdict: result.verdict,
    summary: result.summary,
    source: result.source || client.sources[0]?.url || null,
    as_of: times.at(-1) || null,
    method: "ci-check-baseline-v1",
    intent: INTENT,
    failing_tests: result.failing_tests,
    ...result,
    sources: client.sources,
    retrieved_at: client.sources.map((s) => s.fetched_at).sort().at(-1),
    change
  };
}
__name(verify, "verify");
var worker_default = {
  async fetch(request, env, ctx) {
    const deadline = Date.now() + 15e3;
    const url = new URL(request.url);
    if (request.method !== "GET") return json({ error: "Use GET.", code: "method_not_allowed" }, 405);
    if (!["/", "/health", "/verify"].includes(url.pathname)) return json({ error: "Unknown endpoint.", code: "not_found" }, 404);
    const change = url.searchParams.get("change");
    if (url.pathname !== "/verify" || change === null || /^\{change\}$/.test(change)) {
      return json({
        intent: INTENT,
        verdict: "inconclusive",
        failing_tests: [],
        source: null,
        as_of: null,
        summary: "Supply a public GitHub Actions run, commit, or pull-request URL in change to verify published CI outcomes.",
        miner: "zk-regr-ci",
        method: "ci-check-baseline-v1"
      });
    }
    if (!change.trim() || change.length > 16e3) return json({ error: "change must be a nonempty string of at most 16000 characters.", code: "invalid_change" }, 400);
    try {
      const target = parseChange(change);
      if (target.kind === "run" && /public workflow summary/i.test(change)) return json({ ...await verifyPublicRun(target, ctx, deadline), change });
      let publicResult = null;
      if (target.kind === "commit" || target.kind === "pull") {
        try {
          publicResult = await (target.kind === "pull" ? verifyPublicPull(target, change, ctx, deadline) : verifyPublicCommit(target, change, ctx, deadline));
          // Exact-commit check states already establish a scoped pass. Avoid
          // redundant paginated job and run calls for this verified outcome.
          if (publicResult.verdict === "pass") return json(publicResult);
        } catch {
        }
      }
      try {
        return json(await verify(change, ctx, deadline));
      } catch (error) {
        if (publicResult && error instanceof Problem && ([429, 502, 504].includes(error.status) || error.code === "coverage_limit")) return json(publicResult);
        throw error;
      }
    } catch (error) {
      if (error instanceof Problem && ([429, 502, 504].includes(error.status) || error.code === "coverage_limit")) {
        const target = parseChange(change);
        if (target.kind === "run") {
          try {
            return json({ ...await verifyPublicRun(target, ctx, deadline), change });
          } catch {
          }
        } else if (target.kind === "commit" || target.kind === "pull") {
          try {
            return json(await (target.kind === "pull" ? verifyPublicPull(target, change, ctx, deadline) : verifyPublicCommit(target, change, ctx, deadline)));
          } catch (fallbackError) {
            error = fallbackError;
          }
        }
      }
      return json(
        {
          error: error instanceof Problem ? error.message : "Verification failed without a reliable result.",
          code: error instanceof Problem ? error.code : "internal_error",
          verdict: "inconclusive",
          ...error.retryAfter ? { retry_after_seconds: error.retryAfter } : {},
          failing_tests: [],
          source: null,
          as_of: null,
          summary: "No regression verdict was established from public CI evidence."
        },
        error instanceof Problem ? error.status : 500,
        error.retryAfter ? { "retry-after": String(error.retryAfter) } : {}
      );
    }
  }
};
export {
  decide,
  worker_default as default,
  parseChange,
  parsePublicRun,
  parsePublicChecks,
  parsePublicCommitIdentity,
  parsePublicPullIdentity,
  publisherGet
};
// Audited candidate; rollback bytes are in worker.rollback.js
