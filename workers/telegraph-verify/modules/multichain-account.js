// Public canonical-schema coverage. Every answer freshly checks two named RPCs.
// No KV binding, durable storage, answer fixtures or latest-for-history fallback.
const CONFIG = {
  polygon: {id: 137, label: 'Polygon PoS', symbol: 'POL',
    providers: ['https://polygon.drpc.org', 'https://polygon-bor-rpc.blockreq.com/v1/rpc/public']},
  arbitrum: {id: 42161, label: 'Arbitrum One', symbol: 'ETH',
    providers: ['https://arbitrum-one-public.nodies.app', 'https://arbitrum-one.public.blastapi.io']},
};
const QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const fail = text => Object.assign(new Error(text), {status: 400});
const aliases = new Map([
  ...['ethereum', 'eth', 'ether', 'mainnet', 'l1', 'ethereum mainnet', 'eth mainnet'].map(x => [x, 'ethereum']),
  ...['polygon', 'polygon pos', 'polygon mainnet', 'matic', 'pol'].map(x => [x, 'polygon']),
  ...['arbitrum', 'arbitrum one', 'arbitrum mainnet', 'arbitrum one mainnet', 'arb'].map(x => [x, 'arbitrum']),
]);

export function canonicalAccountChain(q, blob, contractNetworks = false) {
  const selected = [];
  for (const key of ['chain', 'network']) for (const raw of q.getAll(key)) {
    const normalized = raw.trim().toLowerCase().replace(/[_+\s-]+/g, ' ');
    const value = contractNetworks && ['optimism', 'optimism mainnet', 'op', 'op mainnet'].includes(normalized)
      ? 'optimism' : aliases.get(normalized);
    if (!value) throw fail('Native account chain must be Ethereum mainnet, Polygon PoS or Arbitrum One.');
    selected.push(value);
  }
  for (const text of [blob, ...['question', 'query', 'q', 'metric'].flatMap(k => q.getAll(k))]) {
    if (/\b(?:sepolia|testnet|fuji|amoy|mumbai|nova|zkevm)\b|\b(?:on|from|for)\s+(?:the\s+)?(?:base|bnb|binance|bitcoin|btc|solana|sol|avalanche|avax|tron|fantom)\b/i.test(text) ||
        !contractNetworks && /\b(?:on|from|for)\s+(?:the\s+)?optimism\b/i.test(text))
      throw fail('Unsupported or conflicting network; no different-chain account state is substituted.');
    if (contractNetworks && /\boptimism\b|\bop\s+mainnet\b/i.test(text)) selected.push('optimism');
    if (/\bpolygon\b/i.test(text)) selected.push('polygon');
    if (/\barbitrum\b/i.test(text)) selected.push('arbitrum');
    // ETH on Arbitrum is the native asset, not an Ethereum-mainnet selector.
    if (/\bethereum(?:[-\s]+mainnet)?\b/i.test(text)) selected.push('ethereum');
  }
  if (new Set(selected).size > 1) throw fail('Chain selectors disagree; supply one canonical network.');
  return selected[0] || 'ethereum';
}
// Broader contract coverage does not authorize native-account callers to change
// networks. Every original account caller retains the default chain allow-list.
export const canonicalContractChain = (q, blob) => canonicalAccountChain(q, blob, true);

function units(value, scale) {
  const base = 10n ** BigInt(scale);
  const fraction = (value % base).toString().padStart(scale, '0').replace(/0+$/, '');
  return (value / base).toString() + (fraction ? '.' + fraction : '');
}

export function createMultichainVerifier({fetcher = (...args) => fetch(...args), clock = Date.now,
   pause = ms => new Promise(resolve => setTimeout(resolve, ms)), blockOnly = false, contractOnly = false} = {}) {
  const queues = new Map(), next = new Map(), cooldown = new Map();
  async function rpc(url, calls) {
    if (calls.length < 1 || calls.length > 3) throw new Error('Public RPC batch limit exceeded.');
    const previous = queues.get(url) || Promise.resolve();
    const task = previous.catch(() => {}).then(async () => {
      if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: provider-requested cooldown respected.`);
      const wait = (next.get(url) || 0) - clock();
      if (wait > 0) await pause(wait);
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          let response;
          try {
            response = await fetcher(url, {method: 'POST',
              headers: {'content-type': 'application/json', 'user-agent': 'zkasuran-telegraph-s2-ocm/28 (paced public verification)'},
              body: JSON.stringify(calls.map(([method, params], i) => ({jsonrpc: '2.0', id: i + 1, method, params}))),
              signal: AbortSignal.timeout(6000)});
          } catch (e) {
            if (attempt || !['TypeError', 'TimeoutError'].includes(e.name)) throw e;
            await pause(800); continue;
          }
          if (!response.ok) {
            if (response.status === 429) {
              const raw = response.headers.get('retry-after');
              const seconds = raw == null ? NaN : Number(raw);
              const until = Number.isFinite(seconds) ? clock() + Math.max(seconds, 0) * 1000 : Date.parse(raw || '');
              const reset = Number(response.headers.get('x-tdly-egress-reset-timestamp'));
              cooldown.set(url, Math.max(clock() + 30000, Number.isFinite(until) ? until : 0,
                Number.isSafeInteger(reset) ? reset : 0));
              throw new Error(`${url}: RPC HTTP429; provider-requested cooldown respected.`);
            }
            if (!attempt && response.status >= 500) { await pause(800); continue; }
            throw new Error(`${url}: RPC HTTP${response.status}.`);
          }
          const rows = await response.json();
          if (!Array.isArray(rows) || rows.length !== calls.length) throw new Error('Malformed RPC batch.');
          const result = calls.map((_, i) => {
            const matches = rows.filter(row => row?.id === i + 1 && row.jsonrpc === '2.0');
            if (matches.length !== 1) throw new Error('Missing or duplicate RPC result id.');
            const row = matches[0];
            if (row.error || row.result == null) {
              const message = row.error?.message || 'No state at requested block.';
              if (row.error?.code === -32005 || /rate.?limit|quota|too many requests/i.test(message)) cooldown.set(url, clock() + 30000);
              throw new Error(`${url}: ${message}`);
            }
            return row.result;
          });
          return {result, observed_at: new Date(clock()).toISOString()};
        }
        throw new Error('Public RPC unavailable.');
      } finally { next.set(url, clock() + 1100); }
    });
    queues.set(url, task);
    try { return await task; } finally { if (queues.get(url) === task) queues.delete(url); }
  }
  function header(value, tag) {
    if (!value || !HASH.test(value.hash || '') || !HASH.test(value.stateRoot || '') ||
      !QUANTITY.test(value.number || '') || !QUANTITY.test(value.timestamp || '')) throw new Error('Malformed block anchor.');
    const height = BigInt(value.number), timestamp = Number(BigInt(value.timestamp)) * 1000;
    if (height > 1000000000000n || tag !== 'latest' && height !== BigInt(tag)) throw new Error('RPC returned another block height.');
    if (!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime()) || timestamp > clock() + 120000)
      throw new Error('Invalid block timestamp.');
    return value;
  }
  return async ({chain, address, tag}, selection = 'balance') => {
     const config = blockOnly && chain === 'ethereum'
       ? {id: 1, label: 'Ethereum mainnet', symbol: 'ETH', providers: ['https://rpc.mevblocker.io', 'https://ethereum-public.nodies.app']}
       // Blast's public service page now announces deprecation. Contract reads
       // use a source-checked public archive, without changing existing callers.
        : blockOnly && contractOnly && chain === 'optimism'
        ? {id: 10, label: 'OP Mainnet', symbol: 'ETH', providers: ['https://optimism-public.nodies.app', 'https://optimism-rpc.publicnode.com']}
        : contractOnly && chain === 'arbitrum'
       ? {...CONFIG.arbitrum, providers: ['https://arbitrum-one-public.nodies.app', 'https://gateway.tenderly.co/public/arbitrum']}
       : CONFIG[chain];
    if (!config) throw fail('Multichain account verifier requires Polygon PoS or Arbitrum One.');
    // Preflight both cooldowns before spending the other service's budget.
    for (const url of config.providers) if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: provider-requested cooldown respected.`);
    const first = await rpc(config.providers[0], [['eth_chainId', []], ['eth_getBlockByNumber', [tag, false]]]);
    if (!QUANTITY.test(first.result[0]) || BigInt(first.result[0]) !== BigInt(config.id)) throw new Error('Primary RPC returned another chain.');
    const anchor = header(first.result[1], tag);
    const second = await rpc(config.providers[1], [['eth_chainId', []], ['eth_getBlockByNumber', [anchor.number, false]]]);
    if (!QUANTITY.test(second.result[0]) || BigInt(second.result[0]) !== BigInt(config.id)) throw new Error('Second RPC returned another chain.');
    const check = header(second.result[1], anchor.number);
    if (['hash', 'stateRoot', 'number', 'timestamp'].some(k => anchor[k].toLowerCase() !== check[k].toLowerCase())) throw new Error('RPC services disagree on the block anchor.');
    if (blockOnly) return {chain, config, anchor, check,
      observations: [first.observed_at, second.observed_at],
      // Contract readers share the same bounded transport, queues and cooldowns.
      // Every call remains pinned by the caller to this witnessed block hash.
      readPinned: async calls => {
        const states = [];
        for (const url of config.providers) states.push(await rpc(url, calls));
        return states;
      }};
    const pin = {blockHash: anchor.hash, requireCanonical: true};
    const calls = [['eth_getBalance', [address, pin]], ['eth_getTransactionCount', [address, pin]]];
    const states = [];
    for (const url of config.providers) states.push(await rpc(url, calls));
    if (states.some(s => s.result.some(x => !QUANTITY.test(x)))) throw new Error('Malformed account state quantity.');
    const wei = BigInt(states[0].result[0]), nonce = BigInt(states[0].result[1]);
    if (wei !== BigInt(states[1].result[0]) || nonce !== BigInt(states[1].result[1])) throw new Error('RPC services disagree on hash-pinned account balance or nonce.');
    if (wei > 10n ** 29n || nonce > 1000000000000n) throw new Error('Account state exceeds canonical response range.');
    const gwei = units(wei, 9), native = units(wei, 18), height = BigInt(anchor.number).toString();
    const nonceMeaning = 'Account nonce is tx_count, not a count of transfers or received transactions.';
    const balanceText = `At ${config.label} block ${height}, ${address} held ${gwei} Gwei (${native} native ${config.symbol}).`;
    const nonceText = `Account nonce (tx_count): ${nonce}. ${nonceMeaning}`;
    const at = new Date(clock()).toISOString();
    return {intent: 'ONCHAIN_METRIC_VERIFY_GENERAL', chain, chain_id: config.id, address,
      metric: selection === 'tx_count' ? 'tx_count' : 'native_balance', block: height, block_number: Number(height),
      block_hash: anchor.hash, state_root: anchor.stateRoot, block_timestamp: new Date(Number(BigInt(anchor.timestamp)) * 1000).toISOString(),
      balance_gwei: gwei, balance_gwei_exact: gwei, balance_wei: wei.toString(), balance_native: native,
      ...(chain === 'arbitrum' ? {balance_eth: native} : {}), native_symbol: config.symbol, unit: 'Gwei',
      tx_count: Number(nonce), tx_count_exact: nonce.toString(), tx_count_unit: 'account nonce', tx_count_semantics: nonceMeaning,
      summary: selection === 'tx_count' ? `${nonceText} ${balanceText}` : `${balanceText} ${nonceText}`,
      verified: true, verification_mode: 'two-rpc-same-canonical-hash', proof_verified: false,
      verification_scope: 'Exact agreement of two named public RPC services on chain, execution header, native balance and nonce; no account, consensus, checkpoint or rollup proof is claimed.',
      source: 'Fresh eth_getBalance and eth_getTransactionCount at one canonical block hash on two public RPC services',
      source_independence: 'Separate named public services; backend operator independence is not attested.',
      sources: config.providers.map((url, i) => ({url, methods: ['eth_getBalance', 'eth_getTransactionCount'],
        params: [address, pin], observed_at: states[i].observed_at,
        block_header_observed_at: i ? second.observed_at : first.observed_at})),
      ...(chain === 'polygon' ? {source_coverage: 'BlockREQ public endpoint serves only its last 1024 blocks; older or unavailable state is refused, never replaced.'} : {}),
      as_of: at, anchor_reused: false, balance_evidence_reused: false};
  };
}
export const verifyMultichainAccount = createMultichainVerifier();
