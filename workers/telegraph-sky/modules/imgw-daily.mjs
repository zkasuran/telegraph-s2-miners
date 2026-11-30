import STATIONS from './imgw-stations.mjs';
import { crc32 } from './dwd.mjs';

const ROOT = 'https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/dane_meteorologiczne/';
export const IMGW_BASE = ROOT + 'dobowe/synop/';
export const IMGW_INVENTORY = ROOT + 'wykaz_stacji.csv';
const FORMAT = IMGW_BASE + 's_d_format.txt';
const DESCRIPTION = ROOT + 'Opis.txt';
const MAP = ROOT + 'mapa_zawartosci_synop.pdf';
const TERMS = 'https://danepubliczne.imgw.pl/pl/introduction';
const CREDIT = 'Źródłem pochodzenia danych jest Instytut Meteorologii i Gospodarki Wodnej – Państwowy Instytut Badawczy. Dane Instytutu Meteorologii i Gospodarki Wodnej – Państwowego Instytutu Badawczego zostały przetworzone. IMGW-PIB verified daily synoptic observation archive; station/date subset extracted, absence-of-phenomenon flags decoded, decimal units unchanged. High-value meteorological observations: Commission Implementing Regulation (EU) 2023/138, Annex 3; IMGW reuse terms §5 permit high-value data in any purpose with source and processing attribution. No endorsement. Current-year records may be revised. Station coordinates from the IMGW content report are approximate. Place coordinates: Wikidata CC0.';

export function imgwEligible(g, date) {
  return !g.station_id && (!g.country || /^(?:Poland|Republic of Poland)$/i.test(g.country)) &&
    g.lat >= 49 && g.lat <= 55.5 && g.lon >= 14 && g.lon <= 24.5 && /^20\d\d-\d\d-\d\d$/.test(date) && date >= '2024-01-01';
}

export function imgwNearby(g, date, distance) {
  if (!imgwEligible(g,date)) return [];
  return STATIONS.map(s => ({...s, distance_km:Math.round(distance(g,s)*1e6)/1e6}))
    .filter(s => s.distance_km <= 50).sort((a,b) => a.distance_km-b.distance_km || a.id.localeCompare(b.id)).slice(0,3);
}

// Strict comma-separated records, quoted fields and doubled quotes. Invalid
// quoting or field counts never become an accepted measurement.
export function imgwCsv(text) {
  if (typeof text !== 'string' || text.length > 4e6) throw new Error('invalid IMGW CSV size');
  return text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(line=>line.trim()).map(rawLine=>{
    const line=rawLine.trim();
    const fields=[]; let offset=0;
    while (offset <= line.length) {
      if (offset===line.length) { fields.push(''); break; }
      if (line[offset]==='"') {
        let value='',closed=false; offset++;
        while (offset<line.length) {
          if (line[offset]==='"') {
            if (line[offset+1]==='"') {value+='"';offset+=2;}
            else {offset++;closed=true;break;}
          } else value+=line[offset++];
        }
        if (!closed || offset<line.length && line[offset]!==',') throw new Error('invalid IMGW CSV quoting');
        fields.push(value.trim());
      } else {
        const next=line.indexOf(',',offset),end=next<0?line.length:next;
        const value=line.slice(offset,end);
        if(value.includes('"'))throw new Error('invalid IMGW CSV quoting');
        fields.push(value.trim());offset=end;
      }
      if(offset===line.length)break;
      offset++;
    }
    return fields;
  });
}

// Bounded single-product ZIP reader. Central and local headers, sizes and CRC
// must all agree; inflation is bounded by the declared uncompressed size.
export async function imgwZip(bytes, year) {
  if (!(bytes instanceof Uint8Array) || bytes.length<22 || bytes.length>2e6)throw new Error('invalid IMGW ZIP size');
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let end=-1;
  for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--)
    if(v.getUint32(i,true)===0x06054b50 && i+22+v.getUint16(i+20,true)===bytes.length){end=i;break;}
  if(end<0 || v.getUint16(end+4,true) || v.getUint16(end+6,true) || v.getUint16(end+8,true)!==v.getUint16(end+10,true))throw new Error('unsupported IMGW ZIP');
  const count=v.getUint16(end+10,true),central=v.getUint32(end+16,true);
  if(count<1 || count>24 || central+v.getUint32(end+12,true)!==end)throw new Error('invalid IMGW ZIP directory');
  let p=central,selected=null;
  for(let i=0;i<count;i++){
    if(p+46>end || v.getUint32(p,true)!==0x02014b50)throw new Error('invalid IMGW ZIP entry');
    const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true);
    const size=v.getUint32(p+20,true),plain=v.getUint32(p+24,true),n=v.getUint16(p+28,true),x=v.getUint16(p+30,true),c=v.getUint16(p+32,true),local=v.getUint32(p+42,true);
    if(p+46+n+x+c>end)throw new Error('truncated IMGW ZIP directory');
    const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+n));
    if(new RegExp(`^s_d_(?:\\d{1,3}_)?${year}\\.csv$`).test(name)){
      if(selected || flags&1 || ![0,8].includes(method) || plain>4e6 || local+30>central || v.getUint32(local,true)!==0x04034b50 || v.getUint16(local+8,true)!==method || v.getUint16(local+6,true)!==flags)throw new Error('unsupported IMGW ZIP product');
      const localName=v.getUint16(local+26,true),start=local+30+localName+v.getUint16(local+28,true);
      if(start>central || new TextDecoder().decode(bytes.subarray(local+30,local+30+localName))!==name || start+size>central)throw new Error('truncated IMGW ZIP product');
      let data=bytes.slice(start,start+size);
      if(method===8){
        const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const decoded=new Uint8Array(plain);let written=0;
        try{while(true){const chunk=await reader.read();if(chunk.done)break;if(written+chunk.value.length>plain)throw new Error('IMGW ZIP expansion exceeds declared size');decoded.set(chunk.value,written);written+=chunk.value.length;}}
        finally{await reader.cancel();}
        if(written!==plain)throw new Error('IMGW ZIP truncated expansion');data=decoded;
      }
      if(data.length!==plain || crc32(data)!==crc)throw new Error('IMGW ZIP integrity failure');
      selected={name,text:new TextDecoder('windows-1250',{fatal:true}).decode(data)};
    }
    p+=46+n+x+c;
  }
  if(p!==end || !selected)throw new Error('missing IMGW daily product');
  return selected;
}

function number(raw, min, max) {
  if(!/^-?\d+(?:\.\d+)?$/.test(raw || ''))return null;
  const value=Number(raw);return value>=min && value<=max?value:null;
}

export function parseImgw(text, station, date, inventory) {
  // One unrelated upstream inventory row has an unbalanced quote. Select the
  // exact numeric station-code line before parsing; never repair or reinterpret
  // that malformed row, and never let it invalidate a different named station.
  const identityText=String(inventory).split(/\r?\n/).filter(line=>line.trim().startsWith(`"${station.id}",`) || line.trim().startsWith(`${station.id},`)).join('\n');
  const identity=imgwCsv(identityText).filter(row=>row.length===3 && row[0]===station.id && Number(row[2])===Number(station.code));
  if(identity.length!==1)return null;
  const matches=imgwCsv(text).filter(row=>row.length===65 && row[0]===station.id && row[1]===identity[0][1] &&
    `${row[2]}-${row[3].padStart(2,'0')}-${row[4].padStart(2,'0')}`===date);
  if(matches.length!==1)return null;
  const row=matches[0],max=row[6]===''?number(row[5],-90,60):null,min=row[8]===''?number(row[7],-90,60):null;
  // The publisher explicitly defines 9 as absence of phenomenon, and 8 as no
  // measurement. Only the former means zero rain; missing values stay null.
  const absent=row[14]==='9' && (row[13]==='' || number(row[13],0,2000)===0);
  const rain=absent?0:row[14]===''?number(row[13],0,2000):null;
  if(max===null || min!==null && min>max)return null;
  const weather=[[22,'Rain'],[24,'Snow'],[26,'Rain and snow'],[28,'Hail'],[30,'Fog'],[48,'Thunderstorm']]
    .filter(([i])=>row[i+1]==='' && number(row[i],0,24)>0).map(([,name])=>name);
  if(!weather.length && row[15]==='W' && rain!==null)weather.push('Liquid precipitation reported');
  if(!weather.length && row[15]==='S' && rain!==null)weather.push('Snow precipitation reported');
  const condition=weather.length?weather.join('; '):absent?'No precipitation reported':null;
  return {values:{temp_max_c:max,temp_min_c:min,precipitation_mm:rain},condition,raw_record:row,inventory_record:identity[0],precipitation_absence_flag:absent,
    quality_flags:{TMAX:row[6],TMIN:row[8],SMDB:row[14]}};
}

export async function imgwDaily(g,date,source,{distance},noaa={}) {
  const candidates=imgwNearby(g,date,distance);if(!candidates.length)return null;
  let inventory;
  try{inventory=new TextDecoder('windows-1250',{fatal:true}).decode(await source(IMGW_INVENTORY,3600,'bytes',5000,1));}
  catch(_){return null;}
  const year=date.slice(0,4),month=date.slice(5,7),current=year===String(new Date().getUTCFullYear());
  const attempts=[];
  for(const station of candidates){
    const url=IMGW_BASE+`${year}/${year}_${current?month:station.code}_s.zip`;
    let product,selected;
    try{product=await imgwZip(await source(url,3600,'bytes',6000,1),year);selected=parseImgw(product.text,station,date,inventory);}
    catch(error){attempts.push({station:station.id,url,status:'unavailable',detail:String(error).slice(0,150)});continue;}
    attempts.push({station:station.id,url,status:selected?'accepted_original_record':'no_unique_quality_accepted_day'});
    if(!selected)continue;
    const {values,condition}=selected;
    const limitations=['Station measurements represent the named station, not a spatially uniform city temperature.',
      'The original IMGW observing-day label is retained. Exact start/end hours are not supplied by this product documentation; no UTC or local-midnight period is asserted.',
      'IMGW metadata-report coordinates are approximate; they are not surveyed station metadata.',
      'Current-year records can be revised. Missing measurement status 8 is not zero; absence-of-phenomenon status 9 is decoded explicitly.'];
    for(const [key,value] of Object.entries(values))if(value===null)limitations.push(`${key} unavailable; null is not zero.`);
    if(values.precipitation_mm===0 && selected.raw_record[15]==='W')limitations.push('Liquid precipitation was reported with an amount rounded to 0.0 mm; this does not establish that no precipitation occurred.');
    const summary=`Recorded weather for ${g.asked} on ${date} at ${selected.inventory_record[1]} (${station.id}, ${Math.round(station.distance_km*10)/10} km from the resolved place): high ${values.temp_max_c} degrees Celsius; low ${values.temp_min_c===null?'unavailable':values.temp_min_c+' degrees Celsius'}; precipitation ${values.precipitation_mm===null?'unavailable':values.precipitation_mm+' mm'}. IMGW-PIB verified daily station observation, original source-day label retained.${condition?' Recorded condition: '+condition+'.':''}`;
    return {summary,intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked,resolved_location:g.name,date,...values,condition,
      verdict:'Reported',status:'observed',latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,station:{...station,name:selected.inventory_record[1],coordinate_accuracy:'publisher reports approximate metadata'},
      observation_kind:'daily_station_observation',observing_day:{date,source:'IMGW-PIB daily synoptic archive',note:'Original IMGW day label; no date shift. Exact observing-period hours not supplied in cited format.'},
      source:'IMGW-PIB daily synoptic observations',sources:[{name:'IMGW original daily station archive',url},{name:'IMGW station inventory',url:IMGW_INVENTORY},{name:'IMGW field/flag definitions',url:FORMAT},{name:'IMGW dataset description',url:DESCRIPTION},{name:'IMGW station metadata report',url:MAP},{name:'IMGW reuse terms',url:TERMS}],
      source_values:{...values},raw_record:{product:product.name,columns:selected.raw_record},inventory_record:selected.inventory_record,
      quality_flags:selected.quality_flags,precipitation_absence_flag:selected.precipitation_absence_flag,precipitation_trace:null,
      station_selection:{policy:'nearest_original_daily_station_after_noaa_gap',radius_km:50,complete_record:Object.values(values).every(v=>v!==null)},
      noaa_archive_check:noaa,station_attempts:attempts,limitations,attribution:CREDIT,as_of:new Date().toISOString()};
  }
  return null;
}
