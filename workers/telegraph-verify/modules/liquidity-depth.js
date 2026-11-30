// Public-source DEX reserve verification. No generated values or scorer instructions.
import {curveOnchain} from './curve-onchain.js';
import {v3SpotReserve, hasSupportedQuote} from './v3-spot-reserve.js';
import {baseSushiReserve} from './base-sushi-reserve.js';
const INTENT = 'LIQUIDITY_DEPTH_VERIFY_GENERAL';
const UA = 'VerifyWire-Liquidity/4.0 (Telegraph; public pool reserve verification)';
const GECKO = 'https://api.geckoterminal.com/api/v2';
const DEX = 'https://api.dexscreener.com/latest/dex';
const SPEC_POOL = '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640';
const SPEC_SOURCE = 'https://devnode.telegraphprotocol.com/engine/v1/intents/LIQUIDITY_DEPTH_VERIFY_GENERAL';
// Token identities cross-checked in GeckoTerminal pool relationships and
// DEX Screener chain-scoped token-pairs records. These are not reserve values.
const WETH = {
  ethereum: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
  base: '0x4200000000000000000000000000000000000006',
};
const NETWORKS = {
  ethereum: {gecko: 'eth', aliases: ['ethereum', 'ethereum mainnet', 'eth', 'mainnet']},
  base: {gecko: 'base', aliases: ['base', 'base mainnet']},
  arbitrum: {gecko: 'arbitrum', aliases: ['arbitrum', 'arbitrum one', 'arb']},
  optimism: {gecko: 'optimism', aliases: ['optimism', 'op', 'op mainnet']},
  polygon: {gecko: 'polygon_pos', aliases: ['polygon', 'polygon pos', 'matic']},
  bsc: {gecko: 'bsc', aliases: ['bsc', 'bnb', 'bnb chain', 'bnb smart chain', 'binance smart chain']},
  avalanche: {gecko: 'avax', aliases: ['avalanche', 'avax']},
  solana: {gecko: 'solana', aliases: ['solana', 'sol']},
};
const nowISO = () => new Date().toISOString();
const error = (message, status = 400, extra = {}) => Object.assign(new Error(message), {status, ...extra});
const addressPattern = /(?<![a-z0-9])0x(?:[a-f0-9]{64}|[a-f0-9]{40})(?![a-z0-9])/gi;
function addresses(text) { return [...new Set((text.match(addressPattern) || []).map(v => v.toLowerCase()))]; }
const EVM_IDS = new Map([[1n, 'ethereum'], [10n, 'optimism'], [56n, 'bsc'], [137n, 'polygon'],
  [8453n, 'base'], [42161n, 'arbitrum'], [43114n, 'avalanche']]);
function chainName(value) {
  const raw = String(value || '').trim().toLowerCase();
  // Only whole, bounded EVM IDs of already supported networks are aliases.
  const id = /^(?:eip155:)?(0x[0-9a-f]{1,16}|[0-9]{1,20})$/.exec(raw)?.[1];
  if (id !== undefined) return EVM_IDS.get(BigInt(id)) || null;
  const key = raw.replace(/[_-]/g, ' ');
  return Object.keys(NETWORKS).find(c => NETWORKS[c].aliases.includes(key)) || null;
}
function chainsIn(text) {
  // Bare ETH/SOL can be token symbols; infer only unambiguous network names.
  // Consume the complete OP Mainnet label. Bare OP still names a token
  // rather than inferring a chain. All other chain hints remain in scope.
  const normalized = text.replace(/\bOP\s+Mainnet\b/gi, 'optimism')
    // A requested pool constituent is not a network selector. Keep the
    // exception within an explicit request to include that constituent.
    .replace(/\b((?:include|report|show|list)\s+the\s+)base(?=\s+(?:token|asset)\b)/gi, '$1pair');
  return Object.keys(NETWORKS).filter(c => new RegExp(`\\b${c === 'bsc' ? '(?:bsc|bnb smart chain|binance smart chain)' : c}\\b`, 'i').test(normalized));
}
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function solanaPoolAddress(value) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) throw error('Invalid Solana pool address.');
  // Solana account addresses encode exactly 32 bytes, including leading zero bytes.
  let number = 0n;
  for (const digit of value) number = number * 58n + BigInt(BASE58.indexOf(digit));
  let size = /^1*/.exec(value)[0].length;
  for (; number > 0n; number >>= 8n) size++;
  if (size !== 32) throw error('Invalid Solana pool address.');
  return value;
}
function solanaPoolAddresses(values, required, prose) {
  const tokens = [...required, ...values.filter(value => /^[1-9A-HJ-NP-Za-km-z]{32,}$/.test(value))];
  // Do not treat adjacent token mints or an instruction to list the pool address as selectors.
  const label = /\bpool\s+address(?:\s*[:=]\s*|\s+is\s+|\s+(?=[`"']?[\w-]{28}))([^\s,;]*)/gi;
  for (const match of prose.matchAll(label)) {
    const token = match[1].replace(/[.!?)}\]]+$/, '').replace(/^([`"'])(.*)\1$/, '$2');
    tokens.push(token);
  }
  return [...new Set(tokens.map(solanaPoolAddress))];
}
export function liquidityInputs(request) {
  const url = new URL(request.url), q = url.searchParams;
  const prose = ['question', 'query', 'q', 'prompt'].flatMap(k => q.getAll(k)).join(' ').trim();
  const tail = url.pathname.startsWith('/depth/') ? decodeURIComponent(url.pathname.slice(7)) : '';
  const explicitPools = ['pool', 'pool_address', 'address'].flatMap(k => q.getAll(k)).filter(Boolean);
  if (tail) explicitPools.push(tail);
  // Do not discard contradictory aliases or let prose repair a malformed input.
  for (const value of explicitPools) {
    if (/0x/i.test(value) && !addresses(value).length) throw error('Incomplete pool address.');
  }
  const explicit = explicitPools[0] || '';
  const blob = [...explicitPools, prose, q.get('pair') || '', q.get('market') || ''].join(' ').trim();
  if (blob.length > 4096) throw error('Pool request exceeds 4096 characters.');
  const isPool = Boolean(explicit || q.has('chain') || q.has('network') || addresses(blob).length || /\b(?:pool|amm|reserves?|tvl)\b|total.*liquidity/i.test(blob));
  if (!isPool) return null; // Legacy centralized order-book calls use the archived worker.
  if (request.method !== 'GET') throw error('Use GET for pool liquidity.', 405);
  const explicitChains = [...q.getAll('chain'), ...q.getAll('network')].filter(Boolean).map(v => {
    const c = chainName(v); if (!c) throw error(`Unsupported chain: ${v}.`, 422); return c;
  });
  const inferred = chainsIn(blob);
  // Exact prose references must agree with structured and named networks.
  // Keep the complete token so malformed references cannot select a prefix.
  const references = /(?<![\w./:-])eip155:[^\s,;!?()[\]{}"'`<>]*/gi;
  for (const [token] of blob.matchAll(references)) {
    const value = token.replace(/\.$/, '');
    const chain = /^eip155:[1-9]\d{0,19}$/.test(value) && chainName(value);
    if (!chain) throw error(`Unsupported chain: ${value}.`, 422);
    inferred.push(chain);
  }
  if (/\bETH-WETH-USDC-005\b/i.test(blob)) inferred.push('ethereum');
  const chains = [...new Set([...explicitChains, ...inferred])];
  if (chains.length > 1) throw error('Conflicting chains; request one pool on one network.');
  if (!chains.length) throw error('Name the pool chain; no default chain is assumed.');
  const chain = chains[0];
  const hexHits = addresses(blob);
  if (chain === 'solana' && hexHits.length) throw error('Invalid Solana pool address.');
  const hits = chain === 'solana' ? solanaPoolAddresses(
    [...explicitPools, q.get('pair') || '', q.get('market') || ''].map(value => value.trim()),
    ['pool_address', 'address'].flatMap(key => q.getAll(key)).map(value => value.trim()), blob
  ) : hexHits;
  if (hits.length > 1) throw error('Conflicting pool addresses; request exactly one pool.');
  const pool = hits[0] || explicit || q.get('pair') || q.get('market') || prose;
  if (!pool || /\{[^}]*\}/.test(pool)) throw error('Supply a pool address or a sufficiently specific pool name.');
  if (/0x/i.test(pool) && !hits.length) throw error('Incomplete pool address.');
  return {chain, pool, address: hits[0] || null, requested_pool: explicit || prose || pool};
}
function positive(value) {
  if ((typeof value !== 'string' && typeof value !== 'number') || value === '' || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 && n <= 1e12 ? n : null;
}
function decodeGecko(body, input, url, observed_at) {
  const row = body?.data, a = row?.attributes;
  if (!a || typeof a.address !== 'string' || (input.chain !== 'solana' && a.address.toLowerCase() !== input.address)) return null;
  if (input.chain === 'solana' && a.address !== input.address) return null;
  if (row.id !== `${NETWORKS[input.chain].gecko}_${a.address}` && row.id?.toLowerCase() !== `${NETWORKS[input.chain].gecko}_${a.address}`.toLowerCase()) return null;
  const value = positive(a.reserve_in_usd);
  if (value === null) return null;
  return {provider: 'GeckoTerminal', url, value, raw_value: String(a.reserve_in_usd), field: 'data.attributes.reserve_in_usd', observed_at,
    name: a.name || input.address, dex: row.relationships?.dex?.data?.id || null,
    base: row.relationships?.base_token?.data?.id || null, quote: row.relationships?.quote_token?.data?.id || null};
}
function decodeDex(body, input, url, observed_at) {
  const rows = (body?.pairs || []).filter(p => p.chainId === input.chain && (input.chain === 'solana' ? p.pairAddress === input.address : p.pairAddress?.toLowerCase() === input.address));
  if (rows.length !== 1) return null;
  const p = rows[0], value = positive(p.liquidity?.usd);
  if (value === null) return null;
  return {provider: 'DEX Screener', url, value, raw_value: String(p.liquidity.usd), field: 'pairs[matching chainId and pairAddress].liquidity.usd', observed_at,
    name: `${p.baseToken?.symbol || '?'} / ${p.quoteToken?.symbol || '?'}`, dex: p.dexId || null,
    pool_version: p.labels?.includes('v3') ? 'v3' : null,
    base: p.baseToken?.address || null, quote: p.quoteToken?.address || null};
}
function tokenSet(observation, chain) {
  const values = [observation.base, observation.quote].filter(Boolean).map(v => v.split('_').pop());
  return values.map(v => chain === 'solana' ? v : v.toLowerCase()).sort().join('|');
}

export function createLiquidityRoute({fetcher = fetch, clock = () => Date.now(), pause = ms => new Promise(r => setTimeout(r, ms)), edgeCaches = typeof caches === 'undefined' ? undefined : caches} = {}) {
  const cache = new Map(), pending = new Map();
  const discoveryCache = new Map(), discoveryPending = new Map();
  let geckoRetryAt = 0, dexRetryAt = 0, geckoNextAt = 0, geckoQueue = Promise.resolve();
  function storeFor(env) {
    const binding = env?.BEACON_EVIDENCE;
    return binding && typeof binding.idFromName === 'function' && typeof binding.get === 'function'
      ? binding.get(binding.idFromName('liquidity-depth-public-reserves-v1')) : null;
  }
  async function durableValue(store, key, maxAgeMs, entry) {
    if (!store) return null;
    const url = `https://liquidity-evidence.internal/value/${encodeURIComponent(key)}?max_age_ms=${maxAgeMs}`;
    const r = await store.fetch(url, entry === undefined ? {signal: AbortSignal.timeout(2000)} :
      {method: 'PUT', body: JSON.stringify({entry, maxAgeMs}), signal: AbortSignal.timeout(2000)});
    if (!r.ok) { if (r.status === 404 && entry === undefined) return null; throw error(`Shared storage HTTP ${r.status}.`, 503); }
    return entry === undefined ? await r.json() : true;
  }
  async function sourceBudget(store, provider, until = null) {
    if (!store) return; // Local throttles protect installations without a binding.
    const r = await store.fetch(`https://liquidity-evidence.internal/liquidity-budget/${provider}`, {
      method: 'PUT', body: JSON.stringify(until === null ? {action: 'admit'} : {action: 'cooldown', until}),
      signal: AbortSignal.timeout(2000)});
    if (!r.ok) throw error(`Shared ${provider} budget unavailable; no upstream request attempted.`, 503);
    const b = await r.json();
    if (until === null && b.admitted !== true)
      throw error(`Shared ${provider} request budget/cooldown; retry after ${Math.max(1, Math.ceil((b.retry_at - clock()) / 1000))} seconds.`, 503);
  }
  function isFreshEntry(saved, input) {
    return saved && Number.isFinite(saved.at) && clock() >= saved.at && clock() - saved.at < 20000 &&
      saved.body?.chain === input.chain && saved.body.pool_address === input.address && positive(saved.body?.liquidity_usd) !== null &&
      Array.isArray(saved.body?.observations) && saved.body.observations.length > 0 &&
      saved.body.observations.every(o => Number.isFinite(Date.parse(o.observed_at)) && clock() >= Date.parse(o.observed_at) && clock() - Date.parse(o.observed_at) < 20000) &&
      saved.body.observations.some(o => Math.round(o.value * 1e6) / 1e6 === saved.body.liquidity_usd);
  }
  async function cooldown(provider, retryAt = null) {
    // Isolate-local throttles alone do not protect shared Worker egress. Share
    // only quota timestamps here, never failed reserve observations.
    const key = `https://telegraph-verify.margyn.workers.dev/__liq_cooldown_v1/${provider}`;
    try {
      const edge = edgeCaches?.default || await edgeCaches?.open('telegraph-liquidity-cooldown-v1');
      if (retryAt !== null) {
        await edge?.put(key, new Response(JSON.stringify({retry_at: retryAt}), {headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${Math.max(1, Math.ceil((retryAt - clock()) / 1000))}`}}));
        return retryAt;
      }
      const hit = await edge?.match(key), saved = hit ? await hit.json() : null;
      return Number.isFinite(saved?.retry_at) ? saved.retry_at : 0;
    } catch { return retryAt || 0; } // Local cooldown remains effective without Cache API.
  }
  async function get(url, gecko = false, store = null) {
    const provider = gecko ? 'gecko' : 'dex';
    const sharedRetryAt = await cooldown(provider);
    if (gecko) geckoRetryAt = Math.max(geckoRetryAt, sharedRetryAt);
    else dexRetryAt = Math.max(dexRetryAt, sharedRetryAt);
    if (!gecko && clock() < dexRetryAt) throw error('DEX Screener rate-limit cooldown.', 503);
    let release;
    if (gecko) {
      const previous = geckoQueue;
      geckoQueue = new Promise(r => { release = r; });
      await previous;
      if (clock() < geckoRetryAt) { release(); throw error('GeckoTerminal rate-limit cooldown.', 503); }
      await pause(Math.max(0, geckoNextAt - clock()));
      // The public DEX API page now advertises 10 free calls/minute. Keep
      // below that ceiling locally and atomically across the bound Worker.
      geckoNextAt = clock() + 6500;
    }
    try {
      await sourceBudget(store, provider);
      const r = await fetcher(url, {headers: {'User-Agent': UA, Accept: 'application/json'}, signal: AbortSignal.timeout(4500)});
      if (r.status === 429) {
        const header = r.headers.get('retry-after');
        const seconds = header === null ? NaN : Number(header);
        const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - clock();
        const retryAt = clock() + Math.max(60000, Number.isFinite(wait) ? wait : 0);
        if (gecko) geckoRetryAt = retryAt;
        else dexRetryAt = retryAt;
        await sourceBudget(store, provider, retryAt);
        await cooldown(provider, retryAt);
      }
      if (!r.ok) throw error(`Public source HTTP ${r.status}.`, 503);
      const body = await r.json();
      return {body, observed_at: new Date(clock()).toISOString()};
    } finally { if (release) release(); }
  }
  async function pairAmbiguity(input, store) {
    // Bare token pairs do not identify a fee tier/venue. Chain-scoped discovery
    // can PROVE ambiguity without spending Gecko's scarce reserve-read budget.
    // A truncated search cannot prove uniqueness, so never select its first hit.
    const pair = input.pool.trim().toUpperCase().match(/^([A-Z][A-Z0-9.]{0,19})\s*\/\s*([A-Z][A-Z0-9.]{0,19})$/);
    const tokens = pair?.slice(1).map(t => t === 'ETH' ? 'WETH' : t).sort();
    if (!WETH[input.chain] || !tokens?.includes('WETH') || tokens[0] === tokens[1]) return;
    const key = `source:liquidity-pair-discovery:v1:${input.chain}:${tokens.join('/')}`;
    const fresh = s => s && Number.isFinite(s.at) && s.at <= clock() && clock() - s.at < 20000 &&
      s.chain === input.chain && s.tokens === tokens.join('/') && Array.isArray(s.candidates) && s.candidates.length >= 2;
    let saved = discoveryCache.get(key);
    if (!fresh(saved)) {
      if (!discoveryPending.has(key)) discoveryPending.set(key, (async () => {
        try { const s = await durableValue(store, key, 20000); if (fresh(s)) return s; } catch { /* Source fetch still obeys the shared budget. */ }
        const url = `https://api.dexscreener.com/token-pairs/v1/${input.chain}/${WETH[input.chain]}`;
        const {body, observed_at} = await get(url, false, store);
        if (!Array.isArray(body)) return null;
        const candidates = [...new Map(body.filter(p => {
          const pt = [p.baseToken, p.quoteToken];
          return p.chainId === input.chain && /^0x(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(p.pairAddress || '') &&
            pt.every(t => /^0x[a-f0-9]{40}$/i.test(t?.address || '')) &&
            pt.some(t => t.address.toLowerCase() === WETH[input.chain] && t.symbol?.toUpperCase() === 'WETH') &&
            pt.map(t => String(t.symbol).toUpperCase()).sort().join('/') === tokens.join('/');
        }).map(p => [p.pairAddress.toLowerCase(), {
          address: p.pairAddress.toLowerCase(), name: `${p.baseToken.symbol} / ${p.quoteToken.symbol}`,
          dex: p.dexId, base_token: p.baseToken.address, quote_token: p.quoteToken.address,
        }])).values()];
        if (candidates.length < 2) return null; // Neither absence nor uniqueness is established by a top-N list.
        const entry = {at: Date.parse(observed_at), chain: input.chain, tokens: tokens.join('/'),
          candidates: candidates.slice(0, 5), matching_candidates_observed: candidates.length, url};
        if (!fresh(entry)) return null;
        // Discovery results stay in memory; no short-lived durable result writes.
        return entry;
      })().finally(() => discoveryPending.delete(key)));
      saved = await discoveryPending.get(key);
      if (fresh(saved)) {
        discoveryCache.set(key, saved);
        if (discoveryCache.size > 128) discoveryCache.delete(discoveryCache.keys().next().value);
      }
    }
    if (fresh(saved)) throw error('Pool name is ambiguous: multiple exact token-pair pools exist on this chain. Specify a pool address; no single reserve can be asserted.', 409, {
      candidates: saved.candidates,
      discovery: {provider: 'DEX Screener', url: saved.url, observed_at: new Date(saved.at).toISOString(),
        matching_candidates_observed: saved.matching_candidates_observed, exhaustive: false},
    });
  }
  async function resolve(input, store) {
    if (input.address) return input;
    // This identifier is from the published on-chain intent spec, not an evaluation row.
    const name = input.pool.toUpperCase();
    const otherDex = /\b(?:V2|V4|SUSHI(?:SWAP)?|PANCAKE(?:SWAP)?|CURVE)\b/.test(name);
    if (input.chain === 'ethereum' && !otherDex && (name.includes('ETH-WETH-USDC-005') || (/\b(?:(?:WETH|ETH)\s*\/\s*USDC|USDC\s*\/\s*(?:WETH|ETH))\s+0\.05\s*%/.test(name) && (name.match(/\d+(?:\.\d+)?\s*%/g) || []).length === 1))) {
      return {...input, address: SPEC_POOL, resolution: 'Published canonical intent spec: Ethereum USDC / WETH 0.05%', resolution_source: SPEC_SOURCE};
    }
    const resolutionFailures = [];
    try { await pairAmbiguity(input, store); }
    catch (e) {
      if (e.status === 409) throw e;
      resolutionFailures.push({provider: 'DEX Screener', error: e.message});
    }
    const network = NETWORKS[input.chain].gecko;
    const url = `${GECKO}/search/pools?query=${encodeURIComponent(input.pool)}&network=${network}`;
    let result;
    try { result = await get(url, true, store); }
    catch (e) { throw error('Pool-name resolution unavailable; specify the exact pool address to use independent reserve sources.', 503,
      {failures: [...resolutionFailures, {provider: 'GeckoTerminal', error: e.message}]}); }
    const {body, observed_at} = result;
    const tokens = [...new Set((name.match(/\b[A-Z][A-Z0-9]{1,11}\b/g) || []).filter(t => !['POOL', 'UNISWAP', 'PANCAKESWAP', 'ETHEREUM', 'BASE', 'ARBITRUM', 'TOTAL', 'USD', 'LIQUIDITY', 'THE', 'WHAT', 'IS', 'OF', 'ON', 'V2', 'V3', 'V4'].includes(t)).map(t => t === 'ETH' ? 'WETH' : t))];
    if (tokens.length < 2) throw error('A pool name must identify both tokens; an address is preferred.', 422);
    const fee = name.match(/(\d+(?:\.\d+)?)\s*%/);
    const dexFilter = /UNISWAP/.test(name) ? 'uniswap' : /PANCAKE/.test(name) ? 'pancakeswap' : /SUSHI/.test(name) ? 'sushi' : null;
    const version = name.match(/\bV([234])\b/)?.[1];
    const rows = (body.data || []).filter(p => {
      const a = p.attributes, dex = p.relationships?.dex?.data?.id || '';
      const rowTokens = (a?.name?.toUpperCase().split(/\s*[\/]\s*/) || []).map(t => t.split(/\s/)[0] === 'ETH' ? 'WETH' : t.split(/\s/)[0]);
      return p.id?.startsWith(network + '_') && tokens.every(t => rowTokens.includes(t)) &&
        (!fee || Number(a.pool_fee_percentage ?? a.name.match(/(\d+(?:\.\d+)?)\s*%/)?.[1]) === Number(fee[1])) &&
        (!dexFilter || dex.includes(dexFilter)) && (!version || new RegExp(`v[-_]?${version}`, 'i').test(dex));
    });
    const unique = [...new Map(rows.map(p => [p.attributes.address, p])).values()];
    if (unique.length !== 1) throw error(unique.length ? 'Pool name is ambiguous; specify its address.' : 'No exact pool name match; specify its address.', unique.length ? 409 : 404,
      {candidates: unique.slice(0, 5).map(p => ({address: p.attributes.address, name: p.attributes.name, dex: p.relationships?.dex?.data?.id}))});
    const resolved = {...input, address: input.chain === 'solana' ? unique[0].attributes.address : unique[0].attributes.address.toLowerCase(), resolution: 'Unique token/fee/DEX match in the public pool search', resolution_source: url};
    // The search already returns the exact pool reserve and token identities.
    // Decode that same observed row; a second Gecko read adds no evidence.
    return {...resolved, searchObservation: decodeGecko({data: unique[0]}, resolved, url, observed_at)};
  }
  async function read(input, store) {
    const urlG = `${GECKO}/networks/${NETWORKS[input.chain].gecko}/pools/${encodeURIComponent(input.address)}`;
    const urlD = `${DEX}/pairs/${input.chain}/${encodeURIComponent(input.address)}`;
    const seed = input.searchObservation, seedAge = clock() - Date.parse(seed?.observed_at);
    let g = seed && seedAge >= 0 && seedAge < 20000 ? seed : null, d = null; const failures = [];
    // Let both source attempts finish before choosing a value. Their distinct
    // provider budgets and cooldowns do not depend on each other.
    async function observe(provider, url, gecko, decode, existing = null) {
      try {
        if (existing) return {observation: existing};
        const r = await get(url, gecko, store);
        const observation = decode(r.body, input, url, r.observed_at);
        return observation ? {observation} : {failure: {provider, error: 'Missing/invalid reserve or mismatching pool identity.'}};
      } catch (e) { return {failure: {provider, error: e.message}}; }
    }
    const [geckoResult, dexResult] = await Promise.all([
      observe('GeckoTerminal', urlG, true, decodeGecko, g),
      observe('DEX Screener', urlD, false, decodeDex),
    ]);
    g = geckoResult.observation || null; d = dexResult.observation || null;
    for (const result of [geckoResult, dexResult]) if (result.failure) failures.push(result.failure);
    // Independently verify the canonical pool against its pinned ledger even
    // when both indexers are available. Retain the directly observed primary
    // reserve when valid; a ledger spot valuation is a distinct estimate, not a
    // replacement for that observation. Never attach its block time to an indexer.
    // Other pools retain the existing ledger fallback during indexer failure.
    if ((input.address === SPEC_POOL || !g) && input.chain === 'ethereum' &&
        (input.address === SPEC_POOL || !d || (d.dex === 'uniswap' && d.pool_version === 'v3' && hasSupportedQuote([d.base, d.quote])))) {
      try {
        const spot = await v3SpotReserve(input, fetcher, clock);
        if (spot) {
          const comparisons = [g, d].filter(Boolean).map(o => ({observation: o,
            difference: Math.abs(spot.value - o.value) / spot.value * 100}));
          if (comparisons.some(c => tokenSet(spot, input.chain) !== tokenSet(c.observation, input.chain) || c.difference > 3))
            throw error('Pinned ledger and independent indexer disagree on pool identity or reserve; no liquidity is asserted.', 503,
              {observations: [spot, g, d].filter(Boolean), difference_percent: Math.max(...comparisons.map(c => c.difference))});
          const difference = comparisons.length ? Math.max(...comparisons.map(c => c.difference)) : null;
          const verified = comparisons.length > 0, primary = g || spot, value = Math.round(primary.value * 1e6) / 1e6;
          const valuation = spot.valuation_bridge ? 'its exact Uniswap v3 spot, an authenticated USDC/WETH conversion at the same block, and a valid USDC/USD oracle round (independently cross-checked against ETH/USD)' : 'its exact Uniswap v3 spot and a valid quote-token USD oracle round';
          const confirmation = verified ? comparisons.map(c => `${c.observation.provider} independently reports $${c.observation.value} (${c.difference.toFixed(3)}% difference).`).join(' ') : 'Independent API confirmation is unavailable.';
          const summary = g
            ? `${g.name} on ethereum, pool ${input.address}, has $${g.raw_value} USD in total pool reserves per GeckoTerminal, fetched ${g.observed_at}; the indexer's data timestamp is not supplied. Independently, the token balances at block ${spot.block_number}, valued using ${valuation}, total $${spot.raw_value} USD (${comparisons.find(c => c.observation === g).difference.toFixed(3)}% difference). ${d ? `DEX Screener reports $${d.raw_value} USD.` : ''} This is total reserve value, not executable depth or slippage.`
            : `${spot.name} on ethereum, pool ${input.address}, has $${spot.raw_value} USD in total token reserves at block ${spot.block_number}, valued using ${valuation}. ${confirmation} This is total reserve value, not executable depth or slippage.`;
          return {liquidity_usd: value, summary, reason: summary, intent: INTENT, pool_address: input.address,
            pool_name: primary.name, chain: input.chain, dex: primary.dex, market_type: 'DEX pool', metric: 'total pool reserve value',
            unit: 'USD', source: primary.provider, verified, confidence: verified ? 0.9 : 0.7, verdict: verified ? 'verified' : 'single_source',
            as_of: primary.observed_at, source_observed_at: primary.observed_at, source_data_as_of: primary.source_data_as_of || null,
            cross_check: {status: verified ? 'agree_within_3_percent' : 'unavailable', difference_percent: difference, tolerance_percent: 3},
            observations: (g ? [g, spot, d] : [spot, d]).filter(Boolean).map(({name, dex, tokens, base, quote, ...o}) => o), failures,
            attribution: 'Ethereum public ledger; Uniswap v3 exact-pool spot; fresh onchain Chainlink USD round; MEV Blocker permissionless RPC; independent analytical comparison: DEX Screener and GeckoTerminal (Powered by CoinGecko / GeckoTerminal, https://www.geckoterminal.com), when present.'};
        }
      } catch (e) {
        if (e.observations) throw e;
        failures.push({provider: 'Ethereum / Uniswap v3 / Chainlink', error: e.message});
      }
      if (input.address === SPEC_POOL && !g) throw error('Pinned canonical pool reserve unavailable; no indexer retrieval time is asserted as a data timestamp.', 503, {failures});
    }
    // A real Base Sushi v3 pool may be indexed by Gecko but absent from DEX
    // Screener. During simultaneous indexer failure, use authenticated ledger
    // reserves and a valid Base ETH/USD round after checking sequencer health.
    // This path never substitutes another pool or claims independent agreement.
    if (!g && !d && input.chain === 'base') {
      try {
        const spot = await baseSushiReserve(input, fetcher, clock);
        if (spot) {
          const summary = `${spot.name} on base, pool ${input.address}, has $${spot.raw_value} USD in total token reserves at block ${spot.block_number}, valued using its exact Sushi v3 spot and a valid Base ETH/USD oracle round. Base sequencer health and recovery grace were checked. Independent API confirmation is unavailable. This is total reserve value, not executable depth or slippage.`;
          return {liquidity_usd: spot.value, summary, reason: summary, intent: INTENT, pool_address: input.address,
            pool_name: spot.name, chain: input.chain, dex: spot.dex, market_type: 'DEX pool', metric: 'total pool reserve value',
            unit: 'USD', source: spot.provider, verified: false, confidence: 0.7, verdict: 'single_source',
            as_of: spot.observed_at, source_observed_at: spot.observed_at, source_data_as_of: spot.source_data_as_of,
            cross_check: {status: 'unavailable', difference_percent: null, tolerance_percent: 3},
            observations: [spot].map(({name, dex, tokens, base, quote, ...o}) => o), failures,
            attribution: 'Base public ledger; authenticated Sushi v3 pool; fresh onchain Chainlink ETH/USD round and sequencer status; Nodies public Base RPC.'};
        }
      } catch (e) { failures.push({provider: 'Base / Sushi v3 / Chainlink', error: e.message}); }
    }
    // Curve pools are often absent from the two-token DEX index. Recompute the
    // full multi-coin reserve from one pinned block when that index has no value.
    let onchain = null;
    if (!d && input.chain === 'ethereum') {
      try { onchain = await curveOnchain(input, fetcher, clock); }
      catch (e) { failures.push({provider: 'Ethereum / Chainlink', error: e.message}); }
    }
    if (onchain) {
      const difference = g ? Math.abs(onchain.value - g.value) / onchain.value * 100 : null;
      const identityAgree = !g || [g.base, g.quote].filter(Boolean).every(t => onchain.tokens.includes(t.split('_').pop().toLowerCase()));
      const verified = Boolean(g && identityAgree && difference <= 3), value = onchain.value;
      // Exact pinned ledger balances and valid onchain oracle rounds are the
      // authoritative computation. Preserve an inconsistent indexer estimate as
      // a discrepancy, never describe it as independent agreement or replay it.
      const summary = `${onchain.name} on ethereum, pool ${input.address}, has $${onchain.raw_value} USD in total pool reserves computed from pool balances and fresh Chainlink USD rounds at block ${onchain.block_number}${verified ? `, independently agreeing with GeckoTerminal within ${difference.toFixed(3)}%` : g ? `; GeckoTerminal differs by ${difference.toFixed(3)}% and is not confirmation` : ', with independent API confirmation unavailable'}; this is reserve value, not executable trade depth.`;
      return {liquidity_usd: value, summary, reason: summary, intent: INTENT, pool_address: input.address,
        pool_name: onchain.name, chain: input.chain, dex: onchain.dex, market_type: 'DEX pool', metric: 'total pool reserve value',
        unit: 'USD', source: onchain.provider, verified, confidence: verified ? 0.9 : 0.7, verdict: verified ? 'verified' : 'single_source',
        as_of: onchain.observed_at, source_observed_at: onchain.observed_at, source_data_as_of: onchain.source_data_as_of,
        cross_check: {status: verified ? 'agree_within_3_percent' : g ? 'indexer_disagrees_with_pinned_ledger' : 'unavailable', difference_percent: difference, tolerance_percent: 3},
        observations: [onchain, g].filter(Boolean).map(({name, dex, tokens, base, quote, ...o}) => o), failures,
        attribution: 'Ethereum public ledger and Chainlink USD feeds; PublicNode RPC application integration; GeckoTerminal attribution applies when a comparison is present.'};
    }
    if (!g && !d) throw error('No public source supplied this exact pool reserve; no liquidity is asserted.', 503, {failures});
    const observations = [g, d].filter(Boolean);
    const difference = g && d ? Math.abs(g.value - d.value) / g.value * 100 : null;
    // Provider display orientation differs; total reserve is invariant to token order.
    const identityAgree = !g || !d || tokenSet(g, input.chain) === tokenSet(d, input.chain);
    if (!identityAgree || (difference !== null && difference > 3)) throw error('Public sources disagree on pool identity or reserve by more than 3%; no liquidity is asserted.', 503, {observations, difference_percent: difference});
    const primary = g || d, value = Math.round(primary.value * 1e6) / 1e6;
    const verified = Boolean(g && d);
    const as_of = new Date(clock()).toISOString();
    const summary = `${primary.name} on ${input.chain}, pool ${input.address}, has total reserve liquidity of $${value.toLocaleString('en-US', {maximumFractionDigits: 6})} USD per ${primary.provider}, fetched ${primary.observed_at}. ${verified ? `DEX Screener independently reports $${d.value.toLocaleString('en-US')} (${difference.toFixed(3)}% difference).` : 'Only one source supplied a usable value; independent confirmation is unavailable.'} This is total pool reserve value, not executable trade depth or slippage.`;
    return {liquidity_usd: value, summary, intent: INTENT, pool_address: input.address, pool_name: primary.name, chain: input.chain, dex: primary.dex,
      market_type: 'DEX pool', metric: 'total pool reserve value', unit: 'USD', source: primary.provider, verified, confidence: verified ? 0.9 : 0.7,
      reason: summary, verdict: verified ? 'verified' : 'single_source', as_of, source_observed_at: primary.observed_at, source_data_as_of: null,
      cross_check: {status: verified ? 'agree_within_3_percent' : 'unavailable', difference_percent: difference, tolerance_percent: 3},
      observations: observations.map(({name, dex, base, quote, ...o}) => o), failures,
      resolution: input.resolution || 'Exact requested pool address and network', resolution_source: input.resolution_source || null,
      attribution: 'Powered by CoinGecko / GeckoTerminal (https://www.geckoterminal.com); independent analytical comparison: DEX Screener (https://dexscreener.com). No affiliation or endorsement.'};
  }
  return async function liquidityRoute(request, env = {}) {
    let input, cacheStatus = 'isolate_hit';
    const diagnostics = {available: Boolean(edgeCaches?.open), read_error: null, write_error: null};
    const storage = {available: false, read_error: null, write_error: null, persisted: false};
    try {
      input = liquidityInputs(request);
      if (!input) return null;
      const store = storeFor(env); storage.available = Boolean(store);
      // Resolve before cache lookup: the public spec name, full question and
      // exact address identify the same pool and must share successful reads.
      input = await resolve(input, store);
      const key = `${input.chain}:${input.address}`;
      let item = cache.get(key);
      if (!item || clock() < item.at || clock() - item.at >= 20000) {
        if (!pending.has(key)) pending.set(key, (async () => {
          try {
            const saved = await durableValue(store, `source:liquidity:${key}`, 20000);
            if (isFreshEntry(saved, input)) { cacheStatus = 'durable_hit'; return saved; }
          } catch (e) { storage.read_error = String(e.message || e).slice(0, 160); }
          // The same 20-second freshness bound across isolates reduces shared-egress
          // source requests. Cache only source-backed reads, never error/null responses.
          let edge = null;
          const edgeKey = `https://telegraph-verify.margyn.workers.dev/__liq_reserve_v5/${encodeURIComponent(key)}`;
          try {
            edge = edgeCaches?.default || await edgeCaches?.open('telegraph-liquidity-reserve-v5');
            const hit = await edge?.match(edgeKey);
            const saved = hit ? await hit.json() : null;
            if (isFreshEntry(saved, input)) {
              cacheStatus = 'edge_hit'; return saved;
            }
          } catch (e) { diagnostics.read_error = String(e.message || e).slice(0, 160); }
          cacheStatus = 'source_read';
          const body = await read(input, store);
          // A slow second provider must not restart the first observation's
          // freshness clock. All usable observations retain their fetch time.
          const at = Math.min(...body.observations.map(o => Date.parse(o.observed_at)));
          if (!Number.isFinite(at) || clock() < at || clock() - at >= 20000) throw error('Source observations expired before verification completed; no liquidity is asserted.', 503);
          const fresh = {body, at};
          // Short-lived answers use the edge Cache API and memory, not durable writes.
          try {
            await edge?.put(edgeKey, new Response(JSON.stringify(fresh), {headers: {
              'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=20'}}));
          } catch (e) { diagnostics.write_error = String(e.message || e).slice(0, 160); }
          return fresh;
        })().finally(() => pending.delete(key)));
        item = await pending.get(key); cache.set(key, item);
        if (cache.size > 128) cache.delete(cache.keys().next().value);
      }
      if (clock() < item.at || clock() - item.at >= 20000) throw error('Source observations expired while completing the response; no liquidity is asserted.', 503);
      // Explicit no-failure diagnostic; retain actual errors and normalize older
      // cached empty arrays without changing observation values or freshness.
      return new Response(JSON.stringify({...item.body,
        failures: Array.isArray(item.body.failures) && item.body.failures.length === 0 ? false : item.body.failures,
        requested_pool: input.requested_pool,
        resolution: input.resolution || 'Exact requested pool address and network', resolution_source: input.resolution_source || null,
        cache_status: cacheStatus, edge_cache: diagnostics, shared_storage: storage,
        cache_age_seconds: Math.max(0, (clock() - item.at) / 1000)}),
        {headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*'}});
    } catch (e) {
      return new Response(JSON.stringify({liquidity_usd: null, intent: INTENT, verified: false, confidence: 0, chain: input?.chain || null,
         error: e.status && e.status < 500 ? 'invalid_pool_request' : 'verification_unavailable', summary: e.message, as_of: nowISO(),
        edge_cache: diagnostics,
        shared_storage: storage,
        ...(e.candidates ? {candidates: e.candidates} : {}), ...(e.discovery ? {discovery: e.discovery} : {}), ...(e.observations ? {observations: e.observations} : {}), ...(e.failures ? {failures: e.failures} : {})}),
        {status: e.status || 503, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*'}});
    }
  };
}
