var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var INTENT = "CODE_PATCH_VERIFY_GENERAL";
var UA = "zkasuran-telegraph-s2-patchproof/1.0 (public CI verification)";
var CONCLUSIONS = /* @__PURE__ */ new Set(["success", "failure", "cancelled", "skipped", "neutral", "timed_out", "pending"]);
var SHA = /^[0-9a-f]{40}$/i;
var SEGMENT = /^[A-Za-z0-9_.-]+$/;
var ApiError = class extends Error {
  static {
    __name(this, "ApiError");
  }
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var invalid = /* @__PURE__ */ __name(() => {
  throw new ApiError(400, "invalid_patch", "Use a public GitHub commit/PR/Actions run URL, owner/repo@ref, CircleCI build URL, or GitLab pipeline URL.");
}, "invalid");
var enc = encodeURIComponent;
function parsePatch(patch) {
  if (typeof patch !== "string" || !patch.trim() || patch.length > 2048) invalid();
  const text = patch.trim();
  let m = text.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)@(.+)$/);
  if (m) return { provider: "github", kind: "commit", owner: m[1], repo: m[2], ref: m[3] };
  let url;
  try {
    url = new URL(text);
  } catch {
    invalid();
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) invalid();
  const parts = url.pathname.split("/").filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      invalid();
    }
  });
  if (url.hostname === "github.com" && parts.length >= 2) {
    const [owner, repo] = parts;
    if (!SEGMENT.test(owner) || !SEGMENT.test(repo) || owner === "." || repo === "..") invalid();
    if (parts[2] === "commit" && parts.length === 4) return { provider: "github", kind: "commit", owner, repo, ref: parts[3] };
    if (parts[2] === "pull" && /^\d+$/.test(parts[3]) && (parts.length === 4 || parts.length === 5 && parts[4] === "checks"))
      return { provider: "github", kind: "pr", owner, repo, id: parts[3] };
    if (parts[2] === "actions" && parts[3] === "runs" && /^\d+$/.test(parts[4])) {
      if (parts.length === 5) return { provider: "github", kind: "run", owner, repo, id: parts[4] };
      if (parts.length === 7 && parts[5] === "attempts" && /^\d+$/.test(parts[6]))
        return { provider: "github", kind: "run", owner, repo, id: parts[4], attempt: parts[6] };
    }
    if (parts.length === 2) return { provider: "github", kind: "commit", owner, repo, ref: "HEAD" };
  }
  if (url.hostname === "circleci.com" && parts.length === 4 && parts[0] === "gh" && /^\d+$/.test(parts[3]) && SEGMENT.test(parts[1]) && SEGMENT.test(parts[2]))
    return { provider: "circleci", kind: "build", owner: parts[1], repo: parts[2], id: parts[3] };
  if (url.hostname === "gitlab.com") {
    const marker = parts.indexOf("-");
    if (marker >= 2 && marker === parts.length - 3 && parts[marker + 1] === "pipelines" && /^\d+$/.test(parts[marker + 2]) && parts.slice(0, marker).every((p) => SEGMENT.test(p)))
      return { provider: "gitlab", kind: "pipeline", project: parts.slice(0, marker).join("/"), id: parts[marker + 2] };
  }
  invalid();
}
__name(parsePatch, "parsePatch");
function normalize(status, conclusion) {
  const value = conclusion ?? status;
  if (["failure", "failed", "error", "infrastructure_fail"].includes(value)) return "failure";
  if (["canceled", "cancelled"].includes(value)) return "cancelled";
  if (["timedout", "timed_out"].includes(value)) return "timed_out";
  if (["queued", "running", "in_progress", "waiting", "requested", "pending", "scheduled", "created", "blocked", "not_run", "on_hold", "manual", "action_required", "stale"].includes(value)) return "pending";
  if (["success", "passed"].includes(value)) return "success";
  if (["skipped", "not_running"].includes(value)) return "skipped";
  if (value === "neutral") return "neutral";
  throw new ApiError(502, "unknown_upstream_status", `Unrecognized upstream CI status: ${String(value)}`);
}
__name(normalize, "normalize");
function aggregate(checks) {
  if (!checks.length) throw new ApiError(422, "no_ci_evidence", "No public CI checks/statuses were found for this exact commit; a pass cannot be established.");
  const states = checks.map((c) => c.conclusion);
  for (const c of ["failure", "timed_out", "pending", "cancelled", "skipped", "neutral"])
    if (states.includes(c)) return c;
  return "success";
}
__name(aggregate, "aggregate");
async function upstream(url, state) {
  const host = new URL(url).hostname;
  if (!["api.github.com", "circleci.com", "gitlab.com"].includes(host)) throw new ApiError(500, "invalid_upstream", "Invalid source host.");
  if (state.sources.length) await new Promise((resolve) => setTimeout(resolve, 80));
  const response = await fetch(url, {
    headers: { "User-Agent": UA, "Accept": "application/json", ...host === "api.github.com" ? { "X-GitHub-Api-Version": "2022-11-28" } : {} },
    signal: state.signal,
    redirect: "manual"
  });
  if (!response.ok) {
    const rate = response.status === 429 || response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0";
    throw new ApiError(
      rate ? 429 : response.status === 404 ? 404 : 502,
      rate ? "upstream_rate_limit" : response.status === 404 ? "patch_not_found" : "upstream_error",
      `${host} returned HTTP ${response.status}; no CI result is asserted.`
    );
  }
  if (Number(response.headers.get("content-length")) > 2e6) throw new ApiError(502, "source_too_large", "CI evidence exceeds the source size limit.");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2e6) {
      await reader.cancel();
      throw new ApiError(502, "source_too_large", "CI evidence exceeds the source size limit.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(502, "invalid_source", "The CI provider did not return JSON.");
  }
  state.sources.push({ url, fetched_at: (/* @__PURE__ */ new Date()).toISOString(), sha256: [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((x) => x.toString(16).padStart(2, "0")).join("") });
  return data;
}
__name(upstream, "upstream");
function requireSha(value) {
  if (!SHA.test(value ?? "")) throw new ApiError(502, "missing_commit", "CI source did not identify an exact commit SHA.");
  return value.toLowerCase();
}
__name(requireSha, "requireSha");
async function verify(target, state) {
  const { provider, kind } = target;
  if (provider === "circleci") {
    const { owner, repo, id } = target;
    const url = `https://circleci.com/api/v1.1/project/github/${enc(owner)}/${enc(repo)}/${id}`;
    const data = await upstream(url, state);
    if (String(data.build_num) !== id) throw new ApiError(502, "identity_mismatch", "CircleCI returned a different build.");
    const conclusion = normalize(data.status);
    return {
      conclusion,
      commit: requireSha(data.vcs_revision),
      pipeline: data.build_url,
      checks: [{ name: data.workflows?.job_name ?? `CircleCI build ${id}`, conclusion, url: data.build_url, completed_at: data.stop_time ?? null }],
      scope: "single_build"
    };
  }
  if (provider === "gitlab") {
    const data = await upstream(`https://gitlab.com/api/v4/projects/${enc(target.project)}/pipelines/${target.id}`, state);
    if (String(data.id) !== target.id) throw new ApiError(502, "identity_mismatch", "GitLab returned a different pipeline.");
    const conclusion = normalize(data.status);
    return {
      conclusion,
      commit: requireSha(data.sha),
      pipeline: data.web_url,
      checks: [{ name: data.name ?? `GitLab pipeline ${target.id}`, conclusion, url: data.web_url, completed_at: data.finished_at ?? null }],
      scope: "single_pipeline"
    };
  }
  const base = `https://api.github.com/repos/${enc(target.owner)}/${enc(target.repo)}`;
  if (kind === "run") {
    const run = await upstream(`${base}/actions/runs/${target.id}${target.attempt ? `/attempts/${target.attempt}` : ""}`, state);
    if (String(run.id) !== target.id || target.attempt && String(run.run_attempt) !== target.attempt) throw new ApiError(502, "identity_mismatch", "GitHub returned a different run or attempt.");
    const conclusion = normalize(run.status === "completed" ? run.conclusion : "pending");
    return {
      conclusion,
      commit: requireSha(run.head_sha),
      pipeline: run.html_url,
      checks: [{ name: run.name, conclusion, url: run.html_url, run_attempt: run.run_attempt }],
      scope: "single_workflow_run"
    };
  }
  let commit;
  if (kind === "pr") {
    const pr = await upstream(`${base}/pulls/${target.id}`, state);
    commit = requireSha(pr.head?.sha);
  } else if (SHA.test(target.ref)) commit = target.ref.toLowerCase();
  else {
    const data = await upstream(`${base}/commits/${enc(target.ref)}`, state);
    commit = requireSha(data.sha);
  }
  const checks = [];
  for (let page = 1; page <= 3; page++) {
    const data = await upstream(`${base}/commits/${commit}/check-runs?filter=latest&per_page=100&page=${page}`, state);
    if (!Array.isArray(data.check_runs) || !Number.isInteger(data.total_count)) throw new ApiError(502, "invalid_source", "Invalid GitHub check-run list.");
    for (const check of data.check_runs) {
      if (requireSha(check.head_sha) !== commit) throw new ApiError(502, "identity_mismatch", "A check run refers to a different commit.");
      checks.push({ name: check.name, conclusion: normalize(check.status === "completed" ? check.conclusion : "pending"), url: check.html_url, completed_at: check.completed_at });
    }
    if (page * 100 >= data.total_count) break;
    if (page === 3) throw new ApiError(422, "too_many_checks", "More than 300 check runs; refusing a partial aggregate.");
  }
  const statuses = await upstream(`${base}/commits/${commit}/status?per_page=100`, state);
  if (requireSha(statuses.sha) !== commit || !Array.isArray(statuses.statuses)) throw new ApiError(502, "identity_mismatch", "Commit status response does not match the patch.");
  if (statuses.total_count > 100) throw new ApiError(422, "too_many_statuses", "More than 100 status contexts; refusing a partial aggregate.");
  for (const status of statuses.statuses)
    checks.push({ name: status.context, conclusion: normalize(status.state), url: status.target_url, completed_at: status.updated_at });
  return { conclusion: aggregate(checks), commit, pipeline: `https://github.com/${target.owner}/${target.repo}/commit/${commit}/checks`, checks, scope: "all_observed_commit_checks_and_statuses" };
}
__name(verify, "verify");
function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff", ...headers } });
}
__name(json, "json");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: "Use GET.", code: "method_not_allowed" }, 405);
    if (url.pathname === "/" || url.pathname === "/health" || url.pathname === "/verify" && !url.search)
      return json({ ok: true, name: "telegraph-s2-patchproof", intent: INTENT, summary: "Supply patch to verify a public CI run or exact commit.", source: "https://docs.github.com/en/rest/actions/workflow-runs", as_of: (/* @__PURE__ */ new Date()).toISOString() });
    if (url.pathname !== "/verify") return json({ error: "Endpoint not found.", code: "not_found" }, 404);
    let timer;
    try {
      if (url.searchParams.getAll("patch").length !== 1) invalid();
      const patch = url.searchParams.get("patch");
      const target = parsePatch(patch);
      const cache = globalThis.caches?.default;
      const cacheKey = new Request(`${url.origin}/verify?patch=${enc(JSON.stringify(target))}`);
      const hit = cache && await cache.match(cacheKey);
      if (hit) return hit;
      const controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 8500);
      const state = { sources: [], signal: controller.signal };
      const result = await verify(target, state);
      if (!CONCLUSIONS.has(result.conclusion)) throw new ApiError(502, "invalid_conclusion", "Invalid CI result.");
      const passed = result.conclusion === "success";
      const response = json({
        conclusion: result.conclusion,
        passed,
        commit: result.commit,
        pipeline: result.pipeline,
        summary: `Observed ${result.scope.replaceAll("_", " ")} for commit ${result.commit}: ${result.conclusion}; ${passed ? "the observed CI checks passed" : "the observed CI checks have not all passed"}.`,
        source: state.sources[0].url,
        as_of: state.sources.at(-1).fetched_at,
        evidence: { provider: target.provider, scope: result.scope, checks: result.checks, sources: state.sources }
      }, 200, { "Cache-Control": "public, max-age=30", "X-Patchproof-Version": "1" });
      if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(cacheKey, response.clone()));
      return response;
    } catch (error) {
      console.error("patchproof source error", error.name, error.message);
      if (error instanceof ApiError) return json({ error: error.message, code: error.code }, error.status, { "Cache-Control": "no-store", ...error.status === 429 ? { "Retry-After": "60" } : {} });
      return json({ error: "CI source timed out or could not be read; no result is asserted.", code: "source_unavailable" }, 503, { "Cache-Control": "no-store" });
    } finally {
      clearTimeout(timer);
    }
  }
};
export {
  ApiError,
  aggregate,
  worker_default as default,
  normalize,
  parsePatch
};
//# sourceMappingURL=worker.js.map
