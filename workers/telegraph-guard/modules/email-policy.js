// Original RFC 8461 policy parser. DNS advertisement is not policy enforcement.
const UA = "telegraph-guardwire-email/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners)";
const hostname = value => value.length <= 253 && value.split(".").every(label =>
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));

export function parseMtaPolicy(text) {
  const fields = new Map(), mx = [];
  for (const line of text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n")) {
    const match = line.match(/^([a-zA-Z0-9][a-zA-Z0-9_.-]{0,31}):[ \t]*([^\r\n]+?)[ \t]*$/);
    if (!match) throw new Error("Malformed MTA-STS policy field");
    const [, key, value] = match;
    if (key === "mx") mx.push(value.toLowerCase());
    else if (!fields.has(key)) fields.set(key, value); // RFC 8461 section 3.2: first wins.
  }
  const mode = fields.get("mode"), age = fields.get("max_age");
  if (fields.get("version") !== "STSv1" || !["enforce", "testing", "none"].includes(mode) ||
      !/^\d{1,10}$/.test(age || "") || Number(age) > 31557600 ||
      (mode !== "none" && !mx.length) || !mx.every(v => hostname(v.replace(/^\*\./, "")))) {
    throw new Error("Unsupported or invalid MTA-STS version, mode, max_age, or MX pattern");
  }
  return { version: "STSv1", mode, max_age: Number(age), mx };
}

export function mxMatches(host, pattern) {
  host = host.toLowerCase().replace(/\.$/, "");
  if (!pattern.startsWith("*.")) return host === pattern;
  // Exactly one leftmost label, not any-depth suffix matching (RFC 8461 4.1).
  return host.split(".").length === pattern.split(".").length && host.endsWith(pattern.slice(1));
}

export async function mtaPolicy(domain, advertisement, mxObservation, fetcher = fetch) {
  const result = {
    source_url: `https://mta-sts.${domain}/.well-known/mta-sts.txt`,
    as_of: null, fetched: false, policy_valid: null, mode: null, max_age: null,
    mx: [], mx_matches: null, advertised_id: null,
    smtp_starttls_verified: false, scope: "HTTPS policy retrieval and MX-name matching only; no SMTP handshake or recipient certificate check",
  };
  const reliable = o => o.lookup_ok === true && o.records_agree !== false;
  const ads = reliable(advertisement) ? advertisement.records.filter(v => /^v=STSv1(?:;|$)/.test(v)) : [];
  if (ads.length !== 1) return { ...result, status: "no_unambiguous_advertisement" };
  const tags = new Map();
  for (const part of ads[0].split(";")) {
    const match = part.trim().match(/^([a-zA-Z0-9][a-zA-Z0-9_.-]{0,31})=(.*)$/);
    if (match && !tags.has(match[1])) tags.set(match[1], match[2]);
  }
  if (!/^[a-zA-Z0-9]{1,32}$/.test(tags.get("id") || "")) return { ...result, status: "invalid_advertisement" };
  result.advertised_id = tags.get("id");
  // Fixed RFC path, no caller-controlled scheme, port, credentials, or redirects.
  if (!domain.includes(".") || !hostname(domain) || /^\d+(?:\.\d+){3}$/.test(domain) || /\.(?:localhost|local|internal|invalid)$/.test(domain)) {
    return { ...result, status: "unsupported_policy_host" };
  }
  result.as_of = new Date().toISOString();
  try {
    const r = await fetcher(result.source_url, { redirect: "manual", headers: { accept: "text/plain", "user-agent": UA }, signal: AbortSignal.timeout(2500) });
    result.http_status = r.status;
    if (r.status !== 200 || !/^text\/plain(?:;|$)/i.test(r.headers.get("content-type") || "")) {
      await r.body?.cancel();
      return { ...result, status: "unusable_http_response" };
    }
    const reader = r.body.getReader(), chunks = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 65536) throw new Error("MTA-STS policy exceeds 64 KiB resource limit");
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    result.raw_policy = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    result.fetched = true;
    let policy;
    try { policy = parseMtaPolicy(result.raw_policy); }
    catch (error) { return { ...result, policy_valid: false, status: "invalid_policy", error: String(error).slice(0, 160) }; }
    const hosts = reliable(mxObservation) ? mxObservation.records.map(v => v.trim().split(/\s+/)[1]).filter(v => v && v !== ".") : [];
    return { ...result, ...policy, policy_valid: true, status: "policy_fetched",
      mx_matches: hosts.length ? hosts.every(host => policy.mx.some(p => mxMatches(host, p))) : null };
  } catch (error) {
    return { ...result, status: "fetch_unavailable", error: String(error).slice(0, 160) };
  }
}
