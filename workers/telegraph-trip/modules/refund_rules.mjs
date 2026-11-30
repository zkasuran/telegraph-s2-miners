// SPDX-License-Identifier: MIT
// Regulatory conditions, not inferred carrier fares or generated ticket facts.
import {REFUND_REVIEW} from "./refund_snapshot.mjs";

const TITLES = "https://www.ecfr.gov/api/versioner/v1/titles.json";
const TTL = 15 * 60 * 1000, FAILURE_TTL = 60 * 1000, MAX_BYTES = 262144;
const cache = new WeakMap();
const normalize = text => text.normalize("NFKC").replace(/\s+/g, " ").trim();
const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
  .map(value => value.toString(16).padStart(2, "0")).join("");

// Exact decimal arithmetic: a unit conversion must not round a just-below
// threshold duration up to eligibility. These are stated policy conditions,
// never evidence that a passenger's flight experienced the stated change.
function durationCondition(event, changedFlightRejected, completeChoice = false) {
  const match = event.match(/^(domestic|international) (arrival|departure) (exactly|at least|more than|less than|at most) (\d{1,6}(?:\.\d{1,6})?|three|six) (hours?|minutes?) (late|early)$/);
  if (!match) return null;
  const [, itinerary, action, comparison, amount, unit, direction] = match;
  const numeric = ({three: "3", six: "6"})[amount] || amount;
  const [whole, fraction = ""] = numeric.split(".");
  const scale = 10n ** BigInt(fraction.length);
  const minutes = BigInt(whole + fraction) * (unit.startsWith("hour") ? 60n : 1n);
  const threshold = BigInt(itinerary === "domestic" ? 180 : 360) * scale;
  // Lower bounds at/above the threshold prove significance. An upper bound
  // that contains the threshold, or a lower bound below it, proves neither.
  let threshold_relation = "undetermined";
  if (comparison === "exactly") threshold_relation = minutes >= threshold ? "at_or_above" : "below";
  else if (["at least", "more than"].includes(comparison) && minutes >= threshold) threshold_relation = "at_or_above";
  else if (comparison === "less than" && minutes <= threshold || comparison === "at most" && minutes < threshold) threshold_relation = "below";
  const significant = action === "arrival" && direction === "late" || action === "departure" && direction === "early";
  return {kind: "delay", itinerary, action, comparison, amount, unit, direction,
    threshold_relation, changedFlightRejected, significant, completeChoice,
    eligible: significant && threshold_relation === "at_or_above" && changedFlightRejected,
    duration_interpretation: "Exact stated duration bound, converted to minutes without rounding; no flight-event inference."};
}

// Every accepted expression states the regulatory scope and all refund-choice
// predicates. No dates, arbitrary clauses, negation or ticket assertions are
// discarded to obtain a match. Below-threshold cases prove no global false.
export function refundCondition(input) {
  const value = normalize(input).toLowerCase();
  // Section (b) protects the traveler with a disability and, separately,
  // companions on that SAME reservation who refuse to continue without them.
  // The whole request must state the qualifying change and the traveler's
  // notification to the carrier. A companion is not assumed to be disabled.
  const disability = value.match(/^under 14 cfr (?:§ ?)?260\.6\(b\), (?:is fare refundable|can fare be refunded): covered carrier-changed flight, carrier merchant of record, disabled person (told|did not tell) carrier they won't travel due to (downgrade removes needed accessibility|different connecting airports|new aircraft lacks original needed accessibility)(?:, (same-reservation|separate-reservation) companion (won't|will) go without them)?\?$/);
  if (disability) {
    const [, notification, event, reservation, travel] = disability;
    const paragraph = ["downgrade removes needed accessibility", "different connecting airports",
      "new aircraft lacks original needed accessibility"].indexOf(event) + 1;
    const notified = notification === "told";
    const companion = reservation !== undefined;
    return {kind: "disability_change", paragraph, event, notified,
      claimant: companion ? "same_reservation_companion_claim" : "individual_with_disability",
      ...(companion ? {reservation, refuses_travel_without_individual: travel === "won't"} : {}),
      eligible: notified && (!companion || reservation === "same-reservation" && travel === "won't")};
  }
  // A compact complete-condition request can fit the canonical 256-byte fare
  // slot. It must state the covered flight, carrier-made change, merchant and
  // rejection of ALL flights/rebooking/compensation. Matching an event selects
  // a live-verified definition; it never supplies omitted booking conditions.
  const compact = value.match(/^under 14 cfr (?:§ ?)?260\.6, is nonrefundable airfare refundable: covered carrier-changed flight, (.+), carrier merchant of record, all flights\/rebooking\/compensation rejected\?$/);
  if (compact) {
    const event = compact[1];
    const structural = new Map([
      ["departure from a different origination airport", 3],
      ["arrival at a different destination airport", 3],
      ["more connection points than the original itinerary", 4],
      ["downgrade to a lower class of service", 5],
      ["consumer with a disability, different connecting airports", 6],
      ["consumer with a disability, substitute aircraft lacks a needed accessibility feature", 7]
    ]);
    const paragraph = structural.get(event);
    if (paragraph) return {kind: "structural_change", paragraph, event,
      eligible: true, completeChoice: true};
    const delay = event.match(/^(domestic|international) (arrival|departure) (exactly|at least|less than) (three|six|3|6) hours (late|early)$/);
    if (!delay) return durationCondition(event, true, true);
    const [, itinerary, action, comparison, amount, direction] = delay;
    const hours = ({three: 3, six: 6})[amount] || Number(amount);
    if (hours !== (itinerary === "domestic" ? 3 : 6)) return durationCondition(event, true, true);
    const significant = (action === "arrival" && direction === "late") ||
      (action === "departure" && direction === "early");
    return {kind: "delay", itinerary, action, comparison, hours, direction,
      changedFlightRejected: true, eligible: significant && comparison !== "less than",
      significant, completeChoice: true};
  }
  const match = value.match(/^under 14 cfr (?:§ ?)?260\.6, is nonrefundable airfare (.+)\?$/);
  if (!match) return null;
  const body = match[1];
  if (/^refundable for a cancell?ed u\.s\. flight when the carrier is merchant of record and no alternative flight or compensation is offered$/.test(body)) {
    return {kind: "cancel_no_alternative", eligible: true};
  }
  if (/^refundable for a cancell?ed u\.s\. flight when the carrier is merchant of record and all alternative flights and compensation are rejected$/.test(body)) {
    return {kind: "cancel_rejected", eligible: true};
  }
  const delay = body.match(/^refundable for a covered (domestic|international) itinerary with (arrival|departure) (exactly|at least|less than) (three|six|3|6) hours (late|early) when the carrier is merchant of record and (?:the changed flight, |all )alternative flights and compensation are rejected$/);
  if (delay) {
    const [, itinerary, action, comparison, amount, direction] = delay;
    const hours = ({three: 3, six: 6})[amount] || Number(amount);
    const threshold = itinerary === "domestic" ? 3 : 6;
    // Only source-named equality thresholds are interpreted here. For other
    // amounts/directions, do not invent an eligibility or false fare boolean.
    if (hours !== threshold) return durationCondition(`${itinerary} ${action} ${comparison} ${amount} hours ${direction}`,
      body.includes("and the changed flight, alternative flights and compensation are rejected"));
    const significant = (action === "arrival" && direction === "late") ||
      (action === "departure" && direction === "early");
    const changedFlightRejected = body.includes("and the changed flight, alternative flights and compensation are rejected");
    return {kind: "delay", itinerary, action, comparison, hours, direction, changedFlightRejected,
      eligible: significant && comparison !== "less than" && changedFlightRejected, significant};
  }
  const measured = body.match(/^refundable for a covered (.+) itinerary with (.+) when the carrier is merchant of record and (the changed flight, |all )alternative flights and compensation are rejected$/);
  if (measured) return durationCondition(measured[1] + " " + measured[2], measured[3] === "the changed flight, ", measured[3] === "the changed flight, ");
  const nonresponse = body.match(/^automatically refundable for a significantly changed u\.s\. flight when the carrier is merchant of record, the alternative flight offer is unanswered and (that flight has departed without the consumer|that flight has not departed|only its scheduled departure time has passed)(?:, and no compensation is accepted)?(?:, and the consumer does not fly on the changed flight)?$/);
  if (nonresponse) return {kind: "nonresponse", condition: nonresponse[1],
    eligible: nonresponse[1] === "that flight has departed without the consumer" &&
      body.endsWith(", and no compensation is accepted, and the consumer does not fly on the changed flight")};
  // 260.6(a)(2)(iii)(B) is a distinct nonresponse rule. A cancelled
  // flight uses its scheduled departure DATE; a changed flight uses its
  // departure DATE. Do not turn a pending date, scheduled time, or silence
  // about one offer into rejection of all flights/other compensation.
  // These are checks of stated regulatory conditions, with no event or
  // timezone arithmetic and no inference of a ticket's actual facts.
   const verbose = body.match(/^automatically refundable for a (cancelled|significantly changed) u\.s\. flight when the carrier is merchant of record, the consumer does not fly on the changed flight or accept rebooking, and the consumer has not responded to an offer of a (voucher|credit|other form of compensation) (by the date on which the cancelled flight was scheduled to depart|by the date that the significantly changed flight departs|and the scheduled departure date has not arrived|and only its scheduled departure date has passed), and no other compensation is accepted$/);
   // "Covered flight" carries the complete published geographic/service scope.
   // This anchored form fits the canonical 256-byte input without dropping
   // merchant, nonacceptance or offer-deadline predicates. Slashes join explicit
   // nonacceptances; they do not select an alternative or infer booking facts.
   const concise = body.match(/^automatically refundable for a (cancelled|significantly changed) covered flight, carrier merchant of record, no flight\/rebooking\/compensation accepted, (voucher|credit|other compensation) offer unanswered (by scheduled departure date|by actual departure date|and scheduled departure date has not arrived|and only scheduled departure date has passed)$/);
   const compensation = verbose || concise;
  if (compensation) {
    const [, event, offer, timing] = compensation;
    const deadline = event === "cancelled" ?
      "the date on which the cancelled flight was scheduled to depart" :
      "the date that the significantly delayed or changed flight departs";
     const eligible = timing === (event === "cancelled" ?
       (concise ? "by scheduled departure date" : "by the date on which the cancelled flight was scheduled to depart") :
       (concise ? "by actual departure date" : "by the date that the significantly changed flight departs"));
    return {kind: "compensation_nonresponse", event, offer, timing, deadline, eligible};
  }
  return null;
}

function decode(text) {
  return text.replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
    const number = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : "";
  }).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, key) =>
    ({amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " "})[key]);
}

export function extractRefundSections(xml) {
  const result = {};
  for (const key of Object.keys(REFUND_REVIEW.sections)) {
    const pattern = new RegExp('<DIV8\\b[^>]*\\bN="' + key.replace(/\./g, "\\.") + '"[^>]*>([\\s\\S]*?)<\\/DIV8>', "g");
    const hits = [...xml.matchAll(pattern)];
    if (hits.length !== 1) throw new Error("Refund section missing or ambiguous");
    result[key] = [...hits[0][1].matchAll(/<P\b[^>]*>([\s\S]*?)<\/P>/g)]
      .map(item => normalize(decode(item[1].replace(/<[^>]*>/g, ""))));
  }
  if (JSON.stringify(result) !== JSON.stringify(REFUND_REVIEW.sections)) {
    throw new Error("Refund regulation changed; review required");
  }
  return result;
}

async function getBytes(fetcher, url) {
  const r = await fetcher(url, {redirect: "manual", signal: AbortSignal.timeout(7000), headers: {
    "User-Agent": "zkasuran-telegraph-s2-refund/1.0 (public regulatory API; cached sequential verification)"
  }});
  if (!r.ok || !r.body || Number(r.headers.get("content-length")) > MAX_BYTES) throw new Error("Refund source unavailable");
  const reader = r.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error("Refund source too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function verifiedRefundRules(fetcher, persistentCache) {
  const hit = cache.get(fetcher);
  if (hit?.pending) return hit.pending;
  if (hit && Date.now() - hit.at < (hit.error ? FAILURE_TTL : TTL)) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  const pending = (async () => {
    try {
      const key = new Request("https://telegraph-trip.margyn.workers.dev/.well-known/refund-source/" + REFUND_REVIEW.sha256 + "-v1");
      if (persistentCache) {
        try {
          const r = await persistentCache.match(key);
          if (r) {
            const v = await r.json(), age = Date.now() - Date.parse(v.fetched_at);
            if (age >= 0 && age < TTL && v.review_sha256 === REFUND_REVIEW.sha256 &&
                /^\d{4}-\d{2}-\d{2}$/.test(v.edition) &&
                v.url === "https://www.ecfr.gov/api/versioner/v1/full/" + v.edition + "/title-14.xml?part=260" &&
                /^[a-f0-9]{64}$/.test(v.sha256) &&
                JSON.stringify(v.sections) === JSON.stringify(REFUND_REVIEW.sections)) {
              cache.set(fetcher, {at: Date.now() - age, value: v});
              return v;
            }
          }
        } catch { /* Corrupt/unavailable cache is a miss. */ }
      }
      // Discover the actual current edition through the documented public API.
      // A frozen date alone must never masquerade as current policy.
      const titles = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(await getBytes(fetcher, TITLES)));
      const matches = titles.titles.filter(t => t.number === 14 && !t.reserved);
      if (matches.length !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(matches[0].latest_issue_date)) throw new Error("Refund edition unavailable");
      const edition = matches[0].latest_issue_date;
      const url = "https://www.ecfr.gov/api/versioner/v1/full/" + edition + "/title-14.xml?part=260";
      const bytes = await getBytes(fetcher, url);
      const sections = extractRefundSections(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
      const v = {sections, edition, url, sha256: await digest(bytes), fetched_at: new Date().toISOString(),
        review_sha256: REFUND_REVIEW.sha256, up_to_date_as_of: matches[0].up_to_date_as_of};
      cache.set(fetcher, {at: Date.now(), value: v});
      if (persistentCache) {
        try { await persistentCache.put(key, new Response(JSON.stringify(v), {headers: {
          "content-type": "application/json", "cache-control": "public, max-age=" + TTL / 1000
        }})); } catch { /* Cache API failure does not negate verified source. */ }
      }
      return v;
    } catch (error) {
      cache.set(fetcher, {at: Date.now(), error: error.message});
      throw error;
    }
  })();
  cache.set(fetcher, {at: 0, pending});
  return pending;
}

export async function regulatoryRefund(parts, fare, fetcher, persistentCache) {
  const condition = refundCondition(fare);
  if (!condition || !parts.every(p => normalize(p.text) === normalize(fare))) return null;
  const scope = "14 CFR Part 260 regulatory conditions for scheduled flights to, from, or within the United States, with a covered carrier as merchant of record. Policy-condition check, not verification of an actual booking or its events.";
  const body = {intent: "FARE_RULE_VERIFY_GENERAL", fare, scope, as_of: new Date().toISOString(),
    requested_rule: "regulatory_refund", rules: [], verdict: "Insufficient information", status: "insufficient_information"};
  try {
    const source = await verifiedRefundRules(fetcher, persistentCache), s = source.sections;
    const definitions = s["260.2"], obligation = s["260.6"];
    let explanation, decisive;
    if (condition.kind === "disability_change") {
      const start = obligation.findIndex(q => q.startsWith("(b) Individuals with a disability."));
      decisive = obligation[start + condition.paragraph];
      explanation = condition.eligible ?
        condition.claimant === "individual_with_disability" ?
          "The stated accessibility-related change and notification of refusal to continue satisfy the quoted disability-refund rule. A full and prompt airfare refund is due to the individual with a disability." :
          "The individual with a disability has notified the carrier of refusal to continue because of the stated qualifying change. The quoted rule also requires a full and prompt refund for the stated same-reservation companion who will not continue without that individual." :
        !condition.notified ?
          "The stated conditions do not establish notification by the individual with a disability. The quoted disability-refund obligation requires that notification; refund eligibility remains conditional." :
        condition.reservation !== "same-reservation" ?
          "A companion on a separate reservation is not within the quoted same-reservation protection. Another refund ground may apply; global nonrefundability does not follow." :
          "The companion's stated willingness to continue without the individual does not meet the quoted refusal-to-continue condition. Another refund ground may apply; global nonrefundability does not follow.";
    } else if (condition.kind === "structural_change") {
      decisive = definitions.find(q => q.startsWith("(" + condition.paragraph + ")"));
      explanation = "The stated carrier-made change meets the quoted significant-change definition. With the stated covered flight, carrier merchant of record and rejection conditions, a full refund is due under 14 CFR 260.6(a).";
    } else if (condition.kind === "delay") {
      decisive = definitions.find(q => q.startsWith(condition.action === "arrival" ? "(2)" : "(1)"));
      explanation = condition.threshold_relation ?
        condition.eligible ? "The stated duration meets the published significant-change threshold after exact unit conversion. With the stated covered scope, carrier merchant and rejection conditions, a full refund is due." :
        !condition.significant ? "The stated direction is not the quoted early-departure or late-arrival condition. No global nonrefundability follows; another qualifying change or contractual rule may apply." :
        condition.threshold_relation === "below" ? "The stated duration is below this significant-change threshold. No global nonrefundability follows; another qualifying change or contractual rule may apply." :
        condition.threshold_relation === "undetermined" ? "The stated duration bound spans both below-threshold and qualifying durations, so it does not establish significance. Refund eligibility remains conditional." :
        "The stated duration meets the significant-change threshold, but rejection of alternative flights alone does not establish rejection of the changed flight itself. Refund eligibility remains conditional." :
        condition.eligible ?
        "The published significant-change threshold includes equality. With the stated covered scope and rejection of alternatives, the airfare is refundable." :
        condition.significant && condition.comparison !== "less than" && !condition.changedFlightRejected ?
          "The delay meets the significant-change threshold, but rejection of alternative flights alone does not establish rejection of the significantly changed flight itself. Refund eligibility remains conditional." :
        condition.significant ? "The stated delay is below this significant-change threshold. No global nonrefundability follows; another qualifying change or contractual rule may apply." :
        "Late departure alone is not the early-departure or late-arrival condition quoted in this rule. Scheduled arrival and any other qualifying change are needed.";
    } else if (condition.kind === "compensation_nonresponse") {
      decisive = obligation.find(q => q.startsWith("(B)"));
      // The deadline is source wording, not a computed date or an invented
      // hour at which the rule becomes effective. Incomplete date conditions
      // cannot establish that the fare is globally nonrefundable.
      explanation = condition.eligible ?
        "The stated compensation-offer nonresponse condition is satisfied, with no flight/rebooking or other compensation accepted. The applicable deadline is " + condition.deadline + "." :
        "The stated timing does not establish the compensation-offer nonresponse deadline. The applicable deadline is " + condition.deadline + ". Refund eligibility remains conditional; no global nonrefundability follows.";
    } else if (condition.kind === "nonresponse") {
      decisive = obligation.find(q => q.startsWith("(A)"));
      explanation = condition.eligible ?
        "The offered flight has departed without the consumer, so the stated nonresponse condition triggers an automatic full refund." :
        "Nonresponse alone does not establish every refund condition. The offered flight must depart without the consumer, flying on the changed flight and accepted compensation must be excluded. Its scheduled departure time alone is not the departure event.";
    } else {
      decisive = obligation.find(q => q.startsWith(condition.kind === "cancel_no_alternative" ? "(i) A flight" : "(ii) A consumer"));
      explanation = "With the stated covered scope and cancellation/choice conditions, the nonrefundable airfare is due a full refund, including taxes and ancillary fees.";
    }
    const choices = obligation.slice(0, 3);
    body.rules = [...new Set([...choices, decisive,
      ...(condition.kind === "disability_change" ? [
        obligation.find(q => q.startsWith("(b) Individuals with a disability.")),
        definitions.find(q => q.startsWith("Individual with a disability")),
        ...(condition.paragraph === 1 ? [definitions.find(q => q.startsWith("Class of service means"))] : [])
      ] : []),
      ...(condition.completeChoice ? [
        definitions.find(q => q.startsWith("Significantly delayed or changed flight means")),
        obligation.find(q => q.startsWith("(ii) A consumer rejects")),
        ...(condition.kind === "structural_change" && condition.paragraph === 5 ?
          [definitions.find(q => q.startsWith("Class of service means"))] : [])
      ] : []),
      ...(["nonresponse", "compensation_nonresponse"].includes(condition.kind) ? obligation.slice(3, 9) : []),
      ...(condition.kind === "compensation_nonresponse" ? s["260.7"] : []),
      definitions.find(q => q.startsWith("Covered carrier means")),
      definitions.find(q => q.startsWith("Covered flight means")),
      s["260.3"][0]])];
    body.status = condition.eligible ? "ok" : "conditional";
    body.verdict = condition.eligible ? "Permitted" : "Conditional";
    if (condition.eligible) body.refundable = true;
    body.summary = (condition.eligible ? "Refundable. " : "Conditional. ") + explanation +
      " Decisive rule: " + decisive +
      (condition.kind === "disability_change" ? " Notification and companion rule: " +
        obligation.find(q => q.startsWith("(b) Individuals with a disability.")) : "") +
      (condition.completeChoice ? " Refund choice: " + obligation.find(q => q.startsWith("(ii) A consumer rejects")) : "") +
      " Scope: " + scope + " Source: " + source.url +
      " Decisive amendment effective: " + REFUND_REVIEW.rule_effective_date + "; current edition: " + source.edition + ".";
    body.provenance = {kind: "public_government_source", independently_verified: true,
      url: source.url, sha256: source.sha256, fetched_at: source.fetched_at, edition: source.edition,
      up_to_date_as_of: source.up_to_date_as_of, requested_conditions: condition,
      ...(condition.kind === "disability_change" ? {
        deciding_section: "14 CFR 260.6(b)(" + condition.paragraph + ")",
        notification_and_companion_section: "14 CFR 260.6(b)",
        claimant_scope: condition.claimant,
        condition_interpretation: "Explicit qualifying change, carrier notification, and reservation/travel-choice conditions; no actual passenger or reservation inference."
      } : {}),
      ...(condition.completeChoice ? {
        deciding_section: "14 CFR 260.2 significant-change definition (" +
          (condition.kind === "structural_change" ? condition.paragraph : condition.action === "arrival" ? 2 : 1) + ")",
        refund_obligation_section: "14 CFR 260.6(a)",
        choice_section: "14 CFR 260.6(a)(2)(ii)"
      } : {}),
      ...(condition.kind === "compensation_nonresponse" ? {
        deciding_section: "14 CFR 260.6(a)(2)(iii)(B)", deadline_text: condition.deadline,
        deadline_interpretation: "Source-stated date condition only; no timezone, clock-time or ticket-event inference."
      } : {}),
      original_rule_effective_date: REFUND_REVIEW.original_rule_effective_date,
      rule_effective_date: REFUND_REVIEW.rule_effective_date,
      amendment_document: REFUND_REVIEW.amendment_document,
      effective_date_source: REFUND_REVIEW.effective_date_source,
      effective_date_scope: REFUND_REVIEW.effective_date_scope,
      original_rule_document: REFUND_REVIEW.original_rule_document,
      reviewed_snapshot: {sha256: REFUND_REVIEW.sha256, fetched_at: REFUND_REVIEW.fetched_at},
      passages: parts};
  } catch {
    body.reason = "regulatory_source_unavailable_or_changed";
    body.summary = "Insufficient information. The current regulatory refund source is unavailable or changed; no refund eligibility is asserted. Scope: " + scope;
    body.provenance = {kind: "request_text", independently_verified: false, passages: parts};
  }
  return body;
}
