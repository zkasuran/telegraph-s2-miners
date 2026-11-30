// Adapted from this team's prior deployed 1.1.0 verifier; no rival code/data.
// Version 2.2 accepts proof-backed underclaims and combines independent reads.
import { serializedCoinbase } from './coinbase-json.mjs';
export const INTENT = "MINING_HASHPRICE_VERIFY_GENERAL";
export const VERSION = "2.2.0";
const DIFF_ONE = 65535n << 208n;
const ARTIFACT_TTL = 86400000;
const memo = new Map(), pending = new Map();
let upstreamQueue = Promise.resolve(), lastRead = -Infinity;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const requireValue = (ok, code) => { if (!ok) throw new Error(code || "unverified_block"); };
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const unhex = text => Uint8Array.from(text.match(/../g), b => parseInt(b, 16));
const reverseHex = bytes => hex(Uint8Array.from(bytes).reverse());
const sha256d = async bytes => new Uint8Array(await crypto.subtle.digest("SHA-256", await crypto.subtle.digest("SHA-256", bytes)));
const sixDecimals = (n, d) => Number((n * 1000000n + d / 2n) / d) / 1e6;

export function unavailable(code, height = null) {
  return { intent: INTENT, status: "unavailable", error: { code, message: code.replaceAll("_", " ") },
    block_height: height, hashprice_sats_per_ph_day: null, hashrate_eh_s: null,
    hashprice_usd_per_ph_day: null, hashprice_usd_ph_day: null, hashprice_usd_th_day: null,
    summary: `Bitcoin hashprice is unavailable (${code}); no height or value is estimated.`, confidence: 0, as_of: null };
}

export async function readSource(url, type, deadline) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await sleep(1000);
    const slot = upstreamQueue.then(async () => {
      await sleep(Math.max(0, 500 - (Date.now() - lastRead)));
      requireValue(Date.now() < deadline, "upstream_timeout");
      lastRead = Date.now();
    });
    upstreamQueue = slot.catch(() => {});
    await slot;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(4500, Math.max(1, deadline - Date.now())));
    let reader;
    try {
      const response = await fetch(url, { redirect: "manual", signal: controller.signal,
        headers: { accept: type === "json" ? "application/json" : "text/plain",
          "User-Agent": "zkasuran-telegraph-s2-hashprice/2.2 (sequential public Bitcoin verification)" } });
      if (!response.ok) {
        await response.body?.cancel();
        if (!attempt && [429, 500, 502, 503, 504].includes(response.status)) continue;
        throw new Error(`upstream_http_${response.status}`);
      }
      requireValue(Number(response.headers.get("content-length") || 0) <= 262144, "upstream_too_large");
      requireValue(response.body, "upstream_empty");
      reader = response.body.getReader();
      const chunks = [];
      let size = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        requireValue(size <= 262144, "upstream_too_large");
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      return type === "json" ? JSON.parse(text) : text.trim();
    } catch (e) {
      const timedOut = controller.signal.aborted || e.name === 'AbortError';
      if (attempt === 0 && deadline - Date.now() > 1500 && (timedOut || e instanceof TypeError)) continue;
      if (timedOut) throw new Error("upstream_timeout");
      throw e;
    } finally {
      controller.abort();
      await reader?.cancel().catch(() => {});
      clearTimeout(timeout);
    }
  }
}

// Parse bounded Bitcoin transaction serialization and hash its non-witness bytes.
// This makes a JSON output/value disagreement impossible to silently accept.
async function coinbase(raw, txid) {
  requireValue(typeof raw === "string" && /^(?:[a-f0-9]{2})+$/.test(raw), "invalid_coinbase_hex");
  const bytes = unhex(raw), view = new DataView(bytes.buffer);
  let at = 0;
  const take = n => { requireValue(Number.isSafeInteger(n) && n >= 0 && at + n <= bytes.length, "truncated_coinbase"); const part = bytes.slice(at, at + n); at += n; return part; };
  const variable = () => {
    const first = take(1)[0];
    if (first < 253) return first;
    const pos = at;
    take(first === 253 ? 2 : first === 254 ? 4 : 8);
    const value = first === 253 ? view.getUint16(pos, true) : first === 254 ? view.getUint32(pos, true) : Number(view.getBigUint64(pos, true));
    requireValue(Number.isSafeInteger(value) && value <= 262144, "invalid_coinbase_length");
    requireValue(value >= (first === 253 ? 253 : first === 254 ? 65536 : 4294967296), "noncanonical_coinbase_length");
    return value;
  };
  const version = take(4);
  const witness = bytes[at] === 0;
  if (witness) requireValue(take(2)[1] === 1, "invalid_witness_flag");
  const inputStart = at;
  requireValue(variable() === 1, "invalid_coinbase_input_count");
  requireValue(hex(take(32)) === "0".repeat(64) && hex(take(4)) === "ffffffff", "not_coinbase");
  const scriptLength = variable();
  requireValue(scriptLength >= 2 && scriptLength <= 100, "invalid_coinbase_script");
  take(scriptLength); take(4);
  const outputs = variable();
  requireValue(outputs > 0 && outputs <= 10000, "invalid_coinbase_outputs");
  let reward = 0n;
  for (let i = 0; i < outputs; i++) {
    const pos = at;
    take(8);
    reward += view.getBigUint64(pos, true);
    requireValue(reward <= 2100000000000000n, "invalid_coinbase_value");
    take(variable());
  }
  const outputEnd = at;
  if (witness) {
    const count = variable();
    for (let i = 0; i < count; i++) take(variable());
  }
  const locktime = take(4);
  requireValue(at === bytes.length, "coinbase_trailing_bytes");
  const serialized = new Uint8Array(4 + outputEnd - inputStart + 4);
  serialized.set(version); serialized.set(bytes.slice(inputStart, outputEnd), 4); serialized.set(locktime, serialized.length - 4);
  requireValue(reverseHex(await sha256d(serialized)) === txid, "coinbase_txid_mismatch");
  return Number(reward);
}

async function verified(block, height, source, deadline) {
  requireValue(block?.height === height && /^[a-f0-9]{64}$/.test(block.id), "invalid_block_identity");
  requireValue(block.stale === 0 || block.stale === false, "stale_block");
  requireValue(/^[a-f0-9]{160}$/.test(block.extras?.header), "invalid_block_header");
  const bytes = unhex(block.extras.header), view = new DataView(bytes.buffer);
  requireValue(view.getUint32(72, true) === block.bits && view.getUint32(68, true) === block.timestamp &&
    view.getUint32(76, true) === block.nonce && view.getUint32(0, true) === block.version >>> 0, "header_metadata_mismatch");
  requireValue(reverseHex(bytes.slice(36, 68)) === block.merkle_root, "merkle_root_mismatch");
  if (height) requireValue(reverseHex(bytes.slice(4, 36)) === block.previousblockhash, "previous_hash_mismatch");
  requireValue(reverseHex(await sha256d(bytes)) === block.id, "header_hash_mismatch");
  const bits = block.bits, exponent = bits >>> 24, mantissa = bits & 8388607;
  requireValue(Number.isInteger(bits) && bits > 0 && bits <= 4294967295 && !(bits & 8388608) && mantissa > 0 && exponent <= 32, "invalid_target");
  const target = exponent <= 3 ? BigInt(mantissa) >> BigInt(8 * (3 - exponent)) : BigInt(mantissa) << BigInt(8 * (exponent - 3));
  requireValue(target > 0n && target <= DIFF_ONE && BigInt("0x" + block.id) <= target, "invalid_proof_of_work");
  const difficulty = Number(DIFF_ONE) / Number(target);
  requireValue(Number.isFinite(block.difficulty) && Math.abs(block.difficulty / difficulty - 1) < 5e-13, "difficulty_mismatch");
  const reward = block.extras.reward, fees = block.extras.totalFees;
  const halvings = Math.floor(height / 210000), subsidy = Number(halvings >= 64 ? 0n : 5000000000n >> BigInt(halvings));
   requireValue(Number.isSafeInteger(reward) && reward >= 0 && reward <= 2100000000000000 &&
     Number.isSafeInteger(fees) && fees >= 0 && fees <= 2100000000000000 && reward <= subsidy + fees, "reward_exceeds_maximum");
  requireValue(Number.isInteger(block.timestamp) && block.timestamp > 0 && block.timestamp <= Date.now() / 1000 + 7200, "invalid_block_time");
  const hashprice = sixDecimals(BigInt(reward) * 86400n * 1000000000000000n * target, DIFF_ONE * 4294967296n);
  const hashrate = sixDecimals(DIFF_ONE * 4294967296n, target * 600n * 1000000000000000000n);
  requireValue(hashprice >= 1 && hashprice <= 1e9 && hashrate <= 1e7, "intent_value_out_of_range");
   const base = "https://blockstream.info/api", pageUrl = `${base}/block/${block.id}/txs/0`;
   let page, pageLoaded = false, txid, amount, independentSources;
   try {
     // Reserve budget for the original strict verifier if this optional page fails.
     page = await readSource(pageUrl, 'json', Math.min(deadline, Date.now() + 3500));
     pageLoaded = true;
   } catch (e) {
     if (!(e instanceof TypeError) && !/^(upstream_http_\d{3}|upstream_timeout|upstream_too_large|upstream_empty)$/.test(e.message)) throw e;
     requireValue(deadline - Date.now() > 2500, 'upstream_timeout');
   }
   if (pageLoaded) {
     requireValue(Array.isArray(page) && page.length > 0 && page.length <= 25, 'invalid_coinbase_page');
     const tx = page[0];
     requireValue(tx?.status?.confirmed === true && tx.status.block_height === height &&
       tx.status.block_hash === block.id && tx.status.block_time === block.timestamp, 'independent_block_mismatch');
     txid = tx.txid;
     amount = await coinbase(serializedCoinbase(tx), txid);
     independentSources = [pageUrl];
   } else {
     let identityUrl = `${base}/block-height/${height}`, identity;
     try { identity = await readSource(identityUrl, 'text', deadline); }
     catch (e) {
       if (!(e instanceof TypeError) && !/^(upstream_timeout|upstream_http_(429|500|502|503|504))$/.test(e.message)) throw e;
       identityUrl = `${base}/block/${block.id}/status`;
       const status = await readSource(identityUrl, 'json', deadline);
       requireValue(status?.in_best_chain === true, 'independent_noncanonical_block');
       identity = block.id;
     }
     requireValue(identity === block.id, 'independent_block_mismatch');
     const txidUrl = `${base}/block/${identity}/txid/0`;
     txid = await readSource(txidUrl, 'text', deadline);
     requireValue(/^[a-f0-9]{64}$/.test(txid), 'invalid_coinbase_identity');
     const rawUrl = `${base}/tx/${txid}/hex`;
     amount = await coinbase(await readSource(rawUrl, 'text', deadline), txid);
     independentSources = [identityUrl, txidUrl, rawUrl];
   }
  requireValue(amount === reward, "independent_reward_mismatch");
  const proofUrl = `${base}/tx/${txid}/merkle-proof`;
  const proof = await readSource(proofUrl, "json", deadline);
  requireValue(proof?.block_height === height && proof.pos === 0 && Array.isArray(proof.merkle) && proof.merkle.length <= 32, "invalid_coinbase_proof");
  let root = unhex(txid).reverse();
  for (const sibling of proof.merkle) {
    requireValue(/^[a-f0-9]{64}$/.test(sibling), "invalid_coinbase_proof");
    const joined = new Uint8Array(64);
    joined.set(root); joined.set(unhex(sibling).reverse(), 32);
    root = await sha256d(joined);
  }
  requireValue(reverseHex(root) === block.merkle_root, "coinbase_merkle_mismatch");
  return { intent: INTENT, status: "ok", block_height: height, hashprice_sats_per_ph_day: hashprice,
    hashrate_eh_s: hashrate, hashprice_usd_per_ph_day: null, hashprice_usd_ph_day: null, hashprice_usd_th_day: null,
     summary: `Bitcoin block ${height}: ${hashprice.toFixed(6)} sats per PH/s per day. Actual coinbase reward ${reward} sats; scheduled subsidy maximum ${subsidy}, reported fees ${fees}, unclaimed reward ${subsidy + fees - reward}; difficulty ${difficulty}; implied hashrate ${hashrate.toFixed(6)} EH/s.`,
    formula: "reward_sats * 86400 * 10^15 / (difficulty * 2^32)",
    methodology: "Single-block gross expected revenue at this block's reward and difficulty; conventional 2^32 hashes per difficulty unit and 600-second target interval. Not a daily average or pool payout.",
    block_hash: block.id, block_time: new Date(block.timestamp * 1000).toISOString(),
    as_of: new Date(block.timestamp * 1000).toISOString(), fetched_at: new Date().toISOString(),
     block_reward_sats: reward, subsidy_sats: subsidy, fees_sats: fees, difficulty, difficulty_bits: bits,
     maximum_reward_sats: subsidy + fees, unclaimed_reward_sats: subsidy + fees - reward, coinbase_txid: txid,
     reward_accounting: 'subsidy_sats is the scheduled maximum; fees_sats is the publisher-reported transaction fee total; block_reward_sats is the proof-verified coinbase output sum. Unclaimed amounts are excluded from revenue.',
    target_hex: target.toString(16).padStart(64, "0"), source,
     independent_sources: [...independentSources, proofUrl],
    verification: { block_header_sha256d: true, proof_of_work_target: true, difficulty_from_bits: true,
      independent_canonical_height_check: true, independent_live_reward_check: true,
       reward_subsidy_plus_fees: reward === subsidy + fees, reward_not_above_subsidy_plus_fees: true,
       coinbase_serialized_txid_checked: true, coinbase_merkle_proof_checked: true,
       canonical_identity_method: !pageLoaded ? 'fresh_canonical_height_or_status_and_height_labelled_merkle_proof' : 'confirmed_coinbase_block_hash_height_time_and_height_labelled_merkle_proof',
       coinbase_serialization_source: !pageLoaded ? 'raw transaction; non-witness bytes hashed' : 'Esplora first transaction JSON canonically encoded without witness; txid checked',
       checked_at: new Date().toISOString() },
     confidence: 0.95, attribution: "Public Bitcoin block facts from mempool.space; canonical identity, serialized coinbase txid/output sum and Merkle inclusion independently checked with Blockstream Esplora.",
    usd_unavailable_reason: "No historical BTC/USD price was fetched." };
}

// Header/transaction/proof bytes are immutable under their content hashes.
// Keep old-block verified artifacts for at most a day, but re-read independent
// canonical height every five minutes. Never call an old source read fresh.
const artifactTtl = entry => entry.ttl === 300000 ? ARTIFACT_TTL : 10000;
// Keep provenance present across full verification, legacy cache hits and later
// canonical refreshes. Initial verification is not a later cache revalidation:
// its timestamp/source remain the actual artifact verification, never now().
const withProvenance = value => value.cache_revalidation ? value : ({ ...value,
  cache_revalidation: {
    source: value.independent_sources[0], checked_at: value.verification.checked_at,
    method: "initial_full_artifact_verification", revalidated: false,
    artifact_fetched_at: value.fetched_at, artifact_verified_at: value.verification.checked_at
  } });
const hit = entry => ({ ...withProvenance(entry.value), cache: { hit: true,
  age_seconds: Math.max(0, (Date.now() - entry.at) / 1000), ttl_seconds: entry.ttl / 1000,
  artifact_age_seconds: Math.max(0, (Date.now() - entry.artifact_at) / 1000),
  artifact_ttl_seconds: artifactTtl(entry) / 1000,
  canonical_revalidated: !!entry.value.cache_revalidation && entry.value.cache_revalidation.revalidated !== false } });
const retained = (entry, height) => entry?.value?.status === "ok" && entry.value.block_height === height &&
  entry.value.verification?.coinbase_serialized_txid_checked === true && entry.value.verification?.coinbase_merkle_proof_checked === true &&
  entry.value.verification?.block_header_sha256d === true && entry.value.verification?.proof_of_work_target === true &&
  entry.value.verification?.independent_canonical_height_check === true && /^[a-f0-9]{64}$/.test(entry.value.block_hash) &&
  Number.isSafeInteger(entry.artifact_at) && Number.isSafeInteger(entry.at) && entry.artifact_at <= entry.at &&
  [10000, 300000].includes(entry.ttl) && Date.now() >= entry.at && Date.now() - entry.artifact_at < artifactTtl(entry) &&
  (entry.ttl !== 300000 || entry.artifact_at - Date.parse(entry.value.block_time) > 7 * 86400000);
const valid = (entry, height) => retained(entry, height) && Date.now() - entry.at < entry.ttl;

export async function historical(height, origin, ctx) {
  if (valid(memo.get(height), height)) return hit(memo.get(height));
  if (pending.has(height)) return pending.get(height);
  const key = new Request(`${origin}/__verified-hashprice/${VERSION}/${height}`), edge = globalThis.caches?.default;
  const store = async entry => {
    memo.set(height, entry);
    while (memo.size > 128) memo.delete(memo.keys().next().value);
    if (edge) {
      const remaining = Math.max(1, Math.floor((artifactTtl(entry) - (Date.now() - entry.artifact_at)) / 1000));
      const write = edge.put(key, new Response(JSON.stringify(entry), { headers: { "cache-control": `public, max-age=${remaining}` } })).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(write); else await write;
    }
  };
  const operation = (async () => {
    let entry = memo.get(height);
    if (!retained(entry, height) && edge) {
      try {
        const response = await edge.match(key);
        entry = response ? await response.json() : null;
      } catch { /* Fresh source verification on cache failure. */ }
    }
    if (valid(entry, height)) { await store(entry); return hit(entry); }
    if (retained(entry, height)) {
      const source = `https://blockstream.info/api/block-height/${height}`;
      try {
        const identity = await readSource(source, "text", Date.now() + 5000);
        requireValue(/^[a-f0-9]{64}$/.test(identity), "invalid_independent_block_identity");
        if (identity === entry.value.block_hash) {
          const checked_at = new Date().toISOString();
          const refreshed = { ...entry, at: Date.now(), value: { ...entry.value,
            verification: { ...entry.value.verification, independent_canonical_height_checked_at: checked_at },
            cache_revalidation: { source, checked_at, method: "fresh_canonical_height_with_content_hash_bound_artifacts",
              artifact_fetched_at: entry.value.fetched_at, artifact_verified_at: entry.value.verification.checked_at } } };
          await store(refreshed);
          return hit(refreshed);
        }
        // A canonical conflict discards the old answer and requires a full check.
      } catch (e) {
        const code = /^[a-z_0-9]{1,64}$/.test(e.message) ? e.message : "upstream_parse_or_network_error";
        return { ...unavailable(code, height), fetched_at: new Date().toISOString() };
      }
    }
    memo.delete(height);
    try {
      const source = `https://mempool.space/api/v1/blocks/${height}`, deadline = Date.now() + 12000;
      const blocks = await readSource(source, "json", deadline);
      requireValue(Array.isArray(blocks) && blocks.length > 0 && blocks.length <= 20, "invalid_block_list");
      const exact = blocks.filter(b => b?.height === height);
      requireValue(exact.length === 1, "requested_height_not_unique");
       const value = withProvenance(await verified(exact[0], height, source, deadline));
      const ttl = Date.now() - exact[0].timestamp * 1000 > 7 * 86400000 ? 300000 : 10000;
      const now = Date.now();
      const entry = { at: now, artifact_at: now, ttl, value };
      await store(entry);
      return { ...value, cache: { hit: false, age_seconds: 0, ttl_seconds: ttl / 1000 } };
    } catch (e) {
      const code = /^[a-z_0-9]{1,64}$/.test(e.message) ? e.message : "upstream_parse_or_network_error";
      return { ...unavailable(code, height), fetched_at: new Date().toISOString() };
    }
  })();
  pending.set(height, operation);
  try { return await operation; } finally { pending.delete(height); }
}
