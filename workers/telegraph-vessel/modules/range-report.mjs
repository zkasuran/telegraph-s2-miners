// Complete explicitly inclusive/exclusive ranges of one source-reported field.
// Acquisition, identity, units, unavailable values and freshness stay upstream.
import {parseReportSubject, parseReportConditions, assessCompoundReport} from './compound-report.mjs';
const number = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const range = new RegExp(`^(.+?)\\s+between\\s+(${number})\\s+and\\s+(${number})\\s+([a-z/]+)\\s*,?\\s+(inclusive|exclusive)$`, 'i');

export function parseRangeReport(raw, answer) {
  const subject = parseReportSubject(raw, answer);
  if (!subject) return null;
  const match = subject.body.match(range);
  if (!match) return null;
  const lower = Number(match[2]), upper = Number(match[3]);
  // Reversed bearings are not silently reinterpreted as wrap-around arcs.
  if (!Number.isFinite(lower) || !Number.isFinite(upper) || lower > upper) return null;
  const inclusive = match[5].toLowerCase() === 'inclusive';
  const expanded = `Does MMSI ${subject.mmsi} report ${match[1]} ${inclusive ? '>=' : '>'} ${match[2]} ${match[4]} and ${match[1]} ${inclusive ? '<=' : '<'} ${match[3]} ${match[4]}?`;
  const parsed = parseReportConditions(expanded, answer, 2);
  if (!parsed || parsed.conditions.length !== 2 || parsed.conditions.some(c => c.report_kind) ||
      parsed.conditions[0].key !== parsed.conditions[1].key) return null;
  return {...parsed, request_text: raw, range: {lower, upper, inclusive,
    unit: parsed.conditions[0].unit, field: parsed.conditions[0].field,
    interpretation: 'Ordered scalar range; both endpoints explicitly included or excluded; no circular bearing arc inferred'}};
}

export function assessRangeReport(answer, raw) {
  if (!answer || answer.verdict !== 'Unverifiable') return answer;
  const parsed = parseRangeReport(raw, answer);
  if (!parsed) return answer;
  const adjusted = assessCompoundReport(answer, parsed);
  if (adjusted === answer) return answer;
  const condition = adjusted.claim.conditions[0];
  const bounds = parsed.range.inclusive ? `[${parsed.range.lower}, ${parsed.range.upper}]` : `(${parsed.range.lower}, ${parsed.range.upper})`;
  const conclusion = adjusted.verdict === 'Confirmed' ? 'Yes, the reported value is within the requested range.'
    : adjusted.verdict === 'Contradicted' ? 'No, the reported value is outside the requested range.'
    : 'The requested range cannot be verified without a fresh available reported value.';
  const scope = condition.group === 'metadata' ? 'Metadata' : 'Location';
  const definition = condition.definition || (['heading', 'true heading'].includes(condition.field) ? 'true heading'
    : ['course', 'cog', 'course over ground'].includes(condition.field) ? 'course over ground'
    : ['speed', 'sog'].includes(condition.field) ? 'speed over ground' : condition.field);
  const unitEvidence = condition.conversion_source_url ? ` Unit definitions: ${condition.conversion_source_url}.` : '';
  const reason = `${conclusion} AIS-reported ${definition}: ${condition.observed ?? 'unavailable'} ${condition.unit}. Requested range ${bounds} ${condition.unit} (${parsed.range.inclusive ? 'inclusive' : 'exclusive'} endpoints). ${scope} record observed ${condition.observed_at || 'time unavailable'} (${condition.freshness}; ${condition.group === 'metadata' ? 'six-hour' : '15-minute'} policy). Source: ${condition.source_url}. Fintraffic / digitraffic.fi (CC BY 4.0). This compares a source report, not an independent physical measurement. Ordered scalar bounds; no circular bearing arc inferred.${unitEvidence}`;
  return {...adjusted, range_report_comparison: true,
    summary: `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): ${reason}`,
    claim: {...adjusted.claim, reason, comparison_kind: 'reported_numeric_range', range: parsed.range}};
}

export async function adjustRangeReport(response, raw) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const adjusted = assessRangeReport(answer, raw);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
