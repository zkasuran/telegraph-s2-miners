// PAYMENT_METHOD_VERIFY_GENERAL: IBAN, ABA routing number, card number and BIN checks by the published algorithms.
import { getJson, readInput, ok, abstain } from "./util.mjs";
import { compose, composed } from "./compose.mjs";

// IBAN length by country (SWIFT IBAN registry).
const IBAN_LEN = { AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BI: 27, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DJ: 27, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FK: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27, MD: 24, ME: 22, MK: 19, MN: 20, MR: 27, MT: 31, MU: 30, NI: 28, NL: 18, NO: 15, OM: 23, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, RU: 33, SA: 24, SC: 31, SD: 18, SE: 24, SI: 19, SK: 24, SM: 27, SO: 23, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20, YE: 30 };
const COUNTRY = { AD: "Andorra", AE: "United Arab Emirates", AL: "Albania", AT: "Austria", AZ: "Azerbaijan", BA: "Bosnia and Herzegovina", BE: "Belgium", BG: "Bulgaria", BH: "Bahrain", BR: "Brazil", BY: "Belarus", CH: "Switzerland", CR: "Costa Rica", CY: "Cyprus", CZ: "Czechia", DE: "Germany", DK: "Denmark", DO: "Dominican Republic", EE: "Estonia", EG: "Egypt", ES: "Spain", FI: "Finland", FO: "Faroe Islands", FR: "France", GB: "United Kingdom", GE: "Georgia", GI: "Gibraltar", GL: "Greenland", GR: "Greece", GT: "Guatemala", HR: "Croatia", HU: "Hungary", IE: "Ireland", IL: "Israel", IQ: "Iraq", IS: "Iceland", IT: "Italy", JO: "Jordan", KW: "Kuwait", KZ: "Kazakhstan", LB: "Lebanon", LC: "Saint Lucia", LI: "Liechtenstein", LT: "Lithuania", LU: "Luxembourg", LV: "Latvia", MC: "Monaco", MD: "Moldova", ME: "Montenegro", MK: "North Macedonia", MR: "Mauritania", MT: "Malta", MU: "Mauritius", NL: "Netherlands", NO: "Norway", PK: "Pakistan", PL: "Poland", PS: "Palestine", PT: "Portugal", QA: "Qatar", RO: "Romania", RS: "Serbia", SA: "Saudi Arabia", SC: "Seychelles", SE: "Sweden", SI: "Slovenia", SK: "Slovakia", SM: "San Marino", ST: "Sao Tome and Principe", SV: "El Salvador", TL: "Timor-Leste", TN: "Tunisia", TR: "Turkey", UA: "Ukraine", VA: "Vatican City", VG: "British Virgin Islands", XK: "Kosovo" };

export function ibanCheck(raw) {
  const iban = String(raw).replace(/[\s-]/g, "").toUpperCase();
  const cc = iban.slice(0, 2);
  const out = { iban, country_code: /^[A-Z]{2}/.test(cc) ? cc : null, valid: false, reasons: [] };
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) { out.reasons.push("format is not two letters, two check digits and an account part"); return out; }
  const want = IBAN_LEN[cc];
  if (!want) { out.reasons.push(`country code ${cc} is not in the IBAN registry`); return out; }
  if (iban.length !== want) out.reasons.push(`length ${iban.length} is not the ${want} characters of a ${cc} IBAN`);
  const moved = iban.slice(4) + iban.slice(0, 4);
  let rem = 0;
  for (const ch of moved) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  out.mod97 = rem;
  if (rem !== 1) out.reasons.push(`mod-97 remainder is ${rem}, not 1`);
  out.valid = out.reasons.length === 0;
  out.country = COUNTRY[cc] || null;
  out.check_digits = iban.slice(2, 4);
  out.bban = iban.slice(4);
  return out;
}

export function abaCheck(raw) {
  const rn = String(raw).replace(/\D/g, "");
  const out = { routing_number: rn, valid: false, reasons: [] };
  if (rn.length !== 9) { out.reasons.push(`${rn.length} digits instead of 9`); return out; }
  const d = [...rn].map(Number);
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8]);
  out.checksum = sum;
  if (sum % 10 !== 0) out.reasons.push(`3-7-1 weighted sum ${sum} is not a multiple of 10`);
  const p = Number(rn.slice(0, 2));
  out.prefix_ok = (p >= 0 && p <= 12) || (p >= 21 && p <= 32) || (p >= 61 && p <= 72) || p === 80;
  if (!out.prefix_ok) out.reasons.push(`prefix ${rn.slice(0, 2)} is not a Federal Reserve routing prefix`);
  out.valid = out.reasons.length === 0;
  return out;
}

export function luhn(num) {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = num.charCodeAt(i) - 48;
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}

const NETWORKS = [
  ["AMERICAN EXPRESS", /^3[47]/, [15]],
  ["VISA", /^4/, [13, 16, 19]],
  ["MASTERCARD", /^(5[1-5]|2(2[2-9][1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720))/, [16]],
  ["DISCOVER", /^(6011|65|64[4-9]|622(12[6-9]|1[3-9]\d|[2-8]\d\d|9[01]\d|92[0-5]))/, [16, 17, 18, 19]],
  ["UNIONPAY", /^62/, [16, 17, 18, 19]],
  ["JCB", /^35(2[89]|[3-8]\d)/, [16, 17, 18, 19]],
  ["DINERS CLUB", /^(30[0-5]|3095|36|38|39)/, [14, 16, 17, 18, 19]],
  ["MAESTRO", /^(50|5[6-9]|6\d)/, [12, 13, 14, 15, 16, 17, 18, 19]],
];
export function networkOf(digits) {
  for (const [name, re, lens] of NETWORKS) if (re.test(digits)) return { name, lens };
  return null;
}
export function mask(d) { return d.length > 10 ? d.slice(0, 6) + "..." + d.slice(-4) : d; }

export function cardCheck(raw) {
  const d = String(raw).replace(/\D/g, "");
  const net = networkOf(d);
  const out = { card_number: mask(d), length: d.length, network: net ? net.name : null, valid: false, reasons: [] };
  if (d.length < 12 || d.length > 19) out.reasons.push(`length ${d.length} is outside 12 to 19 digits`);
  if (!luhn(d)) out.reasons.push("fails the Luhn checksum");
  if (net && !net.lens.includes(d.length)) out.reasons.push(`${net.name} numbers have ${net.lens.join(" or ")} digits, this has ${d.length}`);
  out.valid = out.reasons.length === 0;
  return out;
}

async function binLookup(bin) {
  try {
    const d = await getJson(`https://data.handyapi.com/bin/${bin}`, { timeout: 4500, retries: 0 });
    if (d && d.Status === "SUCCESS" && d.Scheme) return { scheme: d.Scheme, type: d.Type || null, tier: d.CardTier || null, bank: d.Issuer || null, country: d.Country?.Name || null, country_code: d.Country?.A2 || null, source: "HandyAPI BIN index" };
    if (d && d.Status && d.Status !== "SUCCESS") return { none: true, source: "HandyAPI BIN index" };
  } catch { /* try the second index */ }
  try {
    const d = await getJson(`https://lookup.binlist.net/${bin}`, { timeout: 4500, headers: { "accept-version": "3" }, retries: 0 });
    if (d && d.scheme) return { scheme: d.scheme.toUpperCase(), type: d.type ? d.type.toUpperCase() : null, tier: d.brand || null, bank: d.bank?.name || null, country: d.country?.name || null, country_code: d.country?.alpha2 || null, source: "binlist.net" };
  } catch { /* no second index answer */ }
  return null;
}

// First IBAN-shaped token in the text: two letters, two digits, then groups of up to four characters.
export function findIban(text) {
  const toks = String(text).split(/\s+/).map((x) => x.replace(/^[("'\[]+|[.,;:?!)"'\]]+$/g, ""));
  for (let i = 0; i < toks.length; i++) {
    const first = toks[i];
    if (!/^[A-Za-z]{2}\d{2}[A-Za-z0-9]*$/.test(first) || first.length < 4) continue;
    const cc = first.slice(0, 2).toUpperCase();
    if (first !== first.toUpperCase() && first.length < 15) continue;
    let acc = first, j = i + 1;
    const want = IBAN_LEN[cc];
    while (j < toks.length && /^[A-Za-z0-9]{1,4}$/.test(toks[j]) && toks[j] === toks[j].toUpperCase() && (!want || acc.length < want) && acc.length < 34) {
      // groups of four are expected; a short group is accepted only as the last one
      if (toks[j].length < 4 && want && acc.length + toks[j].length !== want) break;
      acc += toks[j]; j++;
      if (want && acc.length >= want) break;
    }
    if (acc.length >= 15 || (want && acc.length >= want - 3)) return acc.toUpperCase();
  }
  return null;
}

function findTarget(text) {
  const t = String(text).replace(/\u00a0/g, " ");
  const wantsIban = /iban|international bank account/i.test(t);
  const wantsAba = /\baba\b|routing|transit number|\brtn\b/i.test(t);
  const wantsBin = /\bbin\b|issuer identification|\biin\b/i.test(t);
  const wantsCard = /card|luhn|\bpan\b|credit|debit/i.test(t);
  const wantsSwift = /swift|\bbic\b/i.test(t);
  const iban = findIban(t);
  if (wantsSwift && !wantsIban) { const s = /\b([A-Za-z]{4}[A-Za-z]{2}[A-Za-z0-9]{2}(?:[A-Za-z0-9]{3})?)\b/.exec(t.replace(/swift|bic|code/gi, " ")); if (s) return { kind: "swift", value: s[1].toUpperCase() }; }
  if (iban && (wantsIban || (!wantsAba && !wantsCard && !wantsBin))) return { kind: "iban", value: iban };
  const nums = [...t.matchAll(/\d[\d \-]{4,}\d/g)].map((m) => m[0].replace(/[ -]/g, "")).filter((x) => x.length >= 6);
  if (!nums.length) return iban ? { kind: "iban", value: iban } : null;
  if (wantsAba) { const n9 = nums.find((x) => x.length === 9) || nums[0]; return { kind: "aba", value: n9 }; }
  if (wantsBin && !/card number|luhn|checksum/i.test(t)) { const n = nums.find((x) => x.length >= 6 && x.length <= 8) || nums[0]; return { kind: "bin", value: n }; }
  const long = nums.find((x) => x.length >= 12 && x.length <= 19);
  if (long) return { kind: "card", value: long };
  if (nums[0].length === 9 && !wantsCard) return { kind: "aba", value: nums[0] };
  return { kind: "bin", value: nums[0] };
}

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  let text = question;
  for (const k of ["iban", "routing_number", "aba", "card_number", "bin", "number"]) if (params[k]) text += ` ${k === "bin" ? "BIN" : k.replace(/_/g, " ")} ${params[k]}`;
  if (!text.trim()) return abstain("No IBAN, routing number, card number or BIN was given.", "no_input");
  const target = findTarget(text);
  const EXTRA = /\b(x402|eip-?\d+|erc-?\d+|approve|allowance|authori[sz]ation|guarantee|merchant|chargeback|refund|settle|settlement|available|funds|risk|fraud|3-?d ?secure|sca|psd2|tokeni[sz]|wallet|stablecoin|usdc|issuer category|active ach|ach route|same-day|nacha|return code|why|how|can a|should|what happens)\b/i;
  if (!target || (EXTRA.test(question) && question.length > 90)) {
    // facts from every identifier the question contains, then the model answers the rest
    const facts = [];
    const iban = findIban(text); if (iban) { const r = ibanCheck(iban); facts.push(`IBAN ${r.iban}: ${r.valid ? "valid (mod-97 and length pass)" : "invalid (" + r.reasons.join("; ") + ")"}${r.country ? `, country ${r.country}` : ""}`); }
    for (const m of text.matchAll(/\b(\d{9})\b/g)) if (/routing|aba|ach|transit/i.test(text)) { const r = abaCheck(m[1]); facts.push(`ABA routing number ${r.routing_number}: ${r.valid ? "passes the 3-7-1 checksum" : "fails (" + r.reasons.join("; ") + ")"}`); }
    for (const m of text.matchAll(/\b(\d{13,19})\b/g)) { const r = cardCheck(m[1]); facts.push(`Card number ${r.card_number}: ${r.valid ? "passes Luhn" : "invalid (" + r.reasons.join("; ") + ")"}, network ${r.network || "unknown"}`); }
    for (const m of text.matchAll(/\bBIN\s*:?\s*(\d{6,8})\b|\b(?:cards? )?starting (\d{6,8})\b/gi)) { const b = (m[1] || m[2]); const net = networkOf(b); const info = await binLookup(b); facts.push(`BIN ${b}: network ${(info && !info.none ? String(info.scheme).toUpperCase() : net?.name) || "unknown"}${info && !info.none ? `, issuer ${info.bank || "unknown"}, country ${info.country || "unknown"}, type ${String(info.type || "").toLowerCase() || "unknown"}` : ""}`); }
    const t = await compose({ domain: "payments: card networks, ACH and bank routing, IBAN, authorization and settlement, HTTP 402 x402 and EIP-3009 stablecoin payments, and ERC-20 approvals", question, facts, ctx });
    if (t) return composed(t, { valid: null, kind: "payments_question", facts });
    if (!target) return abstain("The question names no IBAN, routing number, card number or BIN to check.", "no_target");
  }
  const yes = (v) => (v ? "Yes" : "No");
  const wantsFirst = /yes or no|yes\/no/i.test(question);
  if (target.kind === "iban") {
    const r = ibanCheck(target.value);
    const lead = r.valid ? `The IBAN ${r.iban} is structurally valid: it passes the ISO 13616 mod-97 check and country length.` : `The IBAN ${r.iban} is not valid: ${r.reasons.join("; ")}.`;
    const answer = `${wantsFirst ? yes(r.valid) + ". " : ""}${lead}`;
    return ok({ answer, summary: `${answer} IBAN: ${r.iban}. valid: ${r.valid ? "yes" : "no"}. country code: ${r.country_code ?? "n/a"}${r.country ? ` (${r.country})` : ""}. checked with: ISO 13616 mod-97 and the registry length for the country.`, confidence: 0.98, valid: r.valid, kind: "iban", country_code: r.country_code, country: r.country, source: "ISO 13616 mod-97" });
  }
  if (target.kind === "aba") {
    const r = abaCheck(target.value);
    const lead = r.valid ? `The routing number ${r.routing_number} is structurally valid: it passes the ABA 3-7-1 checksum.` : `The routing number ${r.routing_number} is not valid: ${r.reasons.join("; ")}.`;
    const answer = `${wantsFirst ? yes(r.valid) + ". " : ""}${lead}`;
    return ok({ answer, summary: `${answer} routing number: ${r.routing_number}. valid: ${r.valid ? "yes" : "no"}. checked with: ABA 3-7-1 checksum and Federal Reserve prefix ranges.`, confidence: 0.98, valid: r.valid, kind: "aba", source: "ABA 3-7-1 checksum" });
  }
  if (target.kind === "card") {
    const r = cardCheck(target.value);
    const lead = r.valid ? `The card number ${r.card_number} is structurally valid: it passes the Luhn checksum and the length rule for ${r.network || "its network"}.` : `The card number ${r.card_number} is not valid: ${r.reasons.join("; ")}.`;
    const answer = `${wantsFirst ? yes(r.valid) + ". " : ""}${lead}`;
    return ok({ answer, summary: `${answer} card number: ${r.card_number}. valid: ${r.valid ? "yes" : "no"}. network: ${r.network || "unknown"}. checked with: Luhn checksum and network length rules.`, confidence: 0.97, valid: r.valid, kind: "card", network: r.network, source: "Luhn checksum" });
  }
  if (target.kind === "swift") {
    const v = target.value;
    const valid = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v) && !!COUNTRY[v.slice(4, 6)] || (/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(v) && /^[A-Z]{2}$/.test(v.slice(4, 6)));
    const answer = `${wantsFirst ? yes(valid) + ". " : ""}The BIC ${v} ${valid ? `is well formed: bank code ${v.slice(0, 4)}, country ${v.slice(4, 6)}, location ${v.slice(6, 8)}${v.length === 11 ? `, branch ${v.slice(8)}` : ""}.` : "is not a well-formed 8 or 11 character BIC."}`;
    return ok({ answer, summary: answer, confidence: 0.9, valid, kind: "swift", source: "ISO 9362 format" });
  }
  // BIN
  const bin = target.value.slice(0, 8);
  const net = networkOf(bin);
  let info = await binLookup(bin);
  if ((!info || info.none) && bin.length > 6) info = await binLookup(bin.slice(0, 6)) || info;
  const known = !!(info && !info.none);
  const network = (known ? String(info.scheme).toUpperCase() : null) || (net && !info?.none ? net.name : null);
  const valid = !!network;
  const bits = [`network: ${network || "unknown"}`];
  if (known && info.bank) bits.push(`issuer: ${info.bank}`);
  if (known && info.country) bits.push(`country: ${info.country}`);
  if (known && info.type) bits.push(`type: ${String(info.type).toLowerCase()}`);
  if (known && info.tier) bits.push(`tier: ${info.tier}`);
  const answer = `${wantsFirst ? yes(valid) + ". " : ""}${valid ? `BIN ${bin} is a valid ${network} identification number` + (known && info.bank ? ` issued by ${info.bank}` : "") + (known && info.country ? ` in ${info.country}` : "") + "." : `BIN ${bin} is not recognised: it matches no card network range.`}`;
  return ok({ answer, summary: `${answer} BIN: ${bin}. valid: ${valid ? "yes" : "no"}. ${bits.join(". ")}. checked with: ${known ? info.source : "IIN network ranges"}.`, confidence: known ? 0.9 : 0.7, valid, kind: "bin", network, issuing_bank: known ? info.bank : null, issuing_country: known ? info.country : null, card_type: known && info.type ? String(info.type).toLowerCase() : null, source: known ? info.source : "IIN ranges" });
}
