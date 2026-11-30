// Read-only Curve-compatible pool valuation. No fixed pool answers or API proxy.
import {FEEDS, SELECTORS} from './curve-feed-config.js';

const RPCS = ['https://rpc.mevblocker.io', 'https://ethereum-rpc.publicnode.com'];
const retryAt = new Map();
const UA = 'zkasuran-telegraph-s2-liquidity/5.0 (pinned reserve valuation)';
const uint = n => BigInt(n).toString(16).padStart(64, '0');
const call = (to, data, block) => ({method: 'eth_call', params: [{to, data}, block]});
function words(value) {
  if (!/^0x(?:[a-f0-9]{64})+$/i.test(value || '')) throw new Error('Missing ABI result.');
  return value.slice(2).match(/.{64}/g).map(w => BigInt('0x' + w));
}
export async function curveOnchain(input, fetcher = fetch, clock = Date.now) {
  if (input.chain !== 'ethereum' || !/^0x[a-f0-9]{40}$/.test(input.address)) return null;
  const deadline = clock() + 12000;
  let rpc = RPCS[0];
  async function batch(calls) {
    let last;
    for (const url of [...new Set([rpc, ...RPCS])]) {
      if (clock() >= deadline || clock() < (retryAt.get(url) || 0)) continue;
      try {
        const r = await fetcher(url, {method: 'POST', headers: {'User-Agent': UA, 'Content-Type': 'application/json'},
          body: JSON.stringify(calls.map((c, i) => ({jsonrpc: '2.0', id: i + 1, ...c}))),
          signal: AbortSignal.timeout(Math.max(1, Math.min(3000, deadline - clock())))});
        if (r.status === 429) {
          const seconds = Number(r.headers.get('retry-after'));
          retryAt.set(url, clock() + Math.max(60000, Number.isFinite(seconds) ? seconds * 1000 : 0));
        }
        if (!r.ok) throw new Error(`Onchain RPC HTTP ${r.status}.`);
        const body = await r.json();
        if (!Array.isArray(body) || body.length !== calls.length || new Set(body.map(b => b.id)).size !== calls.length) throw new Error('Incomplete RPC batch.');
        rpc = url;
        return calls.map((_, i) => { const row = body.find(b => b.id === i + 1); if (!row) throw new Error('Missing RPC id.'); return row; });
      } catch (e) { last = e; }
    }
    throw last || new Error('Onchain providers in cooldown.');
  }
  const head = await batch([{method: 'eth_chainId', params: []}, {method: 'eth_getBlockByNumber', params: ['latest', false]}]);
  const block = head[1].result;
  if (head[0].result !== '0x1' || !/^0x[a-f0-9]{64}$/i.test(block?.hash || '')) throw new Error('Wrong chain or invalid block.');
  const timestamp = Number(BigInt(block.timestamp));
  if (Math.abs(clock() / 1000 - timestamp) > 120) throw new Error('RPC block is not recent.');
  const identity = await batch([
    ...[0, 1, 2, 3, 4].map(i => call(input.address, SELECTORS['coins(uint256)'] + uint(i), block.number)),
    call(input.address, SELECTORS['token0()'], block.number), call(input.address, SELECTORS['token1()'], block.number),
  ]);
  const tokens = [];
  let ended = false;
  for (const row of identity.slice(0, 5)) {
    if (row.error || row.result === '0x' || /^0x0+$/.test(row.result || '')) { ended = true; continue; }
    if (ended) throw new Error('Noncontiguous pool coins.');
    const w = words(row.result);
    if (w.length !== 1 || w[0] >= 2n ** 160n) throw new Error('Invalid pool token address.');
    tokens.push('0x' + w[0].toString(16).padStart(40, '0'));
  }
  let kind = 'curve-compatible';
  if (!tokens.length) {
    kind = 'erc20-two-token-pool';
    for (const row of identity.slice(5)) {
      const w = words(row.result);
      if (w.length !== 1 || w[0] === 0n || w[0] >= 2n ** 160n) throw new Error('Invalid ERC20 pool token.');
      tokens.push('0x' + w[0].toString(16).padStart(40, '0'));
    }
  }
  if (tokens.length < 2 || tokens.length > 4 || !ended || new Set(tokens).size !== tokens.length || tokens.some(t => !FEEDS[t])) throw new Error('Pool coins are unsupported or incomplete.');
  const calls = tokens.flatMap((token, i) => [call(token, SELECTORS['decimals()'], block.number),
    kind === 'curve-compatible' ? call(input.address, SELECTORS['balances(uint256)'] + uint(i), block.number) :
      call(token, SELECTORS['balanceOf(address)'] + input.address.slice(2).padStart(64, '0'), block.number),
    call(FEEDS[token].proxy, SELECTORS['decimals()'], block.number),
    call(FEEDS[token].proxy, SELECTORS['latestRoundData()'], block.number)]);
  const conversions = tokens.filter(t => FEEDS[t].conversion);
  for (const token of conversions) {
    calls.push(call(FEEDS[token].conversion.proxy, SELECTORS['decimals()'], block.number),
      call(FEEDS[token].conversion.proxy, SELECTORS['latestRoundData()'], block.number));
  }
  calls.push({method: 'eth_getBlockByNumber', params: [block.number, false]});
  const results = await batch(calls);
  if (results.at(-1).result?.hash !== block.hash) throw new Error('Pinned block changed during verification.');
  let numerator = 0n;
  const precision = 72n;
  const components = tokens.map((token, i) => {
    const feed = FEEDS[token], rows = results.slice(i * 4, i * 4 + 4).map(r => words(r.result));
    const [td, balance, fd] = rows.slice(0, 3).map(w => { if (w.length !== 1) throw new Error('Invalid scalar ABI result.'); return w[0]; });
    const [round, answer, , updated, answered] = rows[3];
    const age = timestamp - Number(updated);
    if (td > 36n || fd !== BigInt(feed.decimals) || rows[3].length !== 5 || answer <= 0n || answer >= 2n ** 255n || answered < round || age < 0 || age > feed.heartbeat || updated === 0n) throw new Error('Invalid/stale Chainlink round or decimals.');
    let conversion = null, multiplier = 1n, cd = 0n;
    if (feed.conversion) {
      const offset = tokens.length * 4 + conversions.indexOf(token) * 2;
      cd = words(results[offset].result)[0];
      const rr = words(results[offset + 1].result);
      const [rid, price, , update, done] = rr;
      const age = timestamp - Number(update);
      if (rr.length !== 5 || cd !== BigInt(feed.conversion.decimals) || price <= 0n || price >= 2n ** 255n || done < rid || update === 0n || age < 0 || age > feed.conversion.heartbeat) throw new Error('Invalid/stale conversion feed.');
      multiplier = price;
      conversion = {feed: feed.conversion.proxy, feed_name: feed.conversion.name, feed_decimals: Number(cd),
        answer_raw: String(price), round_id: String(rid), answered_in_round: String(done), feed_updated_at: Number(update),
        heartbeat_seconds: feed.conversion.heartbeat, age_at_block_seconds: age};
    }
    numerator += balance * answer * multiplier * 10n ** (precision - td - fd - cd);
    return {token, token_decimals: Number(td), reserve_raw: String(balance), feed: feed.proxy,
      feed_decimals: Number(fd), answer_raw: String(answer), round_id: String(round), answered_in_round: String(answered),
      feed_updated_at: Number(updated), heartbeat_seconds: feed.heartbeat, age_at_block_seconds: age,
      ...(conversion ? {conversion} : {})};
  });
  const micro = (numerator + 5n * 10n ** (precision - 7n)) / 10n ** (precision - 6n);
  const exact = `${micro / 1000000n}.${String(micro % 1000000n).padStart(6, '0')}`;
  const value = Number(exact);
  if (!Number.isFinite(value) || value < 1 || value > 1e12) throw new Error('Pool valuation out of range.');
  return {provider: 'Ethereum / Chainlink', url: rpc, value, raw_value: exact,
    field: `sum(${kind === 'curve-compatible' ? 'pool.balances(i)' : 'token.balanceOf(pool)'} * Chainlink.latestRoundData().answer / 10^(token.decimals + feed.decimals))`,
    observed_at: new Date(clock()).toISOString(), source_data_as_of: new Date(timestamp * 1000).toISOString(),
    block_number: Number(BigInt(block.number)), block_hash: block.hash, block_timestamp: timestamp, components,
    name: tokens.map(t => FEEDS[t].name === 'ETH' ? 'WETH' : FEEDS[t].name).join(' / '), dex: kind, tokens,
    base: tokens[0], quote: tokens[1]};
}
