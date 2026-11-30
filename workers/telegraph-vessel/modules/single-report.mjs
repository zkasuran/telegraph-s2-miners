// Fallback for one complete numeric source-report relation refused by the core.
// Existing supported claims and all acquisition/normalization remain unchanged.
import {parseReportConditions, assessCompoundReport, renderReportedValue} from './compound-report.mjs';

export function assessSingleReport(answer, raw) {
  if (!answer || answer.verdict !== 'Unverifiable') return answer;
  const parsed = parseReportConditions(raw, answer);
  if (!parsed || parsed.conditions.length !== 1 || parsed.conditions[0].report_kind) return answer;
  const assessed = assessCompoundReport(answer, parsed);
  if (assessed === answer) return answer;
  const condition = assessed.claim.conditions[0];
  // Preserve the original unknown-data answer; a refused grammar must never
  // turn stale, missing, saturated or temporally unsupported data into a verdict.
  if (condition.supported == null) return answer;
  const relation = {'=': 'equal to', '!=': 'not equal to', '>': 'greater than',
    '<': 'less than', '>=': 'at least', '<=': 'at most'};
  const verdict = condition.verdict;
  const lead = condition.supported ? 'Yes, the requested relation is supported by the AIS report.'
    : 'No, the requested relation is contradicted by the AIS report.';
  const scope = condition.group === 'metadata' ? 'Source-reported voyage/static metadata'
    : 'Source-reported location telemetry';
  const definition = condition.field === 'heading' || condition.field === 'true heading' ? 'true heading'
    : condition.field === 'course' || condition.field === 'cog' ? 'course over ground'
    : condition.definition || condition.field;
  const unitSource = condition.conversion_source_url ? ` Unit definitions: ${condition.conversion_source_url}.` : '';
  const reason = `${lead} Reported ${definition} is ${renderReportedValue(condition)}; requested ${relation[condition.comparison]} ${condition.requested} ${condition.unit}. ${scope} observed ${condition.observed_at} (fresh; ${condition.group === 'metadata' ? 'six-hour' : '15-minute'} policy). Source: ${condition.source_url}. Fintraffic / digitraffic.fi (CC BY 4.0). Exact numeric relation over the encoded report, not an independent physical measurement; heading and course over ground are distinct.${unitSource}`;
  return {...answer, verdict, summary: `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): ${reason}`,
    claim: {text: raw, request_text: raw, assessed_text: raw, comparison_kind: 'reported_numeric_relation',
      operator: 'PREDICATE', verdict, reason, conditions: [condition], supported: condition.supported,
      scope: 'One complete numeric relation against its fresh normalized AIS source report; no independent physical verification'},
    single_report_comparison: true,
    attribution: `${answer.attribution} Modified: complete single numeric source-report relation explicitly assessed.`};
}

export async function adjustSingleReport(response, raw) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const adjusted = assessSingleReport(answer, raw);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
