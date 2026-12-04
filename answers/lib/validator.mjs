// VALIDATOR_PERFORMANCE_VERIFY_GENERAL: state of one Ethereum beacon-chain validator, read from public beacon APIs.
import { getJson, readInput, ok, abstain, fmtInt, fmtNum } from "./util.mjs";

const FAR = "18446744073709551615";
const BEACONS = [
  (i) => `https://ethereum-beacon-api.publicnode.com/eth/v1/beacon/states/head/validators/${i}`,
  (i) => `https://beaconcha.in/api/v1/validator/${i}`,
];

export function parseIndex(text) {
  const m = /\bvalidator(?:\s+(?:index|number|id|no\.?))?\s*#?\s*:?\s*(\d{1,8})\b/i.exec(text) || /\bindex\s*#?\s*:?\s*(\d{1,8})\b/i.exec(text) || /\b(\d{4,8})\b/.exec(text);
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

export async function handle(url) {
  const { question, params } = readInput(url.searchParams);
  const idx = params.validator_index ? Number(String(params.validator_index).replace(/\D/g, "")) : parseIndex(question);
  if (!idx && idx !== 0) return abstain("The question names no validator index.", "no_validator_index");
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
    slashed: /slash/.test(q), status: /status|state|active|online|offline|exit/.test(q), eff: /effective balance|effective/.test(q), bal: /\bbalance\b/.test(q) && !/effective balance/.test(q),
    act: /activat/.test(q), exit: /exit|withdraw/.test(q),
  };
  const bits = [];
  bits.push(`status ${v.status}`);
  bits.push(`slashed ${v.slashed ? "yes" : "no"}`);
  bits.push(`effective balance ${eth(v.effective_balance_gwei)}`);
  const lead = [];
  if (wants.act && !wants.slashed && !wants.exit) lead.push(`${activeLike ? "Active" : "Not active"} (${v.status}); activated at epoch ${v.activation_epoch}.`);
  else if (wants.exit && !wants.slashed) lead.push(`Exit epoch: ${epochText(v.exit_epoch)}. Status: ${v.status}.`);
  else lead.push(`Validator ${idx}: status ${v.status}, slashed ${v.slashed ? "yes" : "no"}, effective balance ${eth(v.effective_balance_gwei)}.`);
  const answer = lead[0];
  const detail = `Validator ${idx}: status ${v.status}, slashed ${v.slashed ? "yes" : "no"}, effective balance ${eth(v.effective_balance_gwei)} (${fmtInt(v.effective_balance_gwei).replace(/,/g, "")} gwei), balance ${eth(v.balance_gwei)}, activation epoch ${v.activation_epoch}, exit epoch ${epochText(v.exit_epoch)}${never ? "" : `, withdrawable epoch ${v.withdrawable_epoch}`}.`;
  return ok({
    answer, summary: lead[0].startsWith(`Validator ${idx}:`) ? detail : `${answer} ${detail}`, confidence: 0.98, validator_index: idx,
    status_value: v.status, slashed: v.slashed, effective_balance: v.effective_balance_gwei, balance_gwei: v.balance_gwei,
    activation_epoch: Number(v.activation_epoch), exit_epoch: never ? null : Number(v.exit_epoch), withdrawable_epoch: String(v.withdrawable_epoch) === FAR ? null : Number(v.withdrawable_epoch), active: activeLike, source: v.source,
  });
}
