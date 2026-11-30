import STATIONS from './forecast-mosmix-stations.mjs';
import { crc32 } from './dwd.mjs';
import { periodPeak } from './forecast-probability.mjs';

const HOUR = 3600000;
const BASE = 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/';
export const MOSMIX_CATALOGUE = 'https://www.dwd.de/EN/ourservices/met_application_mosmix/mosmix_stations.cfg?view=nasPublication&nn=495490';
export const MOSMIX_ELEMENTS = 'https://opendata.dwd.de/weather/lib/MetElementDefinition.xml';
export const MOSMIX_CREDIT = 'Deutscher Wetterdienst (DWD), MOSMIX_L station forecast, CC BY 4.0 (https://www.dwd.de/EN/service/legal_notice/legal_notice_node.html). Source station, issue time and original hourly precipitation-occurrence probabilities retained; Kelvin station temperatures converted to Celsius by SkyWire. Not an official DWD product or an exact city-wide probability. MOSMIX combines ICON and IFS; it may share IFS inputs with MET Norway and is not represented as an independent model check.';
const numeric = n => typeof n === 'number' && Number.isFinite(n);
const round = n => Math.round(n * 10) / 10;

export function separation(a,b) {
  const rad = n => n*Math.PI/180;
  return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin(rad(b.lat-a.lat)/2)**2+
    Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2)));
}

export function mosmixNearby(g) {
  // Catalogue points select candidates only. Published KML coordinates are
  // checked independently before any probability is used.
  return STATIONS.map(s => ({id:s[0],lat:s[1],lon:s[2],name:s[3],icao:s[4],distance_km:separation(g,{lat:s[1],lon:s[2]})}))
    .filter(s => s.distance_km<=30).sort((a,b)=>a.distance_km-b.distance_km || a.id.localeCompare(b.id)).slice(0,2);
}
export function mosmixUrl(station) { return `${BASE}${station.id}/kml/MOSMIX_L_LATEST_${station.id}.kmz`; }

export async function mosmixUnzip(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length<22 || bytes.length>512000) throw new Error('invalid MOSMIX KMZ size');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let e=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--) {
    if(v.getUint32(p,true)===0x06054b50 && p+22+v.getUint16(p+20,true)===bytes.length) {e=p;break;}
  }
  if(e<0 || v.getUint16(e+4,true) || v.getUint16(e+6,true) || v.getUint16(e+8,true)!==1 || v.getUint16(e+10,true)!==1) throw new Error('MOSMIX KMZ must contain one file');
  const p=v.getUint32(e+16,true), directorySize=v.getUint32(e+12,true);
  if(p+directorySize!==e || p+46>e || v.getUint32(p,true)!==0x02014b50) throw new Error('invalid KMZ directory');
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true);
  const compressed=v.getUint32(p+20,true),plain=v.getUint32(p+24,true),nameLength=v.getUint16(p+28,true);
  const extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
  if(p+46+nameLength+extra+comment!==e || flags&1 || ![0,8].includes(method) || plain>2e6 || offset+30>p) throw new Error('unsupported KMZ member');
  const filename=new TextDecoder().decode(bytes.subarray(p+46,p+46+nameLength));
  if(!/^MOSMIX_L_[A-Z0-9_]+\.kml$/.test(filename) || v.getUint32(offset,true)!==0x04034b50 || v.getUint16(offset+8,true)!==method) throw new Error('unexpected KML member');
  const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);
  if(start+compressed>p) throw new Error('truncated KMZ payload');
  let data=bytes.slice(start,start+compressed);
  if(method===8) {
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const decoded=new Uint8Array(plain);let written=0;
    try {
      while(true) {
        const chunk=await reader.read();if(chunk.done) break;
        if(written+chunk.value.length>plain) throw new Error('KML expansion exceeds declared size');
        decoded.set(chunk.value,written);written+=chunk.value.length;
      }
    } finally { await reader.cancel(); }
    if(written!==plain) throw new Error('truncated KML expansion');
    data=decoded;
  }
  if(data.length!==plain || crc32(data)!==crc) throw new Error('MOSMIX KMZ integrity failure');
  // DWD's KML declares ISO-8859-1, including station descriptions. UTF-8 would
  // reject genuine accented names. All parsed numeric fields are ASCII.
  const declaration=new TextDecoder('ascii').decode(data.subarray(0,150));
  if(!/encoding="ISO-8859-1"/.test(declaration)) throw new Error('unsupported MOSMIX KML encoding');
  return new TextDecoder('iso-8859-1',{fatal:true}).decode(data);
}

function one(text,pattern,label) {
  const all=[...text.matchAll(pattern)];
  if(all.length!==1) throw new Error(`missing or ambiguous MOSMIX ${label}`);
  return all[0][1].trim();
}
export function mosmixParse(xml,station,g,now) {
  if(typeof xml!=='string' || xml.length>2e6 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error('unsupported MOSMIX XML');
  if(!xml.includes('xmlns:dwd="https://opendata.dwd.de/weather/lib/pointforecast_dwd_extension_V1_0.xsd"') || !xml.includes('xmlns:kml="http://www.opengis.net/kml/2.2"')) throw new Error('unsupported MOSMIX namespaces');
  const issuer=one(xml,/<dwd:Issuer>([^<]*)<\/dwd:Issuer>/g,'issuer');
  const product=one(xml,/<dwd:ProductID>([^<]*)<\/dwd:ProductID>/g,'product');
  if(issuer!=='Deutscher Wetterdienst' || product!=='MOSMIX') throw new Error('unexpected MOSMIX issuer/product');
  const issued=one(xml,/<dwd:IssueTime>([^<]*)<\/dwd:IssueTime>/g,'issue time'),issueAt=Date.parse(issued);
  if(!Number.isFinite(issueAt) || issueAt>now+5*60000 || now-issueAt>12*HOUR) throw new Error('stale or future MOSMIX issue');
  const placemark=one(xml,/<kml:Placemark\b[^>]*>([\s\S]*?)<\/kml:Placemark>/g,'placemark');
  const id=one(placemark,/<kml:name>([^<]*)<\/kml:name>/g,'station ID');
  const coordinates=one(placemark,/<kml:coordinates>([^<]*)<\/kml:coordinates>/g,'coordinates').split(',').map(Number);
  if(id!==station.id || coordinates.length!==3 || !coordinates.every(numeric)) throw new Error('MOSMIX station mismatch');
  const [lon,lat,elevation]=coordinates;
  if(Math.abs(lat)>90 || Math.abs(lon)>180 || Math.abs(lat-station.lat)>.011 || Math.abs(lon-station.lon)>.011 || separation(g,{lat,lon})>30) throw new Error('MOSMIX station outside validated 30km radius');
  const times=[...xml.matchAll(/<dwd:TimeStep>([^<]*)<\/dwd:TimeStep>/g)].map(m=>Date.parse(m[1]));
  if(!times.length || times.length>300 || times.some((at,i)=>!Number.isFinite(at) || at<=issueAt || i && at-times[i-1]!==HOUR)) throw new Error('invalid MOSMIX hourly timeline');
  const fields={};
  for(const match of placemark.matchAll(/<dwd:Forecast\s+dwd:elementName="([A-Za-z0-9]+)"\s*>([\s\S]*?)<\/dwd:Forecast>/g)) {
    if(!['wwP','TTT'].includes(match[1])) continue;
    if(fields[match[1]]) throw new Error('duplicate MOSMIX element');
    const tokens=one(match[2],/<dwd:value>([^<]*)<\/dwd:value>/g,'values').split(/\s+/);
    if(tokens.length!==times.length) throw new Error('MOSMIX time/value count mismatch');
    fields[match[1]]=tokens.map(t=>{
      if(t==='-') return null;
      if(!/^[+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(t)) throw new Error('invalid MOSMIX number');
      const n=Number(t);
      if(!numeric(n) || (match[1]==='wwP' ? n<0 || n>100 : n<183.15 || n>333.15)) throw new Error('MOSMIX value outside supported range');
      return n;
    });
  }
  if(!fields.wwP || !fields.TTT) throw new Error('MOSMIX probability or temperature absent');
  return {issued_at:issued,station:{id, name:station.name,icao:station.icao,latitude:lat,longitude:lon,elevation_m:elevation,
    distance_km:round(separation(g,{lat,lon})),catalogue_source:MOSMIX_CATALOGUE},
    periods:times.map((end,i)=>({start:end-HOUR,end,value:fields.wwP[i]})),
    temperatures:times.map((at,i)=>({valid_at:new Date(at).toISOString(),temperature_c:fields.TTT[i]===null ? null : round(fields.TTT[i]-273.15)}))};
}

const CACHE=new Map(),PENDING=new Map();
async function download(url) {
  const now=Date.now(),cached=CACHE.get(url);
  if(cached && cached.expires>now) return cached.bytes;
  if(PENDING.has(url)) return PENDING.get(url);
  const task=(async()=>{
    for(let attempt=0;attempt<2;attempt++) {
      try {
        const r=await fetch(url,{headers:{'User-Agent':'telegraph-skywire-miner/6.0 (zkasuran; licensed DWD MOSMIX forecast)','Accept':'application/vnd.google-earth.kmz'},signal:AbortSignal.timeout(6000)});
        if(!r.ok) {
          if([403,404,429].includes(r.status)) throw Object.assign(new Error(`MOSMIX HTTP ${r.status}`),{noRetry:true});
          throw new Error(`MOSMIX HTTP ${r.status}`);
        }
        if(Number(r.headers.get('Content-Length') || 0)>512000) throw Object.assign(new Error('MOSMIX download too large'),{noRetry:true});
        const reader=r.body.getReader(),chunks=[];let length=0;
        try {
          while(true) {
            const c=await reader.read();if(c.done) break;
            length+=c.value.length;if(length>512000) throw Object.assign(new Error('MOSMIX download too large'),{noRetry:true});
            chunks.push(c.value);
          }
        } finally { await reader.cancel(); }
        const bytes=new Uint8Array(length);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length;}
        // Integrity/schema checks run on every use, including a cached transport.
        CACHE.delete(url);CACHE.set(url,{bytes,expires:Date.now()+120000});
        while(CACHE.size>64) CACHE.delete(CACHE.keys().next().value);
        return bytes;
      } catch(e) {
        if(e.noRetry || attempt===1) throw e;
        await new Promise(resolve=>setTimeout(resolve,600));
      }
    }
  })();
  PENDING.set(url,task);
  try { return await task; } finally { PENDING.delete(url); }
}

export async function mosmixForecast(g,w,deps={}) {
  const failures=[];
  for(const station of mosmixNearby(g)) {
    const url=mosmixUrl(station);
    try {
      const parsed=mosmixParse(await mosmixUnzip(await (deps.binarySource || download)(url)),station,g,w.start);
      const probability=periodPeak(parsed.periods,w,'DWD MOSMIX_L nearby station',url);
      if(probability.value===null) throw new Error('no published MOSMIX probability in requested window');
      probability.quantity='wwP: Probability: Occurrence of precipitation within the last hour (%); each timestamp is the END of the preceding hour.';
      probability.station=parsed.station;
      probability.issued_at=parsed.issued_at;
      probability.element_definition_source=MOSMIX_ELEMENTS;
      probability.spatial_scope='Forecast at the disclosed nearby MOSMIX station, not the exact requested reference point or a city-wide event.';
      return {status:'available',source_url:url,issued_at:parsed.issued_at,station:parsed.station,probability,
        temperatures:parsed.temperatures.filter(h=>Date.parse(h.valid_at)>=w.start && Date.parse(h.valid_at)<w.end),
        model_note:'DWD MOSMIX combines ICON and IFS. IFS inputs can overlap MET Norway, so this is not an independent model check.',failures};
    } catch(e) { failures.push({station_id:station.id,source_url:url,detail:String(e).slice(0,180)}); }
  }
  return {status:'unavailable',reason:failures.length ? 'eligible station transport or data unavailable' : 'no catalogue station within 30km',failures};
}
