var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var CREDIT_CHAIN = "Balances and transactions read from public EVM nodes. Holder counts from Blockscout.";
var CHAINS = {
  ethereum: { id: 1, rpcs: ["https://gateway.tenderly.co/public/mainnet", "https://eth-mainnet.public.blastapi.io", "https://rpc.flashbots.net"] },
  base: { id: 8453, rpcs: ["https://gateway.tenderly.co/public/base", "https://base-mainnet.public.blastapi.io"] },
  arbitrum: { id: 42161, rpcs: ["https://gateway.tenderly.co/public/arbitrum", "https://arbitrum-one.public.blastapi.io"] },
  optimism: { id: 10, rpcs: ["https://gateway.tenderly.co/public/optimism"] },
  polygon: { id: 137, rpcs: ["https://gateway.tenderly.co/public/polygon"] },
  "base-sepolia": { id: 84532, rpcs: ["https://gateway.tenderly.co/public/base-sepolia"] },
  sepolia: { id: 11155111, rpcs: ["https://gateway.tenderly.co/public/sepolia"] }
};
var BLOCKSCOUT = {
  ethereum: "https://eth.blockscout.com",
  base: "https://base.blockscout.com",
  arbitrum: "https://arbitrum.blockscout.com",
  polygon: "https://polygon.blockscout.com"
};
var ALIASES = {
  eth: "ethereum",
  ether: "ethereum",
  mainnet: "ethereum",
  l1: "ethereum",
  "base mainnet": "base",
  basechain: "base",
  arb: "arbitrum",
  "arbitrum one": "arbitrum",
  op: "optimism",
  "op mainnet": "optimism",
  matic: "polygon",
  "polygon pos": "polygon",
  "base sepolia": "base-sepolia",
  basesepolia: "base-sepolia"
};
var MAJORS = {
  ethereum: { usdt: "0xdAC17F958D2ee523a2206206994597C13D831ec7", usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", dai: "0x6B175474E89094C44Da98b954EedeAC495271d0F", weth: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2" },
  base: { usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", weth: "0x4200000000000000000000000000000000000006" },
  arbitrum: { usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", usdt: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1" },
  polygon: { usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", weth: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619" }
};
var UNSPECIFIED = /^(\{.*\}|network|chain|:network|:chain|%7b.*%7d)$/i;
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(network|chain|token|address|wallet|ens|account))$/i;
var ZERO_ADDR = "0x0000000000000000000000000000000000000000";
function resolveChain(raw, forHolders = false) {
  if (!raw) return null;
  const table = forHolders ? BLOCKSCOUT : CHAINS;
  const key = String(raw).trim().toLowerCase().replace(/[_+]/g, " ");
  if (UNSPECIFIED.test(key)) return forHolders ? "ethereum" : "ethereum";
  if (table[key]) return key;
  if (ALIASES[key] && table[ALIASES[key]]) return ALIASES[key];
  const squashed = key.replace(/\s+/g, "");
  if (table[squashed]) return squashed;
  if (ALIASES[squashed] && table[ALIASES[squashed]]) return ALIASES[squashed];
  for (const name of [...Object.keys(table), ...Object.keys(ALIASES)]) {
    if (name.length < 4) continue;
    const canon = table[name] ? name : ALIASES[name];
    if (!canon || !table[canon]) continue;
    const pattern = new RegExp(`(^|[^a-z0-9])${name.replace(/[-\s]/g, "[-\\s]")}($|[^a-z0-9])`);
    if (pattern.test(key)) return canon;
  }
  return null;
}
__name(resolveChain, "resolveChain");
function explicitHolderChain(raw) {
  if (raw.length > 64) return null;
  const key = raw.trim().toLowerCase().replace(/[_+\s]+/g, " ");
  if (Object.hasOwn(BLOCKSCOUT, key)) return key;
  if (Object.hasOwn(ALIASES, key) && Object.hasOwn(BLOCKSCOUT, ALIASES[key])) return ALIASES[key];
  // Only exact selectors can choose a source. In particular, an unsupported
  // network starting with a supported name is not an alias for that network.
  const mainnet = /^([a-z]+) mainnet$/.exec(key)?.[1];
  if (mainnet && Object.hasOwn(BLOCKSCOUT, mainnet)) return mainnet;
  const id = /^(?:eip155:)?([1-9][0-9]{0,7})$/.exec(key)?.[1];
  return id ? Object.keys(BLOCKSCOUT).find(chain => String(CHAINS[chain].id) === id) || null : null;
}
var TOKEN_ALIASES = {
  base: {
    "0x4200000000000000000000000000000000000042": { address: "0x4200000000000000000000000000000000000006", symbol: "WETH" }
  }
};
function aliasToken(chain, address) {
  const table = TOKEN_ALIASES[chain];
  if (!table) return null;
  return table[String(address).toLowerCase()] || null;
}
__name(aliasToken, "aliasToken");
function resolveToken(raw, chain) {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase();
  const addr = s.match(/0x[0-9a-f]{40}/);
  if (addr) return aliasToken(chain, addr[0]) || { address: addr[0], symbol: null };
  const majors = MAJORS[chain] || {};
  for (const sym of Object.keys(majors)) {
    const pattern = new RegExp(`(^|[^a-z0-9])${sym}($|[^a-z0-9])`);
    if (pattern.test(s)) return { address: majors[sym], symbol: sym.toUpperCase() };
  }
  return null;
}
__name(resolveToken, "resolveToken");
function resolveHolderToken(raw, chain) {
  const input = String(raw || "").trim().toLowerCase();
  // Literal holder contracts must never use the wallet route's legacy aliases.
  const addresses = [...new Set(input.match(/(?<![a-z0-9])0x[0-9a-f]{40}(?![a-z0-9])/g) || [])];
  if (addresses.length) return addresses.length === 1 ? { address: addresses[0], symbol: null } : null;
  if (/0x[0-9a-f]/.test(input)) return null;
  const symbol = ["ethereum", "arbitrum"].includes(chain) && /^(?:wrapped ether|wrapped eth)$/.test(input) ? "weth" : input;
  const majors = MAJORS[chain];
  if (majors && Object.hasOwn(majors, symbol)) return { address: majors[symbol], symbol: symbol.toUpperCase() };
  if (TEMPLATE.test(input)) return null;
  // Retain legacy symbol-in-prose support when exactly one supported symbol appears.
  const matches = Object.keys(majors || {}).filter(s => new RegExp(`(^|[^a-z0-9])${s}($|[^a-z0-9])`).test(input));
  if (matches.length !== 1) return null;
  return { address: majors[matches[0]], symbol: matches[0].toUpperCase() };
}
const HOLDER_QUALIFIER = /(?:^|\b)(?:[a-z0-9-]+:[a-z0-9_-]+\/[a-z0-9-]+:|eip155:[^/\s]*\/)/i;
function qualifiedHolderAsset(raw) {
  const match = /^eip155:([1-9]\d{0,7})\/erc20:(0x[0-9a-fA-F]{40})$/.exec(raw.trim());
  const chain = match && explicitHolderChain(match[1]);
  return chain ? {chain, address:match[2].toLowerCase()} : null;
}
function extractAddress(raw) {
  if (!raw) return { address: null, ens: null };
  const s = String(raw).trim();
  const addr = s.match(/0x[0-9a-fA-F]{40}/);
  if (addr) return { address: addr[0], ens: null };
  const ens = s.match(/([a-z0-9-]+\.eth)/i);
  if (ens) return { address: null, ens: ens[1].toLowerCase() };
  return { address: null, ens: null };
}
__name(extractAddress, "extractAddress");
async function rpc(url, method, params, timeoutMs = 4e3) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`${method} http ${res.status}`);
  const body = await res.json();
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}
__name(rpc, "rpc");
async function firstOk(rpcs, method, params, timeoutMs) {
  if (rpcs.length === 1) return rpc(rpcs[0], method, params, timeoutMs);
  try {
    return await Promise.any(rpcs.map((u) => rpc(u, method, params, timeoutMs)));
  } catch (err) {
    throw err?.errors?.[0] ?? err;
  }
}
__name(firstOk, "firstOk");
async function firstFound(rpcs, method, params, timeoutMs) {
  const probes = rpcs.map(async (u) => {
    const r = await rpc(u, method, params, timeoutMs);
    if (r == null) throw new Error("no result from this node");
    return r;
  });
  try {
    return await Promise.any(probes);
  } catch {
    return null;
  }
}
__name(firstFound, "firstFound");
var ENS_RESOLVERS = [
  (name) => `https://api.ensideas.com/ens/resolve/${name}`,
  (name) => `https://api.ensdata.net/${name}`
];
async function resolveEns(name, timeoutMs = 3e3) {
  const one = /* @__PURE__ */ __name(async (url) => {
    const r = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) throw new Error(`ens http ${r.status}`);
    const b = await r.json();
    const addr = b.address || b.addr;
    if (!addr || !/^0x[0-9a-fA-F]{40}$/.test(addr)) throw new Error("ens no address");
    return addr;
  }, "one");
  return Promise.any(ENS_RESOLVERS.map((f) => one(f(name))));
}
__name(resolveEns, "resolveEns");
var round = /* @__PURE__ */ __name((n, p) => Number(n.toFixed(p)), "round");
var fromWei = /* @__PURE__ */ __name((bi, decimals) => Number(bi) / 10 ** decimals, "fromWei");
var commas = /* @__PURE__ */ __name((s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, ","), "commas");
function scaleWord(n) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${Number((n / 1e9).toFixed(2))} billion`;
  if (a >= 1e6) return `${Number((n / 1e6).toFixed(2))} million`;
  if (a >= 1e3) return `${Number((n / 1e3).toFixed(1))} thousand`;
  return null;
}
__name(scaleWord, "scaleWord");
var CHAIN_NAME = { ethereum: "Ethereum", base: "Base", arbitrum: "Arbitrum", optimism: "Optimism", polygon: "Polygon", "base-sepolia": "Base Sepolia", sepolia: "Sepolia" };
var chainName = /* @__PURE__ */ __name((c) => CHAIN_NAME[c] || c, "chainName");
var NATIVE = { ethereum: "ETH", base: "ETH", arbitrum: "ETH", optimism: "ETH", polygon: "POL", "base-sepolia": "ETH", sepolia: "ETH" };
var TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
var balancePhrase = /* @__PURE__ */ __name((raw, decimals, sym) => {
  const full = formatUnits(raw, decimals, decimals);
  return `${full} ${sym}`;
}, "balancePhrase");
function formatUnits(raw, decimals, dp = 4) {
  raw = BigInt(raw);
  const neg = raw < 0n;
  if (neg) raw = -raw;
  const base = 10n ** BigInt(decimals);
  const scale = 10n ** BigInt(dp);
  const scaled = (raw * scale + base / 2n) / base;
  const whole = scaled / scale, frac = scaled % scale;
  const fracStr = dp ? frac.toString().padStart(dp, "0").replace(/0+$/, "") : "";
  return (neg ? "-" : "") + commas(whole.toString()) + (fracStr ? "." + fracStr : "");
}
__name(formatUnits, "formatUnits");
var BS_FRESH_S = 60;
var BS_BACKUP_S = 86400;
const HOLDER_MAX_COUNT = 10000000000;
const HOLDER_CACHE_WAIT_MS = 400;
function holderCount(value) {
  if (typeof value === "string" && /^\d{1,11}$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 && value <= HOLDER_MAX_COUNT ? value : null;
}
function savedHolder(row, address, maxAgeSec) {
  if (!row || (row.address_hash != null && (typeof row.address_hash !== "string" || row.address_hash.toLowerCase() !== address.toLowerCase()))) return null;
  const count = holderCount(row.holders);
  if (count === null || typeof row.read_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(row.read_at)) return null;
  const stamp = Date.parse(row.read_at);
  const age = Date.now() - stamp;
  const iso = Number.isFinite(stamp) ? new Date(stamp).toISOString() : "";
  const expected = row.read_at.replace(/(?:\.(\d{1,3}))?Z$/, (_, ms) => "." + (ms || "").padEnd(3, "0") + "Z");
  return iso === expected && age >= 0 && age < maxAgeSec * 1000 ? { ...row, holders: count } : null;
}
async function optionalHolderRead(read) {
  let timer;
  try {
    return await Promise.race([Promise.resolve().then(read), new Promise(resolve => {
      timer = setTimeout(() => resolve(null), HOLDER_CACHE_WAIT_MS);
    })]);
  } catch { return null; }
  finally { clearTimeout(timer); }
}
async function bsHolders(env, host, address, ctx, timeoutMs = 5e3) {
  const url = `${host}/api/v2/tokens/${address}`;
  const cache = globalThis.caches?.default;
  const fresh = new Request(`${url}#fresh`, { headers: { accept: "application/json" } });
  const backup = new Request(`${url}#backup`, { headers: { accept: "application/json" } });
  const readCached = key => optionalHolderRead(async () => (await cache?.match(key))?.json());
  const hit = savedHolder(await readCached(fresh), address, BS_FRESH_S);
  if (hit) return { ...hit, stale: false };
  const upstream = await (async () => {
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    if (res.status === 404) return { missing: true };
    if (!res.ok) return null;
    const d = await res.json();
    const count = holderCount(d?.holders_count ?? d?.holders);
    if (count === null || typeof d.address_hash !== "string" || d.address_hash.toLowerCase() !== address.toLowerCase()) return null;
    return { holders: count, address_hash: d.address_hash, symbol: d.symbol || null,
      name: d.name || null, type: d.type || null, read_at: new Date(Date.now()).toISOString() };
  })().catch(() => null);
  if (upstream?.missing) throw new Error("not found");
  if (upstream) {
    if (cache) {
      const store = async (key, ttl) => cache.put(key, new Response(JSON.stringify(upstream), {
        headers: { "content-type": "application/json", "cache-control": `public, max-age=${ttl}` }
      }));
      const persisted = Promise.allSettled([store(fresh, BS_FRESH_S), store(backup, BS_BACKUP_S)]);
      ctx?.waitUntil?.(persisted);
    }
    return { ...upstream, stale: false };
  }
  const kvKey = `h:${new URL(host).host}:${address.toLowerCase()}`;
  const rows = await Promise.all([optionalHolderRead(() => env?.HOLDERS?.get(kvKey, { type: "json" })), readCached(backup)]);
  const valid = rows.map(row => savedHolder(row, address, BS_BACKUP_S)).filter(Boolean);
  valid.sort((a, b) => Date.parse(b.read_at) - Date.parse(a.read_at));
  if (!valid.length) throw new Error("holder count unavailable and no recent valid observation");
  return { ...valid[0], stale: true };
}
__name(bsHolders, "bsHolders");
async function holdersFor(chain, token, env, ctx) {
  const host = BLOCKSCOUT[chain];
  let got;
  try {
    got = await bsHolders(env, host, token.address, ctx);
  } catch (err) {
    if (String(err.message) === "not found") throw new Error(`no such token on ${chain}`);
    throw err;
  }
  const d = { symbol: got.symbol, name: got.name, type: got.type };
  const count = got.holders;
  if (count == null) throw new Error("holder count unavailable");
  const n = Number(count);
  const sym = d.symbol || token.symbol || "token";
  const scaled = scaleWord(n);
  const stated = scaled ? `${commas(n)} (${scaled})` : `${commas(n)}`;
  const label = d.name ? `${d.name} (${sym})` : sym;
  const sentence = got.stale ? `The last valid observation of ${label} at ${token.address} on ${chainName(chain)} was approximately ${stated} holders at ${got.read_at}. A fresh count was unavailable.` :
    `The token ${label} at ${token.address} on ${chainName(chain)} has approximately ${stated} holders.`;
  const readings = `token ${sym}${d.name ? ` (${d.name})` : ""}, ${d.type || "token"} on ${chainName(chain)}, chain id ${CHAINS[chain] ? CHAINS[chain].id : "unknown"}, contract ${token.address}, holders ${n} (${commas(n)}) distinct addresses, read ${got.read_at}.`;
  const body = {
    intent: "TOKEN_HOLDER_COUNT",
    chain,
    chain_id: CHAINS[chain] ? CHAINS[chain].id : null,
    contract_address: token.address,
    symbol: sym,
    name: d.name ?? null,
    token_type: d.type ?? null,
    holders: n,
    observation_status: got.stale ? "fallback" : "fresh",
    summary: sentence,
    readings,
    // Lower when the figure came from the backup copy rather than a fresh read: still a real
    // Blockscout count, just not read this minute, and the answer says which.
    confidence: got.stale ? 0.9 : 0.95,
    source: `Blockscout ${new URL(host).host} token API`,
    read_at: got.read_at || null,
    attribution: CREDIT_CHAIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
  const ttl = got.stale ? 0 : Math.min(10, Math.max(0, Math.floor((Date.parse(got.read_at) + BS_FRESH_S * 1000 - Date.now()) / 1000)));
  return { body, ttl };
}
__name(holdersFor, "holdersFor");
async function balanceFor(chain, addr, ens, token) {
  const c = CHAINS[chain];
  if (token) {
    const [rawHex, decHex, symHex] = await Promise.all([
      firstOk(c.rpcs, "eth_call", [{ to: token.address, data: `0x70a08231000000000000000000000000${addr.slice(2)}` }, "latest"]),
      firstOk(c.rpcs, "eth_call", [{ to: token.address, data: "0x313ce567" }, "latest"]),
      firstOk(c.rpcs, "eth_call", [{ to: token.address, data: "0x95d89b41" }, "latest"]).catch(() => null)
    ]);
    const raw2 = BigInt(rawHex);
    const decimals = decHex ? Number(BigInt(decHex)) : 18;
    const sym = token.symbol || decodeStringReturn(symHex) || "tokens";
    const human2 = fromWei(raw2, decimals);
    const exact2 = formatUnits(raw2, decimals, decimals);
    return {
      intent: "WALLET_BALANCE_CHECK",
      address: addr,
      ens,
      chain,
      chain_id: c.id,
      token: token.address,
      symbol: sym,
      balance: round(human2, 6),
      balance_raw: raw2.toString(),
      decimals,
      summary: `${ens || addr} holds ${balancePhrase(raw2, decimals, sym)} on ${chainName(chain)}.`,
      readings: `address ${addr}${ens ? ` (${ens})` : ""}, chain ${chainName(chain)}, chain id ${c.id}, token contract ${token.address}, balance ${exact2} ${sym} (${raw2.toString()} base units at ${decimals} decimals), symbol ${sym}.`,
      confidence: 0.98,
      source: "ERC-20 balanceOf over public RPC",
      attribution: CREDIT_CHAIN,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const [balHex, headHex] = await Promise.all([
    firstOk(c.rpcs, "eth_getBalance", [addr, "latest"]),
    firstOk(c.rpcs, "eth_blockNumber", [], 3e3).catch(() => null)
  ]);
  const raw = BigInt(balHex);
  const native = NATIVE[chain] || "ETH";
  const human = fromWei(raw, 18);
  const exact = formatUnits(raw, 18, 18);
  const atBlock = headHex ? Number(BigInt(headHex)) : null;
  return {
    intent: "WALLET_BALANCE_CHECK",
    address: addr,
    ens,
    chain,
    chain_id: c.id,
    token: null,
    symbol: native,
    balance: round(human, 6),
    balance_raw: raw.toString(),
    decimals: 18,
    block: atBlock,
    summary: `The ${chainName(chain)} account ${ens || addr} holds ${balancePhrase(raw, 18, native)}.`,
    readings: `address ${addr}${ens ? ` (${ens})` : ""}, chain ${chainName(chain)}, chain id ${c.id}, native balance ${exact} ${native} (${raw.toString()} wei), symbol ${native}${atBlock != null ? `, block ${atBlock}` : ""}.`,
    confidence: 0.98,
    source: "eth_getBalance over public RPC",
    attribution: CREDIT_CHAIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(balanceFor, "balanceFor");
function decodeStringReturn(hex) {
  if (!hex || hex === "0x") return null;
  const body = hex.slice(2);
  try {
    if (body.length === 64) {
      const bytes = body.replace(/(00)+$/, "");
      const s = bytes.match(/.{2}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join("");
      return /^[\x20-\x7e]+$/.test(s) ? s : null;
    }
    const len = parseInt(body.slice(64, 128), 16);
    const data = body.slice(128, 128 + len * 2);
    return data.match(/.{2}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join("");
  } catch {
    return null;
  }
}
__name(decodeStringReturn, "decodeStringReturn");
var TX_PROBE = ["ethereum", "base", "arbitrum", "optimism", "polygon", "base-sepolia", "sepolia"];
function extractTxHash(raw) {
  if (!raw) return null;
  const m = String(raw).match(/0x[0-9a-fA-F]{64}/);
  return m ? m[0].toLowerCase() : null;
}
__name(extractTxHash, "extractTxHash");
async function findTxChain(hash) {
  const probes = TX_PROBE.map(async (name) => {
    const tx = await firstFound(CHAINS[name].rpcs, "eth_getTransactionByHash", [hash], 4e3);
    if (!tx) throw new Error(`not on ${name}`);
    return { chain: name, tx };
  });
  try {
    return await Promise.any(probes);
  } catch {
    return null;
  }
}
__name(findTxChain, "findTxChain");
async function decodeTransfers(chain, logs, txFrom) {
  const addr = /* @__PURE__ */ __name((topic) => "0x" + topic.slice(26), "addr");
  const xfers = (logs || []).filter((l2) => (l2.topics || [])[0] === TRANSFER_TOPIC && l2.topics.length === 3);
  if (!xfers.length) return { count: 0, primary: null };
  const l = xfers.find((x) => addr(x.topics[1]).toLowerCase() === txFrom.toLowerCase()) || xfers[xfers.length - 1];
  const amountRaw = BigInt(l.data && l.data !== "0x" ? l.data.slice(0, 66) : "0x0");
  let decimals = 18, symbol = "tokens";
  try {
    const c = CHAINS[chain];
    const [decHex, symHex] = await Promise.all([
      firstOk(c.rpcs, "eth_call", [{ to: l.address, data: "0x313ce567" }, "latest"], 2500).catch(() => null),
      firstOk(c.rpcs, "eth_call", [{ to: l.address, data: "0x95d89b41" }, "latest"], 2500).catch(() => null)
    ]);
    if (decHex && decHex !== "0x") decimals = Number(BigInt(decHex));
    symbol = decodeStringReturn(symHex) || "tokens";
  } catch {
  }
  return { count: xfers.length, primary: { token: l.address, from: addr(l.topics[1]), to: addr(l.topics[2]), symbol, amount: formatUnits(amountRaw, decimals, 4) } };
}
__name(decodeTransfers, "decodeTransfers");
async function lookupTx(chain, hash) {
  const c = CHAINS[chain];
  let tx = await firstFound(c.rpcs, "eth_getTransactionByHash", [hash], 4e3);
  if (!tx) throw new Error("transaction not found");
  const [receipt, headHex] = await Promise.all([
    firstFound(c.rpcs, "eth_getTransactionReceipt", [hash], 4e3).catch(() => null),
    firstOk(c.rpcs, "eth_blockNumber", [], 3e3).catch(() => null)
  ]);
  const sym = NATIVE[chain] || "ETH";
  const value = fromWei(BigInt(tx.value), 18);
  const blockNum = tx.blockNumber ? Number(BigInt(tx.blockNumber)) : null;
  const head = headHex ? Number(BigInt(headHex)) : null;
  const out = {
    intent: "ONCHAIN_TX_LOOKUP",
    hash,
    chain,
    chain_id: c.id,
    from: tx.from,
    to: tx.to,
    value: round(value, 6),
    value_wei: BigInt(tx.value).toString(),
    symbol: sym,
    nonce: Number(BigInt(tx.nonce)),
    block_number: blockNum,
    confirmations: head != null && blockNum != null ? head - blockNum : null,
    attribution: CREDIT_CHAIN,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
  if (!receipt || blockNum == null) {
    out.status = "pending";
    out.confidence = 0.9;
    out.summary = `${chainName(chain)} transaction ${hash} is pending: ${tx.from} is sending ${formatUnits(BigInt(tx.value), 18, 18)} ${sym} (${BigInt(tx.value).toString()} wei)${tx.to ? ` to ${tx.to}` : ""}, not yet mined.`;
    return out;
  }
  const ok = BigInt(receipt.status ?? "0x1") === 1n;
  const gasUsed = Number(BigInt(receipt.gasUsed));
  const gasPrice = BigInt(receipt.effectiveGasPrice || tx.gasPrice || "0x0");
  const created = receipt.contractAddress || null;
  let when = null;
  try {
    const blk = await firstFound(c.rpcs, "eth_getBlockByNumber", [tx.blockNumber, false], 3e3);
    if (blk?.timestamp) when = new Date(Number(BigInt(blk.timestamp)) * 1e3).toISOString();
  } catch {
  }
  out.status = ok ? "success" : "failed";
  out.gas_used = gasUsed;
  out.gas_price_gwei = round(Number(gasPrice) / 1e9, 4);
  const feeStr = formatUnits(BigInt(gasUsed) * gasPrice, 18, 6);
  out.fee = Number(feeStr.replace(/,/g, ""));
  out.contract_created = created;
  out.timestamp = when;
  const cn = chainName(chain);
  const isCall = tx.input && tx.input !== "0x" && tx.input.length > 10;
  const adj = ok ? "successful" : "failed";
  const ethAmount = `${formatUnits(BigInt(tx.value), 18, 18)} ${sym} (${BigInt(tx.value).toString()} wei)`;
  const fromClause = tx.from ? ` from ${tx.from}` : "";
  let action, xcount = 0;
  if (created) {
    action = `a ${adj} contract creation by ${tx.from}, which created ${created}`;
  } else if (BigInt(tx.value) > 0n) {
    action = `a ${adj} simple transfer of ${ethAmount}${tx.to ? ` to ${tx.to}` : ""}${fromClause}`;
  } else if (isCall) {
    const xf = await decodeTransfers(chain, receipt.logs, tx.from).catch(() => ({ count: 0, primary: null }));
    xcount = xf.count;
    if (xf.primary && xf.primary.amount !== "0") {
      out.token = { contract: xf.primary.token, symbol: xf.primary.symbol, amount: xf.primary.amount, to: xf.primary.to };
      action = `a ${adj} contract call to ${tx.to}${fromClause} that transferred ${xf.primary.amount} ${xf.primary.symbol} to ${xf.primary.to}`;
    } else {
      action = `a ${adj} contract call to ${tx.to}${fromClause}`;
    }
  } else {
    action = `a ${adj} call to ${tx.to}${fromClause} that moved no ${sym}`;
  }
  out.token_transfers = xcount;
  const kindNote = !created && !isCall ? ", not a contract call" : "";
  const statusWord = ok ? "success" : "failure";
  out.summary = !created && !isCall ? `${cn} transaction ${hash} was ${action.replace(`a ${adj} `, "a ")} with status ${statusWord}, not a contract call, in block ${blockNum}.` : `${cn} transaction ${hash} was ${action}, in block ${blockNum}${kindNote}.`;
  out.readings = `hash ${hash}, chain ${cn}, chain id ${c.id}, status ${out.status}, block ${blockNum}, from ${tx.from}, to ${tx.to || "none (contract creation)"}, value ${formatUnits(BigInt(tx.value), 18, 18)} ${sym} (${BigInt(tx.value).toString()} wei), gas used ${gasUsed}, gas price ${out.gas_price_gwei} gwei, fee ${feeStr} ${sym}, nonce ${out.nonce}${out.confirmations != null ? `, confirmations ${out.confirmations}` : ""}${created ? `, contract created ${created}` : ""}${when ? `, timestamp ${when}` : ""}.`;
  out.confidence = 0.98;
  return out;
}
__name(lookupTx, "lookupTx");
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
const HOLDER_MEMO = new Map();
var RECENT = [];
function memoKey(kind, a, b) {
  return `${kind}:${a}:${b}`;
}
__name(memoKey, "memoKey");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: ["TOKEN_HOLDER_COUNT", "WALLET_BALANCE_CHECK", "ONCHAIN_TX_LOOKUP"] });
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph on-chain reads miner",
        intents: {
          TOKEN_HOLDER_COUNT: "/holders/{chain}/{token} or /holders?chain=&token=",
          WALLET_BALANCE_CHECK: "/balance/{chain}/{address} or /balance?chain=&address=&token=",
          ONCHAIN_TX_LOOKUP: "/tx/{hash} or /tx?hash=&chain="
        },
        holder_chains: Object.keys(BLOCKSCOUT),
        balance_chains: Object.keys(CHAINS)
      });
    }
    if (path === "/holders" || path.startsWith("/holders/")) {
      const seg = path.startsWith("/holders/") ? decodeURIComponent(path.slice(9)).split("/") : [];
      const blob = q.get("question") || q.get("query") || q.get("q") || q.get("prompt") || "";
      const selectors = [seg[0], ...q.getAll("chain"), ...q.getAll("network")].filter(Boolean);
      const chainRaw = selectors[0] || blob || "ethereum";
      const tokenRaw = seg.slice(1).join("/") || q.get("token") || q.get("address") || q.get("contract") || blob;
      // Do not discard the chain or namespace of an explicit CAIP-19 asset.
      const qualifiedInputs = [tokenRaw, seg.slice(1).join("/"), ...q.getAll("token"), ...q.getAll("address"), ...q.getAll("contract")]
        .filter(value => HOLDER_QUALIFIER.test(value));
      const assets = qualifiedInputs.map(qualifiedHolderAsset);
      const explicit = [...selectors.map(explicitHolderChain), ...assets.map(asset => asset?.chain ?? null)];
      const chain = explicit.length ? (explicit.every(v => v === explicit[0]) ? explicit[0] : null) : resolveChain(chainRaw, true);
      if (!chain) {
        return json({
          intent: "TOKEN_HOLDER_COUNT",
          chain: chainRaw,
          holders: null,
          summary: `A holder count is not available with the supplied network selection. Specify one supported network: ${Object.keys(BLOCKSCOUT).join(", ")}.`,
          attribution: CREDIT_CHAIN,
          supported: false,
          confidence: 0.4,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
      const token = HOLDER_QUALIFIER.test(tokenRaw) ? qualifiedHolderAsset(tokenRaw) : resolveHolderToken(tokenRaw, chain);
      if (!token || assets.some(asset => asset?.address !== token.address.toLowerCase())) {
        return json({
          intent: "TOKEN_HOLDER_COUNT",
          chain,
          holders: null,
          summary: `No supported unambiguous token could be resolved. Name one contract address (0x...) or one of ${Object.keys(MAJORS[chain] || {}).join(", ")} on ${chainName(chain)}.`,
          attribution: CREDIT_CHAIN,
          supported: true,
          confidence: 0.3,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
      const key = memoKey("h", chain, token.address.toLowerCase());
      const hit = HOLDER_MEMO.get(key);
      const now = Date.now();
      if (hit && now >= hit.at && now < hit.until) return json(hit.body, 200, Math.floor((hit.until - now) / 1000));
      try {
        const { body, ttl } = await holdersFor(chain, token, env, ctx);
        if (ttl) {
          const at = Date.now();
          const until = Math.min(at + ttl * 1000, Date.parse(body.read_at) + BS_FRESH_S * 1000);
          if (HOLDER_MEMO.size >= 128) HOLDER_MEMO.delete(HOLDER_MEMO.keys().next().value);
          HOLDER_MEMO.set(key, { at, until, body });
        }
        return json(body, 200, ttl);
      } catch (err) {
        return json({
          intent: "TOKEN_HOLDER_COUNT",
          chain,
          chain_id: (CHAINS[chain] || {}).id ?? null,
          contract_address: token.address,
          symbol: token.symbol || null,
          holders: null,
          observation_status: "unavailable",
          summary: `A holder count for ${token.symbol || token.address} on ${chainName(chain)} could not be read: the public index did not return one for this contract.`,
          supported: true,
          confidence: 0.3,
          attribution: CREDIT_CHAIN,
          detail: String(err).slice(0, 160),
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
    if (path === "/balance" || path.startsWith("/balance/")) {
      const rawSeg = path.startsWith("/balance/") ? decodeURIComponent(path.slice(9)) : "";
      const seg = rawSeg ? rawSeg.split("/") : [];
      const c0 = seg[0] ? resolveChain(seg[0], false) : null;
      let chain, whoRaw;
      if (c0 && seg.length > 1) {
        chain = c0;
        whoRaw = seg.slice(1).join("/");
      } else {
        const blob = rawSeg || q.get("question") || q.get("query") || q.get("q") || q.get("prompt") || "";
        whoRaw = q.get("address") || q.get("wallet") || q.get("ens") || blob;
        chain = resolveChain(q.get("chain") || q.get("network") || "", false) || resolveChain(blob, false) || "ethereum";
      }
      const qchain = q.get("chain") || q.get("network");
      if (qchain) {
        const cc = resolveChain(qchain, false);
        if (!cc) {
          return json({
            intent: "WALLET_BALANCE_CHECK",
            chain: qchain,
            balance: null,
            summary: `A balance is not served for ${qchain}. This miner covers ${Object.keys(CHAINS).join(", ")}.`,
            attribution: CREDIT_CHAIN,
            supported: false,
            confidence: 0.4,
            as_of: (/* @__PURE__ */ new Date()).toISOString()
          }, 200, 10);
        }
        chain = cc;
      }
      let { address, ens } = extractAddress(whoRaw);
      if (!address && ens) {
        try {
          address = await resolveEns(ens);
        } catch {
          return json({
            intent: "WALLET_BALANCE_CHECK",
            chain,
            ens,
            balance: null,
            summary: `The ENS name ${ens} could not be resolved, so no balance can be read.`,
            attribution: CREDIT_CHAIN,
            supported: true,
            confidence: 0.3,
            as_of: (/* @__PURE__ */ new Date()).toISOString()
          }, 200, 10);
        }
      }
      if (!address && whoRaw && TEMPLATE.test(String(whoRaw).trim())) address = ZERO_ADDR;
      if (!address) {
        return json({
          intent: "WALLET_BALANCE_CHECK",
          chain,
          balance: null,
          summary: `No wallet address was named, so no balance can be read. Name an address (0x...) or an ENS name to get the ${NATIVE[chain] || "ETH"} balance on ${chainName(chain)}.`,
          attribution: CREDIT_CHAIN,
          supported: true,
          confidence: 0.3,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
      let token = resolveToken(q.get("token") || (c0 && seg.length > 2 ? seg[2] : null), chain);
      if (!token && whoRaw && /\s/.test(String(whoRaw))) {
        const majors = MAJORS[chain] || {};
        for (const symk of Object.keys(majors)) {
          if (new RegExp(`(^|[^a-z0-9])${symk}($|[^a-z0-9])`, "i").test(whoRaw)) {
            token = { address: majors[symk], symbol: symk.toUpperCase() };
            break;
          }
        }
      }
      const key = memoKey("b", `${chain}:${address}`, token ? token.address : "native");
      const hit = MEMO.get(key);
      if (hit && Date.now() - hit.at < MEMO_TTL_MS) return json(hit.body, 200, 10);
      try {
        const body = await balanceFor(chain, address, ens, token);
        MEMO.set(key, { at: Date.now(), body });
        return json(body, 200, 10);
      } catch (err) {
        return json({
          intent: "WALLET_BALANCE_CHECK",
          chain,
          address,
          balance: null,
          summary: `The balance of ${address} on ${chainName(chain)} could not be read from any of the public nodes this miner uses.`,
          supported: true,
          confidence: 0.3,
          attribution: CREDIT_CHAIN,
          detail: String(err).slice(0, 160),
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
    }
    if (path === "/tx" || path.startsWith("/tx/")) {
      const raw = path.startsWith("/tx/") ? decodeURIComponent(path.slice(4)) : q.get("hash") || q.get("tx") || q.get("question") || q.get("query") || q.get("q") || q.get("prompt");
      const hash = extractTxHash(raw);
      if (!hash) {
        return json({
          intent: "ONCHAIN_TX_LOOKUP",
          hash: null,
          found: null,
          summary: `No transaction hash was named, so no transaction can be looked up. Supply a 66 character hash (0x and 64 hex) to read one on ${TX_PROBE.join(", ")}.`,
          usage: "/tx?hash=0x...&chain=",
          chains: TX_PROBE,
          attribution: CREDIT_CHAIN,
          supported: true,
          confidence: 0.3,
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
      const explicit = q.get("chain") || q.get("network");
      let chain = explicit ? resolveChain(explicit, false) : null;
      const key = memoKey("tx", chain || "auto", hash);
      const hit = MEMO.get(key);
      if (hit && Date.now() - hit.at < MEMO_TTL_MS) return json(hit.body, 200, 10);
      try {
        if (!chain) {
          const found = await findTxChain(hash);
          if (!found) {
            return json({
              intent: "ONCHAIN_TX_LOOKUP",
              hash,
              found: false,
              summary: `Transaction ${hash} was not found on any of the chains this miner reads (${TX_PROBE.join(", ")}).`,
              attribution: CREDIT_CHAIN,
              supported: true,
              confidence: 0.5,
              as_of: (/* @__PURE__ */ new Date()).toISOString()
            }, 200, 10);
          }
          chain = found.chain;
        }
        const body = await lookupTx(chain, hash);
        MEMO.set(key, { at: Date.now(), body });
        return json(body, 200, 10);
      } catch (err) {
        const msg = String(err);
        const code = msg.includes("not found") ? 404 : 502;
        return json({
          intent: "ONCHAIN_TX_LOOKUP",
          hash,
          found: null,
          summary: `Transaction ${hash} could not be looked up: the public nodes this miner reads did not answer.`,
          supported: true,
          confidence: 0.3,
          attribution: CREDIT_CHAIN,
          detail: msg.slice(0, 160),
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        }, 200, 10);
      }
    }
    return json({ error: "not found", usage: "/holders?chain=&token=, /balance?chain=&address= or /tx?hash=" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
