// Availability facts are HTTP observations and publisher-reported Statuspage fields.
// No model, historical percentage estimate, or scorer-specific answer is used.
import { parseSafetyUrl } from "./url-safety.js";
import { observeHistory, historySummary, publisherSnapshot, calendarDates, calendarMonth, historyWindow } from "./incident-history.js";
import { selectedComponents } from "./component-scope.js";
import { observeCalendar } from "./publisher-uptime.js";
import { evidenceOpenaiUptime } from "./openai-uptime.js";

const UA = "telegraph-guardwire-uptime/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public status observations)";
// Match a complete Unicode DNS identity before the native parser performs IDNA
// domain-to-ASCII conversion (https://url.spec.whatwg.org/#concept-domain-to-ascii).
// An ASCII word boundary inside münchen.de must not turn it into nchen.de.
const DNS_DOT = String.raw`[.\u3002\uFF0E\uFF61]`;
const DNS_HOST = String.raw`(?:[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]*[\p{L}\p{N}\p{M}])?${DNS_DOT})+[\p{L}\p{M}]{2,63}(?![\p{L}\p{N}\p{M}_-])`;
const DNS_START = String.raw`(?<![\p{L}\p{N}\p{M}_.\u3002\uFF0E\uFF61@-])`;
// Literal IP authorities are HTTP targets too. Match the complete token first,
// then let the native URL parser validate octets, IPv6 syntax and the port.
// IPv6 requires brackets, as in the HTTP URL authority grammar. Do not infer
// a provider/component from its IP address or from an address in a URL path.
const IP_HOST = String.raw`(?:(?:[0-9]{1,3}\.){3}[0-9]{1,3}(?![\p{L}\p{N}\p{M}_.-])|\[[0-9a-f:.]+\])`;
const HTTP_HOST = String.raw`(?:${DNS_HOST}${DNS_DOT}?|${IP_HOST})`;
const SERVICES = [
  { name: "GitHub", word: /\bgithub\b/i, url: "https://github.com/", domains: ["github.com", "www.github.com", "api.github.com", "www.githubstatus.com", "githubstatus.com"], status_url: "https://www.githubstatus.com/api/v2/summary.json" },
  { name: "Cloudflare", page_name: "Cloudflare Status", word: /\bcloudflare\b/i, url: "https://www.cloudflare.com/", domains: ["cloudflare.com", "www.cloudflare.com", "www.cloudflarestatus.com", "cloudflarestatus.com"], status_url: "https://www.cloudflarestatus.com/api/v2/summary.json" },
  { name: "Discord", word: /\bdiscord\b/i, url: "https://discord.com/", domains: ["discord.com", "www.discord.com", "discordstatus.com", "www.discordstatus.com"], status_url: "https://discordstatus.com/api/v2/summary.json" },
  { name: "DigitalOcean", word: /\bdigitalocean\b/i, url: "https://www.digitalocean.com/", domains: ["digitalocean.com", "www.digitalocean.com", "status.digitalocean.com"], status_url: "https://status.digitalocean.com/api/v2/summary.json" },
  { name: "Vercel", word: /\bvercel\b/i, url: "https://vercel.com/", domains: ["vercel.com", "www.vercel.com", "vercel-status.com", "www.vercel-status.com"], status_url: "https://www.vercel-status.com/api/v2/summary.json" },
  { name: "npm", page_id: "wyvgptkd90hm", word: /\bnpm\b/i, url: "https://registry.npmjs.org/", domains: ["registry.npmjs.org", "www.npmjs.com", "npmjs.com", "status.npmjs.org"], status_url: "https://status.npmjs.org/api/v2/summary.json" },
  { name: "Claude", page_id: "tymt9n04zgry", word: /\b(?:claude|anthropic)\b/i, url: "https://claude.ai/", domains: ["claude.ai", "www.claude.ai", "api.anthropic.com", "platform.claude.com", "status.claude.com"], status_url: "https://status.claude.com/api/v2/summary.json" },
  { name: "Coinbase", page_id: "kr0djjh0jyy9", word: /\bcoinbase\b/i, url: "https://www.coinbase.com/", domains: ["coinbase.com", "www.coinbase.com", "api.coinbase.com", "status.coinbase.com"], status_url: "https://status.coinbase.com/api/v2/summary.json" },
];
const STATUS_TTL = 15000;
const publisherCache = new Map();
// Uptime-only providers: exact publisher page IDs and public /api permissions
// were verified. Shared API-health target resolution retains SERVICES unchanged.
const UPTIME_SERVICES = [
  ...SERVICES,
  { name: "Render", page_id: "tyfhm2rrt1tl", word: /\brender\b/i, url: "https://render.com/", domains: ["render.com", "www.render.com", "status.render.com"], status_url: "https://status.render.com/api/v2/summary.json" },
  { name: "Netlify", page_id: "83dz7syz0j3x", word: /\bnetlify\b/i, url: "https://www.netlify.com/", domains: ["netlify.com", "www.netlify.com", "netlifystatus.com", "www.netlifystatus.com"], status_url: "https://www.netlifystatus.com/api/v2/summary.json" },
  { name: "Twilio", page_id: "gpkpyklzq55q", word: /\btwilio\b/i, url: "https://www.twilio.com/", domains: ["twilio.com", "www.twilio.com", "api.twilio.com", "status.twilio.com"], status_url: "https://status.twilio.com/api/v2/summary.json" },
  { name: "Bitbucket", page_name: "Atlassian Bitbucket", page_id: "bqlf8qjztdtr", word: /\bbitbucket\b/i, url: "https://bitbucket.org/", domains: ["bitbucket.org", "www.bitbucket.org", "api.bitbucket.org", "bitbucket.status.atlassian.com"], status_url: "https://bitbucket.status.atlassian.com/api/v2/summary.json" },
  { name: "Jira", page_id: "7yh3h3y0c0x1", word: /\bjira\b/i, url: "https://www.atlassian.com/software/jira", domains: ["jira-software.status.atlassian.com"], status_url: "https://jira-software.status.atlassian.com/api/v2/summary.json" },
  { name: "Dropbox", page_id: "t34htyd6jblf", word: /\bdropbox\b/i, url: "https://www.dropbox.com/", domains: ["dropbox.com", "www.dropbox.com", "api.dropboxapi.com", "status.dropbox.com"], status_url: "https://status.dropbox.com/api/v2/summary.json" },
  { name: "Zoom", page_id: "14qjgk812kgk", word: /\bzoom\b/i, url: "https://www.zoom.com/", domains: ["zoom.com", "www.zoom.com", "zoom.us", "www.zoom.us", "api.zoom.us", "zoomstatus.com", "www.zoomstatus.com"], status_url: "https://www.zoomstatus.com/api/v2/summary.json" },
  { name: "Sentry", page_id: "t687h3m0nh65", word: /\bsentry\b/i, url: "https://sentry.io/", domains: ["sentry.io", "www.sentry.io", "status.sentry.io"], status_url: "https://status.sentry.io/api/v2/summary.json" },
  { name: "CircleCI", page_id: "6w4r0ttlx5ft", word: /\bcircleci\b/i, url: "https://circleci.com/", domains: ["circleci.com", "www.circleci.com", "status.circleci.com"], status_url: "https://status.circleci.com/api/v2/summary.json" },
  { name: "Asana", page_id: "w58858w0sjxx", word: /\basana\b/i, url: "https://asana.com/", domains: ["asana.com", "www.asana.com", "app.asana.com", "status.asana.com"], status_url: "https://status.asana.com/api/v2/summary.json" },
  { name: "Trello", page_id: "h5frqhb041yq", word: /\btrello\b/i, url: "https://trello.com/", domains: ["trello.com", "www.trello.com", "api.trello.com", "trello.status.atlassian.com"], status_url: "https://trello.status.atlassian.com/api/v2/summary.json" },
  { name: "Slack", schema: "slack", word: /\bslack\b/i, url: "https://slack.com/", domains: ["slack.com", "www.slack.com", "status.slack.com", "slack-status.com"], status_url: "https://slack-status.com/api/v2.0.0/current" },
  { name: "OpenAI", schema: "openai-widget", word: /\b(?:openai|chatgpt)\b/i, url: "https://openai.com/", domains: ["openai.com", "www.openai.com", "api.openai.com", "status.openai.com", "chatgpt.com", "www.chatgpt.com"], status_url: "https://status.openai.com/api/v1/summary" },
];

export function uptimeTarget(raw, services = SERVICES) {
  // WHATWG removes leading/trailing C0 controls and ASCII space only. Unicode
  // whitespace is valid URL path/query data, including inside explicit quotes.
  const text = String(raw || "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  if (!text || text.length > 2048) throw new Error("An explicit HTTP(S) URL, public hostname, or supported service name is required");
  let url, explicitTarget = true;
  try { url = parseSafetyUrl(text); }
  catch (error) {
    // A provider word is an explicit target only when there is no malformed URL.
    // A time such as T18:07 is not a URL scheme. Keep rejecting actual
    // malformed/unsupported scheme inputs, domains, or credentials.
    if (/(?:[a-z][a-z0-9+.-]*:\/\/|\b(?:https?|ftp|file|mailto):|@|[a-z0-9]\.[a-z]{2})/i.test(text) || /^[a-z][a-z0-9+.-]*:/i.test(text)) throw error;
    const names = services.filter(service => service.word.test(text));
    if (names.length !== 1) throw new Error("Supply exactly one URL, hostname, or supported service name (" + services.map(service => service.name).join(", ") + ")");
    url = new URL(names[0].url);
    explicitTarget = false;
  }
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (hostname === "localhost" || /\.(?:localhost|local|internal)$/.test(hostname)) throw new Error("A public hostname is required");
  // Do not infer a whole provider from a user-controlled tenant subdomain.
  return { url, service: services.find(service => service.domains.includes(hostname)) || null, explicitTarget };
}

// First-party API hosts verified in each provider's public API documentation.
// This uptime-only enrichment leaves the shared URL parser and API-health route
// unchanged, and never treats a customer-controlled subdomain as a provider.
const API_HOST_NAMES = new Map([
  ["api.cloudflare.com", "Cloudflare"],
  ["api.digitalocean.com", "DigitalOcean"],
  ["api.vercel.com", "Vercel"],
  ["api.twilio.com", "Twilio"],
  ["api.bitbucket.org", "Bitbucket"]
]);

function uptimeEndpointTarget(raw, context = raw) {
  const target = uptimeTarget(raw, UPTIME_SERVICES);
  const name = API_HOST_NAMES.get(target.url.hostname.toLowerCase().replace(/\.$/, ""));
  if (name) target.service = UPTIME_SERVICES.find(service => service.name === name);
  // Atlassian's shared marketing hostname also serves unrelated products.
  // Associate only this exact published Jira product path, never every tenant
  // or every URL under atlassian.com, with Jira's official status publisher.
  if (target.url.hostname === "www.atlassian.com" && /^\/software\/jira\/?$/.test(target.url.pathname)) {
    target.service = UPTIME_SERVICES.find(service => service.name === "Jira");
  }
  // A named API task should observe that provider's documented API root, not
  // its unrelated website. Never replace an explicitly supplied HTTP target.
  if (!target.explicitTarget && target.service?.schema === "openai-widget" && /\bchatgpt\b/i.test(String(raw) + " " + String(context))) {
    target.url = new URL("https://chatgpt.com/");
  } else if (!target.explicitTarget && /\b(?:api|rest|graphql)\b/i.test(uptimeScopeContext(raw) + " " + uptimeScopeContext(context))) {
    const apiRoot = { GitHub:"https://api.github.com/", Claude:"https://api.anthropic.com/",
      Cloudflare:"https://api.cloudflare.com/", DigitalOcean:"https://api.digitalocean.com/", Vercel:"https://api.vercel.com/",
      Twilio:"https://api.twilio.com/", Bitbucket:"https://api.bitbucket.org/",
      Dropbox:"https://api.dropboxapi.com/", Zoom:"https://api.zoom.us/v2/", Sentry:"https://sentry.io/api/0/",
      CircleCI:"https://circleci.com/api/v2/", Asana:"https://app.asana.com/api/1.0/", Trello:"https://api.trello.com/1/",
      Slack:"https://slack.com/api/api.test", OpenAI:"https://api.openai.com/v1/models" }[target.service?.name];
    if (apiRoot) target.url = new URL(apiRoot);
  }
  return target;
}

export function uptimeRequestTarget(raw, context = raw) {
  // Named targets may arrive separately from the question. Context may refine
  // an inferred service target, but must never replace an explicit URL/host.
  const endpointTarget = value => uptimeEndpointTarget(value, context);
  const text = String(raw || "").replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  if (!text || text.length > 2048) return endpointTarget(text);
  // A native URL retains its complete path/query. A URL embedded in a question
  // needs a complete authority token, including a port; the shared URL-safety
  // extractor otherwise stops at the hostname before :443/path.
  if (/^https?:/i.test(text)) {
    if (/\s+https?:\/\//i.test(text)) throw new Error("Supply exactly one HTTP(S) target");
    return endpointTarget(text);
  }
  // Quotes delimit the entire supplied identity, including bare host:port URLs.
  // Do not treat their trailing path/query/fragment punctuation as prose.
  // Validate the complete value natively so credentials and invalid ports fail.
  const delimited = [...text.matchAll(/"([^"]+)"|'([^']+)'/g)].filter(match =>
    /^[a-z][a-z0-9+.-]*:/i.test(match[1] || match[2]) ||
    new RegExp(String.raw`^(?:[^\s/?#]*@)?${HTTP_HOST}(?::[^\s/?#]*)?(?:[/?#]|$)`, "iu").test(match[1] || match[2]));
  if (delimited.length > 1) throw new Error("Supply exactly one HTTP(S) target");
  if (delimited.length) {
    const match = delimited[0];
    const outside = text.slice(0, match.index) + text.slice(match.index + match[0].length);
    if (new RegExp(String.raw`https?:\/\/|${DNS_START}${HTTP_HOST}`, "iu").test(outside)) throw new Error("Supply exactly one HTTP(S) target");
    return endpointTarget(match[1] || match[2]);
  }
  const quoted = [...text.matchAll(/"(https?:[^"]+)"|'(https?:[^']+)'/gi)];
  const embedded = text.match(/https?:\/\/[^\s<>"']+/gi) || [];
  if (quoted.length > 1 || embedded.length > 1) throw new Error("Supply exactly one HTTP(S) target");
  if (quoted.length || embedded.length || /(?:[a-z][a-z0-9+.-]*:\/\/|\b(?:https?|ftp|file|mailto):)/i.test(text)) return endpointTarget(text);
  if (/^[^\s/?#]+(?:[/?#].*)?$/.test(text)) return endpointTarget(text);
  // Keep credentials in the token so native URL validation rejects them.
  const targets = text.match(new RegExp(String.raw`${DNS_START}(?:[^@\s/?:#<>"']+(?::[^@\s/?#<>"']*)?@)?${HTTP_HOST}(?::[^\s/?#<>"']*)?(?:[/?#][^\s<>"']*)?`, "giu")) || [];
  if (targets.length > 1) throw new Error("Supply exactly one HTTP(S) target");
  if (targets.length === 1) return endpointTarget("https://" + targets[0].replace(/[).,;!?]+$/, ""));
  // An invalid internationalized authority must not fall through to the shared
  // ASCII prose extractor, which could still select a suffix of that identity.
  if (/[^\s<>"']*[^\x00-\x7f][^\s/?#<>"']*[.\u3002\uFF0E\uFF61][\p{L}\p{N}]/u.test(text)) throw new Error("Supply one valid HTTP(S) target");
  return endpointTarget(text);
}

// HTTP 530 is not a status a website sends. It is how Cloudflare's own edge reports its 1xxx errors, and for a
// subrequest to a hostname that has no DNS record the edge answers 530 ("error code: 1016") instead of failing the
// fetch. That is the edge speaking, not the target, so it must not count as the target answering.
export async function cloudflareEdgeFailure(response) {
  if (response.status !== 530) return null;
  let code = null;
  try {
    const found = /error code:\s*(\d{3,4})/i.exec((await response.clone().text()).slice(0, 400));
    if (found) code = Number(found[1]);
  } catch (_) { /* the status alone identifies the edge error */ }
  // 1016 and 1001 are DNS failures, and a 530 with no readable code is almost always one. Other 1xxx codes are
  // unreachable origins whose cause is not DNS.
  const dnsFailure = code === null || code === 1016 || code === 1001;
  return { code, dns_resolves: dnsFailure ? false : null,
    detail: dnsFailure ? `The name did not resolve in DNS (Cloudflare edge error ${code ?? "1016"}).`
      : `Cloudflare could not reach the origin (edge error ${code}).` };
}

export function httpAvailability(status) {
  if (status == null) return { reachable: false, available: false, healthy: false, availability_status: "unreachable" };
  // A status code alone does not identify the origin/edge or a TLS failure.
  // Treat all 5xx as failed HTTP availability without inventing a failed phase.
  return { reachable: true, available: status < 500, healthy: status >= 200 && status < 400,
    availability_status: status >= 500 ? "server_error" : status >= 400 ? "client_error" : status >= 300 ? "redirect" : "available" };
}

export function historicalRequest(context) {
  const text = String(context || "");
  if (calendarDates(text).some(token => token.named) || calendarMonth(text)) return true;
  if (/\b(?:yesterday|today)\b/i.test(text) && /\b(?:uptime|availability|downtime|incidents?|history|historical)\b/i.test(text)) return true;
  // An explicit historical task, window, or incident identity takes precedence
  // over a current qualifier elsewhere in a mixed current/history question.
  if (/\b(?:sla|historical|history|timeline|recover(?:y|ed)?|resolution|uptime\s*(?:percentage|percent|%)|availability\s*(?:percentage|percent|%)|(?:last|past|previous|this)\s+(?:\d+\s+)?(?:days?|weeks?|months?|years?|hours?)|(?:calendar|billing)\s+month)\b|\bincident\s+[a-z0-9]{12}\b|\b\d{4}-\d{2}-\d{2}(?=T|\b)|\b(?:during|for|in)\s+(?:the\s+)?(?:month\s+of\s+)?\d{4}-\d{2}\b|\b(?:over|for)\s+\d+\s+(?:days?|weeks?|months?|years?|hours?)\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\b/i.test(text)) return true;
  // The current summary already supplies active incidents. Fetching the recent
  // archive here leads with closed tickets and adds an unnecessary source call.
  return /\bincidents?\b/i.test(text) && !/\b(?:current(?:ly)?|active|ongoing|right\s+now|at\s+the\s+moment)\b/i.test(text);
}

export function uptimeTaskContext(context) {
  // Path/query/fragment bytes identify the requested HTTP resource. Dates and
  // words within them are not instructions to fetch a historical window.
  // Keep prose dates and named-service/component wording outside URL tokens.
  return String(context || "")
    .replace(/https?:\/\/[^\s<>"']+/gi, " ")
    .replace(new RegExp(String.raw`${DNS_START}${HTTP_HOST}(?::[^\s/?#<>"']*)?(?:[/?#][^\s<>"']*)?`, "giu"), " ");
}

export function uptimeScopeContext(context) {
  // A URL's marketing/query/path/fragment text is not a requested component.
  // Keep bare host labels: publisher catalogs legitimately name components
  // such as "www.npmjs.com website" and "Claude API (api.anthropic.com)".
  // Bare identities with a path/query/fragment are still complete URL tokens.
  return String(context || "")
    .replace(/https?:\/\/[^\s<>"']+/gi, " ")
    .replace(new RegExp(String.raw`${DNS_START}${HTTP_HOST}(?::[^\s/?#<>"']*)?[/?#][^\s<>"']*`, "giu"), " ");
}

async function observeHttp(url, fetcher) {
  const started = Date.now();
  let status = null, location = null, detail = null;
  try {
    const response = await fetcher(url.href, { method: "GET", redirect: "manual", headers: { "user-agent": UA, accept: "*/*", "cache-control": "no-cache" }, signal: AbortSignal.timeout(9000), cf: { cacheTtl: 0 } });
    status = response.status;
    const edge = await cloudflareEdgeFailure(response);
    if (edge) {
      if (response.body) await response.body.cancel().catch(() => {});
      return { ...httpAvailability(null), status_code: null, response_time_ms: null, redirect_location: null,
        request_started_at: new Date(started).toISOString(), checked_at: new Date().toISOString(),
        attempt_time_ms: Date.now() - started, detail: edge.detail, dns_resolves: edge.dns_resolves, edge_error_code: edge.code };
    }
    location = response.headers.get("location");
    // Latency is time to response headers; no handshake timings are invented.
    const responseTime = Date.now() - started;
    if (response.body) await response.body.cancel().catch(() => {});
    let redirect = null;
    if (location) { try { redirect = new URL(location, url).href; } catch (_) { redirect = location; } }
    return { ...httpAvailability(status), status_code: status, response_time_ms: responseTime, redirect_location: redirect,
      request_started_at: new Date(started).toISOString(), checked_at: new Date().toISOString(), detail };
  } catch (error) { detail = String(error).slice(0, 180); }
  return { ...httpAvailability(status), status_code: status, response_time_ms: null, redirect_location: null,
    request_started_at: new Date(started).toISOString(), checked_at: new Date().toISOString(),
    attempt_time_ms: Date.now() - started, detail };
}

export function publisherFacts(data, service, retrievedAt) {
  if (data?.page?.name !== (service.page_name || service.name) || typeof data?.status?.description !== "string" ||
      service.page_id && data.page.id !== service.page_id ||
      !["none", "minor", "major", "critical", "maintenance"].includes(data?.status?.indicator) ||
      !Array.isArray(data.components) || !Array.isArray(data.incidents) ||
      !Number.isFinite(Date.parse(data.page.updated_at))) throw new Error("Unrecognized publisher status response");
  return { name: data.page.name, status_url: service.status_url, publisher_updated_at: data.page.updated_at,
    retrieved_at: new Date(retrievedAt).toISOString(), status: { indicator: data.status.indicator, description: data.status.description },
    components: data.components.filter(c => !c.group).map(c => {
      const parent = data.components.find(group => group.group && group.id === c.group_id);
      return { id:c.id, name:c.name, parent_name:parent?.name || null, qualified_name:parent ? `${parent.name} - ${c.name}` : c.name,
        status:c.status, updated_at:c.updated_at };
    }),
    incidents: data.incidents.map(i => ({ id: i.id, name: i.name, status: i.status, impact: i.impact,
      started_at: i.started_at, updated_at: i.updated_at, resolved_at: i.resolved_at, monitoring_at: i.monitoring_at, shortlink: i.shortlink,
      latest_update: (i.incident_updates || []).slice().sort((a, b) => Date.parse(b.display_at || b.created_at) - Date.parse(a.display_at || a.created_at)).slice(0, 1).map(u => ({ status: u.status, effective_at: u.display_at || u.created_at, published_at: u.created_at, body: String(u.body || "").slice(0, 1000), omitted_body_characters: Math.max(0, String(u.body || "").length - 1000) }))[0] || null,
      affected_components: (i.components || []).map(c => ({ id: c.id, name: c.name, status: c.status })) })),
    scheduled_maintenances: (data.scheduled_maintenances || []).map(i => ({ id: i.id, name: i.name, status: i.status,
      scheduled_for: i.scheduled_for, scheduled_until: i.scheduled_until, shortlink: i.shortlink,
      updated_at: i.updated_at,
      affected_components: (i.components || []).map(c => ({ id:c.id, name:c.name, status:c.status })),
      latest_update: (i.incident_updates || []).slice().sort((a, b) => Date.parse(b.display_at || b.created_at) - Date.parse(a.display_at || a.created_at)).slice(0, 1).map(u => ({ status:u.status, effective_at:u.display_at || u.created_at, published_at:u.created_at, body:String(u.body || "").slice(0, 1000), omitted_body_characters:Math.max(0, String(u.body || "").length - 1000) }))[0] || null })),
    scope: "Publisher-reported service status, not independently measured uptime; incident start/end is not a measured outage interval" };
}

async function observePublisher(service, fetcher) {
  if (!service) return null;
  const cached = publisherCache.get(service.status_url);
  if (cached && Date.now() - cached.at < STATUS_TTL) return cached.facts;
  try {
    const snapshot = await publisherSnapshot(service.status_url, service.page_name || service.name, fetcher, STATUS_TTL);
    const retrieved = Date.parse(snapshot.retrieved_at);
    const facts = publisherFacts(snapshot.data, service, retrieved);
    publisherCache.set(service.status_url, { at: retrieved, facts });
    return facts;
  } catch (error) {
    return { name: service.name, status_url: service.status_url, status: null, components: [], incidents: [],
      retrieved_at: new Date().toISOString(), error: String(error).slice(0, 180) };
  }
}

// Slack publishes its own documented schema, not Statuspage severity/component
// objects. Preserve that schema's status and incident-response timestamps.
const slackCache = new Map();
async function slackSnapshot(url, fetcher) {
  const cached = slackCache.get(url);
  if (cached && Date.now() - cached.at < STATUS_TTL) return cached;
  const response = await fetcher(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(5000), cf: { cacheTtl: 0 } });
  if (!response.ok) throw new Error("Slack status API HTTP " + response.status);
  const text = await response.text();
  if (text.length > 2000000) throw new Error("Oversized Slack status response");
  const snapshot = { data: JSON.parse(text), at: Date.now(), source_url: url };
  slackCache.set(url, snapshot);
  return snapshot;
}

export function slackIncident(record) {
  const url = new URL(record.url);
  if (!/^\d+$/.test(String(record.id)) || typeof record.title !== "string" ||
      typeof record.status !== "string" || typeof record.type !== "string" ||
      url.protocol !== "https:" || url.hostname !== "slack-status.com" || url.username || url.password ||
      !Number.isFinite(Date.parse(record.date_created)) || !Number.isFinite(Date.parse(record.date_updated)) ||
      Date.parse(record.date_updated) < Date.parse(record.date_created) || !Array.isArray(record.notes)) {
    throw new Error("Unrecognized Slack incident response");
  }
  const notes = record.notes.map(note => {
    if (typeof note.body !== "string" || !Number.isFinite(Date.parse(note.date_created))) throw new Error("Unrecognized Slack incident note");
    return { published_at: note.date_created, body: note.body.slice(0, 1600), omitted_body_characters: Math.max(0, note.body.length - 1600) };
  }).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  return { id: String(record.id), name: record.title, status: record.status, type: record.type, source_url: record.url,
    incident_response_started_at: record.date_created, publisher_updated_at: record.date_updated,
    affected_services: Array.isArray(record.services) ? record.services.filter(s => typeof s === "string") : [],
    affected_services_published: Array.isArray(record.services), latest_update: notes[0] || null,
    note_count: notes.length, notes: notes.slice(0, 8), omitted_notes: Math.max(0, notes.length - 8),
    scope: "Publisher incident-response record; creation/update timestamps are not measured outage boundaries" };
}

export function slackCurrent(data, retrievedAt) {
  if (!["ok", "active"].includes(data?.status) || !Array.isArray(data.active_incidents) ||
      !Number.isFinite(Date.parse(data.date_created)) || !Number.isFinite(Date.parse(data.date_updated)) ||
      data.status === "ok" && data.active_incidents.length) throw new Error("Unrecognized Slack current status response");
  const records = data.active_incidents.map(slackIncident);
  return { name: "Slack", status: data.status, status_url: "https://slack-status.com/api/v2.0.0/current",
    publisher_created_at: data.date_created, publisher_updated_at: data.date_updated, retrieved_at: new Date(retrievedAt).toISOString(),
    publisher_listed_count: records.length, active_incident_count: records.filter(r => r.status === "active").length,
    records: records.slice(0, 8), omitted_records: Math.max(0, records.length - 8),
    scope: "Slack-reported service status; no independently measured or per-component availability" };
}

export function slackHistory(data, context, asOf, retrievedAt) {
  if (!Array.isArray(data) || data.length > 10000) throw new Error("Unrecognized Slack history response");
  const records = data.map(slackIncident).sort((a, b) => Date.parse(b.incident_response_started_at) - Date.parse(a.incident_response_started_at));
  const window = historyWindow(context, asOf);
  const selected = window ? records.filter(r => Date.parse(r.incident_response_started_at) >= Date.parse(window.start) && Date.parse(r.incident_response_started_at) < Date.parse(window.end)) : records;
  return { source_url: "https://slack-status.com/api/v2.0.0/history", retrieved_at: new Date(retrievedAt).toISOString(), window,
    returned_record_count: records.length, matching_record_count: selected.length, incidents: selected.slice(0, 8), omitted_incidents: Math.max(0, selected.length - 8),
    selection_rule: "Incident-response records created within [start, end), or recent returned records when no window is supplied. This does not enumerate all outages overlapping the window.",
    coverage: "Publisher-returned incident archive, not continuous HTTP/TLS measurements or historical uptime", uptime_percentage: null };
}

async function evidenceSlackUptime(url, context, historical, asOf, edge, fetcher) {
  // Exactly one immediate-target request; neither redirects nor tenant URLs are
  // converted into official Slack endpoint observations.
  const observation = await observeHttp(url, fetcher);
  let service = null, history = null, publisherError = null, historyError = null;
  try { const s = await slackSnapshot("https://slack-status.com/api/v2.0.0/current", fetcher); service = slackCurrent(s.data, s.at); }
  catch (error) { publisherError = String(error).slice(0, 180); }
  if (historical) {
    try { const s = await slackSnapshot("https://slack-status.com/api/v2.0.0/history", fetcher); history = slackHistory(s.data, context, asOf, s.at); }
    catch (error) { historyError = String(error).slice(0, 180); }
  }
  const direct = observation.reachable ? `${url.href} answered HTTP ${observation.status_code} in ${observation.response_time_ms} ms${observation.availability_status === "redirect" ? "; the redirect target was not followed or checked" : ""}. ` : `${url.href} could not be reached from this worker in this attempt; that is not proof of a global outage. `;
  let summary = "";
  if (history) {
    summary += `Slack lists ${history.matching_record_count} incident-response records${history.window ? ` created in [${history.window.start}, ${history.window.end}) UTC` : " in its returned history"}. `;
    for (const record of history.incidents.slice(0, 2)) summary += `${record.name} (${record.status}); incident response began ${record.incident_response_started_at}, last publisher update ${record.publisher_updated_at}. `;
    if (history.matching_record_count > 2) summary += `${history.matching_record_count - 2} additional records are omitted from this summary; see ${history.source_url}. `;
    summary += "These are incident-response timestamps, not measured downtime. Historical uptime percentage and SLA compliance cannot be established from this archive. Current observation: ";
  } else if (historyError) summary += `Requested Slack history could not be read or its window was invalid: ${historyError}. `;
  summary += direct;
  if (observation.availability_status === "client_error") summary += "This client-error response does not establish application health. ";
  if (observation.availability_status === "server_error") summary += "The target is reachable but not HTTP-available in this attempt. ";
  if (service) {
    summary += `Slack reports status "${service.status}"; ${service.active_incident_count} active incidents, ${service.publisher_listed_count} total records in its current feed. `;
    for (const record of service.records.slice(0, 2)) summary += `${record.name} (${record.status}); publisher update ${record.publisher_updated_at}. `;
    if (service.publisher_listed_count > 2) summary += `${service.publisher_listed_count - 2} additional records are omitted from this summary; see ${service.status_url}. `;
    summary += `Source: ${service.status_url}, retrieved ${service.retrieved_at}. This is publisher-wide status, not independently measured feature availability. `;
  } else summary += "Slack's official status API could not be read. ";
  summary += "This is a point-in-time, single-vantage HTTP observation, not a historical uptime percentage.";
  return { answer: summary, summary, intent: "SERVER_UPTIME_MONITOR_GENERAL", url: url.href, host: url.hostname, ...observation, as_of: asOf,
    up: observation.reachable, is_up: observation.available ? 1 : 0, https: url.protocol === "https:",
    availability_rule: "up is the registered legacy host-answered boolean; available/is_up mean an HTTP response below 500; healthy means HTTP 200-399",
    check_type: "point-in-time availability check, not a historical uptime percentage",
    latency_measurement: "time to HTTP response headers in milliseconds; not separately measured DNS/TCP/TLS phases",
    vantage: edge?.colo || "one Cloudflare Worker location", uptime_percentage: null,
    historical_coverage: history?.coverage || "unavailable", confidence: observation.reachable ? 0.96 : 0.8,
    source: [url.href, ...(service ? [service.status_url] : []), ...(history ? [history.source_url] : [])].join("; "),
    attribution: "HTTP response from the caller's target; Slack status and incident-response records from Slack's documented unauthenticated Status API. No component states or outage durations are inferred.",
    service, ...(service ? { status: { indicator: service.status, description: service.status } } : {}),
    ...(publisherError ? { publisher_error: publisherError } : {}), ...(historyError ? { history_error: historyError } : {}),
    ...(history ? { history, measurement_window: history.window } : {}) };
}

function uptimeComponents(publisher, context, url, explicitTarget) {
  context = uptimeScopeContext(context);
  const selected = selectedComponents(publisher.components, context, url.hostname);
  if (selected.length) return selected;
  // A terminal parenthetical hostname is a publisher descriptor, not a required
  // part of its product name. Match the remaining published name using the same
  // qualified-name/group rules, then return the original source objects/IDs.
  // Full names retain precedence, and ambiguous short names retain all matches.
  const shortened = publisher.components.map(c => ({ ...c,
    name:c.name.replace(/\s+\([^()]+\)$/, ""),
    qualified_name:(c.qualified_name || c.name).replace(/\s+\([^()]+\)$/, "") }));
  const shortIds = new Set(selectedComponents(shortened, context).map(c => c.id));
  if (shortIds.size) return publisher.components.filter(c => shortIds.has(c.id));
  // The catalogs call GitHub's API "API Requests" and Claude's API
  // "Claude API (api.anthropic.com)". Common API task wording is not an exact
  // catalog phrase, but can select those real entries. An explicitly named
  // component above always wins; no missing component is synthesized.
  if (/\b(?:api|rest|graphql)\b/i.test(String(context))) {
    const name = { GitHub:"API Requests", Claude:"Claude API (api.anthropic.com)", Twilio:"REST API" }[publisher.name];
    if (name) {
      const components = publisher.components.filter(c => c.name === name);
      if (components.length) return components;
    }
  }
  // The target and the question may arrive as separate registered parameters.
  // Preserve an explicitly supplied host even if the question says "this
  // endpoint". A URL inferred from a provider name remains provider-wide.
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!(explicitTarget ?? String(context || "").toLowerCase().includes(host))) return [];
  // Sentry's API shares its website hostname. Associate only the documented
  // /api/0 route with its actual API component, after explicit prose scope.
  if (publisher.name === "Sentry" && ["sentry.io", "www.sentry.io"].includes(host) && /^\/api\/0(?:\/|$)/.test(url.pathname)) {
    return publisher.components.filter(c => c.name === "API");
  }
  // These APIs share first-party website/app hosts. Scope only their documented
  // API paths; region labels below remain publisher scope, not regional probes.
  if (publisher.name === "CircleCI" && host === "circleci.com" && /^\/api\/(?:v1\.1|v2)(?:\/|$)/.test(url.pathname)) {
    return publisher.components.filter(c => c.name === "CircleCI API");
  }
  if (publisher.name === "Asana" && host === "app.asana.com" && /^\/api\/1\.0(?:\/|$)/.test(url.pathname)) {
    return publisher.components.filter(c => c.name === "API");
  }
  const names = {
    "api.trello.com": ["API"],
    "trello.com": ["Trello.com"], "www.trello.com": ["Trello.com"],
    "app.asana.com": ["App"],
    "api.cloudflare.com": ["API"],
    "api.digitalocean.com": ["API"],
    "api.vercel.com": ["API"],
    "api.twilio.com": ["REST API"],
    "api.bitbucket.org": ["API"],
    "api.dropboxapi.com": ["API"],
    "dropbox.com": ["Website"], "www.dropbox.com": ["Website"],
    "api.zoom.us": ["REST API"],
    "zoom.com": ["Zoom Homepage"], "www.zoom.com": ["Zoom Homepage"],
    "zoom.us": ["Zoom Homepage"], "www.zoom.us": ["Zoom Homepage"],
    "bitbucket.org": ["Website"], "www.bitbucket.org": ["Website"],
    "registry.npmjs.org": ["Package installation", "Package publishing", "Package search", "Security Audit", "Replication Feed"],
    "www.npmjs.com": ["www.npmjs.com website"], "npmjs.com": ["www.npmjs.com website"],
    "api.anthropic.com": ["Claude API (api.anthropic.com)"],
    "claude.ai": ["claude.ai"], "www.claude.ai": ["claude.ai"],
    "platform.claude.com": ["Claude Console (platform.claude.com)"],
    "api.coinbase.com": ["Coinbase - API"],
    "www.coinbase.com": ["Coinbase - Website"], "coinbase.com": ["Coinbase - Website"]
  }[host];
  return names ? publisher.components.filter(c => names.includes(c.name)) : [];
}

export function compactPublisher(publisher, context, url) {
  if (!publisher?.status) return publisher;
  const text = String(context || "").toLowerCase();
  const requested = selectedComponents(publisher.components, context, url.hostname);
  const affected = publisher.components.filter(c => c.status !== "operational");
  const counts = {};
  for (const c of publisher.components) counts[c.status] = (counts[c.status] || 0) + 1;
  return { name: publisher.name, status: publisher.status, status_url: publisher.status_url,
    publisher_updated_at: publisher.publisher_updated_at, retrieved_at: publisher.retrieved_at,
    component_count: publisher.components.length, component_status_counts: counts,
     requested_components: requested.slice(0, 12), omitted_requested_components: Math.max(0,requested.length - 12), affected_components: affected.slice(0, 12),
    omitted_affected_components: Math.max(0, affected.length - 12),
    active_incident_count: publisher.incidents.length, incidents: publisher.incidents.slice(0, 5),
    omitted_incidents: Math.max(0, publisher.incidents.length - 5),
    scheduled_maintenance_count: publisher.scheduled_maintenances.length,
    scheduled_maintenances: publisher.scheduled_maintenances.slice(0, 5),
    omitted_scheduled_maintenances: Math.max(0, publisher.scheduled_maintenances.length - 5), scope: publisher.scope };
}

export function uptimePublisherView(publisher, context, url, explicitTarget) {
  const view = compactPublisher(publisher, context, url);
  if (!view?.status) return view;
  const selected = uptimeComponents(publisher, context, url, explicitTarget);
  view.requested_components = selected.slice(0, 12);
  view.omitted_requested_components = Math.max(0, selected.length - 12);
  view.maintenance = maintenanceView(publisher, selected);
  // Include actual operational component names too: a general component-status
  // query should not return an empty list merely because nothing is degraded.
  view.component_overview = (selected.length ? selected : publisher.components).slice(0, 12);
  view.omitted_overview_components = Math.max(0, (selected.length || publisher.components.length) - 12);
  if (!selected.length) return view;
  const ids = new Set(selected.map(c => c.id));
  const known = new Set(publisher.components.map(c => c.id));
  const matching = [], unassigned = [], other = [];
  for (const incident of publisher.incidents) {
    const affected = incident.affected_components.map(c => c.id).filter(Boolean);
    if (affected.some(id => ids.has(id))) matching.push(incident);
    else if (!affected.length || affected.some(id => !known.has(id))) unassigned.push(incident);
    else other.push(incident);
  }
  view.requested_scope = {
    component_ids: [...ids], component_count: selected.length,
    all_components_operational: selected.every(c => c.status === "operational"),
    matching_active_incident_count: matching.length,
    matching_incidents: matching.slice(0, 5), omitted_matching_incidents: Math.max(0, matching.length - 5),
    unassigned_active_incident_count: unassigned.length,
    unassigned_incidents: unassigned.slice(0, 5), omitted_unassigned_incidents: Math.max(0, unassigned.length - 5),
    other_component_active_incident_count: other.length,
    rule: "Matches publisher-listed affected component IDs in this snapshot; missing/unrecognized IDs are unassigned. No matching incident is not proof of no impact. Provider-wide counts and status remain separate."
  };
  return view;
}

export function maintenanceView(publisher, selected) {
  const ids = new Set(selected.map(c => c.id));
  const known = new Set(publisher.components.map(c => c.id));
  const all = publisher.scheduled_maintenances;
  const matching = [], unassigned = [], other = [];
  for (const event of all) {
    const affected = event.affected_components.map(c => c.id).filter(Boolean);
    if (!ids.size || affected.some(id => ids.has(id))) matching.push(event);
    else if (!affected.length || affected.some(id => !known.has(id))) unassigned.push(event);
    else other.push(event);
  }
  const active = matching.filter(i => ["in_progress", "verifying"].includes(i.status));
  const scheduled = matching.filter(i => i.status === "scheduled");
  const otherStates = matching.filter(i => !["scheduled", "in_progress", "verifying"].includes(i.status));
  const counts = {};
  for (const event of all) counts[event.status] = (counts[event.status] || 0) + 1;
  return {
    scope:ids.size ? "selected publisher component IDs" : "whole provider",
    component_ids:[...ids], publisher_listed_count:all.length, publisher_status_counts:counts,
    matching_count:matching.length, active_count:active.length, scheduled_count:scheduled.length,
    active:active.slice(0, 5), omitted_active:Math.max(0, active.length - 5),
    scheduled:scheduled.slice(0, 5), omitted_scheduled:Math.max(0, scheduled.length - 5),
    other_state_count:otherStates.length, other_states:otherStates.slice(0, 5), omitted_other_states:Math.max(0, otherStates.length - 5),
    unassigned_count:unassigned.length, unassigned:unassigned.slice(0, 5), omitted_unassigned:Math.max(0, unassigned.length - 5),
    other_component_count:other.length,
    source_url:publisher.status_url, retrieved_at:publisher.retrieved_at,
    rule:"Publisher-listed maintenance only. Active means publisher status in_progress or verifying; scheduled windows are plans, not measured downtime or evidence of completion. Matching uses affected component IDs; missing/unrecognized IDs are unassigned. This summary feed is not a complete maintenance history."
  };
}

export function maintenanceSummary(view, context) {
  if (!view?.maintenance) return "";
  const m = view.maintenance;
  const requested = /\bmaintenance\b/i.test(String(context));
  if (!requested && !m.active_count) return "";
  const wantsScheduled = requested && /\b(?:scheduled|upcoming|planned|future)\b/i.test(String(context));
  const wantsActive = !requested || /\b(?:active|current(?:ly)?|ongoing|in.progress|right\s+now)\b/i.test(String(context));
  const activeOnly = wantsActive && !wantsScheduled;
  const scheduledOnly = wantsScheduled && !wantsActive;
  const scope = m.component_ids.length ? "the selected component IDs" : "the whole provider";
  let result = `Publisher maintenance for ${scope}: ${m.active_count} in progress/verifying; ${m.scheduled_count} scheduled. `;
  const events = [...(scheduledOnly ? [] : m.active), ...(activeOnly ? [] : m.scheduled)];
  const total = (scheduledOnly ? 0 : m.active_count) + (activeOnly ? 0 : m.scheduled_count);
  for (const event of events.slice(0, 3)) {
    result += `${event.name} (${event.status}); planned window ${event.scheduled_for || "not published"} to ${event.scheduled_until || "not published"}. `;
    if (["in_progress", "verifying"].includes(event.status) && event.latest_update?.body) {
      const body = event.latest_update.body.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      result += `Publisher update at ${event.latest_update.effective_at}: "${body.slice(0, 300)}${body.length > 300 || event.latest_update.omitted_body_characters ? "…" : ""}". `;
    }
  }
  if (total > 3) result += `${total - 3} additional relevant events are omitted from this summary; see ${m.source_url}. `;
  if (m.unassigned_count) result += `${m.unassigned_count} additional publisher maintenance records have unassigned component scope; impact on this selection is unknown. `;
  if (m.other_state_count) result += `${m.other_state_count} matching records have other publisher states; see structured maintenance evidence. `;
  return result + "Scheduled windows do not establish actual downtime; event states are publisher-reported. ";
}

export async function evidenceUptime(raw, context = raw, edge = null, fetcher = fetch) {
  const { url, service, explicitTarget } = uptimeRequestTarget(raw, context);
  // A named target may itself contain a component or measurement window. A
  // separate generic question must not discard it. Explicit HTTP identities
  // keep their paths/query text out of natural-language window interpretation.
  const namedContext = !explicitTarget && String(raw) !== String(context)
    ? `${raw}\n${context}` : context;
  const asOf = new Date().toISOString();
  const questionTask = uptimeTaskContext(context);
  const namedTask = uptimeTaskContext(namedContext);
  // A supplied question window wins over any window in the named target. This
  // also avoids duplicating a date when both parameters contain the same day.
  // Invalid question windows remain invalid instead of falling back silently.
  let questionHasWindow;
  try { questionHasWindow = historyWindow(questionTask, asOf) !== null; }
  catch (_) { questionHasWindow = true; }
  const taskContext = questionHasWindow ? questionTask : namedTask;
  const historical = historicalRequest(taskContext);
  if (service?.schema === "slack") return evidenceSlackUptime(url, taskContext, historical, asOf, edge, fetcher);
  if (service?.schema === "openai-widget") return evidenceOpenaiUptime(url, namedTask, historical, asOf, edge, await observeHttp(url, fetcher), fetcher);
  // Sequential calls; publisher cache never caches the current HTTP observation.
  const publisher = await observePublisher(service, fetcher);
  // Resolve the requested publisher scope once. Split URL/question parameters
  // must select the same IDs in current status, history and calendar evidence.
  // Keep the original context intact for window parsing and explicit incident IDs.
  // An explicitly named component in the question has priority. Otherwise use
  // the complete named-target context, with the existing publisher-ID matcher.
  const questionSelection = publisher?.status ? uptimeComponents(publisher, context, url, explicitTarget) : [];
  const scopeContext = questionSelection.length ? context : namedContext;
  const requested = publisher?.status ? uptimeComponents(publisher, scopeContext, url, explicitTarget) : [];
  const history = historical ? await observeHistory(service, taskContext, asOf, publisher?.components || [], fetcher, url.hostname, requested) : null;
  const calendar = historical ? await observeCalendar(service, publisher?.components || [], taskContext, history?.window, asOf, fetcher, requested) : null;
  const observation = await observeHttp(url, fetcher);
  const provider = publisher?.status ? `${publisher.name} reports "${publisher.status.description}" (indicator: ${publisher.status.indicator}). ` : "";
  const serviceView = uptimePublisherView(publisher, scopeContext, url, explicitTarget);
  const scoped = serviceView?.requested_scope;
  let summary = (history ? historySummary(history) + "Current observation: " : maintenanceSummary(serviceView, taskContext)) + (scoped ? "" : provider);
  if (calendar?.publisher_uptime_percentage != null) summary = `${calendar.component.name} publisher-calendar uptime: ${calendar.publisher_uptime_percentage.toFixed(6)}% for [${calendar.window.start}, ${calendar.window.end}) UTC. Major outage ${calendar.major_outage_seconds}s; partial outage ${calendar.partial_outage_seconds}s, weighted at 30%; degraded performance and maintenance excluded. This is publisher-reported component uptime, not independently measured SLA compliance. ` + summary;
  else if (calendar) summary += ` Publisher calendar percentage unavailable for the requested window: ${calendar.coverage}. `;
  if (serviceView?.requested_components?.length) summary += serviceView.requested_components.map(c => `${c.qualified_name || c.name}: ${c.status}`).join("; ") + ". ";
  if (serviceView?.omitted_requested_components) summary += `${serviceView.omitted_requested_components} additional requested components are omitted; see ${serviceView.status_url}. `;
  if (serviceView?.status) {
    if (scoped) {
      summary += `The publisher lists ${scoped.matching_active_incident_count} active incident${scoped.matching_active_incident_count === 1 ? "" : "s"} naming the selected component IDs. `;
      if (scoped.unassigned_active_incident_count) summary += `${scoped.unassigned_active_incident_count} additional active incident${scoped.unassigned_active_incident_count === 1 ? " has" : "s have"} unassigned component scope; impact on this selection is unknown. `;
      summary += `Whole-provider status: ${publisher.status.description}; ${serviceView.active_incident_count} active incident${serviceView.active_incident_count === 1 ? "" : "s"} in total. `;
    } else {
      summary += `${serviceView.component_status_counts.operational || 0} of ${serviceView.component_count} published components are operational. `;
      if (!historical && serviceView.affected_components.length) {
        summary += serviceView.affected_components.slice(0, 3).map(c => `${c.qualified_name || c.name}: ${c.status}`).join("; ") + ". ";
        const omitted = serviceView.affected_components.length + serviceView.omitted_affected_components - Math.min(3, serviceView.affected_components.length);
        if (omitted) summary += `${omitted} additional non-operational publisher components are omitted from this summary; see ${serviceView.status_url}. `;
      }
      summary += serviceView.active_incident_count
        ? `The publisher lists ${serviceView.active_incident_count} active incident${serviceView.active_incident_count === 1 ? "" : "s"}. `
        : "The publisher lists no active incidents. ";
    }
    if (!historical) {
      const incidents = scoped ? scoped.matching_incidents : serviceView.incidents;
      const incidentCount = scoped ? scoped.matching_active_incident_count : serviceView.active_incident_count;
      for (const incident of incidents.slice(0, 2)) {
        summary += `${incident.name} (${incident.status}). `;
        const update = incident.latest_update;
        if (update?.body) {
          const body = update.body.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
          summary += `Publisher update at ${update.effective_at}: "${body.slice(0, 480)}${body.length > 480 || update.omitted_body_characters ? "…" : ""}". `;
        }
      }
      if (incidentCount > 2) summary += `${incidentCount - 2} additional ${scoped ? "matching " : ""}active incidents are not included in this summary; see ${serviceView.status_url}. `;
    }
  }
  let direct;
  if (observation.availability_status === "server_error") direct = `${url.href} is reachable but not available: HTTP ${observation.status_code} in ${observation.response_time_ms} ms.`;
  else if (observation.availability_status === "client_error") direct = `${url.href} is reachable (HTTP ${observation.status_code}, ${observation.response_time_ms} ms); this client-error response does not establish application health.`;
  else if (observation.reachable) direct = `${url.href} answered HTTP ${observation.status_code} in ${observation.response_time_ms} ms${observation.availability_status === "redirect" ? "; the redirect target was not followed or checked" : ""}.`;
  else if (observation.dns_resolves === false) direct = `${url.href} is down: its name does not resolve in DNS, so no server answers there (Cloudflare edge error ${observation.edge_error_code ?? 1016}).`;
  else direct = `${url.href} could not be reached from this worker in this attempt; that is not proof of a global outage.`;
  // Do not hide the named endpoint's 4xx/5xx behind an operational provider
  // headline. Historical and maintenance tasks still lead with requested facts.
  summary = !historical && !/\bmaintenance\b/i.test(String(taskContext)) ? direct + " " + summary : summary + direct;
  if (publisher?.error) summary += ` ${publisher.name}'s official service status could not be read.`;
  if (historical) summary += " One live request cannot establish historical SLA compliance.";
  else summary += " This is a point-in-time, single-vantage observation, not a historical uptime percentage.";
  // Put the result and its scope before potentially long provider details.
   // A generic JSON reader may serialize keys alphabetically. Supply the main
   // sourced answer under a conventional early key as well as legacy summary.
   // Both strings are identical; no facts, qualifications or fields are dropped.
   const output = { answer: summary, intent: "SERVER_UPTIME_MONITOR_GENERAL", url: url.href, host: url.hostname, summary,
     ...(publisher?.status ? { status: publisher.status } : {}),
     ...(publisher?.status ? { service_fully_operational:publisher.status.indicator === "none" && publisher.components.every(c => c.status === "operational") } : {}),
    ...observation, as_of: asOf,
    up: observation.reachable, is_up: observation.available ? 1 : 0, https: url.protocol === "https:",
    availability_rule: "up is the registered legacy host-answered boolean; available/is_up mean an HTTP response below 500; healthy means HTTP 200-399",
    check_type: "point-in-time availability check, not a historical uptime percentage",
    latency_measurement: "time to HTTP response headers in milliseconds; not separately measured DNS/TCP/TLS phases",
    vantage: edge?.colo || "one Cloudflare Worker location",
    uptime_percentage: null, historical_coverage: history?.incidents ? "partial publisher incident archive; continuous availability measurements unavailable" : "unavailable",
    confidence: observation.reachable ? 0.96 : 0.8,
    source: [url.href, ...(publisher?.status ? [publisher.status_url] : []), ...(history?.source_url ? [history.source_url] : []), ...(calendar?.source_url ? [calendar.source_url] : [])].join("; "),
    attribution: "Live HTTP response from the caller's target; service status, component states, active incidents and requested incident history from the named provider's official public Statuspage API when available. Published recovery statements are attributed to that provider, not independently measured downtime.",
    service: serviceView,
    ...(history ? { history, measurement_window: history.window } : {}), ...(calendar ? { publisher_uptime:calendar } : {}) };
  if (publisher?.status) {
    output.status = publisher.status;
    output.service_fully_operational = publisher.status.indicator === "none" && publisher.components.every(c => c.status === "operational");
  }
  if (historical) output.measurement_requirements = {
    requested_context: String(taskContext).slice(0, 4096), uptime_percentage: null,
    required: "Explicit window start/end and timezone, continuous coverage, service/topology scope, contractual downtime and exclusion rules",
    sources: ["https://wikitech.wikimedia.org/wiki/SLO/Introduction"],
    guidance_attribution: "Wikimedia contributors, SLO/Introduction, Windows; CC BY-SA 4.0. Measurement-window guidance is paraphrased; no provider SLA percentage is inferred." };
  return output;
}
