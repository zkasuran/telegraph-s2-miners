import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV8 } from './threat-v8.mjs';
import catalog from './attack-malware-complete.mjs';

const key = value => String(value).normalize('NFKC').toLowerCase().trim();
const index = new Map();
for (const row of catalog.rows) {
  for (const name of new Set([row.name, ...row.aliases, row.attack_id].map(key))) {
    const entries = index.get(name) || [];
    entries.push(row); index.set(name, entries);
  }
}

export function completeMalwareMatch(value) {
  const raw = String(value || '').trim();
  // Same bounded natural-language grammar as the established name handler.
  // No arbitrary alias substring extraction, prefix search or fuzzy matching.
  const wrapped = raw.match(/^(?:is|assess|check)\s+["']?(.+?)["']?(?:\s+(?:reported\s+as\s+)?malicious|\s+(?:a\s+)?(?:known\s+)?(?:malware|threat))(?:\s+in\s+public\s+threat-intelligence\s+feeds)?[?.!]?$/i);
  return index.get(key(raw)) || (wrapped ? index.get(key(wrapped[1])) : null) || [];
}

export async function threatV9(raw, deps) {
  const submitted = String(raw || '').trim();
  const value = normalizeInput(raw), classified = classify(value);
  // An IOC's path, host, hash or CVE must never become a malware-name verdict.
  // Preserve existing input validation and every established non-null assessment.
  const previous = await threatV8(raw, deps);
  if (classified.input_error || classified.kind !== 'actor' || previous.malicious !== null) return previous;
  const matches = completeMalwareMatch(value);
  if (!matches.length) return previous;
  if (matches.length !== 1) return {...previous,
    summary:'The exact name or alias matches multiple active MITRE ATT&CK malware records; no unique verdict is asserted.',
    coverage_complete:false};
  const row = matches[0];
  return {
    intent:'THREAT_INTELLIGENCE_INDICATOR', indicator:value, indicator_type:'malware',
    malicious:true, listed:true, verdict:'documented_malware', match_scope:'malware_name',
    summary:`Yes. ${row.name} (${row.attack_id}) is documented in MITRE ATT&CK Enterprise: ${row.classification_evidence}. ` +
      `Source: ${row.source_url}. Record modified ${row.record_modified_at}. ` +
      'This identifies a documented malware name, not a file, host, infection or present activity. The record modification date is not a new sighting.',
    malware_name:row.name, aliases:row.aliases, attack_id:row.attack_id,
    stix_id:row.stix_id, record_modified_at:row.record_modified_at,
    threat:'documented malware', classification_evidence:row.classification_evidence,
    platforms:row.platforms, is_family:row.is_family,
    source:'MITRE ATT&CK Enterprise', source_url:row.source_url,
    attribution:catalog.license, license_url:catalog.license_url,
    references:row.references, reported_at:null, current_activity:null,
    freshness_basis:'Source record modification and retrieval dates do not establish new malware sightings.',
    coverage_complete:false, confidence:.95, as_of:new Date().toISOString(),
    evidence:[{source:catalog.source, sha256:catalog.source_sha256, observed_at:catalog.observed_at,
      stix_id:row.stix_id, record_modified_at:row.record_modified_at, status:'publisher_malware_record'}],
    ...(submitted !== value ? {submitted_indicator:submitted,
      input_normalization:'Removed complete paired quoting and explicit defanged URL notation; malware names use exact normalized publisher lookup. URL paths and queries are not changed.'} : {})
  };
}
