// Copyright (c) 2026 zkasuran.
// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Owner-authorized maintenance of the deployed SecWire worker.
// Data notices travel in each response. See the audit's SOURCES.card.json.
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var CIRCL = "https://cve.circl.lu/api/cve/";
var CREDIT_NVD = "This product uses the NVD API but is not endorsed or certified by the NVD.";
var CREDIT_CVSS = "CVSS is owned by FIRST.Org, Inc. and used by permission. Score and scoring vector are provided together. https://www.first.org/cvss/v3.1/specification-document";
var CREDIT_CIRCL = "CVE data from CIRCL (cve.circl.lu) and the CVE Program. Copyright (c) 1999-2026 The MITRE Corporation. CVE Usage: MITRE hereby grants you a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute Common Vulnerabilities and Exposures (CVE). Any copy you make for such purposes is authorized provided that you reproduce MITRE's copyright designation and this license in any such copy. Terms: https://www.cve.org/Legal/TermsOfUse";
var UA = "telegraph-secwire-miner/1.0 (+https://github.com/zkasuran/telegraph-secwire-miner; zkasuran@gmail.com)";
var NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=";
// Public NVD reconstruction; not a second vulnerability assessor. Never embed
// records or use another miner's data. A fallback is explicitly a bounded-age
// snapshot, not a successful live NVD API observation.
var NVD_MIRROR = "https://raw.githubusercontent.com/fkie-cad/nvd-json-data-feeds/main/";
var MIRROR_MAX_SYNC_AGE_MS = 48 * 60 * 60 * 1000;
var MIRROR_META = null;
var MIRROR_META_INFLIGHT = null;
function validMirrorSync(syncedAt) {
  const age = Date.now() - Date.parse(syncedAt);
  return Number.isFinite(age) && age >= 0 && age < MIRROR_MAX_SYNC_AGE_MS;
}
async function mirrorSync() {
  if (MIRROR_META && Date.now() - MIRROR_META.readAt < 300000 && validMirrorSync(MIRROR_META.syncedAt)) return MIRROR_META.syncedAt;
  if (MIRROR_META_INFLIGHT) return MIRROR_META_INFLIGHT;
  MIRROR_META_INFLIGHT = (async () => {
    const readAt = Date.now();
    const response = await fetch(NVD_MIRROR + "README.md", {
      headers: {accept: "text/plain", "user-agent": UA}, signal: AbortSignal.timeout(1500)
    });
    if (!response.ok) throw new Error("NVD mirror synchronization metadata unavailable");
    const text = await response.text();
    const syncedAt = text.match(/### Last Repository Update\s+```plain\s+([^\s`]+)\s+```/)?.[1];
    if (!validMirrorSync(syncedAt)) throw new Error("NVD mirror synchronization timestamp is missing, future-dated or older than 48 hours");
    MIRROR_META = {readAt, syncedAt};
    return syncedAt;
  })();
  try { return await MIRROR_META_INFLIGHT; } finally { MIRROR_META_INFLIGHT = null; }
}
async function fetchNvdMirror(id) {
  const syncedAt = await mirrorSync();
  const year = id.split("-")[1];
  const upstreamUrl = NVD_MIRROR + "CVE-" + year + "/" + id.slice(0, -2) + "xx/" + id + ".json";
  const record = await fetchJson(upstreamUrl, 1500);
  // A different identifier, empty record or a newer-than-sync record is not an
  // admissible fallback. Normal parse/selection/FIRST verification still runs.
  const modifiedAt = Date.parse(record?.lastModified + "Z");
  if (record?.id !== id || !record.metrics || !Array.isArray(record.descriptions) ||
      !Number.isFinite(modifiedAt) || modifiedAt > Date.parse(syncedAt)) throw new Error("NVD mirror record identity/metadata validation failed");
  return {data: {vulnerabilities: [{cve: record}]}, transport: {
    mode: "snapshot_fallback", provider: "FKIE public NVD reconstruction",
    upstream_url: upstreamUrl, canonical_url: NVD + encodeURIComponent(id),
    mirror_synced_at: syncedAt, record_last_modified: record.lastModified,
    freshness_note: "NVD-published assessment from a mirror synchronized less than 48 hours ago; live NVD API read failed."
  }};
}
var CVE_RE = /\bCVE-[0-9]{4}-[0-9]{4,19}\b/gi;
function extractCve(raw) {
  const ids = [...new Set(String(raw || "").match(CVE_RE)?.map((id) => id.toUpperCase()) || [])];
  if (ids.length !== 1) throw new Error("Supply exactly one complete CVE identifier; no default CVE is used.");
  return ids[0];
}
__name(extractCve, "extractCve");
// Reserve actual start slots across all CVEs, including recovery attempts.
// A burst must wait for keyless capacity, not consume five starts immediately
// and make the next valid identifier fail. 6.5s spacing stays below 5/30s.
var NVD_NEXT_START = 0;
var NVD_SLOTS = Promise.resolve();
var NVD_PENDING = 0;
async function reserveNvdSlot(deadlineAt) {
  if (NVD_PENDING >= 2) throw new Error("NVD keyless queue full; retry later");
  const queuedAt = Date.now();
  NVD_PENDING++;
  const slot = NVD_SLOTS.then(async () => {
    const wait = Math.max(0, NVD_NEXT_START - Date.now());
    // Bound each queue wait as well as the whole canonical-source budget.
    // No unbounded request queue or recovery loop.
    if (Date.now() - queuedAt + wait > 7000) throw new Error("NVD keyless queue wait exceeded; retry later");
    // Do not reserve a source call that has no useful time left in this request.
    if (Date.now() + wait + 1000 > deadlineAt) throw new Error("NVD recovery budget exhausted; retry later");
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    NVD_NEXT_START = Date.now() + 6500;
  });
  NVD_SLOTS = slot.catch(() => {});
  try { await slot; } finally { NVD_PENDING--; }
}
// Allow one slow NVD read to finish instead of aborting it every 6.5 seconds.
// Actual public NVD reads took up to 21.7s while the worker exhausted three
// identical deadlines. Recovery shares a bounded 23s total source budget,
// queue bounds and 6.5s start spacing; the sequential CIRCL read adds at most
// 1.5s. No new source or score is substituted. Endpoint default timeout: 30s.
async function fetchJson(url, timeoutMs = 22000) {
  const canonical = url.startsWith(NVD);
  const deadlineAt = Date.now() + (canonical ? 23000 : timeoutMs);
  const failures = [];
  // Two recovery opportunities for transient NVD failures. Every actual start
  // is paced below 5/30s. Never retry quota refusals or definitive 4xx.
  for (let attempt = 0; ; attempt++) {
    let startedAt;
    let attemptTimeoutMs;
    try {
      if (canonical) await reserveNvdSlot(deadlineAt);
      startedAt = Date.now();
      attemptTimeoutMs = Math.min(timeoutMs, deadlineAt - startedAt);
      const r = await fetch(url, {
        headers: { accept: "application/json", "user-agent": UA },
        signal: AbortSignal.timeout(attemptTimeoutMs)
      });
      if (!r.ok) {
        const error = new Error(`http ${r.status}`);
        error.status = r.status;
        // A server-specified recovery window longer than our bounded backoff
        // should be respected by failing this request, rather than retrying early.
        const retryAfter = r.headers.get("retry-after");
        if (retryAfter) {
          const seconds = Number(retryAfter);
          error.retryAfterMs = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
        }
        throw error;
      }
      return await r.json();
    } catch (error) {
      if (startedAt !== undefined) failures.push({
        attempt: attempt + 1, status: error.status || null, error_type: error.name,
        message: error.message, timeout_ms: attemptTimeoutMs,
        elapsed_ms: Date.now() - startedAt
      });
      error.attempts = failures.length;
      error.timeoutMs = attemptTimeoutMs || null;
      error.attemptHistory = failures;
      error.budgetMs = canonical ? 23000 : timeoutMs;
      const transient = error.status === 408 || [500, 502, 503, 504].includes(error.status) ||
        (!error.status && ["TypeError", "TimeoutError", "AbortError", "SyntaxError"].includes(error.name));
      if (!canonical || attempt >= 2 || !transient ||
          (error.retryAfterMs !== undefined && (!Number.isFinite(error.retryAfterMs) || error.retryAfterMs > 6500))) throw error;
      // NVD keyless calls remain at least 6.5s apart. A deadline already spent
      // 6.5s awaiting the source; another unconditional 6.5s is unnecessary.
      // Retry-After is measured from the failure response, not the request start.
      const spacingMs = Math.max(0, 6500 - (Date.now() - startedAt));
      const waitMs = Math.max(spacingMs, error.retryAfterMs || 0);
      if (Date.now() + waitMs + 1000 > deadlineAt) throw error;
      if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}
__name(fetchJson, "fetchJson");
var CVSS_RANK = { "4.0": 4, "3.1": 3.1, "3.0": 3, "2.0": 2 };
var cvssRank = /* @__PURE__ */ __name((v) => CVSS_RANK[v] ?? (parseFloat(v) || 0), "cvssRank");
function sevFromScore(s) {
  if (s == null) return null;
  if (s >= 9) return "CRITICAL";
  if (s >= 7) return "HIGH";
  if (s >= 4) return "MEDIUM";
  if (s > 0) return "LOW";
  return "NONE";
}
__name(sevFromScore, "sevFromScore");
var scoreStr = /* @__PURE__ */ __name((s) => Number(s).toFixed(1), "scoreStr");
// FIRST v3.0 section 8.1 / v3.1 sections 6, 7.1 and Appendix A.
// This is a verifier of published base scores, never an invented assessment.
// Temporal/environmental metrics are validated but do not alter a base score.
/* Roundup v3.1 adapted from FIRST's published implementation/pseudocode.
 * Copyright (c) 2019, FIRST.ORG, INC. All rights reserved.
 * Redistribution and use in source and binary forms, with or without modification,
 * are permitted provided that the following conditions are met:
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 * 3. Neither the name of the copyright holder nor the names of its contributors
 *    may be used to endorse or promote products derived from this software without
 *    specific prior written permission.
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED
 * AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function cvssRoundup(input, version) {
  if (version === "3.0") return Math.ceil(input * 10) / 10;
  const integer = Math.round(input * 100000);
  return integer % 10000 === 0 ? integer / 100000 : (Math.floor(integer / 10000) + 1) / 10;
}
function cvssBaseScore(vector, version) {
  if (!["3.0", "3.1"].includes(version) || typeof vector !== "string" ||
      !vector.startsWith("CVSS:" + version + "/")) throw new Error("CVSS version/vector mismatch");
  const allowed = {
    AV: "NALP", AC: "LH", PR: "NLH", UI: "NR", S: "UC", C: "NLH", I: "NLH", A: "NLH",
    E: "XUPFH", RL: "XOTWU", RC: "XURC", CR: "XLMH", IR: "XLMH", AR: "XLMH",
    MAV: "XNALP", MAC: "XLH", MPR: "XNLH", MUI: "XNR", MS: "XUC", MC: "XNLH", MI: "XNLH", MA: "XNLH"
  };
  const metrics = Object.create(null);
  for (const item of vector.split("/").slice(1)) {
    const pair = item.split(":");
    const [name, value] = pair;
    if (pair.length !== 2 || !Object.hasOwn(allowed, name) || value.length !== 1 ||
        !allowed[name].includes(value) || Object.hasOwn(metrics, name)) throw new Error("Invalid or duplicate CVSS metric");
    metrics[name] = value;
  }
  for (const name of ["AV", "AC", "PR", "UI", "S", "C", "I", "A"]) {
    if (!Object.hasOwn(metrics, name)) throw new Error("Incomplete CVSS base vector");
  }
  const impactWeight = { N: 0, L: 0.22, H: 0.56 };
  const iss = 1 - (1 - impactWeight[metrics.C]) * (1 - impactWeight[metrics.I]) * (1 - impactWeight[metrics.A]);
  const changed = metrics.S === "C";
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss;
  if (impact <= 0) return 0;
  const av = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }[metrics.AV];
  const ac = { L: 0.77, H: 0.44 }[metrics.AC];
  const pr = (changed ? { N: 0.85, L: 0.68, H: 0.5 } : { N: 0.85, L: 0.62, H: 0.27 })[metrics.PR];
  const ui = { N: 0.85, R: 0.62 }[metrics.UI];
  const exploitability = 8.22 * av * ac * pr * ui;
  return cvssRoundup(Math.min((changed ? 1.08 : 1) * (impact + exploitability), 10), version);
}
function verifiedCvss(c) {
  try { return cvssBaseScore(c.vector, c.version) === c.score; } catch { return false; }
}
function parseNvd(data, id) {
  const matches = (data?.vulnerabilities || []).map((x) => x.cve).filter((v) => v?.id?.toUpperCase() === id);
  if (matches.length !== 1) return null;
  const v = matches[0];
  const rec = { id, state: /reject/i.test(v.vulnStatus || "") ? "REJECTED" : "PUBLISHED", source: "NVD", cvss: [], cwe: [], references: [] };
  const en = (v.descriptions || []).find((x) => x.lang === "en");
  rec.description = en ? en.value : null;
  rec.published = v.published || null;
  const M = v.metrics || {};
  const grab = /* @__PURE__ */ __name((arr, ver) => (arr || []).forEach((m) => {
    const c = m.cvssData || {};
    if (typeof c.baseScore !== "number" || !Number.isFinite(c.baseScore) || c.baseScore < 0 || c.baseScore > 10) return;
    rec.cvss.push({
      version: c.version,
      score: Number(c.baseScore),
      severity: c.baseSeverity || m.baseSeverity || null,
      vector: c.vectorString || null,
       src: "NVD",
       assessor: m.source || null,
       source_url: NVD + encodeURIComponent(id),
      primary: m.type === "Primary"
    });
  }), "grab");
  grab(M.cvssMetricV40, "4.0");
  grab(M.cvssMetricV31, "3.1");
  grab(M.cvssMetricV30, "3.0");
  grab(M.cvssMetricV2, "2.0");
  (v.weaknesses || []).forEach((w) => (w.description || []).forEach((dd) => {
    const cid = (String(dd.value || "").match(/CWE-\d+/i) || [])[0];
    if (cid) rec.cwe.push({ id: cid.toUpperCase(), name: null, primary: w.type === "Primary" });
  }));
  rec.knownExploited = Boolean(v.cisaExploitAdd);
  rec.exploitAdded = v.cisaExploitAdd || null;
  rec.references = (v.references || []).map((r) => r.url).filter(Boolean);
  return rec;
}
__name(parseNvd, "parseNvd");
function parseCircl(d, id) {
  if (!d || !d.containers) return null;
  const meta = d.cveMetadata || {};
  if (meta.cveId?.toUpperCase() !== id) return null;
  const cna = d.containers.cna || {};
  const adp = d.containers.adp || [];
  const rec = { id, state: meta.state || null, source: "CIRCL", cvss: [], cwe: [], references: [] };
  rec.title = cna.title || null;
  const en = (cna.descriptions || []).find((x) => x.lang === "en") || (cna.descriptions || [])[0];
  rec.description = en ? en.value : null;
  rec.published = meta.datePublished || null;
  const aff = (cna.affected || []).find((a) => a.vendor && a.vendor !== "n/a" || a.product && a.product !== "n/a");
  if (aff) {
    rec.vendor = aff.vendor && aff.vendor !== "n/a" ? aff.vendor : null;
    rec.product = aff.product && aff.product !== "n/a" ? aff.product : null;
  }
  // An old unaffected branch/boundary is not evidence of a fixed release.
  rec.fixedVersions = [...new Set(collectExplicitFix(cna))];
  rec.earliestAffected = aff ? collectEarliest(aff.versions) : null;
  collectCvss(cna.metrics, rec.cvss, cna.providerMetadata?.shortName || "CNA", id);
  adp.forEach((a) => collectCvss(a.metrics, rec.cvss, a.providerMetadata?.shortName || "ADP", id));
  collectCwe(cna.problemTypes, rec.cwe);
  adp.forEach((a) => collectCwe(a.problemTypes, rec.cwe));
  rec.references = (cna.references || []).map((r) => r.url).filter(Boolean);
  return rec;
}
__name(parseCircl, "parseCircl");
function collectCvss(metrics, out, assessor, id) {
  (metrics || []).forEach((m) => {
    for (const key of ["cvssV4_0", "cvssV3_1", "cvssV3_0", "cvssV2_0"]) {
      const c = m[key];
      if (c && typeof c.baseScore === "number" && Number.isFinite(c.baseScore) && c.baseScore >= 0 && c.baseScore <= 10) {
        out.push({
          version: c.version || key.slice(5).replace("_", "."),
          score: Number(c.baseScore),
          severity: c.baseSeverity || null,
          vector: c.vectorString || null,
           src: "CIRCL",
           assessor,
           source_url: CIRCL + encodeURIComponent(id),
          primary: false
        });
      }
    }
  });
}
__name(collectCvss, "collectCvss");
function collectCwe(problemTypes, out) {
  (problemTypes || []).forEach((pt) => (pt.descriptions || []).forEach((dd) => {
    let cid = dd.cweId || null;
    if (!cid) {
      const m = String(dd.description || "").match(/CWE-\d+/i);
      cid = m ? m[0] : null;
    }
    if (!cid) return;
    let name = dd.description || null;
    if (name) name = name.replace(new RegExp(`^\\s*${cid}\\s*`, "i"), "").trim() || null;
    out.push({ id: cid.toUpperCase(), name, primary: false });
  }));
}
__name(collectCwe, "collectCwe");
function collectFixed(affected) {
  const fixed = /* @__PURE__ */ new Set();
  (affected || []).forEach((a) => (a.versions || []).forEach((v) => {
    if (v.status === "unaffected" && v.version && v.version !== "n/a") fixed.add(v.version);
    (v.changes || []).forEach((ch) => {
      if (ch.status === "unaffected" && ch.at) fixed.add(ch.at);
    });
  }));
  return [...fixed];
}
__name(collectFixed, "collectFixed");
function collectExplicitFix(cna) {
  // Read only explicit CNA remediation statements. An affected version boundary
  // or an old unaffected release does not establish a fixed release by itself.
  const versions = new Set();
  const texts = [...cna.descriptions || [], ...cna.solutions || []];
  for (const entry of texts) {
    if (entry.lang !== "en" || typeof entry.value !== "string") continue;
    const text = entry.value.slice(0, 100000);
    const pattern = /\bUsers are recommended to upgrade to versions?\s+([^\n]{1,300}?),\s*which fixes (?:the|this) issue\b/gi;
    for (const match of text.matchAll(pattern)) {
      const names = match[1].split(/,\s*|\s+(?:or|and)\s+/);
      if (!names.length || !names.every((v) => /^v?\d+(?:\.\d+)+(?:[-_.][A-Za-z0-9]+)*$/.test(v.trim()))) continue;
      for (const name of names) versions.add(name.trim());
    }
  }
  return [...versions];
}
__name(collectExplicitFix, "collectExplicitFix");
function versionKey(v) {
  const m = String(v).trim().match(/^v?(\d+(?:\.\d+)*)([-_.][A-Za-z0-9]+)?$/);
  if (!m) return null;
  const parts = m[1].split(".").map(Number);
  while (parts.length < 4) parts.push(0);
  return [...parts, m[2] ? 0 : 1];
}
__name(versionKey, "versionKey");
function cmpKey(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d) return d;
  }
  return 0;
}
__name(cmpKey, "cmpKey");
function collectEarliest(versions) {
  let best = null;
  let bestKey = null;
  (versions || []).forEach((v) => {
    if (v.status !== "affected" || !v.version || v.version === "n/a") return;
    const k = versionKey(v.version);
    if (!k) return;
    const upper = versionKey(v.lessThan || v.lessThanOrEqual || "");
    if (upper && cmpKey(upper, k) <= 0) return;
    if (!bestKey || cmpKey(k, bestKey) < 0) {
      best = v.version;
      bestKey = k;
    }
  });
  return best;
}
__name(collectEarliest, "collectEarliest");
var dedup = /* @__PURE__ */ __name((arr) => [...new Set(arr)], "dedup");
function dedupCwe(list) {
  const seen = /* @__PURE__ */ new Map();
  for (const c of list) {
    const cur = seen.get(c.id);
    if (!cur || !cur.name && c.name) seen.set(c.id, c);
  }
  return [...seen.values()];
}
__name(dedupCwe, "dedupCwe");
function pickCvss(list) {
  // The public intent spec requests v3, not the latest CVSS major version.
  const v3 = list.filter((c) => c.version === "3.1" || c.version === "3.0");
  if (!v3.length) return null;
  return v3.sort((x, y) => {
    const rv = cvssRank(y.version) - cvssRank(x.version);
    if (rv) return rv;
    const w = (c) => c.src === "NVD" && c.primary && c.assessor === "nvd@nist.gov" ? 4 : c.src === "NVD" && c.primary ? 3 : c.src === "NVD" ? 2 : c.assessor === "CISA-ADP" ? 1 : 0;
    const priority = w(y) - w(x);
    if (priority) return priority;
    // Equal source/type ranks must not make the promised NVD assessment depend
    // on upstream JSON array order. "Secondary" describes provider status, not
    // assessor identity: nvd@nist.gov can itself be Secondary. Prefer that named
    // assessor on a tie, retaining every differing published assessment below.
    return Number(y.assessor === "nvd@nist.gov") - Number(x.assessor === "nvd@nist.gov");
  })[0];
}
__name(pickCvss, "pickCvss");
function merge(circl, nvd) {
  if (!circl && !nvd) return null;
  const a = circl || {}, b = nvd || {};
  // Rejected records cannot supply a vulnerability score.
  if (a.state === "REJECTED" || b.state === "REJECTED") return { id: a.id || b.id, state: "REJECTED" };
  const assessments = [...b.cvss || [], ...a.cvss || []];
  // Version preference applies within NVD, not across independent assessors.
  // A CIRCL v3.1 metric must never replace an NVD v3.0 canonical assessment.
   const cvss = pickCvss(b.cvss || []);
   // Select the promised assessor first. A bad preferred assessment is an error,
   // not permission to silently choose another assessor with a different score.
   if (cvss && !verifiedCvss(cvss)) {
     const error = new Error("Published NVD CVSS v3 score/vector fails FIRST base-score validation");
     error.status = 503;
     throw error;
   }
  const cweList = dedupCwe([...b.cwe || [], ...a.cwe || []]);
  return {
    id: a.id || b.id,
    title: a.title || null,
    description: a.description || b.description || null,
    vendor: a.vendor || b.vendor || null,
    product: a.product || b.product || null,
    published: a.published || b.published || null,
    fixedVersions: a.fixedVersions || [],
    earliestAffected: a.earliestAffected || null,
    knownExploited: Boolean(b.knownExploited),
    exploitAdded: b.exploitAdded || null,
    references: dedup([...a.references || [], ...b.references || []]).slice(0, 6),
     cvss,
     assessments,
    cweList,
    sources: [circl ? "CIRCL" : null, nvd ? "NVD" : null].filter(Boolean)
  };
}
__name(merge, "merge");
var shortDate = /* @__PURE__ */ __name((iso) => iso ? String(iso).slice(0, 10) : null, "shortDate");
var VER_LITERAL = "v?\\d+(?:\\.\\d+)+(?:[-_.][A-Za-z0-9]+)*|\\d+\\.\\d+";
var VER_RUN = `(?:${VER_LITERAL})(?:\\s*(?:through|thru|to|and|or|-|,)\\s*(?:${VER_LITERAL}))*`;
var VER_LEAD = "(?:prior\\s+to|before|after|through|from|up\\s+to|as\\s+of|since|in|of|version|versions|release|releases)";
var VER_PHRASE = new RegExp(`\\b(?:${VER_LEAD}\\s+)?(?:${VER_RUN})\\b`, "gi");
function stripVersions(s) {
  return String(s).replace(/\([^)]*\d[^)]*\)/g, " ").replace(VER_PHRASE, " ").replace(/\b(?:prior\s+to|before|up\s+to|as\s+of|through)\s+(?=[,.;]|and\b|or\b|$)/gi, " ").replace(/\b(?:versions?|releases?)\s*(?=[,.;]|and\b|or\b|$)/gi, " ").replace(/(?:\s*,)+/g, ",").replace(/,\s*(?=[,.;])/g, "").replace(/\s+([,.;:])/g, "$1").replace(/([,;])\s*\./g, ".").replace(/\s{2,}/g, " ").replace(/,$/, "").trim();
}
__name(stripVersions, "stripVersions");
function firstSentence(s) {
  const m = String(s).match(/^(.*?[.!?])(\s|$)/s);
  return (m ? m[1] : String(s)).trim();
}
__name(firstSentence, "firstSentence");
var CWE_SHORT = [
  [/sql (?:command|injection)/i, "SQL injection"],
  [/os command|command injection/i, "OS command injection"],
  [/cross-?site scripting/i, "cross-site scripting"],
  [/cross-?site request forgery/i, "cross-site request forgery"],
  [/deserialization of untrusted data/i, "unsafe deserialization"],
  [/path traversal|directory traversal/i, "path traversal"],
  [/server-?side request forgery/i, "server-side request forgery"],
  [/out-?of-?bounds write|buffer overflow|heap-?based/i, "a memory-safety flaw"],
  [/out-?of-?bounds read|buffer over-?read/i, "an out-of-bounds read"],
  [/use after free/i, "a use-after-free"],
  [/integer overflow/i, "an integer overflow"],
  [/improper authentication|authentication bypass/i, "an authentication bypass"],
  [/improper authorization|missing authorization|access control/i, "an authorization flaw"],
  [/improper input validation/i, "improper input validation"],
  [/uncontrolled resource consumption|resource exhaustion/i, "uncontrolled resource consumption"],
  [/expression language|template injection/i, "template injection"],
  [/xml external entity/i, "XML external entity injection"],
  [/hard-?coded credentials/i, "hard-coded credentials"],
  [/information (?:exposure|disclosure)/i, "information disclosure"],
  [/race condition/i, "a race condition"],
  [/prototype pollution/i, "prototype pollution"],
  [/code injection/i, "code injection"]
];
var IMPACT_WORDS = [
  [
    /remote code execution|execute arbitrary (?:code|commands?)|arbitrary (?:os )?commands?|\bRCE\b/i,
    "remote/arbitrary code execution"
  ],
  [/privilege escalation|escalate privileges/i, "privilege escalation"],
  [/denial of service|\bDoS\b/i, "denial of service"],
  [/(?:obtain|disclose|leak|read) (?:sensitive|confidential)/i, "disclosure of sensitive information"],
  [/bypass authentication|authentication bypass/i, "an authentication bypass"],
  [/account takeover/i, "account takeover"]
];
function flawClause(rec) {
  const desc = String(rec.description || "");
  const names = (rec.cweList || []).map((c) => c.name || "").filter(Boolean);
  let klass = null;
  for (const [re, short] of CWE_SHORT) {
    if (!names.some((n) => re.test(n))) continue;
    if (re.test(desc)) {
      klass = short;
      break;
    }
    if (!klass) klass = short;
  }
  let impact = null;
  for (const [re, short] of IMPACT_WORDS) {
    if (re.test(desc)) {
      impact = short;
      break;
    }
  }
  if (!klass && !impact) return null;
  const cap = /* @__PURE__ */ __name((t) => t.charAt(0).toUpperCase() + t.slice(1), "cap");
  if (impact) return `Can lead to ${impact}.`;
  return `${cap(klass)}.`;
}
__name(flawClause, "flawClause");
function buildResult(rec) {
  const c = rec.cvss;
  const sev = c ? sevFromScore(c.score) : null;
  const where = rec.product || rec.vendor || null;
  const inWhere = where ? ` in ${where}` : "";
  const published = shortDate(rec.published);
  const cweIds = rec.cweList.map((x) => x.id);
  const fixNote = rec.fixedVersions.length ? `explicit CNA fixed releases ${rec.fixedVersions.join(", ")}` : "remediation see references";
  const earliest = rec.earliestAffected || null;
  const sevWord = sev ? String(sev).toUpperCase() : null;
  let sentence;
  if (sevWord) {
    sentence = `${rec.id}: CVSS v${c.version} base score ${scoreStr(c.score)} (${sevWord})${inWhere}.`;
  } else if (c) {
    sentence = `${rec.id} is a documented vulnerability${inWhere}, with a CVSS base score of ${scoreStr(c.score)}.`;
  } else {
    sentence = `${rec.id} is a documented vulnerability${inWhere}. No CVSS base score is published by ${rec.sources.join(" or ")}.`;
  }
  const refUrl = rec.references[0] || null;
  const readings = `cve_id ${rec.id}, cvss_score ${c ? `${scoreStr(c.score)} (CVSS ${c.version}${c.vector ? `, vector ${c.vector}` : ""})` : "not published"}, severity ${sev || "unknown"}, cwe ${cweIds.length ? cweIds.join(", ") : "not listed"}, vendor ${rec.vendor || "not stated"}, product ${rec.product || "not stated"}, earliest affected version ${earliest || "not stated"}, published ${published || "unknown"}, ${fixNote}, NVD CISA KEV flag ${rec.knownExploited ? `present since ${shortDate(rec.exploitAdded)}` : "not provided"}${refUrl ? `, reference ${refUrl}` : ""}, sources ${rec.sources.join(" and ")}, read ${(/* @__PURE__ */ new Date()).toISOString()}.`;
  return {
    intent: "CVE_LOOKUP_CVSS",
    cve_id: rec.id,
    title: rec.title || null,
    cvss_score: c ? c.score : null,
    cvss_version: c ? c.version : null,
    cvss_vector: c ? c.vector || null : null,
    cvss_source: c?.src || null,
    cvss_assessor: c?.assessor || null,
    cvss_selection: {
      policy: "Prefer NVD-published v3.1 to v3.0; prefer Primary within a version; when source/type ranks tie, prefer the named NVD assessor (nvd@nist.gov).",
      note: "Assessor differences are retained in cvss_assessments; the chosen score is not a consensus across assessors."
    },
    cvss_source_url: c?.source_url || null,
    cvss_validation: {
      status: "verified",
      metric_group: "base",
      specification_url: "https://www.first.org/cvss/v" + c.version + "/specification-document"
    },
    cvss_assessments: rec.assessments.filter((x) => x.version === "3.1" || x.version === "3.0"),
    cross_check: {
      independent_source: "CIRCL/CVE Program",
      status: !rec.sources.includes("CIRCL") || !rec.sources.includes("NVD") ? "unavailable" : !c ? "no_v3_score" : (() => {
        const peers = rec.assessments.filter((x) => x.src !== c.src && x.version === c.version);
        return !peers.length ? "no_comparable_metric" : peers.some((x) => x.score !== c.score || (x.vector && c.vector && x.vector !== c.vector)) ? "disagreement" : "agreement";
      })()
    },
    severity: sev || "UNKNOWN",
    cwe: cweIds,
    cwe_details: rec.cweList,
    vendor: rec.vendor || null,
    product: rec.product || null,
    description: rec.description || null,
    published: rec.published || null,
    fixed_versions: rec.fixedVersions,
    fix_available: rec.fixedVersions.length > 0 ? true : null,
    earliest_affected_version: earliest,
    known_exploited: rec.sources.includes("NVD") && rec.knownExploited ? true : null,
    known_exploited_added: rec.exploitAdded || null,
    references: rec.references,
    sources: rec.sources,
    summary: sentence,
    readings,
    confidence: c ? 0.97 : 0.95,
    source: rec.sources.join(" and "),
    attribution: [CREDIT_CIRCL, rec.sources.includes("NVD") ? CREDIT_NVD : null, CREDIT_CVSS].filter(Boolean).join(" "),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(buildResult, "buildResult");
async function lookupCve(id) {
  // Source requests are sequential and bounded. Failures are not absence claims.
  const readStartedAt = new Date().toISOString();
  const errors = [];
   let nvdTransport = {mode: "live_api", provider: "NVD API", upstream_url: NVD + encodeURIComponent(id)};
   let nvdR = await fetchJson(NVD + encodeURIComponent(id)).catch((e) => {
    errors.push({ source: "NVD", status: e.status || null, error_type: e.name,
      message: e.message, attempts: e.attempts || 0, timeout_ms: e.timeoutMs || null,
      budget_ms: e.budgetMs || 23000, attempt_history: e.attemptHistory || [] });
    return null;
   });
   if (!nvdR) {
     // Keep the promised NVD publisher/assessor, including conflicting NVD
     // assessments. A mirror is transport redundancy, never assessor fallback.
     try {
       const mirror = await fetchNvdMirror(id);
       nvdR = mirror.data;
       nvdTransport = mirror.transport;
     } catch (e) {
       errors.push({source: "FKIE NVD mirror", message: e.message});
     }
   }
   if (!nvdR) {
     const error = new Error("Canonical NVD CVSS v3 assessment is unavailable; independent assessments are not substituted");
    error.status = 503;
    error.sourceErrors = errors;
    throw error;
  }
  const circlR = await fetchJson(CIRCL + encodeURIComponent(id), 1500).catch((e) => { errors.push({source: "CIRCL", status: e.status || null}); return null; });
  const circl = circlR ? parseCircl(circlR, id) : null;
  const nvd = nvdR ? parseNvd(nvdR, id) : null;
  const rec = merge(circl, nvd);
  if (!rec || rec.state === "REJECTED") {
    const error = new Error(rec?.state === "REJECTED" ? "CVE identifier is rejected" : "No matching published record could be read");
    error.status = rec?.state === "REJECTED" || (nvdR && circlR === null && errors.some((e) => e.source === "CIRCL" && e.status === 404)) ? 404 : 503;
    throw error;
  }
  // The registration promises the canonical NVD figure. An independently valid
  // CNA/CISA figure can differ; retain it as evidence, never substitute it after
  // an NVD transport failure or keyless-quota refusal.
  if (!nvd) {
    const error = new Error("Canonical NVD CVSS v3 assessment is unavailable; independent assessments are not substituted");
    error.status = 503;
    throw error;
  }
  if (!rec.cvss) {
    const error = new Error("No published CVSS v3 base score in the fetched NVD record");
    error.status = 422;
    throw error;
  }
   const body = buildResult(rec);
   body.nvd_transport = nvdTransport;
   if (nvdTransport.mode === "snapshot_fallback") {
     body.source_errors = errors;
     body.source = body.source.replace("NVD", "NVD (via FKIE snapshot)");
     body.readings += " NVD transport: FKIE snapshot synchronized " + nvdTransport.mirror_synced_at + "; live NVD API unavailable.";
     body.attribution += " NVD data transported by the FKIE public NVD reconstruction: https://github.com/fkie-cad/nvd-json-data-feeds .";
   }
  // Conservatively age the response from the start of its source reads.
  // Cache hits must not turn an older observation into a new observation.
  body.as_of = readStartedAt;
  return body;
}
__name(lookupCve, "lookupCve");
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 300000;
var INFLIGHT = new Map();
var RECENT = [];
function remainingTtl(body, key) {
  const at = Date.parse(body?.as_of);
  const age = Date.now() - at;
  if (!Number.isFinite(at) || age < 0 || age >= MEMO_TTL_MS ||
      body?.cve_id !== key.slice(4) || body.cvss_source !== "NVD" ||
      !["3.1", "3.0"].includes(body.cvss_version) ||
      !Number.isFinite(body.cvss_score) || body.cvss_score < 0 || body.cvss_score > 10 ||
       !verifiedCvss({version: body.cvss_version, vector: body.cvss_vector, score: body.cvss_score}) ||
       body.cvss_validation?.status !== "verified") return 0;
   let ttlMs = MEMO_TTL_MS - age;
   if (body.nvd_transport?.mode === "snapshot_fallback") {
     if (!validMirrorSync(body.nvd_transport.mirror_synced_at)) return 0;
     ttlMs = Math.min(ttlMs, MIRROR_MAX_SYNC_AGE_MS - (Date.now() - Date.parse(body.nvd_transport.mirror_synced_at)));
   }
   return Math.floor(ttlMs / 1000);
}
function remember(key, body) {
  if (!MEMO.has(key) && MEMO.size >= 256) MEMO.delete(MEMO.keys().next().value);
  MEMO.set(key, { body });
}
async function memoized(key, fn, request, ctx) {
  const hit = MEMO.get(key);
  if (hit && remainingTtl(hit.body, key) > 0) return { body: hit.body, cache_status: "memory" };
  MEMO.delete(key);
  if (INFLIGHT.has(key)) return INFLIGHT.get(key);
  const pending = (async () => {
    // Cache infrastructure is optional. A backend failure must not block a
    // verified source answer, and an expired/mismatched cache value is a miss.
    let cache = null;
    try { cache = typeof caches !== "undefined" ? caches.default : null; } catch {}
     const cacheKey = new Request(new URL("/cached-cvss-v3-20261115-assessor-tie/" + key, request.url));
    if (cache) {
      try {
        const saved = await cache.match(cacheKey);
        if (saved) {
          const body = await saved.json();
          if (remainingTtl(body, key) > 0) {
            remember(key, body);
            return { body, cache_status: "edge" };
          }
        }
      } catch {}
    }
    const body = await fn();
    remember(key, body);
    const ttl = remainingTtl(body, key);
    if (cache && ctx?.waitUntil && ttl > 0) ctx.waitUntil(Promise.resolve().then(() => cache.put(cacheKey, json(body, 200, ttl))).catch(() => {}));
    return { body, cache_status: "miss" };
  })();
  INFLIGHT.set(key, pending);
  try { return await pending; } finally { INFLIGHT.delete(key); }
}
__name(memoized, "memoized");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: ["CVE_LOOKUP_CVSS"], version: "cvss-v3-20261115-assessor-tie" });
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph security miner",
        intents: { CVE_LOOKUP_CVSS: "/cve/{cve_id} or /cve?cve_id=CVE-2021-44228" },
        data: "CIRCL cve.circl.lu and NVD services.nvd.nist.gov, keyless"
      });
    }
    if (path === "/cve" || path.startsWith("/cve/")) {
      if (request.method !== "GET") return json({ error: "Use GET /cve?cve_id=..." }, 405);
      const accepted = new Set(["id", "cve", "cve_id", "cveid", "question", "query", "q"]);
      let id;
      try {
        const raw = [path.startsWith("/cve/") ? decodeURIComponent(path.slice(5)) : "", ...[...q].filter(([k]) => accepted.has(k.toLowerCase())).map(([, v]) => v)].join(" ");
        id = extractCve(raw);
      } catch (error) { return json({ error: error.message, code: "invalid_cve_id" }, 400); }
      try {
        const result = await memoized("cve:" + id, () => lookupCve(id), request, ctx);
        const response = json(result.body, 200, remainingTtl(result.body, "cve:" + id));
        response.headers.set("x-secwire-cache", result.cache_status);
        return response;
      } catch (err) {
        const msg = String(err);
        return json({
          intent: "CVE_LOOKUP_CVSS",
          cve_id: id,
          error: err.message,
          source_errors: err.sourceErrors || [],
          code: err.status === 404 ? "rejected_or_unpublished" : err.status === 422 ? "no_cvss_v3" : "source_unavailable",
          summary: `A verified CVSS v3 base score for ${id} could not be returned: ${err.message}.`,
          detail: msg.slice(0, 160),
          source: "CIRCL cve.circl.lu and NVD services.nvd.nist.gov",
          attribution: `${CREDIT_CIRCL} ${CREDIT_NVD}`,
          confidence: 0,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, err.status || 503);
      }
    }
    return json({ error: "not found", usage: "/cve?cve_id=CVE-2021-44228" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
