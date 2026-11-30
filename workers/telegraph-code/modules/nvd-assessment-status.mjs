// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Published source assessments are not substitutes for the canonical metric.
const clean = value => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 8000) : '';

export function missingPrimaryError(data, cve) {
  const matches = Array.isArray(data?.vulnerabilities) ? data.vulnerabilities.filter(v => v?.cve?.id === cve) : [];
  if (matches.length !== 1 || matches[0].cve.vulnStatus === 'Rejected') return null;
  const record = matches[0].cve;
  const metrics = Array.isArray(record.metrics?.cvssMetricV31) ? record.metrics.cvssMetricV31 : [];
  if (metrics.some(m => m?.source === 'nvd@nist.gov' && m?.type === 'Primary')) return null;
  const error = new Error('required_metric_unavailable');
  error.record = record;
  return error;
}

export function partialNvdTriage({cve, record, source, sourceStatus, fetchedAt, publication, epss, kev, attribution, cveLicense}) {
  const assessments = [];
  for (const [key, version] of [['cvssMetricV2', '2.0'], ['cvssMetricV30', '3.0'], ['cvssMetricV31', '3.1'], ['cvssMetricV40', '4.0']]) {
    for (const metric of (Array.isArray(record.metrics?.[key]) ? record.metrics[key] : []).slice(0, 16)) {
      const cvss = metric?.cvssData;
      if (cvss?.version !== version || typeof cvss.baseScore !== 'number' || !Number.isFinite(cvss.baseScore)
          || cvss.baseScore < 0 || cvss.baseScore > 10 || typeof cvss.vectorString !== 'string'
          || (version === '2.0' ? !cvss.vectorString.startsWith('AV:') : !cvss.vectorString.startsWith(`CVSS:${version}/`))
          || typeof metric.source !== 'string' || !['Primary', 'Secondary'].includes(metric.type)) continue;
      assessments.push({source: metric.source, type: metric.type, version, score: cvss.baseScore, vector: cvss.vectorString});
    }
  }
  const description = clean((Array.isArray(record.descriptions) ? record.descriptions : []).find(d => d?.lang === 'en')?.value);
  const secondary = assessments.find(m => m.source === 'nvd@nist.gov' && m.type === 'Secondary' && m.version === '3.1');
  const sentences = [`${cve}: the fetched NVD record has no NVD Primary CVSS v3.1 assessment. The requested cvss_base_score is unavailable and is omitted.`];
  if (secondary) sentences.push(`NVD reports a Secondary CVSS v3.1 assessment of ${secondary.score.toFixed(1)}/10; ${secondary.vector}. It is not relabelled as the requested Primary assessment.`);
  if (kev.status === 'listed') {
    sentences.push(`CISA KEV lists ${cve}, added ${kev.date_added}.`);
    if (kev.required_action) sentences.push(`CISA required action: ${kev.required_action}`);
  } else if (kev.status === 'not_listed') sentences.push('Not listed in the fetched CISA KEV catalog; this does not establish absence of exploitation.');
  if (publication.status === 'rejected') sentences.push('CVE Program marks this record REJECTED; the NVD record is historical source evidence.');
  return {
    intent: 'VULNERABILITY_TRIAGE', cve_id: cve,
    error: 'required_metric_unavailable', answer_produced: false,
    required_metric: {source: 'nvd@nist.gov', type: 'Primary', version: '3.1', status: 'absent'},
    summary: sentences.join(' '), description,
    source, source_http_status: sourceStatus, source_fetched_at: fetchedAt,
    source_updated_at: record.lastModified || null,
    source_status: {nvd: 'available', cve_program: publication.status, epss: epss.status, cisa_kev: kev.status},
    available_assessments: assessments,
    assessment_note: 'Attributed source assessments only. Versions and Primary/Secondary types are preserved. No substitute for the required metric or asset-specific risk verdict is supplied.',
    cve_program: publication, epss, kev_catalog: kev,
    attribution, cve_license: cveLicense,
    cvss_attribution: 'CVSS is owned by FIRST.Org, Inc. and used by permission. Published score and vector are supplied together.',
    data_attribution: 'National Vulnerability Database, National Institute of Standards and Technology (NIST). CVE information: Copyright The MITRE Corporation.',
    as_of: new Date().toISOString()
  };
}
