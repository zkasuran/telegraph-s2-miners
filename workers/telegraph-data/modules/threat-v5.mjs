import { threatV4 } from './threat-v4.mjs';
import { classify } from './threat-v2.mjs';
import catalog from './malware-extension.mjs';
import { refangUrl } from './threat-input.mjs';

const key = s => String(s).normalize('NFKC').toLowerCase().trim();
const names = new Map();
for (const row of catalog.rows) {
  for (const name of new Set([row.name, ...row.aliases, row.attack_id].map(key))) {
    const list = names.get(name) || [];
    list.push(row); names.set(name, list);
  }
}

export function normalizeInput(raw) {
  let value = String(raw || '').trim();
  // Complete paired delimiters only; no arbitrary punctuation stripping from URLs.
  const pairs = [['"','"'], ["'","'"], ['`','`'], ['“','”'], ['‘','’']];
  for (const [left,right] of pairs) {
    if (value.length > 1 && value.startsWith(left) && value.endsWith(right)) {
      value = value.slice(left.length, -right.length).trim();
      break;
    }
  }
  // Refang only explicit URL scheme notation and host separators. Never visit an IOC.
  return refangUrl(value);
}

export function extensionMatch(raw) {
  const value = String(raw || '').trim();
  const wrapped = value.match(/^(?:is|assess|check)\s+["']?(.+?)["']?(?:\s+(?:reported\s+as\s+)?malicious|\s+(?:a\s+)?(?:known\s+)?(?:malware|threat))(?:\s+in\s+public\s+threat-intelligence\s+feeds)?[?.!]?$/i);
  return names.get(key(value)) || (wrapped ? names.get(key(wrapped[1])) : null) || [];
}

function malwareAnswer(row, indicator) {
  return {intent:'THREAT_INTELLIGENCE_INDICATOR', indicator, indicator_type:'malware',
    malicious:true, listed:true, verdict:'documented_malware', match_scope:'malware_name',
    summary:`${row.name} (${row.attack_id}) is documented as malware by MITRE ATT&CK. ${row.classification_evidence}. Source: ${row.url}. This identifies a malware name, not a file, host, infection, or current activity.`,
    threat:'documented malware', classification_evidence:row.classification_evidence,
    malware_name:row.name, aliases:row.aliases, attack_id:row.attack_id,
    stix_id:row.stix_id, record_modified_at:row.record_modified_at, platforms:row.platforms,
    is_family:row.is_family, confidence:.95, as_of:new Date().toISOString(), current_activity:null,
    source:'MITRE ATT&CK', source_url:row.url, attribution:catalog.license,
    references:row.references, corroboration:row.corroboration, coverage_complete:false,
    freshness_basis:'Record modification and source retrieval dates are not new malware sightings.',
    evidence:[{source:catalog.source, sha256:catalog.source_sha256, stix_id:row.stix_id,
      observed_at:catalog.observed_at, record_modified_at:row.record_modified_at, status:'publisher_malware_record'}]};
}

export async function threatV5(raw, deps) {
  const original = String(raw || '').trim(), value = normalizeInput(raw), c = classify(value);
  // Preserve URL/CVE/hash precedence: a malware name in a path is not that indicator.
  const matches = ['url','cve','hash'].includes(c.kind) ? [] : extensionMatch(value);
  let result;
  if (matches.length === 1) result = malwareAnswer(matches[0], value);
  else if (matches.length > 1) result = {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:value, indicator_type:'unknown',
    malicious:null, listed:null, verdict:'unknown', confidence:0, coverage_complete:false,
    summary:'The supplied name matches multiple publisher malware records; no unique verdict is asserted.',
    as_of:new Date().toISOString()
  };
  else result = await threatV4(value, deps);
  return value === original ? result : {...result, submitted_indicator:original,
    input_normalization:'Removed complete paired quoting and/or explicit defanged URL scheme/host notation; URL path and query were not changed by this normalization.'};
}
