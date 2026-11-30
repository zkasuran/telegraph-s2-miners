// NOAA's documented, minute-updated complete observation snapshot.
// No weather values are embedded in this module.
export const METAR_CACHE_URL = 'https://aviationweather.gov/data/cache/metars.cache.csv.gz';
let cached = null;
let pending = null;

export function parseMetarCache(text) {
  // RFC 4180 quoting, including doubled quotes and embedded commas/newlines.
  // Only the six source columns needed for temperature are retained per row.
  const rows = [];
  let row = [], field = '', column = 0, quoted = false;
  const fieldEnd = () => {
    if (column < 6) row.push(field);
    field = ''; column++;
  };
  const rowEnd = () => {
    fieldEnd();
    if (row.some(v => v !== '')) rows.push(row);
    row = []; column = 0;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        if (column < 6) field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === ',') fieldEnd();
    else if (!quoted && (c === '\n' || c === '\r')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rowEnd();
    } else if (column < 6) field += c;
  }
  if (quoted) throw new Error('Unterminated NOAA CSV field');
  if (column || field) rowEnd();
  if (rows.shift()?.join(',') !== 'raw_text,station_id,observation_time,latitude,longitude,temp_c') {
    throw new Error('Unexpected NOAA METAR cache schema');
  }
  if (!rows.length || rows.length > 20000) throw new Error('Invalid NOAA snapshot size');
  return rows.flatMap(([rawOb, icaoId, observed, latitude, longitude, temperature]) => {
    // Empty numeric cells are unavailable, never Number('') == zero.
    if (![latitude, longitude, temperature].every(v => /^[-+]?\d+(?:\.\d+)?$/.test(v || '')) ||
        !/^[A-Z][A-Z0-9]{3}$/.test(icaoId || '') ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(observed || '') ||
        !rawOb) return [];
    const lat = Number(latitude), lon = Number(longitude), temp = Number(temperature);
    const obsTime = Date.parse(observed) / 1000;
    if (![lat, lon, temp, obsTime].every(Number.isFinite) || Math.abs(lat) > 90 ||
        Math.abs(lon) > 180 || temp < -90 || temp > 60) return [];
    return [{ icaoId, lat, lon, temp, obsTime, rawOb, name: null, reportTime: null }];
  });
}

async function decodeSnapshot(response) {
  const raw = new Uint8Array(await response.arrayBuffer());
  if (raw.length > 2 * 1024 * 1024) throw new Error('NOAA compressed snapshot exceeds size limit');
  const bytes = raw[0] === 0x1f && raw[1] === 0x8b
    ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : raw;
  if (bytes.byteLength > 6 * 1024 * 1024) throw new Error('NOAA snapshot exceeds size limit');
  return parseMetarCache(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

export async function metarCacheSource(userAgent) {
  if (cached && cached.until > Date.now()) {
    if (cached.error) throw new Error(cached.error);
    return cached.items;
  }
  if (pending) return pending;
  pending = (async () => {
    try {
      const key = new Request('https://telegraph-sky.margyn.workers.dev/__metar-cache-v1');
      const edge = typeof caches !== 'undefined' ? caches.default : null;
      let response;
      try {
        const hit = edge && await edge.match(key);
        if (hit && Date.parse(hit.headers.get('x-sky-valid-until') || '') > Date.now()) response = hit;
      } catch (_) { /* Cache access is optional. */ }
      if (!response) {
        response = await fetch(METAR_CACHE_URL, { headers: { 'user-agent': userAgent },
          signal: AbortSignal.timeout(4500) });
        if (!response.ok) throw new Error(`http ${response.status} from aviationweather.gov cache`);
      }
      const control = response.headers.get('cache-control') || '';
      const noStore = /(?:^|,)\s*(?:no-store|no-cache)\b/i.test(control);
      const expiry = Date.parse(response.headers.get('expires') || '');
      const maxAge = /(?:^|,)\s*max-age=(\d+)/i.exec(control);
      const age = Math.max(0, Number(response.headers.get('age')) || 0);
      const storedExpiry = Date.parse(response.headers.get('x-sky-valid-until') || '');
      const until = Math.min(Date.now() + 60000,
        ...[expiry, storedExpiry, maxAge ? Date.now() + Math.max(0, Number(maxAge[1]) - age) * 1000 : NaN].filter(Number.isFinite));
      const saved = edge && !noStore && until > Date.now() ? response.clone() : null;
      const items = await decodeSnapshot(response);
      if (!noStore) cached = { items, until };
      if (saved) {
        const headers = new Headers(saved.headers);
        headers.set('cache-control', `public, max-age=${Math.max(1, Math.floor((until - Date.now()) / 1000))}`);
        headers.set('x-sky-valid-until', new Date(until).toISOString());
        try { await edge.put(key, new Response(saved.body, { headers })); } catch (_) { /* Optional. */ }
      }
      return items;
    } catch (error) {
      cached = { error: String(error), until: Date.now() + 60000 };
      throw error;
    }
  })();
  try { return await pending; } finally { pending = null; }
}
