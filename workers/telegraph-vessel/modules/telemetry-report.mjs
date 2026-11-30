// Whole latest-report requests must not become identifier-only field questions.
// Identity selection, normalization and source acquisition remain in the core.
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
export function wholeTelemetryRequest(raw, answer) {
  const identities = [`(?:(?:vessel|ship)\\s+)?(?:MMSI\\s*[:#]?\\s*)?${answer.mmsi}`];
  if (answer.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.call_sign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(answer.call_sign)}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  const scaffold = "(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?";
  const command = "(?:what\\s+(?:is|are)|report|show|list|get|provide|retrieve|fetch|give)";
  const modifiers = "(?:(?:the|latest|current|reported|self-reported|source-reported|AIS|vessel|ship)\\s+)*";
  const telemetry = `${modifiers}telemetry(?:\\s+(?:details|report|data))?`;
  // Unqualified 'data' or 'report' can request other vessel/business information.
  // Require AIS explicitly for these report objects, and consume the whole text.
  const aisReport = "(?:(?:the|latest|current|reported|self-reported|source-reported)\\s+)*AIS\\s+(?:(?:vessel|ship)\\s+)?(?:data|report)";
  return new RegExp(`^\\s*${scaffold}${command}\\s+(?:${telemetry}|${aisReport})(?:\\s+(?:for|of)\\s+(?:${identities.join("|")}))?\\s*[?.!]*\\s*$`, "i").test(String(raw || ""));
}
function length(value, lower) {
  return value != null ? `${value} m` : lower != null ? `${lower} m or greater (saturated encoding)` : "unavailable";
}
export async function adjustTelemetryReport(response, raw) {
  if (!response.ok || !/\b(?:telemetry|AIS)\b/i.test(String(raw || ""))) return response;
  const a = await response.clone().json();
  if (!a.mmsi || a.error || a.clarification_required || a.query_scope === "area" ||
      a.requested_time_supported === false || !wholeTelemetryRequest(raw, a) ||
      a.summary?.startsWith("Fintraffic AIS report:")) return response;
  const speed = a.speed_knots != null ? `${a.speed_knots} knots (${Number(a.speed_kmh.toFixed(3))} km/h)`
    : a.speed_at_least_knots != null ? `${a.speed_at_least_knots} knots or greater (saturated encoding)` : "unavailable";
  const bearing = value => value == null ? "unavailable" : `${value} degrees`;
  const position = a.in_coverage
    ? `Position latitude ${a.latitude ?? "unavailable"}, longitude ${a.longitude ?? "unavailable"} (decimal degrees); speed over ground ${speed}; true heading ${bearing(a.heading_deg)}; course over ground ${bearing(a.course_over_ground_degrees)}; navigational status ${a.navigational_status || "unavailable"} (AIS code ${a.navigational_status_code ?? "unavailable"}). Location observed ${a.observed_at || "time unavailable"} (${a.freshness || "unknown"}; 15-minute policy).`
    : "No AIS location returned in the default 24-hour window; no position, motion or vessel absence inferred.";
  const metadata = a.metadata_available
    ? `Self-reported draught ${length(a.draught_m, a.draught_at_least_m)}; AIS reference-point length ${length(a.length_m, a.length_at_least_m)}, beam ${length(a.beam_m, a.beam_at_least_m)}; destination ${a.destination || "unavailable"}; ETA ${a.reported_eta?.text || "unavailable"} (AIS supplies no year; estimate, not verified arrival). Metadata observed ${a.metadata_observed_at || "time unavailable"} (${a.metadata_freshness || "unknown"}; six-hour policy).`
    : "AIS vessel metadata unavailable; no identifiers, dimensions, draught, destination or ETA inferred.";
  const identity = `${a.vessel_name || "Vessel"} (MMSI ${a.mmsi}; IMO ${a.imo ?? "unavailable"}; call sign ${a.call_sign || "unavailable"}; ${a.ship_type || "ship type unavailable"})`;
  a.summary = `Fintraffic AIS report: ${identity}. ${position} ${metadata} Sources: ${a.source_url}; ${a.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + a.mmsi}. Fintraffic / digitraffic.fi (CC BY 4.0); normalized and units converted. Single-provider, self-reported AIS, not independent vessel verification; dimensions are reported reference-point sums, not measured hull dimensions.`;
  a.claim = null;
  a.verdict = a.in_coverage || a.metadata_available ? "Reported" : "Unverifiable";
  a.telemetry_report = true;
  a.request_interpretation = {request_text: String(raw), kind: "complete_latest_ais_telemetry_retrieval", selected_mmsi: a.mmsi,
    scope: "Whole information request matched to the resolved source identity; no attached condition, time or verification proposition discarded."};
  a.attribution += " Modified: complete latest AIS telemetry retrieval rendered in the summary signal.";
  return new Response(JSON.stringify(a, null, 1), {status: response.status, headers: response.headers});
}
