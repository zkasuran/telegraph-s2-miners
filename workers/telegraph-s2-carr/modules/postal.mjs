import canadaData from './canada-data.mjs';
import japanData from './japan-data.mjs';

const TTL = 300;
const memory = new Map();
const inflight = new Map();
const decodedPrefixes = new Map();
const POLICY = {
  japan: {
    carrier: 'Japan Post', country: 'Japan', services: ['Postal services'],
    url: 'https://laws.e-gov.go.jp/api/1/lawdata/322AC0000000165',
    law: '郵便法', articles: [1, 2],
    quotes: [
      'この法律は、郵便の役務をなるべく安い料金で、あまねく、公平に提供することによつて、公共の福祉を増進することを目的とする。',
      '郵便の業務は、この法律の定めるところにより、日本郵便株式会社（以下「会社」という。）が行う。',
    ],
    second_url: 'https://laws.e-gov.go.jp/api/1/lawdata/417AC0000000100',
    second_law: '日本郵便株式会社法', second_article: 5,
    second_quote: '会社は、その業務の運営に当たっては、郵便の役務、簡易な貯蓄、送金及び債権債務の決済の役務並びに簡易に利用できる生命保険の役務を利用者本位の簡便な方法により郵便局で一体的にかつあまねく全国において公平に利用できるようにする責務を有する。',
    license: 'Japanese statutory text; excluded from copyright under Copyright Act article 13(1).',
    license_url: 'https://laws.e-gov.go.jp/api/1/lawdata/345AC0000000048',
    attribution: 'e-Gov Laws, Postal Act articles 1 and 2; Japan Post Co., Ltd. Act article 5. Original Japanese text, not an official translation.',
  },
  canada: {
    carrier: 'Canada Post', country: 'Canada', services: ['Postal services'],
    url: 'https://laws-lois.justice.gc.ca/eng/acts/C-10/FullText.html',
    law: 'Canada Post Corporation Act', article: '5(1)(a)',
    quote: 'to establish and operate a postal service for the collection, transmission and delivery of messages, information, funds and goods both within Canada and between Canada and places outside Canada;',
    license: 'Reproduction of Federal Law Order, SI/97-5; accurate reproduction without charge or permission, not represented as official.',
    license_url: 'https://laws-lois.justice.gc.ca/eng/regulations/SI-97-5/FullText.html',
    attribution: 'Justice Laws Website, Government of Canada. Reproduced statutory text, not an official version.',
  },
};

export function postalCarrier(value) {
  const name = value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  if (['japanpost', '日本郵便', '日本郵便株式会社'].includes(name)) return 'japan';
  if (['canadapost', 'canadapostcorporation', 'postescanada'].includes(name)) return 'canada';
  return null;
}

export function parsePostalArea(kind, area) {
  const text = area.normalize('NFKC').trim();
  if (kind === 'japan') {
    const match = /^(?:〒\s*)?(\d{3})-?(\d{4})$/.exec(text);
    return match ? match[1] + match[2] : null;
  }
  const match = /^([A-Z]\d[A-Z]) ?(\d[A-Z]\d)$/.exec(text.toUpperCase());
  return match ? match[1] + match[2] : null;
}

const JP_LOCALITY = /^(?:〒 *)?(\d{3})-?(\d{4})(?: +| *[,、] *)([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+)(?: *(?:[,、]| ) *([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+))?$/u;

function japanAreaWithLocality(area) {
  const text = area.normalize('NFKC').trim();
  const match = JP_LOCALITY.exec(text);
  if (!match) return null;
  return {code: match[1] + match[2], names: match[4] ? [match[3], match[4]] : [match[3]]};
}

function matchJapanLocality(requested, rows) {
  if (!requested) return null;
  for (const {prefecture, municipality} of rows) {
    if (typeof prefecture !== 'string' || typeof municipality !== 'string' || !prefecture || !municipality) continue;
    const p = prefecture.normalize('NFKC'), m = municipality.normalize('NFKC');
    if (requested.names.length === 2 ? requested.names[0] === p && requested.names[1] === m : requested.names[0] === p + m) {
      return {prefecture, municipality};
    }
  }
  return null;
}

export function canadaMembership(code) {
  const encoded = canadaData.index[code.slice(0, 3)];
  if (!encoded) return false;
  const last = code.slice(3);
  const bit = Number(last[0]) * 260 + (last.charCodeAt(1) - 65) * 10 + Number(last[2]);
  return Boolean(atob(encoded).charCodeAt(bit >> 3) & (1 << (bit & 7)));
}

export function japanMembership(code) {
  const encoded = japanData.index[code.slice(0, 3)];
  if (!encoded) return false;
  const bit = Number(code.slice(3));
  return Boolean(atob(encoded).charCodeAt(bit >> 3) & (1 << (bit & 7)));
}

async function japanSourceRows(code) {
  const prefix = code.slice(0, 3);
  if (!decodedPrefixes.has(prefix)) {
    const bytes = Uint8Array.from(atob(japanData.source_row_chunks[prefix]), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const decoded = await new Response(stream).json();
    if (decodedPrefixes.size >= 8) decodedPrefixes.delete(decodedPrefixes.keys().next().value);
    decodedPrefixes.set(prefix, decoded);
  }
  const rows = decodedPrefixes.get(prefix)[code];
  if (!Array.isArray(rows) || !rows.length || rows.some(r => r.postcode !== code)) throw new Error('Postcode source rows disagree');
  return rows;
}

export function validateJapan(code, data) {
  if (data?.status !== 200 || data.message !== null) throw new Error('Invalid postcode response');
  if (data.results === null) return null;
  if (!Array.isArray(data.results) || !data.results.length || data.results.length >= 100) throw new Error('Incomplete postcode response');
  for (const r of data.results) {
    if (r.zipcode !== code || !/^\d{1,2}$/.test(r.prefcode) || Number(r.prefcode) < 1 || Number(r.prefcode) > 47) throw new Error('Postcode mismatch');
    for (const key of ['address1', 'address2', 'address3']) {
      if (typeof r[key] !== 'string' || r[key].length > 256 || (key !== 'address3' && !r[key])) throw new Error('Invalid address record');
    }
  }
  return data.results.map(r => ({postcode: r.zipcode, prefecture: r.address1, municipality: r.address2, town: r.address3}));
}

function postcodeURL(code) {
  return 'https://zipcloud.ibsnet.co.jp/api/search?zipcode=' + code + '&limit=100';
}

function remember(code, item) {
  if (memory.size >= 128) memory.delete(memory.keys().next().value);
  memory.set(code, item);
}

async function japanPostcode(code, origin, ctx) {
  const fresh = item => Number.isFinite(item?.fetched_ms) && Date.now() >= item.fetched_ms && Date.now() - item.fetched_ms < TTL * 1000;
  const existing = memory.get(code);
  if (fresh(existing)) return existing;
  if (inflight.has(code)) return inflight.get(code);
  if (inflight.size >= 128) throw new Error('Postcode lookup busy');
  const promise = (async () => {
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const key = new Request(origin + '/_source-cache/japan-post-v1/' + code);
    if (cache) {
      try {
        const hit = await cache.match(key);
        if (hit) {
          const item = await hit.json();
          if (fresh(item)) {
            item.records = validateJapan(code, item.raw);
            remember(code, item);
            return item;
          }
        }
      } catch { /* Refetch invalid or stale cache entries. */ }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(postcodeURL(code), {signal: controller.signal, headers: {
        'User-Agent': 'zkasuran-carrier-miner/3.0 (Telegraph Season II; Japan Post postal-network verification)',
        'Accept': 'application/json',
      }});
      if (!response.ok) throw new Error('Postcode source unavailable');
      const reader = response.body.getReader(), chunks = [];
      let length = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        length += value.length;
        if (length > 65536) { await reader.cancel(); throw new Error('Postcode source too large'); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(length);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const raw = JSON.parse(new TextDecoder('utf8', {fatal: true}).decode(bytes));
      const records = validateJapan(code, raw);
      const fetched_ms = Date.now();
      const item = {raw, records, fetched_ms, fetched_at: new Date(fetched_ms).toISOString()};
      remember(code, item);
      if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key, new Response(JSON.stringify(item), {headers: {
        'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${TTL}`,
      }})).catch(() => {}));
      return item;
    } finally { clearTimeout(timer); }
  })();
  inflight.set(code, promise);
  try { return await promise; } finally { inflight.delete(code); }
}

export async function answerPostal(kind, carrier, area, origin, ctx) {
  const exactCode = parsePostalArea(kind, area);
  const requested = !exactCode && kind === 'japan' ? japanAreaWithLocality(area) : null;
  const code = exactCode ?? requested?.code;
  const source = {...POLICY[kind], retrieved_date: '2026-11-15', as_of_semantics: 'Published statutory postal-network policy, not current shipment or disruption status.'};
  const refusal = (error, message, status = 422) => ({status, body: {carrier, area, error, message, source}});
  if (!code) return refusal('UNRESOLVED_POSTCODE', kind === 'japan' ? 'Supply a complete seven-digit postcode, optionally followed by the exact Japanese prefecture and municipality only. Address, product, date and shipment context cannot be discarded.' : 'Supply only a complete Japanese seven-digit postcode or Canadian six-character postcode. Address, product, date and shipment context cannot be discarded.');
  try {
    let postcode_source, as_of;
    if (kind === 'japan') {
      const age = Date.now() - Date.parse(japanData.retrieved_at);
      if (Number.isFinite(age) && age >= 0 && age <= 30 * 86400000 && japanMembership(code)) {
        const rows = await japanSourceRows(code);
        const locality = matchJapanLocality(requested, rows);
        if (requested && !locality) return refusal('UNRESOLVED_LOCALITY', 'The postcode source does not match the supplied Japanese prefecture and municipality. No coverage verdict is available.');
        as_of = japanData.retrieved_at;
        postcode_source = {url: japanData.source_url, retrieved_at: as_of, publication_date: japanData.publication_date,
          record: {postcode: code.slice(0, 3) + '-' + code.slice(3), country: 'Japan'},
          ...(locality ? {locality_match: locality} : {}),
          source_rows: rows.slice(0, 32), source_row_count: rows.length,
          source_rows_truncated: rows.length > 32,
          record_semantics: 'Literal source rows. Parenthesized or split town text is retained, not interpreted as individual-address acceptance.',
          source_sha256: japanData.source_sha256, license: japanData.license,
          license_url: japanData.license_url, attribution: japanData.attribution,
          dataset_origin: 'Japan Post ordinary-address postcode data; excludes business-specific postcodes.',
          encoding: 'Lossless exact seven-digit postcode membership, not a geographic prefix approximation.',
          as_of_semantics: 'Dated dataset snapshot, not a live postcode or delivery-status check.'};
      } else {
        // Absent or expired snapshot entries use the current API; never infer false.
        const item = await japanPostcode(code, origin, ctx);
        if (!item.records) return refusal('POSTCODE_NOT_FOUND', 'The ordinary-address postcode source has no matching record. It excludes business-specific postcodes; missing data never proves non-serviceability.');
        const locality = matchJapanLocality(requested, item.records);
        if (requested && !locality) return refusal('UNRESOLVED_LOCALITY', 'The postcode source does not match the supplied Japanese prefecture and municipality. No coverage verdict is available.');
        as_of = item.fetched_at;
        postcode_source = {url: postcodeURL(code), retrieved_at: as_of, records: item.records,
          ...(locality ? {locality_match: locality} : {}),
          dataset_origin: 'Japan Post ordinary-address postcode data, served by zipcloud',
          license: 'Japan Post expressly disclaims copyright in postcode data and permits free redistribution; zipcloud API licence sections 1, 2 and 5.',
          license_url: 'https://zipcloud.ibsnet.co.jp/rule/api',
          original_license_url: 'https://www.post.japanpost.jp/service/search/zipcode/download/readme.html',
          attribution: 'Japan Post postcode data; zipcloud (https://zipcloud.ibsnet.co.jp).',
          as_of_semantics: 'API retrieval time; the source dataset updates periodically, not a live delivery check.'};
      }
    } else {
      const age = Date.now() - Date.parse(canadaData.retrieved_at);
      if (!Number.isFinite(age) || age < 0 || age > 30 * 86400000) return refusal('POSTCODE_SNAPSHOT_EXPIRED', 'The dated full-code source snapshot needs refreshing; no supported Boolean is available.', 503);
      if (!canadaMembership(code)) return refusal('POSTCODE_NOT_FOUND', 'No exact full-code match exists in the dated public source snapshot. Missing data does not establish non-serviceability.');
      as_of = canadaData.retrieved_at;
      postcode_source = {url: canadaData.source_url, retrieved_at: as_of,
        record: {postcode: code.slice(0, 3) + ' ' + code.slice(3), country: 'Canada'},
        source_sha256: canadaData.source_sha256, license: canadaData.license,
        license_url: 'https://creativecommons.org/licenses/by/4.0/', attribution: canadaData.attribution,
        encoding: 'Lossless exact full-postcode membership; not a three-character prefix approximation.',
        as_of_semantics: 'Dated dataset snapshot, not a live postcode or delivery-status check.'};
    }
    const printable = kind === 'japan' ? code.slice(0, 3) + '-' + code.slice(3) : code.slice(0, 3) + ' ' + code.slice(3);
    return {status: 200, body: {
      serviceable: true, carrier, area, services: [...source.services], country: source.country,
      basis: 'published_country_postal_network_and_exact_postcode_record',
      summary: `${source.carrier} has a published postal network in ${source.country}; ${printable} has an exact match in the public postcode source.`,
      coverage_semantics: 'Country-level postal network only. Does not establish delivery to an individual address, current disruptions, an EMS or parcel product, weight/dimensions, dangerous goods, origin lane, customs or shipment acceptance.',
      as_of, as_of_semantics: postcode_source.as_of_semantics, postcode_source, source,
    }};
  } catch {
    return refusal('POSTCODE_SOURCE_UNAVAILABLE', 'The public postcode response could not be fetched or validated; no supported Boolean is available.', 503);
  }
}
