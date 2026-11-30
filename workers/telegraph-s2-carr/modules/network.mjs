// Policy quotations below are copied verbatim from the captured public sources.
// A postcode record alone is never used as proof of an arbitrary carrier's service.
const TTL = 1800;
const memory = new Map();
const inflight = new Map();
const POLICIES = {
  usps: {
    carrier: 'USPS', country: 'United States', services: ['Postal services'],
    url: 'https://www.govinfo.gov/content/pkg/USCODE-2024-title39/html/USCODE-2024-title39-partI-chap1-sec101.htm',
    second_url: 'https://www.govinfo.gov/content/pkg/USCODE-2024-title39/html/USCODE-2024-title39-partI-chap4-sec403.htm',
    quote: 'It shall provide prompt, reliable, and efficient services to patrons in all areas and shall render postal services to all communities.',
    second_quote: 'to maintain an efficient system of collection, sorting, and delivery of the mail nationwide;',
    license: 'US government statutory text; public domain (17 USC 105)',
    license_url: 'https://www.govinfo.gov/about/policies#copyright',
    attribution: 'United States Code, 2024 edition, title 39, sections 101(a) and 403(b)(1); US Government Publishing Office.',
  },
  royalmail: {
    carrier: 'Royal Mail', country: 'United Kingdom', services: ['First Class letters', 'Second Class letters'],
    url: 'https://www.gov.uk/hmrc-internal-manuals/vat-postal-services/vpost4250',
    second_url: 'https://www.ofcom.org.uk/post/royal-mail',
    quote: 'This includes services for letters posted individually (such as first and second class mail) and including a registered and insured service and incoming and outgoing services for letters posted from and to addresses outside the UK.',
    second_quote: 'As the designated provider of the universal service, Royal Mail must follow our rules and meet certain targets.',
    license: 'Open Government Licence v3.0 (HMRC); Ofcom accurate-reproduction permission',
    license_url: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
    attribution: 'Contains public sector information licensed under the Open Government Licence v3.0. HMRC, VPOST4250 (updated 14 March 2022); Ofcom copyright, Royal Mail (publication retrieved 15 November 2026).',
  },
};

export function networkCarrier(value) {
  const name = value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  if (['usps', 'unitedstatespostalservice', 'u.s.postalservice'].includes(name)) return 'usps';
  if (name === 'royalmail') return 'royalmail';
  return null;
}

export function parseNetworkArea(kind, area) {
  const text = area.normalize('NFKC').trim();
  if (kind === 'usps') {
    // US ZIPs only; do not silently strip addresses, products or shipment context.
    return /^\d{5}$/.test(text) ? {code: text} : null;
  }
  const code = text.toUpperCase().replace(/\s+/g, '');
  // Exclude Northern Ireland (licence) and overseas/military postal systems (scope).
  if (/^(BT|JE|GY|IM|BF)/.test(code)) return {unsupported: true};
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(code)) return null;
  return {code: code.slice(0, -3) + ' ' + code.slice(-3)};
}

function policy(kind) {
  return {...POLICIES[kind], retrieved_date: '2026-11-15',
    as_of_semantics: 'Published policy, not a live disruption, acceptance or address-delivery check.'};
}

function postcodeURL(kind, code) {
  return kind === 'usps' ? 'https://api.zippopotam.us/us/' + code : 'https://api.postcodes.io/postcodes/' + encodeURIComponent(code);
}

export function validatePostcode(kind, code, data) {
  if (kind === 'usps') {
    if (data?.country !== 'United States' || data?.['country abbreviation'] !== 'US' || data?.['post code'] !== code || !Array.isArray(data.places) || !data.places.length || data.places.length > 100) throw new Error('US postcode schema changed');
    const states = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
    if (data.places.some(p => typeof p['place name'] !== 'string' || !p['place name'] || !states.has(p['state abbreviation']))) throw new Error('Postcode is outside verified US states/DC scope');
    return {postcode: code, places: data.places.map(p => ({name: p['place name'], state: p['state abbreviation']})), country: data.country};
  }
  const result = data?.result;
  if (data?.status !== 200 || typeof result?.postcode !== 'string' || result.postcode.replace(/\s+/g, '').toUpperCase() !== code.replace(/\s+/g, '') || !['England', 'Scotland', 'Wales'].includes(result.country)) throw new Error('GB postcode schema or licensed scope changed');
  return {postcode: result.postcode, country: result.country, district: result.admin_district, region: result.region};
}

async function loadPostcode(kind, code, origin, ctx) {
  const id = kind + ':' + code, now = Date.now();
  const existing = memory.get(id);
  if (existing && now >= existing.fetched_ms && now - existing.fetched_ms < TTL * 1000) return existing;
  if (inflight.has(id)) return inflight.get(id);
  const promise = (async () => {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const key = new Request(origin + '/_source-cache/postal-network-v1/' + kind + '/' + encodeURIComponent(code));
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit) {
          const item = await hit.json(), age = Date.now() - item.fetched_ms;
          if (Number.isFinite(age) && age >= 0 && age < TTL * 1000) {
            item.record = validatePostcode(kind, code, item.raw);
            if (memory.size >= 256) memory.delete(memory.keys().next().value);
            memory.set(id, item);
            return item;
          }
        }
      } catch { /* Refetch corrupt or stale cache entries. */ }
    }
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(postcodeURL(kind, code), {signal: controller.signal, headers: {
        'User-Agent': 'zkasuran-carrier-miner/2.0 (Telegraph Season II; licensed postal network lookup)',
        'Accept': 'application/json',
      }});
      if (response.status === 404) return {not_found: true};
      if (!response.ok) throw new Error('Postcode upstream unavailable');
      const reader = response.body.getReader(), chunks = [];
      let length = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        length += value.length;
        if (length > 32768) {
          await reader.cancel();
          throw new Error('Postcode response too large');
        }
        chunks.push(value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const raw = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
      const record = validatePostcode(kind, code, raw);
      const fetched_ms = Date.now(), item = {raw, record, fetched_ms, fetched_at: new Date(fetched_ms).toISOString()};
      // Bound isolate memory independently of the number of distinct incoming postcodes.
      if (memory.size >= 256) memory.delete(memory.keys().next().value);
      memory.set(id, item);
      if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key, new Response(JSON.stringify(item), {headers: {
        'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}`,
      }})).catch(() => {}));
      return item;
    } finally { clearTimeout(timer); }
  })();
  inflight.set(id, promise);
  try { return await promise; } finally { inflight.delete(id); }
}

export async function answerNetwork(kind, carrier, area, origin, ctx) {
  const parsed = parseNetworkArea(kind, area), source = policy(kind);
  const refusal = (error, message, status = 422) => ({status, body: {carrier, area, error, message, source}});
  if (parsed?.unsupported) return refusal('UNSUPPORTED_POSTCODE_SCOPE', 'Northern Ireland postcode data needs a separate commercial licence; Crown-dependency and military postcodes require separate carrier evidence. No verdict is available.');
  if (!parsed) return refusal('UNRESOLVED_POSTCODE', 'Supply only a US five-digit ZIP for USPS or a complete Great Britain postcode for Royal Mail. Addresses, products, dates and shipment context cannot be discarded to make a coverage claim.');
  try {
    const item = await loadPostcode(kind, parsed.code, origin, ctx);
    if (item.not_found) return refusal('POSTCODE_NOT_FOUND', 'The public postcode source has no matching record. Missing data does not establish non-serviceability.');
    const record = item.record;
    const lookup = {
      url: postcodeURL(kind, parsed.code), retrieved_at: item.fetched_at,
      as_of_semantics: 'Postcode source retrieval time, not policy effective date or live shipment status.',
      license: kind === 'usps' ? 'GeoNames postal-code data, CC BY 3.0' : 'OS OpenData licence (Great Britain only)',
      attribution: kind === 'usps' ? 'Postal-code data: GeoNames (https://www.geonames.org), served by Zippopotam.us.' : 'Postcodes.io; Contains Ordnance Survey data © Crown copyright and database right 2025; Contains Royal Mail data © Royal Mail copyright and database right 2025; Contains National Statistics data © Crown copyright and database right 2025; Contains NRS data © Crown copyright and database right 2025.',
      record,
    };
    return {status: 200, body: {
      serviceable: true, carrier, area, services: [...source.services], country: source.country,
      basis: 'published_universal_postal_network_and_valid_postcode',
      summary: `${source.carrier} has a published universal postal network in ${source.country}; ${record.postcode} is listed in the public postcode source.`,
      coverage_semantics: 'Country-level postal network only. Does not verify delivery to an individual address, current disruptions, a specific parcel product, weight/dimensions, dangerous goods, origin lane, customs or shipment acceptance.',
      source, postcode_source: lookup, as_of: item.fetched_at,
      as_of_semantics: 'Postcode retrieval time; the policy publication date and source retrieval date are separately identified.',
    }};
  } catch {
    return refusal('POSTCODE_SOURCE_UNAVAILABLE', 'The public postcode source could not be fetched or validated; no supported Boolean is available.', 503);
  }
}
