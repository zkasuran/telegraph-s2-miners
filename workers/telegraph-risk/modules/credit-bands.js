// Classify a request-stated integer using public intervals, never a bureau file.
import data from './credit-bands-data.js';

export function creditBandEvidence(subject, model, score) {
  if (!model || (model.version && !model.documented)) return null;
  const wantsBand = /\b(?:bands?|categor(?:y|ies)|classif\w*|ratings?|poor|fair|good|excellent|exceptional|prime)\b/i.test(subject);
  if (!score && !wantsBand) return null;
  let key = null, conditional = false;
  if (model.family === 'FICO' && model.type === 'base') key = 'fico_base';
  else if (model.family === 'FICO' && model.type === null && model.version === null) {
    key = 'fico_base'; conditional = true;
  } else if (model.family === 'VantageScore' && model.type === 'generic') {
    if (['3', '3.0', '4', '4.0'].includes(model.version)) key = 'vantage_modern';
    else if (model.version === null) { key = 'vantage_modern'; conditional = true; }
  }
  if (!key) return null;
  const table = data.tables[key];
  const scale = key === 'fico_base' ? 'base FICO (300-850)' : 'VantageScore 3.0/4.0 (300-850)';
  const sources = key === 'fico_base' ? [data.sources.fico_bands, data.sources.experian_bands]
    : [data.sources.experian_bands, data.sources.capitalone_bands];
  const band = score && Number.isInteger(score.value)
    ? table.find(row => score.value >= row.minimum && score.value <= row.maximum) : null;
  // Do not round decimals, assign out-of-scale bands, or treat comparisons as a score.
  if (score && !band) return null;
  const scope = 'Public numeric classification of unverified request text; not a credit rating, bureau confirmation or lending decision.';
  const prefix = conditional ? `If the request refers to ${scale}, ` : `On the published ${scale} scale, `;
  const explanation = band
    ? prefix + `the request-stated value ${score.value} is in the ${band.label}${band.label === 'Prime' ? ' (good)' : ''} band (${band.minimum}-${band.maximum}).`
    : `Published ${scale} bands: ` + table.map(row => `${row.minimum}-${row.maximum} ${row.label}`).join('; ') + '.';
  return {explanation: explanation + (conditional ? ' The score type/version was not supplied, so this scale is conditional.' : ''),
    evidence: {scale, conditional_scale: conditional, scope, table,
      classification: band ? {...band, request_stated_value: score.value} : null}, sources};
}
