// Original native quota request decoder; no counters or labels generated here.
const OPERATIONS = ['used', 'capacity', 'remaining', 'utilization', 'remaining_percent', 'reset'];

export function nativeOperation(question, declared, resource) {
  const hasRateLimit = /\brate[ _-]limit\b/i.test(question);
  const text = String(question || '').toLowerCase()
    .replace(/\bfor\s+resource\s+"[^"\n]+"/g, ' ')
    .replace(/\brate[ _-]limit\b/g, 'quota');
  if (/\b(?:since|between|yesterday|historical|average|mean|until|countdown)\b|\bper\s+(?:second|minute|hour)\b|\breset\s+in\s+(?:\d|a\s+(?:second|minute|hour)\b)/i.test(text))
    throw new Error('A quota snapshot supplies counters and an absolute UTC reset timestamp, not historical aggregates, request rates or relative countdowns.');
  if ((resource === 'graphql' && /\brequests?\b/.test(text)) ||
      (resource !== 'graphql' && /\bpoints?\b/.test(text)))
    throw new Error('The requested count unit conflicts with the source: GraphQL counts points; REST quota resources count requests.');

  const remaining = /\b(?:remaining|remains?|left|available|unused|headroom)\b/.test(text);
  const used = /\b(?:used|consumed)\b|\busage\s+(?:amount|count|in\s+(?:requests|points))\b/.test(text);
  const utilization = /\butili[sz]ation\b|\busage[ _-]*(?:percent|percentage)\b/.test(text);
  const percent = /\b(?:percent|percentage)\b|%/.test(text);
  const selected = [];
  if (percent || utilization) {
    if (remaining && (used || utilization)) throw new Error('Select a used percentage or a remaining percentage, not both.');
    if (remaining) selected.push('remaining_percent');
    else if (used || utilization) selected.push('utilization');
    else throw new Error('Name whether the requested percentage is used or remaining.');
  } else {
    if (remaining) selected.push('remaining');
    if (used) selected.push('used');
  }
  if (/\breset\b/.test(text)) selected.push('reset');
  if (/\b(?:capacity|limit|allowance|allowed|maximum|max)\b/.test(text)) selected.push('capacity');
  if (!selected.length && hasRateLimit && /\b(?:what is|report|show)\b/.test(text)) selected.push('capacity');
  if (declared !== undefined) selected.push(declared);
  const unique = [...new Set(selected)];
  if (unique.length !== 1 || !OPERATIONS.includes(unique[0]))
    throw new Error('Request exactly one unambiguous quota figure; conflicting operations are refused.');
  return unique[0];
}
