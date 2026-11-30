// Complete AND-conjunctions about numeric and boolean source-reported AIS fields.
// All acquisition, identity safety, normalization and freshness remain upstream.
import {parseTurnRateQuestion, assessTurnRate} from './turn-rate-claim.mjs';
const fields = {
  'draught': {key: 'draught_m', unit: 'm', group: 'metadata'},
  'draft': {key: 'draught_m', unit: 'm', group: 'metadata'},
  'length': {key: 'length_m', unit: 'm', group: 'metadata', definition: 'AIS reference-point length A+B'},
  'beam': {key: 'beam_m', unit: 'm', group: 'metadata', definition: 'AIS reference-point beam C+D'},
  'speed': {key: 'speed_knots', unit: 'knots', group: 'location'},
  'speed over ground': {key: 'speed_knots', unit: 'knots', group: 'location'},
  'sog': {key: 'speed_knots', unit: 'knots', group: 'location'},
  'heading': {key: 'heading_deg', unit: 'degrees', group: 'location'},
  'true heading': {key: 'heading_deg', unit: 'degrees', group: 'location'},
  'course': {key: 'course_over_ground_degrees', unit: 'degrees', group: 'location'},
  'course over ground': {key: 'course_over_ground_degrees', unit: 'degrees', group: 'location'},
  'cog': {key: 'course_over_ground_degrees', unit: 'degrees', group: 'location'},
  'latitude': {key: 'latitude', unit: 'degrees', group: 'location'},
  'longitude': {key: 'longitude', unit: 'degrees', group: 'location'}
};
const operators = {'of': '=', 'equal to': '=', 'equals': '=', 'is': '=',
  'not equal to': '!=', 'greater than': '>', 'above': '>', 'less than': '<', 'below': '<',
  'greater than or equal to': '>=', 'less than or equal to': '<=',
  'at least': '>=', 'at most': '<=', '=': '=', '==': '=', '!=': '!=',
  '>': '>', '<': '<', '>=': '>=', '<=': '<='};
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const names = Object.keys(fields).sort((a, b) => b.length-a.length).map(escape).join('|');
const wordRelations = Object.keys(operators).filter(op => /[a-z]/.test(op))
  .sort((a, b) => b.length-a.length).map(escape).join('|');
// Consume complete predicates. Word relations require word separation; symbolic
// relations permit compact notation (SOG>=12knots), with no discarded suffixes.
const clause = new RegExp(`^(?:a\\s+)?(${names})(\\s+(?:${wordRelations})\\s+|\\s*(?:>=|<=|!=|==|>|<|=)\\s*)([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*(m|metres?|meters?|cm|centimetres?|centimeters?|mm|millimetres?|millimeters?|ft|feet|foot|knots?|degrees?|radians?|rad|km/h|m/s|mph)$`, 'i');
const unitDefinition = 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8';
// Explicit flags only: a bit is not an independent physical-accuracy verdict.
// Keep strict booleans in the assessment; null, 0 and strings are not false.
const flagClause = /^(?:an?\s+)?(?:(?:AIS|reported|source-reported)\s+)*(RAIM|receiver autonomous integrity monitoring|posAcc|position accuracy)\s+flag\s+(is not|not equal to|!=|is|equals?|equal to|={1,2})\s*(true|false|0|1)$/i;
// Resolve only a complete grammatical subject against the upstream-selected
// source identity. Names, IMO and call signs are never guessed or stripped from
// the predicate body; the core still owns uniqueness and conflicting inputs.
export function parseReportSubject(raw, answer = null) {
  if (typeof raw !== 'string' || raw.length > 400) return null;
  const scaffold = '(?:please\\s+)?(?:verify\\s+(?:whether\\s+)?)?';
  const mmsi = '(?:(?:vessel|ship)\\s+)?MMSI\\s*[:#]?\\s*([1-9]\\d{8})';
  const forms = [
    `^\\s*${scaffold}does\\s+${mmsi}\\s+(?:currently\\s+)?report\\s+(.+?)\\s*[?.!]?\\s*$`,
    `^\\s*${scaffold}${mmsi}\\s+(?:currently\\s+)?reports\\s+(.+?)\\s*[?.!]?\\s*$`
  ];
  for (const form of forms) {
    const match = raw.match(new RegExp(form, 'i'));
    if (match) return {mmsi: Number(match[1]), body: match[2].trim()};
  }
  if (!answer || answer.error || answer.clarification_required ||
      answer.query_scope === 'area' || !/^[1-9]\d{8}$/.test(String(answer.mmsi))) return null;
  const identity = [];
  const literal = value => escape(String(value).normalize('NFKC').trim()).replace(/\s+/g, '\\s+');
  if (answer.vessel_name) {
    const name = literal(answer.vessel_name);
    identity.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  if (answer.imo) identity.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${literal(answer.imo)}`);
  if (answer.call_sign) identity.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${literal(answer.call_sign)}`);
  if (!identity.length) return null;
  const subject = `(?:${identity.join('|')})`;
  const resolvedForms = [
    `^\\s*${scaffold}does\\s+${subject}\\s+(?:currently\\s+)?report\\s+(.+?)\\s*[?.!]?\\s*$`,
    `^\\s*${scaffold}${subject}\\s+(?:currently\\s+)?reports\\s+(.+?)\\s*[?.!]?\\s*$`
  ];
  for (const form of resolvedForms) {
    const match = raw.normalize('NFKC').match(new RegExp(form, 'i'));
    if (match) return {mmsi: answer.mmsi, body: match[1].trim()};
  }
  return null;
}
export function parseCompoundReport(raw, answer = null) {
  return parseReportConditions(raw, answer, 2);
}
export function parseReportConditions(raw, answer = null, minimum = 1) {
  if (typeof raw !== 'string' || raw.length > 400) return null;
  // This consumes the entire request. Attached time, negation, OR, additional
  // identities, unknown fields or extra conditions cannot be dropped.
  const match = parseReportSubject(raw, answer);
  if (!match) return null;
  const parts = match.body.split(/\s+and\s+/i);
  if (parts.length < minimum || parts.length > 8) return null;
  const conditions = [];
  for (const part of parts) {
    const flag = part.match(flagClause);
    if (flag) {
      const raim = /^(?:RAIM|receiver)/i.test(flag[1]);
      conditions.push({field: raim ? 'RAIM flag' : 'position accuracy flag',
        key: raim ? 'raim_flag' : 'position_accuracy_flag',
        source_field: raim ? 'raim' : 'posAcc', group: 'location',
        report_kind: 'boolean_flag', unit: 'boolean',
        definition: raim ? 'AIS receiver autonomous integrity monitoring in-use flag' : 'AIS position accuracy flag',
        requested: /^(?:true|1)$/i.test(flag[3]), requested_literal: flag[3],
        comparison: /^(?:is not|not equal to|!=)$/i.test(flag[2]) ? '!=' : '='});
      continue;
    }
    // Reuse the singleton's complete grammar and exact signed quantized-rate
    // assessment. A conjunction must not require clients to discard a field.
    const turn = parseTurnRateQuestion(`Does MMSI ${match.mmsi} report ${part}?`, {mmsi: match.mmsi});
    if (turn) {
      conditions.push({field: 'rate of turn', key: 'rate_of_turn_deg_per_min',
        group: 'location', definition: 'approximate signed decoded AIS ROT',
        requested: turn.threshold, unit: turn.requested_unit || 'degrees/minute',
        comparison: turn.comparison === '==' ? '=' : turn.comparison,
        report_kind: 'turn_rate', turn_predicate: turn});
      continue;
    }
    const value = part.match(clause);
    if (!value) return null;
    const field = value[1].toLowerCase(), spec = fields[field];
    const requested = Number(value[3]), unitText = value[4].toLowerCase();
    if (!Number.isFinite(requested)) return null;
    let unit;
    if (spec.unit === 'm') {
      if (/^(?:m|metres?|meters?)$/.test(unitText)) unit = 'm';
      if (/^(?:cm|centimetres?|centimeters?)$/.test(unitText)) unit = 'cm';
      if (/^(?:mm|millimetres?|millimeters?)$/.test(unitText)) unit = 'mm';
      if (/^(?:ft|feet|foot)$/.test(unitText)) unit = 'ft';
    }
    if (spec.unit === 'degrees') {
      if (/^degrees?$/.test(unitText)) unit = 'degrees';
      if (/^(?:radians?|rad)$/.test(unitText)) unit = 'radians';
    }
    if (spec.unit === 'knots' && /^(?:knots?|km\/h|m\/s|mph)$/.test(unitText)) unit = unitText.startsWith('knot') ? 'knots' : unitText;
    if (!unit) return null;
    const conversion = ['cm', 'mm', 'ft', 'radians', 'mph'].includes(unit)
      ? {conversion_source_url: unitDefinition} : {};
    conditions.push({field, ...spec, requested, unit, comparison: operators[value[2].trim().toLowerCase()], ...conversion});
  }
  return {mmsi: match.mmsi, request_text: raw, conditions};
}
function comparison(observed, requested, op) {
  // No truth tolerance is invented: only IEEE-754 arithmetic noise is removed.
  const equal = Math.abs(observed-requested) <= Number.EPSILON * 8 * Math.max(1, Math.abs(observed), Math.abs(requested));
  if (op === '=') return equal;
  if (op === '!=') return !equal;
  if (op === '>') return !equal && observed > requested;
  if (op === '<') return !equal && observed < requested;
  if (op === '>=') return equal || observed > requested;
  return equal || observed < requested;
}
export function assessCompoundReport(a, parsed) {
  if (!parsed || !a || a.error || a.clarification_required || a.query_scope === 'area' ||
      a.requested_time_supported === false || a.mmsi !== parsed.mmsi) return a;
  const results = parsed.conditions.map(condition => {
    const fresh = condition.group === 'metadata' ? a.metadata_freshness : a.freshness;
    const observedAt = condition.group === 'metadata' ? a.metadata_observed_at : a.observed_at;
    const sourceUrl = condition.group === 'metadata' ? a.metadata_source_url : a.source_url;
    if (condition.report_kind === 'boolean_flag') {
      const observed = typeof a[condition.key] === 'boolean' ? a[condition.key] : null;
      const supported = observed != null && fresh === 'fresh'
        ? (condition.comparison === '!=' ? observed !== condition.requested : observed === condition.requested) : null;
      return {...condition, observed, observed_at: observedAt || null,
        source_url: sourceUrl || null, freshness: fresh || 'unknown', supported,
        verdict: supported == null ? 'Unverifiable' : supported ? 'Confirmed' : 'Contradicted'};
    }
    if (condition.report_kind === 'turn_rate') {
      const turn = assessTurnRate(a, condition.turn_predicate);
      const supported = fresh === 'fresh' ? turn.reported_value_matches : null;
      return {...condition, observed: turn.observed_value, observed_at: observedAt || null,
        source_url: sourceUrl || null, freshness: fresh || 'unknown', supported,
        verdict: supported == null ? 'Unverifiable' : supported ? 'Confirmed' : 'Contradicted',
        turn_report: turn};
    }
    let observed = a[condition.key];
    if (condition.key === 'speed_knots' && typeof observed === 'number') {
      if (condition.unit === 'km/h') observed *= 1.852;
      if (condition.unit === 'm/s') observed *= 1852/3600;
      if (condition.unit === 'mph') observed *= 1852/1609.344;
    }
    if (typeof observed === 'number') {
      if (condition.unit === 'cm') observed *= 100;
      if (condition.unit === 'mm') observed *= 1000;
      if (condition.unit === 'ft') observed /= 0.3048;
      if (condition.unit === 'radians') observed *= Math.PI/180;
    }
    const available = typeof observed === 'number' && Number.isFinite(observed);
    const supported = available && fresh === 'fresh' ? comparison(observed, condition.requested, condition.comparison) : null;
    return {...condition, observed: available ? observed : null, observed_at: observedAt || null,
      source_url: sourceUrl || null, freshness: fresh || 'unknown', supported,
      verdict: supported == null ? 'Unverifiable' : supported ? 'Confirmed' : 'Contradicted'};
  });
  const verdict = results.some(r => r.supported === false) ? 'Contradicted'
    : results.every(r => r.supported === true) ? 'Confirmed' : 'Unverifiable';
  const relation = {'=': 'equal to', '!=': 'not equal to', '>': 'greater than', '<': 'less than', '>=': 'at least', '<=': 'at most'};
  const reasons = results.map(r => `Reported ${r.definition || r.field} is ${renderReportedValue(r)}; the requested condition (${r.turn_predicate?.negated ? 'not ' : ''}${relation[r.comparison]} ${r.requested} ${r.unit}) is ${r.supported == null ? 'not verifiable' : r.supported ? 'supported' : 'contradicted'}${r.freshness === 'fresh' ? '' : ` (${r.freshness} record)`}`).join('. ');
  const groups = [...new Set(results.map(r => r.group))];
  const sources = groups.map(group => group === 'metadata'
    ? `Metadata observed ${a.metadata_observed_at || 'time unavailable'} (${a.metadata_freshness || 'unknown'}; six-hour policy). Evidence: ${a.metadata_source_url}.`
    : `Location observed ${a.observed_at || 'time unavailable'} (${a.freshness || 'unknown'}; 15-minute policy). Evidence: ${a.source_url}.`).join(' ');
  const conclusion = verdict === 'Confirmed' ? 'Yes, all requested conditions are supported by the AIS report.'
    : verdict === 'Contradicted' ? 'No, at least one requested condition is contradicted by the AIS report.'
    : 'The conjunction cannot be verified: at least one requested field lacks a fresh available report.';
  const turnScope = results.some(r => r.report_kind === 'turn_rate')
    ? ` ROT is a signed quantized sensor-code report (right positive, left negative), not physical motion; raw code ${a.raw_ais?.rot ?? 'unavailable'}. Special/unavailable codes have no numeric rate.` : '';
  const conversions = [...new Set(results.map(r => r.turn_report?.conversion_source_url || r.conversion_source_url).filter(Boolean))];
  const unitSource = conversions.length ? ` Unit definitions: ${conversions.join('; ')}.` : '';
  const flags = results.some(r => r.report_kind === 'boolean_flag');
  const flagScope = flags ? ' Flags are source-reported bits: RAIM means monitoring in use, not independent receiver integrity; position accuracy is not a measured error or physical-location guarantee.' : '';
  const reason = `${conclusion} ${reasons}. ${sources} Fintraffic / digitraffic.fi (CC BY 4.0). Source-report compatibility only, not independent vessel verification; dimensions are reported reference-point sums.${turnScope}${unitSource}${flagScope}`;
  return {...a, verdict, summary: `${a.vessel_name || 'Vessel'} (MMSI ${a.mmsi}): ${reason}`,
    claim: {text: parsed.request_text, request_text: parsed.request_text, assessed_text: parsed.request_text,
      comparison_kind: flags ? 'reported_typed_conjunction' : 'reported_numeric_conjunction', operator: 'AND', verdict, reason, conditions: results,
      scope: flags ? 'Every requested numeric or boolean predicate against its fresh normalized source report; no independent physical verification' : 'Every requested numeric predicate against its fresh normalized source report; no independent physical verification'},
    compound_report_comparison: true,
    attribution: `${a.attribution} Modified: all ${flags ? 'numeric/boolean' : 'numeric'} source-report conjunction predicates explicitly evaluated.`};
}
export function renderReportedValue(condition) {
  if (condition.report_kind === 'boolean_flag') {
    return condition.observed == null ? 'unavailable' : `${condition.observed} (bit ${Number(condition.observed)})`;
  }
  return `${condition.observed ?? 'unavailable'} ${condition.unit}`;
}
export async function adjustCompoundReport(response, raw) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const parsed = parseCompoundReport(raw, answer);
  if (!parsed) return response;
  const adjusted = assessCompoundReport(answer, parsed);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
