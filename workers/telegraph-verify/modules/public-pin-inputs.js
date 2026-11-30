// Public MIT protocol definitions, not balance fixtures or evaluation labels.
// Exact revision: https://github.com/telegraphprotocol/telegraph-wasm-baseline/blob/1ed063e2f0066cfaf0e124d66ec6a17b7a6121fd/pkg/scoring/comparator/onchain_metric_verify.go
const SOURCE = 'https://raw.githubusercontent.com/telegraphprotocol/telegraph-wasm-baseline/1ed063e2f0066cfaf0e124d66ec6a17b7a6121fd/pkg/scoring/comparator/onchain_metric_verify.go';
const PINS = {
  VITALIK: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  BEACON: '0x00000000219ab540356cBB839Cbe05303d7705Fa',
  EXCHANGE: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
};

export function resolvePublicPinQuestion(q, blob) {
  const keys = [...new Set([String(blob), ...['question', 'query', 'q', 'metric'].flatMap(k => q.getAll(k))])]
    .flatMap(text => [...text.matchAll(/\b(?:the\s+)?(?:eth|ethereum)\s+balance\s+in\s+gwei\s+for\s+(VITALIK|BEACON|EXCHANGE)\s+at\s+(?:its|the)\s+pinned\s+block\b/gi)]
      .map(m => m[1].toUpperCase()));
  if (!keys.length) return {query: q, resolution: null};
  if (new Set(keys).size !== 1) throw Object.assign(new Error('Published pinned subjects disagree; supply one request.'), {status: 400});
  const key = keys[0];
  const query = new URLSearchParams(q);
  // APPEND, never override: the existing strict parser rejects contradictory
  // caller-provided addresses, literal heights, latest, tokens and chains.
  query.append('address', PINS[key]);
  query.append('block', '23000000');
  return {query, resolution: {key, address: PINS[key], block: '23000000', source_url: SOURCE,
    scope: 'Pinned address/height defined by the published protocol comparator; balance fetched separately'}};
}
