import STATIONS from './dwd-stations.mjs';
import HISTORICAL_STATIONS from './dwd-historical-stations.mjs';

const BASE = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/';
const CREDIT = 'Deutscher Wetterdienst (DWD), Daily station observations (temperature, pressure, precipitation, sunshine duration, etc.) for Germany, Version v24.3, urn:wmo:md:de-dwd-cdc:obsgermany-climate-daily-kl. CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Station/date subset extracted by SkyWire; recent observations are provisional and may be revised. No endorsement. Coordinates from Wikidata (CC0).';
const ROUND = n => Math.round(n * 1e6) / 1e6;
const latestInventory = STATIONS.reduce((last, row) => row[5] > last ? row[5] : last, '');

function separation(a, b) {
  const r = n => n * Math.PI / 180;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(Math.sin(r(b.lat-a.lat)/2)**2 + Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(r(b.lon-a.lon)/2)**2)));
}
export function dwdNearby(g, date) {
  const day = date.replaceAll('-', '');
  // The last date is data availability, not closure. Sites reaching the latest
  // inventory date can supply newer data; the fetched exact day is still required.
  return STATIONS.filter(s => s[4] <= day && (day <= s[5] || s[5] === latestInventory))
    .map(s => ({ id: s[0], lat: s[1], lon: s[2], name: s[3], distance_km: ROUND(separation(g, {lat:s[1],lon:s[2]})) }))
    .filter(s => s.distance_km <= 50).sort((a,b) => a.distance_km-b.distance_km || a.id.localeCompare(b.id)).slice(0,3);
}
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ b) & 255];
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const CRC_TABLE = Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0);
  return n>>>0;
});
export async function unzipDaily(bytes, stationId) {
  // Bounded ZIP central-directory reader, stored/DEFLATE only. Validate selected
  // files against uncompressed size and CRC; never trust partial downloads.
  if (!(bytes instanceof Uint8Array) || bytes.length < 22 || bytes.length > 8e6) throw new Error('invalid DWD ZIP size');
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end = -1;
  for (let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--) {
    if (view.getUint32(i,true) === 0x06054b50 && i+22+view.getUint16(i+20,true) === bytes.length) {end=i;break;}
  }
  if (end < 0 || view.getUint16(end+4,true) || view.getUint16(end+6,true)) throw new Error('unsupported DWD ZIP');
  const count = view.getUint16(end+10,true), size = view.getUint32(end+12,true);
  let pos = view.getUint32(end+16,true);
  if (count > 100 || pos+size !== end) throw new Error('invalid ZIP directory');
  const result = {}; let expanded = 0;
  for (let i=0;i<count;i++) {
    if (pos+46 > end || view.getUint32(pos,true) !== 0x02014b50) throw new Error('invalid ZIP entry');
    const flags=view.getUint16(pos+8,true), method=view.getUint16(pos+10,true), crc=view.getUint32(pos+16,true);
    const compressed=view.getUint32(pos+20,true), plain=view.getUint32(pos+24,true), length=view.getUint16(pos+28,true);
    const extra=view.getUint16(pos+30,true), comment=view.getUint16(pos+32,true), offset=view.getUint32(pos+42,true);
    if (pos+46+length+extra+comment > end) throw new Error('truncated ZIP name');
    const name=new TextDecoder().decode(bytes.subarray(pos+46,pos+46+length));
    if (name === `Metadaten_Geographie_${stationId}.txt` || new RegExp(`^produkt_klima_tag_\\d{8}_\\d{8}_${stationId}\\.txt$`).test(name)) {
      expanded += plain;
      if (result[name] || flags & 1 || ![0,8].includes(method) || plain > 24e6 || expanded > 32e6 || offset+30 > bytes.length || view.getUint32(offset,true)!==0x04034b50) throw new Error('unsupported ZIP data');
      const start=offset+30+view.getUint16(offset+26,true)+view.getUint16(offset+28,true);
      if (start+compressed > view.getUint32(end+16,true)) throw new Error('truncated ZIP data');
      let data=bytes.slice(start,start+compressed);
      if (method === 8) {
        const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const decoded=new Uint8Array(plain); let written=0;
        try {
          while(true) {
            const chunk=await reader.read(); if(chunk.done) break;
            if(written+chunk.value.length>plain) throw new Error('DWD ZIP expansion exceeds declared size');
            decoded.set(chunk.value,written); written+=chunk.value.length;
          }
        } finally { await reader.cancel(); }
        if(written!==plain) throw new Error('DWD ZIP truncated expansion');
        data=decoded;
      }
      if (data.length !== plain || crc32(data) !== crc) throw new Error('DWD ZIP integrity failure');
      result[name]=new TextDecoder('windows-1252').decode(data);
    }
    pos += 46+length+extra+comment;
  }
  if (pos !== end || Object.keys(result).length !== 2) throw new Error('missing or ambiguous DWD daily files');
  return result;
}
function rows(text, filters = {}) {
  const lines=String(text).trim().split(/\r?\n/), header=lines.shift().split(';').map(s=>s.trim());
  const result=[];
  for(const line of lines) {
    const r=line.split(';').map(s=>s.trim());
    if(r.length!==header.length || Object.entries(filters).some(([key,value])=>r[header.indexOf(key)]!==value)) continue;
    result.push(Object.fromEntries(header.map((h,i)=>[h,r[i]])));
  }
  return result;
}
function value(raw, min, max) {
  if (raw === undefined || raw === null || raw === '' || !/^-?\d+(?:\.\d+)?$/.test(raw)) return null;
  const n=Number(raw);
  return n === -999 || n < min || n > max ? null : n;
}
export function parseDaily(files, candidate, date, g) {
  const day=date.replaceAll('-','');
  const products=Object.keys(files).filter(n=>n.startsWith('produkt_klima_tag_'));
  if (products.length!==1) return null;
  const matches=rows(files[products[0]],{MESS_DATUM:day}).filter(r=>Number(r.STATIONS_ID)===Number(candidate.id));
  if (matches.length!==1) return null;
  const row=matches[0];
  if (!['1','2','3','5','7','8','9','10'].includes(row.QN_4)) return null;
  const geo=rows(files[`Metadaten_Geographie_${candidate.id}.txt`]).filter(r=>Number(r.Stations_id)===Number(candidate.id) && r.von_datum<=day && (!r.bis_datum || day<=r.bis_datum));
  if (geo.length!==1) return null;
  const metadata=geo[0], lat=value(metadata['Geogr.Breite'],-90,90), lon=value(metadata['Geogr.Laenge'],-180,180);
  if (lat===null || lon===null || separation(candidate,{lat,lon})>2 || separation(g,{lat,lon})>50) return null;
  const values={temp_max_c:value(row.TXK,-90,60),temp_min_c:value(row.TNK,-90,60),precipitation_mm:value(row.RSK,0,2000)};
  if (values.temp_max_c===null || values.temp_min_c!==null && values.temp_min_c>values.temp_max_c) return null;
  return {row,values,metadata,product:products[0],station:{...candidate,lat,lon,name:metadata.Stationsname,distance_km:ROUND(separation(g,{lat,lon}))}};
}
export function historicalNearby(g,date,radius=50) {
  const day=date.replaceAll('-','');
  return HISTORICAL_STATIONS.filter(s=>s[4]<=day && day<=s[5])
    .map(s=>({id:s[0],lat:s[1],lon:s[2],name:s[3],distance_km:ROUND(separation(g,{lat:s[1],lon:s[2]}))}))
    .filter(s=>s.distance_km<=radius).sort((a,b)=>a.distance_km-b.distance_km || a.id.localeCompare(b.id));
}
export function historicalFile(listing,id,date) {
  if(typeof listing!=='string' || listing.length>1e6) throw new Error('invalid DWD archive directory');
  const day=date.replaceAll('-',''), found=new Set();
  for(const m of listing.matchAll(/href="(tageswerte_KL_(\d{5})_(\d{8})_(\d{8})_hist\.zip)"/g)) {
    if(m[2]===id && m[3]<=day && day<=m[4]) found.add(m[1]);
  }
  if(found.size>1) throw new Error('ambiguous DWD historical archives');
  return [...found][0] || null;
}
export async function originalHistorical(candidate,date,g,source) {
  const listingUrl=BASE+'historical/';
  const filename=historicalFile(await source(listingUrl,86400,'text',4000,1),candidate.id,date);
  if(!filename) return {status:'no_matching_historical_archive',listing_url:listingUrl};
  const url=listingUrl+filename;
  const selected=parseDaily(await unzipDaily(await source(url,86400,'bytes',6000,1),candidate.id),candidate,date,g);
  if(!selected) return {status:'no_matching_daily_record',url,listing_url:listingUrl};
  return {...selected,url,listing_url:listingUrl,status:'historical_record'};
}
export async function germanCrossCheck(station,date,source) {
  // Match a unique station from metadata, before inspecting its measurements.
  // Nearby but different sites are never called same-station corroboration.
  const candidates=historicalNearby(station,date,2);
  if(candidates.length!==1) return {status:candidates.length?'ambiguous_station_metadata':'no_matching_station',source:'DWD historical daily observations',station_candidates:candidates};
  const selected=await originalHistorical(candidates[0],date,station,source);
  if(!selected.values) return selected;
  if(separation(station,selected.station)>2) return {status:'no_matching_dated_station_coordinates',url:selected.url,station_metadata:selected.metadata};
  return {source:'DWD original historical daily station observations',url:selected.url,network_url:selected.listing_url,
    station:selected.station.name,station_id:selected.station.id,station_distance_km:ROUND(separation(station,selected.station)),date,
    values:selected.values,raw_record:selected.row,station_metadata:selected.metadata,archive_product:selected.product,
    attribution:CREDIT,quality_flags:{QN_4:selected.row.QN_4},
    note:'Separate original DWD and NOAA distribution interfaces, generally the same originating observing station. Historical archive processed quality procedure; no independent instrument or identical reference-period guarantee.'};
}
export async function germanDaily(g, date, source, noaa) {
  const attempts=[],choices=[];
  // DWD documents a 500-day rolling recent window. Older dates use the
  // versioned historical distribution, never current or modeled weather.
  const historical=Date.now()-Date.parse(date+'T00:00:00Z')>500*864e5;
  const candidates=historical?historicalNearby(g,date).slice(0,3):dwdNearby(g,date);
  for (const candidate of candidates) {
    let url=BASE+`recent/tageswerte_KL_${candidate.id}_akt.zip`;
    try {
      const selected=historical?await originalHistorical(candidate,date,g,source):
        parseDaily(await unzipDaily(await source(url,900,'bytes',6000,1),candidate.id),candidate,date,g);
      if(selected?.url) url=selected.url;
      attempts.push({url,station_id:candidate.id,status:selected?.values?(historical?'accepted_historical_observation':'accepted_provisional_observation'):'no_matching_daily_record'});
      if (selected?.values) {
        choices.push({...selected,url,provisional:!historical});
        if (Object.values(selected.values).every(Number.isFinite)) break;
      }
    } catch(error) {attempts.push({url,station_id:candidate.id,status:'unavailable',detail:String(error).slice(0,150)});}
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  const selected=choices.find(c=>Object.values(c.values).every(Number.isFinite)) || choices[0];
  if (!selected) throw new Error('no matched DWD daily maximum in bounded '+(historical?'historical':'recent')+' station archives within 50 km');
  const {row,values,station,url,metadata,product}=selected;
  // The attempted NOAA archive has no accepted record (or was unavailable).
  // Do not present empty records as agreement or compare subdaily model extrema.
  const check={status:'no_independent_daily_record',source:'NOAA GHCN-Daily',url:noaa.url || null,
    primary_attempt_status:noaa.status,independence:'Independent distribution interface; often shares originating station data. No successful same-station/day comparison is claimed.'};
  const limitations=[
    historical?'DWD historical archives have completed the dataset quality procedure for this version; annual revisions may incorporate corrections and additions.':'DWD recent daily observations are provisional: quality control is not completed and values may be revised.',
    'QN_4 describes a report-level quality procedure, not a guarantee that each value passed final quality control. QN=1 means only formal control.',
    'Exact source reference date retained. Daily temperature and precipitation reference periods can differ; they are not silently relabelled as local midnight or UTC.',
    'Named station observations, not a spatially uniform city temperature; nearest complete record among at most three metadata-selected stations within 50 km.',
    'The independent daily archive check was unavailable or contained no accepted matching daily maximum. No successful independent check is claimed.'
  ];
  for (const [field,n] of Object.entries(values)) if(n===null) limitations.push(`${field} unavailable; null is not zero.`);
  const reading=field=>values[field]===null?'unavailable':`${values[field]} ${field==='precipitation_mm'?'mm':'degrees Celsius'}`;
  return {intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked || g.name,date,...values,condition:null,
    summary:`Recorded ${historical?'historical':'provisional'} daily weather for ${g.asked || g.name} on ${date} at ${station.name} (DWD ${station.id}, ${ROUND(station.distance_km)} km from the resolved place): high ${reading('temp_max_c')}; low ${reading('temp_min_c')}; precipitation ${reading('precipitation_mm')}. Original DWD station observations; ${historical?'historical archive quality procedure completed for this version':'recent quality control is incomplete'} (QN_4=${row.QN_4}). Independent daily comparison unavailable.`,
    resolved_location:g.name,latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station,verdict:'Reported',status:'observed',
    observation_kind:historical?'daily_station_observation':'provisional_daily_station_observation',observing_day:{date,source:'DWD',reference:'MESS_DATUM retained; see original parameter metadata for reference periods'},
    source:'Deutscher Wetterdienst Climate Data Center',sources:[{name:'DWD original daily station archive',url},...(noaa.url?[{name:'NOAA attempted daily check',url:noaa.url}]:[])],
    source_values:values,raw_record:row,station_metadata:metadata,archive_product:product,quality_flags:{QN_4:row.QN_4,per_value_quality_byte:'not supplied in this daily product'},
    provisional:!historical,cross_check:check,noaa_archive:noaa,station_attempts:attempts,limitations,
    coordinate_source:g.from_coordinates?'caller':`https://www.wikidata.org/wiki/${g.qid}`,precipitation_trace:null,
    attribution:CREDIT,as_of:new Date().toISOString()};
}
