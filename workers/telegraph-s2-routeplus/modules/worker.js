var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// chain-spec.json
var chain_spec_default = {
  tokens: {
    WETH: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
    USDC: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
    DAI: "0x6b175474e89094c44da98b954eedeac495271d0f",
    USDT: "0xdac17f958d2ee523a2206206994597c13d831ec7"
  },
  decimals: [
    18,
    6,
    18,
    6
  ],
  fees: [
    100,
    500,
    3e3,
    1e4
  ],
  multicall: "0xca11bde05977b3631167028862be2a173976ca11",
  quoter: "0x61ffe014ba17989e743c5f6cb21bf9697530b21e",
  factory: "0x1f98431c8ad98523631ae4a59f267346ea31f984",
  v2factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
  v2pairs: [
    {
      a: "WETH",
      b: "USDC",
      pool: "0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc"
    },
    {
      a: "WETH",
      b: "DAI",
      pool: "0xa478c2975ab1ea89e8196811f51a7b7ade33eb11"
    },
    {
      a: "DAI",
      b: "USDC",
      pool: "0xae461ca67b15dc8dc81ce7615e0320da1a9ab8d5"
    },
    {
      a: "WETH",
      b: "USDT",
      pool: "0x0d4a11d5eeaac28ec3f61d100daf4d40471f1852"
    },
    {
      a: "USDT",
      b: "USDC",
      pool: "0x3041cbd36888becc7bbcbc0045e3b1f144466f5f"
    }
  ],
  v3pools: [
    {
      a: "WETH",
      b: "USDC",
      fee: 100,
      pool: "0xe0554a476a092703abdb3ef35c80e0d76d32939f"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 500,
      pool: "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 3e3,
      pool: "0x8ad599c3a0ff1de082011efddc58f1908eb6e6d8"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 1e4,
      pool: "0x7bea39867e4169dbe237d55c8242a8f2fcdcc387"
    },
    {
      a: "WETH",
      b: "DAI",
      fee: 100,
      pool: "0xd8dec118e1215f02e10db846dcbbfe27d477ac19"
    },
    {
      a: "WETH",
      b: "DAI",
      fee: 500,
      pool: "0x60594a405d53811d3bc4766596efd80fd545a270"
    },
    {
      a: "WETH",
      b: "DAI",
      fee: 3e3,
      pool: "0xc2e9f25be6257c210d7adf0d4cd6e3e881ba25f8"
    },
    {
      a: "WETH",
      b: "DAI",
      fee: 1e4,
      pool: "0xa80964c5bbd1a0e95777094420555fead1a26c1e"
    },
    {
      a: "DAI",
      b: "USDC",
      fee: 100,
      pool: "0x5777d92f208679db4b9778590fa3cab3ac9e2168"
    },
    {
      a: "DAI",
      b: "USDC",
      fee: 500,
      pool: "0x6c6bc977e13df9b0de53b251522280bb72383700"
    },
    {
      a: "DAI",
      b: "USDC",
      fee: 3e3,
      pool: "0xa63b490aa077f541c9d64bfc1cc0db2a752157b5"
    },
    {
      a: "DAI",
      b: "USDC",
      fee: 1e4,
      pool: "0x6958686b6348c3d6d5f2dca3106a5c09c156873a"
    },
    {
      a: "WETH",
      b: "USDT",
      fee: 100,
      pool: "0xc7bbec68d12a0d1830360f8ec58fa599ba1b0e9b"
    },
    {
      a: "WETH",
      b: "USDT",
      fee: 500,
      pool: "0x11b815efb8f581194ae79006d24e0d814b7697f6"
    },
    {
      a: "WETH",
      b: "USDT",
      fee: 3e3,
      pool: "0x4e68ccd3e89f51c3074ca5072bbac773960dfa36"
    },
    {
      a: "WETH",
      b: "USDT",
      fee: 1e4,
      pool: "0xc5af84701f98fa483ece78af83f11b6c38aca71d"
    },
    {
      a: "USDT",
      b: "USDC",
      fee: 100,
      pool: "0x3416cf6c708da44db2624d63ea0aaef7113527c6"
    },
    {
      a: "USDT",
      b: "USDC",
      fee: 500,
      pool: "0x7858e59e0c01ea06df3af3d20ac7b0003275d4bf"
    },
    {
      a: "USDT",
      b: "USDC",
      fee: 3e3,
      pool: "0xee4cf3b78a74affa38c6a926282bcd8b5952818d"
    },
    {
      a: "USDT",
      b: "USDC",
      fee: 1e4,
      pool: "0xbb256c2f1b677e27118b0345fd2b3894d2e6d487"
    }
  ]
};

// worker.js
var AMOUNT = 10n ** 18n;
var TTL = 1e4;
var MAX_BYTES = 131072;
var PRIMARY = "https://rpc.mevblocker.io";
var FALLBACK = "https://ethereum-rpc.publicnode.com";
var memo;
var pending;
var proof;
var cooldowns = /* @__PURE__ */ new Map();
var diagnostics = [];
function word(value) {
  const n = BigInt(value);
  if (n < 0n || n >= 1n << 256n) throw new Error("Invalid ABI integer.");
  return n.toString(16).padStart(64, "0");
}
__name(word, "word");
function bytes(value) {
  const hex = value.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(hex) || hex.length % 2) throw new Error("Invalid ABI bytes.");
  return word(hex.length / 2) + hex.padEnd(Math.ceil(hex.length / 64) * 64, "0");
}
__name(bytes, "bytes");
var token = /* @__PURE__ */ __name((symbol) => chain_spec_default.tokens[symbol], "token");
function routePaths() {
  const paths = [];
  for (const middle of ["DAI", "USDT"]) for (const first of [500, 3e3]) for (const second of [100, 500]) {
    const pools = [["WETH", middle, first], [middle, "USDC", second]].map(([a, b, fee]) => chain_spec_default.v3pools.find((p) => p.a === a && p.b === b && p.fee === fee).pool);
    if (pools.includes("0x" + "0".repeat(40))) continue;
    paths.push({ middle, fees: [first, second], pools });
  }
  return paths;
}
__name(routePaths, "routePaths");
function productionCalls() {
  const calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((data) => [chain_spec_default.multicall, false, data]);
  calls.push(...Object.values(chain_spec_default.tokens).map((a) => [a, false, "0x313ce567"]));
  calls.push(...chain_spec_default.v2pairs.map((p) => [chain_spec_default.v2factory, false, "0xe6a43905" + word(token(p.a)) + word(token(p.b))]));
  for (const p of chain_spec_default.v2pairs) for (const selector of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"])
    calls.push([p.pool, false, selector]);
  calls.push(...chain_spec_default.v3pools.map((p) => [
    chain_spec_default.factory,
    false,
    "0x1698ee82" + word(token(p.a)) + word(token(p.b)) + word(p.fee)
  ]));
  calls.push(...chain_spec_default.v3pools.slice(0, 4).map((p) => [p.pool, false, "0x3850c7bd"]));
  for (const fee of chain_spec_default.fees) for (let q = 1; q <= 4; q++) calls.push([
    chain_spec_default.quoter,
    true,
    "0xc6a5026a" + word(token("WETH")) + word(token("USDC")) + word(AMOUNT * BigInt(q) / 4n) + word(fee) + word(0)
  ]);
  for (const path of routePaths()) {
    const packed = token("WETH").slice(2) + path.fees[0].toString(16).padStart(6, "0") + token(path.middle).slice(2) + path.fees[1].toString(16).padStart(6, "0") + token("USDC").slice(2);
    calls.push([chain_spec_default.quoter, true, "0xcdca1753" + word(64) + word(AMOUNT) + bytes(packed)]);
  }
  return calls;
}
__name(productionCalls, "productionCalls");
function multicallCalldata() {
  const calls = productionCalls();
  const tails = calls.map(([target, allowFailure, data]) => word(target) + word(allowFailure ? 1 : 0) + word(96) + bytes(data));
  let offset = calls.length * 32;
  const offsets = tails.map((tail) => {
    const current = word(offset);
    offset += tail.length / 2;
    return current;
  });
  return "0x82ad56cb" + word(32) + word(calls.length) + offsets.join("") + tails.join("");
}
__name(multicallCalldata, "multicallCalldata");
function decodeMulticall(result) {
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES * 2 + 2) throw new Error("Malformed RPC result.");
  const hex = result.slice(2), length = hex.length / 2;
  const read = /* @__PURE__ */ __name((offset) => {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset % 32 || offset + 32 > length)
      throw new Error("ABI word exceeds response.");
    return BigInt("0x" + hex.slice(offset * 2, offset * 2 + 64));
  }, "read");
  const bounded = /* @__PURE__ */ __name((n) => {
    if (n < 0n || n > BigInt(length)) throw new Error("ABI offset exceeds response.");
    return Number(n);
  }, "bounded");
  const count = productionCalls().length;
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw new Error("Unexpected ABI result shape.");
  const head = 64;
  let expectedOffset = count * 32;
  const rows = [];
  for (let i = 0; i < count; i++) {
    const relative = bounded(read(head + i * 32));
    if (relative !== expectedOffset) throw new Error("Noncanonical ABI tuple offset.");
    const start = head + relative, success = read(start);
    if (success !== 0n && success !== 1n) throw new Error("Invalid ABI bool.");
    if (read(start + 32) !== 64n) throw new Error("Noncanonical ABI bytes offset.");
    const size = bounded(read(start + 64)), padded = Math.ceil(size / 32) * 32;
    if (start + 96 + padded > length) throw new Error("ABI bytes exceed response.");
    const data = hex.slice((start + 96) * 2, (start + 96 + size) * 2);
    if (/[^0]/.test(hex.slice((start + 96 + size) * 2, (start + 96 + padded) * 2))) throw new Error("Nonzero ABI padding.");
    rows.push({ success: success === 1n, data });
    expectedOffset += 96 + padded;
  }
  if (head + expectedOffset !== length) throw new Error("Trailing ABI bytes.");
  return rows;
}
__name(decodeMulticall, "decodeMulticall");
function integer(row, index = 0, words = 1) {
  if (!row?.success || row.data.length !== words * 64) throw new Error("Missing contract result.");
  return BigInt("0x" + row.data.slice(index * 64, (index + 1) * 64));
}
__name(integer, "integer");
function address(row) {
  const n = integer(row);
  if (n >= 1n << 160n) throw new Error("Invalid contract address.");
  return "0x" + n.toString(16).padStart(40, "0");
}
__name(address, "address");
var decimal = /* @__PURE__ */ __name((amount) => `${amount / 1000000n}.${(amount % 1000000n).toString().padStart(6, "0")}`, "decimal");
function v2AmountOut(amount, reserveIn, reserveOut) {
  if (amount <= 0n || reserveIn <= 0n || reserveOut <= 0n) throw new Error("Invalid V2 reserves.");
  return amount * 997n * reserveOut / (reserveIn * 1000n + amount * 997n);
}
__name(v2AmountOut, "v2AmountOut");
function bestSplit(curves) {
  let best;
  let evaluated = 0;
  function visit(index, remaining, total, legs) {
    if (index === curves.length) {
      if (remaining) return;
      evaluated++;
      if (!best || total > best.amount || total === best.amount && legs.length < best.legs.length)
        best = { amount: total, legs };
      return;
    }
    const curve = curves[index];
    for (let q = 0; q <= remaining; q++) {
      const amount = q ? curve.outputs[q - 1] : 0n;
      if (amount === null || amount === void 0) continue;
      visit(index + 1, remaining - q, total + amount, q ? [...legs, {
        venue: curve.venue,
        pool: curve.pool,
        fee_ppm: curve.fee_ppm,
        amount_in_wei: (AMOUNT * BigInt(q) / 4n).toString(),
        amount_out: Number(amount)
      }] : legs);
    }
  }
  __name(visit, "visit");
  visit(0, 4, 0n, []);
  if (!best) throw new Error("No complete direct allocation.");
  return { ...best, evaluated };
}
__name(bestSplit, "bestSplit");
function multiQuote(row) {
  if (!row.success) return null;
  if (row.data.length !== 10 * 64) throw new Error("Invalid two-hop quote shape.");
  const n = /* @__PURE__ */ __name((index) => integer(row, index, 10), "n");
  if (n(1) !== 128n || n(2) !== 224n || n(4) !== 2n || n(7) !== 2n) throw new Error("Invalid two-hop array offsets.");
  const sqrt = [n(5), n(6)], crossed = [n(8), n(9)], gas = n(3), amount = n(0);
  if (sqrt.some((v) => v <= 0n || v >= 1n << 160n) || crossed.some((v) => v > 100000n) || gas <= 0n || gas > 10000000n || amount <= 0n || amount > 100000000000n) throw new Error("Invalid two-hop quote.");
  return { amount, sqrt: sqrt.map(String), crossed: crossed.map(Number), gas: Number(gas) };
}
__name(multiQuote, "multiQuote");
function answerFromResult(result, rpc, observed = Date.now()) {
  const rows = decodeMulticall(result);
  let cursor = 0;
  if (integer(rows[cursor++]) !== 1n) throw new Error("Not Ethereum mainnet.");
  const block = integer(rows[cursor++]), timestamp = integer(rows[cursor++]), parent = rows[cursor++];
  integer(parent);
  if (block < 1n || block > BigInt(Number.MAX_SAFE_INTEGER) || timestamp > 4102444800n) throw new Error("Invalid block metadata.");
  const blockMs = Number(timestamp) * 1e3;
  if (observed - blockMs > 12e4 || blockMs - observed > 3e4) throw new Error("Stale or future block.");
  chain_spec_default.decimals.forEach((expected) => {
    if (integer(rows[cursor++]) !== BigInt(expected)) throw new Error("Token decimal mismatch.");
  });
  chain_spec_default.v2pairs.forEach((p) => {
    if (address(rows[cursor++]) !== p.pool) throw new Error("V2 factory mismatch.");
  });
  const v2states = chain_spec_default.v2pairs.map((p) => {
    const row = rows[cursor++], r0 = integer(row, 0, 3), r1 = integer(row, 1, 3), updated = integer(row, 2, 3);
    const token0 = address(rows[cursor++]), token1 = address(rows[cursor++]);
    const expected = [token(p.a), token(p.b)].sort();
    if (token0 !== expected[0] || token1 !== expected[1] || r0 <= 0n || r1 <= 0n || r0 >= 1n << 112n || r1 >= 1n << 112n || updated >= 1n << 32n) throw new Error("Invalid V2 pair state.");
    return {
      ...p,
      token0,
      token1,
      reserve0: r0.toString(),
      reserve1: r1.toString(),
      block_timestamp_last: Number(updated),
      reserveIn: token(p.a) === token0 ? r0 : r1,
      reserveOut: token(p.a) === token0 ? r1 : r0
    };
  });
  chain_spec_default.v3pools.forEach((p) => {
    if (address(rows[cursor++]) !== p.pool) throw new Error("V3 factory mismatch.");
  });
  const sqrtBefore = chain_spec_default.fees.map(() => integer(rows[cursor++], 0, 7));
  const direct = chain_spec_default.fees.map((fee, i) => {
    if (sqrtBefore[i] <= 0n || sqrtBefore[i] >= 1n << 160n) throw new Error("Invalid pool price.");
    const quotes = [];
    const outputs = [];
    for (let q = 1; q <= 4; q++) {
      const row = rows[cursor++];
      if (!row.success) {
        outputs.push(null);
        quotes.push({ amount_in_wei: (AMOUNT * BigInt(q) / 4n).toString(), available: false });
        continue;
      }
      const amount2 = integer(row, 0, 4), after = integer(row, 1, 4), crossed = integer(row, 2, 4), gas = integer(row, 3, 4);
      if (amount2 <= 0n || amount2 > 100000000000n || after <= sqrtBefore[i] || after >= 1n << 160n || crossed > 100000n || gas <= 0n || gas > 10000000n) throw new Error("Invalid direct quote.");
      const ideal = AMOUNT * BigInt(q) / 4n * (1000000n - BigInt(fee)) * (1n << 192n);
      const ratio = amount2 * 1000000n * sqrtBefore[i] * sqrtBefore[i] * 10000n / ideal;
      if (ratio > 10001n) throw new Error("Quote exceeds marginal pool price.");
      outputs.push(amount2);
      quotes.push({
        amount_in_wei: (AMOUNT * BigInt(q) / 4n).toString(),
        available: true,
        amount_out: Number(amount2),
        sqrt_price_x96_after: after.toString(),
        initialized_ticks_crossed: Number(crossed),
        quote_gas_units: Number(gas),
        price_impact_excluding_fee_bps: Number(10000n - (ratio > 10000n ? 10000n : ratio))
      });
    }
    return {
      venue: "Uniswap V3",
      pool: chain_spec_default.v3pools[i].pool,
      fee_ppm: fee,
      sqrt_price_x96_before: sqrtBefore[i].toString(),
      quotes,
      outputs
    };
  });
  const candidates = [];
  direct.forEach((p) => {
    if (p.outputs[3] !== null) candidates.push({
      route_id: `v3-direct-${p.fee_ppm}`,
      venue: p.venue,
      tokens: ["WETH", "USDC"],
      pools: [p.pool],
      fees_ppm: [p.fee_ppm],
      amount_out: Number(p.outputs[3])
    });
  });
  for (const [indices, names] of [[[0], ["WETH", "USDC"]], [[1, 2], ["WETH", "DAI", "USDC"]], [[3, 4], ["WETH", "USDT", "USDC"]]]) {
    let amount2 = AMOUNT;
    for (const i of indices) amount2 = v2AmountOut(amount2, v2states[i].reserveIn, v2states[i].reserveOut);
    if (amount2 <= 0n || amount2 > 100000000000n) throw new Error("Invalid V2 route output.");
    candidates.push({
      route_id: `v2-${names.join("-").toLowerCase()}`,
      venue: "Uniswap V2",
      tokens: names,
      pools: indices.map((i) => v2states[i].pool),
      fees_ppm: indices.map(() => 3e3),
      amount_out: Number(amount2)
    });
  }
  const multi = [];
  for (const path of routePaths()) {
    const quote2 = multiQuote(rows[cursor++]);
    const record = {
      route_id: `v3-${path.middle.toLowerCase()}-${path.fees.join("-")}`,
      venue: "Uniswap V3",
      tokens: ["WETH", path.middle, "USDC"],
      pools: path.pools,
      fees_ppm: path.fees,
      available: !!quote2
    };
    if (quote2) {
      Object.assign(record, {
        amount_out: Number(quote2.amount),
        sqrt_price_x96_after: quote2.sqrt,
        initialized_ticks_crossed: quote2.crossed,
        quote_gas_units: quote2.gas
      });
      candidates.push(record);
    }
    multi.push(record);
  }
  if (cursor !== rows.length) throw new Error("Unused contract result.");
  const v2curve = {
    venue: "Uniswap V2",
    pool: v2states[0].pool,
    fee_ppm: 3e3,
    outputs: [1, 2, 3, 4].map((q) => v2AmountOut(AMOUNT * BigInt(q) / 4n, v2states[0].reserveIn, v2states[0].reserveOut))
  };
  const split = bestSplit([...direct, v2curve]);
  candidates.push({
    route_id: "direct-quarter-grid",
    venue: "Uniswap V2/V3",
    tokens: ["WETH", "USDC"],
    pools: split.legs.map((l) => l.pool),
    amount_out: Number(split.amount),
    legs: split.legs
  });
  candidates.sort((a, b) => b.amount_out - a.amount_out || a.pools.length - b.pools.length || Number(!!a.legs) - Number(!!b.legs) || a.route_id.localeCompare(b.route_id));
  const best = candidates[0], amount = BigInt(best.amount_out);
  if (amount < 100000000n || amount > 100000000000n) throw new Error("Output outside canonical range.");
  const baseline = Math.max(...direct.map((d) => Number(d.outputs[3] || 0n)));
  return {
    amount_out: best.amount_out,
    status: "ok",
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal(amount)} USDC (${best.amount_out} base units) via ${best.route_id}, the highest output in this block-pinned Uniswap V2/V3 search including DAI/USDT hops and ${split.evaluated} quarter-ETH direct allocations, before network gas.`,
    source: rpc,
    as_of: new Date(blockMs).toISOString(),
    observed_at: new Date(observed).toISOString(),
    attribution: "Ethereum public chain state; Uniswap V2/V3 and Multicall3; independent integration by zkasuran.",
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: AMOUNT.toString(),
      output_unit: "USDC base units (6 decimals)",
      block_number: Number(block),
      parent_block_hash: "0x" + parent.data,
      selected_route: best,
      best_four_direct_v3_amount_out: baseline,
      improvement_base_units: best.amount_out - baseline,
      direct_v3: direct.map(({ outputs, ...p }) => p),
      v2_states: v2states.map(({ reserveIn, reserveOut, ...p }) => p),
      multi_hop_quotes: multi,
      ranked_candidates: candidates,
      direct_split_allocations_evaluated: split.evaluated,
      scope: "Maximum gross output in a bounded search: four V3 direct pools, eight V3 two-hop paths via DAI/USDT (first fees 500/3000 ppm, second fees 100/500 ppm), three V2 paths, and quarter-ETH allocations across five independent direct pools.",
      limits: "No global-optimum proof, cross-protocol multi-hop paths, V4, RFQ, bridges or multi-hop splits; ETH must wrap 1:1 into WETH.",
      gas_note: "Pool fees and price impact are included; network gas and wrapping costs are excluded. Quoter gas is diagnostic, not transaction gas.",
      slippage_note: "Block-time quote, not executed proceeds, a guaranteed minimum, or swap calldata."
    }
  };
}
__name(answerFromResult, "answerFromResult");
async function fetchRpc(endpoint) {
  if ((cooldowns.get(endpoint) || 0) > Date.now()) throw new Error("RPC rate-limit cooldown.");
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 6500);
  try {
    const body = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: chain_spec_default.multicall, data: multicallCalldata(), gas: "0x1c9c380" }, "latest"] };
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "zkasuran-telegraph-s2-routeplus/2.0 (read-only quotes)"
      },
      body: JSON.stringify(body)
    });
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after"));
      cooldowns.set(endpoint, Date.now() + 1e3 * (Number.isFinite(seconds) && seconds > 0 ? Math.max(60, Math.min(seconds, 3600)) : 60));
    }
    if (!response.ok || !response.body) throw new Error(`RPC HTTP ${response.status}.`);
    const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0, text = "";
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error("RPC response too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const payload = JSON.parse(text);
    if (payload.jsonrpc !== "2.0" || payload.id !== 1 || payload.error)
      throw new Error(`RPC protocol failure: ${String(payload.error?.message || "invalid reply").slice(0, 160)}`);
    const answer = answerFromResult(payload.result, endpoint);
    proof = {
      source: endpoint,
      block_number: answer.readings.block_number,
      observed_at: answer.observed_at,
      request: body,
      raw_response: text
    };
    return answer;
  } catch (error) {
    diagnostics.push({ source: endpoint, observed_at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(error.message).slice(0, 200) });
    if (diagnostics.length > 8) diagnostics.shift();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchRpc, "fetchRpc");
async function quote() {
  if (memo && Date.now() - memo.cachedAt < TTL) return memo.answer;
  if (pending) return pending;
  pending = (async () => {
    let answer;
    try {
      answer = await fetchRpc(PRIMARY);
    } catch (primaryError) {
      try {
        answer = await fetchRpc(FALLBACK);
      } catch (fallbackError) {
        throw new Error(`Primary: ${primaryError.message}; fallback: ${fallbackError.message}`);
      }
    }
    memo = { cachedAt: Date.now(), answer };
    return answer;
  })();
  try {
    return await pending;
  } finally {
    pending = void 0;
  }
}
__name(quote, "quote");
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff"
  } });
}
__name(json, "json");
function unavailable(code, message, status = 200) {
  return json({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null }, status);
}
__name(unavailable, "unavailable");
var worker_default = {
  async fetch(request) {
    if (request.url.length > 2048) return unavailable("invalid_request", "Request URL exceeds 2048 bytes.", 400);
    const url = new URL(request.url);
    if (request.method !== "GET") return unavailable("invalid_method", "Use GET.", 405);
    if (url.pathname === "/health") return json({ status: "ok", intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL", version: "2.0.0" });
    if (url.pathname === "/__last") return json({ source_failures: diagnostics });
    if (url.pathname === "/proof") {
      if (!proof || url.searchParams.get("block") !== String(proof.block_number))
        return unavailable("proof_expired", "The requested block is not retained in this isolate.", 404);
      return json(proof);
    }
    if (url.pathname !== "/route") return unavailable("not_found", "Unknown route.", 404);
    if ([...url.searchParams.keys()].some((k) => k !== "pair") || url.searchParams.getAll("pair").length > 1)
      return unavailable("invalid_request", "Send only one pair parameter.", 400);
    const pair = url.searchParams.get("pair");
    if (pair !== null && pair !== "ETH/USDC" && pair !== "{pair}")
      return unavailable("unsupported_pair", "This intent sells exactly 1 ETH for Ethereum USDC.", 400);
    try {
      return json(await quote());
    } catch (error) {
      return unavailable("source_unavailable", `Current route quote unavailable: ${String(error.message).slice(0, 240)}`);
    }
  }
};
export {
  chain_spec_default as SPEC,
  answerFromResult,
  bestSplit,
  decodeMulticall,
  worker_default as default,
  multicallCalldata,
  productionCalls,
  routePaths,
  v2AmountOut
};
//# sourceMappingURL=worker.js.map
