// Complete Boolean expressions over existing numeric AIS-report predicates.
// Never infer false from absence, stale data, or a saturated numeric encoding.
import {parseCompoundReport, parseReportSubject, assessCompoundReport, renderReportedValue} from './compound-report.mjs';

export function parseBooleanReport(raw, answer = null) {
  if (typeof raw !== 'string' || raw.length > 400 || parseCompoundReport(raw, answer)) return null;
  const match = parseReportSubject(raw, answer);
  if (!match) return null;
  const body = match.body;
  if (!/\b(?:or|not)\b|[()]/i.test(body)) return null;
  // Mixed AND/OR must be explicitly grouped; do not guess a natural-language
  // precedence for an unparenthesized mixed proposition.
  if (/\band\b/i.test(body) && /\bor\b/i.test(body) && !/[()]/.test(body)) return null;
  // "or equal to" belongs to a numeric relation; "not greater than" is
  // predicate negation. Neither is a Boolean expression delimiter.
  const tokens = body.split(/(\band\b|\bor\b(?!\s+equal\s+to\b)|\bnot\b(?!\s+(?:greater\s+than|less\s+than|at\s+(?:least|most)|equal\s+to|equals\b|above\b|below\b|true\b|false\b|[01]\b|[<>=]))|[()])/i).map(s => s.trim()).filter(Boolean);
  if (tokens.length > 64) return null;
  let index = 0;
  const conditions = [];
  const is = value => tokens[index]?.toLowerCase() === value;
  function primary(depth) {
    if (depth > 12) throw new Error('excessive nesting');
    if (is('not')) { index++; return {operator: 'NOT', argument: primary(depth+1)}; }
    if (is('(')) {
      index++;
      const result = expression(depth+1);
      if (!is(')')) throw new Error('unclosed group');
      index++;
      return result;
    }
    const text = tokens[index++];
    if (!text || /^(?:and|or|not|\(|\))$/i.test(text) || conditions.length >= 8) throw new Error('invalid predicate');
    // Reuse the exact established field/unit grammar without editing it. The
    // duplicate is only a parser adapter; each predicate is assessed once.
    const parsed = parseCompoundReport(`Does MMSI ${match.mmsi} report ${text} and ${text}?`);
    if (!parsed) throw new Error('unsupported predicate');
    const condition_index = conditions.length;
    conditions.push({...parsed.conditions[0], text});
    return {condition_index};
  }
  function conjunction(depth) {
    let left = primary(depth);
    while (is('and')) { index++; left = {operator: 'AND', left, right: primary(depth)}; }
    return left;
  }
  function expression(depth) {
    let left = conjunction(depth);
    while (is('or')) { index++; left = {operator: 'OR', left, right: conjunction(depth)}; }
    return left;
  }
  try {
    const tree = expression(0);
    if (index !== tokens.length || !conditions.length) return null;
    return {mmsi: match.mmsi, request_text: raw, conditions, expression: tree};
  } catch { return null; }
}

function evaluate(tree, values) {
  if ('condition_index' in tree) return values[tree.condition_index];
  if (tree.operator === 'NOT') {
    const value = evaluate(tree.argument, values);
    return value == null ? null : !value;
  }
  const left = evaluate(tree.left, values), right = evaluate(tree.right, values);
  if (tree.operator === 'OR') return left === true || right === true ? true
    : left === false && right === false ? false : null;
  return left === false || right === false ? false
    : left === true && right === true ? true : null;
}

function render(tree) {
  if ('condition_index' in tree) return `condition ${tree.condition_index+1}`;
  if (tree.operator === 'NOT') return `NOT (${render(tree.argument)})`;
  return `(${render(tree.left)} ${tree.operator} ${render(tree.right)})`;
}

export function assessBooleanReport(answer, parsed) {
  if (!parsed) return answer;
  // This existing assessment also applies all identity, time and error guards.
  const assessed = assessCompoundReport(answer, parsed);
  if (assessed === answer) return answer;
  const results = assessed.claim.conditions;
  const supported = evaluate(parsed.expression, results.map(c => c.supported));
  const verdict = supported == null ? 'Unverifiable' : supported ? 'Confirmed' : 'Contradicted';
  const lead = supported == null ? 'The requested proposition cannot be verified from the available fresh AIS reports.'
    : supported ? 'Yes, the requested proposition is supported by the AIS report.'
    : 'No, the requested proposition is contradicted by the AIS report.';
  const details = results.map((c, i) => `Condition ${i+1} (${c.text}): reported ${c.definition || c.field} ${renderReportedValue(c)}; ${c.supported == null ? 'unknown' : c.supported ? 'true' : 'false'}.`).join(' ');
  const groups = [...new Set(results.map(c => c.group))];
  const sources = groups.map(group => {
    const c = results.find(r => r.group === group);
    return `${group === 'metadata' ? 'Metadata' : 'Location'} observed ${c.observed_at || 'time unavailable'} (${c.freshness}; ${group === 'metadata' ? 'six-hour' : '15-minute'} policy). Source: ${c.source_url || 'unavailable'}.`;
  }).join(' ');
  const turnScope = results.some(c => c.report_kind === 'turn_rate')
    ? ` ROT is a signed quantized report (right positive, left negative); raw code ${answer.raw_ais?.rot ?? 'unavailable'}. Special/unavailable codes have no numeric rate.` : '';
  const conversions = [...new Set(results.map(c => c.turn_report?.conversion_source_url).filter(Boolean))];
  const unitSource = conversions.length ? ` Unit definitions: ${conversions.join('; ')}.` : '';
  const flags = results.some(c => c.report_kind === 'boolean_flag');
  const flagScope = flags ? ' Flags are source-reported bits: RAIM means monitoring in use, not independent receiver integrity; position accuracy is not a measured error or physical-location guarantee.' : '';
  const reason = `${lead} Assessed expression: ${render(parsed.expression)}. ${details} ${sources} Fintraffic / digitraffic.fi (CC BY 4.0). Source-report compatibility only, not independent vessel verification; dimensions are AIS reference-point sums, not measured hull dimensions. OR is inclusive; NOT preserves unknown data.${turnScope}${unitSource}${flagScope}`;
  return {...answer, verdict,
    summary: `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): ${reason}`,
    claim: {text: parsed.request_text, request_text: parsed.request_text, assessed_text: parsed.request_text,
      comparison_kind: flags ? 'reported_typed_boolean' : 'reported_numeric_boolean', operator: parsed.expression.operator || 'PREDICATE',
      expression: parsed.expression, supported, verdict, reason, conditions: results,
      scope: flags ? 'Complete Boolean proposition against fresh normalized source-reported numeric and boolean values, not independently measured telemetry' : 'Complete Boolean proposition against fresh normalized source-reported numeric values, not independently measured telemetry'},
    boolean_report_comparison: true,
    attribution: `${answer.attribution} Modified: complete ${flags ? 'numeric/boolean' : 'numeric'} Boolean report proposition assessed with three-valued logic.`};
}

export async function adjustBooleanReport(response, raw) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const parsed = parseBooleanReport(raw, answer);
  if (!parsed) return response;
  const adjusted = assessBooleanReport(answer, parsed);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
