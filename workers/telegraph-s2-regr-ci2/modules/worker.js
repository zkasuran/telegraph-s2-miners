var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var INTENT = "REGRESSION_VERIFY_GENERAL";
var SLUG = "zk-regr-ci2";
var UA = "Telegraph-S2-zkasuran-ci-evidence/2.0 (public regression verification)";
var OWNER = "[A-Za-z0-9][A-Za-z0-9-]{0,38}";
var REPO = "[A-Za-z0-9_.-]{1,100}";
var RUN = new RegExp(`https://github\\.com/(${OWNER})/(${REPO})/actions/runs/([0-9]+)(?![0-9])`, "gi");
var REF = new RegExp(`https://github\\.com/(${OWNER})/(${REPO})/(commit|pull)/([A-Za-z0-9]+)`, "i");
var COMPACT = new RegExp(`(?:^|\\s)(${OWNER})/(${REPO})@([a-f0-9]{7,40})(?=$|[\\s,.;])`, "i");
var REPOSITORY = new RegExp(`(?:https://github\\.com/|(?:^|\\s))(${OWNER})/(${REPO})/?(?=$|[\\s?#])`, "i");
var memory = /* @__PURE__ */ new Map();
var restQuotaUntil = 0;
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
  const runs = [...change.matchAll(RUN)];
  if (runs.length) {
    if (runs.length > 2) throw new Problem("Specify one run, or baseline -> current run.", 400, "ambiguous_change");
    const targets = runs.map((m) => ({ repo: `${m[1]}/${m[2]}`, id: m[3] }));
    if (targets.length === 2) {
      if (targets[0].repo.toLowerCase() !== targets[1].repo.toLowerCase()) throw new Problem("The run repositories differ.", 400, "repository_mismatch");
      const between = change.slice(runs[0].index + runs[0][0].length, runs[1].index);
      const labelled = /baseline/i.test(change.slice(0, runs[0].index)) && /current/i.test(between);
      if (!/(?:->|→)/.test(between) && !labelled) throw new Problem("Use baseline_URL -> current_URL to make comparison order explicit.", 400, "ambiguous_change");
    }
    return { kind: "run", repo: targets.at(-1).repo, id: targets.at(-1).id, baseline: targets.length === 2 ? targets[0] : null };
  }
  const ref = change.match(REF);
  if (ref) {
    if (ref[3] === "commit" && /^[a-f0-9]{7,40}$/i.test(ref[4])) return { kind: "commit", repo: `${ref[1]}/${ref[2]}`, ref: ref[4].toLowerCase() };
    if (ref[3] === "pull" && /^[0-9]+$/.test(ref[4])) return { kind: "pull", repo: `${ref[1]}/${ref[2]}`, ref: ref[4] };
    throw new Problem("The change reference is not a commit SHA or pull-request number.", 400, "invalid_reference");
  }
  const compact = change.match(COMPACT);
  if (compact) return { kind: "commit", repo: `${compact[1]}/${compact[2]}`, ref: compact[3].toLowerCase() };
  const repository = change.match(REPOSITORY);
  if (repository && repository[2] !== "." && repository[2] !== "..") {
    if (repository[2].endsWith(".git")) repository[2] = repository[2].slice(0, -4);
    return { kind: "repository", repo: `${repository[1]}/${repository[2]}` };
  }
  throw new Problem("Supply a public GitHub repository, owner/repo@SHA, commit, PR, or Actions run URL.", 422, "unsupported_change");
}
__name(parseChange, "parseChange");
var text = /* @__PURE__ */ __name((value) => value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim(), "text");
var timestamp = /* @__PURE__ */ __name((value) => typeof value === "string" && Number.isFinite(Date.parse(value)), "timestamp");
function embeddedData(html) {
  const result = [];
  for (const m of html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      result.push(JSON.parse(m[1]));
    } catch {
    }
  }
  return result;
}
__name(embeddedData, "embeddedData");
function parseRun(html, repo, id) {
  const start = html.indexOf('aria-label="Workflow run summary"');
  const stop = html.indexOf('aria-label="Workflow run graph"', start);
  if (start < 0 || stop < 0) throw new Problem("The public workflow summary is unavailable.", 502, "source_format_changed");
  const summary = html.slice(start, stop);
  const status = summary.match(/>Status<\/span>\s*<span[^>]*>([^<]+)<\/span>/)?.[1]?.trim();
  const trigger = summary.match(/Triggered via\s+([a-z_ ]+?)\s*<relative-time[^>]*datetime="([^"]+)"/);
  const sha = summary.match(/\/commit\/([a-f0-9]{40})"/)?.[1] || null;
  const branch = summary.match(/class="[^"]*branch-name[^"]*"[^>]*title="([^"]+)"/)?.[1];
  const workflow = html.slice(stop).match(/\/actions\/runs\/[0-9]+\/workflow">([^<]+)<\/a>/)?.[1];
  const attempt = html.match(/job_groups_batch\?attempt=([0-9]+)/)?.[1];
  if (!status || !trigger || !workflow || !attempt || !timestamp(trigger[2])) throw new Problem("The public workflow summary is incomplete.", 502, "source_format_changed");
  const annotations = [];
  for (const m of html.matchAll(/<a[^>]*href="([^"]*\/job\/[0-9]+#step:[^"]+)"[^>]*>[\s\S]*?<strong>([^<]+)<\/strong>[\s\S]*?<\/a>[\s\S]*?annotationContainer[^>]*>\s*<div>([\s\S]*?)<\/div>/g)) {
    const source = new URL(m[1], "https://github.com").href;
    if (source.startsWith(`https://github.com/${repo}/actions/runs/${id}/job/`)) annotations.push({ name: text(m[2]), message: text(m[3]), source, kind: "published_annotation" });
  }
  return {
    repository: repo,
    run_id: id,
    workflow: text(workflow),
    conclusion: { Success: "success", Failure: "failure", Cancelled: "cancelled", Skipped: "skipped" }[status] || null,
    reported_status: status,
    head_sha: sha,
    head_branch: branch ? text(branch) : null,
    event: trigger[1].trim().replace(/\s+/g, "_"),
    created_at: trigger[2],
    run_attempt: Number(attempt),
    source: `https://github.com/${repo}/actions/runs/${id}`,
    annotations
  };
}
__name(parseRun, "parseRun");
function parseList(html, repo) {
  const route = embeddedData(html).map((d) => d.payload?.allWorkflowRunsRoute).find(Boolean);
  if (!route || !Array.isArray(route.workflowRuns) || !Number.isInteger(route.totalCount)) throw new Problem("Public CI list format changed.", 502, "source_format_changed");
  const rows = route.workflowRuns.map((r) => {
    if (!/^[0-9]+$/.test(r.id) || r.runUrl !== `https://github.com/${repo}/actions/runs/${r.id}` || typeof r.workflowFilePath !== "string") throw new Problem("CI list identity is inconsistent.", 502, "inconsistent_evidence");
    const commit = r.description?.linkUrl;
    const prefix = `/${repo}/commit/`;
    return {
      repository: repo,
      run_id: r.id,
      workflow: r.workflowFilePath,
      source: r.runUrl,
      head_sha: commit?.startsWith(prefix) && /^[a-f0-9]{40}$/.test(commit.slice(prefix.length)) ? commit.slice(prefix.length) : null,
      head_branch: r.branch?.name?.replace(/^refs\/heads\//, "") || null,
      branch_source: r.branch?.url || null,
      event: r.description?.primaryText === "Commit" ? "push" : null,
      status: r.state?.status?.replace("WORKFLOW_RUN_STATUS_", "").toLowerCase() || null,
      conclusion: r.state?.conclusion?.replace("WORKFLOW_RUN_CONCLUSION_", "").toLowerCase() || null,
      created_at: r.createdAt?.timestamp || null
    };
  });
  if (new Set(rows.map((r) => r.run_id)).size !== rows.length) throw new Problem("CI list contains duplicate run identities.", 502, "inconsistent_evidence");
  return { rows, total_count: route.totalCount, total_pages: route.totalPages };
}
__name(parseList, "parseList");
function parseRepository(html, repo) {
  const payload = embeddedData(html).map((d) => d.payload).find((p) => p?.codeViewLayoutRoute?.repo && p?.codeViewRepoRoute?.refInfo);
  const metadata = payload?.codeViewLayoutRoute?.repo;
  const ref = payload?.codeViewRepoRoute?.refInfo;
  if (!metadata || `${metadata.ownerLogin}/${metadata.name}`.toLowerCase() !== repo.toLowerCase() || metadata.public !== true || ref.refType !== "branch" || ref.name !== metadata.defaultBranch || !/^[a-f0-9]{40}$/.test(ref.currentOid || "")) {
    throw new Problem("The public default-branch commit could not be established.", 502, "source_format_changed");
  }
  return { repository: repo, default_branch: metadata.defaultBranch, head_sha: ref.currentOid, source: `https://github.com/${repo}` };
}
__name(parseRepository, "parseRepository");
function decideRun(head, baseline = null) {
  const compatible = baseline && baseline.run_id !== head.run_id && baseline.repository.toLowerCase() === head.repository.toLowerCase() && baseline.workflow === head.workflow && head.event === "push" && baseline.event === "push" && head.head_branch && baseline.head_branch === head.head_branch && head.run_attempt === 1 && baseline.run_attempt === 1 && Date.parse(baseline.created_at) < Date.parse(head.created_at);
  const found = head.conclusion === "success" && (!baseline || compatible) ? false : head.conclusion === "failure" && compatible && baseline.conclusion === "success" ? true : null;
  return {
    ...found === null ? {} : { regression_found: found },
    verdict: found === null ? "inconclusive" : found ? "fail" : "pass",
    summary: found === null ? `The ${head.workflow} workflow reports ${head.reported_status}, but the published evidence does not establish a comparable regression verdict.` : found ? `${head.workflow} changed from the supplied earlier-created successful push baseline to Failure; this establishes a workflow-outcome regression, with code causality and individual test failures unverified.` : `${head.workflow} reports Success for this CI run; no regression was observed within that published workflow, and other software behavior is unverified.`,
    failing_tests: found ? [{ name: head.workflow, kind: "workflow", source: head.source, baseline_source: baseline.source, baseline_conclusion: "success", current_conclusion: "failure" }] : [],
    evidence_level: "workflow_summary",
    ...head,
    baseline,
    scope: "Published workflow outcome only; comparison orders creation times, not independently verified completion times; annotations are publisher messages, not inferred test assertions."
  };
}
__name(decideRun, "decideRun");
function decideCohort(rows, headSha, source, scope) {
  const pass = rows.length > 0 && rows.every((r) => r.status === "completed" && r.conclusion === "success");
  return {
    ...pass ? { regression_found: false } : {},
    verdict: pass ? "pass" : "inconclusive",
    failing_tests: [],
    summary: pass ? `All ${rows.length} selected published workflows report success for commit ${headSha}; no regression was observed within this CI cohort, and wider behavior is unverified.` : `The selected published CI cohort for commit ${headSha} includes missing, incomplete, or non-success outcomes, so no regression verdict is established.`,
    source,
    head_sha: headSha,
    workflows: rows,
    evidence_level: "workflow_cohort",
    scope
  };
}
__name(decideCohort, "decideCohort");
async function client(deadline) {
  const sources = [];
  let calls = 0;
  const get = /* @__PURE__ */ __name(async (url, kind = "html") => {
    const cached = memory.get(url);
    if (cached && cached.until > Date.now()) {
      sources.push({ ...cached.meta, cache_hit: true });
      return cached.body;
    }
    if (kind === "json" && restQuotaUntil > Date.now()) {
      const error = new Problem("The public upstream quota is exhausted.", 429, "upstream_rate_limit");
      error.retryAfter = Math.ceil((restQuotaUntil - Date.now()) / 1e3);
      throw error;
    }
    if (calls >= 4) throw new Problem("The four-request verification budget was reached.", 422, "coverage_limit");
    if (calls++) await new Promise((r) => setTimeout(r, 200));
    const left = deadline - Date.now();
    if (left < 100) throw new Problem("The verification time budget was reached.", 504, "upstream_timeout");
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), Math.min(left, 4e3));
    try {
      const r = await fetch(url, {
        method: "GET",
        redirect: "manual",
        signal: control.signal,
        headers: { "User-Agent": UA, ...kind === "json" ? { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" } : {} }
      });
      if (!r.ok) {
        const quota = r.status === 429 || r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0";
        const error = new Problem(quota ? "The public upstream quota is exhausted." : `The public source returned HTTP ${r.status}.`, quota ? 429 : r.status === 404 ? 422 : 502, quota ? "upstream_rate_limit" : "upstream_error");
        if (quota) {
          error.retryAfter = Math.max(1, Number(r.headers.get("retry-after")) || Math.ceil(Number(r.headers.get("x-ratelimit-reset")) - Date.now() / 1e3) || 60);
          if (kind === "json") restQuotaUntil = Date.now() + error.retryAfter * 1e3;
        }
        throw error;
      }
      const body = await r.text();
      if (body.length > 2e6) throw new Problem("Public evidence exceeds the size bound.", 422, "coverage_limit");
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
      const meta = {
        url,
        publisher: "GitHub Actions",
        representation: kind === "json" ? "REST workflow metadata" : "public CI HTML",
        fetched_at: (/* @__PURE__ */ new Date()).toISOString(),
        sha256: [...new Uint8Array(bytes)].map((x) => x.toString(16).padStart(2, "0")).join(""),
        cache_hit: false
      };
      const size = body.length * 2;
      if (size <= 2e6) {
        while (memory.size >= 12 || [...memory.values()].reduce((n, e) => n + e.size, 0) + size > 6e6) memory.delete(memory.keys().next().value);
        memory.set(url, { body, meta, size, until: Date.now() + 6e4 });
      }
      sources.push(meta);
      return body;
    } catch (error) {
      if (error instanceof Problem) throw error;
      throw new Problem(error.name === "AbortError" ? "The public source timed out." : "The public response could not be read.", error.name === "AbortError" ? 504 : 502, "upstream_error");
    } finally {
      clearTimeout(timer);
    }
  }, "get");
  return { get, sources };
}
__name(client, "client");
async function verify(change) {
  const target = parseChange(change);
  const c = await client(Date.now() + 12e3);
  let result;
  if (target.kind === "run") {
    const head = parseRun(await c.get(`https://github.com/${target.repo}/actions/runs/${target.id}`), target.repo, target.id);
    let baseline = null;
    if (target.baseline) baseline = parseRun(await c.get(`https://github.com/${target.baseline.repo}/actions/runs/${target.baseline.id}`), target.baseline.repo, target.baseline.id);
    result = decideRun(head, baseline);
  } else {
    const defaultList = /* @__PURE__ */ __name(async () => {
      const repository = parseRepository(await c.get(`https://github.com/${target.repo}`), target.repo);
      const source = `https://github.com/${target.repo}/actions?${new URLSearchParams({ query: `branch:${repository.default_branch} event:push` })}`;
      return { repository, source, list: parseList(await c.get(source), target.repo) };
    }, "defaultList");
    let list, sha;
    if (target.kind === "repository") {
      const page = await defaultList();
      sha = page.repository.head_sha;
      const rows = page.list.rows.filter((r) => r.head_sha === sha && r.event === "push" && r.head_branch === page.repository.default_branch);
      if (!rows.length) throw new Problem("No public push CI cohort matches the observed default-branch HEAD.", 422, "no_ci_evidence");
      result = decideCohort(rows, sha, page.source, "Observed default-branch HEAD matched to exact-SHA push workflows in the first public Actions page; only listed workflows are covered, not every configured test.");
      result.selection = "default_branch_head_public_first_page";
      result.repository_snapshot = page.repository;
      result.list_total_count = page.list.total_count;
    } else {
      sha = target.kind === "commit" && target.ref.length === 40 ? target.ref : null;
      if (!sha) {
        const path = target.kind === "pull" ? `pulls/${target.ref}` : `commits/${target.ref}`;
        const ref = JSON.parse(await c.get(`https://api.github.com/repos/${target.repo}/${path}`, "json"));
        sha = target.kind === "pull" ? ref.head?.sha : ref.sha;
      }
      if (!/^[a-f0-9]{40}$/.test(sha || "")) throw new Problem("An exact commit SHA could not be established.", 502, "inconsistent_evidence");
      const api = `https://api.github.com/repos/${target.repo}/actions/runs?head_sha=${sha}&per_page=100`;
      try {
        const data = JSON.parse(await c.get(api, "json"));
        if (!Array.isArray(data.workflow_runs) || !Number.isInteger(data.total_count) || data.total_count > 100 || data.total_count !== data.workflow_runs.length) throw new Problem("The exact-commit CI listing is incomplete.", 422, "coverage_limit");
        if (new Set(data.workflow_runs.map((r) => r.id)).size !== data.workflow_runs.length) throw new Problem("The exact-commit CI list contains duplicate identities.", 502, "inconsistent_evidence");
        const newest = /* @__PURE__ */ new Map();
        for (const run of data.workflow_runs.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) {
          if (run.head_sha !== sha || !timestamp(run.created_at) || run.html_url !== `https://github.com/${target.repo}/actions/runs/${run.id}`) throw new Problem("A CI run does not match the requested identity.", 502, "inconsistent_evidence");
          const key = `${run.workflow_id}:${run.event}:${run.head_repository?.full_name}`;
          if (!newest.has(key)) newest.set(key, {
            repository: target.repo,
            run_id: String(run.id),
            workflow: run.name,
            source: run.html_url,
            head_sha: run.head_sha,
            head_branch: run.head_branch,
            event: run.event,
            status: run.status,
            conclusion: run.conclusion,
            created_at: run.created_at
          });
        }
        if (!newest.size) throw new Problem("No published CI runs exist for this SHA.", 422, "no_ci_evidence");
        result = decideCohort([...newest.values()], sha, api, "All workflow/event/source-repository combinations published by the complete exact-SHA REST list, choosing the newest run per combination; other checks and code causality are unverified.");
        result.selection = "exact_sha_rest_list";
      } catch (error) {
        if (!(error instanceof Problem) || error.status !== 429) throw error;
        const page = await defaultList();
        const rows = page.list.rows.filter((r) => r.head_sha === sha && r.event === "push" && r.head_branch === page.repository.default_branch);
        if (!rows.length) throw error;
        result = decideCohort(rows, sha, page.source, "Exact requested commit matched to default-branch push metadata in the first public Actions page; only listed workflows are covered, not all commit workflows.");
        result.selection = "exact_sha_default_branch_public_first_page";
        result.repository_snapshot = page.repository;
      }
    }
  }
  const time = c.sources.map((s) => s.fetched_at).sort().at(-1) || null;
  return {
    ...Object.hasOwn(result, "regression_found") ? { regression_found: result.regression_found } : {},
    verdict: result.verdict,
    summary: result.summary,
    failing_tests: result.failing_tests,
    source: result.source,
    as_of: time,
    as_of_kind: "retrieval_time",
    repository: target.repo,
    ...result,
    intent: INTENT,
    miner: SLUG,
    method: "public-ci-evidence-v2",
    sources: c.sources,
    retrieved_at: time,
    change
  };
}
__name(verify, "verify");
function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "x-content-type-options": "nosniff", ...headers } });
}
__name(json, "json");
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET") return json({ error: "Use GET.", code: "method_not_allowed" }, 405);
    if (!["/", "/health", "/verify"].includes(url.pathname)) return json({ error: "Unknown endpoint.", code: "not_found" }, 404);
    const change = url.searchParams.get("change");
    if (url.pathname !== "/verify" || change === null || change === "{change}") return json({
      intent: INTENT,
      miner: SLUG,
      verdict: "inconclusive",
      failing_tests: [],
      source: null,
      as_of: null,
      summary: "Supply a public GitHub repository, commit, PR, or Actions run in change to verify its published CI evidence."
    });
    if (!change.trim() || change.length > 16e3) return json({ error: "change must contain 1 to 16000 characters.", code: "invalid_change" }, 400);
    try {
      return json(await verify(change));
    } catch (error) {
      const problem = error instanceof Problem ? error : new Problem("No reliable public CI result was established.", 502, "source_error");
      return json(
        {
          error: problem.message,
          code: problem.code,
          verdict: "inconclusive",
          failing_tests: [],
          source: null,
          as_of: null,
          summary: "Regression verification is inconclusive because sufficient public CI evidence was unavailable.",
          ...problem.retryAfter ? { retry_after_seconds: problem.retryAfter } : {}
        },
        problem.status,
        problem.retryAfter ? { "retry-after": String(problem.retryAfter) } : {}
      );
    }
  }
};
export {
  Problem,
  decideCohort,
  decideRun,
  worker_default as default,
  embeddedData,
  parseChange,
  parseList,
  parseRepository,
  parseRun,
  verify
};
//# sourceMappingURL=worker.js.map
