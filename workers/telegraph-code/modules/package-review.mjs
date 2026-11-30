// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact PyPI/npm releases, source-authored records, no model inference.
// 2026-11-08 g28: large PyPI advisory indexes get a bounded native projection
// instead of an unavailable answer. Disclose its different verification scope.
// 2026-11-09 g32: resolve literal and registry-escaped scoped npm release URLs.
// 2026-11-09 g33: exact npm/PyPI Package URLs use existing release/source checks.
// 2026-11-09 g35: 13-40 npm records use a disclosed bounded OSV projection.
// 2026-11-09 g36: exact PyPI a/b/rc releases retain their channel and use
// existing PEP 440 identity/range checks; never coerce a prerelease to final.
// 2026-11-09 g37: complete one-package review questions may contain the same
// exact release/index URLs accepted standalone; preserve the complete input.
// 2026-11-10 g39: exact npm prereleases use the same strict SemVer parser as
// advisory range boundaries. Preserve their channel; never coerce to final.
import {reviewLargeNpm} from './large-npm.mjs';
import {uniqueJSONKeys} from './record-target.mjs';
import {projectPackageAnswer} from './package-projection.mjs';
const UA = 'telegraph-code-package-review/2.0 (+https://github.com/zkasuran; public advisory checks)';
const GHSA = /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/;
const PYSEC = /^PYSEC-\d{4}-\d+$/;
const CVE = /^CVE-\d{4}-\d{4,19}$/;
const identifier = id => typeof id === 'string' && (GHSA.test(id) || PYSEC.test(id) || CVE.test(id));
// Preserve Bitnami aliases already present in the PyPI/OSV publication graph.
// These are identity edges only; never query or infer a Bitnami assessment.
const pypiIdentifier = id => identifier(id) || typeof id === 'string' && /^BIT-[a-z0-9][a-z0-9._-]{0,127}$/.test(id);
const normalize = name => name.toLowerCase().replace(/[-_.]+/g, '-');
const rank = {CRITICAL: 4, HIGH: 3, MODERATE: 2, MEDIUM: 2, LOW: 1};
const CVE_LICENSE = "MITRE hereby grants you a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute Common Vulnerabilities and Exposures (CVE™). Any copy you make for such purposes is authorized provided that you reproduce MITRE's copyright designation and this license in any such copy.";
const clone = value => structuredClone(value);
const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object' ?
  Object.fromEntries(Object.keys(value).sort().map(k => [k, sorted(value[k])])) : value;
async function sha(bytes) {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

export function parsePackageTarget(text) {
  const named = parseNamedPackage(text);
  if (named) return named;
  const publication = parsePackageRecordTarget(text);
  if (publication) return publication;
  const pin = parsePinnedPackage(text) || parsePackageURL(text);
  if (pin) return pin;
  const requested = parsePackageRequest(text);
  if (requested) return requested;
  return parseReleaseURL(text);
}

function parseNamedPackage(text) {
  // Exact canonical one-release description; no substring extraction, range,
  // extra instructions, second package or multiline source may be discarded.
  if (typeof text !== 'string' || text.length > 20000) return null;
  const m = /^(npm|pypi)[ \t]+package[ \t]+([^ \t\r\n]+)[ \t]+version[ \t]+([^ \t\r\n]+)$/i.exec(text.trim());
  return m ? parsePinnedPackage(`${m[1].toLowerCase()}:${m[2]}@${m[3]}`) : null;
}

export function parsePackageRecordTarget(text) {
  // A complete deps.dev version publication is one exact package target, not a
  // dependency inventory. Never trust its advisory list or silently drop claims:
  // every field must equal the public index fetched by the existing reviewer.
  if (typeof text !== 'string' || text.length > 20000 || !text.trimStart().startsWith('{')) return null;
  let record;
  try { record = JSON.parse(text); } catch { return null; }
  const key = record?.versionKey;
  if (!key || !['NPM', 'PYPI'].includes(key.system) || typeof key.name !== 'string' || typeof key.version !== 'string') return null;
  const spec = parsePinnedPackage(`${key.system.toLowerCase()}:${key.name}@${key.version}`);
  if (!spec) return null;
  let invalid = null;
  try { uniqueJSONKeys(text); } catch (error) { invalid = error.message; }
  return {...spec, submitted_record: {record, invalid}};
}

function parseReleaseURL(text) {
  // Recognize only complete documented public release/index URLs. Never fetch
  // the submitted URL: extract an exact identity and rebuild the fixed source
  // URLs in reviewPackage, retaining all existing agreement and state checks.
  const value = text.trim();
  const pypi = /^https:\/\/pypi\.org\/pypi\/([^/?#]+)\/([^/?#]+)\/json$/.exec(value);
  const npm = /^https:\/\/registry\.npmjs\.org\/([^/?#]+)\/([^/?#]+)$/.exec(value);
  const npmScoped = /^https:\/\/registry\.npmjs\.org\/(@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*)\/([^/?#]+)$/.exec(value);
  const index = /^https:\/\/api\.deps\.dev\/v3\/systems\/(npm|pypi)\/packages\/([^/?#]+)\/versions\/([^/?#]+)$/.exec(value);
  if (!pypi && !npm && !npmScoped && !index) return null;
  const system = pypi ? 'pypi' : npm || npmScoped ? 'npm' : index[1];
  const segment = index ? index[2] : (pypi || npm || npmScoped)[1];
  const release = index ? index[3] : (pypi || npm || npmScoped)[2];
  let name;
  try { name = decodeURIComponent(segment); } catch { return null; }
  // npm also serves @scope/name and @scope%2fname paths. Accept only these
  // exact layouts, with one decode and case-insensitive percent-escape hex.
  // Other sources keep their existing canonical single-segment requirement.
  // Never normalize traversal, extra path segments, double escapes or prose.
  if (npmScoped) {
    if (name !== segment) return null;
  } else if (npm) {
    const escaped = segment.replace(/%[0-9a-f]{2}/gi, part => part.toUpperCase());
    const canonical = encodeURIComponent(name);
    if (canonical !== escaped && !(name.startsWith('@') && canonical.replace(/^%40/, '@') === escaped)) return null;
  } else if (encodeURIComponent(name) !== segment) return null;
  return parsePinnedPackage(`${system}:${name}@${release}`);
}

export function parsePackageURL(text) {
  // A bounded PURL subset, never a URL to fetch: one exact npm/PyPI
  // release, no qualifiers/subpath/ranges. Decode each identity component once,
  // then use the same validated pin parser and fixed public source origins.
  // In particular %40scope is an npm scope, not the package name "40scope".
  const match = /^pkg:(npm|pypi)\/([^?#\s]+)@([^@/?#\s]+)$/.exec(text.trim());
  if (!match) return null;
  const system = match[1], path = match[2].split('/');
  if (path.length < 1 || path.length > 2 || system === 'pypi' && path.length !== 1) return null;
  let parts, release;
  try {
    parts = path.map(p => decodeURIComponent(p));
    release = decodeURIComponent(match[3]);
  } catch { return null; }
  // No encoded path delimiters, whitespace, extra escapes or injected pins.
  // Restrict to the existing exact-release grammar; do not guess ecosystems.
  if (parts.some(p => !p || /[%\s/?#]/.test(p)) || /[%\s/@?#]/.test(release)) return null;
  let name;
  if (system === 'npm') {
    if (parts.length === 2) {
      if (!/^@[a-z0-9][a-z0-9._-]*$/.test(parts[0]) || parts[1].includes('@')) return null;
      name = parts.join('/');
    } else {
      if (parts[0].includes('@')) return null;
      name = parts[0];
    }
  } else {
    if (parts[0].includes('@')) return null;
    name = parts[0];
  }
  return parsePinnedPackage(`${system}:${name}@${release}`);
}

function parsePackageRequest(text) {
  // Complete one-package review requests only, not package extraction from
  // arbitrary prose/code. Never discard additional targets or qualifications.
  // Horizontal whitespace is allowed; multiline instructions are not parsed.
  const value = text.trim();
  if (/[\r\n]/.test(value)) return null;
  const review = /^(?:please[ \t]+)?(?:review|check|audit)[ \t]+(.+?)[ \t]+for[ \t]+(?:known[ \t]+)?(?:security[ \t]+)?vulnerabilities[.!?]?$/i.exec(value);
  const heading = /^(?:please[ \t]+)?(?:perform[ \t]+a[ \t]+)?security[ \t]+review[ \t]+of[ \t]+(.+?)[.!?]?$/i.exec(value);
  if (!review && !heading) return null;
  let identity = (review || heading)[1];
  if (identity.startsWith('`') && identity.endsWith('`')) identity = identity.slice(1, -1);
  const pin = parsePinnedPackage(identity) || parsePackageURL(identity) || parseReleaseURL(identity);
  if (pin) return pin;
  const named = /^(?:the[ \t]+)?(npm|pypi)[ \t]+package[ \t]+([^ \t]+)[ \t]+version[ \t]+([^ \t]+)$/i.exec(identity);
  if (!named) return null;
  return parsePinnedPackage(`${named[1].toLowerCase()}:${named[2]}@${named[3]}`);
}

function parsePinnedPackage(text) {
  // A complete one-release target only: do not pluck a dependency from source,
  // prose, a multi-package manifest, an environment marker or a version range.
  const npm = /^npm:((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)@((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)$/.exec(text.trim());
  if (npm && npm[1].length <= 214 && npm[2].length <= 128) {
    // Reuse strict SemVer validation, including rejection of leading-zero
    // numeric prerelease identifiers. Tags/ranges/build metadata stay excluded.
    try { version(npm[2]); } catch { return null; }
    return {system: 'NPM', name: npm[1], version: npm[2]};
  }
  const m = /^(?:pypi:)?([A-Za-z0-9](?:[A-Za-z0-9._-]{0,98}[A-Za-z0-9])?)(==|@)(0|[1-9]\d*)(\.(?:0|[1-9]\d*)){1,3}(?:(?:a|b|rc)(?:0|[1-9]\d*))?$/.exec(text.trim());
  if (!m || (m[2] === '@' && !text.trim().startsWith('pypi:'))) return null;
  const pinnedVersion = text.trim().slice(text.trim().lastIndexOf(m[2]) + m[2].length);
  if (pinnedVersion.length > 128) return null;
  return {system: 'PYPI', name: normalize(m[1]), version: pinnedVersion};
}

const pypiReleaseKind = spec => /(?:a|b|rc)\d+$/.test(spec.version) ? 'prerelease' : 'final release';
const npmReleaseKind = spec => spec.version.includes('-') ? 'prerelease' : 'final release';

/* PEP 440 parser/key adapted to bounded JavaScript from packaging 25.0
 * https://github.com/pypa/packaging/blob/25.0/src/packaging/version.py
 * Selected BSD-2-Clause licence (the surrounding original code remains MIT):
 * Copyright (c) Donald Stufft and individual contributors.
 * All rights reserved.
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 *     1. Redistributions of source code must retain the above copyright notice,
 *        this list of conditions and the following disclaimer.
 *
 *     2. Redistributions in binary form must reproduce the above copyright
 *        notice, this list of conditions and the following disclaimer in the
 *        documentation and/or other materials provided with the distribution.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
function pep440Key(value) {
  if (typeof value !== 'string' || value.length > 128) throw new Error('unsupported_pep440');
  const m = /^v?(?:(\d+)!)?(\d+(?:\.\d+)*)(?:[-_.]?(alpha|a|beta|b|preview|pre|c|rc)[-_.]?(\d+)?)?(?:(?:-(\d+))|(?:[-_.]?(post|rev|r)[-_.]?(\d+)?))?(?:[-_.]?(dev)[-_.]?(\d+)?)?(?:\+([a-z0-9]+(?:[-_.][a-z0-9]+)*))?$/i.exec(value.trim());
  if (!m) throw new Error('unsupported_pep440');
  const release = m[2].split('.').map(BigInt);
  while (release.length && release.at(-1) === 0n) release.pop();
  const post = m[5] !== undefined || m[6] !== undefined;
  const pre = m[3] ? [0, {alpha: 0, a: 0, beta: 1, b: 1, preview: 2, pre: 2, c: 2, rc: 2}[m[3].toLowerCase()], BigInt(m[4] || '0')] : [!post && m[8] ? -1 : 1];
  const local = m[10] ? m[10].toLowerCase().split(/[-_.]/).map(p => /^\d+$/.test(p) ? [1, BigInt(p)] : [0, p]) : [];
  return [BigInt(m[1] || '0'), release, pre, post ? [0, BigInt(m[5] || m[7] || '0')] : [-1], m[8] ? [0, BigInt(m[9] || '0')] : [1], local];
}
function compareKey(a, b) {
  if (!Array.isArray(a)) return a === b ? 0 : a < b ? -1 : 1;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const order = compareKey(a[i], b[i]);
    if (order) return order;
  }
  return a.length === b.length ? 0 : a.length < b.length ? -1 : 1;
}
export function comparePEP440(a, b) { return compareKey(pep440Key(a), pep440Key(b)); }

export function pypiAffected(record, spec) {
  const target = pep440Key(spec.version);
  let matched = false;
  for (const a of record.affected || []) {
    if (a.package?.ecosystem !== 'PyPI' || normalize(a.package?.name || '') !== spec.name) continue;
    if (a.versions !== undefined && (!Array.isArray(a.versions) || a.versions.length > 10000)) throw new Error('unsupported_pep440_versions');
    for (const v of a.versions || []) if (compareKey(target, pep440Key(v)) === 0) matched = true;
    if (!Array.isArray(a.ranges || [])) throw new Error('unsupported_pep440_ranges');
    for (const range of a.ranges || []) {
      // A Git commit range is a separate coordinate system, not a package
      // version. It cannot establish version membership, and is not coerced.
      if (range.type === 'GIT') continue;
      if (range.type !== 'ECOSYSTEM' || !Array.isArray(range.events) || !range.events.length || range.events.length > 128) throw new Error('unsupported_pep440_range');
      let lower = null, previous = null;
      for (const event of range.events) {
        const keys = Object.keys(event);
        if (keys.length !== 1 || !['introduced', 'fixed', 'last_affected', 'limit'].includes(keys[0])) throw new Error('unsupported_pep440_event');
        const kind = keys[0], bound = event[kind];
        const startOfTime = kind === 'introduced' && bound === '0';
        const key = startOfTime ? null : pep440Key(bound);
        if (previous !== null && (startOfTime || compareKey(previous, key) > 0)) throw new Error('unordered_pep440_events');
        if (kind === 'introduced') {
          if (lower !== null) throw new Error('unclosed_pep440_interval');
          lower = {key};
        } else {
          if (lower === null || (lower.key !== null && (compareKey(lower.key, key) > 0 || (compareKey(lower.key, key) === 0 && kind !== 'last_affected')))) throw new Error('invalid_pep440_interval');
          if ((lower.key === null || compareKey(target, lower.key) >= 0) &&
              (compareKey(target, key) < 0 || (kind === 'last_affected' && compareKey(target, key) === 0))) matched = true;
          lower = null;
        }
        previous = key;
      }
      if (lower !== null && (lower.key === null || compareKey(target, lower.key) >= 0)) matched = true;
    }
  }
  return matched;
}

// SemVer 2.0.0 precedence, including prerelease boundaries in OSV records.
// Exact final/prerelease targets retain SemVer precedence. No coerced
// ranges, tags, partial versions, build-metadata targets or name normalization.
function version(value) {
  if (typeof value !== 'string' || value.length > 128) throw new Error('unsupported_semver');
  const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(value);
  if (!m) throw new Error('unsupported_semver');
  const pre = m[4] ? m[4].split('.') : [];
  if (pre.some(p => /^\d+$/.test(p) && p.length > 1 && p[0] === '0')) throw new Error('unsupported_semver');
  return {core: m.slice(1, 4).map(BigInt), pre};
}
export function compareSemver(a, b) {
  const x = version(a), y = version(b);
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] < y.core[i] ? -1 : 1;
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const l = x.pre[i], r = y.pre[i];
    if (l === undefined || r === undefined) return l === undefined ? -1 : 1;
    if (l === r) continue;
    const ln = /^\d+$/.test(l), rn = /^\d+$/.test(r);
    if (ln && rn) return BigInt(l) < BigInt(r) ? -1 : 1;
    if (ln !== rn) return ln ? -1 : 1;
    return l < r ? -1 : 1;
  }
  return 0;
}
export function npmAffected(record, spec, primary = false) {
  let matched = false;
  for (const a of record.affected || []) {
    if (a.package?.ecosystem !== 'npm' || a.package?.name !== spec.name) continue;
    if (a.versions !== undefined && (!Array.isArray(a.versions) || a.versions.some(v => typeof v !== 'string'))) throw new Error('unsupported_semver_versions');
    if ((a.versions || []).includes(spec.version)) matched = true;
    if (!Array.isArray(a.ranges || [])) throw new Error('unsupported_semver_ranges');
    for (const range of a.ranges || []) {
      if ((range.type !== 'SEMVER' && !(primary && range.type === 'ECOSYSTEM')) || !Array.isArray(range.events) || !range.events.length || range.events.length > 128) throw new Error('unsupported_semver_range');
      let lower = null, previous = null;
      for (const event of range.events) {
        const keys = Object.keys(event);
        if (keys.length !== 1 || !['introduced','fixed','last_affected','limit'].includes(keys[0])) throw new Error('unsupported_semver_event');
        const kind = keys[0], bound = event[kind];
        if (!(kind === 'introduced' && bound === '0')) version(bound);
        if (previous !== null && (bound === '0' || (previous !== '0' && compareSemver(previous, bound) > 0))) throw new Error('unordered_semver_events');
        if (kind === 'introduced') {
          if (lower !== null) throw new Error('unclosed_semver_interval');
          lower = bound;
        } else {
          if (lower === null || (lower !== '0' && (compareSemver(lower, bound) > 0 || (compareSemver(lower, bound) === 0 && kind !== 'last_affected')))) throw new Error('invalid_semver_interval');
          if ((lower === '0' || compareSemver(spec.version, lower) >= 0) &&
              (compareSemver(spec.version, bound) < 0 || (kind === 'last_affected' && compareSemver(spec.version, bound) === 0))) matched = true;
          lower = null;
        }
        previous = bound;
      }
      if (lower !== null && (lower === '0' || compareSemver(spec.version, lower) >= 0)) matched = true;
    }
  }
  return matched;
}

function primaryURL(record, spec) {
  const urls = new Set(record.affected.filter(a => a.package?.ecosystem === 'npm' && a.package?.name === spec.name).map(a => a.database_specific?.source));
  if (urls.size !== 1) throw new Error('ambiguous_primary_publication');
  const url = [...urls][0];
  const m = typeof url === 'string' && /^https:\/\/github\.com\/github\/advisory-database\/blob\/main\/(advisories\/github-reviewed\/\d{4}\/(?:0[1-9]|1[0-2])\/(GHSA-[23456789cfghjmpqrvwx-]+)\/\2\.json)$/.exec(url);
  if (!m || m[2] !== record.id) throw new Error('unsupported_primary_publication');
  return 'https://raw.githubusercontent.com/github/advisory-database/main/' + m[1];
}
const affectedProjection = (record, spec) => record.affected.filter(a => a.package?.ecosystem === 'npm' && a.package?.name === spec.name)
  .map(a => ({name: a.package.name, ecosystem: a.package.ecosystem,
    ranges: (a.ranges || []).map(r => ({...r, type: r.type === 'ECOSYSTEM' ? 'SEMVER' : r.type})), versions: a.versions || []}));

export function aliasGroups(records, validIdentifier = identifier) {
  // Connected components, not the number of records: PYSEC/GHSA mirrors often
  // describe the same CVE. Related IDs are deliberately not equivalences.
  const groups = [];
  for (const r of records) {
    if (!validIdentifier(r.id) || !Array.isArray(r.aliases || []) || (r.aliases || []).some(a => !validIdentifier(a))) throw new Error('unsupported_advisory_identity');
    const ids = new Set([r.id, ...(r.aliases || [])]);
    const members = [r];
    for (let i = groups.length - 1; i >= 0; i--) {
      if ([...groups[i].ids].some(id => ids.has(id))) {
        groups[i].ids.forEach(id => ids.add(id));
        members.push(...groups[i].members); groups.splice(i, 1);
      }
    }
    groups.push({ids, members});
  }
  return groups.map(g => ({ids: [...g.ids].sort(), members: g.members.sort((a, b) => a.id.localeCompare(b.id))}));
}

export function indexedPyPIReport(spec, release, index, evidence, input) {
  // Both indexes distribute OSV data. Their agreement verifies the transport,
  // not an independently authored risk judgment. No external detail/range/CNA
  // result is fabricated when the full per-record path exceeds its budget.
  const records = release.vulnerabilities;
  if (!Array.isArray(records) || records.length <= 24 || records.length > 128) throw new Error('unsupported_large_pypi_index');
  for (const r of records) {
    if (!identifier(r.id) || r.withdrawn !== null || r.source !== 'osv' ||
        r.link !== 'https://osv.dev/vulnerability/' + r.id ||
        typeof r.details !== 'string' || !r.details.trim() || r.details.length > 64000 ||
        !(r.summary === null || typeof r.summary === 'string' && r.summary.length <= 2000) ||
        !Array.isArray(r.aliases) || r.aliases.length > 64 || new Set(r.aliases).size !== r.aliases.length ||
        !Array.isArray(r.fixed_in) || r.fixed_in.length > 64 ||
        r.fixed_in.some(v => typeof v !== 'string' || v.length > 128)) throw new Error('invalid_large_pypi_record');
  }
  // PyPI's current OSV projection also carries BIT aliases. Preserve these
  // explicit identities without fetching or inventing Bitnami assessments.
  const groups = aliasGroups(records, pypiIdentifier);
  const issues = groups.map(g => {
    const preferred = g.members.find(r => GHSA.test(r.id)) || g.members[0];
    return {id: preferred.id, aliases: g.ids.filter(id => id !== preferred.id),
      category: 'advisory-information', severity: null,
      severity_source: 'Not published in the PyPI JSON advisory projection; no severity inferred',
      title: preferred.summary, description: preferred.details,
      source: preferred.link,
      records: g.members.map(r => ({id:r.id, aliases:r.aliases, summary:r.summary,
        details:r.details, fixed_in:r.fixed_in, source:r.source, link:r.link, withdrawn:r.withdrawn})),
      fixed_in_scope: 'Verbatim publisher-listed fixed releases from each record; no single upgrade target or patch verification inferred',
      applicability: 'Indexed for this PEP 440-equivalent release by agreeing deps.dev and PyPI indexes; published affected ranges, installation, reachability and exploitability were not independently checked'};
  }).sort((a,b) => a.id.localeCompare(b.id));
  return {intent:'SECURITY_REVIEW_GENERAL', status:'partial', verdict:'Needs changes',
    vulnerability_count:groups.length, issues,
    summary:`${spec.name}==${spec.version}: ${groups.length} distinct published advisory identities across ${records.length} records indexed for this release by agreeing deps.dev and PyPI indexes. This partial direct-package report preserves published descriptions, aliases and fixed-release lists, but does not independently assess affected ranges, installed applicability, severity or exploitability.`,
    model:null, confidence:null, as_of:new Date().toISOString(), review_input:input, package:spec,
    source_evidence:evidence,
    coverage:{scope:`One exact PyPI ${pypiReleaseKind(spec)}; bounded large-index native advisory projection`,
      advisory_record_count:records.length, indexed_ids:index.advisoryKeys.map(a=>a.id).sort(),
      count_basis:'Connected components of explicit PyPI OSV id/aliases; agreeing release indexes, not installed-system vulnerability count',
      index_agreement:true, index_publishers_independent:false,
      verification_mode:'large-pypi-index-projection',
      published_pep440_membership_checked:false, individual_osv_records_fetched:false,
      cna_checks:'Not performed in this bounded native projection',
      independently_assessed_application:false, transitive_dependencies_reviewed:false,
      completeness_independently_established:false,
      release_identity:{requested:spec.version,deps_dev:index.versionKey.version,pypi:release.info.version,
        comparison:'PEP 440 version equivalence; original spellings retained'},
      issue_order:'Severity unavailable in source projection; stable identifier order, no risk ranking inferred',
      verdict_basis:'Needs changes denotes triage of indexed advisories, not assessed deployment vulnerability'},
    attribution:[
      {publisher:'GitHub Advisory Database contributors',license:'CC-BY-4.0',url:'https://github.com/github/advisory-database',
        modifications:'Selected source-authored fields from PyPI OSV transport; grouped explicit aliases, no risk labels generated'},
      {publisher:'PyPA Advisory Database contributors',license:'CC-BY-4.0',url:'https://github.com/pypa/advisory-database',
        modifications:'Selected source-authored fields from PyPI OSV transport; grouped explicit aliases'},
      {publisher:'Python Package Index',url:evidence[1].url,
        scope:'Factual release identity and OSV advisory transport; no package-description republication'},
      {publisher:'Google Open Source Insights (deps.dev)',license:'CC-BY-4.0 for generated index associations; upstream licences retained',
        url:'https://docs.deps.dev/api/v3/#data-sources'}],
    finding_validation:'Native source-index agreement and source projection only; no model-generated finding or safety label'};
}

export function createPackageReviewer(fetcher = (...args) => fetch(...args)) {
  const memo = new Map(), pending = new Map();
  let queue = Promise.resolve(), nextRequestAt = 0;
  async function boundedWait(work, deadline) {
    let timer;
    try {
      return await Promise.race([work, new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('package_review_deadline')), Math.max(0, deadline - Date.now()));
      })]);
    } finally { clearTimeout(timer); }
  }
  async function load(url, deadline) {
    const hit = memo.get(url);
    if (hit && hit.expires > Date.now()) return clone(hit.value);
    if (pending.has(url)) return clone(await boundedWait(pending.get(url), deadline));
    if (pending.size >= 48) throw new Error('package_source_capacity');
    const work = queue.catch(() => {}).then(async () => {
      let lastError;
      for (let attempt = 0; attempt < 2; attempt++) {
        try { return await readSource(url, deadline); }
        catch (error) {
          lastError = error;
          // One retry for transient transport/server failures only, still
          // inside the same serialized queue and total review deadline.
          // Semantic mismatches, JSON/UTF-8 errors, 4xx and redirects never retry.
          const transient = error.name === 'TimeoutError' || error.name === 'AbortError' ||
            /^package_source_http_(500|502|503|504)$/.test(error.message);
          if (attempt || !transient || deadline - Date.now() < 2000) throw error;
          await new Promise(resolve => setTimeout(resolve, 400));
        }
      }
      throw lastError;
    });
    queue = work.then(() => {}, () => {});
    pending.set(url, work);
    work.finally(() => pending.delete(url)).catch(() => {});
    return clone(await boundedWait(work, deadline));
  }
  async function readSource(url, deadline) {
      await new Promise(resolve => setTimeout(resolve, Math.max(0, nextRequestAt - Date.now())));
      if (Date.now() >= deadline) throw new Error('package_review_deadline');
      const signal = AbortSignal.timeout(Math.min(6000, deadline - Date.now()));
      nextRequestAt = Date.now() + 120;
      const response = await fetcher(url, {method: 'GET', redirect: 'manual', signal,
        headers: {'user-agent': UA, accept: 'application/json'}});
      const contentType = response.headers.get('content-type') || '';
      const jsonType = contentType.includes('json') || ((url.startsWith('https://raw.githubusercontent.com/CVEProject/cvelistV5/') || url.startsWith('https://raw.githubusercontent.com/github/advisory-database/')) && contentType.startsWith('text/plain'));
      if (!response.ok || !jsonType) throw new Error('package_source_http_' + response.status);
      const reader = response.body?.getReader();
      if (!reader) throw new Error('package_source_missing_body');
      const chunks = []; let size = 0;
      const abort = () => { void reader.cancel(); };
      signal.addEventListener('abort', abort, {once: true});
      try {
        while (true) {
          signal.throwIfAborted();
          const {done, value} = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 2000000) throw new Error('package_source_too_large');
          chunks.push(value);
        }
        signal.throwIfAborted();
      } finally {
        signal.removeEventListener('abort', abort);
        await reader.cancel().catch(() => {});
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const part of chunks) {bytes.set(part, offset); offset += part.length;}
      const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
      const value = {data, evidence: {url, sha256: await sha(bytes), canonical_sha256: await sha(new TextEncoder().encode(JSON.stringify(sorted(data)))), fetched_at: new Date().toISOString()}};
      // Non-renewing success-only source cache; expose the original fetch time.
      if (memo.size >= 128) memo.delete(memo.keys().next().value);
      memo.set(url, {value: clone(value), expires: Date.now() + 60000});
      return value;
  }

  async function reviewPackage(spec, text) {
    const submitted = spec.submitted_record;
    // Keep caller publication metadata out of the independently checked package
    // identity and answer; retain only its verified digest and source receipt.
    spec = {system: spec.system, name: spec.name, version: spec.version};
    const evidence = [];
    const deadline = Date.now() + 18000;
    const source = async url => {const result = await load(url, deadline); evidence.push(result.evidence); return result.data;};
    const input = {sha256: await sha(new TextEncoder().encode(text)), encoding: 'UTF-8',
      unicode_characters: Array.from(text).length, line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true};
    try {
      if (submitted?.invalid) throw new Error(submitted.invalid);
      const npm = spec.system === 'NPM';
      if (!npm && spec.system !== 'PYPI') throw new Error('unsupported_package_system');
      const indexURL = `https://api.deps.dev/v3/systems/${npm ? 'npm' : 'pypi'}/packages/${encodeURIComponent(spec.name)}/versions/${encodeURIComponent(spec.version)}`;
      const releaseURL = npm ? `https://registry.npmjs.org/${encodeURIComponent(spec.name)}/${encodeURIComponent(spec.version)}` : `https://pypi.org/pypi/${encodeURIComponent(spec.name)}/${encodeURIComponent(spec.version)}/json`;
      const index = await source(indexURL);
      let submittedEvidence = null;
      if (submitted) {
        const digest = await sha(new TextEncoder().encode(JSON.stringify(sorted(submitted.record))));
        const receipt = evidence.find(e => e.url === indexURL && e.canonical_sha256 === digest);
        if (!receipt) throw new Error('submitted_package_record_disagreement');
        submittedEvidence = {canonical_sha256: digest, source_record: receipt,
          verification: 'All parsed fields equal the fetched deps.dev version record; object-key order and whitespace ignored; duplicate keys rejected',
          scope: 'One exact package publication, not installed applicability or transitive dependency review'};
      }
      const release = await source(releaseURL);
      if (index.versionKey?.system !== spec.system || (npm ? index.versionKey?.name : normalize(index.versionKey?.name || '')) !== spec.name ||
          (npm ? index.versionKey?.version !== spec.version : comparePEP440(index.versionKey?.version, spec.version) !== 0) ||
          (npm ? release.name : normalize(release.info?.name || '')) !== spec.name ||
          (npm ? release.version !== spec.version : comparePEP440(release.info?.version, spec.version) !== 0)) throw new Error('package_identity_disagreement');
      if (!Array.isArray(index.advisoryKeys) || (!npm && !Array.isArray(release.vulnerabilities))) throw new Error('missing_advisory_index');
      const ids = index.advisoryKeys.map(a => a.id).sort();
       if (ids.length > (npm ? 40 : 128) || new Set(ids).size !== ids.length || ids.some(id => !GHSA.test(id) && (npm || !PYSEC.test(id)))) throw new Error('unsupported_advisory_index');
       if (npm && ids.length > 12) {
         const body = await reviewLargeNpm(spec, index, evidence, input, source, npmAffected, aliasGroups);
         if (submittedEvidence) body.submitted_package_record = submittedEvidence;
         return body;
       }
      if (!npm) {
        const pypiIDs = release.vulnerabilities.map(v => v.id).sort();
        if (JSON.stringify(ids) !== JSON.stringify(pypiIDs)) throw new Error('advisory_index_disagreement');
        if (ids.length > 24) {
          const body = indexedPyPIReport(spec, release, index, evidence, input);
          if (submittedEvidence) body.submitted_package_record = submittedEvidence;
          return body;
        }
      }
      const records = [], primaryPublications = [];
      for (const id of ids) {
        const record = await source('https://api.osv.dev/v1/vulns/' + id);
        if (record.id !== id || record.withdrawn || typeof record.details !== 'string' || !record.details.trim() || !Array.isArray(record.affected) ||
            !record.affected.some(a => a.package?.ecosystem === (npm ? 'npm' : 'PyPI') && (npm ? a.package.name : normalize(a.package.name || '')) === spec.name) ||
            (GHSA.test(id) && record.database_specific?.github_reviewed !== true)) throw new Error('advisory_record_mismatch');
        // Both indexes distribute OSV; this is transport agreement, not a second
        // independently authored vulnerability assessment. Missing extra aliases
        // may enrich an identity only through a common explicit ID.
        if (npm) {
          const url = primaryURL(record, spec), primary = await source(url);
          if (primary.id !== id || primary.withdrawn || primary.database_specific?.github_reviewed !== true ||
              primary.details !== record.details || primary.summary !== record.summary ||
              JSON.stringify(sorted(primary.database_specific)) !== JSON.stringify(sorted(record.database_specific)) ||
              JSON.stringify([...(primary.aliases || [])].sort()) !== JSON.stringify([...(record.aliases || [])].sort()) ||
              JSON.stringify(sorted(affectedProjection(primary, spec))) !== JSON.stringify(sorted(affectedProjection(record, spec)))) throw new Error('primary_osv_record_disagreement');
          if (!npmAffected(record, spec) || !npmAffected(primary, spec, true)) throw new Error('npm_affected_range_disagreement');
          primaryPublications.push({id: primary.id, source: url, summary: primary.summary, details: primary.details,
            aliases: primary.aliases || [], affected: primary.affected, severity: primary.severity || [],
            database_specific: primary.database_specific, modified: primary.modified, published: primary.published});
        } else {
          const pypi = release.vulnerabilities.find(v => v.id === id);
          if (pypi.withdrawn || typeof pypi.details !== 'string' || pypi.details !== record.details ||
              !Array.isArray(pypi.aliases) || pypi.aliases.some(a => !(record.aliases || []).includes(a))) throw new Error('pypi_osv_record_disagreement');
          if (!pypiAffected(record, spec)) throw new Error('pypi_affected_range_disagreement');
        }
        records.push(record);
      }
      const groups = aliasGroups(records, npm ? identifier : pypiIdentifier);
      const cveIDs = [...new Set(groups.flatMap(g => g.ids.filter(id => CVE.test(id))))].sort();
      // The small PyPI path already permits 24 indexed records. Permit their
      // distinct published CVE identities too, within the unchanged 18s deadline
      // and serialized, success-only source cache. Large-index paths are separate.
      if (cveIDs.length > (npm ? 16 : 24)) throw new Error('too_many_cve_checks');
      const publications = [];
      for (const id of cveIDs) {
        const [, year, number] = id.split('-');
        const url = `https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/${year}/${number.slice(0, -3)}xxx/${id}.json`;
        const cna = await source(url);
        if (cna.cveMetadata?.cveId !== id || cna.cveMetadata?.state !== 'PUBLISHED') throw new Error('cve_publication_mismatch');
        publications.push({id, source: url, publisher: cna.containers?.cna?.providerMetadata?.shortName || null,
          descriptions: cna.containers?.cna?.descriptions || [], affected: cna.containers?.cna?.affected || [],
          scope: 'Published identity corroboration; CNA and advisory version statements remain separate, not reconciled'});
      }
      const issues = groups.map(group => {
        const preferred = group.members.find(r => GHSA.test(r.id)) || group.members[0];
        const severity = preferred.database_specific?.severity || 'UNKNOWN';
        return {id: preferred.id, aliases: group.ids.filter(id => id !== preferred.id), severity,
          severity_source: 'OSV record database_specific.severity; UNKNOWN means unavailable',
          title: preferred.summary || null, description: preferred.details,
          source: 'https://api.osv.dev/v1/vulns/' + preferred.id,
          records: group.members.map(r => ({id: r.id, aliases: r.aliases || [], summary: r.summary || null,
            details: r.details, affected: r.affected, severity: r.severity || [], database_specific: r.database_specific || {},
            references: r.references || [], modified: r.modified, published: r.published,
            source: 'https://api.osv.dev/v1/vulns/' + r.id})),
          applicability: npm ? 'Indexed by deps.dev for this exact npm release; published OSV SEMVER ranges and primary GitHub fields agree. Installation, reachability and exploitability not established' : 'Indexed for this PEP 440-equivalent release by deps.dev and PyPI; membership checked against published OSV ECOSYSTEM ranges or explicit versions. Installation, reachability and exploitability not established'};
      }).sort((a, b) => (rank[b.severity] || 0) - (rank[a.severity] || 0) || a.id.localeCompare(b.id));
      const names = issues.slice(0, 3).map(i => `${i.id}${i.title ? ': ' + i.title : ''}`).join('; ');
      return {intent: 'SECURITY_REVIEW_GENERAL', status: 'partial', verdict: groups.length ? 'Needs changes' : null,
        vulnerability_count: groups.length, issues,
        summary: npm ? `npm:${spec.name}@${spec.version}: ${groups.length} distinct published advisory identities indexed by deps.dev, with npm registry identity and primary GitHub/OSV affected-range checks${names ? '; ' + names : ''}. This partial direct-package review does not establish installed applicability or exploitability; zero indexed advisories is not a Secure verdict.` : `${spec.name}==${spec.version}: ${groups.length} distinct published advisory identities indexed for this exact release by deps.dev and PyPI${names ? '; ' + names : ''}. This is a partial direct-dependency review; source-specific version rules, installed applicability and exploitability are not independently established, and zero indexed advisories is not a Secure verdict.`,
        model: null, confidence: null, as_of: new Date().toISOString(), review_input: input,
        package: spec, source_evidence: evidence, cve_publications: publications,
        ...(submittedEvidence ? {submitted_package_record: submittedEvidence} : {}),
        ...(npm ? {primary_publications: primaryPublications} : {}),
        coverage: {scope: npm ? `One exact npm ${npmReleaseKind(spec)}; direct package only; bounded SEMVER ranges` : `One exact PyPI ${pypiReleaseKind(spec)}; direct package only; bounded PEP 440 version membership`, advisory_record_count: records.length,
          count_basis: npm ? 'Connected components of explicit OSV id/aliases, indexed by deps.dev and range/field checked against GitHub; not installed-system vulnerability count' : 'Connected components of explicit OSV id/aliases, corroborated by both release indexes; not installed-system vulnerability count',
          indexed_ids: ids, independently_assessed_application: false, transitive_dependencies_reviewed: false,
          verdict_basis: 'Needs changes denotes triage of indexed advisories; zero advisories leaves verdict null because absence from the indexes cannot establish Secure',
          index_agreement: npm ? null : true, index_publishers_independent: false, cna_checks: 'Published CVE identity only; may share authorship with GitHub',
          ...(!npm ? {published_pep440_membership_checked: true,
            release_identity: {requested: spec.version, deps_dev: index.versionKey.version, pypi: release.info.version, comparison: 'PEP 440 version equivalence; original spellings retained'},
            git_ranges_evaluated: false, completeness_independently_established: false} : {}),
          ...(npm ? {release_identity_agreement: true, primary_publication_agreement: true, published_semver_ranges_checked: true,
            range_type_comparison: 'For npm only, GitHub ECOSYSTEM and OSV SEMVER events compared under npm SemVer precedence; original types retained in each publication',
            advisory_index_sources: ['deps.dev'], completeness_independently_established: false} : {})},
        attribution: [
          {publisher: 'GitHub Advisory Database contributors', license: 'CC-BY-4.0', url: 'https://github.com/github/advisory-database', modifications: 'Selected records and fields; grouped explicit aliases; summaries use literal advisory titles'},
          ...(!npm ? [{publisher: 'PyPA Advisory Database contributors', license: 'CC-BY-4.0', url: 'https://github.com/pypa/advisory-database', modifications: 'Selected records and fields; grouped explicit aliases'}] : []),
          {publisher: 'Google Open Source Insights (deps.dev)', license: 'CC-BY-4.0 for generated index associations; upstream licences retained', url: 'https://docs.deps.dev/api/v3/#data-sources'},
          npm ? {publisher: 'npm registry', url: releaseURL, scope: 'Factual package/release identity only; registry metadata and package contents are not republished'} : {publisher: 'Python Package Index', url: releaseURL, scope: 'Factual release identity and OSV advisory transport, no package-description republication'},
          {publisher: 'CVE Program / MITRE and CNA contributors', license: 'CVE Terms of Use', url: 'https://www.cve.org/Legal/TermsOfUse', notice: 'Copyright © The MITRE Corporation. CVE data is provided AS IS; no warranty.', license_text: CVE_LICENSE}
        ], finding_validation: 'Source-index/publication checks only; no model-generated finding or safety label'};
    } catch (error) {
      // Do not preserve a semantic source mismatch as a warm-cache success.
      evidence.forEach(e => memo.delete(e.url));
      return {intent: 'SECURITY_REVIEW_GENERAL', status: 'unavailable', error: 'package_review_unavailable',
        reason: String(error.message), vulnerability_count: null, issues: [],
        summary: 'The exact-release source checks could not complete consistently; no vulnerability total or safety verdict was inferred.',
        model: null, confidence: null, as_of: new Date().toISOString(), review_input: input, package: spec, source_evidence: evidence};
    }
  }
  return async (spec, text) => projectPackageAnswer(await reviewPackage(spec, text), compareSemver, comparePEP440);
}
