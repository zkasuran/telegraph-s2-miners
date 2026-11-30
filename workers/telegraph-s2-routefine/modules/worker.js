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
      pool: "0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc",
      factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
      venue: "Uniswap V2"
    },
    {
      a: "WETH",
      b: "DAI",
      pool: "0xa478c2975ab1ea89e8196811f51a7b7ade33eb11",
      factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
      venue: "Uniswap V2"
    },
    {
      a: "DAI",
      b: "USDC",
      pool: "0xae461ca67b15dc8dc81ce7615e0320da1a9ab8d5",
      factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
      venue: "Uniswap V2"
    },
    {
      a: "WETH",
      b: "USDT",
      pool: "0x0d4a11d5eeaac28ec3f61d100daf4d40471f1852",
      factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
      venue: "Uniswap V2"
    },
    {
      a: "USDT",
      b: "USDC",
      pool: "0x3041cbd36888becc7bbcbc0045e3b1f144466f5f",
      factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f",
      venue: "Uniswap V2"
    },
    {
      a: "WETH",
      b: "USDC",
      pool: "0x397ff1542f962076d0bfe58ea045ffa2d347aca0",
      factory: "0xc0aee478e3658e2610c5f7a4a2e1777ce9e4f2ac",
      venue: "Sushi V2"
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
  ],
  pancakepools: [
    {
      a: "WETH",
      b: "USDC",
      fee: 100,
      pool: "0x1445f32d1a74872ba41f3d8cf4022e9996120b31",
      factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865",
      quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997",
      venue: "Pancake V3"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 500,
      pool: "0x1ac1a8feaaea1900c4166deeed0c11cc10669d36",
      factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865",
      quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997",
      venue: "Pancake V3"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 2500,
      pool: "0x19ac5f80ec17497d0e585b953100e6d18c330040",
      factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865",
      quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997",
      venue: "Pancake V3"
    },
    {
      a: "WETH",
      b: "USDC",
      fee: 1e4,
      pool: "0xbaa22bc3b7d9ed30a3b1ddbc6446ac397a4c80a4",
      factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865",
      quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997",
      venue: "Pancake V3"
    }
  ]
};

// worker.js
var AMOUNT = 10n ** 18n;
var SIZES = Array.from({ length: 20 }, (_, i) => AMOUNT * BigInt(i + 1) / 20n);
function quoteSizes(p) {
  if (p.b === "USDC" && (p.fee === 100 || p.fee === 500 && !p.quoter)) return SIZES;
  return [...SIZES.filter((_, i) => i % 2 === 1), AMOUNT / 4n, AMOUNT * 3n / 4n];
}
__name(quoteSizes, "quoteSizes");
var MAX_BYTES = 262144;
var TTL = 3e4;
var PRIMARY = "https://rpc.mevblocker.io";
var FALLBACK = "https://ethereum-rpc.publicnode.com";
var memo;
var pending;
var proof;
var cooldowns = /* @__PURE__ */ new Map();
var diagnostics = [];
var token = /* @__PURE__ */ __name((s) => chain_spec_default.tokens[s], "token");
function word(v) {
  const n = BigInt(v);
  if (n < 0n || n >= 1n << 256n) throw Error("Invalid ABI integer.");
  return n.toString(16).padStart(64, "0");
}
__name(word, "word");
function bytes(v) {
  const h = v.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(h) || h.length % 2) throw Error("Invalid ABI bytes.");
  return word(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0");
}
__name(bytes, "bytes");
function curvePools() {
  return [...chain_spec_default.v3pools.slice(0, 4), ...chain_spec_default.v3pools.filter((p) => p.a === "WETH" && ["DAI", "USDT"].includes(p.b) && [500, 3e3].includes(p.fee)), ...chain_spec_default.pancakepools];
}
__name(curvePools, "curvePools");
function routePaths() {
  const paths = [];
  for (const middle of ["DAI", "USDT"]) for (const first of [500, 3e3]) for (const second of [100, 500])
    paths.push({ middle, fees: [first, second], pools: [["WETH", middle, first], [middle, "USDC", second]].map(([a, b, f]) => chain_spec_default.v3pools.find((p) => p.a === a && p.b === b && p.fee === f).pool) });
  return paths;
}
__name(routePaths, "routePaths");
function productionCalls() {
  const calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((s) => [chain_spec_default.multicall, false, s]);
  calls.push(...Object.values(chain_spec_default.tokens).map((a) => [a, false, "0x313ce567"]));
  calls.push(...chain_spec_default.v2pairs.map((p) => [p.factory, false, "0xe6a43905" + word(token(p.a)) + word(token(p.b))]));
  for (const p of chain_spec_default.v2pairs) for (const s of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"]) calls.push([p.pool, false, s]);
  calls.push(...chain_spec_default.v3pools.map((p) => [chain_spec_default.factory, false, "0x1698ee82" + word(token(p.a)) + word(token(p.b)) + word(p.fee)]));
  calls.push(...chain_spec_default.pancakepools.map((p) => [p.factory, false, "0x1698ee82" + word(token(p.a)) + word(token(p.b)) + word(p.fee)]));
  for (const p of curvePools()) for (const size of quoteSizes(p))
    calls.push([p.quoter ?? chain_spec_default.quoter, true, "0xc6a5026a" + word(token("WETH")) + word(token(p.b)) + word(size) + word(p.fee) + word(0)]);
  for (const p of routePaths()) {
    const packed = token("WETH").slice(2) + p.fees[0].toString(16).padStart(6, "0") + token(p.middle).slice(2) + p.fees[1].toString(16).padStart(6, "0") + token("USDC").slice(2);
    calls.push([chain_spec_default.quoter, true, "0xcdca1753" + word(64) + word(AMOUNT) + bytes(packed)]);
  }
  return calls;
}
__name(productionCalls, "productionCalls");
var CALLS = productionCalls();
function multicallCalldata() {
  const tails = CALLS.map(([a, fail, data]) => word(a) + word(fail ? 1 : 0) + word(96) + bytes(data));
  let offset = tails.length * 32;
  const offsets = tails.map((t) => {
    const w = word(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word(32) + word(tails.length) + offsets.join("") + tails.join("");
}
__name(multicallCalldata, "multicallCalldata");
var CALLDATA = multicallCalldata();
function decodeMulticall(result) {
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES * 2 + 2) throw Error("Malformed RPC result.");
  const h = result.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name((o) => {
    if (!Number.isSafeInteger(o) || o < 0 || o % 32 || o + 32 > length) throw Error("ABI word exceeds response.");
    return BigInt("0x" + h.slice(o * 2, o * 2 + 64));
  }, "read");
  const bounded = /* @__PURE__ */ __name((n) => {
    if (n < 0n || n > BigInt(length)) throw Error("ABI offset exceeds response.");
    return Number(n);
  }, "bounded");
  const count = CALLS.length;
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw Error("Unexpected ABI shape.");
  const rows = [];
  let expected = count * 32;
  for (let i = 0; i < count; i++) {
    const relative = bounded(read(64 + i * 32));
    if (relative !== expected) throw Error("Noncanonical tuple offset.");
    const start = 64 + relative, success = read(start), size = bounded(read(start + 64)), padded = Math.ceil(size / 32) * 32;
    if (success !== 0n && success !== 1n || read(start + 32) !== 64n || start + 96 + padded > length) throw Error("Malformed ABI tuple.");
    if (/[^0]/.test(h.slice((start + 96 + size) * 2, (start + 96 + padded) * 2))) throw Error("Nonzero ABI padding.");
    rows.push({ success: success === 1n, data: h.slice((start + 96) * 2, (start + 96 + size) * 2) });
    expected += 96 + padded;
  }
  if (64 + expected !== length) throw Error("Trailing ABI bytes.");
  return rows;
}
__name(decodeMulticall, "decodeMulticall");
function integer(row, index = 0, words = 1) {
  if (!row?.success || row.data.length !== words * 64) throw Error("Missing contract result.");
  return BigInt("0x" + row.data.slice(index * 64, (index + 1) * 64));
}
__name(integer, "integer");
function address(row) {
  const n = integer(row);
  if (n >= 1n << 160n) throw Error("Invalid address.");
  return "0x" + n.toString(16).padStart(40, "0");
}
__name(address, "address");
function v2AmountOut(amount, reserveIn, reserveOut) {
  if (amount < 0n || reserveIn <= 0n || reserveOut <= 0n) throw Error("Invalid V2 input.");
  return amount * 997n * reserveOut / (reserveIn * 1000n + amount * 997n);
}
__name(v2AmountOut, "v2AmountOut");
function refineV2Pair(first, second, total, units) {
  if (total === 0n) return { amount: 0n, legs: [] };
  // Search the smooth constant-product objective by exact derivative comparison.
  // Then evaluate real integer-fee outputs; never interpolate a V3 quote.
  const k1 = first.reserveIn * first.reserveOut;
  const k2 = second.reserveIn * second.reserveOut;
  let lo = 0n, hi = total;
  while (lo < hi) {
    const x = (lo + hi) / 2n;
    const d1 = 1000n * first.reserveIn + 997n * x;
    const d2 = 1000n * second.reserveIn + 997n * (total - x);
    if (k1 * d2 * d2 > k2 * d1 * d1) lo = x + 1n;
    else hi = x;
  }
  const allocations = new Set([0n, total]);
  for (let delta = -8n; delta <= 8n; delta++) {
    const x = lo + delta;
    if (x >= 0n && x <= total) allocations.add(x);
  }
  // Retain every old grid allocation, including endpoint routes.
  const step = AMOUNT / BigInt(units);
  for (let x = 0n; x <= total; x += step) allocations.add(x);
  let best = null;
  for (const x of allocations) {
    const y = total - x;
    const out1 = v2AmountOut(x, first.reserveIn, first.reserveOut);
    const out2 = v2AmountOut(y, second.reserveIn, second.reserveOut);
    const legs = [];
    if (x > 0n) legs.push(leg(first, x, out1, "Uniswap V2"));
    if (y > 0n) legs.push(leg(second, y, out2, "Uniswap V2"));
    const amount = out1 + out2;
    if (!best || amount > best.amount || amount === best.amount && legs.length < best.legs.length) best = { amount, legs };
  }
  return best;
}
function solve(curves, units) {
  let states = Array(units + 1).fill(null);
  states[0] = { amount: 0n, legs: [] };
  for (const curve of curves) {
    const next = Array(units + 1).fill(null);
    for (let total = 0; total <= units; total++) for (let q = 0; q <= total; q++) {
      const prev = states[total - q], value = curve[q];
      if (!prev || !value) continue;
      const amount = prev.amount + value.amount, legs = [...prev.legs, ...value.legs];
      if (!next[total] || amount > next[total].amount || amount === next[total].amount && legs.length < next[total].legs.length) next[total] = { amount, legs };
    }
    states = next;
  }
  return states;
}
__name(solve, "solve");
function leg(p, amountIn, amountOut, venue = "Uniswap V3", step = 1) {
  return { pool: p.pool, venue: p.venue ?? venue, fee_ppm: p.fee ?? 3e3, token_in: p.a, token_out: p.b, amount_in: amountIn.toString(), amount_out: amountOut.toString(), step };
}
__name(leg, "leg");
function multiQuote(row) {
  if (!row.success) return null;
  const n = /* @__PURE__ */ __name((i) => integer(row, i, 10), "n");
  if (n(1) !== 128n || n(2) !== 224n || n(4) !== 2n || n(7) !== 2n) throw Error("Invalid multi-hop ABI.");
  if (n(0) <= 0n || n(0) > 100000000000n || n(3) <= 0n || n(3) > 10000000n || [n(5), n(6)].some((s) => s <= 0n || s >= 1n << 160n) || [n(8), n(9)].some((t) => t > 100000n)) throw Error("Invalid multi-hop quote.");
  return { amount_out: Number(n(0)), sqrt_price_x96_after: [String(n(5)), String(n(6))], initialized_ticks_crossed: [Number(n(8)), Number(n(9))], quote_gas_units: Number(n(3)) };
}
__name(multiQuote, "multiQuote");
function answerFromResult(result, rpc, observed = Date.now()) {
  const rows = decodeMulticall(result);
  let c = 0;
  if (integer(rows[c++]) !== 1n) throw Error("Not mainnet.");
  const block = integer(rows[c++]), timestamp = integer(rows[c++]), parent = rows[c++];
  integer(parent);
  if (block < 1n || block > BigInt(Number.MAX_SAFE_INTEGER) || timestamp > 4102444800n) throw Error("Invalid block metadata.");
  const blockMs = Number(timestamp) * 1e3;
  if (observed - blockMs > 12e4 || blockMs - observed > 3e4) throw Error("Stale or future block.");
  chain_spec_default.decimals.forEach((d) => {
    if (integer(rows[c++]) !== BigInt(d)) throw Error("Decimal mismatch.");
  });
  chain_spec_default.v2pairs.forEach((p) => {
    if (address(rows[c++]) !== p.pool) throw Error("V2 factory mismatch.");
  });
  const reserves = chain_spec_default.v2pairs.map((p) => {
    const row = rows[c++], r0 = integer(row, 0, 3), r1 = integer(row, 1, 3), updated = integer(row, 2, 3), t0 = address(rows[c++]), t1 = address(rows[c++]);
    if ([t0, t1].join() !== [token(p.a), token(p.b)].sort().join() || r0 <= 0n || r1 <= 0n || r0 >= 1n << 112n || r1 >= 1n << 112n || updated >= 1n << 32n) throw Error("Invalid V2 state.");
    return { ...p, reserveIn: token(p.a) === t0 ? r0 : r1, reserveOut: token(p.a) === t0 ? r1 : r0 };
  });
  chain_spec_default.v3pools.forEach((p) => {
    if (address(rows[c++]) !== p.pool) throw Error("V3 factory mismatch.");
  });
  chain_spec_default.pancakepools.forEach((p) => {
    if (address(rows[c++]) !== p.pool) throw Error("Pancake factory mismatch.");
  });
  const curves = curvePools().map((p) => ({ ...p, quotes: quoteSizes(p).map((size) => {
    const row = rows[c++];
    if (!row.success) return { amount_in_wei: size.toString(), available: false };
    const amount2 = integer(row, 0, 4), sqrt = integer(row, 1, 4), ticks = integer(row, 2, 4), gas = integer(row, 3, 4);
    const bound = 100000n * 10n ** BigInt(chain_spec_default.decimals[Object.keys(chain_spec_default.tokens).indexOf(p.b)]);
    if (amount2 <= 0n || amount2 > bound || sqrt <= 0n || sqrt >= 1n << 160n || ticks > 100000n || gas <= 0n || gas > 10000000n) throw Error("Invalid single quote.");
    return { amount_in_wei: size.toString(), available: true, amount_out: amount2.toString(), sqrt_price_x96_after: sqrt.toString(), initialized_ticks_crossed: Number(ticks), quote_gas_units: Number(gas) };
  }) }));
  const candidates = [];
  const add = /* @__PURE__ */ __name((id, r) => {
    if (r) candidates.push({ route_id: id, amount_out: Number(r.amount), legs: r.legs });
  }, "add");
  for (const p of curves.slice(0, 4)) {
    const q = p.quotes.find((q2) => q2.amount_in_wei === AMOUNT.toString());
    if (q.available) add(`v3-direct-${p.fee}`, { amount: BigInt(q.amount_out), legs: [leg(p, AMOUNT, BigInt(q.amount_out))] });
  }
  for (const [id, indices] of [["v2-direct", [0]], ["v2-dai", [1, 2]], ["v2-usdt", [3, 4]]]) {
    let amount2 = AMOUNT;
    const legs = indices.map((idx, i) => {
      const p = reserves[idx], out = v2AmountOut(amount2, p.reserveIn, p.reserveOut), l = leg(p, amount2, out, "Uniswap V2", i + 1);
      amount2 = out;
      return l;
    });
    add(id, { amount: amount2, legs });
  }
  const multi = routePaths().map((p) => {
    const q = multiQuote(rows[c++]), r = { route_id: `v3-${p.middle.toLowerCase()}-${p.fees.join("-")}`, ...p, available: !!q, ...q };
    if (q) candidates.push({ ...r });
    return r;
  });
  if (c !== rows.length) throw Error("Unused contract result.");
  const curveFor = /* @__PURE__ */ __name((p, units) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT * BigInt(q) / BigInt(units), r = p.quotes.find((r2) => r2.amount_in_wei === size.toString());
    return r?.available ? { amount: BigInt(r.amount_out), legs: [leg(p, size, BigInt(r.amount_out))] } : null;
  }), "curveFor");
  const v2curve = /* @__PURE__ */ __name((p, units) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT * BigInt(q) / BigInt(units), amount2 = v2AmountOut(size, p.reserveIn, p.reserveOut);
    return { amount: amount2, legs: [leg(p, size, amount2, "Uniswap V2")] };
  }), "v2curve");
  add("direct-quarter-grid", solve([...curves.slice(0, 4).map((p) => curveFor(p, 4)), v2curve(reserves[0], 4)], 4)[4]);
  const routeplus = Math.max(...candidates.map((x) => x.amount_out));
  const sushi = reserves[5], sushiOut = v2AmountOut(AMOUNT, sushi.reserveIn, sushi.reserveOut);
  add("sushi-direct", { amount: sushiOut, legs: [leg(sushi, AMOUNT, sushiOut)] });
  for (const p of curves.slice(8)) {
    const q = p.quotes.find((q2) => q2.amount_in_wei === AMOUNT.toString());
    if (q.available) add(`pancake-direct-${p.fee}`, { amount: BigInt(q.amount_out), legs: [leg(p, AMOUNT, BigInt(q.amount_out))] });
  }
  const grid = /* @__PURE__ */ __name((units, refine = false) => {
    const directV2 = refine ? [Array.from({ length: units + 1 }, (_, q) => refineV2Pair(reserves[0], sushi, AMOUNT * BigInt(q) / BigInt(units), units))]
      : [v2curve(reserves[0], units), v2curve(sushi, units)];
    const groups = [...curves.slice(0, 4).map((p) => curveFor(p, units)), ...directV2, ...curves.slice(8).map((p) => curveFor(p, units))];
    for (const [mid, first, second] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      const bestHub = solve([...curves.filter((p2) => p2.b === mid).map((p2) => curveFor(p2, units)), v2curve(reserves[first], units)], units), p = reserves[second];
      groups.push(bestHub.map((r) => {
        if (!r || !r.amount) return r;
        const amount2 = v2AmountOut(r.amount, p.reserveIn, p.reserveOut);
        return { amount: amount2, legs: [...r.legs, leg(p, r.amount, amount2, "Uniswap V2", 2)] };
      }));
    }
    return solve(groups, units)[units];
  }, "grid");
  add("mixed-tenth-grid", grid(10));
  const baseline = Math.max(...candidates.map((x) => x.amount_out));
  add("mixed-twentieth-grid", grid(20));
  const previousVersionBest = Math.max(...candidates.map((x) => x.amount_out));
  add("mixed-v2-refined-twentieth-grid", grid(20, true));
  // Give an identical economic route its concrete path name, rather than a grid name.
  const routeIdentity = (r) => r.legs ? JSON.stringify(r.legs.map((l) => [l.pool, l.amount_in, l.amount_out, l.step]).sort()) : r.route_id;
  candidates.sort((a, b) => Number(a.route_id.includes("grid")) - Number(b.route_id.includes("grid")) || a.route_id.localeCompare(b.route_id));
  const seenRoutes = new Set();
  const uniqueCandidates = candidates.filter((r) => {
    const key = routeIdentity(r);
    if (seenRoutes.has(key)) return false;
    seenRoutes.add(key);
    return true;
  });
  uniqueCandidates.sort((a, b) => b.amount_out - a.amount_out || (a.legs?.length ?? 2) - (b.legs?.length ?? 2) || a.route_id.localeCompare(b.route_id));
  const best = uniqueCandidates[0];
  if (!best || !Number.isSafeInteger(best.amount_out) || best.amount_out < 1e8 || best.amount_out > 1e11) throw Error("Output outside canonical range.");
  const amount = BigInt(best.amount_out), decimal = `${amount / 1000000n}.${(amount % 1000000n).toString().padStart(6, "0")}`;
  const next = uniqueCandidates[1];
  const selectedPools = best.legs?.map((l) => l.pool) ?? best.pools;
  const feePpm = best.legs?.map((l) => l.fee_ppm) ?? best.fees;
  const venues = [...new Set(best.legs?.map((l) => l.venue) ?? ["Uniswap V3"])];
  const margin = next ? best.amount_out - next.amount_out : null;
  const feeDescription = feePpm.map((f) => `${f} ppm (${f / 10000}%)`).join(", ");
  return {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Sell exactly 1 ETH (wrapped 1:1 to WETH) for ${decimal} USDC (${best.amount_out} USDC base units) on Ethereum at block ${block}. Best observed route: ${best.route_id} via ${venues.join(" / ")}; pool fee tiers ${feeDescription}. Quotes already include pool fees and price impact: do not deduct the fees a second time. ${next ? `It exceeds the next distinct tested route ${next.route_id} by ${margin} USDC base units. ` : ""}Network gas and wrapping costs are excluded and transaction gas was not estimated; this is a bounded gross-output comparison, not a global or gas-adjusted optimum or an execution guarantee.`,
    source: rpc,
    as_of: new Date(blockMs).toISOString(),
    observed_at: new Date(observed).toISOString(),
    execution: {
      chain_id: 1,
      amount_in_wei: AMOUNT.toString(),
      amount_out_unit: "USDC base units (6 decimals)",
      route_id: best.route_id,
      venues,
      pools: selectedPools,
      pool_fee_ppm_per_leg: feePpm,
      pool_fees_included: true,
      price_impact_included: true,
      network_gas_included: false,
      transaction_gas_estimated: false,
      allocation_refinement: {
        method: "Two direct V2 pools: exact smooth derivative root plus nearby integer-wei and all old grid candidates; V3 sizes unchanged.",
        prior_version_amount_out: previousVersionBest,
        improvement_base_units: best.amount_out - previousVersionBest,
        global_integer_optimum_claimed: false
      },
      next_distinct_route: next ? { route_id: next.route_id, amount_out: next.amount_out, difference_base_units: margin } : null
    },
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: AMOUNT.toString(),
      block_number: Number(block),
      parent_block_hash: "0x" + parent.data,
      selected_route: best,
      ranked_candidates: uniqueCandidates,
      v3_curves: curves,
      multi_hop_quotes: multi,
      v2_states: reserves.map(({ reserveIn, reserveOut, ...p }) => ({ ...p, reserve_in: reserveIn.toString(), reserve_out: reserveOut.toString() })),
      baseline_routeplus_amount_out: routeplus,
      baseline_routegrid_amount_out: baseline,
      baseline_routefine_v4_1_2_amount_out: previousVersionBest,
      improvement_base_units: best.amount_out - baseline,
      scope: "Ten direct pools, eight Uniswap V3 DAI/USDT two-hop paths, three Uniswap V2 paths, quarter-ETH direct allocations and retained tenth-ETH splits. The finer 0.05-ETH grid has all V2 sizes, refined Uniswap V3 100/500 ppm and Pancake V3 100 ppm curves, and retained tenth/quarter sizes on other V3 pools. Direct V2 allocations additionally test the exact smooth equal-marginal root and nearby integer wei, with integer fee/output rounding and all previous grid routes retained. Every pool is used at most once per split; shared hub inputs are aggregated.",
      limits: "Bounded maximum, not global optimum. No V4, RFQ, extra DEXs, bridges, V2-to-V3 hub branches or V3-to-V3 splits. Wrap ETH 1:1 to WETH. Network gas, wrapping and execution calldata excluded; Quoter gas is not transaction gas. Block-time quote, not executed proceeds or guaranteed minimum."
    }
  };
}
__name(answerFromResult, "answerFromResult");
async function fetchRpc(endpoint, blockTag = "latest", expectedResult = null) {
  if ((cooldowns.get(endpoint) || 0) > Date.now()) throw Error("RPC cooldown.");
   const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
  try {
    const request = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: chain_spec_default.multicall, data: CALLDATA, gas: "0x1c9c380" }, blockTag] };
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal: controller.signal,
      headers: { "content-type": "application/json", accept: "application/json", "user-agent": "zkasuran-telegraph-s2-routefine/4.1 (independent public read-only quote verification)" },
      body: JSON.stringify(request)
    });
    if (response.status === 429) {
      const retry = Number(response.headers.get("retry-after"));
      cooldowns.set(endpoint, Date.now() + 1e3 * (Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60));
    }
    if (!response.ok || !response.body) throw Error(`RPC HTTP ${response.status}.`);
    const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0, text = "";
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw Error("RPC body too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const payload = JSON.parse(text);
    if (payload.jsonrpc !== "2.0" || payload.id !== 1 || payload.error) throw Error(`RPC failure: ${String(payload.error?.message || "invalid reply").slice(0, 120)}`);
    if (expectedResult !== null && payload.result?.toLowerCase() !== expectedResult.toLowerCase()) {
      const mismatch = Error("Independent RPC results disagree at the pinned block.");
      mismatch.code = "verification_mismatch";
      throw mismatch;
    }
    const answer = answerFromResult(payload.result, endpoint);
    if (blockTag !== "latest" && BigInt(blockTag) !== BigInt(answer.readings.block_number)) throw Error("RPC ignored the pinned block.");
    const evidence = { source: endpoint, block_number: answer.readings.block_number, observed_at: answer.observed_at, request, raw_response: text, result: payload.result };
    return { answer, evidence };
  } catch (e) {
    diagnostics.push({ source: endpoint, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(e.message).slice(0, 200) });
    if (diagnostics.length > 8) diagnostics.shift();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchRpc, "fetchRpc");
async function verifiedQuote(blockTag = "latest") {
    let captured;
    try {
      captured = await fetchRpc(PRIMARY, blockTag);
    } catch (e) {
      captured = await fetchRpc(FALLBACK, blockTag);
    }
    const { answer, evidence: primaryProof } = captured;
    const verifier = answer.source === PRIMARY ? FALLBACK : PRIMARY;
    const pinnedBlock = "0x" + answer.readings.block_number.toString(16);
    let verificationProof;
    try {
      ({ evidence: verificationProof } = await fetchRpc(verifier, pinnedBlock, primaryProof.result));
    } catch (e) {
      if (e.code === "verification_mismatch") throw e;
      // An unreachable verifier is not evidence of agreement or disagreement.
      // Keep the independently unconfirmed, validated source quote available and explicit.
      const reason = String(e.message).slice(0, 200);
      answer.verification = { status: "unavailable", sources: [answer.source], attempted_source: verifier,
        block_number: answer.readings.block_number, compared_contract_results: 0,
        reason, independently_confirmed: false, block_hash_verified: false };
      answer.summary += ` Quote validated from ${answer.source}; independent confirmation unavailable (${reason}).`;
      primaryProof.verification = { status: "unavailable", source: verifier, reason };
      return { answer, evidence: primaryProof };
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(primaryProof.result.toLowerCase()));
    const resultSha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    answer.verification = {
      status: "agreed",
      sources: [answer.source, verifier],
      block_number: answer.readings.block_number,
      parent_block_hash: answer.readings.parent_block_hash,
      compared_contract_results: CALLS.length,
      comparison: "Exact eth_call result bytes at the same block number, including block timestamp, parent hash, token decimals, factory identities, pool states and quotes.",
      result_sha256: resultSha256,
      result_sha256_encoding: "UTF-8 lowercase 0x-prefixed result hex",
      block_hash_verified: false
    };
    answer.summary += ` Two independent RPC operators agree on all ${CALLS.length} contract results at this block.`;
    primaryProof.verification = { source: verifier, request: verificationProof.request, raw_response: verificationProof.raw_response, result_sha256: resultSha256 };
    return { answer, evidence: primaryProof };
}
async function quote() {
  if (memo && Date.now() - memo.at < TTL) return memo.answer;
  if (pending) return pending;
  pending = (async () => {
    const { answer, evidence } = await verifiedQuote();
    proof = evidence;
    memo = { at: Date.now(), answer };
    return answer;
  })();
  try {
    return await pending;
  } finally {
    pending = void 0;
  }
}
__name(quote, "quote");
var json = /* @__PURE__ */ __name((body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store", "x-content-type-options": "nosniff" } }), "json");
var error = /* @__PURE__ */ __name((code, message, status = 200) => json({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null }, status), "error");
var worker_default = { async fetch(request, env, ctx) {
  if (request.url.length > 2048) return error("invalid_request", "URL too long.", 400);
  const url = new URL(request.url);
  if (request.method !== "GET") return error("invalid_method", "Use GET.", 405);
  if (url.pathname === "/health") return json({ status: "ok", intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL", version: "4.2.0" });
  if (url.pathname === "/__last") return json({ source_failures: diagnostics });
  if (url.pathname === "/proof") {
    const requestedBlock = url.searchParams.get("block");
    if (!/^\d{1,12}$/.test(requestedBlock || "")) return error("invalid_request", "Send a decimal block number.", 400);
    if (proof && requestedBlock === String(proof.block_number) && proof.verification) return json(proof);
    try {
      // A cold isolate can reconstruct recent evidence instead of losing it entirely.
      // Freshness validation still rejects a block older than two minutes.
      const { evidence } = await verifiedQuote("0x" + BigInt(requestedBlock).toString(16));
      return json(evidence);
    } catch (e) {
      return error("source_unavailable", String(e.message).slice(0, 200), 503);
    }
  }
  if (url.pathname !== "/route") return error("not_found", "Unknown route.", 404);
  if ([...url.searchParams.keys()].some((k) => k !== "pair") || url.searchParams.getAll("pair").length > 1) return error("invalid_request", "Send one pair parameter.", 400);
  if (![null, "ETH/USDC", "{pair}"].includes(url.searchParams.get("pair"))) return error("unsupported_pair", "Exactly 1 ETH into Ethereum USDC only.", 400);
  try {
    // Cache successful source-backed quotes with their explicit confirmation state.
    // Cloudflare's per-colo cache shares evidence across isolates without extra RPC reads.
    const edge = typeof caches !== "undefined" ? caches.default : null;
    const cacheKey = new Request(`${url.origin}/__audited_route_v4_2_0`);
    if (edge) {
      try {
        const hit = await edge.match(cacheKey);
        if (hit) {
          const cached = await hit.json();
          const age = Date.now() - Date.parse(cached.as_of);
          if (cached.status === "ok" && ["agreed", "unavailable"].includes(cached.verification?.status) && Number.isFinite(age) && age >= -30000 && age <= 60000) return json(cached);
        }
      } catch (e) {
        // Cache availability does not replace independent source verification.
      }
    }
    const answer = await quote();
    if (edge) {
      const put = edge.put(cacheKey, new Response(JSON.stringify(answer), { headers: { "content-type": "application/json", "cache-control": "public, max-age=30" } })).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(put);
      else await put;
    }
    return json(answer);
  } catch (e) {
    return error("source_unavailable", `Current quote unavailable: ${String(e.message).slice(0, 200)}`, 503);
  }
} };
export {
  AMOUNT,
  SIZES,
  chain_spec_default as SPEC,
  answerFromResult,
  curvePools,
  decodeMulticall,
  worker_default as default,
  multicallCalldata,
  productionCalls,
  quoteSizes,
  routePaths,
  refineV2Pair,
  solve,
  v2AmountOut
};
//# sourceMappingURL=worker.js.map
