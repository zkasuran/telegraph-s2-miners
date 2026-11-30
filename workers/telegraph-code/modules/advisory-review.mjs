// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Reviewed-GHSA coverage repair. CVE-correlated answers use the downloaded code.
import {createAdvisoryReviewer as legacy, parseAdvisoryTarget} from './rollback-advisory-review.mjs';
export {parseAdvisoryTarget};
const GHSA = /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/;
const CVE = /^CVE-\d{4}-\d{4,19}$/;
const GO = /^GO-\d{4}-\d{4,19}$/;
const UA = 'Telegraph-CodeWire-public-GHSA-audit/1 (+https://github.com/zkasuran)';
const MAX_BYTES = 2000000;
const TTL = 60000;
const credit = {
  name: 'GitHub Advisory Database contributors', license: 'CC-BY-4.0',
  source: 'https://github.com/github/advisory-database',
  terms: 'https://creativecommons.org/licenses/by/4.0/',
  modifications: 'Selected verbatim source fields; whitespace-normalized title; computed advisory identity count; checked matching source distributions. No CVE is inferred from prose.',
  notice: 'No warranty or endorsement. Version rules remain source-specific; installed-system applicability is not established.'
};

const ordered = value => Array.isArray(value) ? value.map(ordered) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(k => [k, ordered(value[k])])) : value;
const hash = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  b => b.toString(16).padStart(2, '0')).join('');

export function createAdvisoryReviewer(fetcher = (...args) => fetch(...args)) {
  const original = legacy(fetcher);
  const memo = new Map(), inflight = new Map();
  let nextAt = 0;
  async function source(url) {
    if (!/^https:\/\/api\.osv\.dev\/v1\/vulns\/GHSA-[a-z0-9-]+$/.test(url) &&
        !/^https:\/\/raw\.githubusercontent\.com\/github\/advisory-database\/main\/advisories\/github-reviewed\/\d{4}\/\d{2}\/(GHSA-[a-z0-9-]+)\/\1\.json$/.test(url) &&
        !/^https:\/\/vuln\.go\.dev\/ID\/GO-\d{4}-\d{4,19}\.json$/.test(url)) {
      throw new Error('Unapproved advisory source');
    }
    const wait = Math.max(0, nextAt - Date.now());
    nextAt = Date.now() + wait + 350;
    if (wait) await new Promise(r => setTimeout(r, wait));
    const signal = AbortSignal.timeout(3500);
    const response = await fetcher(url, {method: 'GET', redirect: 'manual', signal,
      headers: {'user-agent': UA, accept: 'application/json'}});
    if (!response.ok || !/(?:application\/json|^text\/plain\b)/i.test(response.headers.get('content-type') || '')) {
      throw new Error(`Public advisory source unavailable: ${new URL(url).hostname} HTTP ${response.status}`);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Source body unavailable');
    const chunks = []; let size = 0;
    const cancel = () => { void reader.cancel().catch(() => {}); };
    signal.addEventListener('abort', cancel, {once: true});
    try {
      while (true) {
        signal.throwIfAborted();
        const part = await reader.read();
        if (part.done) break;
        size += part.value.length;
        if (size > MAX_BYTES) throw new Error('Source byte ceiling exceeded');
        chunks.push(part.value);
      }
      signal.throwIfAborted();
      const bytes = new Uint8Array(size); let offset = 0;
      for (const part of chunks) { bytes.set(part, offset); offset += part.length; }
      const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
      return {data, evidence: {url, sha256: await hash(bytes), fetched_at: new Date().toISOString(),
        canonical_record_sha256: await hash(new TextEncoder().encode(JSON.stringify(ordered(data)))),
        canonical_encoding: 'UTF-8 JSON, recursively sorted object keys, original array order, ECMAScript number encoding'}};
    } finally {
      signal.removeEventListener('abort', cancel);
      await reader.cancel().catch(() => {});
    }
  }
  async function noCve(id, previous) {
    const url = 'https://api.osv.dev/v1/vulns/' + id;
    // Reuse the actual bytes already parsed by the legacy path. Shape refusal
    // does not invalidate the fetched bytes; the complete checks below still run.
    const osv = previous?.url === url && Number.isFinite(previous.at) && Date.now() >= previous.at && Date.now() - previous.at < TTL
      ? {data: previous.data, evidence: {url, sha256: previous.sha256,
          canonical_record_sha256: previous.canonical_record_sha256,
          fetched_at: new Date(previous.at).toISOString(),
          canonical_encoding: 'UTF-8 JSON, recursively sorted object keys, original array order, ECMAScript number encoding'}}
      : await source(url);
    const r = osv.data;
    const aliases = r.aliases === undefined ? [] : r.aliases;
    if (r.id !== id || r.withdrawn || r.database_specific?.github_reviewed !== true ||
        !Array.isArray(aliases) || aliases.length > 200 || aliases.some(a => typeof a !== 'string') ||
        aliases.some(a => CVE.test(a)) || !Number.isFinite(Date.parse(r.modified)) ||
        typeof r.summary !== 'string' || !r.summary.trim() || r.summary.length > 2000 ||
        typeof r.details !== 'string' || !r.details.trim() || r.details.length > 64000 ||
        !Array.isArray(r.affected) || !r.affected.length || r.affected.length > 256 ||
        r.affected.some(a => !a?.package?.name || !a?.package?.ecosystem)) {
      throw new Error('Reviewed no-CVE advisory not verified');
    }
    const sources = [r.database_specific?.source, ...r.affected.map(a => a.database_specific?.source)].filter(Boolean);
    if (!sources.length || sources.some(s => typeof s !== 'string' ||
        !s.startsWith('https://github.com/github/advisory-database/'))) throw new Error('Advisory licence unverified');
    // The REST API returns 403 from the deployed Worker. Fetch the official,
    // CC-BY public repository distribution instead; never evade authentication.
    const repositoryUrls = [...new Set(sources.map(s => s.replace(
      'https://github.com/github/advisory-database/blob/main/',
      'https://raw.githubusercontent.com/github/advisory-database/main/')))];
    if (repositoryUrls.length !== 1 || !repositoryUrls[0].endsWith('/' + id + '/' + id + '.json')) {
      throw new Error('Unique reviewed repository source unverified');
    }
    const github = await source(repositoryUrls[0]), g = github.data;
    const githubAliases = g.aliases === undefined ? [] : g.aliases;
    if (g.id !== id || g.withdrawn || g.database_specific?.github_reviewed !== true ||
        !Number.isFinite(Date.parse(g.database_specific.github_reviewed_at)) ||
        !Number.isFinite(Date.parse(g.modified)) || !Array.isArray(githubAliases) ||
        githubAliases.some(a => typeof a !== 'string' || CVE.test(a)) ||
        g.summary !== r.summary || g.details !== r.details ||
        typeof r.database_specific.severity !== 'string' ||
        g.database_specific.severity !== r.database_specific.severity ||
        !Array.isArray(g.database_specific.cwe_ids) || !Array.isArray(r.database_specific.cwe_ids) ||
        JSON.stringify([...g.database_specific.cwe_ids].sort()) !== JSON.stringify([...r.database_specific.cwe_ids].sort())) {
      throw new Error('GitHub and OSV source fields disagree');
    }
    // OSV can add aliases from other databases to GitHub's authored record.
    // Do not discard them or pretend the two alias lists agree. Only an added
    // Go alias with a reciprocal public record is supported by this extension.
    const added = aliases.filter(a => !githubAliases.includes(a));
    if (githubAliases.some(a => !aliases.includes(a)) || added.length > 4 ||
        new Set(aliases).size !== aliases.length || new Set(githubAliases).size !== githubAliases.length ||
        added.some(a => !GO.test(a))) throw new Error('Source-specific aliases unverified');
    const corroborated = [];
    for (const alias of added) {
      const go = await source('https://vuln.go.dev/ID/' + alias + '.json'), record = go.data;
      if (record.id !== alias || record.withdrawn || !Number.isFinite(Date.parse(record.modified)) ||
          !Array.isArray(record.aliases) || !record.aliases.includes(id) ||
          record.aliases.some(a => typeof a !== 'string' || CVE.test(a))) {
        throw new Error('Go/GHSA alias not corroborated');
      }
      corroborated.push({alias, ghsa_id: id, aliases: record.aliases, source: go.evidence.url,
        identifier_agreement: true, review_status: record.database_specific?.review_status || null,
        evidence: go.evidence});
    }
    const title = r.summary.replace(/\s+/g, ' ').trim();
    const evidence = [osv.evidence, github.evidence, ...corroborated.map(c => c.evidence)];
    const aliasNote = corroborated.length
      ? '; OSV additionally reports ' + added.join(', ') + ', corroborated by reciprocal Go database records with their published review status and separate source-specific alias lists retained' : '';
    return {
      intent: 'SECURITY_REVIEW', status: 'ok', verdict: 'Needs changes',
      vulnerability_count: 1, reviewed_advisory_count: 1,
      headline: `${id}: ${title}`,
      summary: `Published advisory review: 1 retrieved advisory identity, ${id} (${r.database_specific.severity} as reported by GitHub Advisory Database via OSV); ${title.replace(/[.!?]+$/g, '')}. OSV and GitHub's public advisory repository corroborate the retrieved advisory and report no structured CVE alias; this count is not confirmed vulnerabilities in an installed system, and applicability and patch selection have not been established${aliasNote}.`,
      issues: [{id, aliases, category: 'advisory-information', title: r.summary,
        description: r.details, severity: r.database_specific.severity,
        severity_source: 'GitHub Advisory Database', cwe: r.database_specific.cwe_ids,
        source_severity: r.severity || [], affected: r.affected, references: r.references || [],
        published: r.published || null, modified: r.modified, source: osv.evidence.url,
        licence: 'CC-BY-4.0', applicability: 'No installed package version, codebase or deployment was supplied'}],
      cross_check: {cve_id: null, publication_state: null, source: github.evidence.url,
        identifier_agreement: true, source_fields_agree: ['summary', 'description', 'cwe', 'severity', ...(corroborated.length ? [] : ['aliases'])],
        ...(corroborated.length ? {alias_sets_agree: false, source_specific_aliases: {osv: aliases, github_repository: githubAliases},
          alias_corroboration: corroborated.map(({evidence, ...values}) => values)} : {}),
        severity_values: {osv_database: r.database_specific.severity, github_repository: g.database_specific.severity},
        severity_comparison: 'Exact database-category agreement; verbatim source values are retained.',
        cve_status: 'No structured CVE alias reported by the two fetched distributions',
        distribution: 'GitHub public advisory repository',
        note: 'OSV and GitHub distribute the same advisory database; this is corroborated distribution, not independent authorship or CVE publication verification. CVE-like text in prose is not an alias.'},
      coverage: {mode: 'standalone-published-advisory', requested_identifier: id,
        unique_count_basis: 'One retrieved reviewed GHSA identity; aliases do not count separately',
        installed_versions: 'not supplied', source_versions_reconciled: false, cve_publication_checked: false},
      source: evidence.map(e => e.url), source_evidence: evidence, attribution: [credit,
        ...(corroborated.length ? [{name: 'Go vulnerability database contributors', license: 'CC-BY-4.0',
          source: 'https://vuln.go.dev/', terms: 'https://github.com/golang/vulndb/blob/master/LICENSE',
          modifications: 'Selected verbatim aliases and checked reciprocal GHSA identity; no applicability or version-rule reconciliation.'}] : [])],
      model: null, finding_validation: 'source projection and identifier checks only; no code or deployment analysis',
      confidence: 0.7, as_of: new Date().toISOString()
    };
  }
  return async id => {
    const cached = memo.get(id);
    if (cached && Date.now() >= cached.at && Date.now() - cached.at < TTL) return structuredClone(cached.answer);
    if (inflight.has(id)) return structuredClone(await inflight.get(id));
    if (inflight.size >= 16) throw new Error('Advisory source capacity reached');
    // Single-flight covers the failed legacy lookup as well as corroboration.
    // Concurrent copies of one request must not multiply calls to public APIs.
    const pending = (async () => {
      // Preserve verified CVE answers exactly. Only source-shape failures may
      // enter the no-CVE path; a transport outage cannot become a conclusion.
      let previous;
      try { return await original(id); }
      catch (error) {
        if (!GHSA.test(id) || !['Advisory identifier or state unverified',
            'No unique CVE publication to cross-check', 'Licensed reviewed advisory shape unverified'].includes(error.message)) throw error;
        previous = error.advisorySource;
      }
      const answer = await noCve(id, previous);
      if (memo.size >= 128) memo.delete(memo.keys().next().value);
      // Reusing source bytes must not restart their freshness window.
      const at = Math.min(Date.now(), ...answer.source_evidence.map(e => Date.parse(e.fetched_at)));
      memo.set(id, {at, answer});
      return answer;
    })();
    inflight.set(id, pending);
    try {
      const answer = await pending;
      return structuredClone(answer);
    } finally { inflight.delete(id); }
  };
}
