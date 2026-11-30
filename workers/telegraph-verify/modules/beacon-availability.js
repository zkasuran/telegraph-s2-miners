// Availability fallback contains ONLY previously independently verified data.
// It never relabels an older root as the current root or refreshes its timestamp.
import { beaconSourceMatches } from "./beacon-record-source.js";
const MAX_AGE_MS = 600000;
// Cache API is best-effort; retain the same validated evidence in this isolate
// too. No seed records, cross-validator reuse, or lifetime extension.
const FINALIZED_SNAPSHOTS = new Map();
const INTENT = "VALIDATOR_PERFORMANCE_VERIFY_GENERAL";
const PROVIDERS = new Set([
  "https://ethereum-beacon-api.publicnode.com",
  "https://lodestar-mainnet.chainsafe.io",
  "http://testing.mainnet.beacon-api.nimbus.team"
]);
function origin(url) {
  const value = new URL(url).origin;
  return value === "http://unstable.mainnet.beacon-api.nimbus.team"
    ? "http://testing.mainnet.beacon-api.nimbus.team" : value;
}
export function validFinalizedSnapshot(entry, index, now = Date.now()) {
  try {
    const a = entry?.answer;
    const age = now - entry.at;
    if (!Number.isFinite(age) || age < 0 || age >= MAX_AGE_MS || !a) return false;
    if (Date.parse(a.verified_at) !== entry.at || a.validator_index !== index ||
        a.intent !== INTENT || a.unit !== "gwei" || a.chain_id !== 1 ||
        a.requested_state !== "finalized" || !a.finalized || !a.verified ||
        !a.independently_verified || a.freshness === "last_verified_finalized") return false;
    if (!Number.isSafeInteger(a.effective_balance) || a.effective_balance < 0 ||
        a.effective_balance > 2100000000000 || !/^\d+$/.test(a.balance_gwei) ||
        !/^0x[0-9a-f]{96}$/i.test(a.pubkey) || typeof a.slashed !== "boolean" ||
        typeof a.status !== "string" || !/^0x[0-9a-f]{64}$/i.test(a.state_root) ||
        !/^0x[0-9a-f]{64}$/i.test(a.block_root) || !/^\d+$/.test(a.state_slot)) return false;
    if (a.sources?.length < 2 || a.provider_verification?.length !== a.sources.length ||
        new Set(a.sources.map(origin)).size !== a.sources.length) return false;
    if (!a.sources.every((url, i) => PROVIDERS.has(origin(url)) &&
        beaconSourceMatches(url, a.state_root, index) &&
        a.provider_verification[i].url === url &&
        typeof a.provider_verification[i].execution_optimistic === "boolean" &&
        typeof a.provider_verification[i].finalized === "boolean")) return false;
    // Match beaconAgreedRecords: two whole-record independent readings plus
    // ONE execution-verified finalized HTTPS witness. A corroborator may
    // lag in its finality flag without invalidating the exact-root agreement.
    return a.provider_verification.some(r => r.url.startsWith("https://") &&
      r.execution_optimistic === false && r.finalized === true);
  } catch { return false; }
}
export function availabilityFailure(error) {
  const message = String(error?.message || error);
  // Contradictory, malformed and incorrect records always fail closed.
  if (/disagree|malformed|wrong validator|wrong slot|wrong block root|outside canonical|unsupported|Historical/i.test(message)) return false;
  return /^(?:no canonical beacon state header available:|fewer than two agreeing independent beacon providers,)/.test(message) &&
    /HTTP (?:404|429|5\d\d)|finalized HTTPS quorum unavailable|rate-limit cooldown|timeout|timed out|aborted|network|fetch failed|connection/i.test(message);
}
export function fallbackAnswer(entry, index, error, now = Date.now()) {
  if (!validFinalizedSnapshot(entry, index, now) || !availabilityFailure(error)) return null;
  const a = entry.answer;
  const age = Math.ceil((now - entry.at) / 1000);
  return {
    ...a,
    summary: `Latest finalized lookup is temporarily unavailable. Returning the last independently verified finalized snapshot from ${a.verified_at} (${age} seconds ago), at its original state root and slot; this is not a claim about the latest state. ${a.summary}`,
    freshness: "last_verified_finalized",
    latest_state_available: false,
    latest_state_error: String(error.message || error),
    observation_age_seconds: age,
    responded_at: new Date(now).toISOString(),
    cache_hit: true,
    cache_scope: "last_verified_finalized",
    evidence_storage: entry.storage_scope || "isolate",
    cache_max_age_seconds: MAX_AGE_MS / 1000
  };
}
export async function withFinalizedAvailability(index, lookup, read, write, now = Date.now) {
  const key = `last-verified-finalized:v1:${index}`;
  try {
    const answer = await lookup();
    const entry = { at: Date.parse(answer.verified_at), answer };
    if (validFinalizedSnapshot(entry, index, now())) {
      FINALIZED_SNAPSHOTS.delete(key);
      FINALIZED_SNAPSHOTS.set(key, entry);
      while (FINALIZED_SNAPSHOTS.size > 128) FINALIZED_SNAPSHOTS.delete(FINALIZED_SNAPSHOTS.keys().next().value);
      const storage = await write(key, entry, MAX_AGE_MS);
      if (storage === "durable_object") return { ...answer, evidence_storage: storage };
    }
    return answer;
  } catch (error) {
    if (!availabilityFailure(error)) throw error;
    const shared = await read(key, MAX_AGE_MS);
    const entry = validFinalizedSnapshot(shared, index, now()) ? shared : FINALIZED_SNAPSHOTS.get(key);
    const answer = fallbackAnswer(entry, index, error, now());
    if (!answer) throw error;
    // Never write a fallback back to the cache: serving cannot extend its life.
    return answer;
  }
}
