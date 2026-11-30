// Base Sushi v3 total reserve valuation from authenticated, pinned ledger reads.
// Factory/token identities: archived Gecko pool relationships and factory reads.
// Oracle/heartbeat and sequencer addresses: archived Chainlink Base directory.
// PublicNode timed out from Cloudflare and Base's official public RPC returned
// 429. Reuse the distinct Nodies service already proven by this worker's Base
// state route, with its documented public API and bounded sequential batches.
const RPC = 'https://base-public.nodies.app';
const FACTORY = '0xc35dadb65012ec5796536bd9864ed8773abc74c4';
const WETH = '0x4200000000000000000000000000000000000006';
const ETH_USD = '0x71041dddad3595f9ced3dccfbe3d1f4b0a16bb70';
const SEQUENCER = '0xbcf85224fc0756b9fa45aa7892530b47e10b6433';
const Q192 = 1n << 192n;
const uint = n => BigInt(n).toString(16).padStart(64, '0');
let retryAt = 0;

function words(value) {
  if (!/^0x(?:[a-f0-9]{64})+$/i.test(value || '')) throw new Error('Invalid Base ABI.');
  return value.slice(2).match(/.{64}/g).map(v => BigInt('0x' + v));
}
function scalar(value) {
  const w = words(value); if (w.length !== 1) throw new Error('Invalid Base scalar ABI.');
  return w[0];
}
function address(value) {
  const w = scalar(value);
  if (w === 0n || w >= 1n << 160n) throw new Error('Invalid Base contract address.');
  return '0x' + w.toString(16).padStart(40, '0');
}

export async function baseSushiReserve(input, fetcher = fetch, clock = Date.now) {
  if (input.chain !== 'base' || !/^0x[a-f0-9]{40}$/.test(input.address || '')) return null;
  if (clock() < retryAt) throw new Error('Base reserve RPC cooldown.');
  const deadline = clock() + 5500;
  async function batch(calls) {
    if (clock() >= deadline) throw new Error('Base reserve deadline.');
    const r = await fetcher(RPC, {method: 'POST', headers: {'Content-Type': 'application/json',
      'User-Agent': 'VerifyWire-Liquidity/11.0 (Base pinned public reserve verification)'},
      body: JSON.stringify(calls.map((c, i) => ({jsonrpc: '2.0', id: i + 1, ...c}))),
      signal: AbortSignal.timeout(Math.max(1, Math.min(2500, deadline - clock())))});
    if (r.status === 429) {
      const h = r.headers.get('retry-after');
      const wait = h !== null && Number.isFinite(Number(h)) ? Number(h) * 1000 : Date.parse(h) - clock();
      retryAt = clock() + Math.max(60000, Number.isFinite(wait) ? wait : 0);
    }
    if (!r.ok) throw new Error(`Base reserve RPC HTTP ${r.status}.`);
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.length !== calls.length || new Set(rows.map(r => r.id)).size !== calls.length)
      throw new Error('Incomplete Base RPC batch.');
    return calls.map((_, i) => {
      const row = rows.find(r => r.id === i + 1);
      if (!row || row.error || row.result === undefined) throw new Error('Base RPC call failed.');
      return row.result;
    });
  }
  const [chain, block] = await batch([{method: 'eth_chainId', params: []},
    {method: 'eth_getBlockByNumber', params: ['latest', false]}]);
  if (chain !== '0x2105' || !/^0x[a-f0-9]{64}$/i.test(block?.hash || '') ||
      !/^0x[a-f0-9]+$/i.test(block?.number || '') || !/^0x[a-f0-9]+$/i.test(block?.timestamp || ''))
    throw new Error('Invalid pinned Base block.');
  const time = Number(BigInt(block.timestamp));
  if (clock() / 1000 < time || clock() / 1000 - time > 120) throw new Error('Stale/future Base block.');
  const call = (to, data) => ({method: 'eth_call', params: [{to, data}, block.number]});
  const identity = await batch(['0x0dfe1681', '0xd21220a7', '0x3850c7bd', '0xc45a0155', '0xddca3f43'].map(s => call(input.address, s)));
  const tokens = identity.slice(0, 2).map(address);
  if (tokens[0] === tokens[1] || address(identity[3]) !== FACTORY) return null;
  const quote = tokens.indexOf(WETH);
  if (quote < 0) return null; // No symbol-based quote, assumed peg, or unrelated price.
  const slot = words(identity[2]), sqrt = slot[0], fee = scalar(identity[4]);
  if (slot.length !== 7 || sqrt < 4295128739n || sqrt >= 1461446703485210103287273052203988822378723970342n ||
      slot[6] !== 1n || fee >= 1n << 24n) throw new Error('Invalid Base v3 slot0/fee.');
  const calls = tokens.flatMap(t => [call(t, '0x313ce567'), call(t, '0x70a08231' + input.address.slice(2).padStart(64, '0'))]);
  calls.push(call(ETH_USD, '0x313ce567'), call(ETH_USD, '0xfeaf968c'),
    call(FACTORY, '0x1698ee82' + tokens.map(t => t.slice(2).padStart(64, '0')).join('') + uint(fee)),
    call(SEQUENCER, '0xfeaf968c'), {method: 'eth_getBlockByNumber', params: [block.number, false]});
  const r = await batch(calls);
  if (address(r[6]) !== input.address || r[8]?.hash !== block.hash) throw new Error('Base pool identity or pinned block changed.');
  const decimals = [scalar(r[0]), scalar(r[2])], balances = [scalar(r[1]), scalar(r[3])], fd = scalar(r[4]);
  const round = words(r[5]), [id, price, , updated, answered] = round;
  const age = time - Number(updated);
  if (decimals.some(d => d > 36n) || decimals[quote] !== 18n || fd !== 8n || round.length !== 5 || id === 0n ||
      price <= 0n || price >= 1n << 255n || answered < id || updated === 0n || age < 0 || age > 1200)
    throw new Error('Invalid/stale Base ETH/USD oracle or token decimals.');
  const sequencer = words(r[7]), [seqId, status, started, seqUpdated, seqAnswered] = sequencer;
  if (sequencer.length !== 5 || seqId === 0n || status !== 0n || started === 0n || seqUpdated === 0n ||
      seqAnswered < seqId || started > BigInt(time) || seqUpdated > BigInt(time) || BigInt(time) - started <= 3600n)
    throw new Error('Base sequencer is down, invalid, or within its recovery grace period.');
  const square = sqrt * sqrt;
  const [notional, denominator] = quote === 1
    ? [balances[0] * square + balances[1] * Q192, Q192]
    : [balances[1] * Q192 + balances[0] * square, square];
  const numerator = notional * price * 1000000n, divisor = denominator * 10n ** (decimals[quote] + fd);
  const micro = (numerator + divisor / 2n) / divisor;
  const raw = `${micro / 1000000n}.${String(micro % 1000000n).padStart(6, '0')}`, value = Number(raw);
  if (!Number.isFinite(value) || value < 1 || value > 1e12) throw new Error('Base reserve outside schema range.');
  return {provider: 'Base / Sushi v3 / Chainlink', url: RPC, value, raw_value: raw,
    field: 'sum(token.balanceOf(pool) * exact Sushi v3 slot0 conversion to canonical WETH) * fresh Base ETH/USD oracle',
    observed_at: new Date(clock()).toISOString(), source_data_as_of: new Date(time * 1000).toISOString(),
    block_number: Number(BigInt(block.number)), block_hash: block.hash, block_timestamp: time,
    sqrt_price_x96: String(sqrt), factory: FACTORY, fee: Number(fee), quote_token_index: quote,
    components: tokens.map((token, i) => ({token, token_decimals: Number(decimals[i]), reserve_raw: String(balances[i])})),
    usd_oracle: {token: WETH, quote_asset: 'WETH', reference_asset: 'ETH', feed: ETH_USD,
      feed_decimals: 8, answer_raw: String(price), round_id: String(id), answered_in_round: String(answered),
      updated_at: Number(updated), heartbeat_seconds: 1200, age_at_block_seconds: age},
    sequencer: {feed: SEQUENCER, round_id: String(seqId), status: Number(status), started_at: Number(started),
      updated_at: Number(seqUpdated), grace_period_seconds: 3600},
    name: tokens.map(t => t === WETH ? 'WETH' : t).join(' / '), dex: 'sushiswap_v3', tokens,
    base: tokens[0], quote: tokens[1]};
}
