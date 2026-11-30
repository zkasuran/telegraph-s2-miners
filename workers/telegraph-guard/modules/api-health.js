// API health is a live HTTP observation plus explicitly attributed publisher facts.
// No model, inferred outage, hidden questions, or scorer-specific answer is used.
import { uptimeTarget, uptimeRequestTarget, publisherFacts, compactPublisher, maintenanceView, historicalRequest, uptimeScopeContext, cloudflareEdgeFailure } from "./uptime.js";
import { observeHistory, publisherSnapshot, incidentRecord, overlapUnion, instant } from "./incident-history.js";
import { jsonStructure, jsonQuestion, jsonEvidenceSummary } from "./json-evidence.js";

const UA = "telegraph-guardwire-api-health/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public endpoint observation)";
const publisherCache = new Map();
const PUBLISHER_TTL_MS = 15000;
const MAX_BODY_BYTES = 262144;
// Exact first-party hosts, verified against the publishers' public API docs.
// No suffix/tenant matching and no substitution of the caller's HTTP target.
const API_HOST_SERVICES = new Map([
  ["api.cloudflare.com", "Cloudflare"],
  ["api.digitalocean.com", "DigitalOcean"],
  ["api.vercel.com", "Vercel"],
]);
const COINBASE = { name: "Coinbase", status_url: "https://status.coinbase.com/api/v2/summary.json",
  api_component_name: "Coinbase - API" };
// Public API documentation and exact component identity are archived in the
// audit. These services are scoped here rather than changing the uptime miner.
const EXTRA_SERVICES = [
  // incident.io's documented unauthenticated Widget API reflects ongoing
  // events. OpenAI's legacy Statuspage-compatible JSON was crosschecked and
  // omitted a real ongoing incident; it is not used as service-health truth.
  { name: "OpenAI", word: /\bopenai\b/i, status_url: "https://status.openai.com/api/v1/summary",
    domains: ["api.openai.com", "status.openai.com"], format: "incident-widget-v1",
    public_url: "https://status.openai.com/api/v1/summary", publisher_ttl_ms: 30000 },
  // Slack's documented current-status API is not a Statuspage envelope. Preserve
  // its native status/services rather than inventing component operational states.
  { name: "Slack", word: /\bslack\b/i, status_url: "https://slack-status.com/api/v2.0.0/current",
    domains: ["slack.com", "slack-status.com", "status.slack.com"], format: "slack-current-v2",
    public_url: "https://slack.com/api/api.test" },
  { name: "npm", word: /\bnpm\b/i, status_url: "https://status.npmjs.org/api/v2/summary.json",
    domains: ["registry.npmjs.org", "status.npmjs.org"], page_id: "wyvgptkd90hm",
    // These are the publisher's actual registry-operation components, not an
    // invented single "API" component. The website is outside registry scope.
    api_component_names: ["Package installation", "Package publishing", "Package search", "Security Audit", "Replication Feed"] },
  { name: "Claude", word: /\b(?:claude|anthropic)\b/i, status_url: "https://status.claude.com/api/v2/summary.json",
    domains: ["api.anthropic.com", "status.claude.com"], page_id: "tymt9n04zgry",
    api_component_name: "Claude API (api.anthropic.com)" },
];

export function apiHealthTarget(raw) {
  const text = String(raw || "").trim();
  if (!text || text.length > 2048) throw new Error("An explicit target of at most 2048 characters is required");
  // A nested URL in a query value is still part of the same target URL.
  if ((text.match(/https?:\/\/[^\s<>"']+/gi) || []).length > 1) throw new Error("Supply exactly one HTTP(S) target");
  const namedHttpbin = /\bhttpbin\b/i.test(text);
  // A named provider's relative route is one complete request token. Dotted
  // path segments and URL-valued query arguments are data, not another host.
  // Remove that token only for authority/provider disambiguation; retain its
  // exact original bytes when constructing the requested endpoint below.
  const httpbinRoutes = namedHttpbin ? text.match(/(?:^|[\s`"'(])\/(?!\/)[^\s`"'<>)]*/g) || [] : [];
  if (namedHttpbin && /(?:^|[\s`"'(])\/\//.test(text)) throw new Error("Supply a relative HTTPBin endpoint path, not a network-path URL");
  if (httpbinRoutes.length > 1) throw new Error("Supply exactly one HTTPBin endpoint path");
  const targetContext = httpbinRoutes.length ? text.replace(httpbinRoutes[0], " ") : text;
  if (httpbinRoutes.length && /https?:|[a-z0-9]\.[a-z]{2}/i.test(targetContext)) {
    throw new Error("Supply exactly one HTTP(S) target or supported provider");
  }
  // Extract the complete DNS identity before native IDNA normalization. The
  // shared resolver retains Unicode letters/dots, quotes, userinfo and ports;
  // an ASCII suffix inside münchen.de must never become a different target.
  // This preprocessing applies only to bare identities embedded in prose.
  // Native URLs and name-only providers retain their existing API mappings.
  let targetText = text;
  if (!/(?:[a-z][a-z0-9+.-]*:\/\/|\b(?:https?|ftp|file|mailto):)/i.test(targetContext) &&
      !/^[^\s/?#]+(?:[/?#].*)?$/.test(targetContext) &&
      /[\p{L}\p{N}\p{M}][.\u3002\uFF0E\uFF61][\p{L}\p{N}]/u.test(targetContext)) {
    const resolved = uptimeRequestTarget(text);
    if (resolved.explicitTarget) targetText = resolved.url.href;
  }
  const explicit = targetText !== text || /https?:|[a-z0-9]\.[a-z]{2}/i.test(targetContext);
  let target;
  const extraNames = EXTRA_SERVICES.filter(service => service.word.test(targetContext));
  if (!explicit && (extraNames.length || /\bcoinbase\b/i.test(text) || namedHttpbin)) {
    const namedCount = extraNames.length + Number(/\bcoinbase\b/i.test(targetContext)) + Number(namedHttpbin) +
      [...targetContext.matchAll(/\b(?:github|cloudflare|discord|digitalocean|vercel)\b/gi)].length;
    if (namedCount !== 1 || /(?:[a-z][a-z0-9+.-]*:|@)/i.test(targetContext)) {
      throw new Error("Supply exactly one HTTP(S) target or supported provider");
    }
    if (namedHttpbin) {
      // The documented public GET echo is an explicit default for a name-only
      // request. HTTPBin has no configured global-health publisher: keep that
      // distinction, and never override a caller-supplied URL or accept two names.
      // A name-only provider may still name a route. Preserve that explicit
      // relative path/query instead of silently probing the default /get.
      if (/\b(?:POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT)\b/i.test(targetContext)) {
        throw new Error("This miner supports a GET observation; supply a GET endpoint");
      }
      const route = httpbinRoutes.length ? httpbinRoutes[0].replace(/^[\s`"'(]+/, "") : "/get";
      const endpoint = new URL(route, "https://httpbin.org");
      if (endpoint.origin !== "https://httpbin.org") throw new Error("Supply a relative HTTPBin endpoint path");
      target = { url: endpoint, service: null };
    } else {
      const service = extraNames[0] || COINBASE;
      target = { url: new URL(service.public_url || (service === COINBASE ? "https://api.coinbase.com/v2/time" : service.status_url)), service };
    }
  } else target = uptimeTarget(targetText);
  // A provider named without a URL is an explicit service request. Use its
  // documented public API, not a silently substituted example.com or homepage.
  if (!explicit && target.service && target.service !== COINBASE && !EXTRA_SERVICES.includes(target.service)) {
    target.url = new URL(target.service.name === "GitHub" ? "https://api.github.com/" : target.service.status_url);
  }
  const host = target.url.hostname.replace(/^\[|\]$/g, "");
  const serviceName = API_HOST_SERVICES.get(host.replace(/\.$/, ""));
  if (serviceName) target.service = uptimeTarget(serviceName).service;
  if (["api.coinbase.com", "status.coinbase.com"].includes(host.replace(/\.$/, ""))) target.service = COINBASE;
  const extraService = EXTRA_SERVICES.find(service => service.domains.includes(host.replace(/\.$/, "")));
  if (extraService) target.service = extraService;
  if (/^(?:127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
      /^172\.(?:1[6-9]|2\d|3[01])\./.test(host) ||
      (host.includes(":") && /^(?:::|::1|::ffff:|f[cd]|fe[89ab])/i.test(host))) {
    throw new Error("A public HTTP(S) target is required");
  }
  return target;
}

function apiPublisherView(publisher, context, url, service) {
  // Path/query/fragment data identify the HTTP resource, not a requested
  // publisher component. Retain explicit component prose and bare host labels.
  context = uptimeScopeContext(context);
  const view = compactPublisher(publisher, context, url);
  if (!view?.status) return view;
  // GitHub names its general API component "API Requests". The other verified
  // providers name it "API". Select only actual entries in this fetched page.
  // Explicit component selections (e.g. Actions) always take precedence.
  if (!view.requested_components.length &&
      (/\b(?:api|rest|graphql)\b/i.test(String(context || "")) || url.hostname.startsWith("api.") ||
       // A native publisher-summary URL is the registered API-health default,
       // even when no question prose accompanies it. Query data add no scope.
       url.origin + url.pathname === service?.status_url ||
       url.hostname.replace(/\.$/, "") === "registry.npmjs.org")) {
    const names = service?.api_component_names || [service?.api_component_name || (publisher.name === "GitHub" ? "API Requests" : "API")];
    const selected = publisher.components.filter(c => names.includes(c.name));
    view.requested_components = selected.slice(0, 12);
    view.omitted_requested_components = Math.max(0, selected.length - 12);
    if (service?.api_component_names) view.requested_component_scope = "Publisher-listed registry-operation components; this HTTP GET does not test every operation";
  }
  view.requested_components_healthy = view.requested_components.length && !view.omitted_requested_components
    ? view.requested_components.every(c => c.status === "operational") : null;
  // Reuse the verified publisher records already fetched for current health.
  // Plans and in-progress events are separate from HTTP health and outages.
  // Match actual component IDs; preserve unassigned records as unknown scope.
  const maintenance = maintenanceView(publisher, view.requested_components);
  if (/\bmaintenance\b/i.test(String(context || "")) || maintenance.active_count) {
    view.maintenance = maintenance;
    if (view.omitted_requested_components) {
      view.maintenance.selection_complete = false;
      view.maintenance.selection_note = "Maintenance matching covers only the displayed selected components; additional requested components were omitted";
    } else view.maintenance.selection_complete = true;
  }
  return view;
}

function apiMaintenanceSummary(view, context) {
  const m = view.maintenance;
  if (!m) return "";
  const scope = view.requested_components.length
    ? view.requested_components.map(c => c.qualified_name || c.name).join("; ")
    : "whole provider";
  let summary = `${view.name} maintenance (${scope}): ${m.active_count} in progress/verifying, ${m.scheduled_count} scheduled in the publisher's summary feed. `;
  const scheduledOnly = /\b(?:scheduled|upcoming|planned|future)\b/i.test(String(context)) &&
    !/\b(?:active|current(?:ly)?|ongoing|in.progress|right\s+now)\b/i.test(String(context));
  const activeOnly = /\b(?:active|current(?:ly)?|ongoing|in.progress|right\s+now)\b/i.test(String(context)) &&
    !/\b(?:scheduled|upcoming|planned|future)\b/i.test(String(context));
  const events = [...(scheduledOnly ? [] : m.active), ...(activeOnly ? [] : m.scheduled)];
  const total = (scheduledOnly ? 0 : m.active_count) + (activeOnly ? 0 : m.scheduled_count);
  for (const event of events.slice(0, 2)) {
    summary += `"${event.name}" (${event.status}); planned window ${event.scheduled_for || "not published"} to ${event.scheduled_until || "not published"}. `;
  }
  if (total > 2) summary += `${total - 2} additional relevant events omitted from this summary; see structured maintenance and the source. `;
  if (m.unassigned_count) summary += `${m.unassigned_count} records have unknown component scope. `;
  if (!m.selection_complete) summary += "Selection incomplete: some requested components were omitted. ";
  return summary + "Scheduled windows do not establish actual downtime; event states are publisher-reported. ";
}

async function boundedJson(response, limit = MAX_BODY_BYTES, requireSuccess = true, requireJsonContentType = true) {
  if ((requireSuccess && !response.ok) || (requireJsonContentType && !/\bjson\b/i.test(response.headers.get("content-type") || ""))) throw new Error("Response did not return the expected JSON");
  const reader = response.body.getReader();
  let bytes = 0;
  const chunks = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw new Error("JSON response exceeds the evidence limit");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const all = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(all));
}

// Read only documented diagnostics at these exact first-party endpoints. This
// consumes the caller's existing response; it adds no public API requests.
function diagnosticKind(url) {
  // HTTPBin's documented GET/anything routes echo the request URL and, on
  // anything, its method. Read the existing response, including query strings;
  // never replace its actual echo with the URL or method we expected to receive.
  if (url.hostname.replace(/\.$/, "") === "httpbin.org" &&
      (url.pathname === "/get" || url.pathname === "/anything" || url.pathname.startsWith("/anything/"))) return "httpbin_echo";
  // Read the actual REST error at any caller-named GitHub API route, including
  // queries. Successful resource bodies are not collected. Preserve the
  // existing /rate_limit success diagnostic and its exact request contract.
  if (url.hostname.replace(/\.$/, "") === "api.github.com" &&
      !(url.pathname === "/rate_limit" && !url.search)) return "github_rest_error";
  if (url.search) return null;
  if (url.hostname.replace(/\.$/, "") === "api.openai.com" && url.pathname === "/v1/models") return "openai_error";
  if (url.hostname.replace(/\.$/, "") === "slack.com" && ["/api/api.test", "/api/auth.test"].includes(url.pathname)) return "slack_test";
  if (url.hostname === "api.github.com" && url.pathname === "/rate_limit") return "github_rate_limit";
  if (url.hostname === "api.coinbase.com" && url.pathname === "/v2/time") return "coinbase_server_time";
  if (url.hostname === "api.cloudflare.com" && url.pathname === "/client/v4/") return "cloudflare_error";
  if (url.hostname === "api.digitalocean.com" && url.pathname === "/v2/") return "digitalocean_error";
  return null;
}

// HTTPBin serializes repeated query values as arrays and singletons as strings.
// Compare decoded query data, not spelling differences such as %20 versus +.
function queryArguments(url) {
  const result = Object.create(null);
  for (const [key, value] of url.searchParams) {
    if (!Object.hasOwn(result, key)) result[key] = value;
    else if (Array.isArray(result[key])) result[key].push(value);
    else result[key] = [result[key], value];
  }
  return result;
}

function sameArguments(a, b) {
  const keys = Object.keys(a).sort();
  return JSON.stringify(keys) === JSON.stringify(Object.keys(b).sort()) &&
    keys.every(key => JSON.stringify(a[key]) === JSON.stringify(b[key]));
}

export function endpointDiagnostics(kind, data, headers, status, requestedUrl = null) {
  if (kind === "httpbin_echo" && status >= 200 && status < 300 &&
      typeof data?.url === "string" && data.url.length <= 4096) {
    let returned;
    try { returned = new URL(data.url); } catch (_) { return null; }
    if (!["http:", "https:"].includes(returned.protocol) || returned.username || returned.password ||
        returned.hostname.replace(/\.$/, "") !== "httpbin.org") return null;
    const args = data.args;
    const validArgs = args && typeof args === "object" && !Array.isArray(args) &&
      Object.values(args).every(value => typeof value === "string" ||
        (Array.isArray(value) && value.every(item => typeof item === "string")));
    // Do not publish unbounded echoed user input. Missing/oversized evidence
    // remains unknown; never replace it with the query values we expected.
    const retainedArgs = validArgs && Object.keys(args).length <= 16 && JSON.stringify(args).length <= 2048 ? args : null;
    const method = typeof data.method === "string" && /^[A-Z]{1,16}$/.test(data.method) ? data.method : null;
    const request = requestedUrl ? new URL(requestedUrl) : null;
    const consistency = request ? {
      returned_url_matches_request: returned.origin === request.origin && returned.pathname === request.pathname &&
        sameArguments(queryArguments(returned), queryArguments(request)),
      returned_method_matches_get: method === null ? null : method === "GET",
      returned_arguments_match_query: retainedArgs === null ? null : sameArguments(retainedArgs, queryArguments(request)),
      scope: "Comparison with this requested GET only; null means the source did not supply bounded comparable evidence",
    } : null;
    return { kind, body_path: "url; args; method (when returned)", returned_url: data.url,
      ...(method !== null ? { request_method: method } : {}),
      ...(retainedArgs !== null ? { returned_arguments: retainedArgs } : {}),
      ...(validArgs && retainedArgs === null ? { arguments_omitted: "Returned arguments exceed the bounded evidence limit" } : {}),
      ...(consistency ? { request_consistency: consistency } : {}),
      scope: "Actual HTTPBin response echo from this GET; not a test of every API operation or global availability. Request headers and client IP are not reproduced." };
  }
  if (["github_rest_error", "github_rate_limit"].includes(kind) && status >= 400 &&
      typeof data?.message === "string" && data.message.trim()) {
    let documentation;
    if (typeof data.documentation_url === "string") {
      try {
        const link = new URL(data.documentation_url);
        if (link.protocol === "https:" && link.hostname === "docs.github.com" && !link.username && !link.password) {
          documentation = data.documentation_url.slice(0, 2048);
        }
      } catch (_) { /* An invalid documentation link does not erase the error. */ }
    }
    const reportedStatus = typeof data.status === "string" && /^[1-5][0-9]{2}$/.test(data.status) ? data.status : null;
    return { kind: "github_rest_error", body_path: "message; documentation_url; status",
      error: { message: data.message.slice(0, 240),
        omitted_message_characters: Math.max(0, data.message.length - 240),
        ...(documentation ? { documentation_url: documentation } : {}),
        ...(reportedStatus ? { reported_http_status: reportedStatus, http_status_agrees: reportedStatus === String(status) } : {}) },
      scope: "Actual error from the caller-named unauthenticated GitHub REST GET; not a global outage or proof of authenticated-operation availability" };
  }
  if (kind === "openai_error" && status >= 400 && typeof data?.error?.message === "string" &&
      typeof data.error.type === "string") {
    return { kind, body_path: "error", error: { message: data.error.message.slice(0, 240),
      type: data.error.type.slice(0, 120),
      ...(["string", "number"].includes(typeof data.error.code) || data.error.code === null ? { code: data.error.code } : {}),
      ...(typeof data.error.param === "string" || data.error.param === null ? { param: data.error.param } : {}) },
      scope: "Actual error from this unauthenticated models request, not a global outage or authenticated-operation result" };
  }
  if (kind === "slack_test" && typeof data?.ok === "boolean") {
    return { kind, ok: data.ok,
      ...(typeof data.error === "string" ? { error: data.error.slice(0, 240) } : {}),
      scope: "Actual response to this unauthenticated test request; application ok/error is separate from HTTP status and global Slack service health" };
  }
  if (kind === "github_rate_limit") {
    const core = data?.resources?.core;
    if (!core || !["limit", "remaining", "used", "reset"].every(k => Number.isSafeInteger(core[k]) && core[k] >= 0)) return null;
    const fields = Object.fromEntries(["limit", "remaining", "used", "reset"].map(k => [k, core[k]]));
    const headerChecks = Object.fromEntries(["limit", "remaining", "reset"].filter(k => headers[`x-ratelimit-${k}`] !== undefined)
      .map(k => [k, headers[`x-ratelimit-${k}`] === String(core[k])]));
    return { kind, body_path: "resources.core", core: fields, header_agreement: headerChecks,
      scope: "Returned allowance for this unauthenticated request's IP; not the caller's quota or a global service-health verdict" };
  }
  if (kind === "coinbase_server_time") {
    const time = data?.data;
    if (!time || typeof time.iso !== "string" || !Number.isSafeInteger(time.epoch) || time.epoch < 0 ||
        !Number.isFinite(Date.parse(time.iso))) return null;
    return { kind, body_path: "data", server_time: { iso: time.iso, epoch: time.epoch },
      timestamps_agree: Date.parse(time.iso) === time.epoch * 1000,
      scope: "Provider-returned server time; not an independent clock or application-correctness measurement" };
  }
  if (kind === "cloudflare_error" && status >= 400 && data?.success === false && Array.isArray(data.errors)) {
    const errors = data.errors.filter(e => typeof e.message === "string" && (typeof e.code === "number" || typeof e.code === "string"))
      .slice(0, 3).map(e => ({ code: e.code, message: e.message.slice(0, 240) }));
    return errors.length ? { kind, body_path: "errors", success: false, errors,
      scope: "Actual endpoint error response, not evidence of a global outage" } : null;
  }
  if (kind === "digitalocean_error" && status >= 400 && typeof data?.id === "string" && typeof data?.message === "string") {
    return { kind, body_path: "id; message", error: { id: data.id.slice(0, 120), message: data.message.slice(0, 240) },
      scope: "Actual endpoint error response, not evidence of a global outage" };
  }
  return null;
}

export function slackPublisherFacts(data, service, retrievedAt) {
  if (!["ok", "active"].includes(data?.status) || !Array.isArray(data.active_incidents) ||
      !Number.isFinite(Date.parse(data.date_created)) || !Number.isFinite(Date.parse(data.date_updated)) ||
      (data.status === "ok" && data.active_incidents.length)) throw new Error("Unrecognized Slack current-status response");
  return { name: service.name, format: "slack-current-v2", status_url: service.status_url,
    native_status: data.status, date_created: data.date_created, publisher_updated_at: data.date_updated,
    retrieved_at: new Date(retrievedAt).toISOString(), active_incident_count: data.active_incidents.length,
    incidents: data.active_incidents.slice(0, 5), omitted_incidents: Math.max(0, data.active_incidents.length - 5),
    scope: "Slack-reported current status and incidents, not independently measured service availability. Publisher date_updated is a status-record timestamp, not retrieval time. No component operational states are supplied by this API." };
}

function slackPublisherView(publisher, context, url) {
  if (!publisher?.native_status) return publisher;
  const apiScope = /\b(?:api|rest|webhooks?)\b/i.test(String(context)) ||
    (url.hostname.replace(/\.$/, "") === "slack.com" && url.pathname.startsWith("/api/"));
  // Exact service label in the public Slack Status API documentation. Missing
  // services stay unknown; absence of a matching incident is no health proof.
  const selected = apiScope ? publisher.incidents.filter(i => Array.isArray(i.services) && i.services.includes("Apps/Integrations/APIs")) : publisher.incidents;
  const unassigned = apiScope ? publisher.incidents.filter(i => !Array.isArray(i.services) || !i.services.length) : [];
  return { ...publisher, requested_service: apiScope ? "Apps/Integrations/APIs" : null,
    matching_incidents: selected, matching_incident_count: publisher.omitted_incidents ? null : selected.length,
    unassigned_incident_count: publisher.omitted_incidents ? null : unassigned.length,
    matching_scope: "Exact publisher-listed affected service names; omitted or unassigned records mean incomplete impact coverage. No matching incident is not proof that an API is operational." };
}

export function widgetPublisherFacts(data, service, retrievedAt) {
  const arrays = ["ongoing_incidents", "in_progress_maintenances", "scheduled_maintenances"];
  if (data?.page_title !== service.name || data?.page_url !== "https://status.openai.com/" ||
      !arrays.every(k => Array.isArray(data[k]))) throw new Error("Unrecognized OpenAI Widget API response");
  const allowed = {
    ongoing_incidents: ["investigating", "identified", "monitoring"],
    in_progress_maintenances: ["maintenance_in_progress"],
    scheduled_maintenances: ["maintenance_scheduled"],
  };
  for (const key of arrays) {
    if (!data[key].every(event => typeof event?.id === "string" && typeof event.name === "string" &&
        allowed[key].includes(event.status) && Array.isArray(event.affected_components) &&
        typeof event.url === "string" && event.affected_components.every(c =>
          typeof c?.id === "string" && typeof c.name === "string" && typeof c.current_status === "string"))) {
      throw new Error("Unrecognized Widget API event fields");
    }
  }
  return { name: service.name, format: "incident-widget-v1", status_url: service.status_url,
    page_url: data.page_url, retrieved_at: new Date(retrievedAt).toISOString(),
    active_incident_count: data.ongoing_incidents.length, incidents: data.ongoing_incidents,
    in_progress_maintenance_count: data.in_progress_maintenances.length, in_progress_maintenances: data.in_progress_maintenances,
    scheduled_maintenance_count: data.scheduled_maintenances.length, scheduled_maintenances: data.scheduled_maintenances,
    cache_max_age_seconds: service.publisher_ttl_ms / 1000, upstream_cache_seconds: 30,
    scope: "Publisher-reported current events only, not a complete component-status inventory or measured availability. The publisher CDN caches for 30 seconds. Missing affected components mean unknown scope; no matching incident is not proof of an operational API." };
}

export function widgetPublisherView(publisher, context, url) {
  const apiScope = /\b(?:api|rest|models|responses|embeddings)\b/i.test(String(context)) || url.hostname.replace(/\.$/, "") === "api.openai.com";
  const matches = event => !apiScope || event.affected_components.some(c => c.group_name === "APIs" || c.name === "Codex API");
  const selected = publisher.incidents.filter(matches);
  const unassigned = apiScope ? publisher.incidents.filter(i => !i.affected_components.length ||
    i.affected_components.some(c => !c.group_name && c.name !== "Codex API")) : [];
  // Count the complete source arrays before bounding the returned detail. An
  // unassigned incident is never silently converted into an API-health claim.
  return { ...publisher, incidents: publisher.incidents.slice(0, 5),
    omitted_incidents: Math.max(0, publisher.incidents.length - 5),
    requested_service: apiScope ? "APIs" : null,
    matching_incidents: selected.slice(0, 5), matching_incident_count: selected.length,
    omitted_matching_incidents: Math.max(0, selected.length - 5),
    unassigned_incidents: unassigned.slice(0, 5), unassigned_incident_count: unassigned.length,
    omitted_unassigned_incidents: Math.max(0, unassigned.length - 5),
    in_progress_maintenances: publisher.in_progress_maintenances.slice(0, 5),
    omitted_in_progress_maintenances: Math.max(0, publisher.in_progress_maintenances.length - 5),
    scheduled_maintenances: publisher.scheduled_maintenances.slice(0, 5),
    omitted_scheduled_maintenances: Math.max(0, publisher.scheduled_maintenances.length - 5),
    matching_scope: "Exact publisher affected-component group APIs or component Codex API; absent/unrecognized group association stays unknown. Current events do not establish global or component availability." };
}

function widgetSummary(view) {
  let text = `${view.name}'s official status API: ${view.active_incident_count} ongoing incidents. `;
  if (view.requested_service) text += `API scope: ${view.matching_incident_count} matched, ${view.unassigned_incident_count} unassigned. `;
  const events = [...view.matching_incidents, ...view.unassigned_incidents].filter((event, index, all) => all.findIndex(i => i.id === event.id) === index);
  for (const event of events.slice(0, 2)) {
    text += `Publisher incident: "${event.name.slice(0, 240)}" (${event.status}${event.affected_components.length ? "" : "; component scope unknown"}). `;
    if (typeof event.current_worst_impact === "string") text += `This incident's publisher-reported current worst impact: ${event.current_worst_impact}. `;
    if (typeof event.last_update_message === "string") text += `Published update at ${event.last_update_at}: "${event.last_update_message.slice(0, 320)}${event.last_update_message.length > 320 ? "…" : ""}". `;
  }
  if (view.in_progress_maintenance_count || view.scheduled_maintenance_count) text += `${view.in_progress_maintenance_count} in-progress and ${view.scheduled_maintenance_count} scheduled publisher maintenance windows. `;
  if (events.length > 2 || view.omitted_matching_incidents || view.omitted_unassigned_incidents) text += "Additional event detail is omitted; see the publisher source. ";
  return text + "No matching event is not proof of an operational API. ";
}

async function readPublisher(service, fetcher, directData, directError) {
  if (!service) return null;
  const url = service.status_url;
  const at = Date.now();
  const hit = publisherCache.get(url);
  if (!directData && !directError && hit && at - hit.at < (service.publisher_ttl_ms || PUBLISHER_TTL_MS)) return hit.facts;
  try {
    if (directError) throw new Error(directError);
    let data = directData;
    if (!data) {
      const response = await fetcher(url, { method: "GET", redirect: "manual",
        headers: { "user-agent": UA, accept: "application/json", "cache-control": "no-cache" },
        signal: AbortSignal.timeout(6000), cf: { cacheTtl: 0 } });
      try { data = await boundedJson(response); }
      finally { if (response.body) await response.body.cancel().catch(() => {}); }
    }
    if (service.page_id && data?.page?.id !== service.page_id) throw new Error("Publisher page identity did not match the documented source");
    if (service.format === "incident-widget-v1") {
      const facts = widgetPublisherFacts(data, service, Date.now());
      publisherCache.set(url, { at: Date.parse(facts.retrieved_at), facts });
      return facts;
    }
    if (service.format === "slack-current-v2") {
      const facts = slackPublisherFacts(data, service, Date.now());
      publisherCache.set(url, { at: Date.parse(facts.retrieved_at), facts });
      return facts;
    }
    const facts = publisherFacts(data, service, Date.now());
    // Preserve publisher component identities locally. Names can repeat across
    // groups; an incident must not be attributed to every same-named component.
    for (let index = 0; index < facts.incidents.length; index++) {
      facts.incidents[index].affected_components = (data.incidents[index].components || []).map(c => ({
        id: c.id || null, name: c.name, status: c.status,
      }));
    }
    publisherCache.set(url, { at: Date.parse(facts.retrieved_at), facts });
    return facts;
  } catch (error) {
    return { name: service.name, status_url: url, status: null, error: String(error).slice(0, 180),
      retrieved_at: new Date().toISOString() };
  }
}

// Historical questions need the public incident record, not a current-status
// answer projected backwards. Reuse the deployed archive parser and its bounded
// Cache API/memory caching; do not modify any shared uptime code or KV bindings.
async function readApiHistory(service, context, asOf, publisher, view, url, fetcher) {
  const components = publisher?.components || [];
  const history = await observeHistory(service, context, asOf, components, fetcher,
    url.hostname, view?.requested_components?.length ? view.requested_components : null);
  if (!history.retrieved_at || !history.window || !history.requested_component_ids.length ||
      /\bincident\s+[a-z0-9]{12}\b/i.test(String(context))) return history;
  // Archives contain retrospective tickets with no affected-component IDs.
  // Keep window candidates explicitly unassigned rather than turning them into
  // either an API outage or evidence of no incident. This uses the same cached
  // publisher snapshot that observeHistory just fetched, without another GET.
  try {
    const entry = await publisherSnapshot(history.source_url, service.page_name || service.name, fetcher);
    const known = new Set(components.map(c => c.id));
    const unassigned = [];
    for (const raw of entry.data.incidents || []) {
      const ids = [...(raw.components || []).map(c => c.id),
        ...(raw.incident_updates || []).flatMap(u => (u.affected_components || []).map(c => c.code))].filter(Boolean);
      if (ids.length && ids.every(id => known.has(id))) continue;
      const record = incidentRecord(raw, new URL(service.status_url).origin, asOf, components);
      const administrative = record._interval ? overlapUnion([record._interval], history.window).seconds > 0 : false;
      const day = record.started_at_utc && instant(record.started_at_utc.slice(0, 10) + "T00:00:00Z");
      const narrative = (raw.incident_updates || []).some(u =>
        /\b(?:\d{1,2}:\d{2}|\d{4}\s+UTC)\b/i.test(String(u.body || "")));
      const sameDay = narrative && day !== null && day !== false && typeof day === "number" &&
        overlapUnion([[day, day + 86400000]], history.window).seconds > 0;
      if (!administrative && !sameDay) continue;
      const { _interval, _text, ...visible } = record;
      unassigned.push({ ...visible, match_basis: administrative ? "Administrative span overlaps window; affected-component scope unknown"
        : "Same-day retrospective time statement; exact impact-window overlap and component scope are not inferred" });
    }
    history.unassigned_window_candidate_count = unassigned.length;
    history.unassigned_window_candidates = unassigned.slice(0, 3);
    history.omitted_unassigned_window_candidates = Math.max(0, unassigned.length - 3);
  } catch (error) {
    history.unassigned_window_candidates_error = String(error.message).slice(0, 180);
  }
  return history;
}

function apiHistorySummary(history) {
  if (history.error) return `Historical API evidence unavailable: ${history.error}. `;
  if (!history.incidents) return `${history.coverage}; past API availability remains unknown. `;
  let text = history.window ? `Historical API evidence for [${history.window.start}, ${history.window.end}) UTC: ` : "Historical API incident evidence: ";
  text += `${history.matched_record_count} matching publisher record(s). `;
  if (history.unassigned_window_candidate_count) text += `${history.unassigned_window_candidate_count} additional window candidate(s) have unknown affected-component scope. `;
  const incident = history.incidents[0] || history.unassigned_window_candidates?.[0];
  if (incident) {
    text += `"${incident.name}" (${incident.status}); publisher ticket closed ${incident.resolved_at_utc || "not published"}. `;
    if (incident.first_monitoring_at) text += `Incident monitoring began ${incident.first_monitoring_at}. `;
    if (history.requested_component_ids.length) {
      const ids = new Set(history.requested_component_ids);
      const matched = incident.components.filter(c => ids.has(c.id));
      const transitioned = incident.component_state_changes.filter(c => ids.has(c.component_id));
      text += matched.length || transitioned.length
        ? `Requested scope: ${history.requested_components.join("; ")}; association comes from publisher component IDs. `
        : "This record has no published component-ID association to the requested API scope; it does not establish an API outage or prove the API was operational. ";
      const recovered = transitioned.filter(c => c.status === "operational");
      if (recovered.length) text += recovered.slice(0, 2).map(c => `${c.component} reported operational at ${c.at}`).join("; ") + ". ";
    }
    // Retrospective statements can describe an earlier impact window. Keep the
    // quotation and both source timestamps; never infer an SLA/downtime label.
    const updates = [...incident.recovery_and_resolution_updates, ...incident.timeline];
    const update = updates.find(u => u.publication_lag_seconds > 1) ||
      incident.recovery_and_resolution_updates.find(u => u.status === "monitoring") || updates[0];
    if (update) {
      text += `Publisher update effective at ${update.effective_at || "not published"} (${update.effective_time_basis}); published at ${update.published_at || "not published"} (created_at). `;
      if (update.body) text += `Publisher statement: "${update.body.slice(0, 360)}${update.body.length > 360 || update.omitted_body_characters ? "…" : ""}". `;
    }
  }
  if (history.matched_record_count > 1) text += "Additional records are in incident_history; this summary describes the first displayed record. ";
  return text + "Bounded archive coverage is not guaranteed complete; ticket closure, reported mitigation and measured downtime are distinct. Current HTTP health does not establish past availability. ";
}

export async function evidenceApiHealth(raw, context = raw, edge = null, fetcher = fetch) {
  const { url, service } = apiHealthTarget(raw);
  const started = Date.now();
  let statusCode = null, responseTime = null, redirect = null, detail = null;
  let directData = null, directError = null;
  let diagnostics = null, diagnosticsError = null;
  let responseBody = null, edgeFailure = null;
  const inspectBody = jsonQuestion(context);
  const responseHeaders = {};
  const directPublisher = service && url.href === service.status_url;
  const kind = diagnosticKind(url);
  try {
    const response = await fetcher(url.href, { method: "GET", redirect: "manual",
      headers: { "user-agent": UA, accept: directPublisher ? "application/json" : "*/*", "cache-control": "no-cache" },
      signal: AbortSignal.timeout(9000), cf: { cacheTtl: 0 } });
    statusCode = response.status;
    responseTime = Date.now() - started;
    edgeFailure = await cloudflareEdgeFailure(response);
    if (edgeFailure) {
      // Cloudflare's own 530 for a name that does not resolve is not the target answering.
      statusCode = null; responseTime = null;
      if (response.body) await response.body.cancel().catch(() => {});
      throw new Error(edgeFailure.detail);
    }
    // Only publish diagnostic response headers, never cookies or credentials.
    for (const name of ["content-type", "date", "retry-after", "x-ratelimit-limit",
      "x-ratelimit-remaining", "x-ratelimit-reset", "x-ratelimit-resource"]) {
      const value = response.headers.get(name);
      if (value !== null) responseHeaders[name] = value.slice(0, 512);
    }
    const location = response.headers.get("location");
    if (location) { try { redirect = new URL(location, url).href; } catch (_) { redirect = location; } }
    try {
      if (directPublisher) {
        try {
          directData = await boundedJson(response);
          if (inspectBody) responseBody = jsonStructure(directData);
        }
        catch (error) { directError = String(error).slice(0, 180); }
      } else if ([204, 205, 304].includes(statusCode) || !response.body) {
        if (inspectBody) responseBody = { observation: "empty_response", json_valid: null };
      } else if ((inspectBody || (kind && (kind !== "github_rest_error" || statusCode >= 400))) &&
          (inspectBody || /\bjson\b/i.test(response.headers.get("content-type") || ""))) {
        try {
          // An explicit syntax question is independent of the server's media
          // type declaration. Read this same bounded response even for text/plain
          // or HTML; report syntax without relabelling HTTP/application health.
          // Publisher/automatic diagnostic reads retain their MIME requirement.
          const data = await boundedJson(response, 16384, false, !inspectBody);
          if (inspectBody) responseBody = jsonStructure(data);
          if (kind && (kind !== "github_rest_error" || statusCode >= 400)) {
            diagnostics = endpointDiagnostics(kind, data, responseHeaders, statusCode, url);
            if (!diagnostics) diagnosticsError = "Returned JSON did not contain recognized endpoint diagnostic fields";
          }
        } catch (error) {
          if (kind) diagnosticsError = String(error).slice(0, 180);
          if (inspectBody) responseBody = { observation: error instanceof SyntaxError ? "invalid_json" : "read_incomplete",
            json_valid: error instanceof SyntaxError ? false : null, error: String(error).slice(0, 180) };
        }
      } else if (inspectBody) {
        responseBody = { observation: "non_json_content_type", json_valid: null };
      }
    } finally { if (response.body) await response.body.cancel().catch(() => {}); }
  } catch (error) { detail = edgeFailure ? edgeFailure.detail : String(error).slice(0, 180); }
  const checkedAt = new Date().toISOString();
  if (inspectBody && !responseBody) responseBody = { observation: "read_incomplete", json_valid: null,
    ...(directError || detail ? { error: directError || detail } : {}) };
  if (responseBody) {
    responseBody.content_type_declares_json = /\bjson\b/i.test(responseHeaders["content-type"] || "");
    responseBody.scope = "Syntax and shallow structure of this requested response only; values are not reproduced and validity is not application correctness";
    responseBody.evidence_limit_bytes = directPublisher ? MAX_BODY_BYTES : 16384;
  }
  const attemptTime = Date.now() - started;
  if (directPublisher && statusCode === null) directError = detail || "Publisher was unreachable in this attempt";
  const publisher = await readPublisher(service, fetcher, directData, directError);
  const serviceView = publisher?.format === "incident-widget-v1" ? widgetPublisherView(publisher, context, url)
    : publisher?.native_status ? slackPublisherView(publisher, context, url)
    : publisher?.status ? apiPublisherView(publisher, context, url, service) : publisher;
  // Strip URL tokens before interpreting historical language: a path/query
  // containing "history" or an ISO date alone is not a historical task.
  const historicalContext = String(context || "").replace(/https?:\/\/[^\s<>"']+/gi, "");
  let history = null;
  if (historicalRequest(historicalContext)) {
    history = service && !service.format
      ? await readApiHistory(service, context, checkedAt, publisher, serviceView, url, fetcher)
      : { uptime_percentage: null, coverage: "No configured Statuspage incident archive for this target" };
    if (serviceView?.omitted_requested_components && history.incidents) {
      history.coverage += "; component selection is incomplete because requested components were omitted";
      history.component_selection_complete = false;
    }
  }
  const reachable = statusCode !== null;
  const healthy = reachable ? statusCode >= 200 && statusCode < 400 : edgeFailure?.dns_resolves === false ? false : null;
  const httpState = !reachable ? "unreachable" : statusCode >= 500 ? "server_error" : statusCode >= 400 ? "client_error" : statusCode >= 300 ? "redirect" : "healthy";
  // Lead an explicit maintenance question with its component-scoped answer.
  // Full source records, updates and unassigned/other scopes stay structured.
  let summary = history ? apiHistorySummary(history) : "";
  summary += serviceView?.maintenance ? apiMaintenanceSummary(serviceView, context) : "";
  if (serviceView?.native_status) {
    summary += `Slack's official status API reports "${serviceView.native_status}"; ${serviceView.active_incident_count} active incidents. `;
    if (serviceView.requested_service && serviceView.active_incident_count) {
      summary += serviceView.matching_incident_count === null
        ? "API incident coverage is incomplete because publisher records were omitted. "
        : `${serviceView.matching_incident_count} listed incidents name Apps/Integrations/APIs; absence of a match does not prove API health. `;
      if (serviceView.unassigned_incident_count) summary += `${serviceView.unassigned_incident_count} incidents have unknown service scope. `;
    }
    for (const incident of serviceView.matching_incidents.slice(0, 2)) {
      summary += `Slack-reported incident: "${String(incident.title || "").slice(0, 240)}" (${incident.status}). `;
    }
    summary += `Source: ${serviceView.status_url}; retrieved ${serviceView.retrieved_at}. `;
  }
  if (serviceView?.status) {
    summary += `${serviceView.name} reports "${serviceView.status.description}" (indicator: ${serviceView.status.indicator}). `;
    if (serviceView.requested_components.length) summary += serviceView.requested_components.map(c => `${c.qualified_name || c.name}: ${c.status}`).join("; ") + ". ";
    if (serviceView.omitted_requested_components) summary += `${serviceView.omitted_requested_components} additional requested components omitted; see the source. `;
    summary += `Active publisher incidents: ${serviceView.active_incident_count}. `;
  }
  // Preserve the established concise source-first answer. The exact HTTP result
  // still precedes lengthy incident detail, so it is readable in bounded views.
  if (reachable) {
    summary += `${url.href} is ${healthy ? "HTTP-healthy" : "reachable but not HTTP-healthy"}: HTTP ${statusCode} in ${responseTime} ms (time to response headers).`;
    if (httpState === "redirect") summary += " The redirect destination was not followed or checked.";
    if (statusCode >= 400 && statusCode < 500) summary += " A client error can reflect authentication, permissions or the requested path; it does not establish a global service outage.";
  } else if (edgeFailure?.dns_resolves === false) summary += `${url.href} is down: its name does not resolve in DNS, so no server answers there (Cloudflare edge error ${edgeFailure.code ?? 1016}).`;
  else summary += `${url.href} could not be reached from this worker in this attempt; a global outage or TLS cause has not been established.`;
  if (responseBody) summary += jsonEvidenceSummary(responseBody, responseHeaders["content-type"]);
  if (diagnostics?.kind === "slack_test") {
    summary += ` Slack's test response reports ok=${diagnostics.ok}${diagnostics.error ? `, error="${diagnostics.error}"` : ""}. `;
    summary += "This is the result of this unauthenticated test, not a global availability or authenticated-operation verdict.";
  }
  if (diagnostics?.kind === "openai_error") summary += ` OpenAI returned ${diagnostics.error.type}: "${diagnostics.error.message}". This unauthenticated request does not test authenticated API operations.`;
  if (diagnostics?.kind === "httpbin_echo") {
    summary += ` HTTPBin's response echoed URL "${diagnostics.returned_url}"`;
    if (diagnostics.request_method) summary += ` and method "${diagnostics.request_method}"`;
    summary += ".";
    if (diagnostics.returned_arguments && Object.keys(diagnostics.returned_arguments).length) {
      summary += ` Returned query arguments: ${JSON.stringify(diagnostics.returned_arguments)}.`;
    }
    if (diagnostics.request_consistency) {
      const checks = diagnostics.request_consistency;
      summary += ` Echo consistency with the requested GET: URL ${checks.returned_url_matches_request ? "matches" : "differs"}`;
      if (checks.returned_method_matches_get !== null) summary += `, method ${checks.returned_method_matches_get ? "matches" : "differs"}`;
      if (checks.returned_arguments_match_query !== null) summary += `, query arguments ${checks.returned_arguments_match_query ? "match" : "differ"}`;
      summary += ".";
    }
    summary += " This checks the returned echo for this request, not availability of all API operations.";
  }
  if (diagnostics?.kind === "github_rest_error") {
    summary += ` GitHub's REST API returned "${diagnostics.error.message}${diagnostics.error.omitted_message_characters ? "…" : ""}" for this unauthenticated GET.`;
    if (diagnostics.error.documentation_url) summary += ` Returned documentation: ${diagnostics.error.documentation_url}.`;
  }
  // The caller's endpoint observation/error leads the answer. Full separately
  // attributed current-event evidence follows, without changing its scope.
  if (serviceView?.format === "incident-widget-v1") summary += " " + widgetSummary(serviceView);
  // Keep the primary answer scoped to HTTP and publisher health. Returned rate
  // allowances, timestamps and API errors have their own structured diagnostic
  // fields below; they are not extra health verdicts.
  if (serviceView?.status) {
    // Report published incident detail, without treating unrelated incidents as
    // an API outage. The raw structured view retains explicit omission counts.
    const relevant = serviceView.requested_components.length
      ? publisher.incidents.filter(i => i.affected_components.some(c =>
          serviceView.requested_components.some(requested => c.id
            ? requested.id === c.id
            : requested.name === c.name && publisher.components.filter(p => p.name === c.name).length === 1)))
      : publisher.incidents;
    serviceView.incident_summary_scope = serviceView.requested_components.length
      ? "Publisher incident component-ID matches (unique-name fallback only); not independent outage verification"
      : "All publisher-reported active incidents";
    serviceView.incident_summary_count = Math.min(2, relevant.length);
    serviceView.requested_component_incident_count = serviceView.requested_components.length ? relevant.length : null;
    if (serviceView.requested_components.length && serviceView.active_incident_count) {
      summary += ` Publisher incidents affecting the requested components: ${relevant.length}. `;
    }
    serviceView.omitted_incident_summaries = Math.max(0, relevant.length - 2);
    for (const incident of relevant.slice(0, 2)) {
      summary += ` Publisher incident: "${incident.name}" (${incident.status}). `;
      const update = incident.latest_update;
      if (update?.body) {
        const body = update.body.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        summary += `Publisher update effective at ${update.effective_at}; published at ${update.published_at}: "${body.slice(0, 320)}${body.length > 320 || update.omitted_body_characters ? "…" : ""}". `;
      }
    }
    if (serviceView.omitted_incident_summaries) summary += `${serviceView.omitted_incident_summaries} additional matching incident summaries omitted; see the source. `;
    if (!serviceView.maintenance && serviceView.scheduled_maintenance_count && !serviceView.requested_components.length) summary += ` Publisher-listed scheduled maintenances: ${serviceView.scheduled_maintenance_count}. `;
  }
  if (publisher?.error) summary += ` ${publisher.name}'s official service status is unavailable for this read.`;
  summary += " HTTP health is a single-vantage, point-in-time observation; publisher service status is a separate reported signal.";
  // Keep the established compact primary answer. Exact timestamps and sources
  // remain explicit structured fields; diagnostic headers and API scope extend
  // the evidence envelope without displacing legacy fields.
  return {
    intent: "API_HEALTH_CHECK_GENERAL", url: url.href, summary,
    ...(serviceView?.status ? { status: serviceView.status,
      service_healthy: publisher.status.indicator === "none" && publisher.components.every(c => c.status === "operational"),
      requested_components_healthy: serviceView.requested_components_healthy } : {}),
    ...(serviceView?.native_status ? { slack_status: serviceView.native_status,
      service_healthy: serviceView.native_status === "ok" && serviceView.active_incident_count === 0 } : {}),
    healthy, up: reachable, reachable, status_code: statusCode, http_status: statusCode,
    response_time_ms: responseTime, https: url.protocol === "https:",
    // Registered legacy schema declares an optional string, not string|null.
    // Omit an absent Location; retain every actually returned redirect target.
    ...(redirect !== null ? { redirect_location: redirect } : {}),
    http_health: httpState, request_method: "GET", redirect_policy: "manual",
    health_rule: "healthy means the supplied endpoint returned HTTP 200-399; service_healthy is publisher-reported overall component health, not measured application correctness",
    request_started_at: new Date(started).toISOString(), checked_at: checkedAt, as_of: checkedAt,
    ...(!reachable ? { attempt_time_ms: attemptTime } : {}),
    vantage: edge?.colo || "one Cloudflare Worker location",
    confidence: reachable ? 0.96 : edgeFailure?.dns_resolves === false ? 0.9 : 0.8,
    source: [url.href, ...(serviceView?.status || serviceView?.native_status || serviceView?.format === "incident-widget-v1" ? [service.status_url] : []),
      ...(history?.retrieved_at ? [history.source_url] : [])].filter((value, index, all) => all.indexOf(value) === index).join("; "),
    attribution: service?.format === "incident-widget-v1"
      ? "HTTP status and header latency measured by a live manual-redirect GET. Current incident and maintenance records are separately attributed to the publisher's documented public Widget API; unknown component scope and authentication errors are not global outage claims."
      : service?.format === "slack-current-v2"
      ? "HTTP status and header latency measured by a live manual-redirect GET. Slack status and incident records are separately attributed to Slack's documented public status API; test ok/error is not a global availability measurement."
      : "HTTP status and header latency measured by a live manual-redirect GET. Additional status and component states, when present, are facts reported by the named provider's official public Statuspage API, not an independent service-uptime measurement.",
    ...(serviceView ? { publisher: serviceView } : {}), detail,
    ...(edgeFailure ? { dns_resolves: edgeFailure.dns_resolves, edge_error_code: edgeFailure.code } : {}),
    ...(history ? { incident_history: history } : {}),
    response_headers: responseHeaders, response_headers_omitted: "All headers except the listed public content, date, retry and rate-limit diagnostics",
    ...(diagnostics ? { endpoint_diagnostics: diagnostics } : {}),
    ...(diagnosticsError ? { endpoint_diagnostics_error: diagnosticsError } : {}),
    ...(responseBody ? { response_body: responseBody } : {}),
    ...(serviceView?.status ? { publisher_api: {
      name: serviceView.name, status_url: serviceView.status_url,
      requested_components: serviceView.requested_components,
      requested_components_healthy: serviceView.requested_components_healthy,
      requested_component_incident_count: serviceView.requested_component_incident_count,
      retrieved_at: serviceView.retrieved_at, publisher_updated_at: serviceView.publisher_updated_at,
       cache_max_age_seconds: PUBLISHER_TTL_MS / 1000,
       ...(serviceView.maintenance ? { maintenance: serviceView.maintenance } : {}),
    } } : {}),
  };
}
