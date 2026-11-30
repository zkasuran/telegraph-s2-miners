// TLS identity is delegated to the platform's authenticated TLS stack.
// No CT record is treated as the peer certificate and no missing host is invented.
const UA = "telegraph-netwire-miner/3.0 (+https://github.com/zkasuran/telegraph-netwire-miner; TLS verification)";
const entries = new Map();
const TTL = 10000;
const MAX_ENTRIES = 128;

function invalid(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export function parseTarget(raw) {
  if (typeof raw !== "string" || !raw.trim()) throw invalid("A hostname is required");
  const input = raw.trim();
  if (input.length > 2048 || /[\x00-\x1f\x7f\\]/.test(input)) throw invalid("Invalid hostname input");
  if (input.includes("*") || input.includes("{") || input.includes("}")) throw invalid("A concrete hostname is required, not a wildcard or template");
  let value = input;
  if (/\s/.test(value)) {
    const urls = value.match(/https?:\/\/[^\s<>"']+/giu) || [];
    // Match complete Unicode hostname tokens, never an ASCII substring of a U-label.
    const names = urls.length ? urls : (value.match(/(?<![\p{L}\p{N}\p{M}_.-])[\p{L}\p{N}][\p{L}\p{N}\p{M}-]*(?:[.\u3002\uff0e\uff61][\p{L}\p{N}][\p{L}\p{N}\p{M}-]*)+(?::\d+)?\.?(?![\p{L}\p{N}\p{M}_.:-])/gu) || []);
    if (names.length !== 1) throw invalid("Supply exactly one explicit hostname or HTTPS URL");
    value = names[0].replace(/[.,;!?]+$/, "");
  }
  if (value.includes("*") || value.includes("{") || value.includes("}")) throw invalid("A concrete hostname is required, not a wildcard or template");
  let url;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : "https://" + value); }
  catch { throw invalid("Invalid hostname or URL"); }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) throw invalid("Supply an HTTP(S) URL without credentials or a hostname");
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  // This intent's contract is a DNS hostname; raw addresses are not substituted.
  if (!hostname.includes(".") || hostname.includes(":") || /^\d+(?:\.\d+){3}$/.test(hostname) ||
      /\.(local|internal|localhost|invalid|test)$/.test(hostname)) throw invalid("A public DNS hostname is required");
  if (hostname.length > 253 || hostname.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) throw invalid("Invalid DNS hostname labels");
  // WHATWG URL removes a scheme-default explicit port (http :80 / https :443).
  // Recover the original authority BEFORE normalizing to a TLS URL, otherwise
  // http://host:80 is silently checked on 443 and shares the wrong cache key.
  const authority = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").split(/[/?#]/, 1)[0];
  const explicitPort = authority.match(/:(\d+)$/)?.[1];
  const port = explicitPort !== undefined ? Number(explicitPort) : (url.port ? Number(url.port) : 443);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw invalid("Invalid TLS port");
  // The reference identity is the original requested host, never a redirect target.
  return { hostname, port, key: hostname + ":" + port, input,
           url: "https://" + hostname + (port === 443 ? "" : ":" + port) + "/" };
}

export async function tlsSocket(target, connector, timeoutMs = 4000) {
  if (!connector) return { outcome: "unknown", error: "TLS socket API unavailable" };
  let socket, timer;
  const start = Date.now();
  try {
    socket = connector({ hostname: target.hostname, port: target.port }, { secureTransport: "on" });
    socket.closed.catch(() => {});
    await Promise.race([socket.opened, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("TLS connection timed out")), timeoutMs);
    })]);
    return { outcome: "valid", method: "authenticated TLS socket", elapsed_ms: Date.now() - start };
  } catch (error) {
    const detail = String(error).slice(0, 240);
    // Network resets, TCP failures and negotiation failures are not certificate facts.
    const certFailure = /certificate verify failed|certificate has expired|self[- ]signed certificate|hostname mismatch|CERT_(?:HAS_EXPIRED|COMMON_NAME_INVALID|AUTHORITY_INVALID)|ERR_TLS_CERT_ALTNAME_INVALID/i.test(detail);
    return { outcome: certFailure ? "invalid" : "unknown", method: "authenticated TLS socket",
             error: detail, elapsed_ms: Date.now() - start };
  } finally {
    clearTimeout(timer);
    if (socket) socket.close().catch(() => {});
  }
}

// GET and HEAD use the same platform TLS verifier. Classifying an already
// received response must not claim a second request or invent a certificate.
export function httpsResponseOutcome(response) {
  const status = response.status;
  const cloudflare = response.headers.get("server")?.toLowerCase() === "cloudflare" && response.headers.has("cf-ray");
  const edgeUnknown = cloudflare && [521, 522, 523, 525, 530].includes(status);
  const invalidCertificate = cloudflare && status === 526;
  return { outcome: invalidCertificate ? "invalid" : edgeUnknown ? "unknown" : "valid",
    ...(edgeUnknown ? { error: `Cloudflare ${status} does not establish certificate validity` } : {}) };
}

export async function httpsProbe(target, fetcher = fetch) {
  const start = Date.now();
  try {
    // HEAD is sufficient: HTTP 4xx/5xx from the peer do not invalidate its certificate.
    // Do not follow redirects or consume response bodies.
    const response = await fetcher(target.url, { method: "HEAD", redirect: "manual",
      headers: { "user-agent": UA, accept: "*/*" }, signal: AbortSignal.timeout(5000) });
    response.body?.cancel().catch(() => {});
    const observed = httpsResponseOutcome(response);
    return { outcome: observed.outcome,
      method: "Cloudflare HTTPS HEAD (manual redirects)", http_status: response.status,
      elapsed_ms: Date.now() - start,
      ...(observed.error ? { error: observed.error } : {}) };
  } catch (error) {
    return { outcome: "unknown", method: "Cloudflare HTTPS HEAD (manual redirects)",
             error: String(error).slice(0, 240), elapsed_ms: Date.now() - start };
  }
}

export async function sslCheck(target, { connector, fetcher = fetch } = {}) {
  const observations = [];
  let verdict = "unknown";
  // Measurements show port-443 socket proxy rejection can cost several seconds.
  // HEAD uses the platform's supported HTTP route first; sockets cover alternate
  // ports and unresolved HTTPS checks without changing the requested TLS port.
  if (target.port === 443) {
    const head = await httpsProbe(target, fetcher);
    observations.push(head);
    verdict = head.outcome;
  }
  if (verdict === "unknown") {
    const socket = await tlsSocket(target, connector);
    observations.push(socket);
    verdict = socket.outcome;
  }
  const value = verdict === "valid" ? true : verdict === "invalid" ? false : null;
  const summary = value === true
    ? `Yes, the TLS certificate for ${target.hostname}:${target.port} is currently valid and trusted by the Cloudflare TLS verifier for the requested hostname.`
    : value === false
      ? `No, the TLS certificate for ${target.hostname}:${target.port} failed certificate validation by the Cloudflare TLS verifier.`
      : `Certificate validity for ${target.hostname}:${target.port} is unknown: the authenticated TLS check could not complete. A connection failure is not proof of an invalid certificate.`;
  return { intent: "SSL_VERIFICATION_CERT", domain: target.hostname, host: target.hostname,
    port: target.port, certificate_valid: value, valid: value,
    verdict: value === true ? "valid" : value === false ? "not valid" : "unknown",
    handshake: value === true ? "completed" : value === false ? "certificate validation failed" : "not established",
    // Socket authentication alone makes no claim about an HTTP service.
    https_reachable: observations.some(o => o.http_status !== undefined && o.outcome === "valid")
      ? true : null,
    http_status: observations.find(o => o.http_status !== undefined)?.http_status ?? null,
    handshake_error: value === null ? observations.map(o => o.error).filter(Boolean).join("; ") : null,
    summary, answer: summary, reason: summary, observations,
    method: "Platform-authenticated TLS with hostname and chain validation; no redirect following or CT inference",
    trust_scope: "Cloudflare TLS trust store and chain-building policy",
    peer_certificate_available: false,
    identity_policy: "Delegated to Cloudflare; RFC 9525 SAN-only enforcement is not independently established",
    confidence: value === null ? 0 : 0.96,
    source: target.url,
    attribution: "Direct authenticated TLS connection to the requested public host; Cloudflare transport verification",
    as_of: new Date().toISOString() };
}

export async function cachedSsl(target, options) {
  const hit = entries.get(target.key);
  if (hit && (hit.pending || Date.now() < hit.expires)) return hit.value;
  if (hit) entries.delete(target.key);
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value);
  const entry = { pending: true, expires: 0, value: null };
  entry.value = Promise.resolve().then(() => sslCheck(target, options));
  entries.set(target.key, entry);
  try {
    const result = await entry.value;
    entry.pending = false;
    entry.expires = Date.now() + TTL;
    if (result.certificate_valid === null) entries.delete(target.key);
    return result;
  } catch (error) {
    if (entries.get(target.key) === entry) entries.delete(target.key);
    throw error;
  }
}
