var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var SERVICE = "telegraph-s2-code-evidence";
var VERSION = "1.0.0";
var API = "https://api.github.com";
var GHSA_LICENSE = "https://creativecommons.org/licenses/by/4.0/";
var MAX_BYTES = 1024 * 1024;
var INPUT_BYTES = 512;
var TIMEOUT_MS = 8e3;
var TTL_MS = 1e4;
var CACHE = /* @__PURE__ */ new Map();
var INFLIGHT = /* @__PURE__ */ new Map();
var RECENT = [];
var ROUTES = {
  "/patch": { intent: "CODE_PATCH_VERIFY_GENERAL", param: "patch", run: patchResult },
  "/security": { intent: "SECURITY_REVIEW_GENERAL", param: "target", run: packageReview }
};
var ENCODER = new TextEncoder();
var Unavailable = class extends Error {
  static {
    __name(this, "Unavailable");
  }
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
function reject(code, message) {
  throw new Unavailable(code, message);
}
__name(reject, "reject");
function response(body, httpStatus = 200) {
  return new Response(JSON.stringify(body), {
    status: httpStatus,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, OPTIONS",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer"
    }
  });
}
__name(response, "response");
async function sha256(text) {
  const hash = await crypto.subtle.digest("SHA-256", ENCODER.encode(text));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
async function readJSON(url, allowedHost) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== allowedHost || parsed.username || parsed.password) {
    reject("unsafe_source", "The source URL is not permitted.");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "user-agent": "telegraph-s2-code-evidence/1.0 (+https://telegraph-s2-code-evidence.margyn.workers.dev/)",
        accept: "application/json",
        ...allowedHost === "api.github.com" ? { "X-GitHub-Api-Version": "2022-11-28" } : {}
      }
    });
    if (!r.ok) {
      reject(
        r.status === 429 || r.status === 403 ? "source_limited" : "source_unavailable",
        `The public source returned HTTP ${r.status}; no result is asserted.`
      );
    }
    if (!r.headers.get("content-type")?.includes("json")) {
      reject("source_format", "The public source did not return JSON.");
    }
    if (Number(r.headers.get("content-length") || 0) > MAX_BYTES) {
      reject("source_too_large", "The public source exceeded the response byte limit.");
    }
    const reader = r.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > MAX_BYTES) {
        await reader.cancel();
        reject("source_too_large", "The public source exceeded the response byte limit.");
      }
      chunks.push(part.value);
    }
    const all = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      all.set(chunk, offset);
      offset += chunk.length;
    }
    let data;
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(all);
    try {
      data = JSON.parse(raw);
    } catch {
      reject("source_format", "The public source returned malformed JSON.");
    }
    return {
      data,
      evidence: {
        url,
        fetched_at: (/* @__PURE__ */ new Date()).toISOString(),
        body_sha256: await sha256(raw),
        etag: r.headers.get("etag"),
        last_modified: r.headers.get("last-modified"),
        rate_remaining: r.headers.get("x-ratelimit-remaining")
      },
      hasNext: /rel="next"/.test(r.headers.get("link") || "")
    };
  } catch (error) {
    if (error instanceof Unavailable) throw error;
    reject("source_transport", "The public source timed out or could not be read; no result is asserted.");
  } finally {
    clearTimeout(timer);
  }
}
__name(readJSON, "readJSON");
function parseRun(input) {
  let u;
  try {
    u = new URL(input);
  } catch {
    reject("invalid_input", "Pass an exact public GitHub Actions run URL.");
  }
  if (u.protocol !== "https:" || u.hostname !== "github.com" || u.port || u.username || u.password || u.search || u.hash) {
    reject("invalid_input", "Pass a plain HTTPS github.com Actions run URL without a query or fragment.");
  }
  const match = /^\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100})\/actions\/runs\/([1-9][0-9]{0,14})(?:\/attempts\/([1-9][0-9]{0,5}))?\/?$/.exec(u.pathname);
  if (!match || match[2] === "." || match[2] === "..") reject("invalid_input", "Pass an exact public GitHub Actions run URL.");
  return { owner: match[1], repo: match[2], run: match[3], attempt: match[4] || null };
}
__name(parseRun, "parseRun");
async function patchResult(input) {
  const selected = parseRun(input);
  const root = `${API}/repos/${selected.owner}/${selected.repo}/actions/runs/${selected.run}`;
  const url = root + (selected.attempt ? `/attempts/${selected.attempt}` : "");
  const { data: run, evidence } = await readJSON(url, "api.github.com");
  if (String(run.id) !== selected.run || !/^[0-9a-f]{40}$/i.test(run.head_sha || "") || !Number.isSafeInteger(run.run_attempt) || run.run_attempt < 1 || run.repository?.full_name?.toLowerCase() !== `${selected.owner}/${selected.repo}`.toLowerCase() || selected.attempt && run.run_attempt !== Number(selected.attempt)) {
    reject("source_identity", "The CI record did not match the requested repository, run or attempt.");
  }
  const allowed = ["success", "failure", "cancelled", "skipped", "neutral", "timed_out"];
  if (run.status !== "completed" || !allowed.includes(run.conclusion)) {
    return {
      status: "unavailable",
      error: { code: "inconclusive_ci", message: "The selected run has no supported completed conclusion." },
      intent: "CODE_PATCH_VERIFY_GENERAL",
      conclusion: "pending",
      passed: null,
      commit: run.head_sha,
      pipeline: run.html_url,
      summary: "The selected GitHub Actions run has no supported completed conclusion, so whether its checks passed is unknown.",
      confidence: 0,
      source: url,
      as_of: evidence.fetched_at,
      evidence: [evidence]
    };
  }
  const passed = run.conclusion === "success";
  return {
    status: "ok",
    intent: "CODE_PATCH_VERIFY_GENERAL",
    conclusion: run.conclusion,
    passed,
    commit: run.head_sha,
    pipeline: `https://github.com/${selected.owner}/${selected.repo}/actions/runs/${selected.run}/attempts/${run.run_attempt}`,
    summary: `GitHub Actions reports ${run.conclusion} for run ${selected.run} attempt ${run.run_attempt} at commit ${run.head_sha}; this is the selected CI result, not proof of the targeted fix or all repository checks.`,
    confidence: 1,
    source: url,
    as_of: evidence.fetched_at,
    evidence: [evidence],
    scope: {
      workflow: run.name,
      run_id: run.id,
      run_attempt: run.run_attempt,
      provider_status: run.status,
      provider_conclusion: run.conclusion,
      execution: "Reported by GitHub Actions. This miner did not run code or tests."
    }
  };
}
__name(patchResult, "patchResult");
function parsePackage(input) {
  const match = /^(npm|pip):(.+)@([^@\s]+)$/.exec(input);
  if (!match || !/^[0-9][0-9A-Za-z.+_-]{0,79}$/.test(match[3])) {
    reject("invalid_input", "Pass one exact dependency as npm:name@version or pip:name@version.");
  }
  const [, ecosystem, name, version] = match;
  const valid = ecosystem === "npm" ? /^(?:@[a-z0-9][a-z0-9._-]{0,99}\/)?[a-z0-9][a-z0-9._-]{0,99}$/.test(name) : /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name);
  if (!valid) reject("invalid_input", "The dependency name is outside the supported package syntax.");
  return { ecosystem, name, version };
}
__name(parsePackage, "parsePackage");
function normalizePip(name) {
  return name.toLowerCase().replace(/[-_.]+/g, "-");
}
__name(normalizePip, "normalizePip");
async function packageReview(input) {
  const pkg = parsePackage(input);
  const registryURL = pkg.ecosystem === "npm" ? `https://registry.npmjs.org/${encodeURIComponent(pkg.name)}/${encodeURIComponent(pkg.version)}` : `https://pypi.org/pypi/${encodeURIComponent(pkg.name)}/${encodeURIComponent(pkg.version)}/json`;
  const registry = await readJSON(registryURL, pkg.ecosystem === "npm" ? "registry.npmjs.org" : "pypi.org");
  const info = pkg.ecosystem === "npm" ? registry.data : registry.data.info;
  const nameOK = pkg.ecosystem === "npm" ? info?.name === pkg.name : normalizePip(info?.name || "") === normalizePip(pkg.name);
  if (!nameOK || info?.version !== pkg.version) reject("source_identity", "The registry record did not match the exact requested dependency.");
  const query = new URLSearchParams({
    ecosystem: pkg.ecosystem,
    affects: `${pkg.name}@${pkg.version}`,
    type: "reviewed",
    is_withdrawn: "false",
    per_page: "100"
  });
  const url = `${API}/advisories?${query}`;
  const records = await readJSON(url, "api.github.com");
  if (!Array.isArray(records.data) || records.data.length > 100) reject("source_format", "The advisory source returned an invalid list.");
  if (records.hasNext) reject("incomplete_source", "The advisory result needs another page; a partial count is not returned.");
  const unique = /* @__PURE__ */ new Map();
  for (const advisory of records.data) {
    if (!/^GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}$/.test(advisory.ghsa_id || "") || advisory.type !== "reviewed" || advisory.withdrawn_at !== null || !["unknown", "low", "medium", "high", "critical"].includes(advisory.severity) || !Array.isArray(advisory.vulnerabilities) || !advisory.vulnerabilities.some((v) => v.package?.ecosystem === pkg.ecosystem && (pkg.ecosystem === "pip" ? normalizePip(v.package.name || "") === normalizePip(pkg.name) : v.package.name === pkg.name))) {
      reject("source_filter", "The advisory source did not honor the requested package or review filters.");
    }
    unique.set(advisory.ghsa_id, advisory);
  }
  const weights = { critical: 4, high: 3, medium: 2, low: 1, unknown: 0 };
  const advisories = Array.from(unique.values()).sort((a, b) => weights[b.severity] - weights[a.severity] || a.ghsa_id.localeCompare(b.ghsa_id));
  const issues = advisories.map((a) => ({
    id: a.ghsa_id,
    cve: a.cve_id,
    severity: a.severity,
    title: a.summary,
    url: `https://github.com/advisories/${a.ghsa_id}`,
    cwes: (a.cwes || []).map((c) => c.cwe_id),
    cvss: a.cvss_severities?.cvss_v4?.vector_string ? a.cvss_severities.cvss_v4 : a.cvss_severities?.cvss_v3?.vector_string ? a.cvss_severities.cvss_v3 : a.cvss,
    affected: a.vulnerabilities.filter((v) => v.package?.ecosystem === pkg.ecosystem && (pkg.ecosystem === "pip" ? normalizePip(v.package.name || "") === normalizePip(pkg.name) : v.package.name === pkg.name)).map((v) => ({
      range: v.vulnerable_version_range,
      first_patched_version: v.first_patched_version
    })),
    details: a.description,
    updated_at: a.updated_at
  }));
  const count = issues.length;
  return {
    status: "ok",
    intent: "SECURITY_REVIEW_GENERAL",
    // Zero reviewed records does not prove the dependency secure.
    verdict: count ? "Insecure" : "Needs changes",
    vulnerability_count: count,
    issues,
    summary: `${input} has ${count} non-withdrawn GitHub-reviewed advisories in the exact-version query; this count excludes unreviewed reports, malware, transitive dependencies and application-specific exploitability.`,
    confidence: 1,
    source: url,
    as_of: records.evidence.fetched_at,
    evidence: [registry.evidence, records.evidence],
    attribution: "GitHub Advisory Database, CC BY 4.0. Records are selected, sorted and reformatted; no endorsement or warranty is implied.",
    license: { name: "CC BY 4.0", url: GHSA_LICENSE, source: "https://github.com/advisories" },
    scope: {
      package: pkg,
      registry_version_exists: true,
      complete: true,
      count_definition: "Distinct non-withdrawn GitHub-reviewed GHSA records returned for this exact dependency version.",
      zero_count: "No matching reviewed records is not a security certification."
    }
  };
}
__name(packageReview, "packageReview");
function failure(route, code, message) {
  const fields = route.intent === "CODE_PATCH_VERIFY_GENERAL" ? { conclusion: "pending", passed: null, commit: null, pipeline: null } : { verdict: "Needs changes", vulnerability_count: null, issues: [] };
  return {
    ...fields,
    status: "unavailable",
    intent: route.intent,
    error: { code, message },
    summary: message,
    confidence: 0,
    source: null,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(failure, "failure");
async function cached(key, run) {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.body;
  if (INFLIGHT.has(key)) return INFLIGHT.get(key);
  if (INFLIGHT.size >= 4) reject("capacity", "The miner is at its request capacity; no result is asserted.");
  const pending = run();
  INFLIGHT.set(key, pending);
  try {
    const body = await pending;
    if (body.status === "ok") {
      if (CACHE.size >= 32) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(key, { at: Date.now(), body });
    }
    return body;
  } finally {
    INFLIGHT.delete(key);
  }
}
__name(cached, "cached");
var worker_default = {
  async fetch(request) {
    const start = Date.now();
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method === "OPTIONS") return response({ status: "ok" });
    if (path === "/health") return response({
      status: "ok",
      service: SERVICE,
      version: VERSION,
      intents: Object.values(ROUTES).map((r) => r.intent),
      model: null,
      api_keys_required: false
    });
    if (path === "/__last") return response({ recent: RECENT });
    if (path === "/") return response({
      status: "ok",
      service: SERVICE,
      version: VERSION,
      endpoints: {
        "/patch": "patch=https://github.com/OWNER/REPO/actions/runs/ID[/attempts/N]",
        "/security": "target=pip:name@version or npm:name@version"
      }
    });
    const route = Object.hasOwn(ROUTES, path) ? ROUTES[path] : null;
    if (!route) return response({ status: "unavailable", error: { code: "not_found", message: "Unknown route." } }, 404);
    let body;
    let inputHash = null;
    try {
      if (request.method !== "GET") reject("invalid_method", "This declared route accepts GET only.");
      if (request.url.length > 4096) reject("input_too_large", "The request URL exceeds the byte budget.");
      const input = url.searchParams.get(route.param)?.trim() || "";
      if (!input) reject("missing_input", `Pass the required ${route.param} query parameter.`);
      if (url.searchParams.getAll(route.param).length !== 1 || Array.from(url.searchParams.keys()).some((k) => k !== route.param)) {
        reject("invalid_input", "Pass one declared query parameter without duplicate or extra fields.");
      }
      if (ENCODER.encode(input).length > INPUT_BYTES) reject("input_too_large", "The input exceeds 512 UTF-8 bytes.");
      inputHash = await sha256(`${path}
${input}`);
      body = await cached(inputHash, () => route.run(input));
    } catch (error) {
      body = failure(
        route,
        error instanceof Unavailable ? error.code : "internal_error",
        error instanceof Unavailable ? error.message : "The request could not be checked; no result is asserted."
      );
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      route: path,
      input_sha256: inputHash,
      status: body.status,
      latency_ms: Date.now() - start
    });
    if (RECENT.length > 25) RECENT.shift();
    return response(body);
  }
};
export {
  worker_default as default,
  packageReview,
  parsePackage,
  parseRun,
  patchResult
};
//# sourceMappingURL=worker.js.map
