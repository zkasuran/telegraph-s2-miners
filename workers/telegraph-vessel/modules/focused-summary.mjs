// Deterministic presentation of the existing source-backed information report.
// No fetching, identity resolution, claim assessment or source value changes.
export function focusSummary(answer) {
  if (!answer || answer.claim != null || answer.error || answer.clarification_required ||
      answer.query_scope === 'area' || answer.requested_time_supported === false ||
      answer.verdict !== 'Reported' || !answer.mmsi || typeof answer.summary !== 'string') return answer;
  const label = `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): `;
  let summary = answer.summary;
  // The core explicitly renders requested fields before this repeated label.
  // Preserve that complete prefix and all trailing attribution/source clauses.
  // General reports, claims and unsupported time scopes do not have this shape.
  const recap = summary.indexOf(` ${label}AIS position `, label.length);
  const evidence = recap < 0 ? -1 : summary.indexOf(' Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ', recap);
  if (answer.in_coverage && summary.startsWith(label) && recap >= 0 && evidence > recap) {
    summary = `${summary.slice(0, recap)} Provider location record observed ${answer.observed_at || 'time unavailable'} (${answer.freshness || 'unknown'}).${summary.slice(evidence)}`;
  }
  // These are definitions of the existing normalized values, not hull measures.
  // AIS fields A+B and C+D have already been sentinel-normalized in the core.
  summary = summary.replace(/\breported AIS length\b/g, 'reported AIS reference-point length A+B')
    .replace(/\breported AIS beam\b/g, 'reported AIS reference-point beam C+D');
  return summary === answer.summary ? answer : {...answer, summary};
}

export async function adjustFocusedSummary(response) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const adjusted = focusSummary(answer);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
