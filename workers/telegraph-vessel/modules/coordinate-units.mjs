// Format complete single-vessel coordinate information requests in their units.
// Values are converted only from the existing normalized AIS degree reports.
const UNIT_SOURCE = 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-chapter-5-units-outside-si';
const DEG_TO_RAD = Math.PI / 180;
const escape = text => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

export function coordinateUnitRequest(raw, answer) {
  if (!answer?.mmsi) return null;
  const identities = [`MMSI\\s*[:#]?\\s*${answer.mmsi}`];
  if (answer.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    identities.push(`${name}|"${name}"|'${name}'|“${name}”`);
  }
  const subject = `(?:(?:the\\s+)?(?:vessel|ship|MV|MS)\\s+)?(?:${identities.join('|')})`;
  const field = '(latitude\\s+and\\s+longitude|longitude\\s+and\\s+latitude|latitude|longitude|coordinates|position|location)';
  const modifiers = '(?:(?:the|current|latest|reported|source-reported|self-reported|AIS)\\s+)*';
  const units = '(radians?|rad|degrees?\\s+and\\s+radians?|radians?\\s+and\\s+degrees?)';
  const command = '(?:what\\s+(?:is|are)|show|report|list|get|provide|retrieve|fetch)';
  const scaffolding = '^\\s*(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?';
  const match = String(raw || '').match(new RegExp(`${scaffolding}${command}\\s+${modifiers}${field}\\s+(?:of|for)\\s+${subject}\\s+in\\s+${units}\\s*[?.!]*\\s*$`, 'i'));
  if (!match) return null;
  const requested = match[1].toLowerCase();
  return {latitude: requested !== 'longitude', longitude: requested !== 'latitude', units: match[2].toLowerCase(), request_text: String(raw)};
}

export function assessCoordinateUnits(answer, raw) {
  if (!answer || answer.verdict !== 'Reported' || answer.claim != null || answer.error ||
      answer.clarification_required || answer.query_scope === 'area' || answer.requested_time_supported === false ||
      !answer.in_coverage || !answer.source_url || !answer.observed_at) return answer;
  const parsed = coordinateUnitRequest(raw, answer);
  if (!parsed) return answer;
  const out = {...answer};
  const fields = [];
  for (const [field, limit] of [['latitude', 90], ['longitude', 180]]) {
    if (!parsed[field]) continue;
    const degrees = answer[field];
    const radians = typeof degrees === 'number' && Number.isFinite(degrees) && Math.abs(degrees) <= limit
      ? degrees * DEG_TO_RAD : null;
    out[`${field}_rad`] = radians;
    fields.push(radians == null ? `reported ${field} unavailable; no radian value inferred`
      : `reported ${field} ${degrees} degrees (approximately ${Number(radians.toFixed(9))} radians)`);
  }
  const scope = 'Degrees multiplied by pi/180; displayed radians rounded to nine decimal places. Conversion adds no source resolution and is not independent position verification.';
  out.coordinate_conversion = {request_text: parsed.request_text, requested_units: parsed.units,
    fields: ['latitude', 'longitude'].filter(field => parsed[field]), source_url: answer.source_url,
    observed_at: answer.observed_at, unit_definition_url: UNIT_SOURCE, scope};
  out.summary = `${answer.vessel_name || 'Vessel'} (MMSI ${answer.mmsi}): ${fields.join('; ')}. Provider location record observed ${answer.observed_at} (${answer.freshness || 'unknown'}). Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${answer.source_url}. Radians converted from the AIS degree report; no independent position verification.`;
  out.attribution = `${answer.attribution} Modified: requested coordinate angles converted from reported degrees to radians.`;
  return out;
}

export async function adjustCoordinateUnits(response, raw) {
  if (!response.ok) return response;
  const answer = await response.clone().json();
  const adjusted = assessCoordinateUnits(answer, raw);
  return adjusted === answer ? response : new Response(JSON.stringify(adjusted, null, 1), {
    status: response.status, statusText: response.statusText, headers: response.headers
  });
}
