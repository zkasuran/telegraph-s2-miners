// Public Ethereum observations and read-only eth_call tests. No model or KV.
import holderHints from './transaction-holder-hints.js';
import {quoteCalls, interpretQuote} from './transaction-quote.js';
import {parseTrade, tradeAmount} from './transaction-trade.js';
import {createRpcStartGate} from './transaction-pacing.js';
import {addAuthorityEvidence} from './transaction-authority.js';

const RPCS = ['https://eth.drpc.org', 'https://ethereum-rpc.publicnode.com'];
const CORROBORATION_RPC = 'https://rpc.mevblocker.io';
const CORROBORATION_FALLBACK = 'https://ethereum-rpc.publicnode.com';
const FACTORY = '0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f';
const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const ZERO = '0x' + '0'.repeat(40);
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const WORD = /^0x[0-9a-fA-F]{64}$/;
const THIN_POOL_WEI = 10000000000000000n; // 0.01 WETH, an explicit screen threshold.
const memory = new Map();
const pending = new Map();
const paceRpc = createRpcStartGate();
let primaryCooldownUntil = 0;
const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const word = address => address.slice(2).toLowerCase().padStart(64, '0');
const weiETH = value => {
  const n = BigInt(value), fraction = (n % 1000000000000000000n).toString().padStart(18, '0').replace(/0+$/, '');
  return (n / 1000000000000000000n).toString() + (fraction ? '.' + fraction : '');
};

async function cached(key, loader) {
  const hit = memory.get(key);
  if (hit && Date.now() < hit.until) return hit.body;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    const cache = globalThis.caches?.default;
    const cacheKey = new Request('https://telegraph-risk.margyn.workers.dev/_tx-evidence/v12/' + key);
    if (cache) {
      try {
        const response = await cache.match(cacheKey);
        if (response) {
          const item = await response.json();
          if (Date.now() < item.until) { memory.set(key, item); return item.body; }
        }
      } catch { /* Loss of cache is a cache miss, never a clean result. */ }
    }
    const body = await loader();
    const ttl = body.status === 'completed' ? 60000 : 10000;
    const item = {body, until: Date.now() + ttl};
    if (memory.size >= 64) memory.clear();
    memory.set(key, item);
    if (cache) {
      try {
        // Cache API only; this never writes Workers KV.
        await cache.put(cacheKey, new Response(JSON.stringify(item), {
          headers: {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl / 1000}`}
        }));
      } catch { /* In-memory cache still bounds repeat requests. */ }
    }
    return body;
  })();
  pending.set(key, task);
  try { return await task; } finally { pending.delete(key); }
}

async function read(url, deadline, requestBody) {
  if (requestBody) await paceRpc(url, deadline);
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error('Public-evidence deadline exceeded');
  const response = await fetch(url, {
    method: requestBody ? 'POST' : 'GET',
    headers: {'User-Agent': 'zkasuran-transaction-evidence/1.0 (bounded public reads)',
      'Accept': 'application/json', ...(requestBody ? {'Content-Type': 'application/json'} : {})},
    ...(requestBody ? {body: JSON.stringify(requestBody)} : {}),
    signal: AbortSignal.timeout(Math.min(3500, remaining))
  });
  if (!response.ok) {
    // Cloudflare limits open outgoing connections. Release every error body
    // before another fetch, including 429s, instead of leaving its slot occupied.
    const status = response.status;
    try { await response.body?.cancel(); } catch { /* The timeout may already have closed it. */ }
    throw new Error(`Public upstream HTTP ${status}`);
  }
  const raw = await response.text();
  if (raw.length > 300000) throw new Error('Oversized public response');
  const data = JSON.parse(raw);
  return {data, source: {url, fetched_at: new Date().toISOString(), body_sha256: await sha(raw),
    ...(requestBody ? {request: requestBody} : {}),
    license: requestBody ? 'Public blockchain factual observations; read-only JSON-RPC' : 'Blockscout intended-purpose explorer use; factual observations',
    license_url: requestBody ? 'https://ethereum.org/en/developers/docs/apis/json-rpc/' : 'https://www.blockscout.com/terms-and-conditions'}};
}

async function rpc(method, params, deadline, sources, endpoint) {
  const explicitEndpoint = endpoint;
  endpoint ||= Date.now() < primaryCooldownUntil ? RPCS[1] : RPCS[0];
  let response;
  try {
    response = await read(endpoint, deadline, {jsonrpc: '2.0', id: 1, method, params});
  } catch (error) {
    sources.push({url: endpoint, status: 'unavailable', error: String(error).slice(0, 120), fetched_at: new Date().toISOString()});
    if (endpoint !== RPCS[0]) throw error;
    primaryCooldownUntil = Date.now() + 30000;
    // Independent-provider failover for transport errors only, not token reverts.
    await new Promise(resolve => setTimeout(resolve, 500));
    response = await read(RPCS[1], deadline, {jsonrpc: '2.0', id: 1, method, params});
  }
  const {data, source} = response;
  sources.push(source);
  if (data.jsonrpc !== '2.0' || data.id !== 1) throw new Error('Mismatched JSON-RPC response');
  if (endpoint === RPCS[0] && source.url === RPCS[0] && data.error &&
      /rate limit|too many|quota|timeout/i.test(data.error.message || '')) {
    primaryCooldownUntil = Date.now() + 30000;
    await new Promise(resolve => setTimeout(resolve, 500));
    return rpc(method, params, deadline, sources, RPCS[1]);
  }
  return {...data, provider_endpoint: source.url};
}

async function call(to, data, block, deadline, sources, from, endpoint) {
  const args = {to, data, ...(from ? {from, gas: '0x7a120'} : {})};
  return rpc('eth_call', [args, block], deadline, sources, endpoint);
}

// Small standard JSON-RPC batches reduce HTTP churn without increasing the
// number of chain reads. Every id must occur exactly once, in any response order.
async function rpcBatch(calls, block, deadline, sources, endpoint) {
  if (!calls.length || calls.length > 4) throw new Error('Invalid bounded RPC batch');
  // Workers-origin four-call batches were refused by dRPC with HTTP 400 even
  // though the same requests passed locally. Keep every batch at two calls.
  if (calls.length > 2) {
    const first = await rpcBatch(calls.slice(0, 2), block, deadline, sources, endpoint);
    const second = await rpcBatch(calls.slice(2), block, deadline, sources, endpoint);
    return [...first, ...second];
  }
  const body = calls.map((args, index) => ({jsonrpc: '2.0', id: index + 1,
    method: args.method || 'eth_call', params: args.params || [args, block]}));
  const chosen = endpoint || (Date.now() < primaryCooldownUntil ? RPCS[1] : RPCS[0]);
  const endpoints = endpoint ? [chosen] : [chosen, ...RPCS.filter(url => url !== chosen)];
  let lastError;
  for (const url of endpoints) {
    // One same-provider retry for an observed 429/quota response. Corroboration
    // must remain on the independent endpoint; never fall back to the original.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const {data, source} = await read(url, deadline, body);
        sources.push(source);
        if (!Array.isArray(data) || data.length !== body.length ||
            new Set(data.map(item => item.id)).size !== body.length ||
            data.some(item => item.jsonrpc !== '2.0' || !body.some(request => request.id === item.id))) {
          throw new Error('Incomplete or mismatched JSON-RPC batch');
        }
        if (data.some(item => item.error && /rate limit|too many|quota/i.test(item.error.message || ''))) {
          throw new Error('RPC batch rate limited');
        }
        if (data.some(item => item.error && /timeout/i.test(item.error.message || ''))) {
          throw new Error('RPC batch provider unavailable');
        }
        return body.map(request => ({...data.find(item => item.id === request.id), provider_endpoint: url}));
      } catch (error) {
        sources.push({url, status: 'unavailable', error: String(error).slice(0, 120), fetched_at: new Date().toISOString()});
        if (url === RPCS[0]) primaryCooldownUntil = Date.now() + 30000;
        lastError = error;
        if (attempt === 0 && /HTTP 429|batch rate limited/.test(String(error)) && deadline - Date.now() > 1800) {
          await new Promise(resolve => setTimeout(resolve, 1200));
          continue;
        }
        break;
      }
    }
  }
  throw lastError;
}

function parseTarget(subject) {
  // An address alone is not a token purchase, and a hash is not an address.
  if (!/\b(?:buy|purchase|swap|sell)\b/i.test(subject) || !/\b(?:erc[ -]?20|token)\b/i.test(subject)) return null;
  const addresses = [...new Set((subject.match(/\b0x[0-9a-fA-F]+\b/g) || []).map(a => a.toLowerCase()))];
  if (addresses.length !== 1 || !ADDRESS.test(addresses[0])) return null;
  // "Ethereum" also occurs in Ethereum Classic and Ethereum PoW. Bind the
  // input to explicit mainnet, not an Ethereum substring or a cached token id.
  if (!/\b(?:ethereum|eth)\s+mainnet\b/i.test(subject) || !/\buniswap\b/i.test(subject)) return null;
  if (/\bethereum[\s-]*(?:classic|pow|proof[\s-]*of[\s-]*work)\b|\b(?:ETC|ETHW|ethpow|goerli|holesky|hoodi|rinkeby|ropsten|kovan|devnet)\b/i.test(subject)) return null;
  if (/\buniswap\s+v?[34]\b/i.test(subject)) return null;
  if (/\b(?:base|arbitrum|optimism|polygon|bsc|bnb|sepolia|testnet|solana|avalanche|bitcoin|gnosis|scroll|linea)\b/i.test(subject)) return null;
  return addresses[0];
}

function abstain(subject, reason) {
  const summary = `Insufficient information. ${reason}`;
  return {intent: 'TRANSACTION_RISK_GENERAL', verdict: 'Insufficient information', risk_level: null,
    summary, answer: summary, risk_score: null, signals: [], confidence: null,
    status: 'abstained', subject, method: 'public_token_transfer_and_liquidity_screen_v1',
    risk_score_method: 'No overall transaction probability or score was estimated; null is not zero risk.',
    sources: [], as_of: new Date().toISOString()};
}

function interpretTransfer(data) {
  if (data.result === '0x' || (WORD.test(data.result || '') && BigInt(data.result) === 1n)) return 'success';
  if (WORD.test(data.result || '') && BigInt(data.result) === 0n) return 'returned_false';
  if (data.error && /execution reverted/i.test(data.error.message || '') &&
      (data.error.code === 3 || data.error.code === -32000)) return 'reverted';
  return 'unavailable'; // Provider, rate-limit, timeout or malformed data is never token failure.
}

async function observeToken(token, plan) {
  const deadline = Date.now() + 14000;
  const sources = [], issues = [], transfers = [];
  let info = null, verified = null, pair = null, reserve = null, poolTokens = null, block = null, decimals = null, chainId = null;
  let referenceQuote = null;
  const started = new Date().toISOString();
  const hint = holderHints[token];
  // Unknown tokens still use bounded live explorer discovery. Known metadata
  // snapshots are usable only after the deployed bytecode matches at a live block.
  if (!hint?.metadata) try {
    const response = await read('https://eth.blockscout.com/api/v2/addresses/' + token, deadline);
    sources.push(response.source);
    const data = response.data;
    if (data.hash?.toLowerCase() !== token || !data.is_contract ||
        data.token?.address_hash?.toLowerCase() !== token || data.token?.type !== 'ERC-20') throw new Error('No matching ERC-20 record');
    info = {address: token, name: data.token.name, symbol: data.token.symbol, decimals: data.token.decimals};
    verified = typeof data.is_verified === 'boolean' ? data.is_verified : null;
  } catch (error) { issues.push(String(error).slice(0, 120)); }
  try {
    // Two read-only calls in the existing bounded batch: source identity and
    // head must be from the same endpoint before any mainnet interpretation.
    const [chain, b] = await rpcBatch([
      {method: 'eth_chainId', params: []},
      {method: 'eth_blockNumber', params: []}
    ], null, deadline, sources);
    if (!/^0x[0-9a-fA-F]+$/.test(chain.result || '') || BigInt(chain.result) !== 1n) throw new Error('Public RPC did not confirm Ethereum mainnet chain ID 1');
    chainId = 1;
    if (!/^0x[0-9a-fA-F]+$/.test(b.result || '')) throw new Error('Block lookup unavailable');
    block = b.result;
    const quote = token === WETH ? USDC : WETH;
    const [code, decimalResult, p, quoteDecimalResult] = await rpcBatch([
      {method: 'eth_getCode', params: [token, block]},
      {to: token, data: '0x313ce567'},
      {to: FACTORY, data: '0xe6a43905' + word(token) + word(quote)},
      {to: quote, data: '0x313ce567'}
    ], block, deadline, sources);
    if (!WORD.test(decimalResult.result || '') || BigInt(decimalResult.result) > 36n) throw new Error('Token decimals unavailable or unsupported');
    decimals = Number(BigInt(decimalResult.result));
    if (hint?.metadata) {
      if (!/^0x[0-9a-fA-F]+$/.test(code.result || '') || code.result.length <= 4 ||
          await sha(code.result.toLowerCase()) !== hint.runtime_code_sha256) {
        issues.push('Live deployed bytecode does not match the cited metadata snapshot');
      } else {
        info = hint.metadata;
        verified = hint.verified;
        sources.push({...hint.metadata_source, name: 'Historical metadata/verification snapshot; deployed bytecode rechecked live'});
      }
    }
    if (!WORD.test(p.result || '')) throw new Error('Factory pair lookup unavailable');
    pair = '0x' + p.result.slice(-40).toLowerCase();
    if (pair !== ZERO) {
      const [r, tokenBalance] = await rpcBatch([
        {to: WETH, data: '0x70a08231' + word(pair)},
        {to: token, data: '0x70a08231' + word(pair)}
      ], block, deadline, sources);
      if (!WORD.test(r.result || '') || !WORD.test(tokenBalance.result || '')) throw new Error('Pool balances unavailable');
      reserve = BigInt(r.result).toString();
      poolTokens = BigInt(tokenBalance.result);
      try {
        if (!WORD.test(quoteDecimalResult.result || '') || BigInt(quoteDecimalResult.result) > 36n) throw new Error('Quote token decimals unavailable');
        const quoteDecimals = Number(BigInt(quoteDecimalResult.result));
        if (quoteDecimals < 2 && quote === WETH) throw new Error('Unsupported quote token precision');
        const selling = plan.side === 'sell';
        const input = selling ? token : quote, output = selling ? quote : token;
        const inputDecimals = selling ? decimals : quoteDecimals, outputDecimals = selling ? quoteDecimals : decimals;
        const amount = tradeAmount(plan, inputDecimals);
        const responses = await rpcBatch(quoteCalls(output, input, pair, amount), block, deadline, sources);
        referenceQuote = interpretQuote(responses, {token: output, quote: input, amount, quoteDecimals: inputDecimals, tokenDecimals: outputDecimals, block,
          side: plan.side, userSupplied: plan.userSupplied, inputUnit: selling ? (info?.symbol || 'token') : (quote === WETH ? 'WETH' : 'USDC')});
        referenceQuote.input_amount_as_supplied = plan.amountText;
        referenceQuote.input_unit_as_supplied = plan.inputUnit;
        referenceQuote.output_symbol = selling ? (quote === WETH ? 'WETH' : 'USDC') : (info?.symbol || 'token');
      } catch (error) {
        referenceQuote = {status: 'unavailable', error: String(error).slice(0, 160), reference_amount_is_user_supplied: plan.userSupplied, trade_side: plan.side};
        issues.push('Reference quote unavailable: ' + String(error).slice(0, 120));
      }
    }
  } catch (error) { issues.push(String(error).slice(0, 120)); }
  if (pair && pair !== ZERO && block) {
    let candidates = holderHints[token]?.holders || [];
    if (candidates.length) {
      sources.push({...holderHints[token].source, name: 'Historical holder candidates; balances rechecked live'});
    } else {
      try {
        const response = await read('https://eth.blockscout.com/api/v2/tokens/' + token + '/holders', deadline);
        sources.push(response.source);
        if (!Array.isArray(response.data.items)) throw new Error('Holder response unavailable');
        candidates = response.data.items.filter(h => h?.address?.is_contract === false && ADDRESS.test(h.address.hash || '') && /^\d+$/.test(h.value || '') && BigInt(h.value) > 0n)
          .map(h => h.address.hash);
      } catch (error) { issues.push(String(error).slice(0, 120)); }
    }
    // Select two distinct normalized holders only after excluding ineligible addresses.
    const excluded = new Set([pair, token, ZERO,
      '0x000000000000000000000000000000000000dead', '0xdead000000000000000042069420694206942069']);
    const distinct = new Set();
    for (const holder of candidates) {
      if (typeof holder !== 'string' || !ADDRESS.test(holder)) continue;
      const address = holder.toLowerCase();
      if (!excluded.has(address)) distinct.add(address);
      if (distinct.size === 2) break;
    }
    candidates = [...distinct];
    try {
      if (candidates.length !== 2 || decimals === null || poolTokens === null || poolTokens <= 0n) throw new Error('Two funded holders and pool token balance required');
      const balances = await rpcBatch(candidates.flatMap(holder => [
        {to: token, data: '0x70a08231' + word(holder)},
        {method: 'eth_getCode', params: [holder, block]}
      ]), block, deadline, sources);
      const tests = [];
      for (let index = 0; index < candidates.length; index++) {
        const holder = candidates[index], balance = balances[index * 2], code = balances[index * 2 + 1];
        if (!WORD.test(balance.result || '') || BigInt(balance.result) <= 0n || code.result !== '0x') throw new Error('Holder is not a currently funded EOA');
        // Use one whole token, capped at 0.01% of the pool and the holder's
        // actual balance. This is an observation amount, never a user order.
        const amount = [10n ** BigInt(decimals), poolTokens / 10000n, BigInt(balance.result)].reduce((a, b) => a < b ? a : b);
        if (amount < 1n) throw new Error('Meaningful transfer sample unavailable');
        for (const direction of ['holder_to_pool', 'pool_to_holder']) {
          const from = direction === 'holder_to_pool' ? holder : pair;
          const to = direction === 'holder_to_pool' ? pair : holder;
          const args = {from, to: token, gas: '0x7a120', data: '0xa9059cbb' + word(to) + amount.toString(16).padStart(64, '0')};
          tests.push({holder, direction, from, to, balance_base_units: BigInt(balance.result).toString(),
            amount_base_units: amount.toString(), call: args});
        }
      }
      const results = await rpcBatch(tests.map(test => test.call), block, deadline, sources);
      tests.forEach((test, index) => Object.assign(test, {status: interpretTransfer(results[index]), rpc_response: results[index]}));
      // Independent endpoint is explicit: unavailable corroboration stays
      // uncorroborated, and is never silently retried against the first provider.
      const observedTests = tests.filter(test => ['success', 'reverted', 'returned_false'].includes(test.status));
      if (observedTests.length) {
        // PublicNode returned repeat Workers-origin 429s during live validation.
        // Use a separately operated, public read endpoint for corroboration.
        try {
          const endpoints = [CORROBORATION_RPC, CORROBORATION_FALLBACK].filter(endpoint =>
            observedTests.every(test => test.rpc_response.provider_endpoint !== endpoint));
          if (!endpoints.length) throw new Error('No independent corroboration endpoint available');
          let independent, unavailable;
          for (const endpoint of endpoints) {
            try {
              independent = await rpcBatch(observedTests.map(test => test.call), block, deadline, sources, endpoint);
              break;
            } catch (error) {
              unavailable = error;
              // Try the alternate only on a provider/transport failure. A
              // valid disagreeing result is never retried to select agreement.
              if (deadline - Date.now() < 1500) break;
              await new Promise(resolve => setTimeout(resolve, 500));
            }
          }
          if (!independent) throw unavailable;
          observedTests.forEach((test, index) => Object.assign(test, {
            independent_status: interpretTransfer(independent[index]), independent_rpc_response: independent[index],
            corroborated: interpretTransfer(independent[index]) === test.status && test.rpc_response.provider_endpoint !== independent[index].provider_endpoint
          }));
          if (observedTests.some(test => !test.corroborated)) issues.push('Independent transfer results disagree or are unavailable; no clean screen is established');
        } catch (error) { issues.push('Independent transfer corroboration unavailable: ' + String(error).slice(0, 100)); }
      }
      transfers.push(...tests);
    } catch (error) { issues.push(String(error).slice(0, 120)); }
  }
  const adverse = transfers.filter(t => ['reverted', 'returned_false'].includes(t.status) && t.corroborated);
  const successes = transfers.filter(t => t.status === 'success');
  const thin = reserve !== null && BigInt(reserve) < THIN_POOL_WEI;
  const complete = info && verified !== null && reserve !== null && referenceQuote?.status === 'completed' && transfers.length === 4 &&
    transfers.every(t => t.corroborated) && !issues.length;
  const level = adverse.length || thin || referenceQuote?.high_reference_impact ? 'HIGH' : complete && verified && successes.length === 4 ? 'LOW' : null;
  const signals = [];
  for (const [direction, label] of [['pool_to_holder', 'Pool-to-holder'], ['holder_to_pool', 'Holder-to-pool']]) {
    const failed = adverse.filter(test => test.direction === direction).length;
    const passed = successes.filter(test => test.direction === direction).length;
    if (failed) signals.push(`${label}: ${failed} transfer eth_call failures at the reported sample amounts, corroborated on two public RPC providers`);
    if (passed) {
      const confirmed = successes.filter(test => test.direction === direction && test.corroborated).length;
      signals.push(`${label}: ${passed} transfer eth_call successes at the reported sample amounts; ${confirmed} corroborated on two public RPC providers`);
    }
  }
  if (reserve !== null) signals.push(`Factory-discovered Uniswap V2 pool WETH balance: ${weiETH(reserve)} ETH${thin ? ' (below the disclosed 0.01 ETH screen threshold)' : ''}`);
  if (verified !== null) signals.push(`Blockscout contract source verification in the cited metadata snapshot: ${verified ? 'verified' : 'unverified'}${hint?.metadata ? '; deployed bytecode matches at the live block' : ''}`);
  if (referenceQuote?.status === 'completed') signals.push(`${plan.userSupplied ? 'User-supplied' : 'Reference'} ${referenceQuote.reference_amount} ${referenceQuote.reference_quote_symbol} ${plan.side} quote: ${referenceQuote.output_amount} ${referenceQuote.output_symbol}; ${referenceQuote.fee_inclusive_price_impact_percent}% below the recorded-reserve spot rate, including the V2 fee and rounding${referenceQuote.high_reference_impact ? ' (exceeds the disclosed 1% quote screen threshold)' : ''}; Router02 and reserve arithmetic agree at the same block`);
  const verdict = level ? `${level[0] + level.slice(1).toLowerCase()} risk` : 'Insufficient information';
  const label = info?.symbol || token;
  const detail = adverse.length ? `${adverse.filter(test => test.direction === 'holder_to_pool').length} holder-to-pool and ${adverse.filter(test => test.direction === 'pool_to_holder').length} pool-to-holder transfer failures were corroborated on two RPCs at the reported sample amounts`
    : successes.length ? `${successes.length} bidirectional pool/holder transfers succeeded at the reported sample amounts; ${successes.filter(test => test.corroborated).length} were corroborated on two RPCs`
    : 'funded-holder transfer tests were unavailable';
  const quoteDetail = referenceQuote?.status === 'completed'
    ? `; a ${plan.userSupplied ? 'user-supplied' : 'reference'} ${referenceQuote.reference_amount} ${referenceQuote.reference_quote_symbol} ${plan.side} quote is ${referenceQuote.fee_inclusive_price_impact_percent}% below this pool's reserve spot rate, including fee/rounding` : `; the ${plan.side} quote is unavailable`;
  const summary = `${verdict} on this limited Uniswap V2 technical screen: ${label} at Ethereum block ${block ? BigInt(block).toString() : 'unavailable'}: ${detail}${reserve !== null ? `; this pool holds ${weiETH(reserve)} WETH${thin ? ' (below 0.01 WETH)' : ''}` : ''}${quoteDetail}. This is not overall transaction safety or an executed swap; ${plan.userSupplied ? '' : 'the actual amount, '}approvals, taxes, volatility and other pools remain unassessed [https://eth.blockscout.com/address/${token}; ${RPCS[0]}].`;
  return {intent: 'TRANSACTION_RISK_GENERAL', risk_level: level, verdict, summary, answer: summary,
    risk_score: level === 'HIGH' ? 1 : level === 'LOW' ? 0 : null,
    risk_score_method: 'Binary observed adverse-screen indicator: 1 for a corroborated pool/holder transfer failure, pool WETH below 0.01, or at least 1% fee-inclusive quote/spot shortfall for the disclosed side/input amount; 0 only when tests for two distinct holders succeed and agree on two RPC providers at the same block, source is verified, the quote agrees with reserve arithmetic, and both disclosed thresholds pass; otherwise null. Not a calibrated probability or overall transaction score.',
    signals, confidence: null, status: complete ? 'completed' : 'partial',
    rpc_pacing_method: 'Shared isolate-local FIFO per RPC endpoint; request starts at least 250 ms apart (at most four starts per second). Response time counts toward the interval; transport retry backoff and the 14-second evidence deadline remain in force. Corroboration may fail over from MEV Blocker to PublicNode on upstream unavailability only, and only when PublicNode did not supply any primary transfer result; valid disagreement is never retried to select agreement.',
    method: 'public_bidirectional_token_transfer_and_quote_screen_v6', chain_id: chainId,
    assessment_scope: 'Explicit Ethereum mainnet input and chain-ID-1-checked head RPC, one token, one factory-discovered Uniswap V2 pool, pinned-block direction/input-amount quote and independently corroborated bidirectional transfers involving two historical holder candidates rechecked as funded EOAs at that block',
    token: info || {address: token}, contract_source_verified: verified, pair, block_number: block ? BigInt(block).toString() : null,
    metadata_as_of: info?.metadata_as_of || null,
    pool_weth_balance_wei: reserve, pool_weth_balance_eth: reserve !== null ? weiETH(reserve) : null,
    pool_token_balance_base_units: poolTokens !== null ? poolTokens.toString() : null, token_decimals: decimals,
    reference_quote: referenceQuote,
    transfer_sample_method: 'The screen requires two distinct funded holders. One whole token is capped at 0.01% of this pool token balance and the funded holder balance; the same amount is used in both directions. Independent eth_call calls, not a stateful buy/sell round trip.',
    transfer_tests: transfers, sampled_holder_count: new Set(transfers.map(test => test.holder)).size, issues, sources, as_of: started,
    not_checked: ['Full router swap simulation, transferFrom allowance, transfer taxes and buyer-specific approvals', `${plan.userSupplied ? 'Execution slippage' : 'Actual user trade amount and execution slippage'}, volatility, other pools, other chains, sanctions and wallet history`]};
}

export async function assessTransactionEvidence(subject) {
  const deadline = Date.now() + 14000;
  if (!subject || subject.length > 8000) return abstain(subject, 'Supply one transaction or token purchase description (up to 8000 characters).');
  const token = parseTarget(subject);
  if (!token) return abstain(subject, 'The current sourced screen requires exactly one ERC-20 token address, a buy/sell/swap action, Uniswap and explicit Ethereum mainnet; ambiguous chains, transaction hashes and other scenarios are not assigned an invented risk grade.');
  let plan;
  try { plan = parseTrade(subject, token); } catch (error) { return abstain(subject, error.message); }
  const body = await cached(plan.cacheKey, () => observeToken(token, plan));
  return {...await addAuthorityEvidence(body, rpcBatch, deadline), subject};
}

// Reuse factual observations without inventing a purchase in the user's input.
export async function assessTokenReferenceEvidence(token) {
  token = String(token).toLowerCase();
  if (!ADDRESS.test(token)) throw new Error('One complete ERC-20 address required');
  const quote = token === WETH ? USDC : WETH;
  const plan = {side: 'buy', quote, amountText: null, userSupplied: false, inputUnit: quote === WETH ? 'WETH' : 'USDC'};
  plan.cacheKey = `${token}/buy/reference/${plan.inputUnit}`;
  return cached(plan.cacheKey, () => observeToken(token, plan));
}
