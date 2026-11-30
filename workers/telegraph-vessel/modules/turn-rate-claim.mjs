// Compare the decoded signed AIS report, never physical turn-rate measurements.
// Fintraffic VesselLocationPropertiesJsonV1.rot and GPSD's Class A ROT section
// agree on sign(code) * (abs(code)/4.733)^2 for ordinary codes -126..126.
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
const UNIT_SOURCE = 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8';
const relations = {
  'greater than': '>', above: '>', '>': '>',
  'at least': '>=', 'greater than or equal to': '>=', '>=': '>=',
  'less than': '<', below: '<', '<': '<',
  'at most': '<=', 'less than or equal to': '<=', '<=': '<=',
  'equal to': '==', equals: '==', '==': '==', '=': '=='
};
export function parseTurnRateQuestion(raw, answer) {
  const ids = [`(?:MMSI\\s*[:#]?\\s*)?${answer.mmsi}`];
  if (answer.imo) ids.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    ids.push(`(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  if (answer.call_sign) ids.push(`call[\\s-]*sign\\s*[:=#]?\\s*${escape(answer.call_sign)}`);
  const id = `(?:(?:the\\s+)?(?:vessel|ship|MV|MS)\\s+)?(?:${ids.join('|')})`;
  // Only a reported-field proposition with one complete resolved identity.
  // No qualifiers or additional predicates can be removed by this grammar.
  const subject = `(?:does\\s+${id}\\s+(?:currently\\s+)?report|${id}\\s+(?:currently\\s+)?reports)`;
  const field = '(?:a\\s+)?(?:(?:AIS|source|self)[ -]reported\\s+|reported\\s+)?(?:signed\\s+)?(?:rate of turn|ROT)';
  const relation = '(greater than or equal to|less than or equal to|greater than|less than|at least|at most|equal to|equals|above|below|>=|<=|==|>|<|=)';
  const unit = '(degrees?|deg|°|radians?|rad)\\s*(?:per\\s+|/\\s*)(seconds?|secs?|s|minutes?|mins?|min|hours?|hrs?|h)';
  const text = String(raw || '').replace(/^\s*(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/i, '');
  const re = new RegExp(`^\\s*${subject}\\s+${field}\\s+(not\\s+)?${relation}\\s+([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*${unit}(?:\\s+(?:now|currently|according to AIS))?\\s*[?.!]*\\s*$`, 'i');
  const match = text.match(re);
  if (!match) return null;
  const threshold = Number(match[3]);
  if (!Number.isFinite(threshold)) return null;
  const predicate = {threshold, comparison: relations[match[2].toLowerCase()], negated: Boolean(match[1]), request_text: String(raw)};
  const radians = /^rad/i.test(match[4]);
  const period = /^(?:s|sec|second)/i.test(match[5]) ? 'second' : /^h/i.test(match[5]) ? 'hour' : 'minute';
  // Retain the established degrees/minute claim and answer byte-for-byte.
  if (!radians && period === 'minute') return predicate;
  return {...predicate, requested_unit: `${radians ? 'radians' : 'degrees'}/${period}`,
    conversion_factor: (radians ? Math.PI / 180 : 1) * (period === 'second' ? 1 / 60 : period === 'hour' ? 60 : 1)};
}
export function assessTurnRate(answer, predicate) {
  const code = answer.raw_ais?.rot;
  const available = Number.isInteger(code) && code >= -126 && code <= 126;
  const decoded = available ? Math.sign(code) * (Math.abs(code) / 4.733) ** 2 : null;
  // Require the existing normalization to agree; do not override unknown data.
  const reported = available && answer.rate_of_turn_encoding === 'sensor_encoded' &&
    answer.rate_of_turn_deg_per_min === decoded ? decoded : null;
  const observed = reported == null ? null : reported * (predicate.conversion_factor ?? 1);
  const unit = predicate.requested_unit || 'degrees/minute';
  const compare = {'>': (a,b) => a>b, '>=': (a,b) => a>=b, '<': (a,b) => a<b,
    '<=': (a,b) => a<=b, '==': (a,b) => a===b}[predicate.comparison];
  let matches = observed == null ? null : compare(observed, predicate.threshold);
  if (matches != null && predicate.negated) matches = !matches;
  const current = answer.freshness === 'fresh';
  const verdict = !current || matches == null ? 'Unverifiable' : matches ? 'Confirmed' : 'Contradicted';
  const conversion = predicate.requested_unit ? ` After unit conversion (factor ${predicate.conversion_factor} from degrees/minute), the decoded report is approximately ${observed == null ? 'unavailable' : Number(observed.toPrecision(8))} ${unit}; no increased sensor precision is inferred. Conversion definition: ${UNIT_SOURCE}.` : '';
  const reason = `${current ? '' : `No current comparison: location freshness is ${answer.freshness || 'unknown'} under the existing 15-minute policy. `}Raw AIS ROT ${code ?? 'unavailable'} ${observed == null ? 'has no comparable normalized numeric rate (unavailable, invalid or special qualitative code).' : `decodes to approximately ${Number(reported.toPrecision(8))} degrees/minute; requested ${predicate.negated ? 'not ' : ''}${predicate.comparison} ${predicate.threshold} ${unit}. The decoded reported value ${matches ? 'satisfies' : 'does not satisfy'} that comparison.`}${conversion} This compares the signed quantized report (positive right, negative left), not absolute turning magnitude or an independently measured physical rate. Equality is of the decoded report with no added tolerance; no exact sensor precision is inferred.`;
  return {verdict, text: predicate.request_text, request_text: predicate.request_text, assessed_text: predicate.request_text,
    comparison_kind: 'reported_turn_rate', raw_rot_code: code ?? null, observed_value: observed,
    threshold: predicate.threshold, unit, comparison: predicate.comparison,
    negated: predicate.negated, reported_value_matches: matches, tolerance: 0, reason,
    scope: 'Signed decoded Fintraffic AIS ROT report only; not independent vessel motion verification.',
    ...(predicate.requested_unit ? {observed_value_deg_per_min: reported, conversion_factor: predicate.conversion_factor,
      conversion_source_url: UNIT_SOURCE, comparison_precision_scope: 'Comparison of the unrounded decoded and unit-converted report; display rounding is not used for verdicts.'} : {})};
}
export async function adjustTurnRateClaim(response, raw) {
  if (!response.ok || !/\b(?:rate of turn|ROT)\b/i.test(String(raw || ''))) return response;
  const answer = await response.clone().json();
  if (!answer.mmsi || answer.error || answer.clarification_required || answer.query_scope === 'area' ||
      answer.requested_time_supported === false) return response;
  const predicate = parseTurnRateQuestion(raw, answer);
  if (!predicate) return response;
  const claim = assessTurnRate(answer, predicate);
  answer.claim = claim;
  answer.verdict = claim.verdict;
  answer.summary = `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): ${claim.verdict} against the AIS report only. Assessed claim: "${predicate.request_text}". ${claim.reason} Provider location record observed ${answer.observed_at || 'time unavailable'} (${answer.freshness || 'unknown'}). Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${answer.source_url}. AIS reports are not independent vessel verification.`;
  answer.attribution += ' Modified: complete signed decoded AIS ROT comparison rendered.';
  return new Response(JSON.stringify(answer, null, 1), {status: response.status, headers: response.headers});
}
