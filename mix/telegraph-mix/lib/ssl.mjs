// TLS certificate validity from a real handshake, like a client library would see it.
// certificate_valid is true only when the chain builds to a trusted root, the certificate is inside its validity window and the
// host name matches. Anything else (self-signed, untrusted root, expired, wrong host, incomplete chain, no TLS answer) is false,
// and the verdict says which. Private, loopback and link-local targets are refused before any connection is made.
import tls from "node:tls";
import dns from "node:dns/promises";
import net from "node:net";

const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=10" } });
const refusal = (error, message, state = "unverified") => reply({ status: state, verified: false, confidence: 0, error, message });

export function parseTarget(params) {
  const raw = ["host", "hostname", "domain", "url", "question", "query", "text"].map((k) => (params.get(k) || "").trim()).find(Boolean);
  if (!raw) return null;
  let text = raw;
  const m = text.match(/(?:https?:\/\/)?((?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z]{2,63}|(?:\d{1,3}\.){3}\d{1,3})(?::(\d{1,5}))?/i);
  if (!m) return null;
  const host = m[1].toLowerCase().replace(/\.$/, "");
  const port = m[2] ? Number(m[2]) : 443;
  if (!(port >= 1 && port <= 65535)) return null;
  return { host, port };
}

function privateAddress(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb") || v.startsWith("::ffff:");
}

function handshake(host, port, ip, ms) {
  return new Promise((resolve) => {
    const started = Date.now();
    let done = false;
    const finish = (r) => { if (done) return; done = true; try { sock.destroy(); } catch { /* closed */ } resolve({ ...r, ms: Date.now() - started }); };
    const sock = tls.connect({ host: ip, port, servername: net.isIP(host) ? undefined : host, rejectUnauthorized: false, timeout: ms, ALPNProtocols: ["http/1.1"] }, () => {
      const cert = sock.getPeerCertificate(true) || {};
      let err = sock.authorizationError || null;
      if (sock.authorized && !net.isIP(host)) { const e = tls.checkServerIdentity(host, cert); if (e) err = e.code || e.message; }
      finish({ connected: true, authorized: sock.authorized && !err, error: err ? String(err.code || err.message || err) : null, cert, protocol: sock.getProtocol() });
    });
    sock.setTimeout(ms, () => finish({ connected: false, error: "TLS handshake timed out" }));
    sock.on("error", (e) => finish({ connected: false, error: e.code || e.message }));
  });
}

function verdictOf(h) {
  if (!h.connected) return "unreachable";
  if (h.authorized) return "valid";
  const e = String(h.error || "");
  if (/HAS_EXPIRED|NOT_YET_VALID/i.test(e)) return "expired";
  if (/ALTNAME|HOSTNAME|identity/i.test(e)) return "hostname_mismatch";
  if (/SELF_SIGNED|SELF-SIGNED|DEPTH_ZERO/i.test(e)) return "self_signed";
  return "untrusted";
}

export async function sslCheck(params) {
  const t = parseTarget(params);
  if (!t) return refusal("bad_input", "Send a host name such as example.com as ?host=.");
  let addrs;
  try { addrs = net.isIP(t.host) ? [{ address: t.host }] : await dns.lookup(t.host, { all: true }); }
  catch { return reply(answer(t, { connected: false, error: "ENOTFOUND" }, "unreachable", "No address found for this host name.")); }
  const ip = (addrs.find((a) => !privateAddress(a.address)) || {}).address;
  if (!ip) return refusal("private_target", "This name resolves only to private or reserved addresses, so no connection is made.");
  const h = await handshake(t.host, t.port, ip, 8000);
  return reply(answer(t, h, verdictOf(h)));
}

function answer(t, h, verdict, note) {
  const cert = h.cert || {};
  const validTo = cert.valid_to ? new Date(cert.valid_to) : null;
  const days = validTo && !Number.isNaN(+validTo) ? Math.floor((validTo - Date.now()) / 86400000) : null;
  const valid = verdict === "valid";
  const why = { valid: "the chain builds to a trusted root, the certificate is inside its validity window and the host name matches", expired: "the certificate is outside its validity window", hostname_mismatch: "the certificate does not match the host name", self_signed: "the certificate is self-signed", untrusted: "the chain does not build to a trusted root", unreachable: "no TLS handshake could be completed" }[verdict];
  return { intent: "SSL_VERIFICATION_CERT", host: t.host, port: t.port, certificate_valid: valid, verdict, authorization_error: h.error || null, issuer: cert.issuer?.O || cert.issuer?.CN || null, subject: cert.subject?.CN || null,
    valid_from: cert.valid_from || null, valid_to: cert.valid_to || null, days_remaining: days, tls_protocol: h.protocol || null, handshake_ms: h.ms ?? null, confidence: 0.95,
    summary: `${valid ? "Yes" : "No"}, the TLS certificate for ${t.host}:${t.port} is ${valid ? "valid" : "not valid"}: ${note || why}.`, source: "direct TLS handshake from a Node.js server", as_of: new Date().toISOString() };
}
