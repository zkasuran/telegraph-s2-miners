// Independently implemented public-contract reader; no aggregator values used.
import { CHAINS, SELECTORS } from './yield-config.js';
import { AVALANCHE } from './yield-avalanche.js';

// Address/deployment facts are unchanged. Polygon documents a dedicated free
// community RPC service. Use that published service instead of the generic
// Tenderly gateway; do not rotate between their URLs after quota refusals.
const YIELD_CHAINS = {...CHAINS, avalanche: AVALANCHE,
  polygon: {...CHAINS.polygon, rpcs: ['https://polygon.drpc.org',
    'https://tenderly.rpc.polygon.community', 'https://polygon-bor-rpc.publicnode.com']}};
const YIELD_CHAIN_IDS = new Map(Object.entries(YIELD_CHAINS).map(([name, config]) => [String(config.id), name]));

const YEAR = 31536000;
const TTL = 45000;
const HEAD_TTL = 10000;
const UA = 'VerifyWire-Yield/3.0 (Telegraph; bounded cached public contract verification)';
const aliases = {eth: 'ethereum', mainnet: 'ethereum', arb: 'arbitrum', 'arbitrum one': 'arbitrum', op: 'optimism', matic: 'polygon', 'polygon pos': 'polygon',
  'avalanche c-chain': 'avalanche', 'avalanche c chain': 'avalanche', 'c-chain': 'avalanche'};
const failure = (message, status = 400) => Object.assign(new Error(message), {status});
const round = x => Math.round(x * 1e6) / 1e6;
const word = x => BigInt(x).toString(16).padStart(64, '0');

// Actual ERC20 symbol() values cross-checked on both RPC providers. Address-book
// Solidity identifiers are retained as aliases, not mistaken for token tickers.
const SYMBOL_KEYS = {
  '1INCH': 'ONE_INCH',
  'PT-SUSDE-27NOV2025': 'PT_SUSDE_27NOV2025',
  'PT-USDE-5FEB2026': 'PT_USDE_5FEB2026',
  'PT-USDE-7MAY2026': 'PT_USDE_7MAY2026',
  'PT-EUSDE-29MAY2025': 'PT_EUSDE_29MAY2025',
  'PT-SUSDE-31JUL2025': 'PT_SUSDE_31JUL2025',
  'PT-USDE-31JUL2025': 'PT_USDE_31JUL2025',
  'PT-EUSDE-14AUG2025': 'PT_EUSDE_14AUG2025',
  'PT-SUSDE-25SEP2025': 'PT_SUSDE_25SEP2025',
  'PT-USDE-25SEP2025': 'PT_USDE_25SEP2025',
  'PT-USDE-27NOV2025': 'PT_USDE_27NOV2025',
  'PT-SUSDE-5FEB2026': 'PT_SUSDE_5FEB2026',
  'PT-SUSDE-7MAY2026': 'PT_SUSDE_7MAY2026',
  'PT-SRUSDE-2APR2026': 'PT_SRUSDE_2APR2026',
  'PT-SRUSDE-25JUN2026': 'PT_SRUSDE_25JUN2026',
  'PT-USDG-28MAY2026': 'PT_USDG_28MAY2026',
  'PT-SRUSDE-22OCT2026': 'PT_SRUSDE_22OCT2026',
};
// Arbitrum USDT's on-chain symbol is USD₮0. Circle also explicitly names
// 0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8 "USDC.e" (bridged USDC),
// although that ERC20's symbol() still returns "USDC". Keep both aliases
// network-scoped; plain USDC continues to select the distinct native reserve.
// Circle's Polygon PoS issuer notice identifies USDC.e at 0x2791...4174,
// distinct from native USDC at 0x3c499...3359. Resolve that published name
// only on this chain; never treat a bridged reserve as Circle-native USDC.
const CHAIN_SYMBOL_KEYS = {arbitrum: {'USD₮0': 'USDT', 'USDC.E': 'USDCE'},
  polygon: {'USDC.E': 'USDCE'}};
const tokenKey = (value, chain) => CHAIN_SYMBOL_KEYS[chain]?.[value.toUpperCase()] || SYMBOL_KEYS[value.toUpperCase()] || value.toUpperCase();

// Complete ERC20 names fetched from both Ethereum services at the same block.
// Scope names to the corroborated chain AND address: identical names on another
// network are not evidence of native/bridged identity. No ETH/BTC substitution.
const TOKEN_NAMES = {ethereum: {
  'USD COIN': '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  'TETHER USD': '0xdac17f958d2ee523a2206206994597c13d831ec7',
  'WRAPPED ETHER': '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2',
  'WRAPPED BTC': '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599',
}};
const completeName = value => String(value).trim().replace(/\s+/g, ' ').toUpperCase();
// Circle identifies these bridged names separately from native USDC. Reuse
// the configured addresses and do not infer a bridged reserve on other chains.
const BRIDGED_USDC = {arbitrum: CHAINS.arbitrum.tokens.USDCE, polygon: CHAINS.polygon.tokens.USDCE};
const bridgedUsdcName = /(?<![A-Za-z0-9₮._-])bridged\s+usdc(?:\.e)?(?:-denominated)?(?![A-Za-z0-9₮_-]|\.[A-Za-z0-9₮_-])/gi;

// Additional base-asset markets from the official Compound deployment records.
// Each selected contract must independently attest baseToken() on both providers;
// collateral in the USDC market is never reported as an interest-bearing deposit.
const COMET_MARKETS = {
  ethereum: {
    WETH: {comet: '0xA17581A9E3356d9A858b789D68B4d866e593aE94', deployment: 'mainnet/weth'},
    USDT: {comet: '0x3Afdc9BCA9213A35503b077a6072F3D0d5AB0840', deployment: 'mainnet/usdt'},
    USDS: {comet: '0x5D409e56D886231aDAf00c8775665AD0f9897b56', deployment: 'mainnet/usds'},
    WBTC: {comet: '0xe85Dc543813B8c2CFEaAc371517b925a166a9293', deployment: 'mainnet/wbtc'},
    WSTETH: {comet: '0x3D0bb1ccaB520A66e607822fC55BC921738fAFE3', deployment: 'mainnet/wsteth'},
  },
  base: {
    WETH: {comet: '0x46e6b214b524310239732D51387075E0e70970bf', deployment: 'base/weth'},
    USDS: {comet: '0x2c776041CCFe903071AF44aa147368a9c8EEA518', deployment: 'base/usds',
      asset: '0x820C137fa70C8691f0e44Dc420a5e53c168921Dc'},
    USDBC: {comet: '0x9c4ec768c28520B50860ea7a15bd7213a9fF58bf', deployment: 'base/usdbc'},
    AERO: {comet: '0x784efeB622244d2348d4F2522f8860B96fbEcE89', deployment: 'base/aero',
      asset: '0x940181a94A35A4569E4529A3CDfB74e38FD98631'},
  },
  arbitrum: {
    WETH: {comet: '0x6f7D514bbD4aFf3BcD1140B7344b32f063dEe486', deployment: 'arbitrum/weth'},
    USDT: {comet: '0xd98Be00b5D27fc98112BdE293e487f8D4cA57d07', deployment: 'arbitrum/usdt'},
    USDCE: {comet: '0xA5EDBDD9646f8dFF606d7448e414884C7d905dCA', deployment: 'arbitrum/usdc.e'},
  },
  optimism: {
    USDT: {comet: '0x995E394b8B2437aC8Ce61Ee0bC610D617962B214', deployment: 'optimism/usdt'},
    WETH: {comet: '0xE36A30D249f7761327fd973001A32010b521b6Fd', deployment: 'optimism/weth'},
  },
};

export function apyFromPerSecond(rate) {
  if (!Number.isFinite(rate) || rate < 0) throw failure('Invalid per-second rate.', 502);
  // log1p/expm1 avoid cancellation at small interest rates.
  const value = Math.expm1(YEAR * Math.log1p(rate)) * 100;
  if (!Number.isFinite(value) || value < 0 || value > 1000) throw failure('APY outside the intent range.', 502);
  return value;
}

// Public Aave ReserveConfigurationMap ABI. Decode only current operational
// flags and the configured cap; neither is proof of remaining deposit capacity.
export function reserveStatus(configuration) {
  const value = BigInt(configuration);
  const flag = bit => (value & (1n << BigInt(bit))) !== 0n;
  const active = flag(56), frozen = flag(57), paused = flag(60);
  return {active, frozen, paused, borrowing_enabled: flag(58),
    supplies_permitted_by_flags: active && !frozen && !paused,
    supply_cap_tokens: ((value >> 116n) & ((1n << 36n) - 1n)).toString(),
    supply_cap_scope: 'Configured limit in whole reserve tokens; zero means no cap. Remaining capacity is not measured.'};
}

// Put the answer and its evidence before ancillary diagnostics for bounded readers.
// Reordering preserves every observed value and the original observation time.
export function formatYieldAnswer(body) {
  const network = YIELD_CHAINS[body.chain]?.name || body.chain;
  const status = body.reserve_status;
  // Keep normal rate answers concise. State actual blocking restrictions in the
  // prose; detailed flags and cap semantics remain in the structured evidence.
  const restrictions = status ? [!status.active && 'inactive', status.frozen && 'frozen', status.paused && 'paused'].filter(Boolean) : [];
  const conditions = restrictions.length ?
    `This reserve is ${restrictions.join(' and ')}; new supplies are blocked by these reserve flags. ` : '';
  // Deterministic rendering of already verified facts. Keep the entire existing
  // response contract, including the exact raw-rate and pinned-block evidence.
  const answer = `The current supply APY for ${body.symbol} on ${body.protocol} on ${network} is ${body.supply_apy} basis points (${body.supply_apy_percent}%). ` +
    conditions +
    `The supply APR is ${body.supply_apr_percent}%, and the variable borrow APY is ${body.variable_borrow_apy_percent}%. ` +
    `These are constant-rate annualizations of the pool's on-chain interest rates; reward-token incentives are excluded. ` +
    `Both RPC providers, ${body.sources.join(' and ')}, returned identical raw supply and borrow rates at block ${body.block_number}, dated ${body.block_timestamp}. ` +
    `The observation was retrieved at ${body.as_of}. One percent equals 100 basis points.`;
  return {supply_apy: body.supply_apy, unit: body.unit, answer, summary: body.summary,
    project: body.project, symbol: body.symbol, chain: body.chain,
    verified: body.verified, as_of: body.as_of, block_number: body.block_number,
    block_timestamp: body.block_timestamp, sources: body.sources, ...body,
    ...(conditions ? {summary: body.summary + ' ' + conditions.trim()} : {})};
}

function project(value) {
  const text = String(value).trim().toLowerCase();
  if (/\bv[1245]\b|version\s*[1245]/.test(text)) throw failure('Only version 3 lending markets are served.', 422);
  if (/^aave(?:[ _-]*(?:v(?:ersion)?[ _-]*)?3)?$/.test(text)) return 'aave-v3';
  if (/^compound(?:[ _-]*(?:v(?:ersion)?[ _-]*)?3|[ _-]*iii)?$/.test(text)) return 'compound-v3';
  throw failure('Unsupported lending project; name Aave V3 or Compound V3.', 422);
}

export function yieldInputs(request) {
  const url = new URL(request.url), q = url.searchParams;
  if (request.method !== 'GET') throw failure('Use GET with query parameters.', 405);
  if (url.search.length > 4096) throw failure('Request too large.', 413);
  // Scan each alias independently: two fields may supplement each other but
  // their boundary must not manufacture a project, chain or token name.
  const questions = [...new Set(['question', 'query', 'q'].flatMap(key => q.getAll(key)).filter(Boolean))];
  const questionProjects = questions.flatMap(text => [...text.matchAll(/\b(aave|compound)(?:[ _-]*(v(?:ersion)?[ _-]*\d+|iii|\d+))?\b/gi)])
    .map(m => project(m[0]));
  const named = [...q.getAll('project'), ...q.getAll('protocol')].filter(Boolean).map(project).concat(questionProjects);
  if (new Set(named).size > 1) throw failure('Conflicting projects.');
  const selectedProject = named[0] || 'aave-v3'; // legacy asset-only requests refer to Aave
  function chain(value) {
    const raw = String(value).trim();
    // A complete EIP-155 reference is just an alias for a configured network.
    const id = /^(?:eip155:)?([1-9]\d{0,9})$/.exec(raw)?.[1];
    const key = raw.toLowerCase().replace(/\s+/g, ' ').replace(/ mainnet$/, '');
    const result = id === undefined ? (aliases[key] || key) : YIELD_CHAIN_IDS.get(id);
    if (!Object.hasOwn(YIELD_CHAINS, result)) throw failure('Unsupported chain.', 422);
    return result;
  }
  // Official network names must resolve identically in structured and verbatim inputs.
  const networkNames = /\b(op\s+mainnet|arbitrum(?:\s+one)?|ethereum|base|optimism|polygon(?:\s+pos)?|avalanche(?:\s+c[- ]chain)?|c-chain)\b/gi;
  // Bare OP remains an asset symbol unless it occupies a location clause.
  const opLocation = /\b(?:on\s+|(?:network|chain)\s*[:=]\s*)op\b(?![-_]|\.\w|\s+(?:mainnet|stack|token|asset)\b)/gi;
  const hasOpLocation = questions.some(text => [...text.matchAll(opLocation)].length > 0);
  // Recognize explicit namespace tokens, not unlabelled numbers. Give malformed
  // references to the same strict resolver rather than falling back to Ethereum.
  const evmReferences = /(?<![\w./:-])eip155:[^\s,;!?()[\]{}"'`<>]*/gi;
  const questionIds = questions.flatMap(text => [...text.matchAll(evmReferences)]).map(([token]) => chain(token.replace(/\.$/, '')));
  const locationPrefix = /\b(?:on|network|chain)\s*[:=]?\s*$/i;
  const structuredChains = [...q.getAll('chain'), ...q.getAll('network')].filter(Boolean);
  const networkMentions = questions.flatMap(text => [...text.matchAll(networkNames)]);
  const networkContext = structuredChains.length || questionIds.length || hasOpLocation || networkMentions
    .some(m => m[1].toLowerCase() !== 'base' || locationPrefix.test(m.input.slice(0, m.index)));
  const questionChains = networkMentions.filter(m => {
    if (m[1].toLowerCase() !== 'base') return true;
    // "base APY"/"base supply rate" describe interest, not a second network.
    // Explicit location wording still names Base, including "on Base APY".
    const before = m.input.slice(0, m.index), after = m.input.slice(m.index + m[0].length);
    const located = locationPrefix.test(before);
    const interest = /^\s+(?:(?:supply|borrow|lending|deposit)\s+)?(?:apy|apr|yield|rate|interest|asset|token)\b/i.test(after);
    // If Base is the only network signal, preserve the existing interpretation
    // rather than silently changing a terse "Base APY" request to Ethereum.
    return located || !interest || !networkContext;
  }).map(m => chain(m[1]));
  // Refuse an explicitly named unsupported network rather than defaulting to Ethereum.
  if (questions.some(text => /\b(solana|bsc|bnb|sepolia|gnosis|fantom|fuji|zkevm|amoy|mumbai)\b|polygon\s+zk[e -]?vm/i.test(text))) throw failure('Unsupported chain.', 422);
  const namedChains = [...structuredChains.map(chain), ...questionChains, ...questionIds];
  if (hasOpLocation) namedChains.push('optimism');
  if (new Set(namedChains).size > 1) throw failure('Conflicting chains.');
  const selectedChain = namedChains[0] || 'ethereum';
  let config = YIELD_CHAINS[selectedChain];
  // Official Compound-only base assets do not imply a listed Aave reserve.
  // These addresses and market identities were corroborated on two providers.
  if (selectedProject === 'compound-v3') {
    const extra = Object.entries(COMET_MARKETS[selectedChain] || {})
      .filter(([, market]) => market.asset).map(([symbol, market]) => [symbol, market.asset]);
    if (extra.length) config = {...config, tokens: {...config.tokens, ...Object.fromEntries(extra)}};
  }
  function asset(value) {
    const key = String(value).trim();
    const name = completeName(key);
    if (name === 'BRIDGED USDC' || name === 'BRIDGED USDC.E') {
      const address = BRIDGED_USDC[selectedChain];
      if (!address) throw failure('No supported Bridged USDC identity on the requested chain.', 422);
      return asset(address);
    }
    const namedAddress = TOKEN_NAMES[selectedChain]?.[name];
    if (namedAddress) return asset(namedAddress);
    if (/^0x[0-9a-f]{40}$/i.test(key)) {
      const match = Object.entries(config.tokens).find(([, address]) => address.toLowerCase() === key.toLowerCase());
      return {address: key.toLowerCase(), symbol: match?.[0] || key.toLowerCase()};
    }
    const symbol = tokenKey(key, selectedChain);
    if (!config.tokens[symbol]) throw failure('Unknown reserve symbol on the requested chain.', 422);
    return {address: config.tokens[symbol].toLowerCase(), symbol};
  }
  const explicit = ['symbol', 'asset', 'token'].flatMap(key => q.getAll(key)).filter(Boolean).map(asset);
  const pathAsset = decodeURIComponent(url.pathname.replace(/^\/yield\/?/, ''));
  if (pathAsset) explicit.push(asset(pathAsset));
  function questionAssets(text) {
    let assetQuestion = text.replace(/\b(?:aave|compound)[ _-]+(?:v(?:ersion)?[ _-]*3|iii|3)\b/gi, '')
      .replace(/\b(?:on|at|from)\s+(?:aave|compound)\b/gi, '')
      // OP in the network name is not a second requested reserve symbol.
      .replace(networkNames, '').replace(evmReferences, ' ').replace(opLocation, ' ');
    const nameAssets = [];
    // Consume the whole name before scanning for tickers such as native USDC.
    assetQuestion = assetQuestion.replace(bridgedUsdcName, () => {
      nameAssets.push(asset('Bridged USDC'));
      return ' ';
    });
    for (const [name, address] of Object.entries(TOKEN_NAMES[selectedChain] || {})) {
      // Full phrase boundaries exclude compound tickers such as USD Coin.e and
      // "Unwrapped Ether". Remove a matched name before ordinary ticker parsing.
      const phrase = name.split(' ').join('\\s+');
      const pattern = new RegExp('(?<![A-Za-z0-9₮._-])' + phrase + '(?![A-Za-z0-9₮._-])', 'gi');
      assetQuestion = assetQuestion.replace(pattern, () => { nameAssets.push(asset(address)); return ' '; });
    }
    // Treat a compound ticker such as PT-USDe-5FEB2026 as one token.
    const tickerWords = [...assetQuestion.matchAll(/0x[0-9a-f]{40}|\b[A-Za-z0-9₮]+(?:[._-][A-Za-z0-9₮]+)*\b/gi)]
      .map(([word]) => {
        // Accept a denomination adjective without splitting a compound ticker.
        const symbol = word.replace(/-denominated$/i, "");
        const listed = value => Object.hasOwn(config.tokens, tokenKey(value, selectedChain));
        return !listed(word) && symbol !== word && listed(symbol) ? symbol : word;
      });
    if (tickerWords.some(s => /^PT[-_]/i.test(s) && !config.tokens[tokenKey(s, selectedChain)])) {
      throw failure('Unknown principal-token reserve; name a supported full symbol or contract address.', 422);
    }
    const textAssets = tickerWords.filter(s => /^0x[0-9a-f]{40}$/i.test(s) || config.tokens[tokenKey(s, selectedChain)]).map(asset);
    return [...nameAssets, ...textAssets];
  }
  const assets = [...explicit, ...questions.flatMap(questionAssets)];
  if (!assets.length) throw failure('Name the requested asset; no USDC substitution is made.');
  if (new Set(assets.map(a => a.address)).size > 1) throw failure('Conflicting assets.');
  const selectedAsset = assets[0];
  const compoundAssets = [config.tokens.USDC, selectedChain === 'polygon' ? config.tokens.USDCE : null]
    .filter(Boolean).map(a => a.toLowerCase());
  if (selectedProject === 'compound-v3') {
    if (!config.comet) throw failure('No supported Compound V3 deployment on the requested chain.', 422);
    const market = Object.entries(COMET_MARKETS[selectedChain] || {})
      .find(([symbol]) => config.tokens[symbol]?.toLowerCase() === selectedAsset.address)?.[1];
    if (market) {
      // Per-request configuration: never mutate the USDC default or another request.
      config = {...config, comet: market.comet,
        address_sources: [config.address_sources[0],
          `https://raw.githubusercontent.com/compound-finance/comet/main/deployments/${market.deployment}/roots.json`]};
    } else if (!compoundAssets.includes(selectedAsset.address)) {
      throw failure('No supported Compound V3 base-asset market for this asset and chain; collateral earns no supply interest.', 422);
    }
  }
  return {project: selectedProject, chain: selectedChain, asset: selectedAsset, config,
    project_assumed: !named.length, chain_assumed: !namedChains.length};
}

function uint(value, width = 64) {
  if (typeof value !== 'string' || !new RegExp(`^0x[0-9a-fA-F]{${width}}$`).test(value)) {
    throw failure('Malformed contract return value.', 502);
  }
  return BigInt(value);
}

export function createYieldRoute(fetchImpl = (...args) => fetch(...args), clock = () => Date.now(),
                                 pause = ms => new Promise(resolve => setTimeout(resolve, ms)),
                                 sharedCache = null) {
  const cache = new Map(), pending = new Map(), retryAfter = new Map(), heads = new Map();
  const limitedUsage = new Map();
  let deliveryTail = Promise.resolve(), lastDelivery = -Infinity;
  let lastCommunityDelivery = -Infinity;
  // Serialize upstream calls across simultaneous markets; never rapidly retry a 429.
  function rpc(url, calls) {
    // dRPC's public free endpoint permits at most three calls per batch. Keep
    // larger Compound observations at their original pinned block, and send
    // permitted chunks through the same pacing/cooldown queue. A failed chunk
    // rejects the whole observation; partial results are never verified facts.
    if (new URL(url).hostname.endsWith('.drpc.org') && calls.length > 3) {
      return (async () => {
        const values = [];
        for (let i = 0; i < calls.length; i += 3) {
          values.push(...await rpc(url, calls.slice(i, i + 3)));
        }
        return values;
      })();
    }
    const operation = deliveryTail.then(async () => {
      if (clock() < (retryAfter.get(url) || 0)) throw failure('RPC in rate-limit cooldown: ' + url, 502);
      const wait = 100 - (clock() - lastDelivery);
      if (wait > 0) await pause(wait);
      const community = url === 'https://tenderly.rpc.polygon.community';
      if (community) {
        const sourceWait = 1100 - (clock() - lastCommunityDelivery);
        if (sourceWait > 0) await pause(sourceWait);
      }
      try { return await rpcNow(url, calls); }
      finally { lastDelivery = clock(); if (community) lastCommunityDelivery = clock(); }
    });
    deliveryTail = operation.catch(() => {});
    return operation;
  }
  async function rpcNow(url, calls) {
    if (clock() < (retryAfter.get(url) || 0)) throw failure('RPC in rate-limit cooldown: ' + url, 502);
    if (url.startsWith('https://public.1rpc.io/')) {
      const day = Math.floor(clock() / 86400000);
      const usage = limitedUsage.get(url);
      const count = usage?.day === day ? usage.count : 0;
      // Public 1RPC advertises 200 requests/day. Last-resort use only, conservative cap.
      if (count + calls.length > 120) throw failure('Last-resort public RPC daily budget exhausted.', 502);
      limitedUsage.set(url, {day, count: count + calls.length});
    }
    const payload = calls.map(([method, params], i) => ({jsonrpc: '2.0', id: i + 1, method, params}));
    for (let attempt = 0; attempt < 2; attempt++) {
      let response;
      try {
        response = await fetchImpl(url, {method: 'POST', headers: {'Content-Type': 'application/json', 'User-Agent': UA},
          body: JSON.stringify(payload), signal: AbortSignal.timeout(4500)});
      } catch (error) { throw failure('RPC delivery unavailable: ' + error.message, 502); }
      if (response.status === 429) {
        const header = response.headers.get('Retry-After');
        const seconds = Number(header), absolute = Date.parse(header);
        const delay = Number.isFinite(seconds) ? seconds * 1000 : Number.isFinite(absolute) ? absolute - clock() : 60000;
        retryAfter.set(url, clock() + Math.max(url.startsWith('https://public.1rpc.io/') ? 86400000 : 60000, delay));
        throw failure('RPC HTTP 429: ' + url, 502);
      }
      if ([502, 503, 504].includes(response.status) && attempt === 0) { await pause(700); continue; }
      if (!response.ok) throw failure('RPC HTTP ' + response.status + ': ' + url, 502);
      const body = await response.json();
      if (!Array.isArray(body) || body.length !== calls.length) throw failure('Invalid RPC batch.', 502);
      if (body.some(row => row?.error && /rate.?limit|too many requests|quota|throttl/i.test(row.error.message || ''))) {
        retryAfter.set(url, clock() + (url.startsWith('https://public.1rpc.io/') ? 86400000 : 60000));
        throw failure('RPC JSON rate limit: ' + url, 502);
      }
      return payload.map(call => {
        const found = body.filter(row => row?.id === call.id);
        if (found.length !== 1 || found[0].error || found[0].result == null) throw failure('RPC view call failed.', 502);
        return found[0].result;
      });
    }
  }
  const call = (to, data, block) => ['eth_call', [{to, data}, block]];
  async function observe(inputs, url, block, expectedUtilization = null) {
    const {config, project, asset} = inputs;
    // Once one provider has supplied utilization, request the second provider's
    // independent utilization and rates together at the same pinned block. The
    // hint only supplies call arguments: it is never used as the returned fact.
    const rateCalls = utilization => [call(config.comet, SELECTORS['getSupplyRate(uint256)'] + word(utilization), block),
                                     call(config.comet, SELECTORS['getBorrowRate(uint256)'] + word(utilization), block)];
    const first = await rpc(url, [
      ['eth_chainId', []], ['eth_getBlockByNumber', [block, false]],
      project === 'aave-v3' ? call(config.aave, SELECTORS['getReserveData(address)'] + asset.address.slice(2).padStart(64, '0'), block)
        : call(config.comet, SELECTORS['getUtilization()'], block),
      ...(project === 'compound-v3' ? [call(config.comet, SELECTORS['baseToken()'], block),
        ...(expectedUtilization !== null ? rateCalls(expectedUtilization) : [])] : [])]);
    if (BigInt(first[0]) !== BigInt(config.id)) throw failure('RPC chain mismatch.', 502);
    const anchor = first[1];
    if (anchor?.number !== block || !/^0x[0-9a-f]{64}$/i.test(anchor.hash || '') || !/^0x[0-9a-f]+$/i.test(anchor.timestamp || '')) {
      throw failure('Invalid block anchor.', 502);
    }
    const timestamp = Number(BigInt(anchor.timestamp)) * 1000;
    if (clock() - timestamp > 180000 || timestamp > clock() + 15000) throw failure('Stale or future RPC block.', 502);
    let supplyRate, borrowRate, rateScale, utilization = null, configuration = null;
    if (project === 'aave-v3') {
      const data = first[2];
      if (typeof data !== 'string' || !/^0x(?:[0-9a-f]{64}){15,}$/i.test(data)) throw failure('Invalid reserve tuple.', 502);
      const words = data.slice(2).match(/.{64}/g);
      // ReserveData legacy tuple: liquidity rate at index 2; variable borrow at index 4.
      // Verify the aToken is configured, including legitimate zero-rate reserves.
      if (BigInt('0x' + words[8]) === 0n) throw failure('Reserve is not listed.', 422);
      configuration = BigInt('0x' + words[0]).toString();
      supplyRate = BigInt('0x' + words[2]); borrowRate = BigInt('0x' + words[4]); rateScale = 1e27 * YEAR;
    } else {
      const baseToken = '0x' + uint(first[3]).toString(16).padStart(40, '0');
      if (baseToken !== asset.address) throw failure('Requested asset is not this Comet market baseToken. Polygon USDC uses the explicitly named USDCe bridged reserve.', 422);
      utilization = uint(first[2]);
      if (expectedUtilization !== null && utilization !== BigInt(expectedUtilization)) {
        throw Object.assign(failure('Independent RPC observations disagree: utilization_raw', 502), {disagreement: true});
      }
      const rates = expectedUtilization === null ? await rpc(url, rateCalls(utilization)) : first.slice(4);
      supplyRate = uint(rates[0]); borrowRate = uint(rates[1]); rateScale = 1e18;
    }
    return {source_url: url, block, block_hash: anchor.hash.toLowerCase(), timestamp: anchor.timestamp,
      supply_rate_raw: supplyRate.toString(), borrow_rate_raw: borrowRate.toString(),
      utilization_raw: utilization?.toString() ?? null,
      ...(configuration !== null ? {reserve_configuration_raw: configuration} : {}),
      supply_apy_percent: apyFromPerSecond(Number(supplyRate) / rateScale),
      variable_borrow_apy_percent: apyFromPerSecond(Number(borrowRate) / rateScale),
      supply_apr_percent: Number(supplyRate) / rateScale * YEAR * 100};
  }
  async function retrieve(inputs) {
    const {config, project, chain, asset} = inputs;
    const recent = heads.get(chain);
    let head = recent && clock() - recent.time < HEAD_TTL ? recent.block : null;
    const errors = [];
    if (!head) {
      for (const url of config.rpcs) {
        try { [head] = await rpc(url, [['eth_blockNumber', []]]); break; }
        catch (error) { errors.push(String(error.message)); }
      }
      if (head && /^0x[0-9a-f]+$/i.test(head) && BigInt(head) > 2n) {
        // Two-block lag reduces mismatches when independent providers have slightly different heads.
        head = '0x' + (BigInt(head) - 2n).toString(16);
        heads.set(chain, {block: head, time: clock()});
      }
    }
    if (!head) throw failure('No RPC can supply a current block: ' + errors.join('; ').slice(0, 180), 502);
    if (!/^0x[0-9a-f]+$/i.test(head)) throw failure('Invalid head block.', 502);
    const observations = [];
    for (const url of config.rpcs) {
      let observation;
      try { observation = await observe(inputs, url, head, observations[0]?.utilization_raw ?? null); }
      catch (error) {
        if (error.disagreement) throw error;
        if (error.status === 422) throw error;
        errors.push(String(error.message)); continue;
      }
      if (observations.length) {
        for (const key of ['block_hash', 'timestamp', 'supply_rate_raw', 'borrow_rate_raw', 'utilization_raw', 'reserve_configuration_raw']) {
          if (observations[0][key] !== observation[key]) throw failure('Independent RPC observations disagree: ' + key, 502);
        }
      }
      observations.push(observation);
      if (observations.length === 2) break;
      await pause(100);
    }
    if (observations.length !== 2) throw failure('Fewer than two independent RPC readings: ' + errors.join('; ').slice(0, 180), 502);
    const [one, two] = observations;
    const supply = round(one.supply_apy_percent * 100), protocol = project === 'aave-v3' ? 'Aave v3' : 'Compound v3';
    const asOf = new Date(clock()).toISOString();
    return {intent: 'CRYPTO_YIELD_RATE_GENERAL', project, protocol, chain, chain_id: config.id,
      symbol: asset.symbol, asset: asset.symbol, asset_address: asset.address,
      pool: project === 'aave-v3' ? config.aave : config.comet,
      supply_apy: supply, unit: 'basis points', supply_apy_percent: round(one.supply_apy_percent),
      supply_apr_percent: round(one.supply_apr_percent), variable_borrow_apy_percent: round(one.variable_borrow_apy_percent),
      block_number: Number(BigInt(head)), block_hash: one.block_hash,
      block_timestamp: new Date(Number(BigInt(one.timestamp)) * 1000).toISOString(),
      supply_rate_raw: one.supply_rate_raw, borrow_rate_raw: one.borrow_rate_raw, utilization_raw: one.utilization_raw,
      ...(project === 'aave-v3' ? {reserve_configuration_raw: one.reserve_configuration_raw,
        reserve_status: reserveStatus(one.reserve_configuration_raw)} : {}),
      verified: true, source: `${protocol} contract view calls, cross-checked at one pinned block`,
      sources: observations.map(o => o.source_url), address_sources: config.address_sources, observations,
      source_delivery_errors: errors.slice(0, 4),
      methodology: 'APY = expm1(31536000 * log1p(per-second supply rate)); percent * 100 = basis points. Constant-rate annualization, excluding reward-token incentives.',
      attribution: 'Public blockchain facts read through independent RPC providers. Original retrieval and arithmetic; no aggregator data republished.',
      summary: `${asset.symbol} supply APY on ${protocol} (${config.name}): ${supply} basis points (${round(one.supply_apy_percent)}%). Pool interest only; incentives excluded. Verified at block ${Number(BigInt(head))}.`,
      as_of: asOf};
  }
  function fresh(stored) {
    return stored && stored.body?.verified === true && stored.body?.observations?.length === 2 &&
      (stored.body.project !== 'aave-v3' || (typeof stored.body.reserve_configuration_raw === 'string' && stored.body.reserve_status)) &&
      Number.isFinite(stored.time) && clock() >= stored.time && clock() - stored.time < TTL &&
      clock() - Date.parse(stored.body.block_timestamp) <= 180000;
  }
  return async function yieldRoute(request) {
    let inputs;
    try {
      inputs = yieldInputs(request);
      const key = `${inputs.project}:${inputs.chain}:${inputs.asset.address}`;
      let edgeCache = sharedCache;
      const cacheErrors = [];
      // Obtain I/O-backed handles inside this request, never during module initialization.
      if (!edgeCache && typeof caches !== 'undefined') {
        try { edgeCache = await caches.open('telegraph-yield-source-v5'); }
        catch (error) { cacheErrors.push('open: ' + error.message); }
      }
      // Fixed versioned key unifies structured, legacy and question requests at the edge.
      const edgeKey = 'https://telegraph-verify.margyn.workers.dev/__yield_verified_v5/' + encodeURIComponent(key);
      let stored = cache.get(key);
      let cacheStatus = fresh(stored) ? 'memory' : 'miss';
      if (!fresh(stored)) {
        if (!pending.has(key)) pending.set(key, (async () => {
          if (edgeCache) {
            try {
              const cached = await edgeCache.match(new Request(edgeKey));
              const result = cached && await cached.json();
              if (fresh(result)) {
                cache.set(key, result);
                return {...result, cacheStatus: 'edge'};
              }
            } catch (error) { cacheErrors.push('read: ' + error.message); }
          }
          const body = await retrieve(inputs), result = {body, time: clock()};
          cache.set(key, result);
          if (cache.size > 256) cache.delete(cache.keys().next().value);
          if (edgeCache) {
            try {
              await edgeCache.put(new Request(edgeKey), new Response(JSON.stringify(result), {
                headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=45'}}));
            } catch (error) { cacheErrors.push('write: ' + error.message); }
          }
          return {...result, cacheStatus: 'miss'};
        })().finally(() => pending.delete(key)));
        stored = await pending.get(key);
        cacheStatus = stored.cacheStatus;
      }
      return response({...formatYieldAnswer(stored.body), project_assumed: inputs.project_assumed, chain_assumed: inputs.chain_assumed,
        cache_age_seconds: (clock() - stored.time) / 1000, cache_status: cacheStatus,
        cache_ttl_seconds: TTL / 1000, cache_storage_available: !!edgeCache,
        cache_delivery_errors: cacheErrors.slice(0, 2)}, 200);
    } catch (error) {
      return response({intent: 'CRYPTO_YIELD_RATE_GENERAL', project: inputs?.project ?? null, chain: inputs?.chain ?? null,
        supply_apy: null, supply_apy_percent: null, verified: false,
        error: error.status && error.status < 500 ? 'invalid_params' : 'verification_unavailable',
        summary: String(error.message).slice(0, 280), as_of: new Date(clock()).toISOString()}, error.status || 502);
    }
  };
}

function response(body, status) {
  return new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*'}});
}
