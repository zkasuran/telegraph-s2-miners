// SPDX-License-Identifier: MIT
// Published minimum policy conditions; no assumed carrier election or booking facts.
import {CANCEL24_REVIEW} from './cancel24_snapshot.mjs';

const TTL = 15 * 60 * 1000, FAILURE_TTL = 60 * 1000, MAX_BYTES = 262144;
const memo = new WeakMap();
const normalize = text => text.normalize('NFKC').replace(/\s+/g, ' ').trim();
const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
  .map(value => value.toString(16).padStart(2, '0')).join('');

// Exact rational minutes. Local wall-clock/calendar expressions are deliberately
// not this grammar: DST or different offsets cannot establish elapsed duration.
// A bound containing both sides of the threshold proves neither side.
function durationBound(text, threshold) {
  const match = text.match(/^(exactly|within|at most|less than|at least|more than) (\d{1,6}(?:\.\d{1,6})?) (?:elapsed )?(hours?|minutes?)$/);
  if (!match) return null;
  const [, comparison, amount, unit] = match;
  const [whole, fraction = ''] = amount.split('.');
  const denominator = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction) * (unit.startsWith('hour') ? 60n : 1n);
  const boundary = BigInt(threshold) * denominator;
  if (comparison === 'less than' && numerator === 0n) return null;
  let relation = 'undetermined';
  if (comparison === 'exactly') relation = numerator < boundary ? 'below' : numerator === boundary ? 'equal' : 'above';
  else if (['within', 'at most'].includes(comparison) && numerator <= boundary) relation = 'at_or_below';
  else if (comparison === 'less than' && numerator <= boundary) relation = 'below';
  else if (comparison === 'at least' && numerator >= boundary) relation = 'at_or_above';
  else if (comparison === 'more than' && numerator >= boundary) relation = 'above';
  return {comparison, amount, unit, relation,
    minutes_numerator: numerator.toString(), minutes_denominator: denominator.toString(),
    threshold_minutes: threshold, time_basis: 'stated elapsed duration; no local-clock or itinerary inference'};
}

export function cancellationCondition(input) {
  const value = normalize(input).toLowerCase().replace(/\bcarrier\u2019s\b/g, "carrier's");
  // Compact wording must fit the public 256-byte fare slot. These are exact
  // equivalents of the same explicit conditions, not extracted itinerary facts:
  // a direct booking is a direct reservation; one week is 7 days / 168 hours.
  // Anchor the complete question so missing payment/scope, negation, historical
  // qualifiers, third-party bookings or an extra condition remain unresolved.
  const match = value.match(/^under 14 cfr (?:§ ?)?259\.5\(b\)\(4\), is paid airfare refundable on cancellation (exactly 24 hours|within 24 hours|within twenty-four hours|more than 24 hours) after (?:a direct reservation made|direct booking) (exactly one week|one week(?: or more)?|at least one week|(?:exactly |at least )?(?:168 hours|7 days)|less than one week) before departure on a covered carrier's scheduled u\.s\. flight, with (?:the carrier's|its) (cancellation option chosen|hold option chosen|option unspecified)\?$/);
  if (!match) {
    const measured = value.match(/^under 14 cfr (?:§ ?)?259\.5\(b\)\(4\), is paid airfare refundable on cancellation (.+) after (?:a direct reservation made|direct booking) (.+) before departure on a covered carrier's scheduled u\.s\. flight, with (?:the carrier's|its) (cancellation option chosen|hold option chosen|option unspecified)\?$/);
    if (!measured) return null;
    const [, elapsed, advance, option] = measured;
    const cancellation_duration = durationBound(elapsed, 1440);
    const advance_duration = durationBound(advance, 10080);
    if (!cancellation_duration || !advance_duration) return null;
    const within_minimum_window = ['below', 'equal', 'at_or_below'].includes(cancellation_duration.relation);
    const sufficient_advance = ['equal', 'above', 'at_or_above'].includes(advance_duration.relation);
    const cancellation_option = option === 'cancellation option chosen';
    return {elapsed, advance, option, within_minimum_window, sufficient_advance, cancellation_option,
      cancellation_duration, advance_duration, eligible: within_minimum_window && sufficient_advance && cancellation_option};
  }
  const [, elapsed, advance, option] = match;
  return {elapsed, advance, option,
    within_minimum_window: elapsed !== 'more than 24 hours',
    sufficient_advance: advance !== 'less than one week',
    cancellation_option: option === 'cancellation option chosen',
    eligible: elapsed !== 'more than 24 hours' && advance !== 'less than one week' && option === 'cancellation option chosen'};
}

function decode(text) {
  return text.replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
    const n = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : Number(code);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, key) =>
    ({amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '})[key]);
}

export function extractCancellationClauses(xml) {
  const sections = {};
  for (const key of ['259.2', '259.3', '259.5']) {
    const hits = [...xml.matchAll(new RegExp('<DIV8\\b[^>]*\\bN="' + key.replace(/\./g, '\\.') + '"[^>]*>([\\s\\S]*?)<\\/DIV8>', 'g'))];
    if (hits.length !== 1) throw new Error('Cancellation section missing or ambiguous');
    sections[key] = [...hits[0][1].matchAll(/<P\b[^>]*>([\s\S]*?)<\/P>/g)]
      .map(item => normalize(decode(item[1].replace(/<[^>]*>/g, ''))));
  }
  const select = (key, prefix) => {
    const hits = sections[key].filter(q => q.startsWith(prefix));
    if (hits.length !== 1) throw new Error('Cancellation clause missing or ambiguous');
    return hits[0];
  };
  const clauses = {
    applicability: select('259.2', 'This part applies'),
    covered_carrier: select('259.3', 'Covered carrier means'),
    adoption: select('259.5', '(a)'),
    cancellation: select('259.5', '(4)')
  };
  if (JSON.stringify(clauses) !== JSON.stringify(CANCEL24_REVIEW.clauses)) {
    throw new Error('Cancellation policy or coverage changed; review required');
  }
  return clauses;
}

async function getBytes(fetcher, url) {
  const r = await fetcher(url, {redirect: 'manual', signal: AbortSignal.timeout(7000), headers: {
    'User-Agent': 'zkasuran-telegraph-s2-cancellation/1.0 (public regulatory API; cached sequential verification)'
  }});
  if (!r.ok || !r.body || Number(r.headers.get('content-length')) > MAX_BYTES) throw new Error('Cancellation source unavailable');
  const reader = r.body.getReader(), chunks = [];
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Cancellation source too large'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function verifiedCancellationRules(fetcher, cacheAPI) {
  const hit = memo.get(fetcher);
  if (hit?.pending) return hit.pending;
  const age = hit ? Date.now() - hit.at : -1;
  if (hit && age >= 0 && age < (hit.error ? FAILURE_TTL : TTL)) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  const pending = (async () => {
    try {
      const key = new Request('https://telegraph-trip.margyn.workers.dev/.well-known/cancellation-source/' + CANCEL24_REVIEW.sha256 + '-v1');
      if (cacheAPI) {
        try {
          const r = await cacheAPI.match(key);
          if (r) {
            const v = await r.json(), age = Date.now() - Date.parse(v.fetched_at);
            if (age >= 0 && age < TTL && v.review_sha256 === CANCEL24_REVIEW.sha256 &&
                /^\d{4}-\d{2}-\d{2}$/.test(v.edition) &&
                v.url === 'https://www.ecfr.gov/api/versioner/v1/full/' + v.edition + '/title-14.xml?part=259' &&
                /^[a-f0-9]{64}$/.test(v.sha256) &&
                JSON.stringify(v.clauses) === JSON.stringify(CANCEL24_REVIEW.clauses)) {
              memo.set(fetcher, {at: Date.now() - age, value: v});
              return v;
            }
          }
        } catch { /* Invalid/unavailable Cache API entry is a miss. */ }
      }
      const titles = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(
        await getBytes(fetcher, 'https://www.ecfr.gov/api/versioner/v1/titles.json')));
      const matches = titles.titles.filter(t => t.number === 14 && !t.reserved);
      if (matches.length !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(matches[0].latest_issue_date)) throw new Error('Cancellation edition unavailable');
      const edition = matches[0].latest_issue_date;
      const url = 'https://www.ecfr.gov/api/versioner/v1/full/' + edition + '/title-14.xml?part=259';
      const bytes = await getBytes(fetcher, url);
      const clauses = extractCancellationClauses(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
      const v = {clauses, edition, url, sha256: await digest(bytes), fetched_at: new Date().toISOString(),
        review_sha256: CANCEL24_REVIEW.sha256, up_to_date_as_of: matches[0].up_to_date_as_of};
      memo.set(fetcher, {at: Date.now(), value: v});
      if (cacheAPI) {
        try { await cacheAPI.put(key, new Response(JSON.stringify(v), {headers: {
          'content-type': 'application/json', 'cache-control': 'public, max-age=' + TTL / 1000
        }})); } catch { /* Cache API failure does not negate a verified source. */ }
      }
      return v;
    } catch (error) {
      memo.set(fetcher, {at: Date.now(), error: error.message});
      throw error;
    }
  })();
  memo.set(fetcher, {at: 0, pending});
  return pending;
}

export async function regulatoryCancellation(parts, fare, fetcher, cacheAPI) {
  const condition = cancellationCondition(fare);
  if (!condition || !parts.every(p => normalize(p.text) === normalize(fare))) return null;
  const scope = '14 CFR 259.5(b)(4) minimum cancellation policy for a direct paid reservation on a covered carrier\'s scheduled U.S. flight. The carrier\'s cancellation option must be chosen rather than its unpaid-hold option. Policy-condition check, not independent verification of a booking, its timing or a carrier\'s plan election.';
  const body = {intent: 'FARE_RULE_VERIFY_GENERAL', fare, scope, as_of: new Date().toISOString(),
    requested_rule: 'regulatory_cancellation', rules: [], verdict: 'Insufficient information', status: 'insufficient_information'};
  try {
    const source = await verifiedCancellationRules(fetcher, cacheAPI);
    const decisive = source.clauses.cancellation;
    const explanation = condition.eligible ?
      'The stated cancellation is within the minimum twenty-four-hour window, including equality, and the reservation meets the one-week advance boundary. With the stated cancellation election, cancellation is without penalty and the paid airfare is refundable.' :
      !condition.cancellation_option ?
        'The regulation allows either an unpaid hold or cancellation without penalty. An unspecified election or the hold option does not establish refundability of a paid ticket.' :
      condition.advance_duration && !condition.sufficient_advance ?
        'The stated advance-duration bound does not establish one week or more before departure. No refund eligibility follows from this minimum rule alone.' :
      !condition.sufficient_advance ?
        'The stated reservation was made less than one week before departure, so this minimum cancellation protection is not established. A more generous carrier rule or another refund ground may apply.' :
      condition.cancellation_duration && !condition.within_minimum_window ?
        'The stated cancellation-duration bound does not establish cancellation within twenty-four hours. The rule provides at least twenty-four hours; a longer carrier window or another refund ground may apply.' :
        'More than twenty-four hours exceeds the minimum protected cancellation window. The rule says at least twenty-four hours; a longer carrier window or another refund ground may apply, so global nonrefundability does not follow.';
    body.rules = Object.values(source.clauses);
    body.status = condition.eligible ? 'ok' : 'conditional';
    body.verdict = condition.eligible ? 'Permitted' : 'Conditional';
    if (condition.eligible) body.refundable = true;
    body.summary = (condition.eligible ? 'Refundable. ' : 'Conditional. ') + explanation +
      ' Decisive rule: ' + decisive + ' Scope: ' + scope + ' Source: ' + source.url +
      ' Decisive provision effective: ' + CANCEL24_REVIEW.rule_effective_date + '; current edition: ' + source.edition + '.';
    body.provenance = {kind: 'public_government_source', independently_verified: true,
      url: source.url, sha256: source.sha256, fetched_at: source.fetched_at, edition: source.edition,
      up_to_date_as_of: source.up_to_date_as_of, deciding_section: '14 CFR 259.5(b)(4)',
      rule_effective_date: CANCEL24_REVIEW.rule_effective_date,
      effective_date_source: CANCEL24_REVIEW.effective_date_source,
      effective_date_text: CANCEL24_REVIEW.effective_date_text,
      original_document: CANCEL24_REVIEW.original_document, delay_document: CANCEL24_REVIEW.delay_document,
      deadline_text: decisive, requested_conditions: condition, passages: parts,
      reviewed_snapshot: {sha256: CANCEL24_REVIEW.sha256, fetched_at: CANCEL24_REVIEW.fetched_at}};
  } catch {
    body.reason = 'cancellation_source_unavailable_or_changed';
    body.summary = 'Insufficient information. The current cancellation source is unavailable or changed; no refund eligibility is asserted. Scope: ' + scope;
    body.provenance = {kind: 'request_text', independently_verified: false, passages: parts};
  }
  return body;
}
