import countryBytes, { source as countrySource } from './dbip-country-data.mjs';
import asnBytes, { source as asnSource } from './dbip-asn-data.mjs';
import specialRecords from './iana-special-data.mjs';
import { fromGzipBase64 } from './mmdb.mjs';
// Geolocation's binary city modules are loaded only for geolocation requests.
const cityLookup = async address => (await import('./city-lookup.mjs')).cityLookup(address);

const UA = 'zkasuran-Telegraph-S2-NetWire/4.0 (IP geolocation; public-source attribution)';
const IANA_URL = 'https://www.iana.org/assignments/iana-ipv4-special-registry/';
const GEOJS_TERMS = 'https://www.geojs.io/tos/';
const CITY_URL = 'https://download.db-ip.com/free/dbip-city-lite-2026-11.mmdb.gz';
const CITY_SHA256 = '5f64491f77c2c78b56cd83a88db4ea6c4666874322da38805498bbb754ccc735';
// Exact service addresses from Google's public setup guide, with anycast
// semantics from its FAQ. This is service metadata, never a city override.
const GOOGLE_DNS = new Set(['8.8.8.8', '8.8.4.4', '2001:4860:4860::8888', '2001:4860:4860::8844']);
const GOOGLE_ANYCAST_URL = 'https://developers.google.com/speed/public-dns/faq';
let databases;
const load = () => databases ||= (async () => [await fromGzipBase64(countryBytes), await fromGzipBase64(asnBytes)])();

export function parseAddress(raw) {
  let ip = String(raw ?? '').trim().replace(/^\[([^\]]+)\]$/, '$1');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
    const parts = ip.split('.');
    if (parts.some(x => Number(x) > 255 || (x.length > 1 && x[0] === '0'))) return null;
    return { ip, version: 4, value: parts.reduce((n, x) => (n << 8n) | BigInt(x), 0n) };
  }
  if (!ip.includes(':') || !/^[\da-f:.]+$/i.test(ip)) return null;
  try { ip = new URL(`http://[${ip}]/`).hostname.slice(1, -1); } catch { return null; }
  const [a, b] = ip.split('::');
  const left = a ? a.split(':') : [], right = b ? b.split(':') : [];
  const groups = ip.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  if (groups.length !== 8) return null;
  const value = groups.reduce((n, x) => (n << 16n) | BigInt('0x' + x), 0n);
  // IPv4-mapped addresses describe an IPv4 endpoint; classify its IPv4 special-use range.
  if ((value >> 32n) === 0xffffn) {
    const v4 = value & 0xffffffffn;
    const mapped = [24n, 16n, 8n, 0n].map(shift => Number((v4 >> shift) & 255n)).join('.');
    return { ip, version: 4, value: v4, mapped_ipv4: mapped };
  }
  return { ip, version: 6, value };
}

export function extractAddress(raw) {
  const text = String(raw ?? '').trim();
  const direct = parseAddress(text);
  if (direct) return { address: direct };
  const candidates = new Map();
  // Parse complete lexical tokens: extracting a valid suffix from gg::1 would
  // silently change the caller's malformed address into the loopback address.
  const tokens = text.match(/\[[^\]\s]+\]|[A-Za-z0-9_:.%]+/g) || [];
  for (let token of tokens) {
    token = token.replace(/[.,;]+$/, '');
    const parsed = parseAddress(token);
    if (parsed) candidates.set(parsed.ip, parsed);
  }
  if (candidates.size === 1) return { address: [...candidates.values()][0] };
  return { error: candidates.size > 1 ? 'ambiguous_ip' : text ? 'invalid_ip' : 'missing_ip', supplied: text };
}

const ranges = specialRecords.filter(r => !r.terminated).map(r => {
  const [ip, prefix] = r.cidr.split('/');
  return { ...r, address: parseAddress(ip), prefix: Number(prefix) };
}).filter(r => r.address).sort((a, b) => b.prefix - a.prefix);
export function classify(address) {
  for (const r of ranges) {
    if (r.version !== address.version) continue;
    const shift = BigInt((address.version === 4 ? 32 : 128) - r.prefix);
    if ((address.value >> shift) === (r.address.value >> shift)) {
      // Longest-prefix exceptions explicitly marked globally reachable remain queryable.
      return /^False/.test(r.global) ? r : null;
    }
  }
  if (address.version === 4 && (address.value >> 28n) === 14n) {
    return { cidr: '224.0.0.0/4', name: 'IPv4 multicast', version: 4,
      source_url: 'https://www.iana.org/assignments/multicast-addresses/' };
  }
  if (address.version === 6 && (address.value >> 120n) === 255n) {
    return { cidr: 'ff00::/8', name: 'IPv6 multicast', version: 6,
      source_url: 'https://www.iana.org/assignments/ipv6-address-space/' };
  }
  return null;
}
const blank = ip => ({ intent: 'IP_GEOLOCATION_GENERAL', ip, city: null, region: null, country: null,
  country_code: null, latitude: null, longitude: null, timezone: null, isp: null, org: null,
  operator: null, organisation: null, asn: null, confidence: 0,
  confidence_kind: 'No calibrated probability; inspect the attributed source records' });
const finish = (body, summary) => ({ ...body, summary, answer: summary, reason: summary,
  checked_at: new Date().toISOString(), as_of: new Date().toISOString(), miner_version: 'ipgeo-4.0' });

export async function geolocate(raw) {
  const parsed = extractAddress(raw);
  if (parsed.error) {
    const summary = parsed.error === 'ambiguous_ip' ? 'More than one IP address was supplied; specify one address to geolocate.' :
      parsed.error === 'missing_ip' ? 'Supply an IPv4 or IPv6 address to geolocate.' :
      'The supplied input does not contain a valid IPv4 or IPv6 address; no location was looked up.';
    return finish({ ...blank(null), status: parsed.error, verdict: 'unknown', error: parsed.error,
      source: 'IP address syntax validation', sources: [] }, summary);
  }
  const address = parsed.address, special = classify(address);
  if (special) {
    return finish({ ...blank(address.ip), status: 'special_use', verdict: 'not_public',
      special_use: special.name, special_use_prefix: special.cidr, mapped_ipv4: address.mapped_ipv4 || null,
      source: 'IANA address registries', source_url: special.source_url || IANA_URL.replace('ipv4', `ipv${special.version}`),
      attribution: 'IANA protocol registries, CC0 1.0; https://www.iana.org/help/licensing-terms',
      sources: [{ name: 'IANA', source_url: special.source_url || IANA_URL.replace('ipv4', `ipv${special.version}`),
        record: { cidr: special.cidr, name: special.name }, license: 'CC0-1.0' }] },
      `${address.ip} is ${special.name} (${special.cidr}); it has no public unicast geographic location.`);
  }
  const geoUrl = `https://get.geojs.io/v1/ip/geo/${encodeURIComponent(address.mapped_ipv4 || address.ip)}.json`;
  // Start the one public cross-check while local databases initialize, rather
  // than making cold initialization and network waiting additive.
  const geoPromise = (async () => {
    try {
      const response = await fetch(geoUrl, { headers: { 'user-agent': UA, accept: 'application/json' },
        signal: AbortSignal.timeout(1500) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const geo = await response.json();
      const sourceAddress = parseAddress(geo.ip);
      if (!sourceAddress || sourceAddress.version !== address.version || sourceAddress.value !== address.value)
        throw new Error('Source returned a different IP');
      return { geo, error: null };
    } catch (error) { return { geo: null, error: String(error).slice(0, 160) }; }
  })();
  const [countryDB, asnDB] = await load();
  const documentedAnycast = GOOGLE_DNS.has(address.mapped_ipv4 || address.ip);
  const countryMatch = countryDB.lookup(address), asnMatch = asnDB.lookup(address);
  const c = countryMatch?.record || {}, network = asnMatch?.record || {};
  const cityEstimate = await cityLookup(address);
  const country = cityEstimate?.country || c.country?.names?.en || null;
  const country_code = cityEstimate?.country_code || c.country?.iso_code || null;
  const asn = network.autonomous_system_number || null, org = network.autonomous_system_organization || null;
  const { geo, error: geoError } = await geoPromise;
  const disagreements = [];
  if (c.country?.iso_code && country_code && c.country.iso_code !== country_code)
    disagreements.push({ field: 'country_code', country_lite: c.country.iso_code, city_lite: country_code });
  if (geo?.country_code && country_code && geo.country_code !== country_code)
    disagreements.push({ field: 'country_code', dbip: country_code, geojs: geo.country_code });
  if (geo?.asn && asn && Number(geo.asn) !== asn)
    disagreements.push({ field: 'asn', dbip: asn, geojs: Number(geo.asn) });
  const compatible = geo && !disagreements.some(d => d.field === 'country_code');
  const numeric = value => value !== undefined && value !== null && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
  const validCoordinates = record => numeric(record?.latitude) !== null && numeric(record?.longitude) !== null &&
    Math.abs(numeric(record.latitude)) <= 90 && Math.abs(numeric(record.longitude)) <= 180;
  // A location tuple comes from one provider. Never attach a country centroid
  // or its timezone to a different provider's city label.
  const location = cityEstimate?.city ? cityEstimate : compatible ? geo : cityEstimate;
  const detailProvider = location === cityEstimate && location ? 'DB-IP City Lite' : location ? 'GeoJS' : null;
  const latitude = validCoordinates(location) ? numeric(location.latitude) : null;
  const longitude = validCoordinates(location) ? numeric(location.longitude) : null;
  const city = location?.city || null, region = location?.region || null;
  const sameGeoCity = compatible && city && geo.city && city.trim().toLowerCase() === geo.city.trim().toLowerCase() &&
    (!region || !geo.region || region.trim().toLowerCase() === geo.region.trim().toLowerCase());
  const timezone = location === geo || sameGeoCity ? geo?.timezone || null : null;
  if (cityEstimate?.city && geo?.city && cityEstimate.city.trim().toLowerCase() !== geo.city.trim().toLowerCase())
    disagreements.push({ field: 'city', dbip: cityEstimate.city, geojs: geo.city });
  const radius = location === geo ? numeric(geo?.accuracy) : null;
  const cross_check = { country: geo?.country_code && country_code ? geo.country_code === country_code ? 'agree' : 'disagree' : 'unavailable',
    asn: geo?.asn && asn ? Number(geo.asn) === asn ? 'agree' : 'disagree' : 'unavailable' };
  const sources = [
    { name: 'DB-IP Country Lite', source_url: countrySource.url, data_as_of: countrySource.release,
      license: 'CC-BY-4.0', attribution_url: 'https://db-ip.com/', sha256: countrySource.sha256_mmdb,
      record: c, prefix_length: countryMatch?.prefix_length ?? null },
    { name: 'DB-IP ASN Lite', source_url: asnSource.url, data_as_of: asnSource.release,
      license: 'CC-BY-4.0', attribution_url: 'https://db-ip.com/', sha256: asnSource.sha256_mmdb,
      record: network, prefix_length: asnMatch?.prefix_length ?? null },
    { name: 'DB-IP City Lite', source_url: CITY_URL, data_as_of: '2026-11',
      license: 'CC-BY-4.0', attribution_url: 'https://db-ip.com/', sha256: CITY_SHA256,
      record: cityEstimate, transformation: 'Exact selected fields; full database coverage and source alias lookup; no derived coordinates' },
    { name: 'GeoJS', source_url: geoUrl, terms_url: GEOJS_TERMS, status: geo ? 'ok' : 'unavailable',
      fetched_at: new Date().toISOString(), record: geo, error: geoError }
  ];
  if (documentedAnycast) sources.push({ name: 'Google Public DNS documentation', source_url: GOOGLE_ANYCAST_URL,
    address_source_url: 'https://developers.google.com/speed/public-dns/docs/using', license: 'CC-BY-4.0',
    record: { service: 'Google Public DNS', anycast: true, responding_site: 'depends on routing; not identified by this lookup' } });
  let summary = `${address.ip}: ${city ? city + ', ' : ''}${region ? region + ', ' : ''}${country || 'country unavailable'}` +
    `${org ? '; network ' + org : ''}${asn ? ' (AS' + asn + ')' : ''}.`;
  if (latitude !== null && longitude !== null) summary += ` Approximate ${detailProvider} coordinates: ${latitude}, ${longitude} degrees` +
    `${radius !== null ? '; reported accuracy radius ' + radius + ' km' : ''}.`;
  if (city) summary += ` City is a ${detailProvider} database estimate, not a precise physical endpoint location.`;
  else summary += ' No city-level location is established.';
  if (documentedAnycast) summary += ' Anycast DNS service: this database estimate does not identify the responding server location.';
  if (disagreements.length) summary += ' Sources disagree: ' + disagreements.map(d =>
    d.country_lite ? `${d.field} Country Lite=${d.country_lite}, City Lite=${d.city_lite}` :
      `${d.field} DB-IP=${d.dbip}, GeoJS=${d.geojs}`).join('; ') + '; the primary fields retain the named DB-IP estimate.';
  summary += ' Country/network: DB-IP Lite (November 2026), https://db-ip.com/ (CC BY 4.0); location detail: ' + (detailProvider || 'unavailable') + '; cross-check: GeoJS.';
  // The registered miner maps its label and reason to summary. Include the
  // actual readings there as well as JSON so units and timezone survive that
  // existing answer transform.
  summary += ' Readings: ' + Object.entries({ country_code, city, region,
    latitude_degrees: latitude, longitude_degrees: longitude, timezone, network_organization: org, asn,
    location_accuracy_radius_km: radius })
    .map(([key, value]) => `${key}=${value ?? 'unavailable'}`).join('; ') + '.';
  return finish({ ...blank(address.ip), status: country || asn ? 'ok' : 'unknown',
    verdict: disagreements.length ? 'source_disagreement' : country || asn ? 'located' : 'unknown',
    country, country_code, city, region, latitude, longitude, timezone, org, isp: org, operator: org,
    confidence: Object.values(cross_check).filter(value => value === 'agree').length / 2,
    confidence_kind: 'Fraction of the two country/ASN source comparisons with agreement; not a probability of geographic accuracy',
    organisation: org, asn, mapped_ipv4: address.mapped_ipv4 || null,
    location_accuracy_radius_km: radius,
    field_sources: { country: cityEstimate?.country ? 'DB-IP City Lite' : 'DB-IP Country Lite',
      country_code: cityEstimate?.country_code ? 'DB-IP City Lite' : 'DB-IP Country Lite', city: city ? detailProvider : null,
      region: region ? detailProvider : null, latitude: latitude !== null ? detailProvider : null,
      longitude: longitude !== null ? detailProvider : null, timezone: timezone ? 'GeoJS' : null,
      asn: asn ? 'DB-IP ASN Lite' : null, org: org ? 'DB-IP ASN Lite' : null },
    timezone_scope: timezone && location !== geo ? 'GeoJS estimate for the same named city/region; DB-IP City Lite has no timezone field' : timezone ? 'GeoJS location estimate' : 'unavailable; not inferred from another provider location',
    anycast: documentedAnycast ? true : null,
    anycast_source_url: documentedAnycast ? GOOGLE_ANYCAST_URL : null,
    geolocation_kind: 'database estimate, not a precise physical endpoint location',
    data_as_of: '2026-11', sources, disagreements,
    cross_check,
    source: 'DB-IP Country, City and ASN Lite; GeoJS cross-check', source_url: 'https://db-ip.com/db/lite.php',
    attribution: 'IP Geolocation by DB-IP https://db-ip.com/ (CC BY 4.0); live detail by GeoJS https://www.geojs.io/.' }, summary);
}

// Keep geolocation's relatively large source records out of the shared
// worker's unbounded legacy memo map; coalesce identical in-flight lookups.
const cache = new Map();
export async function cachedGeolocate(raw) {
  const parsed = extractAddress(raw);
  if (!parsed.address) return geolocate(raw);
  const now = Date.now(), key = parsed.address.ip;
  for (const [ip, entry] of cache) if (now - entry.at >= 10000) cache.delete(ip);
  if (cache.has(key)) return cache.get(key).promise;
  if (cache.size >= 128) cache.delete(cache.keys().next().value);
  const entry = { at: now, promise: geolocate(raw) };
  cache.set(key, entry);
  try { return await entry.promise; }
  catch (error) { if (cache.get(key) === entry) cache.delete(key); throw error; }
}
