// WDI observations are source data, never forecasts or model-generated estimates.
import { requestedPeriod, monthlyAnswer } from './monthly.mjs';
import { countryNames } from './country-names.mjs';
export const VERSION = 'macro-observation-v4';
const WB = 'https://api.worldbank.org/v2';
const INTENT = 'MACRO_ECONOMIC_INDICATOR_GENERAL';
const CPI_LEVEL='FP.CPI.TOTL', CPI_RATE='FP.CPI.TOTL.ZG';
const CPI_UNIT='index (2010 = 100)';
const CPI_BASE=/\b((?:19|20)\d{2})\s*[:=]\s*100\b/g;
const REAL_GDP='NY.GDP.MKTP.KD', REAL_PER_CAPITA='NY.GDP.PCAP.KD';
const GDP_UNITS=/\b(?:constant|current)\s+(?:(\d{4})\s+)?(?:U\.?S\.?\s*(?:\$|dollars?\b)|USD\b)/gi;
const REAL_TITLE={ [REAL_GDP]:'GDP (constant 2015 US$)', [REAL_PER_CAPITA]:'GDP per capita (constant 2015 US$)' };
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim().replace(/^the /, '');
const escapeRE = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const seriesToken=(code,flags='i')=>new RegExp(`(?<![A-Z0-9.])${escapeRE(code)}(?![A-Z0-9]|\\.[A-Z0-9])`,flags);
const aliases = {'united states of america':'USA',usa:'USA',america:'USA',uk:'GBR',britain:'GBR',
  'south korea':'KOR','north korea':'PRK',russia:'RUS',turkey:'TUR',vietnam:'VNM',iran:'IRN',
  'euro area':'EMU',eurozone:'EMU','european union':'EUU',world:'WLD'};
const definitions = [
  [/gdp\s*per\s*cap|per\s*capita/, 'NY.GDP.PCAP.CD', 'current US dollars'],
  [/gdp\s*growth|economic\s*growth|growth\s*rate/, 'NY.GDP.MKTP.KD.ZG', 'percent'],
  [/\bgdp\b|gross\s*domestic/, 'NY.GDP.MKTP.CD', 'current US dollars'],
  [/unemploy|\bunemp\b/, 'SL.UEM.TOTL.ZS', 'percent'],
  [/populat/, 'SP.POP.TOTL', 'people'],
  [/debt/, 'GC.DOD.TOTL.GD.ZS', 'percent'],
  [/current\s*account/, 'BN.CAB.XOKA.GD.ZS', 'percent'],
  [/real\s*interest/, 'FR.INR.RINR', 'percent'],
  [/inflation|cpi|consumer\s*price|prices/, 'FP.CPI.TOTL.ZG', 'percent'],
];
const memory = new Map(), pending = new Map();
const namedCountries = new Map();
for (const [name, id] of Object.entries(countryNames)) {
  const key = norm(name);
  if (!namedCountries.has(key)) namedCountries.set(key, new Set());
  namedCountries.get(key).add(id);
}
let blsBlockedUntil=0;

async function source(url, ttl, origin, ctx, valid) {
  const now = Date.now(), cached = memory.get(url);
  if (cached && now >= cached.at && now-cached.at < ttl*1000) return {...cached, cache_hit:true};
  if (pending.has(url)) return pending.get(url);
  const work = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request(origin+'/_macro_source?url='+encodeURIComponent(url));
    if (cache) {
      try {
        const stored = await cache.match(key);
        if (stored) {
          const snapshot = await stored.json();
          if (Number.isFinite(snapshot.at) && now >= snapshot.at && now-snapshot.at < ttl*1000 && valid(snapshot.data)) {
            remember(url, snapshot); return {...snapshot,cache_hit:true};
          }
        }
      } catch { /* A cache failure never replaces the source. */ }
    }
    const isBls=new URL(url).hostname==='api.bls.gov';
    const quotaKey=new Request(origin+'/_macro_bls_quota');
    if (isBls) {
      if (cache && blsBlockedUntil<=now) {
        try { const blocked=await cache.match(quotaKey);if(blocked)blsBlockedUntil=Number((await blocked.json()).until)||0; } catch {}
      }
      if (blsBlockedUntil>now) throw new Error('upstream_daily_quota');
    }
    for (let attempt=0; attempt<2; attempt++) {
      try {
        const r = await fetch(url, {headers:{accept:'application/json',
          'User-Agent':'Telegraph-S2-zkasuran-macro/4.0 (attributed public statistical observations)'},
          signal:AbortSignal.timeout(new URL(url).hostname==='api.worldbank.org'?8000:4500)});
        if (!r.ok) {
          if ((r.status===429 || r.status>=500) && !attempt) {
            await new Promise(resolve=>setTimeout(resolve,1000)); continue;
          }
          throw new Error('upstream_http_'+r.status);
        }
        const data=await r.json();
        if (!valid(data)) {
          const e=new Error('invalid_source_response');
          if (new URL(url).hostname==='api.bls.gov') e.sourceDetail={upstream_status:data.status||null,
            upstream_messages:Array.isArray(data.message)?data.message.map(s=>String(s).slice(0,300)):[]};
          if (isBls && e.sourceDetail.upstream_messages.some(s=>/daily threshold/i.test(s))) {
            blsBlockedUntil=new Date(new Date().toISOString().slice(0,10)+'T00:00:00Z').getTime()+86400000;
            if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(quotaKey,new Response(JSON.stringify({until:blsBlockedUntil}),
              {headers:{'content-type':'application/json','cache-control':'public, max-age='+Math.ceil((blsBlockedUntil-Date.now())/1000)}})).catch(()=>{}));
          }
          throw e;
        }
        const snapshot={data,at:Date.now(),fetched_at:new Date().toISOString()};
        remember(url,snapshot);
        if (cache && ctx?.waitUntil) ctx.waitUntil(cache.put(key,new Response(JSON.stringify(snapshot),
          {headers:{'content-type':'application/json','cache-control':'public, max-age='+ttl}})).catch(()=>{}));
        return {...snapshot,cache_hit:false};
      } catch (error) {
        if (attempt || /upstream_http_(?:4\d\d)|invalid_source/.test(error.message)) throw error;
        await new Promise(resolve=>setTimeout(resolve,1000));
      }
    }
    throw new Error('upstream_unavailable');
  })();
  pending.set(url,work);
  try { return await work; } finally { pending.delete(url); }
}
function remember(url,snapshot) {
  memory.delete(url); memory.set(url,snapshot);
  while (memory.size>128) memory.delete(memory.keys().next().value);
}
function requestedIndicator(text) {
  const token=seriesToken;
  const total=token(REAL_GDP).test(text), capita=token(REAL_PER_CAPITA).test(text);
  const units=[...text.matchAll(GDP_UNITS)], dollars=units.filter(m=>/^constant\b/i.test(m[0]));
  const gdp=/\b(?:gdp|gross domestic product)\b/i.test(text);
  if (total || capita || (gdp && dollars.length)) {
    const perPerson=/\bper\s+capita\b/i.test(text);
    if ((total && (capita || perPerson)) || definitions.some(([,code])=>token(code).test(text)) || token(CPI_LEVEL).test(text) ||
        /\b(?:growth|inflation|unemployment|current|nominal|cpi)\b/i.test(text)) throw new Error('conflicting_indicator');
    if (dollars.some(m=>m[1] && m[1]!=='2015') ||
        /\b(?:ppp|purchasing power parity|international dollars?|local currency|rebased?|forecast|projected)\b|%/i.test(text)) throw new Error('unsupported_definition');
    return [null,capita || perPerson ? REAL_PER_CAPITA : REAL_GDP,'constant 2015 US dollars'];
  }
  if (gdp && /\b(?:constant|ppp|purchasing power parity|local currency)\b/i.test(text)) throw new Error('unsupported_definition');
  const levelCode=token(CPI_LEVEL), rateCode=token(CPI_RATE);
  const explicitLevel=levelCode.test(text), explicitRate=rateCode.test(text);
  const words=norm(text.replace(rateCode,' ').replace(levelCode,' '));
  if (/\bfp\.cpi\.[a-z0-9]/i.test(words)) throw new Error('unsupported_indicator');
  const namedIndex=/\b(?:consumer price index|cpi)\b/i.test(words);
  const knownChange=/\b(?:inflation|deflation|year[ -]over[ -]year|annual(?:ized)?(?: percentage)? change)\b|annual\s*%/i.test(words);
  if (explicitLevel || explicitRate || namedIndex) {
    const bases=[...text.matchAll(CPI_BASE)].map(m=>m[1]);
    const level=explicitLevel || (namedIndex && !explicitRate && !knownChange);
    const rate=explicitRate || knownChange;
    if (level && rate || definitions.slice(0,-1).some(([re,code])=>re.test(words)||token(code).test(words))) throw new Error('conflicting_indicator');
    if (bases.some(v=>v!=='2010') || (bases.length && rate) || /\b(?:rebased?|forecast|projected|annualized)\b/i.test(words)) throw new Error('unsupported_definition');
    return level ? [null,CPI_LEVEL,CPI_UNIT] : definitions.at(-1);
  }
  let found=definitions.filter(([re,code])=>re.test(norm(text)) || token(code).test(text));
  if (found.some(([,code])=>['NY.GDP.PCAP.CD','NY.GDP.MKTP.KD.ZG'].includes(code))) found=found.filter(([,code])=>code!=='NY.GDP.MKTP.CD');
  if (found.length>1) throw new Error('conflicting_indicator');
  return found[0]||(!text?definitions[8]:null);
}
function requestedYear(explicit,text) {
  const years=[...new Set(text.match(/\b(?:19\d{2}|20\d{2}|2100)\b/g)||[])];
  if (/\blast year\b/i.test(text)) years.push(String(new Date().getUTCFullYear()-1));
  if (/\bthis year\b/i.test(text)) years.push(String(new Date().getUTCFullYear()));
  if (explicit!==null) {
    if (!/^\d{4}$/.test(explicit)) throw new Error('invalid_year');
    years.push(explicit);
  }
  const unique=[...new Set(years)];
  if (unique.length>1) throw new Error('conflicting_years');
  if (unique.length && (Number(unique[0])<1960 || Number(unique[0])>2100)) throw new Error('invalid_year');
  return unique[0]||null;
}
function resolveCountry(explicit,text,rows) {
  if (explicit) {
    const input=norm(explicit), alias=aliases[input], published=namedCountries.get(input);
    const found=rows.filter(r=>[r.name,r.id,r.iso2Code].some(s=>norm(s)===input)||r.id===alias||published?.has(r.id));
    if (found.length!==1) throw new Error('invalid_country');
    return found[0];
  }
  const names=[];
  for (const row of rows) {
    for (const name of new Set([norm(row.name),...Object.keys(aliases).filter(a=>aliases[a]===row.id),
      ...[...namedCountries].filter(([,ids])=>ids.has(row.id)).map(([name])=>name)])) {
      const re=new RegExp('(^|[^a-z])'+escapeRE(name)+'([^a-z]|$)','g');
      for (const match of norm(text).matchAll(re)) names.push({row,start:match.index+match[1].length,end:match.index+match[1].length+name.length});
    }
  }
  const ids=new Set(names.filter(n=>!names.some(o=>o!==n && o.start<=n.start && o.end>=n.end && o.end-o.start>n.end-n.start)).map(n=>n.row.id));
  // ISO codes are explicit uppercase tokens; never uppercase ordinary prose words.
  for (const row of rows) {
    if ([row.id,row.iso2Code].filter(Boolean).some(code=>new RegExp('(^|[^A-Za-z])'+escapeRE(code)+'([^A-Za-z]|$)').test(text))) ids.add(row.id);
  }
  if (ids.size!==1) throw new Error(ids.size?'ambiguous_country':'country_required');
  return rows.find(r=>r.id===[...ids][0]);
}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{
  'content-type':'application/json; charset=utf-8','cache-control':'no-store',
  'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS',
  'x-content-type-options':'nosniff','x-macro-version':VERSION}});
function refusal(code,fields={}) {
  const messages={invalid_year:'Year must be an integer from 1960 through 2100.',conflicting_years:'Specify a single consistent observation year.',
    invalid_country:'The country is not recognised in the World Bank catalog; no other country was substituted.',
    ambiguous_country:'The question names multiple countries; specify one country.',country_required:'Specify the country to query.',
    unsupported_indicator:'The requested indicator is not supported; no different series was substituted.',
    future_year:'No historical observation is asserted for a future year; this endpoint does not forecast.',
    unsupported_period:'The requested frequency is unsupported; no annual, monthly or quarterly substitute was asserted.',
    invalid_period:'Period must be a year, YYYY-MM, or latest.',
    conflicting_period:'Specify one consistent observation period and frequency.',
    period_required:'Specify a month and year for a historical monthly request; no annual value was substituted.',
    future_period:'No observation is asserted for a future month.',
    conflicting_indicator:'The parameters or question name different indicators; specify one indicator.',
    conflicting_country:'The country parameter and question disagree; no country was substituted.',
    unsupported_definition:'The requested population, adjustment or source definition is unsupported; no total rate was substituted.',
    unsupported_monthly_country:'No licensed monthly source is configured for this country; no annual value was substituted.',
    not_available:'The requested source observation is unavailable; no period or value was substituted.',
    invalid_params:'The request parameters are invalid, duplicated or unresolved.',
    source_unavailable:'The statistical source could not be verified right now; no value is asserted.'};
  const answer=messages[code]||messages.source_unavailable;
  return {intent:INTENT,status:code,verdict:'not_available',rate_pct:null,value:null,year:null,
    frequency:'annual',summary:answer,answer,confidence:0,version:VERSION,...fields,as_of:new Date().toISOString()};
}
export async function macroRequest(request,ctx) {
  const url=new URL(request.url),q=url.searchParams;
  if (request.method==='OPTIONS') return json({intent:INTENT,status:'ready',version:VERSION});
  if (request.method!=='GET') return json(refusal('invalid_params'),405);
  let fields={};
  try {
    if (request.url.length>4096 || [...q].length>16 || [...new Set(q.keys())].some(k=>q.getAll(k).length>1)) throw new Error('invalid_params');
    const allowed=new Set(['question','query','q','indicator','economic_indicator','metric','country','year','period','date','frequency','format']);
    if ([...q.keys()].some(k=>!allowed.has(k)) || (q.has('format') && q.get('format')!=='json')) throw new Error('invalid_params');
    const pathText=url.pathname.startsWith('/macro/')?decodeURIComponent(url.pathname.slice(7)):'';
    const text=[pathText,...['question','query','q','indicator','economic_indicator','metric'].map(k=>q.get(k)||'')].filter(Boolean).join(' ');
    if (/[{}]|%7b|%7d/i.test(text+' '+(q.get('country')||''))) throw new Error('invalid_params');
    const definition=requestedIndicator(text);
    if (!definition) throw new Error('unsupported_indicator');
    const [,code,unit]=definition;
    const hasGdpUnits=Object.hasOwn(REAL_TITLE,code)||['NY.GDP.MKTP.CD','NY.GDP.PCAP.CD'].includes(code);
    const observationText=code===CPI_LEVEL?text.replace(CPI_BASE,' '):hasGdpUnits?text.replace(GDP_UNITS,' '):text;
    const year=requestedYear(q.get('year'),observationText+' '+(q.get('period')||'')+' '+(q.get('date')||''));
    const scope=requestedPeriod(q,text,year);
    fields={requested_year:year,indicator_code:code,unit};
    if (scope.monthly) fields={...fields,frequency:'monthly',requested_period:scope.period};
    if (year && Number(year)>new Date().getUTCFullYear()) throw new Error('future_year');
    if (/\byouth\b|\bfemale\b|\bmale\b|\bwomen\b|\bmen\b|\bunder\s+\d|\bnot seasonally adjusted\b|\bunadjusted\b|\bU[- ]?6\b/i.test(text)) throw new Error('unsupported_definition');
    if (scope.monthly && (code!=='SL.UEM.TOTL.ZS' || /world bank|SL\.UEM\.TOTL\.ZS|mode(?:led|lled)\s+ILO/i.test(text))) throw new Error('unsupported_definition');
    if (!scope.monthly && /\bseasonally adjusted\b|\bnational estimate\b|\bBLS\b|\bEurostat\b|\bU[- ]?3\b/i.test(text)) throw new Error('unsupported_definition');
    const countryText=q.get('country')||(!text?'US':null);
    const catalog=await source(WB+'/country?format=json&per_page=400',86400,url.origin,ctx,
      d=>Array.isArray(d?.[1]) && d[1].length>200 && Number(d[0]?.pages)===1);
    const countryQuestion=[CPI_RATE,CPI_LEVEL,REAL_GDP,REAL_PER_CAPITA,...definitions.map(([,code])=>code)]
      .reduce((s,code)=>s.replace(seriesToken(code,'gi'),' '),observationText).replace(/\bworld bank\b/gi,'');
    const c=resolveCountry(countryText,countryQuestion,catalog.data[1]);
    if (countryText) {
      try {
        const fromQuestion=resolveCountry(null,countryQuestion,catalog.data[1]);
        if (fromQuestion.id!==c.id) throw new Error('conflicting_country');
      } catch(e) { if (e.message!=='country_required') throw e; }
    }
    fields={...fields,country:c.name,country_code:c.id};
    if (scope.monthly) {
      const result=await monthlyAnswer(c,scope.period,source,url.origin,ctx);
      if (result.unavailable) return json(refusal('not_available',{...fields,...result.fields}));
      return json({...fields,intent:INTENT,...result,version:VERSION,as_of:new Date().toISOString()});
    }
    // One complete country/series snapshot serves every requested year. Refresh it
    // regularly: historical WDI observations are revisable, never immutable facts.
    const countrySnapshot=code==='SL.UEM.TOTL.ZS';
    const params=countrySnapshot?
      new URLSearchParams({format:'json',date:'1960:'+new Date().getUTCFullYear(),per_page:'1000'}):
      new URLSearchParams({format:'json',source:'2',per_page:'10'});
    if (!countrySnapshot) { if (year) params.set('date',year); else params.set('mrnev','5'); }
    const sourceUrl=WB+'/country/'+encodeURIComponent(countrySnapshot?(c.iso2Code||c.id):c.id)+'/indicator/'+code+'?'+params;
    fields.source_url=sourceUrl;
    const snapshot=await source(sourceUrl,countrySnapshot?900:300,url.origin,ctx,
      d=>Array.isArray(d) && String(d[0]?.sourceid)==='2' && Number(d[0]?.pages)===1 &&
         (Array.isArray(d[1]) || d[1]===null));
    const rows=(snapshot.data[1]||[]).filter(o=>o?.indicator?.id===code && o.countryiso3code===c.id &&
      typeof o.value==='number' && Number.isFinite(o.value) && /^\d{4}$/.test(o.date) && (!year || o.date===year))
      .sort((a,b)=>Number(b.date)-Number(a.date));
    const o=rows[0];
    if (!o) return json(refusal('not_available',fields));
    if (code==='SL.UEM.TOTL.ZS' && (o.value<0 || o.value>100)) throw new Error('source_unavailable');
    if (code===CPI_LEVEL && (o.indicator.value!=='Consumer price index (2010 = 100)' || o.value<=0 || rows.filter(r=>r.date===o.date).length!==1)) throw new Error('source_unavailable');
    if (Object.hasOwn(REAL_TITLE,code) && (o.indicator.value!==REAL_TITLE[code] || o.value<=0 || rows.filter(r=>r.date===o.date).length!==1)) throw new Error('source_unavailable');
    const display=unit==='percent'?String(o.value)+'%':String(o.value)+' '+unit;
    const answer=`${o.indicator.value} in ${c.name}: ${display} in ${o.date} (World Bank WDI, annual${code==='SL.UEM.TOTL.ZS'?', modeled ILO estimate':''}).`;
    return json({...fields,intent:INTENT,status:'ok',verdict:'reported',indicator:o.indicator.value,
      value:o.value,rate_pct:code==='SL.UEM.TOTL.ZS'?o.value:null,year:o.date,period:o.date,frequency:'annual',
      summary:answer,answer,confidence:0.95,source:'World Bank World Development Indicators',
      source_url:sourceUrl,source_fetched_at:snapshot.fetched_at,source_cache_hit:snapshot.cache_hit,
      dataset_last_updated:snapshot.data[0].lastupdated||null,
      observation_url:'https://data.worldbank.org/indicator/'+code+'?locations='+c.iso2Code,
      attribution:'The World Bank, World Development Indicators'+(code==='SL.UEM.TOTL.ZS'?'; ILO Modelled Estimates database (ILOEST), International Labour Organization (ILO)':code===CPI_LEVEL?'; International Financial Statistics database, International Monetary Fund (IMF)':'')+'. CC BY 4.0. Observation value unchanged; selected and formatted. https://data.worldbank.org/summary-terms-of-use',
      readings:`${code}: ${o.value} ${unit}; country ${c.id}; annual period ${o.date}; source ${sourceUrl}.`,
      version:VERSION,as_of:new Date().toISOString()});
  } catch(error) {
    const known=new Set(['invalid_year','conflicting_years','invalid_country','ambiguous_country',
      'country_required','unsupported_indicator','future_year','unsupported_period','invalid_params',
      'invalid_period','conflicting_period','period_required','future_period','conflicting_indicator',
      'conflicting_country','unsupported_definition','unsupported_monthly_country']);
    if (!known.has(error.message)) fields={...fields,source_error: /^[a-z_0-9]{1,64}$/.test(error.message)?error.message:'upstream_unavailable',
      ...(error.sourceDetail?{source_diagnostic:error.sourceDetail}:{})};
    return json(refusal(known.has(error.message)?error.message:'source_unavailable',fields));
  }
}
