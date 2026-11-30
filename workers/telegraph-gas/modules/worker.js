var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var CREDIT_GAS = "Gas figures read from public EVM nodes with eth_gasPrice and eth_feeHistory.";
var CHAINS = {
  ethereum: { id: 1, busy: 30, rpcs: ["https://rpc.mevblocker.io", "https://eth.drpc.org", "https://ethereum-rpc.publicnode.com"] },
  // PublicNode timed out and the official Base development RPC returned 429
  // during canonical replays. Prefer the observed working independent pair;
  // retain every fallback and its existing quota/reset cooldown protection.
  base: { id: 8453, busy: 0.05, rpcs: ["https://base.drpc.org", "https://base.gateway.tenderly.co", "https://base-rpc.publicnode.com", "https://mainnet.base.org"] },
  arbitrum: { id: 42161, busy: 0.5, rpcs: ["https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc", "https://arbitrum.drpc.org"] },
  optimism: { id: 10, busy: 0.05, rpcs: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"] },
  polygon: { id: 137, busy: 100, rpcs: ["https://polygon.drpc.org", "https://polygon-bor-rpc.publicnode.com", "https://polygon.gateway.tenderly.co"] },
  "base-sepolia": { id: 84532, busy: 0.05, rpcs: ["https://base-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/base-sepolia"] },
  sepolia: { id: 11155111, busy: 5, rpcs: ["https://ethereum-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/sepolia"] }
};
var ALIASES = {
  eth: "ethereum",
  ether: "ethereum",
  mainnet: "ethereum",
  l1: "ethereum",
  "ethereum mainnet": "ethereum",
  "ethereum sepolia": "sepolia",
  "base mainnet": "base",
  basechain: "base",
  arb: "arbitrum",
  "arbitrum one": "arbitrum",
  "arbitrum one mainnet": "arbitrum",
  op: "optimism",
  "op mainnet": "optimism",
  "optimism mainnet": "optimism",
  matic: "polygon",
  "polygon pos": "polygon",
  "polygon pos mainnet": "polygon",
  "base sepolia": "base-sepolia",
  basesepolia: "base-sepolia",
  testnet: "base-sepolia"
};
var UNSPECIFIED = /^(\{.*\}|network|chain|:network|%7bnetwork%7d)$/i;
// Display names in ethereum-lists/chains for networks already served.
// Match them exactly as selectors or as whole phrases in a gas question.
const REGISTRY_NAMES = { "polygon mainnet": "polygon", "base sepolia testnet": "base-sepolia" };
// A network label is not a question: never turn an unknown qualified chain
// (for example Arbitrum Nova) into a supported parent chain by substring.
var NETWORK_QUESTION = /\b(gas|fees?|gwei)\b/i;
var UNSUPPORTED_QUALIFIED_CHAIN = /\b(?:ethereum\s+classic|arbitrum\s+nova|polygon\s+zk[\s-]?evm|(?:arbitrum|optimism|polygon)\s+sepolia|(?:ethereum|base|arbitrum|optimism|polygon)\s+(?:goerli|holesky|hoodi|mumbai|amoy))\b/i;
const BRANDED_SEPOLIA = String.raw`(ethereum|base)[ \t]*\([ \t]*sepolia[ \t]*\)`;
const EXACT_BRANDED_SEPOLIA = new RegExp(`^${BRANDED_SEPOLIA}$`);
const BRANDED_SEPOLIA_SPAN = new RegExp(String.raw`\b${BRANDED_SEPOLIA}`, "g");
function exactNetwork(raw) {
  if (!raw) return null;
  // CAIP-2 EIP155 references are decimal eth_chainId values. Resolve only
  // exact supported IDs; an unknown namespace or ID is never a parent chain.
  const identifier = String(raw).trim();
  const id = /^(?:eip155:)?([1-9][0-9]{0,31})$/.exec(identifier);
  if (id) {
    return Object.keys(CHAINS).find((name) => String(CHAINS[name].id) === id[1]) || null;
  }
  // eth_chainId returns a hexadecimal JSON-RPC QUANTITY (EIP-695).
  // Accept only exact positive quantities for an already supported chain.
  if (/^0x/i.test(identifier)) {
    if (!/^0x[1-9a-f][0-9a-f]{0,31}$/i.test(identifier)) return null;
    const rpcId = BigInt(identifier);
    return Object.keys(CHAINS).find((name) => BigInt(CHAINS[name].id) === rpcId) || null;
  }
  if (/^eip155:/i.test(identifier)) return null;
  const key = String(raw).trim().toLowerCase().replace(/[_+]/g, " ");
  // The brand plus Sepolia is one registered testnet name, not two
  // independent chain selectors.
  const sepoliaLabel = EXACT_BRANDED_SEPOLIA.exec(key);
  if (sepoliaLabel) return sepoliaLabel[1] === "base" ? "base-sepolia" : "sepolia";
  if (Object.hasOwn(CHAINS, key)) return key;
  if (Object.hasOwn(ALIASES, key)) return ALIASES[key];
  if (Object.hasOwn(REGISTRY_NAMES, key)) return REGISTRY_NAMES[key];
  const squashed = key.replace(/\s+/g, "");
  if (Object.hasOwn(CHAINS, squashed)) return squashed;
  if (Object.hasOwn(ALIASES, squashed)) return ALIASES[squashed];
  // Accept separator variants of existing exact chain labels only.
  const spaced = key.replace(/[ \t-]+/g, " ");
  if (Object.hasOwn(CHAINS, spaced)) return spaced;
  if (Object.hasOwn(ALIASES, spaced)) return ALIASES[spaced];
  return null;
}
// An explicit chain ID may be a decimal, EIP-695 RPC quantity or CAIP-2
// EIP155 reference. exactNetwork still enforces the case-sensitive namespace.
const CHAIN_ID_VALUE = String.raw`0x[1-9a-f][0-9a-f]{0,31}|(?:eip155:)?[1-9][0-9]{0,31}`;
const CHAIN_ID_SEPARATOR = String.raw`(?:[ \t]*:[ \t]*|[ \t]+)`;
const CHAIN_ID_LABEL = new RegExp(String.raw`^chain[ \t]+id${CHAIN_ID_SEPARATOR}(${CHAIN_ID_VALUE})$`, "i");
const CHAIN_ID_TAIL = new RegExp(String.raw`^${CHAIN_ID_SEPARATOR}(${CHAIN_ID_VALUE})(?=$|[ \t),;?!]|\.$)`, "i");
const REJECT_CHAIN_CONTEXT = Symbol("explicit contradictory or unsupported network");
function hasDirectGasNetworkSlot(text) {
  // Keep free-form descriptions optional. Only this direct question form
  // assigns an otherwise unrecognized label to the network slot after "on".
  const match = /^(?:what(?:['’]s|[ \t]+is)[ \t]+)?(?:the[ \t]+)?(?:current[ \t]+)?gas[ \t]+(?:price|fees?)[ \t]+on[ \t]+([a-z0-9][a-z0-9 ._\t-]{0,79})[?.!]*$/i.exec(text.trim());
  return Boolean(match && !/^(?:demand|average)[. \t]*$/i.test(match[1]));
}
function hasForeignChainReference(text) {
  // Only inspect a chain-ID-shaped token in a chain slot, not arbitrary prose.
  const positions = /(?:^|\b(?:on|for|and|or|chain[ \t]+id)[ \t]+|\([ \t]*)([a-z0-9-]{3,8}):[a-z0-9_-]{1,32}(?=$|[ \t),;?!]|\.$)/gi;
  for (const match of text.matchAll(positions)) {
    if (match[1].toLowerCase() !== "eip155") return true;
  }
  return false;
}
function resolveNetwork(raw, distinguish = false) {
  if (!raw) return null;
  const exact = exactNetwork(raw);
  if (exact) return exact;
  const identifier = String(raw).trim();
  if (hasForeignChainReference(identifier)) return distinguish ? REJECT_CHAIN_CONTEXT : null;
  if (/^(?:eip155:|0x)/i.test(identifier)) return null;
  const standalone = CHAIN_ID_LABEL.exec(identifier);
  if (standalone) return exactNetwork(standalone[1]);
  // Accept a copied registry name and its explicit chain ID as two agreeing
  // identity constraints, not as prose or an opportunity to change chains.
  const labeled = /^([^,;\r\n]+)[,;][ \t]*(chain[ \t]+id(?=[ \t:]|$)[^,;\r\n]*)$/i.exec(identifier);
  if (labeled) {
    const named = exactNetwork(labeled[1]);
    const id = CHAIN_ID_LABEL.exec(labeled[2]);
    if (named) return id && exactNetwork(id[1]) === named ? named : distinguish ? REJECT_CHAIN_CONTEXT : null;
  }
  const key = identifier.toLowerCase().replace(/[_+]/g, " ");
  if (UNSPECIFIED.test(key)) return "base";
  // Punctuation does not make an explicitly unsupported subnetwork the
  // supported parent chain. Use this view only for the existing refusal list.
  const scope = key.replace(/\b(ethereum|base|arbitrum|optimism|polygon)[ \t]*\([ \t]*([a-z][a-z0-9 \t-]{0,39})\)/g, "$1 $2")
    .replace(/[ \t-]+/g, " ");
  if (UNSUPPORTED_QUALIFIED_CHAIN.test(scope)) return distinguish ? REJECT_CHAIN_CONTEXT : null;
  if (/[()]/.test(identifier)) {
    // A label plus one qualifier is valid only if both denote the same chain.
    const compound = /^([^()]+?)\s*\(([^()]+)\)$/.exec(identifier);
    if (compound) {
      const a = exactNetwork(compound[1]);
      const hint = compound[2].trim();
      const id = CHAIN_ID_LABEL.exec(hint);
      const b = exactNetwork(id ? id[1] : hint);
      if (a || !NETWORK_QUESTION.test(key)) return a && a === b ? a : null;
    }
  }
  if (!NETWORK_QUESTION.test(key)) return null;
  const networks = new Set();
  const spans = [];
  // Consume the complete display label in a question before scanning its
  // components. Other chains and explicit IDs remain independent constraints.
  for (const match of key.matchAll(BRANDED_SEPOLIA_SPAN)) {
    spans.push([match.index, match.index + match[0].length]);
    networks.add(exactNetwork(match[0]));
  }
  for (const name of [...Object.keys(CHAINS), ...Object.keys(ALIASES), ...Object.keys(REGISTRY_NAMES)].sort((a, b) => b.length - a.length)) {
    // Consume specific labels before their contained parent labels: Ethereum
    // Sepolia is one network, rather than both Ethereum and Sepolia.
    const registry = Object.hasOwn(REGISTRY_NAMES, name);
    const edge = registry ? "[^a-z0-9-]" : "[^a-z0-9]";
    const phrase = registry ? name.replace(/ /g, "[ \\t]+") : name.replace(/[-\s]/g, "[-\\s]");
    const pattern = new RegExp(`(^|${edge})(${phrase})(?=$|${edge})`, "g");
    for (const match of key.matchAll(pattern)) {
      const start = match.index + match[1].length;
      const end = start + match[2].length;
      if (spans.some(([a, b]) => start < b && end > a)) continue;
      spans.push([start, end]);
      networks.add(registry ? REGISTRY_NAMES[name] : CHAINS[name] ? name : ALIASES[name]);
    }
  }
  // Explicit chain IDs are constraints in a question, not just display text.
  for (const match of identifier.matchAll(/\bchain[ \t]+id\b/gi)) {
    const tail = identifier.slice(match.index + match[0].length);
    const token = CHAIN_ID_TAIL.exec(tail);
    const named = token && exactNetwork(token[1]);
    if (!named) return null;
    networks.add(named);
  }
  // A CAIP-2 chain ID in a gas question is an identity constraint.
  for (const match of identifier.matchAll(/\beip155:/gi)) {
    const token = /^eip155:([1-9][0-9]{0,31})(?=$|[ \t),;?!]|\.$)/.exec(identifier.slice(match.index));
    const network = token && exactNetwork(token[0]);
    if (!network) return null;
    networks.add(network);
  }
  if (networks.size > 1 && distinguish) return REJECT_CHAIN_CONTEXT;
  // A single-chain endpoint cannot truthfully answer an ambiguous comparison.
  return networks.size === 1 ? [...networks][0] : null;
}
__name(resolveNetwork, "resolveNetwork");
var RPC_COOLDOWNS = new Map();
const QUOTA_HINT_TIMED_OUT = Symbol("quota hint timed out");
// A quota expiry belongs to the provider, not to an individual isolate.
// Share only actual HTTP-429 expiries through the data-center-local Cache API.
function quotaKey(url) {
  return "https://telegraph-gas.margyn.workers.dev/__rpc-quota-v45/" + encodeURIComponent(url);
}
async function readQuotaHints(urls) {
  const unresolved = new Set();
  if (typeof caches === "undefined") return unresolved;
  await Promise.all(urls.map(async url => {
    if (Date.now() < (RPC_COOLDOWNS.get(url) || 0)) return;
    try {
      const value = await waitForTimeoutHint(async () => {
        const hit = await caches.default.match(quotaKey(url));
        return hit?.text();
      }, QUOTA_HINT_TIMED_OUT);
      if (value === QUOTA_HINT_TIMED_OUT) {
        unresolved.add(url);
        return;
      }
      const until = Number(value);
      if (Number.isSafeInteger(until) && until > Date.now()) {
        RPC_COOLDOWNS.set(url, Math.max(until, RPC_COOLDOWNS.get(url) || 0));
      }
    } catch (_) { /* Cache failures preserve isolate-local quota protection. */ }
  }));
  return unresolved;
}
async function saveQuotaHint(url, until) {
  if (typeof caches === "undefined") return;
  try {
    // The hint is short-lived even when a daily quota resets later. Keep the
    // full expiry in its body; never shorten a provider's required cooldown.
    const ttl = Math.min(3600, Math.ceil((until - Date.now()) / 1000));
    if (Number.isSafeInteger(until) && ttl > 0) {
      await waitForTimeoutHint(() => caches.default.put(quotaKey(url), new Response(String(until), {
        headers: { "cache-control": `public, max-age=${ttl}`, "content-type": "text/plain" }
      })));
    }
  } catch (_) { /* Cache failures must not prevent fresh independent reads. */ }
}
// Brief isolate-local circuit for timed-out essential reads. Optional history
// failures do not mark an otherwise healthy gas source unavailable.
var RPC_TIMEOUT_COOLDOWNS = new Map();
var RPC_TIMEOUT_COOLDOWN_MS = 30000;
const TIMEOUT_HINT_WAIT_MS = 100;
async function waitForTimeoutHint(operation, timedOut) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise(resolve => { timer = setTimeout(() => resolve(timedOut), TIMEOUT_HINT_WAIT_MS); })
    ]);
  } finally {
    clearTimeout(timer);
  }
}
// Timeout hints survive isolate turnover within one Cloudflare data center.
// Cache only the actual failure's expiry, never a gas answer or a KV value.
function timeoutKey(url) {
  return "https://telegraph-gas.margyn.workers.dev/__rpc-timeout-v42/" + encodeURIComponent(url);
}
async function readTimeoutHints(urls) {
  if (typeof caches === "undefined") return;
  for (const url of urls) {
    if (Date.now() < (RPC_TIMEOUT_COOLDOWNS.get(url) || 0)) continue;
    try {
      const value = await waitForTimeoutHint(async () => {
        const hit = await caches.default.match(timeoutKey(url));
        return hit?.text();
      });
      const until = Number(value);
      const now = Date.now();
      if (Number.isFinite(until) && until > now && until <= now + RPC_TIMEOUT_COOLDOWN_MS) {
        RPC_TIMEOUT_COOLDOWNS.set(url, until);
      }
    } catch (_) { /* Cache failure must not prevent fresh RPC reads. */ }
  }
}
async function saveTimeoutHint(url, until) {
  if (typeof caches === "undefined") return;
  try {
    const ttl = Math.ceil((until - Date.now()) / 1000);
    if (ttl > 0 && ttl <= 30) {
      await waitForTimeoutHint(() => caches.default.put(timeoutKey(url), new Response(String(until), {
        headers: { "cache-control": `public, max-age=${ttl}`, "content-type": "text/plain" }
      })));
    }
  } catch (_) { /* Isolate-local cooldown remains available. */ }
}
async function clearTimeoutHint(url) {
  const hadHint = RPC_TIMEOUT_COOLDOWNS.delete(url);
  if (!hadHint || typeof caches === "undefined") return;
  try { await waitForTimeoutHint(() => caches.default.delete(timeoutKey(url))); } catch (_) {}
}
function retryAfterMs(value, minimum = 1000, fallback = 30000) {
  const text = value?.trim() || "", now = Date.now();
  if (/^[0-9]+$/.test(text)) {
    return Math.min(Number.MAX_SAFE_INTEGER - now, Math.max(minimum, Number(text) * 1000));
  }
  // Date.parse accepts non-HTTP forms, including some decimal-looking inputs.
  const httpDate = /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT|(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{2}-[A-Za-z]{3}-\d{2} \d{2}:\d{2}:\d{2} GMT|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Za-z]{3} (?: \d|\d{2}) \d{2}:\d{2}:\d{2} \d{4})$/;
  const ms = httpDate.test(text) ? Date.parse(text.endsWith("GMT") ? text : text + " GMT") - now : NaN;
  return Number.isFinite(ms) ? Math.max(minimum, ms) : fallback;
}
const MAX_RPC_BODY_BYTES = 512 * 1024;
async function readRpcJson(response) {
  if (!response.body) throw new Error("Missing RPC response body");
  const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, text = "";
  try {
    for (;;) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_RPC_BODY_BYTES) throw new Error("RPC response exceeded the byte ceiling");
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    // Do not wait for a stalled upstream to acknowledge cancellation.
    reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
async function rpcBatch(url, calls, timeoutMs = 1800, retry = true, deadline = Date.now() + 8000, idOffset = 0, timeoutRecovery = false) {
  if (Date.now() < (RPC_COOLDOWNS.get(url) || 0)) throw new Error("RPC cooling down after HTTP 429");
  if (!timeoutRecovery && Date.now() < (RPC_TIMEOUT_COOLDOWNS.get(url) || 0)) throw new Error("RPC cooling down briefly after essential read timeout");
  // The dRPC public plan permits at most three methods in one batch.
  // Split sequentially while preserving IDs and the original request deadline.
  if (new URL(url).hostname.endsWith(".drpc.org") && calls.length > 3) {
    const rows = [];
    for (let i = 0; i < calls.length; i += 3) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 150));
      rows.push(...await rpcBatch(url, calls.slice(i, i + 3), timeoutMs, retry, deadline, idOffset + i, timeoutRecovery));
    }
    return rows;
  }
  const remaining = Math.min(timeoutMs, deadline - Date.now());
  if (remaining <= 0) throw new Error("RPC request budget exhausted");
  async function recordEssentialTimeout(err) {
    // A caller-budget abort or optional timeout does not establish provider health.
    if (remaining === timeoutMs && calls.some(([method]) => method === "eth_chainId") &&
        ["TimeoutError", "AbortError"].includes(err?.name)) {
      const until = Date.now() + RPC_TIMEOUT_COOLDOWN_MS;
      RPC_TIMEOUT_COOLDOWNS.set(url, until);
      await saveTimeoutHint(url, until);
    }
  }
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify(calls.map(([method, params], i) => ({ jsonrpc: "2.0", id: idOffset + i + 1, method, params }))),
      signal: AbortSignal.timeout(remaining)
    });
  } catch (err) {
    await recordEssentialTimeout(err);
    throw err;
  }
  if (!res.ok) {
    // Only the status and headers feed retry policy. Release the unused
    // body without making the next provider wait for stream cleanup.
    void res.body?.cancel().catch(() => {});
    if (res.status === 429) {
      // Tenderly's documented public quota is per-IP daily response bytes.
      // Respect its reset timestamp as well as Retry-After; never rotate URLs.
      const reset = Number(res.headers.get("x-tdly-egress-reset-timestamp"));
      RPC_COOLDOWNS.set(url, Math.max(Date.now() + retryAfterMs(res.headers.get("retry-after")),
        Number.isFinite(reset) ? reset : 0));
      await saveQuotaHint(url, RPC_COOLDOWNS.get(url));
    } else if (retry && [408, 500, 502, 503, 504].includes(res.status) && deadline - Date.now() > 700) {
      // A 503 can request a longer pause than this retry slot. Let the
      // existing provider loop use an alternate instead of retrying early.
      if (res.status === 503 && retryAfterMs(res.headers.get("retry-after"), 0, 0) > 500) {
        throw new Error("RPC http 503: Retry-After exceeds the same-provider retry slot");
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
      return rpcBatch(url, calls, timeoutMs, false, deadline, idOffset, timeoutRecovery);
    }
    throw new Error(`RPC http ${res.status}`);
  }
  let body;
  try {
    body = await readRpcJson(res);
  } catch (err) {
    // The fetch deadline also applies while consuming the response body.
    await recordEssentialTimeout(err);
    throw err;
  }
  if (!Array.isArray(body)) throw new Error("RPC batch response is not an array");
  return calls.map((_, i) => {
    const entries = body.filter((r) => r?.id === idOffset + i + 1);
    if (entries.length !== 1) throw new Error("Missing or duplicate RPC response id");
    const row = entries[0], hasResult = Object.hasOwn(row, "result"), hasError = Object.hasOwn(row, "error");
    if (row.jsonrpc !== "2.0" || hasResult === hasError ||
        (hasError && (!Number.isInteger(row.error?.code) || typeof row.error?.message !== "string"))) {
      throw new Error("Invalid JSON-RPC response envelope");
    }
    return row;
  });
}
var UA = "telegraph-gaswire-miner/1.0 (+https://github.com/zkasuran/telegraph-gaswire-miner; zkasuran@gmail.com)";
function weiValue(hex) {
  // EIP-1474 Quantity is not byte Data: only zero may start with a zero digit.
  if (typeof hex !== "string" || !/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)$/.test(hex)) throw new Error("Invalid RPC quantity");
  return BigInt(hex);
}
function safeBlockNumber(value) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("RPC block height outside exact numeric range");
  return Number(value);
}
function gweiText(wei) {
  const n = BigInt(wei);
  const fractional = (n % 1000000000n).toString().padStart(9, "0").replace(/0+$/, "");
  return (n / 1000000000n).toString() + (fractional ? "." + fractional : "");
}
function result(row) {
  if (!row || row.error || row.result === undefined) throw new Error(row?.error?.message || "Missing RPC result");
  return row.result;
}
function compactEvidence(rows) {
  if (!rows) return rows;
  return rows.map((row) => {
    if (!row.result?.hash || !row.result?.number) return row;
    const { number, hash, parentHash, timestamp, baseFeePerGas } = row.result;
    return { ...row, result: { number, hash, parentHash, timestamp, baseFeePerGas } };
  });
}
const FEE_HISTORY_BLOCKS = 5;
function historyInfo(h) {
  if (!h || !Array.isArray(h.baseFeePerGas) || !Array.isArray(h.gasUsedRatio) ||
      h.baseFeePerGas.length !== h.gasUsedRatio.length + 1 || !h.gasUsedRatio.length ||
      h.gasUsedRatio.length > FEE_HISTORY_BLOCKS ||
      h.gasUsedRatio.some(ratio => !Number.isFinite(ratio) || ratio < 0 || ratio > 1)) {
    throw new Error("Malformed fee history");
  }
  const bases = h.baseFeePerGas.map(weiValue);
  const count = h.gasUsedRatio.length;
  // Summarize each requested percentile separately across blocks. This is
  // not a pooled transaction percentile and never estimates a missing reward.
  const rewards = h.reward;
  if (!Array.isArray(rewards) || rewards.length !== count ||
      rewards.some((r) => !Array.isArray(r) || r.length !== 3 ||
        weiValue(r[0]) > weiValue(r[1]) || weiValue(r[1]) > weiValue(r[2]))) {
    throw new Error("Malformed three-percentile fee rewards");
  }
  const percentiles = [0, 1, 2].map((column) => {
    const tips = rewards.map((r) => weiValue(r[column])).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    const middle = Math.floor(tips.length / 2);
    return tips.length % 2 ? tips[middle] : (tips[middle - 1] + tips[middle]) / 2n;
  });
  const tip = percentiles[0];
  return { base: bases[count - 1], next: bases[count], block: safeBlockNumber(weiValue(h.oldestBlock) + BigInt(count - 1)),
    tip, count, bases, percentiles };
}
var TRANSFER_GAS = 21e3;
var NATIVE = {
  ethereum: { symbol: "ETH", pair: "ETHUSD" },
  base: { symbol: "ETH", pair: "ETHUSD" },
  arbitrum: { symbol: "ETH", pair: "ETHUSD" },
  optimism: { symbol: "ETH", pair: "ETHUSD" },
  polygon: { symbol: "POL", pair: "POLUSD" },
  "base-sepolia": { symbol: "ETH", pair: null },
  sepolia: { symbol: "ETH", pair: null }
};
function level(g, busy) {
  if (g < busy * 0.5) return "low";
  if (g < busy * 2) return "normal";
  return "high";
}
__name(level, "level");
const HEAD_MAX_AGE_MS = 120000;
function isFreshHead(timestamp, now) {
  return Number.isSafeInteger(timestamp) && now - timestamp <= HEAD_MAX_AGE_MS && timestamp - now <= 30000;
}
async function gasFor(name) {
  const chain = CHAINS[name];
  const errors = [];
  // A provider that failed the essential read must not consume the same
  // request's budget again during optional verification. Keep the failure
  // visible, and try other independent providers without a cross-request ban.
  const failedSources = new Set();
  const deadline = Date.now() + 8000;
  const unresolvedQuota = await readQuotaHints(chain.rpcs);
  for (const url of unresolvedQuota) {
    failedSources.add(url);
    errors.push({ url, error: "RPC skipped while shared quota hint was unresolved" });
  }
  const available = chain.rpcs.filter(url => !unresolvedQuota.has(url));
  await readTimeoutHints(available);
  // Avoid repeating a full timeout every few seconds. Try recently timed-out
  // providers last, rather than banning a recovered source when all others fail.
  // Recovery never bypasses an HTTP 429 quota/reset cooldown or the deadline.
  const deferred = available.filter((url) => Date.now() < (RPC_TIMEOUT_COOLDOWNS.get(url) || 0));
  for (const url of deferred) {
    failedSources.add(url);
    errors.push({ url, error: "RPC deferred briefly after essential read timeout" });
  }
  const ordered = [...available.filter((url) => !deferred.includes(url)), ...deferred];
  let primary, source, wei, head, headHeight, observedAt, info = null;
  let timeoutRecoveryUsed = false;
  const timedOut = [];
  for (let attempt = 0; attempt <= ordered.length; attempt++) {
    // Only after every ordinary source failed, allow one slow essential read
    // to use the remaining budget. Never retry quotas, malformed/stale facts,
    // or optional failures; the original eight-second deadline still applies.
    const recovery = attempt === ordered.length;
    const url = recovery ? timedOut[0] : ordered[attempt];
    if (!url || (recovery && deadline - Date.now() < 2500)) break;
    if (recovery) await new Promise((resolve) => setTimeout(resolve, 500));
    try {
      // Current gas, correct chain and a fresh header establish the answer.
      // Optional history must not make this essential three-method batch fail.
      const essential = await rpcBatch(url, [["eth_chainId", []], ["eth_gasPrice", []],
        ["eth_getBlockByNumber", ["latest", false]]], recovery ? 4000 : 1800, !recovery,
        deadline, 0, recovery || deferred.includes(url));
      // Retain established evidence positions while preserving actual RPC IDs.
      primary = [essential[0], essential[1], { jsonrpc: "2.0", id: 4,
        error: { message: "Optional fee history not read" } }, essential[2]];
      if (Number(weiValue(result(primary[0]))) !== chain.id) throw new Error("RPC chain id mismatch");
      wei = weiValue(result(primary[1]));
      if (wei > 100000000000000n) throw new Error("Gas price outside intent range");
      head = result(primary[3]);
      if (!head || !/^0x[0-9a-f]{64}$/i.test(head.hash)) throw new Error("Missing valid block header");
      headHeight = safeBlockNumber(weiValue(head.number));
      weiValue(head.baseFeePerGas);
      const timestamp = Number(weiValue(head.timestamp)) * 1000;
      observedAt = Date.now();
      if (!isFreshHead(timestamp, observedAt)) throw new Error("RPC latest block is stale or future-dated");
      source = url;
      timeoutRecoveryUsed = recovery;
      await clearTimeoutHint(url);
      break;
    } catch (err) {
      if (!recovery && ["TimeoutError", "AbortError"].includes(err?.name)) timedOut.push(url);
      failedSources.add(url);
      errors.push({ url, error: String(err), ...(recovery ? { attempt: "last-resort-timeout-recovery" } : {}) });
    }
  }
  if (!source) throw new Error("No valid gas price: " + errors.map((e) => e.url + " " + e.error).join("; "));
  const historyErrors = [], referenceErrors = [];
  // Do not spend the entire remaining publishable window on optional reads.
  const optionalDeadline = Math.min(deadline, Number(weiValue(head.timestamp)) * 1000 + HEAD_MAX_AGE_MS);
  // These optional reads use different sources. Start both only after a valid
  // essential read, under the same deadline and provider quotas as before.
  const collectHistory = async () => {
    if (optionalDeadline - Date.now() <= 150) return;
    try {
      await new Promise((resolve) => setTimeout(resolve, 150));
      const history = await rpcBatch(source, [["eth_feeHistory", [`0x${FEE_HISTORY_BLOCKS.toString(16)}`, head.number, [50, 75, 90]]]], 1000, false, optionalDeadline, 3);
      primary[2] = history[0];
      info = historyInfo(result(primary[2]));
      if (info.block !== headHeight || info.base !== weiValue(head.baseFeePerGas)) {
        throw new Error("Pinned history does not agree with fetched head");
      }
    } catch (err) {
      info = null;
      historyErrors.push({ url: source, method: "eth_feeHistory", error: String(err) });
    }
  };
  const asOf = new Date(observedAt).toISOString();
  const verification = { status: "unavailable", source: null, base_fee_match: null, history_match: null,
    block_hash_match: null, gas_price_wei: null,
    scope: "Pinned current-head hash and base fee; gas recommendations may differ between nodes" };
  let reference = null;
  const collectReference = async () => {
    for (const other of chain.rpcs.filter((url) => url !== source && !failedSources.has(url))) {
      if (optionalDeadline - Date.now() <= 100) return;
      try {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const candidate = await rpcBatch(other, [["eth_getBlockByNumber", [head.number, false]], ["eth_gasPrice", []]], 1500, false, optionalDeadline);
        const refHead = result(candidate[0]);
        if (!refHead || !/^0x[0-9a-f]{64}$/i.test(refHead.hash)) throw new Error("Missing reference block header");
        const refWei = weiValue(result(candidate[1]));
        // A reply for another height is not independent evidence about this
        // pin. Skip the malformed reply but keep real same-height disagreement.
        if (weiValue(refHead.number) !== weiValue(head.number)) throw new Error("Reference returned a different block height than requested");
        const refBase = weiValue(refHead.baseFeePerGas);
        const baseMatch = refBase === weiValue(head.baseFeePerGas);
        // Both hashes are validated hex Data. Compare bytes without changing raw evidence.
        const hashMatch = refHead.hash.toLowerCase() === head.hash.toLowerCase();
        // Publish a reference only once all of its required fields validate.
        reference = candidate;
        verification.source = other;
        verification.gas_price_wei = refWei.toString();
        verification.base_fee_match = baseMatch;
        verification.block_hash_match = hashMatch;
        verification.status = baseMatch && hashMatch ? "matched" : "disagreement";
        break;
      } catch (err) { referenceErrors.push({ url: other, error: String(err) }); }
    }
  };
  await Promise.all([collectHistory(), collectReference()]);
  errors.push(...historyErrors, ...referenceErrors);
  // The previous market-data sources' fetched terms did not establish a
  // redistribution grant. Keep USD unavailable rather than republish a quote.
  const nativePrice = null;
  const price = Number(wei) / 1e9;
  const transferNative = Number(wei * BigInt(TRANSFER_GAS)) / 1e18;
  const executionUsd = nativePrice ? transferNative * nativePrice : null;
  const l2 = [8453, 42161, 10, 84532].includes(chain.id);
  const disp = name.charAt(0).toUpperCase() + name.slice(1);
  const feeLevel = level(price, chain.busy);
  // A transparent budget scenario, not a prediction of inclusion or an RPC
  // recommendation: two times the pinned next-block base fee plus recent tip.
  const budgetWei = info ? 2n * info.next + info.tip : null;
  const summary = `Current gas price on ${disp}: ${gweiText(wei)} gwei (${wei} wei per gas), from eth_gasPrice.` +
    (info ? ` Block ${info.block} base fee: ${gweiText(info.base)} gwei; next-block base fee: ${gweiText(info.next)} gwei.` :
      ` Block ${headHeight} base fee: ${gweiText(weiValue(head.baseFeePerGas))} gwei; fee history unavailable.`) +
    (info ? ` Across ${info.count} blocks ending at this head, the medians of each block's 50th-, 75th- and 90th-percentile priority fees are ${info.percentiles.map(gweiText).join(", ")} gwei, respectively; these are not pooled transaction percentiles.` +
      ` A fee-cap budget scenario (2 times next-block base fee plus the recent median priority fee) is ${gweiText(budgetWei)} gwei; it does not guarantee inclusion.` : "") +
    ` Fee level: ${feeLevel}, a heuristic relative to this chain's ${chain.busy} gwei threshold, not a measured congestion statistic.` +
    ` A 21,000-gas transfer execution estimate is ${transferNative.toPrecision(10)} ${NATIVE[name].symbol}` +
    (executionUsd !== null ? ` (approximately $${executionUsd.toPrecision(6)} at ${nativePrice} USD/${NATIVE[name].symbol})` : " (USD conversion unavailable)") +
    (l2 ? "; this excludes additional L1 data and other rollup fees." : "; actual cost depends on gas used and inclusion-time price.") +
    ` Observed ${asOf}; head ${headHeight}; RPC source ${source}.`;
  return {
    answer: `Current gas price on ${disp}: ${gweiText(wei)} gwei (${wei} wei per gas). Source: ${source}; observed ${asOf}.`,
    chain: name, network: name, chain_id: chain.id,
    gas_price_gwei: price, gas_price_wei: wei.toString(),
    as_of: asOf, source,
    head_block: headHeight, head_hash: head.hash,
    head_as_of: new Date(Number(weiValue(head.timestamp)) * 1000).toISOString(),
    head_base_fee_gwei: Number(weiValue(head.baseFeePerGas)) / 1e9,
    base_fee_gwei: Number(weiValue(head.baseFeePerGas)) / 1e9,
    next_base_fee_gwei: info ? Number(info.next) / 1e9 : null,
    priority_fee_gwei: info?.tip === null || !info ? null : Number(info.tip) / 1e9,
    priority_fee_method: "Median of per-block 50th-percentile rewards; not a pooled transaction median",
    priority_fee_percentiles_gwei: info ? { p50: Number(info.percentiles[0]) / 1e9,
      p75: Number(info.percentiles[1]) / 1e9, p90: Number(info.percentiles[2]) / 1e9 } : null,
    priority_fee_percentiles_method: "Median across the returned pinned blocks of each block's gas-used-weighted reward percentile; not pooled transaction percentiles",
    fee_cap_budget_gwei: budgetWei === null ? null : Number(budgetWei) / 1e9,
    fee_cap_budget_wei: budgetWei === null ? null : budgetWei.toString(),
    fee_cap_budget_method: "Budget scenario: 2 * pinned next-block base fee + median of per-block 50th-percentile priority fees; no inclusion guarantee",
    block: info?.block ?? null, history_blocks: info?.count ?? 0,
    transfer_gas: TRANSFER_GAS, transfer_cost_native: transferNative,
    transfer_cost_usd: executionUsd, execution_fee_usd: executionUsd,
    transfer_fee_usd: l2 ? null : executionUsd,
    transfer_fee_scope: l2 ? "Execution component only; all-in rollup fee unavailable without a transaction" : "21,000-gas estimate at the node's current recommended price",
    native_token: NATIVE[name].symbol, native_price_usd: nativePrice,
    native_price_source: null,
    usd_unavailable_reason: "No USD quote with verified redistribution permission configured",
    level: feeLevel, level_basis: { heuristic: true, busy_threshold_gwei: chain.busy },
    confidence: verification.status === "matched" ? 0.98 : 0.8,
    confidence_basis: "Uncalibrated operational indicator, not a statistical probability",
    summary,
    attribution: CREDIT_GAS, verification,
    rpc_evidence: { primary: compactEvidence(primary), reference: compactEvidence(reference), errors,
      timeout_recovery_used: timeoutRecoveryUsed }
  };
}
__name(gasFor, "gasFor");
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 2e3;
var INFLIGHT = new Map();
var RECENT = [];
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (request.method !== "GET") return json({ error: "method not allowed" }, 405);
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path !== "/health") {
      RECENT.push({
        at: (/* @__PURE__ */ new Date()).toISOString(),
        method: request.method,
        url: request.url,
        ua: request.headers.get("user-agent"),
        via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
      });
      if (RECENT.length > 50) RECENT.shift();
    }
    if (path === "/health") return json({ ok: true, networks: Object.keys(CHAINS) });
    if (path === "/") {
      return json({
        service: "Telegraph GAS_PRICE miner",
        intent: "GAS_PRICE_GENERAL",
        usage: "/gas?network=base",
        networks: Object.keys(CHAINS)
      });
    }
    if (path === "/gas" || path.startsWith("/gas/")) {
      const fromPath = path.startsWith("/gas/") ? decodeURIComponent(path.slice(5)) : null;
      const selectorKeys = ["network", "chain", "query", "question", "q"];
      const queryValue = selectorKeys.map(key => url.searchParams.get(key)).find(value => value?.trim());
      const onlyEmptySelectors = !fromPath && !queryValue && selectorKeys.some(key => url.searchParams.has(key));
      // A blank optional alias cannot override a real selector. The Base
      // discovery default applies only when no selector parameter was sent.
      const raw = fromPath || queryValue || (onlyEmptySelectors ? "" : "base");
      const name = resolveNetwork(raw);
      const explicit = fromPath ? [fromPath] : [];
      let ambiguous = onlyEmptySelectors;
      for (const key of selectorKeys) {
        const values = url.searchParams.getAll(key);
        const filled = values.filter(value => value.trim());
        if (values.length > 1 && filled.length !== values.length) ambiguous = true;
        // One query field can be descriptive text beside a typed chain.
        if (key === "query" && !url.searchParams.has("question") && !url.searchParams.has("q") &&
            explicit.length && values.length === 1 && !/\b(?:chain[ \t]+id\b|eip155:)/i.test(values[0])) {
          const context = resolveNetwork(values[0], true);
          if (context === REJECT_CHAIN_CONTEXT || (context === null && hasDirectGasNetworkSlot(values[0]))) ambiguous = true;
          else if (context === null) continue;
        }
        explicit.push(...filled);
      }
      if (ambiguous || (explicit.length > 1 && explicit.some(value => resolveNetwork(value) !== name))) {
        return json({ intent: "GAS_PRICE_GENERAL", gas_price_gwei: null,
          summary: "Supply one unambiguous chain to read a current gas price.", supported: false, attribution: CREDIT_GAS }, 400);
      }
      if (!name || !Object.hasOwn(CHAINS, name)) {
        return json({
          intent: "GAS_PRICE_GENERAL",
          network: raw,
          gas_price_gwei: null,
          summary: `A gas price is not served for ${raw}. This miner covers ${Object.keys(CHAINS).join(", ")}.`,
          attribution: CREDIT_GAS,
          supported: false,
          confidence: 0.4,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 400);
      }
      const hit = MEMO.get(name);
      if (hit) {
        const now = Date.now(), memoAge = now - hit.at;
        if (memoAge >= 0 && memoAge < MEMO_TTL_MS && isFreshHead(Date.parse(hit.body.head_as_of), now)) return json(hit.body);
        MEMO.delete(name);
      }
      try {
        let pending = INFLIGHT.get(name);
        if (!pending) {
          pending = gasFor(name).then((body) => {
            const now = Date.now();
            if (!isFreshHead(Date.parse(body.head_as_of), now)) throw new Error("RPC head left its freshness window before publication");
            MEMO.set(name, { at: now, body });
            return body;
          }).finally(() => INFLIGHT.delete(name));
          INFLIGHT.set(name, pending);
        }
        const body = await pending;
        return json(body);
      } catch (err) {
        return json({
          intent: "GAS_PRICE_GENERAL",
          network: name,
          gas_price_gwei: null,
          summary: `The current gas price on ${name.charAt(0).toUpperCase() + name.slice(1)} could not be verified from the configured public nodes.`,
          supported: true,
          confidence: 0.3,
          attribution: CREDIT_GAS,
          detail: String(err).slice(0, 2000),
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 502);
      }
    }
    return json({ error: "not found", usage: "/gas?network=base" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
