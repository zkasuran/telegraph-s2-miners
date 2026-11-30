import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV7 } from './threat-v7.mjs';
import records from './grandoreiro-records.mjs';

const index = new Map();
for (const row of records.rows) {
  const key = row.kind + '\0' + row.value;
  const rows = index.get(key) || [];
  rows.push(row); index.set(key, rows);
}

export async function threatV8(raw, deps) {
  const submitted = String(raw || '').trim(), value = normalizeInput(raw), c = classify(value);
  if (c.input_error) return threatV7(raw, deps);
  // Never substitute a name, path hash, CVE, or one hash from a multiple-hash request.
  if (c.kind === 'hash') {
    const tokens = new Set((value.match(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/gi) || []).map(s => s.toLowerCase()));
    if (tokens.size !== 1) return threatV7(raw, deps);
  }
  let matches = index.get(c.kind + '\0' + c.value);
  let scope = 'exact_indicator';
  if (!matches && c.kind === 'url') {
    matches = index.get('ip\0' + c.host);
    scope = 'url_host';
  }
  if (!matches) return threatV7(raw, deps);
  // Current feeds remain separate evidence, even when an old report says "malicious".
  const current = c.kind === 'hash' ? null : await threatV7(raw, deps);
  const first = matches[0];
  const subject = scope === 'url_host' ? `The host ${c.host}` : c.value;
  const dated = first.first_seen ? ` ESET's first-seen field is ${first.first_seen}.` :
    ' The source table supplies no per-hash sighting date.';
  return {
    ...(current || {}), intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:c.value,
    indicator_type:c.kind, malicious:true, listed:true, verdict:'historically_reported_malicious',
    match_scope:scope, summary:`Yes. ${subject} is an ESET-published ${first.campaign} indicator: ${first.role} ` +
      `Source: ${first.source_url} (line ${first.source_line}).${dated} ` +
      'This is historical source evidence; it does not establish current ownership, infection or activity.' +
      (scope === 'url_host' ? ' Only the host was reported; the exact URL and payload were not reported or fetched.' : '') +
      (current ? ` Current feed assessment: ${current.summary}` : ' A matching hash does not verify a supplied file has those bytes.'),
    threat:first.role, campaign:first.campaign, source:records.source + (current?.source ? '; ' + current.source : ''),
    source_url:first.source_url, source_line:first.source_line, source_commit:records.source_commit,
    first_seen:first.first_seen, reported_at:null, current_activity:null,
    ...(current ? {current_indicator_listed:current.malicious, current_feed_verdict:current.verdict} : {}),
    ...(first.hash_algorithm ? {hash_algorithm:first.hash_algorithm} : {}),
    historical_reports:matches, corroboration:first.corroboration,
    attribution:[current?.attribution,records.license].filter(Boolean).join('\n'), license_url:records.license_url,
    freshness_basis:'Publisher first-seen and source retrieval are distinct; no new sightings or current control are inferred.',
    coverage_complete:false, confidence:.95, as_of:new Date().toISOString(),
    evidence:[...(current?.evidence || []), ...matches.map(row => ({source:row.source_url,
      sha256:row.source_sha256, source_line:row.source_line, observed_at:row.observed_at,
      first_seen:row.first_seen, status:'historical_publisher_indicator'}))],
    ...(submitted !== c.value ? {submitted_indicator:submitted,
      input_normalization:'Preserved complete resource identity; removed complete paired quoting, restored explicit IP separator defanging, and normalized hexadecimal case only where applicable. URL path and query were not changed.'} : {})
  };
}
