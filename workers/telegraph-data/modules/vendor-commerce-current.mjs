// Parse the complete current official CSL export. Source order and unrelated
// CSL updates are not identity changes. Rows/times come from this actual fetch.
const URL = 'https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.csv';
const KEY = 'https://telegraph-data.margyn.workers.dev/.well-known/internal-cache/commerce-current-v1';
const REFRESH = 15 * 60 * 1000, MAX_AGE = 24 * 3600 * 1000;
const MAX_BYTES = 30_000_000, MAX_CACHE = 6_000_000;
const SDN = 'Specially Designated Nationals (SDN) - Treasury Department';
const NON_SDN = new Set([
  'Capta List (CAP) - Treasury Department',
  'Non-SDN Chinese Military-Industrial Complex Companies List (CMIC) - Treasury Department',
  'Non-SDN Menu-Based Sanctions List (NS-MBS List) - Treasury Department',
  'Palestinian Legislative Council List (PLC) - Treasury Department',
  'Sectoral Sanctions Identifications List (SSI) - Treasury Department',
]);
const HEADER = '_id,source,entity_number,type,programs,name,title,addresses,federal_register_notice,start_date,end_date,standard_order,license_requirement,license_policy,call_sign,vessel_type,gross_tonnage,gross_registered_tonnage,vessel_flag,vessel_owner,remarks,source_list_url,alt_names,citizenships,dates_of_birth,nationalities,places_of_birth,source_information_url,ids';
let current = null, inflight = null, lastAttempt = null, failure = null;

function recent(value, now = Date.now()) {
  const observed = Date.parse(value?.observed_at), published = Date.parse(value?.published_at);
  return value?.source === URL && /^[0-9a-f]{64}$/.test(value.sha256 || '') &&
    Number.isInteger(value.bytes) && value.bytes > 0 && value.bytes <= MAX_BYTES &&
    Number.isFinite(observed) && Number.isFinite(published) &&
    observed <= now + 60_000 && published <= observed + 60_000 &&
    now - observed <= REFRESH && now - published <= MAX_AGE;
}

function currentParser() {
  // Native regex scans complete RFC4180 quoted records, including embedded
  // newlines/doubled quotes, rather than allocating a string per input byte.
  const lineRecord = /"(?:[^"]|"")*"(?:,"(?:[^"]|"")*"){28}(?:\r\n|\n)/y;
  const finalRecord = /"(?:[^"]|"")*"(?:,"(?:[^"]|"")*"){28}(?:\r\n|\n|$)/y;
  const fields = /"(?:[^"]|"")*"/g;
  const sdn = new Map(), groups = new Map(), seen = new Set();
  let pending = '', headerDone = false, total = 0;
  function write(text, final = false) {
    pending += text;
    if (!headerDone) {
      const first = pending.indexOf('\n');
      if (first < 0) {
        if (final || pending.length > 2048) throw new Error('Unexpected Commerce CSV schema');
        return;
      }
      if (pending.slice(0, first).replace(/\r$/, '') !== HEADER) throw new Error('Unexpected Commerce CSV schema');
      pending = pending.slice(first + 1); headerDone = true;
    }
    let at = 0;
    const record = final ? finalRecord : lineRecord;
    while (at < pending.length) {
    record.lastIndex = at;
    const found = record.exec(pending);
    if (!found) {
      if (final || pending.length - at > 300_000) throw new Error('Malformed or oversized Commerce CSV record');
      break;
    }
    if (found[0].length > 300_000) throw new Error('Malformed or oversized Commerce CSV record');
    at = record.lastIndex;
    if (++total > 100_000) throw new Error('Commerce record count exceeds bound');
    // Non-Treasury records are structurally validated but are not sanctions facts.
    const sourceMatch = /^"[^"]*","([^"]*)",/.exec(found[0]);
    if (!sourceMatch) throw new Error('Unexpected Commerce identifier/source');
    const source = sourceMatch[1];
    if (!source.endsWith(' - Treasury Department')) continue;
    if (source !== SDN && !NON_SDN.has(source)) throw new Error('Unreviewed Treasury list source');
    const f = found[0].match(fields).map(v => v.slice(1, -1).replace(/""/g, '"'));
    if (f.length !== 29 || !/^\d+$/.test(f[2]) || f[0] !== f[2] || !f[5].trim() ||
        !['Entity','Individual','Vessel','Aircraft'].includes(f[3])) throw new Error('Invalid Commerce Treasury record');
    // Detach retained facts from regex substrings of the decoded chunk.
    const [uid, name, type, programs, aliasText] = JSON.parse(JSON.stringify([f[2], f[5], f[3], f[4], f[22]]));
    const member = JSON.stringify([source, uid]);
    if (seen.has(member)) throw new Error('Duplicate Commerce source/entity record');
    seen.add(member);
    // Documented CSL CSV array format: semicolon-space separated publisher values.
    // Treasury alias IDs and strength are not in CSV and remain null.
    // CSL contains an empty alias for actual UID50476. Empty publisher values
    // name nobody and are omitted, never turned into a match or an invented name.
    const aliases = aliasText ? aliasText.split('; ').filter(a => a.trim()) : [];
    const row = [uid, name, type, programs, aliases.map(a => [null,a,null])];
    if (source === SDN) sdn.set(uid, row);
    else {
      const group = groups.get(uid) || [];
      group.push({source, row}); groups.set(uid, group);
    }
    }
    pending = pending.slice(at);
  }
  function finish() {
    if (!headerDone || pending) throw new Error('Incomplete Commerce CSV');
  // Content-Length/EOF checks are separate. Counts are a conservative completeness
  // floor grounded in the independently reconciled publication, not a truth label.
  if (total < 20_000 || sdn.size < 15_650 || groups.size < 388) throw new Error('Unexpectedly incomplete Commerce export');
  const rows = [], memberships = {};
  for (const [uid, group] of groups) {
    group.sort((a,b) => a.source < b.source ? -1 : a.source > b.source ? 1 : 0);
    const first = group[0].row, names = new Set([first[1]]), aliases = [], programs = new Set();
    for (const item of group) {
      const r = item.row;
      if (r[2] !== first[2]) throw new Error('Contradictory non-SDN entity type');
      for (const a of [r[1], ...r[4].map(a => a[1])]) if (!names.has(a)) { names.add(a); aliases.push([null,a,null]); }
      for (const p of r[3].split('; ')) if (p) programs.add(p);
    }
    rows.push([uid,first[1],first[2],[...programs].join('; '),aliases]);
    memberships[uid] = group.map(r => r.source);
  }
  const sorted = rows => rows.sort((a,b) => Number(a[0])-Number(b[0]));
  const sdns = sorted([...sdn.values()]);
  return {total_records:total,
    sdn:{rows:sdns,alias_count:sdns.reduce((n,r)=>n+r[4].length,0)},
    non_sdn:{rows:sorted(rows),alias_count:rows.reduce((n,r)=>n+r[4].length,0),memberships}};
  }
  return {write, finish};
}
export function parseCurrentCsv(text) {
  const parser = currentParser();
  parser.write(text, true);
  return parser.finish();
}

export function validateCurrent(value, now = Date.now()) {
  if (!recent(value, now) || !Number.isInteger(value.total_records) || value.total_records < 20_000 || value.total_records > 100_000) return null;
  for (const [kind, min] of [['sdn',15_650],['non_sdn',388]]) {
    const data = value[kind];
    if (!Array.isArray(data?.rows) || data.rows.length < min || data.rows.length > 100_000) return null;
    const ids = new Set(); let aliases = 0;
    for (const r of data.rows) {
      if (!Array.isArray(r) || r.length !== 5 || !/^\d+$/.test(r[0]) || ids.has(r[0]) ||
          typeof r[1] !== 'string' || !r[1].trim() || !['Entity','Individual','Vessel','Aircraft'].includes(r[2]) ||
          typeof r[3] !== 'string' || !Array.isArray(r[4]) ||
          r[4].some(a => !Array.isArray(a) || a.length !== 3 || a[0] !== null || typeof a[1] !== 'string' || !a[1].trim() || a[2] !== null)) return null;
      ids.add(r[0]); aliases += r[4].length;
      if (kind === 'non_sdn') {
        const members = data.memberships?.[r[0]];
        if (!Array.isArray(members) || !members.length || members.some(s => !NON_SDN.has(s)) || new Set(members).size !== members.length) return null;
      }
    }
    if (aliases !== data.alias_count || aliases > 500_000) return null;
  }
  return value;
}

export async function readCurrentResponse(response, now = Date.now()) {
  if (response.status !== 200 || !response.body || response.headers.has('content-range')) throw new Error('Commerce CSV is not a complete HTTP200 export');
  const length = Number(response.headers.get('content-length'));
  const published = Date.parse(response.headers.get('last-modified')), served = Date.parse(response.headers.get('date'));
  if (!Number.isInteger(length) || length < 1 || length > MAX_BYTES) throw new Error('Commerce CSV length exceeds bound or is absent');
  if (!Number.isFinite(published) || !Number.isFinite(served) || now-published > MAX_AGE ||
      published > now+60_000 || Math.abs(now-served) > REFRESH) throw new Error('Commerce CSV publication/HTTP date is not sufficiently recent');
  const bytes = new Uint8Array(length), reader = response.body.getReader();
  const parser = currentParser(), decoder = new TextDecoder('utf-8', {fatal:true});
  let at = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      if (at + value.byteLength > length) throw new Error('Commerce CSV exceeds declared length');
      bytes.set(value, at); at += value.byteLength;
      // Bound decoded text even when a transport/test returns one huge chunk.
      // The byte buffer is kept only for the actual complete SHA-256 digest.
      for (let offset = 0; offset < value.byteLength; offset += 65536) {
        parser.write(decoder.decode(value.subarray(offset, offset + 65536), {stream:true}));
      }
    }
  } finally { await reader.cancel().catch(() => {}); }
  if (at !== length) throw new Error('Truncated Commerce CSV');
  parser.write(decoder.decode(), true);
  const parsed = parser.finish();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return {...parsed, source:URL, bytes:length,
    sha256:[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join(''),
    observed_at:new Date(now).toISOString(), published_at:new Date(published).toISOString()};
}

async function cached() {
  if (typeof caches === 'undefined' || !caches.default) return null;
  try {
    const r = await caches.default.match(KEY);
    if (!r || Number(r.headers.get('content-length')) > MAX_CACHE) return null;
    const text = await r.text();
    return text.length <= MAX_CACHE ? validateCurrent(JSON.parse(text)) : null;
  } catch { return null; }
}
async function store(data) {
  if (typeof caches === 'undefined' || !caches.default) return;
  try {
    const text = JSON.stringify(data);
    if (new TextEncoder().encode(text).byteLength <= MAX_CACHE) await caches.default.put(KEY,
      new Response(text, {headers:{'content-type':'application/json','cache-control':'public, max-age=900'}}));
  } catch { /* Actual parsed source evidence never depends on cache success. */ }
}
export async function readCurrentCommerce() {
  if (recent(current)) return current;
  if (inflight) return inflight;
  if (lastAttempt !== null && Date.now()-lastAttempt < REFRESH) throw new Error(failure || 'Commerce CSV renewal unavailable');
  lastAttempt = Date.now();
  inflight = (async () => {
    try {
      let next = await cached();
      if (next) next = {...next, cache_hit:true};
      else {
        const r = await fetch(URL, {headers:{accept:'text/csv',
          'user-agent':'zkasuran-telegraph-vendor-g53/1.0 (complete official CSV verification)'},
          signal:AbortSignal.timeout(12000), redirect:'manual'});
        next = await readCurrentResponse(r);
        await store(next);
      }
      current = next; failure = null; return next;
    } catch (e) { failure = String(e.message).slice(0,180); throw e; }
    finally { inflight = null; }
  })();
  return inflight;
}
export function currentSnapshot(kind, value, now = Date.now()) {
  if (!recent(value, now) || !['sdn','non_sdn'].includes(kind) || !value[kind]) throw new Error('No current complete parsed Commerce CSV');
  const {source, sha256, bytes, observed_at, published_at} = value;
  return {...value[kind], observed_at, published_at, sha256, cache_hit:Boolean(value.cache_hit),
    mode:'live_commerce_csv_parsed', publisher:'US Department of Commerce International Trade Administration',
    sources:[URL, 'https://sanctionslist.ofac.treas.gov/Home/' + (kind === 'sdn' ? 'SdnList' : 'ConsolidatedList')],
    original_observed_at:observed_at, memberships_observed_at:observed_at,
    list_last_changed:null, upstream_last_updated:null,
    revalidation:{source,sha256,bytes,observed_at,published_at,total_records:value.total_records}};
}
