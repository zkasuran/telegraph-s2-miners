// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Standalone published advisory lookup. No model, installed-version analysis,
// asset safety verdict, or synthesized vulnerability description.
const CVE = /^CVE-\d{4}-\d{4,19}$/i;
const GHSA = /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/i;
const MAX_BYTES = 2000000;
const TTL_MS = 60000;
const UA = 'Telegraph-CodeWire-security-advisory/1 (zkasuran; requested public advisory lookup; +https://github.com/zkasuran)';
const CREDIT = {
  name: 'GitHub Advisory Database contributors', license: 'CC-BY-4.0',
  source: 'https://github.com/github/advisory-database',
  terms: 'https://creativecommons.org/licenses/by/4.0/',
  modifications: 'Selected source fields, whitespace-normalized summary title, reciprocal identifier verification and computed advisory-identity count; descriptions and affected rules are not rewritten.',
  notice: 'No warranty or endorsement. Source-specific version statements are not reconciled into a patch recommendation.'
};

export function parseAdvisoryTarget(text) {
  const value = text.trim();
  if (CVE.test(value)) return value.toUpperCase();
  if (GHSA.test(value)) return 'GHSA-' + value.slice(5).toLowerCase();
  // Only an exact source URL qualifies; a CVE in code/prose must not replace
  // the requested code/system review with a different task.
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
  const prefixes = { 'github.com': '/advisories/', 'osv.dev': '/vulnerability/', 'nvd.nist.gov': '/vuln/detail/' };
  const prefix = prefixes[url.hostname];
  if (!prefix || !url.pathname.startsWith(prefix)) return null;
  const id = url.pathname.slice(prefix.length);
  if (CVE.test(id)) return id.toUpperCase();
  if (GHSA.test(id)) return 'GHSA-' + id.slice(5).toLowerCase();
  return null;
}

function cnaUrl(cve) {
  const [, year, number] = cve.split('-');
  return `https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/${year}/${number.slice(0, -3)}xxx/${cve}.json`;
}

function allowUrl(url) {
  return /^https:\/\/api\.osv\.dev\/v1\/vulns\/(?:CVE-[0-9-]+|GHSA-[a-z0-9-]+)$/.test(url) ||
    /^https:\/\/raw\.githubusercontent\.com\/CVEProject\/cvelistV5\/main\/cves\/\d{4}\/\d+xxx\/CVE-\d{4}-\d{4,19}\.json$/.test(url);
}

function orderedJson(value) {
  if (Array.isArray(value)) return value.map(orderedJson);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, orderedJson(value[key])]));
  return value;
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function readJson(response, signal) {
  // Official raw GitHub JSON files are served as text/plain. Fixed source
  // allowlisting and strict JSON/state validation still apply to those bytes.
  if (!response.ok || !/(?:json|^text\/plain\b)/i.test(response.headers.get('content-type') || '')) throw new Error('Public source unavailable');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Public source missing body');
  const chunks = [];
  let size = 0;
  const aborted = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', aborted, { once: true });
  try {
    while (true) {
      signal.throwIfAborted();
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error('Public source exceeds byte ceiling');
      chunks.push(value);
    }
    signal.throwIfAborted();
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
    return {data, sha256: await sha256(bytes),
      canonical_record_sha256: await sha256(new TextEncoder().encode(JSON.stringify(orderedJson(data))))};
  } finally {
    signal.removeEventListener('abort', aborted);
    await reader.cancel().catch(() => {});
  }
}

function validateOsv(record, id) {
  if (record?.id !== id || record.withdrawn || typeof record.modified !== 'string' || !Number.isFinite(Date.parse(record.modified)) ||
      !Array.isArray(record.aliases) || record.aliases.length > 200) throw new Error('Advisory identifier or state unverified');
  if (GHSA.test(id)) {
    if (record.database_specific?.github_reviewed !== true || typeof record.summary !== 'string' || !record.summary.trim() ||
        record.summary.length > 2000 || typeof record.details !== 'string' || !record.details.trim() || record.details.length > 32000 ||
        !Array.isArray(record.affected) || !record.affected.length || record.affected.length > 32 ||
        record.affected.some(a => !a?.package?.name || !a?.package?.ecosystem)) throw new Error('Licensed reviewed advisory shape unverified');
    const sources = [record.database_specific?.source, ...record.affected.map(a => a.database_specific?.source)].filter(Boolean);
    if (sources.some(s => typeof s !== 'string' || !s.startsWith('https://github.com/github/advisory-database/'))) {
      throw new Error('Advisory data licence unverified');
    }
  }
}

export function createAdvisoryReviewer(fetcher = (...args) => fetch(...args)) {
  const memo = new Map();
  const inflight = new Map();
  let lastRequestAt = 0;
  async function source(url, validate, deadline) {
    if (!allowUrl(url)) throw new Error('Unapproved public source');
    const hit = memo.get(url);
    if (hit && Date.now() >= hit.at && Date.now() - hit.at < TTL_MS) { validate(hit.data); return hit; }
    if (inflight.has(url)) return inflight.get(url);
    if (inflight.size >= 16) throw new Error('Public source capacity reached');
    const pending = (async () => {
      const delay = Math.max(0, lastRequestAt + 250 - Date.now());
      lastRequestAt = Date.now() + delay;
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error('Advisory review deadline exceeded');
      const signal = AbortSignal.timeout(Math.min(3500, remaining));
      const response = await fetcher(url, {method: 'GET', redirect: 'manual', signal,
        headers: {'user-agent': UA, accept: 'application/json'}});
      // An exact CVE can be outside OSV's indexed ecosystems. Only an actual
      // 404 at this fixed endpoint permits the CNA/NVD publication fallback;
      // outages, throttling, redirects and malformed records remain failures.
      if (response.status === 404 && /^https:\/\/api\.osv\.dev\/v1\/vulns\/CVE-\d{4}-\d{4,19}$/.test(url)) {
        await response.body?.cancel().catch(() => {});
        const error = new Error('Requested CVE not indexed by OSV');
        error.missingCveSource = {url, http_status: 404, fetched_at: new Date().toISOString()};
        throw error;
      }
      const result = await readJson(response, signal);
      const value = {...result, at: Date.now(), url};
      try { validate(result.data); }
      catch (error) { error.advisorySource = value; throw error; }
      if (memo.size >= 128) memo.delete(memo.keys().next().value);
      memo.set(url, value);
      return value;
    })();
    inflight.set(url, pending);
    try { return await pending; }
    finally { inflight.delete(url); }
  }
  return async function review(id) {
    const deadline = Date.now() + 11000;
    const first = await source('https://api.osv.dev/v1/vulns/' + id, r => validateOsv(r, id), deadline);
    const ghsaIds = GHSA.test(id) ? [id] : first.data.aliases.filter(a => typeof a === 'string' && GHSA.test(a));
    // Multiple reviewed records can represent one CVE but require a separate
    // alias-union interpretation. This path intentionally refuses ambiguity.
    if (ghsaIds.length !== 1) {
      const error = new Error('No unique licensed advisory alias');
      if (ghsaIds.length === 0) error.advisorySource = first;
      throw error;
    }
    const ghsa = ghsaIds[0];
    const selected = id === ghsa ? first : await source('https://api.osv.dev/v1/vulns/' + ghsa, r => validateOsv(r, ghsa), deadline);
    const record = selected.data;
    if (id !== ghsa && !record.aliases.includes(id)) throw new Error('Nonreciprocal CVE/GHSA alias');
    const cves = record.aliases.filter(a => typeof a === 'string' && CVE.test(a));
    if (cves.length !== 1) {
      const error = new Error('No unique CVE publication to cross-check');
      error.advisorySource = selected;
      throw error;
    }
    const cve = cves[0];
    const publication = await source(cnaUrl(cve), r => {
      if (r?.dataType !== 'CVE_RECORD' || r.cveMetadata?.cveId !== cve || r.cveMetadata.state !== 'PUBLISHED' ||
          !r.containers?.cna || !Array.isArray(r.containers.cna.descriptions)) throw new Error('CVE publication not corroborated');
    }, deadline);
    const cna = publication.data.containers.cna;
    const title = record.summary.replace(/\s+/g, ' ').trim();
    const sourceEvidence = [...new Map([first, selected, publication].map(s => [s.url, s])).values()]
      .map(s => ({url: s.url, sha256: s.sha256, canonical_record_sha256: s.canonical_record_sha256,
        canonical_encoding: 'UTF-8 JSON, recursively sorted object keys, original array order, ECMAScript number encoding',
        fetched_at: new Date(s.at).toISOString()}));
    const severity = typeof record.database_specific.severity === 'string' ? record.database_specific.severity : null;
    const count = new Set([record.id]).size; // One verified publication identity; aliases never count twice.
    return {
      intent: 'SECURITY_REVIEW', status: 'ok', verdict: 'Needs changes',
      vulnerability_count: count, reviewed_advisory_count: count,
      headline: `${ghsa} / ${cve}: ${title}`,
      summary: `Published advisory review: ${count} retrieved advisory identity, ${ghsa} / ${cve}${severity ? ' (' + severity + ' as reported by GitHub)' : ''}; ${title.replace(/[.!?]+$/g, '')}. This count describes the requested publication, not confirmed vulnerabilities in an installed system; source-specific descriptions, affected rules and references are included, while deployment applicability, exploitability and patch selection have not been established.`,
      issues: [{id: ghsa, aliases: record.aliases, category: 'advisory-information',
        title: record.summary, description: record.details, severity,
        severity_source: 'GitHub Advisory Database', cwe: record.database_specific.cwe_ids || [],
        source_severity: record.severity || [], affected: record.affected,
        references: record.references || [], published: record.published || null, modified: record.modified,
        source: selected.url, licence: 'CC-BY-4.0',
        applicability: 'No installed package version, codebase or deployment was supplied'}],
      cross_check: {cve_id: cve, publication_state: publication.data.cveMetadata.state,
        publisher: cna.providerMetadata?.shortName || publication.data.cveMetadata.assignerShortName || null,
        source: publication.url, source_updated_at: publication.data.cveMetadata.dateUpdated || null,
        identifier_agreement: true, descriptions: cna.descriptions, affected: cna.affected || [],
        solutions: cna.solutions || [], workarounds: cna.workarounds || [],
        note: 'CVE publication corroborates the identifier and publication state. Different wording and version statements are preserved separately, not harmonized; publication agreement is not necessarily independent authorship.'},
      coverage: {mode: 'standalone-published-advisory', requested_identifier: id,
        unique_count_basis: 'One retrieved GHSA publication identity after reciprocal alias and CVE publication checks; not an asset vulnerability total',
        installed_versions: 'not supplied', source_versions_reconciled: false,
        cve_distribution_note: 'Official CVE List V5 repository can lag CVE Services; fetched and publisher update timestamps are retained'},
      source: sourceEvidence.map(s => s.url), source_evidence: sourceEvidence,
      attribution: [CREDIT, {name: 'CVE Program and identified CNA publisher',
        notice: 'Copyright The MITRE Corporation.', terms: 'https://www.cve.org/Legal/TermsOfUse',
        license: 'MITRE hereby grants you a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute Common Vulnerabilities and Exposures (CVE™). Any copy you make for such purposes is authorized provided that you reproduce MITRE\'s copyright designation and this license in any such copy.',
        modifications: 'Selected verbatim CNA fields; identifier/publication-state check; no semantic patch reconciliation.'}],
      model: null, finding_validation: 'source projection and identifier checks only; no code or deployment analysis',
      confidence: 0.7, as_of: new Date().toISOString()
    };
  };
}
