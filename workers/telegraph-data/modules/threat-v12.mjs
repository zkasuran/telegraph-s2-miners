import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV11 } from './threat-v11.mjs';
import catalog from './ebury-records.mjs';
import additional from './publisher-misp-records.mjs';

const index = new Map(catalog.rows.map(row => [row.value, row]));
const additionalIndex = new Map(additional.rows.map(row => [row.value, row]));

export async function threatV12(raw, deps) {
  const previous = await threatV11(raw, deps);
  const submitted = String(raw || '').trim(), value = normalizeInput(raw), c = classify(value);
  // Preserve existing verdicts and URL/CVE precedence. Multiple hash inputs
  // cannot acquire a verdict for whichever token happens to occur first.
  if (previous.malicious !== null || c.kind !== 'hash' || c.input_error) return previous;
  const tokens = new Set((value.match(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi) || []).map(s => s.toLowerCase()));
  if (tokens.size !== 1) return previous;
  const originalRow = index.get(c.value);
  const row = originalRow || additionalIndex.get(c.value);
  if (!row) return previous;
  const sourceCatalog = originalRow ? catalog : additional;
  const designation = row.detections.length ? row.detections.join(', ') : row.publisher_labels.join('; ');
  return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:c.value, indicator_type:'hash',
    malicious:true, listed:true, verdict:'publisher_reported_malware_sample',
    match_scope:'exact_file_hash', hash_algorithm:row.hash_algorithm,
    summary:`Yes. ESET reports ${c.value} as ${designation} (${row.description}) in "${row.event_name}", event date ${row.event_date}. ` +
      `Exact ${row.hash_algorithm.toUpperCase()} source: ${row.source_url}#${row.source_pointer}. ` +
      (row.first_seen ? `Publisher first_seen: ${row.first_seen}. ` : 'No per-hash first_seen is supplied. ') +
      'This is a historical file-hash observation, not evidence of current activity or that an unexamined file has these bytes. Event, record-update and retrieval dates are not new sightings.',
    threat:'publisher-reported malware sample indicator', description:row.description,
    detections:row.detections, event_name:row.event_name, event_date:row.event_date,
    ...(row.publisher_labels ? {publisher_labels:row.publisher_labels, selection_rule:row.selection_rule} : {}),
    first_seen:row.first_seen, last_seen:row.last_seen, reported_at:null,
    current_activity:null, coverage_complete:false, confidence:.95, as_of:new Date().toISOString(),
    source:sourceCatalog.source, source_url:row.source_url, source_pointer:row.source_pointer,
    attribution:sourceCatalog.license, license_url:sourceCatalog.license_url,
    freshness_basis:'first_seen and last_seen are exact publisher attribute fields. The MISP event date and record timestamp have separate meanings; source retrieval is not an observation of malware activity.',
    publisher_reports:[row],
    evidence:[{source:row.source_url, sha256:row.source_sha256, observed_at:row.observed_at,
      source_pointer:row.source_pointer, event_uuid:row.event_uuid, object_uuid:row.object_uuid,
      attribute_uuid:row.attribute_uuid, event_date:row.event_date,
      source_record_timestamp:row.source_record_timestamp, first_seen:row.first_seen,
      last_seen:row.last_seen, status:'publisher_file_hash_observation'}],
    ...(submitted !== c.value ? {submitted_indicator:submitted,
      input_normalization:'Extracted one exact file-hash token; normalized hexadecimal case and complete paired quoting only.'} : {})
  };
}
