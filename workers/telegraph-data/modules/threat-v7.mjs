import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV6 } from './threat-v6.mjs';
import catalog from './malware-additions.mjs';

const key = s => String(s).normalize('NFKC').toLowerCase().trim();
const names = new Map();
for (const row of catalog.rows) {
  for (const name of new Set([row.name, ...row.aliases, row.attack_id].map(key))) {
    const matches = names.get(name) || [];
    matches.push(row); names.set(name, matches);
  }
}

export function addedMalwareMatch(raw) {
  const value = String(raw || '').trim();
  // Match exact publisher names/aliases or one tightly bounded question, never substrings.
  const wrapped = value.match(/^(?:is|assess|check)\s+["']?(.+?)["']?(?:\s+(?:reported\s+as\s+)?malicious|\s+(?:a\s+)?(?:known\s+)?(?:malware|threat))(?:\s+in\s+public\s+threat-intelligence\s+feeds)?[?.!]?$/i);
  return names.get(key(value)) || (wrapped ? names.get(key(wrapped[1])) : null) || [];
}

export async function threatV7(raw, deps) {
  const original = String(raw || '').trim(), value = normalizeInput(raw), c = classify(value);
  // Preserve complete input validation and resource identity. A name in an IOC is not that name's verdict.
  if (c.input_error || ['url', 'cve', 'hash', 'ip', 'domain'].includes(c.kind)) return threatV6(raw, deps);
  const matches = addedMalwareMatch(value);
  if (!matches.length) return threatV6(raw, deps);
  if (matches.length > 1) return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:original, indicator_type:'unknown',
    malicious:null, listed:null, verdict:'unknown', confidence:0, coverage_complete:false,
    summary:'The supplied name matches multiple publisher malware records; no unique verdict is asserted.',
    as_of:new Date().toISOString()
  };
  const row = matches[0];
  return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:value, indicator_type:'malware',
    malicious:true, listed:true, verdict:'documented_malware', match_scope:'malware_name',
    summary:`Yes. ${row.name} (${row.attack_id}) is documented as malware by MITRE ATT&CK. ` +
      `${row.classification_evidence}. Source: ${row.url}. ` +
      'This is a malware-name assessment, not verification of a file, host, infection or present activity.',
    threat:'documented malware', classification_evidence:row.classification_evidence,
    malware_name:row.name, aliases:row.aliases, attack_id:row.attack_id,
    stix_id:row.stix_id, record_modified_at:row.record_modified_at, platforms:row.platforms,
    is_family:row.is_family, confidence:.95, as_of:new Date().toISOString(), current_activity:null,
    source:'MITRE ATT&CK', source_url:row.url, attribution:catalog.license,
    references:row.references, corroboration:row.corroboration, coverage_complete:false,
    freshness_basis:'Record modification and source retrieval dates are not new malware sightings.',
    evidence:[{source:catalog.source, sha256:catalog.source_sha256, stix_id:row.stix_id,
      observed_at:catalog.observed_at, record_modified_at:row.record_modified_at, status:'publisher_malware_record'}],
    ...(value !== original ? {submitted_indicator:original,
      input_normalization:'Removed complete paired quoting; publisher name/alias lookup does not change URL path or query.'} : {})
  };
}
