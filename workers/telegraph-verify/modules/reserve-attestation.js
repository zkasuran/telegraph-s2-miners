// Source addresses and feed properties verified in raw/ and feed-metadata.json.
// Reads public chain state; never substitutes supply/TVL for attested reserves.
const FEED = "0xa81FE04086865e63E12dD3776978E49DEEa2ea4e";
const WBTC = "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599";
const SOURCES = {
  ethereum: ["https://eth-mainnet.public.blastapi.io", "https://rpc.mevblocker.io", "https://eth.drpc.org", "https://ethereum-rpc.publicnode.com", "https://rpc.flashbots.net"],
  // Both former secondary Base services returned HTTP429 on the shared-worker
  // release gate. Nodies already corroborates this worker's Base receipts;
  // verify its exact pinned reserve scalars and header before trying the old
  // services. The same two-service equality checks still govern every answer.
  base: ["https://base-mainnet.public.blastapi.io", "https://base-public.nodies.app", "https://base-rpc.publicnode.com", "https://gateway.tenderly.co/public/base"],
  arbitrum: ["https://arbitrum-one-rpc.publicnode.com", "https://arbitrum-one.public.blastapi.io", "https://gateway.tenderly.co/public/arbitrum"],
  optimism: ["https://gateway.tenderly.co/public/optimism"],
  polygon: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic", "https://gateway.tenderly.co/public/polygon"]
};
const CHAIN_IDS = {ethereum: 1n, base: 8453n, arbitrum: 42161n, optimism: 10n, polygon: 137n};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const RESERVE_CACHE = new Map();
const uint = hex => {
  if (typeof hex !== "string" || !/^0x[0-9a-f]+$/i.test(hex)) throw new Error("Invalid numeric RPC response");
  return BigInt(hex);
};
function word(hex, index) {
  const value = hex?.slice(2 + index * 64, 2 + (index + 1) * 64);
  if (!value || value.length !== 64) throw new Error("Truncated ABI response");
  return BigInt("0x" + value);
}
function plainUnits(value, decimals) {
  const scale = 10n ** BigInt(decimals);
  const frac = (value % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return (value / scale).toString() + (frac ? "." + frac : "");
}
function microUnits(value, decimals) {
  const micro = decimals >= 6 ? value / 10n ** BigInt(decimals - 6) : value * 10n ** BigInt(6 - decimals);
  if (micro < 1n || micro > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Reserve is outside the exact numeric output range");
  return Number(micro);
}
function decimalsOf(value) {
  const decimals = Number(uint(value));
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error("Invalid token/feed decimals");
  return decimals;
}
async function batch(url, jobs) {
  // Respect provider-specific public RPC request contracts.
  const batchLimit = url === "https://eth.drpc.org" ? 3 : url === "https://rpc.flashbots.net" || url === "https://1rpc.io/matic" ? 1 : 7;
  if (jobs.length > batchLimit) {
    const values = [];
    for (let i = 0; i < jobs.length; i += batchLimit) {
      if (i) await pause(150);
      values.push(...await batch(url, jobs.slice(i, i + batchLimit)));
    }
    return values;
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const payload = jobs.map((job, index) => ({jsonrpc: "2.0", id: index + 1, method: job[0], params: job[1]}));
      const response = await fetch(url, {
        method: "POST", headers: {"content-type": "application/json", "User-Agent": "VerifyWire-Reserve/2.0 (public chain attestation)"},
        body: JSON.stringify(payload.length === 1 ? payload[0] : payload), signal: AbortSignal.timeout(4500)
      });
      if (!response.ok) {
        const error = new Error(`RPC HTTP ${response.status}`);
        error.noRetry = response.status === 429 || response.status === 403;
        throw error;
      }
      const data = await response.json();
      const results = payload.length === 1 && !Array.isArray(data) ? [data] : data;
      if (!Array.isArray(results)) throw new Error("RPC did not return a batch");
      return jobs.map((_, index) => {
        const row = results.find(row => row.id === index + 1);
        if (!row || row.error || row.result == null) throw new Error(row?.error?.message || "RPC result missing");
        return row.result;
      });
    } catch (error) {
      if (attempt || error.noRetry) throw error;
      await pause(500);
    }
  }
}
function checkedValues(chain, tag, results) {
  const values = results.slice(0, -1);
  if (uint(results[results.length - 1]) !== CHAIN_IDS[chain]) throw new Error("RPC returned the wrong chain identity");
  const header = values[values.length - 1];
  if (!header || uint(header.number) !== uint(tag) || !/^0x[0-9a-f]{64}$/i.test(header.hash || "")) throw new Error("RPC returned an invalid or wrong pinned block");
  uint(header.timestamp);
  return values;
}
async function snapshot(chain, block, makeJobs) {
  const providers = SOURCES[chain];
  let primary, tag, values, lastError;
  for (const url of providers) {
    try {
      tag = block === "latest" ? (await batch(url, [["eth_blockNumber", []]]))[0] : block;
      values = checkedValues(chain, tag, await batch(url, [...makeJobs(tag), ["eth_chainId", []]]));
      primary = url;
      break;
    } catch (error) { lastError = error; await pause(150); }
  }
  if (!primary) throw lastError || new Error("No RPC source available");
  let crossChecked = false;
  let crossCheckSource = null;
  const failedCrossChecks = [];
  for (const url of providers.filter(url => url !== primary)) {
    await pause(150);
    let other;
    try { other = checkedValues(chain, tag, await batch(url, [...makeJobs(tag), ["eth_chainId", []]])); }
    catch (error) { if (/wrong chain identity|invalid or wrong pinned block/.test(error.message)) throw error; failedCrossChecks.push({rpc: url, error: String(error.message).slice(0, 160)}); continue; }
    // Compare all scalar measurements and the pinned block hash, not provider-specific block fields.
    const same = values.every((value, index) => typeof value === "string" ? value.toLowerCase() === String(other[index]).toLowerCase() : value.hash === other[index]?.hash);
    if (!same) throw new Error("Independent RPC sources disagree at the pinned block");
    crossChecked = true;
    crossCheckSource = url;
    break;
  }
  return {values, tag, primary, crossChecked, crossCheckSource, failedCrossChecks};
}
const call = (address, selector, block) => ["eth_call", [{to: address, data: selector}, block]];
function requestedBlock(raw, q) {
  const normalize = value => {
    if (value?.toLowerCase() === "latest") return "latest";
    if (/^\d{1,3}(?:,\d{3})+$/.test(value || "")) value = value.replace(/,/g, "");
    if (!/^(0x[0-9a-f]+|\d+)$/i.test(value)) throw new Error("block must be latest or a complete nonnegative numeric block height");
    return "0x" + BigInt(value).toString(16);
  };
  // A named asset does not replace the original question's historical constraint.
  // Capture complete numeric-looking selectors: never truncate '-1', '12.5' or '123oops'.
  const contexts = [raw, ...["question", "query", "q", "prompt"].flatMap(key => q.getAll(key))];
  const inferred = [];
  for (const context of contexts) {
    const text = String(context || "");
    // A specified height is a block constraint. A malformed value must
    // not turn the request into a successful latest-state measurement.
    for (const label of text.matchAll(/\b(?:at|as\s+of)\s+(?:the\s+)?height\b/gi)) {
      const after = text.slice(label.index + label[0].length);
      const value = /^\s*(?:[:#=]\s*)?([^\s;?!]+)/.exec(after)?.[1]?.replace(/[.,)]$/, "");
      if (!value || value.toLowerCase() === "latest") throw new Error("height must be a complete nonnegative numeric block height");
      inferred.push(normalize(value));
    }
    for (const match of text.matchAll(/\bblock(?:\s+(?:number|height))?\s*#?\s*(0x[^\s;?!]+|[+-]?\d[^\s;?!]*|latest\b)/gi)) {
      inferred.push(normalize(match[1].replace(/[.,)]$/, "")));
    }
    // A bare numeric as-of reference names a historical block. An ISO
    // calendar date does not identify a block and must not read latest.
    for (const match of text.matchAll(/\bas\s+of\s+([+-]?(?:\d|\.\d)[^\s;?!]*)/gi)) {
      const value = match[1].replace(/[.,)]$/, "");
      if (/^\d{4}-\d{2}-\d{2}(?:$|T)/i.test(value)) throw new Error("A historical date requires an explicit validated block height instead of a date");
      inferred.push(normalize(value));
    }
  }
  const pins = [...new Set([...q.getAll("block").map(normalize), ...inferred])];
  if (pins.length > 1) throw new Error("Conflicting block constraints; no reserve was inferred");
  return pins[0] ?? "latest";
}

async function wbtcReserve(q, block, helpers) {
  const snap = await snapshot("ethereum", block, tag => [
    call(FEED, "0xfeaf968c", tag), call(FEED, "0x313ce567", tag),
    call(FEED, "0x7284e416", tag), call(WBTC, "0x18160ddd", tag),
    call(WBTC, "0x313ce567", tag), ["eth_getBlockByNumber", [tag, false]]
  ]);
  const [roundHex, decimalsHex, descriptionHex, supplyHex, supplyDecimalsHex, header] = snap.values;
  if (helpers.decodeStringReturn(descriptionHex) !== "WBTC PoR") throw new Error("Unexpected proof-of-reserve feed description");
  const roundId = word(roundHex, 0), answer = word(roundHex, 1), startedAt = word(roundHex, 2), updatedAt = word(roundHex, 3), answeredInRound = word(roundHex, 4);
  if (answer <= 0n || answer >= 2n ** 255n || updatedAt === 0n || startedAt > updatedAt || answeredInRound < roundId) throw new Error("Invalid or incomplete proof-of-reserve round");
  const timestamp = Number(uint(header.timestamp));
  if (updatedAt > BigInt(timestamp)) throw new Error("Feed update is later than the pinned block");
  const decimals = decimalsOf(decimalsHex), supplyDecimals = decimalsOf(supplyDecimalsHex);
  const supply = uint(supplyHex);
  const age = timestamp - Number(updatedAt), stale = age > 86400;
  const collateralized = supply > 0n && answer * 10n ** BigInt(supplyDecimals) >= supply * 10n ** BigInt(decimals);
  const ratio = supply > 0n ? Number(answer * 10n ** BigInt(supplyDecimals) * 1000000n / (supply * 10n ** BigInt(decimals))) / 10000 : null;
  const amount = plainUnits(answer, decimals), attested = microUnits(answer, decimals);
  const source = `Chainlink WBTC Proof of Reserves, Ethereum proxy ${FEED}; https://data.chain.link/feeds/ethereum/mainnet/wbtc-por`;
  return {
    intent: "ASSET_RESERVE_ATTESTATION_GENERAL", asset: "WBTC", token: "WBTC", token_address: WBTC,
    chain: "ethereum", chain_id: 1, block: uint(snap.tag).toString(), block_hash: header.hash,
    attested_reserve: attested, attested_reserve_unit: "micro-units of the underlying asset",
    reserve_amount: amount, reserve_asset: "BTC", reserve_raw: answer.toString(), reserve_decimals: decimals,
    total_supply: plainUnits(supply, supplyDecimals), total_supply_raw: supply.toString(),
    round_id: roundId.toString(), answered_in_round: answeredInRound.toString(),
    attestation_updated_at: new Date(Number(updatedAt) * 1000).toISOString(), report_age_seconds: age,
    stale, collateralization_percent: ratio, fully_backed: stale ? null : collateralized,
    verified: !stale && collateralized && snap.crossChecked,
    verification_scope: "The feed reports BTC custody reserves, not a legal audit or a live Bitcoin balance read.",
    // Explicit false means no attempted cross-check failed; retain every real failure otherwise.
    cross_checked: snap.crossChecked, rpc_source: snap.primary, rpc_cross_check_source: snap.crossCheckSource, cross_check_unavailable: snap.failedCrossChecks.length ? snap.failedCrossChecks : false,
    source, confidence: stale ? 0.5 : snap.crossChecked ? 0.98 : 0.9,
    summary: `${attested} micro-BTC (${amount} BTC) is the reported WBTC reserve at Ethereum block ${uint(snap.tag)}, Chainlink round ${roundId}, updated ${new Date(Number(updatedAt) * 1000).toISOString()}. ${stale ? "This report exceeds the 24-hour heartbeat; current backing is not verified." : `Reported reserve/supply ratio: ${ratio === null ? "undefined (zero supply)" : ratio + "%"}.`}`,
    as_of: new Date(timestamp * 1000).toISOString()
  };
}

async function chainReserve(chain, token, q, block, helpers) {
  const wrapped = helpers.WRAPPED_NATIVE[chain];
  const isWrapped = wrapped?.address.toLowerCase() === token.address.toLowerCase();
  const custodianInput = q.get("reserve") || q.get("custodian");
  const reserveInput = q.get("reserveToken") || q.get("reserve_token");
  if (!!custodianInput !== !!reserveInput) throw new Error("A custodian reserve requires both reserve and reserveToken");
  const custodian = custodianInput && helpers.extractAddress(custodianInput);
  if (custodianInput && !custodian) throw new Error("Invalid custodian address");
  const reserveToken = reserveInput && helpers.resolveToken(reserveInput, chain);
  if (reserveInput && !reserveToken) throw new Error("Unknown reserve token; use its contract address");
  if (!custodian && !isWrapped) throw new Error("No attestation source for this asset; supply alone cannot establish reserves");
  const snap = await snapshot(chain, block, tag => [
    call(token.address, "0x18160ddd", tag), call(token.address, "0x313ce567", tag), call(token.address, "0x95d89b41", tag),
    ...(custodian ? [call(reserveToken.address, "0x70a08231" + helpers.padAddr(custodian), tag), call(reserveToken.address, "0x313ce567", tag), call(reserveToken.address, "0x95d89b41", tag)] : [["eth_getBalance", [token.address, tag]]]),
    ["eth_getBlockByNumber", [tag, false]]
  ]);
  const supply = uint(snap.values[0]), decimals = decimalsOf(snap.values[1]);
  const symbol = helpers.decodeStringReturn(snap.values[2]);
  if (!symbol) throw new Error("Token symbol could not be verified");
  const reserve = uint(snap.values[3]), reserveDecimals = custodian ? decimalsOf(snap.values[4]) : 18;
  const reserveAsset = custodian ? helpers.decodeStringReturn(snap.values[5]) : wrapped.reserve;
  const header = snap.values[snap.values.length - 1];
  // Different token units cannot establish a backing ratio without an evidenced conversion.
  const comparable = !custodian && isWrapped;
  const numerator = reserve * 10n ** BigInt(decimals), denominator = supply * 10n ** BigInt(reserveDecimals);
  const backed = comparable && denominator > 0n ? numerator >= denominator : null;
  const ratio = comparable && denominator > 0n ? Number(numerator * 1000000n / denominator) / 10000 : null;
  const amount = plainUnits(reserve, reserveDecimals), attested = microUnits(reserve, reserveDecimals);
  const source = `${custodian ? "ERC-20 balanceOf" : "eth_getBalance"} at ${custodian || token.address}; supply from totalSupply(); pinned ${chain} block ${uint(snap.tag)} via ${snap.primary}`;
  return {
    intent: "ASSET_RESERVE_ATTESTATION_GENERAL", asset: symbol, token: symbol, token_address: token.address,
    chain, chain_id: helpers.CHAINS[chain].id, block: uint(snap.tag).toString(), block_hash: header.hash,
    attested_reserve: attested, attested_reserve_unit: "micro-units of the underlying asset", reserve_raw: reserve.toString(),
    reserve_amount: amount, reserve_asset: reserveAsset, reserve_decimals: reserveDecimals, reserve_holder: custodian || token.address,
    total_supply: plainUnits(supply, decimals), total_supply_raw: supply.toString(), collateralization_percent: ratio,
    fully_backed: backed, verified: backed === true && snap.crossChecked, cross_checked: snap.crossChecked,
    verification_scope: custodian ? "Custodian token balance only; no custody linkage, valuation or backing ratio is established." : "Native coin held at the wrapped-native contract at the pinned block.",
    rpc_source: snap.primary, rpc_cross_check_source: snap.crossCheckSource, cross_check_unavailable: snap.failedCrossChecks.length ? snap.failedCrossChecks : false, source,
    confidence: snap.crossChecked ? 0.98 : 0.9,
    summary: `${attested} micro-units of ${reserveAsset} (${amount} ${reserveAsset}) held at ${custodian || token.address}, ${chain} block ${uint(snap.tag)}. ${symbol} supply: ${plainUnits(supply, decimals)}. ${comparable ? `Reserve/supply ratio: ${ratio === null ? "undefined" : ratio + "%"}; fully backed: ${backed}.` : "No reserve-to-token conversion or custody linkage has been established."}`,
    as_of: new Date(Number(uint(header.timestamp)) * 1000).toISOString()
  };
}

export async function reserveRoute(path, q, helpers) {
  const {json, rawFrom, chainFrom, resolveChain, resolveToken, WRAPPED_NATIVE} = helpers;
  // Canonical asset is authoritative even when a legacy alias/path is present.
  const raw = q.has("asset") ? q.get("asset") : rawFrom(path, q, "/reserve", "token", "address", "symbol");
  // Never truncate an overlong or non-hex contract identifier to a known token.
  const addressTokens = String(raw || "").match(/\b0x[a-z0-9]+\b/gi) || [];
  if (addressTokens.some(address => !/^0x[0-9a-f]{40}$/i.test(address))) return json({error: "Asset contract address must be exactly 20 hexadecimal bytes", asset: raw, attested_reserve: null, verified: false}, 422);
  const networks = ["chain", "network"].flatMap(key => q.getAll(key)).filter(Boolean).map(input => {
    const raw = input.trim();
    if (!/^eip155:/i.test(raw)) return resolveChain(raw);
    const id = /^eip155:([1-9]\d{0,9})$/.exec(raw)?.[1];
    return Object.keys(CHAIN_IDS).find(name => CHAIN_IDS[name].toString() === id) || null;
  });
  if (networks.some(network => !network)) return json({error: "Unsupported chain", attested_reserve: null, verified: false}, 400);
  if (new Set(networks).size > 1) return json({error: "Conflicting chain selectors; no reserve was inferred", attested_reserve: null, verified: false}, 400);
  const question = q.get("question") || q.get("query") || q.get("q") || q.get("prompt");
  const chain = networks[0] ?? chainFrom(resolveChain(raw) ? raw : question || raw);
  const isWbtc = /\bwbtc\b|\bwrapped bitcoin\b/i.test(raw || "") || addressTokens.some(address => address.toLowerCase() === WBTC.toLowerCase());
  if (isWbtc && chain !== "ethereum") return json({error: "WBTC PoR is supported on Ethereum only", asset: "WBTC", attested_reserve: null, verified: false}, 422);
  const namedWrapped = WRAPPED_NATIVE[chain] && new RegExp(`\\b${WRAPPED_NATIVE[chain].symbol}\\b`, "i").test(raw || "");
  // Resolve an exact full name only within the existing wrapped-native map.
  const wrapped = WRAPPED_NATIVE[chain];
  const namedWrappedEther = wrapped?.symbol === "WETH" && wrapped.reserve === "ETH" && /^wrapped\s+ether$/i.test(String(raw || "").trim());
  const token = resolveToken(raw, chain) || (namedWrapped || namedWrappedEther ? wrapped : null);
  if (!isWbtc && !token) return json({error: "Name a supported asset or token contract; no reserve was inferred", asset: raw, attested_reserve: null, verified: false}, 422);
  let block;
  try { block = requestedBlock(raw, q); }
  catch (error) { return json({error: error.message, attested_reserve: null, verified: false}, 400); }
  try {
    const key = JSON.stringify([chain, isWbtc ? "WBTC" : token.address.toLowerCase(), block, q.get("reserve") || q.get("custodian"), q.get("reserveToken") || q.get("reserve_token")]);
    const cached = RESERVE_CACHE.get(key);
    const ttl = block === "latest" ? 5000 : 60000;
    if (cached && Date.now() - cached.at < ttl) return json({...cached.body, served_from_cache: true}, 200, 0);
    const body = isWbtc ? await wbtcReserve(q, block, helpers) : await chainReserve(chain, token, q, block, helpers);
    if (RESERVE_CACHE.size >= 64) RESERVE_CACHE.delete(RESERVE_CACHE.keys().next().value);
    RESERVE_CACHE.set(key, {body, at: Date.now()});
    return json({...body, served_from_cache: false}, 200, block === "latest" ? 0 : 60);
  } catch (error) {
    const message = String(error.message).slice(0, 240);
    const unsupported = /No attestation source|requires both|Invalid custodian|Unknown reserve/.test(message);
    return json({error: message, asset: isWbtc ? "WBTC" : raw, chain, attested_reserve: null, verified: false, source: null}, unsupported ? 422 : 502);
  }
}
