// Official source retrieval and deterministic projections, with period/area limits.
import {researchQuery as fallback} from './factual_request.mjs';
import products from './climate_products.mjs';
import {seasonalBrief} from './climate_brief.mjs';
const ENSO='https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml';
const CPC='https://www.cpc.ncep.noaa.gov/products/predictions/90day/';
const KMD='https://meteo.go.ke/our-products/seasonal-forecast/';
const IMD='https://mausam.imd.gov.in/imd_latest/contents/seasonal_forecast.php';
const CENSUS='https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query';
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const SEASONS=['JFM','FMA','MAM','AMJ','MJJ','JJA','JAS','ASO','SON','OND','NDJ','DJF'];
const memo=new Map(); let nextRead=0;
const clean=s=>String(s).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ')
  .replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|amp|lt|gt|quot|ntilde|deg);/gi,m=>({'&nbsp;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&ntilde;':'ñ','&deg;':'°'}[m.toLowerCase()]||m))
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/\s+/g,' ').trim();
const isoMonth=(year,month)=>`${year}-${String(month+1).padStart(2,'0')}`;
const plusMonth=(year,month,offset)=>{const d=new Date(Date.UTC(year,month+offset,1));return isoMonth(d.getUTCFullYear(),d.getUTCMonth());};
const hex=bytes=>[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
export function climatePlan(raw) {
  const original=String(raw),q=original.normalize('NFC').replace(/\s+/g,' ').trim();
  // A complete seasonal-outlook request. Unrelated research and extra constraints
  // retain the existing source/identity-bound pipeline.
  const m=q.match(/^(?:What is|Give(?: me)?|Provide) (?:the )?(?:current|latest) official seasonal climate outlook(?: \(ENSO state, monsoon or rainy-season forecast\))? for ([\p{L} ./'-]+), (Kenya|India|USA|United States) for (?:the )?(six|6) months (?:from|starting(?: in)?) ([A-Za-z]+)\.? (\d{4})[?.]?(?: Say whether rainfall and temperature are expected above, near or below normal[?.]?)?$/iu);
  if (!m) return null;
  const name=m[4].toLowerCase(),month=MONTHS.findIndex(v=>v.toLowerCase()===name||v.slice(0,3).toLowerCase()===name||(name==='sept'&&v==='September'));
  if(month<0) return null;
  const year=+m[5];
  const country=({kenya:'Kenya',india:'India',usa:'USA','united states':'United States'})[m[2].toLowerCase()];
  return {question:original,normalized_question:q,location:m[1].trim(),country,start:isoMonth(year,month),end:plusMonth(year,month,5),year,month};
}
async function read(url,reads,binary=false) {
  const key=String(url),now=Date.now(),cached=memo.get(key);
  if(cached && now-cached.at<300000){reads.push({...cached.receipt,cache_hit:true});return cached.value;}
  const cache=globalThis.caches?.default;
  const cacheKey=new Request('https://telegraph-scholar.margyn.workers.dev/__climate_source_v62?url='+encodeURIComponent(key));
  if(cache)try{
    const r=await cache.match(cacheKey),saved=r && await r.json();
    if(saved && now-saved.at>=0 && now-saved.at<300000 && saved.receipt.url===key){memo.set(key,saved);reads.push({...saved.receipt,cache_hit:true});return saved.value;}
  }catch(_){/* Optional successful-response cache. */}
  const pause=Math.max(0,nextRead-Date.now());nextRead=Date.now()+pause+350;
  await new Promise(r=>setTimeout(r,pause));
  const started=Date.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  let receipt={url:key,fetched_at:new Date().toISOString(),cache_hit:false,status:null};reads.push(receipt);
  try{
    const r=await fetch(key,{headers:{'User-Agent':'Telegraph-ScholarWire/62 (zkasuran; official public climate sources)','Accept':binary?'application/pdf':'text/html,application/json,application/xml'},signal:controller.signal});
    receipt.status=r.status;
    if(!r.ok)throw new Error(`Official source HTTP ${r.status}`);
    const reader=r.body.getReader(),chunks=[];let size=0;
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8000000){await reader.cancel();throw new Error('Official product exceeds bounded read limit');}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const b of chunks){bytes.set(b,offset);offset+=b.length;}
    receipt.sha256=hex(await crypto.subtle.digest('SHA-256',bytes));receipt.elapsed_ms=Date.now()-started;
    const value=binary?receipt.sha256:new TextDecoder().decode(bytes);
    const saved={value,receipt:{...receipt},at:Date.now()};memo.set(key,saved);if(memo.size>48)memo.delete(memo.keys().next().value);
    if(cache)try{await cache.put(cacheKey,new Response(JSON.stringify(saved),{headers:{'content-type':'application/json','cache-control':'public, max-age=300'}}));}catch(_){}
    return value;
  }catch(e){receipt.error=e.message;throw e;}finally{clearTimeout(timer);}
}
const sourceCurrent=date=>date<=Date.now()+86400000 && Date.now()-date<=45*86400000;
export function ensoRecord(html) {
  const synopsis=html.match(/<u>Synopsis:<\/u>[\s\S]*?<strong>([\s\S]*?)<\/strong>/i);
  const date=clean(html).match(/\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/);
  if(!synopsis||!date)throw new Error('Official ENSO synopsis/date not found');
  const issued=Date.UTC(+date[3],MONTHS.indexOf(date[2]),+date[1]);
  if(!sourceCurrent(issued))throw new Error('ENSO bulletin is outside freshness window');
  return {source_url:ENSO,issue_date:new Date(issued).toISOString().slice(0,10),synopsis:clean(synopsis[1]),scope:'Equatorial Pacific ENSO; not a local rainfall or temperature prediction.'};
}
function inRing(p,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
const inPoly=(p,rings)=>inRing(p,rings[0])&&!rings.slice(1).some(r=>inRing(p,r));
const bounds=rings=>{const pts=rings.flat();return [Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];};
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function overlap(a,b){
  const x=bounds(a),y=bounds(b);if(x[0]>=y[2]||x[2]<=y[0]||x[1]>=y[3]||x[3]<=y[1])return false;
  if(a[0].some(p=>inPoly(p,b))||b[0].some(p=>inPoly(p,a)))return true;
  for(const ar of a)for(const br of b)for(let i=1;i<ar.length;i++)for(let j=1;j<br.length;j++){
    const aa=ar[i-1],ab=ar[i],ba=br[j-1],bb=br[j];
    if(cross(aa,ab,ba)*cross(aa,ab,bb)<0&&cross(ba,bb,aa)*cross(ba,bb,ab)<0)return true;
  }
  return false;
}
export function kmlCategories(xml,geometry) {
  const doc=clean(xml.match(/<Document[^>]*>[\s\S]*?<name>([\s\S]*?)<\/name>/)?.[1]||'');
  const valid=doc.match(/Created: (\d{2})\/(\d{2})\/(\d{4}) - Valid ([A-Z]{3}) (\d{4})(?:-(\d{4}))?/);
  if(!valid)throw new Error('CPC product validity missing');
  const startIndex=SEASONS.indexOf(valid[4]);if(startIndex<0)throw new Error('CPC season unrecognized');
  const issue=Date.UTC(+valid[3],+valid[1]-1,+valid[2]);if(!sourceCurrent(issue))throw new Error('CPC product outside freshness window');
  const areas=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
  if(!areas.length)throw new Error('State boundary unavailable');
  const categories=new Set(),probabilities={};
  for(const p of xml.matchAll(/<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)){
    const block=p[1],sourceCategory=block.match(/<td>Category<\/td>\s*<td>([A-Za-z]+)<\/td>/)?.[1];
    const category=({Above:'A',Below:'B',Normal:'N',EC:'EC',A:'A',B:'B',N:'N'})[sourceCategory];
    const probability=Number(block.match(/<td>Probability<\/td>\s*<td>([\d.]+)<\/td>/)?.[1]);
    if(!['A','B','N','EC'].includes(category))continue;
    for(const poly of block.matchAll(/<Polygon\b[^>]*>([\s\S]*?)<\/Polygon>/g)){
      const rings=[...poly[1].matchAll(/<coordinates>([\s\S]*?)<\/coordinates>/g)].map(m=>m[1].trim().split(/\s+/).map(v=>v.split(',').slice(0,2).map(Number)));
      if(rings.some(r=>r.length<4||r.some(p=>p.some(n=>!Number.isFinite(n)))))throw new Error('Invalid CPC polygon');
      if(rings.length&&areas.some(a=>overlap(rings,a))){categories.add(category);if(Number.isFinite(probability))(probabilities[category]||=([])).push(probability);break;}
    }
  }
  if(!categories.size)throw new Error('No official CPC category intersects the state boundary');
  return {issue_date:new Date(issue).toISOString().slice(0,10),valid_season:valid[4]+' '+valid[5]+(valid[6]?'-'+valid[6]:''),start:isoMonth(+valid[5],startIndex),end:plusMonth(+valid[5],startIndex,2),categories:[...categories].sort(),probability_bands:probabilities,
    geometry_scope:'Categories intersecting the Census generalized state polygon (0.01 degree tolerance); boundary-adjacent bands may be affected by generalization.'};
}
const label=c=>({A:'above normal',B:'below normal',N:'near normal',EC:'equal chances (no favored category)'}[c]);
async function usOutlook(plan,reads,warnings){
  const url=new URL(CENSUS);url.search=new URLSearchParams({where:`UPPER(NAME)='${plan.location.toUpperCase().replaceAll("'","''")}'`,outFields:'NAME',outSR:'4326',f:'geojson',geometryPrecision:'3',maxAllowableOffset:'0.01'});
  const data=JSON.parse(await read(url,reads));if(data.features?.length!==1||data.features[0].properties.NAME.toLowerCase()!==plan.location.toLowerCase())throw new Error('Exactly named US state not found');
  const index=await read('https://www.cpc.ncep.noaa.gov/products/predictions/long_range/',reads);
  const periods=[...index.matchAll(/<a\b[^>]*href="[^"]*seasonal\.php\?lead=(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m=>{
    const title=clean(m[2]),date=title.match(/Outlook for ([A-Za-z]{3})-[A-Za-z]{3}-[A-Za-z]{3} (\d{4})/);
    const month=date?MONTHS.findIndex(v=>v.startsWith(date[1])):-1;
    return date&&month>=0?{lead:+m[1],start:isoMonth(+date[2],month)}:null;
  }).filter(p=>p&&p.lead<=13);
  const out=[];
  for(let offset=0;offset<6;offset+=3){
    const start=plusMonth(plan.year,plan.month,offset),period=periods.find(p=>p.start===start);
    if(!period){warnings.push(`No live CPC lead covers the three months beginning ${start}.`);continue;}
    for(const variable of ['temp','prcp']){
      const source=CPC+`lead${period.lead}_${variable}.kml`;
      const result=kmlCategories(await read(source,reads),data.features[0].geometry);
      if(result.start!==start)throw new Error('CPC index/KML period mismatch');
      out.push({...result,variable:variable==='temp'?'temperature':'rainfall',source_url:source,boundary_source:url.href});
    }
  }
  return out;
}
async function archivedOutlook(plan,reads,warnings){
  const record=plan.country==='Kenya'?products.kenya:products.india;
  const index=await read(plan.country==='Kenya'?KMD:IMD,reads);
  if(plan.country==='Kenya'&&!index.includes(record.index_path)){warnings.push('Archived KMD product is not linked by the current seasonal index.');return [];}
  if(plan.start>record.end||plan.end<record.start){warnings.push('The verified national product does not overlap the requested period.');return [];}
  if(await read(record.url,reads,true)!==record.sha256){warnings.push('National product changed; archived factual projection withheld.');return [];}
  const result=[];
  if(plan.country==='Kenya'){
    const name=plan.location.toLowerCase().replace(/ county$/,'');
    const category=record.above_counties.some(c=>c.toLowerCase()===name)?['A']:name==='turkana'?['N','A']:[];
    if(category.length)result.push({variable:'rainfall',categories:category,start:record.start,end:record.end,source_url:record.url,issue_date:record.issue_date,scope:'Named county; OND seasonal total, not separate November/December predictions.'});
    else warnings.push('The KMD projection does not supply an unambiguous category for the requested locality.');
    result.push({variable:'temperature',categories:['A'],start:record.start,end:record.end,source_url:record.url,issue_date:record.issue_date,scope:'National seasonal mean-temperature forecast; probabilities differ spatially.'});
  }else{
    // The published prose has regional exceptions. Preserve its statements rather
    // than assign one Punjab (or other state) category from a national majority.
    result.push({variable:'rainfall_and_temperature',categories:[],start:record.start,end:record.end,source_url:record.url,issue_date:record.issue_date,national_facts:record.national_facts,scope:'National outlook with regional exceptions; local mapped category not digitized.'});
    if(/1_update_soon_[\w]+\.png/.test(index))warnings.push('IMD winter-temperature and northwest-winter-rainfall entries are marked for a future update; no six-month local classification is inferred.');
  }
  return result;
}
export async function researchQuery(raw){
  const plan=climatePlan(raw);if(!plan)return fallback(raw);
  const reads=[],warnings=[];const enso=ensoRecord(await read(ENSO,reads));let outlooks=[];
  try{outlooks=['USA','United States'].includes(plan.country)?await usOutlook(plan,reads,warnings):await archivedOutlook(plan,reads,warnings);}
  catch(e){warnings.push('Local official outlook retrieval incomplete: '+e.message);}
  const sentences=[`NOAA CPC (${enso.issue_date}): ${enso.synopsis}`];
  for(const o of outlooks){
    if(o.national_facts)sentences.push(`IMD (${o.issue_date}), ${o.start} national-majority categories: rainfall ${label(o.national_facts.rainfall_majority_category)}, maximum temperature ${label(o.national_facts.maximum_temperature_majority_category)}, minimum temperature ${label(o.national_facts.minimum_temperature_majority_category)}; each has regional exceptions. These majority categories are not assigned to ${plan.location}; the local mapped category was not verified.`);
    else sentences.push(`${plan.location}: ${o.start}–${o.end} ${o.variable}: ${o.categories.map(label).join(' / ')} (${o.scope||o.geometry_scope}).`);
  }
  const complete=['rainfall','temperature'].every(v=>{
    const covered=new Set();for(const o of outlooks.filter(o=>o.variable===v))for(let n=0;n<6;n++){const m=plusMonth(plan.year,plan.month,n);if(o.start<=m&&m<=o.end)covered.add(m);}return covered.size===6;
  });
  if(!complete)sentences.push(`A complete ${plan.start}–${plan.end} local rainfall/temperature classification was not verified; missing periods/categories are unknown, not near normal.`);
  sentences.push('ENSO alone does not determine local rainfall/temperature; overlapping seasonal probabilities are not a six-month-total prediction.');
  const brief=seasonalBrief(plan,enso,outlooks,complete);
  const sources=[ENSO,...new Set(outlooks.map(o=>o.source_url))];
  return {intent:'RESEARCH_QUERY_GENERAL',question:plan.question,topic:`${plan.location}, ${plan.country} seasonal climate`,title:'Official seasonal climate outlook',answer:sentences.join(' '),brief,brief_limitation:'Above/below/near refer to normal; no tilt means equal chances, not near-normal. For US maps slash-separated categories occur in different parts of the state; Kenya near/above retains the source range. Seasonal labels retain the dates in outlooks. The 80-character brief cannot contain all periods, probabilities and source qualifications.',
    source_count:sources.length,sources,page_url:ENSO,summary:sentences.join(' '),enso,outlooks,coverage:{requested_start:plan.start,requested_end:plan.end,local_classification_complete:complete},warnings,
    source_reads:reads,request_interpretation:{source_route:'official_seasonal_climate',normalized_question:plan.normalized_question,original_question_preserved:true,normalization_scope:'Whitespace/case, standard month abbreviations, terminal punctuation and complete equivalent six-month official-outlook request forms only; location, country, period and source qualifications retained.'},confidence:0,confidence_basis:'No probability of answer correctness is asserted; forecast probabilities belong to the cited authorities.',
    attribution:'NOAA/NWS text and data are public domain under weather.gov/disclaimer. National forecast facts are deterministic factual projections with source attribution; no national forecast prose or graphics are reproduced and no official endorsement is claimed. IMD regional exceptions are retained.',as_of:new Date().toISOString()};
}
