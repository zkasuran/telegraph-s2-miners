// Source-defined hull length is distinct from AIS reference-point sums.
// No year/time, conditional predicate, extra field or requested unit is discarded.
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
export function wholeHullRequest(raw, answer) {
  const identities = [`(?:(?:vessel|ship)\\s+)?(?:MMSI\\s*[:#]?\\s*)?${answer.mmsi}`];
  if (answer.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.call_sign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(answer.call_sign)}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  const scaffold = "(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?";
  const command = "(?:what\\s+(?:is|are)|report|show|get|provide|retrieve|fetch|give)";
  const modifiers = "(?:(?:the|reported|source-reported|static|Portnet|ship|vessel|hull)\\s+)*";
  const field = "(?:overall\\s+length|length\\s+overall|waterline\\s+length|length\\s+at\\s+(?:the\\s+)?waterline)";
  const object = `${modifiers}${field}(?:\\s+and\\s+${modifiers}${field})?`;
  const units = "(?:\\s+in\\s+(?:metres|meters|m))?";
  const grammar = `^\\s*${scaffold}${command}\\s+${object}${units}(?:\\s+(?:for|of)\\s+(?:${identities.join("|")}))?${units}\\s*[?.!]*\\s*$`;
  const text = String(raw || "");
  if (text.length > 400 || !new RegExp(grammar, "i").test(text)) return null;
  return {overall: /\b(?:overall\s+length|length\s+overall)\b/i.test(text),
    waterline: /\b(?:waterline\s+length|length\s+at\s+(?:the\s+)?waterline)\b/i.test(text)};
}
const MEMO = new Map();
async function portnet(mmsi) {
  const hit = MEMO.get(mmsi);
  if (hit && Date.now() - hit.at < 60000) return hit.promise;
  if (MEMO.size >= 100) MEMO.clear();
  const url = `https://meri.digitraffic.fi/api/port-call/v1/vessel-details?mmsi=${mmsi}`;
  const entry = {at: Date.now(), promise: (async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(url, {headers: {
        "Digitraffic-User": "telegraph-vesselwire-miner/2.58.0 (source-defined static hull dimensions)",
        "User-Agent": "telegraph-vesselwire-miner/2.58.0 (source-defined static hull dimensions)", accept: "application/json"
      }, signal: AbortSignal.timeout(7000)});
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 500)); continue;
      }
      if (!response.ok) throw new Error(`Portnet HTTP ${response.status}`);
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error("invalid Portnet vessel-details response");
      return {records, retrievedAt: new Date().toISOString(), url};
    }
  })()};
  MEMO.set(mmsi, entry);
  try {return await entry.promise;}
  catch (error) {if (MEMO.get(mmsi) === entry) MEMO.delete(mmsi); throw error;}
}
const positive = value => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
export async function adjustHullReport(response, raw) {
  if (!response.ok || !/\b(?:overall|waterline)\b/i.test(String(raw || ""))) return response;
  const a = await response.clone().json();
  if (!a.mmsi || a.error || a.clarification_required || a.query_scope === "area" ||
      a.requested_time_supported === false) return response;
  const requested = wholeHullRequest(raw, a);
  if (!requested) return response;
  const result = {status: "unavailable", requested_mmsi: a.mmsi,
    source_url: `https://meri.digitraffic.fi/api/port-call/v1/vessel-details?mmsi=${a.mmsi}`,
    overall_length_m: null, waterline_length_m: null,
    waterline_status: "not_defined_by_queried_sources",
    scope: "Static Portnet record; AIS reference-point sums are separate fields. No physical measurement, current telemetry or independent vessel verification inferred."};
  try {
    const fetched = await portnet(a.mmsi);
    result.retrieved_at = fetched.retrievedAt;
    const rows = fetched.records.filter(row => row && row.mmsi === a.mmsi);
    result.matching_record_count = rows.length;
    if (rows.length !== 1) result.status = rows.length ? "ambiguous" : "not_found";
    else if (rows[0].dataSource !== "Portnet") result.status = "unrecognized_source";
    else if (a.imo != null && rows[0].imoLloyds !== a.imo) result.status = "identity_conflict";
    else {
      const row = rows[0];
      result.status = "reported";
      result.record = {mmsi: row.mmsi, imo: row.imoLloyds ?? null, name: row.name ?? null,
        data_source: row.dataSource, updated_at: row.updateTimestamp ?? null,
        vessel_dimensions: row.vesselDimensions ?? null};
      result.overall_length_m = positive(row.vesselDimensions?.overallLength);
      result.source_field = "vesselDimensions.overallLength";
    }
  } catch (error) {result.error = String(error).slice(0, 180);}
  a.hull_dimensions_report = result;
  if (requested.overall) a.overall_length_m = result.overall_length_m;
  if (requested.waterline) a.waterline_length_m = null;
  const overall = requested.overall ? result.overall_length_m == null
    ? `Overall length unavailable from the queried Portnet record (${result.status}). `
    : `Portnet reports overall length ${result.overall_length_m} m (vesselDimensions.overallLength). ` : "";
  const waterline = requested.waterline
    ? "Waterline length unavailable: neither the queried AIS reference-point fields nor the Portnet schema defines a waterline-length measurement. Portnet's generic length field is not relabelled as waterline length. " : "";
  const ais = a.length_m != null ? `${a.length_m} m`
    : a.length_at_least_m != null ? `${a.length_at_least_m} m or greater (saturated encoding)` : "unavailable";
  a.summary = `${a.vessel_name || result.record?.name || "Vessel"} (MMSI ${a.mmsi}): ${overall}${waterline}AIS reference-point length is ${ais}, not substituted for hull overall or waterline length; AIS metadata observed ${a.metadata_observed_at || "time unavailable"} (${a.metadata_freshness || "unknown"}). Portnet record last updated ${result.record?.updated_at || "time unavailable"}, retrieved ${result.retrieved_at || "time unavailable"}. ${result.scope} Sources: ${result.source_url}; ${a.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + a.mmsi}. Fintraffic / digitraffic.fi (CC BY 4.0); source-defined dimensions distinguished.`;
  a.claim = null;
  a.verdict = requested.overall && result.overall_length_m != null ? "Reported" : "Unverifiable";
  a.request_interpretation = {request_text: String(raw), kind: "source_defined_static_hull_length_retrieval",
    selected_mmsi: a.mmsi, requested_fields: requested,
    scope: "Complete information request; no attached condition, historical time or verification proposition discarded."};
  a.attribution += " Modified: Portnet overallLength distinguished from AIS reference-point length; undefined waterline length retained as unavailable.";
  return new Response(JSON.stringify(a, null, 1), {status: response.status, headers: response.headers});
}
