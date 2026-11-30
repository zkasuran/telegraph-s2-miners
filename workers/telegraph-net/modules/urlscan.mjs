// Source-grounded URL reputation and transport checks. No model-generated verdicts.
import { inspectContent } from "./urlcontent.mjs";
import { canonicalUrl, dnsHostname, redirectUrl } from "./urlinput.mjs";
import { dnsQuery, parseDnsMessage } from "./dnswire.mjs";
import { httpsProbe, httpsResponseOutcome } from "./ssl.mjs";
import { activeTextDomains } from "./certlist.mjs";
import { threatListCheck } from "./threatlist.mjs";
const UA = "telegraph-netwire-miner/3.0 (+https://telegraph-net.margyn.workers.dev; sequential URL reputation queries)";
const CERT_URL = "https://hole.cert.pl/domains/v2/domains.txt";
const CERT_POLICY = "https://cert.pl/en/posts/2020/03/malicious_domains/";
const CF_DNS = "https://security.cloudflare-dns.com/dns-query";
const GOOGLE_DNS = "https://dns.google/resolve";
const QUAD9_DNS = "https://dns.quad9.net/dns-query";
const QUAD9_POLICY = "https://docs.quad9.net/FAQs/#identifying-a-quad9-block";
const CERT_TTL = 5 * 60 * 1000;
const CERT_HEADER = "# CERT Polska active domains v3";
let certMemo;
// Isolate memory retains completed source data, never another request's I/O promise.
const dnsMemo = new Map();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function cacheMatch(key) {
  try { return await globalThis.caches?.default?.match(key); }
  catch { return undefined; } // Cache availability is not source availability.
}
async function cachePut(key, response) {
  try { await globalThis.caches?.default?.put(key, response); }
  catch { /* A valid source response remains usable if the cache write fails. */ }
}
function recentTime(value, ttl) {
  const at = Date.parse(value);
  return Number.isFinite(at) && at <= Date.now() && Date.now() - at < ttl;
}
async function request(url, accept, timeout = 4000, deadline) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        redirect: "manual", headers: { "user-agent": UA, accept },
        signal: deadline ? AbortSignal.any([AbortSignal.timeout(timeout), deadline]) : AbortSignal.timeout(timeout)
      });
      if (response.ok) return response;
      await response.body?.cancel();
      if (![429, 500, 502, 503, 504].includes(response.status)) throw new Error(`HTTP ${response.status}`);
      if (attempt) throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      if (attempt || deadline?.aborted || /^HTTP (?!429|50[0234])/.test(error.message)) throw error;
    }
    await sleep(250);
  }
}

async function warningList(deadline) {
  if (certMemo && recentTime(certMemo.fetched_at, CERT_TTL)) return certMemo;
  return (async () => {
    const key = new Request("https://telegraph-net.margyn.workers.dev/__evidence/cert-polska-active-text-v1");
    const cached = await cacheMatch(key);
    const cachedAt = cached?.headers.get("x-source-fetched-at");
    if (cached && recentTime(cachedAt, CERT_TTL)) {
      const text = await cached.text();
      if (text.length <= 20 * 1024 * 1024 && text.startsWith(CERT_HEADER + "\n")) {
        const compact = "\n" + text.slice(CERT_HEADER.length + 1) + "\n";
        if (compact.length > 2) {
          // Native literal membership avoids rebuilding 126k string/Set entries per isolate.
          const hosts = { has: host => compact.includes("\n" + host + "\n") };
          certMemo = { hosts, fetched_at: cachedAt };
          return certMemo;
        }
      }
    }
    const response = await request(CERT_URL, "text/plain", 9000, deadline);
    if (!/^text\/plain(?:;|$)/i.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel();
      throw new Error("Unrecognized active warning-list content type");
    }
    const text = await response.text();
    const fetchedAt = new Date().toISOString();
    const { hosts, compact } = activeTextDomains(text);
    certMemo = { hosts, fetched_at: fetchedAt };
    await cachePut(key, new Response(CERT_HEADER + compact, { headers: {
      "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300",
      "x-source-fetched-at": fetchedAt
    }}));
    return certMemo;
  })();
}

function suffixMatch(host, hosts) {
  const parts = host.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const suffix = parts.slice(i).join(".");
    if (hosts.has(suffix)) return suffix;
  }
  return null;
}
function publicAddress(ip) {
  if (ip.includes(":")) return /^[23][0-9a-f]{3}:/i.test(ip) && !/^2001:(db8|0):/i.test(ip);
  const octets = ip.split(".").map(Number);
  if (octets.length !== 4 || octets.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b, c] = octets;
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 192 && b === 0 && [0, 2].includes(c)) || (a === 198 && [18, 19].includes(b)) ||
    (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113));
}
function validateDns(value, host, type) {
  if (!Number.isInteger(value.Status) || value.TC || !Array.isArray(value.Question) ||
      typeof value.Question[0]?.name !== "string" ||
      value.Question[0].name.toLowerCase().replace(/\.$/, "") !== host ||
       value.Question[0]?.type !== (type === "A" ? 1 : 28)) throw new Error("Invalid DNS response");
}
function dnsDiagnostics(value) {
  // Preserve only diagnostics actually supplied by the JSON resolver. These are
  // source observations, not inferred threat labels or proof of nonexistence.
  const comments = typeof value.Comment === "string" ? [value.Comment] :
    Array.isArray(value.Comment) ? value.Comment.filter(v => typeof v === "string") : [];
  const comment = comments.join("; ").slice(0, 512);
  const errors = Array.isArray(value.extended_dns_errors) ? value.extended_dns_errors
    .filter(v => Number.isInteger(v?.info_code) && v.info_code >= 0 && v.info_code <= 65535)
    .slice(0, 16).map(v => ({ code: v.info_code,
      ...(typeof v.extra_text === "string" ? { text: v.extra_text.slice(0, 256) } : {}) })) : null;
  return { ...(comment ? { dns_comment: comment } : {}), ...(errors ? { extended_errors: errors } : {}) };
}
async function resolve(host, endpoint, type = "A", deadline) {
  const wire = endpoint === QUAD9_DNS;
  const url = wire ? `${endpoint}?dns=${dnsQuery(host, type)}` : `${endpoint}?name=${encodeURIComponent(host)}&type=${type}`;
  const hit = dnsMemo.get(url);
  if (hit && Date.now() < hit.expires) return hit.value;
  const key = new Request("https://telegraph-net.margyn.workers.dev/__evidence/dns-v3?" +
    new URLSearchParams({ endpoint, host, type }));
  const cached = await cacheMatch(key);
  const cachedAt = cached?.headers.get("x-source-fetched-at");
  const cachedExpires = Number(cached?.headers.get("x-source-expires"));
  if (cached && recentTime(cachedAt, 60000) && cachedExpires > Date.now() && cachedExpires <= Date.parse(cachedAt) + 60000) {
    try {
      const value = await cached.json();
      validateDns(value, host, type);
      if (wire && (!Number.isInteger(value.authority_count) || !Array.isArray(value.extended_errors))) throw new Error("Invalid cached wire evidence");
      if (value.Status === 0) {
        value.fetched_at = cachedAt;
        value.expires_at = new Date(cachedExpires).toISOString();
        if (dnsMemo.size >= 512) dnsMemo.delete(dnsMemo.keys().next().value);
        dnsMemo.set(url, { value, expires: cachedExpires });
        return value;
      }
    } catch { /* Invalid cached content requires a fresh source request. */ }
  }
  const response = await request(url, wire ? "application/dns-message" : "application/dns-json", 4000, deadline);
  if (wire && !/^application\/dns-message(?:;|$)/i.test(response.headers.get("content-type") || "")) {
    await response.body?.cancel();
    throw new Error("Unexpected DNS wire content type");
  }
  const value = wire ? parseDnsMessage(await response.arrayBuffer(), host, type) : await response.json();
  validateDns(value, host, type);
  const at = Date.now();
  value.fetched_at = new Date(at).toISOString();
  const ttl = Math.min(60, ...((value.Answer || []).map(a => Number(a.TTL) || 0)));
  // Incomplete/error/zero-TTL evidence is usable as an observation, never reusable.
  value.expires_at = new Date(at + (Number.isFinite(ttl) && ttl > 0 &&
    value.Status === 0 && value.Answer?.length ? ttl * 1000 : 0)).toISOString();
  if (Number.isFinite(ttl) && ttl > 0 && value.Status === 0 && value.Answer?.length) {
    const expires = at + ttl * 1000;
    if (dnsMemo.size >= 512) dnsMemo.delete(dnsMemo.keys().next().value);
    dnsMemo.set(url, { value, expires });
    await cachePut(key, new Response(JSON.stringify(value), { headers: {
      "content-type": "application/json", "cache-control": `public, max-age=${Math.floor(ttl)}`,
      "x-source-fetched-at": value.fetched_at, "x-source-expires": String(expires)
    }}));
  }
  return value;
}

async function hostChecks(host, deadline) {
  const checks = [];
  let certAvailable = false, certListed = false;
  try {
    const list = await warningList(deadline);
    const matched = suffixMatch(host, list.hosts);
    certAvailable = true;
    certListed = Boolean(matched);
    checks.push({ source: "CERT Polska Warning List", source_url: CERT_URL, host,
      result: matched ? "listed" : "not_listed", matched_domain: matched,
      fetched_at: list.fetched_at, expires_at: new Date(Date.parse(list.fetched_at) + CERT_TTL).toISOString(),
      scope: "listed domain and its subdomains", policy_url: CERT_POLICY });
  } catch (error) {
    checks.push({ source: "CERT Polska Warning List", source_url: CERT_URL, host,
      result: "unavailable", detail: String(error).slice(0, 160) });
  }
  let google, filtered, type = "A", addresses = [], filterAvailable = false, blocked = false;
  try {
    google = await resolve(host, GOOGLE_DNS, type, deadline);
    if (google.Status === 0) addresses = (google.Answer || []).filter(a => a.type === 1).map(a => a.data);
    if (google.Status === 0 && !addresses.length) {
      type = "AAAA";
      google = await resolve(host, GOOGLE_DNS, type, deadline);
      if (google.Status === 0) addresses = (google.Answer || []).filter(a => a.type === 28).map(a => a.data);
    }
    checks.push({ source: "Google Public DNS (unfiltered)", source_url: GOOGLE_DNS, host,
      result: addresses.length ? "resolved" : google.Status === 3 ? "nxdomain" : "unknown",
      dns_status: google.Status, addresses, record_type: type, fetched_at: google.fetched_at,
      expires_at: google.expires_at, ...dnsDiagnostics(google) });
  } catch (error) {
    checks.push({ source: "Google Public DNS (unfiltered)", source_url: GOOGLE_DNS, host,
      result: "unavailable", detail: String(error).slice(0, 160) });
  }
  try {
    filtered = await resolve(host, CF_DNS, type, deadline);
    const answers = (filtered.Answer || []).filter(a => a.type === (type === "A" ? 1 : 28));
    const sinks = answers.some(a => ["0.0.0.0", "::", "0:0:0:0:0:0:0:0"].includes(a.data));
    const nonSinks = answers.filter(a => publicAddress(a.data));
    blocked = filtered.Status === 0 && sinks && addresses.some(publicAddress);
    filterAvailable = filtered.Status === 0 && Boolean(blocked || (!sinks && nonSinks.length));
    checks.push({ source: "Cloudflare security DNS", source_url: CF_DNS, host,
      result: blocked ? "blocked" : filterAvailable ? "not_blocked" : "unknown",
      dns_status: filtered.Status, addresses: answers.map(a => a.data), record_type: type,
      fetched_at: filtered.fetched_at, expires_at: filtered.expires_at,
      scope: "DNS malware/phishing category, not exact URL or page content", ...dnsDiagnostics(filtered) });
  } catch (error) {
    checks.push({ source: "Cloudflare security DNS", source_url: CF_DNS, host,
      result: "unavailable", detail: String(error).slice(0, 160) });
  }
  let quad9Blocked = false;
  try {
    const quad9 = await resolve(host, QUAD9_DNS, type, deadline);
    const answers = quad9.Answer.filter(a => a.type === (type === "A" ? 1 : 28));
    // Quad9 documents NXDOMAIN without authority records as a policy block.
    // Require independent public resolution; ordinary NXDOMAIN and DNSSEC
    // SERVFAIL must never be promoted to a threat warning.
    quad9Blocked = quad9.Status === 3 && quad9.authority_count === 0 &&
      quad9.Answer.length === 0 && addresses.some(publicAddress);
    const available = quad9.Status === 0 && answers.some(a => publicAddress(a.data));
    checks.push({ source: "Quad9 security DNS", source_url: QUAD9_DNS, host,
      result: quad9Blocked ? "blocked" : available ? "not_blocked" : "unknown",
      dns_status: quad9.Status, authority_count: quad9.authority_count,
      addresses: answers.map(a => a.data), record_type: type,
      extended_errors: quad9.extended_errors, fetched_at: quad9.fetched_at,
      expires_at: quad9.expires_at, policy_url: QUAD9_POLICY,
      scope: "provider DNS policy block, not proof of malware/phishing or an exact-URL scan" });
  } catch (error) {
    checks.push({ source: "Quad9 security DNS", source_url: QUAD9_DNS, host,
      result: "unavailable", detail: String(error).slice(0, 160), policy_url: QUAD9_POLICY });
  }
  const threatList = await threatListCheck(host, deadline);
  checks.push(threatList);
  // Keep Mini's separate publication and exact-host warnings. Medium is an
  // additional observation, queried only when no existing source has warned.
  const mediumList = !(certListed || blocked || quad9Blocked || threatList.result === "listed") ?
    await threatListCheck(host, deadline, "medium") : null;
  if (mediumList) checks.push(mediumList);
  return { checks, certAvailable, certListed, filterAvailable, blocked, quad9Blocked,
    threatListed: threatList.result === "listed", mediumListed: mediumList?.result === "listed", addresses,
    public: addresses.length > 0 && addresses.every(publicAddress),
    // SERVFAIL, NODATA, timeouts and absent observations are unknown, never a
    // negative hostname-existence finding. Only observed NXDOMAIN supports false.
    resolution: addresses.length ? true : google?.Status === 3 ? false : null };
}

function validate(url) {
  const host = dnsHostname(url);
  url.hash = "";
  return host;
}

export async function urlScan(rawUrl) {
  const deadline = AbortSignal.timeout(18000);
  const original = canonicalUrl(rawUrl);
  const originalDnsHost = dnsHostname(original);
  let current = new URL(original), safe = null, verdict = "unknown", reason = "", first = null;
  let chainComplete = false, insecure = false, tlsValid = null, initialTlsValid = null;
  const checks = [], hops = [], flags = [], seen = new Set(), byHost = new Map(), contentChecks = [];
  // Fetch permits twenty HTTP redirects. Apply the same bounded allowance to
  // HTTP and declarative refresh together, while retaining the 18-second budget.
  const maxRedirects = 20;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (deadline.aborted) { reason = "Scan time budget reached; the destination could not be fully assessed."; break; }
    let host;
    try { host = validate(current); }
    catch (error) { reason = `Redirect destination could not be assessed: ${error.message}.`; break; }
    if (seen.has(current.href)) { reason = "Redirect loop; the destination could not be fully assessed."; break; }
    seen.add(current.href);
    let evidence = byHost.get(host);
    if (!evidence) {
      evidence = await hostChecks(host, deadline);
      byHost.set(host, evidence);
      checks.push(...evidence.checks);
    }
    if (evidence.certListed || evidence.blocked) {
      if (evidence.certListed) flags.push("CERT Polska Warning List");
      if (evidence.blocked) flags.push("Cloudflare security DNS");
      safe = false;
      verdict = "unsafe";
      reason = `${host} is ${evidence.certListed ? "listed by CERT Polska" : "blocked by Cloudflare security DNS"}${evidence.certListed && evidence.blocked ? " and blocked by Cloudflare security DNS" : ""}. Do not visit based on that source warning; the listed/blocked destination was not fetched.`;
      break;
    }
    if (evidence.quad9Blocked) {
      flags.push("Quad9 security DNS");
      safe = false; verdict = "suspicious";
      reason = `${host} has a Quad9 DNS policy block, independently distinguished from a nonexistent domain by public Google DNS resolution and Quad9's documented NXDOMAIN/zero-authority response. Do not visit based on that source warning; the destination was not fetched. This is a provider policy warning, not proof of malware or phishing.`;
      break;
    }
    if (evidence.threatListed || evidence.mediumListed) {
      const listName = evidence.threatListed ? "Mini" : "Medium";
      flags.push("HaGeZi TIF " + listName);
      safe = false; verdict = "suspicious";
      reason = `${host} is an exact-host match in HaGeZi's published TIF ${listName} filtering list. Do not visit based on that attributed source warning; the listed destination was not fetched. This is the provider's technical filtering decision, not proof of malware or phishing. Other resolver results remain separately reported; unblocked DNS is not an independent safety guarantee.`;
      break;
    }
    if (!evidence.public) {
      const googleCheck = evidence.checks.find(c => c.source === "Google Public DNS (unfiltered)");
      reason = `A public address for ${host} could not be verified; the destination was not fetched.`;
      if (googleCheck?.dns_status === 2) reason += " Google Public DNS returned SERVFAIL (DNS status 2); this is inconclusive, not an NXDOMAIN finding or proof of malware.";
      break;
    }
    if (!evidence.certAvailable || !evidence.filterAvailable) {
      reason = `Required threat evidence for ${host} is unavailable or inconclusive; absence of a result is not a clean result.`;
      break;
    }
    insecure ||= current.protocol !== "https:";
    try {
      const fetchStarted = Date.now();
      const response = await fetch(current.href, { method: "GET", redirect: "manual",
        headers: { "user-agent": UA, accept: "*/*" }, signal: AbortSignal.any([AbortSignal.timeout(5000), deadline]) });
      const record = { url: current.href, status_code: response.status, location: response.headers.get("location"),
        server: response.headers.get("server"), content_type: response.headers.get("content-type"), fetched_at: new Date().toISOString(),
        ...(response.headers.has("cf-ray") ? { cf_ray: response.headers.get("cf-ray") } : {}) };
      hops.push(record);
      first ||= record;
      if ([521, 522, 523, 525, 526, 530].includes(response.status)) {
        await response.body?.cancel();
        // An origin may return any of these HTTP status numbers over valid TLS.
        // Check the same HTTPS authority separately; its root page must never
        // substitute for the exact requested page's content or safety evidence.
        if (current.protocol !== "https:") {
          reason = `The requested URL returned HTTP ${response.status} over unencrypted HTTP. That status number alone does not establish an edge or TLS failure; the failed page cannot establish URL safety.`;
          break;
        }
        const probeUrl = new URL("/", current).href;
        // A definite certificate failure at the EXACT authority-root URL is
        // already the same identity/evidence the HEAD probe would classify.
        // Path/query failures and inconclusive edge statuses still need their
        // separate authority check; never substitute the root for another page.
        const reuseRootFailure = current.href === probeUrl && httpsResponseOutcome(response).outcome === "invalid";
        const probe = reuseRootFailure ? { outcome: "invalid",
          method: "Cloudflare HTTPS GET (manual redirects; exact requested authority root)",
          http_status: response.status, elapsed_ms: Date.now() - fetchStarted } :
          await httpsProbe({ url: probeUrl }, (url, options) => fetch(url, {
          ...options, signal: AbortSignal.any([options.signal, deadline])
        }));
        record.transport_probe = { ...probe, url: probeUrl, fetched_at: new Date().toISOString(),
          ...(reuseRootFailure ? { requested_root_response_reused: true } : {}),
          scope: reuseRootFailure ? "TLS classification of the exact requested authority-root GET response; no separate request or content verdict" :
            "separate HTTPS authority verification only; not requested-page content or a substitute URL verdict" };
        tlsValid = probe.outcome === "valid" ? true : probe.outcome === "invalid" ? false : null;
        if (hop === 0) initialTlsValid = tlsValid;
        if (probe.outcome === "invalid") {
          safe = false; verdict = "suspicious"; flags.push("TLS validation");
          reason = reuseRootFailure ?
            `The exact requested authority-root GET response for ${host} reports failed certificate validation (Cloudflare diagnostic HTTP ${probe.http_status}). The requested URL was not successfully retrieved. This is a transport warning, not evidence of malware; the same response is classified without making a duplicate authority request.` :
            `The separate HTTPS authority probe for ${host} reports failed certificate validation (Cloudflare diagnostic HTTP ${probe.http_status}). The requested URL returned HTTP ${response.status}; it was not successfully retrieved. This is a transport warning, not evidence of malware or a scan of the authority's root page.`;
        } else if (probe.outcome === "valid") {
          reason = `The requested URL returned HTTP ${response.status}, while a separate HTTPS authority probe at ${probeUrl} completed TLS verification with HTTP ${probe.http_status}. The status number alone is not proof of an edge or TLS failure. The authority probe does not establish the requested page's safety; its failed response remains inconclusive.`;
        } else {
          reason = `The requested URL returned HTTP ${response.status}, and the separate HTTPS authority check was inconclusive. The status number alone is not proof of certificate failure or malware; the failed page cannot establish URL safety.`;
        }
        break;
      }
      if (current.protocol === "https:") {
        tlsValid = true;
        if (hop === 0) initialTlsValid = true;
      }
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        if (!record.location) { reason = "Redirect response is missing its destination."; break; }
        try {
          const destination = redirectUrl(record.location, current);
          record.redirect_url = destination.href;
          current = destination;
        } catch (error) {
          record.redirect_error = String(error).slice(0, 160);
          reason = `Redirect destination could not be assessed: ${error.message}. The received HTTP status and threat-source observations are retained; this does not establish URL safety.`;
          break;
        }
        if (hop === maxRedirects) reason = "Redirect limit reached; the final destination was not fully assessed.";
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        // Every host on this chain already passed every required listing and DNS check above.
        // A rate-limit or error page on the same site over valid HTTPS (Google answers Cloudflare
        // egress with 429) is a refusal to serve, not a risk signal, so the host verdict stands.
        // Cross-site redirects and plain HTTP keep the unknown verdict.
        const site = new URL(original).hostname.replace(/^www\./, "");
        const sameSite = (name) => { const h = String(name).replace(/^www\./, ""); return h === site || h.endsWith("." + site) || site.endsWith("." + h); };
        const onSite = hops.every((h) => { try { return sameSite(new URL(h.url).hostname); } catch { return false; } });
        if (!insecure && current.protocol === "https:" && response.status >= 400 && response.status <= 599 && onSite && tlsValid !== false) {
          safe = true; verdict = "safe"; chainComplete = true;
          reason = `The server answered HTTP ${response.status}, so the page itself was not retrieved. Every host on the HTTPS redirect chain was checked and none is listed by CERT Polska, blocked by Cloudflare or Quad9 security DNS, or matched in HaGeZi TIF, and the chain stayed on ${site}. Domain reputation and transport checks do not prove that page content or downloads are free of phishing or malware.`;
          break;
        }
        reason = `The server returned HTTP ${response.status}; the requested destination was not successfully retrieved. No listing or DNS block was found in the named sources, but a denied or failed response cannot establish URL safety.`;
        break;
      }
      const content = await inspectContent(response, current.href);
      contentChecks.push(content);
      if (content.result === "antivirus_test_signature") {
        safe = false; verdict = "suspicious"; flags.push("EICAR antivirus test signature");
        chainComplete = true;
        reason = content.archive ? "The fetched ZIP contains a CRC-32-verified member matching the exact published EICAR antivirus test-file bytes. It is an inert test, not actual malware or proven phishing, but security tools intentionally detect it; avoid this download unless deliberately testing protection." : "The response is the exact EICAR antivirus test file, identified from its bytes using EICAR's published format. It is an inert test, not actual malware or proven phishing, but security tools intentionally detect it; avoid this download unless deliberately testing protection.";
        break;
      }
      if (content.result === "archive_unassessed") {
        chainComplete = true;
        reason = "The response is a ZIP archive. Bounded member checks did not establish an EICAR test-file match; they are not a general malware scan. Archive safety remains unknown.";
        break;
      }
      if (content.result === "download_unassessed" && !content.refresh) {
        chainComplete = true;
        reason = `The requested URL returned a document or download${content.download.magic_format ? " with an observed " + content.download.magic_format + " format header" : " identified by its HTTP headers"}. The bounded byte check did not establish the exact EICAR test-file signature, but no general document, executable or archive malware analysis was performed. Download safety remains unknown; successful HTTPS and unblocked domain reputation do not establish that this content is safe.`;
        break;
      }
      if (content.refresh) {
        if (!content.refresh.url) { reason = "The page has an invalid automatic refresh destination; it could not be fully assessed."; break; }
        record.content_redirect = content.refresh;
        // Inspect the advertised target immediately; this is not browser navigation.
        record.content_redirect.inspection = "destination checked without waiting for the advertised delay";
        current = new URL(content.refresh.url);
        if (hop === maxRedirects) reason = "Redirect limit reached after declarative refresh; the final destination was not fully assessed.";
        continue;
      }
      // Check up to two distinct external form/submitter/frame/object/embed hosts.
      // These are advertised destinations, not evidence of browser activation.
      const checkedReferenceHosts = new Set();
      let referenceWarning = null;
      for (const ref of content.references) {
        const target = new URL(ref.url); let refHost;
        try { refHost = validate(target); } catch { continue; }
        if (refHost === host || checkedReferenceHosts.has(refHost) || checkedReferenceHosts.size >= 2) continue;
        checkedReferenceHosts.add(refHost);
        let refEvidence = byHost.get(refHost);
        if (!refEvidence) { refEvidence = await hostChecks(refHost, deadline); byHost.set(refHost, refEvidence); checks.push(...refEvidence.checks); }
        ref.source_result = refEvidence.certListed || refEvidence.blocked || refEvidence.quad9Blocked || refEvidence.threatListed || refEvidence.mediumListed ? "source_warning" : refEvidence.certAvailable && refEvidence.filterAvailable ? "no_source_warning" : "unknown";
        if (refEvidence.certListed || refEvidence.blocked || refEvidence.quad9Blocked || refEvidence.threatListed || refEvidence.mediumListed) {
          referenceWarning = { ref, evidence: refEvidence }; break;
        }
      }
      if (referenceWarning) {
        const { ref, evidence: warned } = referenceWarning;
        safe = false; verdict = "suspicious"; chainComplete = true;
        if (warned.certListed) flags.push("CERT Polska Warning List");
        if (warned.blocked) flags.push("Cloudflare security DNS");
        if (warned.quad9Blocked) flags.push("Quad9 security DNS");
        if (warned.threatListed) flags.push("HaGeZi TIF Mini");
        if (warned.mediumListed) flags.push("HaGeZi TIF Medium");
        reason = `The fetched HTML names ${new URL(ref.url).hostname} as a ${ref.kind} destination, and that host is ${warned.certListed ? "listed by CERT Polska" : warned.blocked ? "blocked by Cloudflare security DNS" : warned.quad9Blocked ? "policy-blocked by Quad9 security DNS" : "an exact-host match in HaGeZi's TIF " + (warned.threatListed ? "Mini" : "Medium") + " filtering list"}. This is a source-backed warning about the embedded/submission destination, not proof of malware or phishing; the form was not submitted and that destination was not fetched.`;
        break;
      }
      chainComplete = true;
      if (insecure) {
        verdict = "suspicious";
        reason = "No listing or DNS block was found in the named threat sources, but the URL or a redirect uses unencrypted HTTP. Safety is undetermined; transport security cannot be confirmed.";
      } else {
        safe = true; verdict = "safe";
        reason = `The URL appears safe within the checks performed: no CERT Polska listing or Cloudflare security DNS block for each checked host; HTTPS and a completed redirect chain (final HTTP ${response.status}). Domain reputation and transport checks do not prove that page content or downloads are free of phishing or malware.`;
      }
      break;
    } catch (error) {
      const tlsCode = error.cause?.code;
      if (["CERT_HAS_EXPIRED", "DEPTH_ZERO_SELF_SIGNED_CERT", "SELF_SIGNED_CERT_IN_CHAIN",
           "ERR_TLS_CERT_ALTNAME_INVALID", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "UNABLE_TO_GET_ISSUER_CERT_LOCALLY"].includes(tlsCode)) {
        tlsValid = false;
        if (hop === 0 && original.protocol === "https:") initialTlsValid = false;
        safe = false; verdict = "suspicious"; flags.push("TLS validation");
        reason = `The HTTPS certificate for ${host} could not be validated (${tlsCode}); the connection cannot be trusted. This is a TLS failure, not evidence of malware.`;
      } else {
        reason = `The request to ${host} did not complete: ${String(error).slice(0, 160)}. Connection failures do not establish a malware verdict.`;
      }
      break;
    }
  }
  const coverage = checks.length ? checks.filter(c => !["unavailable", "unknown"].includes(c.result)).length / checks.length : 0;
  const summary = `${safe === true ? "Yes, appears safe within the limited checks." : safe === false ? "No, do not visit based on the observed risk." : "Unknown; safety could not be established."} ${reason}`;
  const completedAt = Date.now();
  // This is a reuse deadline for observed evidence, not a promise of future safety.
  const cacheExpires = Math.min(completedAt + 10000, ...checks.map(c => {
    const expires = Date.parse(c.expires_at);
    return Number.isFinite(expires) ? expires : completedAt;
  }));
  return {
    answer: summary, intent: "URL_SCAN_VERDICT", url: original.href, safe, verdict, summary,
    risk_score: null, risk: safe === false ? "evidence_of_risk" : safe === true ? "no_indicators_found" : "unknown",
    reachable: first?.transport_probe ? (first.transport_probe.outcome === "valid" ? true : first.transport_probe.outcome === "invalid" ? false : null)
      : first ? (original.protocol === "https:" && [521, 522, 523, 525, 526, 530].includes(first.status_code) ? null : true) : null,
    https: original.protocol === "https:", tls_valid: tlsValid, initial_tls_valid: initialTlsValid,
    status_code: first?.status_code ?? null, server: first?.server ?? null, content_type: first?.content_type ?? null,
    redirect_location: first?.redirect_url ?? null,
    final_url: chainComplete ? current.href : null, redirect_chain_complete: chainComplete, redirect_chain: hops,
    host_resolves: byHost.get(originalDnsHost)?.resolution ?? null,
    host_resolves_scope: "Google Public DNS observation for the requested hostname: resolved addresses true, NXDOMAIN false, other failures or absent evidence null; not the edge HTTP resolver",
    flagged_by: [...new Set(flags)], checks, reason,
    confidence: coverage, confidence_kind: "completed threat/DNS evidence fraction, not a calibrated safety probability",
    source: "CERT Polska Warning List; Cloudflare security DNS; Quad9 security DNS; HaGeZi TIF Mini and Medium; Google Public DNS; live HTTP(S) response headers and bounded literal content; EICAR published test-file format",
    attribution: "CERT Polska Warning List data used under its public Data usage policy; no affiliation or endorsement claimed. DNS and HTTP(S) readings identify their sources.",
     limitations: ["Domain reputation and a 64 KiB content prefix do not establish complete page/download safety. Scripts and linked downloads are not executed or scanned. Documents, executables and other downloads identified by supported format headers, declared download MIME types or attachment disposition remain safety-unknown unless the exact EICAR test signature is established. Small stored/deflated ZIPs are checked only for literal EICAR bytes, within 64 KiB expanded total, 16 entries and two archive levels; other archive safety remains unknown. At most two external form/frame/object/embed hosts are checked, including hidden declarations; inline iframe srcdoc is inspected within two levels and 64 KiB total. These are advertised destinations, not proof of browser activation. Images and scripting-disabled noscript behavior are outside this inspection.",
       "Literal submitter formaction overrides and empty/missing form action defaults are inspected. Form association, disabled controls, event handlers and actual browser submission are not established; dialog-method forms and non-submit controls are excluded.",
       "HaGeZi TIF Mini and Medium are additional exact-host filtering sources, with no suffix widening or invented content verdict. Mini's separate publication is retained; Medium is queried only when existing sources have not warned. A match is a provider warning, not proof of malware/phishing; an absent or unavailable match cannot establish safety. Both compiled lists are GPL-3.0; the checks link the license and policy. Each publication expires after its declared eight hours; completed-data reuse is capped at thirty minutes. Existing required CERT/Cloudflare checks remain required.",
       "DNS preflight and the edge HTTP resolver are separate; this does not pin the connection IP or prevent DNS rebinding.",
      "HTTP status numbers alone do not prove an edge/TLS failure. For ambiguous HTTPS 521/522/523/525/526/530 responses, a separate HEAD probe checks only the same authority's TLS; its root page never substitutes for the requested page's content or verdict. A definite platform-reported certificate failure on the exact requested authority-root GET is classified directly without a duplicate request. An inconclusive authority probe does not establish certificate invalidity.",
      "An HTTP edge response does not expose certificate issuer, expiry or the complete origin chain."],
    as_of: new Date(completedAt).toISOString(),
    cache_valid_until: new Date(cacheExpires).toISOString(),
    cache_valid_until_kind: "earliest threat/DNS evidence expiry, capped at ten seconds; not a safety guarantee",
    content_checks: contentChecks
  };
}
