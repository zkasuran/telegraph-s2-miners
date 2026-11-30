var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g6/out/bundle/worker.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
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
var AMOUNT = 10n ** 18n;
var SIZES = Array.from({ length: 20 }, (_, i) => AMOUNT * BigInt(i + 1) / 20n);
function quoteSizes(p) {
  if (p.b === "USDC" && (p.fee === 100 || p.fee === 500 && !p.quoter)) return SIZES;
  return [...SIZES.filter((_, i) => i % 2 === 1), AMOUNT / 4n, AMOUNT * 3n / 4n];
}
__name(quoteSizes, "quoteSizes");
__name2(quoteSizes, "quoteSizes");
var MAX_BYTES = 262144;
var token = /* @__PURE__ */ __name2((s) => chain_spec_default.tokens[s], "token");
function word(v) {
  const n = BigInt(v);
  if (n < 0n || n >= 1n << 256n) throw Error("Invalid ABI integer.");
  return n.toString(16).padStart(64, "0");
}
__name(word, "word");
__name2(word, "word");
function bytes(v) {
  const h = v.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(h) || h.length % 2) throw Error("Invalid ABI bytes.");
  return word(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0");
}
__name(bytes, "bytes");
__name2(bytes, "bytes");
function curvePools() {
  return [...chain_spec_default.v3pools.slice(0, 4), ...chain_spec_default.v3pools.filter((p) => p.a === "WETH" && ["DAI", "USDT"].includes(p.b) && [500, 3e3].includes(p.fee)), ...chain_spec_default.pancakepools];
}
__name(curvePools, "curvePools");
__name2(curvePools, "curvePools");
function routePaths() {
  const paths = [];
  for (const middle of ["DAI", "USDT"]) for (const first of [500, 3e3]) for (const second of [100, 500])
    paths.push({ middle, fees: [first, second], pools: [["WETH", middle, first], [middle, "USDC", second]].map(([a, b, f]) => chain_spec_default.v3pools.find((p) => p.a === a && p.b === b && p.fee === f).pool) });
  return paths;
}
__name(routePaths, "routePaths");
__name2(routePaths, "routePaths");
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
__name2(productionCalls, "productionCalls");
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
__name2(multicallCalldata, "multicallCalldata");
var CALLDATA = multicallCalldata();
function decodeMulticall(result) {
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES * 2 + 2) throw Error("Malformed RPC result.");
  const h = result.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name2((o) => {
    if (!Number.isSafeInteger(o) || o < 0 || o % 32 || o + 32 > length) throw Error("ABI word exceeds response.");
    return BigInt("0x" + h.slice(o * 2, o * 2 + 64));
  }, "read");
  const bounded = /* @__PURE__ */ __name2((n) => {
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
__name2(decodeMulticall, "decodeMulticall");
function integer(row, index = 0, words = 1) {
  if (!row?.success || row.data.length !== words * 64) throw Error("Missing contract result.");
  return BigInt("0x" + row.data.slice(index * 64, (index + 1) * 64));
}
__name(integer, "integer");
__name2(integer, "integer");
function address(row) {
  const n = integer(row);
  if (n >= 1n << 160n) throw Error("Invalid address.");
  return "0x" + n.toString(16).padStart(40, "0");
}
__name(address, "address");
__name2(address, "address");
function v2AmountOut(amount, reserveIn, reserveOut) {
  if (amount < 0n || reserveIn <= 0n || reserveOut <= 0n) throw Error("Invalid V2 input.");
  return amount * 997n * reserveOut / (reserveIn * 1000n + amount * 997n);
}
__name(v2AmountOut, "v2AmountOut");
__name2(v2AmountOut, "v2AmountOut");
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
__name2(solve, "solve");
function solveFrontier(groups, units) {
  let states = Array.from({ length: units + 1 }, () => /* @__PURE__ */ new Map());
  states[0].set(0, { amount: 0n, legs: [] });
  for (const group of groups) {
    const next = Array.from({ length: units + 1 }, () => /* @__PURE__ */ new Map());
    for (let total = 0; total <= units; total++) for (let q = 0; q <= total; q++)
      for (const prev of states[total - q].values()) for (const value of group[q] ?? []) {
        const amount = prev.amount + value.amount, n = prev.legs.length + value.legs.length;
        if (!next[total].has(n) || amount > next[total].get(n).amount)
          next[total].set(n, { amount, legs: [...prev.legs, ...value.legs] });
      }
    states = next;
  }
  return states;
}
__name(solveFrontier, "solveFrontier");
__name2(solveFrontier, "solveFrontier");
function leg(p, amountIn, amountOut, venue = "Uniswap V3", step = 1) {
  return { pool: p.pool, venue: p.venue ?? venue, fee_ppm: p.fee ?? 3e3, token_in: p.a, token_out: p.b, amount_in: amountIn.toString(), amount_out: amountOut.toString(), step };
}
__name(leg, "leg");
__name2(leg, "leg");
function multiQuote(row) {
  if (!row.success) return null;
  const n = /* @__PURE__ */ __name2((i) => integer(row, i, 10), "n");
  if (n(1) !== 128n || n(2) !== 224n || n(4) !== 2n || n(7) !== 2n) throw Error("Invalid multi-hop ABI.");
  if (n(0) <= 0n || n(0) > 100000000000n || n(3) <= 0n || n(3) > 10000000n || [n(5), n(6)].some((s) => s <= 0n || s >= 1n << 160n) || [n(8), n(9)].some((t) => t > 100000n)) throw Error("Invalid multi-hop quote.");
  return { amount_out: Number(n(0)), sqrt_price_x96_after: [String(n(5)), String(n(6))], initialized_ticks_crossed: [Number(n(8)), Number(n(9))], quote_gas_units: Number(n(3)) };
}
__name(multiQuote, "multiQuote");
__name2(multiQuote, "multiQuote");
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
  const add = /* @__PURE__ */ __name2((id, r) => {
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
    if (q) {
      const first = curves.find((v) => v.pool === p.pools[0]), fq = first.quotes.find((v) => v.amount_in_wei === AMOUNT.toString());
      if (!fq.available) {
        r.available = false;
        r.reason = "First-leg evidence unavailable.";
        return r;
      }
      if (fq.sqrt_price_x96_after !== q.sqrt_price_x96_after[0]) throw Error("Two-hop first-leg evidence mismatch.");
      const second = chain_spec_default.v3pools.find((v) => v.pool === p.pools[1]);
      r.legs = [leg(first, AMOUNT, BigInt(fq.amount_out)), leg(second, BigInt(fq.amount_out), BigInt(q.amount_out), "Uniswap V3", 2)];
      candidates.push({ ...r });
    }
    return r;
  });
  if (c !== rows.length) throw Error("Unused contract result.");
  const curveFor = /* @__PURE__ */ __name2((p, units) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT * BigInt(q) / BigInt(units), r = p.quotes.find((r2) => r2.amount_in_wei === size.toString());
    return r?.available ? { amount: BigInt(r.amount_out), legs: [leg(p, size, BigInt(r.amount_out))] } : null;
  }), "curveFor");
  const v2curve = /* @__PURE__ */ __name2((p, units) => Array.from({ length: units + 1 }, (_, q) => {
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
  const grid = /* @__PURE__ */ __name2((units) => {
    const groups = [...curves.slice(0, 4).map((p) => curveFor(p, units)), v2curve(reserves[0], units), v2curve(sushi, units), ...curves.slice(8).map((p) => curveFor(p, units))];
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
  const baselineGrid = Math.max(...candidates.map((x) => x.amount_out));
  add("mixed-twentieth-grid", grid(20));
  const baselineFine = Math.max(...candidates.map((x) => x.amount_out));
  const alternatives2 = /* @__PURE__ */ __name2((curve) => curve.map((r) => r ? [r] : []), "alternatives");
  for (const units of [10, 20]) {
    const groups = [...curves.slice(0, 4).map((p) => alternatives2(curveFor(p, units))), alternatives2(v2curve(reserves[0], units)), alternatives2(v2curve(sushi, units)), ...curves.slice(8).map((p) => alternatives2(curveFor(p, units)))];
    for (const [mid, first, second] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      const hub = solveFrontier([...curves.filter((p2) => p2.b === mid).map((p2) => alternatives2(curveFor(p2, units))), alternatives2(v2curve(reserves[first], units))], units), p = reserves[second];
      groups.push(hub.map((state) => [...state.values()].map((r) => {
        if (!r.amount) return r;
        const amount2 = v2AmountOut(r.amount, p.reserveIn, p.reserveOut);
        return { amount: amount2, legs: [...r.legs, leg(p, r.amount, amount2, "Uniswap V2", 2)] };
      })));
    }
    for (const [n, r] of solveFrontier(groups, units)[units]) add(`frontier-${units}-${n}`, r);
  }
  const directPriority = /* @__PURE__ */ __name2((r) => /^(v3-direct|pancake-direct|v2-direct|sushi-direct)/.test(r.route_id) ? 0 : 1, "directPriority");
  candidates.sort((a, b) => b.amount_out - a.amount_out || a.legs.length - b.legs.length || directPriority(a) - directPriority(b) || a.route_id.localeCompare(b.route_id));
  const best = candidates[0];
  if (!best || !Number.isSafeInteger(best.amount_out) || best.amount_out < 1e8 || best.amount_out > 1e11) throw Error("Output outside canonical range.");
  if (best.amount_out !== baselineFine) throw Error("Gross/frontier search mismatch.");
  const byCount = /* @__PURE__ */ new Map();
  for (const r of candidates) if (!byCount.has(r.legs.length)) byCount.set(r.legs.length, r);
  let previous = -1;
  const frontier = [...byCount.entries()].sort((a, b) => a[0] - b[0]).filter(([, r]) => {
    if (r.amount_out <= previous) return false;
    previous = r.amount_out;
    return true;
  }).map(([n, r]) => ({
    pool_swaps: n,
    amount_out: r.amount_out,
    route_id: r.route_id,
    legs: r.legs,
    gross_gap_to_selected_base_units: best.amount_out - r.amount_out
  }));
  const amount = BigInt(best.amount_out), decimal2 = `${amount / 1000000n}.${(amount % 1000000n).toString().padStart(6, "0")}`;
  const simple = frontier[0], budget = best.amount_out - simple.amount_out;
  const budgetDecimal = `${Math.floor(budget / 1e6)}.${String(budget % 1e6).padStart(6, "0")}`;
  const gasSentence = best.legs.length === 1 ? "this one-pool route needs no splitting to reach the quoted maximum" : `only ${budgetDecimal} USDC of extra gas cost would erase its advantage over the best one-pool route`;
  return {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal2} USDC via ${best.route_id} (${best.legs.length} pool swaps), the highest gross output in this block-pinned search; fees and price impact are included, network gas is excluded, and ${gasSentence}.`,
    source: rpc,
    as_of: new Date(blockMs).toISOString(),
    observed_at: new Date(observed).toISOString(),
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: AMOUNT.toString(),
      block_number: Number(block),
      parent_block_hash: "0x" + parent.data,
      selected_route: best,
      execution_frontier: frontier,
      gas_comparison: {
        baseline_route_id: simple.route_id,
        baseline_amount_out: simple.amount_out,
        extra_cost_break_even_usdc_base_units: budget,
        interpretation: "Selected route beats this simpler route net of gas only if its additional total transaction cost in USDC is strictly below the gross difference; equality ties. Pool count is complexity, not measured transaction gas."
      },
      source_coverage: { contract_results: rows.length, successful_results: rows.filter((r) => r.success).length },
      ranked_candidates: candidates,
      v3_curves: curves,
      multi_hop_quotes: multi,
      v2_states: reserves.map(({ reserveIn, reserveOut, ...p }) => ({ ...p, reserve_in: reserveIn.toString(), reserve_out: reserveOut.toString() })),
      baseline_routeplus_amount_out: routeplus,
      baseline_routegrid_amount_out: baselineGrid,
      baseline_routefine_amount_out: baselineFine,
      scope: "Ten direct pools, eight Uniswap V3 DAI/USDT two-hop paths, three Uniswap V2 paths, quarter-ETH direct allocations and retained tenth-ETH splits. Sparse 0.05-ETH grid refines Uniswap V3 100/500 ppm and Pancake V3 100 ppm, with every V2 increment and retained tenth/quarter sizes elsewhere. Every pool used at most once; shared hub inputs aggregated. Exact best output per pool-swap count retained.",
      limits: "Bounded maximum, not global optimum. No V4, RFQ, extra DEXs, bridges, V2-to-V3 hub branches or V3-to-V3 splits. Wrap ETH 1:1 to WETH. Network gas, wrapping and execution calldata excluded; Quoter gas is not transaction gas. Block-time quote, not executed proceeds or guaranteed minimum."
    }
  };
}
__name(answerFromResult, "answerFromResult");
__name2(answerFromResult, "answerFromResult");
var v4_spec_default = {
  manager: "0x000000000004444c5dc75cb358380d2e3de08a90",
  quoter: "0x99bd42b2b22e531f283b7f8a86dff631eb16a9d1",
  view: "0x7ffe42c4a5deea5b0fec41c94c136cf115597227",
  pools: [
    {
      key: [
        "0x0000000000000000000000000000000000000000",
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        100,
        1,
        "0x0000000000000000000000000000000000000000"
      ],
      pool_id: "0x00b9edc1583bf6ef09ff3a09f6c23ecb57fd7d0bb75625717ec81eed181e22d7",
      asset: "ETH"
    },
    {
      key: [
        "0x0000000000000000000000000000000000000000",
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        500,
        10,
        "0x0000000000000000000000000000000000000000"
      ],
      pool_id: "0x21c67e77068de97969ba93d4aab21826d33ca12bb9f565d8496e8fda8a82ca27",
      asset: "ETH"
    },
    {
      key: [
        "0x0000000000000000000000000000000000000000",
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        3e3,
        60,
        "0x0000000000000000000000000000000000000000"
      ],
      pool_id: "0xdce6394339af00981949f5f3baf27e3610c76326a700af57e4b3e3ae4977f78d",
      asset: "ETH"
    },
    {
      key: [
        "0x0000000000000000000000000000000000000000",
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        1e4,
        200,
        "0x0000000000000000000000000000000000000000"
      ],
      pool_id: "0xd934712639fede326a3ff8d2a9c2f73749bac510c23fb33443cea7f3c9aca6f3",
      asset: "ETH"
    },
    {
      key: [
        "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
        "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
        500,
        10,
        "0x0000000000000000000000000000000000000000"
      ],
      pool_id: "0x4f88f7c99022eace4740c6898f59ce6a2e798a1e64ce54589720b7153eb224a7",
      asset: "WETH"
    }
  ]
};
var SPEC = chain_spec_default;
var AMOUNT2 = AMOUNT;
var MAX_BYTES2 = 3e5;
var TTL = 1e4;
var PRIMARY = "https://rpc.mevblocker.io";
var FALLBACK = "https://ethereum-rpc.publicnode.com";
var word2 = /* @__PURE__ */ __name2((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var bytes2 = /* @__PURE__ */ __name2((h) => word2(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0"), "bytes");
var keyWords = /* @__PURE__ */ __name2((p) => p.key.map(word2).join(""), "keyWords");
function sizes(p) {
  return p.asset === "ETH" && [100, 500].includes(p.key[2]) ? Array.from({ length: 20 }, (_, i) => AMOUNT2 * BigInt(i + 1) / 20n) : [AMOUNT2];
}
__name(sizes, "sizes");
__name2(sizes, "sizes");
function productionCalls2() {
  const calls = productionCalls();
  calls.push([v4_spec_default.quoter, false, "0xdc4c90d3"], [v4_spec_default.view, false, "0xdc4c90d3"]);
  for (const p of v4_spec_default.pools) {
    calls.push([v4_spec_default.view, false, "0xc815641c" + p.pool_id.slice(2)], [v4_spec_default.view, false, "0xfa6793d5" + p.pool_id.slice(2)]);
    for (const size of [...sizes(p), AMOUNT2 + 10n ** 12n])
      calls.push([v4_spec_default.quoter, true, "0xaa9d21cb" + word2(32) + keyWords(p) + word2(p.asset === "ETH" ? 1 : 0) + word2(size) + word2(256) + word2(0)]);
  }
  return calls;
}
__name(productionCalls2, "productionCalls2");
__name2(productionCalls2, "productionCalls");
function aggregate(calls) {
  const tails = calls.map(([a, fail, data]) => word2(a) + word2(fail ? 1 : 0) + word2(96) + bytes2(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tails.map((t) => {
    const w = word2(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word2(32) + word2(calls.length) + offsets.join("") + tails.join("");
}
__name(aggregate, "aggregate");
__name2(aggregate, "aggregate");
function encodeResults(rows) {
  const tails = rows.map((r) => word2(r.success ? 1 : 0) + word2(64) + bytes2(r.data));
  let offset = rows.length * 32;
  const offsets = tails.map((t) => {
    const w = word2(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x" + word2(32) + word2(rows.length) + offsets.join("") + tails.join("");
}
__name(encodeResults, "encodeResults");
__name2(encodeResults, "encodeResults");
var CALLS2 = productionCalls2();
var BASECOUNT = productionCalls().length;
var multicallCalldata2 = /* @__PURE__ */ __name2(() => aggregate(CALLS2), "multicallCalldata");
var CALLDATA2 = multicallCalldata2();
function decodeMulticall2(result) {
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES2 * 2 + 2) throw Error("Malformed RPC result.");
  const h = result.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name2((o) => {
    if (!Number.isSafeInteger(o) || o < 0 || o % 32 || o + 32 > length) throw Error("ABI bounds.");
    return BigInt("0x" + h.slice(o * 2, o * 2 + 64));
  }, "read");
  const bound = /* @__PURE__ */ __name2((n) => {
    if (n < 0n || n > BigInt(length)) throw Error("ABI offset.");
    return Number(n);
  }, "bound");
  if (read(0) !== 32n || read(32) !== BigInt(CALLS2.length)) throw Error("ABI count.");
  let offset = CALLS2.length * 32;
  const rows = [];
  for (let i = 0; i < CALLS2.length; i++) {
    if (read(64 + i * 32) !== BigInt(offset)) throw Error("ABI tuple offset.");
    const start = 64 + offset, success = read(start), size = bound(read(start + 64)), padded = Math.ceil(size / 32) * 32;
    if (success > 1n || read(start + 32) !== 64n || start + 96 + padded > length) throw Error("ABI tuple.");
    if (/[^0]/.test(h.slice((start + 96 + size) * 2, (start + 96 + padded) * 2))) throw Error("ABI padding.");
    rows.push({ success: success === 1n, data: h.slice((start + 96) * 2, (start + 96 + size) * 2) });
    offset += 96 + padded;
  }
  if (64 + offset !== length) throw Error("ABI trailing bytes.");
  return rows;
}
__name(decodeMulticall2, "decodeMulticall2");
__name2(decodeMulticall2, "decodeMulticall");
function uint(row, i = 0, n = 1) {
  if (!row?.success || row.data.length !== 64 * n) throw Error("Missing source result.");
  return BigInt("0x" + row.data.slice(i * 64, i * 64 + 64));
}
__name(uint, "uint");
__name2(uint, "uint");
var signed = /* @__PURE__ */ __name2((n) => n >= 1n << 255n ? n - (1n << 256n) : n, "signed");
function baselineFromResult(result, rpc, observed) {
  return answerFromResult(encodeResults(decodeMulticall2(result).slice(0, BASECOUNT)), rpc, observed);
}
__name(baselineFromResult, "baselineFromResult");
__name2(baselineFromResult, "baselineFromResult");
var alternatives = /* @__PURE__ */ __name2((c) => c.map((v) => v ? [v] : []), "alternatives");
function groupsFor(base, units) {
  const r = base.readings, curves = r.v3_curves, reserves = r.v2_states;
  const leg22 = /* @__PURE__ */ __name2((p, input, output, step = 1) => ({ pool: p.pool, venue: p.venue ?? "Uniswap V3", fee_ppm: p.fee ?? 3e3, token_in: p.a, token_out: p.b, amount_in: String(input), amount_out: String(output), step }), "leg");
  const curve = /* @__PURE__ */ __name2((p) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT2 * BigInt(q) / BigInt(units), quote22 = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote22?.available ? { amount: BigInt(quote22.amount_out), legs: [leg22(p, size, quote22.amount_out)] } : null;
  }), "curve");
  const v2curve = /* @__PURE__ */ __name2((p) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT2 * BigInt(q) / BigInt(units), amount = v2AmountOut(size, BigInt(p.reserve_in), BigInt(p.reserve_out));
    return { amount, legs: [leg22(p, size, amount)] };
  }), "v2curve");
  const groups = [...curves.slice(0, 4).map((p) => alternatives(curve(p))), alternatives(v2curve(reserves[0])), alternatives(v2curve(reserves[5])), ...curves.slice(8).map((p) => alternatives(curve(p)))];
  for (const [mid, first, last] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    const p = reserves[last], hub = solveFrontier([...curves.filter((p2) => p2.b === mid).map((p2) => alternatives(curve(p2))), alternatives(v2curve(reserves[first]))], units);
    groups.push(hub.map((state) => [...state.values()].map((v) => {
      if (!v.amount) return v;
      const amount = v2AmountOut(v.amount, BigInt(p.reserve_in), BigInt(p.reserve_out));
      return { amount, legs: [...v.legs, leg22(p, v.amount, amount, 2)] };
    })));
  }
  return groups;
}
__name(groupsFor, "groupsFor");
__name2(groupsFor, "groupsFor");
function v4Leg(p, size, quote22) {
  return {
    pool: p.pool_id,
    pool_manager: v4_spec_default.manager,
    venue: "Uniswap V4",
    token_in: p.asset,
    token_out: "USDC",
    amount_in: String(size),
    amount_out: quote22.amount_out,
    step: 1,
    lp_fee_ppm: p.lp_fee_ppm,
    protocol_fee_packed: p.protocol_fee_packed,
    tick_spacing: p.key[3],
    hooks: p.key[4],
    native_input: p.asset === "ETH"
  };
}
__name(v4Leg, "v4Leg");
__name2(v4Leg, "v4Leg");
function answerFromResult2(result, rpc, observed = Date.now()) {
  const rows = decodeMulticall2(result), base = answerFromResult(encodeResults(rows.slice(0, BASECOUNT)), rpc, observed);
  let c = BASECOUNT;
  if ([rows[c++], rows[c++]].some((r) => uint(r) !== BigInt(v4_spec_default.manager))) throw Error("V4 manager mismatch.");
  const curves = v4_spec_default.pools.map((p) => {
    const slot = rows[c++], liquidity = uint(rows[c++]), sqrt = uint(slot, 0, 4), tick = signed(uint(slot, 1, 4)), protocol = uint(slot, 2, 4), lp = uint(slot, 3, 4);
    if (sqrt <= 0n || sqrt >= 1n << 160n || tick < -887272n || tick > 887272n || liquidity >= 1n << 128n || protocol >= 1n << 24n || lp !== BigInt(p.key[2])) throw Error("V4 state invalid.");
    const quotes = [...sizes(p), AMOUNT2 + 10n ** 12n].map((size) => {
      const row = rows[c++];
      if (!row.success) return { amount_in_wei: String(size), available: false };
      const out = uint(row, 0, 2), gas = uint(row, 1, 2);
      if (out < 0n || out > 100000000000n || gas <= 0n || gas > 10000000n) throw Error("V4 quote invalid.");
      return { amount_in_wei: String(size), available: true, amount_out: String(out), quote_gas_units: Number(gas) };
    });
    const full = quotes.find((q) => q.amount_in_wei === String(AMOUNT2)), guard = quotes.at(-1);
    const complete = liquidity > 0n && full.available && guard.available && BigInt(guard.amount_out) > BigInt(full.amount_out);
    return { ...p, sqrt_price_x96: String(sqrt), tick: Number(tick), liquidity: String(liquidity), protocol_fee_packed: Number(protocol), lp_fee_ppm: Number(lp), complete_input_guard: complete, quotes };
  });
  if (c !== rows.length) throw Error("Unused evidence.");
  const candidates = [...base.readings.ranked_candidates];
  for (const p of curves) if (p.complete_input_guard) {
    const q = p.quotes.find((q2) => q2.amount_in_wei === String(AMOUNT2));
    candidates.push({ route_id: `v4-${p.asset.toLowerCase()}-${p.key[2]}`, amount_out: Number(q.amount_out), legs: [v4Leg(p, AMOUNT2, q)] });
  }
  for (const units of [10, 20]) {
    const groups = groupsFor(base, units);
    for (const p of curves.filter((p2) => sizes(p2).length === 20)) groups.push(Array.from({ length: units + 1 }, (_, q) => {
      if (!q) return [{ amount: 0n, legs: [] }];
      if (!p.complete_input_guard) return [];
      const size = AMOUNT2 * BigInt(q) / BigInt(units), quote22 = p.quotes.find((v) => v.amount_in_wei === String(size));
      return quote22?.available ? [{ amount: BigInt(quote22.amount_out), legs: [v4Leg(p, size, quote22)] }] : [];
    }));
    for (const [count, r] of solveFrontier(groups, units)[units]) candidates.push({ route_id: `native-frontier-${units}-${count}`, amount_out: Number(r.amount), legs: r.legs });
  }
  candidates.sort((a, b) => b.amount_out - a.amount_out || a.legs.length - b.legs.length || a.route_id.localeCompare(b.route_id));
  const best = candidates[0];
  if (!Number.isSafeInteger(best.amount_out) || best.amount_out < 1e8 || best.amount_out > 1e11) throw Error("Canonical range.");
  const byCount = /* @__PURE__ */ new Map();
  for (const r of candidates) if (!byCount.has(r.legs.length)) byCount.set(r.legs.length, r);
  let previous = -1;
  const frontier = [...byCount.entries()].sort((a, b) => a[0] - b[0]).filter(([, r]) => {
    if (r.amount_out <= previous) return false;
    previous = r.amount_out;
    return true;
  }).map(([n, r]) => ({ pool_swaps: n, ...r, gross_gap_to_selected_base_units: best.amount_out - r.amount_out }));
  const decimal2 = /* @__PURE__ */ __name2((n) => `${Math.floor(n / 1e6)}.${String(n % 1e6).padStart(6, "0")}`, "decimal");
  const gasBudget = best.amount_out - frontier[0].amount_out;
  const venues = [...new Set(best.legs.map((l) => l.venue))].join(" + ");
  const answer = {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal2(best.amount_out)} USDC via ${venues} (${best.legs.length} pool swaps), the highest gross output in this block-pinned search including native-ETH Uniswap V4; pool fees and price impact are included, network gas is excluded, and its extra-cost break-even budget versus the best one-pool route is ${decimal2(gasBudget)} USDC.`,
    source: rpc,
    as_of: base.as_of,
    observed_at: base.observed_at,
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: String(AMOUNT2),
      block_number: base.readings.block_number,
      parent_block_hash: base.readings.parent_block_hash,
      selected_route: best,
      execution_frontier: frontier,
      gas_comparison: {
        baseline_route_id: frontier[0].route_id,
        baseline_amount_out: frontier[0].amount_out,
        extra_cost_break_even_usdc_base_units: gasBudget,
        interpretation: "Pool count is complexity, not transaction gas; extra total cost must be below this gross gap for a net gain."
      },
      source_coverage: { contract_results: rows.length, successful_results: rows.filter((r) => r.success).length, v4_pools: curves.length, v4_complete_input_pools: curves.filter((p) => p.complete_input_guard).length },
      baseline_routeguard_amount_out: base.amount_out,
      gain_over_routeguard_base_units: best.amount_out - base.amount_out,
      scope: "All RouteGuard candidates plus four native-ETH V4 no-hook fee tiers and one WETH V4 pool; native 100/500 ppm quotes at every 0.05 ETH and combined with retained disjoint-pool mixed allocations. No-hook increasing-output guard excludes exhausted-input V4 quotes.",
      limits: "Finite gross-output maximum, not a global or net optimum; no RFQ, hook-enabled V4, V4 hub paths, execution calldata or guaranteed proceeds. Wrap only the WETH input share 1:1; native V4 share requires no wrap. Quoter gas diagnostics are not transaction gas.",
      ranked_candidates: candidates,
      v4_curves: curves
    },
    baseline: base
  };
  return answer;
}
__name(answerFromResult2, "answerFromResult2");
__name2(answerFromResult2, "answerFromResult");
function compactAnswer(full) {
  const { baseline, ...answer } = full;
  const { ranked_candidates, v4_curves, ...readings } = answer.readings;
  return { ...answer, readings: { ...readings, execution_frontier: readings.execution_frontier.map(({ legs, ...r }) => r) }, evidence_path: `/proof?block=${readings.block_number}` };
}
__name(compactAnswer, "compactAnswer");
__name2(compactAnswer, "compactAnswer");
var memo;
var pending;
var proof;
var cooldowns = /* @__PURE__ */ new Map();
var diagnostics = [];
async function fetchRpc(endpoint) {
  if ((cooldowns.get(endpoint) || 0) > Date.now()) throw Error("RPC cooldown.");
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 3500);
  try {
    const request = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: SPEC.multicall, data: CALLDATA2, gas: "0x1c9c380" }, "latest"] };
    const response = await fetch(endpoint, { method: "POST", redirect: "manual", signal: controller.signal, headers: { "content-type": "application/json", accept: "application/json", "user-agent": "zkasuran-telegraph-s2-routenative/6.0 (public read-only quotes)" }, body: JSON.stringify(request) });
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
      if (size > MAX_BYTES2) {
        await reader.cancel();
        throw Error("RPC response too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const payload = JSON.parse(text);
    if (payload.jsonrpc !== "2.0" || payload.id !== 1 || payload.error) throw Error(`RPC failure: ${String(payload.error?.message ?? "invalid reply").slice(0, 120)}`);
    const full = answerFromResult2(payload.result, endpoint), answer = compactAnswer(full);
    proof = { source: endpoint, block_number: answer.readings.block_number, observed_at: answer.observed_at, request, raw_response: text, answer: full };
    return answer;
  } catch (e) {
    diagnostics.push({ source: endpoint, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(e.message).slice(0, 200) });
    if (diagnostics.length > 8) diagnostics.shift();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchRpc, "fetchRpc");
__name2(fetchRpc, "fetchRpc");
async function quote() {
  if (memo && Date.now() - memo.at < TTL && Date.now() - Date.parse(memo.answer.as_of) <= 12e4) return memo.answer;
  if (pending) return pending;
  pending = (async () => {
    let answer;
    try {
      answer = await fetchRpc(PRIMARY);
    } catch (e) {
      answer = await fetchRpc(FALLBACK);
    }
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
__name2(quote, "quote");

// ../../cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/out/chain-spec.json
var chain_spec_default2 = {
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

// ../../cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/out/worker.js
var AMOUNT3 = 10n ** 18n;
var SIZES2 = Array.from({ length: 20 }, (_, i) => AMOUNT3 * BigInt(i + 1) / 20n);
function quoteSizes2(p) {
  if (p.b === "USDC" && (p.fee === 100 || p.fee === 500 && !p.quoter)) return SIZES2;
  return [...SIZES2.filter((_, i) => i % 2 === 1), AMOUNT3 / 4n, AMOUNT3 * 3n / 4n];
}
__name(quoteSizes2, "quoteSizes");
var token2 = /* @__PURE__ */ __name((s) => chain_spec_default2.tokens[s], "token");
function word3(v) {
  const n = BigInt(v);
  if (n < 0n || n >= 1n << 256n) throw Error("Invalid ABI integer.");
  return n.toString(16).padStart(64, "0");
}
__name(word3, "word");
function bytes3(v) {
  const h = v.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(h) || h.length % 2) throw Error("Invalid ABI bytes.");
  return word3(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0");
}
__name(bytes3, "bytes");
function curvePools2() {
  return [...chain_spec_default2.v3pools.slice(0, 4), ...chain_spec_default2.v3pools.filter((p) => p.a === "WETH" && ["DAI", "USDT"].includes(p.b) && [500, 3e3].includes(p.fee)), ...chain_spec_default2.pancakepools];
}
__name(curvePools2, "curvePools");
function routePaths2() {
  const paths = [];
  for (const middle of ["DAI", "USDT"]) for (const first of [500, 3e3]) for (const second of [100, 500])
    paths.push({ middle, fees: [first, second], pools: [["WETH", middle, first], [middle, "USDC", second]].map(([a, b, f]) => chain_spec_default2.v3pools.find((p) => p.a === a && p.b === b && p.fee === f).pool) });
  return paths;
}
__name(routePaths2, "routePaths");
function productionCalls3() {
  const calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((s) => [chain_spec_default2.multicall, false, s]);
  calls.push(...Object.values(chain_spec_default2.tokens).map((a) => [a, false, "0x313ce567"]));
  calls.push(...chain_spec_default2.v2pairs.map((p) => [p.factory, false, "0xe6a43905" + word3(token2(p.a)) + word3(token2(p.b))]));
  for (const p of chain_spec_default2.v2pairs) for (const s of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"]) calls.push([p.pool, false, s]);
  calls.push(...chain_spec_default2.v3pools.map((p) => [chain_spec_default2.factory, false, "0x1698ee82" + word3(token2(p.a)) + word3(token2(p.b)) + word3(p.fee)]));
  calls.push(...chain_spec_default2.pancakepools.map((p) => [p.factory, false, "0x1698ee82" + word3(token2(p.a)) + word3(token2(p.b)) + word3(p.fee)]));
  for (const p of curvePools2()) for (const size of quoteSizes2(p))
    calls.push([p.quoter ?? chain_spec_default2.quoter, true, "0xc6a5026a" + word3(token2("WETH")) + word3(token2(p.b)) + word3(size) + word3(p.fee) + word3(0)]);
  for (const p of routePaths2()) {
    const packed = token2("WETH").slice(2) + p.fees[0].toString(16).padStart(6, "0") + token2(p.middle).slice(2) + p.fees[1].toString(16).padStart(6, "0") + token2("USDC").slice(2);
    calls.push([chain_spec_default2.quoter, true, "0xcdca1753" + word3(64) + word3(AMOUNT3) + bytes3(packed)]);
  }
  return calls;
}
__name(productionCalls3, "productionCalls");
var CALLS3 = productionCalls3();
function multicallCalldata3() {
  const tails = CALLS3.map(([a, fail, data]) => word3(a) + word3(fail ? 1 : 0) + word3(96) + bytes3(data));
  let offset = tails.length * 32;
  const offsets = tails.map((t) => {
    const w = word3(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word3(32) + word3(tails.length) + offsets.join("") + tails.join("");
}
__name(multicallCalldata3, "multicallCalldata");
var CALLDATA3 = multicallCalldata3();
function v2AmountOut2(amount, reserveIn, reserveOut) {
  if (amount < 0n || reserveIn <= 0n || reserveOut <= 0n) throw Error("Invalid V2 input.");
  return amount * 997n * reserveOut / (reserveIn * 1000n + amount * 997n);
}
__name(v2AmountOut2, "v2AmountOut");
function solveFrontier2(groups, units) {
  let states = Array.from({ length: units + 1 }, () => /* @__PURE__ */ new Map());
  states[0].set(0, { amount: 0n, legs: [] });
  for (const group of groups) {
    const next = Array.from({ length: units + 1 }, () => /* @__PURE__ */ new Map());
    for (let total = 0; total <= units; total++) for (let q = 0; q <= total; q++)
      for (const prev of states[total - q].values()) for (const value of group[q] ?? []) {
        const amount = prev.amount + value.amount, n = prev.legs.length + value.legs.length;
        if (!next[total].has(n) || amount > next[total].get(n).amount)
          next[total].set(n, { amount, legs: [...prev.legs, ...value.legs] });
      }
    states = next;
  }
  return states;
}
__name(solveFrontier2, "solveFrontier");

// hub-spec.json
var hub_spec_default = {
  manager: "0x000000000004444c5dc75cb358380d2e3de08a90",
  quoter: "0x99bd42b2b22e531f283b7f8a86dff631eb16a9d1",
  view: "0x7ffe42c4a5deea5b0fec41c94c136cf115597227",
  pools: [
    { a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 100, 1, "0x0000000000000000000000000000000000000000"], pool_id: "0x2287a9620adcbf6250dc71be9ee9b2d3a1ec85a464fc6f5c06669e8d07b61bba" },
    { a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 500, 10, "0x0000000000000000000000000000000000000000"], pool_id: "0x72331fcb696b0151904c03584b66dc8365bc63f8a144d89a773384e3a579ca73" },
    { a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 3e3, 60, "0x0000000000000000000000000000000000000000"], pool_id: "0x50b00c1a5a8e582ec808e97e71598cd135206a9f9c548eab2ed73659e7ee5fa8" },
    { a: "USDT", b: "USDC", key: ["0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "0xdac17f958d2ee523a2206206994597c13d831ec7", 100, 1, "0x0000000000000000000000000000000000000000"], pool_id: "0xe018f09af38956affdfeab72c2cefbcd4e6fee44d09df7525ec9dba3e51356a5" }
  ]
};

// worker.js
var SPEC2 = SPEC;
var V4 = v4_spec_default;
var AMOUNT4 = AMOUNT2;
var ZERO = "0x" + "0".repeat(40);
var GUARD = AMOUNT4 + 10n ** 12n;
var MAX_BYTES3 = 4e5;
var word4 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var dynamicArray = /* @__PURE__ */ __name((tails) => {
  let o = tails.length * 32;
  return word4(tails.length) + tails.map((t) => {
    const w = word4(o);
    o += t.length / 2;
    return w;
  }).join("") + tails.join("");
}, "dynamicArray");
var sizes2 = /* @__PURE__ */ __name((p) => p.key[2] === 3e3 ? [AMOUNT4] : Array.from({ length: 20 }, (_, i) => AMOUNT4 * BigInt(i + 1) / 20n), "sizes");
function pathData(p, size) {
  const last = hub_spec_default.pools.at(-1);
  const tails = [p, last].map((q) => word4(q === p ? SPEC2.tokens.USDT : SPEC2.tokens.USDC) + word4(q.key[2]) + word4(q.key[3]) + word4(ZERO) + word4(160) + word4(0));
  return "0xca253dc9" + word4(32) + word4(ZERO) + word4(96) + word4(size) + dynamicArray(tails);
}
__name(pathData, "pathData");
function productionCalls4() {
  const calls = productionCalls2();
  calls.push(...calls.slice(0, 4));
  for (const p of hub_spec_default.pools) calls.push([hub_spec_default.view, false, "0xc815641c" + p.pool_id.slice(2)], [hub_spec_default.view, false, "0xfa6793d5" + p.pool_id.slice(2)]);
  for (const p of hub_spec_default.pools.slice(0, 3)) for (const size of [...sizes2(p), GUARD]) {
    calls.push([hub_spec_default.quoter, true, "0xaa9d21cb" + word4(32) + p.key.map(word4).join("") + word4(1) + word4(size) + word4(256) + word4(0)]);
    calls.push([hub_spec_default.quoter, true, pathData(p, size)]);
  }
  return calls;
}
__name(productionCalls4, "productionCalls");
var CALLS4 = productionCalls4();
var multicallCalldata4 = /* @__PURE__ */ __name(() => aggregate(CALLS4), "multicallCalldata");
var sourcePackets = /* @__PURE__ */ __name(() => [aggregate(CALLS4.slice(0, 292)), aggregate(CALLS4.slice(292))], "sourcePackets");
var PACKETS = sourcePackets();
function decodeMulticall3(result, count = CALLS4.length) {
  if (typeof result !== "string" || !/^0x[0-9a-f]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES3 * 2 + 2) throw Error("Malformed RPC result.");
  const h = result.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name((o) => {
    if (!Number.isSafeInteger(o) || o < 0 || o % 32 || o + 32 > length) throw Error("ABI bounds.");
    return BigInt("0x" + h.slice(o * 2, o * 2 + 64));
  }, "read");
  const num = /* @__PURE__ */ __name((n) => {
    if (n < 0n || n > BigInt(length)) throw Error("ABI offset.");
    return Number(n);
  }, "num");
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw Error("ABI count.");
  let offset = count * 32;
  const rows = [];
  for (let i = 0; i < count; i++) {
    if (read(64 + i * 32) !== BigInt(offset)) throw Error("ABI tuple offset.");
    const start = 64 + offset, success = read(start), size = num(read(start + 64)), pad = Math.ceil(size / 32) * 32;
    if (success > 1n || read(start + 32) !== 64n || start + 96 + pad > length || /[^0]/.test(h.slice((start + 96 + size) * 2, (start + 96 + pad) * 2))) throw Error("ABI tuple.");
    rows.push({ success: success === 1n, data: h.slice((start + 96) * 2, (start + 96 + size) * 2) });
    offset += 96 + pad;
  }
  if (64 + offset !== length) throw Error("ABI trailing bytes.");
  return rows;
}
__name(decodeMulticall3, "decodeMulticall");
var uint2 = /* @__PURE__ */ __name((r, i, n) => {
  if (!r?.success || r.data.length !== 64 * n) throw Error("Missing source result.");
  return BigInt("0x" + r.data.slice(i * 64, i * 64 + 64));
}, "uint");
var decimal = /* @__PURE__ */ __name((n) => `${Math.floor(n / 1e6)}.${String(n % 1e6).padStart(6, "0")}`, "decimal");
var leg2 = /* @__PURE__ */ __name((p, input, output, step = 1) => ({ pool: p.pool, venue: p.venue ?? "Uniswap V3", fee_ppm: p.fee ?? 3e3, token_in: p.a, token_out: p.b, amount_in: String(input), amount_out: String(output), step }), "leg");
var nativeLeg = /* @__PURE__ */ __name((p, input, output, step = 1) => ({ pool: p.pool_id, pool_manager: hub_spec_default.manager, venue: "Uniswap V4", token_in: p.a ?? p.asset, token_out: p.b ?? "USDC", amount_in: String(input), amount_out: String(output), step, lp_fee_ppm: p.lp_fee_ppm, protocol_fee_packed: p.protocol_fee_packed, tick_spacing: p.key[3], hooks: p.key[4], native_input: (p.a ?? p.asset) === "ETH" }), "nativeLeg");
function retainedGroups(base, units = 20) {
  const r = base.baseline.readings, curves = r.v3_curves, reserves = r.v2_states;
  const curve = /* @__PURE__ */ __name((p) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT4 * BigInt(q) / BigInt(units), quote3 = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote3?.available ? [{ amount: BigInt(quote3.amount_out), legs: [leg2(p, size, quote3.amount_out)] }] : [];
  }), "curve");
  const v2 = /* @__PURE__ */ __name((p) => Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT4 * BigInt(q) / BigInt(units), out = v2AmountOut2(size, BigInt(p.reserve_in), BigInt(p.reserve_out));
    return [{ amount: out, legs: [leg2(p, size, out)] }];
  }), "v2");
  const groups = [...curves.slice(0, 4).map(curve), v2(reserves[0]), v2(reserves[5]), ...curves.slice(8).map(curve)];
  for (const [mid, first, last] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    const final = reserves[last], hub = solveFrontier2([...curves.filter((p) => p.b === mid).map(curve), v2(reserves[first])], units);
    groups.push(hub.map((state) => [...state.values()].map((v) => {
      if (!v.amount) return v;
      const out = v2AmountOut2(v.amount, BigInt(final.reserve_in), BigInt(final.reserve_out));
      return { amount: out, legs: [...v.legs, leg2(final, v.amount, out, 2)] };
    })));
  }
  for (const p of base.readings.v4_curves.filter((p2) => sizes(p2).length === 20)) groups.push(Array.from({ length: units + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    if (!p.complete_input_guard) return [];
    const size = AMOUNT4 * BigInt(q) / BigInt(units), quote3 = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote3?.available ? [{ amount: BigInt(quote3.amount_out), legs: [nativeLeg(p, size, quote3.amount_out)] }] : [];
  }));
  return groups;
}
__name(retainedGroups, "retainedGroups");
function answerFromResult3(result, rpc, observed = Date.now()) {
  const rows = decodeMulticall3(result), base = answerFromResult2(encodeResults(rows.slice(0, 292)), rpc, observed);
  if (rows.slice(292, 296).some((r, i) => r.success !== rows[i].success || r.data !== rows[i].data)) throw Error("Source packets used different blocks.");
  let c = 296;
  const pools = hub_spec_default.pools.map((p) => {
    const slot = rows[c++], sqrt = uint2(slot, 0, 4), rawTick = uint2(slot, 1, 4), tick = rawTick >= 1n << 255n ? rawTick - (1n << 256n) : rawTick, protocol = uint2(slot, 2, 4), lp = uint2(slot, 3, 4), liquidity = uint2(rows[c++], 0, 1);
    if (sqrt <= 0n || sqrt >= 1n << 160n || tick < -887272n || tick > 887272n || protocol >= 1n << 24n || lp !== BigInt(p.key[2]) || liquidity >= 1n << 128n) throw Error("Hub state invalid.");
    return { ...p, sqrt_price_x96: String(sqrt), tick: Number(tick), protocol_fee_packed: Number(protocol), lp_fee_ppm: Number(lp), liquidity: String(liquidity) };
  });
  const paths = pools.slice(0, 3).map((p) => {
    const quotes = [...sizes2(p), GUARD].map((size) => {
      const first = rows[c++], path = rows[c++];
      if (!first.success || !path.success) return { amount_in_wei: String(size), available: false };
      const mid = uint2(first, 0, 2), out = uint2(path, 0, 2), firstGas = uint2(first, 1, 2), gas = uint2(path, 1, 2);
      if (mid <= 0n || mid > 100000000000n || out <= 0n || out > 100000000000n || firstGas <= 0n || gas <= 0n || gas > 10000000n) throw Error("Hub quote invalid.");
      return { amount_in_wei: String(size), available: true, usdt_intermediate_base_units: String(mid), amount_out: String(out), first_quote_gas_units: Number(firstGas), path_quote_gas_units: Number(gas) };
    });
    const full2 = quotes.find((q) => q.amount_in_wei === String(AMOUNT4)), guard = quotes.at(-1), complete = BigInt(p.liquidity) > 0n && BigInt(pools.at(-1).liquidity) > 0n && full2.available && guard.available && BigInt(guard.usdt_intermediate_base_units) > BigInt(full2.usdt_intermediate_base_units) && BigInt(guard.amount_out) > BigInt(full2.amount_out);
    return { first_pool: p.pool_id, final_pool: pools.at(-1).pool_id, first_fee_ppm: p.key[2], complete_input_guard: complete, quotes };
  });
  if (c !== rows.length) throw Error("Unused evidence.");
  const group = Array.from({ length: 21 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT4 * BigInt(q) / 20n;
    return paths.flatMap((path, i) => {
      const quote3 = path.quotes.find((v) => v.amount_in_wei === String(size));
      return path.complete_input_guard && quote3?.available ? [{ amount: BigInt(quote3.amount_out), legs: [nativeLeg(pools[i], size, quote3.usdt_intermediate_base_units), nativeLeg(pools.at(-1), quote3.usdt_intermediate_base_units, quote3.amount_out, 2)] }] : [];
    });
  });
  const candidates = [...base.readings.ranked_candidates];
  for (const [count, r] of solveFrontier2([...retainedGroups(base), group], 20)[20]) candidates.push({ route_id: `hub-frontier-20-${count}`, amount_out: Number(r.amount), legs: r.legs });
  candidates.sort((a, b) => b.amount_out - a.amount_out || a.legs.length - b.legs.length || a.route_id.localeCompare(b.route_id));
  const best = candidates[0], byCount = /* @__PURE__ */ new Map();
  for (const r of candidates) if (!byCount.has(r.legs.length)) byCount.set(r.legs.length, r);
  let previous = -1;
  const frontier = [...byCount.entries()].sort((a, b) => a[0] - b[0]).filter(([, r]) => {
    if (r.amount_out <= previous) return false;
    previous = r.amount_out;
    return true;
  }).map(([n, r]) => ({ pool_swaps: n, ...r, gross_gap_to_selected_base_units: best.amount_out - r.amount_out }));
  const simple = frontier[0], budget = best.amount_out - simple.amount_out, venues = [...new Set(best.legs.map((l) => l.venue))].join(" + ");
  const full = {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal(best.amount_out)} USDC via ${venues} (${best.legs.length} pool swaps), the highest gross output in this block-pinned search including native-ETH V4 USDT hub paths; pool fees and market impact are included, network gas is excluded, and the extra-cost break-even budget versus the best one-pool route is ${decimal(budget)} USDC.`,
    source: rpc,
    as_of: base.as_of,
    observed_at: base.observed_at,
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: String(AMOUNT4),
      block_number: base.readings.block_number,
      parent_block_hash: base.readings.parent_block_hash,
      selected_route: best,
      execution_frontier: frontier,
      gas_comparison: { baseline_route_id: simple.route_id, baseline_amount_out: simple.amount_out, extra_cost_break_even_usdc_base_units: budget, interpretation: "Pool count is complexity, not transaction gas; extra total cost must be below this gross gap for a net gain." },
      source_coverage: { contract_results: rows.length, successful_results: rows.filter((r) => r.success).length, hub_pools: pools.length, complete_hub_paths: paths.filter((p) => p.complete_input_guard).length },
      baseline_routenative_amount_out: base.amount_out,
      gain_over_routenative_base_units: best.amount_out - base.amount_out,
      scope: "Entire RouteNative candidate set plus native ETH/USDT V4 100/500-ppm first hops at every 0.05 ETH and 3000 ppm at full size; final USDT/USDC V4 100 ppm. One shared-final-pool path per allocation; no absent-size interpolation.",
      limits: "Finite gross-output maximum, not global or net optimum; no RFQ, hook-enabled V4, execution calldata or guaranteed proceeds. Network/wrapping gas excluded; quoter gas is not transaction gas.",
      ranked_candidates: candidates,
      hub_pools: pools,
      hub_paths: paths
    },
    baseline: base
  };
  return full;
}
__name(answerFromResult3, "answerFromResult");
function answerFromPayload(records, rpc, observed = Date.now()) {
  if (!Array.isArray(records) || records.length !== 2) throw Error("RPC batch shape.");
  const byId = new Map(records.map((r) => [r.id, r]));
  const rows = [292, CALLS4.length - 292].flatMap((count, i) => {
    const r = byId.get(i + 1);
    if (!r || r.jsonrpc !== "2.0" || r.error) throw Error(`RPC failure: ${String(r?.error?.message ?? "invalid reply").slice(0, 120)}`);
    return decodeMulticall3(r.result, count);
  });
  return answerFromResult3(encodeResults(rows), rpc, observed);
}
__name(answerFromPayload, "answerFromPayload");
function compactAnswer2(full) {
  const { baseline, ...a } = full;
  const { ranked_candidates, hub_pools, hub_paths, ...r } = a.readings;
  return { ...a, readings: { ...r, execution_frontier: r.execution_frontier.map(({ legs, ...q }) => q) }, evidence_path: `/proof?block=${r.block_number}` };
}
__name(compactAnswer2, "compactAnswer");
var json = /* @__PURE__ */ __name((body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store", "x-content-type-options": "nosniff" } }), "json");
var error = /* @__PURE__ */ __name((code, message, status = 200) => json({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null }, status), "error");
var memo2;
var pending2;
var proof2;
var cooldowns2 = /* @__PURE__ */ new Map();
var diagnostics2 = [];
async function fetchRpc2(endpoint) {
  if ((cooldowns2.get(endpoint) || 0) > Date.now()) throw Error("RPC cooldown.");
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 3500);
  try {
    const request = PACKETS.map((data, i) => ({ jsonrpc: "2.0", id: i + 1, method: "eth_call", params: [{ to: SPEC2.multicall, data, gas: "0x1c9c380" }, "latest"] }));
    const response = await fetch(endpoint, { method: "POST", redirect: "manual", signal: controller.signal, headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routehub/7.0 (public read-only quotes)" }, body: JSON.stringify(request) });
    if (response.status === 429) {
      const retry = Number(response.headers.get("retry-after"));
      cooldowns2.set(endpoint, Date.now() + 1e3 * (Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60));
    }
    if (!response.ok || !response.body) throw Error(`RPC HTTP ${response.status}.`);
    const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0, text = "";
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES3) {
        await reader.cancel();
        throw Error("RPC response too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const full = answerFromPayload(JSON.parse(text), endpoint), answer = compactAnswer2(full);
    proof2 = { source: endpoint, block_number: answer.readings.block_number, observed_at: answer.observed_at, request, raw_response: text, answer: full };
    return answer;
  } catch (e) {
    diagnostics2.push({ source: endpoint, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(e.message).slice(0, 200) });
    if (diagnostics2.length > 8) diagnostics2.shift();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchRpc2, "fetchRpc");
async function quote2() {
  if (memo2 && Date.now() - memo2.at < 1e4 && Date.now() - Date.parse(memo2.answer.as_of) <= 12e4) return memo2.answer;
  if (pending2) return pending2;
  pending2 = (async () => {
    let answer;
    try {
      answer = await fetchRpc2("https://rpc.mevblocker.io");
    } catch (e) {
      answer = await fetchRpc2("https://ethereum-rpc.publicnode.com");
    }
    memo2 = { at: Date.now(), answer };
    return answer;
  })();
  try {
    return await pending2;
  } finally {
    pending2 = void 0;
  }
}
__name(quote2, "quote");
var worker_default = { async fetch(request) {
  if (request.url.length > 2048) return error("invalid_request", "URL too long.", 400);
  const url = new URL(request.url);
  if (request.method !== "GET") return error("invalid_method", "Use GET.", 405);
  if (url.pathname === "/health") return json({ status: "ok", intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL", version: "7.0.0" });
  if (url.pathname === "/__last") return json({ source_failures: diagnostics2 });
  if (url.pathname === "/proof") return proof2 && url.searchParams.get("block") === String(proof2.block_number) ? json(proof2) : error("proof_expired", "Block not retained in this isolate.", 404);
  if (url.pathname !== "/route") return error("not_found", "Unknown route.", 404);
  if ([...url.searchParams.keys()].some((k) => k !== "pair") || url.searchParams.getAll("pair").length > 1) return error("invalid_request", "Send one pair parameter.", 400);
  if (![null, "ETH/USDC", "{pair}"].includes(url.searchParams.get("pair"))) return error("unsupported_pair", "Exactly 1 ETH into Ethereum USDC only.", 400);
  try {
    return json(await quote2());
  } catch (e) {
    return error("source_unavailable", `Current quote unavailable: ${String(e.message).slice(0, 200)}`);
  }
} };
export {
  AMOUNT4 as AMOUNT,
  hub_spec_default as HUB,
  SPEC2 as SPEC,
  V4,
  answerFromPayload,
  answerFromResult3 as answerFromResult,
  compactAnswer2 as compactAnswer,
  decodeMulticall3 as decodeMulticall,
  worker_default as default,
  multicallCalldata4 as multicallCalldata,
  pathData,
  productionCalls4 as productionCalls,
  retainedGroups,
  sizes2 as sizes,
  sourcePackets
};
//# sourceMappingURL=worker.js.map
