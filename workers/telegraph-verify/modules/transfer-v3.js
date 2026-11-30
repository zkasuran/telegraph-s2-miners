// Source-derived, read-only transaction verification. No model calls or factual fixtures.
const INTENT = "CRYPTO_TRANSFER_VERIFY_GENERAL";
const UA = "VerifyWire-Transfer/3.1 (read-only public chain verification)";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const TRANSFER_SINGLE = "0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62";
const TRANSFER_BATCH = "0x4a39dc06d4c0dbc64b70af90fd698a233a518aa5d07e595d983b8c0526c8f7fb";
const CHAINS = {
  // Distinct public operators, audited against transaction/receipt/block facts.
  // Prior public endpoints remain fallbacks; do not bypass their throttle gates.
  ethereum: { id: 1, name: "Ethereum", symbol: "ETH", burn: true, rpcs: ["https://rpc.mevblocker.io", "https://eth.drpc.org", "https://eth-mainnet.public.blastapi.io", "https://ethereum-rpc.publicnode.com", "https://gateway.tenderly.co/public/mainnet", "https://rpc.flashbots.net"] },
  // Official fallbacks were fetched and checked against independent public nodes.
  base: { id: 8453, name: "Base", symbol: "ETH", l1: true, rpcs: ["https://base-mainnet.public.blastapi.io", "https://base-public.nodies.app", "https://base.gateway.tenderly.co", "https://base.drpc.org", "https://mainnet.base.org", "https://base-rpc.publicnode.com"] },
  // Worker-egress 429s were observed on the former leading services. Nodies'
  // published shared endpoint agrees on transaction/receipt/canonical-block and
  // token metadata with the official Arbitrum RPC. Keep all prior fallbacks.
  arbitrum: { id: 42161, name: "Arbitrum", symbol: "ETH", rpcs: ["https://arbitrum-one-public.nodies.app", "https://arb1.arbitrum.io/rpc", "https://arbitrum-one.public.blastapi.io", "https://arbitrum.drpc.org", "https://gateway.tenderly.co/public/arbitrum", "https://arbitrum-one-rpc.publicnode.com"] },
   // Registry-listed public gateways and independent fallbacks. PublicNode may
   // refuse archive receipts or throttle; those refusals remain failures, not facts.
   // Nodies' documented shared public service supplies a second historical read
   // when existing gateways throttle or require archive credentials. Two-source
   // transaction/receipt/canonical-block agreement remains mandatory.
   optimism: { id: 10, name: "Optimism", symbol: "ETH", l1: true, rpcs: ["https://optimism-public.nodies.app", "https://mainnet.optimism.io", "https://optimism.gateway.tenderly.co", "https://optimism.drpc.org", "https://optimism-rpc.publicnode.com"] },
   polygon: { id: 137, name: "Polygon", symbol: "POL", burn: true, rpcs: ["https://polygon.gateway.tenderly.co", "https://polygon.drpc.org", "https://polygon-bor-rpc.publicnode.com"] },
  // Independent testnet fallbacks, checked against the public chain registry and
  // two-source transaction/receipt/block observations. Existing throttle gates
  // remain failures; corroboration still requires two different operators.
  "base-sepolia": { id: 84532, name: "Base Sepolia", symbol: "ETH", l1: true, rpcs: ["https://gateway.tenderly.co/public/base-sepolia", "https://base-sepolia-rpc.publicnode.com", "https://sepolia.base.org"] },
  sepolia: { id: 11155111, name: "Sepolia", symbol: "ETH", burn: true, rpcs: ["https://gateway.tenderly.co/public/sepolia", "https://ethereum-sepolia-rpc.publicnode.com", "https://rpc.sepolia.ethpandaops.io"] },
  // Native currency/decimals: MIT ethereum-lists chain 56 registry; RPCs audited live.
  // Named selection only: do not increase latency of the existing hash-only scan.
  bsc: { id: 56, name: "BNB Smart Chain", symbol: "BNB", discover: false,
    burnNote: "BNB Smart Chain burn is not derived from the transaction receipt; unknown is not zero.",
     // BNB dataseed replicas are one operator, never independent corroborators.
     rpcs: ["https://bsc-dataseed.bnbchain.org", "https://bsc-mainnet.public.blastapi.io", "https://bsc-rpc.publicnode.com"] }
};
const BTC_APIS = ["https://blockstream.info/api", "https://mempool.space/api"];
// Cache only finalized EVM facts, never answers, heads, absence or pending state.
// Every hit still needs fresh chain/head/finality/canonical-block RPC reads from
// each named service. The Cache API uses no Workers KV budget or bindings.
const FACT_TTL = 300000, FACT_LIMIT = 64, FACT_MAX_BYTES = 65536;
const factMemory = new Map();
const factKey = key => new Request("https://telegraph-verify.margyn.workers.dev/__transfer-facts/v1/" + encodeURIComponent(key));
function rememberFact(key, entry) {
  factMemory.delete(key);
  factMemory.set(key, entry);
  while (factMemory.size > FACT_LIMIT) factMemory.delete(factMemory.keys().next().value);
}
async function factRead(key) {
  let entry = factMemory.get(key);
  if (!entry && typeof caches !== "undefined") {
    try {
      const response = await caches.default.match(factKey(key));
      if (response) {
        const raw = await response.text();
        if (new TextEncoder().encode(raw).length <= FACT_MAX_BYTES) entry = JSON.parse(raw);
      }
    } catch { /* Cache failures always take the normal public-source path. */ }
  }
  if (!entry || entry.version !== 1 || !Number.isSafeInteger(entry.at) ||
      entry.at > Date.now() || Date.now() - entry.at >= FACT_TTL || !entry.value) {
    factMemory.delete(key);
    return null;
  }
  rememberFact(key, entry);
  return structuredClone(entry.value);
}
async function factWrite(key, value) {
  const entry = { version: 1, at: Date.now(), value }, raw = JSON.stringify(entry);
  if (new TextEncoder().encode(raw).length > FACT_MAX_BYTES) return;
  rememberFact(key, JSON.parse(raw));
  if (typeof caches !== "undefined") {
    try {
      await caches.default.put(factKey(key), new Response(raw, { headers: {
        "content-type": "application/json", "cache-control": "public, max-age=300"
      } }));
    } catch { /* Optional optimization; no external storage fallback. */ }
  }
}
const receiptKey = (chain, hash, url) => JSON.stringify(["receipt", chain, hash, url]);
const finalizedFacts = observations => observations.every(o => o.receipt && o.finalized &&
  integer(o.receipt.blockNumber) <= integer(o.finalized.number));
// Exact public explorer hosts from the MIT ethereum-lists chain registry.
// A URL selects a network; it never supplies transaction facts and is never fetched.
const EXPLORERS = {
  "etherscan.io": "ethereum", "eth.blockscout.com": "ethereum", "ethereum.routescan.io": "ethereum",
  "bscscan.com": "bsc", "basescan.org": "base", "base.blockscout.com": "base",
  "arbiscan.io": "arbitrum", "explorer.arbitrum.io": "arbitrum",
  "optimistic.etherscan.io": "optimism", "polygonscan.com": "polygon",
  "sepolia.etherscan.io": "sepolia", "sepolia.otterscan.io": "sepolia",
  "11155111.testnet.routescan.io": "sepolia", "sepolia.basescan.org": "base-sepolia",
  "base-sepolia.blockscout.com": "base-sepolia",
  "blockstream.info": "bitcoin", "mempool.space": "bitcoin"
};
const pause = () => new Promise(resolve => setTimeout(resolve, 80));
const fail = (message, status = 502) => Object.assign(new Error(message), { status });
const hexHash = value => /^0x[0-9a-f]{64}$/i.test(value || "");
const address = value => /^0x[0-9a-f]{40}$/i.test(value || "");
const quantity = value => {
  if (typeof value !== "string" || !/^0x[0-9a-f]+$/i.test(value)) throw fail("Malformed RPC quantity");
  return BigInt(value);
};
const integer = value => {
  const n = Number(quantity(value));
  if (!Number.isSafeInteger(n)) throw fail("RPC integer exceeds safe range");
  return n;
};
export function units(raw, decimals) {
  const n = BigInt(raw), scale = 10n ** BigInt(decimals);
  if (n < 0n) throw fail("Negative amount");
  const fraction = decimals ? (n % scale).toString().padStart(decimals, "0").replace(/0+$/, "") : "";
  return (n / scale).toString() + (fraction ? "." + fraction : "");
}

function namespacedTransferNetwork(value) {
  const id = /^eip155:([1-9]\d{0,9})$/.exec(value)?.[1];
  const chain = Object.keys(CHAINS).find(name => String(CHAINS[name].id) === id);
  if (!chain) throw fail('Supply a supported EIP-155 chain reference.', 400);
  return chain;
}

function networks(text) {
  const raw = String(text || "");
  let s = raw.toLowerCase().replace(/[_+]/g, " ");
  const found = [];
  // Only Sepolia networks are supported testnets. Never silently turn a named
  // BNB Smart Chain/Bitcoin/etc. testnet into its mainnet counterpart.
  if (/\btestnet\b/.test(s) && !/\bsepolia\b/.test(s)) throw fail("The requested testnet is not supported by this transfer endpoint.", 400);
  const references = /(?<![\w./:-])eip155:[^\s,;!?()[\]{}"'`<>]*/gi;
  for (const [token] of raw.matchAll(references)) found.push(namespacedTransferNetwork(token.replace(/\.$/, '')));
  // Distinguish a terminal full stop from a decimal, slug or suffixed ID.
  for (const match of raw.matchAll(/\bchain(?:[-_\s]*id)?\s*(?:[:=]\s*)?([+-]?\d[^\s,;!?()[\]{}"'`<>]*)/gi)) {
    const token = match[1].replace(/\.$/, "");
    if (!/^(?:0x[0-9a-f]{1,16}|\d{1,20})$/i.test(token)) throw fail("Malformed chain ID; name a whole EVM chain ID.", 400);
    const id = BigInt(token);
    const chain = Object.keys(CHAINS).find(c => BigInt(CHAINS[c].id) === id);
    if (!chain) throw fail("The requested chain ID is not supported by this transfer endpoint.", 400);
    found.push(chain);
  }
  if (/\bbase[-\s]*sepolia\b/.test(s)) { found.push("base-sepolia"); s = s.replace(/\bbase[-\s]*sepolia\b/g, ""); }
  s = s.replace(/\bethereum[-\s]+sepolia\b/g, "sepolia");
  // EIP-1559 fee terminology is not a request for the Base network.
  s = s.replace(/\bbase[-\s]+fees?\b/g, "gas-fee");
  // A measurement in base units does not select the Base network. Limit this
  // normalization to unit phrases; separately named networks still conflict.
  s = s.replace(/\b(?:in|as|to|using)\s+(?:the\s+)?base[-\s]+units?\b/g, "atomic-units");
  // A denomination using "base currency units" does not name Base or imply wei.
  s = s.replace(/\b(?:in|as|to|using)\s+(?:the\s+)?base[-\s]+currency[-\s]+units?\b/g, "currency-units");
  // OP Stack names the shared rollup software, not the OP Mainnet network.
  // Preserve standalone OP/Optimism selectors and their conflict checks.
  s = s.replace(/\bop[-\s]+stack\b/g, "rollup-stack");
  // Ethereum L2/layer-2 describes a network family, not Ethereum mainnet.
  // Keep separately named Ethereum selectors for genuine conflict rejection.
  s = s.replace(/\bethereum(?:['’]s)?[-\s]+(?:l2|layer[-\s]*2)\b/g, "layer-two-network");
  const patterns = {
    sepolia: /\bsepolia\b/, ethereum: /\bethereum\b|^eth$|\bon eth\b|\beth (?:mainnet|network|chain)\b|^ether$|^l1$|^mainnet$/,
    base: /\bbase(?:chain)?\b/, arbitrum: /\barbitrum(?: one)?\b|\barb\b/,
    optimism: /\boptimism\b|\bop(?: mainnet)?\b/, polygon: /\bpolygon(?: pos)?\b|\bmatic\b/,
    bitcoin: /\bbitcoin\b|\bbtc\b|\bxbt\b/,
    bsc: /\bbsc\b|\bbnb(?: smart)? (?:chain|mainnet|network)\b|\bbinance smart chain\b|\bon bnb\b|^bnb$/
  };
  if (/\bsolana\b|\bsol\b|\bavalanche\b|\btron\b|\bbitcoin[-\s]+testnet\b|\b(?:bsc|bnb)[-\s]+testnet\b/.test(s)) throw fail("The requested network is not supported by this transfer endpoint.", 400);
  for (const [chain, regex] of Object.entries(patterns)) if (regex.test(s)) found.push(chain);
  return [...new Set(found)];
}
function explicitNetwork(text) {
  const raw = String(text).trim();
  if (/^eip155:/i.test(raw)) return namespacedTransferNetwork(raw);
  const s = raw.toLowerCase().replace(/[_+]/g, " ").replace(/\s+/g, " ");
  const byId = Object.keys(CHAINS).find(c => String(CHAINS[c].id) === s || "0x" + CHAINS[c].id.toString(16) === s);
  if (byId) return byId;
  if (CHAINS[s]) return s;
  const aliases = { eth: "ethereum", ether: "ethereum", mainnet: "ethereum", l1: "ethereum", "ethereum mainnet": "ethereum", "eth mainnet": "ethereum",
    "base mainnet": "base", basechain: "base", "arbitrum one": "arbitrum", arb: "arbitrum", op: "optimism", "op mainnet": "optimism", matic: "polygon", "polygon pos": "polygon", "base sepolia": "base-sepolia", basesepolia: "base-sepolia", "ethereum sepolia": "sepolia", btc: "bitcoin", xbt: "bitcoin", bitcoin: "bitcoin",
    bnb: "bsc", "bnb chain": "bsc", "bnb smart chain": "bsc", "bsc mainnet": "bsc", "binance smart chain": "bsc" };
  if (aliases[s]) return aliases[s];
  const matches = networks(s);
  throw fail("Supply a supported, unambiguous chain name or EVM chain ID.", 400);
}
export function transferInputs(path, query) {
  const proseKeys = ["question", "query", "q", "prompt", "subject"];
  const proseValues = proseKeys.flatMap(k => query.getAll(k).map(v => v.trim())).filter(Boolean);
  if (new Set(proseValues).size > 1) throw fail("Conflicting question parameters.", 400);
  const prose = proseValues[0] || "";
  const links = explorerInputs(prose);
  const chainValues = ["chain", "network", "chain_id", "chainId"].flatMap(k => query.getAll(k));
  const selected = [...chainValues.map(explicitNetwork), ...links.chains];
  const proseNetworks = networks(links.prose);
  if (new Set(selected).size > 1 || proseNetworks.length > 1 || (selected.length && proseNetworks.length && selected[0] !== proseNetworks[0])) throw fail("Conflicting chain selectors; name exactly one network.", 400);
  let chain = selected[0] || proseNetworks[0] || null;
  const hashKeys = ["hash", "tx", "tx_hash", "transaction_hash", "txHash", "transactionHash", "txid", "transaction", "transaction_id"];
  const supplied = hashKeys.flatMap(k => query.getAll(k).map(v => v.trim()));
  if (path.startsWith("/transfer/")) supplied.push(decodeURIComponent(path.slice(10)));
  const matches = [...links.hashes, ...(links.prose.match(/(?<![a-z0-9])(?:0x)?[0-9a-f]{64}(?![a-z0-9])/gi) || [])];
  if (!supplied.length && !matches.length) throw fail("Supply one complete transaction hash: 64 hex characters (0x-prefixed for EVM).", 400);
  if (supplied.some(v => !/^(?:0x)?[0-9a-f]{64}$/i.test(v))) throw fail("Malformed transaction hash.", 400);
  const values = [...supplied, ...matches].map(v => v.toLowerCase());
  if (new Set(values.map(v => v.replace(/^0x/, ""))).size !== 1) throw fail("Conflicting transaction hashes; verify one transaction at a time.", 400);
  if (!chain && values.every(v => !v.startsWith("0x"))) chain = "bitcoin";
  if (chain !== "bitcoin" && !values[0].startsWith("0x")) throw fail("EVM transaction hashes require a 0x prefix.", 400);
  return { hash: chain === "bitcoin" ? values[0].replace(/^0x/, "") : values[0], chain };
}

export function explorerInputs(text) {
  const chains = [], hashes = [];
  // Parse complete URLs, including surrounding prose punctuation. Never accept a
  // host substring, userinfo, nonstandard port or a truncated transaction path.
  const prose = String(text).replace(/https?:\/\/[^\s<>"'`]+/gi, original => {
    const candidate = original.replace(/[.,;!?)\]}]+$/, "");
    let url;
    try { url = new URL(candidate); } catch { throw fail("Malformed transaction URL.", 400); }
    const host = url.hostname.toLowerCase();
    if (!Object.hasOwn(EXPLORERS, host)) return original;
    const chain = EXPLORERS[host];
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { throw fail("Malformed transaction URL path.", 400); }
    if (!pathname.startsWith("/tx/")) return original;
    if (url.username || url.password || url.port) throw fail("Supply a public explorer URL without credentials or a custom port.", 400);
    const match = /^\/tx\/((?:0x)?[0-9a-f]{64})\/?$/i.exec(pathname);
    if (!match || (chain !== "bitcoin" && !match[1].toLowerCase().startsWith("0x"))) throw fail("Supply a complete /tx/ transaction URL for the requested explorer network.", 400);
    chains.push(chain); hashes.push(match[1]);
    return " ";
  });
  return { prose, chains, hashes };
}

async function get(url, json = true, allowMissingTransaction = false) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { accept: json ? "application/json" : "text/plain", "user-agent": UA }, signal: AbortSignal.timeout(4500) });
      await pause();
      if (!r.ok) {
        // Only the transaction endpoint's explicit, observed Esplora response
        // establishes a missing record. A generic 404 page is still unavailable.
        if (allowMissingTransaction && r.status === 404 && (await r.text()).trim() === "Transaction not found")
          throw Object.assign(fail("Bitcoin transaction not found", 404), { missingTransaction: true });
        const header = r.headers.get("retry-after");
        const delay = header == null ? 2000 : /^\d+(?:\.\d+)?$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
        throw Object.assign(fail(`Public API HTTP ${r.status}`), {
          retryable: [408, 429].includes(r.status) || r.status >= 500,
          retryAfterMs: Number.isFinite(delay) ? Math.max(2000, delay) : 2000
        });
      }
      return json ? await r.json() : await r.text();
    } catch (error) {
      const transport = ["AbortError", "TimeoutError", "TypeError"].includes(error.name);
      const delay = transport ? 800 : error.retryAfterMs;
      if (attempt || (!transport && !error.retryable) || delay > 5000) throw error;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
async function batch(url, methods, optional = new Set()) {
  // The public dRPC plan explicitly allows no more than three calls per batch.
  // Use its intended interface sequentially; never retry a paid/archive gate.
   if (["https://arbitrum.drpc.org", "https://eth.drpc.org", "https://base.drpc.org", "https://polygon.drpc.org", "https://optimism.drpc.org", "https://arbitrum-one-public.nodies.app"].includes(url) && methods.length > 3) {
    const values = [];
    for (let start = 0; start < methods.length; start += 3) {
      const choices = new Set([...optional].filter(i => i >= start && i < start + 3).map(i => i - start));
      values.push(...await batch(url, methods.slice(start, start + 3), choices));
    }
    return values;
  }
  let response, body;
  try {
    response = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify(methods.map(([method, params], i) => ({ jsonrpc: "2.0", id: i + 1, method, params }))), signal: AbortSignal.timeout(4000) });
    if (response.ok) body = await response.json();
  } catch (error) {
    // Retry transport/timeouts, never malformed JSON or invalid ledger facts.
    if (["AbortError", "TimeoutError", "TypeError"].includes(error.name))
      throw Object.assign(fail("Public RPC transport/timeout failure"), { retryable: true, retryAfterMs: 800 });
    throw fail("Malformed public RPC JSON");
  }
  await pause();
  if (!response.ok) {
    const header = response.headers.get("retry-after");
    const delay = header == null ? 2000 : /^\d+(?:\.\d+)?$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
    throw Object.assign(fail(`Public RPC HTTP ${response.status}`), {
      retryable: [408, 429].includes(response.status) || response.status >= 500,
      retryAfterMs: Number.isFinite(delay) ? Math.max(2000, delay) : 2000
    });
  }
  if (!Array.isArray(body)) throw fail("RPC batch response is not an array");
  return methods.map((_, i) => {
    const items = body.filter(item => item.id === i + 1);
    if (items.length !== 1 || items[0].error || !("result" in items[0])) {
      if (optional.has(i)) return null;
       const capacity = items.length === 1 && items[0].error?.code === -32016 && /requests per second capacity/i.test(items[0].error?.message || "");
       // Base's explicit per-second limit is transient; defer one retry through
       // the same cooldown path as HTTP 429. Do not retry arbitrary -32007 errors.
       const perSecondLimit = items.length === 1 && items[0].error?.code === -32007 && /^\d+\/second request limit reached$/i.test(items[0].error?.message || "");
       const transient = items.length === 1 && ([-32002, -32005, -32603].includes(items[0].error?.code) || capacity || perSecondLimit);
      const detail = items.length === 1 && items[0].error ? ` (${items[0].error.code}: ${String(items[0].error.message || "").slice(0, 160)})` : "";
      throw Object.assign(fail("Missing or failed RPC batch result" + detail), { retryable: transient, retryAfterMs: 2000 });
    }
    return items[0].result;
  });
}
async function observation(chain, hash, url) {
  const config = CHAINS[chain];
  const cached = await factRead(receiptKey(chain, hash, url));
  let tx, receipt, headHex, chainId, finalized, cachedBlock;
  if (cached && cached.tx?.hash?.toLowerCase() === hash && cached.receipt?.blockNumber &&
      hexHash(cached.receipt.blockHash)) {
    ({ tx, receipt } = cached);
    [headHex, chainId, finalized, cachedBlock] = await batch(url, [
      ["eth_blockNumber", []], ["eth_chainId", []], ["eth_getBlockByNumber", ["finalized", false]],
      ["eth_getBlockByNumber", [receipt.blockNumber, false]]
    ], new Set([2]));
  } else {
    [tx, receipt, headHex, chainId, finalized] = await batch(url, [
      ["eth_getTransactionByHash", [hash]], ["eth_getTransactionReceipt", [hash]], ["eth_blockNumber", []], ["eth_chainId", []], ["eth_getBlockByNumber", ["finalized", false]]
    ], new Set([4]));
  }
  if (integer(chainId) !== config.id) throw fail("RPC answered from a different network");
  const head = integer(headHex);
  if (!tx) {
    if (receipt) throw fail("Receipt exists without transaction");
    return { url, tx: null, receipt: null, head, finalized: null };
  }
  if (tx.hash?.toLowerCase() !== hash || !address(tx.from) || (tx.to !== null && !address(tx.to))) throw fail("Malformed or mismatched transaction");
  quantity(tx.value);
  if (tx.blockNumber == null) {
    if (receipt || tx.blockHash != null) throw fail("Inconsistent pending transaction");
    return { url, tx, receipt: null, head, finalized: null };
  }
  if (!receipt) throw fail("Mined receipt unavailable; pending cannot be inferred");
  if (receipt.transactionHash?.toLowerCase() !== hash || !hexHash(receipt.blockHash) || receipt.blockHash.toLowerCase() !== tx.blockHash?.toLowerCase() || quantity(receipt.blockNumber) !== quantity(tx.blockNumber)) throw fail("Receipt inclusion mismatch");
  if (![0n, 1n].includes(quantity(receipt.status))) throw fail("Invalid receipt status");
  const block = cachedBlock === undefined ? (await batch(url, [["eth_getBlockByNumber", [receipt.blockNumber, false]]]))[0] : cachedBlock;
  if (!block || block.hash?.toLowerCase() !== receipt.blockHash.toLowerCase() || quantity(block.number) !== quantity(receipt.blockNumber) || head < integer(block.number)) throw fail("Receipt block is not canonical at the observed head");
  const position = integer(receipt.transactionIndex);
  if (integer(tx.transactionIndex) !== position || !Array.isArray(block.transactions) ||
      block.transactions[position]?.toLowerCase() !== hash) throw fail("Transaction is not present at its reported canonical block position");
  if (!Array.isArray(receipt.logs)) throw fail("Malformed receipt logs");
  for (const log of receipt.logs) {
    if (log.removed || !address(log.address) || !Array.isArray(log.topics) || log.topics.some(t => !hexHash(t)) || !/^0x(?:[0-9a-f]{2})*$/i.test(log.data) || (log.blockHash && log.blockHash.toLowerCase() !== block.hash.toLowerCase()) || (log.transactionHash && log.transactionHash.toLowerCase() !== hash)) throw fail("Malformed or orphaned receipt log");
  }
  return { url, tx, receipt, head, block, finalized: finalized && hexHash(finalized.hash) && integer(finalized.number) <= head ? finalized : null };
}
export function identity(o) {
  if (!o.tx) return "not_found";
  const t = o.tx, r = o.receipt, b = o.block;
  const q = x => x == null ? null : quantity(x).toString();
  const zero = x => q(x ?? "0x0");
  return JSON.stringify({ hash: t.hash.toLowerCase(), from: t.from.toLowerCase(), to: t.to?.toLowerCase() || null,
    value: q(t.value), input: t.input?.toLowerCase() || "0x", nonce: q(t.nonce), type: zero(t.type), block: q(t.blockNumber), blockHash: t.blockHash?.toLowerCase() || null, transactionIndex: q(t.transactionIndex),
    status: q(r?.status), gas: q(r?.gasUsed), gasPrice: q(r?.effectiveGasPrice ?? t.gasPrice), contract: r?.contractAddress?.toLowerCase() || null,
    blobGas: zero(r?.blobGasUsed), blobPrice: zero(r?.blobGasPrice), l1Fee: q(r?.l1Fee), l1Gas: q(r?.gasUsedForL1), operatorFee: q(r?.operatorFee), baseFee: q(b?.baseFeePerGas), time: q(b?.timestamp),
    logs: r?.logs.map(l => ({ address: l.address.toLowerCase(), topics: l.topics.map(t => t.toLowerCase()), data: l.data.toLowerCase(), index: q(l.logIndex) })) || null });
}
function symbol(hex) {
  if (!hex || !/^0x(?:[0-9a-f]{2})+$/i.test(hex)) return null;
  const s = hex.slice(2);
  let bytes;
  if (s.length === 64) bytes = s.replace(/(?:00)+$/, "");
  else {
    if (s.length < 128 || BigInt("0x" + s.slice(0, 64)) !== 32n) return null;
    const length = Number(BigInt("0x" + s.slice(64, 128)));
    if (!Number.isSafeInteger(length) || length < 1 || length > 32 ||
        s.length !== 128 + Math.ceil(length / 32) * 64 || /[^0]/.test(s.slice(128 + length * 2))) return null;
    bytes = s.slice(128, 128 + length * 2);
  }
  // ERC-20 string symbols can contain real Unicode glyphs (e.g. USD₮0).
  // Decode source bytes strictly, without replacing invalid UTF-8 or rewriting
  // the ticker. Preserve the 32-byte bound and reject controls/invisible text.
  try {
    const raw = Uint8Array.from(bytes.match(/../g) || [], b => parseInt(b, 16));
    if (!raw.length || raw.length > 32) return null;
    const value = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(raw);
    return value && !/[\p{C}\p{Z}]/u.test(value) ? value : null;
  } catch { return null; }
}
async function metadata(chain, block, contracts, observations, unavailableProviders) {
  const key = JSON.stringify(["metadata", chain, block.hash.toLowerCase(), contracts]);
  const canCache = finalizedFacts(observations);
  const cached = canCache ? await factRead(key) : null;
  if (cached && contracts.every(to => cached[to]?.metadata_block_hash?.toLowerCase() === block.hash.toLowerCase() &&
      cached[to].metadata_sources?.length === 2 && cached[to].metadata_sources.every(url => observations.some(o => o.url === url)))) return cached;
  const result = {};
  // Do not immediately call a provider again for optional metadata after its
  // observation failed or requested a cooldown during this same verification.
   const candidates = [...new Set([...observations.map(o => o.url), ...CHAINS[chain].rpcs])]
    .filter(url => !unavailableProviders.has(url));
  const readings = [];
  for (const url of candidates) {
    try {
      const methods = [["eth_chainId", []], ["eth_getBlockByNumber", [block.number, false]], ...contracts.flatMap(to => [["eth_call", [{ to, data: "0x313ce567" }, block.number]], ["eth_call", [{ to, data: "0x95d89b41" }, block.number]]])];
      const values = await batch(url, methods, new Set(methods.map((_, i) => i).filter(i => i >= 2)));
      if (integer(values[0]) !== CHAINS[chain].id || values[1]?.hash?.toLowerCase() !== block.hash.toLowerCase()) continue;
      const reading = { url, tokens: {} };
      contracts.forEach((to, i) => {
        const raw = values[2 + 2 * i];
        if (!/^0x[0-9a-f]{64}$/i.test(raw || "")) return;
        const decimals = integer(raw), name = symbol(values[3 + 2 * i]);
        if (decimals > 36) return; // Above this bound, preserve raw units rather than expensive exponentiation.
        reading.tokens[to] = { decimals, symbol: name };
      });
      readings.push(reading);
      for (const to of contracts) {
        const compatible = readings.filter(o => o.tokens[to]);
        if (compatible.length >= 2) {
          const [a, b] = compatible;
          if (a.tokens[to].decimals === b.tokens[to].decimals) result[to] = {
            decimals: a.tokens[to].decimals, symbol: a.tokens[to].symbol && a.tokens[to].symbol === b.tokens[to].symbol ? a.tokens[to].symbol : null,
            metadata_sources: [a.url, b.url], metadata_block: integer(block.number), metadata_block_hash: block.hash
          };
        }
      }
      if (contracts.every(to => result[to])) break;
    } catch { /* Optional metadata must never turn a verified receipt into an invented amount. */ }
  }
  if (canCache && contracts.every(to => result[to])) await factWrite(key, result);
  return result;
}
// Decode only exact published event layouts. A matching event is not proof that a
// contract implements the standard, nor proof of present ownership or balances.
export function assetTransferEvents(logs) {
  const nft = [], multi = [];
  let undecoded = 0;
  const topicAddress = t => /^0x0{24}[0-9a-f]{40}$/i.test(t || "");
  for (const log of logs) {
    const signature = log.topics[0]?.toLowerCase();
    if (![TRANSFER, TRANSFER_SINGLE, TRANSFER_BATCH].includes(signature)) continue;
    if (signature === TRANSFER && log.topics.length === 3) continue; // Existing fungible decoder.
    if (log.topics.length !== 4 || !topicAddress(log.topics[1]) || !topicAddress(log.topics[2]) ||
        (signature !== TRANSFER && !topicAddress(log.topics[3]))) { undecoded++; continue; }
    const common = { contract_address: log.address, log_index: integer(log.logIndex) };
    if (signature === TRANSFER) {
      if (log.data.toLowerCase() !== "0x" || !hexHash(log.topics[3])) { undecoded++; continue; }
      nft.push({ ...common, event_standard: "ERC-721-shaped Transfer", from: "0x" + log.topics[1].slice(-40),
        to: "0x" + log.topics[2].slice(-40), token_id: quantity(log.topics[3]).toString() });
      continue;
    }
    const data = log.data.slice(2);
    if (!/^(?:[0-9a-f]{64})+$/i.test(data)) { undecoded++; continue; }
    const words = data.match(/.{64}/g).map(w => BigInt("0x" + w));
    let ids, amounts;
    if (signature === TRANSFER_SINGLE) {
      if (words.length !== 2) { undecoded++; continue; }
      ids = [words[0]]; amounts = [words[1]];
    } else {
      // Canonical ABI: two offsets, ids length/data, then values length/data.
      // Bound the expansion before slicing. Never treat offsets as token values.
      if (words.length < 4 || words[0] !== 64n || words[2] > 1024n) { undecoded++; continue; }
      const length = Number(words[2]);
      if (words[1] !== BigInt((3 + length) * 32) || words.length !== 4 + 2 * length ||
          words[3 + length] !== BigInt(length)) { undecoded++; continue; }
      ids = words.slice(3, 3 + length); amounts = words.slice(4 + length);
    }
    multi.push({ ...common, event_standard: signature === TRANSFER_SINGLE ? "ERC-1155-shaped TransferSingle" : "ERC-1155-shaped TransferBatch",
      operator: "0x" + log.topics[1].slice(-40), from: "0x" + log.topics[2].slice(-40), to: "0x" + log.topics[3].slice(-40),
      tokens: ids.map((id,i) => ({ token_id: id.toString(), amount_raw: amounts[i].toString() })), unit: "raw event units" });
  }
  return { nft, multi, undecoded };
}
// Unit preferences affect presentation only, never receipt facts. A gas-price-only
// request must not silently change native values or fees to atomic units; retain
// explicit mixed-unit requests such as value in ETH and fees in wei.
export function transferUnits(query) {
  const text = ["question", "query", "q", "prompt", "subject"].flatMap(key => query.getAll(key)).join(" ");
  const baseUnits = /\b(?:in|as|to|using)\s+(?:the\s+)?base[-\s]+units?\b/i.test(text);
   const positive = text.replace(/\b(?:not|never)\s+(?:(?:in|as|to|using)\s+)?(?:wei|gwei)\b/gi, " ");
  const amountText = positive.replace(/\b(?:effective\s+)?gas[-\s]+price\s+(?:in|as|to|using)\s+(?:wei|gwei)(?:\s+per\s+gas)?\b/gi, " ");
   const wei = baseUnits || /\b(?:in|as|to|using)\s+wei\b/i.test(amountText);
   const gwei = /\b(?:in|as|to|using)\s+gwei\b/i.test(amountText);
  const native = "(?:ETH|BNB|POL|ether|native[-\\s]+(?:currency|coin|token)(?:[-\\s]+units)?)";
  const valueNative = new RegExp("\\b(?:native[-\\s]+)?(?:value|amount)s?\\s+in\\s+" + native + "\\b", "i").test(text);
   const feeNative = new RegExp("\\b(?:native[-\\s]+|gas[-\\s]+)?fees?\\s+in\\s+" + native + "\\b", "i").test(text);
   // A field's explicit unit overrides a shared preference for another field.
   // Gas-price-only wording is already removed from amountText above.
   const scopedUnit = field => {
     const match = new RegExp("\\b" + field + "\\s+(?:in|as|to|using)\\s+(gwei|wei)\\b", "i").exec(amountText);
     return match ? match[1].toLowerCase() : null;
   };
   const sharedUnit = wei ? "wei" : gwei ? "gwei" : "native";
   const valueUnit = valueNative ? "native" : scopedUnit("(?:native[-\\s]+)?(?:value|amount)s?") || sharedUnit;
   const feeUnit = feeNative ? "native" : scopedUnit("(?:native[-\\s]+|gas[-\\s]+)?fees?") || sharedUnit;
  const gasPrice = /\b(?:effective\s+)?gas[-\s]+price\b/i.test(text);
  const gasPriceGwei = /\bgas[-\s]+price\s+(?:in|as|to|using)\s+gwei\b/i.test(positive);
   return { valueWei: valueUnit === "wei", feeWei: feeUnit === "wei", valueUnit, feeUnit,
     gasPriceUnit: gasPrice ? (gasPriceGwei ? "gwei" : "wei") : null };
}
// A named reference height changes the confirmation boundary, never the ledger
// record. Do not substitute today's tip, infer historical pending state, or use a
// caller-supplied number without reading its canonical header from both services.
export function transferTip(query) {
  const values = query.getAll("tip_block");
  const prose = ["question", "query", "q", "prompt", "subject"].flatMap(key => query.getAll(key)).join(" ");
  // A stated chain tip is a reference boundary, not the current head.
  for (const label of prose.matchAll(/\b(?:the\s+)?chain\s+tip\s+(?:was|is)\s+block\b/gi)) {
    const tail = prose.slice(label.index + label[0].length);
    values.push(/^\s+([^\s;?!]+)/.exec(tail)?.[1]?.replace(/[.,]$/, "") || "");
  }
  for (const match of prose.matchAll(/\b(?:as[-\s]+of\s+block|treat\s+)\s*([^\s;?!]+)(?:\s+as\s+(?:the\s+)?chain\s+tip)?/gi)) {
    // "Treat" is a selector only in the complete documented chain-tip phrase.
    if (/^treat\b/i.test(match[0]) && !/\s+as\s+(?:the\s+)?chain\s+tip$/i.test(match[0])) continue;
    values.push(match[1].replace(/[.,]+$/, ""));
  }
  if (!values.length) return null;
  const heights = values.map(value => {
    const text = String(value).trim();
    if (!/^(?:0x[0-9a-f]+|\d+|\d{1,3}(?:,\d{3})+)$/i.test(text))
      throw fail("Supply a nonnegative integer reference tip block.", 400);
    const height = Number(BigInt(text.replace(/,/g, "")));
    if (!Number.isSafeInteger(height)) throw fail("Reference tip block exceeds the safe integer range.", 400);
    return height;
  });
  if (new Set(heights).size !== 1) throw fail("Conflicting reference tip blocks.", 400);
  return heights[0];
}
async function confirmationAnchor(chain, observations, height) {
  if (height == null) return null;
  const blockHeight = integer(observations[0].receipt.blockNumber);
  if (height < blockHeight) throw fail("The reference tip precedes the transaction block; its historical presence or pending state is not established.", 400);
  if (observations.some(o => height > o.head)) throw fail("The reference tip exceeds an observed public chain head.", 400);
  const headers = [];
  for (const o of observations) {
    const [chainId, header] = await batch(o.url, [["eth_chainId", []], ["eth_getBlockByNumber", ["0x" + height.toString(16), false]]]);
    if (integer(chainId) !== CHAINS[chain].id || !header || !hexHash(header.hash) || integer(header.number) !== height ||
        integer(header.timestamp) < integer(o.block.timestamp)) throw fail("Reference tip header is unavailable or inconsistent.");
    headers.push(header);
  }
  if (headers[0].hash.toLowerCase() !== headers[1].hash.toLowerCase() || quantity(headers[0].timestamp) !== quantity(headers[1].timestamp))
    throw fail("Public nodes disagree about the reference tip header.", 409);
  return { block_number: height, block_hash: headers[0].hash,
    timestamp: new Date(integer(headers[0].timestamp) * 1000).toISOString(),
    elapsed_seconds: integer(headers[0].timestamp) - integer(observations[0].block.timestamp),
    sources: observations.map(o => o.url),
    semantics: "Two-service current-canonical reference header; not a reconstructed historical chain view or historical finality proof." };
}
async function evmAnswer(chain, hash, observations, unavailableProviders, presentation = {}) {
   const [a, b] = observations, cfg = CHAINS[chain], tx = a.tx, r = a.receipt;
   if (presentation.tipBlock != null && !tx) throw fail("No mined transaction record is available to establish confirmations at the requested reference tip.");
   if (presentation.tipBlock != null && tx && !r) throw fail("A currently pending transaction does not establish its presence or status at a historical reference tip.", 400);
  const base = { intent: INTENT, hash, chain, chain_id: cfg.id, found: !!tx, sources: [a.url, b.url], as_of: new Date().toISOString(),
    ...(observations.some(o => o.url === "https://arbitrum-one-public.nodies.app") ? {
      source_independence: "Distinct named RPC services; Nodies uses centralized and decentralized upstream nodes. Backend infrastructure independence is not attested."
    } : {}) };
  if (!tx) return { summary: `Transaction ${hash} was not found on ${cfg.name} by two public nodes; this does not establish absence on other networks.`, ...base, status: "not_found", verified: false, independently_verified: true, confidence: 0.5 };
  const value = quantity(tx.value), amount = units(value, 18);
  // Honor an explicit atomic-unit request in the registered summary signal,
  // using the same source-derived integers as the unchanged structured fields.
   const nativeText = raw => presentation.feeUnit === "gwei" ? `${units(raw, 9)} gwei` : presentation.feeWei ? `${raw} wei` : `${units(raw, 18)} ${cfg.symbol}`;
   const valueText = raw => presentation.valueUnit === "gwei" ? `${units(raw, 9)} gwei` : presentation.valueWei ? `${raw} wei` : `${units(raw, 18)} ${cfg.symbol}`;
  Object.assign(base, { from: tx.from, to: tx.to, value_wei: value.toString(), value_native: amount, symbol: cfg.symbol, independently_verified: true });
  if (!r) return { summary: `Transaction ${hash} on ${cfg.name} is pending: from ${tx.from} to ${tx.to || "contract creation"}, attempted value ${valueText(value)}. No settled value, mined fee or confirmations are established.${presentation.gasPriceUnit ? " Effective gas price is unavailable until a mined receipt is observed." : ""}`, ...base, status: "pending", verified: false, confirmations: 0, block_number: null, fee_wei: null, gas_used: null, gas_burned_wei: null, settled_value_wei: null, confidence: 0.9 };
  const ok = quantity(r.status) === 1n, gas = quantity(r.gasUsed), price = quantity(r.effectiveGasPrice ?? tx.gasPrice), fee = gas * price;
  const baseCharge = a.block.baseFeePerGas == null ? null : gas * quantity(a.block.baseFeePerGas);
  const burn = cfg.burn ? baseCharge : null;
  const blobFee = integer(tx.type || "0x0") === 3 && (r.blobGasUsed == null || r.blobGasPrice == null) ? null : quantity(r.blobGasUsed || "0x0") * quantity(r.blobGasPrice || "0x0");
  const isArbitrum = chain === "arbitrum";
  const l1Gas = isArbitrum && r.gasUsedForL1 != null ? quantity(r.gasUsedForL1) : null;
  if (l1Gas > gas) throw fail("Arbitrum parent-chain gas exceeds total charged gas");
  const executionFee = isArbitrum ? (l1Gas == null ? null : (gas - l1Gas) * price) : fee;
  const l1Fee = isArbitrum ? (l1Gas == null ? null : l1Gas * price) : r.l1Fee == null ? (cfg.l1 ? null : 0n) : quantity(r.l1Fee);
  // OP Stack operator fees are a separate component since Isthmus. Missing is not zero.
  const operatorFee = r.operatorFee == null ? (cfg.l1 ? null : 0n) : quantity(r.operatorFee);
  const total = blobFee == null || (!isArbitrum && l1Fee == null) || operatorFee == null ? null : fee + blobFee + (isArbitrum ? 0n : l1Fee) + operatorFee;
  const subtotal = fee + (blobFee ?? 0n) + (isArbitrum ? 0n : l1Fee ?? 0n) + (operatorFee ?? 0n);
   const anchor = await confirmationAnchor(chain, observations, presentation.tipBlock);
   const height = integer(r.blockNumber), head = anchor?.block_number ?? Math.min(a.head, b.head), confirmations = head - height + 1;
  const events = r.logs.filter(l => l.topics.length === 3 && l.topics[0].toLowerCase() === TRANSFER && /^0x[0-9a-f]{64}$/i.test(l.data) && l.topics.slice(1).every(t => /^0x0{24}[0-9a-f]{40}$/i.test(t))).map(l => ({ contract_address: l.address, from: "0x" + l.topics[1].slice(-40), to: "0x" + l.topics[2].slice(-40), value_raw: quantity(l.data).toString(), log_index: integer(l.logIndex), unit: "raw event units", amount: null, decimals: null, symbol: null }));
  const assets = assetTransferEvents(r.logs);
  const contracts = [...new Set(events.map(e => e.contract_address.toLowerCase()))].slice(0, 4);
  const info = contracts.length ? await metadata(chain, a.block, contracts, observations, unavailableProviders) : {};
  for (const e of events) {
    const m = info[e.contract_address.toLowerCase()];
    if (m) Object.assign(e, m, { amount: units(e.value_raw, m.decimals), unit: "whole token units from corroborated decimals()" });
  }
   const finalizedHead = !anchor && observations.every(o => o.finalized) ? Math.min(...observations.map(o => integer(o.finalized.number))) : null;
  const finalized = finalizedHead == null ? null : height <= finalizedHead;
  const tokenText = events.slice(0, 3).map(e => `${e.amount == null ? e.value_raw + " raw units" : e.amount + " " + (e.symbol || "token units")} from ${e.from} to ${e.to} (contract ${e.contract_address})`).join("; ");
  const priceText = presentation.gasPriceUnit ? ` Effective gas price ${presentation.gasPriceUnit === "gwei" ? units(price, 9) + " gwei" : price + " wei"} per gas.` : "";
   const summary = `${cfg.name} transaction ${hash} is confirmed and ${ok ? "succeeded" : "failed (reverted)"}. Block ${height}; ${confirmations} confirmations at ${anchor ? "requested head" : "head"} ${head}${finalized === true ? "; both nodes report its block finalized" : ""}.${anchor ? ` Reference tip block hash ${anchor.block_hash}; timestamp ${anchor.timestamp}; ${anchor.elapsed_seconds} seconds after the containing block. Historical finality at this boundary is not established.` : ""} From ${tx.from} to ${tx.to || "contract creation"}; ${ok ? "native value" : "attempted native value"} ${valueText(value)}${ok ? "" : ", which did not settle"}. Gas used ${gas}; ${executionFee == null ? "gas charge " + nativeText(fee) + " includes unseparated Arbitrum data gas" : "execution fee " + nativeText(executionFee)}; ${burn == null ? (cfg.burn ? "base-fee burn unavailable" : "no Ethereum-style gas burn is inferred for this rollup") : "base-fee burned " + nativeText(burn)}${blobFee > 0n ? "; blob fee " + nativeText(blobFee) : ""}${l1Fee > 0n ? "; L1 data fee " + nativeText(l1Fee) : ""}${operatorFee == null ? "; operator fee unavailable, so total fee is not asserted" : operatorFee > 0n ? "; operator fee " + nativeText(operatorFee) : ""}.${priceText}${tokenText ? " Transfer events: " + tokenText + (events.length > 3 ? "; additional events are in transfer_events." : ".") : ""}`;
  const nftText = assets.nft.slice(0, 3).map(e => `token ID ${e.token_id} from ${e.from} to ${e.to} (contract ${e.contract_address})`).join("; ");
  const multiText = assets.multi.slice(0, 3).map(e => `${e.event_standard}: ${e.tokens.slice(0, 3).map(t => `token ID ${t.token_id}, ${t.amount_raw} raw units`).join(", ")}${e.tokens.length > 3 ? ", additional IDs in multi_token_transfer_events" : ""} from ${e.from} to ${e.to} (contract ${e.contract_address})`).join("; ");
  const assetText = (nftText ? ` NFT-shaped transfer events: ${nftText}${assets.nft.length > 3 ? "; additional events in nft_transfer_events" : ""}.` : "") +
    (multiText ? ` Multi-token transfer events: ${multiText}${assets.multi.length > 3 ? "; additional events in multi_token_transfer_events" : ""}.` : "") +
    (assets.undecoded ? ` ${assets.undecoded} matching transfer event(s) could not be decoded under the supported layouts.` : "");
  // BSC gas burn is a distinct protocol calculation. A receipt's gas charge is
  // not that burn, and its absence does not establish zero burn.
  const scopedSummary = cfg.burnNote ? summary.replace("no Ethereum-style gas burn is inferred for this rollup", cfg.burnNote.replace(/\.$/, "")) : summary;
  // The registered signal is summary. Include the already-derived total and
  // containing-block time there, without substituting a subtotal for an unknown
  // total or presenting block time as an exact transaction-arrival timestamp.
  const missingFees = [blobFee == null ? "blob fee" : null,
    !isArbitrum && l1Fee == null ? "L1 data fee" : null,
    operatorFee == null ? "operator fee" : null].filter(Boolean);
  const totalText = total == null ? `Total transaction fee unavailable (${missingFees.join(", ")} unavailable); known fee subtotal ${nativeText(subtotal)} (${subtotal} wei), not the total.` :
    `Total transaction fee ${nativeText(total)} (${total} wei).`;
  const blockTimestamp = new Date(integer(a.block.timestamp) * 1000).toISOString();
  return { summary: scopedSummary + ` ${totalText} Block timestamp ${blockTimestamp} (UTC).` + assetText, ...base, ...(cfg.burnNote ? { gas_burn_semantics: cfg.burnNote } : {}), status: ok ? "success" : "failed", verified: ok, confirmed: true, receipt_status: integer(r.status), block_number: height, block_hash: r.blockHash, head_block: head, confirmations,
     confirmation_convention: "head_block - block_number + 1; containing block included", finalized, finalized_head_block: finalizedHead, finality_semantics: anchor ? "Historical finality at the requested reference boundary is not established" : "RPC-reported finalized boundary, not an independently validated consensus proof",
     ...(anchor ? { confirmation_anchor: anchor, observed_head_block: Math.min(a.head, b.head) } : {}),
    value_semantics: ok ? "top-level native transaction value; not net balance change" : "attempted native value, not settled", settled_value_wei: ok ? value.toString() : "0", contract_address: r.contractAddress || null,
    gas_used: Number(gas), gas_used_for_l1: l1Gas == null ? null : Number(l1Gas), effective_gas_price_wei: price.toString(), fee_wei: fee.toString(), execution_fee_wei: executionFee?.toString() ?? null, gas_burned_wei: burn?.toString() ?? null, base_fee_charge_wei: baseCharge?.toString() ?? null,
    blob_fee_wei: blobFee?.toString() ?? null, l1_data_fee_wei: l1Fee?.toString() ?? null, operator_fee_wei: operatorFee?.toString() ?? null, known_fee_subtotal_wei: subtotal.toString(), total_fee_wei: total?.toString() ?? null,
    fee_semantics: "fee_wei = gas_used * effective_gas_price; Arbitrum includes parent-chain data gas here, so its split is not added twice. total_fee_wei includes required blob/L1/operator fees and is null when any required component is unavailable. known_fee_subtotal_wei includes only available charges.",
    timestamp: blockTimestamp, log_count: r.logs.length, transfer_events: events,
    nft_transfer_events: assets.nft, multi_token_transfer_events: assets.multi, undecoded_asset_transfer_event_count: assets.undecoded,
    asset_event_semantics: "contract-reported events matching published ERC-721/1155 layouts, not proof of standard conformance, wallet ownership, current token ownership or net balances. token_id identifies an asset; amount_raw is a quantity, never a token ID or guessed decimal amount. Zero addresses remain explicit for mint/burn events.",
    token_event_semantics: "contract-reported Transfer events; not internal native transfers or net balances; metadata at the containing block, never guessed", confidence: 0.98 };
}
async function evmVerify(chain, hash, presentation = {}) {
  const observations = [], errors = [], retries = [];
  async function read(url, canRetry) {
    try {
      const o = await observation(chain, hash, url);
      if (observations.length && identity(observations[0]) !== identity(o)) throw fail("Public nodes disagree about transaction inclusion or contents", 409);
      observations.push(o);
    } catch (error) {
      if (error.status === 409) throw error;
      errors.push({ url, message: error.message, retryable: error.retryable === true });
      // One deferred retry, only after trying independent fallbacks. Long
      // Retry-After values are respected by skipping that provider this request.
      if (canRetry && error.retryable && error.retryAfterMs <= 5000)
        retries.push({ url, notBefore: Date.now() + error.retryAfterMs });
    }
  }
  for (const url of CHAINS[chain].rpcs) {
    await read(url, true);
    if (observations.length === 2) break;
  }
  if (observations.length < 2) {
    for (const { url, notBefore } of retries) {
      const delay = notBefore - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      await read(url, false);
      if (observations.length === 2) break;
    }
  }
  if (observations.length < 2) throw Object.assign(fail("Two independent public RPC providers are unavailable: " + errors.map(e => e.message).join("; ").slice(0, 160)), { providerErrors: errors });
  // Populate only after two-service content/inclusion agreement. Finality loss,
  // orphaning, wrong-network reads and outages cannot bypass observation guards.
  if (finalizedFacts(observations)) {
    for (const o of observations) await factWrite(receiptKey(chain, hash, o.url), { tx: o.tx, receipt: o.receipt });
  }
  const unavailableProviders = new Set(errors.map(e => e.url).filter(url => !observations.some(o => o.url === url)));
  return evmAnswer(chain, hash, observations, unavailableProviders, presentation);
}

const sats = value => {
  if (!Number.isSafeInteger(value) || value < 0) throw fail("Malformed Bitcoin satoshi amount");
  return BigInt(value);
};
function btcIdentity(t) {
  return JSON.stringify({ txid: t.txid, version: t.version, locktime: t.locktime, size: t.size, weight: t.weight, fee: t.fee,
    vin: t.vin.map(i => ({ txid: i.txid, vout: i.vout, coinbase: i.is_coinbase, sequence: i.sequence, script: i.scriptsig, witness: i.witness || [], prevout: i.prevout ? { value: i.prevout.value, script: i.prevout.scriptpubkey, address: i.prevout.scriptpubkey_address || null } : null })),
    vout: t.vout.map(o => ({ value: o.value, script: o.scriptpubkey, address: o.scriptpubkey_address || null })), status: t.status });
}
async function btcVerify(hash, atomicAmounts = false, tipBlock = null) {
  // Independent hosts can read concurrently. Each host still reads its
  // transaction, tip and canonical block in order with the existing pacing.
  const observations = await Promise.all(BTC_APIS.map(async url => {
    let tx;
    try { tx = await get(url + "/tx/" + hash, true, true); }
    catch (error) {
      if (!error.missingTransaction) throw error;
      return { url, tx: null };
    }
    if (tx.txid !== hash || !Array.isArray(tx.vin) || !tx.vin.length || !Array.isArray(tx.vout) || !tx.vout.length || typeof tx.status?.confirmed !== "boolean") throw fail("Malformed Bitcoin transaction");
    tx.vout.forEach(o => sats(o.value));
    const head = Number((await get(url + "/blocks/tip/height", false)).trim());
    if (!Number.isSafeInteger(head) || head < 0) throw fail("Invalid Bitcoin chain tip");
    if (tx.status.confirmed) {
      if (!Number.isSafeInteger(tx.status.block_height) || tx.status.block_height < 0 || tx.status.block_height > head || !/^[0-9a-f]{64}$/.test(tx.status.block_hash || "") || !Number.isSafeInteger(tx.status.block_time)) throw fail("Invalid Bitcoin inclusion status");
      const canonical = (await get(url + "/block-height/" + tx.status.block_height, false)).trim();
      if (canonical !== tx.status.block_hash) throw fail("Bitcoin block is not canonical");
    }
    return { url, tx, head };
  }));
  const [a, b] = observations, t = a.tx;
  if (!a.tx || !b.tx) {
    if (a.tx || b.tx) throw fail("Bitcoin explorers disagree about transaction presence", 409);
    if (tipBlock != null) throw fail("No mined Bitcoin record establishes confirmations at the requested reference tip.", 400);
    return { intent: INTENT, hash, chain: "bitcoin", chain_id: null,
      found: false, status: "not_found", verified: false, confirmed: false,
      independently_verified: true, confirmations: null, block_number: null,
      block_hash: null, head_block: null, timestamp: null,
      sources: BTC_APIS.map(url => url + "/tx/" + hash), confidence: 0.5,
      absence_semantics: "Both named Bitcoin mainnet services explicitly returned Transaction not found; this is not proof of global or permanent absence.",
      summary: `Bitcoin transaction ${hash} was not found by both public Bitcoin mainnet services. No transaction status, block, confirmations, parties, amounts or fee is established. This does not establish absence on another network or preclude a later mempool observation.`,
      as_of: new Date().toISOString() };
  }
  if (btcIdentity(t) !== btcIdentity(b.tx)) throw fail("Bitcoin explorers disagree about transaction or inclusion", 409);
  const observedHead = Math.min(a.head, b.head), confirmed = t.status.confirmed;
  let anchor = null;
  if (tipBlock != null) {
    const included = t.status.block_height;
    if (!confirmed || tipBlock < included)
      throw fail("Bitcoin inclusion is not established at the requested reference tip.", 400);
    if (tipBlock > observedHead) throw fail("The reference tip exceeds an observed public Bitcoin chain head.", 400);
    const sources = observations.map(o => o.url + "/block-height/" + tipBlock);
    // At the containing height the earlier canon checks already read both hashes.
    const hashes = tipBlock === included ? [t.status.block_hash, b.tx.status.block_hash]
      : await Promise.all(sources.map(async url => (await get(url, false)).trim()));
    if (hashes.some(value => !/^[0-9a-f]{64}$/.test(value) || /^0+$/.test(value)))
      throw fail("The Bitcoin reference block hash is unavailable or malformed.");
    if (hashes[0] !== hashes[1]) throw fail("Bitcoin explorers disagree about the reference block hash.", 409);
    anchor = {block_number: tipBlock, block_hash: hashes[0], sources,
      semantics: "Two-service current-canonical block hash at the requested height; not a historical chain view or finality proof."};
  }
  const coinbase = t.vin.some(i => i.is_coinbase);
  const inputs = t.vin.map(i => ({ transaction_hash: i.txid, output_index: i.vout, address: i.prevout?.scriptpubkey_address || null, value_sats: i.prevout ? sats(i.prevout.value).toString() : null, coinbase: i.is_coinbase }));
  const outputs = t.vout.map((o, i) => ({ output_index: i, address: o.scriptpubkey_address || null, scriptpubkey: o.scriptpubkey, value_sats: sats(o.value).toString(), value_btc: units(sats(o.value), 8) }));
  const inputTotal = !coinbase && inputs.every(i => i.value_sats != null) ? inputs.reduce((n,i) => n + BigInt(i.value_sats), 0n) : null;
  const outputTotal = outputs.reduce((n,o) => n + BigInt(o.value_sats), 0n);
  const fee = coinbase ? null : sats(t.fee);
  if (fee != null && inputTotal != null && inputTotal - outputTotal !== fee) throw fail("Bitcoin input/output totals do not reconcile with the fee");
  const head = anchor?.block_number ?? observedHead;
  const confirmations = confirmed ? head - t.status.block_height + 1 : 0;
  const vsize = Math.ceil(t.weight / 4);
  if (!Number.isSafeInteger(vsize) || vsize < 1 || !Number.isSafeInteger(t.size) || t.size < 1) throw fail("Invalid Bitcoin transaction size");
   // Render only the already-corroborated integer amounts. Respect explicit
   // atomic-unit requests in the registered summary, without changing any fact.
   const btcText = raw => atomicAmounts ? `${raw} satoshis` : `${units(raw,8)} BTC (${raw} satoshis)`;
   // The registered summary signal must expose input facts too. These are the
   // previous outputs spent by the inputs, not proof of a sender's wallet identity.
   const inputText = coinbase ? "Coinbase input; no previous output is spent and no input payment amount is inferred" :
     `${inputTotal == null ? "Input total unavailable" : "Input total " + btcText(inputTotal)}; spent-output inputs: ${inputs.slice(0,3).map(i => `${i.value_sats == null ? "amount unavailable" : btcText(i.value_sats)} at ${i.address || "an address not decoded by the APIs"}`).join("; ")}${inputs.length > 3 ? "; additional inputs are in inputs" : ""}`;
   const confirmationLabel = anchor && confirmations === 1 ? "confirmation" : "confirmations";
   const summary = `Bitcoin transaction ${hash} is ${confirmed ? "confirmed in block " + t.status.block_height + " with " + confirmations + " " + confirmationLabel + " at height " + head : "unconfirmed (pending)"}. ${inputs.length} input(s), ${outputs.length} output(s). ${inputText}. Output total ${btcText(outputTotal)}. ${outputs.slice(0,3).map(o => `${btcText(o.value_sats)} to ${o.address || "script " + o.scriptpubkey}`).join("; ")}${outputs.length > 3 ? "; additional outputs are in outputs" : ""}. ${fee == null ? "Coinbase transaction; no transaction fee is inferred" : atomicAmounts ? "Fee " + fee + " satoshis" : "Fee " + fee + " satoshis (" + units(fee,8) + " BTC)"}. Bitcoin has no EVM gas or EIP-1559 base-fee burn. Outputs include possible change; an economic payment amount and wallet ownership are not inferred.`;
   // BIP-141 virtual size is ceil(weight / 4), not serialized byte size.
   // Give the exact fee/vsize ratio alongside any approximate decimal display.
   const sizeText = ` Serialized size ${t.size} bytes; weight ${t.weight} weight units; virtual size ${vsize} vbytes.`;
   const rateText = fee == null ? " Fee rate unavailable for a coinbase transaction." :
     ` Fee rate ${fee % BigInt(vsize) ? "approximately " : ""}${Number(fee) / vsize} sat/vB (${fee} satoshis / ${vsize} vbytes).`;
   const blockTimestamp = confirmed ? new Date(t.status.block_time * 1000).toISOString() : null;
   const timeText = confirmed ? ` Block timestamp ${blockTimestamp} (UTC).` : " Block timestamp unavailable while unconfirmed.";
   const anchorText = anchor ? ` Reference block ${anchor.block_hash} at height ${head} is currently canonical according to both explorers. This is not a historical chain view or finality proof.` : "";
   return { summary: summary + sizeText + rateText + timeText + anchorText, intent: INTENT, hash, chain: "bitcoin", chain_id: null, found: true, status: confirmed ? "success" : "pending", confirmed, verified: confirmed, independently_verified: true,
    block_number: confirmed ? t.status.block_height : null, block_hash: confirmed ? t.status.block_hash : null, head_block: head, confirmations, confirmation_convention: "head_block - block_number + 1; containing block included; not irreversible finality",
    ...(anchor ? {confirmation_anchor: anchor, observed_head_block: observedHead} : {}),
    timestamp: blockTimestamp, from: inputs.length === 1 ? inputs[0].address : null, to: outputs.length === 1 ? outputs[0].address : null, symbol: "BTC", inputs, outputs,
    input_total_sats: inputTotal?.toString() ?? null, output_total_sats: outputTotal.toString(), output_total_btc: units(outputTotal,8), amount_semantics: "sum of transaction outputs, including possible change; no economic payment amount inferred",
    fee_sats: fee?.toString() ?? null, fee_btc: fee == null ? null : units(fee,8), fee_rate_sat_vbyte: fee == null ? null : Number(fee) / vsize, vsize, weight: t.weight, size_bytes: t.size, coinbase,
    gas_used: null, fee_wei: null, gas_burned_wei: null, sources: BTC_APIS.map(u => u + "/tx/" + hash), confidence: confirmed ? 0.98 : 0.9, as_of: new Date().toISOString() };
}
function json(body, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*", "x-verifywire-transfer-version": "3.8-json-signal" } });
}
// The registered answer signal is summary, not the surrounding HTTP envelope.
// Honor an explicit JSON instruction there using only already-verified fields.
// No aliases, computed labels, caller-provided facts or model-written text enter it.
export function transferFormat(query) {
  const text = ["question", "query", "q", "prompt", "subject"].flatMap(key => query.getAll(key)).join(" ");
  if (/\b(?:not|never|without|avoid|no)\s+(?:(?:use|answer|return|respond|reply|output|provide|report)\s+(?:(?:with|in|as)\s+)?(?:only\s+)?)?(?:a\s+)?json\b/i.test(text) ||
      !/\b(?:answer|return|respond|reply|output|provide|report)\s+(?:(?:with|in|as)\s+)?(?:only\s+)?(?:a\s+)?json\b/i.test(text)) return null;
  const list = /\b(?:with|containing)\s+(?:exactly\s+)?(?:these\s+)?(?:keys|fields)\b\s*:?\s*/i.exec(text);
  if (!list) return { fields: null };
  const match = /^((?:[^.;\n]|\.(?=[a-z0-9_]))+)/i.exec(text.slice(list.index + list[0].length));
  if (!match) throw fail("Supply a nonempty JSON field list.", 400);
  // A sentence-ending question mark is punctuation, not part of the last key.
  const fields = match[1].trim().replace(/[?!]+$/, "").replace(/[\[\]`"']/g, "").trim().split(/\s*,\s*|\s+and\s+/i);
  if (!fields.length || fields.length > 32 || fields.some(field => !/^[a-z][a-z0-9_]*$/i.test(field)) || new Set(fields).size !== fields.length)
    throw fail("Supply distinct top-level response field names separated by commas for the JSON answer.", 400);
  return { fields };
}
function formattedTransfer(body, format) {
  if (!format) return body;
  const fields = format.fields || Object.keys(body).filter(key => key !== "summary");
  if (fields.some(key => key === "summary" || !Object.hasOwn(body, key)))
    throw fail("The requested JSON keys must be available top-level response fields other than summary; unsupported fields are not guessed.", 400);
  return { ...body, summary: JSON.stringify(Object.fromEntries(fields.map(key => [key, body[key]]))) };
}
export async function transferRoute(path, query) {
  let hash = null, chain = null;
  try {
     ({ hash, chain } = transferInputs(path, query));
      const tipBlock = transferTip(query);
      const format = transferFormat(query);
    const baseUnits = ["question", "query", "q", "prompt", "subject"].some(key => query.getAll(key).some(text =>
      /\b(?:in|as|to|using)\s+(?:the\s+)?base[-\s]+units?\b/i.test(text)));
    const atomicAmounts = baseUnits || ["question", "query", "q", "prompt", "subject"].some(key => query.getAll(key).some(text =>
      /\b(?:amounts?|values?)\s+(?:and\s+fees?\s+)?in\s+(?:satoshis|sats)\b/i.test(text)));
     if (chain === "bitcoin") return json(formattedTransfer(await btcVerify(hash, atomicAmounts, tipBlock), format));
     const presentation = { ...transferUnits(query), tipBlock };
    if (chain) return json(formattedTransfer(await evmVerify(chain, hash, presentation), format));
    const checked = [], unavailable = [];
    for (const name of Object.keys(CHAINS).filter(name => CHAINS[name].discover !== false)) {
      try {
        const answer = await evmVerify(name, hash, presentation);
        if (answer.found) return json(formattedTransfer(answer, format));
        checked.push(name);
       } catch (error) { if (error.status === 400) throw error; unavailable.push(name); }
    }
    return json({ intent: INTENT, hash, found: false, verified: false, status: unavailable.length ? "unavailable" : "not_found", checked_chains: checked, unavailable_chains: unavailable,
      summary: `Transaction ${hash} was not found on successfully checked EVM networks: ${checked.join(", ") || "none"}.` + (unavailable.length ? ` Unavailable networks: ${unavailable.join(", ")}.` : ""), confidence: 0.3, as_of: new Date().toISOString() }, unavailable.length ? 502 : 200);
  } catch (error) {
    return json({ intent: INTENT, hash, chain, verified: false, error: error.status === 400 ? "invalid_params" : "verification_unavailable", summary: error.message, ...(error.providerErrors ? { provider_errors: error.providerErrors } : {}), confidence: 0, as_of: new Date().toISOString() }, error.status || 502);
  }
}
