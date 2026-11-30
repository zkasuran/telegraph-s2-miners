import catalog from './publisher-infrastructure.mjs';
import {canonicalHttpAuthority} from './threat-v11.mjs';

const index = new Map();
for (const row of catalog.rows) {
  const value = row.kind === 'url' ? canonicalHttpAuthority(row.value) : row.value;
  const key = row.kind + '\0' + value;
  const records = index.get(key) || [];
  records.push(row); index.set(key, records);
}

export function infrastructureRecords(c) {
  // Exact typed identities only. No domain suffix, URL-host, substring or
  // composite domain|ip inference from these historical publisher records.
  return index.get(c.kind + '\0' + (c.kind === 'url' ? canonicalHttpAuthority(c.value) : c.value)) || [];
}

export function enrichInfrastructure(previous, c) {
  if (c.input_error || previous.malicious === true || previous.indicator_type !== c.kind || !['ip','domain','url'].includes(c.kind)) return previous;
  const records = infrastructureRecords(c);
  if (!records.length) return previous;
  const first = records[0];
  return {...previous, malicious:true, listed:true, verdict:'historically_publisher_reported_infrastructure',
    match_scope:'exact_publisher_indicator', current_activity:null, reported_at:null,
    summary:`Yes, historically reported. ESET identifies ${c.value} as "${first.role}" in "${first.event_name}" (event date ${first.event_date}). ` +
      `Exact source: ${first.source_url}#${first.source_pointer}. ` +
      `The publisher's to_ids flag is ${first.to_ids}; this is a historical report, not a present block recommendation, current ownership, infection, hosting or activity assessment. ` +
      'Event, record-update and retrieval dates are not new sightings. ' +
      (c.kind === 'url' ? 'Only the exact published URL is matched; its content was not fetched, and no other URL or parent domain inherits this report. ' : 'No unreported subdomain, URL, port or netblock inherits this report. ') +
      `Other checked-source assessment: ${previous.summary}`,
    threat:first.role, event_name:first.event_name, event_date:first.event_date,
    historical_infrastructure_reports:records,
    current_indicator_listed:previous.current_indicator_listed ?? previous.malicious,
    other_feed_assessment:{malicious:previous.malicious,source:previous.source,summary:previous.summary},
    source:[catalog.source,previous.source].filter(Boolean).join('; '),
    source_url:first.source_url, source_pointer:first.source_pointer,
    attribution:[previous.attribution,catalog.license].filter(Boolean).join('\n'), license_url:catalog.license_url,
    coverage_complete:false, confidence:.95,
    evidence:[...(previous.evidence || []),...records.map(row => ({source:row.source_url,
      source_pointer:row.source_pointer,sha256:row.source_sha256,observed_at:row.observed_at,
      event_date:row.event_date,source_record_timestamp:row.source_record_timestamp,
      first_seen:row.first_seen,last_seen:row.last_seen,to_ids:row.to_ids,status:'historical_publisher_infrastructure_report'}))],
    freshness_basis:'Historical literal publisher designation only. to_ids is retained, not interpreted as proof of present maliciousness. Attribute observation fields, event date, record timestamp and retrieval time have separate roles.'};
}
