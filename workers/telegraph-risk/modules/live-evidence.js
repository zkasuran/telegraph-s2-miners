// Exact public-list screening and DNS observations; no model or KV binding.
import snapshot from './sanctions-data.js';

const SDN_URL = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV';
const SDN_TTL = 30 * 60 * 1000;
const DNS_TTL = 5 * 60 * 1000;
const FAILURE_TTL = 30 * 1000;
const memory = new Map();
const pending = new Map();
const sha256 = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');

function cacheKey(key) {
  return new Request('https://telegraph-risk.margyn.workers.dev/_public-evidence-cache/v1/' + encodeURIComponent(key));
}

async function cached(key, ttl, loader) {
  const prior = memory.get(key);
  if (prior && Date.now() - prior.saved < prior.ttl) return prior.value;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    const cache = globalThis.caches?.default;
    if (cache) {
      try {
        const hit = await cache.match(cacheKey(key));
        if (hit) {
          const item = await hit.json();
          if (Date.now() - item.saved < item.ttl) {
            memory.set(key, item);
            return item.value;
          }
        }
      } catch { /* Cache loss does not become a clean check. */ }
    }
    const value = await loader();
    const lifetime = value.status === 'unavailable' || value.status === 'bundled_snapshot' ? (value.failure_ttl_ms ?? FAILURE_TTL) : Math.min(ttl, value.cache_ttl_ms ?? ttl);
    const item = {value, saved: Date.now(), ttl: lifetime};
    if (memory.size >= 128) memory.clear();
    memory.set(key, item);
    if (cache) {
      try {
        // This is Cloudflare Cache API, never Workers KV.
        await cache.put(cacheKey(key), new Response(JSON.stringify(item), {
          headers: {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.floor(lifetime / 1000)}`}
        }));
      } catch { /* Isolate memory still bounds requests. */ }
    }
    return value;
  })();
  pending.set(key, task);
  try { return await task; } finally { pending.delete(key); }
}

function csvRow(line) {
  const fields = [];
  let value = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) { fields.push(value); value = ''; }
    else value += c;
  }
  if (quoted) throw new Error('Invalid quoted CSV row');
  fields.push(value.replace(/\r$/, ''));
  return fields;
}

export function parseSDN(text) {
  const entries = [];
  const lines = text.match(/^.*Digital Currency Address - .*$/gm) || [];
  for (const line of lines) {
    const fields = csvRow(line);
    if (fields.length !== 12 || !/^\d+$/.test(fields[0])) throw new Error('Invalid OFAC CSV layout');
    const addresses = [...fields[11].matchAll(/Digital Currency Address - ([A-Z0-9]+) ([a-zA-Z0-9]+)/g)]
      .map(m => ({symbol: m[1], address: m[2]}));
    if (addresses.length) entries.push({uid: fields[0], entity: fields[1], program: fields[3], addresses});
  }
  if (!entries.length || text.length < 100000) throw new Error('Incomplete OFAC response');
  return entries;
}

async function sdn() {
  return cached('ofac-sdn', SDN_TTL, async () => {
    try {
      const response = await fetch(SDN_URL, {headers: {'User-Agent': 'zkasuran-fraud-evidence/1.0 (bounded OFAC screening)'}, signal: AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (Number(response.headers.get('content-length')) > 12000000) throw new Error('OFAC response too large');
      const text = await response.text();
      if (text.length > 12000000) throw new Error('OFAC response too large');
      const entries = parseSDN(text);
      return {entries, source_url: SDN_URL, fetched_at: new Date().toISOString(),
        body_sha256: await sha256(text), format: 'OFAC SDN CSV', status: 'completed', live: true};
    } catch (error) {
      return {...snapshot, status: 'bundled_snapshot', live: false,
        refresh_error: String(error).slice(0, 160), failure_ttl_ms: SDN_TTL};
    }
  });
}

function base(subject) {
  return {intent: 'FRAUD_DETECTION_GENERAL', subject, confidence: null,
    as_of: new Date().toISOString(), method: 'exact_public_list_and_dns_checks',
    not_checked: ['Private evidence or the sender’s identity', 'Transaction behaviour, criminal liability or calibrated fraud probability'],
    sources: [], signals: [], risk_score: null};
}

function finish(body, summary) {
  return {...body, summary, answer: summary, reason: summary};
}

async function screenAddress(subject, address, symbol = 'ETH') {
  const data = await sdn();
  const equal = item => symbol === 'ETH' || (symbol === 'XBT' && /^bc1/i.test(address))
    ? item.address.toLowerCase() === address.toLowerCase() : item.address === address;
  const matches = data.entries.flatMap(entry => entry.addresses
    .filter(item => item.symbol === symbol && equal(item))
    .map(item => ({uid: entry.uid, entity: entry.entity, program: entry.program, ...item})));
  const result = base(subject);
  result.assessment_scope = `Exact ${symbol} digital-currency address listing only; no fraud verdict transferred to a person or transaction`;
  result.sources = [{name: 'US Treasury OFAC SDN list', url: SDN_URL,
    fetched_at: data.fetched_at, body_sha256: data.body_sha256,
    license: 'US public domain; 17 USC 105(a)', license_url: 'https://www.law.cornell.edu/uscode/text/17/105',
    excerpts: matches.map(m => `Digital Currency Address - ${m.symbol} ${m.address}`)}];
  result.checks = [{check: `OFAC SDN ${symbol} digital-currency address exact match`, status: data.status,
    fetched_at: data.fetched_at, matches, refresh_error: data.refresh_error || null}];
  result.sanctioned = data.live ? matches.length > 0 : null;
  result.observed_in_snapshot = matches.length > 0;
  result.source_as_of = data.fetched_at;
  result.data_freshness = data.live ? 'Fetched within 30 minutes; public-list changes may occur after this observation.'
    : 'Historical bundled snapshot; live refresh failed and current designation is unverified.';
  result.risk_score_method = matches.length
    ? `Binary OFAC exact-match indicator: 1 means the cited snapshot contains this ${symbol} address, not a calibrated fraud probability.`
    : 'No overall fraud probability inferred from absence in one public sanctions list; null is not zero risk.';
  if (matches.length) {
    result.verdict = data.live ? 'HIGH' : 'SUSPICIOUS';
    result.risk_score = 1;
    result.signals = matches.map(m => `OFAC exact ${symbol} address match; UID ${m.uid}; ${m.entity}`);
    const labels = [...new Set(matches.map(m => `${m.entity} (UID ${m.uid})`))].join('; ');
    return finish(result, `${result.verdict} (sanctions-associated indicator): ${address} is an exact ${symbol} address match for ${labels} in the OFAC SDN list fetched ${data.fetched_at} [${SDN_URL}]. `
      + (data.live ? 'A sanctions listing is a concrete risk indicator, not proof that a particular transaction or person committed fraud.'
        : 'This is a historical snapshot, the live refresh failed, and current sanctions status and fraud are unverified.'));
  }
  result.verdict = 'INCONCLUSIVE';
  return finish(result, `INCONCLUSIVE: ${address} ${data.live ? `was not found as an ${symbol} digital-currency address in` : 'has no match in the historical snapshot of'} the OFAC SDN list fetched ${data.fetched_at} [${SDN_URL}]. `
    + (data.live ? 'This single-list absence does not establish that it is legitimate or safe; transaction behaviour and other currency networks were not checked.'
      : 'Live refresh failed, so neither a current clean result nor a fraud probability is available.'));
}

async function dnsCheck(provider, endpoint, host) {
  return cached(`dns:${provider}:${host}`, DNS_TTL, async () => {
    const url = endpoint + '?name=' + encodeURIComponent(host) + '&type=A';
    try {
      const response = await fetch(url, {headers: {Accept: 'application/dns-json'}, signal: AbortSignal.timeout(4000)});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Number.isInteger(data.Status) || !Array.isArray(data.Question) ||
          data.Question.length !== 1 || data.Question[0].type !== 1 ||
          data.Question[0].name.toLowerCase().replace(/\.$/, '') !== host) throw new Error('Mismatched DNS question');
      const addresses = (data.Answer || []).filter(a => a.type === 1 && /^(?:\d{1,3}\.){3}\d{1,3}$/.test(a.data)).map(a => a.data);
      const ttls = (data.Answer || []).map(a => a.TTL).filter(t => Number.isFinite(t) && t >= 0);
      const cache_ttl_ms = ttls.length ? Math.min(...ttls) * 1000 : FAILURE_TTL;
      return {provider, url, host, status: 'completed', dns_status: data.Status, cache_ttl_ms,
        addresses, answers: data.Answer || [], fetched_at: new Date().toISOString()};
    } catch (error) {
      return {provider, url, host, status: 'unavailable', addresses: [],
        error: String(error).slice(0, 160), fetched_at: new Date().toISOString()};
    }
  });
}

async function screenHost(subject, host) {
  const normal = await dnsCheck('Cloudflare unfiltered', 'https://cloudflare-dns.com/dns-query', host);
  const filtered = await dnsCheck('Cloudflare malware filter', 'https://security.cloudflare-dns.com/dns-query', host);
  const independent = await dnsCheck('Google Public DNS', 'https://dns.google/resolve', host);
  const publicA = check => check.status === 'completed' && check.dns_status === 0 && check.addresses.some(a => a !== '0.0.0.0');
  const blocked = filtered.status === 'completed' && filtered.dns_status === 0 &&
    filtered.addresses.includes('0.0.0.0') && publicA(normal) && publicA(independent);
  const result = base(subject);
  result.host = host;
  result.assessment_scope = 'One hostname, A records only; Cloudflare malware filtering corroborated against unfiltered Cloudflare and independent Google DNS';
  result.checks = [normal, filtered, independent];
  result.sources = result.checks.map(c => ({name: c.provider, url: c.url, fetched_at: c.fetched_at,
    license: 'DNS factual observations; no third-party prose copied', excerpts: []}));
  result.not_checked.push('IPv6 records, page content, redirected URLs, message meaning or private identity');
  result.verdict = blocked ? 'SUSPICIOUS' : 'INCONCLUSIVE';
  result.risk_score = blocked ? 1 : null;
  result.risk_score_method = blocked
    ? 'Binary corroborated DNS-filter-block indicator, not a calibrated fraud probability.'
    : 'No fraud probability or safety verdict inferred from DNS observations; null is not zero risk.';
  result.flagged_hosts = blocked ? [host] : [];
  if (blocked) {
    result.signals = ['Cloudflare malware-filter sinkhole 0.0.0.0', 'Unfiltered Cloudflare and independent Google DNS both resolve the same hostname'];
    return finish(result, `SUSPICIOUS: Cloudflare’s malware-filtering DNS returned 0.0.0.0 for ${host}, while unfiltered Cloudflare and independent Google DNS resolved it [${filtered.url}; ${independent.url}]. This is a corroborated filter-block indicator, not proof of fraud or an assessment of a particular message.`);
  }
  const failed = result.checks.filter(c => c.status !== 'completed').map(c => c.provider);
  const summary = failed.length ? `DNS checks were unavailable from ${failed.join(', ')}`
    : publicA(normal) && publicA(independent) && publicA(filtered)
      ? 'no Cloudflare malware-filter block was observed, and the hostname resolved through Cloudflare and independent Google DNS'
      : 'the DNS responses did not establish a corroborated malware-filter block';
  return finish(result, `INCONCLUSIVE: for ${host}, ${summary} [${filtered.url}; ${independent.url}]. These A-record checks do not establish safety, fraud or the legitimacy of any message, and unavailable or non-resolving responses are not counted as clean.`);
}

// Base58Check keeps truncated remarks fields and case-altered identifiers from
// becoming matches. Bitcoin addresses require an explicit Bitcoin currency;
// their encoding alone cannot distinguish Bitcoin from Bitcoin Cash.
async function validBase58(address, symbol) {
  const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let number = 0n;
  for (const c of address) {
    const digit = alphabet.indexOf(c);
    if (digit < 0) return false;
    number = number * 58n + BigInt(digit);
  }
  const bytes = [];
  while (number) { bytes.unshift(Number(number & 255n)); number >>= 8n; }
  for (const c of address) { if (c !== '1') break; bytes.unshift(0); }
  if (bytes.length !== 25 || !(symbol === 'XBT' ? [0, 5].includes(bytes[0]) : bytes[0] === 65)) return false;
  const first = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes.slice(0, 21)));
  const second = new Uint8Array(await crypto.subtle.digest('SHA-256', first));
  return bytes.slice(21).every((b, i) => b === second[i]);
}

function validBitcoinWitness(address) {
  if (address !== address.toLowerCase() && address !== address.toUpperCase()) return false;
  const text = address.toLowerCase();
  if (!text.startsWith('bc1') || text.length > 90) return false;
  const alphabet = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const data = [...text.slice(3)].map(c => alphabet.indexOf(c));
  if (data.length < 7 || data.some(v => v < 0)) return false;
  const generators = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let check = 1;
  // HRP expansion of "bc", then its separator, then all encoded data.
  for (const value of [3, 3, 0, 2, 3, ...data]) {
    const top = check >>> 25;
    check = ((check & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) check ^= generators[i];
  }
  const version = data[0];
  if (version > 16 || (check >>> 0) !== (version === 0 ? 1 : 0x2bc830a3)) return false;
  let bits = 0, accumulator = 0;
  const program = [];
  for (const value of data.slice(1, -6)) {
    accumulator = ((accumulator << 5) | value) & 0xfff;
    bits += 5;
    while (bits >= 8) { bits -= 8; program.push((accumulator >>> bits) & 255); }
  }
  if (bits >= 5 || ((accumulator << (8 - bits)) & 255)) return false;
  return program.length >= 2 && program.length <= 40 && (version !== 0 || [20, 32].includes(program.length));
}

export async function assessLiveEvidence(subject) {
  if (!subject || subject.length > 8000) return null;
  const addresses = [...new Set(subject.match(/\b0x[0-9a-fA-F]{40}\b/g) || [])];
  const urls = subject.match(/https?:\/\/[^\s<>"']+/gi) || [];
  const extra = [...subject.matchAll(/\b(BTC|XBT|Bitcoin|TRX|Tron)\s+(?:wallet\s+)?(?:address|wallet)\s*[:=]?\s*["']?([a-zA-Z0-9]{26,90})(?![a-zA-Z0-9])/gi)]
    .map(m => ({symbol: /^(?:BTC|XBT|Bitcoin)$/i.test(m[1]) ? 'XBT' : 'TRX', address: m[2]}));
  const unique = [...new Map(extra.map(a => [a.symbol + ':' + a.address, a])).values()];
  // No first-target selection for mixed requests or competing currency claims.
  if (unique.length) {
    if (unique.length !== 1 || addresses.length || urls.length || /\b(?:BCH|Bitcoin\s+Cash|Litecoin|LTC|USDT|Ethereum|ETH)\b/i.test(subject)) return null;
    const item = unique[0];
    const otherTokens = subject.match(/\b[a-zA-Z0-9]{26,90}\b/g) || [];
    const valid = item.symbol === 'XBT' && /^bc1/i.test(item.address)
      ? validBitcoinWitness(item.address) : await validBase58(item.address, item.symbol);
    if (otherTokens.some(t => t !== item.address) || !valid) return null;
    return screenAddress(subject, item.address, item.symbol);
  }
  if (addresses.length > 1 || (addresses.length && urls.length)) return null;
  if (addresses.length === 1) return screenAddress(subject, addresses[0]);
  let hosts = [];
  if (urls.length) {
    try { hosts = [...new Set(urls.map(s => new URL(s.replace(/[.,;!?)}\]]+$/, '')).hostname.toLowerCase()))]; }
    catch { return null; }
  } else if (/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(subject.trim())) {
    hosts = [subject.trim().toLowerCase()];
  }
  if (hosts.length !== 1 || hosts[0].length > 253 || !hosts[0].includes('.') ||
      hosts[0].includes(':') || /^[\d.]+$/.test(hosts[0]) || /\.(?:local|localhost|internal|test|invalid)$/.test(hosts[0])) return null;
  return screenHost(subject, hosts[0]);
}
