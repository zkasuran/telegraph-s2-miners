import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV12 } from './threat-v12.mjs';
import catalog from './publisher-hashes-2026.mjs';

const index = new Map(catalog.rows.map(row => [row.value, row]));

export function publisherHashMatch(raw) {
  const value = normalizeInput(raw), c = classify(value);
  // URL/CVE precedence and complete multi-indicator abstention remain intact.
  if (c.input_error || c.kind !== 'hash') return null;
  const tokens = new Set((value.match(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi) || []).map(s => s.toLowerCase()));
  return tokens.size === 1 ? index.get(c.value) || null : null;
}

export async function threatV13(raw, deps) {
  const row = publisherHashMatch(raw);
  if (!row) return threatV12(raw, deps);
  const submitted = String(raw || '').trim();
  return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:row.value, indicator_type:'hash',
    malicious:true, listed:true, verdict:'publisher_reported_file_indicator',
    match_scope:'exact_file_hash', hash_algorithm:row.hash_algorithm,
    summary:`Yes. ESET publishes the exact SHA-1 ${row.value} under Files in "${row.report_title}".` +
      (row.detection ? ` Detection: ${row.detection}. Description: ${row.description}` : '') +
      ` Source: ${row.source_url} (line ${row.source_line}). ` +
      'This is a historical publisher file indicator. The report supplies no per-file first_seen, last_seen or publication timestamp; repository modification and retrieval dates are not sightings. It does not establish present activity or verify the bytes of an unexamined file.',
    source:catalog.source, source_url:row.source_url, source_line:row.source_line,
    source_commit:row.source_commit, report_title:row.report_title,
    filename:row.filename, detection:row.detection, description:row.description,
    first_seen:null, last_seen:null, reported_at:null, current_activity:null,
    source_record_modified_at:row.source_record_modified_at,
    publisher_reports:[row], attribution:catalog.license_notice, license_url:catalog.license_url,
    freshness_basis:'The exact report line is the file observation. Source commit modification and retrieval dates are metadata, not new activity or per-file sighting dates.',
    evidence:[{source:row.source_url, sha256:row.source_sha256, source_line:row.source_line,
      observed_at:row.observed_at, source_record_modified_at:row.source_record_modified_at,
      first_seen:null, last_seen:null, status:'historical_publisher_file_indicator'}],
    coverage_complete:false, confidence:.95, as_of:new Date().toISOString(),
    ...(submitted !== row.value ? {submitted_indicator:submitted,
      input_normalization:'Extracted one exact hash token and normalized hexadecimal case; no URL resource or multiple hash input was selected.'} : {})
  };
}
