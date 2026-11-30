// Source-issued probabilities: never infer odds from precipitation amount,
// add probabilities, or reinterpret a six-hour event as a one-hour event.
const HOUR=3600000;
const numeric=n=>typeof n==='number' && Number.isFinite(n);
const probability=n=>numeric(n) && n>=0 && n<=100;

export function periodPeak(periods,w,source,url) {
  const selected=periods.filter(p=>probability(p.value) && Number.isFinite(p.start) && Number.isFinite(p.end) && p.end>p.start && p.end>w.start && p.start<w.end)
    .sort((a,b)=>a.start-b.start || a.end-b.end);
  let cursor=w.start,covered=0;
  for (const p of selected) {
    const start=Math.max(w.start,p.start,cursor),end=Math.min(w.end,p.end);
    if (end>start) {covered+=end-start;cursor=end;}
  }
  const peak=selected.length ? Math.max(...selected.map(p=>p.value)) : null;
  return {value:peak,source,source_url:url,coverage_hours:covered/HOUR,complete:covered>=w.end-w.start-1,
    periods:selected.map(p=>({start:new Date(p.start).toISOString(),end:new Date(p.end).toISOString(),probability_pct:p.value})),
    method:'Maximum published period chance among source intervals intersecting the requested window. Original intervals are retained; their probabilities are not recalculated for clipped boundaries. This is not the probability of any precipitation anywhere in the whole window.'};
}

export function metProbability(data,w,url) {
  if (data?.properties?.meta?.units?.probability_of_precipitation!=='%') return periodPeak([],w,'MET Norway',url);
  const periods=[];
  for (const t of data.properties.timeseries || []) {
    const start=Date.parse(t.time);
    for (const hours of [1,6,12]) {
      const value=t.data?.[`next_${hours}_hours`]?.details?.probability_of_precipitation;
      if (probability(value)) {periods.push({start,end:start+hours*HOUR,value});break;}
    }
  }
  return periodPeak(periods,w,'MET Norway',url);
}

export function samplePeak(samples,w,source,url) {
  const selected=samples.filter(h=>h.at>=w.start && h.at<w.end && probability(h.probability_pct));
  return {value:selected.length ? Math.max(...selected.map(h=>h.probability_pct)) : null,source,source_url:url,
    complete:false,coverage_hours:null,sample_count:selected.length,
    samples:selected.map(h=>({valid_at:h.time,probability_pct:h.probability_pct})),
    method:'Peak chance among published hourly forecast samples whose timestamps fall inside the requested window. No interval validity or complete-window coverage is inferred from timestamps.'};
}

export function nwsHourly(data,w,url) {
  const P=data?.properties;
  if (!P || !Array.isArray(P.periods)) throw new Error('unsupported NWS hourly schema');
  const samples=[],periods=[];
  let previous=-Infinity;
  for (const p of P.periods) {
    const start=Date.parse(p.startTime),end=Date.parse(p.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start<previous || end<=start) throw new Error('invalid NWS hourly timeline');
    previous=end;
    const temp=p.temperatureUnit==='C' && numeric(p.temperature) ? p.temperature : p.temperatureUnit==='F' && numeric(p.temperature) ? Math.round((p.temperature-32)*5/9*10)/10 : null;
    samples.push({at:start,time:new Date(start).toISOString(),period_end:end,temp_c:temp!==null && temp>=-90 && temp<=60 ? temp : null,
      condition:p.shortForecast || null,probability_pct:p.probabilityOfPrecipitation?.unitCode==='wmoUnit:percent' && probability(p.probabilityOfPrecipitation.value) ? p.probabilityOfPrecipitation.value : null});
    if (p.probabilityOfPrecipitation?.unitCode==='wmoUnit:percent') periods.push({start,end,value:p.probabilityOfPrecipitation.value});
  }
  return {source:'US National Weather Service',source_url:url,updated_at:P.updateTime || P.generatedAt,
    samples,probability:periodPeak(periods,w,'US National Weather Service',url),
    note:'NWS hourly period temperatures are used as an independent forecast check, or as the explicitly attributed fallback when point-model coverage is unavailable. Original condition intervals are retained.'};
}
