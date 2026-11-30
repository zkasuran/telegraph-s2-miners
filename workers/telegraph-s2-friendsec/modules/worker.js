var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var VERSION = "1.0.2";
var ORIGIN = "FriendsOfPHP/security-advisories";
var UA = "Telegraph-S2-zkasuran-FriendSec/1.0 (+https://github.com/zkasuran; public dependency review)";
var TTL = 300;
var MAX_BYTES = 2 * 1024 * 1024;
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var ReviewError = class extends Error {
  static {
    __name(this, "ReviewError");
  }
  constructor(code, message, status = 503) {
    super(message);
    this.code = code;
    this.status = status;
  }
};
function fail(code, message, status) {
  throw new ReviewError(code, message, status);
}
__name(fail, "fail");
function parseTarget(target) {
  if (typeof target !== "string" || new TextEncoder().encode(target).length > 512)
    fail("invalid_target", "target must be a string of at most 512 UTF-8 bytes.", 422);
  const text = target.trim();
  const match = /^(?:(?:composer|packagist):|pkg:composer\/)?([a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*)@v?((?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){2,3})$/.exec(text);
  if (!match) fail("unsupported_target", "Use one exact Composer release: composer:vendor/package@1.2.3 or pkg:composer/vendor/package@1.2.3; source, sites, ranges, prereleases and prose are unsupported.", 422);
  return { package: match[1], version: match[2] };
}
__name(parseTarget, "parseTarget");
function bound(text) {
  const match = /^v?((?:0|[1-9]\d{0,8})(?:\.(?:0|[1-9]\d{0,8})){0,3})(?:-(rc\d+))?$/i.exec(text);
  if (!match) fail("unsupported_constraint", `Cannot safely interpret the source's constraint bound: ${text}`);
  const parts = match[1].split(".").map(Number);
  while (parts.length < 4) parts.push(0);
  return { parts, prerelease: !!match[2] };
}
__name(bound, "bound");
function compareStable(version, right) {
  const left = bound(version);
  if (left.prerelease) fail("invalid_version", "Only stable release versions are supported.", 422);
  for (let i = 0; i < 4; i++) {
    if (left.parts[i] !== right.parts[i]) return Math.sign(left.parts[i] - right.parts[i]);
  }
  return right.prerelease ? 1 : 0;
}
__name(compareStable, "compareStable");
function matches(version, range) {
  if (typeof range !== "string" || !range.length || range.length > 16384)
    fail("invalid_source", "Missing or excessive affected version constraint.");
  const alternatives = range.split(/\|\|?/).map((branch) => branch.split(",").map((raw) => {
    const term = /^(>=|<=|!=|==|>|<|=)?\s*(\S+)$/.exec(raw.trim());
    if (!term) fail("unsupported_constraint", "Only numeric comparisons, comma AND and pipe OR constraints are supported.");
    return { op: term[1] || "=", right: bound(term[2]) };
  }));
  return alternatives.some((terms) => terms.every(({ op, right }) => {
    const c = compareStable(version, right);
    return {
      ">=": c >= 0,
      "<=": c <= 0,
      "!=": c !== 0,
      "==": c === 0,
      ">": c > 0,
      "<": c < 0,
      "=": c === 0
    }[op];
  }));
}
__name(matches, "matches");
function selectAdvisories(data, packageName, version) {
  if (!data || !data.advisories || !Object.hasOwn(data.advisories, packageName) || !Array.isArray(data.advisories[packageName]))
    fail("no_coverage", "Packagist has not returned an explicit advisory inventory for this package.", 422);
  const rows = data.advisories[packageName];
  if (rows.length > 1e3) fail("source_limit", "Advisory inventory exceeds the bounded review limit.");
  const chosen = [];
  let covered = 0;
  for (const row of rows) {
    if (!Array.isArray(row?.sources) || row.sources.some((s) => typeof s?.name !== "string" || typeof s?.remoteId !== "string"))
      fail("invalid_source", "Advisory provenance is absent or malformed.");
    const refs = row.sources.filter((s) => s.name === ORIGIN);
    if (!refs.length) continue;
    covered++;
    if (row.packageName !== packageName || !/^PKSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(row.advisoryId) || typeof row.title !== "string" || !row.title.length || typeof row.link !== "string" || !/^https?:\/\//.test(row.link) || typeof row.reportedAt !== "string" || row.cve !== null && !/^CVE-\d{4}-\d{4,}$/.test(row.cve) || refs.some((s) => !s.remoteId.startsWith(packageName + "/") || !s.remoteId.endsWith(".yaml")) || ![null, "low", "medium", "high", "critical"].includes(row.severity))
      fail("invalid_source", "A selected source record has invalid fields.");
    if (!matches(version, row.affectedVersions)) continue;
    chosen.push({
      id: row.cve || row.advisoryId,
      advisory_id: row.advisoryId,
      cve: row.cve,
      title: row.title,
      link: row.link,
      affected_versions: row.affectedVersions,
      severity: row.severity,
      reported_at: row.reportedAt,
      origin: ORIGIN,
      origin_records: refs.map((s) => s.remoteId),
      origin_urls: refs.map((s) => "https://github.com/FriendsOfPHP/security-advisories/blob/master/" + s.remoteId)
    });
  }
  if (!covered) fail("no_friends_coverage", "No FriendsOfPHP advisory records were returned for this package; GitHub-only records are excluded.", 422);
  const groups = /* @__PURE__ */ new Map();
  for (const issue of chosen) {
    const previous = groups.get(issue.id);
    if (previous) previous.records.push(issue);
    else groups.set(issue.id, { id: issue.id, severity: issue.severity, records: [issue] });
    const group = groups.get(issue.id);
    const order2 = { critical: 4, high: 3, medium: 2, low: 1 };
    if ((order2[issue.severity] || 0) > (order2[group.severity] || 0)) group.severity = issue.severity;
  }
  const order = { critical: 4, high: 3, medium: 2, low: 1 };
  const issues = [...groups.values()].sort((a, b) => (order[b.severity] || 0) - (order[a.severity] || 0) || a.id.localeCompare(b.id));
  return { issues, covered, excluded: rows.length - covered };
}
__name(selectAdvisories, "selectAdvisories");
async function hash(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((n) => n.toString(16).padStart(2, "0")).join("");
}
__name(hash, "hash");
async function download(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5e3);
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      redirect: "manual",
      signal: controller.signal,
      cf: { cacheTtl: TTL, cacheEverything: true }
    });
    if (response.status >= 300 && response.status < 400) fail("upstream_redirect", "Source redirected; review is refused rather than following an unverified location.");
    if (response.status === 404) fail("not_found", "The registry did not find the named public package.", 422);
    if (!response.ok) fail("upstream_unavailable", `Public source returned HTTP ${response.status}.`);
    if (!response.headers.get("content-type")?.includes("json")) fail("invalid_source", "Source did not return JSON.");
    if (Number(response.headers.get("content-length")) > MAX_BYTES) fail("source_limit", "Source response exceeds 2 MiB.");
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        fail("source_limit", "Source response exceeds 2 MiB.");
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const data = JSON.parse(text);
    const fetchedAt = (/* @__PURE__ */ new Date()).toISOString();
    return { data, provenance: {
      url,
      fetched_at: fetchedAt,
      sha256: await hash(bytes),
      bytes: size,
      upstream_date: response.headers.get("date"),
      upstream_age_seconds: response.headers.get("age")
    } };
  } catch (error) {
    if (error instanceof ReviewError) throw error;
    fail("upstream_unavailable", error.name === "AbortError" ? "Source fetch exceeded five seconds." : `Source transport or JSON decoding failed (${error.name}: ${String(error.message).slice(0, 200)}).`);
  } finally {
    clearTimeout(timer);
  }
}
__name(download, "download");
async function source(url, ctx) {
  const existing = memory.get(url);
  if (existing && Date.now() - existing.time < TTL * 1e3) return existing.value;
  if (pending.has(url)) return pending.get(url);
  const operation = (async () => {
    const key = new Request(url);
    let value;
    try {
      const cached = await globalThis.caches?.default?.match(key);
      if (cached) {
        const parsed = await cached.json();
        if (Date.now() - Date.parse(parsed.provenance.fetched_at) < TTL * 1e3) value = parsed;
      }
    } catch {
    }
    if (!value) {
      value = await download(url);
      if (globalThis.caches?.default && ctx?.waitUntil) {
        ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify(value), {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${TTL}` }
        })).catch(() => {
        }));
      }
    }
    if (memory.size >= 24) memory.delete(memory.keys().next().value);
    memory.set(url, { time: Date.parse(value.provenance.fetched_at), value });
    return value;
  })();
  pending.set(url, operation);
  try {
    return await operation;
  } finally {
    pending.delete(url);
  }
}
__name(source, "source");
async function review(target, ctx) {
  const input = parseTarget(target);
  const registryUrl = `https://repo.packagist.org/p2/${input.package}.json`;
  const advisoryUrl = "https://packagist.org/api/security-advisories/?" + new URLSearchParams({ "packages[]": input.package });
  const registry = await source(registryUrl, ctx);
  const releases = registry.data?.packages?.[input.package];
  if (!Array.isArray(releases)) fail("invalid_source", "Registry release inventory is absent.");
  const release = releases.find((row) => typeof row.version === "string" && row.version.replace(/^v/, "") === input.version);
  if (!release) fail("unknown_version", "The requested exact stable release is not published in Packagist's release inventory.", 422);
  const advisory = await source(advisoryUrl, ctx);
  const result = selectAdvisories(advisory.data, input.package, input.version);
  const count = result.issues.length;
  return {
    status: "ok",
    verdict: "Needs changes",
    vulnerability_count: count,
    issues: result.issues.map((issue) => issue.id),
    findings: result.issues,
    summary: `${input.package}@${input.version} matches ${count} distinct known FriendsOfPHP advisory identities; this dependency-only check does not establish application security.`,
    source: [registryUrl, advisoryUrl],
    as_of: advisory.provenance.fetched_at,
    checked_at: (/* @__PURE__ */ new Date()).toISOString(),
    input,
    published_version: release.version,
    provenance: [registry.provenance, advisory.provenance],
    coverage: {
      origin: ORIGIN,
      origin_advisory_records: result.covered,
      excluded_other_origin_records: result.excluded,
      scope: "One published stable Composer release; no transitive, runtime, source code, malware or abandoned-package assessment.",
      zero_means: "No matching records in the returned FriendsOfPHP inventory, not a safety verdict.",
      verdict_policy: "Needs changes means known advisories need review, or the requested general security verdict remains unestablished.",
      severity_policy: "Only source-supplied severity is ordered; unknown severity is not inferred."
    },
    miner: { name: "FriendSec", version: VERSION }
  };
}
__name(review, "review");
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ status: "error", error: { code: "method_not_allowed", message: "Use GET." } }, 405);
    if (url.pathname === "/health" || url.pathname === "/") return json({ status: "ok", miner: "FriendSec", version: VERSION, source: ORIGIN, kv: false });
    if (url.pathname !== "/review") return json({ status: "error", error: { code: "not_found", message: "Unknown path." } }, 404);
    const values = url.searchParams.getAll("target");
    const literal = values.length === 1 && ["{target}", "${target}", "<target>"].includes(values[0]);
    if (!values.length || literal) return json({
      status: "probe",
      miner: "FriendSec",
      version: VERSION,
      description: "Independent FriendsOfPHP advisory inventory for one exact stable Composer dependency.",
      example: "/review?target=composer:symfony/http-foundation@5.4.0",
      scored: false,
      source: ORIGIN
    });
    try {
      if (values.length !== 1) fail("invalid_target", "Exactly one target parameter is required.", 422);
      return json(await review(values[0], ctx));
    } catch (error) {
      const status = error instanceof ReviewError ? error.status : 503;
      return json({
        status: "error",
        error: { code: error.code || "review_unavailable", message: error instanceof ReviewError ? error.message : "Review could not be completed." },
        source: ORIGIN,
        checked_at: (/* @__PURE__ */ new Date()).toISOString()
      }, status);
    }
  }
};
export {
  ReviewError,
  worker_default as default,
  matches,
  parseTarget,
  review,
  selectAdvisories
};
//# sourceMappingURL=worker.js.map
