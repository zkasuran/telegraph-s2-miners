// Exact-version dependency reviews and bounded security checks of supplied snippets.
/**
 * Licence: source-available, no derivatives. Copyright (c) 2026 zkasuran.
 * SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
 *
 * Read this, audit it, run your own instance to check it, publish what you find. Do not
 * redistribute it, publish a modified copy, or redeploy it as a competing miner. Calling
 * the live endpoint is not restricted by the licence at all.
 *
 * Full terms: LICENSE. Third-party data terms and the credit lines each upstream
 * requires: NOTICE and DATA-SOURCES.md. The data this worker serves is not ours and
 * carries its own licences and limits.
 */
import { scanPythonCalls, pythonRuleCount, isPythonTarget } from './python-patterns.mjs';

const UA = 'telegraph-s2-secaudit/1.6.1 (+https://github.com/zkasuran; public security review)';
const MAX_TARGET = 16000;
const MAX_PACKAGES = 4;
const MAX_UPSTREAM = 2000000;
const MAX_RECORDS = 500;
const DEADLINE_MS = 11000;
const TTL_MS = 10000;
const memo = new Map();
const inflight = new Map();
const sourceMemo = new Map();
const sourceInflight = new Map();
const recent = [];
const ecosystems = { npm: 'npm', javascript: 'npm', nodejs: 'npm', pypi: 'PyPI', pip: 'PyPI', python: 'PyPI', maven: 'Maven',
  cargo: 'crates.io', rust: 'crates.io', 'crates.io': 'crates.io', go: 'Go',
  rubygems: 'RubyGems', gem: 'RubyGems', nuget: 'NuGet', composer: 'Packagist', packagist: 'Packagist' };
const systems = { npm: 'npm', PyPI: 'pypi', Maven: 'maven', 'crates.io': 'cargo', Go: 'go',
  RubyGems: 'rubygems', NuGet: 'nuget' };
const licence = {
  ghsa: { name: 'GitHub Advisory Database', licence: 'CC-BY-4.0',
    url: 'https://github.com/github/advisory-database', terms: 'https://creativecommons.org/licenses/by/4.0/',
    notice: 'GitHub Advisory Database contributors. Records normalized and summarized. No warranty or endorsement.' },
  pysec: { name: 'PyPA Advisory Database', licence: 'CC-BY-4.0',
    url: 'https://github.com/pypa/advisory-database', terms: 'https://creativecommons.org/licenses/by/4.0/',
    notice: 'PyPA Advisory Database contributors. Records normalized and summarized. No warranty or endorsement.' },
  rustsec: { name: 'RustSec Advisory Database', licence: 'CC0-1.0',
    url: 'https://github.com/RustSec/advisory-db', terms: 'https://creativecommons.org/publicdomain/zero/1.0/',
    notice: 'RustSec Advisory Database contributors. GHSA-imported content retains CC-BY-4.0.' },
};

function json(data, status = 200, ttl = 0) {
  return new Response(JSON.stringify(data), { status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'Content-Type',
    'cache-control': ttl ? `public, max-age=${ttl}` : 'no-store',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  } });
}

async function boundedText(response, maxBytes, signal) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing response body');
  let bytes = 0;
  const chunks = [];
  const aborted = () => { void reader.cancel(); };
  signal.addEventListener('abort', aborted, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error('Response exceeds byte ceiling');
      chunks.push(value);
    }
    signal.throwIfAborted();
    const all = new Uint8Array(bytes);
    let offset = 0;
    for (const c of chunks) { all.set(c, offset); offset += c.length; }
    return new TextDecoder('utf-8', { fatal: true }).decode(all);
  } finally {
    signal.removeEventListener('abort', aborted);
    await reader.cancel().catch(() => {});
  }
}

async function publicJson(url, deadline, body) {
  // URLs are built only from these fixed origins and percent-encoded identifiers.
  const parsed = new URL(url);
  if (!['api.osv.dev', 'api.deps.dev'].includes(parsed.hostname) || parsed.protocol !== 'https:') {
    throw new Error('Upstream is not allowed');
  }
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error('Review deadline exceeded');
  const signal = AbortSignal.timeout(Math.min(4500, remaining));
  const response = await fetch(url, { method: body ? 'POST' : 'GET', redirect: 'manual', signal,
    headers: { 'user-agent': UA, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!response.ok) throw new Error(`Public source returned HTTP ${response.status}`);
  if (!(response.headers.get('content-type') || '').includes('json')) throw new Error('Non-JSON upstream');
  return JSON.parse(await boundedText(response, MAX_UPSTREAM, signal));
}

async function cachedSource(key, load) {
  const hit = sourceMemo.get(key);
  if (hit && hit.expires > Date.now()) return hit.data;
  let pending = sourceInflight.get(key);
  if (!pending) {
    if (sourceInflight.size >= 32) throw new Error('Source lookups busy; retry shortly');
    pending = load();
    sourceInflight.set(key, pending);
    pending.finally(() => sourceInflight.delete(key)).catch(() => {});
  }
  const data = await pending;
  if (sourceMemo.size >= 64) sourceMemo.delete(sourceMemo.keys().next().value);
  sourceMemo.set(key, { data, expires: Date.now() + TTL_MS });
  return data;
}

// FIRST CVSS v3.1 section 7.1 and Appendix A. Base metrics only, never guessed metrics.
function cvss3(vector) {
  if (typeof vector !== 'string' || !/^CVSS:3\.[01]\//.test(vector)) return null;
  const m = Object.create(null);
  for (const part of vector.split('/').slice(1)) {
    const [k, v, extra] = part.split(':');
    if (!k || !v || extra || m[k]) return null;
    m[k] = v;
  }
  const weights = { AV: { N: .85, A: .62, L: .55, P: .2 }, AC: { L: .77, H: .44 },
    PR: { N: .85, L: m.S === 'C' ? .68 : .62, H: m.S === 'C' ? .5 : .27 },
    UI: { N: .85, R: .62 }, C: { N: 0, L: .22, H: .56 }, I: { N: 0, L: .22, H: .56 }, A: { N: 0, L: .22, H: .56 } };
  if (!['U', 'C'].includes(m.S) || Object.entries(weights).some(([k, w]) => w[m[k]] === undefined)) return null;
  const iss = 1 - (1 - weights.C[m.C]) * (1 - weights.I[m.I]) * (1 - weights.A[m.A]);
  const impact = m.S === 'U' ? 6.42 * iss : 7.52 * (iss - .029) - 3.25 * ((iss - .02) ** 15);
  if (impact <= 0) return 0;
  const exploit = 8.22 * weights.AV[m.AV] * weights.AC[m.AC] * weights.PR[m.PR] * weights.UI[m.UI];
  const value = Math.min(10, (impact + exploit) * (m.S === 'C' ? 1.08 : 1));
  const i = Math.round(value * 100000);
  return i % 10000 === 0 ? i / 100000 : (Math.floor(i / 10000) + 1) / 10;
}

const severityRank = { CRITICAL: 4, HIGH: 3, MODERATE: 2, MEDIUM: 2, LOW: 1, NONE: 0, UNKNOWN: 0 };
function severityFor(score, label) {
  if (score !== null) return score >= 9 ? 'CRITICAL' : score >= 7 ? 'HIGH' : score >= 4 ? 'MEDIUM' : score > 0 ? 'LOW' : 'NONE';
  const upper = String(label || '').toUpperCase();
  return upper === 'MODERATE' ? 'MEDIUM' : Object.hasOwn(severityRank, upper) ? upper : 'UNKNOWN';
}
function cleanText(s, max = 400) {
  return String(s || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').replace(/[\u2014\u2013]/g, '-').replace(/, (and|or)\b/g, ' $1').slice(0, max).trim();
}
function packageKey(p) { return `${p.ecosystem}:${p.name}@${p.version}`; }
function packageSpec(ecosystem, name, version) {
  const eco = ecosystems[String(ecosystem).toLowerCase()];
  if (!eco) throw new Error('Unsupported package ecosystem');
  if (!/^[a-zA-Z0-9@._/+:-]{1,160}$/.test(name) || name.includes('..') ||
      !/^v?\d+(?:\.\d+){1,3}(?:[-+][a-zA-Z0-9.-]+)?$/.test(version)) {
    throw new Error('Use a package name and an exact version, not a version range');
  }
  if (eco === 'PyPI') name = name.toLowerCase().replace(/[-_.]+/g, '-');
  if (eco === 'NuGet' || eco === 'npm') name = name.toLowerCase();
  return { ecosystem: eco, name, version };
}

function parsePackages(target) {
  const found = [];
  const skipped = [];
  const add = (e, n, v) => found.push(packageSpec(e, n, v));
  // A versioned registry URL identifies a release. Never fetch caller-supplied URLs.
  const withoutUrls = target.replace(/https?:\/\/[^\s<>"']+/gi, raw => {
    let url;
    try { url = new URL(raw); } catch { return ' '; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return ' ';
    const path = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (url.hostname === 'pypi.org' && path.length === 3 && path[0] === 'project') {
      add('pypi', path[1], path[2]);
    } else if (['www.npmjs.com', 'npmjs.com'].includes(url.hostname) && path[0] === 'package') {
      const marker = path.indexOf('v');
      if (marker >= 2 && marker === path.length - 2) add('npm', path.slice(1, marker).join('/'), path[marker + 1]);
    }
    return ' ';
  });
  // Explicit JSON fences are data. Do not infer a manifest from arbitrary code braces.
  const manifestTargets = target.trim().startsWith('{') ? [target.trim()] :
    [...target.matchAll(/^ {0,3}```json[ \t]*\r?\n([\s\S]*?)^ {0,3}```[ \t]*\r?$/gmi)].map(m => m[1]);
  for (const manifest of manifestTargets) {
    let obj;
    try { obj = JSON.parse(manifest); } catch { throw new Error('Malformed JSON target'); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error('JSON target must be an object');
    if (Object.hasOwn(obj, 'lockfileVersion')) {
      // npm package-lock v2/v3 records installed identities in `packages`.
      // Root manifest ranges are not installed versions. Never follow links/URLs.
      if (![2, 3].includes(obj.lockfileVersion) || !obj.packages ||
          typeof obj.packages !== 'object' || Array.isArray(obj.packages)) {
        throw new Error('Use a package-lock v2/v3 packages object with exact installed versions');
      }
      const entries = Object.entries(obj.packages);
      if (entries.length > 128) throw new Error('Too many lockfile entries for a bounded review');
      for (const [path, p] of entries) {
        if (path === '') continue; // Root project metadata is not a registry dependency.
        if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('Lockfile package entries must be objects');
        if (p.link === true) { skipped.push(`Unresolved local dependency link: ${cleanText(path, 160)}`); continue; }
        const marker = path.lastIndexOf('node_modules/');
        if (marker < 0 || (marker > 0 && path[marker - 1] !== '/')) {
          skipped.push(`Unresolved local lockfile package: ${cleanText(path, 160)}`); continue;
        }
        const installedName = path.slice(marker + 'node_modules/'.length);
        if (!/^(?:@[a-zA-Z0-9._-]+\/)?[a-zA-Z0-9._-]+$/.test(installedName)) {
          throw new Error('Malformed installed package path');
        }
        if (p.name !== undefined && typeof p.name !== 'string') throw new Error('Lockfile package names must be strings');
        if (typeof p.version !== 'string') throw new Error('Lockfile packages need exact version strings');
        // Aliased installations publish their real package name explicitly.
        add('npm', p.name || installedName, p.version);
      }
      if (!found.length && !skipped.length) throw new Error('Lockfile contains no installed registry dependencies');
    } else if (obj.dependencies || obj.devDependencies || obj.optionalDependencies) {
      for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
        if (obj[group] !== undefined && (!obj[group] || typeof obj[group] !== 'object' || Array.isArray(obj[group]))) {
          throw new Error('Dependency groups must be objects');
        }
        for (const [n, v] of Object.entries(obj[group] || {})) {
          if (typeof v !== 'string') throw new Error('Dependency versions must be strings');
          if (v.startsWith('npm:')) {
            // npm alias syntax identifies the registry package, not the local alias.
            const alias = /^npm:((?:@[a-zA-Z0-9._-]+\/)?[a-zA-Z0-9._-]+)@(.+)$/.exec(v);
            if (!alias) throw new Error('npm aliases need an explicit registry package and exact version');
            if (/^[~^*><=]/.test(alias[2])) skipped.push(`Unresolved npm alias range: ${n}`);
            else add('npm', alias[1], alias[2]);
          } else if (/^[~^*><=]/.test(v)) skipped.push(`Unresolved dependency range: ${n}`);
          else add('npm', n, v);
        }
      }
    } else if (obj.packages && Array.isArray(obj.packages)) {
      for (const p of obj.packages) add(p.ecosystem, p.name, p.version);
    } else if (obj.name && obj.version && obj.ecosystem) add(obj.ecosystem, obj.name, obj.version);
  }
  const purl = /\bpkg:(npm|pypi|maven|cargo|golang|gem|nuget|composer)\/([^\s?#]+)@([^\s?#,;]+)/gi;
  for (const m of withoutUrls.matchAll(purl)) {
    const eco = { golang: 'go', gem: 'rubygems', cargo: 'cargo', composer: 'composer' }[m[1].toLowerCase()] || m[1];
    const name = decodeURIComponent(m[2]);
    add(eco, m[1].toLowerCase() === 'maven' ? name.replace('/', ':') : name, decodeURIComponent(m[3]));
  }
  // End boundaries prevent silently truncating a version or accepting a range as a pin.
  const version = String.raw`v?\d+(?:\.\d+){1,3}(?:[-+][a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*)?`;
  const boundary = String.raw`(?=$|[\s,;)\]}"']|[.!?](?:\s|$))`;
  const eco = String.raw`npm|javascript|nodejs|pypi|pip|python|maven|cargo|rust|crates\.io|go|rubygems|gem|nuget|composer|packagist`;
  const explicit = new RegExp(String.raw`\b(${eco})\s*[:/]\s*(@?[a-zA-Z0-9._/+:-]+)\s*(?:@|==|\s+)\s*(${version})${boundary}`, 'gi');
  const masked = withoutUrls.replace(purl, ' ').replace(explicit, (_, e, n, v) => { add(e, n, v); return ' '; });
  const extras = new RegExp(String.raw`\b([a-zA-Z0-9][a-zA-Z0-9._-]*)\[([a-zA-Z0-9._-]+(?:\s*,\s*[a-zA-Z0-9._-]+)*)\]\s*==\s*(${version})${boundary}`, 'g');
  const withoutExtras = masked.replace(extras, (whole, name, extra, pin, offset) => {
    // Markers depend on an unspecified runtime environment; do not assume them true.
    const tail = masked.slice(offset + whole.length).split(/\r?\n/, 1)[0];
    if (/^\s*;/.test(tail)) skipped.push(`Unresolved environment marker: ${name}`);
    else add('pypi', name, pin);
    return ' ';
  });
  const basic = new RegExp(String.raw`(@[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+|[a-zA-Z0-9][a-zA-Z0-9._-]*)\s*(@|==)\s*(${version})${boundary}`, 'g');
  for (const m of withoutExtras.matchAll(basic)) add(m[2] === '==' ? 'pypi' : 'npm', m[1], m[3]);
  // Language names select their package registry. Unqualified names remain unsupported.
  const prose = new RegExp(String.raw`\b(${eco})\s+(?:(?:package|dependency)\s+)?([a-zA-Z0-9@._/:-]+)\s+(?:version\s+)?(${version})${boundary}`, 'gi');
  for (const m of withoutExtras.matchAll(prose)) add(m[1], m[2], m[3]);
  const unique = [...new Map(found.map(p => [packageKey(p), p])).values()];
  if (unique.length > MAX_PACKAGES) throw new Error(`At most ${MAX_PACKAGES} pinned dependencies per review`);
  return { packages: unique, skipped };
}

function dataLicence(record) {
  const source = record.database_specific?.source || record.affected?.[0]?.database_specific?.source || '';
  if (record.id?.startsWith('GHSA-') && (!source || source.startsWith('https://github.com/github/advisory-database/'))) return 'ghsa';
  if (record.id?.startsWith('PYSEC-') && source.startsWith('https://github.com/pypa/advisory-database/')) return 'pysec';
  if (record.id?.startsWith('RUSTSEC-') && source.startsWith('https://github.com/RustSec/advisory-db/')) return 'rustsec';
  return null;
}

function issueFromRecord(r, p) {
  const vector = (r.severity || []).find(s => s.type === 'CVSS_V3')?.score || null;
  const score = cvss3(vector);
  const affected = (r.affected || []).filter(a => a.package?.ecosystem === p.ecosystem &&
    (p.ecosystem === 'PyPI' ? a.package.name.toLowerCase().replace(/[-_.]+/g, '-') === p.name : a.package.name === p.name));
  if (!affected.length) throw new Error('Advisory does not identify the requested package');
  const fixes = [...new Set(affected.flatMap(a => (a.ranges || []).flatMap(range =>
    (range.events || []).filter(e => e.fixed && range.type !== 'GIT').map(e => e.fixed))))];
  const patchConflict = knownPatchConflicts[r.id];
  const applicableConflict = patchConflict?.package_names.includes(`${p.ecosystem}:${p.name}`) ? patchConflict : null;
  return { id: r.id, aliases: (r.aliases || []).filter(a => typeof a === 'string' && a.length <= 256),
    category: 'dependency', severity: severityFor(score, r.database_specific?.severity),
    cvss_score: score, cvss_vector: score === null ? null : vector,
    title: cleanText(r.summary || r.details), description: cleanText(r.details, 1500),
    packages: [packageKey(p)], fixed_versions: fixes,
    affected_ranges: affected.flatMap(a => (a.ranges || []).map(x => ({ type: x.type, events: x.events }))),
    cwe: r.database_specific?.cwe_ids || [],
    source: `https://osv.dev/vulnerability/${encodeURIComponent(r.id)}`,
    modified: r.modified, data_licence: dataLicence(r),
    ...(applicableConflict ? { patch_source_conflict: applicableConflict } : {}),
    remediation: applicableConflict ? `Published patch boundaries disagree: OSV/GitHub ${applicableConflict.advisory_fixed}; CNA ${applicableConflict.cna_affected_before}. Check both dated publications before selecting a patched release.` :
      fixes.length ? `Use a patched release outside the affected ranges; published fix boundaries: ${fixes.join(', ')}.` :
      'Consult the advisory for a patch or mitigation; no fixed release boundary is published in this record.' };
}

function mergeIssues(issues) {
  // Union by identifiers, including transitive aliases. A CVE and GHSA for one defect count once.
  const groups = [];
  for (const issue of issues) {
    const ids = new Set([issue.id, ...issue.aliases]);
    const matching = groups.filter(g => [...g.ids].some(id => ids.has(id)));
    const members = [issue, ...matching.flatMap(g => g.members)];
    for (const g of matching) { groups.splice(groups.indexOf(g), 1); for (const id of g.ids) ids.add(id); }
    groups.push({ ids, members });
  }
  return groups.map(g => {
    g.members.sort((a, b) => (severityRank[b.severity] - severityRank[a.severity]) ||
      ((b.cvss_score ?? -1) - (a.cvss_score ?? -1)) || a.id.localeCompare(b.id));
    const first = g.members[0];
    return { ...first, aliases: [...g.ids].filter(id => id !== first.id).sort(),
      packages: [...new Set(g.members.flatMap(m => m.packages))],
      advisories: g.members.map(m => ({ id: m.id, source: m.source, modified: m.modified, data_licence: m.data_licence,
        packages: m.packages, fixed_versions: m.fixed_versions, affected_ranges: m.affected_ranges })) };
  }).sort((a, b) => severityRank[b.severity] - severityRank[a.severity] ||
    ((b.cvss_score ?? -1) - (a.cvss_score ?? -1)) || a.id.localeCompare(b.id));
}

function parseAdvisoryIds(target) {
  const text = target.replace(/https?:\/\/[^\s<>"']+/gi, raw => {
    try {
      const u = new URL(raw);
      if (u.protocol !== 'https:' || u.username || u.password || u.port || u.search || u.hash) return ' ';
      if ((u.hostname === 'osv.dev' && /^\/vulnerability\//.test(u.pathname)) ||
          (u.hostname === 'github.com' && /^\/advisories\//.test(u.pathname)) ||
          (u.hostname === 'nvd.nist.gov' && /^\/vuln\/detail\//.test(u.pathname))) return decodeURIComponent(u.pathname);
    } catch {}
    return ' ';
  });
  const ids = [...new Set([...text.matchAll(/\b(?:CVE-\d{4}-\d{4,19}|GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4})(?![\w-])/gi)].map(m =>
    m[0].toUpperCase().startsWith('GHSA-') ? 'GHSA-' + m[0].slice(5).toLowerCase() : m[0].toUpperCase()))];
  if (ids.length > MAX_PACKAGES) throw new Error(`At most ${MAX_PACKAGES} explicit advisory identifiers per review`);
  return ids;
}

async function advisoryRecord(id, deadline) {
  return cachedSource('advisory:' + id, async () => {
    const r = await publicJson('https://api.osv.dev/v1/vulns/' + encodeURIComponent(id), deadline);
    if (!r || r.id !== id || !r.modified || r.withdrawn || !Array.isArray(r.aliases) || r.aliases.length > 200) {
      throw new Error('Advisory identifier, state or shape could not be verified');
    }
    return r;
  });
}

async function advisoryReview(ids, deadline) {
  const records = new Map();
  const source = [];
  const failures = [];
  for (const id of ids) {
    try {
      const r = await advisoryRecord(id, deadline);
      source.push('https://api.osv.dev/v1/vulns/' + encodeURIComponent(id));
      // A CVE import is used only for identifier routing. Answer text comes from
      // the fetched, CC-BY-licensed GitHub advisory and must link back to that CVE.
      const ghsaIds = id.startsWith('GHSA-') ? [id] : r.aliases.filter(a => /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/.test(a));
      if (!ghsaIds.length || ghsaIds.length > MAX_PACKAGES) throw new Error('No bounded licensed advisory alias is available');
      for (const ghsa of ghsaIds) {
        const record = id === ghsa ? r : await advisoryRecord(ghsa, deadline);
        if (dataLicence(record) !== 'ghsa' || (id !== ghsa && !record.aliases.includes(id)) ||
            !Array.isArray(record.affected) || !record.affected.length || record.affected.length > 100 || !record.details) {
          throw new Error('Licensed advisory does not corroborate the requested identifier');
        }
        records.set(ghsa, record);
        source.push('https://api.osv.dev/v1/vulns/' + ghsa);
      }
    } catch (err) { failures.push(`${id}: ${err.message}`); }
  }
  const projected = [...records.values()].map(r => {
    const parts = r.affected.map(a => {
      if (!a.package?.name || !a.package?.ecosystem) throw new Error('Advisory package metadata is missing');
      return issueFromRecord(r, { ...a.package, version: 'unspecified' });
    });
    const first = parts[0];
    return { ...first, category: 'advisory-information',
      packages: [...new Set(r.affected.map(a => `${a.package.ecosystem}:${a.package.name}`))],
      fixed_versions: [...new Set(parts.flatMap(p => p.fixed_versions))],
      affected_ranges: r.affected.map(a => ({ package: a.package, ranges: a.ranges || [], versions: a.versions || [] })),
      applicability: 'Published advisory information; no installed version or deployment was established',
      remediation: 'Check the package-specific affected ranges and use a patched release applicable to that package and branch.' };
  });
  const issues = mergeIssues(projected);
  const sourceConflicts = [];
  for (const issue of issues) {
    const conflict = knownSourceConflicts[issue.id];
    if (conflict) {
      sourceConflicts.push({ id: issue.id, observed_at: '2026-11-03', ...conflict });
      failures.push(`${issue.id}: ${conflict.message}`);
      source.push(...conflict.sources);
    }
  }
  const incomplete = failures.length > 0;
  const highlights = issues.slice(0, 3).map(i => `${i.id}: ${i.title.replace(/[.!?]+(?=\s|$)/g, '')}`).join('; ');
  return { verdict: 'Needs changes', vulnerability_count: incomplete ? null : issues.length,
    issues, status: incomplete ? 'partial' : 'ok',
    summary: incomplete ? `Partial advisory review: ${issues.length} published findings retrieved; the total is unknown. ${failures.join('; ')}.` :
      `Published advisory review: ${issues.length} unique vulnerability descriptions for ${ids.join(', ')}; ${highlights}. Applicability to an installed package version or deployment is not established by an identifier alone.`,
    ...(incomplete ? { error: { code: 'incomplete_review', message: failures.join('; ') } } : {}),
    confidence: incomplete ? .2 : .7, source: [...new Set(source)], as_of: new Date().toISOString(),
    attribution: [licence.ghsa, ...(issues.some(i => i.cvss_score !== null) ? [{ name: 'FIRST CVSS', licence: 'FIRST permission',
      notice: 'CVSS is owned by FIRST.Org, Inc. and used by permission. Scores use published source vectors and the Base formula.',
      terms: 'https://www.first.org/cvss/v3.1/specification-document' }] : [])],
    coverage: { advisory_ids: ids, packages_checked: [], installed_versions: 'not supplied', failures, source_conflicts: sourceConflicts,
      unique_count_basis: 'Alias-union of explicitly requested published advisories, not confirmed deployment vulnerabilities' } };
}

// Independently documented public-source discrepancies, captured 2026-11-03.
// Keep the source projection visible, but never certify a total from conflicting evidence.
const knownSourceConflicts = {
  'GHSA-h383-gmxw-35v2': {
    message: 'OSV package association and Apache CNA affected component differ; component applicability needs reconciliation',
    sources: ['https://api.osv.dev/v1/vulns/GHSA-h383-gmxw-35v2',
      'https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/2026/34xxx/CVE-2026-34479.json',
      'https://logging.apache.org/log4j/2.x/security.html'],
  },
  'GHSA-8489-44mv-ggj8': {
    message: 'Apache security-page patch boundaries differ from its CNA record and OSV; verify the appropriate patched branch',
    sources: ['https://api.osv.dev/v1/vulns/GHSA-8489-44mv-ggj8',
      'https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/2021/44xxx/CVE-2021-44832.json',
      'https://logging.apache.org/log4j/2.x/security.html'],
  },
};

// Fresh public publications retained by the 2026-11-04 audit. These are dated
// cross-checks, not live CNA lookups or guessed replacements for source ranges.
const knownPatchConflicts = {
  'GHSA-p6mc-m468-83gw': {
    id: 'GHSA-p6mc-m468-83gw', cve: 'CVE-2020-8203', observed_at: '2026-11-04',
    package_names: ['npm:lodash'], advisory_fixed: '4.17.19', cna_affected_before: '4.17.20',
    disputed_published_versions: ['4.17.19'],
    cna_excerpt: 'Prototype pollution attack when using _.zipObjectDeep in lodash before 4.17.20.',
    sources: ['https://api.osv.dev/v1/vulns/GHSA-p6mc-m468-83gw',
      'https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/2020/8xxx/CVE-2020-8203.json'],
  },
  'GHSA-r5fr-rjxr-66jc': {
    id: 'GHSA-r5fr-rjxr-66jc', cve: 'CVE-2026-4800', observed_at: '2026-11-04',
    package_names: ['npm:lodash', 'npm:lodash-es', 'npm:lodash-amd'], advisory_fixed: '4.18.0', cna_affected_before: '4.18.1',
    disputed_published_versions: ['4.18.0'],
    cna_excerpt: 'Affected semver interval: version 4.0.0, lessThan 4.18.1; 4.18.1 is unaffected.',
    sources: ['https://api.osv.dev/v1/vulns/GHSA-r5fr-rjxr-66jc',
      'https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/2026/4xxx/CVE-2026-4800.json'],
  },
};

async function packageReview(p, deadline) {
  return cachedSource('package:' + packageKey(p), async () => {
  const url = 'https://api.osv.dev/v1/query';
  const data = await publicJson(url, deadline, { package: { name: p.name, ecosystem: p.ecosystem }, version: p.version });
  if (!data || typeof data !== 'object' || Array.isArray(data) || (data.vulns !== undefined && !Array.isArray(data.vulns))) {
    throw new Error('Malformed vulnerability response');
  }
  if (data.next_page_token) throw new Error('Source paginated; bounded review cannot certify a complete count');
  const records = (data.vulns || []).filter(r => !r.withdrawn);
  if (records.length > MAX_RECORDS) throw new Error('Too many advisory records for a bounded review');
  if (records.some(r => !r.id || !r.modified || !dataLicence(r))) throw new Error('Unverified advisory shape or data licence');
  const issues = records.map(r => issueFromRecord(r, p));
  let existence_source = null;
  // An empty OSV result also describes a misspelled package. Confirm a real release before reporting zero.
  if (!records.length) {
    if (!systems[p.ecosystem]) throw new Error('Empty lookup needs a supported release-existence check');
    existence_source = `https://api.deps.dev/v3/systems/${systems[p.ecosystem]}/packages/${encodeURIComponent(p.name)}/versions/${encodeURIComponent(p.version)}`;
    const existence = await publicJson(existence_source, deadline);
    if (!existence.versionKey || existence.versionKey.name !== p.name || existence.versionKey.version !== p.version ||
        !Array.isArray(existence.advisoryKeys) || existence.advisoryKeys.length) throw new Error('Release or zero-advisory check disagreed');
  }
  return { package: p, source: url, existence_source, raw_record_count: records.length, issues,
    as_of: new Date().toISOString() };
  });
}

// High-signal rules only. These observe syntax, not reachability or exploitation.
const rules = [
  { id: 'CWE-89', title: 'SQL query assembled from request input', severity: 'HIGH',
    test: /\b(?:execute|query)\s*\([^\n]*(?:SELECT|INSERT|UPDATE|DELETE)[^\n]*(?:\+|\$\{|%|\{)[^\n]*(?:req(?:uest)?\.|input\(|user[_A-Z]|username|params\[)/i,
    fix: 'Bind values with the database driver parameter API instead of composing SQL text.' },
  { id: 'CWE-78', title: 'Shell command built from request input', severity: 'HIGH',
    test: /\b(?:exec|system|popen)\s*\([^\n]*(?:req(?:uest)?\.|input\(|user[_A-Z]|params\[)/i,
    fix: 'Use an argument-array process API without a shell and validate each untrusted argument.' },
  { id: 'CWE-95', title: 'Request data passed to eval', severity: 'HIGH',
    test: /(?<![\w.])eval\s*\([^\n]*(?:req(?:uest)?\.|input\(|params\[|user[_A-Z])/i,
    fix: 'Replace eval with a bounded data parser or an explicit operation allowlist.' },
  { id: 'CWE-502', title: 'Untrusted request data passed to pickle', severity: 'HIGH',
    test: /\bpickle\.loads?\s*\([^\n]*(?:req(?:uest)?\.|input\(|params\[|user[_A-Z])/i,
    fix: 'Do not unpickle untrusted data; accept a constrained data format and validate its schema.' },
  { id: 'CWE-295', title: 'TLS certificate validation disabled', severity: 'MEDIUM',
    test: /\b(?:rejectUnauthorized\s*:\s*false|CURLOPT_SSL_VERIFYPEER\s*,\s*(?:false|0))/,
    fix: 'Enable certificate and hostname validation with a trusted CA bundle.' },
  { id: 'CWE-798', title: 'Credential literal in supplied code or configuration', severity: 'HIGH',
    test: /\b(?:api_key|apiKey|password|db_password|secret_key|secretKey|access_token)\s*[:=]\s*["'][^"'\r\n]{4,}["']/,
    fix: 'Move credentials to a protected secret store; rotate any value that was actually exposed.' },
];

function scanCode(target) {
  const issues = [];
  const python = isPythonTarget(target);
  const isDiff = /^diff --git |^@@ /m.test(target);
  let inBlockComment = false;
  for (const [index, raw] of target.split('\n').entries()) {
    if (isDiff && (!raw.startsWith('+') || raw.startsWith('+++'))) continue;
    const line = isDiff ? raw.slice(1) : raw;
    const trim = line.trim();
    if (inBlockComment) { if (trim.includes('*/')) inBlockComment = false; continue; }
    if (trim.startsWith('/*')) { inBlockComment = !trim.includes('*/'); continue; }
    if (/^(#|\/\/|\*)/.test(trim)) continue;
    for (const rule of rules) {
      // Imported Python and builtin checks use opaque strings/comments and
      // exact call spans. Do not double-count the legacy regex observation.
      if (python && ['CWE-95', 'CWE-502'].includes(rule.id)) continue;
      if (!rule.test.test(line)) continue;
      if (['CWE-89', 'CWE-78', 'CWE-95', 'CWE-502'].includes(rule.id)) {
        // Source-looking words inside a string are not evidence of request data flow.
        const outsideStrings = line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
        if (!/(?:req(?:uest)?\.|input\(|params\[|user[_A-Z]|username)/i.test(outsideStrings)) continue;
      }
      issues.push({ id: rule.id, aliases: [], category: 'code-pattern', severity: rule.severity,
        title: rule.title, input_line: index + 1, evidence: rule.id === 'CWE-798' ? '[credential literal redacted]' :
          cleanText(line.replace(/\b(api_key|apiKey|password|db_password|secret_key|secretKey|access_token)\s*[:=]\s*["'][^"'\r\n]+["']/g, '$1 = "[redacted]"'), 240),
        remediation: rule.fix, source: `https://cwe.mitre.org/data/definitions/${rule.id.slice(4)}.html`,
        certainty: 'Syntax match; exploitability and data flow not established', cvss_score: null, cvss_vector: null });
    }
  }
  const additional = scanPythonCalls(target);
  for (const issue of additional) {
    // Retain distinct calls on the same line. Legacy rules do not scan the
    // newly supported Python builtin or certificate-validation call families.
    issues.push(issue);
  }
  return issues;
}

function unavailable(message, code = 'review_unavailable') {
  return { verdict: 'Needs changes', vulnerability_count: null, issues: [],
    summary: `Review unavailable: ${message}; no vulnerability count or safety conclusion was established.`,
    status: 'unavailable', error: { code, message }, confidence: 0, source: [], as_of: new Date().toISOString() };
}

async function review(target) {
  const deadline = Date.now() + DEADLINE_MS;
  const parsed = parsePackages(target);
  const codeIssues = scanCode(target);
  if (!parsed.packages.length && !codeIssues.length) {
    const ids = parseAdvisoryIds(target);
    if (ids.length) return advisoryReview(ids, deadline);
    return unavailable('Supply pinned package versions with a registry, a versioned PyPI/npm release URL or a supported code pattern; whole repositories are not fetched', 'unsupported_target');
  }
  const results = [];
  const failures = [...parsed.skipped];
  const patchConflicts = new Map();
  for (const p of parsed.packages) {
    try { results.push(await packageReview(p, deadline)); }
    catch (err) { failures.push(`${packageKey(p)}: ${err.name === 'TimeoutError' ? 'Public source timeout' : err.message}`); }
    for (const conflict of Object.values(knownPatchConflicts)) {
      if (conflict.package_names.includes(`${p.ecosystem}:${p.name}`) && conflict.disputed_published_versions.includes(p.version)) {
        patchConflicts.set(conflict.id, conflict);
        failures.push(`${packageKey(p)}: ${conflict.id} applicability differs across dated patch-boundary publications; total is unresolved`);
      }
    }
  }
  for (const issue of results.flatMap(r => r.issues)) {
    if (issue.patch_source_conflict) patchConflicts.set(issue.patch_source_conflict.id, issue.patch_source_conflict);
  }
  const sourceConflicts = [];
  for (const issue of results.flatMap(r => r.issues)) {
    const conflict = knownSourceConflicts[issue.id];
    if (conflict && !sourceConflicts.some(c => c.id === issue.id)) {
      sourceConflicts.push({ id: issue.id, observed_at: '2026-11-03', ...conflict });
      failures.push(`${issue.id}: ${conflict.message}`);
    }
  }
  const issues = [...mergeIssues(results.flatMap(r => r.issues)), ...codeIssues].sort((a, b) =>
    severityRank[b.severity] - severityRank[a.severity] || (b.cvss_score ?? -1) - (a.cvss_score ?? -1));
  const incomplete = failures.length > 0;
  const verdict = issues.some(i => severityRank[i.severity] >= 3 && !i.rule_id) ? 'Insecure' : 'Needs changes';
  const packageNames = results.map(r => packageKey(r.package)).join(', ');
  const highlights = issues.slice(0, 3).map(i => {
    const cve = i.aliases.find(id => /^CVE-/.test(id));
    return `${i.id}${cve ? ` / ${cve}` : ''} (${i.severity}: ${i.title.replace(/[.!?]+(?=\s|$)/g, '')})`;
  }).join('; ');
  let summary = issues.length ? `${verdict}: ${issues.length} unique known vulnerabilities or matched weaknesses found${packageNames ? ` for ${packageNames}` : ''}; ${highlights}` :
    `Needs changes: 0 known vulnerabilities found in the checked advisory sources for ${packageNames}; absence of advisories is not proof that the code or deployment is secure`;
  if (incomplete) summary = `Partial review: ${issues.length} source findings observed but the total is unknown. ${failures.join('; ')}`;
  else if (codeIssues.length) {
    const orderedCode = issues.filter(i => i.category === 'code-pattern');
    const codeHighlights = orderedCode.slice(0, 3).map(i => `${i.id} at input line ${i.input_line}: ${i.title.replace(/[.!?]+(?=\s|$)/g, '')}`).join('; ');
    const fixes = [...new Set(orderedCode.slice(0, 3).map(i => i.remediation.replace(/[.!?]+(?=\s|$)/g, '')))];
    if (!results.length) summary = `${verdict}: ${codeIssues.length} matched security-sensitive code patterns; ${codeHighlights}`;
    summary += `. ${fixes.join('; ')}; syntax observations do not establish untrusted input, reachability or deployment exploitability`;
  }
  else if (issues.length) summary += patchConflicts.size ?
    `. Published patch boundaries disagree for ${[...patchConflicts.keys()].join(', ')}; verify both dated sources before selecting a patched release, and deployment exploitability has not been tested` :
    '. Update affected dependencies to patched releases outside the listed ranges; deployment exploitability has not been tested';
  const usedLicences = [...new Set(results.flatMap(r => r.issues.map(i => i.data_licence)))];
  const attribution = usedLicences.map(k => licence[k]);
  if (codeIssues.length) attribution.push({ name: 'Common Weakness Enumeration', licence: 'MITRE CWE Terms of Use',
    notice: 'Copyright (c) 2006-2026 The MITRE Corporation. Syntax rules are our own; weakness names refer to CWE.',
    terms: 'https://cwe.mitre.org/about/termsofuse.html' });
  if (codeIssues.some(i => i.rule_id?.startsWith('B'))) attribution.push({ name: 'Bandit 1.8.6 contributors', licence: 'Apache-2.0',
    notice: 'Published Bandit diagnostic text and rule categories are reused; bounded token-based matching is independently implemented and is not Bandit execution.',
    terms: 'https://github.com/PyCQA/bandit/blob/1.8.6/LICENSE',
    source: 'https://github.com/PyCQA/bandit/tree/1.8.6/bandit' });
  if (issues.some(i => i.cvss_score !== null)) attribution.push({ name: 'FIRST CVSS', licence: 'FIRST permission',
    notice: 'CVSS is owned by FIRST.Org, Inc. and used by permission. Scores use source vectors and the published Base formula.',
    terms: 'https://www.first.org/cvss/v3.1/specification-document' });
  if (results.some(r => r.existence_source)) attribution.push({ name: 'Open Source Insights (deps.dev)', licence: 'CC-BY-4.0',
    notice: 'Google Open Source Insights. Release-existence data checked; not an independent advisory author.',
    terms: 'https://docs.deps.dev/api/v3/#terms' });
  return { verdict, vulnerability_count: incomplete ? null : issues.length,
    summary: cleanText(summary, 2600) + '.', issues, status: incomplete ? 'partial' : 'ok',
    ...(incomplete ? { error: { code: 'incomplete_review', message: failures.join('; ') } } : {}),
    confidence: incomplete ? .2 : codeIssues.length ? .65 : issues.length ? .95 : .7,
    source: [...new Set([...results.map(r => r.source), ...results.map(r => r.existence_source).filter(Boolean), ...codeIssues.map(i => i.source),
      ...sourceConflicts.flatMap(c => c.sources), ...[...patchConflicts.values()].flatMap(c => c.sources)])],
    as_of: new Date().toISOString(), attribution,
    coverage: { packages_checked: results.map(r => ({ ...r.package, as_of: r.as_of, raw_record_count: r.raw_record_count,
      existence_source: r.existence_source })), code_patterns: rules.length + pythonRuleCount,
      code_analysis: 'bounded syntax patterns and builtin/imported Python call observations, no execution or taint analysis; builtins require identified Python source; imported calls require known imports and exact supported arguments; obvious binding shadowing conservatively excludes that root across the snippet',
      transitive_dependencies: 'not resolved; only explicitly pinned identities in the supplied target are checked',
      extras_dependencies: 'not resolved; a PyPI extra selects the same explicitly pinned base release', failures, source_conflicts: sourceConflicts,
      patch_source_conflicts: [...patchConflicts.values()],
      unique_count_basis: 'Alias-union of dependency advisories plus individual code-pattern occurrences; null total if documented sources conflict' } };
}

export default {
  async fetch(request) {
    const start = Date.now();
    let url;
    try { url = new URL(request.url); } catch { return json(unavailable('Malformed URL')); }
    if (request.method === 'OPTIONS') return json({ status: 'ok' });
    if (url.pathname === '/health') return json({ status: 'ok', miner: 'telegraph-s2-secaudit', version: '1.6.1', intent: 'SECURITY_REVIEW_GENERAL' });
    if (url.pathname === '/__last') return json({ requests: recent });
    if (url.pathname !== '/review' && !/^\/review\/(?:\{[^/]+\}|%7b[^/]+%7d)$/i.test(url.pathname)) return json({ error: 'Unknown route' }, 404);
    let answer;
    try {
      if (!['GET', 'POST', 'HEAD'].includes(request.method)) throw new Error('Use GET or POST');
      let target = url.searchParams.get('target') || url.searchParams.get('question') || url.searchParams.get('query') || '';
      if (request.method === 'POST') {
        const body = JSON.parse(await boundedText(request, MAX_TARGET + 2048, AbortSignal.timeout(2500)));
        target = body.target ?? body.params?.target ?? body.question ?? body.query ?? body.code ?? '';
      }
      if (typeof target !== 'string') throw new Error('target must be a string');
      if (new TextEncoder().encode(target).length > MAX_TARGET) throw new Error('target exceeds 16000 UTF-8 bytes');
      if (!target.trim() || /^\{(?:target|query|question)\}$/.test(target.trim())) {
        answer = unavailable('Supply target as pinned package versions or code to review', 'target_required');
      } else {
        const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(target)))].map(b => b.toString(16).padStart(2, '0')).join('');
        const hit = memo.get(hash);
        if (hit && hit.expires > Date.now()) answer = hit.answer;
        else {
          // Single-flight deduplication reduces hot-query load without retaining raw targets.
          let pending = inflight.get(hash);
          if (!pending) {
            if (inflight.size >= 8) throw new Error('Worker busy; retry shortly');
            pending = review(target);
            inflight.set(hash, pending);
            pending.finally(() => inflight.delete(hash)).catch(() => {});
          }
          answer = await pending;
          if (answer.status === 'ok' && answer.coverage.packages_checked.length && !answer.issues.some(i => i.category === 'code-pattern')) {
            if (memo.size >= 64) memo.delete(memo.keys().next().value);
            memo.set(hash, { expires: Date.now() + TTL_MS, answer });
          }
        }
      }
    } catch (err) { answer = unavailable(err.message || 'Review failed', 'invalid_or_unavailable'); }
    recent.push({ at: new Date().toISOString(), latency_ms: Date.now() - start, status: answer.status,
      vulnerability_count: answer.vulnerability_count });
    if (recent.length > 20) recent.shift();
    // No shared HTTP caching of caller-supplied code or credentials.
    return json(answer);
  },
};

export { cvss3, mergeIssues, parsePackages, parseAdvisoryIds, scanCode };
