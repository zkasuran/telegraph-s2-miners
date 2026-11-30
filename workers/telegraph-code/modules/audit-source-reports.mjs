// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact-source publication projection; no generated findings or system verdict.
import {CATALOG, CATALOG_SHA256} from './audit-report-catalog.mjs';

export async function auditSourceReports(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const digest = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  if (!Object.hasOwn(CATALOG, digest)) return null;
  const entry = structuredClone(CATALOG[digest]);
  const report = entry.report;
  const publisher = report.publisher_crosscheck;
  const severityAttribution = publisher
    ? ` (GitHub Advisory Database; originating publisher: ${publisher.severity}${publisher.severity_agrees_with_distribution ? ', agrees' : ', classifications differ'}; ${publisher.url})`
    : '';
  const scope = 'Exact module source matches a published release with a security advisory. This is published-report evidence for this module, not a complete contract audit. Installed package version, dependencies, call paths, deployment state and exploitability are not established. This finite catalogue is not an exhaustive search for advisories.';
  return {
    intent: 'SMART_CONTRACT_AUDIT_GENERAL', status: 'ok',
    headline: `Published security advisory for exact source: ${report.title}`,
    summary: `${scope}\n\n${report.id}: ${report.title}\nPublished severity: ${report.severity}${severityAttribution}\n\n${report.description}\n\nSource: ${report.source_url}\nMatched module: ${entry.path} at ${entry.revision}\nSource spans: ${entry.source_spans.map(s => `${s.function} lines ${s.lines[0]}-${s.lines[1]}`).join('; ')}`,
    advisory_count: 1, advisories: [report],
    coverage: {mode: 'exact-source-published-report', contract_audited: false,
      module_bytes_verified: true, installed_package_version_established: false,
      applicability_established: false, exhaustive_advisory_search: false,
      catalogue_entries: Object.keys(CATALOG).length,
      source_distribution_check: 'Pinned GitHub source and separately fetched npm module agree byte-for-byte',
      report_distribution_check: 'GitHub and OSV title/description agree; distributions may share authorship'},
    audit_input: {sha256: digest, encoding: 'UTF-8', unicode_characters: Array.from(text).length,
      line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true, kind: 'inline-source'},
    source_verification: {status: 'exact_bytes_match', publisher: entry.publisher,
      package: entry.package, matched_release: entry.matched_release, revision: entry.revision,
      path: entry.path, source_url: entry.source_url, source_sha256: digest,
      catalog_sha256: CATALOG_SHA256, finding_validation: 'published_report_only'},
    source_spans: entry.source_spans,
    release_source_changes: {original_revision: entry.revision, patched_revision: entry.patched_revision,
      patched_release: entry.patched_release, patched_source_url: entry.patched_source_url,
      scope: 'Raw source changes between these releases, including unrelated edits; not all differences are asserted to fix the advisory.',
      changes: entry.release_source_changes},
    summary_evidence: {description_verbatim: true, source: report.source_url,
      transformation: 'Complete published description prefixed with scope, identifier/title/severity and suffixed with source identity/spans'},
    source: [entry.source_url, report.source_url], source_evidence: entry.source_evidence,
    attribution: {source: entry.source_license, report: entry.report_license},
    model: null, confidence: null,
    finding_attribution: 'published_record_only; no model-generated audit findings',
    as_of: new Date().toISOString()
  };
}
