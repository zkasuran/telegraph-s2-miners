// Public Ethereum state only. Two named providers must agree at one canonical hash.
// Tenderly documents keyless access and its daily egress budget. Unlike the
// previous dRPC gateway, this endpoint passed archived, hash-pinned state reads.
const PROVIDERS = ["https://rpc.mevblocker.io", "https://mainnet.gateway.tenderly.co"];
const QUANTITY = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const HASH = /^0x[0-9a-f]{64}$/i;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let durableStore = null;

// Reuse the deployed private timestamped-record API in a SEPARATE object ID.
// No new namespace/migration or beacon-record change is needed.
export function configureBalanceStore(binding) {
  durableStore = binding && typeof binding.idFromName === "function" && typeof binding.get === "function"
    ? binding.get(binding.idFromName("ethereum-mainnet-ocm-anchors-v1")) : null;
}

async function persistentAnchorCache() {
  if (!durableStore) return typeof caches === "undefined" ? null : caches.open("zk-ocm-anchors-v1");
  const store = durableStore;
  const request = async (key, entry, lifetime = 86400000) => {
    const height = new URL(key).pathname.split("/").pop();
    const url = `https://onchain-anchors.internal/value/source:ocm-anchor:${height}?max_age_ms=${lifetime}`;
    return store.fetch(url, entry === undefined ? {signal: AbortSignal.timeout(2000)} :
      {method: "PUT", body: JSON.stringify({entry, maxAgeMs: lifetime}), signal: AbortSignal.timeout(2000)});
  };
  return {
    scope: "durable_object",
    match: key => request(key),
    put: async (key, response) => {
      const result = await request(key, await response.json());
      if (!result.ok) throw new Error("Private header storage unavailable.");
    },
    // The deployed store supports GET/PUT only. A version-0 tombstone evicts
    // eligible evidence without treating a failed read as verified evidence.
    delete: async key => {
      const at = Date.now();
      const result = await request(key, {version: 0, at, observedAt: new Date(at).toISOString()}, 60000);
      if (!result.ok) throw new Error("Private header invalidation unavailable.");
    },
  };
}

function exactUnits(wei, decimals) {
  const base = 10n ** BigInt(decimals);
  const fraction = (wei % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return (wei / base).toString() + (fraction ? "." + fraction : "");
}

export function createBalanceVerifier({fetcher = (...args) => fetch(...args), clock = () => Date.now(), pause = sleep,
  anchorCache = persistentAnchorCache} = {}) {
  const queues = new Map();
  const next = new Map();
  const cooldown = new Map();
  // Headers are immutable under their hash. Reuse only previously agreed fields,
  // never a balance; every read still requires BOTH nodes to enforce canonicality.
  // This bounded isolate-local optimization is optional, not durable storage.
  const anchors = new Map();
  const anchorLifetime = 60000;
  // Optional, data-center-local persistence of FOUR agreed header fields only.
  // Both balances and both chain IDs are always fetched anew. EIP-1898
  // requireCanonical on both providers rejects a header displaced by a reorg.
  const edgeLifetime = 86400000;
  const historicalAge = 3600000;
  const cacheKey = key => `https://telegraph-verify.margyn.workers.dev/__ocm-anchor/v1/${key}`;

  async function edgeRead(key, tag) {
    try {
      const cache = await anchorCache();
      const response = cache && await cache.match(cacheKey(key));
      if (!response || !response.ok) return null;
      const text = await response.text();
      if (text.length > 4096) return null;
      const entry = JSON.parse(text);
      const age = clock() - entry.at;
      if (entry.version !== 1 || JSON.stringify(entry.providers) !== JSON.stringify(PROVIDERS) ||
          !Number.isSafeInteger(entry.at) || age < 0 || age >= edgeLifetime ||
          Date.parse(entry.observedAt) !== entry.at) return null;
      const checked = header(entry.header, tag);
      if (clock() - Number(BigInt(checked.timestamp)) * 1000 < historicalAge) return null;
      return {at: clock(), observedAt: entry.observedAt, header: checked, origin: cache.scope || "edge"};
    } catch { return null; } // Optional cache failure falls back to live headers.
  }

  async function edgeWrite(key, entry) {
    if (clock() - Number(BigInt(entry.header.timestamp)) * 1000 < historicalAge) return;
    try {
      const cache = await anchorCache();
      if (cache) await cache.put(cacheKey(key), new Response(JSON.stringify({version: 1,
        providers: PROVIDERS, at: Date.parse(entry.observedAt), observedAt: entry.observedAt, header: entry.header}),
        {headers: {"content-type": "application/json", "cache-control": "public, max-age=86400"}}));
    } catch {} // No successful cache write is required to verify a balance.
  }

  async function forget(key) {
    anchors.delete(key);
    try {
      const cache = await anchorCache();
      if (cache) await cache.delete(cacheKey(key));
    } catch {}
  }

  async function batch(url, calls) {
    if (calls.length > 3) throw new Error("Public RPC batch limit exceeded.");
    const previous = queues.get(url) || Promise.resolve();
    const task = previous.catch(() => {}).then(async () => {
      const wait = (next.get(url) || 0) - clock();
      if (wait > 0) await pause(wait);
      if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: RPC is in provider-requested cooldown.`);
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          let response;
          try {
            response = await fetcher(url, {
              method: "POST",
              headers: {"content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-onchain-metric/6.0 (paced read-only verification)"},
              body: JSON.stringify(calls.length === 1
                ? {jsonrpc: "2.0", id: 1, method: calls[0][0], params: calls[0][1]}
                : calls.map(([method, params], index) => ({jsonrpc: "2.0", id: index + 1, method, params}))),
              signal: AbortSignal.timeout(4000),
            });
          } catch (error) {
            if (attempt || !["TypeError", "TimeoutError"].includes(error.name)) throw error;
            await pause(800);
            continue;
          }
          if (!response.ok) {
            const retryAfter = response.headers.get("retry-after");
            const seconds = retryAfter == null ? NaN : Number(retryAfter);
            const until = Number.isFinite(seconds) ? clock() + Math.max(0, seconds) * 1000 : Date.parse(retryAfter || "");
            const budgetReset = url === PROVIDERS[1] && response.status === 429
              ? Number(response.headers.get("x-tdly-egress-reset-timestamp")) : 0;
            if (response.status === 429 || (Number.isFinite(until) && until > clock())) {
              cooldown.set(url, Math.max(Number.isFinite(until) ? until : clock() + 30000,
                Number.isSafeInteger(budgetReset) ? budgetReset : 0, clock() + 1000));
              throw new Error(`${url}: RPC HTTP ${response.status}; provider cooldown respected.`);
            }
            if (!attempt && response.status >= 500) { await pause(800); continue; }
            throw new Error(`${url}: RPC HTTP ${response.status}`);
          }
          const data = await response.json();
          const rows = calls.length === 1 && !Array.isArray(data) ? [data] : data;
          if (!Array.isArray(rows) || rows.length !== calls.length) throw new Error("Malformed RPC batch.");
          return calls.map((_, index) => {
            const matches = rows.filter((row) => row && row.id === index + 1 && row.jsonrpc === "2.0");
            if (matches.length !== 1) throw new Error("Missing or duplicate RPC result id.");
            const row = matches[0];
            if (row.error || row.result == null) {
              const message = row.error?.message || "No state at requested block.";
              if (row.error?.code === -32005 || /rate.?limit|quota|too many requests|requests per second/i.test(message)) cooldown.set(url, clock() + 30000);
              throw new Error(`${url}: ${message}`);
            }
            return row.result;
          });
        }
        throw new Error("Public RPC unavailable.");
      } finally {
        next.set(url, clock() + 1100);
      }
    });
    queues.set(url, task);
    try { return await task; }
    finally { if (queues.get(url) === task) queues.delete(url); }
  }

  function header(value, tag) {
    if (!value || !HASH.test(value.hash || "") || !HASH.test(value.stateRoot || "") ||
        !QUANTITY.test(value.number || "") || !QUANTITY.test(value.timestamp || "")) throw new Error("Malformed block anchor.");
    const number = BigInt(value.number);
    if (number > 1000000000000n || (tag !== "latest" && number !== BigInt(tag))) throw new Error("RPC returned another block height.");
    const ms = Number(BigInt(value.timestamp)) * 1000;
    if (!Number.isSafeInteger(ms) || !Number.isFinite(new Date(ms).getTime()) || ms > clock() + 120000) throw new Error("Invalid block observation timestamp.");
    return value;
  }

  async function verify({address, tag, key}) {
    // An unavailable verifier must not consume the other provider's quota first.
    for (const url of PROVIDERS) {
      if (clock() < (cooldown.get(url) || 0)) throw new Error(`${url}: RPC is in provider-requested cooldown.`);
    }
    let remembered = key == null ? null : anchors.get(key);
    if (remembered && (clock() - remembered.at < 0 || clock() - remembered.at >= anchorLifetime ||
        (remembered.origin !== "memory" && clock() - Date.parse(remembered.observedAt) >= edgeLifetime))) remembered = null;
    if (!remembered && key != null) {
      remembered = await edgeRead(key, tag);
      if (remembered) {
        if (anchors.size >= 64) anchors.delete(anchors.keys().next().value);
        anchors.set(key, remembered);
      }
    }
    const age = remembered ? clock() - remembered.at : -1;
    const reused = remembered != null && age >= 0 && age < anchorLifetime;
    // MEV Blocker's archived headers are fetched singly: live testing found
    // header+chainId batches could stall even when the single read succeeded.
    const [rawHeader] = reused ? [remembered.header]
      : await batch(PROVIDERS[0], [["eth_getBlockByNumber", [tag, false]]]);
    const anchor = header(rawHeader, tag);
    const pin = {blockHash: anchor.hash, requireCanonical: true};
    const [chain, rawBalance] = await batch(PROVIDERS[0], [["eth_chainId", []], ["eth_getBalance", [address, pin]]]);
    if (chain !== "0x1") throw new Error("Primary RPC is not Ethereum mainnet.");
    const firstObservedAt = new Date(clock()).toISOString();
    const independentCalls = reused
      ? [["eth_chainId", []], ["eth_getBalance", [address, pin]]]
      : [["eth_chainId", []], ["eth_getBlockByNumber", [anchor.number, false]], ["eth_getBalance", [address, pin]]];
    const independent = await batch(PROVIDERS[1], independentCalls);
    const [otherChain, otherHeader, otherBalance] = reused
      ? [independent[0], remembered.header, independent[1]] : independent;
    if (otherChain !== "0x1") throw new Error("Independent RPC is not Ethereum mainnet.");
    const check = header(otherHeader, anchor.number);
    if (["hash", "stateRoot", "number", "timestamp"].some((key) => check[key].toLowerCase() !== anchor[key].toLowerCase())) throw new Error("Independent nodes disagree on the block anchor.");
    if (!QUANTITY.test(rawBalance) || !QUANTITY.test(otherBalance)) throw new Error("Malformed balance quantity.");
    const wei = BigInt(rawBalance);
    if (wei !== BigInt(otherBalance)) throw new Error("Independent nodes disagree on the pinned balance.");
    if (wei > 10n ** 29n) throw new Error("Balance exceeds canonical response range.");
    const gwei = exactUnits(wei, 9);
    const eth = exactUnits(wei, 18);
    const observedAt = new Date(clock()).toISOString();
    const anchorObservedAt = reused ? remembered.observedAt : observedAt;
    if (key != null && !reused) {
      for (const [oldKey, entry] of anchors) {
        if (clock() - entry.at >= anchorLifetime || clock() < entry.at) anchors.delete(oldKey);
      }
      if (anchors.size >= 64) anchors.delete(anchors.keys().next().value);
      const entry = {at: clock(), observedAt: anchorObservedAt, origin: "memory",
        header: Object.fromEntries(["hash", "stateRoot", "number", "timestamp"].map(field => [field, anchor[field]]))};
      anchors.set(key, entry);
      await edgeWrite(key, entry);
    }
    return {
      intent: "ONCHAIN_METRIC_VERIFY_GENERAL", metric: "native_balance", chain: "ethereum", chain_id: 1,
      address, block: BigInt(anchor.number).toString(), block_number: Number(BigInt(anchor.number)),
      block_hash: anchor.hash, state_root: anchor.stateRoot,
      anchor_reused: reused, anchor_observed_at: anchorObservedAt,
      anchor_cache: reused ? remembered.origin || "memory" : "none",
      block_timestamp: new Date(Number(BigInt(anchor.timestamp)) * 1000).toISOString(),
      balance_gwei: gwei, balance_gwei_exact: gwei, balance_eth: eth, balance_wei: wei.toString(), unit: "Gwei",
      summary: `At Ethereum mainnet block ${BigInt(anchor.number)}, ${address} held ${gwei} Gwei (${eth} ETH).`,
      source: "eth_getBalance at a canonical block hash; two independent public RPC responses agree exactly",
      sources: PROVIDERS.map((url, index) => ({url, method: "eth_getBalance", params: [address, pin],
        observed_at: index ? observedAt : firstObservedAt, block_header_observed_at: anchorObservedAt})),
      verified: true, confidence: 0.99, as_of: observedAt,
    };
  }

  return async function verifyBalance({address, tag}) {
    const key = tag === "latest" ? null : BigInt(tag).toString();
    try { return await verify({address, tag, key}); }
    catch (error) {
      // Explicit quota refusal says nothing about an already agreed header.
      // Keep its original expiry, but NEVER return a balance while in cooldown.
      // Rejected hashes, mismatches, malformed data and other failures evict it.
      if (key != null && !/provider-requested cooldown|provider cooldown respected|RPC HTTP 429/.test(String(error.message))) await forget(key);
      throw error;
    }
  };
}

export const verifyPinnedBalance = createBalanceVerifier();

export function metricJSON(body) {
  // Encode the exact decimal as a JSON NUMBER without an IEEE-754 intermediate.
  if (!/^[0-9]+(?:\.[0-9]+)?$/.test(body.balance_gwei) || body.balance_gwei !== body.balance_gwei_exact) throw new Error("Invalid exact balance encoding.");
  const encoded = JSON.stringify(body).replace(/("balance_gwei":)"([0-9]+(?:\.[0-9]+)?)"/, "$1$2");
  return new Response(encoded, {status: 200, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*",
  }});
}
