// Original single-topic definition retrieval. Wikipedia text is quoted verbatim
// from the public TextExtracts API and attributed under CC BY-SA 4.0.
// No inferred facts, model calls, answer tables, KV bindings or KV writes.
const API = 'https://en.wikipedia.org/w/api.php';
const UA = 'Telegraph-S2-zkasuran-QA-g30/1.0 (cached public encyclopedia definitions)';
const TTL = 30 * 60000;
const norm = s => s.normalize('NFC').toLowerCase().replace(/_/gu, ' ').replace(/\s+/gu, ' ').trim();
const keys = ['text','question','query','q','input','content','body','message','prompt'];

export function parseDefinitionQuestion(params) {
  if (['context','passage','document'].some(k => params.getAll(k).some(v => v.trim()))) return null;
  const values = keys.flatMap(k => params.getAll(k)).filter(v => v.trim());
  if (!values.length) return null;
  const grammar = /^(?:what is|what are|what's)\s+(?:(?:a|an|the)\s+)?([^?\r\n]+)\?$/iu;
  if (!values.some(v => grammar.test(v.trim()))) return null;
  if (values.some(v => norm(v) !== norm(values[0]))) return {error:'conflicting_question_parameters'};
  const question = values[0].trim();
  if (question.length > 8000) return {error:'question_too_long'};
  const match = grammar.exec(question);
  if (!match) return null;
  const subject = match[1].trim();
  // Single title definitions only: relation, comparison, current-world and
  // qualified-date questions remain with the existing specialized dispatch.
  if (subject.length > 160 || !/^[\p{L}\p{N}][\p{L}\p{N} '’(),.\-]+$/u.test(subject) ||
      /\b(?:capital of|atomic number of|current|latest|today|now|as of|versus|compared|difference|between|according|in \d{4})\b/iu.test(subject)) return null;
  return {question,subject};
}

const digest = async raw => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),
  b => b.toString(16).padStart(2,'0')).join('');
export function sourceUrl(subject) {
  const url = new URL(API);
  for (const [key,value] of Object.entries({action:'query',format:'json',formatversion:2,titles:subject,redirects:1,
      prop:'extracts|info|revisions|pageprops',explaintext:1,exintro:1,inprop:'url',rvprop:'ids|timestamp',ppprop:'disambiguation'}))
    url.searchParams.set(key,String(value));
  return String(url);
}

export function decodeDefinition(raw,subject) {
  if (typeof raw !== 'string' || raw.length > 100000) throw new Error('invalid_source_size');
  const data = JSON.parse(raw);
  if (data.error) throw new Error('wikipedia_api_error');
  const pages = data.query?.pages;
  if (!Array.isArray(pages) || pages.length !== 1) throw new Error('invalid_source_pages');
  const page = pages[0];
  if (page.missing || page.ns !== 0 || !Number.isSafeInteger(page.pageid) ||
      typeof page.title !== 'string' || typeof page.extract !== 'string' || !page.extract.trim())
    throw new Error('definition_not_found');
  if (Object.hasOwn(page.pageprops || {},'disambiguation') || /\(disambiguation\)$/iu.test(page.title))
    throw new Error('ambiguous_definition');
  // Identity changes must form one explicit API normalization/redirect chain.
  let identity = subject;
  for (const transitions of [data.query.normalized || [],data.query.redirects || []]) {
    if (!Array.isArray(transitions)) throw new Error('invalid_source_identity');
    for (const row of transitions) {
      if (typeof row.from !== 'string' || typeof row.to !== 'string' || norm(row.from) !== norm(identity) || row.tofragment)
        throw new Error('invalid_source_identity');
      identity = row.to;
    }
  }
  if (norm(identity) !== norm(page.title)) throw new Error('mismatched_source_identity');
  const revision = page.revisions?.[0];
  if (!Number.isSafeInteger(revision?.revid) || revision.revid < 1 || !Number.isFinite(Date.parse(revision.timestamp)))
    throw new Error('invalid_source_revision');
  const url = new URL(page.fullurl);
  if (url.protocol !== 'https:' || url.hostname !== 'en.wikipedia.org' ||
      url.pathname !== '/wiki/'+page.title.replace(/ /gu,'_').split('/').map(encodeURIComponent).join('/') || url.search || url.hash)
    throw new Error('invalid_article_url');
  // TextExtracts separates published paragraphs with LF. Keep the complete first
  // paragraph and its literal UTF-16 span; no sentence truncation or rewriting.
  const start = page.extract.length-page.extract.trimStart().length;
  const answer = page.extract.slice(start).split(/\r?\n/u)[0].trimEnd();
  if (answer.length < 25 || answer.length > 12000 || /^=/u.test(answer)) throw new Error('invalid_definition_paragraph');
  return {page,answer,start,end:start+answer.length,revision};
}

export function createDefinitionSource({fetcher=fetch,clock=Date.now,edgeCache=globalThis.caches?.default}={}) {
  const memory = new Map(), pending = new Map();
  let cooldown = 0, queue = Promise.resolve();
  const fresh = stamp => {const age=clock()-Date.parse(stamp);return Number.isFinite(age)&&age>=0&&age<TTL;};
  function remember(url,value) {
    memory.delete(url);memory.set(url,value);
    if (memory.size>64) memory.delete(memory.keys().next().value);
  }
  async function decode(raw,subject,receipt,mode) {
    if (receipt.sha256 !== await digest(raw)) throw new Error('source_hash_mismatch');
    return {...decodeDefinition(raw,subject),receipt,mode};
  }
  async function retrieve(subject,url) {
    if (edgeCache) {
      try {
        const hit = await edgeCache.match(url);
        const receipt = {url,fetched_at:hit?.headers.get('x-qa-fetched-at'),sha256:hit?.headers.get('x-qa-sha256')};
        if (hit?.ok && fresh(receipt.fetched_at)) {
          const value=await decode(await hit.text(),subject,receipt,'edge_cache');remember(url,value);return value;
        }
      } catch (_) { /* Corrupt cache is never evidence. */ }
    }
    if (clock()<cooldown) throw new Error('source_cooldown');
    // Cold source requests are serialized per isolate, with a small courtesy gap.
    const work = queue.then(async () => {
      if (clock()<cooldown) throw new Error('source_cooldown');
      const response=await fetcher(url,{headers:{'User-Agent':UA,'Accept':'application/json'},
        redirect:'manual',signal:AbortSignal.timeout(7000)});
      if (response.status===429 || response.status===503) {
        const header=response.headers.get('retry-after');
        const delay=header&&/^\d+$/u.test(header)?Number(header)*1000:Date.parse(header||'')-clock();
        cooldown=clock()+Math.max(60000,Number.isFinite(delay)?delay:0);
      }
      if (!response.ok) throw new Error('source_http_'+response.status);
      const reader=response.body.getReader();let bytes=0;const chunks=[];
      try {
        while (true) {const {done,value}=await reader.read();if(done)break;bytes+=value.length;
          if(bytes>100000)throw new Error('invalid_source_size');chunks.push(value);}
      } catch (error) {await reader.cancel();throw error;}
      const all=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(all);
      const receipt={url,fetched_at:new Date(clock()).toISOString(),sha256:await digest(raw)};
      const value=await decode(raw,subject,receipt,'network');remember(url,value);
      if (edgeCache) {
        try { // Cloudflare Cache API; zero Workers KV usage.
          await edgeCache.put(url,new Response(raw,{headers:{'content-type':'application/json',
            'cache-control':'public, max-age=1800','x-qa-fetched-at':receipt.fetched_at,'x-qa-sha256':receipt.sha256}}));
        } catch (_) { /* A cache write failure never changes the answer. */ }
      }
      // Finish the courtesy delay while the originating request is still alive.
      // Never leave a timer-backed queue promise pending after returning a body:
      // Workers cannot resolve work owned by an already-ended request.
      await new Promise(resolve=>setTimeout(resolve,250));
      return value;
    });
    queue=work.catch(()=>{});
    return work;
  }
  return {clock,async get(subject) {
    const url=sourceUrl(subject),hit=memory.get(url);
    if(hit&&fresh(hit.receipt.fetched_at))return {...hit,mode:'isolate_cache'};
    if(pending.has(url))return pending.get(url);
    const work=retrieve(subject,url);pending.set(url,work);
    try{return await work;}finally{pending.delete(url);}
  }};
}
const client=createDefinitionSource();
export async function definitionQaRequest(params,api=client) {
  const input=parseDefinitionQuestion(params);
  if(!input)return null;
  const fail=(reason,status=422)=>({status,body:{intent:'QUESTION_ANSWERING_GENERAL',answer:null,
    summary:'No unambiguous sourced definition was established.',error:reason,generated:false,
    verdict:'not_established',citations:[],evidence:[]}});
  if(input.error)return fail(input.error);
  try {
    const source=await api.get(input.subject),page=source.page;
    const permalink='https://en.wikipedia.org/w/index.php?oldid='+source.revision.revid;
    const attribution='Wikipedia contributors; CC BY-SA 4.0. Complete first TextExtracts paragraph quoted without factual rewriting.';
    return {status:200,body:{intent:'QUESTION_ANSWERING_GENERAL',answer:source.answer,
      summary:source.answer+'\n\nSource: '+page.fullurl+'\nAttribution: '+attribution,
      verdict:'source_excerpt',method:'exact_encyclopedia_definition_paragraph',generated:false,
      model:'none (public-source retrieval)',source:page.fullurl,topic:page.title,
      citations:[{url:page.fullurl,permalink,revision_id:source.revision.revid,source_updated_at:source.revision.timestamp,
        authors:'Wikipedia contributors',history_url:page.fullurl+'?action=history',license:'CC BY-SA 4.0',
        license_url:'https://creativecommons.org/licenses/by-sa/4.0/'}],
      evidence:[{quote:source.answer,source_field:'extract',start_utf16:source.start,end_utf16:source.end}],
      source_receipt:source.receipt,source_mode:source.mode,source_live_at_request:source.mode==='network',
      source_cache_max_age_seconds:1800,independently_verified:false,attribution,
      source_scope:'Exact unambiguous single-topic encyclopedia definition; source quotation, not independent adjudication or multi-hop reasoning.',
      as_of:new Date(api.clock()).toISOString()}};
  } catch(error) {
    const reason=String(error.message||error);
    return fail(reason,['definition_not_found','ambiguous_definition','invalid_source_identity','mismatched_source_identity'].includes(reason)?422:503);
  }
}
