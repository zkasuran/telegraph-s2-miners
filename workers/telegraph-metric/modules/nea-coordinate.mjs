// Regional concentrations are observations; OSM country borders are not NEA region borders.
import {category, subindex, distance} from './aqi.mjs';
import {neaRequest} from './nea-aqi.mjs';
import {attachNative} from './nea-native.mjs';
import {TERRITORY, TERRITORY_SOURCE, TERRITORY_FETCHED_AT} from './sg-territory.mjs';

function insideRing(lon,lat,ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [x,y]=ring[i],[a,b]=ring[j];
    if((y>lat)!==(b>lat)&&lon<(a-x)*(lat-y)/(b-y)+x) inside=!inside;
  }
  return inside;
}
export function inSingapore(lat,lon) {
  if(!Number.isFinite(lat)||!Number.isFinite(lon)) return false;
  return TERRITORY.coordinates.some(polygon=>insideRing(lon,lat,polygon[0])&&!polygon.slice(1).some(hole=>insideRing(lon,lat,hole)));
}

export function regionalAnswer(base,input) {
  if(base.status!=='estimate'||!Array.isArray(base.regional_readings)||base.regional_readings.length!==5) throw new Error('A complete fresh NEA regional report is required');
  const reports=base.regional_readings.map(r=>({...r,distance_km:distance(input.lat,input.lon,r.lat,r.lon)})).sort((a,b)=>a.distance_km-b.distance_km);
  const r=reports[0];
  // The country includes remote offshore territories. Do not imply that a
  // mainland report describes a point far from all published regional labels.
  if(r.distance_km>25) return null;
  const a25=subindex(r.pm25_ug_m3,'PM2.5'),a10=subindex(r.pm10_ug_m3,'PM10'),aqi=Math.max(a25,a10);
  const dominant=aqi===a25?'PM2.5':'PM10';
  const concentration=dominant==='PM2.5'?r.pm25_ug_m3:r.pm10_ug_m3;
  const labelDistance=Math.round(r.distance_km*100)/100;
  const summary=`${aqi} US particulate AQI estimate (${category(aqi)}) from NEA's ${r.region} Singapore regional report, driven by ${dominant} (${concentration} µg/m³, 24-hour concentration) at ${base.observation_time}. This is the nearest published NEA region label to the requested coordinates ${input.lat},${input.lon} (${labelDistance} km away), not a measurement at that point or an official assignment to a NEA region. The native regional Singapore PSI is ${r.singapore_psi}, on a different scale. This derived particulate estimate excludes gases and is not an EPA NowCast.`;
  return attachNative({...base,location:`Singapore ${r.region} regional report near ${input.lat},${input.lon}`,aqi,category:category(aqi),dominant_pollutant:dominant,
    pm25_ug_m3:r.pm25_ug_m3,pm10_ug_m3:r.pm10_ug_m3,summary,readings:summary,lat:input.lat,lon:input.lon,
    aqi_pm25:a25,aqi_pm10:a10,regions_used:1,regional_readings:[{...r,distance_km:labelDistance}],
    regional_us_particulate_aqi_min:aqi,regional_us_particulate_aqi_max:aqi,singapore_psi_min:r.singapore_psi,singapore_psi_max:r.singapore_psi,
    selected_region:r.region,region_label_lat:r.lat,region_label_lon:r.lon,region_label_distance_km:labelDistance,
    spatial_scope:'Nearest NEA regional report label; not a point observation or an official NEA region boundary assignment',
    aggregation:'US EPA particulate subindices from the selected NEA regional 24-hour concentrations; maximum PM2.5/PM10 subindex, not the five-region median',
    geocoding_source:null,geocoding_snapshot_at:null,geocoding_attribution:null,
    territory_source:TERRITORY_SOURCE,territory_snapshot_at:TERRITORY_FETCHED_AT,
    territory_attribution:'© OpenStreetMap contributors, ODbL 1.0; https://www.openstreetmap.org/copyright',
    attribution:base.attribution+' Territorial routing uses the attributed OSM administrative country polygon, not guessed NEA region boundaries.'});
}

export async function regionalRequest(input,ctx) {
  const source=await neaRequest(ctx);
  if(source.status!==200) return source;
  const base=await source.json();
  const answer=regionalAnswer(base,input);
  if(!answer) return new Response(JSON.stringify({intent:base.intent,location:`${input.lat},${input.lon}`,lat:input.lat,lon:input.lon,aqi:null,category:'Unknown',status:'no_coverage',confidence:0,
    summary:'The requested Singapore coordinates are more than 25 km from every published NEA region label. No representative particulate AQI is asserted for this point.',source_url:base.source_url,as_of:base.as_of}),{headers:source.headers});
  return new Response(JSON.stringify(answer),{status:200,headers:source.headers});
}
