// Private per-datacenter reuse of already corroborated public-source observations.
// This retains the existing 10s/300s freshness bounds; it never caches failures.
const ORIGIN = 'https://telegraph-verify.margyn.workers.dev';
const NAMESPACE = 'telegraph-supply-observations-g8-v1';
function request(key) {
  return new Request(`${ORIGIN}/__private-supply-observation/g8/${encodeURIComponent(key)}`);
}
export function supplyObservationTTL(body, block, now = Date.now()) {
  const timestamp = Date.parse(body?.block_timestamp);
  return block.startsWith('0x') && Number.isFinite(timestamp) && now - timestamp > 86400000 ? 300000 : 10000;
}
function valid(body, chain, address, block, now) {
  if (!body || body.chain !== chain || body.contract_address?.toLowerCase() !== address.toLowerCase() ||
      body.requested_block !== block || body.verified !== true || body.independently_verified !== true ||
      typeof body.total_supply !== 'string' || body.total_supply !== body.total_supply_exact ||
      !/^\d+(?:\.\d+)?$/.test(body.total_supply) || !/^\d+$/.test(body.total_supply_raw) ||
      !Number.isInteger(body.decimals) || body.decimals < 0 || body.decimals > 255 ||
      !/^0x[0-9a-f]{64}$/i.test(body.block_hash || '') || body.unit !== 'whole tokens' ||
      !Array.isArray(body.sources) || body.sources.length !== 2 ||
      new Set(body.sources.map(s => s.url)).size !== 2) return false;
  const age = now - Date.parse(body.as_of);
  if (!Number.isFinite(age) || age < 0 || age >= supplyObservationTTL(body, block, now)) return false;
  for (const source of body.sources) {
    if (source.kind === 'rpc') {
      const pin = source.params?.[1], scalePin = source.decimals_params?.[1];
      if (pin?.blockHash !== body.block_hash || pin?.requireCanonical !== true ||
          scalePin?.blockHash !== body.block_hash || scalePin?.requireCanonical !== true) return false;
    } else if (source.kind !== 'indexer' || !['latest', 'safe', 'finalized'].includes(block) ||
               source.total_supply_raw !== body.total_supply_raw || source.decimals !== body.decimals) return false;
  }
  const [whole, fraction = ''] = body.total_supply.split('.');
  if (fraction.length > body.decimals || BigInt(whole + fraction.padEnd(body.decimals, '0')) !== BigInt(body.total_supply_raw)) return false;
  return true;
}
export async function supplySharedRead(key, chain, address, block) {
  try {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(NAMESPACE);
    const response = await cache.match(request(key));
    if (!response) return null;
    const body = await response.json();
    return valid(body, chain, address, block, Date.now()) ? body : null;
  } catch { return null; }
}
export async function supplySharedWrite(key, body, chain, address, block) {
  try {
    if (typeof caches === 'undefined' || !valid(body, chain, address, block, Date.now())) return;
    const remaining = supplyObservationTTL(body, block) - (Date.now() - Date.parse(body.as_of));
    if (remaining <= 0) return;
    const cache = await caches.open(NAMESPACE);
    await cache.put(request(key), new Response(JSON.stringify(body), { headers: {
      'content-type': 'application/json', 'cache-control': `public, max-age=${Math.ceil(remaining / 1000)}`
    }}));
  } catch { /* Cache failure is a miss, never an unverified fallback. */ }
}
