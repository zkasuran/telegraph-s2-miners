// Original source parsers. No annual WDI observation is used as a monthly rate.
const ESTAT='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/une_rt_m';
const BLS='https://api.bls.gov/publicAPI/v2/timeseries/data/LNS14000000';
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
const EU_GEOS=new Set('BE BG CZ DK DE EE IE EL ES FR HR IT CY LV LT LU HU MT NL AT PL PT RO SI SK FI SE EU27_2020 EA21'.split(' '));
const fail=code=>{throw new Error(code);};

export function requestedPeriod(q,text,year) {
  const frequency=(q.get('frequency')||'').toLowerCase();
  if (frequency && !['annual','monthly'].includes(frequency)) fail('unsupported_period');
  const explicit=q.get('period')??q.get('date');
  if (q.has('period') && q.has('date') && q.get('period')!==q.get('date')) fail('conflicting_period');
  if (explicit!==null && !/^(?:\d{4}(?:-(?:0[1-9]|1[0-2]))?|latest)$/.test(explicit)) fail('invalid_period');
  if (explicit==='latest' && year) fail('conflicting_period');
  if (/\b(?:quarter|quarterly|daily|weekly|week|day)\b|\b\d{4}-\d{2}-\d{2}\b|\bQ[1-4]\b/i.test(text)) fail('unsupported_period');
  if ((text.match(/\b\d{4}-\d{2}\b/g)||[]).some(p=>!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(p))) fail('invalid_period');
  const periods=[...new Set(text.match(/\b\d{4}-(?:0[1-9]|1[0-2])\b/g)||[])];
  if (explicit?.length===7) periods.push(explicit);
  const namedMonths=MONTHS.map((m,i)=>new RegExp('\\b'+m+'\\b','i').test(text)?i+1:null).filter(Boolean);
  if (namedMonths.length>1) fail('conflicting_period');
  if (namedMonths.length) {
    if (!year) fail('period_required');
    periods.push(year+'-'+String(namedMonths[0]).padStart(2,'0'));
  }
  const unique=[...new Set(periods)];
  if (unique.length>1) fail('conflicting_period');
  const period=unique[0]||null;
  if (period && year && period.slice(0,4)!==year) fail('conflicting_years');
  const monthly=!!period || frequency==='monthly' || /\bmonthly|\bmonth\b/i.test(text);
  if (frequency==='annual' && monthly) fail('conflicting_period');
  if (monthly && !period && year) fail('period_required');
  if (period && period>new Date().toISOString().slice(0,7)) fail('future_period');
  return {monthly,period};
}

function singleDimension(d,name,code) {
  const i=d.id.indexOf(name),cat=d.dimension?.[name]?.category?.index;
  if (i<0 || d.size[i]!==1 || !cat || Object.keys(cat).length!==1 || cat[code]!==0) fail('source_unavailable');
}

// JSON-stat values are row-major across all dimensions, not an untyped array.
export function eurostatObservations(d,geo) {
  if (d?.class!=='dataset' || d.source!=='ESTAT' || d.extension?.id!=='UNE_RT_M' ||
      !Array.isArray(d.id) || !Array.isArray(d.size) || d.id.length!==d.size.length ||
      new Set(d.id).size!==7 || d.id.length!==7) fail('source_unavailable');
  for (const [name,code] of Object.entries({freq:'M',s_adj:'SA',age:'TOTAL',unit:'PC_ACT',sex:'T',geo})) singleDimension(d,name,code);
  const ti=d.id.indexOf('time'),index=d.dimension.time?.category?.index;
  if (ti<0 || !index || Object.keys(index).length!==d.size[ti]) fail('source_unavailable');
  const stride=d.size.slice(ti+1).reduce((a,b)=>a*b,1),rows=[];
  for (const [period,position] of Object.entries(index)) {
    if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(period) || !Number.isInteger(position) || position<0 || position>=d.size[ti]) fail('source_unavailable');
    const value=d.value?.[position*stride];
    if (value===undefined || value===null) continue;
    if (typeof value!=='number' || !Number.isFinite(value) || value<0 || value>100) fail('source_unavailable');
    rows.push({period,value,flags:d.status?.[position*stride]||null});
  }
  return rows.sort((a,b)=>b.period.localeCompare(a.period));
}

export function blsObservations(d) {
  const series=d?.Results?.series;
  if (d.status!=='REQUEST_SUCCEEDED' || d.message?.length || !Array.isArray(series) || series.length!==1 ||
      series[0].seriesID!=='LNS14000000' || !Array.isArray(series[0].data)) fail('source_unavailable');
  const rows=[];
  for (const o of series[0].data) {
    if (!/^\d{4}$/.test(o.year) || !/^M(?:0[1-9]|1[0-2])$/.test(o.period)) continue;
    if (o.value==='-' || o.value==='') continue;
    if (!/^\d+(?:\.\d+)?$/.test(o.value)) fail('source_unavailable');
    const value=Number(o.value);
    if (!Number.isFinite(value) || value<0 || value>100) fail('source_unavailable');
    rows.push({period:o.year+'-'+o.period.slice(1),value,flags:(o.footnotes||[]).filter(f=>f.text)});
  }
  return rows.sort((a,b)=>b.period.localeCompare(a.period));
}

export async function monthlyAnswer(c,period,source,origin,ctx) {
  let sourceUrl,provider,series,definition,observationUrl,geo,parser,attribution;
  if (c.id==='USA') {
    sourceUrl=BLS+(period?'?startyear='+period.slice(0,4)+'&endyear='+period.slice(0,4):'');
    provider='US Bureau of Labor Statistics';series='LNS14000000';parser=blsObservations;
    definition='Civilian unemployment rate, age 16 and over, seasonally adjusted (CPS); not the annual World Bank modeled ILO estimate';
    observationUrl='https://data.bls.gov/timeseries/LNS14000000';
    attribution='US Bureau of Labor Statistics, Current Population Survey. US government work (17 USC 105). Value unchanged; selected and formatted.';
  } else {
    geo=c.id==='EMU'?'EA21':c.id==='EUU'?'EU27_2020':c.iso2Code==='GR'?'EL':c.iso2Code;
    // Non-EU third-party national data are excluded by Eurostat's reuse notice.
    if (!EU_GEOS.has(geo)) fail('unsupported_monthly_country');
    const params=new URLSearchParams({lang:'EN',freq:'M',unit:'PC_ACT',age:'TOTAL',sex:'T',s_adj:'SA',geo});
    if (period) {params.set('sinceTimePeriod',period);params.set('untilTimePeriod',period);} else params.set('lastTimePeriod','3');
    sourceUrl=ESTAT+'?'+params;provider='Eurostat';series='UNE_RT_M';parser=d=>eurostatObservations(d,geo);
    definition='Total unemployment, percent of population in the labour force, total sex, seasonally adjusted; not the annual World Bank modeled ILO estimate';
    observationUrl='https://ec.europa.eu/eurostat/databrowser/view/une_rt_m/default/table?lang=en';
    attribution='Eurostat, UNE_RT_M. Statistical data reuse authorised with source acknowledgement. Value unchanged; selected and formatted. Eurostat is not responsible for this presentation. https://ec.europa.eu/eurostat/web/main/help/copyright-notice';
  }
  const ttl=c.id==='USA'?(period?21600:3600):300;
  const snapshot=await source(sourceUrl,ttl,origin,ctx,d=>{try {parser(d);return true;} catch {return false;}});
  const all=parser(snapshot.data),observation=period?all.find(o=>o.period===period):all[0];
  const common={frequency:'monthly',requested_period:period,source_url:sourceUrl,source:provider,series,
      indicator_code:series,definition,source_geo:geo||'US',source_fetched_at:snapshot.fetched_at,
      source_cache_hit:snapshot.cache_hit,observation_url:observationUrl,attribution};
  if (!observation) return {fields:common,unavailable:true};
  const country=geo?snapshot.data.dimension.geo.category.label[geo]:c.name;
  const answer=`The seasonally adjusted unemployment rate in ${country} was ${observation.value}% in ${observation.period} (${provider}, monthly).`;
  return {...common,status:'ok',verdict:'reported',indicator:'Unemployment rate',country,
    value:observation.value,rate_pct:observation.value,unit:'percent',period:observation.period,
    year:observation.period.slice(0,4),source_flags:observation.flags,dataset_last_updated:snapshot.data.updated||null,
    summary:answer,answer,confidence:0.95};
}
