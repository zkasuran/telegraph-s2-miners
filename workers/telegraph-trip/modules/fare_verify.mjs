// SPDX-License-Identifier: MIT
// No generative model or inferred airline policy. GSA prose: U.S. government work.
import {GSA_ROWS, GSA_REVIEW} from "./gsa_snapshot.mjs";
import {GSA_ALIASES} from "./gsa_aliases.mjs";
import {GSA_COMPARISON, GSA_COMPARISON_REVIEW} from "./gsa_comparison.mjs";
import {verifiedChangeRules} from "./gsa_change_rules.mjs";
import {regulatoryRefund} from "./refund_rules.mjs";
import {regulatoryCancellation} from "./cancel24_rules.mjs";

const SOURCE = "https://www.gsa.gov/travel/air-travel-city-pair-program/government-airfare-types";
const MAX_INPUT_BYTES = 8000;
const MAX_SOURCE_BYTES = 262144;
const TTL = 15 * 60 * 1000;
const FAILURE_TTL = 60 * 1000;
const sourceCache = new WeakMap();
const KEYS = ["fare", "rules", "policy", "question", "query", "q", "text", "input", "content",
  "description", "scenario", "claim", "message", "details"];
const normalize = text => text.normalize("NFKC").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim();
const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
  .map(value => value.toString(16).padStart(2, "0")).join("");

// Questions must ask only refundability of one explicitly scoped GSA category.
// Extracting a name does not establish its policy: the live source gate below does.
// The whole expression is anchored; negation, dates, conditions and comparisons
// are not stripped or answered as unconditional category questions.
function gsaRefundIdentifier(input) {
  let value = normalize(input).toUpperCase();
  if (GSA_ROWS.some(row => row.fare_code === value)) return {code: value, kind: "exact_code"};
  // Keep the same complete, explicitly scoped category identifier when the
  // refund predicate is plural or uses "a refundable fare". No conditions,
  // negations, alternatives or other actions are removed from the question.
  // A plural passive question asks the same category-level refundability.
  // Remove only its grammatical "fares" suffix inside the anchored question;
  // the remaining subject still must match an explicitly scoped identifier.
  const inquiry = value.match(/^(?:IS (?:THE )?(.+?) (?:REFUNDABLE|A REFUNDABLE FARE)|ARE (?:THE )?(.+?) FARES REFUNDABLE|CAN (?:THE )?(.+?)(?: FARES)? BE REFUNDED)\??$/);
  if (inquiry) value = inquiry[1] || inquiry[2] || inquiry[3];
  const match = value.match(/^(?:GSA(?: CITY[- ]PAIR(?: PROGRAM)?)?|CITY[- ]PAIR PROGRAM)\s+(?:(?:FARE CODE|FARE|CODE|CATEGORY)\s*[:=-]?\s*)?(_CA|YCA|_CN|_CP|_CB)(?:\s+(?:FARE|CATEGORY))?[.?]?$/);
  if (match) return {code: match[1], kind: inquiry ? "explicit_GSA_refund_question" : "explicit_GSA_category"};
  // Exact published descriptions are identifiers only within explicit GSA scope.
   // Accept the reviewed table's first sentence or complete description. For
   // _CN the complete identifier includes the published no-awards qualification;
   // it is not an arbitrary dated request. The live source gate checks both.
   const scoped = value.match(/^(?:GSA(?: CITY[- ]PAIR(?: PROGRAM)?)?|CITY[- ]PAIR PROGRAM)\s+(.+?)[.?]?$/);
   if (!scoped) return null;
   // A code followed by its exact published description is one identifier,
   // not a generic code with arbitrary trailing policy or itinerary text.
   // Require the complete reviewed association, including _CN's qualification;
   // the existing live gate independently checks the code, boolean and wording.
   const association = GSA_ROWS.find(row =>
     normalize(row.fare_code + " " + row.description.replace(/\.$/, "")).toUpperCase() === scoped[1]);
   if (association) return {code: association.fare_code,
     kind: inquiry ? "explicit_GSA_code_description_refund_question" : "explicit_GSA_code_description"};
   // The complete published comparison header is also an exact identifier.
   // Its "or" joins a reviewed name/code equivalence, not arbitrary alternatives.
   const alias = GSA_ALIASES.find(item => [item.name, item.header_text]
     .some(text => normalize(text).toUpperCase() === scoped[1]));
   if (alias) return {code: alias.fare_code,
     kind: inquiry ? "explicit_GSA_comparison_name_refund_question" : "explicit_GSA_comparison_name"};
   const rows = GSA_ROWS.filter(row => [row.description.split(/\.\s/)[0], row.description]
     .some(text => normalize(text.replace(/\.$/, "")).toUpperCase() === scoped[1]));
  return rows.length === 1 ? {code: rows[0].fare_code,
    kind: inquiry ? "explicit_GSA_description_refund_question" : "explicit_GSA_description"} : null;
}

// Resolve a change-fee question's complete, explicitly GSA-scoped subject through
// the same reviewed category parser. Do not strip itinerary facts, dates, claims,
// negation or conditions, and do not interpret a bare airline-like code as GSA.
// Recognition selects the lookup only; live source checks still establish facts.
function gsaIdentifier(input) {
  const existing = gsaRefundIdentifier(input);
  if (existing) return existing;
  const value = normalize(input).toUpperCase();
  // Two requested properties still describe one category. Resolve the entire
  // subject, not words extracted from an itinerary, comparison or conditional.
  const compound = value.match(/^IS (.+?) REFUNDABLE,? AND WHAT IS THE (?:AIRLINE )?CHANGE FEE\??$/) ||
    value.match(/^ARE (.+?) FARES REFUNDABLE,? AND WHAT IS THE (?:AIRLINE )?CHANGE FEE\??$/) ||
    value.match(/^WHAT ARE THE REFUNDABILITY AND (?:AIRLINE )?CHANGE FEE FOR (.+?)\??$/);
  if (compound) {
    const subject = gsaRefundIdentifier(compound[1]);
    if (!subject || subject.kind === "exact_code" || subject.kind.includes("question")) return null;
    return {code: subject.code, kind: "explicit_GSA_refund_and_change_fee_question",
      requested_rule: "refund_and_change_fee"};
  }
  const question = value.match(/^WHAT IS THE (?:AIRLINE )?CHANGE FEE FOR (.+?)\??$/) ||
    value.match(/^DOES (.+?) HAVE (?:AN? )?(?:AIRLINE )?CHANGE FEES?\??$/) ||
    value.match(/^DO (.+?) FARES HAVE (?:AIRLINE )?CHANGE FEES?\??$/);
  if (!question) return null;
  const subject = gsaRefundIdentifier(question[1]);
  // Nested refund questions are not category names, even if the inner parser
  // recognizes them. Keep exact names/code-description associations intact.
  if (!subject || subject.kind === "exact_code" || subject.kind.includes("question")) return null;
  return {code: subject.code, kind: "explicit_GSA_change_fee_question", requested_rule: "change_fee"};
}

export function gsaCode(input) {
  return gsaIdentifier(input)?.code || null;
}

function decodeHTML(text) {
  return text.replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
    const value = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "";
  }).replace(/&(nbsp|amp|lt|gt|quot|apos);/g, (_, key) =>
    ({nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'"})[key]);
}

export function extractGSARows(html) {
  const tables = [...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)];
  const candidates = tables.filter(match => /Refundable/.test(match[1]) && /Fare code/.test(match[1]));
  if (candidates.length !== 1) throw new Error("GSA refundability table missing or ambiguous");
   const table = candidates[0];
   const text = value => normalize(decodeHTML(value.replace(/<[^>]+>/g, "")));
   // A name is usable only when the live comparison header still associates it
   // with the reviewed code. A matching refund table alone is insufficient.
   const comparison = tables.filter(match => {
     const first = match[1].match(/<th\b[^>]*>([\s\S]*?)<\/th>/i);
     return first && text(first[1]) === "Feature";
   });
   if (comparison.length !== 1) throw new Error("GSA comparison table missing or ambiguous");
   const thead = comparison[0][1].match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
   const headers = [...(thead?.[1] || "").matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(match => text(match[1]));
    if (JSON.stringify(headers) !== JSON.stringify(["Feature", ...GSA_ALIASES.map(item => item.header_text)])) {
      throw new Error("GSA comparison name/code association changed; review required");
    }
    // A category's booking rule must remain attached to its own live column.
    // Header-only verification cannot detect changed, missing or swapped rules.
    const tbody = comparison[0][1].match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
    if (!tbody) throw new Error("GSA comparison body missing");
    const features = [];
    for (const match of tbody[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...match[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)]
        .map(cell => text(cell[1]));
      if (cells.length !== 3) throw new Error("GSA comparison column count changed");
      features.push({feature: cells[0], values: Object.fromEntries(
        GSA_ALIASES.map((alias, index) => [alias.fare_code, cells[index + 1]]))});
    }
    if (JSON.stringify(features) !== JSON.stringify(GSA_COMPARISON)) {
      throw new Error("GSA comparison category rules changed; review required");
    }
  // Bind the note to its superscript and row-spanned fare-type cell. Finding
  // approval words elsewhere on the page must never qualify as verification.
  const footnote = html.slice(table.index + table[0].length)
    .match(/^\s*<p\b[^>]*>\s*<sup\b[^>]*>(\d+)<\/sup>([\s\S]*?)<\/p>/i);
  const rows = [];
  let groupRemaining = 0, groupNote = null;
  for (const match of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const rawCells = [...match[1].matchAll(/<(?:td|th)\b[^>]*>([\s\S]*?)<\/(?:td|th)>/gi)];
    const cells = rawCells.map(cell => text(cell[1]));
    const index = cells.findIndex(cell => GSA_ROWS.some(row => row.fare_code === cell));
    if (index < 0) continue;
    if (index === 1) {
      if (groupRemaining) throw new Error("GSA fare-type grouping changed");
      const span = rawCells[0][0].match(/\browspan\s*=\s*["']?(\d+)/i);
      groupRemaining = span ? Number(span[1]) : 1;
      const notes = [...rawCells[0][1].matchAll(/<sup\b[^>]*>(\d+)<\/sup>/gi)];
      if (notes.length > 1 || groupRemaining < 1) throw new Error("GSA fare-type notes changed");
      groupNote = notes[0]?.[1] || null;
    } else if (index !== 0 || groupRemaining < 1) {
      throw new Error("GSA fare-type grouping missing");
    }
    const [fare_code, answer, description] = cells.slice(index, index + 3);
    if (!["Yes", "No"].includes(answer) || !description) throw new Error("GSA table changed");
    const row = {fare_code, refundable: answer === "Yes", description};
    if (groupNote) {
      if (!footnote || footnote[1] !== groupNote || !text(footnote[2])) throw new Error("GSA booking footnote missing");
      row.booking_rules = [text(footnote[2])];
    }
    rows.push(row);
    groupRemaining--;
  }
  // Review gate includes note wording and which fare categories it qualifies.
  if (groupRemaining || JSON.stringify(rows) !== JSON.stringify(GSA_ROWS)) throw new Error("GSA policy changed; review required");
  return rows;
}

async function fetchGSA(fetcher, persistentCache) {
  const hit = sourceCache.get(fetcher);
  if (hit && Date.now() - hit.at < (hit.error ? FAILURE_TTL : TTL)) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  if (hit?.pending) return hit.pending;
  const pending = (async () => {
    try {
       const cacheKey = new Request("https://telegraph-trip.margyn.workers.dev/.well-known/fare-source/" + GSA_REVIEW.sha256 + "-comparison-v1-" + GSA_COMPARISON_REVIEW.sha256);
      if (persistentCache) {
        try {
          const cached = await persistentCache.match(cacheKey);
          if (cached) {
            const value = await cached.json();
            const age = Date.now() - Date.parse(value.fetched_at);
            if (age >= 0 && age < TTL && value.url === SOURCE && /^[a-f0-9]{64}$/.test(value.sha256) &&
                 JSON.stringify(value.rows) === JSON.stringify(GSA_ROWS) &&
                  JSON.stringify(value.aliases) === JSON.stringify(GSA_ALIASES) &&
                  JSON.stringify(value.comparison) === JSON.stringify(GSA_COMPARISON) &&
                  value.comparison_review?.sha256 === GSA_COMPARISON_REVIEW.sha256 &&
                 value.reviewed_snapshot?.sha256 === GSA_REVIEW.sha256) {
              sourceCache.set(fetcher, {at: Date.now() - age, value});
              return value;
            }
          }
        } catch { /* A cache failure is a miss, not a fabricated policy. */ }
      }
      const response = await fetcher(SOURCE, {redirect: "manual", signal: AbortSignal.timeout(7000),
        headers: {"User-Agent": "zkasuran-telegraph-s2-fare/2.0 (GSA public-domain fare verification; cached sequential lookup)"}});
      if (!response.ok || !response.body || Number(response.headers.get("content-length")) > MAX_SOURCE_BYTES) {
        throw new Error("GSA source unavailable");
      }
      const reader = response.body.getReader(), chunks = [];
      let size = 0;
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_SOURCE_BYTES) { await reader.cancel(); throw new Error("GSA source too large"); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const rows = extractGSARows(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
        const value = {rows, aliases: GSA_ALIASES, comparison: GSA_COMPARISON, comparison_review: GSA_COMPARISON_REVIEW,
          url: SOURCE, sha256: await digest(bytes), fetched_at: new Date().toISOString(),
        reviewed_snapshot: GSA_REVIEW};
      sourceCache.set(fetcher, {at: Date.now(), value});
      if (persistentCache) {
        try {
          await persistentCache.put(cacheKey, new Response(JSON.stringify(value), {headers: {
            "content-type": "application/json", "cache-control": "public, max-age=" + TTL / 1000
          }}));
        } catch { /* Source verification remains usable when cache writes fail. */ }
      }
      return value;
    } catch (error) {
      sourceCache.set(fetcher, {at: Date.now(), error: error.message});
      throw error;
    }
  })();
  sourceCache.set(fetcher, {at: 0, pending});
  return pending;
}

function fareFragments(text) {
  const tokens = text.split(/((?<=[.!?;])\s+|[\r\n]+)/);
  const result = [];
  for (let i = 0; i < tokens.length; i += 2) {
    const fragment = tokens[i], gap = tokens[i + 1];
    if (/^(?:if|only if|unless)\b[^:]*:\s*$/i.test(fragment.trim()) && /^(?:\r\n|\r|\n)$/.test(gap || '') && tokens[i + 2]?.trim()) {
      result.push(fragment + gap + tokens[i + 2]);
      i += 2;
    } else result.push(fragment);
  }
  return result;
}

export function explicitRules(input, fields = [input]) {
  const hits = [], feeHits = [], chargedFee = [], unresolved = [];
  for (const fragment of fields.flatMap(fareFragments)) {
    const original = fragment.trim();
    const statement = normalize(original).toLowerCase().replace(/\b(?:isn|aren|can)\u2019t\b/g, value => value.replace('\u2019', "'"));
    if (!statement || /\?/.test(statement) || /^(?:are|is|can|could|does|do|will|would|should|whether)\b/.test(statement)) continue;
    // Conditions and purchase requirements do not establish a ticket's actual
    // refundability. In particular, "must be a refundable fare" is a directive,
    // not proof that the ticket being checked satisfies that requirement.
    const directive = /\b(?:must|should|shall|required|requirement|need to|needs to)\b/.test(statement) || /^(?:buy|purchase|select|choose|book)\b/.test(statement);
    const conditional = /\b(?:if|unless|except|may|might|could|such as|for example|whether|subject to|depending|within|before|after|until|only|provided|not all|not necessarily|not guaranteed)\b/.test(statement);
    if (directive || conditional) {
      if (/\bchange fees?\b/.test(statement) && /[\r\n]/.test(original))
        unresolved.push({quote: original, reason: "conditional_change_fee"});
      if (/\b(?:refundable|refunds?)\b/.test(statement)) unresolved.push({quote: original,
        reason: directive ? "purchase_requirement_not_ticket_characteristic" : "conditional_refund_rule"});
      continue;
    }
    const charge = /^(?:(?:the|a|an) )?(?:airline )?change fee is (?:[a-z]{3} |[$€£]\s*)?(\d{1,9}(?:\.\d{1,6})?)[.!]?$/.exec(statement);
    if ((charge && /[1-9]/.test(charge[1])) || /^(?:(?:a|an|the) )?(?:airline )?change fees? (?:apply|applies|is charged|are charged)[.!]?$/.test(statement)) chargedFee.push(original);
    if (/\b(?:not|never)\s+(?:non[- ]?refundable|not refundable)\b/.test(statement)) continue;
    // A complete quantified denial contains a permission substring, but it is
    // negative evidence. The conditional and directive guards above still win.
    if (/^no refunds?(?: (?:is|are))? (?:allowed|permitted)[.!]?$/.test(statement)) {
      hits.push({refundable: false, quote: original});
      continue;
    }
    // Only complete passive clauses refer to the ticket or fare itself.
    const passive = /^(?:the|this|that) (?:fare|ticket)(?:s)? (can|cannot|can not|can't) be refunded[.!]?$/.exec(statement);
    if (passive) {
      hits.push({refundable: passive[1] === "can", quote: original});
      continue;
    }
    // A complete denial with an article is not the positive "refundable ticket"
    // subphrase. Add it to the same conflict handling as the other refund clauses.
    if (/^(?:(?:it|this|that)|(?:the|this|that) (?:fare|ticket)(?:s)?) (?:is not|are not|isn't|aren't) (?:(?:a|an) )?refundable (?:fare|ticket)s?[.!]?$/.test(statement)) {
      hits.push({refundable: false, quote: original});
      continue;
    }
    const negative = /\b(?:non[- ]?refundable|not refundable)\s+(?:fare|ticket)s?\b|\b(?:fare|ticket)s?\s+(?:(?:is|are)\s+)?(?:non[- ]?refundable|not refundable)\b|\brefunds?\s+(?:is |are )?(?:not permitted|not allowed|prohibited)\b|^(?:non[- ]?refundable|not refundable)[.!]?$/.test(statement);
    const positive = /\b(?<!non-)(?<!non )(?<!not )(?<!non)refundable\s+(?:fare|ticket)s?\b|\b(?:fare|ticket)s?\s+(?:(?:is|are)\s+)?(?:also )?(?:fully )?refundable\b|\brefunds?\s+(?:is |are )?(?:permitted|allowed)\b|^(?:fully )?refundable[.!]?$/.test(statement);
    // Preserve both conflicting assertions rather than dropping the fragment:
    // otherwise a separate positive clause or GSA lookup could override it.
    if (negative && positive) {
      hits.push({refundable: false, quote: original}, {refundable: true, quote: original});
      continue;
    }
    if (negative || positive) hits.push({refundable: positive, quote: original});
    if (/\b(?:no|zero) change fees?\b/.test(statement) &&
        !/\b(?:not|never)\s+(?:no|zero) change fees?\b/.test(statement)) feeHits.push(original);
  }
  const states = new Set(hits.map(hit => hit.refundable));
  return {refundable: states.size === 1 ? hits[0].refundable : undefined,
          quotes: [...new Set([...hits.map(hit => hit.quote), ...unresolved.map(item => item.quote)])],
          conflict: states.size > 1, feeQuotes: feeHits, feeConflict: feeHits.length > 0 && chargedFee.length > 0, unresolved};
}

// Rule extraction and rule retention are separate: a fee exception, deadline,
// or dated source heading is still useful text even when it proves no refund
// boolean. Keep complete supplied paragraphs so sentence splitting cannot drop
// the issuer/agent distinction or turn an exception into an unconditional rule.
// These passages remain request text, not independently verified live policy.
// Ticketing/cancellation deadlines, rebooking exclusions and itinerary scope
// often contain neither "refund" nor "fee". Routing context also distinguishes
// official and personal itinerary legs. Retain these passages as context as well;
// these words do not establish a refund boolean or a numerical change fee.
export function retainedRuleContext(input) {
  const retained = [];
  let activeContext = false;
  for (const line of input.split(/\r?\n/)) {
    // A complete published paragraph can be followed by its question on the
    // same line. Keep that paragraph intact, including every exception. Only
    // detach a terminal interrogative after a completed statement; this neither
    // extracts a policy value nor removes qualifications from a category name.
    // The question can also precede its source paragraph on the same line.
    // Detach only a complete leading interrogative followed by more text;
    // never strip a declaration, condition or an identifier's trailing facts.
    // This affects retention only: explicitRules still examines the full input,
    // and source verification / fare identification use the untouched request.
    // Dotted abbreviations (U.S., p.m., a.m.) are not completed statements.
    // Permit only contiguous dotted-letter abbreviations inside the leading
    // question, retaining the existing full-stop/semicolon boundary elsewhere.
    // Timing questions use the same complete-question boundary as other actions.
    // Neither stripping a question nor retaining its following rule determines
    // a deadline's timezone, eligibility, fee or refund boolean.
    const text = line.trim()
      .replace(/^(?:what|how|which|when|are|is|can|could|does|do|will|would|should)\b(?:[^.!?;]|\b(?:[a-z]\.){2,})*\?\s+(?=\S)/i, "")
      .replace(/(?<=[.!;])\s+(?:what|how|which|when|are|is|can|could|does|do|will|would|should)\b[^?]*\?$/i, "");
    if (!text || gsaIdentifier(text) || /\?/.test(text) ||
        /^(?:are|is|can|could|does|do|will|would|should|whether)\b/i.test(text)) {
      activeContext = false;
      continue;
    }
    // Published refund rules often place thresholds and exceptions in numbered
    // children with no refund/fare keyword of their own. Keep a contiguous list
    // attached to its supplied rule, but stop at a blank, question, identifier
    // or unrelated unnumbered paragraph. This is retention, not eligibility.
    const rule = /\b(?:refundable|refunds?|fees?|penalt(?:y|ies)|charges?|fares?|tickets?|ticketing|ticketed|reservations?|(?:auto-)?cancel(?:led|ed|lations?|ations?)|rebook(?:ing|ed)?|departure|itinerar(?:y|ies)|routes?|routing|effective date|fiscal year|FY\s+\d{4}|travel (?:credits?|vouchers?)|(?:implementation|compliance) periods?)\b/i.test(text) ||
      /\brule\s+(?:is|becomes?|will become)\s+effective\b/i.test(text) ||
      /^\(\d{2}-\d{2}-\d{4}\)$/.test(text);
    const child = /^\((?:\d+|[a-z]|[ivxlcdm]+)\)(?:\s|$)/i.test(text);
    activeContext = rule || (activeContext && child);
    if (activeContext) retained.push(text);
  }
  return [...new Set(retained)];
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "access-control-allow-origin": "*"
  }});
}

export async function canonicalFare(request, fetcher = fetch, persistentCache = globalThis.caches?.default) {
  const url = new URL(request.url);
  if (url.pathname.replace(/\/+$/, "") !== "/fare-rule-verify") return null;
  if (request.method === "OPTIONS") return new Response(null, {status: 204, headers: {
    "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS"
  }});
  if (request.method !== "GET") return response({error: "method_not_allowed"}, 405);
  const parts = [];
  for (const key of KEYS) {
    if (url.searchParams.getAll(key).length > 1) return response({error: "duplicate_parameter", parameter: key}, 400);
    const value = url.searchParams.get(key)?.trim();
    if (value) parts.push({parameter: key, text: value});
  }
  const subject = parts.map(part => part.text).join("\n");
  if (new TextEncoder().encode(subject).byteLength > MAX_INPUT_BYTES) return response({error: "input_too_large"}, 400);
  const fare = parts.find(part => part.parameter === "fare")?.text || parts[0]?.text || "";
  const regulatory = await regulatoryRefund(parts, fare, fetcher, persistentCache);
  if (regulatory) return response(regulatory);
  const cancellation = await regulatoryCancellation(parts, fare, fetcher, persistentCache);
  if (cancellation) return response(cancellation);
  const parsed = explicitRules(subject, parts.map(part => part.text));
  let refundable = parsed.refundable;
  let quotes = parsed.quotes;
  let changeRules, changeRulesError;
  let provenance = {kind: "request_text", passages: parts, independently_verified: false};
  let scope = "Explicit statements supplied in this request; not an independent verification of a carrier's policy.";
   let error = parsed.conflict ? "conflicting_refund_rules" :
     refundable === undefined ? parsed.unresolved.find(x => x.reason !== "conditional_change_fee")?.reason || null : null;
   const identifier = gsaIdentifier(fare);
   const code = identifier?.code;
   // All advertised input aliases describe the same fare check. A primary
   // `fare` must not silently override a different expressly named category
   // in `query`, `question` or another retained passage. Recognition here is
   // only subject consistency; it does not establish any live policy value.
   const identifiers = parts.flatMap(part => {
     const match = gsaIdentifier(part.text);
      return match ? [{parameter: part.parameter, text: part.text, fare_code: match.code,
        ...(match.requested_rule ? {requested_rule: match.requested_rule} : {})}] : [];
   });
   if (new Set(identifiers.map(item => item.fare_code)).size > 1) {
     refundable = undefined;
     error = "conflicting_fare_identifiers";
     provenance = {...provenance, fare_identifiers: identifiers};
     scope = "Multiple different GSA fare-code categories were supplied. Specify one fare category; no single ticket-refund rule was established.";
   } else if (GSA_ROWS.some(row => row.fare_code === code)) {
    try {
      const source = await fetchGSA(fetcher, persistentCache);
      const row = source.rows.find(item => item.fare_code === code);
        provenance = {kind: "public_government_source", ...source, rows: undefined, aliases: undefined,
          comparison: undefined, comparison_review: undefined,
          fare_code: code, table_refundable: row.refundable ? "Yes" : "No",
          identifier_text: fare, identifier_kind: identifier.kind};
       const comparisonRules = source.comparison.filter(item => Object.hasOwn(item.values, code))
         .map(item => item.feature + ": " + item.values[code]);
      scope = "GSA City Pair Program fare-code category; not a carrier-specific fare or confirmation of seat availability.";
      if (parsed.conflict || (refundable !== undefined && refundable !== row.refundable)) {
        refundable = undefined;
        error = "supplied_rules_disagree_with_GSA";
      } else {
         refundable = row.refundable;
         quotes = [row.description, ...(row.booking_rules || []), ...comparisonRules, ...quotes];
          if (comparisonRules.length) provenance.comparison_review = source.comparison_review;
          // Only unambiguous, category-only economy requests receive a source
          // supplement. An arbitrary claim, itinerary or supplied fee condition
          // is not silently interpreted as satisfying contractual change rules.
          if (["_CA", "YCA"].includes(code) && identifiers.length === parts.length) {
            try {
              changeRules = await verifiedChangeRules(fetcher, persistentCache);
              quotes.push(changeRules.sources[0].blocks.find(text => /^No change fees\b/.test(text)),
                ...changeRules.sources[1].blocks);
              provenance.change_rules = changeRules;
            } catch {
              // Fee-source failure must not discard a separately verified
              // refund boolean or turn an unknown fee into zero.
              changeRulesError = "source_unavailable_or_changed";
            }
          }
      }
    } catch {
      // Never serve a stale review snapshot as current policy if its source fails.
      refundable = undefined;
      error = "source_unavailable_or_changed";
    }
  }
  // Include the supplied qualifications and fee clauses in both answer paths
  // before serializing the summary used by the legacy registered YAML. Retaining
  // dates never establishes ticket-date applicability or historical fare rules.
  const scopedFeeLines = new Set(parsed.unresolved.filter(x => x.reason === "conditional_change_fee")
    .flatMap(x => x.quote.split(/\r\n|\r|\n/).map(x => x.trim()).filter(x => !parsed.feeQuotes.includes(x))));
  const context = retainedRuleContext(subject).filter(x => !scopedFeeLines.has(x));
  quotes = [...new Set([...quotes.filter(quote => !context.some(text => text.includes(quote))),
    ...context, ...parsed.feeQuotes.filter(quote => !context.some(text => text.includes(quote)))])];
   const feeOnly = identifiers.some(item => item.requested_rule === "change_fee");
   const compoundQuestion = identifiers.some(item => item.requested_rule === "refund_and_change_fee");
   const feeQuestion = feeOnly || compoundQuestion;
  const body = {intent: "FARE_RULE_VERIFY_GENERAL", fare, rules: quotes,
    verdict: refundable === true ? "Permitted" : refundable === false ? "Not permitted" : "Insufficient information",
    summary: refundable !== undefined ? (refundable ? "Refundable. " : "Non-refundable. ") + quotes.join(" ") + " Scope: " + scope :
       "Insufficient information. No unambiguous ticket-refund rule was established. " + quotes.join(" ") + " Scope: " + scope,
    status: refundable === undefined ? "insufficient_information" : "ok", scope, provenance,
    as_of: new Date().toISOString()};
  if (refundable !== undefined) body.refundable = refundable;
   if ((parsed.feeQuotes.length && !parsed.feeConflict) || changeRules) {
     body.change_fee = 0;
   }
   if (changeRules) {
     body.change_fee_scope = "GSA CPP airline change fee for an economy category; excludes fare differences and travel-agent/TMC transaction charges.";
      if (!feeQuestion) body.summary += " Change fee: 0. Scope: " + body.change_fee_scope;
   }
   if (parsed.feeConflict) {
     body.request_change_fee_status = "conflicting_request_text";
     body.summary += " Supplied statements disagree on the change fee; they do not establish an amount.";
   }
    if (changeRulesError) body.change_rules_status = changeRulesError;
   if (error) body.reason = error;
    if (feeQuestion) {
      body.requested_rule = compoundQuestion ? "refund_and_change_fee" : "change_fee";
     // A known refund boolean does not answer a question about a change fee.
     // Lead the legacy graded summary with the requested property, including its
     // scope; unavailable fee evidence must not be reported as a successful check.
      if (changeRules) {
        body.summary = (compoundQuestion ? "Refundable. " : "") +
          "Airline change fee: 0. Scope: " + body.change_fee_scope + " " + body.summary;
     } else {
       body.verdict = "Insufficient information";
       body.status = "insufficient_information";
       body.summary = "Insufficient information. The airline change-fee amount for this request has not been independently verified. " + body.summary;
       body.reason ||= changeRulesError || "change_fee_not_verified";
     }
   }
   return response(body);
}
