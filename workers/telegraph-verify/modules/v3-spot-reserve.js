// Exact Uniswap v3 ledger reserves, valued at that pool's spot against a USD
// token with a fresh onchain Chainlink USD round. This is TVL, not trade depth.
import {FEEDS} from './curve-feed-config.js';

// Reuse the existing worker's permissionless MEV Blocker read provider. The
// PublicNode-only trial produced repeated Cloudflare timeouts in live evidence.
const RPC = 'https://rpc.mevblocker.io';
// Verified against the public Uniswap Ethereum deployments reference and
// factory()/getPool(token0,token1,fee) at the archived research block.
const FACTORY = '0x1f98431c8ad98523631ae4a59f267346ea31f984';
// Publicly documented Ethereum USDC/WETH 0.05% pool. It supplies an actual
// pinned-block ETH/USD spot conversion, not a model price or assumed USD peg.
const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const WETH_USDC_POOL = '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640';
const Q192 = 1n << 192n;
const UINT = n => BigInt(n).toString(16).padStart(64, '0');
let retryAt = 0;
export function hasUsdQuote(tokens) {
  return tokens.some(t => FEEDS[String(t).toLowerCase()] && ['USDC', 'USDT', 'CRVUSD'].includes(FEEDS[String(t).toLowerCase()].name));
}
export function hasSupportedQuote(tokens) {
  // The established canonical WETH contract is redeemable one-for-one for ETH.
  // Its existing ETH/USD feed supplies the dollar conversion; no peg is assumed.
  return tokens.some(t => FEEDS[String(t).toLowerCase()] && ['USDC', 'USDT', 'CRVUSD', 'ETH'].includes(FEEDS[String(t).toLowerCase()].name));
}
function words(v) {
  if (!/^0x(?:[a-f0-9]{64})+$/i.test(v || '')) throw new Error('Invalid ABI response.');
  return v.slice(2).match(/.{64}/g).map(w => BigInt('0x' + w));
}
function scalar(v) { const w = words(v); if (w.length !== 1) throw new Error('Invalid scalar ABI.'); return w[0]; }
function address(v) {
  const w = scalar(v);
  if (w === 0n || w >= (1n << 160n)) throw new Error('Invalid token/factory address.');
  return '0x' + w.toString(16).padStart(40, '0');
}

export async function v3SpotReserve(input, fetcher = fetch, clock = Date.now) {
  if (input.chain !== 'ethereum' || !/^0x[a-f0-9]{40}$/.test(input.address)) return null;
  if (clock() < retryAt) throw new Error('Pinned reserve RPC cooldown.');
   const deadline = clock() + 5500;
  async function batch(calls) {
    if (clock() >= deadline) throw new Error('Pinned reserve deadline.');
    const request = calls.map((c, i) => ({jsonrpc: '2.0', id: i + 1, ...c}));
    const r = await fetcher(RPC, {method: 'POST', headers: {'Content-Type': 'application/json',
      'User-Agent': 'VerifyWire-Liquidity/9.0 (exact Uniswap reserve valuation)'},
      body: JSON.stringify(request), signal: AbortSignal.timeout(Math.max(1, Math.min(2500, deadline - clock())))});
    if (r.status === 429) {
      const h = r.headers.get('retry-after');
      const wait = h !== null && Number.isFinite(Number(h)) ? Number(h) * 1000 : Date.parse(h) - clock();
      retryAt = clock() + Math.max(60000, Number.isFinite(wait) ? wait : 0);
    }
    if (!r.ok) throw new Error(`Pinned reserve RPC HTTP ${r.status}.`);
    const response = await r.json();
    if (!Array.isArray(response) || response.length !== calls.length || new Set(response.map(x => x.id)).size !== calls.length) throw new Error('Incomplete pinned RPC batch.');
    const ordered = calls.map((_, i) => {
      const row = response.find(x => x.id === i + 1);
      if (!row || row.error || row.result === undefined) throw new Error('Pinned RPC call failed.');
      return row.result;
    });
    return ordered;
  }
  const [chain, block] = await batch([{method: 'eth_chainId', params: []}, {method: 'eth_getBlockByNumber', params: ['latest', false]}]);
  if (chain !== '0x1' || !/^0x[a-f0-9]{64}$/i.test(block?.hash || '') || !/^0x[0-9a-f]+$/i.test(block.number || '') || !/^0x[0-9a-f]+$/i.test(block.timestamp || '')) throw new Error('Invalid pinned Ethereum block.');
  const time = Number(BigInt(block.timestamp));
  if (clock() / 1000 < time || clock() / 1000 - time > 120) throw new Error('Stale/future pinned block.');
  const call = (to, data) => ({method: 'eth_call', params: [{to, data}, block.number]});
  const identity = await batch(['0x0dfe1681', '0xd21220a7', '0x3850c7bd', '0xc45a0155', '0xddca3f43'].map(s => call(input.address, s)));
  const tokens = identity.slice(0, 2).map(address);
  if (tokens[0] === tokens[1] || address(identity[3]) !== FACTORY) return null;
  const slot = words(identity[2]), sqrt = slot[0], fee = scalar(identity[4]);
  if (slot.length !== 7 || sqrt < 4295128739n || sqrt >= 1461446703485210103287273052203988822378723970342n || slot[6] !== 1n || fee >= (1n << 24n)) throw new Error('Invalid v3 slot0/fee.');
   // Prefer a direct dollar-denominated quote when present. WETH is supported
   // only through its exact canonical token identity and a valid ETH/USD round.
   let quote = tokens.findIndex(t => FEEDS[t] && ['USDC', 'USDT', 'CRVUSD'].includes(FEEDS[t].name));
   if (quote < 0) quote = tokens.findIndex(t => FEEDS[t]?.name === 'ETH');
  if (quote < 0) return null; // Never assume a dollar peg or infer an unrelated token price.
   const feed = FEEDS[tokens[quote]], usesBridge = tokens[quote] === WETH;
  const calls = tokens.flatMap(t => [call(t, '0x313ce567'), call(t, '0x70a08231' + input.address.slice(2).padStart(64, '0'))]);
  calls.push(call(feed.proxy, '0x313ce567'), call(feed.proxy, '0xfeaf968c'),
    call(FACTORY, '0x1698ee82' + tokens.map(t => t.slice(2).padStart(64, '0')).join('') + UINT(fee)),
     {method: 'eth_getBlockByNumber', params: [block.number, false]});
   if (usesBridge) {
     calls.push(...['0x0dfe1681', '0xd21220a7', '0x3850c7bd', '0xc45a0155', '0xddca3f43'].map(s => call(WETH_USDC_POOL, s)),
       call(USDC, '0x313ce567'), call(FEEDS[USDC].proxy, '0x313ce567'), call(FEEDS[USDC].proxy, '0xfeaf968c'),
       call(FACTORY, '0x1698ee82' + [USDC, WETH].map(t => t.slice(2).padStart(64, '0')).join('') + UINT(500)));
   }
  const r = await batch(calls);
  if (address(r[6]) !== input.address || r[7]?.hash !== block.hash) throw new Error('Pool identity or pinned block changed.');
   const decimals = [scalar(r[0]), scalar(r[2])], balances = [scalar(r[1]), scalar(r[3])], fd = scalar(r[4]);
   const round = words(r[5]), [id, price, , updated, answered] = round;
  const age = time - Number(updated);
  if (decimals.some(d => d > 36n) || fd !== BigInt(feed.decimals) || round.length !== 5 || price <= 0n || price >= (1n << 255n) || answered < id || updated === 0n || age < 0 || age > feed.heartbeat) throw new Error('Invalid/stale USD oracle or token decimals.');
  // slot0 encodes RAW token1 / token0. Apply the quote token's decimals only
  // after summing raw quote notional; this handles 6/18 decimals in either order.
  const square = sqrt * sqrt;
  const [notional, denominator] = quote === 1
    ? [balances[0] * square + balances[1] * Q192, Q192]
    : [balances[1] * Q192 + balances[0] * square, square];
   let numerator = notional * price * 1000000n;
   let divisor = denominator * 10n ** (decimals[quote] + fd);
   let valuationBridge = null;
   let usdOracle = {token: tokens[quote], quote_asset: feed.name === 'ETH' ? 'WETH' : feed.name,
     reference_asset: feed.name, feed: feed.proxy, feed_decimals: Number(fd), answer_raw: String(price),
     round_id: String(id), answered_in_round: String(answered), updated_at: Number(updated),
     heartbeat_seconds: feed.heartbeat, age_at_block_seconds: age};
   if (usesBridge) {
     const bridgeTokens = r.slice(8, 10).map(address), bridgeSlot = words(r[10]), bridgeSqrt = bridgeSlot[0];
     if (bridgeTokens[0] !== USDC || bridgeTokens[1] !== WETH || address(r[11]) !== FACTORY || scalar(r[12]) !== 500n || address(r[16]) !== WETH_USDC_POOL ||
         bridgeSlot.length !== 7 || bridgeSqrt < 4295128739n || bridgeSqrt >= 1461446703485210103287273052203988822378723970342n || bridgeSlot[6] !== 1n)
       throw new Error('Invalid authenticated WETH/USD conversion pool.');
     const usdcDecimals = scalar(r[13]), usdFd = scalar(r[14]), usdRound = words(r[15]);
     const [usdId, usdPrice, , usdUpdated, usdAnswered] = usdRound, usdFeed = FEEDS[USDC];
     const usdAge = time - Number(usdUpdated);
     if (decimals[quote] !== 18n || usdcDecimals !== 6n || usdFd !== BigInt(usdFeed.decimals) || usdRound.length !== 5 ||
         usdPrice <= 0n || usdPrice >= (1n << 255n) || usdAnswered < usdId || usdUpdated === 0n || usdAge < 0 || usdAge > usdFeed.heartbeat)
       throw new Error('Invalid/stale conversion USD oracle or canonical token decimals.');
     const bridgeSquare = bridgeSqrt * bridgeSqrt;
     // USDC is token0, WETH token1: Q192/sqrt^2 is raw USDC per raw WETH.
     // Cross-check the live pool's normalized ETH/USD against its own independent
     // Chainlink ETH/USD round; refuse a >3% disagreement, without blending prices.
     const spotPriceN = Q192 * 10n ** 18n * usdPrice;
     const spotPriceD = bridgeSquare * 10n ** (usdcDecimals + usdFd);
     const differenceN = spotPriceN * 10n ** fd - price * spotPriceD;
     const absDiff = differenceN < 0n ? -differenceN : differenceN;
     if (absDiff * 10000n > price * spotPriceD * 300n) throw new Error('WETH/USD spot and independent ETH/USD oracle disagree by more than 3%.');
     numerator = notional * Q192 * usdPrice * 1000000n;
     divisor = denominator * bridgeSquare * 10n ** (usdcDecimals + usdFd);
     valuationBridge = {pool_address: WETH_USDC_POOL, tokens: bridgeTokens, token_decimals: [6, 18],
       factory: FACTORY, fee: 500, sqrt_price_x96: String(bridgeSqrt), block_number: Number(BigInt(block.number)),
       block_hash: block.hash, eth_usd_oracle: usdOracle, max_difference_percent: 3,
       eth_usd_oracle_difference_percent: Number(absDiff * 1000000n / (price * spotPriceD)) / 10000};
     usdOracle = {token: USDC, quote_asset: 'USDC', reference_asset: 'USDC', feed: usdFeed.proxy,
       feed_decimals: Number(usdFd), answer_raw: String(usdPrice), round_id: String(usdId), answered_in_round: String(usdAnswered),
       updated_at: Number(usdUpdated), heartbeat_seconds: usdFeed.heartbeat, age_at_block_seconds: usdAge};
   }
  const micro = (numerator + divisor / 2n) / divisor;
  const raw = `${micro / 1000000n}.${String(micro % 1000000n).padStart(6, '0')}`, value = Number(raw);
  if (!Number.isFinite(value) || value < 1 || value > 1e12) throw new Error('Pinned reserve outside schema range.');
  return {provider: 'Ethereum / Uniswap v3 / Chainlink', url: RPC, value, raw_value: raw,
     field: usesBridge ? 'sum(token.balanceOf(pool) * exact pool slot0 spot conversion to WETH) * authenticated pinned USDC/WETH spot * valid USDC/USD oracle' :
       'sum(token.balanceOf(pool) * exact pool slot0 spot conversion) * fresh quote-token Chainlink USD round',
    observed_at: new Date(clock()).toISOString(), source_data_as_of: new Date(time * 1000).toISOString(),
    block_number: Number(BigInt(block.number)), block_hash: block.hash, block_timestamp: time,
    sqrt_price_x96: String(sqrt), factory: FACTORY, fee: Number(fee), quote_token_index: quote,
    components: tokens.map((token, i) => ({token, token_decimals: Number(decimals[i]), reserve_raw: String(balances[i])})),
    usd_oracle: usdOracle, ...(valuationBridge ? {valuation_bridge: valuationBridge} : {}),
    name: tokens.map(t => FEEDS[t]?.name === 'ETH' ? 'WETH' : FEEDS[t]?.name || t).join(' / '),
    dex: 'uniswap_v3', tokens, base: tokens[0], quote: tokens[1]};
}
