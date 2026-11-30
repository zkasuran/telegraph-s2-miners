// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Deterministic presentation of verified publication fields, not risk inference.
const severityLabels = new Set(['CRITICAL', 'HIGH', 'MODERATE', 'MEDIUM', 'LOW']);

function fixedEvents(issue, spec, compare) {
  const values = new Set(), fields = [];
  for (const [r, record] of issue.records.entries()) {
    for (const [a, affected] of (record.affected || []).entries()) {
      if (affected.package?.ecosystem !== (spec.system === 'NPM' ? 'npm' : 'PyPI') ||
          (spec.system === 'NPM' ? affected.package.name : affected.package.name.toLowerCase().replace(/[-_.]+/g, '-')) !== spec.name) continue;
      for (const [n, range] of (affected.ranges || []).entries()) {
        if (range.type !== (spec.system === 'NPM' ? 'SEMVER' : 'ECOSYSTEM')) continue;
        let lower = null;
        for (const [e, event] of range.events.entries()) {
          if (event.introduced !== undefined) lower = event.introduced;
          else {
            const kind = Object.keys(event)[0], upper = event[kind];
            // Only the closing fixed event of the interval containing this
            // request. A last_affected/limit/open interval is never a fix.
            if (kind === 'fixed' && lower !== null &&
                (lower === '0' || compare(spec.version, lower) >= 0) && compare(spec.version, upper) < 0) {
              values.add(upper);
              fields.push({response_field: `records.${r}.affected.${a}.ranges.${n}.events.${e}.fixed`,
                value: upper, source: record.source});
            }
            lower = null;
          }
        }
      }
    }
  }
  return {values: [...values].sort(compare), fields};
}

export function projectPackageAnswer(body, compareSemver, comparePEP440) {
  // Every source-backed package answer supplies the registered headline.
  // Errors and large/native projections keep their existing summary and scope.
  if (!body || body.model !== null || !body.package) return body;
  const spec = body.package;
  const label = spec.system === 'NPM' ? `npm:${spec.name}@${spec.version}` : `${spec.name}==${spec.version}`;
  body.headline = body.error ? `${label}: source checks unavailable` :
    `${label}: ${body.vulnerability_count} published advisory identities; partial direct-package review`;
  if (body.status !== 'partial' || !Array.isArray(body.issues) ||
      body.issues.length !== body.vulnerability_count || body.issues.length > 12 ||
      (spec.system === 'NPM' ? body.coverage?.published_semver_ranges_checked !== true :
        body.coverage?.published_pep440_membership_checked !== true)) return body;
  if (!body.issues.length) {
    // Zero records means no publication ranges were examined, not an
    // independently corroborated absence of vulnerabilities or a Secure label.
    if (spec.system !== 'NPM' || body.coverage.release_identity_agreement !== true) return body;
    body.coverage.primary_publication_count = 0;
    body.coverage.individual_affected_ranges_examined = false;
    body.summary_evidence = {revision: 'package-projection-v1',
      sources: body.source_evidence, count_field: 'vulnerability_count', package_field: 'package',
      modifications: 'Original zero-index summary retained; explicit zero publication/range examination scope added; no absence/safety inference',
      completeness_independently_established: false};
    return body;
  }
  const entries = [], evidence = [];
  const compare = spec.system === 'NPM' ? compareSemver : comparePEP440;
  for (const [index, issue] of body.issues.entries()) {
    if (typeof issue.title !== 'string' || !issue.title.trim() || issue.title.length > 300 ||
        !Array.isArray(issue.records) || !issue.records.length ||
        !body.source_evidence?.some(e => e.url === issue.source)) return body;
    const cves = (issue.aliases || []).filter(id => /^CVE-\d{4}-\d{4,19}$/.test(id));
    const fixed = fixedEvents(issue, spec, compare);
    const severity = severityLabels.has(issue.severity) ? [issue.severity] : [];
    entries.push(`${issue.title} (${[issue.id, ...cves, ...severity,
      ...(fixed.values.length ? ['published fixed boundary ' + fixed.values.join(', ')] : [])].join('; ')})`);
    evidence.push({issue_index: index, source: issue.source,
      title_field: `issues.${index}.title`, identifier_field: `issues.${index}.id`,
      alias_fields: cves.map(id => `issues.${index}.aliases.${issue.aliases.indexOf(id)}`),
      severity_field: severity.length ? `issues.${index}.severity` : null,
      fixed_boundaries: fixed.fields.map(f => ({...f, response_field: `issues.${index}.` + f.response_field}))});
  }
  const summary = `${label}: ${body.vulnerability_count} known advisory identities require triage: ${entries.join('; ')}. These are published source severities and advisory-specific fixed boundaries, not a verified upgrade; installed applicability and exploitability remain unassessed.`;
  // Preserve the existing summary rather than silently select a favorable
  // subset when a complete projection cannot fit the bounded answer.
  if (summary.length > 2100) return body;
  body.summary = summary;
  body.summary_evidence = {revision: 'package-projection-v1', entries: evidence,
    count_field: 'vulnerability_count', package_field: 'package',
    modifications: 'All verified issue titles, advisory IDs, CVE aliases, published severity and containing-interval fixed events in existing severity order; no generated facts or verdict',
    fixed_boundary_basis: 'Published closing fixed event for the requested version interval; not a universal patch recommendation',
    scope: 'Direct-package publication review; not installed applicability or exploitability'};
  return body;
}
