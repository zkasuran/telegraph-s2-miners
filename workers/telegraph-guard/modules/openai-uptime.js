// Documented public Widget API facts, distinct from a live endpoint observation.
// A current-event list supplies neither complete component states nor uptime.
const SOURCE = "https://status.openai.com/api/v1/summary";
const TTL = 30000;
const UA = "telegraph-guardwire-uptime/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public status observations)";
let cached = null;
const norm = text => String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const mentions = (text, name) => (` ${norm(text)} `).includes(` ${norm(name)} `);

export function openaiFacts(data, at, headers = new Headers()) {
  const keys = ["ongoing_incidents", "in_progress_maintenances", "scheduled_maintenances"];
  const states = [["investigating", "identified", "monitoring"], ["maintenance_in_progress"], ["maintenance_scheduled"]];
  if (data?.page_title !== "OpenAI" || data.page_url !== "https://status.openai.com/" ||
      !keys.every(k => Array.isArray(data[k]) && data[k].length <= 1000)) throw new Error("Unrecognized OpenAI public status identity");
  const lists = keys.map((key, index) => data[key].map(event => {
    const url = new URL(event.url);
    if (typeof event.id !== "string" || !event.id || typeof event.name !== "string" ||
        !states[index].includes(event.status) || !Array.isArray(event.affected_components) ||
        url.protocol !== "https:" || url.hostname !== "status.openai.com" || url.username || url.password ||
        !event.affected_components.every(c => typeof c?.id === "string" && typeof c.name === "string" && typeof c.current_status === "string")) {
      throw new Error("Unrecognized OpenAI public event");
    }
    if (event.last_update_at != null && !Number.isFinite(Date.parse(event.last_update_at))) throw new Error("Invalid publisher update time");
    // Only fields actually published; no manufactured severity/status/timestamps.
    return { id: event.id, name: event.name, status: event.status, source_url: event.url,
      ...(typeof event.current_worst_impact === "string" ? { current_worst_impact: event.current_worst_impact } : {}),
      ...(typeof event.last_update_at === "string" ? { publisher_updated_at: event.last_update_at } : {}),
      ...(typeof event.last_update_message === "string" ? { latest_update: event.last_update_message.slice(0, 1600), omitted_update_characters: Math.max(0, event.last_update_message.length - 1600) } : {}),
      affected_components: event.affected_components.map(c => ({ id: c.id, name: c.name, current_status: c.current_status,
        ...(typeof c.group_name === "string" ? { group_name: c.group_name } : {}) })) };
  }));
  const age = headers.get("age");
  return { name: "OpenAI", format: "incident-widget-v1", status_url: SOURCE, page_url: data.page_url,
    retrieved_at: new Date(at).toISOString(), source_http_date: headers.get("date"),
    source_http_age_seconds: age != null && /^\d+$/.test(age) ? Number(age) : null,
    source_cache_state: headers.get("x-vercel-cache"),
    incidents: lists[0], in_progress_maintenances: lists[1], scheduled_maintenances: lists[2],
    scope: "Publisher-reported current-event snapshot, not complete component states or independently measured availability. HTTP source date/age/cache state are preserved when supplied; retrieval time is not publisher update time." };
}

export function openaiView(facts, context, url) {
  const all = [...facts.incidents, ...facts.in_progress_maintenances, ...facts.scheduled_maintenances];
  const names = [...new Set(all.flatMap(e => e.affected_components.map(c => c.name)))].filter(name => mentions(context, name));
  let groups = [];
  const host = url.hostname.replace(/^www\./, "").replace(/\.$/, "");
  if (!names.length) {
    if (/\bchatgpt\b/i.test(context) || host === "chatgpt.com") groups.push("ChatGPT");
    if (/\b(?:api|rest|models|responses|embeddings)\b/i.test(context) || host === "api.openai.com") groups.push("APIs");
  }
  const scoped = names.length || groups.length;
  const matches = c => names.length ? names.includes(c.name) : groups.includes(c.group_name);
  const select = list => {
    const matching = list.filter(e => !scoped || e.affected_components.some(matches));
    const unassigned = scoped ? list.filter(e => !e.affected_components.length || e.affected_components.some(c => names.length ? !c.name : !c.group_name)) : [];
    return { publisher_listed_count: list.length, matching_count: matching.length, matching: matching.slice(0, 5),
      omitted_matching: Math.max(0, matching.length - 5), unassigned_count: unassigned.length,
      unassigned: unassigned.slice(0, 5), omitted_unassigned: Math.max(0, unassigned.length - 5),
      other_scope_count: list.filter(e => scoped && !matching.includes(e) && !unassigned.includes(e)).length };
  };
  const { incidents, in_progress_maintenances, scheduled_maintenances, ...base } = facts;
  return { ...base, requested_components: names, requested_groups: groups,
    current_incidents: select(incidents), in_progress_maintenance: select(in_progress_maintenances), scheduled_maintenance: select(scheduled_maintenances),
    matching_rule: "Exact publisher component names, otherwise publisher group ChatGPT/APIs. Explicit component prose takes priority over inferred API/hostname scope. Unassigned events stay unknown; no matching event is not proof of operational service." };
}

async function publisher(fetcher) {
  if (cached && Date.now() - cached.at < TTL) return cached.facts;
  const response = await fetcher(SOURCE, { method: "GET", redirect: "manual", headers: { "user-agent": UA, accept: "application/json", "cache-control": "no-cache" }, signal: AbortSignal.timeout(6000), cf: { cacheTtl: 0 } });
  if (!response.ok || !/\bjson\b/i.test(response.headers.get("content-type") || "")) {
    await response.body?.cancel().catch(() => {}); throw new Error("OpenAI status source HTTP " + response.status);
  }
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > 262144) throw new Error("Oversized OpenAI status response");
      chunks.push(part.value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const at = Date.now(), facts = openaiFacts(JSON.parse(new TextDecoder().decode(bytes)), at, response.headers);
  cached = { at, facts }; return facts;
}

export async function evidenceOpenaiUptime(url, context, historical, asOf, edge, observation, fetcher) {
  let service = null, error = null;
  try { service = openaiView(await publisher(fetcher), context, url); }
  catch (e) { error = String(e).slice(0, 180); }
  let summary;
  if (observation.availability_status === "server_error") summary = `${url.href} is reachable but not available: HTTP ${observation.status_code} in ${observation.response_time_ms} ms. `;
  else if (observation.availability_status === "client_error") summary = `${url.href} is reachable (HTTP ${observation.status_code}, ${observation.response_time_ms} ms); this client-error response does not establish application health. `;
  else if (observation.reachable) summary = `${url.href} answered HTTP ${observation.status_code} in ${observation.response_time_ms} ms${observation.availability_status === "redirect" ? "; the redirect target was not followed or checked" : ""}. `;
  else summary = `${url.href} could not be reached from this worker in this attempt; that is not proof of a global outage. `;
  if (historical) summary = "Historical uptime and a complete incident archive are unavailable from this current-event source. No SLA percentage is inferred. Current observation: " + summary;
  if (service) {
    const list = service.current_incidents;
    summary += `OpenAI's official current-event snapshot lists ${list.publisher_listed_count} ongoing incidents. `;
    const scope = [...service.requested_components, ...service.requested_groups].join(", ");
    if (scope) summary += `Publisher scope ${scope}: ${list.matching_count} matching, ${list.unassigned_count} unassigned, ${list.other_scope_count} other-scope incidents. `;
    const events = [...list.matching, ...list.unassigned].filter((e, i, a) => a.findIndex(x => x.id === e.id) === i);
    for (const event of events.slice(0, 2)) {
      summary += `Publisher incident: "${event.name}" (${event.status}). `;
      if (event.latest_update) summary += `Publisher update${event.publisher_updated_at ? " at " + event.publisher_updated_at : ""}: "${event.latest_update.slice(0, 400)}${event.latest_update.length > 400 || event.omitted_update_characters ? "…" : ""}". `;
    }
    if (events.length > 2 || list.omitted_matching || list.omitted_unassigned) summary += "Additional incident detail omitted; see the source. ";
    if (/\bmaintenance\b/i.test(context) || service.in_progress_maintenance.publisher_listed_count) summary += `Publisher maintenance: ${service.in_progress_maintenance.matching_count} matching in progress; ${service.scheduled_maintenance.matching_count} matching scheduled. Planned windows do not establish downtime. `;
    if (service.source_http_age_seconds != null) summary += `Source HTTP Age: ${service.source_http_age_seconds}s${service.source_cache_state ? " (cache " + service.source_cache_state + ")" : ""}; retrieval does not establish origin freshness. `;
    summary += "No matching incident is not proof of operational service. ";
  } else summary += "OpenAI's official current-event source could not be read; provider status is unknown. ";
  summary += "This is a point-in-time, single-vantage observation, not a historical uptime percentage.";
  return { answer: summary, intent: "SERVER_UPTIME_MONITOR_GENERAL", url: url.href, host: url.hostname, summary,
    ...observation, as_of: asOf, up: observation.reachable, is_up: observation.available ? 1 : 0, https: url.protocol === "https:",
    availability_rule: "up is the registered legacy host-answered boolean; available/is_up mean an HTTP response below 500; healthy means HTTP 200-399",
    check_type: "point-in-time availability check, not a historical uptime percentage",
    latency_measurement: "time to HTTP response headers in milliseconds; not separately measured DNS/TCP/TLS phases",
    vantage: edge?.colo || "one Cloudflare Worker location", uptime_percentage: null, historical_coverage: "unavailable",
    confidence: observation.reachable ? 0.96 : 0.8, source: [url.href, ...(service ? [SOURCE] : [])].join("; "),
    attribution: "Live manual-redirect HTTP GET of the supplied/inferred target. Current incident and maintenance facts attributed to OpenAI's documented public status API; component scope is publisher-reported, not independent monitoring.",
    service, ...(error ? { publisher_error: error } : {}), ...(historical ? { measurement_requirements: { requested_context: context, uptime_percentage: null,
      required: "Explicit measurement window, continuous observations, service scope and contractual exclusion rules; current events provide none of these" } } : {}) };
}
