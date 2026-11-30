// Reuse only authenticated account-proof observations behind BOTH finalized
// heads. Original read clocks survive every hit. Latest never enters this store.
import { createProofBalanceVerifier } from './proof-balance.js';
import { verifyAccountProof } from './account-proof-verifier.js';

const PROVIDERS = ['https://rpc.mevblocker.io', 'https://ethereum-public.nodies.app'];
const TTL = 86400000;
const HASH = /^0x[0-9a-f]{64}$/i;
const QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const pauseDefault = ms => new Promise(resolve => setTimeout(resolve, ms));
let store = null;

export function configureBalanceStore(binding) {
  store = binding && typeof binding.idFromName === 'function' && typeof binding.get === 'function'
    ? binding.get(binding.idFromName('ethereum-mainnet-ocm-finalized-proof-balances-v1')) : null;
}

function units(wei, decimals) {
  const base = 10n ** BigInt(decimals);
  const fraction = (wei % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return (wei / base).toString() + (fraction ? '.' + fraction : '');
}

export function createFinalizedBalanceVerifier({fetcher = (...args) => fetch(...args), clock = () => Date.now(),
  pause = pauseDefault, storage = () => store, anchorCache} = {}) {
  const queues = new Map(), next = new Map(), cooldown = new Map();
  const memory = new Map(), pending = new Map();
  let checkpoint = null;

  // Finality reads and native reads share one paced transport and quota gate.
  // No origin rotation, provider replacement or request during a refusal.
  async function transport(url, options) {
    if (!PROVIDERS.includes(url)) throw new Error('Unexpected historical-state provider.');
    const previous = queues.get(url) || Promise.resolve();
    const task = previous.catch(() => {}).then(async () => {
      if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: RPC is in provider-requested cooldown.`);
      const delay = (next.get(url) || 0) - clock();
      if (delay > 0) await pause(delay);
      if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: RPC is in provider-requested cooldown.`);
      try {
        const response = await fetcher(url, options);
        if (response.status === 429) {
          const retry = response.headers.get('retry-after');
          const seconds = retry == null ? NaN : Number(retry);
          const until = Number.isFinite(seconds) ? clock() + Math.max(0, seconds) * 1000 : Date.parse(retry || '');
          cooldown.set(url, Math.max(clock() + 30000, Number.isFinite(until) ? until : 0));
        } else if (response.ok) {
          try {
            const data = await response.clone().json();
            const rows = Array.isArray(data) ? data : [data];
            if (rows.some(row => row?.error && (row.error.code === -32005 || /rate.?limit|quota|too many requests/i.test(row.error.message || ''))))
              cooldown.set(url, clock() + 30000);
          } catch { /* Core RPC validation still rejects malformed bodies. */ }
        }
        return response;
      } finally { next.set(url, clock() + 1100); }
    });
    queues.set(url, task);
    try { return await task; }
    finally { if (queues.get(url) === task) queues.delete(url); }
  }

  const live = createProofBalanceVerifier({fetcher: transport, clock, pause, admit: () => {
    for (const url of PROVIDERS) if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: RPC is in provider-requested cooldown.`);
  }});

  async function read(key, maxAgeMs) {
    try {
      const stub = storage();
      if (!stub) return null;
      const response = await stub.fetch(`https://ocm-evidence.internal/value/${encodeURIComponent('source:ocm-finalized-proof-v1:' + key)}?max_age_ms=${maxAgeMs}`,
        {signal: AbortSignal.timeout(2000)});
      if (!response.ok) return null;
      const text = await response.text();
      return text.length <= 16384 ? JSON.parse(text) : null;
    } catch { return null; }
  }

  async function write(key, entry, maxAgeMs) {
    try {
      const stub = storage();
      if (!stub) return;
      await stub.fetch(`https://ocm-evidence.internal/value/${encodeURIComponent('source:ocm-finalized-proof-v1:' + key)}`,
        {method: 'PUT', body: JSON.stringify({entry, maxAgeMs}), signal: AbortSignal.timeout(2000)});
    } catch { /* Optional storage failure never creates a verified answer. */ }
  }

  function finalityValid(entry, height, timestamp, maxAgeMs = TTL) {
    if (!entry || entry.version !== 1 || !Number.isSafeInteger(entry.at) || clock() < entry.at || clock() - entry.at >= maxAgeMs ||
      !Array.isArray(entry.checkpoints) || entry.checkpoints.length !== 2) return false;
    return entry.checkpoints.every((p, index) => p.url === PROVIDERS[index] && p.chain_id === '0x1' &&
      QUANTITY.test(p.number || '') && HASH.test(p.hash || '') && QUANTITY.test(p.timestamp || '') &&
      BigInt(p.number) >= height && Number(BigInt(p.timestamp)) * 1000 >= timestamp &&
      BigInt(p.number) <= 1000000000000n && Number(BigInt(p.timestamp)) * 1000 <= clock() &&
      Number.isFinite(Date.parse(p.observed_at)) && Date.parse(p.observed_at) <= entry.at && Date.parse(p.observed_at) >= entry.at - 30000);
  }

  async function finalized(height, timestamp) {
    if (finalityValid(checkpoint, height, timestamp, 300000)) return checkpoint;
    const checkpoints = [];
    for (const url of PROVIDERS) {
      const response = await transport(url, {method: 'POST', headers: {'content-type': 'application/json',
        'user-agent': 'zkasuran-telegraph-s2-ocm/11.0 (paced finalized historical evidence)'},
        body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'eth_getBlockByNumber', params: ['finalized', false]}),
        signal: AbortSignal.timeout(4000)});
      if (!response.ok) throw new Error('Finality witness unavailable.');
      const row = await response.json();
      if (row.jsonrpc !== '2.0' || row.id !== 1 || row.error || !row.result) throw new Error('Malformed finality witness.');
      const h = row.result;
      checkpoints.push({url, chain_id: '0x1', number: h.number, hash: h.hash, timestamp: h.timestamp,
        observed_at: new Date(clock()).toISOString()});
    }
    const at = clock();
    const entry = {version: 1, at, checkpoints};
    if (!finalityValid(entry, height, timestamp)) throw new Error('Requested block is not behind both finalized heads.');
    checkpoint = entry;
    return entry;
  }

  async function valid(entry, address, tag) {
    try {
      if (!entry || entry.version !== 1 || !Number.isSafeInteger(entry.at) || clock() < entry.at || clock() - entry.at >= TTL) return false;
      const b = entry.answer;
      const timestamp = Date.parse(b.block_timestamp);
      if (b.intent !== 'ONCHAIN_METRIC_VERIFY_GENERAL' || b.metric !== 'native_balance' || b.chain !== 'ethereum' || b.chain_id !== 1 ||
        b.verified !== true || b.address.toLowerCase() !== address.toLowerCase() || b.block !== BigInt(tag).toString() ||
        b.block_number !== Number(BigInt(tag)) || !HASH.test(b.block_hash || '') || !HASH.test(b.state_root || '') ||
        !Number.isSafeInteger(timestamp) || clock() - timestamp < 3600000 || Date.parse(b.as_of) !== entry.at ||
        !/^(?:0|[1-9][0-9]*)$/.test(b.balance_wei || '')) return false;
      const wei = BigInt(b.balance_wei);
      if (wei > 10n ** 29n || b.unit !== 'Gwei' || b.balance_gwei !== units(wei, 9) ||
        b.balance_gwei_exact !== b.balance_gwei || b.balance_eth !== units(wei, 18) ||
        !Array.isArray(b.sources) || b.sources.length !== 2) return false;
      if (b.proof_verified !== true || !b.sources.every((p, index) => p.url === PROVIDERS[index] &&
        p.method === (index ? 'eth_getBlockByNumber' : 'eth_getProof') &&
        Number.isFinite(Date.parse(p.observed_at)) && Date.parse(p.observed_at) <= entry.at)) return false;
      if (b.sources[0].params?.length !== 3 || b.sources[0].params[0].toLowerCase() !== address.toLowerCase() ||
        b.sources[0].params[1]?.length !== 0 || BigInt(b.sources[0].params[2]) !== BigInt(tag) ||
        b.sources[1].params?.length !== 2 || BigInt(b.sources[1].params[0]) !== BigInt(tag) || b.sources[1].params[1] !== false ||
        b.balance_source?.url !== PROVIDERS[0] || b.balance_source?.method !== 'eth_getBalance' ||
        b.balance_source.params?.[0]?.toLowerCase() !== address.toLowerCase() ||
        b.balance_source.params?.[1]?.blockHash !== b.block_hash || b.balance_source.params?.[1]?.requireCanonical !== true) return false;
      const account = await verifyAccountProof(b.state_root, address, b.account_proof);
      if (account.balance_wei !== b.balance_wei) return false;
      return finalityValid(entry.finality, BigInt(tag), timestamp);
    } catch { return false; }
  }

  function reused(entry, address, scope) {
    const answer = entry.answer;
    return {...answer, address, summary: answer.summary.replace(answer.address, address),
      source: 'Previously authenticated account-proof balance at a two-service canonical state root; requested block is behind both observed finalized heads',
      balance_evidence_reused: true, balance_cache: scope, balance_cache_age_ms: clock() - entry.at,
      balance_observed_at: answer.as_of, served_at: new Date(clock()).toISOString(),
      finality_status: 'finalized', finalized_checkpoints: entry.finality.checkpoints};
  }

  return async function verify(input) {
    // Cache telemetry is response metadata, not a new chain observation. Keep
    // the same fields on a genuine fresh read and a reused proof; zero age means
    // no cached evidence was reused. Preserve the original observation clock.
    const fresh = answer => ({...answer, balance_evidence_reused: false, balance_cache: 'none',
      balance_cache_age_ms: 0, balance_observed_at: answer.as_of, served_at: new Date(clock()).toISOString()});
    if (input.tag === 'latest') return fresh(await live(input));
    const key = `${input.address.toLowerCase()}:${BigInt(input.tag)}`;
    let entry = memory.get(key);
    // Bound isolate-local retention to one minute; older eligible observations
    // must come back through the durable store, whose ORIGINAL expiry governs.
    if (await valid(entry, input.address, input.tag) && clock() - entry.at < 60000) return reused(entry, input.address, 'memory');
    memory.delete(key);
    entry = await read(key, TTL);
    if (await valid(entry, input.address, input.tag)) {
      if (memory.size >= 128) memory.delete(memory.keys().next().value);
      memory.set(key, entry);
      return reused(entry, input.address, 'durable_object');
    }
    // Invalid/stale/missing records are not balances. Cold requests require the
    // original verifier. In-flight coalescing applies only to one exact height.
    if (pending.has(key)) return {...await pending.get(key), address: input.address};
    const task = (async () => {
      const answer = await live(input);
      const timestamp = Date.parse(answer.block_timestamp);
      if (clock() - timestamp >= 3600000) {
        try {
          const finality = await finalized(BigInt(input.tag), timestamp);
          const record = {version: 1, at: Date.parse(answer.as_of), answer, finality};
          if (await valid(record, input.address, input.tag)) {
            if (memory.size >= 128) memory.delete(memory.keys().next().value);
            memory.set(key, record);
            await write(key, record, TTL);
            return {...fresh(answer), finality_status: 'finalized',
              finalized_checkpoints: finality.checkpoints, balance_observed_at: answer.as_of};
          }
        } catch { /* Still return the genuine fresh balance; never cache it. */ }
      }
      return fresh(answer);
    })();
    pending.set(key, task);
    try { return await task; }
    finally { if (pending.get(key) === task) pending.delete(key); }
  };
}

export const verifyPinnedBalance = createFinalizedBalanceVerifier();
