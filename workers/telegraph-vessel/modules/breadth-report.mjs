// Portnet breadth is a distinct field from the AIS C+D reference-point sum.
// The queried schema does not define whether breadth is moulded or extreme.
const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
export function wholeBreadthRequest(raw, answer) {
  const identities = [`(?:(?:vessel|ship)\\s+)?(?:MMSI\\s*[:#]?\\s*)?${answer.mmsi}`];
  if (answer.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${answer.imo}`);
  if (answer.call_sign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(answer.call_sign)}`);
  if (answer.vessel_name) {
    const name = escape(answer.vessel_name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  const scaffold = "(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?";
  const command = "(?:what\\s+is|report|show|get|provide|retrieve|fetch|give)";
  const modifiers = "(?:(?:the|reported|source-reported|static|ship|vessel|hull)\\s+)*";
  const field = "(?:Portnet\\s+breadth|(?:Portnet\\s+)?(?:moulded|molded|extreme)\\s+breadth)";
  const units = "(?:\\s+in\\s+(?:metres|meters|m))?";
  const grammar = `^\\s*${scaffold}${command}\\s+${modifiers}${field}${units}(?:\\s+(?:for|of)\\s+(?:${identities.join("|" )}))?${units}\\s*[?.!]*\\s*$`;
  const text = String(raw || "");
  if (text.length > 400 || !new RegExp(grammar, "i").test(text)) return null;
  return {definition: /\b(?:moulded|molded)\b/i.test(text) ? "moulded"
    : /\bextreme\b/i.test(text) ? "extreme" : "Portnet breadth"};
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
        "Digitraffic-User": "telegraph-vesselwire-miner/2.59.0 (source-defined static breadth)",
        "User-Agent": "telegraph-vesselwire-miner/2.59.0 (source-defined static breadth)", accept: "application/json"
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
export async function adjustBreadthReport(response, raw) {
  if (!response.ok || !/\bbreadth\b/i.test(String(raw || ""))) return response;
  const a = await response.clone().json();
  if (!a.mmsi || a.error || a.clarification_required || a.query_scope === "area" ||
      a.requested_time_supported === false) return response;
  const requested = wholeBreadthRequest(raw, a);
  if (!requested) return response;
  const result = {status: "unavailable", requested_mmsi: a.mmsi,
    source_url: `https://meri.digitraffic.fi/api/port-call/v1/vessel-details?mmsi=${a.mmsi}`,
    breadth_m: null, source_field: "vesselDimensions.breadth",
    requested_definition: requested.definition, definition_status: "not_defined_by_queried_schema",
    scope: "Static Portnet record; AIS C+D is a separate reference-point field. No moulded/extreme definition, physical measurement, current telemetry or independent vessel verification inferred."};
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
        data_source: row.dataSource, updated_at: row.updateTimestamp ?? null};
      result.breadth_m = positive(row.vesselDimensions?.breadth);
    }
  } catch (error) {result.error = String(error).slice(0, 180);}
  a.breadth_dimensions_report = result;
  const generic = requested.definition === "Portnet breadth";
  if (generic) a.portnet_breadth_m = result.breadth_m;
  else if (requested.definition === "moulded") a.moulded_breadth_m = null;
  else a.extreme_breadth_m = null;
  const reported = result.breadth_m == null
    ? `Portnet breadth unavailable from the queried record (${result.status}). `
    : `Portnet reports breadth ${result.breadth_m} m (vesselDimensions.breadth). `;
  const definition = generic ? "The queried schema does not identify this as moulded or extreme breadth. "
    : `${requested.definition === "moulded" ? "Moulded" : "Extreme"} breadth unavailable: the queried Portnet schema does not define that measurement; its generic breadth is not relabelled. `;
  const ais = a.beam_m != null ? `${a.beam_m} m`
    : a.beam_at_least_m != null ? `${a.beam_at_least_m} m or greater (saturated encoding)` : "unavailable";
  a.summary = `${a.vessel_name || result.record?.name || "Vessel"} (MMSI ${a.mmsi}): ${generic ? reported + definition : definition + reported}AIS reference-point beam C+D is ${ais}, not substituted for Portnet or a defined hull breadth; AIS metadata observed ${a.metadata_observed_at || "time unavailable"} (${a.metadata_freshness || "unknown"}). Portnet record last updated ${result.record?.updated_at || "time unavailable"}, retrieved ${result.retrieved_at || "time unavailable"}. ${result.scope} Sources: ${result.source_url}; ${a.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + a.mmsi}. Fintraffic / digitraffic.fi (CC BY 4.0); distinct source fields preserved.`;
  a.claim = null;
  a.verdict = generic && result.breadth_m != null ? "Reported" : "Unverifiable";
  a.request_interpretation = {request_text: String(raw), kind: "source_defined_static_breadth_retrieval",
    selected_mmsi: a.mmsi, requested_definition: requested.definition,
    scope: "Complete information request; no attached condition, historical time or verification proposition discarded."};
  a.attribution += " Modified: Portnet breadth distinguished from AIS C+D; undefined moulded/extreme breadth retained as unavailable.";
  return new Response(JSON.stringify(a, null, 1), {status: response.status, headers: response.headers});
}
