var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var RPC = "https://rpc.mevblocker.io";
var VERIFIER = "https://ethereum-rpc.publicnode.com";
var VERSION = "1.1.2";
var MC = "0xca11bde05977b3631167028862be2a173976ca11";
var WETH = "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2";
var USDC = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
var DAI = "0x6b175474e89094c44da98b954eedeac495271d0f";
var USDT = "0xdac17f958d2ee523a2206206994597c13d831ec7";
var V2 = "0x7a250d5630b4cf539739df2c5dacb4c659f2488d";
var V3 = "0x61ffe014ba17989e743c5f6cb21bf9697530b21e";
var AMOUNT = 1000000000000000000n;
var MAX_BYTES = 65536;
var memo = null;
var inflight = null;
var nextRead = 0;
var backoffUntil = 0;
var last = [];
var verifierBackoffUntil = 0;
var REFERENCES = [
  "https://docs.uniswap.org/contracts/v3/reference/periphery/lens/QuoterV2",
  "https://raw.githubusercontent.com/Uniswap/v3-periphery/main/contracts/lens/QuoterV2.sol",
  "https://raw.githubusercontent.com/Uniswap/v2-periphery/master/contracts/libraries/UniswapV2Library.sol",
  "https://raw.githubusercontent.com/mds1/multicall/main/src/Multicall3.sol"
];
function word(value) {
  const n = BigInt(value);
  if (n < 0n || n >= 1n << 256n) throw new Error("ABI integer out of bounds");
  return n.toString(16).padStart(64, "0");
}
__name(word, "word");
function address(value) {
  return value.slice(2).padStart(64, "0");
}
__name(address, "address");
function bytes(value) {
  if (!/^[0-9a-f]*$/i.test(value) || value.length % 2) throw new Error("Invalid ABI bytes");
  return word(value.length / 2) + value.padEnd(Math.ceil(value.length / 64) * 64, "0");
}
__name(bytes, "bytes");
function aggregate(calls2) {
  const items = calls2.map((c) => address(c.target) + word(1) + word(96) + bytes(c.data.slice(2)));
  let offset = calls2.length * 32;
  const offsets = items.map((item) => {
    const result = word(offset);
    offset += item.length / 2;
    return result;
  });
  return "0x82ad56cb" + word(32) + word(items.length) + offsets.join("") + items.join("");
}
__name(aggregate, "aggregate");
function uint(hex, offset) {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset + 32 > hex.length / 2) throw new Error("Truncated ABI");
  return BigInt("0x" + hex.slice(offset * 2, (offset + 32) * 2));
}
__name(uint, "uint");
function small(value) {
  if (value > BigInt(MAX_BYTES)) throw new Error("ABI offset exceeds limit");
  return Number(value);
}
__name(small, "small");
function decode(hex, count) {
  if (typeof hex !== "string" || !/^0x[0-9a-f]+$/i.test(hex) || hex.length % 64 !== 2 || hex.length > MAX_BYTES * 2 + 2) throw new Error("Invalid RPC result");
  const h = hex.slice(2);
  if (uint(h, 0) !== 32n || uint(h, 32) !== BigInt(count)) throw new Error("Unexpected aggregate shape");
  const base = 64;
  let expectedOffset = count * 32;
  const decoded = Array.from({ length: count }, (_, i) => {
    const off = small(uint(h, base + i * 32));
    if (off !== expectedOffset) throw new Error("Invalid tuple offset");
    const start = base + off;
    const success = uint(h, start);
    if (success > 1n || uint(h, start + 32) !== 64n) throw new Error("Invalid tuple");
    const length = small(uint(h, start + 64));
    if (start + 96 + Math.ceil(length / 32) * 32 > h.length / 2) throw new Error("Truncated tuple");
    const padded = Math.ceil(length / 32) * 32;
    if (/[^0]/.test(h.slice((start + 96 + length) * 2, (start + 96 + padded) * 2))) throw new Error("Invalid ABI padding");
    expectedOffset += 96 + padded;
    return { success: success === 1n, data: h.slice((start + 96) * 2, (start + 96 + length) * 2) };
  });
  if (base + expectedOffset !== h.length / 2) throw new Error("Invalid trailing ABI bytes");
  return decoded;
}
__name(decode, "decode");
function v2(path) {
  return "0xd06ca61f" + word(AMOUNT) + word(64) + word(path.length) + path.map(address).join("");
}
__name(v2, "v2");
function v3(fee) {
  return "0xc6a5026a" + address(WETH) + address(USDC) + word(AMOUNT) + word(fee) + word(0);
}
__name(v3, "v3");
function v3path(path, fees) {
  const packed = path[0].slice(2) + fees.map((f, i) => f.toString(16).padStart(6, "0") + path[i + 1].slice(2)).join("");
  return "0xcdca1753" + word(64) + word(AMOUNT) + bytes(packed);
}
__name(v3path, "v3path");
var routes = [
  { id: "uniswap-v2-direct", venue: "Uniswap V2", path: [WETH, USDC], fees: [3e3], target: V2, data: v2([WETH, USDC]), kind: "v2" },
  { id: "uniswap-v2-dai", venue: "Uniswap V2", path: [WETH, DAI, USDC], fees: [3e3, 3e3], target: V2, data: v2([WETH, DAI, USDC]), kind: "v2" },
  { id: "uniswap-v2-usdt", venue: "Uniswap V2", path: [WETH, USDT, USDC], fees: [3e3, 3e3], target: V2, data: v2([WETH, USDT, USDC]), kind: "v2" },
  ...[100, 500, 3e3, 1e4].map((f) => ({ id: `uniswap-v3-${f}`, venue: "Uniswap V3", path: [WETH, USDC], fees: [f], target: V3, data: v3(f), kind: "v3" })),
  { id: "uniswap-v3-usdt", venue: "Uniswap V3", path: [WETH, USDT, USDC], fees: [500, 100], target: V3, data: v3path([WETH, USDT, USDC], [500, 100]), kind: "v3path" }
];
var context = [
  { target: MC, data: "0x42cbb15c" },
  // getBlockNumber()
  { target: MC, data: "0x0f28c97d" },
  // getCurrentBlockTimestamp()
  { target: MC, data: "0x3408e470" },
  // getChainId()
  { target: MC, data: "0x27e86d6e" },
  // getLastBlockHash()
  { target: USDC, data: "0x313ce567" },
  { target: WETH, data: "0x313ce567" }
];
var calls = [...context, ...routes];
var callData = aggregate(calls);
function failure(code, summary) {
  return {
    status: "unavailable",
    error: { code, message: summary },
    summary,
    confidence: 0,
    source: { rpc: RPC, references: REFERENCES },
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(failure, "failure");
async function boundedJson(response) {
  if (!response.body) throw new Error("Empty upstream body");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Upstream response too large");
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel();
    throw error;
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(new TextDecoder().decode(all));
}
__name(boundedJson, "boundedJson");
function answerFromResult(result, observed = Date.now()) {
      const results = decode(result, calls.length);
      const values = results.slice(0, context.length).map((r) => {
        if (!r.success || r.data.length !== 64) throw new Error("Missing chain context");
        return uint(r.data, 0);
      });
      const [block, timestamp, chain, parent, decimals, wethDecimals] = values;
      const age = observed / 1e3 - Number(timestamp);
      if (chain !== 1n || decimals !== 6n || wethDecimals !== 18n || block < 1n || parent === 0n || age > 60 || age < -15) throw new Error("Invalid or stale chain context");
      const quotes = routes.map((route, i) => {
        const r = results[context.length + i];
        if (!r.success) throw new Error("A candidate route could not be assessed");
        let amount;
        if (route.kind === "v2") {
          if (uint(r.data, 0) !== 32n || uint(r.data, 32) !== BigInt(route.path.length) || r.data.length !== (route.path.length + 2) * 64 || uint(r.data, 64) !== AMOUNT) throw new Error("Invalid V2 amounts");
          amount = uint(r.data, 64 + (route.path.length - 1) * 32);
        } else {
          if (route.kind === "v3" && r.data.length !== 256) throw new Error("Invalid V3 single quote");
          if (route.kind === "v3path" && (r.data.length !== 640 || uint(r.data, 32) !== 128n || uint(r.data, 64) !== 224n || uint(r.data, 128) !== 2n || uint(r.data, 224) !== 2n)) throw new Error("Invalid V3 path quote");
          if (uint(r.data, 96) > 5000000n) throw new Error("Invalid gas estimate");
          amount = uint(r.data, 0);
        }
        if (amount <= 0n || amount > 100000000000n) throw new Error("Invalid route amount");
        return {
          id: route.id,
          venue: route.venue,
          path: route.path,
          fee_pips: route.fees,
          path_symbols: route.path.map((token) => ({ [WETH]: "WETH", [USDC]: "USDC", [DAI]: "DAI", [USDT]: "USDT" })[token]),
          pool_fee_percent_per_hop: route.fees.map((fee) => fee / 1e4),
          amount_out: Number(amount),
          quoter_gas_estimate: route.kind === "v2" ? null : Number(uint(r.data, 96))
        };
      });
      const best = quotes.reduce((a, b) => b.amount_out > a.amount_out ? b : a);
      if (best.amount_out < 1e8) throw new Error("Quote outside intent bounds");
      const full = (best.amount_out / 1e6).toFixed(6);
      const bestName = `${best.venue} ${best.path_symbols.join(" → ")} (${best.pool_fee_percent_per_hop.join("%, ")}% per hop)`;
      const value = {
        status: "ok",
        amount_out: best.amount_out,
        summary: `Selling exactly 1 ETH on Ethereum mainnet quotes ${full} USDC (${best.amount_out} base units) through ${bestName} at block ${block}. This is the highest gross output of the eight tested routes, including pool fees and price impact. Network gas is excluded; this is a quote, not executed proceeds or a global optimum.`,
        confidence: 0.95,
        confidence_basis: "Inherited heuristic completeness indicator, not a calibrated probability or execution guarantee; see source.confirmation for measured agreement.",
        best_route: bestName,
        amount_out_usdc: full,
        output_unit: "USDC base units (6 decimals)",
        pair: "ETH/USDC",
        amount_in_wei: AMOUNT.toString(),
        chain_id: 1,
        route: best,
        candidates: quotes.map((candidate) => ({ ...candidate,
          gross_output_shortfall_base_units: best.amount_out - candidate.amount_out,
          gross_output_shortfall_usdc: ((best.amount_out - candidate.amount_out) / 1e6).toFixed(6)
        })),
        scope: "Eight fixed Uniswap V2/V3 routes; highest gross USDC output, not a global or gas-adjusted optimum; ETH wrapping required.",
        execution: {
          gas_cost_usdc: null,
          net_amount_out: null,
          minimum_received: null,
          notes: "Quoter gas estimates measure quote simulation, not complete transaction gas. Wallet, calldata, wrapping, approvals and priority fee are unspecified. Slippage tolerance and transaction deadline must be chosen before execution; no minimum proceeds are asserted."
        },
        source: {
          rpc: RPC,
          multicall: MC,
          router_v2: V2,
          quoter_v3: V3,
          parent_hash: "0x" + word(parent),
          references: REFERENCES,
          replay_path: "/replay",
          replay_scope: "Exact eth_call recipe and SHA-256 of UTF-8 hex result. Recent block replay is subject to RPC history availability."
        },
        block_number: Number(block),
        as_of: new Date(Number(timestamp) * 1e3).toISOString(),
        fetched_at: new Date(observed).toISOString(),
        version: VERSION
      };
      return value;
}
function rpcCall(block) {
  return { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: MC, data: callData, gas: "0x4c4b40" }, block] };
}
async function readRPC(endpoint, payload, timeout = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(endpoint, {
      method: "POST", redirect: "manual", signal: controller.signal,
      headers: { "content-type": "application/json", "User-Agent": "TelegraphS2ExecutionMiner/1.1 (public contract reads; zkasuran)" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      if (endpoint === VERIFIER) verifierBackoffUntil = Date.now() + (response.status === 429 ? 300000 : 15000);
      else backoffUntil = Date.now() + (response.status === 429 ? 300000 : 10000);
      throw new Error(`Upstream HTTP ${response.status}`);
    }
    return await boundedJson(response);
  } finally { clearTimeout(timer); }
}
function rpcResult(value, id) {
  if (value?.jsonrpc !== "2.0" || value.id !== id || value.error || value.result == null) throw new Error("RPC refused quote");
  return value.result;
}
function validateBlock(block, answer) {
  if (!/^0x[0-9a-f]{64}$/i.test(block?.hash || "") || !/^0x[0-9a-f]+$/i.test(block?.baseFeePerGas || "")) throw new Error("Invalid block header");
  if (BigInt(block.number) !== BigInt(answer.block_number) || block.parentHash.toLowerCase() !== answer.source.parent_hash || new Date(Number(BigInt(block.timestamp)) * 1000).toISOString() !== answer.as_of) throw new Error("Invalid block identity");
}
async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function quote() {
  const now = Date.now();
  if (memo && now - memo.saved < 1e4 && now - Date.parse(memo.value.as_of) <= 60000) return memo.value;
  if (inflight) return inflight;
  if (now < backoffUntil || now < nextRead) return failure("UPSTREAM_BACKOFF", "A live quote is temporarily unavailable while the upstream read budget recovers.");
  nextRead = now + 2e3;
  inflight = (async () => {
    try {
      const block = rpcResult(await readRPC(RPC, { jsonrpc: "2.0", id: 2, method: "eth_getBlockByNumber", params: ["latest", false] }), 2);
      if (!/^0x[0-9a-f]{64}$/i.test(block?.hash || "")) throw new Error("Invalid block hash");
      const pin = { blockHash: block.hash, requireCanonical: true };
      const result = rpcResult(await readRPC(RPC, rpcCall(pin)), 1);
      const value = answerFromResult(result);
      validateBlock(block, value);
      let verified;
      let unavailable = "Verifier cooldown";
      if (Date.now() >= verifierBackoffUntil) {
        try {
          verified = await readRPC(VERIFIER, [rpcCall(pin), { jsonrpc: "2.0", id: 2, method: "eth_getBlockByNumber", params: [block.number, false] }], 1800);
        } catch (error) { unavailable = error.message; verifierBackoffUntil = Math.max(verifierBackoffUntil, Date.now() + 15000); }
      }
      let confirmation = { status: "unavailable", rpc: VERIFIER, reason: unavailable };
      if (verified !== undefined) {
        if (!Array.isArray(verified) || verified.length !== 2 || new Set(verified.map((item) => item.id)).size !== 2) throw new Error("Invalid verifier envelope");
        const quoteReply = verified.find((item) => item.id === 1);
        const blockReply = verified.find((item) => item.id === 2);
        if (quoteReply?.error || blockReply?.error) {
          confirmation.reason = "Independent RPC refused pinned read";
          verifierBackoffUntil = Date.now() + 15000;
        } else {
          const independentResult = rpcResult(quoteReply, 1);
          const independentBlock = rpcResult(blockReply, 2);
          validateBlock(independentBlock, value);
          if (independentResult.toLowerCase() !== result.toLowerCase() || independentBlock.hash.toLowerCase() !== block.hash.toLowerCase() || BigInt(independentBlock.baseFeePerGas) !== BigInt(block.baseFeePerGas)) throw new Error("Invalid independent source agreement");
          confirmation = { status: "agreed", rpc: VERIFIER, contract_results: calls.length, block_hash: block.hash };
        }
      }
      // Do not cache an answer which became stale while an RPC was in flight.
      answerFromResult(result);
      value.source.confirmation = confirmation;
      value.source.block_hash = block.hash;
      value.source.block_selector = pin;
      value.source.result_sha256 = await sha256(result.toLowerCase());
      value.source.calldata_sha256 = await sha256(callData);
      value.source.base_fee_per_gas_wei = BigInt(block.baseFeePerGas).toString();
      const baseFee = BigInt(block.baseFeePerGas);
      value.execution.cost_comparison = {
        rule: "The best gross route remains better net only when its extra total cost versus an alternative is less than that alternative's gross output shortfall. Equality ties. No transaction gas estimate is inferred.",
        gas_budget_assumptions: "Conditional upper budget only: zero priority fee, same-block base fee, gas ETH valued at selected full-trade gross USDC/ETH rate, non-gas costs equal. Actual transaction gas and priority fee are unmeasured.",
        alternatives: value.candidates.map((candidate) => ({
          route_id: candidate.id,
          extra_cost_break_even_usdc_base_units: candidate.gross_output_shortfall_base_units,
          conditional_extra_gas_budget_units_floor: baseFee > 0n ? (BigInt(candidate.gross_output_shortfall_base_units) * AMOUNT / (baseFee * BigInt(value.amount_out))).toString() : null
        }))
      };
      memo = { saved: Date.now(), value };
      return value;
    } catch (error) {
      backoffUntil = Math.max(backoffUntil, Date.now() + 1e4);
      const value = failure("QUOTE_UNAVAILABLE", "A fresh complete route comparison could not be verified; no USDC amount is reported.");
      value.error.reason = /^(Upstream HTTP \d{3}|RPC refused quote -?\d*|Invalid.*|Missing chain context|A candidate route could not be assessed|Truncated.*|Unexpected.*|Quote outside intent bounds)$/.test(error.message) ? error.message : error.name;
      return value;
    }
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}
__name(quote, "quote");
function json(value, status = 200, ttl = 0) {
  return new Response(JSON.stringify(value), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff"
  } });
}
__name(json, "json");
async function sharedQuote(origin) {
  // Cloudflare's per-datacenter cache shares the existing ten-second quote
  // window across isolates. It is not an archive or a stale-while-error cache.
  const cache = globalThis.caches?.default;
  const key = new Request(`${origin}/.internal/execroute/${VERSION}/ETH-USDC`);
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const value = await hit.json();
        const quoteAge = Date.now() - Date.parse(value.fetched_at);
        const blockAge = Date.now() - Date.parse(value.as_of);
        if (value.version === VERSION && value.status === "ok" && value.pair === "ETH/USDC" && Number.isInteger(value.amount_out) && quoteAge >= 0 && quoteAge < 10000 && blockAge >= -15000 && blockAge <= 60000) return value;
      }
    } catch { /* A cache miss/outage does not change source validation. */ }
  }
  const value = await quote();
  if (cache && value.status === "ok") {
    try { await cache.put(key, json(value, 200, 10)); } catch { /* Cache is optional. */ }
  }
  return value;
}
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ status: "ok", miner: "telegraph-s2-execroute", version: VERSION, served_intents: ["OPTIMAL_EXECUTION_ROUTE_GENERAL"] });
    if (url.pathname === "/replay") return request.method === "GET" ? json({ version: VERSION, request: rpcCall({ blockHash: "REPLACE_WITH_SOURCE_BLOCK_HASH", requireCanonical: true }), expected_contract_results: calls.length, routes, digest: "SHA-256 of lowercase UTF-8 0x-prefixed result string", references: REFERENCES }) : json({ error: "Use GET" }, 405);
    if (url.pathname === "/__last") return json({ requests: last });
    if (url.pathname !== "/route") return json({ status: "not_found" }, 404);
    let value;
    const allowed = /* @__PURE__ */ new Set(["pair", "question"]);
    if (url.href.length > 4096 || [...url.searchParams].length > 2 || new Set(url.searchParams.keys()).size !== [...url.searchParams].length || [...url.searchParams.keys()].some((k) => !allowed.has(k))) value = failure("INVALID_PARAMS", "Only unique pair and optional question parameters are supported, with a 4096-byte URL limit.");
    else if (request.method !== "GET") value = failure("INVALID_METHOD", "Use GET for a public route quote.");
    else if (url.searchParams.has("pair") && url.searchParams.get("pair") !== "ETH/USDC") value = failure("UNSUPPORTED_PAIR", "Only exactly 1 ETH into USDC on Ethereum mainnet is supported.");
    else if ((url.searchParams.get("question") || "").length > 2048) value = failure("INVALID_QUESTION", "The optional question must be at most 2048 characters.");
    else value = await sharedQuote(url.origin);
    last.push({ at: (/* @__PURE__ */ new Date()).toISOString(), status: value.status, code: value.error?.code || null });
    if (last.length > 16) last.shift();
    const code = value.error?.code;
    return json(value, value.status === "ok" ? 200 : code === "INVALID_METHOD" ? 405 : ["INVALID_PARAMS", "UNSUPPORTED_PAIR", "INVALID_QUESTION"].includes(code) ? 400 : 503);
  }
};
export {
  aggregate,
  callData,
  calls,
  decode,
  worker_default as default,
  routes,
  answerFromResult
};
//# sourceMappingURL=worker.js.map
