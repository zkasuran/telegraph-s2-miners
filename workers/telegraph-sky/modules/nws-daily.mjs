// Original full-day NWS climate reports; no forecasts or sampled METAR extrema.
const NWS='https://api.weather.gov';
const IEM='https://mesonet.agron.iastate.edu';
const CREDIT='NOAA/National Weather Service daily climate reports, public-domain US Government information (https://www.weather.gov/disclaimer). Independently retrieved distribution copies: Iowa Environmental Mesonet, public domain, any lawful use (https://mesonet.agron.iastate.edu/disclaimer.php). Values copied or converted from Fahrenheit/inches by SkyWire; not official modified government products; no endorsement.';

export async function nwsDaily(g,date,candidates,source,{distance,parseCli,compare},noaa) {
  if (Date.now()-Date.parse(date+'T00:00:00Z')>7*864e5) throw new Error('NWS recent climate fallback is limited to the past seven days');
  const locationsUrl=NWS+'/products/types/CLI/locations';
  let catalogue=null, catalogueCheck;
  try {
    catalogue=await source(locationsUrl,86400,'json',5000,1);
    if (!catalogue.locations || typeof catalogue.locations!=='object') throw new Error('unexpected NWS climate location catalogue');
    catalogueCheck={status:'available',url:locationsUrl};
  }catch(error){
    catalogue=null;
    catalogueCheck={status:'unavailable',url:locationsUrl,detail:String(error).slice(0,150)};
  }
  const sites=candidates.filter(s=>s.id.startsWith('USW') && /^[A-Z]{2}$/.test(s.state) && !s.metadata_validation)
    .sort((a,b)=>Number(!a.wmo)-Number(!b.wmo) || a.distance_km-b.distance_km || a.id.localeCompare(b.id));
  const networks=new Map(), selected=[], networkUrls=[];
  // At most two states and three climate sites, chosen before reading any values.
  for (const s of sites) {
    if (!networks.has(s.state)) {
      if (networks.size>=2) continue;
      const url=`${IEM}/geojson/network/${s.state}_ASOS.geojson`;
      const network=await source(url,86400,'json',5000,1);
      networks.set(s.state,network); networkUrls.push(url);
    }
    const features=networks.get(s.state).features || [];
    const matches=features.filter(f=>f.geometry?.type==='Point' && distance(s,{lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]})<=2
      && (!(f.properties?.attributes || {}).GHCNH_ID || f.properties.attributes.GHCNH_ID===s.id)
      && /^[A-Z0-9]{3}$/.test(String(f.id))
      && (catalogue ? Object.hasOwn(catalogue.locations,f.id) : f.properties?.attributes?.GHCNH_ID===s.id));
    matches.sort((a,b)=>Number(a.properties?.attributes?.GHCNH_ID!==s.id)-Number(b.properties?.attributes?.GHCNH_ID!==s.id)
      || distance(s,{lat:a.geometry.coordinates[1],lon:a.geometry.coordinates[0]})-distance(s,{lat:b.geometry.coordinates[1],lon:b.geometry.coordinates[0]}));
    const f=matches[0];
    if(f && !selected.some(v=>v.id===f.id)) selected.push({station:s,id:f.id,network_url:`${IEM}/geojson/network/${s.state}_ASOS.geojson`,feature:f,
      identity_distance_km:distance(s,{lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0]})});
    if(selected.length===3) break;
  }
  const next=new Date(Date.parse(date+'T00:00:00Z')+864e5).toISOString().slice(0,10);
  const end=new Date(Date.parse(date+'T00:00:00Z')+2*864e5).toISOString().slice(0,10);
  const attempts=[];
  for(const site of selected) {
    const indexUrl=`${NWS}/products/types/CLI/locations/${site.id}`;
    let doc, reading, productUrl, originalCheck;
    const archiveUrl=`${IEM}/cgi-bin/afos/retrieve.py?${new URLSearchParams({pil:`CLI${site.id}`,sdate:next,edate:end,fmt:'text',limit:'4',order:'asc'})}`;
    try {
      // Do not retry an unavailable/denied original catalogue via more NWS URLs.
      // The alternative is a separately operated lawful archive, never a proxy
      // or alternate credential for the blocked origin.
      if(!catalogue) throw new Error('original NWS catalogue unavailable; see catalogue_check');
      const index=await source(indexUrl,900,'json',5000,1);
      // Product issuance is only a retrieval window. The actual report's climate
      // date and CLI station header must separately match the requested date/site.
      const products=(index['@graph'] || []).filter(p=>typeof p.issuanceTime==='string' && p.issuanceTime.slice(0,10)===next
        && /^https:\/\/api\.weather\.gov\/products\/[a-f0-9-]{36}$/.test(p['@id'] || ''))
        .sort((a,b)=>b.issuanceTime.localeCompare(a.issuanceTime)).slice(0,2);
      for(const product of products) {
        productUrl=product['@id'];
        doc=await source(productUrl,900,'json',5000,1);
        if(doc.productCode!=='CLI' || typeof doc.productText!=='string') continue;
        reading=parseCli(doc.productText,site.id,date);
        if(reading?.values.temp_max_c!==null && reading?.values.temp_max_c!==undefined) break;
        reading=null;
      }
      if(!reading) throw new Error('no complete matching day in bounded original product selection');
      const v=reading.values;
      if(v.temp_max_c < -90 || v.temp_max_c > 60 || v.temp_min_c!==null && (v.temp_min_c < -90 || v.temp_min_c > v.temp_max_c)
        || v.precipitation_mm!==null && (v.precipitation_mm<0 || v.precipitation_mm>2000)) throw new Error('invalid NWS daily range');
      attempts.push({station_id:site.station.id,cli_id:site.id,url:productUrl,index_url:indexUrl,status:'accepted_original_full_day'});
      originalCheck={status:'available',url:productUrl,index_url:indexUrl};
    }catch(error){
      originalCheck={status:'unavailable',url:productUrl || indexUrl,index_url:indexUrl,detail:String(error).slice(0,150)};
      attempts.push({station_id:site.station.id,cli_id:site.id,...originalCheck});
      reading=null;
    }
    let check;
    try {
      const text=await source(archiveUrl,900,'text',5000,1);
      const copy=parseCli(text,site.id,date);
      if(!reading && copy?.values.temp_max_c!==null && copy?.values.temp_max_c!==undefined) {
        const v=copy.values;
        if(v.temp_max_c < -90 || v.temp_max_c > 60 || v.temp_min_c!==null && (v.temp_min_c < -90 || v.temp_min_c > v.temp_max_c)
          || v.precipitation_mm!==null && (v.precipitation_mm<0 || v.precipitation_mm>2000)) throw new Error('invalid archived NWS daily range');
        reading=copy;
        doc={source_url:archiveUrl,productCode:'CLI',productText:text,distribution:'IEM archive'};
        attempts.push({station_id:site.station.id,cli_id:site.id,url:archiveUrl,status:'accepted_archived_full_day'});
        check={status:'original_distribution_unavailable',url:originalCheck.url,original_check:originalCheck,
          independence:'Only one available distribution; no successful independent cross-check is claimed.'};
      }else{
        check=copy && reading ? {...copy,...compare(reading.values,copy.values),url:archiveUrl,source:'IEM independent distribution copy of the original NWS climate report'}
          : {status:'no_complete_matching_day',url:archiveUrl};
      }
    }catch(error){check={status:'unavailable',url:archiveUrl,detail:String(error).slice(0,150)};}
    if(!reading) continue;
    const original=originalCheck.status==='available';
    const primaryUrl=original?productUrl:archiveUrl;
    const values={...reading.values};
    if(check.status==='disagreement') for(const [field,delta] of Object.entries(check.differences)) if(delta>(field==='precipitation_mm'?0.3:0.6)) values[field]=null;
    const station={...site.station,cli_id:site.id,metadata_validation:{status:'matched_original_inventory_to_IEM',identity_distance_km:site.identity_distance_km,
      network_url:site.network_url,raw_network_feature:site.feature}};
    const limitations=['Station observations represent the named station, not a spatially uniform city temperature.',
      'NWS report uses its stated local climatological day. No relabelling to UTC or reconstruction from hourly reports.',
      'Recent NWS reports are operational/provisional and may be corrected; archive revisions remain possible.',
      'The NOAA daily archive had no accepted maximum or was unavailable. An empty archive is not agreement.',
      'IEM is an independent distributor of the same official report, not an independent observing instrument.'];
    if(!check.values) limitations.push('A successful independent distribution check is unavailable; the original NWS report is still retained.');
    if(!original) limitations.push('Original NWS distribution unavailable. Measurements are from the complete NWS report retained by IEM, not a successful original-versus-copy comparison.');
    if(check.status==='disagreement') limitations.push('Distribution copies disagree; conflicting canonical measurements are withheld.');
    const shown=(key,unit)=>values[key]===null?'unavailable':`${values[key]} ${unit}`;
    return {intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked || g.name,resolved_location:g.name,date,...values,
       condition:reading.condition,summary:`Recorded provisional weather for ${g.asked || g.name} on ${date} at ${station.name} (${station.id}, NWS CLI${site.id}, ${Math.round(station.distance_km*10)/10} km): high ${shown('temp_max_c','degrees Celsius')}; low ${shown('temp_min_c','degrees Celsius')}; precipitation ${shown('precipitation_mm','mm')}. ${original?'Original complete NWS daily climate report':'Complete NWS daily climate report distributed by IEM; original NWS distribution unavailable'}, not a forecast or sampled hourly maximum. Distribution cross-check: ${check.status}.`,
      status:values.temp_max_c===null?'source_conflict':check.status==='disagreement'?'partially_verified':'observed',verdict:check.status==='disagreement'?'Unverified':'Reported',
      latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,coordinate_source:g.from_coordinates?'caller':`https://www.wikidata.org/wiki/${g.qid}`,
      station,observation_kind:'daily_station_observation',observing_day:{date,source:'NWS full-day local climate report',note:'The date in the CLIMATE SUMMARY FOR header is retained exactly.'},
       source:original?'NOAA National Weather Service daily climate report':'NOAA National Weather Service daily climate report distributed by IEM',sources:[{name:original?'Original NWS climate report':'NWS climate report in IEM archive',url:primaryUrl},{name:'NWS product index',url:indexUrl},
        {name:'NWS climate station catalogue',url:locationsUrl},{name:'IEM independent distribution copy',url:archiveUrl},
        ...networkUrls.map(url=>({name:'IEM station identity metadata',url})),...(noaa.url?[{name:'NOAA archive availability check',url:noaa.url}]:[])],
       source_values:reading.values,raw_record:doc,raw_product:reading.raw_product,cross_check:check,noaa_archive_check:noaa,
       ...(original?{}:{original_distribution_check:originalCheck,catalogue_check:catalogueCheck}),
      station_attempts:attempts,limitations,precipitation_trace:values.precipitation_mm===null?null:reading.precipitation_trace,
      attribution:CREDIT,as_of:new Date().toISOString()};
  }
  throw new Error('no complete date-matched original NWS daily climate report within 50 km');
}
