// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// 2026-11-09 g35: bounded large npm indexes retain source-authored findings.
// No inferred safety, patch target, exploitability, CVSS score or risk category.
const GHSA = /^GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}$/;
const rank = {CRITICAL:4, HIGH:3, MODERATE:2, MEDIUM:2, LOW:1};
// Keep large reports parseable by bounded HTTP clients. The complete literal
// title, affected ranges and verification fields remain; long descriptions
// are disclosed literal excerpts with an integrity hash and full-source URL.
const DESCRIPTION_CHARACTERS = 600;
async function descriptionProjection(text) {
  const characters = Array.from(text);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return {text:characters.slice(0, DESCRIPTION_CHARACTERS).join(''),
    metadata:{kind:characters.length > DESCRIPTION_CHARACTERS ? 'literal_prefix_excerpt' : 'complete_literal_text',
      original_unicode_characters:characters.length,
      returned_unicode_characters:Math.min(characters.length, DESCRIPTION_CHARACTERS),
      complete_text_sha256:Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join(''),
      complete_text_location:'details at the record source URL'}};
}

export async function reviewLargeNpm(spec, index, evidence, input, source, affected, groupAliases) {
  const ids = index.advisoryKeys.map(a => a.id).sort();
  // At most 42 successful source reads (index + release + 40 OSV records).
  // Existing serialized pacing, byte ceilings, deadline and retry bounds apply.
  if (ids.length <= 12 || ids.length > 40 || new Set(ids).size !== ids.length || ids.some(id => !GHSA.test(id))) {
    throw new Error('unsupported_large_npm_index');
  }
  const records = [], membership = new Map(), descriptions = new Map();
  for (const id of ids) {
    const r = await source('https://api.osv.dev/v1/vulns/' + id);
    if (r.id !== id || r.withdrawn || r.database_specific?.github_reviewed !== true ||
        typeof r.details !== 'string' || !r.details.trim() || r.details.length > 64000 ||
        typeof r.summary !== 'string' || !r.summary.trim() || r.summary.length > 2000 ||
        !Number.isFinite(Date.parse(r.modified)) ||
        !Array.isArray(r.affected) || !r.affected.length || r.affected.length > 256 ||
        !Array.isArray(r.aliases || []) || (r.aliases || []).length > 64 ||
        !Array.isArray(r.severity || []) || (r.severity || []).length > 16 ||
        !(r.database_specific.severity === undefined || r.database_specific.severity === null ||
          typeof r.database_specific.severity === 'string' && r.database_specific.severity.length <= 32) ||
        !r.affected.some(a => a.package?.ecosystem === 'npm' && a.package?.name === spec.name)) {
      throw new Error('large_npm_record_mismatch');
    }
    // The index is a candidate set, never a substitute for version membership.
    // Do not turn a stale index, withdrawn record or unsupported range into zero.
    const matching = r.affected.filter(a => a.package?.ecosystem === 'npm' && a.package.name === spec.name);
    // Source coordinates need not all be SemVer. For example a published npm
    // ECOSYSTEM interval starts at "13.0"; do not invent a normalized boundary.
    // A matching supported interval proves membership in the union. Otherwise
    // an unsupported coordinate leaves this identity indexed-only, disclosed
    // individually, while an entirely supported negative is a hard mismatch.
    if (matching.some(a => !Array.isArray(a.ranges || []))) throw new Error('unsupported_semver_ranges');
    const unsupported = matching.flatMap(a => (a.ranges || []).filter(range => range.type !== 'SEMVER'));
    const supported = {...r, affected:matching.map(a => ({...a,
      ranges:(a.ranges || []).filter(range => range.type === 'SEMVER')}))};
    const matched = affected(supported, spec);
    if (!matched && !unsupported.length) throw new Error('large_npm_affected_range_disagreement');
    membership.set(id, {matched:matched ? true : null,
      basis:matched ? 'Exact release occurs in a supported OSV SEMVER interval or explicit versions list' :
        'deps.dev indexed identity; source ECOSYSTEM/GIT coordinates not evaluated or coerced into SemVer',
      unsupported_range_types:[...new Set(unsupported.map(range => range.type))].sort()});
    const urls = [...new Set(matching.map(a => a.database_specific?.source))];
    if (urls.length !== 1 || typeof urls[0] !== 'string' || !new RegExp(
      '^https://github\\.com/github/advisory-database/blob/main/advisories/github-reviewed/\\d{4}/(?:0[1-9]|1[0-2])/' + id + '/' + id + '\\.json$').test(urls[0])) {
      throw new Error('large_npm_publication_lineage_unverified');
    }
    records.push(r);
    descriptions.set(id, await descriptionProjection(r.details));
  }
  const groups = groupAliases(records);
  const issues = groups.map(group => {
    const r = group.members[0];
    return {id:r.id, aliases:group.ids.filter(id => id !== r.id),
      category:'advisory-information', severity:r.database_specific.severity ?? null,
      severity_source:'GitHub Advisory Database category distributed by OSV; null means unavailable',
      title:r.summary, description:descriptions.get(r.id).text,
      description_projection:descriptions.get(r.id).metadata, source_severity:r.severity || [],
      cwe:r.database_specific.cwe_ids || [], source:'https://api.osv.dev/v1/vulns/' + r.id,
      records:group.members.map(m => ({id:m.id, aliases:m.aliases || [], summary:m.summary,
        details:descriptions.get(m.id).text, details_projection:descriptions.get(m.id).metadata,
        affected:m.affected, severity:m.severity || [],
        database_specific:m.database_specific, references:m.references || [],
        range_membership:membership.get(m.id),
        modified:m.modified, published:m.published || null,
        source:'https://api.osv.dev/v1/vulns/' + m.id})),
      applicability:'Indexed by deps.dev for this exact npm release; individual range_membership reports supported SEMVER/explicit-version matches or indexed-only unresolved coordinates. Primary GitHub distribution, CVE publication, installation, reachability and exploitability not independently checked in this bounded large-index mode'};
  }).sort((a,b) => (rank[b.severity] || 0) - (rank[a.severity] || 0) || a.id.localeCompare(b.id));
  const names = issues.slice(0,3).map(i => i.id + ': ' + i.title).join('; ');
  const checked = records.filter(r => membership.get(r.id).matched === true).length;
  return {intent:'SECURITY_REVIEW_GENERAL', status:'partial', verdict:'Needs changes',
    vulnerability_count:groups.length, issues,
    summary:`npm:${spec.name}@${spec.version}: ${groups.length} distinct published advisory identities across ${records.length} records indexed by deps.dev, with npm registry identity and supported OSV version membership checked for ${checked}/${records.length} records${checked < records.length ? '; the remaining records have unevaluated source coordinates and are indexed-only' : ''}; ${names}. This bounded large-index partial review preserves published findings but does not separately corroborate primary GitHub/CVE publications or assess installation, exploitability, or a safe upgrade.`,
    model:null, confidence:null, as_of:new Date().toISOString(), review_input:input,
    package:spec, source_evidence:evidence,
    coverage:{scope:`One exact npm ${spec.version.includes('-') ? 'prerelease' : 'final release'}; bounded large-index OSV source projection`,
      verification_mode:'large-npm-osv-projection', advisory_record_count:records.length,
      description_projection:{scope:'Literal source prefixes only; complete titles and all indexed findings retained',
        maximum_unicode_characters:DESCRIPTION_CHARACTERS,
        complete_descriptions_in_response:records.every(r => descriptions.get(r.id).metadata.kind === 'complete_literal_text'),
        complete_description_sources:'Each record source URL; full-text SHA-256 and excerpt lengths supplied'},
      indexed_ids:ids, count_basis:'Connected components of explicit OSV id/aliases after exact-release SEMVER membership checks; not installed-system vulnerability count',
      advisory_index_sources:['deps.dev'], release_identity_agreement:true,
      individual_osv_records_fetched:true, published_semver_ranges_checked:checked === records.length,
      source_record_membership_checked_count:checked, indexed_only_record_count:records.length-checked,
      unsupported_source_coordinates_coerced:false,
      primary_publications_fetched:false, primary_publication_agreement:false,
      cna_checks:'Not performed in this bounded large-index source projection',
      index_publishers_independent:false, independently_assessed_application:false,
      transitive_dependencies_reviewed:false, completeness_independently_established:false,
      issue_order:'Published severity category descending; stable identifier order within a category; unavailable categories last',
      verdict_basis:'Needs changes denotes triage of indexed advisories, not assessed deployment vulnerability'},
    attribution:[
      {publisher:'GitHub Advisory Database contributors',license:'CC-BY-4.0',
        url:'https://github.com/github/advisory-database',
        terms:'https://creativecommons.org/licenses/by/4.0/',
        modifications:'Selected source-authored fields through OSV distribution; long descriptions are literal prefixes with full-source URLs, SHA-256 and length disclosure; grouped explicit aliases, checked npm version membership, ordered by published severity. No vulnerability description, safety label or CVSS value generated'},
      {publisher:'Google Open Source Insights (deps.dev)',license:'CC-BY-4.0 for generated index associations; upstream licences retained',
        url:'https://docs.deps.dev/api/v3/#data'},
      {publisher:'npm registry',url:evidence[1].url,scope:'Factual package/release identity only; registry metadata and package contents are not republished'}],
    finding_validation:'Source projection and exact-release membership only; no model-generated findings or safety verdict'};
}
