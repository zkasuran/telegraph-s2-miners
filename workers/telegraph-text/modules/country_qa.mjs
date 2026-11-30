// Country/economy metadata: The World Bank, CC BY 4.0 with additional dataset terms.
// Entire source snapshot retained; exact capitalCity values, no generated facts.
import snapshot from './worldbank-country-data.mjs';
export const SOURCE = 'https://api.worldbank.org/v2/country?format=json&per_page=400';
const TTL = 300000;
const FALLBACK_TTL = 7 * 86400000;
const UA = 'TelegraphS2-zkasuran-QA-g25/1.0 (World Bank country metadata QA; cached bulk retrieval)';
const normalize = s => s.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim();
const keys = ['text','question','query','q','input','content','body','message','prompt'];

export function countryRecords(data) {
  if (!Array.isArray(data) || data.length !== 2 || !Array.isArray(data[1]) ||
      data[0]?.pages !== 1 || data[0]?.page !== 1 || data[1].length !== Number(data[0]?.total))
    throw new Error('incomplete_country_source');
  const rows = data[1].filter(r => r?.region?.id && r.region.id !== 'NA' &&
    typeof r.capitalCity === 'string' && r.capitalCity.trim());
  if (rows.length < 100 || rows.some(r => typeof r.name !== 'string' || !r.name.trim() ||
      !/^[A-Z]{3}$/.test(r.id) || !/^[A-Z]{2}$/.test(r.iso2Code)))
    throw new Error('invalid_country_source');
  const names = rows.map(r => normalize(r.name));
  if (new Set(names).size !== names.length) throw new Error('ambiguous_country_source');
  return rows;
}

const snapshotRows = countryRecords(JSON.parse(snapshot.raw));
const supported = new Set(snapshotRows.map(r => normalize(r.name)));
export function parseCapitalQuestion(params) {
  if (['context','passage','document'].some(k => params.getAll(k).some(v => v.trim()))) return null;
  const values = keys.flatMap(k => params.getAll(k)).filter(v => v.trim());
  if (!values.length || values.some(v => normalize(v) !== normalize(values[0]))) return null;
  const question = values[0].trim();
  if (question.length > 2000) return null;
  const match = /^what is (?:the )?capital of (.+?)\??$/iu.exec(question);
  if (!match) return null;
  const subject = match[1].trim();
  if (!supported.has(normalize(subject))) return null;
  return {question, subject};
}

const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  b => b.toString(16).padStart(2,'0')).join('');
export function createCountrySource({fetcher=fetch, clock=Date.now, edgeCache=globalThis.caches?.default,
    seed=snapshot}={}) {
  let memory=null, pending=null, cooldown=0;
  function fresh(receipt, ttl) {
    const age=clock()-Date.parse(receipt?.fetched_at);
    return Number.isFinite(age) && age>=0 && age<ttl;
  }
  async function decode(raw, receipt, mode) {
    if (typeof raw!=='string' || raw.length>1000000) throw new Error('invalid_country_source_bytes');
    const sha=await digest(new TextEncoder().encode(raw));
    if (receipt.sha256 !== sha) throw new Error('country_source_hash_mismatch');
    return {rows:countryRecords(JSON.parse(raw)), receipt, mode};
  }
  async function fallback(reason) {
    if (!fresh(seed, FALLBACK_TTL)) throw new Error('country_source_unavailable');
    return {...await decode(seed.raw,{url:SOURCE, fetched_at:seed.fetched_at, sha256:seed.sha256},'bundled_snapshot'),
      unavailable_reason:reason};
  }
  return {clock, async get() {
    if (memory && fresh(memory.receipt,TTL)) return {...memory,mode:'isolate_cache'};
    if (pending) return pending;
    pending=(async()=>{
      if (edgeCache) {
        try {
          const hit=await edgeCache.match(SOURCE);
          const receipt={url:SOURCE,fetched_at:hit?.headers.get('x-qa-source-fetched-at'),sha256:hit?.headers.get('x-qa-source-sha256')};
          if (hit?.ok && fresh(receipt,TTL)) {
            memory=await decode(await hit.text(),receipt,'edge_cache');
            return memory;
          }
        } catch (_) { /* Unusable cache never creates factual values. */ }
      }
      if (clock()<cooldown) return fallback('upstream_cooldown');
      try {
        const response=await fetcher(SOURCE,{headers:{'User-Agent':UA,'Accept':'application/json'},signal:AbortSignal.timeout(5000)});
        if (response.status===429 || response.status===503) {
          const header=response.headers.get('retry-after');
          const seconds=header && /^\d+$/.test(header) ? Number(header)*1000 : Date.parse(header||'')-clock();
          cooldown=clock()+Math.max(60000,Number.isFinite(seconds)?seconds:0);
        }
        if (!response.ok) throw new Error(`country_source_http_${response.status}`);
        const raw=await response.text();
        const receipt={url:SOURCE,fetched_at:new Date(clock()).toISOString(),sha256:await digest(new TextEncoder().encode(raw))};
        memory=await decode(raw,receipt,'network');
        if (edgeCache) {
          try {
            // This is Cloudflare Cache API, never Workers KV.
            await edgeCache.put(SOURCE,new Response(raw,{headers:{'content-type':'application/json',
              'cache-control':'public, max-age=300','x-qa-source-fetched-at':receipt.fetched_at,
              'x-qa-source-sha256':receipt.sha256}}));
          } catch (_) { /* A cache failure does not change the validated answer. */ }
        }
        return memory;
      } catch (error) {
        cooldown=Math.max(cooldown,clock()+60000);
        return fallback(String(error.message||error));
      }
    })();
    try { return await pending; } finally { pending=null; }
  }};
}

const client=createCountrySource();
export async function countryQaRequest(params, api=client) {
  const parsed=parseCapitalQuestion(params);
  if (!parsed) return null;
  try {
    const source=await api.get();
    const rows=source.rows.filter(r=>normalize(r.name)===normalize(parsed.subject));
    if (rows.length!==1) throw new Error('country_not_in_current_source');
    const row=rows[0], answer=row.capitalCity;
    const url=`https://api.worldbank.org/v2/country/${row.id}?format=json`;
    const attribution='The World Bank: Country API metadata: The World Bank.';
    const terms='https://data.worldbank.org/summary-terms-of-use';
    return {status:200,body:{intent:'QUESTION_ANSWERING_GENERAL',answer,
      summary:`${answer}\n\nThe World Bank country metadata lists this capital for ${row.name}.\nSource: ${url}\nAttribution: ${attribution}\nLicense: CC BY 4.0; additional dataset terms: ${terms}`,
      verdict:'source_claim',method:'exact_country_name_and_capitalCity',generated:false,
      model:'none (World Bank structured-source retrieval)',country:row.name,country_id:row.id,
      source:url,source_receipt:source.receipt,source_mode:source.mode,
      source_cache_max_age_seconds:300,source_fallback_max_age_seconds:604800,
      source_live_at_request:source.mode==='network',independently_verified:false,
      evidence:[{field:'capitalCity',record:row}],attribution,
      license_url:'https://creativecommons.org/licenses/by/4.0/',source_terms:terms,
      source_scope:'World Bank metadata capital field; not an adjudication of multiple or disputed constitutional capitals.',
      ...(source.unavailable_reason?{upstream_unavailable:source.unavailable_reason}:{}),
      as_of:new Date(api.clock()).toISOString()}};
  } catch(error) {
    return {status:503,body:{intent:'QUESTION_ANSWERING_GENERAL',answer:null,
      summary:'No fresh supported country-source answer was established.',reason:String(error.message||error),
      generated:false,verdict:'not_established',evidence:[]}};
  }
}
