// A whole request for source metadata is a retrieval, not a vessel proposition.
// Identity consistency and source decoding remain in the original core.
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
export function wholeMetadataRequest(raw, answer) {
  const identities = [`(?:(?:vessel|ship)\\s+)?(?:MMSI\\s*[:#]?\\s*)?${answer.mmsi}`];
  if (answer.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  if (answer.call_sign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(answer.call_sign)}`);
  const scaffolding = "(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?";
  const command = "(?:what\\s+(?:is|are)|report|show|list|get|provide|retrieve|fetch)";
  const modifiers = "(?:(?:the|latest|current|reported|self-reported|source-reported|AIS|provider|vessel|ship)\\s+)*";
  const object = `${modifiers}metadata(?:\\s+(?:fields|record|report))?(?:\\s+and\\s+(?:the\\s+)?(?:provider\\s+)?metadata\\s+timestamp)?`;
  return new RegExp(`^\\s*${scaffolding}${command}\\s+${object}(?:\\s+(?:for|of)\\s+(?:${identities.join("|")}))?\\s*[?.!]*\\s*$`, "i").test(String(raw || ""));
}
function lengthText(value, lower) {
  return value != null ? `${value} m` : lower != null ? `${lower} m or greater (saturated AIS encoding)` : "unavailable";
}
function referenceText(code, maximum) {
  return Number.isInteger(code) && code > 0 && code < maximum ? `${code} m`
    : code === maximum ? `${maximum} m or greater (saturated encoding)` : "unavailable";
}
export async function adjustMetadataReport(response, raw) {
  if (!response.ok || !/\bmetadata\b/i.test(String(raw || ""))) return response;
  const answer = await response.clone().json();
  if (!answer.mmsi || answer.error || answer.clarification_required || answer.query_scope === "area" ||
      answer.requested_time_supported === false || !wholeMetadataRequest(raw, answer)) return response;
  // The anchored grammar consumes the whole request: only a metadata retrieval
  // can clear the core's unsupported-predicate result for get/provide/etc.
  answer.claim = null;
  answer.verdict = answer.metadata_available ? "Reported" : "Unverifiable";
  answer.metadata_report = true;
  answer.request_interpretation = {
    request_text: String(raw), kind: "complete_latest_ais_metadata_retrieval", selected_mmsi: answer.mmsi,
    scope: "Whole information request for the fetched latest static/voyage AIS metadata; no attached condition or verification proposition discarded."
  };
  const label = `${answer.vessel_name || "Vessel"} (MMSI ${answer.mmsi})`;
  if (!answer.metadata_available) {
    answer.confidence = 0;
    answer.summary = `${label}: AIS vessel metadata unavailable in the queried source. No name, IMO, call sign, dimensions, draught, destination, ETA or device type was inferred. Other structured AIS fields, if present, are location-report context. Source queried: ${answer.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + answer.mmsi}. Fintraffic / digitraffic.fi (CC BY 4.0). AIS reports are not independent vessel verification.`;
  } else {
    const age = answer.metadata_age_seconds;
    const ageText = age == null ? "age unavailable" : age < 0
      ? `timestamp ${Number((-age).toFixed(3))} seconds ahead of the answer clock`
      : `age ${Number(age.toFixed(3))} seconds`;
    const a = answer.raw_ais || {};
    answer.summary = `${label}: latest source-reported AIS vessel metadata. Name ${answer.vessel_name || "unavailable"}; valid-checksum IMO ${answer.imo ?? "unavailable"}; call sign ${answer.call_sign || "unavailable"}; ship type ${answer.ship_type || "unavailable"} (AIS code ${a.shipType ?? "unavailable"}); electronic position fixing device type ${answer.position_fix_type || "unavailable"} (AIS posType code ${answer.position_fix_type_code ?? "unavailable"}). Self-reported draught ${lengthText(answer.draught_m, answer.draught_at_least_m)}; AIS reference-point length ${lengthText(answer.length_m, answer.length_at_least_m)}, beam ${lengthText(answer.beam_m, answer.beam_at_least_m)}; reference-point distances A/B/C/D ${referenceText(a.referencePointA, 511)} / ${referenceText(a.referencePointB, 511)} / ${referenceText(a.referencePointC, 63)} / ${referenceText(a.referencePointD, 63)}. Destination ${answer.destination || "unavailable"}; ETA ${answer.reported_eta?.text || "unavailable"} (AIS supplies no year; arrival estimate, not verified arrival). Provider metadata record observed ${answer.metadata_observed_at || "time unavailable"}; ${ageText} at answer time ${answer.as_of}; freshness ${answer.metadata_freshness || "unknown"} under the six-hour policy. Dimensions are reported AIS reference-point distances, not independently measured hull dimensions; device type does not establish a current working fix. Location fields describe a separate record observed ${answer.observed_at || "time unavailable"}, not the metadata clock. Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${answer.metadata_source_url}. Single-provider AIS reports are not independent vessel verification.`;
  }
  answer.attribution += " Modified: complete latest AIS metadata retrieval rendered in the summary signal.";
  return new Response(JSON.stringify(answer, null, 1), {status: response.status, headers: response.headers});
}
