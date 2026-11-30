// Isolated synthesis route: primary source extracts, never generated scientific prose.
import { topicalFindings } from './synthesis_findings.mjs';
import { primaryMetadata } from './primary_metadata.mjs';
import { researchPresentation, answerPresentation } from './research_presentation.mjs';
import { renderSynthesis } from './synthesis_format.mjs';
import { explicitSynthesisRequest, explicitFindings } from './synthesis_explicit.mjs';
import { sourceCountDirective } from './synthesis_count.mjs';
import { synthesisBrief } from './synthesis_brief.mjs';
import { verifiedCachedAnswer } from './synthesis_cache.mjs';

const UA = 'telegraph-scholar/27.0 (zkasuran; licensed primary-text synthesis; sequential reads)';
const memo = new Map(), verifiedAnswers = new Map();
let next = 0;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function beforeDeadline(promise, deadline) {
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new DOMException('Source read deadline exceeded', 'TimeoutError')),
      Math.max(0, deadline - Date.now()));
  });
  try { return await Promise.race([promise, expired]); }
  finally { clearTimeout(timer); }
}

export const sourceText = value => String(value ?? '')
  .replace(/<\/?[a-z][a-z0-9:_-]*(?:\s[^>]*?)?\/?>/gi, ' ')
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, k) => ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()])
  .replace(/&#(x[\da-f]+|\d+);/gi, (m, n) => {
    const cp = n[0].toLowerCase()==='x' ? parseInt(n.slice(1),16) : Number(n);
    return cp<=0x10ffff && !(cp>=0xd800 && cp<=0xdfff) ? String.fromCodePoint(cp) : m;
  }).replace(/\s+/g, ' ').trim();

async function read(url, reads, ttl=60000, format='json', options={}) {
  const budgetError = () => {
    const error = new DOMException('Source request budget exhausted', 'TimeoutError');
    reads.push({url,error:error.name,stage:'request_budget',fetched_at:new Date().toISOString()});
    return error;
  };
  if (options.deadline && Date.now() >= options.deadline) throw budgetError();
  // Discovery has a title/abstract fallback and primary checks have remaining
  // candidates. Retrying one failed endpoint must not consume the whole request.
  // A transient candidate failure should allow another qualifying source, not
  // consume two full timeouts on the same unavailable endpoint.
  const attempts = options.attempts === 2 ? 2 : 1;
  const key = format+':'+url, hit = memo.get(key);
  if (hit && Date.now()-hit.at<ttl) {
    reads.push({url,status:200,fetched_at:hit.fetched_at,cache_hit:true}); return hit.value;
  }
  const cache = globalThis.caches?.default;
   const cacheKey = new Request('https://telegraph-scholar.margyn.workers.dev/__synthesis_source_v28?'+
    new URLSearchParams({url,format}));
  if (cache) {
    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const saved = await cached.json(), age = Date.now()-Date.parse(saved.fetched_at);
        if (age >= 0 && age < ttl && saved.url === url && saved.format === format) {
          memo.set(key,{value:saved.value,at:Date.parse(saved.fetched_at),fetched_at:saved.fetched_at});
          reads.push({...saved.receipt,cache_hit:true,cache_layer:'edge_source',cache_age_seconds:Math.floor(age/1000)});
          return saved.value;
        }
      }
    } catch (_) { /* Cache availability never substitutes for a completed read. */ }
  }
  // Only completed values are shared between requests. Each retrieval already
  // awaits its sources sequentially. A request disconnected by its caller must
  // not leave a pending Promise in an isolate-wide queue for later callers.
  try {
    const second = memo.get(key);
    if (second && Date.now()-second.at<ttl) {
      reads.push({url,status:200,fetched_at:second.fetched_at,cache_hit:true}); return second.value;
    }
    for (let attempt=0; attempt<attempts; attempt++) {
      const wait=Math.max(0,next-Date.now());
      next=Date.now()+wait+300;
      if (options.deadline && Date.now()+wait >= options.deadline) throw budgetError();
      await pause(wait);
      if (options.deadline && Date.now() >= options.deadline) throw budgetError();
      const at = new Date().toISOString(), started = Date.now();
      let r;
      // Fresh paired captures show successful Europe PMC searches taking 6-14s.
      // A fixed 6s abort caused four retries without ever receiving a record.
      const source_timeout = options.timeout_ms || (new URL(url).origin === 'https://www.ebi.ac.uk' ? 15000 : 6000);
      const timeout_ms = options.deadline ? Math.max(1,Math.min(source_timeout,options.deadline-Date.now())) : source_timeout;
      const deadline = started + timeout_ms;
      try { r = await beforeDeadline(fetch(url,{headers:{'User-Agent':UA,Accept:format==='json'?'application/json':'application/xml'},signal:AbortSignal.timeout(timeout_ms)}), deadline); }
      catch (error) {
        reads.push({url,error:error.name,fetched_at:at,attempt});
        if (attempt+1<attempts) {await pause(700);continue;} throw error;
      }
      const receipt = {url,status:r.status,fetched_at:at,cache_hit:false,attempt}; reads.push(receipt);
      next = Math.max(next,Date.now()+300);
      if (!r.ok) {
        r.body?.cancel().catch(() => {});
        // Never amplify rate limiting. Only one bounded transient-server retry.
        if (attempt+1<attempts && [500,502,503,504].includes(r.status)) {await pause(700);continue;}
        throw new Error('Source HTTP '+r.status);
      }
      let value;
      try {
        if (format==='xml-prefix') {
          // A real CC-BY article (PMC9284784.2) has ~85 KiB of article-meta.
          // Keep a finite stream bound, but do not reject complete metadata just
          // because a large author/affiliation block exceeds the old 64 KiB cap.
          const details = await beforeDeadline(primaryMetadata(r, 131072), deadline); value=details.text;
          const {text:ignored,...metadata}=details; Object.assign(receipt,metadata);
        } else value = await beforeDeadline(format==='text' ? r.text() : r.json(), deadline);
      } catch (error) {
        // A successful header is not a completed source read. The same bounded
        // signal covers the body; retry its transient timeout only once.
        Object.assign(receipt,{error:error.name,stage:'response_body',elapsed_ms:Date.now()-started});
        try {r.body?.cancel().catch(() => {});} catch (_) { /* Already closed/locked. */ }
        if (attempt+1<attempts && ['TimeoutError','AbortError'].includes(error.name)) {await pause(700);continue;}
        throw error;
      }
      if (format==='text' && new TextEncoder().encode(value).length>1048576) throw new Error('Source listing too large');
      receipt.elapsed_ms = Date.now()-started;
      memo.set(key,{value,at:Date.now(),fetched_at:at});
      if (memo.size>64) memo.delete(memo.keys().next().value);
      if (cache) {
        try {
          await cache.put(cacheKey,new Response(JSON.stringify({url,format,value,fetched_at:at,receipt}),
            {headers:{'content-type':'application/json','cache-control':'public, max-age='+Math.ceil(Math.min(ttl,3600000)/1000)}}));
        } catch (_) { /* Edge HTTP cache only; no Workers KV binding or writes. */ }
      }
      return value;
    }
  } finally {next=Math.max(next,Date.now()+300);}
}

export function synthesisRequest(raw) {
  const question = String(raw ?? '').normalize('NFC').replace(/\s+/g,' ').trim();
  if (!question || /^(?:\{.*\}|:?(?:question|query|topic|q))$/i.test(question)) throw new TypeError('Supply the actual research question.');
  if (new TextEncoder().encode(question).length>2048) throw new TypeError('Research question exceeds 2048 UTF-8 bytes.');
  // Consume only a complete generic synthesis instruction. Qualifiers such as
  // clinical, randomized or latest before the operation remain retrieval terms.
  // "Newest research on X" is a recency instruction, not a requirement that
  // articles contain the word "newest". Normalize only this complete preamble;
  // literal scientific topic phrases (e.g. newest-generation vaccines) survive.
  const newestPreamble = question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?newest\s+(?:(?:research|scientific)\s+)?(?:evidence|research|literature|studies|findings)\s+(?:on|about|for)\s+/i);
  const generic = question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?(?:(?:research|scientific)\s+)?(?:evidence|research|literature|studies|findings)\s+(?:on|about|for)|(?:give|provide)\s+(?:me\s+)?(?:a\s+(?:synthesis|summary)|an\s+overview)\s+of\s+(?:the\s+)?(?:(?:research|scientific)\s+)?(?:evidence|research|literature|studies|findings)\s+(?:on|about|for)|(?:give|provide)\s+(?:me\s+)?an?\s+(?:research|evidence)\s+(?:synthesis|summary|overview)\s+(?:on|about|of))\s+/i);
  // The registered whole-question contract explicitly advertises "what is
  // known about X". Here "known" is the request operation, not an article
  // keyword. Consume only that complete prefix; "known" in the subject,
  // populations, outcomes, dates and every other qualifier remain untouched.
  const knowledgePreamble = question.match(/^(?:please\s+)?what\s+is\s+known\s+about(?:\s+|$)/i);
  const match = newestPreamble || generic || knowledgePreamble || question.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|(?:give|provide)\s+(?:a\s+)?(?:synthesis|overview|summary)\s+of)\s+(?:(?:the\s+)?(?:research|scientific)\s+)?(?:(?:evidence|research|literature|studies)\s+(?:on|about|for)\s+)?/i);
  let retrieval_question = match ? question.slice(match[0].length).trim() : question;
  if (!retrieval_question) throw new TypeError('Supply the subject after the synthesis instruction.');
  // Only a supported preamble is removed; populations, outcomes and dates survive.
  retrieval_question = 'What does research evidence say about '+(newestPreamble ? 'latest ' : '')+retrieval_question;
  // Each existing grammar requires a complete, delimited presentation suffix.
  // Alternate them so citation and format requests compose in either order.
  // Nothing scientific is removed by this loop; original text is retained.
  const answer_instructions = []; let cite_sources = false, requested_source_count = null;
  const source_count_instructions = [];
  for (let n=0; n<8; n++) {
    const citation = researchPresentation(retrieval_question);
    const format = answerPresentation(citation.retrieval_question);
    const count = sourceCountDirective(format.retrieval_question);
    if (count.requested_source_count !== null) {
      if (requested_source_count !== null && requested_source_count !== count.requested_source_count)
        throw new TypeError('Conflicting source counts; no requested count was discarded.');
      requested_source_count = count.requested_source_count;
      source_count_instructions.unshift(count.source_count_instruction);
    }
    cite_sources ||= citation.cite_sources;
    answer_instructions.unshift(...format.answer_instructions);
    if (count.retrieval_question === retrieval_question) break;
    retrieval_question = count.retrieval_question;
  }
  const explicit_sources = explicitSynthesisRequest(question);
  return {question,retrieval_question,
    ...(requested_source_count !== null ? {requested_source_count,source_count_instructions} : {}),
    ...(match ? {synthesis_preamble:match[0].trim()} : {}),
    ...(explicit_sources ? {explicit_sources} : {}),
    answer_instructions:explicit_sources?.answer_instructions || answer_instructions,
    cite_sources:explicit_sources ? explicit_sources.cite_sources : cite_sources};
}

function envelope(question, fields, reads, credits) {
  return {...fields,question,source_reads:reads,as_of:new Date().toISOString(),attribution:credits.join(' ')};
}

function briefFrom(quote) {
  // A complete source sentence only. Never abbreviate an effect or drop a qualifier.
  const sentence = sourceText(quote).split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .find(s => [...s].length<=80 && /[.!?]["')]*$/.test(s));
  return sentence || 'These source-specific findings do not establish a general consensus.';
}

async function retrieve(parsed, reads=[]) {
  const deadline = Date.now()+21000;
  const scopedRead = (url, logs, ttl, format, options={}) => read(url, logs, ttl, format, {...options,deadline});
  const context={read:scopedRead,text:sourceText,envelope,briefFrom,requested_source_count:parsed.requested_source_count,deadline};
  const found=parsed.explicit_sources ? await explicitFindings(parsed,reads,context) :
    await topicalFindings(parsed.retrieval_question,reads,context);
  if (!found?.studies?.length) {
    const error=new Error('No relevant licensed primary article passed the bounded source checks; no answer was invented.');
    error.reads=reads;throw error;
  }
  // An unavailable second index must remain a source failure, not "verified" evidence.
  const studies=found.studies.filter(p=>found.verification.some(v=>v.doi===p.doi && v.doi_agrees && v.title_agrees && v.year_agrees));
  if (parsed.requested_source_count !== undefined && studies.length !== parsed.requested_source_count) {
    const error = new Error('Only '+studies.length+' independently corroborated primary articles passed the bounded checks; '+parsed.requested_source_count+' were requested. No count was fabricated or source requirement relaxed.');
    error.reads = reads; throw error;
  }
  if (!studies.length) {const error=new Error('Independent bibliographic corroboration failed.');error.reads=reads;throw error;}
  const findings=studies.map((p,i)=>({...p,id:i+1}));
  const sources=[...new Set(findings.map(p=>p.url))];
  const limitations=['Source-specific extracted findings, not a pooled effect, established consensus or exhaustive systematic review.',
    'Crossref corroborates bibliographic identity; it is not independent experimental replication.'];
  if (findings.length<2) limitations.push('Only one qualifying article was verified within this bounded search.');
  const answer=renderSynthesis(findings,limitations,parsed.answer_instructions);
  const briefFields=synthesisBrief(findings,sourceText,parsed.explicit_sources ? '' : parsed.retrieval_question);
  return {...found,intent:'RESEARCH_SYNTHESIS_GENERAL',question:parsed.question,
    answer,summary:answer,...briefFields,
    source_count:sources.length,sources_used:sources.length,sources,findings,studies:findings,
    finding:findings[0],works:findings.map(p=>({title:p.title,year:p.year,doi:p.doi,authors:p.authors})),
    citations:findings.map(p=>({id:p.id,title:p.title,authors:p.authors,year:p.year,url:p.url,
      licence:p.licence,permission_text:p.permission_text,primary_url:p.primary_url})),
    readings:findings.map(p=>`[${p.id}] ${p.title}: ${p.url}`).join('\n'),
    wikipedia:null,confidence:null,limitations,request_interpretation:parsed,
    synthesis_cache:{hit:false,age_seconds:0,max_age_seconds:300},
    source:'Europe PMC discovery; NLM PMC primary articles; Crossref bibliographic corroboration'};
}

export async function researchSynthesis(raw) {
  const parsed=synthesisRequest(raw), version=parsed.explicit_sources?.dois ? 'v59' : 'v56', key='answer:'+version+':'+parsed.question;
  const hit=memo.get(key);
  const isolated=verifiedCachedAnswer(hit?.value,parsed,300,'isolate_answer');
  if (isolated) return isolated;
  const cache=globalThis.caches?.default;
  const fallbackKey=new Request('https://telegraph-scholar.margyn.workers.dev/__synthesis_verified_fallback_'+version+'?'+
    new URLSearchParams({question:parsed.question}));
  // A fresh isolate should reuse a completed, verified answer before repeating
  // origin work. Age remains tied to original capture, never this cache read.
  if(cache){
    try{
      const response=await beforeDeadline(cache.match(fallbackKey),Date.now()+500);
      const saved=response?await beforeDeadline(response.json(),Date.now()+500):null;
      const reused=verifiedCachedAnswer(saved,parsed,300,'edge_answer');
      if(reused){
        memo.set(key,{value:saved,at:Date.parse(saved.as_of)});
        if(memo.size>64)memo.delete(memo.keys().next().value);
        verifiedAnswers.set(key,saved);
        if(verifiedAnswers.size>32)verifiedAnswers.delete(verifiedAnswers.keys().next().value);
        return reused;
      }
    }catch(_){/* Missing, invalid, expired or unavailable cache: retrieve normally. */}
  }
  const attemptReads=[];
  const bounded=beforeDeadline(retrieve(parsed,attemptReads),Date.now()+22000).catch(error=>{
    if(error.name==='TimeoutError' && !error.reads) error.reads=[...attemptReads,
      {error:'TimeoutError',stage:'whole_retrieval_deadline',fetched_at:new Date().toISOString(),timeout_ms:22000}];
    throw error;
  });
  const job=bounded.then(async value=>{
    // Keep an independently verified answer for a short source outage. The
    // capture timestamp is never refreshed by a read, and no KV is involved.
    if(cache){
      try{await beforeDeadline(cache.put(fallbackKey,new Response(JSON.stringify(value),{
        headers:{'content-type':'application/json','cache-control':'public, max-age=1800'}})),Date.now()+1000);}
      catch(_){/* A failed fallback write never changes a fresh source answer. */}
    }
    verifiedAnswers.set(key,value);
    if(verifiedAnswers.size>32)verifiedAnswers.delete(verifiedAnswers.keys().next().value);
    memo.set(key,{value,at:Date.parse(value.as_of)});
    if (memo.size>64) memo.delete(memo.keys().next().value);
    return value;
  }).catch(async error=>{
    // A completed no-match or a changed scientific/permission constraint is not
    // a source outage. Only actually recorded network/transient source failures
    // allow reuse, with identical original request and explicit old as-of time.
    const failed=error.reads || [];
    const unavailable=failed.some(r=>['TimeoutError','AbortError','TypeError'].includes(r.error) ||
      [429,500,502,503,504].includes(r.status));
    if(unavailable){
      try{
        let saved=verifiedAnswers.get(key);
        if(!saved && cache){
          const response=await beforeDeadline(cache.match(fallbackKey),Date.now()+1000);
          saved=response?await beforeDeadline(response.json(),Date.now()+1000):null;
        }
        const age=saved?(Date.now()-Date.parse(saved.as_of))/1000:NaN;
        const valid=saved?.question===parsed.question && age>=0 && age<1800 &&
          saved.as_of.slice(0,10)===new Date().toISOString().slice(0,10) && saved.studies?.length &&
          saved.studies.every(p=>saved.verification?.some(v=>v.doi===p.doi && v.doi_agrees && v.title_agrees && v.year_agrees));
        if(valid){
          const disclosure='Source retrieval is temporarily unavailable. Returning previously verified primary findings captured at '+
            saved.as_of+' ('+Math.floor(age)+' seconds old); no current source verification is claimed.';
          return {...saved,answer:saved.answer+'\n\n'+disclosure,summary:saved.summary+'\n\n'+disclosure,
            limitations:[...saved.limitations,disclosure],
            source_fallback:{used:true,captured_at:saved.as_of,age_seconds:Math.floor(age),max_age_seconds:1800,
              reason:'Observed source/retrieval timeout or transient failure',failed_source_reads:failed},
            synthesis_cache:{hit:true,age_seconds:Math.floor(age),max_age_seconds:1800,fallback:true}};
        }
      }catch(_){/* No usable verified fallback: preserve the actual failure. */}
    }
    throw error;
  });
  return job;
}
