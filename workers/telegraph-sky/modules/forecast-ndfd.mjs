// NOAA's public DWML delivery is an alternative NWS transport, NOT an
// independent model relative to api.weather.gov. No weather values are bundled.
import { periodPeak } from './forecast-probability.mjs';

export const NDFD = 'https://digital.weather.gov/xml/sample_products/browser_interface/ndfdXMLclient.php';
const HOUR = 3600000;
const cache = new Map(), pending = new Map();

// Strict bounded parser for the public DWML subset. No DTDs, external entities,
// schema retrieval, guessed validity, or alignment by array position alone.
export function xmlTree(text) {
  if (typeof text!=='string' || text.length>1000000 || /<!|&(?!amp;|lt;|gt;|quot;|apos;)/.test(text)) throw new Error('unsupported DWML XML');
  text=text.replace(/^\s*<\?xml[^?]*\?>\s*/, '');
  const root={name:'#document',children:[],text:''}, stack=[root];
  const tokens=text.match(/<[^>]+>|[^<]+/g) || [];
  if (tokens.join('')!==text) throw new Error('malformed DWML XML');
  for (const token of tokens) {
    if (!token.startsWith('<')) { stack.at(-1).text+=token;continue; }
    if (token.startsWith('</')) {
      const name=token.match(/^<\/([\w:-]+)\s*>$/)?.[1];
      if (stack.length<=1 || stack.at(-1).name!==name) throw new Error('unbalanced DWML tags');
      stack.pop();continue;
    }
    const m=token.match(/^<([\w:-]+)([\s\S]*?)(\/?)>$/);
    if (!m || stack.length>32) throw new Error('unsupported DWML tag');
    const attrs={}, body=m[2], re=/\s+([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g;
    let cursor=0,a;
    while ((a=re.exec(body))) {
      if (a.index!==cursor || a[1] in attrs) throw new Error('malformed DWML attribute');
      attrs[a[1]]=a[2].slice(1,-1);cursor=re.lastIndex;
    }
    if (body.slice(cursor).trim()) throw new Error('malformed DWML attributes');
    const node={name:m[1],attrs,children:[],text:''};stack.at(-1).children.push(node);
    if (!m[3]) stack.push(node);
  }
  if (stack.length!==1 || root.children.length!==1 || root.children[0].name!=='dwml') throw new Error('invalid DWML document');
  return root.children[0];
}
const nodes=(n,name)=>n.children.filter(c=>c.name===name);
function one(n,name) { const found=nodes(n,name);if (found.length!==1) throw new Error('DWML requires exactly one '+name);return found[0]; }
function time(n) { const s=n.text.trim();if (!/(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('DWML timestamp lacks valid timezone');return Date.parse(s); }
function values(n) { return nodes(n,'value').map(v=>{
  if (v.attrs['xsi:nil']==='true' || v.attrs['xsi:nil']==='1') return null;
  const s=v.text.trim();return s && /^-?\d+(?:\.\d+)?$/.test(s) && Number.isFinite(Number(s)) ? Number(s) : null;
}); }

export function ndfdUrl(g,w) {
  // Documented empty bounds request the earliest/latest available forecast.
  // Fetch just two elements for one point and reuse across windows, filtering
  // actual timezone-qualified validity instead of ambiguous unzoned inputs.
  return NDFD+'?'+new URLSearchParams({lat:String(g.lat),lon:String(g.lon),product:'time-series',
    begin:'',end:'',Unit:'m',pop12:'pop12',temp:'temp'});
}

export function ndfdForecast(text,url,g,w) {
  const tree=xmlTree(text),head=one(tree,'head'),product=one(head,'product'),data=one(tree,'data');
  if (product.attrs['operational-mode']!=='official' || product.attrs['concise-name']!=='time-series') throw new Error('not official NWS DWML time series');
  const generated=time(one(product,'creation-date'));
  if (generated>w.start+5*60000 || generated<w.start-6*HOUR) throw new Error('stale or future DWML generation timestamp');
  const location=one(data,'location'),point=one(location,'point'),key=one(location,'location-key').text.trim();
  const lat=Number(point.attrs.latitude),lon=Number(point.attrs.longitude);
  if (!key || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat-g.lat)>.02 || Math.abs(lon-g.lon)>.02) throw new Error('NDFD returned a different requested point');
  const parameters=one(data,'parameters');
  if (parameters.attrs['applicable-location']!==key) throw new Error('NDFD parameter location mismatch');
  const layouts=new Map();
  for (const layout of nodes(data,'time-layout')) {
    const id=one(layout,'layout-key').text.trim(),start=nodes(layout,'start-valid-time').map(time),end=nodes(layout,'end-valid-time').map(time);
    if (!id || layouts.has(id) || !start.length || start.some((s,i)=>i && s<=start[i-1])) throw new Error('invalid NDFD time layout');
    if (end.length && (end.length!==start.length || end.some((e,i)=>e<=start[i] || i && start[i]<end[i-1]))) throw new Error('invalid NDFD interval layout');
    layouts.set(id,{start,end});
  }
  const samples=[],periods=[];
  for (const temperature of nodes(parameters,'temperature')) {
    if (temperature.attrs.type!=='hourly') continue;
    if (temperature.attrs.units!=='Celsius') throw new Error('unsupported NDFD temperature unit');
    const layout=layouts.get(temperature.attrs['time-layout']),vs=values(temperature);
    if (!layout || vs.length!==layout.start.length) throw new Error('NDFD temperature count mismatch');
    vs.forEach((v,i)=>samples.push({at:layout.start[i],time:new Date(layout.start[i]).toISOString(),temp_c:v!==null && v>=-90 && v<=60 ? v : null}));
  }
  for (const probability of nodes(parameters,'probability-of-precipitation')) {
    if (probability.attrs.units!=='percent' || probability.attrs.type!=='12 hour') throw new Error('unsupported NDFD probability unit or duration');
    const layout=layouts.get(probability.attrs['time-layout']),vs=values(probability);
    if (!layout || vs.length!==layout.start.length || layout.end.length!==vs.length || layout.end.some((e,i)=>e-layout.start[i]!==12*HOUR)) throw new Error('NDFD probability count or interval mismatch');
    vs.forEach((v,i)=>periods.push({start:layout.start[i],end:layout.end[i],value:v}));
  }
  if (!samples.length && !periods.length) throw new Error('empty NDFD forecast');
  return {source:'US National Weather Service NDFD (DWML)',source_url:url,generated_at:new Date(generated).toISOString(),
    coordinate:{latitude:lat,longitude:lon},samples,
    probability:periodPeak(periods,w,'US National Weather Service NDFD (12-hour periods)',url),
    note:'Alternative official NWS delivery, not an independent source relative to NWS hourly forecasts. creation-date is response generation time, not a model issue time. Twelve-hour odds retain their original validity; no hourly or whole-window odds are inferred.'};
}

export async function ndfdText(url) {
  const hit=cache.get(url);
  if (hit && Date.now()<hit.until) return hit.text;
  if (pending.has(url)) return pending.get(url);
  const run=(async()=>{
    let last;
    for (let attempt=0;attempt<2;attempt++) {
      try {
        const r=await fetch(url,{headers:{'User-Agent':'telegraph-skywire-miner/4.0 (zkasuran; public NWS forecasts; zkasuran@gmail.com)',Accept:'application/xml'},signal:AbortSignal.timeout(6000)});
        if (!r.ok) {
          const e=new Error('NDFD HTTP '+r.status);e.retryable=r.status===429 || r.status>=500;
          const retry=r.headers.get('retry-after');e.delay=retry && /^\d+$/.test(retry) ? Number(retry)*1000 : 1000;
          if (e.delay>3000 || retry && !/^\d+$/.test(retry)) e.retryable=false;
          throw e;
        }
        const text=await r.text();xmlTree(text);
        const age=Math.max(0,Number(r.headers.get('age')) || 0),max=/\bmax-age=(\d+)/.exec(r.headers.get('cache-control') || '');
        const expires=Date.parse(r.headers.get('expires') || '');
        const until=Math.min(Date.now()+120000,...[Number.isFinite(expires) ? expires : null,max ? Date.now()+Math.max(0,Number(max[1])-age)*1000 : null].filter(Number.isFinite));
        if (cache.size>=100) cache.clear();cache.set(url,{text,until});return text;
      } catch(e) {
        last=e;if (e.retryable===false || attempt===1) break;
        await new Promise(resolve=>setTimeout(resolve,e.delay || 1000));
      }
    }
    throw last;
  })();
  pending.set(url,run);try {return await run;} finally {pending.delete(url);}
}
