// Read licensed source text without invoking the page renderer. No score facts.
const UA='zkasuran-sportwire/16.0 (https://github.com/zkasuran/telegraph-sportwire-miner; zkasuran@gmail.com)';
const memory=new Map(), pending=new Map();
let serial=Promise.resolve(), active=0, nextAt=0, blockedUntil=0;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const RATE_KEY='https://telegraph-sport.margyn.workers.dev/__wiki-rate-v1';

export function sourceURL(input) {
  const url=new URL(input);
  if (url.origin!=='https://en.wikipedia.org' || url.pathname!=='/w/api.php') throw new Error('Unapproved Wikipedia source');
  if (url.searchParams.get('action')==='parse') {
    const prop=(url.searchParams.get('prop')||'').split('|');
    if (!url.searchParams.get('page') || prop.some(p=>!['wikitext','revid'].includes(p))) throw new Error('Unsupported Wikipedia render request');
    return 'https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'query',titles:url.searchParams.get('page'),
      prop:'revisions',rvprop:'ids|content',rvslots:'main',formatversion:'2',format:'json',maxlag:'5'});
  }
  url.searchParams.set('maxlag','5');
  return url.href;
}

export async function wikiSource(input,ttl=300) {
  const url=sourceURL(input), hit=memory.get(url);
  if (hit && Date.now()-hit.at>=0 && Date.now()-hit.at<ttl*1000) return hit;
  if (pending.has(url)) return pending.get(url);
  const task=load(url,ttl);pending.set(url,task);
  try {return await task;} finally {pending.delete(url);}
}
function remember(url,body) {
  if (memory.size>=64) memory.delete(memory.keys().next().value);
  memory.set(url,body);
}
function retryDelay(response) {
  const value=response.headers.get('retry-after');
  const seconds=value && /^\d+(?:\.\d+)?$/.test(value)?Number(value):Math.max(0,(Date.parse(value)-Date.now())/1000);
  return Math.max(60,Number.isFinite(seconds)?seconds:60)*1000;
}
async function rateBlock(cache,response) {
  blockedUntil=Math.max(blockedUntil,Date.now()+retryDelay(response));
  if (cache) {
    try {await cache.put(new Request(RATE_KEY),new Response(JSON.stringify({until:blockedUntil}),
      {headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${Math.ceil((blockedUntil-Date.now())/1000)}`}}));}
    catch { /* Cache API is optional; no KV. */ }
  }
}
async function requestText(url,limit) {
  for(let attempt=0;attempt<2;attempt++) {
    try {
      const response=await fetch(url,{headers:{'User-Agent':UA,'Api-User-Agent':UA,'Accept':'application/json'},signal:AbortSignal.timeout(attempt?4500:6500)});
      if(!response.ok)return {response,text:null};
      const text=await response.text();
      if(text.length>limit)throw new Error('Wikipedia source too large');
      return {response,text};
    } catch(error) {
      // Retry only failed network reads, once after backoff. HTTP errors and
      // API rate-limit/maxlag replies never enter this path. No hedge/fanout.
      if(attempt||!['TimeoutError','AbortError','TypeError'].includes(error.name))throw error;
      await sleep(1000);
    }
  }
}
async function load(url,ttl) {
  const cache=globalThis.caches?.default,key=new Request('https://telegraph-sport.margyn.workers.dev/__wiki-source-v1?url='+encodeURIComponent(url));
  if (cache) {
    try {
      const response=await cache.match(key), body=response?.ok?await response.json():null;
      if (body && Number.isFinite(body.at) && Date.now()-body.at>=0 && Date.now()-body.at<ttl*1000) {remember(url,body);return body;}
      const rate=await cache.match(new Request(RATE_KEY));
      if (rate?.ok) blockedUntil=Math.max(blockedUntil,Number((await rate.json()).until)||0);
    } catch { /* A cached failure cannot prevent a real source read. */ }
  }
  if (blockedUntil>Date.now()) throw new Error('Wikipedia source rate limited; respecting Retry-After across titles');
  if (active>=4) throw new Error('Wikipedia source busy; retry later');
  active++;
  const previous=serial;let unlock;serial=new Promise(resolve=>{unlock=resolve;});
  const queuedAt=Date.now();
  try {
    await previous;
    if (Date.now()-queuedAt>4000) throw new Error('Wikipedia source queue budget exceeded; retry later');
    if (blockedUntil>Date.now()) throw new Error('Wikipedia source rate limited; respecting Retry-After across titles');
    await sleep(Math.max(0,nextAt-Date.now()));
    const source=new URL(url),titles=(source.searchParams.get('titles')||'').split('|');
    const batch=source.searchParams.get('action')==='query'&&source.searchParams.get('prop')==='revisions'&&titles.length>1;
    // One cold attempt (6.5s) and at most one sequential network-read retry
    // (1s backoff, 4.5s bound); source verification and freshness are unchanged.
    const {response,text}=await requestText(url,batch?Math.min(titles.length*700000,4000000):700000);
    nextAt=Date.now()+500;
    if (response.status===429) {await rateBlock(cache,response);throw new Error('Wikipedia source rate limited; no immediate retry');}
    if (response.status===503 && response.headers.get('retry-after')) await rateBlock(cache,response);
    if (!response.ok) throw new Error(`Wikipedia source HTTP ${response.status}; retry deferred`);
    const data=JSON.parse(text);
    if (data.error) {
      if (['ratelimited','maxlag'].includes(data.error.code)) await rateBlock(cache,response);
      throw new Error(`Wikipedia source API ${data.error.code||'error'}; retry deferred`);
    }
    const body={data,at:Date.now()};remember(url,body);
    if (cache) {
      try {await cache.put(key,new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${ttl}`}}));}
      catch { /* Optional Cache API; never KV. */ }
    }
    return body;
  } finally {active--;unlock();}
}

export function pageText(data) {
  const pages=data.query?.pages;
  if (!Array.isArray(pages)||pages.length!==1) return {parse:null};
  const page=pages[0],rev=page.revisions?.[0],slot=rev?.slots?.main;
  if (page.missing || !page.title || !Number.isInteger(rev?.revid) || slot?.contentmodel!=='wikitext' || typeof slot.content!=='string') return {parse:null};
  return {parse:{title:page.title,revid:rev.revid,wikitext:{'*':slot.content}}};
}
export async function wikiJSON(input,ttl=300) {
  const body=await wikiSource(input,ttl);
  return new URL(input).searchParams.get('action')==='parse'?pageText(body.data):body.data;
}

// Fetch a documented revisions batch, including a complete league catalogue.
// Preserve each original single-page shape and fetch age for existing callers.
export async function wikiPages(titles,ttl=300) {
  if (!Array.isArray(titles)||titles.length<1||titles.length>32||new Set(titles).size!==titles.length||titles.some(t=>typeof t!=='string'||!t||t.includes('|'))) throw new Error('Invalid Wikipedia page batch');
  const inputs=titles.map(title=>'https://en.wikipedia.org/w/api.php?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'}));
  const urls=inputs.map(sourceURL),bodies=new Array(titles.length),missing=[];
  const cache=globalThis.caches?.default;
  for (let i=0;i<urls.length;i++) {
    let body=memory.get(urls[i]);
    if (!body&&pending.has(urls[i])) body=await pending.get(urls[i]);
    if ((!body||Date.now()-body.at>=ttl*1000)&&cache) {
      try {const response=await cache.match(new Request('https://telegraph-sport.margyn.workers.dev/__wiki-source-v1?url='+encodeURIComponent(urls[i])));if(response?.ok)body=await response.json();}
      catch { /* Optional Cache API. */ }
    }
    if (body&&Number.isFinite(body.at)&&Date.now()-body.at>=0&&Date.now()-body.at<ttl*1000) {bodies[i]=body;remember(urls[i],body);}
    else missing.push(i);
  }
  if (missing.length===1) bodies[missing[0]]=await wikiSource(inputs[missing[0]],ttl);
  else if (missing.length>=2) {
    const url=new URL(urls[missing[0]]);url.searchParams.set('titles',missing.map(i=>titles[i]).sort().join('|'));
    const batch=await wikiSource(url.href,ttl),pages=batch.data.query?.pages;
    if (!Array.isArray(pages)||pages.length!==missing.length) throw new Error('Wikipedia source batch incomplete');
    // Validate all requested identities and content before caching either log.
    for (const i of missing) {
      const matches=pages.filter(p=>p.title===titles[i]);
      if(matches.length!==1) throw new Error('Wikipedia source batch identity mismatch');
      const body={data:{query:{pages:matches}},at:batch.at};
      if(!pageText(body.data).parse) throw new Error('Wikipedia source batch page unavailable');
      bodies[i]=body;
    }
    for (const i of missing) {
      remember(urls[i],bodies[i]);
      if(cache)try {await cache.put(new Request('https://telegraph-sport.margyn.workers.dev/__wiki-source-v1?url='+encodeURIComponent(urls[i])),new Response(JSON.stringify(bodies[i]),{headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${ttl}`}}));}
      catch { /* Optional Cache API; never KV. */ }
    }
  }
  return bodies;
}
