import {threatV15} from './threat-v15.mjs';
import {classify} from './threat-v2.mjs';
import {normalizeInput} from './threat-v5.mjs';
import actors from './attack-actors.mjs';
import base from './malware-catalog.mjs';
import extension from './malware-extension.mjs';
import additions from './malware-additions.mjs';
import complete from './attack-malware-complete.mjs';

// Reuse permitted publisher identities. A question wrapper does not create a label.
const key = value => String(value).normalize('NFKC').toLowerCase().trim();
const names = new Map();
for (const row of [...actors.actors, ...base.rows, ...extension.rows, ...additions.rows, ...complete.rows]) {
  for (const name of new Set([row.name, ...row.aliases, row.attack_id].map(key))) {
    const identities = names.get(name) || new Set();
    identities.add(row.attack_id); names.set(name, identities);
  }
}

export function nameQuestion(raw) {
  const value = normalizeInput(raw);
  const c = classify(value);
  // A named IOC inside a URL, hash, address or CVE is not a named actor/malware.
  if (c.input_error || c.kind !== 'actor') return null;
  const patterns = [
    [/^is\s+(.+?)\s+reported\s+as\s+malicious\s+in\s+(?:public\s+)?threat(?:-|\s+)intelligence\s+feeds[?.!]?$/i, 'reported_name'],
    [/^what\s+threat(?:-|\s+)intelligence\s+is\s+available\s+for\s+(.+?)[?.!]?$/i, 'name_intelligence'],
    [/^(?:assess|check)\s+the\s+threat(?:-|\s+)intelligence\s+for\s+(.+?)[?.!]?$/i, 'name_assessment']
  ];
  for (const [pattern, grammar] of patterns) {
    const match = value.match(pattern);
    if (!match) continue;
    const subject = normalizeInput(match[1]);
    const identities = names.get(key(subject));
    // No substring/fuzzy extraction, conjunction splitting, negation or unknown names.
    if (identities?.size === 1) return {subject, grammar, attack_id:[...identities][0]};
  }
  return null;
}

export async function threatV16(raw, deps) {
  const question = nameQuestion(raw);
  if (!question) return threatV15(raw, deps);
  const previous = await threatV15(question.subject, deps);
  // Preserve the established licensed verdict and full evidence, not a new classifier.
  if (previous.malicious !== true || !['actor', 'malware'].includes(previous.indicator_type) || previous.attack_id !== question.attack_id) {
    return threatV15(raw, deps);
  }
  return {...previous,
    summary: previous.summary + ' This assessment identifies a documented name only; it does not establish present activity, a host infection or an unseen file verdict.',
    current_activity:null,
    submitted_indicator:String(raw || '').trim(),
    input_normalization:'Extracted one exact publisher name, alias or ATT&CK identifier from a complete affirmative question; retained the existing sourced name assessment and evidence.',
    name_question:{grammar:question.grammar, subject:question.subject, attack_id:question.attack_id, scope:'documented_name_only'}
  };
}
