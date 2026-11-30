// NOAA DWML is a second NWS delivery, NOT independent of the NWS model.
// Reuse the deployed strict XML parser without changing other registered routes.
import { xmlTree, NDFD } from './forecast-ndfd.mjs';
const HOUR=3600000;
const children=(n,k)=>n.children.filter(c=>c.name===k);
function one(n,k) {const a=children(n,k);if(a.length!==1)throw new Error('DWML requires exactly one '+k);return a[0];}
function stamp(n) {
  const s=n.text.trim();if(!/(?:Z|[+-]\d\d:\d\d)$/.test(s)||!Number.isFinite(Date.parse(s)))throw new Error('invalid timezone-qualified DWML time');
  return Date.parse(s);
}
function numeric(n,max) {
  return children(n,'value').map(v=>{
    if(v.attrs['xsi:nil']==='true'||v.attrs['xsi:nil']==='1')return null;
    const s=v.text.trim();if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)>max)throw new Error('invalid DWML meteorological value');
    return Number(s);
  });
}
export function stormNdfdUrl(g) {
  return NDFD+'?'+new URLSearchParams({lat:String(g.lat),lon:String(g.lon),product:'time-series',begin:'',end:'',Unit:'m',wgust:'wgust',wspd:'wspd',qpf:'qpf'});
}
export function stormNdfd(text,g,now,to,url) {
  if(!Number.isFinite(now)||!Number.isFinite(to)||to<=now)throw new Error('invalid requested window');
  const tree=xmlTree(text),head=one(tree,'head'),product=one(head,'product'),data=one(tree,'data');
  if(product.attrs['operational-mode']!=='official'||product.attrs['concise-name']!=='time-series'||product.attrs.srsName!=='WGS 1984')throw new Error('unsupported DWML product');
  const generated=stamp(one(product,'creation-date'));
  if(generated>now+5*60000||generated<now-6*HOUR)throw new Error('stale or future DWML response generation');
  const loc=one(data,'location'),point=one(loc,'point'),key=one(loc,'location-key').text.trim();
  const lat=Number(point.attrs.latitude),lon=Number(point.attrs.longitude);
  if(!key||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180||Math.abs(lat-g.lat)>.02||Math.abs(lon-g.lon)>.02)throw new Error('DWML requested point mismatch');
  const params=one(data,'parameters');if(params.attrs['applicable-location']!==key)throw new Error('DWML location key mismatch');
  const layouts=new Map();
  for(const l of children(data,'time-layout')) {
    const id=one(l,'layout-key').text.trim(),start=children(l,'start-valid-time').map(stamp),end=children(l,'end-valid-time').map(stamp);
    if(!id||layouts.has(id)||!start.length||start.some((s,i)=>i&&s<=start[i-1])||end.length&&(end.length!==start.length||end.some((e,i)=>e<=start[i]||i&&start[i]<end[i-1])))throw new Error('invalid DWML time layout');
    layouts.set(id,{start,end});
  }
  const wind=[],gust=[],precipitation=[];
  const seen=new Set();
  for(const n of params.children) {
    if(!['wind-speed','precipitation'].includes(n.name))continue;
    const kind=n.name==='wind-speed'?n.attrs.type:n.attrs.type==='liquid'?'precipitation':null;
    if(!['sustained','gust','precipitation'].includes(kind))continue;
    if(seen.has(kind))throw new Error('duplicate DWML meteorological series');seen.add(kind);
    const l=layouts.get(n.attrs['time-layout']);if(!l)throw new Error('unknown DWML time layout');
    const rain=kind==='precipitation';
    if(n.attrs.units!==(rain?'centimeters':'meters/second'))throw new Error('unsupported DWML unit');
    const vs=numeric(n,rain?500:500/3.6);if(vs.length!==l.start.length)throw new Error('DWML value count mismatch');
    if(rain&&l.end.length!==vs.length)throw new Error('DWML rainfall requires explicit source intervals');
    vs.forEach((v,i)=>{
      const value=v===null?null:Math.round(v*(rain?10:3.6)*10)/10;
      if(rain)precipitation.push({start:l.start[i],end:l.end[i],precip:value});
      else (kind==='gust'?gust:wind).push({at:l.start[i],valid_at:new Date(l.start[i]).toISOString(),value_kmh:value});
    });
  }
  if(!seen.size)throw new Error('empty DWML storm forecast');
  const peak=(series)=>{
    const samples=series.filter(s=>s.at>=now&&s.at<=to&&s.value_kmh!==null);
    const best=samples.reduce((a,b)=>!a||b.value_kmh>a.value_kmh?b:a,null);
    const steps=series.slice(1).map((s,i)=>(s.at-series[i].at)/HOUR);
    return {value:best?best.value_kmh:null,sample_valid_at:best?best.valid_at:null,source_period:null,
      source_url:url,sample_count:samples.length,coverage_hours:0,complete:false,
      sampling_hours_min:steps.length?Math.min(...steps):null,sampling_hours_max:steps.length?Math.max(...steps):null,
      samples:samples.map(({valid_at,value_kmh})=>({valid_at,value_kmh})),
      method:'Maximum of non-null official NDFD forecast values at actual in-window timestamps. No intervening validity or continuous-window maximum is inferred. DWML creation-date is response generation, not model issue time.'};
  };
  return {source:'NOAA/NWS NDFD DWML',source_url:url,generated_at:new Date(generated).toISOString(),coordinate:{latitude:lat,longitude:lon},
    gust:peak(gust),wind:peak(wind),precipitation_periods:precipitation,
    note:'Alternative official NWS transport, not an independent weather observation or independent model relative to api.weather.gov. Rainfall retains explicit source intervals; cm converted to mm, m/s to km/h.'};
}
