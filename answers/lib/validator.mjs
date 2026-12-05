// VALIDATOR_PERFORMANCE_VERIFY_GENERAL: state of one Ethereum beacon-chain validator, read from public beacon APIs.
import { getJson, readInput, ok, abstain, fmtInt, fmtNum } from "./util.mjs";
import { compose, composed } from "./compose.mjs";

const FAR = "18446744073709551615";
const BEACONS = [
  (i) => `https://ethereum-beacon-api.publicnode.com/eth/v1/beacon/states/head/validators/${i}`,
  (i) => `https://beaconcha.in/api/v1/validator/${i}`,
];

export function parseIndex(text) {
  const m = /\bvalidator(?:\s+(?:index|number|id|no\.?))?\s*#?\s*:?\s*(\d{1,8})\b/i.exec(text) || /\bindex\s*#?\s*:?\s*(\d{1,8})\b/i.exec(text) || null;
  return m ? Number(m[1]) : null;
}

async function read(idx) {
  let last;
  try {
    const d = await getJson(BEACONS[0](idx), { timeout: 7000, retries: 1 });
    const v = d.data;
    return { status: v.status, balance_gwei: Number(v.balance), effective_balance_gwei: Number(v.validator.effective_balance), slashed: !!v.validator.slashed, activation_eligibility_epoch: v.validator.activation_eligibility_epoch, activation_epoch: v.validator.activation_epoch, exit_epoch: v.validator.exit_epoch, withdrawable_epoch: v.validator.withdrawable_epoch, withdrawal_credentials: v.validator.withdrawal_credentials, source: "ethereum-beacon-api.publicnode.com" };
  } catch (e) { last = e; if (e.status === 404) throw e; }
  try {
    const d = await getJson(BEACONS[1](idx), { timeout: 7000, retries: 0 });
    const v = d.data;
    return { status: v.status, balance_gwei: Number(v.balance), effective_balance_gwei: Number(v.effectivebalance), slashed: !!v.slashed, activation_eligibility_epoch: String(v.activationeligibilityepoch), activation_epoch: String(v.activationepoch), exit_epoch: String(v.exitepoch), withdrawable_epoch: String(v.withdrawableepoch), withdrawal_credentials: v.withdrawalcredentials, source: "beaconcha.in" };
  } catch (e) { throw last || e; }
}

const eth = (gwei) => { const v = gwei / 1e9; return Number.isInteger(v) ? `${v} ETH` : `${fmtNum(v, 4)} ETH`; };
const epochText = (e) => (String(e) === FAR ? "none (never exited)" : fmtInt(e).replace(/,/g, ""));

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const fromParam = params.validator_index != null && params.validator_index !== "" && Number.isFinite(Number(params.validator_index)) ? Math.round(Number(params.validator_index)) : null;
  const idx = parseIndex(question) ?? fromParam;
  if (!idx && idx !== 0) {
    const t = await compose({ domain: "Ethereum proof-of-stake validators: beacon chain states, effective balance, slashing, withdrawal credentials, attestation performance and rewards", question, facts: ["A validator's effective balance is at most 32 ETH before the Pectra upgrade and at most 2048 ETH for 0x02 compounding credentials; balances move in 0.25 ETH steps (hysteresis)."], ctx });
    if (t) return composed(t, { source: "a language model, no validator index in the question" });
    return abstain("The question names no validator index.", "no_validator_index");
  }
  let v;
  try { v = await read(idx); }
  catch (e) {
    if (e.status === 404) return abstain(`No validator with index ${idx} exists on the beacon chain.`, "validator_not_found", { http_status_original: 404 });
    return abstain("The beacon API did not answer.", "source_unavailable", { http_status_original: e.status || 0 });
  }
  const activeLike = /^active/.test(v.status);
  const q = question.toLowerCase();
  const never = String(v.exit_epoch) === FAR;
  const wants = {
    slashed: /slash/.test(q), status: /status|state|active|online|offline|exit/.test(q), eff: /effective balance|effective/.test(q), bal: /\bbalance/.test(q),
    act: /activat/.test(q), exit: /exit|withdraw(?!al (?:address|credential))/.test(q), cred: /withdrawal (?:address|credential)|credentials/.test(q), gwei: /gwei/.test(q),
  };
  const credHex = String(v.withdrawal_credentials || "").replace(/^0x/, "");
  const credType = credHex.startsWith("00") ? "0x00 (BLS key, no execution-layer withdrawal address set)" : credHex.startsWith("01") ? `0x01 (execution-layer address 0x${credHex.slice(-40)})` : credHex.startsWith("02") ? `0x02 (compounding, execution-layer address 0x${credHex.slice(-40)})` : "unknown";
  const effTxt = wants.gwei ? `${v.effective_balance_gwei} gwei (${eth(v.effective_balance_gwei)})` : eth(v.effective_balance_gwei);
  const balTxt = wants.gwei ? `${v.balance_gwei} gwei (${eth(v.balance_gwei)})` : eth(v.balance_gwei);
  const lead = [];
  const aspects = [wants.act, wants.exit, wants.slashed, wants.eff, wants.bal, wants.cred].filter(Boolean).length;
  if (aspects === 1 && wants.act) lead.push(`${activeLike ? "Active" : "Not active"} (${v.status}); activated at epoch ${v.activation_epoch}.`);
  else if (aspects === 1 && wants.exit) lead.push(`Exit epoch: ${epochText(v.exit_epoch)}. Status: ${v.status}.`);
  else {
    const bits = [`status ${v.status}`, `slashed ${v.slashed ? "yes" : "no"}`];
    if (wants.act) bits.push(`activation epoch ${v.activation_epoch}`);
    if (wants.exit) bits.push(`exit epoch ${epochText(v.exit_epoch)}`);
    bits.push(`effective balance ${effTxt}`);
    if (wants.bal) bits.push(`balance ${balTxt}`);
    if (wants.cred) bits.push(`withdrawal credentials type ${credType}`);
    lead.push(`Validator ${idx}: ${bits.join(", ")}.`);
  }
  const answer = lead[0];
  const detail = `Validator ${idx}: status ${v.status}, slashed ${v.slashed ? "yes" : "no"}, effective balance ${eth(v.effective_balance_gwei)} (${v.effective_balance_gwei} gwei), balance ${eth(v.balance_gwei)} (${v.balance_gwei} gwei), activation epoch ${v.activation_epoch}, exit epoch ${epochText(v.exit_epoch)}${never ? "" : `, withdrawable epoch ${v.withdrawable_epoch}`}, withdrawal credentials type ${credType}.`;
  return ok({
    answer, summary: `${answer} ${detail}`, confidence: 0.98, validator_index: idx,
    status_value: v.status, slashed: v.slashed, effective_balance: v.effective_balance_gwei, balance_gwei: v.balance_gwei,
    withdrawal_credentials_type: credType.split(" ")[0], activation_epoch: Number(v.activation_epoch), exit_epoch: never ? null : Number(v.exit_epoch), withdrawable_epoch: String(v.withdrawable_epoch) === FAR ? null : Number(v.withdrawable_epoch), active: activeLike, source: v.source,
  });
}
