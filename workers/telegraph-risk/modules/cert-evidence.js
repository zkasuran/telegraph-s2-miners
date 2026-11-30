// CERT Polska Warning List: explicit permission for any purpose, including commercial.
// Source-list membership is an indicator, never a calibrated fraud probability.
import { assessLiveEvidence } from './live-evidence.js';

export const CERT_URL = 'https://hole.cert.pl/domains/v2/domains.txt';
const POLICY_URL = 'https://cert.pl/en/posts/2020/03/malicious_domains/';
const TTL = 5 * 60 * 1000;
const FAILURE_TTL = 30 * 1000;
const MAX_BYTES = 8 * 1024 * 1024;
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
let memory = null;
let pending = null;
const dnsMemory = new Map();
const dnsPending = new Map();
const key = () => new Request('https://telegraph-risk.margyn.workers.dev/_public-evidence-cache/cert-pl/v1');
const sha256 = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');

export function parseCERT(text) {
  if (text.length > MAX_BYTES || /[<>\u0000]/.test(text)) throw new Error('Invalid CERT response');
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 1000 || lines.some(d => d.length > 253 || !DOMAIN.test(d))) throw new Error('Invalid or incomplete CERT domain list');
  return new Set(lines);
}

async function certList() {
  if (memory && Date.now() - memory.saved < memory.ttl) return memory;
  if (pending) return pending;
  pending = (async () => {
    const cache = globalThis.caches?.default;
    try {
      const hit = cache && await cache.match(key());
      if (hit) {
        const saved = await hit.json();
        if (Number.isFinite(saved.saved) && Date.now() - saved.saved < TTL && saved.status === 'completed') {
          memory = {...saved, ttl: TTL, domains: parseCERT(saved.text)};
          return memory;
        }
      }
    } catch { /* A corrupt/lost cache triggers a fresh source fetch. */ }
    try {
      const response = await fetch(CERT_URL, {headers: {'User-Agent': 'zkasuran-fraud-evidence/17 (CERT.PL list, 5-minute cache)'}, signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('CERT response too large');
      const text = await response.text();
      const domains = parseCERT(text);
      const saved = {text, status: 'completed', saved: Date.now(), fetched_at: new Date().toISOString(), body_sha256: await sha256(text)};
      memory = {...saved, domains, ttl: TTL};
      if (cache) {
        try {
          // Cloudflare Cache API, not Workers KV.
          await cache.put(key(), new Response(JSON.stringify(saved), {headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300'}}));
        } catch { /* Isolate memory still limits requests. */ }
      }
      return memory;
    } catch (error) {
      memory = {status: 'unavailable', saved: Date.now(), ttl: FAILURE_TTL, domains: null, error: String(error).slice(0, 160), fetched_at: new Date().toISOString()};
      return memory;
    }
  })();
  try { return await pending; } finally { pending = null; }
}

export function domainSubject(subject) {
  if (!subject || subject.length > 8000) return null;
  const text = subject.trim();
  // Whole-request, topic-only grammar. Extra subjects or a message never inherit
  // a hostname verdict; arbitrary URL paths are not interpreted as evidence.
  const token = '(?:https?://[^\\s<>"\\\']+|(?:[a-zA-Z0-9-]+\\.)+[a-zA-Z]{2,63})';
  const patterns = [new RegExp(`^(${token})[.!?]?$`, 'i'),
    new RegExp(`^(?:assess|evaluate|check|screen) (?:the )?(?:fraud risk (?:for|of) (?:the )?)?(?:(?:domain|hostname|url|website) )?(${token})(?: for (?:phishing|fraud|malware|scams?))?[.!?]?$`, 'i'),
    new RegExp(`^is (?:the )?(?:(?:domain|hostname|url|website) )?(${token}) (?:safe|suspicious|a fraud risk|listed for phishing|on the CERT(?:\\.PL| Polska)? (?:warning )?list)[.!?]?$`, 'i')];
  let value;
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) { value = match[1]; break; }
  }
  if (!value) return null;
  value = value.replace(/[.!?]+$/, '');
  let host;
  try {
    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      if (url.username || url.password || url.port) return null;
      host = url.hostname.toLowerCase().replace(/\.$/, '');
    } else host = value.toLowerCase().replace(/\.$/, '');
  } catch { return null; }
  if (host.length > 253 || !DOMAIN.test(host) || /\.(?:local|localhost|internal|test|invalid|example)$/.test(host)) return null;
  return host;
}

export function matchCERT(host, domains) {
  const labels = host.split('.');
  // The publisher explicitly includes subdomains, but not parent domains.
  for (let i = 0; i < labels.length - 1; i++) {
    const candidate = labels.slice(i).join('.');
    if (domains.has(candidate)) return candidate;
  }
  return null;
}

async function independentFilter(host) {
  const prior = dnsMemory.get(host);
  if (prior && Date.now() - prior.saved < prior.ttl) return prior.value;
  if (dnsPending.has(host)) return dnsPending.get(host);
  const task = (async () => {
    const url = 'https://security.cloudflare-dns.com/dns-query?name=' + encodeURIComponent(host) + '&type=A';
    let value, ttl;
    try {
      const response = await fetch(url, {headers: {Accept: 'application/dns-json'}, signal: AbortSignal.timeout(4000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Number.isInteger(data.Status) || data.Question?.length !== 1 || data.Question[0].type !== 1 ||
          data.Question[0].name.toLowerCase().replace(/\.$/, '') !== host) throw new Error('Mismatched DNS question');
      const answers = data.Answer || [];
      const addresses = answers.filter(a => a.type === 1 && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(a.data)).map(a => a.data);
      const ttls = answers.map(a => a.TTL).filter(t => Number.isFinite(t) && t >= 0);
      ttl = ttls.length ? Math.min(TTL, Math.min(...ttls) * 1000) : FAILURE_TTL;
      value = {provider: 'Cloudflare malware filter', url, host, status: 'completed',
        dns_status: data.Status, addresses, answers, fetched_at: new Date().toISOString()};
    } catch (error) {
      ttl = FAILURE_TTL;
      value = {provider: 'Cloudflare malware filter', url, host, status: 'unavailable', addresses: [],
        error: String(error).slice(0, 160), fetched_at: new Date().toISOString()};
    }
    if (dnsMemory.size >= 128) dnsMemory.clear();
    dnsMemory.set(host, {value, saved: Date.now(), ttl});
    return value;
  })();
  dnsPending.set(host, task);
  try { return await task; } finally { dnsPending.delete(host); }
}

export async function assessDomainEvidence(subject) {
  const host = domainSubject(subject);
  if (!host) return null;
  const data = await certList();
  const matched = data.domains ? matchCERT(host, data.domains) : null;
  // A publisher-listed hostname needs one independent filter observation,
  // rather than three resolving-baseline calls intended for unknown hosts.
  // CERT membership remains source evidence even when DNS no longer resolves.
  const filter = matched ? await independentFilter(host) : null;
  const dns = matched ? {
    intent: 'FRAUD_DETECTION_GENERAL', host, confidence: null, as_of: new Date().toISOString(),
    checks: [filter], signals: [], sources: [{name: filter.provider, url: filter.url, fetched_at: filter.fetched_at,
      license: 'DNS factual observations; no third-party prose copied', excerpts: []}],
    not_checked: ['Private evidence or the sender’s identity', 'Transaction behaviour, criminal liability or calibrated fraud probability',
      'Unfiltered resolvers, IPv6 records, page content, redirected URLs, message meaning or private identity']
  } : await assessLiveEvidence(host);
  if (!dns) return null;
  const source = {name: 'CERT Polska Warning List', url: CERT_URL, fetched_at: data.fetched_at,
    body_sha256: data.body_sha256 || null, license: 'Publisher permission: any purpose including commercial', license_url: POLICY_URL,
    excerpts: matched ? [matched] : []};
  const check = {check: 'CERT Polska active domain/subdomain membership', status: data.status,
    host, matched_domain: matched, match_type: matched ? (host === matched ? 'exact' : 'subdomain') : null,
    fetched_at: data.fetched_at, body_sha256: data.body_sha256 || null, error: data.error || null};
  const body = {...dns, subject, checks: [check, ...dns.checks], sources: [source, ...dns.sources],
    method: 'public_warning_list_and_dns_checks',
    assessment_scope: matched
      ? 'One hostname only; CERT Polska active list with documented subdomain inheritance and an independent Cloudflare security-DNS observation; not message meaning or criminal liability'
      : 'One hostname only; CERT Polska active list with documented subdomain inheritance, plus independent DNS observations; not message meaning or criminal liability',
    source_as_of: data.fetched_at};
  if (matched) {
    body.verdict = 'SUSPICIOUS';
    body.risk_score = 1;
    body.risk_score_method = 'Binary CERT Polska warning-list membership indicator: 1 is a source-listed hostname or its subdomain, not a calibrated fraud probability.';
    const filterBlocked = filter.status === 'completed' && filter.dns_status === 0 && filter.addresses.includes('0.0.0.0');
    body.signals = [`CERT Polska active Warning List: ${matched}`,
      ...(filterBlocked ? ['Independent Cloudflare malware-filter sinkhole 0.0.0.0'] : [])];
    body.flagged_hosts = [host];
    const summary = `SUSPICIOUS (source-listed hostname): ${host} ${host === matched ? 'appears in' : `is a subdomain of ${matched}, which appears in`} the CERT Polska active Warning List fetched ${data.fetched_at} [${CERT_URL}]. This is a documented phishing-related warning indicator, not proof about a particular person, transaction or message; the binary flag is not a calibrated fraud probability.`;
    return {...body, summary, answer: summary, reason: summary};
  }
  const prefix = data.status === 'completed'
    ? `No CERT Polska warning-list match was found for ${host} or its parent domains in the source fetched ${data.fetched_at}; this is not a safety clearance.`
    : `The CERT Polska source check was unavailable (${data.error}); no current list result is inferred.`;
  const summary = prefix + ' ' + dns.summary;
  return {...body, summary, answer: summary, reason: summary};
}
