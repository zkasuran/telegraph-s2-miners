var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../cw-nm-OPTIMAL_EXECUTION_ROUTE_GENERAL.g16/out/bundle/worker.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var __defProp22 = Object.defineProperty;
var __name22 = /* @__PURE__ */ __name2((target, value) => __defProp22(target, "name", { value, configurable: true }), "__name");
var fa = Object.defineProperty;
var b = /* @__PURE__ */ __name22((e, t) => fa(e, "name", { value: t, configurable: true }), "b");
var da = Object.defineProperty;
var g = b((e, t) => da(e, "name", { value: t, configurable: true }), "p");
var pa = Object.defineProperty;
var h = g((e, t) => pa(e, "name", { value: t, configurable: true }), "__name");
var ba = Object.defineProperty;
var v = h((e, t) => ba(e, "name", { value: t, configurable: true }), "__name");
var H = { tokens: { WETH: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", USDC: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", DAI: "0x6b175474e89094c44da98b954eedeac495271d0f", USDT: "0xdac17f958d2ee523a2206206994597c13d831ec7" }, decimals: [18, 6, 18, 6], fees: [100, 500, 3e3, 1e4], multicall: "0xca11bde05977b3631167028862be2a173976ca11", quoter: "0x61ffe014ba17989e743c5f6cb21bf9697530b21e", factory: "0x1f98431c8ad98523631ae4a59f267346ea31f984", v2factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", v2pairs: [{ a: "WETH", b: "USDC", pool: "0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "DAI", pool: "0xa478c2975ab1ea89e8196811f51a7b7ade33eb11", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "DAI", b: "USDC", pool: "0xae461ca67b15dc8dc81ce7615e0320da1a9ab8d5", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "USDT", pool: "0x0d4a11d5eeaac28ec3f61d100daf4d40471f1852", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "USDT", b: "USDC", pool: "0x3041cbd36888becc7bbcbc0045e3b1f144466f5f", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "USDC", pool: "0x397ff1542f962076d0bfe58ea045ffa2d347aca0", factory: "0xc0aee478e3658e2610c5f7a4a2e1777ce9e4f2ac", venue: "Sushi V2" }], v3pools: [{ a: "WETH", b: "USDC", fee: 100, pool: "0xe0554a476a092703abdb3ef35c80e0d76d32939f" }, { a: "WETH", b: "USDC", fee: 500, pool: "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640" }, { a: "WETH", b: "USDC", fee: 3e3, pool: "0x8ad599c3a0ff1de082011efddc58f1908eb6e6d8" }, { a: "WETH", b: "USDC", fee: 1e4, pool: "0x7bea39867e4169dbe237d55c8242a8f2fcdcc387" }, { a: "WETH", b: "DAI", fee: 100, pool: "0xd8dec118e1215f02e10db846dcbbfe27d477ac19" }, { a: "WETH", b: "DAI", fee: 500, pool: "0x60594a405d53811d3bc4766596efd80fd545a270" }, { a: "WETH", b: "DAI", fee: 3e3, pool: "0xc2e9f25be6257c210d7adf0d4cd6e3e881ba25f8" }, { a: "WETH", b: "DAI", fee: 1e4, pool: "0xa80964c5bbd1a0e95777094420555fead1a26c1e" }, { a: "DAI", b: "USDC", fee: 100, pool: "0x5777d92f208679db4b9778590fa3cab3ac9e2168" }, { a: "DAI", b: "USDC", fee: 500, pool: "0x6c6bc977e13df9b0de53b251522280bb72383700" }, { a: "DAI", b: "USDC", fee: 3e3, pool: "0xa63b490aa077f541c9d64bfc1cc0db2a752157b5" }, { a: "DAI", b: "USDC", fee: 1e4, pool: "0x6958686b6348c3d6d5f2dca3106a5c09c156873a" }, { a: "WETH", b: "USDT", fee: 100, pool: "0xc7bbec68d12a0d1830360f8ec58fa599ba1b0e9b" }, { a: "WETH", b: "USDT", fee: 500, pool: "0x11b815efb8f581194ae79006d24e0d814b7697f6" }, { a: "WETH", b: "USDT", fee: 3e3, pool: "0x4e68ccd3e89f51c3074ca5072bbac773960dfa36" }, { a: "WETH", b: "USDT", fee: 1e4, pool: "0xc5af84701f98fa483ece78af83f11b6c38aca71d" }, { a: "USDT", b: "USDC", fee: 100, pool: "0x3416cf6c708da44db2624d63ea0aaef7113527c6" }, { a: "USDT", b: "USDC", fee: 500, pool: "0x7858e59e0c01ea06df3af3d20ac7b0003275d4bf" }, { a: "USDT", b: "USDC", fee: 3e3, pool: "0xee4cf3b78a74affa38c6a926282bcd8b5952818d" }, { a: "USDT", b: "USDC", fee: 1e4, pool: "0xbb256c2f1b677e27118b0345fd2b3894d2e6d487" }], pancakepools: [{ a: "WETH", b: "USDC", fee: 100, pool: "0x1445f32d1a74872ba41f3d8cf4022e9996120b31", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 500, pool: "0x1ac1a8feaaea1900c4166deeed0c11cc10669d36", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 2500, pool: "0x19ac5f80ec17497d0e585b953100e6d18c330040", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 1e4, pool: "0xbaa22bc3b7d9ed30a3b1ddbc6446ac397a4c80a4", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }] };
var O = 10n ** 18n;
var qt = Array.from({ length: 20 }, (e, t) => O * BigInt(t + 1) / 20n);
function Ue(e) {
  return e.b === "USDC" && (e.fee === 100 || e.fee === 500 && !e.quoter) ? qt : [...qt.filter((t, a) => a % 2 === 1), O / 4n, O * 3n / 4n];
}
__name(Ue, "Ue");
__name2(Ue, "Ue");
__name22(Ue, "Ue");
b(Ue, "Be");
g(Ue, "quoteSizes");
h(Ue, "quoteSizes");
v(Ue, "quoteSizes");
var ma = 262144;
var F = v((e) => H.tokens[e], "token");
function B(e) {
  let t = BigInt(e);
  if (t < 0n || t >= 1n << 256n) throw Error("Invalid ABI integer.");
  return t.toString(16).padStart(64, "0");
}
__name(B, "B");
__name2(B, "B");
__name22(B, "B");
b(B, "T");
g(B, "word");
h(B, "word");
v(B, "word");
function Ce(e) {
  let t = e.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(t) || t.length % 2) throw Error("Invalid ABI bytes.");
  return B(t.length / 2) + t.padEnd(Math.ceil(t.length / 64) * 64, "0");
}
__name(Ce, "Ce");
__name2(Ce, "Ce");
__name22(Ce, "Ce");
b(Ce, "qe");
g(Ce, "bytes");
h(Ce, "bytes");
v(Ce, "bytes");
function Be() {
  return [...H.v3pools.slice(0, 4), ...H.v3pools.filter((e) => e.a === "WETH" && ["DAI", "USDT"].includes(e.b) && [500, 3e3].includes(e.fee)), ...H.pancakepools];
}
__name(Be, "Be");
__name2(Be, "Be");
__name22(Be, "Be");
b(Be, "He");
g(Be, "curvePools");
h(Be, "curvePools");
v(Be, "curvePools");
function Ae() {
  let e = [];
  for (let t of ["DAI", "USDT"]) for (let a of [500, 3e3]) for (let r of [100, 500]) e.push({ middle: t, fees: [a, r], pools: [["WETH", t, a], [t, "USDC", r]].map(([o, n, c]) => H.v3pools.find((i) => i.a === o && i.b === n && i.fee === c).pool) });
  return e;
}
__name(Ae, "Ae");
__name2(Ae, "Ae");
__name22(Ae, "Ae");
b(Ae, "Pe");
g(Ae, "routePaths");
h(Ae, "routePaths");
v(Ae, "routePaths");
function he() {
  let e = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((t) => [H.multicall, false, t]);
  e.push(...Object.values(H.tokens).map((t) => [t, false, "0x313ce567"])), e.push(...H.v2pairs.map((t) => [t.factory, false, "0xe6a43905" + B(F(t.a)) + B(F(t.b))]));
  for (let t of H.v2pairs) for (let a of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"]) e.push([t.pool, false, a]);
  e.push(...H.v3pools.map((t) => [H.factory, false, "0x1698ee82" + B(F(t.a)) + B(F(t.b)) + B(t.fee)])), e.push(...H.pancakepools.map((t) => [t.factory, false, "0x1698ee82" + B(F(t.a)) + B(F(t.b)) + B(t.fee)]));
  for (let t of Be()) for (let a of Ue(t)) e.push([t.quoter ?? H.quoter, true, "0xc6a5026a" + B(F("WETH")) + B(F(t.b)) + B(a) + B(t.fee) + B(0)]);
  for (let t of Ae()) {
    let a = F("WETH").slice(2) + t.fees[0].toString(16).padStart(6, "0") + F(t.middle).slice(2) + t.fees[1].toString(16).padStart(6, "0") + F("USDC").slice(2);
    e.push([H.quoter, true, "0xcdca1753" + B(64) + B(O) + Ce(a)]);
  }
  return e;
}
__name(he, "he");
__name2(he, "he");
__name22(he, "he");
b(he, "Se");
g(he, "productionCalls");
h(he, "productionCalls");
v(he, "productionCalls");
var Ot = he();
function ze() {
  let e = Ot.map(([r, o, n]) => B(r) + B(o ? 1 : 0) + B(96) + Ce(n)), t = e.length * 32, a = e.map((r) => {
    let o = B(t);
    return t += r.length / 2, o;
  });
  return "0x82ad56cb" + B(32) + B(e.length) + a.join("") + e.join("");
}
__name(ze, "ze");
__name2(ze, "ze");
__name22(ze, "ze");
b(ze, "et");
g(ze, "multicallCalldata");
h(ze, "multicallCalldata");
v(ze, "multicallCalldata");
var Fa = ze();
function Ge(e) {
  if (typeof e != "string" || !/^0x[a-f0-9]+$/i.test(e) || e.length % 64 !== 2 || e.length > ma * 2 + 2) throw Error("Malformed RPC result.");
  let t = e.slice(2), a = t.length / 2, r = v((s) => {
    if (!Number.isSafeInteger(s) || s < 0 || s % 32 || s + 32 > a) throw Error("ABI word exceeds response.");
    return BigInt("0x" + t.slice(s * 2, s * 2 + 64));
  }, "read"), o = v((s) => {
    if (s < 0n || s > BigInt(a)) throw Error("ABI offset exceeds response.");
    return Number(s);
  }, "bounded"), n = Ot.length;
  if (r(0) !== 32n || r(32) !== BigInt(n)) throw Error("Unexpected ABI shape.");
  let c = [], i = n * 32;
  for (let s = 0; s < n; s++) {
    let l = o(r(64 + s * 32));
    if (l !== i) throw Error("Noncanonical tuple offset.");
    let u = 64 + l, p = r(u), f = o(r(u + 64)), x = Math.ceil(f / 32) * 32;
    if (p !== 0n && p !== 1n || r(u + 32) !== 64n || u + 96 + x > a) throw Error("Malformed ABI tuple.");
    if (/[^0]/.test(t.slice((u + 96 + f) * 2, (u + 96 + x) * 2))) throw Error("Nonzero ABI padding.");
    c.push({ success: p === 1n, data: t.slice((u + 96) * 2, (u + 96 + f) * 2) }), i += 96 + x;
  }
  if (64 + i !== a) throw Error("Trailing ABI bytes.");
  return c;
}
__name(Ge, "Ge");
__name2(Ge, "Ge");
__name22(Ge, "Ge");
b(Ge, "tt");
g(Ge, "decodeMulticall");
h(Ge, "decodeMulticall");
v(Ge, "decodeMulticall");
function j(e, t = 0, a = 1) {
  if (!e?.success || e.data.length !== a * 64) throw Error("Missing contract result.");
  return BigInt("0x" + e.data.slice(t * 64, (t + 1) * 64));
}
__name(j, "j");
__name2(j, "j");
__name22(j, "j");
b(j, "O");
g(j, "integer");
h(j, "integer");
v(j, "integer");
function ie(e) {
  let t = j(e);
  if (t >= 1n << 160n) throw Error("Invalid address.");
  return "0x" + t.toString(16).padStart(40, "0");
}
__name(ie, "ie");
__name2(ie, "ie");
__name22(ie, "ie");
b(ie, "ie");
g(ie, "address");
h(ie, "address");
v(ie, "address");
function ee(e, t, a) {
  if (e < 0n || t <= 0n || a <= 0n) throw Error("Invalid V2 input.");
  return e * 997n * a / (t * 1000n + e * 997n);
}
__name(ee, "ee");
__name2(ee, "ee");
__name22(ee, "ee");
b(ee, "re");
g(ee, "v2AmountOut");
h(ee, "v2AmountOut");
v(ee, "v2AmountOut");
function me(e, t) {
  let a = Array(t + 1).fill(null);
  a[0] = { amount: 0n, legs: [] };
  for (let r of e) {
    let o = Array(t + 1).fill(null);
    for (let n = 0; n <= t; n++) for (let c = 0; c <= n; c++) {
      let i = a[n - c], s = r[c];
      if (!i || !s) continue;
      let l = i.amount + s.amount, u = [...i.legs, ...s.legs];
      (!o[n] || l > o[n].amount || l === o[n].amount && u.length < o[n].legs.length) && (o[n] = { amount: l, legs: u });
    }
    a = o;
  }
  return a;
}
__name(me, "me");
__name2(me, "me");
__name22(me, "me");
b(me, "ve");
g(me, "solve");
h(me, "solve");
v(me, "solve");
function le(e, t) {
  let a = Array.from({ length: t + 1 }, () => /* @__PURE__ */ new Map());
  a[0].set(0, { amount: 0n, legs: [] });
  for (let r of e) {
    let o = Array.from({ length: t + 1 }, () => /* @__PURE__ */ new Map());
    for (let n = 0; n <= t; n++) for (let c = 0; c <= n; c++) for (let i of a[n - c].values()) for (let s of r[c] ?? []) {
      let l = i.amount + s.amount, u = i.legs.length + s.legs.length;
      (!o[n].has(u) || l > o[n].get(u).amount) && o[n].set(u, { amount: l, legs: [...i.legs, ...s.legs] });
    }
    a = o;
  }
  return a;
}
__name(le, "le");
__name2(le, "le");
__name22(le, "le");
b(le, "fe");
g(le, "solveFrontier");
h(le, "solveFrontier");
v(le, "solveFrontier");
function z(e, t, a, r = "Uniswap V3", o = 1) {
  return { pool: e.pool, venue: e.venue ?? r, fee_ppm: e.fee ?? 3e3, token_in: e.a, token_out: e.b, amount_in: t.toString(), amount_out: a.toString(), step: o };
}
__name(z, "z");
__name2(z, "z");
__name22(z, "z");
b(z, "G");
g(z, "leg");
h(z, "leg");
v(z, "leg");
function Je(e) {
  if (!e.success) return null;
  let t = v((a) => j(e, a, 10), "n");
  if (t(1) !== 128n || t(2) !== 224n || t(4) !== 2n || t(7) !== 2n) throw Error("Invalid multi-hop ABI.");
  if (t(0) <= 0n || t(0) > 100000000000n || t(3) <= 0n || t(3) > 10000000n || [t(5), t(6)].some((a) => a <= 0n || a >= 1n << 160n) || [t(8), t(9)].some((a) => a > 100000n)) throw Error("Invalid multi-hop quote.");
  return { amount_out: Number(t(0)), sqrt_price_x96_after: [String(t(5)), String(t(6))], initialized_ticks_crossed: [Number(t(8)), Number(t(9))], quote_gas_units: Number(t(3)) };
}
__name(Je, "Je");
__name2(Je, "Je");
__name22(Je, "Je");
b(Je, "ot");
g(Je, "multiQuote");
h(Je, "multiQuote");
v(Je, "multiQuote");
function qe(e, t, a = Date.now()) {
  let r = Ge(e), o = 0;
  if (j(r[o++]) !== 1n) throw Error("Not mainnet.");
  let n = j(r[o++]), c = j(r[o++]), i = r[o++];
  if (j(i), n < 1n || n > BigInt(Number.MAX_SAFE_INTEGER) || c > 4102444800n) throw Error("Invalid block metadata.");
  let s = Number(c) * 1e3;
  if (a - s > 12e4 || s - a > 3e4) throw Error("Stale or future block.");
  H.decimals.forEach((d) => {
    if (j(r[o++]) !== BigInt(d)) throw Error("Decimal mismatch.");
  }), H.v2pairs.forEach((d) => {
    if (ie(r[o++]) !== d.pool) throw Error("V2 factory mismatch.");
  });
  let l = H.v2pairs.map((d) => {
    let w = r[o++], E = j(w, 0, 3), U = j(w, 1, 3), P = j(w, 2, 3), R = ie(r[o++]), C = ie(r[o++]);
    if ([R, C].join() !== [F(d.a), F(d.b)].sort().join() || E <= 0n || U <= 0n || E >= 1n << 112n || U >= 1n << 112n || P >= 1n << 32n) throw Error("Invalid V2 state.");
    return { ...d, reserveIn: F(d.a) === R ? E : U, reserveOut: F(d.a) === R ? U : E };
  });
  H.v3pools.forEach((d) => {
    if (ie(r[o++]) !== d.pool) throw Error("V3 factory mismatch.");
  }), H.pancakepools.forEach((d) => {
    if (ie(r[o++]) !== d.pool) throw Error("Pancake factory mismatch.");
  });
  let u = Be().map((d) => ({ ...d, quotes: Ue(d).map((w) => {
    let E = r[o++];
    if (!E.success) return { amount_in_wei: w.toString(), available: false };
    let U = j(E, 0, 4), P = j(E, 1, 4), R = j(E, 2, 4), C = j(E, 3, 4), N = 100000n * 10n ** BigInt(H.decimals[Object.keys(H.tokens).indexOf(d.b)]);
    if (U <= 0n || U > N || P <= 0n || P >= 1n << 160n || R > 100000n || C <= 0n || C > 10000000n) throw Error("Invalid single quote.");
    return { amount_in_wei: w.toString(), available: true, amount_out: U.toString(), sqrt_price_x96_after: P.toString(), initialized_ticks_crossed: Number(R), quote_gas_units: Number(C) };
  }) })), p = [], f = v((d, w) => {
    w && p.push({ route_id: d, amount_out: Number(w.amount), legs: w.legs });
  }, "add");
  for (let d of u.slice(0, 4)) {
    let w = d.quotes.find((E) => E.amount_in_wei === O.toString());
    w.available && f(`v3-direct-${d.fee}`, { amount: BigInt(w.amount_out), legs: [z(d, O, BigInt(w.amount_out))] });
  }
  for (let [d, w] of [["v2-direct", [0]], ["v2-dai", [1, 2]], ["v2-usdt", [3, 4]]]) {
    let E = O, U = w.map((P, R) => {
      let C = l[P], N = ee(E, C.reserveIn, C.reserveOut), Z = z(C, E, N, "Uniswap V2", R + 1);
      return E = N, Z;
    });
    f(d, { amount: E, legs: U });
  }
  let x = Ae().map((d) => {
    let w = Je(r[o++]), E = { route_id: `v3-${d.middle.toLowerCase()}-${d.fees.join("-")}`, ...d, available: !!w, ...w };
    if (w) {
      let U = u.find((C) => C.pool === d.pools[0]), P = U.quotes.find((C) => C.amount_in_wei === O.toString());
      if (!P.available) return E.available = false, E.reason = "First-leg evidence unavailable.", E;
      if (P.sqrt_price_x96_after !== w.sqrt_price_x96_after[0]) throw Error("Two-hop first-leg evidence mismatch.");
      let R = H.v3pools.find((C) => C.pool === d.pools[1]);
      E.legs = [z(U, O, BigInt(P.amount_out)), z(R, BigInt(P.amount_out), BigInt(w.amount_out), "Uniswap V3", 2)], p.push({ ...E });
    }
    return E;
  });
  if (o !== r.length) throw Error("Unused contract result.");
  let S = v((d, w) => Array.from({ length: w + 1 }, (E, U) => {
    if (!U) return { amount: 0n, legs: [] };
    let P = O * BigInt(U) / BigInt(w), R = d.quotes.find((C) => C.amount_in_wei === P.toString());
    return R?.available ? { amount: BigInt(R.amount_out), legs: [z(d, P, BigInt(R.amount_out))] } : null;
  }), "curveFor"), m = v((d, w) => Array.from({ length: w + 1 }, (E, U) => {
    if (!U) return { amount: 0n, legs: [] };
    let P = O * BigInt(U) / BigInt(w), R = ee(P, d.reserveIn, d.reserveOut);
    return { amount: R, legs: [z(d, P, R, "Uniswap V2")] };
  }), "v2curve");
  f("direct-quarter-grid", me([...u.slice(0, 4).map((d) => S(d, 4)), m(l[0], 4)], 4)[4]);
  let k = Math.max(...p.map((d) => d.amount_out)), _ = l[5], y = ee(O, _.reserveIn, _.reserveOut);
  f("sushi-direct", { amount: y, legs: [z(_, O, y)] });
  for (let d of u.slice(8)) {
    let w = d.quotes.find((E) => E.amount_in_wei === O.toString());
    w.available && f(`pancake-direct-${d.fee}`, { amount: BigInt(w.amount_out), legs: [z(d, O, BigInt(w.amount_out))] });
  }
  let T = v((d) => {
    let w = [...u.slice(0, 4).map((E) => S(E, d)), m(l[0], d), m(_, d), ...u.slice(8).map((E) => S(E, d))];
    for (let [E, U, P] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      let R = me([...u.filter((N) => N.b === E).map((N) => S(N, d)), m(l[U], d)], d), C = l[P];
      w.push(R.map((N) => {
        if (!N || !N.amount) return N;
        let Z = ee(N.amount, C.reserveIn, C.reserveOut);
        return { amount: Z, legs: [...N.legs, z(C, N.amount, Z, "Uniswap V2", 2)] };
      }));
    }
    return me(w, d)[d];
  }, "grid");
  f("mixed-tenth-grid", T(10));
  let q = Math.max(...p.map((d) => d.amount_out));
  f("mixed-twentieth-grid", T(20));
  let $ = Math.max(...p.map((d) => d.amount_out)), I = v((d) => d.map((w) => w ? [w] : []), "alternatives");
  for (let d of [10, 20]) {
    let w = [...u.slice(0, 4).map((E) => I(S(E, d))), I(m(l[0], d)), I(m(_, d)), ...u.slice(8).map((E) => I(S(E, d)))];
    for (let [E, U, P] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
      let R = le([...u.filter((N) => N.b === E).map((N) => I(S(N, d))), I(m(l[U], d))], d), C = l[P];
      w.push(R.map((N) => [...N.values()].map((Z) => {
        if (!Z.amount) return Z;
        let At = ee(Z.amount, C.reserveIn, C.reserveOut);
        return { amount: At, legs: [...Z.legs, z(C, Z.amount, At, "Uniswap V2", 2)] };
      })));
    }
    for (let [E, U] of le(w, d)[d]) f(`frontier-${d}-${E}`, U);
  }
  let M = v((d) => /^(v3-direct|pancake-direct|v2-direct|sushi-direct)/.test(d.route_id) ? 0 : 1, "directPriority");
  p.sort((d, w) => w.amount_out - d.amount_out || d.legs.length - w.legs.length || M(d) - M(w) || d.route_id.localeCompare(w.route_id));
  let D = p[0];
  if (!D || !Number.isSafeInteger(D.amount_out) || D.amount_out < 1e8 || D.amount_out > 1e11) throw Error("Output outside canonical range.");
  if (D.amount_out !== $) throw Error("Gross/frontier search mismatch.");
  let ae = /* @__PURE__ */ new Map();
  for (let d of p) ae.has(d.legs.length) || ae.set(d.legs.length, d);
  let Q = -1, oe = [...ae.entries()].sort((d, w) => d[0] - w[0]).filter(([, d]) => d.amount_out <= Q ? false : (Q = d.amount_out, true)).map(([d, w]) => ({ pool_swaps: d, amount_out: w.amount_out, route_id: w.route_id, legs: w.legs, gross_gap_to_selected_base_units: D.amount_out - w.amount_out })), Y = BigInt(D.amount_out), ve = `${Y / 1000000n}.${(Y % 1000000n).toString().padStart(6, "0")}`, nt = oe[0], st = D.amount_out - nt.amount_out, ca = `${Math.floor(st / 1e6)}.${String(st % 1e6).padStart(6, "0")}`, ua = D.legs.length === 1 ? "this one-pool route needs no splitting to reach the quoted maximum" : `only ${ca} USDC of extra gas cost would erase its advantage over the best one-pool route`;
  return { status: "ok", amount_out: D.amount_out, summary: `Selling exactly 1 ETH on Ethereum quotes ${ve} USDC via ${D.route_id} (${D.legs.length} pool swaps), the highest gross output in this block-pinned search; fees and price impact are included, network gas is excluded, and ${ua}.`, source: t, as_of: new Date(s).toISOString(), observed_at: new Date(a).toISOString(), readings: { pair: "ETH/USDC", chain_id: 1, amount_in_wei: O.toString(), block_number: Number(n), parent_block_hash: "0x" + i.data, selected_route: D, execution_frontier: oe, gas_comparison: { baseline_route_id: nt.route_id, baseline_amount_out: nt.amount_out, extra_cost_break_even_usdc_base_units: st, interpretation: "Selected route beats this simpler route net of gas only if its additional total transaction cost in USDC is strictly below the gross difference; equality ties. Pool count is complexity, not measured transaction gas." }, source_coverage: { contract_results: r.length, successful_results: r.filter((d) => d.success).length }, ranked_candidates: p, v3_curves: u, multi_hop_quotes: x, v2_states: l.map(({ reserveIn: d, reserveOut: w, ...E }) => ({ ...E, reserve_in: d.toString(), reserve_out: w.toString() })), baseline_routeplus_amount_out: k, baseline_routegrid_amount_out: q, baseline_routefine_amount_out: $, scope: "Ten direct pools, eight Uniswap V3 DAI/USDT two-hop paths, three Uniswap V2 paths, quarter-ETH direct allocations and retained tenth-ETH splits. Sparse 0.05-ETH grid refines Uniswap V3 100/500 ppm and Pancake V3 100 ppm, with every V2 increment and retained tenth/quarter sizes elsewhere. Every pool used at most once; shared hub inputs aggregated. Exact best output per pool-swap count retained.", limits: "Bounded maximum, not global optimum. No V4, RFQ, extra DEXs, bridges, V2-to-V3 hub branches or V3-to-V3 splits. Wrap ETH 1:1 to WETH. Network gas, wrapping and execution calldata excluded; Quoter gas is not transaction gas. Block-time quote, not executed proceeds or guaranteed minimum." } };
}
__name(qe, "qe");
__name2(qe, "qe");
__name22(qe, "qe");
b(qe, "Me");
g(qe, "answerFromResult");
h(qe, "answerFromResult");
v(qe, "answerFromResult");
var ne = { manager: "0x000000000004444c5dc75cb358380d2e3de08a90", quoter: "0x99bd42b2b22e531f283b7f8a86dff631eb16a9d1", view: "0x7ffe42c4a5deea5b0fec41c94c136cf115597227", pools: [{ key: ["0x0000000000000000000000000000000000000000", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", 100, 1, "0x0000000000000000000000000000000000000000"], pool_id: "0x00b9edc1583bf6ef09ff3a09f6c23ecb57fd7d0bb75625717ec81eed181e22d7", asset: "ETH" }, { key: ["0x0000000000000000000000000000000000000000", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", 500, 10, "0x0000000000000000000000000000000000000000"], pool_id: "0x21c67e77068de97969ba93d4aab21826d33ca12bb9f565d8496e8fda8a82ca27", asset: "ETH" }, { key: ["0x0000000000000000000000000000000000000000", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", 3e3, 60, "0x0000000000000000000000000000000000000000"], pool_id: "0xdce6394339af00981949f5f3baf27e3610c76326a700af57e4b3e3ae4977f78d", asset: "ETH" }, { key: ["0x0000000000000000000000000000000000000000", "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", 1e4, 200, "0x0000000000000000000000000000000000000000"], pool_id: "0xd934712639fede326a3ff8d2a9c2f73749bac510c23fb33443cea7f3c9aca6f3", asset: "ETH" }, { key: ["0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", 500, 10, "0x0000000000000000000000000000000000000000"], pool_id: "0x4f88f7c99022eace4740c6898f59ce6a2e798a1e64ce54589720b7153eb224a7", asset: "WETH" }] };
var jt = H;
var J = O;
var Ft = 3e5;
var ga = 1e4;
var _a = "https://rpc.mevblocker.io";
var ha = "https://ethereum-rpc.publicnode.com";
var W = v((e) => BigInt(e).toString(16).padStart(64, "0"), "word");
var Lt = v((e) => W(e.length / 2) + e.padEnd(Math.ceil(e.length / 64) * 64, "0"), "bytes");
var wa = v((e) => e.key.map(W).join(""), "keyWords");
function ce(e) {
  return e.asset === "ETH" && [100, 500].includes(e.key[2]) ? Array.from({ length: 20 }, (t, a) => J * BigInt(a + 1) / 20n) : [J];
}
__name(ce, "ce");
__name2(ce, "ce");
__name22(ce, "ce");
b(ce, "de");
g(ce, "sizes");
h(ce, "sizes");
v(ce, "sizes");
function He() {
  let e = he();
  e.push([ne.quoter, false, "0xdc4c90d3"], [ne.view, false, "0xdc4c90d3"]);
  for (let t of ne.pools) {
    e.push([ne.view, false, "0xc815641c" + t.pool_id.slice(2)], [ne.view, false, "0xfa6793d5" + t.pool_id.slice(2)]);
    for (let a of [...ce(t), J + 10n ** 12n]) e.push([ne.quoter, true, "0xaa9d21cb" + W(32) + wa(t) + W(t.asset === "ETH" ? 1 : 0) + W(a) + W(256) + W(0)]);
  }
  return e;
}
__name(He, "He");
__name2(He, "He");
__name22(He, "He");
b(He, "Ne");
g(He, "productionCalls2");
h(He, "productionCalls2");
v(He, "productionCalls");
function ge(e) {
  let t = e.map(([o, n, c]) => W(o) + W(n ? 1 : 0) + W(96) + Lt(c.slice(2))), a = e.length * 32, r = t.map((o) => {
    let n = W(a);
    return a += o.length / 2, n;
  });
  return "0x82ad56cb" + W(32) + W(e.length) + r.join("") + t.join("");
}
__name(ge, "ge");
__name2(ge, "ge");
__name22(ge, "ge");
b(ge, "we");
g(ge, "aggregate");
h(ge, "aggregate");
v(ge, "aggregate");
function ue(e) {
  let t = e.map((o) => W(o.success ? 1 : 0) + W(64) + Lt(o.data)), a = e.length * 32, r = t.map((o) => {
    let n = W(a);
    return a += o.length / 2, n;
  });
  return "0x" + W(32) + W(e.length) + r.join("") + t.join("");
}
__name(ue, "ue");
__name2(ue, "ue");
__name22(ue, "ue");
b(ue, "pe");
g(ue, "encodeResults");
h(ue, "encodeResults");
v(ue, "encodeResults");
var Ve = He();
var pt = he().length;
var va = v(() => ge(Ve), "multicallCalldata");
var xa = va();
function Pe(e) {
  if (typeof e != "string" || !/^0x[a-f0-9]+$/i.test(e) || e.length % 64 !== 2 || e.length > Ft * 2 + 2) throw Error("Malformed RPC result.");
  let t = e.slice(2), a = t.length / 2, r = v((i) => {
    if (!Number.isSafeInteger(i) || i < 0 || i % 32 || i + 32 > a) throw Error("ABI bounds.");
    return BigInt("0x" + t.slice(i * 2, i * 2 + 64));
  }, "read"), o = v((i) => {
    if (i < 0n || i > BigInt(a)) throw Error("ABI offset.");
    return Number(i);
  }, "bound");
  if (r(0) !== 32n || r(32) !== BigInt(Ve.length)) throw Error("ABI count.");
  let n = Ve.length * 32, c = [];
  for (let i = 0; i < Ve.length; i++) {
    if (r(64 + i * 32) !== BigInt(n)) throw Error("ABI tuple offset.");
    let s = 64 + n, l = r(s), u = o(r(s + 64)), p = Math.ceil(u / 32) * 32;
    if (l > 1n || r(s + 32) !== 64n || s + 96 + p > a) throw Error("ABI tuple.");
    if (/[^0]/.test(t.slice((s + 96 + u) * 2, (s + 96 + p) * 2))) throw Error("ABI padding.");
    c.push({ success: l === 1n, data: t.slice((s + 96) * 2, (s + 96 + u) * 2) }), n += 96 + p;
  }
  if (64 + n !== a) throw Error("ABI trailing bytes.");
  return c;
}
__name(Pe, "Pe");
__name2(Pe, "Pe");
__name22(Pe, "Pe");
b(Pe, "Re");
g(Pe, "decodeMulticall2");
h(Pe, "decodeMulticall2");
v(Pe, "decodeMulticall");
function K(e, t = 0, a = 1) {
  if (!e?.success || e.data.length !== 64 * a) throw Error("Missing source result.");
  return BigInt("0x" + e.data.slice(t * 64, t * 64 + 64));
}
__name(K, "K");
__name2(K, "K");
__name22(K, "K");
b(K, "K");
g(K, "uint");
h(K, "uint");
v(K, "uint");
var Sa = v((e) => e >= 1n << 255n ? e - (1n << 256n) : e, "signed");
function _t(e, t, a) {
  return qe(ue(Pe(e).slice(0, pt)), t, a);
}
__name(_t, "_t");
__name2(_t, "_t");
__name22(_t, "_t");
b(_t, "wt");
g(_t, "baselineFromResult");
h(_t, "baselineFromResult");
v(_t, "baselineFromResult");
var pe = v((e) => e.map((t) => t ? [t] : []), "alternatives");
function Qe(e, t) {
  let a = e.readings, r = a.v3_curves, o = a.v2_states, n = v((l, u, p, f = 1) => ({ pool: l.pool, venue: l.venue ?? "Uniswap V3", fee_ppm: l.fee ?? 3e3, token_in: l.a, token_out: l.b, amount_in: String(u), amount_out: String(p), step: f }), "leg"), c = v((l) => Array.from({ length: t + 1 }, (u, p) => {
    if (!p) return { amount: 0n, legs: [] };
    let f = J * BigInt(p) / BigInt(t), x = l.quotes.find((S) => S.amount_in_wei === String(f));
    return x?.available ? { amount: BigInt(x.amount_out), legs: [n(l, f, x.amount_out)] } : null;
  }), "curve"), i = v((l) => Array.from({ length: t + 1 }, (u, p) => {
    if (!p) return { amount: 0n, legs: [] };
    let f = J * BigInt(p) / BigInt(t), x = ee(f, BigInt(l.reserve_in), BigInt(l.reserve_out));
    return { amount: x, legs: [n(l, f, x)] };
  }), "v2curve"), s = [...r.slice(0, 4).map((l) => pe(c(l))), pe(i(o[0])), pe(i(o[5])), ...r.slice(8).map((l) => pe(c(l)))];
  for (let [l, u, p] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    let f = o[p], x = le([...r.filter((S) => S.b === l).map((S) => pe(c(S))), pe(i(o[u]))], t);
    s.push(x.map((S) => [...S.values()].map((m) => {
      if (!m.amount) return m;
      let k = ee(m.amount, BigInt(f.reserve_in), BigInt(f.reserve_out));
      return { amount: k, legs: [...m.legs, n(f, m.amount, k, 2)] };
    })));
  }
  return s;
}
__name(Qe, "Qe");
__name2(Qe, "Qe");
__name22(Qe, "Qe");
b(Qe, "at");
g(Qe, "groupsFor");
h(Qe, "groupsFor");
v(Qe, "groupsFor");
function De(e, t, a) {
  return { pool: e.pool_id, pool_manager: ne.manager, venue: "Uniswap V4", token_in: e.asset, token_out: "USDC", amount_in: String(t), amount_out: a.amount_out, step: 1, lp_fee_ppm: e.lp_fee_ppm, protocol_fee_packed: e.protocol_fee_packed, tick_spacing: e.key[3], hooks: e.key[4], native_input: e.asset === "ETH" };
}
__name(De, "De");
__name2(De, "De");
__name22(De, "De");
b(De, "Te");
g(De, "v4Leg");
h(De, "v4Leg");
v(De, "v4Leg");
function Re(e, t, a = Date.now()) {
  let r = Pe(e), o = qe(ue(r.slice(0, pt)), t, a), n = pt;
  if ([r[n++], r[n++]].some((m) => K(m) !== BigInt(ne.manager))) throw Error("V4 manager mismatch.");
  let c = ne.pools.map((m) => {
    let k = r[n++], _ = K(r[n++]), y = K(k, 0, 4), T = Sa(K(k, 1, 4)), q = K(k, 2, 4), $ = K(k, 3, 4);
    if (y <= 0n || y >= 1n << 160n || T < -887272n || T > 887272n || _ >= 1n << 128n || q >= 1n << 24n || $ !== BigInt(m.key[2])) throw Error("V4 state invalid.");
    let I = [...ce(m), J + 10n ** 12n].map((Q) => {
      let oe = r[n++];
      if (!oe.success) return { amount_in_wei: String(Q), available: false };
      let Y = K(oe, 0, 2), ve = K(oe, 1, 2);
      if (Y < 0n || Y > 100000000000n || ve <= 0n || ve > 10000000n) throw Error("V4 quote invalid.");
      return { amount_in_wei: String(Q), available: true, amount_out: String(Y), quote_gas_units: Number(ve) };
    }), M = I.find((Q) => Q.amount_in_wei === String(J)), D = I.at(-1), ae = _ > 0n && M.available && D.available && BigInt(D.amount_out) > BigInt(M.amount_out);
    return { ...m, sqrt_price_x96: String(y), tick: Number(T), liquidity: String(_), protocol_fee_packed: Number(q), lp_fee_ppm: Number($), complete_input_guard: ae, quotes: I };
  });
  if (n !== r.length) throw Error("Unused evidence.");
  let i = [...o.readings.ranked_candidates];
  for (let m of c) if (m.complete_input_guard) {
    let k = m.quotes.find((_) => _.amount_in_wei === String(J));
    i.push({ route_id: `v4-${m.asset.toLowerCase()}-${m.key[2]}`, amount_out: Number(k.amount_out), legs: [De(m, J, k)] });
  }
  for (let m of [10, 20]) {
    let k = Qe(o, m);
    for (let _ of c.filter((y) => ce(y).length === 20)) k.push(Array.from({ length: m + 1 }, (y, T) => {
      if (!T) return [{ amount: 0n, legs: [] }];
      if (!_.complete_input_guard) return [];
      let q = J * BigInt(T) / BigInt(m), $ = _.quotes.find((I) => I.amount_in_wei === String(q));
      return $?.available ? [{ amount: BigInt($.amount_out), legs: [De(_, q, $)] }] : [];
    }));
    for (let [_, y] of le(k, m)[m]) i.push({ route_id: `native-frontier-${m}-${_}`, amount_out: Number(y.amount), legs: y.legs });
  }
  i.sort((m, k) => k.amount_out - m.amount_out || m.legs.length - k.legs.length || m.route_id.localeCompare(k.route_id));
  let s = i[0];
  if (!Number.isSafeInteger(s.amount_out) || s.amount_out < 1e8 || s.amount_out > 1e11) throw Error("Canonical range.");
  let l = /* @__PURE__ */ new Map();
  for (let m of i) l.has(m.legs.length) || l.set(m.legs.length, m);
  let u = -1, p = [...l.entries()].sort((m, k) => m[0] - k[0]).filter(([, m]) => m.amount_out <= u ? false : (u = m.amount_out, true)).map(([m, k]) => ({ pool_swaps: m, ...k, gross_gap_to_selected_base_units: s.amount_out - k.amount_out })), f = v((m) => `${Math.floor(m / 1e6)}.${String(m % 1e6).padStart(6, "0")}`, "decimal"), x = s.amount_out - p[0].amount_out, S = [...new Set(s.legs.map((m) => m.venue))].join(" + ");
  return { status: "ok", amount_out: s.amount_out, summary: `Selling exactly 1 ETH on Ethereum quotes ${f(s.amount_out)} USDC via ${S} (${s.legs.length} pool swaps), the highest gross output in this block-pinned search including native-ETH Uniswap V4; pool fees and price impact are included, network gas is excluded, and its extra-cost break-even budget versus the best one-pool route is ${f(x)} USDC.`, source: t, as_of: o.as_of, observed_at: o.observed_at, readings: { pair: "ETH/USDC", chain_id: 1, amount_in_wei: String(J), block_number: o.readings.block_number, parent_block_hash: o.readings.parent_block_hash, selected_route: s, execution_frontier: p, gas_comparison: { baseline_route_id: p[0].route_id, baseline_amount_out: p[0].amount_out, extra_cost_break_even_usdc_base_units: x, interpretation: "Pool count is complexity, not transaction gas; extra total cost must be below this gross gap for a net gain." }, source_coverage: { contract_results: r.length, successful_results: r.filter((m) => m.success).length, v4_pools: c.length, v4_complete_input_pools: c.filter((m) => m.complete_input_guard).length }, baseline_routeguard_amount_out: o.amount_out, gain_over_routeguard_base_units: s.amount_out - o.amount_out, scope: "All RouteGuard candidates plus four native-ETH V4 no-hook fee tiers and one WETH V4 pool; native 100/500 ppm quotes at every 0.05 ETH and combined with retained disjoint-pool mixed allocations. No-hook increasing-output guard excludes exhausted-input V4 quotes.", limits: "Finite gross-output maximum, not a global or net optimum; no RFQ, hook-enabled V4, V4 hub paths, execution calldata or guaranteed proceeds. Wrap only the WETH input share 1:1; native V4 share requires no wrap. Quoter gas diagnostics are not transaction gas.", ranked_candidates: i, v4_curves: c }, baseline: o };
}
__name(Re, "Re");
__name2(Re, "Re");
__name22(Re, "Re");
b(Re, "Ve");
g(Re, "answerFromResult2");
h(Re, "answerFromResult2");
v(Re, "answerFromResult");
function Xe(e) {
  let { baseline: t, ...a } = e, { ranked_candidates: r, v4_curves: o, ...n } = a.readings;
  return { ...a, readings: { ...n, execution_frontier: n.execution_frontier.map(({ legs: c, ...i }) => i) }, evidence_path: `/proof?block=${n.block_number}` };
}
__name(Xe, "Xe");
__name2(Xe, "Xe");
__name22(Xe, "Xe");
b(Xe, "nt");
g(Xe, "compactAnswer");
h(Xe, "compactAnswer");
v(Xe, "compactAnswer");
var xe;
var Se;
var ya;
var Ht = /* @__PURE__ */ new Map();
var it = [];
async function Te(e) {
  if ((Ht.get(e) || 0) > Date.now()) throw Error("RPC cooldown.");
  let t = new AbortController(), a = setTimeout(() => t.abort(), 6500);
  try {
    let r = { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: jt.multicall, data: xa, gas: "0x1c9c380" }, "latest"] }, o = await fetch(e, { method: "POST", redirect: "manual", signal: t.signal, headers: { "content-type": "application/json", accept: "application/json", "user-agent": "zkasuran-telegraph-s2-routenative/6.0 (public read-only quotes)" }, body: JSON.stringify(r) });
    if (o.status === 429) {
      let f = Number(o.headers.get("retry-after"));
      Ht.set(e, Date.now() + 1e3 * (Number.isFinite(f) && f > 0 ? Math.max(60, Math.min(f, 3600)) : 60));
    }
    if (!o.ok || !o.body) throw Error(`RPC HTTP ${o.status}.`);
    let n = o.body.getReader(), c = new TextDecoder("utf-8", { fatal: true }), i = 0, s = "";
    for (; ; ) {
      let { done: f, value: x } = await n.read();
      if (f) break;
      if (i += x.byteLength, i > Ft) throw await n.cancel(), Error("RPC response too large.");
      s += c.decode(x, { stream: true });
    }
    s += c.decode();
    let l = JSON.parse(s);
    if (l.jsonrpc !== "2.0" || l.id !== 1 || l.error) throw Error(`RPC failure: ${String(l.error?.message ?? "invalid reply").slice(0, 120)}`);
    let u = Re(l.result, e), p = Xe(u);
    return ya = { source: e, block_number: p.readings.block_number, observed_at: p.observed_at, request: r, raw_response: s, answer: u }, p;
  } catch (r) {
    throw it.push({ source: e, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(r.message).slice(0, 200) }), it.length > 8 && it.shift(), r;
  } finally {
    clearTimeout(a);
  }
}
__name(Te, "Te");
__name2(Te, "Te");
__name22(Te, "Te");
b(Te, "Ue");
g(Te, "fetchRpc");
h(Te, "fetchRpc");
v(Te, "fetchRpc");
async function ht() {
  if (xe && Date.now() - xe.at < ga && Date.now() - Date.parse(xe.answer.as_of) <= 12e4) return xe.answer;
  if (Se) return Se;
  Se = (async () => {
    let e;
    try {
      e = await Te(_a);
    } catch {
      e = await Te(ha);
    }
    return xe = { at: Date.now(), answer: e }, e;
  })();
  try {
    return await Se;
  } finally {
    Se = void 0;
  }
}
__name(ht, "ht");
__name2(ht, "ht");
__name22(ht, "ht");
b(ht, "xt");
g(ht, "quote");
h(ht, "quote");
v(ht, "quote");
var L = { tokens: { WETH: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2", USDC: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", DAI: "0x6b175474e89094c44da98b954eedeac495271d0f", USDT: "0xdac17f958d2ee523a2206206994597c13d831ec7" }, decimals: [18, 6, 18, 6], fees: [100, 500, 3e3, 1e4], multicall: "0xca11bde05977b3631167028862be2a173976ca11", quoter: "0x61ffe014ba17989e743c5f6cb21bf9697530b21e", factory: "0x1f98431c8ad98523631ae4a59f267346ea31f984", v2factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", v2pairs: [{ a: "WETH", b: "USDC", pool: "0xb4e16d0168e52d35cacd2c6185b44281ec28c9dc", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "DAI", pool: "0xa478c2975ab1ea89e8196811f51a7b7ade33eb11", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "DAI", b: "USDC", pool: "0xae461ca67b15dc8dc81ce7615e0320da1a9ab8d5", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "USDT", pool: "0x0d4a11d5eeaac28ec3f61d100daf4d40471f1852", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "USDT", b: "USDC", pool: "0x3041cbd36888becc7bbcbc0045e3b1f144466f5f", factory: "0x5c69bee701ef814a2b6a3edd4b1652cb9cc5aa6f", venue: "Uniswap V2" }, { a: "WETH", b: "USDC", pool: "0x397ff1542f962076d0bfe58ea045ffa2d347aca0", factory: "0xc0aee478e3658e2610c5f7a4a2e1777ce9e4f2ac", venue: "Sushi V2" }], v3pools: [{ a: "WETH", b: "USDC", fee: 100, pool: "0xe0554a476a092703abdb3ef35c80e0d76d32939f" }, { a: "WETH", b: "USDC", fee: 500, pool: "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640" }, { a: "WETH", b: "USDC", fee: 3e3, pool: "0x8ad599c3a0ff1de082011efddc58f1908eb6e6d8" }, { a: "WETH", b: "USDC", fee: 1e4, pool: "0x7bea39867e4169dbe237d55c8242a8f2fcdcc387" }, { a: "WETH", b: "DAI", fee: 100, pool: "0xd8dec118e1215f02e10db846dcbbfe27d477ac19" }, { a: "WETH", b: "DAI", fee: 500, pool: "0x60594a405d53811d3bc4766596efd80fd545a270" }, { a: "WETH", b: "DAI", fee: 3e3, pool: "0xc2e9f25be6257c210d7adf0d4cd6e3e881ba25f8" }, { a: "WETH", b: "DAI", fee: 1e4, pool: "0xa80964c5bbd1a0e95777094420555fead1a26c1e" }, { a: "DAI", b: "USDC", fee: 100, pool: "0x5777d92f208679db4b9778590fa3cab3ac9e2168" }, { a: "DAI", b: "USDC", fee: 500, pool: "0x6c6bc977e13df9b0de53b251522280bb72383700" }, { a: "DAI", b: "USDC", fee: 3e3, pool: "0xa63b490aa077f541c9d64bfc1cc0db2a752157b5" }, { a: "DAI", b: "USDC", fee: 1e4, pool: "0x6958686b6348c3d6d5f2dca3106a5c09c156873a" }, { a: "WETH", b: "USDT", fee: 100, pool: "0xc7bbec68d12a0d1830360f8ec58fa599ba1b0e9b" }, { a: "WETH", b: "USDT", fee: 500, pool: "0x11b815efb8f581194ae79006d24e0d814b7697f6" }, { a: "WETH", b: "USDT", fee: 3e3, pool: "0x4e68ccd3e89f51c3074ca5072bbac773960dfa36" }, { a: "WETH", b: "USDT", fee: 1e4, pool: "0xc5af84701f98fa483ece78af83f11b6c38aca71d" }, { a: "USDT", b: "USDC", fee: 100, pool: "0x3416cf6c708da44db2624d63ea0aaef7113527c6" }, { a: "USDT", b: "USDC", fee: 500, pool: "0x7858e59e0c01ea06df3af3d20ac7b0003275d4bf" }, { a: "USDT", b: "USDC", fee: 3e3, pool: "0xee4cf3b78a74affa38c6a926282bcd8b5952818d" }, { a: "USDT", b: "USDC", fee: 1e4, pool: "0xbb256c2f1b677e27118b0345fd2b3894d2e6d487" }], pancakepools: [{ a: "WETH", b: "USDC", fee: 100, pool: "0x1445f32d1a74872ba41f3d8cf4022e9996120b31", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 500, pool: "0x1ac1a8feaaea1900c4166deeed0c11cc10669d36", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 2500, pool: "0x19ac5f80ec17497d0e585b953100e6d18c330040", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }, { a: "WETH", b: "USDC", fee: 1e4, pool: "0xbaa22bc3b7d9ed30a3b1ddbc6446ac397a4c80a4", factory: "0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865", quoter: "0xb048bbc1ee6b733fffcfb9e9cef7375518e25997", venue: "Pancake V3" }] };
var We = 10n ** 18n;
var Pt = Array.from({ length: 20 }, (e, t) => We * BigInt(t + 1) / 20n);
function wt(e) {
  return e.b === "USDC" && (e.fee === 100 || e.fee === 500 && !e.quoter) ? Pt : [...Pt.filter((t, a) => a % 2 === 1), We / 4n, We * 3n / 4n];
}
__name(wt, "wt");
__name2(wt, "wt");
__name22(wt, "wt");
b(wt, "St");
g(wt, "quoteSizes2");
h(wt, "quoteSizes");
var X = h((e) => L.tokens[e], "token");
function A(e) {
  let t = BigInt(e);
  if (t < 0n || t >= 1n << 256n) throw Error("Invalid ABI integer.");
  return t.toString(16).padStart(64, "0");
}
__name(A, "A");
__name2(A, "A");
__name22(A, "A");
b(A, "C");
g(A, "word3");
h(A, "word");
function Ke(e) {
  let t = e.replace(/^0x/, "");
  if (!/^[a-f0-9]*$/i.test(t) || t.length % 2) throw Error("Invalid ABI bytes.");
  return A(t.length / 2) + t.padEnd(Math.ceil(t.length / 64) * 64, "0");
}
__name(Ke, "Ke");
__name2(Ke, "Ke");
__name22(Ke, "Ke");
b(Ke, "rt");
g(Ke, "bytes3");
h(Ke, "bytes");
function vt() {
  return [...L.v3pools.slice(0, 4), ...L.v3pools.filter((e) => e.a === "WETH" && ["DAI", "USDT"].includes(e.b) && [500, 3e3].includes(e.fee)), ...L.pancakepools];
}
__name(vt, "vt");
__name2(vt, "vt");
__name22(vt, "vt");
b(vt, "Et");
g(vt, "curvePools2");
h(vt, "curvePools");
function xt() {
  let e = [];
  for (let t of ["DAI", "USDT"]) for (let a of [500, 3e3]) for (let r of [100, 500]) e.push({ middle: t, fees: [a, r], pools: [["WETH", t, a], [t, "USDC", r]].map(([o, n, c]) => L.v3pools.find((i) => i.a === o && i.b === n && i.fee === c).pool) });
  return e;
}
__name(xt, "xt");
__name2(xt, "xt");
__name22(xt, "xt");
b(xt, "yt");
g(xt, "routePaths2");
h(xt, "routePaths");
function St() {
  let e = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((t) => [L.multicall, false, t]);
  e.push(...Object.values(L.tokens).map((t) => [t, false, "0x313ce567"])), e.push(...L.v2pairs.map((t) => [t.factory, false, "0xe6a43905" + A(X(t.a)) + A(X(t.b))]));
  for (let t of L.v2pairs) for (let a of ["0x0902f1ac", "0x0dfe1681", "0xd21220a7"]) e.push([t.pool, false, a]);
  e.push(...L.v3pools.map((t) => [L.factory, false, "0x1698ee82" + A(X(t.a)) + A(X(t.b)) + A(t.fee)])), e.push(...L.pancakepools.map((t) => [t.factory, false, "0x1698ee82" + A(X(t.a)) + A(X(t.b)) + A(t.fee)]));
  for (let t of vt()) for (let a of wt(t)) e.push([t.quoter ?? L.quoter, true, "0xc6a5026a" + A(X("WETH")) + A(X(t.b)) + A(a) + A(t.fee) + A(0)]);
  for (let t of xt()) {
    let a = X("WETH").slice(2) + t.fees[0].toString(16).padStart(6, "0") + X(t.middle).slice(2) + t.fees[1].toString(16).padStart(6, "0") + X("USDC").slice(2);
    e.push([L.quoter, true, "0xcdca1753" + A(64) + A(We) + Ke(a)]);
  }
  return e;
}
__name(St, "St");
__name2(St, "St");
__name22(St, "St");
b(St, "kt");
g(St, "productionCalls3");
h(St, "productionCalls");
var Ea = St();
function yt() {
  let e = Ea.map(([r, o, n]) => A(r) + A(o ? 1 : 0) + A(96) + Ke(n)), t = e.length * 32, a = e.map((r) => {
    let o = A(t);
    return t += r.length / 2, o;
  });
  return "0x82ad56cb" + A(32) + A(e.length) + a.join("") + e.join("");
}
__name(yt, "yt");
__name2(yt, "yt");
__name22(yt, "yt");
b(yt, "It");
g(yt, "multicallCalldata3");
h(yt, "multicallCalldata");
var La = yt();
function Oe(e, t, a) {
  if (e < 0n || t <= 0n || a <= 0n) throw Error("Invalid V2 input.");
  return e * 997n * a / (t * 1000n + e * 997n);
}
__name(Oe, "Oe");
__name2(Oe, "Oe");
__name22(Oe, "Oe");
b(Oe, "Ye");
g(Oe, "v2AmountOut2");
h(Oe, "v2AmountOut");
function Ye(e, t) {
  let a = Array.from({ length: t + 1 }, () => /* @__PURE__ */ new Map());
  a[0].set(0, { amount: 0n, legs: [] });
  for (let r of e) {
    let o = Array.from({ length: t + 1 }, () => /* @__PURE__ */ new Map());
    for (let n = 0; n <= t; n++) for (let c = 0; c <= n; c++) for (let i of a[n - c].values()) for (let s of r[c] ?? []) {
      let l = i.amount + s.amount, u = i.legs.length + s.legs.length;
      (!o[n].has(u) || l > o[n].get(u).amount) && o[n].set(u, { amount: l, legs: [...i.legs, ...s.legs] });
    }
    a = o;
  }
  return a;
}
__name(Ye, "Ye");
__name2(Ye, "Ye");
__name22(Ye, "Ye");
b(Ye, "st");
g(Ye, "solveFrontier2");
h(Ye, "solveFrontier");
var se = { manager: "0x000000000004444c5dc75cb358380d2e3de08a90", quoter: "0x99bd42b2b22e531f283b7f8a86dff631eb16a9d1", view: "0x7ffe42c4a5deea5b0fec41c94c136cf115597227", pools: [{ a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 100, 1, "0x0000000000000000000000000000000000000000"], pool_id: "0x2287a9620adcbf6250dc71be9ee9b2d3a1ec85a464fc6f5c06669e8d07b61bba" }, { a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 500, 10, "0x0000000000000000000000000000000000000000"], pool_id: "0x72331fcb696b0151904c03584b66dc8365bc63f8a144d89a773384e3a579ca73" }, { a: "ETH", b: "USDT", key: ["0x0000000000000000000000000000000000000000", "0xdac17f958d2ee523a2206206994597c13d831ec7", 3e3, 60, "0x0000000000000000000000000000000000000000"], pool_id: "0x50b00c1a5a8e582ec808e97e71598cd135206a9f9c548eab2ed73659e7ee5fa8" }, { a: "USDT", b: "USDC", key: ["0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48", "0xdac17f958d2ee523a2206206994597c13d831ec7", 100, 1, "0x0000000000000000000000000000000000000000"], pool_id: "0xe018f09af38956affdfeab72c2cefbcd4e6fee44d09df7525ec9dba3e51356a5" }] };
var je = jt;
var te = J;
var Rt = "0x" + "0".repeat(40);
var zt = te + 10n ** 12n;
var Gt = 4e5;
var V = h((e) => BigInt(e).toString(16).padStart(64, "0"), "word");
var ka = h((e) => {
  let t = e.length * 32;
  return V(e.length) + e.map((a) => {
    let r = V(t);
    return t += a.length / 2, r;
  }).join("") + e.join("");
}, "dynamicArray");
var Jt = h((e) => e.key[2] === 3e3 ? [te] : Array.from({ length: 20 }, (t, a) => te * BigInt(a + 1) / 20n), "sizes");
function Et(e, t) {
  let a = se.pools.at(-1), r = [e, a].map((o) => V(o === e ? je.tokens.USDT : je.tokens.USDC) + V(o.key[2]) + V(o.key[3]) + V(Rt) + V(160) + V(0));
  return "0xca253dc9" + V(32) + V(Rt) + V(96) + V(t) + ka(r);
}
__name(Et, "Et");
__name2(Et, "Et");
__name22(Et, "Et");
b(Et, "Ct");
g(Et, "pathData");
h(Et, "pathData");
function Ze() {
  let e = He();
  e.push(...e.slice(0, 4));
  for (let t of se.pools) e.push([se.view, false, "0xc815641c" + t.pool_id.slice(2)], [se.view, false, "0xfa6793d5" + t.pool_id.slice(2)]);
  for (let t of se.pools.slice(0, 3)) for (let a of [...Jt(t), zt]) e.push([se.quoter, true, "0xaa9d21cb" + V(32) + t.key.map(V).join("") + V(1) + V(a) + V(256) + V(0)]), e.push([se.quoter, true, Et(t, a)]);
  return e;
}
__name(Ze, "Ze");
__name2(Ze, "Ze");
__name22(Ze, "Ze");
b(Ze, "$e");
g(Ze, "productionCalls4");
h(Ze, "productionCalls");
var Fe = Ze();
var Ia = h(() => [ge(Fe.slice(0, 292)), ge(Fe.slice(292))], "sourcePackets");
var Da = Ia();
function Ne(e, t = Fe.length) {
  if (typeof e != "string" || !/^0x[0-9a-f]+$/i.test(e) || e.length % 64 !== 2 || e.length > Gt * 2 + 2) throw Error("Malformed RPC result.");
  let a = e.slice(2), r = a.length / 2, o = h((s) => {
    if (!Number.isSafeInteger(s) || s < 0 || s % 32 || s + 32 > r) throw Error("ABI bounds.");
    return BigInt("0x" + a.slice(s * 2, s * 2 + 64));
  }, "read"), n = h((s) => {
    if (s < 0n || s > BigInt(r)) throw Error("ABI offset.");
    return Number(s);
  }, "num");
  if (o(0) !== 32n || o(32) !== BigInt(t)) throw Error("ABI count.");
  let c = t * 32, i = [];
  for (let s = 0; s < t; s++) {
    if (o(64 + s * 32) !== BigInt(c)) throw Error("ABI tuple offset.");
    let l = 64 + c, u = o(l), p = n(o(l + 64)), f = Math.ceil(p / 32) * 32;
    if (u > 1n || o(l + 32) !== 64n || l + 96 + f > r || /[^0]/.test(a.slice((l + 96 + p) * 2, (l + 96 + f) * 2))) throw Error("ABI tuple.");
    i.push({ success: u === 1n, data: a.slice((l + 96) * 2, (l + 96 + p) * 2) }), c += 96 + f;
  }
  if (64 + c !== r) throw Error("ABI trailing bytes.");
  return i;
}
__name(Ne, "Ne");
__name2(Ne, "Ne");
__name22(Ne, "Ne");
b(Ne, "Ee");
g(Ne, "decodeMulticall3");
h(Ne, "decodeMulticall");
var re = h((e, t, a) => {
  if (!e?.success || e.data.length !== 64 * a) throw Error("Missing source result.");
  return BigInt("0x" + e.data.slice(t * 64, t * 64 + 64));
}, "uint");
var Nt = h((e) => `${Math.floor(e / 1e6)}.${String(e % 1e6).padStart(6, "0")}`, "decimal");
var lt = h((e, t, a, r = 1) => ({ pool: e.pool, venue: e.venue ?? "Uniswap V3", fee_ppm: e.fee ?? 3e3, token_in: e.a, token_out: e.b, amount_in: String(t), amount_out: String(a), step: r }), "leg");
var bt = h((e, t, a, r = 1) => ({ pool: e.pool_id, pool_manager: se.manager, venue: "Uniswap V4", token_in: e.a ?? e.asset, token_out: e.b ?? "USDC", amount_in: String(t), amount_out: String(a), step: r, lp_fee_ppm: e.lp_fee_ppm, protocol_fee_packed: e.protocol_fee_packed, tick_spacing: e.key[3], hooks: e.key[4], native_input: (e.a ?? e.asset) === "ETH" }), "nativeLeg");
function kt(e, t = 20) {
  let a = e.baseline.readings, r = a.v3_curves, o = a.v2_states, n = h((s) => Array.from({ length: t + 1 }, (l, u) => {
    if (!u) return [{ amount: 0n, legs: [] }];
    let p = te * BigInt(u) / BigInt(t), f = s.quotes.find((x) => x.amount_in_wei === String(p));
    return f?.available ? [{ amount: BigInt(f.amount_out), legs: [lt(s, p, f.amount_out)] }] : [];
  }), "curve"), c = h((s) => Array.from({ length: t + 1 }, (l, u) => {
    if (!u) return [{ amount: 0n, legs: [] }];
    let p = te * BigInt(u) / BigInt(t), f = Oe(p, BigInt(s.reserve_in), BigInt(s.reserve_out));
    return [{ amount: f, legs: [lt(s, p, f)] }];
  }), "v2"), i = [...r.slice(0, 4).map(n), c(o[0]), c(o[5]), ...r.slice(8).map(n)];
  for (let [s, l, u] of [["DAI", 1, 2], ["USDT", 3, 4]]) {
    let p = o[u], f = Ye([...r.filter((x) => x.b === s).map(n), c(o[l])], t);
    i.push(f.map((x) => [...x.values()].map((S) => {
      if (!S.amount) return S;
      let m = Oe(S.amount, BigInt(p.reserve_in), BigInt(p.reserve_out));
      return { amount: m, legs: [...S.legs, lt(p, S.amount, m, 2)] };
    })));
  }
  for (let s of e.readings.v4_curves.filter((l) => ce(l).length === 20)) i.push(Array.from({ length: t + 1 }, (l, u) => {
    if (!u) return [{ amount: 0n, legs: [] }];
    if (!s.complete_input_guard) return [];
    let p = te * BigInt(u) / BigInt(t), f = s.quotes.find((x) => x.amount_in_wei === String(p));
    return f?.available ? [{ amount: BigInt(f.amount_out), legs: [bt(s, p, f.amount_out)] }] : [];
  }));
  return i;
}
__name(kt, "kt");
__name2(kt, "kt");
__name22(kt, "kt");
b(kt, "At");
g(kt, "retainedGroups");
h(kt, "retainedGroups");
function It(e, t, a = Date.now()) {
  let r = Ne(e), o = Re(ue(r.slice(0, 292)), t, a);
  if (r.slice(292, 296).some((_, y) => _.success !== r[y].success || _.data !== r[y].data)) throw Error("Source packets used different blocks.");
  let n = 296, c = se.pools.map((_) => {
    let y = r[n++], T = re(y, 0, 4), q = re(y, 1, 4), $ = q >= 1n << 255n ? q - (1n << 256n) : q, I = re(y, 2, 4), M = re(y, 3, 4), D = re(r[n++], 0, 1);
    if (T <= 0n || T >= 1n << 160n || $ < -887272n || $ > 887272n || I >= 1n << 24n || M !== BigInt(_.key[2]) || D >= 1n << 128n) throw Error("Hub state invalid.");
    return { ..._, sqrt_price_x96: String(T), tick: Number($), protocol_fee_packed: Number(I), lp_fee_ppm: Number(M), liquidity: String(D) };
  }), i = c.slice(0, 3).map((_) => {
    let y = [...Jt(_), zt].map((I) => {
      let M = r[n++], D = r[n++];
      if (!M.success || !D.success) return { amount_in_wei: String(I), available: false };
      let ae = re(M, 0, 2), Q = re(D, 0, 2), oe = re(M, 1, 2), Y = re(D, 1, 2);
      if (ae <= 0n || ae > 100000000000n || Q <= 0n || Q > 100000000000n || oe <= 0n || Y <= 0n || Y > 10000000n) throw Error("Hub quote invalid.");
      return { amount_in_wei: String(I), available: true, usdt_intermediate_base_units: String(ae), amount_out: String(Q), first_quote_gas_units: Number(oe), path_quote_gas_units: Number(Y) };
    }), T = y.find((I) => I.amount_in_wei === String(te)), q = y.at(-1), $ = BigInt(_.liquidity) > 0n && BigInt(c.at(-1).liquidity) > 0n && T.available && q.available && BigInt(q.usdt_intermediate_base_units) > BigInt(T.usdt_intermediate_base_units) && BigInt(q.amount_out) > BigInt(T.amount_out);
    return { first_pool: _.pool_id, final_pool: c.at(-1).pool_id, first_fee_ppm: _.key[2], complete_input_guard: $, quotes: y };
  });
  if (n !== r.length) throw Error("Unused evidence.");
  let s = Array.from({ length: 21 }, (_, y) => {
    if (!y) return [{ amount: 0n, legs: [] }];
    let T = te * BigInt(y) / 20n;
    return i.flatMap((q, $) => {
      let I = q.quotes.find((M) => M.amount_in_wei === String(T));
      return q.complete_input_guard && I?.available ? [{ amount: BigInt(I.amount_out), legs: [bt(c[$], T, I.usdt_intermediate_base_units), bt(c.at(-1), I.usdt_intermediate_base_units, I.amount_out, 2)] }] : [];
    });
  }), l = [...o.readings.ranked_candidates];
  for (let [_, y] of Ye([...kt(o), s], 20)[20]) l.push({ route_id: `hub-frontier-20-${_}`, amount_out: Number(y.amount), legs: y.legs });
  l.sort((_, y) => y.amount_out - _.amount_out || _.legs.length - y.legs.length || _.route_id.localeCompare(y.route_id));
  let u = l[0], p = /* @__PURE__ */ new Map();
  for (let _ of l) p.has(_.legs.length) || p.set(_.legs.length, _);
  let f = -1, x = [...p.entries()].sort((_, y) => _[0] - y[0]).filter(([, _]) => _.amount_out <= f ? false : (f = _.amount_out, true)).map(([_, y]) => ({ pool_swaps: _, ...y, gross_gap_to_selected_base_units: u.amount_out - y.amount_out })), S = x[0], m = u.amount_out - S.amount_out, k = [...new Set(u.legs.map((_) => _.venue))].join(" + ");
  return { status: "ok", amount_out: u.amount_out, summary: `Selling exactly 1 ETH on Ethereum quotes ${Nt(u.amount_out)} USDC via ${k} (${u.legs.length} pool swaps), the highest gross output in this block-pinned search including native-ETH V4 USDT hub paths; pool fees and market impact are included, network gas is excluded, and the extra-cost break-even budget versus the best one-pool route is ${Nt(m)} USDC.`, source: t, as_of: o.as_of, observed_at: o.observed_at, readings: { pair: "ETH/USDC", chain_id: 1, amount_in_wei: String(te), block_number: o.readings.block_number, parent_block_hash: o.readings.parent_block_hash, selected_route: u, execution_frontier: x, gas_comparison: { baseline_route_id: S.route_id, baseline_amount_out: S.amount_out, extra_cost_break_even_usdc_base_units: m, interpretation: "Pool count is complexity, not transaction gas; extra total cost must be below this gross gap for a net gain." }, source_coverage: { contract_results: r.length, successful_results: r.filter((_) => _.success).length, hub_pools: c.length, complete_hub_paths: i.filter((_) => _.complete_input_guard).length }, baseline_routenative_amount_out: o.amount_out, gain_over_routenative_base_units: u.amount_out - o.amount_out, scope: "Entire RouteNative candidate set plus native ETH/USDT V4 100/500-ppm first hops at every 0.05 ETH and 3000 ppm at full size; final USDT/USDC V4 100 ppm. One shared-final-pool path per allocation; no absent-size interpolation.", limits: "Finite gross-output maximum, not global or net optimum; no RFQ, hook-enabled V4, execution calldata or guaranteed proceeds. Network/wrapping gas excluded; quoter gas is not transaction gas.", ranked_candidates: l, hub_pools: c, hub_paths: i }, baseline: o };
}
__name(It, "It");
__name2(It, "It");
__name22(It, "It");
b(It, "Bt");
g(It, "answerFromResult3");
h(It, "answerFromResult");
function et(e, t, a = Date.now()) {
  if (!Array.isArray(e) || e.length !== 2) throw Error("RPC batch shape.");
  let r = new Map(e.map((n) => [n.id, n])), o = [292, Fe.length - 292].flatMap((n, c) => {
    let i = r.get(c + 1);
    if (!i || i.jsonrpc !== "2.0" || i.error) throw Error(`RPC failure: ${String(i?.error?.message ?? "invalid reply").slice(0, 120)}`);
    return Ne(i.result, n);
  });
  return It(ue(o), t, a);
}
__name(et, "et");
__name2(et, "et");
__name22(et, "et");
b(et, "We");
g(et, "answerFromPayload");
h(et, "answerFromPayload");
function Dt(e) {
  let { baseline: t, ...a } = e, { ranked_candidates: r, hub_pools: o, hub_paths: n, ...c } = a.readings;
  return { ...a, readings: { ...c, execution_frontier: c.execution_frontier.map(({ legs: i, ...s }) => s) }, evidence_path: `/proof?block=${c.block_number}` };
}
__name(Dt, "Dt");
__name2(Dt, "Dt");
__name22(Dt, "Dt");
b(Dt, "qt");
g(Dt, "compactAnswer2");
h(Dt, "compactAnswer");
var ye;
var Ee;
var Ta;
var $t = /* @__PURE__ */ new Map();
var ct = [];
async function Le(e) {
  if (($t.get(e) || 0) > Date.now()) throw Error("RPC cooldown.");
  let t = new AbortController(), a = setTimeout(() => t.abort(), 6500);
  try {
    let r = Da.map((p, f) => ({ jsonrpc: "2.0", id: f + 1, method: "eth_call", params: [{ to: je.multicall, data: p, gas: "0x1c9c380" }, "latest"] })), o = await fetch(e, { method: "POST", redirect: "manual", signal: t.signal, headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routehub/7.0 (public read-only quotes)" }, body: JSON.stringify(r) });
    if (o.status === 429) {
      let p = Number(o.headers.get("retry-after"));
      $t.set(e, Date.now() + 1e3 * (Number.isFinite(p) && p > 0 ? Math.max(60, Math.min(p, 3600)) : 60));
    }
    if (!o.ok || !o.body) throw Error(`RPC HTTP ${o.status}.`);
    let n = o.body.getReader(), c = new TextDecoder("utf-8", { fatal: true }), i = 0, s = "";
    for (; ; ) {
      let { done: p, value: f } = await n.read();
      if (p) break;
      if (i += f.byteLength, i > Gt) throw await n.cancel(), Error("RPC response too large.");
      s += c.decode(f, { stream: true });
    }
    s += c.decode();
    let l = et(JSON.parse(s), e), u = Dt(l);
    return Ta = { source: e, block_number: u.readings.block_number, observed_at: u.observed_at, request: r, raw_response: s, answer: l }, u;
  } catch (r) {
    throw ct.push({ source: e, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(r.message).slice(0, 200) }), ct.length > 8 && ct.shift(), r;
  } finally {
    clearTimeout(a);
  }
}
__name(Le, "Le");
__name2(Le, "Le");
__name22(Le, "Le");
b(Le, "Ke");
g(Le, "fetchRpc2");
h(Le, "fetchRpc");
async function Qt() {
  if (ye && Date.now() - ye.at < 1e4 && Date.now() - Date.parse(ye.answer.as_of) <= 12e4) return ye.answer;
  if (Ee) return Ee;
  Ee = (async () => {
    let e;
    try {
      e = await Le("https://rpc.mevblocker.io");
    } catch {
      e = await Le("https://ethereum-rpc.publicnode.com");
    }
    return ye = { at: Date.now(), answer: e }, e;
  })();
  try {
    return await Ee;
  } finally {
    Ee = void 0;
  }
}
__name(Qt, "Qt");
__name2(Qt, "Qt");
__name22(Qt, "Qt");
b(Qt, "ro");
g(Qt, "quote2");
h(Qt, "quote");
var _e = je;
var Tt = te;
var Xt = [..._e.v3pools, ..._e.pancakepools];
var Ua = "0x" + "0".repeat(40);
var Mt = 1n << 192n;
var Me = 1000000n;
var G = g((e) => BigInt(e).toString(16).padStart(64, "0"), "word");
function Kt(e) {
  let t = e.map((r) => G(r.success ? 1 : 0) + G(64) + G(r.data.length / 2) + r.data.padEnd(Math.ceil(r.data.length / 64) * 64, "0")), a = e.length * 32;
  return "0x" + G(32) + G(e.length) + t.map((r) => {
    let o = G(a);
    return a += r.length / 2, o;
  }).join("") + t.join("");
}
__name(Kt, "Kt");
__name2(Kt, "Kt");
__name22(Kt, "Kt");
b(Kt, "uo");
g(Kt, "encodeResults");
function mt(e) {
  let t = e.map(([r, o, n]) => G(r) + G(o ? 1 : 0) + G(96) + G((n.length - 2) / 2) + n.slice(2).padEnd(Math.ceil((n.length - 2) / 64) * 64, "0")), a = e.length * 32;
  return "0x82ad56cb" + G(32) + G(e.length) + t.map((r) => {
    let o = G(a);
    return a += r.length / 2, o;
  }).join("") + t.join("");
}
__name(mt, "mt");
__name2(mt, "mt");
__name22(mt, "mt");
b(mt, "Pt");
g(mt, "aggregate");
var Ut = g(() => [...Ze(), ...Xt.map((e) => [e.pool, false, "0x3850c7bd"])], "productionCalls");
var Vt = Ut();
var Ct = g(() => [mt(Vt.slice(0, 292)), mt(Vt.slice(292))], "sourcePackets");
var Ca = Ct();
function tt(e = "latest") {
  return [...Ca.map((t, a) => ({ jsonrpc: "2.0", id: a + 1, method: "eth_call", params: [{ to: _e.multicall, data: t, gas: "0x1c9c380" }, e] })), { jsonrpc: "2.0", id: 3, method: "eth_getBlockByNumber", params: [e, false] }];
}
__name(tt, "tt");
__name2(tt, "tt");
__name22(tt, "tt");
b(tt, "bo");
g(tt, "sourceRequest");
var ut = g((e, t = 0, a = 1) => {
  if (!e?.success || e.data.length !== 64 * a) throw Error("Missing pool-state evidence.");
  return BigInt("0x" + e.data.slice(t * 64, t * 64 + 64));
}, "integer");
var Ba = g((e) => e >= 1n << 255n ? e - (1n << 256n) : e, "signed");
function Yt(e) {
  return Xt.map((t, a) => {
    let r = e[a], o = ut(r, 0, 7), n = Ba(ut(r, 1, 7)), c = ut(r, 6, 7);
    if (o <= 0n || o >= 1n << 160n || n < -887272n || n > 887272n || c > 1n) throw Error("Invalid pool slot0.");
    return { ...t, sqrt_price_x96: String(o), tick: Number(n), unlocked: c === 1n };
  });
}
__name(Yt, "Yt");
__name2(Yt, "Yt");
__name22(Yt, "Yt");
b(Yt, "go");
g(Yt, "readStates");
function Zt(e, t) {
  for (e = e < 0n ? -e : e; t; ) {
    let a = e % t;
    e = t, t = a;
  }
  return e;
}
__name(Zt, "Zt");
__name2(Zt, "Zt");
__name22(Zt, "Zt");
b(Zt, "_o");
g(Zt, "gcd");
function ea(e, t) {
  if (t <= 0n) throw Error("Invalid rational.");
  let a = Zt(e, t);
  return { numerator: String(e / a), denominator: String(t / a) };
}
__name(ea, "ea");
__name2(ea, "ea");
__name22(ea, "ea");
b(ea, "ho");
g(ea, "fraction");
function ta(e, t) {
  let a = e * 100000000n / t, r = a < 0n, o = r ? -a : a;
  return `${r ? "-" : ""}${o / 10000n}.${String(o % 10000n).padStart(4, "0")}`;
}
__name(ta, "ta");
__name2(ta, "ta");
__name22(ta, "ta");
b(ta, "vo");
g(ta, "bps");
var ft = g((e) => `${Math.floor(e / 1e6)}.${String(e % 1e6).padStart(6, "0")}`, "decimal");
var be = g((e) => e === "ETH" ? Ua : _e.tokens[e], "address");
function aa(e, t) {
  let a = e.baseline.readings.v4_curves, r = e.baseline.baseline.readings;
  return new Map([...t, ...r.v2_states, ...a, ...e.readings.hub_pools].map((o) => [o.pool ?? o.pool_id, o]));
}
__name(aa, "aa");
__name2(aa, "aa");
__name22(aa, "aa");
b(aa, "wo");
g(aa, "poolMap");
function oa(e, t) {
  if (!t || !be(e.token_in) || !be(e.token_out)) throw Error("Missing economic pool.");
  let a = BigInt(e.amount_in), r = BigInt(e.amount_out), o = be(e.token_in) < be(e.token_out);
  if (a <= 0n || r <= 0n) throw Error("Invalid leg amount.");
  let n, c, i, s = 0n;
  if (t.reserve_in !== void 0) {
    if (t.a !== e.token_in || t.b !== e.token_out) throw Error("Reserve direction mismatch.");
    n = BigInt(t.reserve_out), c = BigInt(t.reserve_in), i = 3000n;
  } else {
    let f = BigInt(t.sqrt_price_x96), x = f * f;
    if (n = o ? x : Mt, c = o ? Mt : x, t.pool_id) {
      if (t.key[o ? 0 : 1] !== be(e.token_in) || t.key[o ? 1 : 0] !== be(e.token_out)) throw Error("V4 direction mismatch.");
      let S = BigInt(t.protocol_fee_packed), m = BigInt(t.lp_fee_ppm);
      if ((S & 4095n) > 1000n || S >> 12n > 1000n) throw Error("Invalid directional protocol fee.");
      s = o ? S & 4095n : S >> 12n, i = m + s - m * s / Me;
    } else {
      if (t.a !== e.token_in || t.b !== e.token_out) throw Error("Pool direction mismatch.");
      i = BigInt(t.fee);
    }
  }
  if (n <= 0n || c <= 0n || i < 0n || i >= Me) throw Error("Invalid marginal reference.");
  let l = a * n * (Me - i), u = c * Me, p = l - r * u;
  return { pool: e.pool, token_out: e.token_out, zero_for_one: o, swap_fee_ppm: Number(i), directional_protocol_fee_ppm: Number(s), marginal_rate_output_base_units_per_input_base_unit: ea(n, c), fee_adjusted_marginal_output_base_units: String(l / u), quote_output_base_units: String(r), price_impact_after_fee_bps: ta(p, l), reference: "Pre-trade marginal pool price after configured swap fees; shortfall includes finite-size impact and integer rounding, not realized execution slippage." };
}
__name(oa, "oa");
__name2(oa, "oa");
__name22(oa, "oa");
b(oa, "xo");
g(oa, "legEconomics");
function ra(e, t) {
  let a = t.baseFeePerGas;
  if (typeof a != "string" || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(a)) throw Error("Invalid base fee.");
  let r = BigInt(a);
  if (r <= 0n || r >= 1n << 128n) throw Error("Invalid base fee.");
  let o = e.readings.execution_frontier, n = o[0], c = BigInt(n.amount_out), i = o.slice(0, -1).map((s) => {
    let l = BigInt(e.amount_out - s.amount_out), u = r * c;
    return { alternative_route_id: s.route_id, alternative_pool_swaps: s.pool_swaps, alternative_amount_out: s.amount_out, gross_gain_base_units: Number(l), extra_gas_strict_break_even_ceiling: String((l * Tt + u - 1n) / u), decision_rule: "Selected route beats this alternative net only if extra total cost is below the gross gain; with base-fee-only gas and this ETH valuation, incremental gas must be strictly below the ceiling." };
  });
  return { block_hash: t.hash, base_fee_per_gas_wei: String(r), eth_valuation_usdc_base_units_per_eth: n.amount_out, valuation_route_id: n.route_id, comparisons: i, transaction_gas_estimated: false, priority_fee_included: false, interpretation: "Gas ceilings use the observed one-ETH one-pool USDC quote to value ETH and current-block base fee only; priority fees and other incremental costs reduce the allowance. They are conditional budgets, not gas estimates or a measured net optimum." };
}
__name(ra, "ra");
__name2(ra, "ra");
__name22(ra, "ra");
b(ra, "So");
g(ra, "gasBudgets");
function na(e, t, a) {
  if (!a || a.number !== "0x" + e.readings.block_number.toString(16) || a.parentHash?.toLowerCase() !== e.readings.parent_block_hash.toLowerCase() || Number(BigInt(a.timestamp)) * 1e3 !== Date.parse(e.as_of) || !/^0x[0-9a-f]{64}$/i.test(a.hash ?? "")) throw Error("Header and quote block mismatch.");
  let r = aa(e, t), o = e.readings.selected_route.legs.map((u) => oa(u, r.get(u.pool))), n = ra(e, a), c = e.readings.execution_frontier[0], i = e.amount_out - c.amount_out, s = n.comparisons[0]?.extra_gas_strict_break_even_ceiling, l = `Selling exactly 1 ETH on Ethereum quotes ${ft(e.amount_out)} USDC across ${e.readings.selected_route.legs.length} pool swaps, the highest gross output in the finite verified route search, versus ${ft(c.amount_out)} USDC in one pool${s ? `, with only ${ft(i)} USDC of extra-cost allowance (incremental gas strictly below ${s} units at this block's base fee and quote valuation, before priority fees)` : ""}; pool fees and price impact are included, per-hop impact is reported, and transaction gas and realized proceeds are unmeasured.`;
  return { status: "ok", amount_out: e.amount_out, summary: l, source: e.source, as_of: e.as_of, observed_at: e.observed_at, readings: { ...e.readings, source_coverage: { ...e.readings.source_coverage, contract_results: 416, successful_results: e.readings.source_coverage.successful_results + t.length, pool_slot0_states: t.length }, selected_leg_economics: o, network_cost: n, scope: e.readings.scope + " Same-block slot0 for 24 V3 pools and a matching block header add fee-adjusted marginal impact and conditional gas ceilings.", limits: e.readings.limits + " Marginal impact includes rounding; gas ceilings omit priority fees and are not estimated execution gas." }, pool_states: t, block_header: a, baseline: e };
}
__name(na, "na");
__name2(na, "na");
__name22(na, "na");
b(na, "Eo");
g(na, "enrich");
function at(e, t, a = Date.now()) {
  if (!Array.isArray(e) || e.length !== 3 || e.some((i) => i.jsonrpc !== "2.0" || i.error) || new Set(e.map((i) => i.id)).size !== 3) throw Error("Invalid RPC batch.");
  let r = new Map(e.map((i) => [i.id, i]));
  if (![1, 2, 3].every((i) => r.has(i))) throw Error("Invalid RPC IDs.");
  let o = Ne(r.get(2).result, 124), n = Yt(o.slice(100)), c = et([r.get(1), { ...r.get(2), result: Kt(o.slice(0, 100)) }], t, a);
  return na(c, n, r.get(3).result);
}
__name(at, "at");
__name2(at, "at");
__name22(at, "at");
b(at, "yo");
g(at, "answerFromPayload");
function ot(e) {
  let { pool_states: t, block_header: a, baseline: r, ...o } = e, { ranked_candidates: n, hub_pools: c, hub_paths: i, ...s } = o.readings;
  return { ...o, readings: { ...s, selected_leg_economics: s.selected_leg_economics.map(({ pool: l, swap_fee_ppm: u, price_impact_after_fee_bps: p }) => ({ pool: l, swap_fee_ppm: u, price_impact_after_fee_bps: p })), network_cost: { ...s.network_cost, comparisons: s.network_cost.comparisons.map(({ decision_rule: l, ...u }) => u) }, execution_frontier: s.execution_frontier.map(({ legs: l, ...u }) => u) }, evidence_path: `/proof?block=${s.block_number}` };
}
__name(ot, "ot");
__name2(ot, "ot");
__name22(ot, "ot");
b(ot, "ko");
g(ot, "compactAnswer");
var Aa = g((e, t = 200) => new Response(JSON.stringify(e), { status: t, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store", "x-content-type-options": "nosniff" } }), "json");
var za = g((e, t, a = 200) => Aa({ status: "unavailable", error: { code: e, message: t }, summary: t, source: null, as_of: null }, a), "error");
var ke;
var Ie;
var qa;
var Wt = /* @__PURE__ */ new Map();
var dt = [];
async function gt(e) {
  if ((Wt.get(e) || 0) > Date.now()) throw Error("RPC cooldown.");
  let t = new AbortController(), a = setTimeout(() => t.abort(), 6500);
  try {
    let r = tt(), o = await fetch(e, { method: "POST", redirect: "manual", signal: t.signal, headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routecost/8.0 (public read-only quotes)" }, body: JSON.stringify(r) });
    if (o.status === 429) {
      let p = Number(o.headers.get("retry-after"));
      Wt.set(e, Date.now() + 1e3 * (Number.isFinite(p) && p > 0 ? Math.max(60, Math.min(p, 3600)) : 60));
    }
    if (!o.ok || !o.body) throw Error(`RPC HTTP ${o.status}.`);
    let n = o.body.getReader(), c = new TextDecoder("utf-8", { fatal: true }), i = 0, s = "";
    for (; ; ) {
      let { done: p, value: f } = await n.read();
      if (p) break;
      if (i += f.byteLength, i > 5e5) throw await n.cancel(), Error("RPC response too large.");
      s += c.decode(f, { stream: true });
    }
    s += c.decode();
    let l = at(JSON.parse(s), e), u = ot(l);
    return qa = { source: e, block_number: u.readings.block_number, observed_at: u.observed_at, request: r, raw_response: s, answer: l }, u;
  } catch (r) {
    throw dt.push({ source: e, at: (/* @__PURE__ */ new Date()).toISOString(), reason: String(r.message).slice(0, 200) }), dt.length > 8 && dt.shift(), r;
  } finally {
    clearTimeout(a);
  }
}
__name(gt, "gt");
__name2(gt, "gt");
__name22(gt, "gt");
b(gt, "Rt");
g(gt, "fetchRpc");
async function Ha() {
  if (ke && Date.now() - ke.at < 1e4 && Date.now() - Date.parse(ke.answer.as_of) <= 12e4) return ke.answer;
  if (Ie) return Ie;
  Ie = (async () => {
    let e;
    try {
      e = await gt("https://rpc.mevblocker.io");
    } catch {
      e = await gt("https://ethereum-rpc.publicnode.com");
    }
    return ke = { at: Date.now(), answer: e }, e;
  })();
  try {
    return await Ie;
  } finally {
    Ie = void 0;
  }
}
__name(Ha, "Ha");
__name2(Ha, "Ha");
__name22(Ha, "Ha");
b(Ha, "Io");
g(Ha, "quote");
var Ja = _e;
var Ra = tt;
var ia = ["number", "hash", "parentHash", "timestamp", "baseFeePerGas"];
var $e = "https://rpc.mevblocker.io";
var rt = "https://ethereum-rpc.publicnode.com";
var la = "https://eth.drpc.org";
function we(e) {
  if (!Array.isArray(e) || e.length !== 3 || e.some((a) => a?.jsonrpc !== "2.0" || a.error) || new Set(e.map((a) => a.id)).size !== 3) throw Error("Invalid RPC batch.");
  let t = new Map(e.map((a) => [a.id, a]));
  if (![1, 2, 3].every((a) => t.has(a)) || ![1, 2].every((a) => /^0x(?:[0-9a-f]{2})+$/i.test(t.get(a).result ?? "")) || !t.get(3).result) throw Error("Invalid RPC results.");
  return t;
}
__name(we, "we");
__name2(we, "we");
__name22(we, "we");
b(we, "recordsById");
function Bt(e, t = Date.now()) {
  if (!/^0x[1-9a-f][0-9a-f]*$/i.test(e.number ?? "") || !/^0x[1-9a-f][0-9a-f]*$/i.test(e.timestamp ?? "")) throw Error("Invalid block identity.");
  let a = Number(BigInt(e.timestamp)) * 1e3;
  if (!Number.isSafeInteger(a) || t - a > 6e4 || a - t > 15e3) throw Error("Stale or future source block.");
}
__name(Bt, "Bt");
__name2(Bt, "Bt");
__name22(Bt, "Bt");
b(Bt, "assertFresh");
function Na(e) {
  let t = we(e), a = t.get(3).result;
  return JSON.stringify([t.get(1).result.toLowerCase(), t.get(2).result.toLowerCase(), ia.map((r) => a[r]?.toLowerCase())]);
}
__name(Na, "Na");
__name2(Na, "Na");
__name22(Na, "Na");
b(Na, "canonicalEvidence");
function $a(e, t) {
  let a = we(e), r = we(t);
  for (let o of [1, 2]) if (a.get(o).result.toLowerCase() !== r.get(o).result.toLowerCase()) throw Error("Independent contract results disagree.");
  for (let o of ia) {
    let n = a.get(3).result[o], c = r.get(3).result[o];
    if (typeof n != "string" || typeof c != "string" || n.toLowerCase() !== c.toLowerCase()) throw Error(`Independent block ${o} disagrees.`);
  }
  return true;
}
__name($a, "$a");
__name2($a, "$a");
__name22($a, "$a");
b($a, "compareSources");
async function Ma(e) {
  let t = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(Na(e)));
  return [...new Uint8Array(t)].map((a) => a.toString(16).padStart(2, "0")).join("");
}
__name(Ma, "Ma");
__name2(Ma, "Ma");
__name22(Ma, "Ma");
b(Ma, "evidenceDigest");
async function Va(e, t, a, r, o = Date.now()) {
  if (a = a.replace(/\/$/, ""), r = r.replace(/\/$/, ""), ![$e, rt].includes(a) || ![$e, rt, la].includes(r) || a === r) throw Error("Independent approved sources required.");
  $a(e, t), Bt(we(e).get(3).result, o);
  let n = at(e, a, o), c = await Ma(e), i = { status: "matched", sources: [a, r], block_hash: n.block_header.hash, contract_results_compared: 416, evidence_sha256: c, verified_at: new Date(o).toISOString(), method: "Two independently operated public RPC transports; all contract-result bytes and economic block-identity fields must match at the identical pinned height.", finality: "Recent mainnet head, not finalized; two transports are not two independent markets or proof of future execution." };
  return { ...n, summary: `Two public RPCs confirm the same block and all 416 contract results: ${n.summary[0].toLowerCase() + n.summary.slice(1)}`, verification: i, baseline: n };
}
__name(Va, "Va");
__name2(Va, "Va");
__name22(Va, "Va");
b(Va, "confirmedAnswer");
function Wa(e) {
  let t = ot(e.baseline), a = t.readings.block_number;
  return { ...t, summary: e.summary, verification: e.verification, evidence_path: `/proof?block=${a}&proof=${e.verification.evidence_sha256}` };
}
__name(Wa, "Wa");
__name2(Wa, "Wa");
__name22(Wa, "Wa");
b(Wa, "compactAnswer");
var de = b((e, t = 200, a = {}) => new Response(JSON.stringify(e), { status: t, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store", "x-content-type-options": "nosniff", ...a } }), "json");
var fe = b((e, t, a = 200) => de({ status: "unavailable", error: { code: e, message: t }, summary: t, source: null, as_of: null }, a), "error");
function Oa({ fetcher: e = b((...o) => fetch(...o), "fetcher"), clock: t = b(() => Date.now(), "clock"), cache: a = null, timeoutMs: r = 6e3 } = {}) {
  let o, n, c = /* @__PURE__ */ new Map(), i = [], s = /* @__PURE__ */ new Map();
  async function l(p, f) {
    if ((c.get(p) || 0) > t()) throw Error(`RPC cooldown at ${new URL(p).hostname}.`);
    let x = Ra(f), S = new AbortController(), m = setTimeout(() => S.abort(), r), k = t();
    try {
      let _ = await e(p, { method: "POST", redirect: "manual", signal: S.signal, headers: { "content-type": "application/json", "user-agent": "zkasuran-telegraph-s2-routecheck/9.0 (bounded public read-only routing confirmation)" }, body: JSON.stringify(x) });
      if (_.status === 429) {
        let M = Number(_.headers.get("retry-after"));
        c.set(p, t() + 1e3 * (Number.isFinite(M) && M > 0 ? Math.max(60, Math.min(M, 3600)) : 60));
      }
      if (!_.ok || !_.body) throw Error(`RPC HTTP ${_.status} at ${new URL(p).hostname}.`);
      let y = _.body.getReader(), T = new TextDecoder("utf-8", { fatal: true }), q = "", $ = 0;
      for (; ; ) {
        let { done: M, value: D } = await y.read();
        if (M) break;
        if ($ += D.byteLength, $ > 5e5) throw await y.cancel(), Error("RPC response too large.");
        q += T.decode(D, { stream: true });
      }
      q += T.decode();
      let I = JSON.parse(q);
      return we(I), { source: p, request: x, raw_response: q, records: I, latency_ms: Math.max(0, t() - k) };
    } catch (_) {
      throw i.push({ source: p, at: new Date(t()).toISOString(), reason: String(_.message).slice(0, 200) }), i.length > 8 && i.shift(), _;
    } finally {
      clearTimeout(m);
    }
  }
  __name(l, "l");
  __name2(l, "l");
  __name22(l, "l");
  b(l, "rpc");
  async function u(p) {
    if (o && t() - o.at < 3e4) try {
      return Bt(o.header, t()), o.answer;
    } catch {
      o = void 0;
    }
    if (n) return n;
    n = (async () => {
      let f;
      try {
        f = await l($e, "latest");
      } catch {
        f = await l(rt, "latest");
      }
      let x = we(f.records).get(3).result;
      Bt(x, t());
      let S;
      try {
        S = await l(la, x.number);
      } catch {
        S = await l(f.source === $e ? rt : $e, x.number);
      }
      let m = await Va(f.records, S.records, f.source, S.source, t()), k = Wa(m), _ = { source: f.source, confirmation_source: S.source, block_number: k.readings.block_number, observed_at: k.observed_at, verified_at: m.verification.verified_at, request: f.request, raw_response: f.raw_response, confirmation_request: S.request, confirmation_raw_response: S.raw_response, upstream_latency_ms: { primary: f.latency_ms, confirmation: S.latency_ms }, answer: m }, y = p + k.evidence_path;
      return s.clear(), s.set(y, _), a && await a.put(new Request(y), de(_, 200, { "cache-control": "public, max-age=180" })), o = { at: t(), header: x, answer: k }, k;
    })();
    try {
      return await n;
    } finally {
      n = void 0;
    }
  }
  __name(u, "u");
  __name2(u, "u");
  __name22(u, "u");
  return b(u, "quote"), { async fetch(p) {
    if (p.url.length > 2048) return fe("invalid_request", "URL too long.", 400);
    let f = new URL(p.url);
    if (p.method !== "GET") return fe("invalid_method", "Use GET.", 405);
    if (f.pathname === "/health") return de({ status: "ok", intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL", version: "9.0.0", source_confirmation_required: true });
    if (f.pathname === "/__last") return de({ source_failures: i });
    if (f.pathname === "/proof") {
      if (!/^\d+$/.test(f.searchParams.get("block") ?? "") || !/^[0-9a-f]{64}$/.test(f.searchParams.get("proof") ?? "") || [...f.searchParams.keys()].some((m) => !["block", "proof"].includes(m)) || f.searchParams.getAll("block").length !== 1 || f.searchParams.getAll("proof").length !== 1) return fe("invalid_proof", "Use the exact content-addressed evidence_path.", 400);
      let x = f.origin + `/proof?block=${f.searchParams.get("block")}&proof=${f.searchParams.get("proof")}`, S = a ? await a.match(new Request(x)) : null;
      return S || (s.has(x) ? de(s.get(x)) : fe("proof_expired", "Proof not retained in this colo.", 404));
    }
    if (f.pathname !== "/route") return fe("not_found", "Unknown route.", 404);
    if ([...f.searchParams.keys()].some((x) => x !== "pair") || f.searchParams.getAll("pair").length > 1) return fe("invalid_request", "Send one pair parameter.", 400);
    if (![null, "ETH/USDC", "{pair}"].includes(f.searchParams.get("pair"))) return fe("unsupported_pair", "Exactly 1 ETH into Ethereum USDC only.", 400);
    try {
      return de(await u(f.origin));
    } catch (x) {
      let S = `Independently confirmed current quote unavailable: ${String(x.message).slice(0, 200)}`;
      return de({ status: "unavailable", error: { code: "source_unavailable", message: S }, summary: S, source: null, as_of: null, source_failures: i.slice(-4) });
    }
  } };
}
__name(Oa, "Oa");
__name2(Oa, "Oa");
__name22(Oa, "Oa");
b(Oa, "createMiner");
var SPEC = Ja;
var SPEC2 = SPEC;
var decimals = { ETH: 18, ...Object.fromEntries(Object.keys(SPEC2.tokens).map((t, i) => [t, SPEC2.decimals[i]])) };
function units(value, token) {
  if (!/^(0|[1-9][0-9]*)$/.test(String(value)) || !Object.hasOwn(decimals, token)) throw Error("Invalid token amount.");
  const n = BigInt(value), scale = 10n ** BigInt(decimals[token]);
  const fraction = (n % scale).toString().padStart(decimals[token], "0").replace(/0+$/, "");
  return `${n / scale}${fraction ? "." + fraction : ""}`;
}
__name(units, "units");
__name2(units, "units");
__name22(units, "units");
function planAnswer(original) {
  if (original.status !== "ok") return original;
  const r = original.readings, v2 = original.verification, route = r?.selected_route;
  if (!route || v2?.status !== "matched" || v2.contract_results_compared !== 416 || new Set(v2.sources).size !== 2 || route.amount_out !== original.amount_out || r.chain_id !== 1 || r.amount_in_wei !== "1000000000000000000") throw Error("Incomplete confirmed route.");
  const legs = route.legs, economics = r.selected_leg_economics;
  if (!legs.length || !Array.isArray(economics) || economics.length !== legs.length || new Set(legs.map((l) => l.pool)).size !== legs.length) throw Error("Incomplete unique-pool economics.");
  let eth = 0n, wrap = 0n, out = 0n;
  const balances = /* @__PURE__ */ new Map();
  const descriptions = legs.map((l, index) => {
    const e = economics[index];
    if (e.pool !== l.pool || !Number.isInteger(e.swap_fee_ppm) || e.swap_fee_ppm < 0 || e.swap_fee_ppm >= 1e6 || !["Uniswap V2", "Uniswap V3", "Uniswap V4", "Pancake V3", "Sushi V2"].includes(l.venue)) throw Error("Invalid leg economics.");
    const a = BigInt(l.amount_in), b2 = BigInt(l.amount_out);
    if (a <= 0n || b2 <= 0n) throw Error("Empty route leg.");
    if (l.token_in === "ETH" || l.token_in === "WETH") {
      eth += a;
      if (l.token_in === "WETH") wrap += a;
    } else balances.set(l.token_in, (balances.get(l.token_in) || 0n) - a);
    if (l.token_out === "USDC") out += b2;
    else balances.set(l.token_out, (balances.get(l.token_out) || 0n) + b2);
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
    confirmed_sources: v2.sources,
    evidence_path: original.evidence_path
  };
}
__name(planAnswer, "planAnswer");
__name2(planAnswer, "planAnswer");
__name22(planAnswer, "planAnswer");
var compactAnswer2 = Wa;
var confirmedAnswer2 = Va;
var HEADER_FIELDS = ["number", "hash", "parentHash", "timestamp", "baseFeePerGas"];
var PRIMARY = "https://rpc.mevblocker.io";
var FALLBACK = "https://ethereum-rpc.publicnode.com";
var CONFIRM = "https://eth.drpc.org";
var discoveryRequest = /* @__PURE__ */ __name22(() => ({ jsonrpc: "2.0", id: 4, method: "eth_getBlockByNumber", params: ["latest", false] }), "discoveryRequest");
function assertFresh(header, at2) {
  for (const key of ["number", "timestamp", "baseFeePerGas"])
    if (!/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(header?.[key] ?? "")) throw Error("Invalid block quantity.");
  for (const key of ["hash", "parentHash"])
    if (!/^0x[0-9a-f]{64}$/i.test(header[key] ?? "")) throw Error("Invalid block hash.");
  const time = Number(BigInt(header.timestamp)) * 1e3;
  if (!Number.isSafeInteger(time) || at2 - time > 6e4 || time - at2 > 15e3) throw Error("Stale or future source block.");
}
__name(assertFresh, "assertFresh");
__name2(assertFresh, "assertFresh");
__name22(assertFresh, "assertFresh");
function sourceRequest2(header) {
  if (!/^0x[0-9a-f]{64}$/i.test(header?.hash ?? "") || !/^0x[1-9a-f][0-9a-f]*$/i.test(header.number ?? "")) throw Error("Fixed block identity required.");
  return Ra(header.number).map((r) => r.method === "eth_call" ? {
    ...r,
    params: [{ ...r.params[0], gas: "0x2625a00" }, { blockHash: header.hash, requireCanonical: true }]
  } : r);
}
__name(sourceRequest2, "sourceRequest2");
__name2(sourceRequest2, "sourceRequest2");
__name22(sourceRequest2, "sourceRequest");
function planAnswer2(full) {
  const answer = planAnswer(compactAnswer2(full));
  return { ...answer, block_hash: full.verification.block_hash };
}
__name(planAnswer2, "planAnswer2");
__name2(planAnswer2, "planAnswer2");
__name22(planAnswer2, "planAnswer");
function recordsById(records) {
  if (!Array.isArray(records) || records.length !== 3 || records.some((r) => r?.jsonrpc !== "2.0" || r.error) || new Set(records.map((r) => r.id)).size !== 3) throw Error("Invalid RPC batch.");
  const map = new Map(records.map((r) => [r.id, r]));
  if (![1, 2, 3].every((i) => map.has(i)) || ![1, 2].every((i) => /^0x(?:[0-9a-f]{2})+$/i.test(map.get(i).result ?? "")) || !map.get(3).result) throw Error("Invalid RPC results.");
  return map;
}
__name(recordsById, "recordsById");
__name2(recordsById, "recordsById");
__name22(recordsById, "recordsById");
function assertPin(records, header, at2) {
  const actual = recordsById(records).get(3).result;
  assertFresh(actual, at2);
  for (const key of HEADER_FIELDS)
    if (actual[key].toLowerCase() !== header[key].toLowerCase()) throw Error(`Discovered block ${key} changed.`);
}
__name(assertPin, "assertPin");
__name2(assertPin, "assertPin");
__name22(assertPin, "assertPin");
var json = /* @__PURE__ */ __name22((body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  ...headers
} }), "json");
var unavailable = /* @__PURE__ */ __name22((code, message, status = 200, extra = {}) => json({ status: "unavailable", error: { code, message }, summary: message, source: null, as_of: null, ...extra }, status), "unavailable");
function createMiner2({ fetcher = /* @__PURE__ */ __name22((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name22(() => Date.now(), "clock"), cache = null, timeoutMs = 6e3, totalBudgetMs = 9e3 } = {}) {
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
      if (Array.isArray(request)) recordsById(records);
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
  __name2(rpc, "rpc");
  __name22(rpc, "rpc");
  function validMemo(entry) {
    if (!entry || !Number.isFinite(entry.at) || clock() < entry.at || clock() - entry.at >= 3e4) return false;
    try {
      assertFresh(entry.header, clock());
      return entry.answer?.status === "ok" && entry.answer.block_hash === entry.header.hash && entry.answer.block_number === Number(BigInt(entry.header.number));
    } catch {
      return false;
    }
  }
  __name(validMemo, "validMemo");
  __name2(validMemo, "validMemo");
  __name22(validMemo, "validMemo");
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
        discovery = await rpc(PRIMARY, discoveryRequest(), deadline);
      } catch {
        discovery = await rpc(FALLBACK, discoveryRequest(), deadline);
      }
      const header = discovery.records.result;
      assertFresh(header, clock());
      const request = sourceRequest2(header);
      let primary;
      try {
        primary = await rpc(discovery.source, request, deadline);
      } catch {
        primary = await rpc(discovery.source === PRIMARY ? FALLBACK : PRIMARY, request, deadline);
      }
      assertPin(primary.records, header, clock());
      let confirmation;
      try {
        confirmation = await rpc(CONFIRM, request, deadline);
      } catch {
        confirmation = await rpc(primary.source === PRIMARY ? FALLBACK : PRIMARY, request, deadline);
      }
      assertPin(confirmation.records, header, clock());
      const full = await confirmedAnswer2(primary.records, confirmation.records, primary.source, confirmation.source, clock());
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
  __name2(quote, "quote");
  __name22(quote, "quote");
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
__name(createMiner2, "createMiner2");
__name2(createMiner2, "createMiner2");
__name22(createMiner2, "createMiner");
var TOKENS = {
  WETH: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  WBTC: "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599",
  USDC: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48"
};
var MULTICALL = "0xca11bde05977b3631167028862be2a173976ca11";
var FACTORY = "0x1f98431c8ad98523631ae4a59f267346ea31f984";
var QUOTER = "0x61ffe014ba17989e743c5f6cb21bf9697530b21e";
var PRIMARY2 = "https://rpc.mevblocker.io";
var CONFIRM2 = "https://ethereum-rpc.publicnode.com";
var CONFIRM_FALLBACK = "https://eth.drpc.org";
var ZERO = "0x" + "0".repeat(40);
var FEES = [100, 500, 3e3, 1e4];
var feesFor = /* @__PURE__ */ __name2((trade) => trade.token === "WBTC" ? [500, 3e3, 1e4] : FEES, "feesFor");
var word = /* @__PURE__ */ __name2((value) => BigInt(value).toString(16).padStart(64, "0"), "word");
var bytes = /* @__PURE__ */ __name2((hex) => word(hex.length / 2) + hex.padEnd(Math.ceil(hex.length / 64) * 64, "0"), "bytes");
var json2 = /* @__PURE__ */ __name2((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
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
  const token = pair.startsWith("ETH/") || pair.startsWith("WETH/") ? "WETH" : "WBTC";
  const decimals2 = token === "WETH" ? 18 : 8;
  const text = url.searchParams.get("amount") ?? "1";
  const match = /^(0|[1-9][0-9]{0,2})(?:\.([0-9]+))?$/.exec(text);
  if (!match || (match[2]?.length ?? 0) > decimals2) throw Error("Amount must be a positive exact decimal in input tokens, without exponent notation.");
  const amount = BigInt(match[1]) * 10n ** BigInt(decimals2) + BigInt((match[2] ?? "").padEnd(decimals2, "0"));
  if (amount <= 0n || amount > BigInt(token === "WETH" ? 100 : 10) * 10n ** BigInt(decimals2)) throw Error("Maximum size is 100 ETH/WETH or 10 WBTC.");
  return {
    pair,
    token,
    decimals: decimals2,
    amount: String(amount),
    amount_tokens: format(amount, decimals2),
    canonical: pair === "ETH/USDC" && amount === 10n ** 18n
  };
}
__name(parseTrade, "parseTrade");
__name2(parseTrade, "parseTrade");
function format(value, decimals2) {
  const amount = BigInt(value), scale = 10n ** BigInt(decimals2);
  const fraction = (amount % scale).toString().padStart(decimals2, "0").replace(/0+$/, "");
  return `${amount / scale}${fraction ? "." + fraction : ""}`;
}
__name(format, "format");
__name2(format, "format");
function aggregate(calls) {
  const tuples = calls.map(([to, allow, data]) => word(to) + word(allow ? 1 : 0) + word(96) + bytes(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tuples.map((tuple) => {
    const current = word(offset);
    offset += tuple.length / 2;
    return current;
  });
  return "0x82ad56cb" + word(32) + word(calls.length) + offsets.join("") + tuples.join("");
}
__name(aggregate, "aggregate");
__name2(aggregate, "aggregate");
function sizedCalls(trade) {
  const input = TOKENS[trade.token], calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((data) => [MULTICALL, false, data]);
  calls.push(...Object.values(TOKENS).map((to) => [to, false, "0x313ce567"]));
  const pool = /* @__PURE__ */ __name2((a, b2, fee) => [FACTORY, false, "0x1698ee82" + word(a) + word(b2) + word(fee)], "pool");
  const quote = /* @__PURE__ */ __name2((a, b2, amount, fee) => [QUOTER, true, "0xc6a5026a" + word(a) + word(b2) + word(amount) + word(fee) + word(0)], "quote");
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
      calls.push([QUOTER, true, "0xcdca1753" + word(64) + word(trade.amount) + bytes(path)]);
    }
  }
  return calls;
}
__name(sizedCalls, "sizedCalls");
__name2(sizedCalls, "sizedCalls");
function sizedRequest(trade, header) {
  return { jsonrpc: "2.0", id: 1, method: "eth_call", params: [
    { to: MULTICALL, data: aggregate(sizedCalls(trade)), gas: "0x2625a00" },
    { blockHash: header.hash, requireCanonical: true }
  ] };
}
__name(sizedRequest, "sizedRequest");
__name2(sizedRequest, "sizedRequest");
function decode(raw, count) {
  if (typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length % 64 !== 2 || raw.length > 160002) throw Error("Invalid ABI result.");
  const hex = raw.slice(2), length = hex.length / 2;
  const read = /* @__PURE__ */ __name2((offset2) => {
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
__name2(decode, "decode");
function integer(row, index = 0, count = 1) {
  if (!row?.success || row.data.length !== count * 64) throw Error("Missing contract evidence.");
  return BigInt("0x" + row.data.slice(index * 64, (index + 1) * 64));
}
__name(integer, "integer");
__name2(integer, "integer");
function address(row) {
  const n = integer(row);
  if (n >= 1n << 160n) throw Error("Invalid pool address.");
  return "0x" + n.toString(16).padStart(40, "0");
}
__name(address, "address");
__name2(address, "address");
function single(row) {
  if (!row.success) return null;
  const amount = integer(row, 0, 4), sqrt = integer(row, 1, 4), ticks = integer(row, 2, 4), gas = integer(row, 3, 4);
  if (amount <= 0n || sqrt <= 0n || sqrt >= 1n << 160n || ticks > 100000n || gas <= 0n || gas > 10000000n) throw Error("Invalid V3 single quote.");
  return { amount: String(amount), sqrt: String(sqrt), gas: Number(gas) };
}
__name(single, "single");
__name2(single, "single");
function sizedPlan(trade, header, raw) {
  const rows = decode(raw, sizedCalls(trade).length);
  let at2 = 0;
  if (integer(rows[at2++]) !== 1n || integer(rows[at2++]) !== BigInt(header.number) || integer(rows[at2++]) !== BigInt(header.timestamp) || "0x" + rows[at2++].data !== header.parentHash.toLowerCase()) throw Error("Quote block mismatch.");
  for (const d of [18, 8, 6]) if (integer(rows[at2++]) !== BigInt(d)) throw Error("Token decimals mismatch.");
  const fees = feesFor(trade), pools = fees.map(() => address(rows[at2++]));
  const curves = fees.map((fee, index) => ({ fee, pool: pools[index], quotes: Array.from({ length: 4 }, () => single(rows[at2++])) }));
  const leg = /* @__PURE__ */ __name2((pool, token_in, token_out, amount_in, amount_out, fee) => ({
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
      if (size && (!quote || curve.pool === ZERO || input <= 0n)) continue;
      const candidate = {
        amount: previous.amount + BigInt(quote?.amount ?? 0),
        legs: [...previous.legs, ...size ? [leg(curve.pool, trade.token, "USDC", input, quote.amount, curve.fee)] : []]
      };
      const old = next.get(used + size);
      if (!old || candidate.amount > old.amount || candidate.amount === old.amount && candidate.legs.length < old.legs.length) next.set(used + size, candidate);
    }
    frontier = next;
  }
  const candidates = [];
  for (const curve of curves) if (curve.pool !== ZERO && curve.quotes[3]) candidates.push({ amount: BigInt(curve.quotes[3].amount), legs: [leg(curve.pool, trade.token, "USDC", trade.amount, curve.quotes[3].amount, curve.fee)] });
  const split = frontier.get(4);
  if (split && split.legs.reduce((sum, l) => sum + BigInt(l.amount_in), 0n) === BigInt(trade.amount)) candidates.push(split);
  if (trade.token === "WBTC") {
    const firstPools = [500, 3e3, 1e4].map(() => address(rows[at2++]));
    const lastPools = [100, 500, 3e3].map(() => address(rows[at2++]));
    const firstQuotes = firstPools.map(() => single(rows[at2++]));
    for (let first = 0; first < 3; first++) for (let last = 0; last < 3; last++) {
      const row = rows[at2++];
      if (!row.success) continue;
      const n = /* @__PURE__ */ __name2((i) => integer(row, i, 10), "n");
      if (n(1) !== 128n || n(2) !== 224n || n(4) !== 2n || n(7) !== 2n || n(0) <= 0n || n(3) <= 0n || n(3) > 10000000n || [n(5), n(6)].some((x) => x <= 0n || x >= 1n << 160n) || [n(8), n(9)].some((x) => x > 100000n)) throw Error("Invalid path quote.");
      const intermediate = firstQuotes[first];
      if (!intermediate || firstPools[first] === ZERO || lastPools[last] === ZERO) continue;
      if (intermediate.sqrt !== String(n(5))) throw Error("First-hop quote mismatch.");
      candidates.push({ amount: n(0), legs: [
        leg(firstPools[first], "WBTC", "WETH", trade.amount, intermediate.amount, [500, 3e3, 1e4][first]),
        leg(lastPools[last], "WETH", "USDC", intermediate.amount, n(0), [100, 500, 3e3][last])
      ] });
    }
  }
  if (at2 !== rows.length) throw Error("Unused source results.");
  candidates.sort((a, b2) => a.amount > b2.amount ? -1 : a.amount < b2.amount ? 1 : a.legs.length - b2.legs.length);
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
__name2(sizedPlan, "sizedPlan");
function fresh(header, now) {
  for (const k of ["number", "timestamp"]) if (!/^0x[1-9a-f][0-9a-f]*$/i.test(header?.[k] ?? "")) throw Error("Invalid block quantity.");
  for (const k of ["hash", "parentHash"]) if (!/^0x[0-9a-f]{64}$/i.test(header[k] ?? "")) throw Error("Invalid block hash.");
  const age = now - Number(BigInt(header.timestamp)) * 1e3;
  if (!Number.isFinite(age) || age > 6e4 || age < -15e3) throw Error("Stale or future block.");
}
__name(fresh, "fresh");
__name2(fresh, "fresh");
function createSizedMiner({ fetcher = /* @__PURE__ */ __name2((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name2(() => Date.now(), "clock"), cache = null } = {}) {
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
  __name2(rpc, "rpc");
  async function quote(trade, origin) {
    const key = `${trade.pair}:${trade.amount}`, memoKey = new Request(origin + "/__internal_sized_v131?trade=" + encodeURIComponent(key));
    const valid = /* @__PURE__ */ __name2((entry) => {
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
      const discovery = await rpc(PRIMARY2, { jsonrpc: "2.0", id: 4, method: "eth_getBlockByNumber", params: ["latest", false] }, deadline);
      const header = discovery.result;
      fresh(header, clock());
      const request = sizedRequest(trade, header);
      const primary = await rpc(PRIMARY2, request, deadline);
      let confirmation;
      try {
        confirmation = await rpc(CONFIRM2, request, deadline);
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
        source: PRIMARY2,
        confirmed_sources: [PRIMARY2, confirmation.source],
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
  __name2(quote, "quote");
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
__name2(createSizedMiner, "createSizedMiner");
var INLINE = "x-telegraph-evidence";
var reply = /* @__PURE__ */ __name2((body, status = 200, extra = {}) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "x-content-type-options": "nosniff",
  "vary": INLINE,
  ...extra
} }), "reply");
var failure = /* @__PURE__ */ __name2((code, message, status = 200) => reply({
  status: "unavailable",
  error: { code, message },
  summary: message,
  source: null,
  as_of: null
}, status), "failure");
function createMiner(options = {}) {
  const proofs = /* @__PURE__ */ new Map(), cooldowns = /* @__PURE__ */ new Map();
  const clock = options.clock ?? (() => Date.now());
  const actualFetch = options.fetcher ?? ((...args) => fetch(...args));
  const fetcher = /* @__PURE__ */ __name2(async (source, init) => {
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
  __name2(retain, "retain");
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
__name(createMiner, "createMiner");
__name2(createMiner, "createMiner");

// sushi.mjs
var SUSHI = {
  factory: "0xbaceb8ec6b9355dfc0269c18bac9d6e2bdc29c4f",
  quoter: "0x64e8802fe490fa7cc61d3463958199161bb608a7",
  multicall: "0xca11bde05977b3631167028862be2a173976ca11",
  weth: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  usdc: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  fees: [500, 3e3, 1e4]
};
var UNIT = 10n ** 18n;
var ZERO2 = "0x" + "0".repeat(40);
var word2 = /* @__PURE__ */ __name((n) => BigInt(n).toString(16).padStart(64, "0"), "word");
var bytes2 = /* @__PURE__ */ __name((h2) => word2(h2.length / 2) + h2.padEnd(Math.ceil(h2.length / 64) * 64, "0"), "bytes");
function sushiCalls() {
  const s = SUSHI, calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((d) => [s.multicall, false, d]);
  calls.push([s.quoter, false, "0xc45a0155"]);
  calls.push(...s.fees.map((f) => [s.factory, false, "0x1698ee82" + word2(s.weth) + word2(s.usdc) + word2(f)]));
  for (const fee of s.fees) for (let size = 1; size <= 20; size++) calls.push([
    s.quoter,
    true,
    "0xc6a5026a" + word2(s.weth) + word2(s.usdc) + word2(UNIT * BigInt(size) / 20n) + word2(fee) + word2(0)
  ]);
  return calls;
}
__name(sushiCalls, "sushiCalls");
function sushiPacket(pin, calls = sushiCalls()) {
  const tuples = calls.map(([to, allow, data]) => word2(to) + word2(allow ? 1 : 0) + word2(96) + bytes2(data.slice(2)));
  let offset = calls.length * 32;
  const offsets = tuples.map((t) => {
    const v2 = word2(offset);
    offset += t.length / 2;
    return v2;
  });
  return { jsonrpc: "2.0", id: 17, method: "eth_call", params: [{
    to: SUSHI.multicall,
    data: "0x82ad56cb" + word2(32) + word2(calls.length) + offsets.join("") + tuples.join(""),
    gas: "0x2625a00"
  }, pin] };
}
__name(sushiPacket, "sushiPacket");
function decodeSushi(raw, count = sushiCalls().length) {
  if (typeof raw !== "string" || !/^0x[0-9a-f]+$/i.test(raw) || raw.length % 64 !== 2 || raw.length > 160002) throw Error("Malformed Sushi ABI.");
  const h2 = raw.slice(2), length = h2.length / 2;
  const read = /* @__PURE__ */ __name((at2) => {
    if (!Number.isSafeInteger(at2) || at2 < 0 || at2 % 32 || at2 + 32 > length) throw Error("Sushi ABI bounds.");
    return BigInt("0x" + h2.slice(at2 * 2, at2 * 2 + 64));
  }, "read");
  if (read(0) !== 32n || read(32) !== BigInt(count)) throw Error("Sushi ABI count.");
  let offset = count * 32;
  const rows = [];
  for (let i = 0; i < count; i++) {
    if (read(64 + i * 32) !== BigInt(offset)) throw Error("Sushi tuple offset.");
    const start = 64 + offset, success = read(start), n = Number(read(start + 64)), padded = Math.ceil(n / 32) * 32;
    if (success > 1n || read(start + 32) !== 64n || !Number.isSafeInteger(n) || start + 96 + padded > length || /[^0]/.test(h2.slice((start + 96 + n) * 2, (start + 96 + padded) * 2))) throw Error("Sushi tuple shape.");
    rows.push({ success: success === 1n, data: h2.slice((start + 96) * 2, (start + 96 + n) * 2) });
    offset += 96 + padded;
  }
  if (64 + offset !== length) throw Error("Trailing Sushi ABI.");
  return rows;
}
__name(decodeSushi, "decodeSushi");
function unpackCalls(data) {
  if (!data.startsWith("0x82ad56cb")) throw Error("Expected Multicall3 ABI.");
  const h2 = data.slice(10), read = /* @__PURE__ */ __name((at2) => BigInt("0x" + h2.slice(at2 * 2, at2 * 2 + 64)), "read");
  if (read(0) !== 32n) throw Error("Invalid call array offset.");
  const count = Number(read(32));
  if (count !== 124) throw Error("Expected 124 inherited second-packet calls.");
  return Array.from({ length: count }, (_, i) => {
    const start = 64 + Number(read(64 + i * 32)), to = read(start), allow = read(start + 32), offset = read(start + 64);
    if (to >= 1n << 160n || allow > 1n || offset !== 96n) throw Error("Invalid call tuple.");
    const n = Number(read(start + 96));
    return ["0x" + to.toString(16).padStart(40, "0"), allow === 1n, "0x" + h2.slice((start + 128) * 2, (start + 128 + n) * 2)];
  });
}
__name(unpackCalls, "unpackCalls");
function packResults(rows) {
  const tuples = rows.map((r) => word2(r.success ? 1 : 0) + word2(64) + bytes2(r.data));
  let offset = rows.length * 32;
  const offsets = tuples.map((t) => {
    const v2 = word2(offset);
    offset += t.length / 2;
    return v2;
  });
  return "0x" + word2(32) + word2(rows.length) + offsets.join("") + tuples.join("");
}
__name(packResults, "packResults");
function sushiPlan(raw, header, baseCurves = []) {
  const rows = decodeSushi(raw);
  const integer2 = /* @__PURE__ */ __name((row, i = 0, n = 1) => {
    if (!row?.success || row.data.length !== n * 64) throw Error("Missing Sushi contract result.");
    return BigInt("0x" + row.data.slice(i * 64, (i + 1) * 64));
  }, "integer");
  if (integer2(rows[0]) !== 1n || integer2(rows[1]) !== BigInt(header.number) || integer2(rows[2]) !== BigInt(header.timestamp) || "0x" + rows[3].data !== header.parentHash.toLowerCase() || integer2(rows[4]) !== BigInt(SUSHI.factory)) throw Error("Sushi chain/block/factory mismatch.");
  const curves = SUSHI.fees.map((fee, index) => {
    const address2 = integer2(rows[5 + index]);
    if (address2 >= 1n << 160n) throw Error("Sushi pool address.");
    const pool = "0x" + address2.toString(16).padStart(40, "0");
    const quotes = Array.from({ length: 20 }, (_, j2) => {
      const r = rows[8 + index * 20 + j2];
      if (!r.success) return null;
      const amount = integer2(r, 0, 4), sqrt = integer2(r, 1, 4), ticks = integer2(r, 2, 4), gas = integer2(r, 3, 4);
      if (amount <= 0n || amount > BigInt(Number.MAX_SAFE_INTEGER) || sqrt <= 0n || sqrt >= 1n << 160n || ticks > 100000n || gas <= 0n || gas > 10000000n || pool === ZERO2) throw Error("Invalid Sushi quote.");
      return { amount_in_wei: String(UNIT * BigInt(j2 + 1) / 20n), amount_out: String(amount), quote_gas_units: Number(gas) };
    });
    return { pool, fee, venue: "Sushi V3", quotes };
  });
  const old = baseCurves.filter((c) => c.a === "WETH" && c.b === "USDC").map((c) => ({
    pool: c.pool,
    fee: c.fee,
    venue: c.factory ? "Pancake V3" : "Uniswap V3",
    quotes: Array.from({ length: 20 }, (_, j2) => {
      const q = c.quotes.find((q2) => q2.available && q2.amount_in_wei === String(UNIT * BigInt(j2 + 1) / 20n));
      return q ? { amount_in_wei: q.amount_in_wei, amount_out: String(q.amount_out) } : null;
    })
  }));
  const all = [...old, ...curves];
  if (new Set(all.filter((c) => c.pool !== ZERO2).map((c) => c.pool)).size !== all.filter((c) => c.pool !== ZERO2).length) throw Error("Overlapping curve pools.");
  let frontier = /* @__PURE__ */ new Map([[0, { output: 0n, legs: [] }]]);
  for (const c of all) {
    const next = /* @__PURE__ */ new Map();
    for (const [used, p] of frontier) for (let size = 0; used + size <= 20; size++) {
      const q = size ? c.quotes[size - 1] : null;
      if (size && (!q || c.pool === ZERO2)) continue;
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

// worker.mjs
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
  const scale = 10n ** BigInt(d), v2 = BigInt(n), f = (v2 % scale).toString().padStart(d, "0").replace(/0+$/, "");
  return `${v2 / scale}${f ? "." + f : ""}`;
}, "format");
function createMiner3({ fetcher = /* @__PURE__ */ __name((...args) => fetch(...args), "fetcher"), clock = /* @__PURE__ */ __name(() => Date.now(), "clock"), cache = null } = {}) {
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
      const base = createMiner({ fetcher: sourceFetch, clock, cache: null });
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
      const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(digestText)))].map((b2) => b2.toString(16).padStart(2, "0")).join("");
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
__name(createMiner3, "createMiner");
var miner;
var worker_default = { async fetch(request) {
  miner ??= createMiner3({ cache: typeof caches === "undefined" ? null : caches.default });
  return miner.fetch(request);
} };
export {
  createMiner3 as createMiner,
  worker_default as default
};
//# sourceMappingURL=worker.js.map
