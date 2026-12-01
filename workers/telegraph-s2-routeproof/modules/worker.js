var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var SPEC = Object.freeze({
  intent: "OPTIMAL_EXECUTION_ROUTE_GENERAL",
  primary: "https://rpc.mevblocker.io",
  fallback: "https://ethereum-rpc.publicnode.com",
  multicall: "0xca11bde05977b3631167028862be2a173976ca11",
  quoter: "0x61ffe014ba17989e743c5f6cb21bf9697530b21e",
  factory: "0x1f98431c8ad98523631ae4a59f267346ea31f984",
  weth: "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  usdc: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
  fees: [100, 500, 3e3, 1e4],
  pools: [
    "0xe0554a476a092703abdb3ef35c80e0d76d32939f",
    "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640",
    "0x8ad599c3a0ff1de082011efddc58f1908eb6e6d8",
    "0x7bea39867e4169dbe237d55c8242a8f2fcdcc387"
  ]
});
var AMOUNT = 1000000000000000000n;
var TTL = 1e4;
var MAX_BYTES = 65536;
var MAX_BLOCK_AGE_MS = 12e4;
var VERSION = "1.2.0";
var memo;
var pending;
var latestProof;
var proofPending = /* @__PURE__ */ new Map();
var last = [];
var sourceFailures = [];
var cooldowns = /* @__PURE__ */ new Map();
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
function quoteCalldata(fee) {
  if (!SPEC.fees.includes(fee)) throw new Error("Unsupported fee.");
  return "0xc6a5026a" + word(SPEC.weth) + word(SPEC.usdc) + word(AMOUNT) + word(fee) + word(0);
}
__name(quoteCalldata, "quoteCalldata");
function poolCalldata(fee) {
  return "0x1698ee82" + word(SPEC.weth) + word(SPEC.usdc) + word(fee);
}
__name(poolCalldata, "poolCalldata");
function multicallCalldata() {
  const calls = ["0x3408e470", "0x42cbb15c", "0x0f28c97d", "0x27e86d6e"].map((data) => [SPEC.multicall, false, data]);
  calls.push([SPEC.usdc, false, "0x313ce567"], [SPEC.weth, false, "0x313ce567"]);
  calls.push(...SPEC.fees.map((fee) => [SPEC.factory, false, poolCalldata(fee)]));
  calls.push(...SPEC.fees.map((fee) => [SPEC.quoter, true, quoteCalldata(fee)]));
  calls.push(...SPEC.pools.map((pool) => [pool, false, "0x3850c7bd"]));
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
  if (typeof result !== "string" || !/^0x[a-f0-9]+$/i.test(result) || result.length % 64 !== 2 || result.length > MAX_BYTES * 2 + 2) {
    throw new Error("Malformed RPC result.");
  }
  const hex = result.slice(2);
  const length = hex.length / 2;
  const read = /* @__PURE__ */ __name((offset) => {
    if (!Number.isSafeInteger(offset) || offset < 0 || offset % 32 || offset + 32 > length) {
      throw new Error("ABI word exceeds response.");
    }
    return BigInt("0x" + hex.slice(offset * 2, offset * 2 + 64));
  }, "read");
  const bounded = /* @__PURE__ */ __name((n, max = length) => {
    if (n < 0n || n > BigInt(max)) throw new Error("ABI offset exceeds response.");
    return Number(n);
  }, "bounded");
  if (read(0) !== 32n || read(32) !== 18n) throw new Error("Unexpected ABI result shape.");
  const head = 64;
  let expectedOffset = 18 * 32;
  const rows = [];
  for (let i = 0; i < 18; i++) {
    const relative = bounded(read(head + i * 32));
    if (relative !== expectedOffset) throw new Error("Noncanonical ABI tuple offset.");
    const start = head + relative;
    const success = read(start);
    if (success !== 0n && success !== 1n) throw new Error("Invalid ABI bool.");
    if (read(start + 32) !== 64n) throw new Error("Noncanonical ABI bytes offset.");
    const size = bounded(read(start + 64));
    const padded = Math.ceil(size / 32) * 32;
    if (start + 96 + padded > length) throw new Error("ABI bytes exceed response.");
    const data = hex.slice((start + 96) * 2, (start + 96 + size) * 2);
    const padding = hex.slice((start + 96 + size) * 2, (start + 96 + padded) * 2);
    if (/[^0]/.test(padding)) throw new Error("Nonzero ABI padding.");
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
function decimal(amount) {
  return `${amount / 1000000n}.${(amount % 1000000n).toString().padStart(6, "0")}`;
}
__name(decimal, "decimal");
function assertFresh(answer, now = Date.now()) {
  const blockMs = Date.parse(answer.as_of);
  if (!Number.isFinite(blockMs) || now - blockMs > MAX_BLOCK_AGE_MS || blockMs - now > 3e4) {
    throw new Error("RPC block is stale or future-dated.");
  }
}
function remainingMs(answer, now = Date.now()) {
  const observed = Date.parse(answer.observed_at);
  const blockMs = Date.parse(answer.as_of);
  if (!Number.isFinite(observed) || !Number.isFinite(blockMs) || observed > now || blockMs - now > 3e4) return 0;
  return Math.max(0, Math.min(observed + TTL, blockMs + MAX_BLOCK_AGE_MS) - now);
}
function answerFromResult(result, rpc, observed = Date.now()) {
  const rows = decodeMulticall(result);
  if (integer(rows[0]) !== 1n || integer(rows[4]) !== 6n || integer(rows[5]) !== 18n) {
    throw new Error("Chain or token decimal mismatch.");
  }
  const block = integer(rows[1]);
  const timestamp = integer(rows[2]);
  if (block < 1n || block > BigInt(Number.MAX_SAFE_INTEGER) || timestamp > 4102444800n) {
    throw new Error("Invalid block metadata.");
  }
  const blockMs = Number(timestamp) * 1e3;
  if (observed - blockMs > MAX_BLOCK_AGE_MS || blockMs - observed > 3e4) {
    throw new Error("RPC block is stale or future-dated.");
  }
  integer(rows[3]);
  const candidates = SPEC.fees.map((fee, i) => {
    const pool = "0x" + integer(rows[6 + i]).toString(16).padStart(40, "0");
    if (pool !== SPEC.pools[i]) throw new Error("Factory pool mismatch.");
    const sqrtBefore = integer(rows[14 + i], 0, 7);
    if (sqrtBefore <= 0n || sqrtBefore >= 1n << 160n) throw new Error("Invalid pool price.");
    if (!rows[10 + i].success) return { fee_ppm: fee, pool, available: false };
    const amount = integer(rows[10 + i], 0, 4);
    const sqrtAfter = integer(rows[10 + i], 1, 4);
    const crossed = integer(rows[10 + i], 2, 4);
    const gas = integer(rows[10 + i], 3, 4);
    if (amount < 100000000n || amount > 100000000000n || sqrtAfter <= sqrtBefore || sqrtAfter >= 1n << 160n || crossed > 100000n || gas <= 0n || gas > 10000000n) {
      throw new Error("Invalid pool quote.");
    }
    const idealNumerator = AMOUNT * (1000000n - BigInt(fee)) * (1n << 192n);
    const realizedNumerator = amount * 1000000n * sqrtBefore * sqrtBefore;
    const ratioBps = realizedNumerator * 10000n / idealNumerator;
    if (ratioBps > 10001n) throw new Error("Quote exceeds marginal pool price.");
    const impactNumerator = idealNumerator > realizedNumerator ? idealNumerator - realizedNumerator : 0n;
    return {
      fee_ppm: fee,
      pool,
      available: true,
      amount_out: Number(amount),
      usdc: decimal(amount),
      fee_percent: fee / 1e4,
      price_impact_excluding_fee_bps: Number(impactNumerator * 10000n / idealNumerator),
      price_impact_excluding_fee_ppm: Number(impactNumerator * 1000000n / idealNumerator),
      sqrt_price_x96_before: sqrtBefore.toString(),
      sqrt_price_x96_after: sqrtAfter.toString(),
      initialized_ticks_crossed: Number(crossed),
      quote_gas_units: Number(gas)
    };
  });
  const viable = candidates.filter((item) => item.available);
  if (!viable.length) throw new Error("No pool returned a quote.");
  viable.sort((a, b) => b.amount_out - a.amount_out || a.quote_gas_units - b.quote_gas_units || a.fee_ppm - b.fee_ppm);
  const best = viable[0];
  const alternatives = viable.map((candidate, index) => ({
    rank: index + 1,
    pool: candidate.pool,
    fee_ppm: candidate.fee_ppm,
    amount_out: candidate.amount_out,
    gross_output_shortfall_base_units: best.amount_out - candidate.amount_out,
    gross_output_shortfall_usdc: decimal(BigInt(best.amount_out - candidate.amount_out)),
    quote_gas_units: candidate.quote_gas_units
  }));
  return {
    amount_out: best.amount_out,
    summary: `Selling exactly 1 ETH on Ethereum through the Uniswap V3 ${best.fee_percent}% WETH/USDC pool quotes ${best.usdc} USDC (${best.amount_out} base units), the highest output among ${viable.length} quoted fee tiers at block ${block}. Pool fees and price impact are included; network gas is excluded. This is the best tested direct pool, not a global optimum or executed proceeds.`,
    best_route: `Uniswap V3 WETH/USDC ${best.fee_percent}%`,
    amount_out_usdc: Number(best.amount_out) / 1000000,
    source: rpc,
    as_of: new Date(blockMs).toISOString(),
    observed_at: new Date(observed).toISOString(),
    status: "ok",
    confidence: viable.length === 4 ? 0.98 : 0.9,
    attribution: "Ethereum public chain data; Uniswap V3 QuoterV2 (GPL-2.0-or-later) and Multicall3 (MIT). Independent integration by zkasuran.",
    readings: {
      pair: "ETH/USDC",
      chain_id: 1,
      amount_in_wei: AMOUNT.toString(),
      output_unit: "USDC base units (6 decimals)",
      block_number: Number(block),
      parent_block_hash: "0x" + rows[3].data,
      quoter: SPEC.quoter,
      multicall: SPEC.multicall,
      selected_pool: best.pool,
      selected_fee_ppm: best.fee_ppm,
      candidates,
      alternatives,
      objective: "Maximum quoted USDC output among the four direct Uniswap V3 pools; gas breaks exact ties.",
      coverage: "Direct WETH/USDC fee tiers 100, 500, 3000 and 10000 ppm; ETH wraps 1:1 into WETH.",
      gas_note: "Quoter execution gas is a diagnostic, not a complete swap transaction gas estimate.",
      cost_decision: "The gross winner also beats another tested pool after gas only if its additional total network cost, expressed in USDC, is less than that pool's gross_output_shortfall_usdc. Network costs have not been estimated.",
      price_impact_rounding: "Fee-adjusted loss versus the same pool's marginal price, rounded down separately to whole basis points and parts per million; neither field is a slippage tolerance.",
      slippage_note: "This is a block-time quote, not executed proceeds or a guaranteed minimum."
    }
  };
}
__name(answerFromResult, "answerFromResult");
async function readRpc(endpoint, request) {
  if ((cooldowns.get(endpoint) || 0) > Date.now()) throw new Error("RPC rate-limit cooldown.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "user-agent": "zkasuran-telegraph-s2-routeproof/1.2 (read-only quotes)"
      },
      body: JSON.stringify(request)
    });
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after"));
      const wait = Number.isFinite(seconds) && seconds > 0 ? Math.max(60, Math.min(seconds, 3600)) : 60;
      cooldowns.set(endpoint, Date.now() + wait * 1e3);
    }
    if (!response.ok || !response.body) throw new Error(`RPC HTTP ${response.status}.`);
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let text = "";
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > (request.method.startsWith("eth_getBlock") ? 1048576 : MAX_BYTES)) {
        await reader.cancel();
        throw new Error("RPC response is too large.");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const payload = JSON.parse(text);
    if (payload.jsonrpc !== "2.0" || payload.id !== request.id || payload.error || payload.result == null) {
      throw new Error(`RPC protocol failure: ${String(payload.error?.message || "invalid reply").slice(0, 160)}`);
    }
    return payload.result;
  } catch (error) {
    sourceFailures.push({
      source: endpoint,
      observed_at: (/* @__PURE__ */ new Date()).toISOString(),
      reason: String(error.message || error.name).slice(0, 200)
    });
    if (sourceFailures.length > 8) sourceFailures.shift();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
__name(readRpc, "readRpc");
function callRequest(block) {
  return { jsonrpc: "2.0", id: 1, method: "eth_call",
    params: [{ to: SPEC.multicall, data: multicallCalldata(), gas: "0x989680" }, block] };
}
function validateHeader(header, requestedBlock, expectedHash) {
  if (!/^0x[0-9a-f]{64}$/i.test(header?.hash || "") || !/^0x[0-9a-f]{64}$/i.test(header?.parentHash || "") ||
      !/^0x[0-9a-f]+$/i.test(header?.number || "") || !/^0x[0-9a-f]+$/i.test(header?.timestamp || "")) {
    throw new Error("Invalid RPC block header.");
  }
  if (BigInt(header.number) < 1n || BigInt(header.number) > BigInt(Number.MAX_SAFE_INTEGER) || BigInt(header.timestamp) > 4102444800n) {
    throw new Error("Invalid RPC block metadata.");
  }
  if (requestedBlock !== "latest" && BigInt(header.number) !== BigInt(requestedBlock)) throw new Error("RPC returned a different requested block.");
  if (expectedHash && header.hash.toLowerCase() !== expectedHash.toLowerCase()) throw new Error("RPC returned a different requested block hash.");
  assertFresh({ as_of: new Date(Number(BigInt(header.timestamp)) * 1000).toISOString() });
}
function validateIdentity(header, answer) {
  if (BigInt(header.number) !== BigInt(answer.readings.block_number) ||
      header.parentHash.toLowerCase() !== answer.readings.parent_block_hash ||
      Number(BigInt(header.timestamp)) * 1000 !== Date.parse(answer.as_of)) {
    throw new Error("RPC header and contract results disagree.");
  }
}
async function fetchRpc(endpoint, requestedBlock, expectedHash) {
  const header = await readRpc(endpoint, { jsonrpc: "2.0", id: 2,
    method: expectedHash ? "eth_getBlockByHash" : "eth_getBlockByNumber",
    params: [expectedHash || requestedBlock, false] });
  validateHeader(header, requestedBlock, expectedHash);
  const pin = { blockHash: header.hash.toLowerCase(), requireCanonical: true };
  const result = await readRpc(endpoint, callRequest(pin));
  const answer = answerFromResult(result, endpoint);
  validateIdentity(header, answer);
  return { answer, result, header, pin };
}
async function assembleQuote(requestedBlock = "latest", expectedHash) {
    let fetched;
    try {
      fetched = await fetchRpc(SPEC.primary, requestedBlock, expectedHash);
    } catch (primaryError) {
      try {
        fetched = await fetchRpc(SPEC.fallback, requestedBlock, expectedHash);
      } catch (fallbackError) {
        throw new Error(`Primary: ${primaryError.message}; fallback: ${fallbackError.message}`);
      }
    }
    const { answer, result, header, pin } = fetched;
    const verifier = answer.source === SPEC.primary ? SPEC.fallback : SPEC.primary;
    let confirmation;
    let verification = { state: "unavailable", source: verifier, block_number: answer.readings.block_number, block_hash: pin.blockHash };
    try {
      confirmation = await readRpc(verifier, callRequest(pin));
    } catch (error) {
      verification.reason = String(error.message || error.name).slice(0, 200);
    }
    // An unreachable source is not agreement. A valid but different result suppresses the quote.
    if (confirmation !== undefined) {
      // A returned result must validate. Malformed or wrong-chain data is not a transport outage.
      const independent = answerFromResult(confirmation, verifier);
      validateIdentity(header, independent);
      if (confirmation.toLowerCase() !== result.toLowerCase()) {
        throw new Error("Independent RPC contract results disagree at the requested block; no amount is reported.");
      }
      verification.state = "agreed";
      verification.contract_results = 18;
    }
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(result.toLowerCase()))))
      .map((byte) => byte.toString(16).padStart(2, "0")).join("");
    answer.verification = { ...verification, result_sha256: digest,
      scope: "All 18 contract results read with the same EIP-1898 blockHash and requireCanonical=true; header number, timestamp and parent hash checked. This is RPC agreement, not a consensus or execution proof." };
    answer.summary += verification.state === "agreed"
      ? " Two independent RPC operators agree on all 18 same-block contract results."
      : " Independent RPC confirmation was unavailable; this remains a single-source quote.";
    answer.readings.block_hash = pin.blockHash;
    answer.readings.block_selector = pin;
    answer.readings.valid_until = new Date(Math.min(Date.parse(answer.observed_at) + TTL, Date.parse(answer.as_of) + MAX_BLOCK_AGE_MS)).toISOString();
    const proof = { block_number: answer.readings.block_number, block_hash: pin.blockHash, as_of: answer.as_of,
      parent_block_hash: answer.readings.parent_block_hash, result_sha256: digest,
      verification: answer.verification,
      request: callRequest(pin),
      sources: [{ endpoint: answer.source, result }, ...(confirmation !== undefined ? [{ endpoint: verifier, result: confirmation }] : [])] };
    answer.readings.proof_path = "/proof?block=" + answer.readings.block_number + "&hash=" + pin.blockHash;
    assertFresh(answer);
    if (remainingMs(answer) <= 0) throw new Error("Quote expired during verification.");
    return { answer, proof };
}
__name(assembleQuote, "assembleQuote");
async function quote(origin) {
  if (memo && remainingMs(memo.answer) > 0) return memo.answer;
  if (pending) return pending;
  pending = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request(`${origin}/.internal/routeproof/${VERSION}/ETH-USDC`);
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit) {
          const bundle = await hit.json();
          if (bundle.version === VERSION && remainingMs(bundle.answer) > 0 && bundle.answer.status === "ok" &&
              bundle.answer.readings.block_hash === bundle.proof.block_hash &&
              bundle.answer.verification.result_sha256 === bundle.proof.result_sha256) {
            memo = bundle;
            latestProof = bundle.proof;
            return bundle.answer;
          }
        }
      } catch { /* Cache is optional; source validation still applies on a miss. */ }
    }
    const { answer, proof } = await assembleQuote();
    latestProof = proof;
    memo = { version: VERSION, answer, proof };
    const seconds = Math.floor(remainingMs(answer) / 1000);
    if (cache && seconds > 0) {
      try { await cache.put(key, json(memo, 200, seconds)); } catch { /* An unavailable cache is not a failed quote. */ }
    }
    assertFresh(answer);
    if (remainingMs(answer) <= 0) throw new Error("Quote expired before response.");
    return answer;
  })();
  try {
    return await pending;
  } finally {
    pending = void 0;
  }
}
__name(quote, "quote");
async function proofForBlock(block, hash) {
  if (!/^[1-9][0-9]{0,15}$/.test(block || "") || BigInt(block) > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("A positive safe-integer block number is required.");
  }
  if (latestProof && String(latestProof.block_number) === block && (!hash || latestProof.block_hash === hash.toLowerCase())) return latestProof;
  const key = block + ":" + (hash || "").toLowerCase();
  if (proofPending.has(key)) return proofPending.get(key);
  const task = assembleQuote("0x" + BigInt(block).toString(16), hash).then(({ proof }) => proof);
  proofPending.set(key, task);
  try {
    return await task;
  } finally {
    proofPending.delete(key);
  }
}
__name(proofForBlock, "proofForBlock");
function json(body, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "cache-control": cacheSeconds > 0 ? `public, max-age=${cacheSeconds}, must-revalidate` : "no-store",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer"
  } });
}
__name(json, "json");
function unavailable(code, message, diagnostic, httpStatus = 400) {
  return json({
    status: "unavailable",
    error: { code, message, diagnostic },
    summary: message,
    confidence: 0,
    source: null,
    as_of: null,
    observed_at: (/* @__PURE__ */ new Date()).toISOString()
  }, httpStatus);
}
__name(unavailable, "unavailable");
var worker_default = {
  async fetch(request) {
    const start = Date.now();
    let route = "";
    let status = "unavailable";
    try {
      if (request.url.length > 2048) return unavailable("invalid_request", "The request URL exceeds 2048 bytes.");
      const url = new URL(request.url);
      route = url.pathname;
      if (route === "/health") return json({ status: "ok", intent: SPEC.intent, version: VERSION });
      if (route === "/__last") return json({ requests: last, source_failures: sourceFailures });
      if (route === "/proof") {
        if (request.method !== "GET") return json({ error: "Use GET." }, 405);
        const block = url.searchParams.get("block");
        const hash = url.searchParams.get("hash");
        if ([...url.searchParams.keys()].some((key) => !["block", "hash"].includes(key)) ||
            url.searchParams.getAll("block").length !== 1 || url.searchParams.getAll("hash").length > 1 ||
            (hash !== null && !/^0x[0-9a-f]{64}$/i.test(hash)) ||
            !/^[1-9][0-9]{0,15}$/.test(block || "") || BigInt(block) > BigInt(Number.MAX_SAFE_INTEGER)) {
          return json({ error: "A positive safe-integer block number is required." }, 400);
        }
        return json(await proofForBlock(block, hash));
      }
      if (route !== "/route") return json({ error: "Unknown route." }, 404);
      if (request.method !== "GET") return unavailable("invalid_method", "Use GET /route?pair=ETH%2FUSDC.");
      if ([...url.searchParams].length > 4 || url.searchParams.getAll("pair").length > 1) {
        return unavailable("invalid_request", "Send one pair parameter.");
      }
      const pair = url.searchParams.get("pair");
      if (pair !== null && pair !== "ETH/USDC" && pair !== "{pair}") {
        return unavailable("unsupported_pair", "This canonical intent quotes exactly 1 ETH into USDC on Ethereum; the requested pair is unsupported.");
      }
      const answer = await quote(url.origin);
      assertFresh(answer);
      if (remainingMs(answer) <= 0) throw new Error("Quote expired before response.");
      status = answer.status;
      return json(answer, 200, Math.floor(remainingMs(answer) / 1000));
    } catch (error) {
      return unavailable(
        "source_unavailable",
        "A current Ethereum pool quote could not be verified; no amount is reported.",
        String(error.message || error.name).slice(0, 200),
        503
      );
    } finally {
      if (route === "/route") {
        last.push({ observed_at: (/* @__PURE__ */ new Date()).toISOString(), status, latency_ms: Date.now() - start });
        if (last.length > 16) last.shift();
      }
    }
  }
};
export {
  SPEC,
  answerFromResult,
  decodeMulticall,
  worker_default as default,
  multicallCalldata,
  poolCalldata,
  quoteCalldata
};
//# sourceMappingURL=worker.js.map
