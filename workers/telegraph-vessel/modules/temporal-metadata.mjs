// A latest AIS report cannot answer a request for a different report time.
// This adjustment describes the actual requests made, not the existence or
// absence of historical archives elsewhere. It never creates historical data.
export function metadataRequestTime(raw, answer) {
  let text = String(raw || "").toLowerCase();
  text = text.replace(/^\s*(?:please\s+)?(?:can|could|would)\s+you\s+(?:please\s+)?/, "")
    .replace(/^\s*(?:please\s+)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/, "");
  if (!/^\s*(?:please\s+)?(?:what|where|when|who|how|show|report|give|list|tell|get|provide|retrieve|fetch)\b/.test(text)) return null;
  // A real provider identity may itself contain temporal-looking words.
  // Erase only the resolved exact names before interpreting the request scope.
  for (const name of [answer.vessel_name, answer.call_sign]) {
    if (!name) continue;
    const token = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${token}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  }
  const metadata = /\b(?:metadata|draught|draft|length|beam|width|breadth|dimensions|destination|call[\s-]*sign|imo|(?:ship|vessel)\s+type|type of (?:ship|vessel)|postype|epfd|(?:electronic\s+)?position[\s-]+fixing[\s-]+device)\b/.test(text);
  // ETA describes a scheduled date, not the time of the report. Only an
  // explicitly past report query or an as-of query selects this ETA-only case.
  const historicalEta = /\beta\b|\bestimated (?:time of )?arrival\b/.test(text) &&
    (/^\s*(?:please\s+)?what\s+(?:was|were)\b/.test(text) || /\bas of\b/.test(text));
  if (!metadata && !historicalEta) return null;
  const months = "(?:january|february|march|april|may|june|july|august|september|october|november|december)";
  const quantity = "(?:\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|a|an)";
  const patterns = [
    /\b(?:yesterday|tomorrow)(?:\s+(?:morning|afternoon|evening|night))?(?:\s+at\s+(?:noon|midnight|\d{1,2}:\d{2}(?:\s*(?:utc|gmt|am|pm))?))?\b/,
    /\b(?:last|next|previous)\s+(?:hour|day|week|month|year|night|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
    new RegExp(`\\b${quantity}\\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\\s+(?:ago|from now|earlier|later)\\b`),
    /\b(?:on|at|for|during|as of)\s+\d{4}-\d{2}-\d{2}(?:t\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:\d{2})?)?\b/,
    new RegExp(`\\b(?:on|at|for|during|as of)\\s+(?:${months}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${months}(?:\\s+\\d{4})?)\\b`),
    /\b(?:at|as of)\s+(?:noon|midnight|\d{1,2}:\d{2}(?:\s*(?:utc|gmt|am|pm))?)\b/
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[0];
  }
  return null;
}

export async function adjustMetadataTime(response, raw) {
  if (!response.ok || !raw || !metadataRequestTime(raw, {})) return response;
  const answer = await response.clone().json();
  if (!answer.mmsi || answer.error || answer.clarification_required || answer.claim ||
      answer.query_scope === "area" || answer.requested_time_supported === false) return response;
  const time = metadataRequestTime(raw, answer);
  if (!time) return response;
  answer.latest_report_summary = answer.summary;
  answer.verdict = "Unverifiable";
  answer.confidence = 0;
  answer.requested_time_supported = false;
  answer.requested_time_expression = time;
  answer.requested_time_scope = "Requested metadata report time was not queried; structured AIS fields and latest_report_summary describe latest retrieved records only.";
  answer.summary = `${answer.vessel_name || "Vessel"} (MMSI ${answer.mmsi}): the requested metadata report for "${time}" is not established. This miner retrieved latest AIS records only, not a historical metadata snapshot or forecast. Latest provider metadata record observed ${answer.metadata_observed_at || "time unavailable"}; location record observed ${answer.observed_at || "time unavailable"}. The structured AIS fields and latest_report_summary are latest-report context, not values at the requested time. Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${answer.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + answer.mmsi}; ${answer.source_url}. AIS reports are not independent vessel verification.`;
  answer.attribution += " Modified: explicit requested metadata time distinguished from latest retrieved records.";
  return new Response(JSON.stringify(answer, null, 1), {status: response.status, headers: response.headers});
}
