// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact public source identity and advisory projection, not generated findings.
// 2026-11-12: compare published affected/fixed revisions and primary patch spans.
import {CATALOG, CATALOG_SHA256} from './security-source-catalog.mjs';

async function sha256(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

function sourceInput(text) {
  if (!/```|~~~/.test(text)) return {source: text, start: 0, selection: 'whole-source'};
  const fences = [...text.matchAll(/^```[^\r\n]*(?:\r?\n|$)/gm)];
  if (fences.length !== 2 || !/^```(?:javascript|js)[ \t]*\r?\n$/i.test(fences[0][0]) ||
      !/^```[ \t]*(?:\r?\n|$)$/.test(fences[1][0]) || /~~~/.test(text)) return null;
  const start = fences[0].index + fences[0][0].length;
  const end = fences[1].index;
  const source = text.slice(start, end);
  if (!source || /```/.test(source) || /```/.test(text.slice(0, fences[0].index) + text.slice(end + fences[1][0].length))) return null;
  return {source, start, selection: 'single-explicit-javascript-fence'};
}

export async function reviewSecuritySource(text) {
  const input = sourceInput(text);
  if (!input) return null;
  const digest = await sha256(input.source);
  if (!Object.hasOwn(CATALOG, digest)) return null;
  const entry = structuredClone(CATALOG[digest]);
  const affected = entry.documented_affected_revision;
  const report = entry.report;
  const spans = affected ? entry.affected_source_spans.map(span => {
    const start = input.start + span.source_start_utf16;
    const end = input.start + span.source_end_utf16;
    return {...span, input_utf16: {start, end}, input_line: text.slice(0, start).split('\n').length};
  }) : [];
  const issue = {...report, category: 'published-source-advisory', source_spans: spans,
    count_scope: 'One published advisory associated with this exact affected source revision; deployed applicability not established',
    cvss_score: null, cvss_vector: null};
  const scope = 'Only this published advisory/source correspondence was checked; installed dependencies, reachability, exploitability and whole-system safety remain unestablished.';
  return {
    intent: 'SECURITY_REVIEW_GENERAL', status: 'partial', verdict: 'Needs changes',
    vulnerability_count: affected ? 1 : 0,
    issues: affected ? [issue] : [],
    resolved_advisories: affected ? [] : [{...report, resolution_scope: 'Source matches the publisher release outside this advisory\'s affected range, not a Secure verdict'}],
    summary: `Exact source matches ${entry.package}@${entry.version}/${entry.path}, the published ${affected ? 'affected' : 'fixed'} revision for ${report.id} ("${report.title}"), with ${affected ? '1' : '0'} documented affected-revision matches in this finite catalogue. ${scope}`,
    headline: `${affected ? 'Published affected source' : 'Published fixed source'}: ${report.id}`,
    coverage: {kind: 'exact-source-published-advisory-correspondence', complete_security_review: false,
      count_scope: 'Matches to documented affected source revisions in a finite catalogue, not an exhaustive vulnerability count',
      source_selection: input.selection, source_span_utf16: {start: input.start, end: input.start + input.source.length},
      outside_source_characters_utf16: text.length - input.source.length,
      installed_version_established: false, exploitability_established: false, catalogue_entries: Object.keys(CATALOG).length},
    source_verification: {status: 'exact_bytes_match', source_sha256: digest, catalogue_sha256: CATALOG_SHA256,
      package: entry.package, matched_source_version: entry.version, revision: entry.revision, path: entry.path,
      source_url: entry.source_url, tarball_url: entry.tarball_url, distribution_check: entry.source_distribution_check},
    revision_comparison: {affected_version: entry.affected_version, fixed_version: entry.fixed_version,
      affected_source_url: entry.affected_source_url, fixed_source_url: entry.fixed_source_url,
      historical_affected_source_spans: entry.affected_source_spans,
      primary_patch_urls: report.primary_patch_urls, changes: entry.source_changes,
      scope: 'Literal published release changes; unrelated edits can occur. Only historical affected-source spans were selected from advisory-linked patch removals or fix-insertion context, not inferred from a model.'},
    finding_validation: 'exact-source identity; literal reviewed-publication fields and primary patch line correspondence; no runtime inference',
    review_input: {sha256: await sha256(text), encoding: 'UTF-8', unicode_characters: Array.from(text).length,
      line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true},
    attribution: {source_code: entry.source_licence,
      advisory: {author: 'GitHub Advisory Database contributors', licence: 'CC-BY-4.0',
        licence_url: 'https://creativecommons.org/licenses/by/4.0/', source_url: report.source_repository_url,
        modifications: 'Selected literal advisory fields and added exact-source identity, range membership, source spans, count scope and release comparisons'}},
    model: null, confidence: null, as_of: new Date().toISOString()
  };
}
