// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Recognize exact official publication URLs; retain the existing source reviewer.
// 2026-11-10 g43: publisher repository report URLs, with fetched-reference checks.
// 2026-11-10 g44: complete GHSA JSON records require exact fetched-record equality.
// 2026-11-11 g46: complete CVE Program records use the same all-field verification.
import {parseAdvisoryTarget as previous, createAdvisoryReviewer as previousReviewer} from './source-summary.mjs';
const CVE = /^CVE-\d{4}-\d{4,19}$/i;
const GHSA = /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/i;
const normalize = id => CVE.test(id) ? id.toUpperCase() : GHSA.test(id) ? 'GHSA-' + id.slice(5).toLowerCase() : null;

// JSON.parse validates syntax but silently discards duplicate keys. Do not let a
// conflicting caller claim disappear during canonical-record verification.
export function uniqueJSONKeys(text) {
  const tokens = text.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]:,]|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g) || [];
  let at = 0;
  function value(depth) {
    if (depth > 64) throw new Error('Publication JSON nesting limit exceeded');
    const token = tokens[at++];
    if (token === '{') {
      const keys = new Set();
      if (tokens[at] === '}') { at++; return; }
      while (true) {
        const key = JSON.parse(tokens[at++]);
        if (typeof key !== 'string' || keys.has(key)) throw new Error('Duplicate publication JSON key');
        keys.add(key);
        if (tokens[at++] !== ':') throw new Error('Invalid publication JSON');
        value(depth + 1);
        const end = tokens[at++];
        if (end === '}') return;
        if (end !== ',') throw new Error('Invalid publication JSON');
      }
    }
    if (token === '[') {
      if (tokens[at] === ']') { at++; return; }
      while (true) {
        value(depth + 1);
        const end = tokens[at++];
        if (end === ']') return;
        if (end !== ',') throw new Error('Invalid publication JSON');
      }
    }
    if (token === undefined) throw new Error('Incomplete publication JSON');
  }
  value(0);
  if (at !== tokens.length) throw new Error('Trailing publication JSON');
}

export function parsePublicationRecordTarget(text) {
  if (typeof text !== 'string' || text.length > 20000 || !text.trimStart().startsWith('{')) return null;
  let record;
  try { record = JSON.parse(text); } catch { return null; }
  // CVE Program JSON identifies a publication, not a generic JSON system. Even
  // an incomplete/altered recognized record must fail exact source comparison
  // instead of falling through to generated findings. Only the fetched public
  // source determines publication state, descriptions and affected rules.
  if (record?.dataType === 'CVE_RECORD' && CVE.test(record.cveMetadata?.cveId)) {
    let invalid = null;
    try { uniqueJSONKeys(text); } catch (error) { invalid = error.message; }
    return {id: normalize(record.cveMetadata.cveId), record, invalid, kind: 'cve-program'};
  }
  // This route reviews an identified GHSA publication, never a generic JSON
  // configuration or package inventory. Full source equality is checked below.
  if (!record || !GHSA.test(record.id) || typeof record.summary !== 'string' ||
      typeof record.details !== 'string' || typeof record.modified !== 'string' ||
      !Array.isArray(record.affected) || !Array.isArray(record.references)) return null;
  let invalid = null;
  try { uniqueJSONKeys(text); } catch (error) { invalid = error.message; }
  return {id: normalize(record.id), record, invalid};
}

const ordered = value => Array.isArray(value) ? value.map(ordered) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, ordered(value[key])])) : value;
const canonicalHash = async record => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(JSON.stringify(ordered(record))))), b => b.toString(16).padStart(2, '0')).join('');

export function parseRepositoryReportTarget(text) {
  if (typeof text !== 'string') return null;
  const value = text.trim();
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password ||
      url.port || url.search || url.hash || url.href !== value) return null;
  const match = /^\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)\/security\/advisories\/(GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4})$/.exec(url.pathname);
  return match ? {id: match[3], url: value} : null;
}

export function createAdvisoryReviewer(fetcher = (...args) => fetch(...args)) {
  const review = previousReviewer(fetcher);
  return async (id, text) => {
    const submitted = parsePublicationRecordTarget(text);
    if (submitted && submitted.id !== id) throw new Error('Requested publication identifier mismatch');
    if (submitted?.invalid) throw new Error(submitted.invalid);
    const report = parseRepositoryReportTarget(text);
    if (report && report.id !== id) throw new Error('Requested report identifier mismatch');
    const body = await review(id);
    if (submitted) {
      const digest = await canonicalHash(submitted.record);
      const [, year, number] = id.split('-');
      const cnaURL = submitted.kind === 'cve-program'
        ? `https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/${year}/${number.slice(0, -3)}xxx/${id}.json` : null;
      const source = body.source_evidence?.find(e => e.canonical_record_sha256 === digest &&
        (cnaURL ? e.url === cnaURL :
         (e.url === 'https://api.osv.dev/v1/vulns/' + id ||
          /^https:\/\/raw\.githubusercontent\.com\/github\/advisory-database\/main\/advisories\/github-reviewed\/\d{4}\/\d{2}\/([^/]+)\/\1\.json$/.test(e.url))));
      // A CVE can have one reciprocally checked GHSA identity. Preserve that
      // published issue and its alias list rather than manufacture another issue
      // or count both distributions as two vulnerabilities.
      const issue = body.issues?.[0];
      const identity = issue?.id === id || (cnaURL && GHSA.test(issue?.id) && issue.aliases?.includes(id) &&
        body.coverage?.requested_identifier === id && body.cross_check?.cve_id === id &&
        body.cross_check?.publication_state === 'PUBLISHED');
      if (!source || body.reviewed_advisory_count !== 1 || body.vulnerability_count !== 1 ||
          body.issues?.length !== 1 || !identity) {
        throw new Error('Submitted publication JSON does not exactly match a fetched public source record');
      }
      body.coverage = {...body.coverage, source_selection: cnaURL ? 'complete-submitted-cve-program-json' : 'complete-submitted-ghsa-json',
        submitted_record_verification: 'All parsed fields equal one freshly retrieved publication; only whitespace and object-key order ignored'};
      body.submitted_record = {id, canonical_record_sha256: digest, source_record: source,
        verification: 'Exact canonical JSON equality with fetched source; duplicate keys rejected',
        scope: 'Publication identity and source facts only; no deployment applicability, exploitability or patch correctness established'};
    }
    if (!report) return body;
    // Do not fetch caller URLs or assume that a repository belongs to an ID.
    // The already-validated source record must link this exact publisher report.
    const issueIndex = body.issues?.findIndex(issue => issue.id === id);
    const issue = issueIndex >= 0 ? body.issues[issueIndex] : null;
    const referenceIndex = issue?.references?.findIndex(ref => ref?.url === report.url);
    if (!(referenceIndex >= 0) || !body.source_evidence?.some(e => e.url === issue.source)) {
      throw new Error('Requested repository report URL not corroborated by fetched advisory');
    }
    body.coverage = {...body.coverage, requested_report_url: report.url,
      report_url_verification: 'Exact URL in fetched advisory references; report contents not re-audited'};
    body.requested_report = {url: report.url, id, reference_field: `issues.${issueIndex}.references.${referenceIndex}.url`,
      source: issue.source, source_record: body.source_evidence.find(e => e.url === issue.source),
      verification: 'Fetched source references this exact URL; no repository ownership or deployment-safety inference'};
    return body;
  };
}

export function parseAdvisoryTarget(text) {
  const submitted = parsePublicationRecordTarget(text);
  if (submitted) return submitted.id;
  const old = previous(text);
  if (old) return old;
  const report = parseRepositoryReportTarget(text);
  if (report) return report.id;
  const value = text.trim();
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash || url.href !== value) return null;
  // Never fetch the caller's URL. These exact public record layouts select one
  // normalized identity, whose source/state/licence checks remain unchanged.
  if (url.hostname === 'api.osv.dev') {
    const match = /^\/v1\/vulns\/([^/]+)$/.exec(url.pathname);
    return match ? normalize(match[1]) : null;
  }
  if (url.hostname !== 'raw.githubusercontent.com') return null;
  const github = /^\/github\/advisory-database\/main\/advisories\/github-reviewed\/\d{4}\/(0[1-9]|1[0-2])\/([^/]+)\/([^/]+)\.json$/.exec(url.pathname);
  if (github) {
    if (github[2] !== github[3] || !GHSA.test(github[2])) return null;
    return normalize(github[2]);
  }
  const cna = /^\/CVEProject\/cvelistV5\/main\/cves\/(\d{4})\/(\d+xxx)\/(CVE-\d{4}-\d{4,19})\.json$/i.exec(url.pathname);
  if (!cna) return null;
  const id = normalize(cna[3]);
  const [, year, number] = id.split('-');
  // Reject a contradictory year/bucket rather than silently reviewing another
  // publication than the source URL identifies.
  return cna[1] === year && cna[2] === number.slice(0, -3) + 'xxx' ? id : null;
}
