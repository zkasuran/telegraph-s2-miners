// Official Commerce republication of Treasury SDN data. No API key or rival data.
// Stream records rather than retaining the 34 MB source JSON and every CSL list.
const URL = 'https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.json';
const SOURCE = 'Specially Designated Nationals (SDN) - Treasury Department';
const MAX_BYTES = 50_000_000;
const MAX_AGE = 24 * 3600 * 1000;
const CACHE_KEY = 'https://telegraph-data.margyn.workers.dev/.well-known/internal-cache/vendor-sdn-v4';

function usableCached(data, baselineCount) {
  const now = Date.now(), observed = Date.parse(data?.observed_at), published = Date.parse(data?.published_at);
  if (data?.mode !== 'live_commerce_republication' || !Array.isArray(data.rows) ||
      data.rows.length < baselineCount * 0.8 || !Number.isFinite(observed) || !Number.isFinite(published) ||
      now - observed > 15 * 60 * 1000 || observed > now + 60_000 ||
      now - published > MAX_AGE || published > now + 60_000 ||
      data.sources?.[0] !== URL) return false;
  let aliases = 0;
  const ids = new Set();
  for (const r of data.rows) {
    if (!Array.isArray(r) || r.length !== 5 || !/^\d+$/.test(r[0]) || ids.has(r[0]) ||
        typeof r[1] !== 'string' || !r[1] || !Array.isArray(r[4]) ||
        r[4].some(a => !Array.isArray(a) || a.length !== 3 || a[0] !== null || typeof a[1] !== 'string' || !a[1] || a[2] !== null)) return false;
    ids.add(r[0]); aliases += r[4].length;
  }
  return aliases === data.alias_count && aliases > 0;
}

export async function cachedCommerceSdn(baselineCount) {
  if (typeof caches === 'undefined' || !caches.default) return null;
  try {
    const r = await caches.default.match(CACHE_KEY);
    if (!r || Number(r.headers.get('content-length')) > 6_000_000) return null;
    const text = await r.text();
    if (text.length > 6_000_000) return null;
    const data = JSON.parse(text);
    return usableCached(data, baselineCount) ? {...data, cache_hit:true} : null;
  } catch { return null; }
}

async function cacheCommerceSdn(data) {
  if (typeof caches === 'undefined' || !caches.default) return;
  try {
    const text = JSON.stringify(data);
    if (text.length <= 6_000_000) await caches.default.put(CACHE_KEY,
      new Response(text, {headers:{'content-type':'application/json', 'cache-control':'public, max-age=900'}}));
  } catch { /* Cache failure never invalidates an independently parsed public source. */ }
}

export function commerceParser() {
  let prefix = '', record = '', tail = '', started = false, ended = false;
  let depth = 0, quoted = false, escape = false, expect = 'record';
  let totalRecords = 0, aliasCount = 0;
  const rows = [], ids = new Set();
  function accept(raw) {
    const r = JSON.parse(raw);
    totalRecords++;
    if (r.source !== SOURCE) return;
    if (!/^\d+$/.test(r.entity_number) || r.id !== r.entity_number ||
        typeof r.name !== 'string' || !r.name.trim() ||
        !Array.isArray(r.alt_names) || r.alt_names.some(a => typeof a !== 'string' || !a.trim()) ||
        !Array.isArray(r.programs) || r.programs.some(p => typeof p !== 'string') ||
        !['Entity', 'Individual', 'Vessel', 'Aircraft'].includes(r.type) || ids.has(r.entity_number)) {
      throw new Error('Invalid or duplicate Commerce SDN record');
    }
    ids.add(r.entity_number);
    const aliases = r.alt_names.map(a => [null, a, null]);
    aliasCount += aliases.length;
    // CSL does not publish Treasury alias IDs/types: leave them null.
    rows.push([r.entity_number, r.name, r.type, r.programs.join('; '), aliases]);
  }
  return {
    push(text) {
      // Scan only structural characters in native code. Append whole spans,
      // not one allocation/test per character of the 34 MB public export.
      let i = 0;
      while (i < text.length) {
        if (!started) {
          const end = text.indexOf('[', i);
          prefix += text.slice(i, end < 0 ? text.length : end + 1);
          if (prefix.length > 256) throw new Error('Unexpected Commerce envelope');
          if (end < 0) return;
          if (!/^\s*\{\s*"results"\s*:\s*\[$/.test(prefix)) throw new Error('Unexpected Commerce results');
          started = true; i = end + 1;
          continue;
        }
        if (ended) {
          tail += text.slice(i);
          if (tail.length > 100_000) throw new Error('Commerce metadata exceeds bound');
          return;
        }
        if (depth === 0) {
          const c = text[i++];
          if (/\s/.test(c)) continue;
          if (c === ']' && (expect === 'comma' || totalRecords === 0)) { ended = true; continue; }
          if (c === ',' && expect === 'comma') { expect = 'record'; continue; }
          if (c !== '{' || expect !== 'record') throw new Error('Malformed Commerce results array');
          record = '{'; depth = 1; quoted = false; escape = false;
          continue;
        }
        const begin = i;
        // A backslash at the previous chunk's end escapes exactly one code unit.
        if (escape) { i++; escape = false; }
        const structural = /[{}"\\]/g;
        structural.lastIndex = i;
        let token, complete = false;
        while ((token = structural.exec(text)) !== null) {
          const c = token[0];
          if (quoted) {
            if (c === '\\') {
              if (structural.lastIndex === text.length) escape = true;
              structural.lastIndex++; // skip the escaped character, including a quote/backslash
            } else if (c === '"') quoted = false;
          } else if (c === '"') quoted = true;
          else if (c === '{') depth++;
          else if (c === '}' && --depth === 0) {
            i = structural.lastIndex;
            record += text.slice(begin, i);
            if (record.length > 300_000) throw new Error('Commerce record exceeds bound');
            accept(record); record = ''; expect = 'comma'; complete = true;
            break;
          }
        }
        if (complete) continue;
        record += text.slice(begin);
        if (record.length > 300_000) throw new Error('Commerce record exceeds bound');
        return;
      }
    },
    finish(now = Date.now(), minCount = 1) {
      if (!started || !ended || depth || quoted || !/^\s*,/.test(tail)) throw new Error('Truncated Commerce envelope');
      const meta = JSON.parse('{' + tail.replace(/^\s*,/, ''));
      if (meta.offset !== 0 || meta.total !== totalRecords || rows.length < minCount || !aliasCount) {
        throw new Error('Incomplete Commerce export');
      }
      const source = meta.sources_used?.find(s => s.source === SOURCE);
      const published = Date.parse(meta.search_performed_at);
      const imported = Date.parse(source?.last_imported);
      // Publication/import recency is separate from when Treasury last changed the list.
      if (!Number.isFinite(published) || !Number.isFinite(imported) ||
          now - published > MAX_AGE || now - imported > MAX_AGE ||
          published > now + 60_000 || imported > now + 60_000) {
        throw new Error('Commerce export is not sufficiently recent');
      }
      return {rows, alias_count:aliasCount, observed_at:new Date(now).toISOString(),
        published_at:meta.search_performed_at, upstream_last_updated:source.source_last_updated || null,
        mode:'live_commerce_republication', publisher:'US Department of Commerce International Trade Administration',
        sources:[URL, 'https://sanctionslist.ofac.treas.gov/Home/SdnList']};
    }
  };
}

export async function readCommerceSdn(baselineCount) {
  const r = await fetch(URL, {headers:{accept:'application/json',
    'user-agent':'zkasuran-telegraph-vendor-screen/4.0 (official Commerce/Treasury SDN verification)'},
    signal:AbortSignal.timeout(12000), redirect:'manual'});
  if (!r.ok || !r.body) throw new Error(`Commerce CSL: HTTP ${r.status}`);
  if (Number(r.headers.get('content-length')) > MAX_BYTES) throw new Error('Commerce body exceeds bound');
  const reader = r.body.getReader(), decoder = new TextDecoder('utf-8', {fatal:true}), parser = commerceParser();
  let bytes = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) throw new Error('Commerce body exceeds bound');
      parser.push(decoder.decode(value, {stream:true}));
    }
    parser.push(decoder.decode());
    const data = parser.finish(Date.now(), Math.ceil(baselineCount * 0.8));
    await cacheCommerceSdn(data);
    return data;
  } finally { await reader.cancel().catch(() => {}); }
}
