var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/chain-spec.json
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/worker.js
var AMOUNT = 10n ** 18n;
var SIZES = Array.from({ length: 20 }, (_, i) => AMOUNT * BigInt(i + 1) / 20n);
function quoteSizes(p) {
  if (p.b === "USDC" && (p.fee === 100 || p.fee === 500 && !p.quoter)) return SIZES;
  return [...SIZES.filter((_, i) => i % 2 === 1), AMOUNT / 4n, AMOUNT * 3n / 4n];
}
__name(quoteSizes, "quoteSizes");
var MAX_BYTES = 262144;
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
  const tails = CALLS.map(([a, fail2, data]) => word(a) + word(fail2 ? 1 : 0) + word(96) + bytes(data));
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
function solve(curves, units3) {
  let states = Array(units3 + 1).fill(null);
  states[0] = { amount: 0n, legs: [] };
  for (const curve of curves) {
    const next = Array(units3 + 1).fill(null);
    for (let total = 0; total <= units3; total++) for (let q = 0; q <= total; q++) {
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
function solveFrontier(groups, units3) {
  let states = Array.from({ length: units3 + 1 }, () => /* @__PURE__ */ new Map());
  states[0].set(0, { amount: 0n, legs: [] });
  for (const group of groups) {
    const next = Array.from({ length: units3 + 1 }, () => /* @__PURE__ */ new Map());
    for (let total = 0; total <= units3; total++) for (let q = 0; q <= total; q++)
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
  const curveFor = /* @__PURE__ */ __name((p, units3) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT * BigInt(q) / BigInt(units3), r = p.quotes.find((r2) => r2.amount_in_wei === size.toString());
    return r?.available ? { amount: BigInt(r.amount_out), legs: [leg(p, size, BigInt(r.amount_out))] } : null;
  }), "curveFor");
  const v2curve = /* @__PURE__ */ __name((p, units3) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT * BigInt(q) / BigInt(units3), amount2 = v2AmountOut(size, p.reserveIn, p.reserveOut);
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
  const grid = /* @__PURE__ */ __name((units3) => {
    const groups = [...curves.slice(0, 4).map((p) => curveFor(p, units3)), v2curve(reserves[0], units3), v2curve(sushi, units3), ...curves.slice(8).map((p) => curveFor(p, units3))];
    for (const [mid, first, second] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      const bestHub = solve([...curves.filter((p2) => p2.b === mid).map((p2) => curveFor(p2, units3)), v2curve(reserves[first], units3)], units3), p = reserves[second];
      groups.push(bestHub.map((r) => {
        if (!r || !r.amount) return r;
        const amount2 = v2AmountOut(r.amount, p.reserveIn, p.reserveOut);
        return { amount: amount2, legs: [...r.legs, leg(p, r.amount, amount2, "Uniswap V2", 2)] };
      }));
    }
    return solve(groups, units3)[units3];
  }, "grid");
  add("mixed-tenth-grid", grid(10));
  const baselineGrid = Math.max(...candidates.map((x) => x.amount_out));
  add("mixed-twentieth-grid", grid(20));
  const baselineFine = Math.max(...candidates.map((x) => x.amount_out));
  const alternatives2 = /* @__PURE__ */ __name((curve) => curve.map((r) => r ? [r] : []), "alternatives");
  for (const units3 of [10, 20]) {
    const groups = [...curves.slice(0, 4).map((p) => alternatives2(curveFor(p, units3))), alternatives2(v2curve(reserves[0], units3)), alternatives2(v2curve(sushi, units3)), ...curves.slice(8).map((p) => alternatives2(curveFor(p, units3)))];
    for (const [mid, first, second] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      const hub = solveFrontier([...curves.filter((p2) => p2.b === mid).map((p2) => alternatives2(curveFor(p2, units3))), alternatives2(v2curve(reserves[first], units3))], units3), p = reserves[second];
      groups.push(hub.map((state) => [...state.values()].map((r) => {
        if (!r.amount) return r;
        const amount2 = v2AmountOut(r.amount, p.reserveIn, p.reserveOut);
        return { amount: amount2, legs: [...r.legs, leg(p, r.amount, amount2, "Uniswap V2", 2)] };
      })));
    }
    for (const [n, r] of solveFrontier(groups, units3)[units3]) add(`frontier-${units3}-${n}`, r);
  }
  const directPriority = /* @__PURE__ */ __name((r) => /^(v3-direct|pancake-direct|v2-direct|sushi-direct)/.test(r.route_id) ? 0 : 1, "directPriority");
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
  const amount = BigInt(best.amount_out), decimal3 = `${amount / 1000000n}.${(amount % 1000000n).toString().padStart(6, "0")}`;
  const simple = frontier[0], budget = best.amount_out - simple.amount_out;
  const budgetDecimal = `${Math.floor(budget / 1e6)}.${String(budget % 1e6).padStart(6, "0")}`;
  const gasSentence = best.legs.length === 1 ? "this one-pool route needs no splitting to reach the quoted maximum" : `only ${budgetDecimal} USDC of extra gas cost would erase its advantage over the best one-pool route`;
  return {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal3} USDC via ${best.route_id} (${best.legs.length} pool swaps), the highest gross output in this block-pinned search; fees and price impact are included, network gas is excluded, and ${gasSentence}.`,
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g6/v4-spec.json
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g6/worker.js
var SPEC = chain_spec_default;
var AMOUNT2 = AMOUNT;
var MAX_BYTES2 = 3e5;
var word2 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var bytes2 = /* @__PURE__ */ __name((h) => word2(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0"), "bytes");
var keyWords = /* @__PURE__ */ __name((p) => p.key.map(word2).join(""), "keyWords");
function sizes(p) {
  return p.asset === "ETH" && [100, 500].includes(p.key[2]) ? Array.from({ length: 20 }, (_, i) => AMOUNT2 * BigInt(i + 1) / 20n) : [AMOUNT2];
}
__name(sizes, "sizes");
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
__name(productionCalls2, "productionCalls");
function aggregate(calls) {
  const tails = calls.map(([a, fail2, data]) => word2(a) + word2(fail2 ? 1 : 0) + word2(96) + bytes2(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tails.map((t) => {
    const w = word2(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word2(32) + word2(calls.length) + offsets.join("") + tails.join("");
}
__name(aggregate, "aggregate");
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
var CALLS2 = productionCalls2();
var BASECOUNT = productionCalls().length;
var multicallCalldata2 = /* @__PURE__ */ __name(() => aggregate(CALLS2), "multicallCalldata");
var CALLDATA2 = multicallCalldata2();
function decodeMulticall2(result) {
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES2 * 2 + 2) throw Error("Malformed RPC result.");
  const h = result.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name((o) => {
    if (!Number.isSafeInteger(o) || o < 0 || o % 32 || o + 32 > length) throw Error("ABI bounds.");
    return BigInt("0x" + h.slice(o * 2, o * 2 + 64));
  }, "read");
  const bound = /* @__PURE__ */ __name((n) => {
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
__name(decodeMulticall2, "decodeMulticall");
function uint(row, i = 0, n = 1) {
  if (!row?.success || row.data.length !== 64 * n) throw Error("Missing source result.");
  return BigInt("0x" + row.data.slice(i * 64, i * 64 + 64));
}
__name(uint, "uint");
var signed = /* @__PURE__ */ __name((n) => n >= 1n << 255n ? n - (1n << 256n) : n, "signed");
var alternatives = /* @__PURE__ */ __name((c) => c.map((v) => v ? [v] : []), "alternatives");
function groupsFor(base, units3) {
  const r = base.readings, curves = r.v3_curves, reserves = r.v2_states;
  const leg3 = /* @__PURE__ */ __name((p, input, output, step = 1) => ({ pool: p.pool, venue: p.venue ?? "Uniswap V3", fee_ppm: p.fee ?? 3e3, token_in: p.a, token_out: p.b, amount_in: String(input), amount_out: String(output), step }), "leg");
  const curve = /* @__PURE__ */ __name((p) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT2 * BigInt(q) / BigInt(units3), quote = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote?.available ? { amount: BigInt(quote.amount_out), legs: [leg3(p, size, quote.amount_out)] } : null;
  }), "curve");
  const v2curve = /* @__PURE__ */ __name((p) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return { amount: 0n, legs: [] };
    const size = AMOUNT2 * BigInt(q) / BigInt(units3), amount = v2AmountOut(size, BigInt(p.reserve_in), BigInt(p.reserve_out));
    return { amount, legs: [leg3(p, size, amount)] };
  }), "v2curve");
  const groups = [...curves.slice(0, 4).map((p) => alternatives(curve(p))), alternatives(v2curve(reserves[0])), alternatives(v2curve(reserves[5])), ...curves.slice(8).map((p) => alternatives(curve(p)))];
  for (const [mid, first, last] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    const p = reserves[last], hub = solveFrontier([...curves.filter((p2) => p2.b === mid).map((p2) => alternatives(curve(p2))), alternatives(v2curve(reserves[first]))], units3);
    groups.push(hub.map((state) => [...state.values()].map((v) => {
      if (!v.amount) return v;
      const amount = v2AmountOut(v.amount, BigInt(p.reserve_in), BigInt(p.reserve_out));
      return { amount, legs: [...v.legs, leg3(p, v.amount, amount, 2)] };
    })));
  }
  return groups;
}
__name(groupsFor, "groupsFor");
function v4Leg(p, size, quote) {
  return {
    pool: p.pool_id,
    pool_manager: v4_spec_default.manager,
    venue: "Uniswap V4",
    token_in: p.asset,
    token_out: "USDC",
    amount_in: String(size),
    amount_out: quote.amount_out,
    step: 1,
    lp_fee_ppm: p.lp_fee_ppm,
    protocol_fee_packed: p.protocol_fee_packed,
    tick_spacing: p.key[3],
    hooks: p.key[4],
    native_input: p.asset === "ETH"
  };
}
__name(v4Leg, "v4Leg");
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
  for (const units3 of [10, 20]) {
    const groups = groupsFor(base, units3);
    for (const p of curves.filter((p2) => sizes(p2).length === 20)) groups.push(Array.from({ length: units3 + 1 }, (_, q) => {
      if (!q) return [{ amount: 0n, legs: [] }];
      if (!p.complete_input_guard) return [];
      const size = AMOUNT2 * BigInt(q) / BigInt(units3), quote = p.quotes.find((v) => v.amount_in_wei === String(size));
      return quote?.available ? [{ amount: BigInt(quote.amount_out), legs: [v4Leg(p, size, quote)] }] : [];
    }));
    for (const [count, r] of solveFrontier(groups, units3)[units3]) candidates.push({ route_id: `native-frontier-${units3}-${count}`, amount_out: Number(r.amount), legs: r.legs });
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
  const decimal3 = /* @__PURE__ */ __name((n) => `${Math.floor(n / 1e6)}.${String(n % 1e6).padStart(6, "0")}`, "decimal");
  const gasBudget = best.amount_out - frontier[0].amount_out;
  const venues = [...new Set(best.legs.map((l) => l.venue))].join(" + ");
  const answer = {
    status: "ok",
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum quotes ${decimal3(best.amount_out)} USDC via ${venues} (${best.legs.length} pool swaps), the highest gross output in this block-pinned search including native-ETH Uniswap V4; pool fees and price impact are included, network gas is excluded, and its extra-cost break-even budget versus the best one-pool route is ${decimal3(gasBudget)} USDC.`,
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
__name(answerFromResult2, "answerFromResult");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g7/hub-spec.json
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g7/worker.js
var SPEC2 = SPEC;
var AMOUNT3 = AMOUNT2;
var ZERO = "0x" + "0".repeat(40);
var GUARD = AMOUNT3 + 10n ** 12n;
var MAX_BYTES3 = 4e5;
var word3 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var dynamicArray = /* @__PURE__ */ __name((tails) => {
  let o = tails.length * 32;
  return word3(tails.length) + tails.map((t) => {
    const w = word3(o);
    o += t.length / 2;
    return w;
  }).join("") + tails.join("");
}, "dynamicArray");
var sizes2 = /* @__PURE__ */ __name((p) => p.key[2] === 3e3 ? [AMOUNT3] : Array.from({ length: 20 }, (_, i) => AMOUNT3 * BigInt(i + 1) / 20n), "sizes");
function pathData(p, size) {
  const last = hub_spec_default.pools.at(-1);
  const tails = [p, last].map((q) => word3(q === p ? SPEC2.tokens.USDT : SPEC2.tokens.USDC) + word3(q.key[2]) + word3(q.key[3]) + word3(ZERO) + word3(160) + word3(0));
  return "0xca253dc9" + word3(32) + word3(ZERO) + word3(96) + word3(size) + dynamicArray(tails);
}
__name(pathData, "pathData");
function productionCalls3() {
  const calls = productionCalls2();
  calls.push(...calls.slice(0, 4));
  for (const p of hub_spec_default.pools) calls.push([hub_spec_default.view, false, "0xc815641c" + p.pool_id.slice(2)], [hub_spec_default.view, false, "0xfa6793d5" + p.pool_id.slice(2)]);
  for (const p of hub_spec_default.pools.slice(0, 3)) for (const size of [...sizes2(p), GUARD]) {
    calls.push([hub_spec_default.quoter, true, "0xaa9d21cb" + word3(32) + p.key.map(word3).join("") + word3(1) + word3(size) + word3(256) + word3(0)]);
    calls.push([hub_spec_default.quoter, true, pathData(p, size)]);
  }
  return calls;
}
__name(productionCalls3, "productionCalls");
var CALLS3 = productionCalls3();
var sourcePackets = /* @__PURE__ */ __name(() => [aggregate(CALLS3.slice(0, 292)), aggregate(CALLS3.slice(292))], "sourcePackets");
var PACKETS = sourcePackets();
function decodeMulticall3(result, count = CALLS3.length) {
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
function retainedGroups(base, units3 = 20) {
  const r = base.baseline.readings, curves = r.v3_curves, reserves = r.v2_states;
  const curve = /* @__PURE__ */ __name((p) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT3 * BigInt(q) / BigInt(units3), quote = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote?.available ? [{ amount: BigInt(quote.amount_out), legs: [leg2(p, size, quote.amount_out)] }] : [];
  }), "curve");
  const v2 = /* @__PURE__ */ __name((p) => Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT3 * BigInt(q) / BigInt(units3), out = v2AmountOut(size, BigInt(p.reserve_in), BigInt(p.reserve_out));
    return [{ amount: out, legs: [leg2(p, size, out)] }];
  }), "v2");
  const groups = [...curves.slice(0, 4).map(curve), v2(reserves[0]), v2(reserves[5]), ...curves.slice(8).map(curve)];
  for (const [mid, first, last] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    const final = reserves[last], hub = solveFrontier([...curves.filter((p) => p.b === mid).map(curve), v2(reserves[first])], units3);
    groups.push(hub.map((state) => [...state.values()].map((v) => {
      if (!v.amount) return v;
      const out = v2AmountOut(v.amount, BigInt(final.reserve_in), BigInt(final.reserve_out));
      return { amount: out, legs: [...v.legs, leg2(final, v.amount, out, 2)] };
    })));
  }
  for (const p of base.readings.v4_curves.filter((p2) => sizes(p2).length === 20)) groups.push(Array.from({ length: units3 + 1 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    if (!p.complete_input_guard) return [];
    const size = AMOUNT3 * BigInt(q) / BigInt(units3), quote = p.quotes.find((v) => v.amount_in_wei === String(size));
    return quote?.available ? [{ amount: BigInt(quote.amount_out), legs: [nativeLeg(p, size, quote.amount_out)] }] : [];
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
    const full2 = quotes.find((q) => q.amount_in_wei === String(AMOUNT3)), guard = quotes.at(-1), complete = BigInt(p.liquidity) > 0n && BigInt(pools.at(-1).liquidity) > 0n && full2.available && guard.available && BigInt(guard.usdt_intermediate_base_units) > BigInt(full2.usdt_intermediate_base_units) && BigInt(guard.amount_out) > BigInt(full2.amount_out);
    return { first_pool: p.pool_id, final_pool: pools.at(-1).pool_id, first_fee_ppm: p.key[2], complete_input_guard: complete, quotes };
  });
  if (c !== rows.length) throw Error("Unused evidence.");
  const group = Array.from({ length: 21 }, (_, q) => {
    if (!q) return [{ amount: 0n, legs: [] }];
    const size = AMOUNT3 * BigInt(q) / 20n;
    return paths.flatMap((path, i) => {
      const quote = path.quotes.find((v) => v.amount_in_wei === String(size));
      return path.complete_input_guard && quote?.available ? [{ amount: BigInt(quote.amount_out), legs: [nativeLeg(pools[i], size, quote.usdt_intermediate_base_units), nativeLeg(pools.at(-1), quote.usdt_intermediate_base_units, quote.amount_out, 2)] }] : [];
    });
  });
  const candidates = [...base.readings.ranked_candidates];
  for (const [count, r] of solveFrontier([...retainedGroups(base), group], 20)[20]) candidates.push({ route_id: `hub-frontier-20-${count}`, amount_out: Number(r.amount), legs: r.legs });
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
      amount_in_wei: String(AMOUNT3),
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
  const rows = [292, CALLS3.length - 292].flatMap((count, i) => {
    const r = byId.get(i + 1);
    if (!r || r.jsonrpc !== "2.0" || r.error) throw Error(`RPC failure: ${String(r?.error?.message ?? "invalid reply").slice(0, 120)}`);
    return decodeMulticall3(r.result, count);
  });
  return answerFromResult3(encodeResults(rows), rpc, observed);
}
__name(answerFromPayload, "answerFromPayload");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g8/worker.js
var SPEC3 = SPEC2;
var AMOUNT4 = AMOUNT3;
var STATE_POOLS = [...SPEC3.v3pools, ...SPEC3.pancakepools];
var ZERO2 = "0x" + "0".repeat(40);
var Q192 = 1n << 192n;
var PPM = 1000000n;
var word4 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
function encodeResults2(rows) {
  const tails = rows.map((r) => word4(r.success ? 1 : 0) + word4(64) + word4(r.data.length / 2) + r.data.padEnd(Math.ceil(r.data.length / 64) * 64, "0"));
  let offset = rows.length * 32;
  return "0x" + word4(32) + word4(rows.length) + tails.map((t) => {
    const w = word4(offset);
    offset += t.length / 2;
    return w;
  }).join("") + tails.join("");
}
__name(encodeResults2, "encodeResults");
function aggregate2(calls) {
  const tails = calls.map(([address5, allow, data]) => word4(address5) + word4(allow ? 1 : 0) + word4(96) + word4((data.length - 2) / 2) + data.slice(2).padEnd(Math.ceil((data.length - 2) / 64) * 64, "0"));
  let offset = calls.length * 32;
  return "0x82ad56cb" + word4(32) + word4(calls.length) + tails.map((t) => {
    const w = word4(offset);
    offset += t.length / 2;
    return w;
  }).join("") + tails.join("");
}
__name(aggregate2, "aggregate");
var productionCalls4 = /* @__PURE__ */ __name(() => [...productionCalls3(), ...STATE_POOLS.map((p) => [p.pool, false, "0x3850c7bd"])], "productionCalls");
var CALLS4 = productionCalls4();
var sourcePackets2 = /* @__PURE__ */ __name(() => [aggregate2(CALLS4.slice(0, 292)), aggregate2(CALLS4.slice(292))], "sourcePackets");
var PACKETS2 = sourcePackets2();
function sourceRequest(block = "latest") {
  return [...PACKETS2.map((data, i) => ({ jsonrpc: "2.0", id: i + 1, method: "eth_call", params: [{ to: SPEC3.multicall, data, gas: "0x1c9c380" }, block] })), { jsonrpc: "2.0", id: 3, method: "eth_getBlockByNumber", params: [block, false] }];
}
__name(sourceRequest, "sourceRequest");
var integer2 = /* @__PURE__ */ __name((r, i = 0, n = 1) => {
  if (!r?.success || r.data.length !== 64 * n) throw Error("Missing pool-state evidence.");
  return BigInt("0x" + r.data.slice(i * 64, i * 64 + 64));
}, "integer");
var signed2 = /* @__PURE__ */ __name((n) => n >= 1n << 255n ? n - (1n << 256n) : n, "signed");
function readStates(rows) {
  return STATE_POOLS.map((p, i) => {
    const row = rows[i], sqrt = integer2(row, 0, 7), tick = signed2(integer2(row, 1, 7)), unlocked = integer2(row, 6, 7);
    if (sqrt <= 0n || sqrt >= 1n << 160n || tick < -887272n || tick > 887272n || unlocked > 1n) throw Error("Invalid pool slot0.");
    return { ...p, sqrt_price_x96: String(sqrt), tick: Number(tick), unlocked: unlocked === 1n };
  });
}
__name(readStates, "readStates");
function gcd(a, b) {
  a = a < 0n ? -a : a;
  while (b) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}
__name(gcd, "gcd");
function fraction(n, d) {
  if (d <= 0n) throw Error("Invalid rational.");
  const g = gcd(n, d);
  return { numerator: String(n / g), denominator: String(d / g) };
}
__name(fraction, "fraction");
function bps(n, d) {
  const scaled = n * 100000000n / d, negative = scaled < 0n, value = negative ? -scaled : scaled;
  return `${negative ? "-" : ""}${value / 10000n}.${String(value % 10000n).padStart(4, "0")}`;
}
__name(bps, "bps");
var decimal2 = /* @__PURE__ */ __name((n) => `${Math.floor(n / 1e6)}.${String(n % 1e6).padStart(6, "0")}`, "decimal");
var address2 = /* @__PURE__ */ __name((s) => s === "ETH" ? ZERO2 : SPEC3.tokens[s], "address");
function poolMap(base, states) {
  const native = base.baseline.readings.v4_curves, old = base.baseline.baseline.readings;
  return new Map([...states, ...old.v2_states, ...native, ...base.readings.hub_pools].map((p) => [p.pool ?? p.pool_id, p]));
}
__name(poolMap, "poolMap");
function legEconomics(leg3, p) {
  if (!p || !address2(leg3.token_in) || !address2(leg3.token_out)) throw Error("Missing economic pool.");
  const input = BigInt(leg3.amount_in), output = BigInt(leg3.amount_out), forward = address2(leg3.token_in) < address2(leg3.token_out);
  if (input <= 0n || output <= 0n) throw Error("Invalid leg amount.");
  let n, d, fee, protocol = 0n;
  if (p.reserve_in !== void 0) {
    if (p.a !== leg3.token_in || p.b !== leg3.token_out) throw Error("Reserve direction mismatch.");
    n = BigInt(p.reserve_out);
    d = BigInt(p.reserve_in);
    fee = 3000n;
  } else {
    const sqrt = BigInt(p.sqrt_price_x96), square = sqrt * sqrt;
    n = forward ? square : Q192;
    d = forward ? Q192 : square;
    if (p.pool_id) {
      if (p.key[forward ? 0 : 1] !== address2(leg3.token_in) || p.key[forward ? 1 : 0] !== address2(leg3.token_out)) throw Error("V4 direction mismatch.");
      const packed = BigInt(p.protocol_fee_packed), lp = BigInt(p.lp_fee_ppm);
      if ((packed & 4095n) > 1000n || packed >> 12n > 1000n) throw Error("Invalid directional protocol fee.");
      protocol = forward ? packed & 4095n : packed >> 12n;
      fee = lp + protocol - lp * protocol / PPM;
    } else {
      if (p.a !== leg3.token_in || p.b !== leg3.token_out) throw Error("Pool direction mismatch.");
      fee = BigInt(p.fee);
    }
  }
  if (n <= 0n || d <= 0n || fee < 0n || fee >= PPM) throw Error("Invalid marginal reference.");
  const expectedN = input * n * (PPM - fee), expectedD = d * PPM, shortfall = expectedN - output * expectedD;
  return {
    pool: leg3.pool,
    token_out: leg3.token_out,
    zero_for_one: forward,
    swap_fee_ppm: Number(fee),
    directional_protocol_fee_ppm: Number(protocol),
    marginal_rate_output_base_units_per_input_base_unit: fraction(n, d),
    fee_adjusted_marginal_output_base_units: String(expectedN / expectedD),
    quote_output_base_units: String(output),
    price_impact_after_fee_bps: bps(shortfall, expectedN),
    reference: "Pre-trade marginal pool price after configured swap fees; shortfall includes finite-size impact and integer rounding, not realized execution slippage."
  };
}
__name(legEconomics, "legEconomics");
function gasBudgets(base, header) {
  const raw = header.baseFeePerGas;
  if (typeof raw !== "string" || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(raw)) throw Error("Invalid base fee.");
  const fee = BigInt(raw);
  if (fee <= 0n || fee >= 1n << 128n) throw Error("Invalid base fee.");
  const frontier = base.readings.execution_frontier, simple = frontier[0], price = BigInt(simple.amount_out);
  const against = frontier.slice(0, -1).map((r) => {
    const gap = BigInt(base.amount_out - r.amount_out), denom = fee * price;
    return {
      alternative_route_id: r.route_id,
      alternative_pool_swaps: r.pool_swaps,
      alternative_amount_out: r.amount_out,
      gross_gain_base_units: Number(gap),
      extra_gas_strict_break_even_ceiling: String((gap * AMOUNT4 + denom - 1n) / denom),
      decision_rule: "Selected route beats this alternative net only if extra total cost is below the gross gain; with base-fee-only gas and this ETH valuation, incremental gas must be strictly below the ceiling."
    };
  });
  return {
    block_hash: header.hash,
    base_fee_per_gas_wei: String(fee),
    eth_valuation_usdc_base_units_per_eth: simple.amount_out,
    valuation_route_id: simple.route_id,
    comparisons: against,
    transaction_gas_estimated: false,
    priority_fee_included: false,
    interpretation: "Gas ceilings use the observed one-ETH one-pool USDC quote to value ETH and current-block base fee only; priority fees and other incremental costs reduce the allowance. They are conditional budgets, not gas estimates or a measured net optimum."
  };
}
__name(gasBudgets, "gasBudgets");
function enrich(base, states, header) {
  if (!header || header.number !== "0x" + base.readings.block_number.toString(16) || header.parentHash?.toLowerCase() !== base.readings.parent_block_hash.toLowerCase() || Number(BigInt(header.timestamp)) * 1e3 !== Date.parse(base.as_of) || !/^0x[0-9a-f]{64}$/i.test(header.hash ?? "")) throw Error("Header and quote block mismatch.");
  const pools = poolMap(base, states), economics = base.readings.selected_route.legs.map((l) => legEconomics(l, pools.get(l.pool))), gas = gasBudgets(base, header);
  const one = base.readings.execution_frontier[0], gain = base.amount_out - one.amount_out, budget = gas.comparisons[0]?.extra_gas_strict_break_even_ceiling;
  const summary = `Selling exactly 1 ETH on Ethereum quotes ${decimal2(base.amount_out)} USDC across ${base.readings.selected_route.legs.length} pool swaps, the highest gross output in the finite verified route search, versus ${decimal2(one.amount_out)} USDC in one pool${budget ? `, with only ${decimal2(gain)} USDC of extra-cost allowance (incremental gas strictly below ${budget} units at this block's base fee and quote valuation, before priority fees)` : ""}; pool fees and price impact are included, per-hop impact is reported, and transaction gas and realized proceeds are unmeasured.`;
  return {
    status: "ok",
    amount_out: base.amount_out,
    summary,
    source: base.source,
    as_of: base.as_of,
    observed_at: base.observed_at,
    readings: {
      ...base.readings,
      source_coverage: { ...base.readings.source_coverage, contract_results: 416, successful_results: base.readings.source_coverage.successful_results + states.length, pool_slot0_states: states.length },
      selected_leg_economics: economics,
      network_cost: gas,
      scope: base.readings.scope + " Same-block slot0 for 24 V3 pools and a matching block header add fee-adjusted marginal impact and conditional gas ceilings.",
      limits: base.readings.limits + " Marginal impact includes rounding; gas ceilings omit priority fees and are not estimated execution gas."
    },
    pool_states: states,
    block_header: header,
    baseline: base
  };
}
__name(enrich, "enrich");
function answerFromPayload2(records, rpc, observed = Date.now()) {
  if (!Array.isArray(records) || records.length !== 3 || records.some((r) => r.jsonrpc !== "2.0" || r.error) || new Set(records.map((r) => r.id)).size !== 3) throw Error("Invalid RPC batch.");
  const byId = new Map(records.map((r) => [r.id, r]));
  if (![1, 2, 3].every((i) => byId.has(i))) throw Error("Invalid RPC IDs.");
  const second = decodeMulticall3(byId.get(2).result, 124), states = readStates(second.slice(100));
  const base = answerFromPayload([byId.get(1), { ...byId.get(2), result: encodeResults2(second.slice(0, 100)) }], rpc, observed);
  return enrich(base, states, byId.get(3).result);
}
__name(answerFromPayload2, "answerFromPayload");
function compactAnswer(full) {
  const { pool_states, block_header, baseline, ...a } = full, { ranked_candidates, hub_pools, hub_paths, ...r } = a.readings;
  return { ...a, readings: {
    ...r,
    selected_leg_economics: r.selected_leg_economics.map(({ pool, swap_fee_ppm, price_impact_after_fee_bps }) => ({ pool, swap_fee_ppm, price_impact_after_fee_bps })),
    network_cost: { ...r.network_cost, comparisons: r.network_cost.comparisons.map(({ decision_rule, ...v }) => v) },
    execution_frontier: r.execution_frontier.map(({ legs, ...v }) => v)
  }, evidence_path: `/proof?block=${r.block_number}` };
}
__name(compactAnswer, "compactAnswer");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g9/worker.js
var SPEC4 = SPEC3;
var sourceRequest2 = sourceRequest;
var HEADER_FIELDS = ["number", "hash", "parentHash", "timestamp", "baseFeePerGas"];
var PRIMARY = "https://rpc.mevblocker.io";
var FALLBACK = "https://ethereum-rpc.publicnode.com";
var CONFIRM = "https://eth.drpc.org";
function recordsById(records) {
  if (!Array.isArray(records) || records.length !== 3 || records.some((r) => r?.jsonrpc !== "2.0" || r.error) || new Set(records.map((r) => r.id)).size !== 3) throw Error("Invalid RPC batch.");
  const map = new Map(records.map((r) => [r.id, r]));
  if (![1, 2, 3].every((i) => map.has(i)) || ![1, 2].every((i) => /^0x(?:[0-9a-f]{2})+$/i.test(map.get(i).result ?? "")) || !map.get(3).result) throw Error("Invalid RPC results.");
  return map;
}
__name(recordsById, "recordsById");
function assertFresh(header, at = Date.now()) {
  if (!/^0x[1-9a-f][0-9a-f]*$/i.test(header.number ?? "") || !/^0x[1-9a-f][0-9a-f]*$/i.test(header.timestamp ?? "")) throw Error("Invalid block identity.");
  const timestamp = Number(BigInt(header.timestamp)) * 1e3;
  if (!Number.isSafeInteger(timestamp) || at - timestamp > 6e4 || timestamp - at > 15e3) throw Error("Stale or future source block.");
}
__name(assertFresh, "assertFresh");
function canonicalEvidence(records) {
  const map = recordsById(records), header = map.get(3).result;
  return JSON.stringify([map.get(1).result.toLowerCase(), map.get(2).result.toLowerCase(), HEADER_FIELDS.map((k) => header[k]?.toLowerCase())]);
}
__name(canonicalEvidence, "canonicalEvidence");
function compareSources(primary, confirmation) {
  const a = recordsById(primary), b = recordsById(confirmation);
  for (const id of [1, 2]) if (a.get(id).result.toLowerCase() !== b.get(id).result.toLowerCase()) throw Error("Independent contract results disagree.");
  for (const key of HEADER_FIELDS) {
    const left = a.get(3).result[key], right = b.get(3).result[key];
    if (typeof left !== "string" || typeof right !== "string" || left.toLowerCase() !== right.toLowerCase()) throw Error(`Independent block ${key} disagrees.`);
  }
  return true;
}
__name(compareSources, "compareSources");
async function evidenceDigest(records) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonicalEvidence(records)));
  return [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, "0")).join("");
}
__name(evidenceDigest, "evidenceDigest");
async function confirmedAnswer(primary, confirmation, source, confirmationSource, at = Date.now()) {
  source = source.replace(/\/$/, "");
  confirmationSource = confirmationSource.replace(/\/$/, "");
  if (![PRIMARY, FALLBACK].includes(source) || ![PRIMARY, FALLBACK, CONFIRM].includes(confirmationSource) || source === confirmationSource) throw Error("Independent approved sources required.");
  compareSources(primary, confirmation);
  assertFresh(recordsById(primary).get(3).result, at);
  const baseline = answerFromPayload2(primary, source, at), hash = await evidenceDigest(primary);
  const verification = {
    status: "matched",
    sources: [source, confirmationSource],
    block_hash: baseline.block_header.hash,
    contract_results_compared: 416,
    evidence_sha256: hash,
    verified_at: new Date(at).toISOString(),
    method: "Two independently operated public RPC transports; all contract-result bytes and economic block-identity fields must match at the identical pinned height.",
    finality: "Recent mainnet head, not finalized; two transports are not two independent markets or proof of future execution."
  };
  return {
    ...baseline,
    summary: `Two public RPCs confirm the same block and all 416 contract results: ${baseline.summary[0].toLowerCase() + baseline.summary.slice(1)}`,
    verification,
    baseline
  };
}
__name(confirmedAnswer, "confirmedAnswer");
function compactAnswer2(full) {
  const original = compactAnswer(full.baseline), block = original.readings.block_number;
  return {
    ...original,
    summary: full.summary,
    verification: full.verification,
    evidence_path: `/proof?block=${block}&proof=${full.verification.evidence_sha256}`
  };
}
__name(compactAnswer2, "compactAnswer");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g11/transport.js
var SPEC5 = SPEC4;

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g11/worker.js
var SPEC6 = SPEC5;
var decimals = { ETH: 18, ...Object.fromEntries(Object.keys(SPEC6.tokens).map((t, i) => [t, SPEC6.decimals[i]])) };
function units(value, token3) {
  if (!/^(0|[1-9][0-9]*)$/.test(String(value)) || !Object.hasOwn(decimals, token3)) throw Error("Invalid token amount.");
  const n = BigInt(value), scale = 10n ** BigInt(decimals[token3]);
  const fraction3 = (n % scale).toString().padStart(decimals[token3], "0").replace(/0+$/, "");
  return `${n / scale}${fraction3 ? "." + fraction3 : ""}`;
}
__name(units, "units");
function planAnswer(original) {
  if (original.status !== "ok") return original;
  const r = original.readings, v = original.verification, route = r?.selected_route;
  if (!route || v?.status !== "matched" || v.contract_results_compared !== 416 || new Set(v.sources).size !== 2 || route.amount_out !== original.amount_out || r.chain_id !== 1 || r.amount_in_wei !== "1000000000000000000") throw Error("Incomplete confirmed route.");
  const legs = route.legs, economics = r.selected_leg_economics;
  if (!legs.length || !Array.isArray(economics) || economics.length !== legs.length || new Set(legs.map((l) => l.pool)).size !== legs.length) throw Error("Incomplete unique-pool economics.");
  let eth = 0n, wrap = 0n, out = 0n;
  const balances = /* @__PURE__ */ new Map();
  const descriptions = legs.map((l, index) => {
    const e = economics[index];
    if (e.pool !== l.pool || !Number.isInteger(e.swap_fee_ppm) || e.swap_fee_ppm < 0 || e.swap_fee_ppm >= 1e6 || !["Uniswap V2", "Uniswap V3", "Uniswap V4", "Pancake V3", "Sushi V2"].includes(l.venue)) throw Error("Invalid leg economics.");
    const a = BigInt(l.amount_in), b = BigInt(l.amount_out);
    if (a <= 0n || b <= 0n) throw Error("Empty route leg.");
    if (l.token_in === "ETH" || l.token_in === "WETH") {
      eth += a;
      if (l.token_in === "WETH") wrap += a;
    } else balances.set(l.token_in, (balances.get(l.token_in) || 0n) - a);
    if (l.token_out === "USDC") out += b;
    else balances.set(l.token_out, (balances.get(l.token_out) || 0n) + b);
    return `${units(l.amount_in, l.token_in)} ${l.token_in}>${l.token_out} ${l.venue} ${e.swap_fee_ppm}ppm`;
  });
  if (eth !== 1000000000000000000n || out !== BigInt(original.amount_out) || [...balances.values()].some((n) => n !== 0n)) throw Error("Unbalanced route plan.");
  const one = r.execution_frontier[0];
  if (one.pool_swaps !== 1 || one.amount_out > original.amount_out) throw Error("Invalid simpler alternative.");
  const amount = units(original.amount_out, "USDC"), gain = original.amount_out - one.amount_out;
  const wrapping = wrap ? `Wrap ${units(wrap, "ETH")} ETH 1:1 to WETH.` : "Native ETH; no wrapping.";
  const decision = gain > 0 ? `One-pool alternative: ${units(one.amount_out, "USDC")} USDC; choose this plan only if extra total cost is below ${units(gain, "USDC")} USDC.` : "One pool reaches this maximum; no split improves output.";
  return {
    answer: `Sell exactly 1 ETH on Ethereum: ${amount} USDC (${original.amount_out} base units) before gas. Plan: ${descriptions.join("; ")}. ${wrapping} ${decision} Fees and price impact included. Bounded gross maximum, not global/net optimum or guaranteed proceeds. Two RPCs match all 416 results at block ${r.block_number}; pool IDs, per-hop outputs and impact in proof.`,
    amount_out: original.amount_out,
    status: "ok",
    summary: `${amount} USDC quoted for 1 ETH via ${legs.length} pool swap${legs.length === 1 ? "" : "s"} before gas.`,
    source: original.source,
    as_of: original.as_of,
    block_number: r.block_number,
    confirmed_sources: v.sources,
    evidence_path: original.evidence_path
  };
}
__name(planAnswer, "planAnswer");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g12/worker.js
var compactAnswer4 = compactAnswer2;
var confirmedAnswer3 = confirmedAnswer;
var HEADER_FIELDS2 = ["number", "hash", "parentHash", "timestamp", "baseFeePerGas"];
var PRIMARY2 = "https://rpc.mevblocker.io";
var FALLBACK2 = "https://ethereum-rpc.publicnode.com";
var CONFIRM2 = "https://eth.drpc.org";
var discoveryRequest = /* @__PURE__ */ __name(() => ({ jsonrpc: "2.0", id: 4, method: "eth_getBlockByNumber", params: ["latest", false] }), "discoveryRequest");
function assertFresh2(header, at) {
  for (const key of ["number", "timestamp", "baseFeePerGas"])
    if (!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(header?.[key] ?? "")) throw Error("Invalid block quantity.");
  for (const key of ["hash", "parentHash"])
    if (!/^0x[0-9a-f]{64}$/i.test(header[key] ?? "")) throw Error("Invalid block hash.");
  const time = Number(BigInt(header.timestamp)) * 1e3;
  if (!Number.isSafeInteger(time) || at - time > 6e4 || time - at > 15e3) throw Error("Stale or future source block.");
}
__name(assertFresh2, "assertFresh");
function sourceRequest4(header) {
  if (!/^0x[0-9a-f]{64}$/i.test(header?.hash ?? "") || !/^0x[1-9a-f][0-9a-f]*$/i.test(header.number ?? "")) throw Error("Fixed block identity required.");
  return sourceRequest2(header.number).map((r) => r.method === "eth_call" ? {
    ...r,
    params: [{ ...r.params[0], gas: "0x2625a00" }, { blockHash: header.hash, requireCanonical: true }]
  } : r);
}
__name(sourceRequest4, "sourceRequest");
function planAnswer2(full) {
  const answer = planAnswer(compactAnswer4(full));
  return { ...answer, block_hash: full.verification.block_hash };
}
__name(planAnswer2, "planAnswer");
function recordsById2(records) {
  if (!Array.isArray(records) || records.length !== 3 || records.some((r) => r?.jsonrpc !== "2.0" || r.error) || new Set(records.map((r) => r.id)).size !== 3) throw Error("Invalid RPC batch.");
  const map = new Map(records.map((r) => [r.id, r]));
  if (![1, 2, 3].every((i) => map.has(i)) || ![1, 2].every((i) => /^0x(?:[0-9a-f]{2})+$/i.test(map.get(i).result ?? "")) || !map.get(3).result) throw Error("Invalid RPC results.");
  return map;
}
__name(recordsById2, "recordsById");
function assertPin(records, header, at) {
  const actual = recordsById2(records).get(3).result;
  assertFresh2(actual, at);
  for (const key of HEADER_FIELDS2)
    if (actual[key].toLowerCase() !== header[key].toLowerCase()) throw Error(`Discovered block ${key} changed.`);
}
__name(assertPin, "assertPin");
var json = /* @__PURE__ */ __name((body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  ...headers
} }), "json");
var unavailable = /* @__PURE__ */ __name((code, message, status = 200, extra = {}) => json({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null, ...extra }, status), "unavailable");
function createMiner2({ fetcher = /* @__PURE__ */ __name((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name(() => Date.now(), "clock"), cache = null, timeoutMs = 3e3, totalBudgetMs = 9e3 } = {}) {
  let memo, pending;
  const cooldowns = /* @__PURE__ */ new Map(), failures = [], proofs = /* @__PURE__ */ new Map();
  async function rpc(endpoint, request, deadline) {
    if ((cooldowns.get(endpoint) || 0) > clock()) throw Error(`RPC cooldown at ${new URL(endpoint).hostname}.`);
    const duration = Math.min(timeoutMs, deadline - clock());
    if (duration <= 0) throw Error("Total source deadline exceeded.");
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), duration), start = clock();
    let raw = null, status = null;
    try {
      const response = await fetcher(endpoint, {
        method: "POST",
        redirect: "manual",
        signal: controller.signal,
        headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routepin/12.0 (bounded sequential read-only Ethereum simulation)" },
        body: JSON.stringify(request)
      });
      status = response.status;
      if (status === 429) {
        const retry = Number(response.headers.get("retry-after"));
        cooldowns.set(endpoint, clock() + 1e3 * (Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60));
      }
      if (!response.body) throw Error(`RPC HTTP ${status} at ${new URL(endpoint).hostname}.`);
      const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
      let text = "", size = 0;
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 5e5) {
          await reader.cancel();
          throw Error("RPC response too large.");
        }
        text += decoder.decode(value, { stream: true });
      }
      raw = text + decoder.decode();
      if (!response.ok) throw Error(`RPC HTTP ${status} at ${new URL(endpoint).hostname}.`);
      const records = JSON.parse(raw);
      if (Array.isArray(request)) recordsById2(records);
      else if (records?.jsonrpc !== "2.0" || records.id !== 4 || records.error || !records.result) throw Error("Invalid discovery response.");
      return { source: endpoint, request, raw_response: raw, records, latency_ms: Math.max(0, clock() - start) };
    } catch (e) {
      failures.push({
        source: endpoint,
        observed_at: new Date(clock()).toISOString(),
        request,
        http_status: status,
        raw_response: raw,
        reason: String(e.message).slice(0, 200)
      });
      if (failures.length > 2) failures.shift();
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
  __name(rpc, "rpc");
  function validMemo(entry) {
    if (!entry || !Number.isFinite(entry.at) || clock() < entry.at || clock() - entry.at >= 3e4) return false;
    try {
      assertFresh2(entry.header, clock());
      return entry.answer?.status === "ok" && entry.answer.block_hash === entry.header.hash && entry.answer.block_number === Number(BigInt(entry.header.number));
    } catch {
      return false;
    }
  }
  __name(validMemo, "validMemo");
  async function quote(origin) {
    if (validMemo(memo)) return memo.answer;
    if (pending) return pending;
    pending = (async () => {
      const memoKey = new Request(origin + "/__internal_verified_route_v12");
      if (cache) {
        const saved = await cache.match(memoKey);
        if (saved) {
          const entry = await saved.json();
          if (validMemo(entry) && await cache.match(new Request(origin + entry.answer.evidence_path))) {
            memo = entry;
            return memo.answer;
          }
        }
      }
      const deadline = clock() + totalBudgetMs;
      let discovery;
      try {
        discovery = await rpc(PRIMARY2, discoveryRequest(), deadline);
      } catch {
        discovery = await rpc(FALLBACK2, discoveryRequest(), deadline);
      }
      const header = discovery.records.result;
      assertFresh2(header, clock());
      const request = sourceRequest4(header);
      let primary;
      try {
        primary = await rpc(discovery.source, request, deadline);
      } catch {
        primary = await rpc(discovery.source === PRIMARY2 ? FALLBACK2 : PRIMARY2, request, deadline);
      }
      assertPin(primary.records, header, clock());
      let confirmation;
      try {
        confirmation = await rpc(CONFIRM2, request, deadline);
      } catch {
        confirmation = await rpc(primary.source === PRIMARY2 ? FALLBACK2 : PRIMARY2, request, deadline);
      }
      assertPin(confirmation.records, header, clock());
      const full = await confirmedAnswer3(primary.records, confirmation.records, primary.source, confirmation.source, clock());
      full.verification.state_reference = { blockHash: header.hash, requireCanonical: true };
      full.verification.method = "Both source simulations use EIP-1898 canonical block hash; all 416 results and discovered economic block fields match on two independent RPC operators.";
      const answer = planAnswer2(full);
      const proof = {
        source: primary.source,
        confirmation_source: confirmation.source,
        block_number: answer.block_number,
        observed_at: full.observed_at,
        verified_at: full.verification.verified_at,
        discovery_source: discovery.source,
        discovery_request: discovery.request,
        discovery_raw_response: discovery.raw_response,
        request: primary.request,
        raw_response: primary.raw_response,
        confirmation_request: confirmation.request,
        confirmation_raw_response: confirmation.raw_response,
        upstream_latency_ms: { discovery: discovery.latency_ms, primary: primary.latency_ms, confirmation: confirmation.latency_ms },
        answer: full
      };
      const key = origin + answer.evidence_path;
      proofs.set(key, proof);
      if (proofs.size > 4) proofs.delete(proofs.keys().next().value);
      if (cache) await cache.put(new Request(key), json(proof, 200, { "cache-control": "public, max-age=180" }));
      memo = { at: clock(), header, answer };
      if (cache) await cache.put(memoKey, json(memo, 200, { "cache-control": "public, max-age=30" }));
      return answer;
    })();
    try {
      return await pending;
    } finally {
      pending = void 0;
    }
  }
  __name(quote, "quote");
  return { async fetch(request) {
    if (request.url.length > 2048) return unavailable("invalid_request", "URL too long.", 400);
    const url = new URL(request.url);
    if (request.method !== "GET") return unavailable("invalid_method", "Use GET.", 405);
    if (url.pathname === "/health") return json({ status: "ok", intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL", version: "12.0.0", canonical_hash_pinning: true });
    if (url.pathname === "/__source_errors") {
      const cached = cache ? await cache.match(new Request(url.origin + "/__source_errors")) : null;
      return cached ?? json({ errors: failures });
    }
    if (url.pathname === "/proof") {
      if (!/^\d+$/.test(url.searchParams.get("block") ?? "") || !/^[0-9a-f]{64}$/.test(url.searchParams.get("proof") ?? "") || [...url.searchParams.keys()].some((k) => !["block", "proof"].includes(k)) || url.searchParams.getAll("block").length !== 1 || url.searchParams.getAll("proof").length !== 1)
        return unavailable("invalid_proof", "Use the exact content-addressed evidence_path.", 400);
      const key = url.origin + `/proof?block=${url.searchParams.get("block")}&proof=${url.searchParams.get("proof")}`;
      const saved = cache ? await cache.match(new Request(key)) : null;
      return saved ?? (proofs.has(key) ? json(proofs.get(key)) : unavailable("proof_expired", "Proof not retained in this colo.", 404));
    }
    if (url.pathname !== "/route") return unavailable("not_found", "Unknown route.", 404);
    if ([...url.searchParams.keys()].some((k) => k !== "pair") || url.searchParams.getAll("pair").length > 1) return unavailable("invalid_request", "Send one pair parameter.", 400);
    if (![null, "ETH/USDC", "{pair}"].includes(url.searchParams.get("pair"))) return unavailable("unsupported_pair", "Exactly 1 ETH into Ethereum USDC only.", 400);
    try {
      return json(await quote(url.origin));
    } catch (e) {
      if (cache && failures.length) {
        try {
          await cache.put(new Request(url.origin + "/__source_errors"), json({ errors: failures }, 200, { "cache-control": "public, max-age=180" }));
        } catch {
        }
      }
      return unavailable("source_unavailable", `Hash-pinned confirmed current quote unavailable: ${String(e.message).slice(0, 200)}`, 200, {
        upstream_errors: failures.map(({ source, observed_at, http_status, reason, raw_response }) => ({
          source,
          observed_at,
          http_status,
          reason,
          ...raw_response && raw_response.length <= 4096 ? { raw_response } : {}
        })),
        diagnostics_path: "/__source_errors"
      });
    }
  } };
}
__name(createMiner2, "createMiner");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g13/sized-route.js
var TOKENS = {
  WETH: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  WBTC: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599",
  USDC: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"
};
var MULTICALL = "0xca11bde05977b3631167028862be2a173976ca11";
var FACTORY = "0x1f98431c8ad98523631ae4a59f267346ea31f984";
var QUOTER = "0x61ffe014ba17989e743c5f6cb21bf9697530b21e";
var PRIMARY3 = "https://rpc.mevblocker.io";
var CONFIRM3 = "https://ethereum-rpc.publicnode.com";
var CONFIRM_FALLBACK = "https://eth.drpc.org";
var ZERO3 = "0x" + "0".repeat(40);
var FEES = [100, 500, 3e3, 1e4];
var feesFor = /* @__PURE__ */ __name((trade) => trade.token === "WBTC" ? [500, 3e3, 1e4] : FEES, "feesFor");
var word5 = /* @__PURE__ */ __name((value) => BigInt(value).toString(16).padStart(64, "0"), "word");
var bytes3 = /* @__PURE__ */ __name((hex) => word5(hex.length / 2) + hex.padEnd(Math.ceil(hex.length / 64) * 64, "0"), "bytes");
var json2 = /* @__PURE__ */ __name((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  vary: "x-telegraph-evidence",
  ...extra
} }), "json");
function parseTrade(url) {
  if (url.href.length > 2048 || [...url.searchParams.keys()].some((k) => !["pair", "amount"].includes(k)) || ["pair", "amount"].some((k) => url.searchParams.getAll(k).length > 1)) throw Error("Send one pair and at most one amount.");
  const raw = url.searchParams.get("pair");
  const pair = raw === null || raw === "{pair}" ? "ETH/USDC" : raw;
  if (!["ETH/USDC", "WETH/USDC", "WBTC/USDC", "BTC/USDC"].includes(pair)) throw Error("Use ETH/USDC, WETH/USDC, or WBTC/USDC (BTC denotes WBTC on Ethereum).");
  const token3 = pair.startsWith("ETH/") || pair.startsWith("WETH/") ? "WETH" : "WBTC";
  const decimals3 = token3 === "WETH" ? 18 : 8;
  const text = url.searchParams.get("amount") ?? "1";
  const match = /^(0|[1-9][0-9]{0,2})(?:\.([0-9]+))?$/.exec(text);
  if (!match || (match[2]?.length ?? 0) > decimals3) throw Error("Amount must be a positive exact decimal in input tokens, without exponent notation.");
  const amount = BigInt(match[1]) * 10n ** BigInt(decimals3) + BigInt((match[2] ?? "").padEnd(decimals3, "0"));
  if (amount <= 0n || amount > BigInt(token3 === "WETH" ? 100 : 10) * 10n ** BigInt(decimals3)) throw Error("Maximum size is 100 ETH/WETH or 10 WBTC.");
  return {
    pair,
    token: token3,
    decimals: decimals3,
    amount: String(amount),
    amount_tokens: format(amount, decimals3),
    canonical: pair === "ETH/USDC" && amount === 10n ** 18n
  };
}
__name(parseTrade, "parseTrade");
function format(value, decimals3) {
  const amount = BigInt(value), scale = 10n ** BigInt(decimals3);
  const fraction3 = (amount % scale).toString().padStart(decimals3, "0").replace(/0+$/, "");
  return `${amount / scale}${fraction3 ? "." + fraction3 : ""}`;
}
__name(format, "format");
function aggregate3(calls) {
  const tuples = calls.map(([to, allow, data]) => word5(to) + word5(allow ? 1 : 0) + word5(96) + bytes3(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tuples.map((tuple) => {
    const current = word5(offset);
    offset += tuple.length / 2;
    return current;
  });
  return "0x82ad56cb" + word5(32) + word5(calls.length) + offsets.join("") + tuples.join("");
}
__name(aggregate3, "aggregate");
function sizedCalls(trade) {
  const input = TOKENS[trade.token], calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((data) => [MULTICALL, false, data]);
  calls.push(...Object.values(TOKENS).map((to) => [to, false, "0x313ce567"]));
  const pool = /* @__PURE__ */ __name((a, b, fee) => [FACTORY, false, "0x1698ee82" + word5(a) + word5(b) + word5(fee)], "pool");
  const quote = /* @__PURE__ */ __name((a, b, amount, fee) => [QUOTER, true, "0xc6a5026a" + word5(a) + word5(b) + word5(amount) + word5(fee) + word5(0)], "quote");
  const fees = feesFor(trade);
  calls.push(...fees.map((fee) => pool(input, TOKENS.USDC, fee)));
  for (const fee of fees) for (let size = 1; size <= 4; size++) {
    calls.push(quote(input, TOKENS.USDC, BigInt(trade.amount) * BigInt(size) / 4n, fee));
  }
  if (trade.token === "WBTC") {
    for (const fee of [500, 3e3, 1e4]) calls.push(pool(input, TOKENS.WETH, fee));
    for (const fee of [100, 500, 3e3]) calls.push(pool(TOKENS.WETH, TOKENS.USDC, fee));
    for (const fee of [500, 3e3, 1e4]) calls.push(quote(input, TOKENS.WETH, trade.amount, fee));
    for (const first of [500, 3e3, 1e4]) for (const last of [100, 500, 3e3]) {
      const path = input.slice(2) + first.toString(16).padStart(6, "0") + TOKENS.WETH.slice(2) + last.toString(16).padStart(6, "0") + TOKENS.USDC.slice(2);
      calls.push([QUOTER, true, "0xcdca1753" + word5(64) + word5(trade.amount) + bytes3(path)]);
    }
  }
  return calls;
}
__name(sizedCalls, "sizedCalls");
function sizedRequest(trade, header) {
  return { jsonrpc: "2.0", id: 1, method: "eth_call", params: [
    { to: MULTICALL, data: aggregate3(sizedCalls(trade)), gas: "0x2625a00" },
    { blockHash: header.hash, requireCanonical: true }
  ] };
}
__name(sizedRequest, "sizedRequest");
function decode(raw, count) {
  if (typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length % 64 !== 2 || raw.length > 160002) throw Error("Invalid ABI result.");
  const hex = raw.slice(2), length = hex.length / 2;
  const read = /* @__PURE__ */ __name((offset2) => {
    if (!Number.isSafeInteger(offset2) || offset2 < 0 || offset2 % 32 || offset2 + 32 > length) throw Error("ABI bounds.");
    return BigInt("0x" + hex.slice(offset2 * 2, offset2 * 2 + 64));
  }, "read");
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw Error("ABI count.");
  let offset = count * 32;
  const rows = [];
  for (let i = 0; i < count; i++) {
    if (read(64 + i * 32) !== BigInt(offset)) throw Error("ABI tuple offset.");
    const start = 64 + offset, success = read(start), n = Number(read(start + 64)), padded = Math.ceil(n / 32) * 32;
    if (success > 1n || read(start + 32) !== 64n || !Number.isSafeInteger(n) || n < 0 || start + 96 + padded > length || /[^0]/.test(hex.slice((start + 96 + n) * 2, (start + 96 + padded) * 2))) throw Error("ABI tuple.");
    rows.push({ success: success === 1n, data: hex.slice((start + 96) * 2, (start + 96 + n) * 2) });
    offset += 96 + padded;
  }
  if (64 + offset !== length) throw Error("Trailing ABI bytes.");
  return rows;
}
__name(decode, "decode");
function integer3(row, index = 0, count = 1) {
  if (!row?.success || row.data.length !== count * 64) throw Error("Missing contract evidence.");
  return BigInt("0x" + row.data.slice(index * 64, (index + 1) * 64));
}
__name(integer3, "integer");
function address3(row) {
  const n = integer3(row);
  if (n >= 1n << 160n) throw Error("Invalid pool address.");
  return "0x" + n.toString(16).padStart(40, "0");
}
__name(address3, "address");
function single(row) {
  if (!row.success) return null;
  const amount = integer3(row, 0, 4), sqrt = integer3(row, 1, 4), ticks = integer3(row, 2, 4), gas = integer3(row, 3, 4);
  if (amount <= 0n || sqrt <= 0n || sqrt >= 1n << 160n || ticks > 100000n || gas <= 0n || gas > 10000000n) throw Error("Invalid V3 single quote.");
  return { amount: String(amount), sqrt: String(sqrt), gas: Number(gas) };
}
__name(single, "single");
function sizedPlan(trade, header, raw) {
  const rows = decode(raw, sizedCalls(trade).length);
  let at = 0;
  if (integer3(rows[at++]) !== 1n || integer3(rows[at++]) !== BigInt(header.number) || integer3(rows[at++]) !== BigInt(header.timestamp) || "0x" + rows[at++].data !== header.parentHash.toLowerCase()) throw Error("Quote block mismatch.");
  for (const d of [18, 8, 6]) if (integer3(rows[at++]) !== BigInt(d)) throw Error("Token decimals mismatch.");
  const fees = feesFor(trade), pools = fees.map(() => address3(rows[at++]));
  const curves = fees.map((fee, index) => ({ fee, pool: pools[index], quotes: Array.from({ length: 4 }, () => single(rows[at++])) }));
  const leg3 = /* @__PURE__ */ __name((pool, token_in, token_out, amount_in, amount_out, fee) => ({
    pool,
    venue: "Uniswap V3",
    token_in,
    token_out,
    amount_in: String(amount_in),
    amount_out: String(amount_out),
    fee_ppm: fee
  }), "leg");
  let frontier = /* @__PURE__ */ new Map([[0, { amount: 0n, legs: [] }]]);
  for (const curve of curves) {
    const next = /* @__PURE__ */ new Map();
    for (const [used, previous] of frontier) for (let size = 0; size + used <= 4; size++) {
      const quote = size ? curve.quotes[size - 1] : null;
      const input = BigInt(trade.amount) * BigInt(size) / 4n;
      if (size && (!quote || curve.pool === ZERO3 || input <= 0n)) continue;
      const candidate = {
        amount: previous.amount + BigInt(quote?.amount ?? 0),
        legs: [...previous.legs, ...size ? [leg3(curve.pool, trade.token, "USDC", input, quote.amount, curve.fee)] : []]
      };
      const old = next.get(used + size);
      if (!old || candidate.amount > old.amount || candidate.amount === old.amount && candidate.legs.length < old.legs.length) next.set(used + size, candidate);
    }
    frontier = next;
  }
  const candidates = [];
  for (const curve of curves) if (curve.pool !== ZERO3 && curve.quotes[3]) candidates.push({ amount: BigInt(curve.quotes[3].amount), legs: [leg3(curve.pool, trade.token, "USDC", trade.amount, curve.quotes[3].amount, curve.fee)] });
  const split = frontier.get(4);
  if (split && split.legs.reduce((sum, l) => sum + BigInt(l.amount_in), 0n) === BigInt(trade.amount)) candidates.push(split);
  if (trade.token === "WBTC") {
    const firstPools = [500, 3e3, 1e4].map(() => address3(rows[at++]));
    const lastPools = [100, 500, 3e3].map(() => address3(rows[at++]));
    const firstQuotes = firstPools.map(() => single(rows[at++]));
    for (let first = 0; first < 3; first++) for (let last = 0; last < 3; last++) {
      const row = rows[at++];
      if (!row.success) continue;
      const n = /* @__PURE__ */ __name((i) => integer3(row, i, 10), "n");
      if (n(1) !== 128n || n(2) !== 224n || n(4) !== 2n || n(7) !== 2n || n(0) <= 0n || n(3) <= 0n || n(3) > 10000000n || [n(5), n(6)].some((x) => x <= 0n || x >= 1n << 160n) || [n(8), n(9)].some((x) => x > 100000n)) throw Error("Invalid path quote.");
      const intermediate = firstQuotes[first];
      if (!intermediate || firstPools[first] === ZERO3 || lastPools[last] === ZERO3) continue;
      if (intermediate.sqrt !== String(n(5))) throw Error("First-hop quote mismatch.");
      candidates.push({ amount: n(0), legs: [
        leg3(firstPools[first], "WBTC", "WETH", trade.amount, intermediate.amount, [500, 3e3, 1e4][first]),
        leg3(lastPools[last], "WETH", "USDC", intermediate.amount, n(0), [100, 500, 3e3][last])
      ] });
    }
  }
  if (at !== rows.length) throw Error("Unused source results.");
  candidates.sort((a, b) => a.amount > b.amount ? -1 : a.amount < b.amount ? 1 : a.legs.length - b.legs.length);
  const selected = candidates[0];
  if (!selected || selected.amount <= 0n || selected.amount > BigInt(Number.MAX_SAFE_INTEGER)) throw Error("No complete exact-input route.");
  return {
    amount_out: Number(selected.amount),
    legs: selected.legs,
    contract_results: rows.length,
    candidate_count: candidates.length,
    scope: `${fees.length} direct Uniswap V3 fee tiers (${fees.join("/")} ppm), exact quarter allocations; WBTC additionally compares nine WETH two-hop fee combinations. No reused pools, interpolated quotes, RFQ, V4 or measured transaction gas.`
  };
}
__name(sizedPlan, "sizedPlan");
function fresh(header, now) {
  for (const k of ["number", "timestamp"]) if (!/^0x[1-9a-f][0-9a-f]*$/i.test(header?.[k] ?? "")) throw Error("Invalid block quantity.");
  for (const k of ["hash", "parentHash"]) if (!/^0x[0-9a-f]{64}$/i.test(header[k] ?? "")) throw Error("Invalid block hash.");
  const age = now - Number(BigInt(header.timestamp)) * 1e3;
  if (!Number.isFinite(age) || age > 6e4 || age < -15e3) throw Error("Stale or future block.");
}
__name(fresh, "fresh");
function createSizedMiner({ fetcher = /* @__PURE__ */ __name((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name(() => Date.now(), "clock"), cache = null } = {}) {
  const memos = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Map(), cooldowns = /* @__PURE__ */ new Map(), proofs = /* @__PURE__ */ new Map(), failures = [];
  async function rpc(source, request, deadline) {
    if ((cooldowns.get(source) ?? 0) > clock()) throw Error("Public RPC cooldown.");
    const duration = Math.min(3e3, deadline - clock());
    if (duration <= 0) throw Error("Total source deadline exceeded.");
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), duration);
    let http_status = null, raw_response = null;
    try {
      const response = await fetcher(source, {
        method: "POST",
        redirect: "manual",
        signal: controller.signal,
        headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routeatom/13.1 (bounded sequential public Ethereum quote verification)" },
        body: JSON.stringify(request)
      });
      http_status = response.status;
      if (response.status === 429) {
        const retry = Number(response.headers.get("retry-after"));
        cooldowns.set(source, clock() + 1e3 * (Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60));
      }
      if (!response.body) throw Error(`Public RPC HTTP ${response.status}.`);
      let text = "", size = 0;
      const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 8e4) {
          await reader.cancel();
          throw Error("Oversize RPC response.");
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
      raw_response = text;
      if (!response.ok) throw Error(`Public RPC HTTP ${response.status}.`);
      const parsed = JSON.parse(text);
      if (parsed?.jsonrpc !== "2.0" || parsed.id !== request.id || parsed.error || !parsed.result) throw Error(`Public RPC error: ${String(parsed?.error?.message ?? "invalid response").slice(0, 160)}`);
      return { source, request, raw_response: text, result: parsed.result };
    } catch (error) {
      failures.push({ source, request, http_status, raw_response, observed_at: new Date(clock()).toISOString(), reason: String(error.message).slice(0, 200) });
      if (failures.length > 2) failures.shift();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  __name(rpc, "rpc");
  async function quote(trade, origin) {
    const key = `${trade.pair}:${trade.amount}`, memoKey = new Request(origin + "/__internal_sized_v131?trade=" + encodeURIComponent(key));
    const valid = /* @__PURE__ */ __name((entry) => {
      if (!entry || clock() - entry.at >= 3e4 || clock() < entry.at || entry.proof.trade.pair !== trade.pair || entry.proof.trade.amount !== trade.amount) return false;
      try {
        fresh(entry.proof.header, clock());
        return true;
      } catch {
        return false;
      }
    }, "valid");
    let saved = memos.get(key);
    if (valid(saved)) return saved;
    if (pending.has(key)) return pending.get(key);
    const work = (async () => {
      if (cache) {
        const response = await cache.match(memoKey);
        if (response) {
          const entry2 = await response.json();
          if (valid(entry2)) {
            memos.set(key, entry2);
            return entry2;
          }
        }
      }
      const deadline = clock() + 9e3;
      const discovery = await rpc(PRIMARY3, { jsonrpc: "2.0", id: 4, method: "eth_getBlockByNumber", params: ["latest", false] }, deadline);
      const header = discovery.result;
      fresh(header, clock());
      const request = sizedRequest(trade, header);
      const primary = await rpc(PRIMARY3, request, deadline);
      let confirmation;
      try {
        confirmation = await rpc(CONFIRM3, request, deadline);
      } catch {
        confirmation = await rpc(CONFIRM_FALLBACK, request, deadline);
      }
      fresh(header, clock());
      if (typeof primary.result !== "string" || typeof confirmation.result !== "string" || primary.result.toLowerCase() !== confirmation.result.toLowerCase()) throw Error("Independent exact-size contract results disagree.");
      const plan = sizedPlan(trade, header, primary.result);
      const bound = JSON.stringify([trade, header.hash, primary.result.toLowerCase()]);
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bound)))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const evidence_path = `/sized-proof?block=${Number(BigInt(header.number))}&proof=${digest}`;
      const alias = trade.pair.startsWith("BTC/") ? "BTC here denotes WBTC held on Ethereum; native Bitcoin bridging/redemption is excluded. " : "";
      const wrapping = trade.pair.startsWith("ETH/") ? `Wrap ${trade.amount_tokens} ETH 1:1 to WETH. ` : "";
      const value = format(plan.amount_out, 6);
      const description = plan.legs.map((l) => `${format(l.amount_in, l.token_in === "WBTC" ? 8 : 18)} ${l.token_in}>${l.token_out} ${l.fee_ppm}ppm`).join("; ");
      const answer = {
        status: "ok",
        amount_out: plan.amount_out,
        pair: trade.pair,
        execution_pair: `${trade.token}/USDC`,
        amount_in: trade.amount_tokens,
        amount_in_base_units: trade.amount,
        chain_id: 1,
        answer: `${alias}Sell ${trade.amount_tokens} ${trade.pair.split("/")[0]} on Ethereum: ${value} USDC (${plan.amount_out} base units) before gas. ${wrapping}Plan: ${description}. Fees and finite-size price impact are in the actual simulations. Highest gross output among the stated V3 paths/quarter allocations, not global/net optimality or guaranteed proceeds. Two public RPC operators match all ${plan.contract_results} results at block ${Number(BigInt(header.number))}.`,
        summary: `${value} USDC quoted for ${trade.amount_tokens} ${trade.pair.split("/")[0]} (${trade.token} on Ethereum) through ${plan.legs.length} pool swaps before gas.`,
        source: PRIMARY3,
        confirmed_sources: [PRIMARY3, confirmation.source],
        as_of: new Date(Number(BigInt(header.timestamp)) * 1e3).toISOString(),
        block_number: Number(BigInt(header.number)),
        block_hash: header.hash,
        evidence_path,
        execution_plan: plan
      };
      const proof = { type: "sized-v3", trade, header, discovery, primary, confirmation, answer, verified_at: new Date(clock()).toISOString() };
      const entry = { at: clock(), answer, proof };
      memos.set(key, entry);
      proofs.set(origin + evidence_path, proof);
      if (memos.size > 16) memos.delete(memos.keys().next().value);
      if (proofs.size > 16) proofs.delete(proofs.keys().next().value);
      if (cache) {
        await cache.put(memoKey, json2(entry, 200, { "cache-control": "public, max-age=30" }));
        await cache.put(new Request(origin + evidence_path), json2(proof, 200, { "cache-control": "public, max-age=180" }));
      }
      return entry;
    })();
    pending.set(key, work);
    try {
      return await work;
    } finally {
      pending.delete(key);
    }
  }
  __name(quote, "quote");
  return { async fetch(request, trade) {
    const url = new URL(request.url);
    if (url.pathname === "/sized-proof") {
      if (!/^\d+$/.test(url.searchParams.get("block") ?? "") || !/^[a-f0-9]{64}$/.test(url.searchParams.get("proof") ?? "") || [...url.searchParams.keys()].some((k) => !["block", "proof"].includes(k)) || ["block", "proof"].some((k) => url.searchParams.getAll(k).length !== 1)) return json2({ status: "unavailable", error: { code: "invalid_proof", message: "Use exact evidence_path." }, summary: "Invalid proof URL.", source: null, as_of: null }, 400);
      const key = url.origin + `/sized-proof?block=${url.searchParams.get("block")}&proof=${url.searchParams.get("proof")}`;
      return (cache ? await cache.match(new Request(key)) : null) ?? (proofs.has(key) ? json2(proofs.get(key)) : json2({ status: "unavailable", error: { code: "proof_expired", message: "Proof expired." }, summary: "Proof expired.", source: null, as_of: null }, 404));
    }
    try {
      const entry = await quote(trade, url.origin);
      return request.headers.get("x-telegraph-evidence") === "inline" ? json2({ ...entry.answer, source_evidence: entry.proof }, 200, { "x-telegraph-evidence": "inline" }) : json2(entry.answer);
    } catch (error) {
      return json2({
        status: "unavailable",
        error: { code: "source_unavailable", message: String(error.message).slice(0, 200) },
        summary: "Independently verified exact-size quote unavailable.",
        source: null,
        as_of: null,
        upstream_errors: failures.map(({ source, http_status, raw_response, observed_at, reason }) => ({ source, http_status, observed_at, reason, ...raw_response?.length <= 4096 ? { raw_response } : {} }))
      });
    }
  } };
}
__name(createSizedMiner, "createSizedMiner");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g16/worker.mjs
var INLINE = "x-telegraph-evidence";
var reply = /* @__PURE__ */ __name((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  "vary": INLINE,
  ...extra
} }), "reply");
var failure = /* @__PURE__ */ __name((code, message, status = 200) => reply({
  status: "unavailable",
  error: { code, message },
  summary: message,
  source: null,
  as_of: null
}, status), "failure");
function createMiner3(options = {}) {
  const proofs = /* @__PURE__ */ new Map(), cooldowns = /* @__PURE__ */ new Map();
  const clock = options.clock ?? (() => Date.now());
  const actualFetch = options.fetcher ?? ((...args) => fetch(...args));
  const fetcher = /* @__PURE__ */ __name(async (source, init) => {
    const key = new Request("https://telegraph-s2-routebytes.margyn.workers.dev/__internal_source_cooldown?source=" + encodeURIComponent(source));
    let until = cooldowns.get(source) ?? 0;
    if (options.cache) {
      const saved = await options.cache.match(key);
      if (saved) until = Math.max(until, (await saved.json()).until);
    }
    if (until > clock()) throw Error(`Observed public-source quota cooldown at ${new URL(source).hostname}.`);
    const response = await actualFetch(source, init);
    if (response.status === 429) {
      const retry = Number(response.headers.get("retry-after"));
      let seconds = Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60;
      if (source === "https://eth.drpc.org") seconds = Math.max(seconds, 3600);
      until = clock() + seconds * 1e3;
      cooldowns.set(source, until);
      if (options.cache) await options.cache.put(key, reply(
        { until, source, observed_status: 429 },
        200,
        { "cache-control": `public, max-age=${seconds}` }
      ));
    }
    return response;
  }, "fetcher");
  async function retain(request, response) {
    if (new URL(request.url).pathname !== "/proof" || response?.status !== 200) return;
    const text = await response.clone().text();
    proofs.set(request.url, text);
    if (proofs.size > 4) proofs.delete(proofs.keys().next().value);
  }
  __name(retain, "retain");
  const cache = options.cache ? {
    async match(request) {
      const response = await options.cache.match(request);
      await retain(request, response);
      return response;
    },
    async put(request, response) {
      await retain(request, response);
      await options.cache.put(request, response);
    }
  } : null;
  const pinned = createMiner2({ ...options, fetcher, cache });
  const sized = createSizedMiner({ ...options, fetcher });
  return { async fetch(request) {
    const url = new URL(request.url), mode = request.headers.get(INLINE);
    if (mode !== null && mode !== "inline") return failure("invalid_evidence_mode", "Use X-Telegraph-Evidence: inline, or omit it.", 400);
    if (request.method !== "GET") return failure("invalid_method", "Use GET.", 405);
    if (url.pathname === "/sized-proof") return sized.fetch(request);
    let canonicalRequest = request;
    if (url.pathname === "/route") {
      let trade;
      try {
        trade = parseTrade(url);
      } catch (error) {
        return failure("invalid_request", error.message, 400);
      }
      if (!trade.canonical) return sized.fetch(request, trade);
      const native = new URL(url);
      native.searchParams.delete("amount");
      canonicalRequest = new Request(native, request);
    }
    const response = await pinned.fetch(canonicalRequest);
    if (url.pathname === "/health") return reply({
      ...await response.json(),
      version: "16.0.0",
      proof_cache_representation: "plain UTF-8 strings",
      atomic_inline_evidence: true,
      supported_pairs: ["ETH/USDC", "WETH/USDC", "WBTC/USDC", "BTC/USDC"],
      btc_representation: "WBTC held on Ethereum; native Bitcoin excluded"
    });
    if (url.pathname !== "/route" || mode !== "inline") {
      const headers = new Headers(response.headers);
      headers.set("vary", INLINE);
      return new Response(response.body, { status: response.status, headers });
    }
    const answer = await response.json();
    if (response.status !== 200 || answer.status !== "ok") return reply(answer, response.status);
    try {
      const key = url.origin + answer.evidence_path;
      let text = proofs.get(key);
      if (text === void 0) {
        const saved = await pinned.fetch(new Request(key));
        if (saved.status !== 200) throw Error("Exact source proof unavailable.");
        text = await saved.text();
      }
      const proof = JSON.parse(text);
      if (proof.block_number !== answer.block_number || proof.answer?.amount_out !== answer.amount_out || proof.source !== answer.source || proof.answer?.verification?.evidence_sha256 !== new URL(key).searchParams.get("proof") || JSON.stringify(planAnswer2(proof.answer)) !== JSON.stringify(answer)) throw Error("Source proof does not bind this exact answer.");
      return reply({ ...answer, source_evidence: proof }, 200, { "x-telegraph-evidence": "inline" });
    } catch (error) {
      return failure("evidence_unavailable", `Atomic evidence unavailable: ${String(error.message).slice(0, 180)}`);
    }
  } };
}
__name(createMiner3, "createMiner");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g17/sushi.mjs
var SUSHI = {
  factory: "0xbaceb8ec6b9355dfc0269c18bac9d6e2bdc29c4f",
  quoter: "0x64e8802fe490fa7cc61d3463958199161bb608a7",
  multicall: "0xca11bde05977b3631167028862be2a173976ca11",
  weth: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  usdc: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  fees: [500, 3e3, 1e4]
};
var UNIT = 10n ** 18n;
var ZERO4 = "0x" + "0".repeat(40);
var word6 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var bytes4 = /* @__PURE__ */ __name((h) => word6(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0"), "bytes");
function sushiCalls() {
  const s = SUSHI, calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((d) => [s.multicall, false, d]);
  calls.push([s.quoter, false, "0xc45a0155"]);
  calls.push(...s.fees.map((f) => [s.factory, false, "0x1698ee82" + word6(s.weth) + word6(s.usdc) + word6(f)]));
  for (const fee of s.fees) for (let size = 1; size <= 20; size++) calls.push([
    s.quoter,
    true,
    "0xc6a5026a" + word6(s.weth) + word6(s.usdc) + word6(UNIT * BigInt(size) / 20n) + word6(fee) + word6(0)
  ]);
  return calls;
}
__name(sushiCalls, "sushiCalls");
function sushiPacket(pin, calls = sushiCalls()) {
  const tuples = calls.map(([to, allow, data]) => word6(to) + word6(allow ? 1 : 0) + word6(96) + bytes4(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tuples.map((t) => {
    const v = word6(offset);
    offset += t.length / 2;
    return v;
  });
  return { jsonrpc: "2.0", id: 17, method: "eth_call", params: [{
    to: SUSHI.multicall,
    data: "0x82ad56cb" + word6(32) + word6(calls.length) + offsets.join("") + tuples.join(""),
    gas: "0x2625a00"
  }, pin] };
}
__name(sushiPacket, "sushiPacket");
function decodeSushi(raw, count = sushiCalls().length) {
  if (typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length % 64 !== 2 || raw.length > 160002) throw Error("Malformed Sushi ABI.");
  const h = raw.slice(2), length = h.length / 2;
  const read = /* @__PURE__ */ __name((at) => {
    if (!Number.isSafeInteger(at) || at < 0 || at % 32 || at + 32 > length) throw Error("Sushi ABI bounds.");
    return BigInt("0x" + h.slice(at * 2, at * 2 + 64));
  }, "read");
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw Error("Sushi ABI count.");
  let offset = count * 32;
  const rows = [];
  for (let i = 0; i < count; i++) {
    if (read(64 + i * 32) !== BigInt(offset)) throw Error("Sushi tuple offset.");
    const start = 64 + offset, success = read(start), n = Number(read(start + 64)), padded = Math.ceil(n / 32) * 32;
    if (success > 1n || read(start + 32) !== 64n || !Number.isSafeInteger(n) || start + 96 + padded > length || /[^0]/.test(h.slice((start + 96 + n) * 2, (start + 96 + padded) * 2))) throw Error("Sushi tuple shape.");
    rows.push({ success: success === 1n, data: h.slice((start + 96) * 2, (start + 96 + n) * 2) });
    offset += 96 + padded;
  }
  if (64 + offset !== length) throw Error("Trailing Sushi ABI.");
  return rows;
}
__name(decodeSushi, "decodeSushi");
function unpackCalls(data) {
  if (!data.startsWith("0x82ad56cb")) throw Error("Expected Multicall3 ABI.");
  const h = data.slice(10), read = /* @__PURE__ */ __name((at) => BigInt("0x" + h.slice(at * 2, at * 2 + 64)), "read");
  if (read(0) !== 32n) throw Error("Invalid call array offset.");
  const count = Number(read(32));
  if (count !== 124) throw Error("Expected 124 inherited second-packet calls.");
  return Array.from({ length: count }, (_, i) => {
    const start = 64 + Number(read(64 + i * 32)), to = read(start), allow = read(start + 32), offset = read(start + 64);
    if (to >= 1n << 160n || allow > 1n || offset !== 96n) throw Error("Invalid call tuple.");
    const n = Number(read(start + 96));
    return ["0x" + to.toString(16).padStart(40, "0"), allow === 1n, "0x" + h.slice((start + 128) * 2, (start + 128 + n) * 2)];
  });
}
__name(unpackCalls, "unpackCalls");
function packResults(rows) {
  const tuples = rows.map((r) => word6(r.success ? 1 : 0) + word6(64) + bytes4(r.data));
  let offset = rows.length * 32;
  const offsets = tuples.map((t) => {
    const v = word6(offset);
    offset += t.length / 2;
    return v;
  });
  return "0x" + word6(32) + word6(rows.length) + offsets.join("") + tuples.join("");
}
__name(packResults, "packResults");
function sushiPlan(raw, header, baseCurves = []) {
  const rows = decodeSushi(raw);
  const integer4 = /* @__PURE__ */ __name((row, i = 0, n = 1) => {
    if (!row?.success || row.data.length !== n * 64) throw Error("Missing Sushi contract result.");
    return BigInt("0x" + row.data.slice(i * 64, (i + 1) * 64));
  }, "integer");
  if (integer4(rows[0]) !== 1n || integer4(rows[1]) !== BigInt(header.number) || integer4(rows[2]) !== BigInt(header.timestamp) || "0x" + rows[3].data !== header.parentHash.toLowerCase() || integer4(rows[4]) !== BigInt(SUSHI.factory)) throw Error("Sushi chain/block/factory mismatch.");
  const curves = SUSHI.fees.map((fee, index) => {
    const address5 = integer4(rows[5 + index]);
    if (address5 >= 1n << 160n) throw Error("Sushi pool address.");
    const pool = "0x" + address5.toString(16).padStart(40, "0");
    const quotes = Array.from({ length: 20 }, (_, j) => {
      const r = rows[8 + index * 20 + j];
      if (!r.success) return null;
      const amount = integer4(r, 0, 4), sqrt = integer4(r, 1, 4), ticks = integer4(r, 2, 4), gas = integer4(r, 3, 4);
      if (amount <= 0n || amount > BigInt(Number.MAX_SAFE_INTEGER) || sqrt <= 0n || sqrt >= 1n << 160n || ticks > 100000n || gas <= 0n || gas > 10000000n || pool === ZERO4) throw Error("Invalid Sushi quote.");
      return { amount_in_wei: String(UNIT * BigInt(j + 1) / 20n), amount_out: String(amount), quote_gas_units: Number(gas) };
    });
    return { pool, fee, venue: "Sushi V3", quotes };
  });
  const old = baseCurves.filter((c) => c.a === "WETH" && c.b === "USDC").map((c) => ({
    pool: c.pool,
    fee: c.fee,
    venue: c.factory ? "Pancake V3" : "Uniswap V3",
    quotes: Array.from({ length: 20 }, (_, j) => {
      const q = c.quotes.find((q2) => q2.available && q2.amount_in_wei === String(UNIT * BigInt(j + 1) / 20n));
      return q ? { amount_in_wei: q.amount_in_wei, amount_out: String(q.amount_out) } : null;
    })
  }));
  const all = [...old, ...curves];
  if (new Set(all.filter((c) => c.pool !== ZERO4).map((c) => c.pool)).size !== all.filter((c) => c.pool !== ZERO4).length) throw Error("Overlapping curve pools.");
  let frontier = /* @__PURE__ */ new Map([[0, { output: 0n, legs: [] }]]);
  for (const c of all) {
    const next = /* @__PURE__ */ new Map();
    for (const [used, p] of frontier) for (let size = 0; used + size <= 20; size++) {
      const q = size ? c.quotes[size - 1] : null;
      if (size && (!q || c.pool === ZERO4)) continue;
      const candidate = { output: p.output + BigInt(q?.amount_out ?? 0), legs: [...p.legs, ...size ? [{
        pool: c.pool,
        venue: c.venue,
        fee_ppm: c.fee,
        token_in: "WETH",
        token_out: "USDC",
        amount_in: q.amount_in_wei,
        amount_out: q.amount_out
      }] : []] };
      const prev = next.get(used + size);
      if (!prev || candidate.output > prev.output || candidate.output === prev.output && candidate.legs.length < prev.legs.length) next.set(used + size, candidate);
    }
    frontier = next;
  }
  const selected = frontier.get(20);
  if (!selected || selected.legs.reduce((n, l) => n + BigInt(l.amount_in), 0n) !== UNIT) throw Error("No complete direct allocation.");
  return {
    amount_out: Number(selected.output),
    legs: selected.legs,
    sushi_curves: curves,
    curve_count: all.length,
    contract_results: rows.length,
    scope: "Exact 0.05-ETH Sushi V3 direct and disjoint splits with available same-block Uniswap/Pancake V3 direct sizes; no interpolation or repeated pools."
  };
}
__name(sushiPlan, "sushiPlan");
function directCurves(full) {
  for (let value = full; value; value = value.baseline) if (Array.isArray(value.readings?.v3_curves)) return value.readings.v3_curves;
  throw Error("Missing inherited source curves.");
}
__name(directCurves, "directCurves");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g17/worker.mjs
var INLINE2 = "x-telegraph-evidence";
var json3 = /* @__PURE__ */ __name((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  vary: INLINE2,
  ...extra
} }), "json");
var failure2 = /* @__PURE__ */ __name((code, message, status = 200, extra = {}) => json3({
  status: "unavailable",
  error: { code, message },
  summary: message,
  source: null,
  as_of: null,
  ...extra
}, status), "failure");
var format2 = /* @__PURE__ */ __name((n, d = 6) => {
  const scale = 10n ** BigInt(d), v = BigInt(n), f = (v % scale).toString().padStart(d, "0").replace(/0+$/, "");
  return `${v / scale}${f ? "." + f : ""}`;
}, "format");
function createMiner4({ fetcher = /* @__PURE__ */ __name((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name(() => Date.now(), "clock"), cache = null } = {}) {
  let memo, pending;
  const proofs = /* @__PURE__ */ new Map(), cooldowns = /* @__PURE__ */ new Map();
  const valid = /* @__PURE__ */ __name((e) => e && clock() >= e.at && clock() - e.at < 3e4 && clock() - Date.parse(e.answer.as_of) <= 6e4 && Date.parse(e.answer.as_of) - clock() <= 15e3, "valid");
  const retain = /* @__PURE__ */ __name((key, proof) => {
    proofs.set(key, JSON.stringify(proof));
    if (proofs.size > 4) proofs.delete(proofs.keys().next().value);
  }, "retain");
  async function quote(origin) {
    if (valid(memo)) return memo;
    if (pending) return pending;
    pending = (async () => {
      const cacheKey = new Request(origin + "/__internal_routewide_v17");
      if (cache) {
        const saved = await cache.match(cacheKey);
        if (saved) {
          const entry2 = await saved.json();
          if (valid(entry2)) {
            memo = entry2;
            retain(origin + entry2.answer.evidence_path, entry2.proof);
            return entry2;
          }
        }
      }
      const observations = /* @__PURE__ */ new Map();
      const sourceFetch = /* @__PURE__ */ __name(async (source, init) => {
        const coolKey = new Request(origin + "/__internal_quota?source=" + encodeURIComponent(source));
        let until = cooldowns.get(source) ?? 0;
        if (cache) {
          const saved = await cache.match(coolKey);
          if (saved) until = Math.max(until, (await saved.json()).until);
        }
        if (until > clock()) throw Error("Observed public RPC quota cooldown.");
        const request = JSON.parse(init.body);
        const extended = Array.isArray(request) ? request.map((r, i) => i !== 1 ? r : {
          ...r,
          params: [{ ...r.params[0], data: sushiPacket(r.params[1], [...unpackCalls(r.params[0].data), ...sushiCalls()]).params[0].data }, r.params[1]]
        }) : request;
        const response = await fetcher(source, { ...init, body: JSON.stringify(extended), headers: {
          ...init.headers,
          "user-agent": "zkasuran-telegraph-s2-routewide/17.0 (sequential bounded public Ethereum quote verification)"
        } });
        if (response.status === 429) {
          const retry = Number(response.headers.get("retry-after"));
          const seconds = source === "https://eth.drpc.org" ? 3600 : Number.isFinite(retry) && retry > 0 ? Math.max(60, Math.min(retry, 3600)) : 60;
          until = clock() + seconds * 1e3;
          cooldowns.set(source, until);
          if (cache) await cache.put(coolKey, json3({ until }, 200, { "cache-control": `public, max-age=${seconds}` }));
        }
        if (!Array.isArray(request) || !response.ok) return response;
        if (!response.body) throw Error("Missing RPC body.");
        const reader = response.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
        let text = "", count = 0;
        for (; ; ) {
          const r = await reader.read();
          if (r.done) break;
          count += r.value.byteLength;
          if (count > 5e5) {
            await reader.cancel();
            throw Error("Oversize RPC batch.");
          }
          text += decoder.decode(r.value, { stream: true });
        }
        text += decoder.decode();
        const records = JSON.parse(text);
        if (!Array.isArray(records) || records.length !== 3 || new Set(records.map((r) => r.id)).size !== 3 || records.some((r) => r.jsonrpc !== "2.0" || r.error) || !records.some((r) => r.id === 2 && typeof r.result === "string")) throw Error("Incomplete expanded RPC batch.");
        const rows = decodeSushi(records.find((r) => r.id === 2).result, 192);
        observations.set(source, { source, request: extended, raw_response: text });
        return json3(records.map((r) => r.id === 2 ? { ...r, result: packResults(rows.slice(0, 124)) } : r));
      }, "sourceFetch");
      const base = createMiner3({ fetcher: sourceFetch, clock, cache: null });
      const reply2 = await base.fetch(new Request(origin + "/route?pair=ETH%2FUSDC", { headers: { [INLINE2]: "inline" } }));
      const wire = await reply2.json();
      if (wire.status !== "ok") throw Object.assign(Error(wire.error?.message ?? "Base quote unavailable."), { upstream_errors: wire.upstream_errors });
      const baseProof = wire.source_evidence, header = JSON.parse(baseProof.discovery_raw_response).result;
      const primary = observations.get(baseProof.source), confirmation = observations.get(baseProof.confirmation_source);
      if (!primary || !confirmation || primary.source === confirmation.source) throw Error("Two distinct expanded source operators required.");
      const result = /* @__PURE__ */ __name((o) => packResults(decodeSushi(JSON.parse(o.raw_response).find((r) => r.id === 2).result, 192).slice(124)), "result");
      if (result(primary).toLowerCase() !== result(confirmation).toLowerCase()) throw Error("Independent Sushi results disagree.");
      const extra = sushiPlan(result(primary), header, directCurves(baseProof.answer)), expandedWins = extra.amount_out > wire.amount_out;
      const selected = expandedWins ? extra.legs : baseProof.answer.readings.selected_route.legs, amount_out = expandedWins ? extra.amount_out : wire.amount_out;
      const plan = selected.map((l) => `${format2(l.amount_in, ["USDC", "USDT"].includes(l.token_in) ? 6 : 18)} ${l.token_in}>${l.token_out} ${l.venue} ${l.fee_ppm ?? l.fee ?? "see proof"}ppm`).join("; ");
      const wrap = selected.filter((l) => l.token_in === "WETH").reduce((n, l) => n + BigInt(l.amount_in), 0n);
      const digestText = JSON.stringify([header.hash, primary.raw_response, confirmation.raw_response]);
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(digestText)))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const evidence_path = `/proof?block=${wire.block_number}&proof=${digest}`;
      const answer = {
        status: "ok",
        amount_out,
        answer: expandedWins ? `Sell exactly 1 ETH on Ethereum: ${format2(amount_out)} USDC (${amount_out} base units) before gas. Plan: ${plan}. Wrap ${format2(wrap, 18)} ETH 1:1 to WETH. Pool fees and price impact included. Highest gross output in this bounded search, not global/net optimum or guaranteed proceeds. Two public RPC operators match 484 contract results at block ${wire.block_number}.` : wire.answer.replace("all 416 results", "all 484 results"),
        summary: `${format2(amount_out)} USDC quoted for exactly 1 ETH through ${selected.length} pool swaps before gas.`,
        source: primary.source,
        as_of: wire.as_of,
        block_number: wire.block_number,
        block_hash: wire.block_hash,
        confirmed_sources: [primary.source, confirmation.source],
        evidence_path,
        coverage: {
          contract_results: 484,
          added_venue: "Sushi V3",
          added_direct_fee_tiers_ppm: [500, 3e3, 1e4],
          base_amount_out: wire.amount_out,
          added_search_amount_out: extra.amount_out,
          gain_base_units: amount_out - wire.amount_out,
          selected_search: expandedWins ? "expanded-disjoint-direct-grid" : "inherited-multivenue-search"
        }
      };
      const proof = {
        type: "routewide-v17",
        header,
        primary,
        confirmation,
        base_view: baseProof,
        base_view_note: "The first 124 tuples of expanded record 2 are losslessly projected into the inherited second packet. Requests and JSON are reserialized canonical views, not original HTTP bytes. Both original three-record public RPC batches and expanded requests are retained above.",
        added_search: extra,
        answer,
        verified_at: new Date(clock()).toISOString()
      };
      const entry = { at: clock(), answer, proof };
      retain(origin + evidence_path, proof);
      if (cache) {
        await cache.put(new Request(origin + evidence_path), json3(proof, 200, { "cache-control": "public, max-age=180" }));
        await cache.put(cacheKey, json3(entry, 200, { "cache-control": "public, max-age=30" }));
      }
      memo = entry;
      return entry;
    })();
    try {
      return await pending;
    } finally {
      pending = void 0;
    }
  }
  __name(quote, "quote");
  return { async fetch(request) {
    const url = new URL(request.url), mode = request.headers.get(INLINE2);
    if (request.method !== "GET") return failure2("invalid_method", "Use GET.", 405);
    if (mode !== null && mode !== "inline") return failure2("invalid_evidence_mode", "Use X-Telegraph-Evidence: inline or omit it.", 400);
    if (url.pathname === "/health") return json3({
      status: "ok",
      version: "17.0.0",
      intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL",
      kv_bindings: false,
      contract_results: 484,
      supported_pairs: ["ETH/USDC"],
      amount_in_wei: "1000000000000000000",
      proof_cache_representation: "plain JSON values / UTF-8 strings"
    });
    if (url.pathname === "/proof") {
      if (!/^\d+$/.test(url.searchParams.get("block") ?? "") || !/^[a-f0-9]{64}$/.test(url.searchParams.get("proof") ?? "") || [...url.searchParams.keys()].some((k) => !["block", "proof"].includes(k)) || ["block", "proof"].some((k) => url.searchParams.getAll(k).length !== 1)) return failure2("invalid_proof", "Use exact evidence_path.", 400);
      const key = url.origin + `/proof?block=${url.searchParams.get("block")}&proof=${url.searchParams.get("proof")}`;
      if (cache) {
        const saved = await cache.match(new Request(key));
        if (saved) return saved;
      }
      return proofs.has(key) ? new Response(proofs.get(key), { headers: { "content-type": "application/json", "cache-control": "no-store" } }) : failure2("proof_expired", "Proof expired in this colo.", 404);
    }
    if (url.pathname !== "/route") return failure2("not_found", "Unknown path.", 404);
    if (request.url.length > 2048 || [...url.searchParams.keys()].some((k) => k !== "pair") || url.searchParams.getAll("pair").length > 1 || ![null, "{pair}", "ETH/USDC"].includes(url.searchParams.get("pair"))) return failure2("invalid_request", "Send one pair=ETH/USDC; exactly 1 ETH on Ethereum.", 400);
    try {
      const entry = await quote(url.origin);
      return mode === "inline" ? json3({ ...entry.answer, source_evidence: entry.proof }, 200, { [INLINE2]: "inline" }) : json3(entry.answer);
    } catch (error) {
      return failure2("source_unavailable", String(error.message).slice(0, 200), 200, { upstream_errors: error.upstream_errors ?? [] });
    }
  } };
}
__name(createMiner4, "createMiner");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g17/sushi.mjs
var UNIT2 = 10n ** 18n;
var ZERO5 = "0x" + "0".repeat(40);
function directCurves2(full) {
  for (let value = full; value; value = value.baseline) if (Array.isArray(value.readings?.v3_curves)) return value.readings.v3_curves;
  throw Error("Missing inherited source curves.");
}
__name(directCurves2, "directCurves");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/chain-spec.json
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g5/worker.js
var AMOUNT5 = 10n ** 18n;
var SIZES2 = Array.from({ length: 20 }, (_, i) => AMOUNT5 * BigInt(i + 1) / 20n);
function quoteSizes2(p) {
  if (p.b === "USDC" && (p.fee === 100 || p.fee === 500 && !p.quoter)) return SIZES2;
  return [...SIZES2.filter((_, i) => i % 2 === 1), AMOUNT5 / 4n, AMOUNT5 * 3n / 4n];
}
__name(quoteSizes2, "quoteSizes");
var token2 = /* @__PURE__ */ __name((s) => chain_spec_default2.tokens[s], "token");
function word7(v) {
  const n = BigInt(v);
  if (n < 0n || n >= 1n << 256n) throw Error("Invalid ABI integer.");
  return n.toString(16).padStart(64, "0");
}
__name(word7, "word");
function bytes5(v) {
  const h = v.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(h) || h.length % 2) throw Error("Invalid ABI bytes.");
  return word7(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0");
}
__name(bytes5, "bytes");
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
function productionCalls7() {
  const calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((s) => [chain_spec_default2.multicall, false, s]);
  calls.push(...Object.values(chain_spec_default2.tokens).map((a) => [a, false, "0x313ce567"]));
  calls.push(...chain_spec_default2.v2pairs.map((p) => [p.factory, false, "0xe6a43905" + word7(token2(p.a)) + word7(token2(p.b))]));
  for (const p of chain_spec_default2.v2pairs) for (const s of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"]) calls.push([p.pool, false, s]);
  calls.push(...chain_spec_default2.v3pools.map((p) => [chain_spec_default2.factory, false, "0x1698ee82" + word7(token2(p.a)) + word7(token2(p.b)) + word7(p.fee)]));
  calls.push(...chain_spec_default2.pancakepools.map((p) => [p.factory, false, "0x1698ee82" + word7(token2(p.a)) + word7(token2(p.b)) + word7(p.fee)]));
  for (const p of curvePools2()) for (const size of quoteSizes2(p))
    calls.push([p.quoter ?? chain_spec_default2.quoter, true, "0xc6a5026a" + word7(token2("WETH")) + word7(token2(p.b)) + word7(size) + word7(p.fee) + word7(0)]);
  for (const p of routePaths2()) {
    const packed = token2("WETH").slice(2) + p.fees[0].toString(16).padStart(6, "0") + token2(p.middle).slice(2) + p.fees[1].toString(16).padStart(6, "0") + token2("USDC").slice(2);
    calls.push([chain_spec_default2.quoter, true, "0xcdca1753" + word7(64) + word7(AMOUNT5) + bytes5(packed)]);
  }
  return calls;
}
__name(productionCalls7, "productionCalls");
var CALLS5 = productionCalls7();
function multicallCalldata3() {
  const tails = CALLS5.map(([a, fail2, data]) => word7(a) + word7(fail2 ? 1 : 0) + word7(96) + bytes5(data));
  let offset = tails.length * 32;
  const offsets = tails.map((t) => {
    const w = word7(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word7(32) + word7(tails.length) + offsets.join("") + tails.join("");
}
__name(multicallCalldata3, "multicallCalldata");
var CALLDATA3 = multicallCalldata3();

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g6/v4-spec.json
var v4_spec_default2 = {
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g6/worker.js
var SPEC7 = chain_spec_default2;
var AMOUNT6 = AMOUNT5;
var word8 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var bytes6 = /* @__PURE__ */ __name((h) => word8(h.length / 2) + h.padEnd(Math.ceil(h.length / 64) * 64, "0"), "bytes");
var keyWords2 = /* @__PURE__ */ __name((p) => p.key.map(word8).join(""), "keyWords");
function sizes3(p) {
  return p.asset === "ETH" && [100, 500].includes(p.key[2]) ? Array.from({ length: 20 }, (_, i) => AMOUNT6 * BigInt(i + 1) / 20n) : [AMOUNT6];
}
__name(sizes3, "sizes");
function productionCalls8() {
  const calls = productionCalls7();
  calls.push([v4_spec_default2.quoter, false, "0xdc4c90d3"], [v4_spec_default2.view, false, "0xdc4c90d3"]);
  for (const p of v4_spec_default2.pools) {
    calls.push([v4_spec_default2.view, false, "0xc815641c" + p.pool_id.slice(2)], [v4_spec_default2.view, false, "0xfa6793d5" + p.pool_id.slice(2)]);
    for (const size of [...sizes3(p), AMOUNT6 + 10n ** 12n])
      calls.push([v4_spec_default2.quoter, true, "0xaa9d21cb" + word8(32) + keyWords2(p) + word8(p.asset === "ETH" ? 1 : 0) + word8(size) + word8(256) + word8(0)]);
  }
  return calls;
}
__name(productionCalls8, "productionCalls");
function aggregate4(calls) {
  const tails = calls.map(([a, fail2, data]) => word8(a) + word8(fail2 ? 1 : 0) + word8(96) + bytes6(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tails.map((t) => {
    const w = word8(offset);
    offset += t.length / 2;
    return w;
  });
  return "0x82ad56cb" + word8(32) + word8(calls.length) + offsets.join("") + tails.join("");
}
__name(aggregate4, "aggregate");
var CALLS6 = productionCalls8();
var BASECOUNT2 = productionCalls7().length;
var multicallCalldata4 = /* @__PURE__ */ __name(() => aggregate4(CALLS6), "multicallCalldata");
var CALLDATA4 = multicallCalldata4();

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g7/hub-spec.json
var hub_spec_default2 = {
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

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g7/worker.js
var SPEC8 = SPEC7;
var AMOUNT7 = AMOUNT6;
var ZERO6 = "0x" + "0".repeat(40);
var GUARD2 = AMOUNT7 + 10n ** 12n;
var word9 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var dynamicArray2 = /* @__PURE__ */ __name((tails) => {
  let o = tails.length * 32;
  return word9(tails.length) + tails.map((t) => {
    const w = word9(o);
    o += t.length / 2;
    return w;
  }).join("") + tails.join("");
}, "dynamicArray");
var sizes4 = /* @__PURE__ */ __name((p) => p.key[2] === 3e3 ? [AMOUNT7] : Array.from({ length: 20 }, (_, i) => AMOUNT7 * BigInt(i + 1) / 20n), "sizes");
function pathData2(p, size) {
  const last = hub_spec_default2.pools.at(-1);
  const tails = [p, last].map((q) => word9(q === p ? SPEC8.tokens.USDT : SPEC8.tokens.USDC) + word9(q.key[2]) + word9(q.key[3]) + word9(ZERO6) + word9(160) + word9(0));
  return "0xca253dc9" + word9(32) + word9(ZERO6) + word9(96) + word9(size) + dynamicArray2(tails);
}
__name(pathData2, "pathData");
function productionCalls9() {
  const calls = productionCalls8();
  calls.push(...calls.slice(0, 4));
  for (const p of hub_spec_default2.pools) calls.push([hub_spec_default2.view, false, "0xc815641c" + p.pool_id.slice(2)], [hub_spec_default2.view, false, "0xfa6793d5" + p.pool_id.slice(2)]);
  for (const p of hub_spec_default2.pools.slice(0, 3)) for (const size of [...sizes4(p), GUARD2]) {
    calls.push([hub_spec_default2.quoter, true, "0xaa9d21cb" + word9(32) + p.key.map(word9).join("") + word9(1) + word9(size) + word9(256) + word9(0)]);
    calls.push([hub_spec_default2.quoter, true, pathData2(p, size)]);
  }
  return calls;
}
__name(productionCalls9, "productionCalls");
var CALLS7 = productionCalls9();
var sourcePackets3 = /* @__PURE__ */ __name(() => [aggregate4(CALLS7.slice(0, 292)), aggregate4(CALLS7.slice(292))], "sourcePackets");
var PACKETS3 = sourcePackets3();

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g8/worker.js
var SPEC9 = SPEC8;
var STATE_POOLS2 = [...SPEC9.v3pools, ...SPEC9.pancakepools];
var ZERO7 = "0x" + "0".repeat(40);
var Q1922 = 1n << 192n;
var PPM2 = 1000000n;
var word10 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
function aggregate5(calls) {
  const tails = calls.map(([address5, allow, data]) => word10(address5) + word10(allow ? 1 : 0) + word10(96) + word10((data.length - 2) / 2) + data.slice(2).padEnd(Math.ceil((data.length - 2) / 64) * 64, "0"));
  let offset = calls.length * 32;
  return "0x82ad56cb" + word10(32) + word10(calls.length) + tails.map((t) => {
    const w = word10(offset);
    offset += t.length / 2;
    return w;
  }).join("") + tails.join("");
}
__name(aggregate5, "aggregate");
var productionCalls10 = /* @__PURE__ */ __name(() => [...productionCalls9(), ...STATE_POOLS2.map((p) => [p.pool, false, "0x3850c7bd"])], "productionCalls");
var CALLS8 = productionCalls10();
var sourcePackets4 = /* @__PURE__ */ __name(() => [aggregate5(CALLS8.slice(0, 292)), aggregate5(CALLS8.slice(292))], "sourcePackets");
var PACKETS4 = sourcePackets4();
function gcd2(a, b) {
  a = a < 0n ? -a : a;
  while (b) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}
__name(gcd2, "gcd");
function fraction2(n, d) {
  if (d <= 0n) throw Error("Invalid rational.");
  const g = gcd2(n, d);
  return { numerator: String(n / g), denominator: String(d / g) };
}
__name(fraction2, "fraction");
function bps2(n, d) {
  const scaled = n * 100000000n / d, negative = scaled < 0n, value = negative ? -scaled : scaled;
  return `${negative ? "-" : ""}${value / 10000n}.${String(value % 10000n).padStart(4, "0")}`;
}
__name(bps2, "bps");
var address4 = /* @__PURE__ */ __name((s) => s === "ETH" ? ZERO7 : SPEC9.tokens[s], "address");
function legEconomics2(leg3, p) {
  if (!p || !address4(leg3.token_in) || !address4(leg3.token_out)) throw Error("Missing economic pool.");
  const input = BigInt(leg3.amount_in), output = BigInt(leg3.amount_out), forward = address4(leg3.token_in) < address4(leg3.token_out);
  if (input <= 0n || output <= 0n) throw Error("Invalid leg amount.");
  let n, d, fee, protocol = 0n;
  if (p.reserve_in !== void 0) {
    if (p.a !== leg3.token_in || p.b !== leg3.token_out) throw Error("Reserve direction mismatch.");
    n = BigInt(p.reserve_out);
    d = BigInt(p.reserve_in);
    fee = 3000n;
  } else {
    const sqrt = BigInt(p.sqrt_price_x96), square = sqrt * sqrt;
    n = forward ? square : Q1922;
    d = forward ? Q1922 : square;
    if (p.pool_id) {
      if (p.key[forward ? 0 : 1] !== address4(leg3.token_in) || p.key[forward ? 1 : 0] !== address4(leg3.token_out)) throw Error("V4 direction mismatch.");
      const packed = BigInt(p.protocol_fee_packed), lp = BigInt(p.lp_fee_ppm);
      if ((packed & 4095n) > 1000n || packed >> 12n > 1000n) throw Error("Invalid directional protocol fee.");
      protocol = forward ? packed & 4095n : packed >> 12n;
      fee = lp + protocol - lp * protocol / PPM2;
    } else {
      if (p.a !== leg3.token_in || p.b !== leg3.token_out) throw Error("Pool direction mismatch.");
      fee = BigInt(p.fee);
    }
  }
  if (n <= 0n || d <= 0n || fee < 0n || fee >= PPM2) throw Error("Invalid marginal reference.");
  const expectedN = input * n * (PPM2 - fee), expectedD = d * PPM2, shortfall = expectedN - output * expectedD;
  return {
    pool: leg3.pool,
    token_out: leg3.token_out,
    zero_for_one: forward,
    swap_fee_ppm: Number(fee),
    directional_protocol_fee_ppm: Number(protocol),
    marginal_rate_output_base_units_per_input_base_unit: fraction2(n, d),
    fee_adjusted_marginal_output_base_units: String(expectedN / expectedD),
    quote_output_base_units: String(output),
    price_impact_after_fee_bps: bps2(shortfall, expectedN),
    reference: "Pre-trade marginal pool price after configured swap fees; shortfall includes finite-size impact and integer rounding, not realized execution slippage."
  };
}
__name(legEconomics2, "legEconomics");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g9/worker.js
var SPEC10 = SPEC9;

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g11/transport.js
var SPEC11 = SPEC10;

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g11/worker.js
var SPEC12 = SPEC11;
var decimals2 = { ETH: 18, ...Object.fromEntries(Object.keys(SPEC12.tokens).map((t, i) => [t, SPEC12.decimals[i]])) };
function units2(value, token3) {
  if (!/^(0|[1-9][0-9]*)$/.test(String(value)) || !Object.hasOwn(decimals2, token3)) throw Error("Invalid token amount.");
  const n = BigInt(value), scale = 10n ** BigInt(decimals2[token3]);
  const fraction3 = (n % scale).toString().padStart(decimals2[token3], "0").replace(/0+$/, "");
  return `${n / scale}${fraction3 ? "." + fraction3 : ""}`;
}
__name(units2, "units");

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g12/worker.js
var SPEC13 = SPEC10;

// vendor/cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g18/decision.mjs
var UNIT3 = 10n ** 18n;
function countFrontier(proof) {
  const inherited = directCurves2(proof.base_view.answer).filter((c) => c.a === "WETH" && c.b === "USDC").map((c) => ({
    pool: c.pool,
    fee: c.fee,
    venue: c.factory ? "Pancake V3" : "Uniswap V3",
    quotes: c.quotes.filter((q) => q.available && BigInt(q.amount_in_wei) * 20n % UNIT3 === 0n)
  }));
  const curves = [...inherited, ...proof.added_search.sushi_curves];
  if (new Set(curves.map((c) => c.pool)).size !== curves.length) throw Error("Repeated direct pool.");
  let grid = Array.from({ length: 21 }, () => /* @__PURE__ */ new Map());
  grid[0].set(0, { amount_out: 0, legs: [] });
  for (const c of curves) {
    const choices = [{ size: 0, output: 0, leg: null }, ...c.quotes.filter(Boolean).map((q) => ({
      size: Number(BigInt(q.amount_in_wei) * 20n / UNIT3),
      output: Number(q.amount_out),
      leg: {
        pool: c.pool,
        venue: c.venue,
        fee_ppm: c.fee,
        token_in: "WETH",
        token_out: "USDC",
        amount_in: q.amount_in_wei,
        amount_out: String(q.amount_out)
      }
    }))];
    const next = Array.from({ length: 21 }, () => /* @__PURE__ */ new Map());
    for (let used = 0; used <= 20; used++) for (const [count, prior] of grid[used]) for (const choice of choices) {
      if (used + choice.size > 20) continue;
      const k = count + (choice.leg ? 1 : 0), value = prior.amount_out + choice.output, target = next[used + choice.size];
      if (!Number.isSafeInteger(value)) throw Error("Unsafe output.");
      if (!target.has(k) || value > target.get(k).amount_out) target.set(k, {
        amount_out: value,
        legs: [...prior.legs, ...choice.leg ? [choice.leg] : []]
      });
    }
    grid = next;
  }
  const best = new Map(proof.base_view.answer.readings.execution_frontier.map((r) => [r.pool_swaps, {
    pool_swaps: r.pool_swaps,
    amount_out: r.amount_out,
    legs: r.legs,
    route_id: r.route_id,
    search: "inherited-multivenue"
  }]));
  for (const [count, route] of grid[20]) if (!best.has(count) || route.amount_out > best.get(count).amount_out) {
    best.set(count, { ...route, pool_swaps: count, route_id: `direct-count-${count}`, search: "count-aware-direct" });
  }
  let maximum = -1;
  const frontier = [...best.values()].sort((a, b) => a.pool_swaps - b.pool_swaps).filter((r) => {
    if (r.amount_out <= maximum) return false;
    maximum = r.amount_out;
    return true;
  });
  if (!frontier.length || frontier[0].pool_swaps !== 1 || frontier.at(-1).amount_out !== proof.answer.amount_out) throw Error("Frontier does not preserve verified maximum.");
  return { frontier, direct_best_by_count: [...grid[20]].map(([pool_swaps, r]) => ({ pool_swaps, amount_out: r.amount_out })), curves };
}
__name(countFrontier, "countFrontier");
function checkFlow(route) {
  let input = 0n, output = 0n, wrap = 0n;
  const balance = /* @__PURE__ */ new Map();
  if (route.legs.length !== route.pool_swaps || new Set(route.legs.map((l) => l.pool)).size !== route.pool_swaps) throw Error("Repeated pool or wrong swap count.");
  for (const leg3 of route.legs) {
    const a = BigInt(leg3.amount_in), b = BigInt(leg3.amount_out);
    if (a <= 0n || b <= 0n) throw Error("Empty allocation.");
    if (["ETH", "WETH"].includes(leg3.token_in)) {
      input += a;
      if (leg3.token_in === "WETH") wrap += a;
    } else {
      balance.set(leg3.token_in, (balance.get(leg3.token_in) ?? 0n) - a);
    }
    if (leg3.token_out === "USDC") output += b;
    else balance.set(leg3.token_out, (balance.get(leg3.token_out) ?? 0n) + b);
  }
  if (input !== UNIT3 || output !== BigInt(route.amount_out) || [...balance.values()].some((v) => v !== 0n)) throw Error("Unbalanced route.");
  return String(wrap);
}
__name(checkFlow, "checkFlow");
function decisionFor(proof) {
  const full = proof.base_view.answer, { frontier, direct_best_by_count } = countFrontier(proof), pools = /* @__PURE__ */ new Map();
  for (let v = full; v; v = v.baseline) for (const p of [
    ...v.pool_states ?? [],
    ...v.readings?.v2_states ?? [],
    ...v.readings?.v4_curves ?? [],
    ...v.readings?.hub_pools ?? []
  ]) pools.set(p.pool ?? p.pool_id, p);
  const render = /* @__PURE__ */ __name((route) => ({ ...route, wrap_eth_wei: checkFlow(route), legs: route.legs.map((l) => {
    const p = pools.get(l.pool), e = p ? legEconomics2(l, p) : null;
    if (!e && l.venue !== "Sushi V3") throw Error("Missing source-backed pool economics.");
    return {
      ...l,
      amount_in_display: units2(l.amount_in, l.token_in),
      amount_out_display: units2(l.amount_out, l.token_out),
      token_in_address: l.token_in === "ETH" ? "0x" + "0".repeat(40) : SPEC13.tokens[l.token_in],
      token_out_address: SPEC13.tokens[l.token_out],
      swap_fee_ppm: e?.swap_fee_ppm ?? l.fee_ppm,
      price_impact_after_fee_bps: e?.price_impact_after_fee_bps ?? null,
      impact_reference: e ? "Fee-adjusted pre-trade marginal pool price, including rounding." : "Pre-trade slot0 absent for Sushi V3; impact not reported."
    };
  }) }), "render");
  const routes = frontier.map(render), selected = routes.at(-1), simple = routes[0], fee = BigInt(proof.header.baseFeePerGas);
  if (fee <= 0n) throw Error("Invalid observed base fee.");
  const denominator = fee * BigInt(simple.amount_out);
  const alternatives2 = routes.slice(0, -1).map((r) => {
    const gap = BigInt(selected.amount_out - r.amount_out);
    return {
      route_id: r.route_id,
      pool_swaps: r.pool_swaps,
      amount_out: r.amount_out,
      extra_cost_budget_usdc_base_units: Number(gap),
      extra_gas_strict_break_even_ceiling: String((gap * UNIT3 + denominator - 1n) / denominator)
    };
  });
  return {
    selected,
    simpler_alternatives: alternatives2,
    execution_frontier: routes,
    direct_best_by_count,
    base_fee_per_gas_wei: String(fee),
    eth_valuation_usdc_base_units_per_eth: simple.amount_out,
    cost_rule: "Choose the gross-max route over an alternative only if its extra total cost is strictly below the stated USDC budget. Gas ceilings use observed block base fee and one-pool ETH valuation; priority fee, wrapping and router overhead must also be accounted for.",
    transaction_gas_estimated: false,
    priority_fee_included: false,
    scope: "Union of the inherited finite multivenue frontier and count-aware disjoint 0.05-ETH direct Uniswap/Pancake/Sushi V3 allocations. No interpolation, repeated pools, global/net optimum or realized proceeds claim."
  };
}
__name(decisionFor, "decisionFor");

// search.mjs
var UNIT4 = 10n ** 18n;
function groupsFor2(proof) {
  let hub = proof.base_view.answer;
  while (hub && !hub.readings?.hub_paths) hub = hub.baseline;
  if (!hub) throw Error("Missing observed hub state.");
  let native = hub;
  while (native && !native.readings?.v4_curves) native = native.baseline;
  if (!native?.baseline?.readings?.v3_curves) throw Error("Missing native and V3 source curves.");
  const groups = retainedGroups(native, 20);
  const pools = hub.readings.hub_pools, last = pools.at(-1);
  const nativeLeg2 = /* @__PURE__ */ __name((p, a, b, step) => ({
    pool: p.pool_id,
    pool_manager: hub_spec_default.manager,
    venue: "Uniswap V4",
    token_in: p.a,
    token_out: p.b,
    amount_in: String(a),
    amount_out: String(b),
    step,
    lp_fee_ppm: p.lp_fee_ppm,
    protocol_fee_packed: p.protocol_fee_packed,
    tick_spacing: p.key[3],
    hooks: p.key[4],
    native_input: p.a === "ETH"
  }), "nativeLeg");
  groups.push(Array.from({ length: 21 }, (_, size) => size === 0 ? [{ amount: 0n, legs: [] }] : hub.readings.hub_paths.flatMap((path) => {
    const q = path.quotes.find((q2) => q2.amount_in_wei === String(UNIT4 * BigInt(size) / 20n));
    if (!path.complete_input_guard || !q?.available) return [];
    const first = pools.find((p) => p.pool_id === path.first_pool);
    return [{ amount: BigInt(q.amount_out), legs: [
      nativeLeg2(first, q.amount_in_wei, q.usdt_intermediate_base_units, 1),
      nativeLeg2(last, q.usdt_intermediate_base_units, q.amount_out, 2)
    ] }];
  })));
  for (const c of proof.added_search.sushi_curves) groups.push(Array.from({ length: 21 }, (_, size) => {
    if (!size) return [{ amount: 0n, legs: [] }];
    const q = c.quotes.find((q2) => q2?.amount_in_wei === String(UNIT4 * BigInt(size) / 20n));
    return q ? [{ amount: BigInt(q.amount_out), legs: [{
      pool: c.pool,
      venue: "Sushi V3",
      fee_ppm: c.fee,
      token_in: "WETH",
      token_out: "USDC",
      amount_in: q.amount_in_wei,
      amount_out: q.amount_out,
      step: 1
    }] }] : [];
  }));
  const owners = /* @__PURE__ */ new Map();
  groups.forEach((group, index) => group.flat().forEach((option) => option.legs.forEach((leg3) => {
    if (owners.has(leg3.pool) && owners.get(leg3.pool) !== index) throw Error("Overlapping group pool.");
    owners.set(leg3.pool, index);
  })));
  return groups;
}
__name(groupsFor2, "groupsFor");
function search(proof) {
  const groups = groupsFor2(proof), grid = solveFrontier(groups, 20)[20];
  const best = new Map(proof.base_view.answer.readings.execution_frontier.map((r) => [r.pool_swaps, {
    pool_swaps: r.pool_swaps,
    amount_out: r.amount_out,
    legs: r.legs,
    route_id: r.route_id,
    search: "inherited-multivenue"
  }]));
  for (const [count, r] of grid) if (!best.has(count) || BigInt(best.get(count).amount_out) < r.amount) {
    if (r.amount > BigInt(Number.MAX_SAFE_INTEGER)) throw Error("Unsafe output.");
    best.set(count, {
      pool_swaps: count,
      amount_out: Number(r.amount),
      legs: r.legs,
      route_id: `cross-venue-20-${count}`,
      search: "joint-sushi-v2-v3-v4-hubs"
    });
  }
  let highest = -1;
  const frontier = [...best.values()].sort((a, b) => a.pool_swaps - b.pool_swaps).filter((r) => {
    if (r.amount_out <= highest) return false;
    highest = r.amount_out;
    return true;
  });
  if (highest < proof.answer.amount_out) throw Error("Search failed to preserve predecessor maximum.");
  const view = { ...proof, answer: { ...proof.answer, amount_out: highest }, base_view: {
    ...proof.base_view,
    answer: { ...proof.base_view.answer, readings: { ...proof.base_view.answer.readings, execution_frontier: frontier } }
  } };
  const decision = decisionFor(view);
  delete decision.direct_best_by_count;
  decision.scope = "All inherited single/full routes plus a joint count-aware 0.05-ETH grid: Uniswap/Sushi V2, Uniswap/Pancake/Sushi V3, complete-input no-hook native V4 and DAI/USDT hub groups. Each group owns its pools; shared hub input is aggregated. No absent-size interpolation.";
  decision.search = {
    predecessor_amount_out: proof.answer.amount_out,
    gain_base_units: highest - proof.answer.amount_out,
    groups: groups.length,
    grid_best_by_count: [...grid].map(([pool_swaps, r]) => ({ pool_swaps, amount_out: Number(r.amount) })),
    calculation_view: "Projected frontier for deterministic decoration only; original RPC batches and predecessor answer are preserved separately."
  };
  const selected = decision.selected, simple = decision.simpler_alternatives[0];
  const costs = simple ? `One-pool ${units(simple.amount_out, "USDC")} USDC; split gain ${units(simple.extra_cost_budget_usdc_base_units, "USDC")} USDC. Split wins net only below that extra total cost; base-fee-only extra gas <${simple.extra_gas_strict_break_even_ceiling}, priority fee excluded.` : "One pool achieves the gross maximum.";
  const plan = selected.legs.length <= 6 ? selected.legs.map((l) => `${l.amount_in_display} ${l.token_in}>${l.token_out} ${l.venue} ${l.swap_fee_ppm}ppm`).join("; ") : `${selected.pool_swaps} pool swaps across ${[...new Set(selected.legs.map((l) => l.venue))].join(", ")}; full allocations in /decision`;
  const impact = selected.legs.length <= 6 ? ` Fee-adjusted marginal impact ${selected.legs.map((l) => l.price_impact_after_fee_bps ?? "unmeasured").join("/")} bps, rounding included.` : "";
  const answer = {
    answer: `1 ETH on Ethereum quotes ${units(selected.amount_out, "USDC")} USDC (${selected.amount_out} base units), pool fees included, before gas. ${costs} Plan: ${plan}. Wrap ${units(selected.wrap_eth_wei, "ETH")} ETH.${impact} Finite search; execution costs unmeasured. Full decision: /decision; atomic sources via audit header.`,
    amount_out: selected.amount_out,
    status: "ok",
    summary: `${units(selected.amount_out, "USDC")} USDC for 1 ETH through ${selected.pool_swaps} pool swap${selected.pool_swaps === 1 ? "" : "s"} before gas.`,
    source: proof.answer.source,
    as_of: proof.answer.as_of,
    block_number: proof.answer.block_number,
    block_hash: proof.answer.block_hash,
    confirmed_sources: proof.answer.confirmed_sources
  };
  return { decision, answer };
}
__name(search, "search");

// worker.mjs
var INLINE3 = "x-telegraph-evidence";
var json4 = /* @__PURE__ */ __name((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  vary: INLINE3,
  ...extra
} }), "json");
var fail = /* @__PURE__ */ __name((code, message, status = 200) => json4({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null }, status), "fail");
function createMiner6(options = {}) {
  const clock = options.clock ?? Date.now;
  const fetcher = options.fetcher ?? ((url, init) => fetch(url, { ...init, headers: {
    ...init.headers,
    "user-agent": "zkasuran-telegraph-s2-routeflex/19.0 (bounded sequential public Ethereum verification)"
  } }));
  const source = createMiner4({ ...options, fetcher }), sized = createSizedMiner({ ...options, fetcher }), retained = /* @__PURE__ */ new Map();
  let memo;
  const fresh2 = /* @__PURE__ */ __name((e) => e && clock() >= e.at && clock() - e.at < 3e4 && clock() - Date.parse(e.answer.as_of) <= 6e4, "fresh");
  return { async fetch(request) {
    const url = new URL(request.url), mode = request.headers.get(INLINE3);
    if (request.method !== "GET") return fail("invalid_method", "Use GET.", 405);
    if (mode !== null && mode !== "inline") return fail("invalid_evidence_mode", "Use X-Telegraph-Evidence: inline or omit it.", 400);
    if (url.pathname === "/health") return json4({
      status: "ok",
      intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL",
      version: "19.0.0",
      contract_results: 484,
      kv_bindings: false,
      canonical_pair: "ETH/USDC",
      canonical_amount_in_wei: "1000000000000000000",
      extensions: ["ETH/USDC", "WETH/USDC", "WBTC/USDC", "BTC/USDC"],
      joint_cross_venue_search: true
    });
    if (url.pathname === "/sized-proof") return sized.fetch(request);
    if (url.pathname === "/proof") {
      if (!/^\d+$/.test(url.searchParams.get("block") ?? "") || !/^[a-f0-9]{64}$/.test(url.searchParams.get("proof") ?? "") || [...url.searchParams.keys()].some((k) => !["block", "proof"].includes(k)) || ["block", "proof"].some((k) => url.searchParams.getAll(k).length !== 1)) return fail("invalid_proof", "Use exact evidence_path.", 400);
      const key = url.origin + url.pathname + url.search;
      const saved = retained.get(key);
      if (saved && clock() - saved.at >= 0 && clock() - saved.at < 18e4) return new Response(saved.text, { headers: { "content-type": "application/json", "cache-control": "no-store" } });
      return (options.cache ? await options.cache.match(new Request(key)) : null) ?? fail("proof_expired", "Proof expired in this colo.", 404);
    }
    if (!["/route", "/decision"].includes(url.pathname)) return fail("not_found", "Unknown path.", 404);
    let trade;
    try {
      trade = parseTrade(url);
    } catch (e) {
      return fail("invalid_request", e.message, 400);
    }
    if (!trade.canonical) return sized.fetch(request, trade);
    try {
      if (!fresh2(memo)) {
        const native = new URL(url);
        native.pathname = "/route";
        native.search = "?pair=ETH%2FUSDC";
        const response = await source.fetch(new Request(native, { headers: { [INLINE3]: "inline" } }));
        const original = await response.json();
        if (response.status !== 200 || original.status !== "ok") return json4(original, response.status);
        const computed = search(original.source_evidence), answer = computed.answer;
        const binding = JSON.stringify([original.evidence_path, answer, computed.decision]);
        const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(binding)))].map((v) => v.toString(16).padStart(2, "0")).join("");
        answer.evidence_path = `/proof?block=${original.block_number}&proof=${digest}`;
        const proof = { type: "routeflex-v19", source_evidence: original.source_evidence, decision: computed.decision, answer };
        const text = JSON.stringify(proof), at = clock(), key = url.origin + answer.evidence_path;
        retained.set(key, { text, at });
        if (retained.size > 4) retained.delete(retained.keys().next().value);
        if (options.cache) await options.cache.put(new Request(key), new Response(text, { headers: { "content-type": "application/json", "cache-control": "public, max-age=180" } }));
        memo = { answer, decision: computed.decision, proof, at };
      }
      return json4({
        ...memo.answer,
        ...url.pathname === "/decision" ? { decision: memo.decision } : {},
        ...mode === "inline" ? { source_evidence: memo.proof } : {}
      }, 200, mode === "inline" ? { [INLINE3]: "inline" } : {});
    } catch (e) {
      return fail("invalid_verified_decision", String(e.message).slice(0, 200));
    }
  } };
}
__name(createMiner6, "createMiner");
var miner;
var worker_default = { async fetch(request) {
  miner ??= createMiner6({ cache: typeof caches === "undefined" ? null : caches.default });
  return miner.fetch(request);
} };
export {
  createMiner6 as createMiner,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
