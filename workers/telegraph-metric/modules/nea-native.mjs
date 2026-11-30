// Source-reported NEA PSI and pollutants. No US conversion of gas readings and
// no inference of unreported NO2 subindices from rounded API concentrations.
export const NATIVE_FIELDS = {
  pm25_twenty_four_hourly:{pollutant:'PM2.5',unit:'µg/m³',period:'24 hours'},
  pm10_twenty_four_hourly:{pollutant:'PM10',unit:'µg/m³',period:'24 hours'},
  so2_twenty_four_hourly:{pollutant:'SO2',unit:'µg/m³',period:'24 hours'},
  no2_one_hour_max:{pollutant:'NO2',unit:'µg/m³',period:'1 hour (API one_hour_max)'},
  o3_eight_hour_max:{pollutant:'O3',unit:'µg/m³',period:'8 hours (API eight_hour_max)'},
  co_eight_hour_max:{pollutant:'CO',unit:'mg/m³',period:'8 hours (API eight_hour_max)'}
};
const SUBINDICES={pm25_sub_index:'PM2.5',pm10_sub_index:'PM10',so2_sub_index:'SO2',o3_sub_index:'O3',co_sub_index:'CO'};
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function nativeSnapshot(data,time) {
  const items=data?.data?.items?.filter(x=>Date.parse(x.timestamp)===Date.parse(time));
  if(items?.length!==1) throw new Error('NEA native report timestamp is ambiguous');
  const readings=items[0].readings, result={};
  for(const region of ['north','south','east','west','central']) {
    const concentrations={},subindices={};
    for(const [field,meta] of Object.entries(NATIVE_FIELDS)) {
      const value=readings?.[field]?.[region];
      if(!valid(value)) throw new Error('NEA native pollutant field missing or invalid: '+field);
      concentrations[meta.pollutant]={value,unit:meta.unit,averaging_period:meta.period,source_field:field};
    }
    for(const [field,pollutant] of Object.entries(SUBINDICES)) {
      const value=readings?.[field]?.[region];
      if(!valid(value)) throw new Error('NEA native subindex missing or invalid: '+field);
      subindices[pollutant]=value;
    }
    // NEA only publishes a NO2 PSI subindex when 1-hour NO2 exceeds 1130 µg/m³.
    // This feed normally omits it. Never manufacture it or silently exclude an
    // elevated NO2 report when validating the maximum of reported subindices.
    const no2=readings?.no2_sub_index?.[region];
    if(no2!==undefined) {
      if(!valid(no2)) throw new Error('NEA NO2 subindex invalid');
      subindices.NO2=no2;
    } else if(concentrations.NO2.value>=1130) throw new Error('NEA elevated NO2 without its subindex');
    const psi=readings?.psi_twenty_four_hourly?.[region];
    if(!valid(psi)||psi!==Math.max(...Object.values(subindices))) throw new Error('NEA PSI disagrees with reported subindices');
    result[region]={region,singapore_psi:psi,pollutants:concentrations,psi_subindices:subindices,
      psi_dominant_pollutants:Object.keys(subindices).filter(k=>subindices[k]===psi),
      no2_subindex_status:no2===undefined?'not reported by source':'reported'};
  }
  return result;
}
export function attachNative(answer) {
  const native=answer.regional_readings?.map(r=>r.native);
  if(!native?.length||native.some(r=>!r)) return {...answer,native_context_status:'unavailable',native_context_error:answer.native_context_error||'Native source fields unavailable'};
  const lo=Math.min(...native.map(r=>r.singapore_psi)),hi=Math.max(...native.map(r=>r.singapore_psi));
  const reports=native.map(r=>`${r.region}: PSI ${r.singapore_psi}, O3 ${r.pollutants.O3.value} µg/m³ (8-hour), NO2 ${r.pollutants.NO2.value} µg/m³ (1-hour), SO2 ${r.pollutants.SO2.value} µg/m³ (24-hour), CO ${r.pollutants.CO.value} mg/m³ (8-hour)`).join('; ');
  const scope=native.length===1?'Selected nearest regional report, not a point measurement.':'Five regional reports; no single official citywide PSI is inferred.';
  const summary=answer.summary+` Separately, NEA's official native Singapore PSI is ${lo===hi?lo:lo+'–'+hi} at ${answer.observation_time}. ${scope} API-reported rounded regional gases: ${reports}. These gas concentrations and native PSI are source-reported; they do not change the derived US particulate AQI. Source: ${answer.source_url}.`;
  return {...answer,summary,readings:summary,native_context_status:'available',native_index:{name:'Singapore PSI',source_kind:'api',source_url:answer.source_url,
    observation_time:answer.observation_time,spatial_scope:scope,min:lo,max:hi,regions:native,
    precision_note:'Use NEA-reported PSI/subindices, not recomputation from rounded concentrations. CO is mg/m³; other concentrations are µg/m³.',
    units_source:answer.units_source,attribution:answer.attribution,license:answer.license,license_url:answer.license_url}};
}
