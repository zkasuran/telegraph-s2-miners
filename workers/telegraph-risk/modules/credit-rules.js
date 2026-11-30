// Select published facts by topic. This never evaluates a private borrower file.
import data from './credit-rules-data.js';

export function creditRuleEvidence(subject, model) {
  if (!model || model.family !== 'FICO' || /\bUltraFICO\b/i.test(subject)) return null;
  // Unknown explicit versions and ambiguous/industry-specific claims retain
  // their abstention. Version-specific rules are never transferred to a scale.
  if (model.version && !model.documented) return null;
  const selected = data.rules.filter(rule => {
    if (rule.type && (model.type !== rule.type || !rule.versions.includes(model.version))) return false;
    return rule.conditions.every(pattern => new RegExp(pattern, 'i').test(subject));
  });
  if (!selected.length) return null;
  const evidence = selected.map(rule => rule.source_quote ? {
    rule_id: rule.id, model: `FICO Score ${model.version}`,
    source_quote: rule.source_quote, source_urls: rule.source_names.map(name => data.sources[name].url)
  } : {
    rule_id: rule.id, factor: rule.factor, published_weight_percent: rule.published_weight_percent,
    scope: 'Published general importance; individual factor importance can vary. Not an arithmetic score formula.',
    source_urls: rule.source_names.map(name => data.sources[name].url)
  });
  const weights = evidence.filter(rule => rule.factor);
  const quotes = evidence.filter(rule => rule.source_quote).map(rule => `${rule.model}: "${rule.source_quote}"`);
  if (weights.length) {
    quotes.push('FICO published factor importance: ' + weights.map(rule => `${rule.factor} ${rule.published_weight_percent}%`).join('; ') +
      '. Individual importance can vary; these weights do not calculate a borrower score.');
  }
  const sourceNames = [...new Set(selected.flatMap(rule => rule.source_names))];
  return {evidence, explanation: quotes.join(' '), sources: sourceNames.map(name => data.sources[name])};
}
