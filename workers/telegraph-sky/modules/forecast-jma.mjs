// JMA source records, PDL 1.0. Tokyo district is explicitly 130010 in
// https://www.jma.go.jp/bosai/common/const/area.json (retained in audit evidence).
// Preserve forecast reference timestamps; never invent clipped-period odds.
import { samplePeak } from './forecast-probability.mjs';

export const JMA_TOKYO='https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json';
export function jmaTokyo(data,w,url=JMA_TOKYO) {
  if (!Array.isArray(data)) throw new Error('unsupported JMA forecast schema');
  const report=data.find(r=>r?.timeSeries?.some(s=>s.areas?.some(a=>a.area?.code==='130010' && Array.isArray(a.pops))) && r.timeSeries.some(s=>s.areas?.some(a=>a.area?.code==='130010' && Array.isArray(a.weathers))));
  if (!report || !Number.isFinite(Date.parse(report.reportDatetime))) throw new Error('missing JMA Tokyo district short-range report');
  const samples=[],narratives=[];
  for (const [index,series] of report.timeSeries.entries()) {
    const a=series.areas.find(a=>a.area?.code==='130010');
    if (!a) continue;
    if (!Array.isArray(series.timeDefines)) throw new Error('missing JMA forecast reference times');
    if (a.pops) {
      if (series.timeDefines.length!==a.pops.length) throw new Error('JMA probability timestamp count mismatch');
      let previous=-Infinity;
      for (let i=0;i<a.pops.length;i++) {
        const at=Date.parse(series.timeDefines[i]),raw=a.pops[i];
        if (!Number.isFinite(at) || at<=previous) throw new Error('invalid JMA probability timeline');
        previous=at;
        if (!/^\d{1,3}$/.test(String(raw)) || Number(raw)>100) continue;
        samples.push({at,time:series.timeDefines[i],probability_pct:Number(raw),source_time_series:index});
      }
    }
    if (a.weathers) {
      if (series.timeDefines.length!==a.weathers.length) throw new Error('JMA narrative timestamp count mismatch');
      for (let i=0;i<a.weathers.length;i++) narratives.push({reference_at:series.timeDefines[i],text:a.weathers[i],language:'ja',weather_code:a.weatherCodes?.[i] ?? null});
    }
  }
  if (!samples.length) throw new Error('no JMA Tokyo probabilities');
  const selected=samples.filter(h=>h.at>=w.start && h.at<w.end);
  const probability=samplePeak(samples,w,'Japan Meteorological Agency, Tokyo district',url);
  probability.method='Maximum of published Tokyo-district short-range precipitation probabilities with original timeDefines references inside the window. Reference timestamps do not prove complete interval coverage; event durations and boundary odds are not recalculated. Not a whole-window event probability.';
  return {source:'Japan Meteorological Agency',source_url:url,updated_at:report.reportDatetime,
    area:{code:'130010',name:'東京地方'},probability_samples:selected,probability,
    issued_narratives:narratives,note:'District-scale national probabilities, independent of MET/GFS point-model temperatures. Japanese source text is quoted unchanged; not machine translated. No point-temperature cross-check is inferred from daily extrema.'};
}
