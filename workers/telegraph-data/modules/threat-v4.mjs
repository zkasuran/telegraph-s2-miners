import { classify, ipv6 } from './threat-v2.mjs';
import { threatV3 } from './threat-v3.mjs';
import catalog from './malware-catalog.mjs';

const normalize=s=>String(s).normalize('NFKC').toLowerCase().trim();
const names=new Map();
for (const row of catalog.rows) {
  for (const name of new Set([row.name,...row.aliases,row.attack_id].map(normalize))) {
    const entries=names.get(name) || [];
    entries.push(row); names.set(name,entries);
  }
}

export function malwareMatch(raw) {
  const value=String(raw || '').trim();
  // Exact names/aliases and tightly bounded question wrappers, never arbitrary substring matches.
  const wrapped=value.match(/^(?:is|assess|check)\s+["']?(.+?)["']?(?:\s+(?:reported\s+as\s+)?malicious|\s+(?:a\s+)?(?:known\s+)?(?:malware|threat))(?:\s+in\s+public\s+threat-intelligence\s+feeds)?[?.!]?$/i);
  return names.get(normalize(value)) || (wrapped ? names.get(normalize(wrapped[1])) : null) || [];
}

export function embeddedIPv6(raw) {
  const c=classify(raw);
  return c.kind==='ip' && ipv6(c.value)!==null ? [c.value] : [];
}

function unknown(indicator,summary,extra={}) {
  return {intent:'THREAT_INTELLIGENCE_INDICATOR',indicator,indicator_type:'unknown',
    malicious:null,listed:null,verdict:'unknown',summary,confidence:0,coverage_complete:false,
    as_of:new Date().toISOString(),...extra};
}

export async function threatV4(raw,deps) {
  const c=classify(raw);
  // Preserve complete-IP validation, ambiguity errors and normalization metadata.
  if (c.kind==='ip' || c.input_error) return threatV3(raw,deps);
  if (!['url','hash','cve'].includes(c.kind)) {
    const matches=malwareMatch(raw);
    if (matches.length>1) return unknown(String(raw).trim(),
      'The supplied malware name matches multiple MITRE ATT&CK records; no unique verdict is asserted.',
      {source:'MITRE ATT&CK',attribution:catalog.license});
    if (matches.length===1) {
      const row=matches[0], timestamp=new Date().toISOString();
      return {intent:'THREAT_INTELLIGENCE_INDICATOR',indicator:String(raw).trim(),indicator_type:'malware',
        malicious:true,listed:true,verdict:'documented_malware',match_scope:'malware_name',
        summary:`${row.name} (${row.attack_id}) is documented as malware by MITRE ATT&CK. ${row.classification_evidence}. Source: ${row.url}. This identifies a malware name, not a file, host, infection, or current activity.`,
        threat:'documented malware',classification_evidence:row.classification_evidence,
        malware_name:row.name,aliases:row.aliases,attack_id:row.attack_id,
        stix_id:row.stix_id,record_modified_at:row.record_modified_at,platforms:row.platforms,
        is_family:row.is_family,confidence:.95,as_of:timestamp,current_activity:null,
        source:'MITRE ATT&CK',source_url:row.url,attribution:catalog.license,
        references:row.references,corroboration:row.corroboration,coverage_complete:false,
        freshness_basis:'Record modification and source retrieval dates are not new malware sightings.',
        evidence:[{source:catalog.source,sha256:catalog.source_sha256,stix_id:row.stix_id,
          observed_at:catalog.observed_at,record_modified_at:row.record_modified_at,status:'publisher_malware_record'}]};
    }
  }
  return threatV3(raw,deps);
}
