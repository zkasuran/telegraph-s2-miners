import { classify } from './threat-v2.mjs';
import { threatV5, normalizeInput } from './threat-v5.mjs';
import hashes from './eset-hashes.mjs';

const index = new Map();
for (const row of hashes.rows) {
  const rows = index.get(row.value) || [];
  rows.push(row); index.set(row.value, rows);
}

export async function threatV6(raw, deps) {
  const submitted = String(raw || '').trim();
  const value = normalizeInput(submitted), c = classify(value);
  // Preserve URL/CVE precedence: a hash in a URL path is not a file-hash query.
  if (c.kind !== 'hash') return threatV5(raw, deps);
  const tokens = [...new Set((value.match(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi) || []).map(s => s.toLowerCase()))];
  if (tokens.length > 1) return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:submitted, indicator_type:'unknown',
    malicious:null, listed:null, verdict:'unknown', confidence:0, coverage_complete:false,
    summary:'More than one file hash was supplied. Submit one exact indicator; no combined verdict is asserted.',
    as_of:new Date().toISOString()
  };
  const rows = index.get(c.value);
  if (!rows) return threatV5(raw, deps);
  const first = rows[0];
  return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:c.value, indicator_type:'hash',
    malicious:true, listed:true, verdict:'publisher_reported_malware_sample',
    match_scope:'exact_file_hash', hash_algorithm:first.hash_algorithm,
    summary:`${c.value} is listed by ESET as a sample indicator in ${first.report_name}. ` +
      `Exact ${first.hash_algorithm.toUpperCase()} match: ${first.source_url} (line ${first.source_line}). ` +
      'This is a publisher-reported historical file-hash indicator, not a claim of current activity or proof that a supplied file has these bytes. ' +
      'The source hash list does not supply a per-hash observation date; its retrieval time is not a new sighting.',
    threat:'publisher-reported malware sample indicator', report_name:first.report_name,
    source:hashes.source, source_url:first.source_url, source_line:first.source_line,
    attribution:hashes.attribution, license_url:hashes.license_url,
    confidence:.95, as_of:new Date().toISOString(), reported_at:null, first_seen:null,
    current_activity:null, coverage_complete:false,
    freshness_basis:'Exact immutable hash in a publisher report. No per-hash observation date or cross-algorithm sample linkage is inferred.',
    references:first.references, crosscheck:first.crosscheck,
    publisher_reports:rows,
    evidence:rows.map(r=>({source:r.source_url,sha256:r.source_sha256,source_line:r.source_line,
      observed_at:r.observed_at,status:'publisher_sample_hash_list',publisher_context:r.publisher_context})),
    ...(submitted !== c.value ? {submitted_indicator:submitted,
      input_normalization:'Extracted one exact file-hash token from the supplied input; hexadecimal case is normalized.'} : {})
  };
}
