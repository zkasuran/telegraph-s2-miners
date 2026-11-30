// Treasury alias categories are source metadata, never inferred from spelling.
// Conditional revalidation renews unchanged evidence; complete changed XML is
// parsed before replacement. Cache API + isolate memory only, no Workers KV.
import reviewed from './alias-reviewed.mjs';
import { normalizeName } from './vendor-index.mjs';
const SOURCE = 'https://sanctionslistservice.ofac.treas.gov/api/publicationpreview/exports/SDN.XML';
// Documented XML namespace / SLS download endpoint uses this route casing.
// Independently fetched lower/upper routes returned the identical full hash.
const DOWNLOAD = 'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML';
const KEY = 'https://telegraph-data.margyn.workers.dev/.well-known/internal-cache/treasury-alias-v1';
const REFRESH = 900000, MAX_AGE = 86400000, MAX_BYTES = 40000000, MAX_CACHE = 4000000;
let current = reviewed, inflight = null, lastAttempt = null, failure = null;

function usable(value, now = Date.now(), maxAge = MAX_AGE) {
  const t = Date.parse(value?.observed_at);
  return value?.source === SOURCE && Number.isFinite(t) && t <= now + 60000 && now-t <= maxAge &&
    /^[0-9a-f]{64}$/.test(value.sha256 || '') && /^"[0-9a-f]{32}"$/.test(value.etag || '') &&
    Number.isInteger(value.record_count) && value.record_count >= 15650 && value.record_count <= 100000;
}
function decode(text) {
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(text)) throw new Error('Unknown XML entity');
  return text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (_,v) => {
    if (v[0] !== '#') return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[v];
    const n = v[1].toLowerCase() === 'x' ? parseInt(v.slice(2),16) : Number(v.slice(1));
    if (!Number.isInteger(n) || n < 1 || n > 0x10ffff || n >= 0xd800 && n <= 0xdfff) throw new Error('Invalid XML character');
    return String.fromCodePoint(n);
  });
}
function field(text, tag, required = true) {
  const values = [...text.matchAll(new RegExp('<'+tag+'>([^<]*)</'+tag+'>','g'))];
  if (values.length > 1 || required && values.length !== 1) throw new Error('Invalid Treasury '+tag);
  return values.length ? decode(values[0][1]).trim() : '';
}
function balanced(text) {
  const stack = [];
  for (const m of text.matchAll(/<([^>]*)>/g)) {
    const tag = m[1];
    if (!/^\/?[A-Za-z][A-Za-z0-9]*\/?$/.test(tag)) throw new Error('Unsupported Treasury XML tag');
    if (tag[0] === '/') { if (stack.pop() !== tag.slice(1)) throw new Error('Unbalanced Treasury XML'); }
    else if (!tag.endsWith('/')) stack.push(tag);
  }
  if (stack.length) throw new Error('Incomplete Treasury XML entry');
}
export function aliasXmlParser() {
  let pending = '', header = false, closed = false, declared = null, listChanged = null;
  const ids = new Set(), aliasIds = new Set(), aliases = {};
  let count = 0;
  function entry(text) {
    balanced(text);
    // Top-level identity precedes programList in the documented Treasury export.
    const head = text.slice(0,text.indexOf('<programList>'));
    if (!head || !head.startsWith('<sdnEntry>')) throw new Error('Missing Treasury identity header');
    const id = field(head,'uid'), name = field(head,'lastName'), type = field(head,'sdnType');
    if (!/^\d+$/.test(id) || ids.has(id) || !name || !['Entity','Individual','Vessel','Aircraft'].includes(type)) throw new Error('Invalid Treasury identity');
    ids.add(id);
    const blocks = [...text.matchAll(/<akaList>([\s\S]*?)<\/akaList>/g)];
    if (blocks.length > 1) throw new Error('Repeated Treasury alias list');
    if (!blocks.length) return;
    const body = blocks[0][1], rows = [];
    if (body.replace(/<aka>[\s\S]*?<\/aka>/g,'').trim()) throw new Error('Invalid Treasury alias list');
    for (const m of body.matchAll(/<aka>([\s\S]*?)<\/aka>/g)) {
      const a = m[1], uid = field(a,'uid'), category = field(a,'category');
      const alias = [field(a,'lastName'),field(a,'firstName',false)].filter(Boolean).join(', ');
      if (!/^\d+$/.test(uid) || aliasIds.has(uid) || !alias || !['strong','weak'].includes(category)) throw new Error('Invalid Treasury alias');
      aliasIds.add(uid); count++;
      rows.push(JSON.parse(JSON.stringify([uid,alias,category])));
    }
    if (rows.length) aliases[id] = rows;
    if (count > 500000) throw new Error('Treasury alias count exceeds bound');
  }
  function write(text, final = false) {
    pending += text;
    if (!header) {
      const end = pending.indexOf('</publshInformation>');
      if (end < 0) { if (final || pending.length > 8192) throw new Error('Missing Treasury XML header'); return; }
      const h = pending.slice(0,end+20);
      if (!/^<\?xml[^?]*\?>\s*<sdnList\s[^>]*xmlns="https:\/\/sanctionslistservice\.ofac\.treas\.gov\/api\/PublicationPreview\/exports\/XML"[^>]*>\s*<publshInformation>/.test(h) || h.includes('<!')) throw new Error('Unexpected Treasury XML schema');
      declared = Number(field(h,'Record_Count')); listChanged = field(h,'Publish_Date');
      if (!Number.isInteger(declared) || declared < 15650 || declared > 100000 || !/^\d{2}\/\d{2}\/\d{4}$/.test(listChanged)) throw new Error('Invalid Treasury publication metadata');
      pending = pending.slice(end+20); header = true;
    }
    let at = 0;
    while (at < pending.length) {
      const space = /^\s*/.exec(pending.slice(at))[0].length; at += space;
      if (at === pending.length) break;
      if (closed) throw new Error('Trailing Treasury XML data');
      if (pending.startsWith('</sdnList>',at)) { at += 10; closed = true; continue; }
      if (!pending.startsWith('<sdnEntry>',at)) {
        if (!final && pending.length-at < 10) break;
        throw new Error('Unexpected Treasury record');
      }
      const end = pending.indexOf('</sdnEntry>',at);
      if (end < 0) { if (final || pending.length-at > 1000000) throw new Error('Incomplete Treasury record'); break; }
      entry(pending.slice(at,end+11)); at = end+11;
    }
    pending = pending.slice(at);
  }
  function finish() {
    if (!closed || pending.trim() || ids.size !== declared || count < 19000) throw new Error('Incomplete Treasury SDN XML');
    return {aliases,alias_count:count,record_count:ids.size,list_last_changed:listChanged};
  }
  return {write,finish};
}
export async function readAliasResponse(response, now = Date.now()) {
  if (response.status !== 200 || !response.body || response.headers.has('content-range')) throw new Error('Treasury XML is not a complete HTTP200 export');
  const length = Number(response.headers.get('content-length'));
  const etag = response.headers.get('etag'), served = Date.parse(response.headers.get('date'));
  if (!Number.isInteger(length) || length < 1 || length > MAX_BYTES || !/^"[0-9a-f]{32}"$/.test(etag || '') || !Number.isFinite(served) || Math.abs(now-served)>REFRESH) throw new Error('Invalid Treasury XML HTTP evidence');
  const bytes = new Uint8Array(length), reader = response.body.getReader();
  const parser = aliasXmlParser(), decoder = new TextDecoder('utf-8',{fatal:true});
  let at = 0;
  try {
    while (true) {
      const {value,done} = await reader.read(); if (done) break;
      if (at+value.byteLength>length) throw new Error('Treasury XML exceeds declared length');
      bytes.set(value,at); at += value.byteLength;
      for (let n=0;n<value.byteLength;n+=65536) parser.write(decoder.decode(value.subarray(n,n+65536),{stream:true}));
    }
  } finally { await reader.cancel().catch(()=>{}); }
  if (at!==length) throw new Error('Truncated Treasury XML');
  parser.write(decoder.decode(),true);
  const parsed = parser.finish(), digest = await crypto.subtle.digest('SHA-256',bytes);
  return {...parsed,source:SOURCE,etag,bytes:length,
    sha256:[...new Uint8Array(digest)].map(v=>v.toString(16).padStart(2,'0')).join(''),
    observed_at:new Date(now).toISOString(),original_observed_at:new Date(now).toISOString(),
    revalidation:{status:200,observed_at:new Date(now).toISOString()},mode:'live_treasury_xml'};
}
export function revalidateAliasResponse(response, data, now = Date.now()) {
  const served = Date.parse(response.headers.get('date'));
  if (response.status !== 304 || !usable(data,now,Infinity) || response.headers.get('etag') !== data.etag ||
      !Number.isFinite(served) || Math.abs(now-served)>REFRESH) throw new Error('Treasury conditional response does not validate this XML');
  const observed_at = new Date(now).toISOString();
  return {...data,observed_at,mode:'revalidated_treasury_xml',
    revalidation:{status:304,etag:data.etag,observed_at,sha256:data.sha256}};
}
async function cached() {
  if (typeof caches==='undefined' || !caches.default) return null;
  try {
    const r = await caches.default.match(KEY);
    if (!r || Number(r.headers.get('content-length'))>MAX_CACHE) return null;
    const text = await r.text(); if (text.length>MAX_CACHE) return null;
    const data = JSON.parse(text);
    if (!usable(data,Date.now(),REFRESH) || !data.aliases || data.alias_count<19000) return null;
    return {...data,cache_hit:true};
  } catch { return null; }
}
async function store(data) {
  if (typeof caches==='undefined' || !caches.default) return;
  try {
    const text = JSON.stringify(data);
    if (new TextEncoder().encode(text).byteLength<=MAX_CACHE) await caches.default.put(KEY,
      new Response(text,{headers:{'content-type':'application/json','cache-control':'public, max-age=900'}}));
  } catch { /* Cache failure never changes evidence. */ }
}
async function upstream(data) {
  const headers = {accept:'text/xml','user-agent':'zkasuran-telegraph-vendor-g54/1.0 (official alias metadata revalidation)'};
  if (usable(data,Date.now(),Infinity)) headers['if-none-match'] = data.etag;
  let r = await fetch(DOWNLOAD,{headers,redirect:'manual',signal:AbortSignal.timeout(8000)});
  if ([301,302,303,307,308].includes(r.status)) {
    const location = new URL(r.headers.get('location'),DOWNLOAD);
    if (location.protocol!=='https:' || location.hostname!=='wc2h-sls-prod-public-published.s3.us-gov-west-1.amazonaws.com' ||
        !location.pathname.startsWith('/Published/') || !location.pathname.endsWith('/SDN.XML')) throw new Error('Unrecognized official Treasury export redirect');
    await r.body?.cancel();
    r = await fetch(location.href,{headers,redirect:'manual',signal:AbortSignal.timeout(12000)});
  }
  if (r.status===304) return revalidateAliasResponse(r,data);
  if (r.status!==200) throw new Error('Treasury alias source HTTP '+r.status);
  return readAliasResponse(r);
}
export function warmAliasCategories(ctx) {
  if (!ctx?.waitUntil || inflight || lastAttempt!==null && Date.now()-lastAttempt<REFRESH) return;
  lastAttempt = Date.now();
  inflight = (async()=>{
    try { const next = await cached() || await upstream(current); current = next; failure = null; await store(next); }
    catch (e) { failure = String(e.message).slice(0,180); }
    finally { inflight = null; }
  })();
  ctx.waitUntil(inflight);
}
export async function prepareAliasCategories(ctx) {
  warmAliasCategories(ctx);
  if (!inflight || usable(current)) return;
  let timer;
  try { await Promise.race([inflight,new Promise(resolve=>{timer=setTimeout(resolve,13500);})]); }
  finally { clearTimeout(timer); }
}
export function liveAliasCategory(match, now = Date.now(), data = current) {
  if (match.match_kind==='exact_primary') return {alias_category:null};
  const evidence = {alias_category_source:SOURCE,alias_category_observed_at:data.observed_at,
    alias_category_original_observed_at:data.original_observed_at,alias_category_list_last_changed:data.list_last_changed,
    alias_category_source_sha256:data.sha256,alias_category_data_mode:data.mode,
    alias_category_revalidation:data.revalidation || null,alias_category_shared_cache_hit:Boolean(data.cache_hit),
    alias_category_refresh_in_progress:Boolean(inflight),alias_category_refresh_error:failure};
  if (!usable(data,now)) return {...evidence,alias_category:null,category_source_alias_ids:[],alias_category_available:false};
  const query = normalizeName(match.matched_name), rows = data.aliases[match.id] || [];
  const found = rows.filter(a=>normalizeName(a[1])===query && (match.alias_id==null || match.alias_id===a[0]));
  return {...evidence,alias_category:found.some(a=>a[2]==='strong') ? 'strong' : found.length && found.every(a=>a[2]==='weak') ? 'weak' : null,
    category_source_alias_ids:found.map(a=>a[0]),alias_category_available:found.length>0};
}
