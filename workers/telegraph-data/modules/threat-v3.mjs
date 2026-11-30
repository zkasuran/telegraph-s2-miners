import { classify, threatV2 } from './threat-v2.mjs';
import reports from './report-indicators.mjs';

// Dated, exact public report records. This index is not an active blocklist.
const index=new Map();
for (const row of reports.rows) {
  const key=row.kind+'\0'+row.value;
  const list=index.get(key) || [];
  list.push(row); index.set(key,list);
}

export function reportMatch(c) {
  const exact=index.get(c.kind+'\0'+c.value) || [];
  if (exact.length) return {rows:exact,scope:'exact_indicator'};
  // A cited domain record can assess a URL host; it must never claim the URL itself was observed.
  if (c.kind==='url') {
    const rows=index.get('domain\0'+c.host) || index.get('ip\0'+c.host) || [];
    if (rows.length) return {rows,scope:'url_host'};
  }
  return null;
}

export async function threatV3(raw,deps) {
  const c=classify(raw), match=reportMatch(c);
  if (!match) return threatV2(raw,deps);
  const current=c.kind==='hash' ? null : await threatV2(raw,deps);
  const now=new Date().toISOString();
  const history=match.rows.map(row=>({...row,alert_expired:row.expires_at ? Date.parse(row.expires_at+'T00:00:00Z')<=Date.now() : null}));
  const first=history[0], immutable=c.kind==='hash';
  const basis=match.scope==='url_host' ? `The host ${c.host}` : c.value;
  const dated=`${basis} is a reported indicator in ${first.report_name}, dated ${first.reported_at}: ${first.description}${first.threat ? ` (${first.threat})` : ''}. Source: ${first.source_url} (CSV line ${first.source_line}).`;
  const lifecycle=first.expires_at ? ` Its publisher alert expiration is ${first.expires_at}${first.alert_expired ? ' (expired)' : ''}.` : '';
  const freshness=immutable ? ' This is historical evidence for an immutable file hash; it does not show current deployment or activity.'
    : ' Historical infrastructure reports do not establish present ownership or activity.';
  const scoped=match.scope==='url_host' ? ' The exact URL was not reported or fetched.' : '';
  const currentSummary=current ? ` Current feed check: ${current.summary}` : '';
  return {...(current || {}),intent:'THREAT_INTELLIGENCE_INDICATOR',indicator:c.value,indicator_type:c.kind,
    malicious:true,listed:true,verdict:'historically_reported_malicious',
    summary:dated+lifecycle+freshness+scoped+currentSummary,threat:first.threat || first.description,
    confidence:.95,as_of:now,source:current ? `${current.source}; Microsoft MSTIC dated public reports` : 'Microsoft MSTIC dated public reports',
    source_url:first.source_url,attribution:[current?.attribution,reports.attribution].filter(Boolean).join(' '),
    match_scope:match.scope,reported_at:first.reported_at,first_seen:first.first_seen || null,
    alert_expires_at:first.expires_at,alert_expired:first.alert_expired,current_activity:null,
    current_indicator_listed:current?.malicious ?? null,
    freshness_basis:'Report dates and alert expiration are source fields; retrieval time is not a new sighting. Current activity is not inferred.',
    coverage_complete:false,historical_reports:history,
    evidence:[...(current?.evidence || []),...history.map(r=>({source:r.source_url,sha256:r.source_sha256,
      source_line:r.source_line,observed_at:r.observed_at,reported_at:r.reported_at,status:'dated_public_report'}))]};
}
