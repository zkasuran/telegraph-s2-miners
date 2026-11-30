// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Published records only. Neither an installed-contract audit nor a safety label.
import {parseAdvisoryTarget, createAdvisoryReviewer} from './record-target.mjs';

export function createAuditPublication(fetcher = (...args) => fetch(...args)) {
  const review = createAdvisoryReviewer(fetcher);
  return async function auditPublication(text) {
    const id = parseAdvisoryTarget(text);
    if (!id) return null;
    const body = await review(id);
    if (body.status !== 'ok' || body.model !== null || body.issues?.length !== 1 ||
        !Array.isArray(body.source_evidence) || !body.source_evidence.length) {
      throw new Error('Published advisory verification incomplete');
    }
    const issue = body.issues[0];
    if (typeof issue.title !== 'string' || typeof issue.description !== 'string' ||
        !issue.description.trim() || !body.source_evidence.some(e => e.url === issue.source)) {
      throw new Error('Published advisory description unavailable');
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const scope = 'Published advisory only; no contract source, deployed bytecode or installed package version was audited. Applicability and source-specific version rules have not been reconciled.';
    return {
      intent: 'SMART_CONTRACT_AUDIT_GENERAL', status: 'ok',
      headline: body.headline,
      summary: `Published advisory ${issue.id}: ${issue.title}\n${scope}\n\n${issue.description}\n\nSource: ${issue.source}`,
      advisory_count: 1, advisories: structuredClone(body.issues),
      cross_check: structuredClone(body.cross_check),
      coverage: {...structuredClone(body.coverage), mode: 'published-advisory-reference',
        contract_audited: false, applicability_established: false},
      audit_input: {sha256: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''),
        encoding: 'UTF-8', unicode_characters: Array.from(text).length,
        line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true,
        kind: 'publication-reference'},
      summary_evidence: {source: issue.source, response_field: 'advisories.0.description',
        transformation: 'Complete verbatim published description, prefixed identifier/title/publication-only scope and suffixed source',
        description_verbatim: true},
      source: structuredClone(body.source), source_evidence: structuredClone(body.source_evidence),
      attribution: structuredClone(body.attribution), model: null,
      finding_attribution: 'published_record_only; no new audit findings',
      as_of: body.as_of
    };
  };
}
