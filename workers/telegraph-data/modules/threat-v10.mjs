import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV9 } from './threat-v9.mjs';
import actors from './attack-actors.mjs';

const actorKey = value => String(value).normalize('NFKC').toLowerCase().replace(/[^a-z\d]+/g, ' ').trim();
const exactActors = new Map();
for (const actor of actors.actors) {
  for (const key of new Set([actor.name, ...actor.aliases, actor.attack_id].map(actorKey))) {
    const rows = exactActors.get(key) || [];
    rows.push(actor); exactActors.set(key, rows);
  }
}

export function strictActorMatch(raw) {
  const value = normalizeInput(raw);
  const direct = exactActors.get(actorKey(value));
  if (direct) return direct;
  // The public on-chain template and established bounded request forms are supported.
  // Arbitrary prose, negation and unrelated entity names cannot become an identity.
  const wrapped = value.match(/^(?:is|assess|check)\s+["']?(.+?)["']?(?:\s+(?:reported\s+as\s+)?malicious|\s+(?:a\s+)?(?:known\s+)?(?:actor|intrusion\s+set|threat))(?:\s+in\s+public\s+threat-intelligence\s+feeds)?[?.!]?$/i);
  return wrapped ? exactActors.get(actorKey(wrapped[1])) || [] : [];
}

function unresolved(indicator, reason, extra = {}) {
  return {intent:'THREAT_INTELLIGENCE_INDICATOR', indicator, indicator_type:'unknown',
    malicious:null, listed:null, verdict:'unknown', summary:reason,
    confidence:0, coverage_complete:false, current_activity:null,
    as_of:new Date().toISOString(), ...extra};
}

export async function threatV10(raw, deps) {
  const submitted = String(raw || '').trim(), value = normalizeInput(raw), c = classify(value);
  // Count complete URL tokens before using the first URL's host. CVEs inside a
  // single URL remain path data and are deliberately not treated as CVE inputs.
  const urls = [...new Set(value.match(/\b(?:hxxps?|https?)(?::|\[:\])\/\/[^\s"'<>]+/gi) || [])];
  if (urls.length > 1) return unresolved(submitted,
    'More than one distinct URL was supplied. Submit one exact indicator; no URL or host was selected and no combined verdict is asserted.');
  if (c.kind !== 'url') {
    const cves = [...new Set((value.match(/\bCVE-\d{4}-\d{4,7}\b/gi) || []).map(s => s.toUpperCase()))];
    if (cves.length > 1) return unresolved(submitted,
      'More than one distinct CVE was supplied. Submit one exact indicator; no CVE was selected and no combined exploitation verdict is asserted.');
  }
  const previous = await threatV9(raw, deps);
  if (previous.indicator_type === 'actor' && previous.malicious === true && strictActorMatch(value).length !== 1) {
    return unresolved(submitted,
      'The input is not one exact MITRE ATT&CK actor name, alias or identifier in a supported question. Mentioning an actor in arbitrary or negated prose does not identify the subject; no verdict is asserted.',
      {source:'MITRE ATT&CK', attribution:actors.license,
       evidence:[{source:actors.source, observed_at:actors.observed_at, sha256:actors.source_sha256, status:'catalog_reference'}]});
  }
  // Preserve publisher status literals and dates without interpreting "online"
  // as present reachability, or last_online as the date the status changed.
  if (previous.records?.length && previous.malware && previous.source?.includes('Feodo Tracker')) {
    const row = previous.records[0];
    return {...previous, last_online:row.last_online ?? null, status_as_of:null,
      current_activity:null,
      status_basis:'Recorded Feodo Tracker status; the feed supplies no per-record status-change timestamp. last_online is a separate publisher date, not a current reachability check.',
      freshness_basis:'first_seen, last_online, feed retrieval and HTTP Last-Modified are distinct. No new sighting, current activity or status-change date is inferred.',
      summary:previous.summary + (row.last_online ? ` Feodo last_online: ${row.last_online}.` : ' Feodo supplies no last_online date.') +
        ' The record has no status-change timestamp; its recorded online/offline status does not verify current reachability.'};
  }
  return previous;
}
