// Offline GeoNames database failover (CC BY 4.0), not model geocoding.
import { GAZETTEER_GZIP } from './geonames-gazetteer.mjs';
const norm=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
let pending;
async function inventory() {
  if (!pending) pending=(async()=>{
    const bytes=Uint8Array.from(atob(GAZETTEER_GZIP),c=>c.charCodeAt(0));
    const data=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    const index=new Map();
    for(const row of data.rows) for(const key of new Set([norm(row[1]),norm(row[2])])) {
      if(!index.has(key))index.set(key,[]);index.get(key).push(row);
    }
    return {...data,index};
  })();
  return pending;
}
export async function gazetteerPlace(place) {
  const parts=String(place).split(',').map(norm).filter(Boolean);
  if(!parts.length)return null;
  const data=await inventory();
  let matches=(data.index.get(parts[0])||[]).filter(row=>{
    const [id,name,ascii,lat,lon,feature,country,admin,population]=row;
    const qualifiers=[country,data.countries[country],...(data.admins[country+'.'+admin]||[])].map(norm);
    return parts.slice(1).every(p=>qualifiers.includes(p));
  });
  // For a country/admin-qualified city, a unique publisher-classified national
  // or first-order regional capital takes precedence over same-name villages.
  // Unqualified or same-class ambiguous names still require live resolution.
  if(matches.length>1 && parts.length>1) {
    const capitals=matches.filter(row=>['PPLC','PPLA'].includes(row[5]));
    if(capitals.length===1)matches=capitals;
  }
  if(matches.length!==1)return null;
  const [id,name,ascii,lat,lon,feature,country,admin,population]=matches[0];
  const url='https://www.geonames.org/'+id+'/';
  return {name,asked:place,lat,lon,country:data.countries[country],qid:data.wikidata[String(id)]||null,
    coordinate_source:url,coordinate_sources:['https://download.geonames.org/export/dump/'+(country==='AU'?'AU.zip':'cities15000.zip'),url],
    coordinate_failover:'Offline GeoNames geographic database; exact name and country/admin qualifier; unique national/regional capital preferred within qualified matches',
    geonames_id:id,coordinate_attribution:'GeoNames geographical database, CC BY 4.0, https://www.geonames.org/; names, identifiers and WGS84 coordinates selected from official cities15000 and Australian regional-place dumps.',
    coordinate_comparison:{method:'Independent geographic record; no successful per-request live coordinate check claimed',feature_code:feature,population}};
}
