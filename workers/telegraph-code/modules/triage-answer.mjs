// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// A standard primary answer projection. Every vulnerability fact is copied
// from the already-validated producer fields; no model or inferred fix/risk.
const normalize = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

export function firstSourceSentence(value, maxCharacters = 420) {
  const text = normalize(value);
  if (!text || typeof Intl.Segmenter !== 'function') return null;
  const first = [...new Intl.Segmenter('en', {granularity: 'sentence'}).segment(text)][0]?.segment.trim();
  // Omit instead of cutting a claim, version number, exception or negation.
  return first && first.length <= maxCharacters && /[.!?]["'\u2019\u201d)]*$/.test(first) ? first : null;
}

export function primaryTriageAnswer(body) {
  if (body.error) return null;
  const parts = [
    `${body.severity[0]}${body.severity.slice(1).toLowerCase()} severity: ${body.cve_id}, NVD primary CVSS v3.1 base score ${body.cvss_base_score.toFixed(1)}/10; vector ${body.cvss_vector}.`
  ];
  if (body.nvd_distribution?.status === 'community_mirror') {
    parts.push(`NVD assessment via FKIE community mirror synchronized ${body.nvd_distribution.synchronized_at}; direct API unavailable; mirror may lag NVD.`);
  }
  if (body.cve_program?.status === 'rejected') {
    parts.push('CVE Program marks the record REJECTED; this NVD score is historical evidence, not current applicability.');
  }
  // Lead with exploitation evidence and the dated forecast before long source
  // passages. Bounded readers must not miss these independent triage signals.
  const passage = value => {
    const text = normalize(value);
    return text && text.length <= 1800 ? text : null;
  };
   const kev = body.kev_catalog;
  if (kev?.status === 'listed') {
    parts.push(`CISA KEV: known exploited; added ${kev.date_added}.`);
    if (kev.known_ransomware_campaign_use === 'Known') parts.push('CISA reports known ransomware campaign use.');
    const action = passage(kev.required_action);
    if (action) parts.push(`CISA required action: ${action}`);
  } else if (kev?.status === 'not_listed') {
    parts.push('Not listed in fetched CISA KEV; this does not establish that exploitation is absent.');
    if (body.cisa_kev) parts.push('NVD reports a KEV listing; the sources disagree.');
  } else if (body.cisa_kev) {
    parts.push('NVD reports CISA KEV inclusion; direct catalog unavailable.');
    const action = passage(body.cisa_kev.required_action);
    if (action) parts.push(`NVD-reported CISA required action: ${action}`);
  } else {
    parts.push('Direct CISA KEV status unavailable; no exploitation verdict inferred.');
  }
  if (body.assessment_cross_check?.published_assessments?.some(m => m.comparison === 'differs')) {
    parts.push('Published CVSS assessments differ; NVD primary is retained.');
  }
  if (body.epss?.status === 'available') {
    parts.push(`FIRST EPSS ${body.epss.date}: next-30-day exploitation probability ${body.epss.probability} (0-1), percentile ${body.epss.percentile} (0-1); forecast, not CVSS or confirmed exploitation.`);
  } else {
    parts.push('FIRST EPSS unavailable; no probability inferred.');
  }
  // The primary projection must preserve the readable base metrics as well as
  // the coded vector. These are copied from NVD, not practical-exploitability or
  // asset-risk claims. Validate the complete group; do not fill missing metrics.
  const a = body.attack_conditions;
  const allowed = {
    attackVector: ['NETWORK', 'ADJACENT_NETWORK', 'LOCAL', 'PHYSICAL'],
    attackComplexity: ['LOW', 'HIGH'],
    privilegesRequired: ['NONE', 'LOW', 'HIGH'],
    userInteraction: ['NONE', 'REQUIRED'],
    scope: ['UNCHANGED', 'CHANGED'],
    confidentialityImpact: ['NONE', 'LOW', 'HIGH'],
    integrityImpact: ['NONE', 'LOW', 'HIGH'],
    availabilityImpact: ['NONE', 'LOW', 'HIGH']
  };
  if (a && Object.entries(allowed).every(([key, values]) => values.includes(a[key]))) {
    const label = key => a[key].toLowerCase().replace(/_/g, ' ');
    parts.push(`NVD base assessment: ${label('attackVector')} attack vector, ${label('attackComplexity')} attack complexity, privileges required ${label('privilegesRequired')}, user interaction ${label('userInteraction')}, scope ${label('scope')}.`);
    parts.push(`NVD base impacts: confidentiality ${label('confidentialityImpact')}, integrity ${label('integrityImpact')}, availability ${label('availabilityImpact')}.`);
  }
  // Preserve complete producer passages, including later fix versions, negations
  // and exploit prerequisites. The previous first-sentence-only projection lost
  // all three. Never synthesize a fix or select a sentence by a severity keyword.
  // Oversized passages stay in the detailed fields rather than being cut mid-claim.
   // A published fix and an operational mitigation may coexist. Do not discard
   // every workaround merely because the CNA supplied a solution. Copy complete
   // publisher passages, with a shared projection budget and explicit omissions.
   const publication = body.cve_program;
   const remediation = {solutions: [], workarounds: [], omitted: 0};
  if (publication?.status === 'published') {
    let remaining = 3600;
    for (const kind of ['solutions', 'workarounds']) {
      for (const value of publication[kind] || []) {
        const text = passage(value);
        if (!text || text.length > remaining) {
          remediation.omitted++;
          continue;
        }
        remediation[kind].push(text);
        remaining -= text.length;
      }
    }
     for (const solution of remediation.solutions) {
       parts.push(`CNA published solution (${publication.publisher || 'unspecified publisher'}): ${solution}`);
     }
   }
   const description = passage(body.description);
   if (description) parts.push(`NVD description: ${description}`);
   else if (body.description) parts.push('Full NVD description is in description; too long for this projection.');
   else if (publication?.status === 'published') {
     const description = passage(publication.descriptions?.[0]);
     if (description) parts.push(`CNA description (${publication.publisher || 'unspecified publisher'}): ${description}`);
   }
   if (publication?.status === 'published') {
    // The generic NVD description need not contain operational prerequisites.
    // Project whole publisher context, preserving alternatives and negations.
    // Exploitation reports remain attributed reports, separate from CISA KEV.
    let remaining = 3600;
    const contextPublisher = `${publication.publisher || 'unspecified publisher'}${publication.context_source_updated_at ? `; CNA updated ${publication.context_source_updated_at}` : ''}`;
    for (const [kind, label] of [['configurations', 'configuration conditions'], ['exploits', 'exploitation report']]) {
      let omitted = 0;
      for (const value of publication[kind] || []) {
        const text = passage(value);
        if (!text || text.length > remaining) {
          omitted++;
          continue;
        }
        parts.push(`CNA published ${label} (${contextPublisher}): ${text}`);
        remaining -= text.length;
      }
      if (omitted) parts.push(`${omitted} additional CNA ${kind} passage(s) remain in cve_program.${kind}; omitted from this bounded projection.`);
      const sourceOmitted = publication.context_coverage?.[kind]?.omitted;
      if (Number.isInteger(sourceOmitted) && sourceOmitted > 0) {
        parts.push(`${sourceOmitted} English CNA ${kind} passage(s) exceeded extraction limits or lacked usable text; consult the linked CVE Program publication.`);
      }
    }
  }
  for (const workaround of remediation.workarounds) {
    parts.push(`CNA published workaround (${publication.publisher || 'unspecified publisher'}): ${workaround}`);
  }
  if (remediation.omitted) {
    parts.push(`${remediation.omitted} additional CNA remediation passage(s) remain in published_remediation; omitted from this bounded projection.`);
  }
  parts.push('Published source evidence; asset applicability is not established. Complete version rules and assessment provenance are in detailed fields.');
  return parts.join(' ');
}
