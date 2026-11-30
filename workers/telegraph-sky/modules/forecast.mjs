import { FORECAST_PLACES } from './forecast-places.mjs';
import { metProbability, samplePeak, nwsHourly, periodPeak } from './forecast-probability.mjs';
import { US_PLACES } from './forecast-us-place.mjs';
import { jmaTokyo, JMA_TOKYO } from './forecast-jma.mjs';
import { ndfdUrl, ndfdForecast, ndfdText } from './forecast-ndfd.mjs';
import { mosmixForecast, MOSMIX_CREDIT } from './forecast-mosmix.mjs';
import { gfsWindForecast } from './forecast-gfs-wind.mjs';
import { gfsGustForecast } from './forecast-gfs-gust.mjs';
import { forecastOverview } from './forecast-overview.mjs';

const HOUR = 3600000;
const MET = 'https://api.met.no/weatherapi/locationforecast/2.0/complete';
const GFS = 'https://thredds.ucar.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best';
const ECCC = 'https://api.weather.gc.ca/collections/citypageweather-realtime/items';
const round = n => Math.round(n * 10) / 10;
const numeric = n => typeof n === 'number' && Number.isFinite(n);
const peak = values => { const numbers = values.filter(numeric); return numbers.length ? Math.max(...numbers) : null; };
const low = values => { const numbers = values.filter(numeric); return numbers.length ? Math.min(...numbers) : null; };

function parts(at, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date(at)).map(p => [p.type,p.value]));
  return { date:`${p.year}-${p.month}-${p.day}`, hour:Number(p.hour), minute:Number(p.minute) };
}
function shiftDate(date, offset) { return new Date(Date.parse(date+'T12:00:00Z') + offset*24*HOUR).toISOString().slice(0,10); }
function localInstant(date, hour, zone) {
  const target = Date.parse(date+'T00:00:00Z') + hour*HOUR;
  let at = target;
  for (let i=0; i<4; i++) {
    const p = parts(at,zone), actual = Date.parse(p.date+'T00:00:00Z') + p.hour*HOUR + p.minute*60000;
    if (actual === target) return at;
    at += target-actual;
  }
  throw new Error('requested local clock boundary cannot be resolved');
}
function integer(value, min, max, name) {
  if (!/^[0-9]+$/.test(String(value)) || !Number.isInteger(Number(value)) || Number(value)<min || Number(value)>max) throw new Error(`${name} must be an integer from ${min} to ${max}`);
  return Number(value);
}

export function forecastWindow(raw, opts, g, now) {
  const text = String(raw || '').toLowerCase(), zone = opts.timezone || g.timezone;
  if (zone) { try { parts(now,zone); } catch (_) { throw new Error('invalid IANA timezone'); } }
  const explicit = opts.window_hours ?? opts.hours;
  if (explicit !== undefined) {
    const hours = integer(explicit,1,240,'window_hours');
    return { start:now,end:now+hours*HOUR,hours,when:`over the next ${hours} ${hours===1 ? 'hour' : 'hours'}`,timezone:zone || 'UTC',mode:'rolling_hours' };
  }
  const hm = text.match(/\b(?:next\s+)?(\d+)\s*hours?\b/);
  if (hm) return forecastWindow('',{...opts,window_hours:hm[1]},g,now);
  const dm = text.match(/\b(?:next|coming|following)\s+(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s*days?\b/) || text.match(/\b(\d+)[ -]day\b/);
  const names = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  if (dm || /\b(?:this|coming) week\b/.test(text)) {
    const days = dm ? names[dm[1]] || integer(dm[1],1,10,'days') : 7;
    return forecastWindow('',{...opts,window_hours:days*24},g,now);
  }
  const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const weekday = weekdays.findIndex(d => new RegExp(`\\b${d}\\b`).test(text));
  const iso = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const calendar = iso || weekday>=0 || /\btoday\b|\btomorrow\b|\btonight\b|\bweekend\b/.test(text);
  if (calendar) {
    if (!zone) throw new Error('a verified IANA timezone is required for a local calendar window; pass timezone or use window_hours');
    const today = parts(now,zone).date, dow = new Date(today+'T12:00:00Z').getUTCDay();
    let date = /\btomorrow\b/.test(text) ? shiftDate(today,1) : today, span=1;
    if (iso) { date=iso[1]; if (new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date) throw new Error('invalid forecast date'); }
    else if (weekday>=0) { let offset=(weekday-dow+7)%7; if (/\bnext\b/.test(text) && offset===0) offset=7; date=shiftDate(today,offset); }
    else if (/\bweekend\b/.test(text)) { const offset=dow===0 ? 0 : (6-dow+7)%7; date=shiftDate(today,offset); span=dow===0 ? 1 : 2; }
    let first=0,last=0;
    if (/\bmorning\b/.test(text)) { first=6;last=12;span=0; }
    else if (/\bafternoon\b/.test(text)) { first=12;last=18;span=0; }
    else if (/\bevening\b/.test(text)) { first=18;last=0;span=1; }
    else if (/\btonight\b|\bnight\b/.test(text)) { first=18;last=6;span=1; }
    const requestedStart=localInstant(date,first,zone), end=localInstant(shiftDate(date,span),last,zone), start=Math.max(now,requestedStart);
    if (end<=start || end>now+240*HOUR) throw new Error('forecast calendar window must be future and within 240 hours');
    return {start,end,hours:(end-start)/HOUR,when:`${date}${span>1 ? ' through '+shiftDate(date,span-1) : ''}${first||last ? ` ${first}:00–${last || 24}:00` : ''} (${zone})`,timezone:zone,mode:'local_calendar',requested_start:new Date(requestedStart).toISOString()};
  }
  const days = opts.days === undefined ? 1 : integer(opts.days,1,10,'days');
  return forecastWindow('',{...opts,window_hours:days*24},g,now);
}

export function metSamples(data, symbol) {
  const P=data?.properties;
  if (P?.meta?.units?.air_temperature!=='celsius' || !Array.isArray(P.timeseries)) throw new Error('unsupported MET temperature schema or units');
  let previous=-Infinity;
  return P.timeseries.map(t => {
    const at=Date.parse(t.time), d=t.data?.instant?.details;
    if (!Number.isFinite(at) || at<=previous || !d) throw new Error('invalid MET forecast timeline');
    previous=at;
    const span=t.data.next_1_hours ? 1 : t.data.next_6_hours ? 6 : t.data.next_12_hours ? 12 : 0, period=t.data[`next_${span}_hours`];
    const code=period?.summary?.symbol_code || null;
    return {at,time:t.time,temp_c:numeric(d.air_temperature) && d.air_temperature>=-90 && d.air_temperature<=60 ? d.air_temperature : null,
      wind_kmh:P.meta.units.wind_speed==='m/s' && numeric(d.wind_speed) ? round(d.wind_speed*3.6) : null,
      wind_from_degrees:P.meta.units.wind_from_direction==='degrees' && numeric(d.wind_from_direction) ? d.wind_from_direction : null,
      pressure_hpa:P.meta.units.air_pressure_at_sea_level==='hPa' && numeric(d.air_pressure_at_sea_level) ? d.air_pressure_at_sea_level : null,
      gust_kmh:P.meta.units.wind_speed_of_gust==='m/s' && numeric(d.wind_speed_of_gust) ? round(d.wind_speed_of_gust*3.6) : null,
      feels_like_c:P.meta.units.apparent_air_temperature==='celsius' && numeric(d.apparent_air_temperature) ? d.apparent_air_temperature : null,
      humidity_pct:P.meta.units.relative_humidity==='%' && numeric(d.relative_humidity) ? d.relative_humidity : null,
      condition:code ? symbol(code) : null,code,
      period_end:at+span*HOUR,
      precip_mm:P.meta.units.precipitation_amount==='mm' && numeric(period?.details?.precipitation_amount) ? period.details.precipitation_amount : null,
      probability_pct:P.meta.units.probability_of_precipitation==='%' && numeric(period?.details?.probability_of_precipitation) ? period.details.probability_of_precipitation : null};
  });
}
export function gfsSamples(text,g) {
  const lines=String(text).trim().split(/\r?\n/);
  if (lines.shift()!=='time,station,latitude[unit="degrees_north"],longitude[unit="degrees_east"],Temperature_height_above_ground[unit="K"]') throw new Error('unsupported GFS temperature fields or units');
  const result=[];let previous=-Infinity,point=null;
  for (const line of lines) {
    const fields=line.split(','),at=Date.parse(fields[0]),lat=Number(fields[2]),lon=Number(fields[3]);
    if (fields.length!==5 || !Number.isFinite(at) || at<=previous || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat-g.lat)>0.3 || Math.abs(((lon-g.lon+540)%360)-180)>0.3) throw new Error('GFS timeline or requested grid point mismatch');
    if (point && (lat!==point.lat || lon!==point.lon)) throw new Error('GFS mixes grid points');
    point={lat,lon};previous=at;
    const kelvin=fields[4].trim() ? Number(fields[4]) : NaN;
    result.push({at,time:fields[0],temp_c:Number.isFinite(kelvin) && kelvin>=183.15 && kelvin<=333.15 ? round(kelvin-273.15) : null,grid_latitude:lat,grid_longitude:lon});
  }
  if (!result.length) throw new Error('empty GFS forecast');
  return result;
}
export function precipitationWindows(samples,window) {
  // Keep only source-issued, non-overlapping, fully-contained accumulation
  // periods. Never prorate precipitation or double-count sliding six-hour totals.
  let cursor=window.start,total=0,covered=0,probabilityCovered=0;
  const periods=[],probabilities=[];
  for (const h of samples) {
    if (h.at<cursor || h.at<window.start || h.period_end>window.end || h.period_end<=h.at) continue;
    if (numeric(h.precip_mm)) { total+=h.precip_mm;covered+=(h.period_end-h.at)/HOUR; periods.push({start:h.time,end:new Date(h.period_end).toISOString(),precipitation_mm:h.precip_mm}); }
    if (numeric(h.probability_pct)) { probabilities.push(h.probability_pct);probabilityCovered+=(h.period_end-h.at)/HOUR; }
    if (numeric(h.precip_mm) || numeric(h.probability_pct)) cursor=h.period_end;
  }
  return {amount_mm:covered ? round(total) : null,coverage_hours:covered,complete:covered>=window.hours-1e-6,
    probability_pct:peak(probabilities),probability_coverage_hours:probabilityCovered,probability_complete:probabilityCovered>=window.hours-1e-6,periods};
}
function windowSamples(samples,w) { return samples.filter(h => h.at>=w.start && h.at<w.end && numeric(h.temp_c)); }
export function metConditionContext(data,w,symbol) {
  // Retain published longer intervals even when their condition agrees with the
  // shortest interval: agreement does not make their distinct validity redundant.
  // Never assign their weather to an hour or replace the canonical shortest
  // condition with a longer-period possibility.
  const periods=[];
  for (const t of data?.properties?.timeseries || []) {
    const start=Date.parse(t.time);
    if (!Number.isFinite(start)) continue;
    const spans=[1,6,12].filter(h=>t.data?.[`next_${h}_hours`]);
    const shortest=spans[0];
    const baseCode=t.data?.[`next_${shortest}_hours`]?.summary?.symbol_code;
    const base=baseCode ? symbol(baseCode) : null;
    for (const hours of spans.slice(1)) {
      const end=start+hours*HOUR,code=t.data[`next_${hours}_hours`]?.summary?.symbol_code;
      if (!code || start>=w.end || end<=w.start) continue;
      periods.push({start:t.time,end:new Date(end).toISOString(),
        overlap_start:new Date(Math.max(start,w.start)).toISOString(),
        overlap_end:new Date(Math.min(end,w.end)).toISOString(),
        source_block:`next_${hours}_hours`,symbol_code:code,condition:symbol(code),
        differs_from_shortest:base===null ? null : symbol(code)!==base});
    }
  }
  return periods;
}
function horizonCovers(samples,w) { const valid=samples.filter(h => numeric(h.temp_c)); return valid.length && valid[0].at<=w.start && valid[valid.length-1].at>=w.end; }
function comparison(primary,secondary,w,source) {
  const byTime=new Map(windowSamples(primary,w).map(h=>[h.at,h]));
  const pairs=windowSamples(secondary,w).filter(h=>byTime.has(h.at)).map(h=>({valid_at:h.time,primary_c:byTime.get(h.at).temp_c,independent_c:h.temp_c,absolute_difference_c:round(Math.abs(byTime.get(h.at).temp_c-h.temp_c))}));
  const max=peak(pairs.map(p=>p.absolute_difference_c));
  return {source,status:!pairs.length ? 'no_coincident_samples' : max>3 ? 'model_disagreement' : 'within_disclosed_3C_comparison_band',
    comparison_band_c:3,max_absolute_difference_c:max,paired_samples:pairs,
    note:'Independent originating models, not identical forecasts. Comparison band is a SkyWire reporting policy, not a guarantee of accuracy. Grid locations, resolution and issue times can differ.'};
}

function national(data,g,w) {
  const matching=(data?.features || []).filter(f=>f?.properties?.name?.en?.toLowerCase()===g.name.toLowerCase());
  if (matching.length!==1) throw new Error('ECCC exact city match is missing or ambiguous');
  const f=matching[0],co=f?.geometry?.coordinates,P=f?.properties;
  if (!P || !Array.isArray(co) || !co.slice(0,2).every(numeric) || Math.abs(co[1]-g.lat)>0.5 || Math.abs(co[0]-g.lon)>0.5 || P.name?.en?.toLowerCase()!==g.name.toLowerCase()) throw new Error('ECCC returned another city');
  let previous=-Infinity;
  const all=(P.hourlyForecastGroup?.hourlyForecasts || []).map(h=>{
    const at=Date.parse(h.timestamp);
    if (!Number.isFinite(at) || at<=previous) throw new Error('invalid ECCC hourly timeline');
    previous=at;
    return {at,time:h.timestamp,
      temp_c:h.temperature?.units?.en==='C' && numeric(h.temperature?.value?.en) && h.temperature.value.en>=-90 && h.temperature.value.en<=60 ? h.temperature.value.en : null,
      probability_pct:h.lop?.units?.en==='%' && numeric(h.lop?.value?.en) ? h.lop.value.en : null,condition:h.condition?.en || null};});
  return {name:P.name.en,identifier:P.identifier,updated_at:P.forecastGroup?.timestamp?.en || P.lastUpdated,
    coordinate:{latitude:co[1],longitude:co[0]},samples:all,
    issued_periods:(P.forecastGroup?.forecasts || []).map(h=>({period:h.period?.textForecastName?.en || h.period?.value?.en,text:h.textSummary?.en})).filter(h=>h.text),
    note:'National forecast is retained as an independent city-scale forecast. Issued period names and narrative are quoted without assigning invented UTC validity.'};
}

export async function improvedForecast(place,raw,opts,deps) {
  const name=String(place).trim().toLowerCase();
   const g={...(FORECAST_PLACES[name] || US_PLACES[name] || await deps.place(place)),asked:place};
   // A qualified place must not silently become its enclosing region. This
   // checks the returned public entity name, without guessing which town the
   // caller meant or assigning a region's weather to an unresolved town.
   const components=String(place).split(',').map(p=>p.trim().toLowerCase()),resolved=String(g.name).trim().toLowerCase();
   if (!g.from_coordinates && components.length>1 && components[0]!==resolved && components.slice(1).includes(resolved))
     throw new Error(`qualified place unresolved: source selected qualifier ${g.name}; use a more specific place name or coordinates`);
  const now=deps.now ? deps.now() : Date.now(),w=forecastWindow(raw,opts,g,now),sources=[],limitations=[];
  let metUrl=`${MET}?lat=${g.lat}&lon=${g.lon}`,metTransport=null;
  let met=[],metData=null,gfs=[],metError=null,gfsError=null,official=null,ndfd=null;
  try {
    const fetched=deps.metSource ? await deps.metSource(metUrl) : {data:await deps.source(metUrl),url:metUrl};
    metData=fetched.data;metUrl=fetched.url;metTransport=fetched.transport || null;
    met=metSamples(metData,deps.symbol);sources.push(deps.sourceRecord('MET Norway locationforecast',metUrl,metData.properties.meta.updated_at));
  } catch(e) {metError=String(e).slice(0,180);metTransport=e.attempts ? {attempts:e.attempts} : null;}
  if (g.country==='Canada' && !g.from_coordinates) {
    const url=ECCC+'?'+new URLSearchParams({q:g.name,limit:'5',f:'json'});
    try {official=national(await deps.source(url),g,w);official.source_url=url;
      official.probability=samplePeak(official.samples,w,'Environment and Climate Change Canada',url);
      sources.push(deps.sourceRecord('Environment and Climate Change Canada citypage',url,official.updated_at));}
    catch(e) {official={status:'unavailable',detail:String(e).slice(0,180),source_url:url};}
  }
  const us=g.country==='United States' || g.from_coordinates && !g.country && g.lat>=15 && g.lat<=72 && g.lon>=-180 && g.lon<=-60;
  if (us) {
    const pointUrl=`https://api.weather.gov/points/${g.lat},${g.lon}`;
    try {
      const point=await deps.source(pointUrl),url=point?.properties?.forecastHourly;
      if (!url || new URL(url).origin!=='https://api.weather.gov') throw new Error('unexpected NWS hourly URL');
      official=nwsHourly(await deps.source(url),w,url);
      sources.push(deps.sourceRecord('NWS point metadata',pointUrl));
      sources.push(deps.sourceRecord('NWS hourly forecast',url,official.updated_at));
    } catch(e) {official={status:'unavailable',detail:String(e).slice(0,180),source_url:pointUrl};}
    // Use another official transport when hourly delivery fails or cannot cover
    // the requested probability window. This is not another independent model.
    if (!official?.probability?.complete) {
      const url=ndfdUrl(g,w);
      try {
        ndfd=ndfdForecast(await (deps.textSource || ndfdText)(url),url,g,w);
        sources.push({...deps.sourceRecord('US National Weather Service NDFD DWML',url),generated_at:ndfd.generated_at});
      } catch(e) {ndfd={status:'unavailable',detail:String(e).slice(0,180),source_url:url};}
    }
  }
  if (g.qid==='Q1490' && !g.from_coordinates) {
    try {official=jmaTokyo(await deps.source(JMA_TOKYO),w);
      sources.push(deps.sourceRecord('Japan Meteorological Agency Tokyo district',JMA_TOKYO,official.updated_at));}
    catch(e) {official={status:'unavailable',detail:String(e).slice(0,180),source_url:JMA_TOKYO};}
  }
  const start=Math.floor(now/(3*HOUR))*3*HOUR;
  const horizon=Math.ceil((w.end-start)/(24*HOUR))*24+3;
  const gfsUrl=GFS+'?'+new URLSearchParams({var:'Temperature_height_above_ground',vertCoord:'2',latitude:String(g.lat),longitude:String(g.lon),time_start:new Date(start).toISOString(),time_end:new Date(start+horizon*HOUR).toISOString(),accept:'csv'});
  // A matched national forecast is already an independent originating source.
  // Fetch GFS only for missing independent samples or insufficient MET horizon.
  const nationalSamples=official?.samples?.length ? official.samples : ndfd?.samples || [];
  const nationalPairs=nationalSamples.length ? comparison(met,nationalSamples,w,'national forecast').paired_samples : [];
  if (!horizonCovers(met,w) || !nationalPairs.length) {
    try {gfs=gfsSamples(await deps.source(gfsUrl),g);sources.push(deps.sourceRecord('NOAA/NCEP GFS via NSF Unidata',gfsUrl));} catch(e) {gfsError=String(e).slice(0,180);}
  }
   // A source may bracket the window yet have no instantaneous sample inside
   // it (for example three-hourly GFS in a one-hour request). Do not let that
   // empty source displace another source with actual in-window temperatures.
   const hasSamples=samples=>windowSamples(samples,w).length>0;
   const preferMet=horizonCovers(met,w) && hasSamples(met),preferGfs=!preferMet && horizonCovers(gfs,w) && hasSamples(gfs);
   const preferNational=!preferMet && !preferGfs && horizonCovers(nationalSamples,w) && hasSamples(nationalSamples);
  const primary=preferMet ? met : preferGfs ? gfs : preferNational ? nationalSamples : windowSamples(met,w).length ? met : windowSamples(gfs,w).length ? gfs : nationalSamples;
  const nationalName=official?.samples?.length ? us ? 'US National Weather Service hourly forecast' : 'ECCC city-scale hourly forecast' : 'US National Weather Service NDFD DWML';
  const primaryName=primary===met ? 'MET Norway locationforecast' : primary===gfs ? 'NOAA/NCEP GFS via NSF Unidata' : nationalName;
  const primaryUrl=primary===met ? metUrl : primary===gfs ? gfsUrl : official?.samples?.length ? official.source_url : ndfd?.source_url;
  const selected=windowSamples(primary,w),complete=Boolean(horizonCovers(primary,w));
  if (!selected.length) throw new Error('no source-issued temperature samples inside requested forecast window');
  const high=peak(selected.map(h=>h.temp_c)),minimum=low(selected.map(h=>h.temp_c));
  const weather=met.filter(h=>h.at>=w.start && h.at<w.end),precip=precipitationWindows(met,w);
  const modelProbability=metData ? metProbability(metData,w,metUrl) : null;
  const np=official?.probability,dp=ndfd?.probability;
  const nationalProbability=dp?.value!==null && dp?.value!==undefined &&
    (np?.value===null || np?.value===undefined || !np.complete && (dp.complete || (dp.coverage_hours || 0)>(np.coverage_hours || 0))) ? dp : np;
   let probability=nationalProbability?.value!==null && nationalProbability?.value!==undefined &&
     (nationalProbability.complete || !modelProbability?.complete) ? nationalProbability : modelProbability;
   let mosmix=null;
   if (probability?.value===null || probability?.value===undefined) {
     mosmix=await mosmixForecast(g,w,deps);
     if (mosmix.status==='available') {
       probability=mosmix.probability;
       sources.push(deps.sourceRecord('DWD MOSMIX_L nearby station',mosmix.source_url,mosmix.issued_at));
     }
   }
   // A temperature-only fallback should not discard available published wind
   // components when MET wind is unavailable. Preserve every existing MET wind
   // sample; fetch one separate, explicitly height-scoped GFS query only if none
   // is available. Never infer gusts from sustained wind.
   const metWind=peak(weather.map(h=>h.wind_kmh));
   const gfsWind=metWind===null ? await gfsWindForecast(gfsUrl,g,w,deps) : null;
   if (gfsWind?.status==='available') sources.push(deps.sourceRecord('NOAA/NCEP GFS 10-m wind components via NSF Unidata',gfsWind.source_url));
    const metGust=peak(weather.map(h=>h.gust_kmh));
    // An additional provider request is justified when the caller asks about
    // gusts; ordinary temperature/rain forecasts keep their existing source cost.
    const requestedGust=/\bgusts?\b/i.test(String(opts.focus || raw || ''));
    const gfsGust=requestedGust && metGust===null ? await gfsGustForecast(gfsUrl,g,w,deps) : null;
    if (gfsGust?.status==='available') sources.push(deps.sourceRecord('NOAA/NCEP GFS surface gust via NSF Unidata',gfsGust.source_url));
    const wind=metWind ?? (gfsWind?.status==='available' ? gfsWind.wind_speed_kmh : null),gust=metGust ?? (gfsGust?.status==='available' ? gfsGust.wind_gust_kmh : null);
  const humidityHigh=peak(weather.map(h=>h.humidity_pct)),humidityLow=low(weather.map(h=>h.humidity_pct));
   let conditionSource=metUrl;
   let conditionPeriods=met.filter(h=>h.period_end>w.start && h.at<w.end && h.period_end>h.at && h.condition)
     .map(h=>({start:h.time,end:new Date(h.period_end).toISOString(),condition:h.condition,symbol_code:h.code}));
   let conditionSamples=[];
   if (!conditionPeriods.length && official?.samples?.length) {
     // Retain NWS-issued intervals; ECCC supplies timestamps without interval
     // validity, so do not invent hour-long validity for those condition samples.
     conditionSource=official.source_url;
     conditionPeriods=official.samples.filter(h=>h.condition && h.period_end>w.start && h.at<w.end && h.period_end>h.at)
       .map(h=>({start:h.time,end:new Date(h.period_end).toISOString(),condition:h.condition}));
     if (!conditionPeriods.length) conditionSamples=official.samples.filter(h=>h.condition && h.at>=w.start && h.at<w.end)
       .map(h=>({valid_at:h.time,condition:h.condition}));
   }
   const conditions=[...new Set([...conditionPeriods,...conditionSamples].map(p=>p.condition))];
   const condition=conditions.length ? conditions.join(', ') : null;
   const conditionContext=metConditionContext(metData,w,deps.symbol);
  // Never compare an official fallback with itself or call NDFD vs NWS an
  // independent model check. Pick a genuinely distinct originating forecast.
  if (official?.samples && primary!==official.samples) official.cross_check=comparison(primary,official.samples,w,us ? 'NWS hourly forecast' : 'ECCC city-scale forecast');
  if (ndfd?.samples && primary!==ndfd.samples && primary!==official?.samples) ndfd.cross_check=comparison(primary,ndfd.samples,w,'NWS NDFD DWML');
  const check=official?.cross_check?.paired_samples?.length ? official.cross_check : ndfd?.cross_check?.paired_samples?.length ? ndfd.cross_check : primary!==met && met.length ? comparison(primary,met,w,'MET Norway') : primary!==gfs && gfs.length ? comparison(primary,gfs,w,'NOAA/NCEP GFS') : {status:'independent_source_unavailable',met_error:metError,gfs_error:gfsError};
  if (!complete) limitations.push('The requested end exceeds available forecast coverage; high and low describe only returned samples.');
  if (primary===nationalSamples) limitations.push('The point models could not cover the requested window; temperatures use the disclosed national city/grid forecast instead.');
  if (ndfd?.probability?.value!==null && ndfd?.probability?.value!==undefined) limitations.push('NDFD is another NWS delivery, not an independent model relative to NWS hourly; its 12-hour chances are not hourly chances.');
  if (metError) limitations.push('MET Norway unavailable: '+metError);
  if (metTransport?.compact_fallback) limitations.push('MET complete delivery failed; temperatures and conditions use the actual MET compact endpoint. Complete-only fields are not inferred; published probabilities use the separately disclosed available sources.');
  if (gfsError) limitations.push('Independent GFS unavailable: '+gfsError);
  if (check.status==='model_disagreement') limitations.push('Independent models disagree beyond the disclosed 3°C comparison band; both readings are retained.');
  if (probability?.value===null || probability?.value===undefined) limitations.push('Peak precipitation chance is unavailable from fetched sources; null is not zero.');
   else if (!probability.complete) limitations.push('Peak precipitation chance describes only the retained source periods or samples; complete-window probability coverage is unavailable.');
   if (mosmix?.status==='available') limitations.push(`Precipitation chance is DWD MOSMIX wwP at station ${mosmix.station.id} (${mosmix.station.name}), ${mosmix.station.distance_km} km from the requested reference point. This is station precipitation occurrence, not an exact-point/city-wide or whole-window event probability; MOSMIX may share IFS model inputs with MET.`);
  if (probability?.periods?.some(p=>Date.parse(p.start)<w.start || Date.parse(p.end)>w.end)) limitations.push('Precipitation probability uses original source intervals intersecting this window; boundary-period odds are not recalculated for shorter durations.');
   if (conditionPeriods.some(p=>Date.parse(p.start)<w.start || Date.parse(p.end)>w.end)) limitations.push('Conditions are published symbols for source intervals intersecting the window; original validity boundaries are retained in condition_periods.');
   if (conditionContext.length) limitations.push('condition_context_periods retains all available longer MET symbols with original full-interval validity, including agreement with the shortest interval. Intersecting an interval does not localize its weather to the overlap; these symbols do not replace the shortest-period canonical condition.');
   if (!precip.complete) limitations.push('Precipitation totals cover only fully contained, non-overlapping source periods; boundary fragments are not interpolated.');
    if (gfsWind?.status==='available') limitations.push('MET wind samples are unavailable. Sustained wind uses disclosed GFS 10-m u/v component magnitudes at the nearest grid point, not gusts or an independent GFS temperature check. Wind and temperature queries are separately timestamped rolling-dataset retrievals.');
    if (gfsGust?.status==='available') limitations.push('MET gust samples are unavailable. Gust uses published GFS surface-gust samples at the nearest grid point, not a sustained-wind multiplier, an observation or a continuous-window maximum. Gust and other GFS queries are separate rolling-dataset retrievals; original samples and source provenance are retained in gfs_gust_forecast.');
   // Only consecutive source timestamps intersecting this request determine its
   // sampling resolution; a six-hour tail ten days away is irrelevant to 1h.
   const maxStep=primary.slice(1).reduce((max,h,i)=>h.at>w.start && primary[i].at<w.end ? Math.max(max,(h.at-primary[i].at)/HOUR) : max,0);
  const forecast=[];
  for (const date of [...new Set(selected.map(h=>parts(h.at,w.timezone).date))]) {
    const hs=selected.filter(h=>parts(h.at,w.timezone).date===date),ws=weather.filter(h=>parts(h.at,w.timezone).date===date);
    const dw={start:Math.max(w.start,localInstant(date,0,w.timezone)),end:Math.min(w.end,localInstant(shiftDate(date,1),0,w.timezone))};
    dw.hours=(dw.end-dw.start)/HOUR;
    const dp=precipitationWindows(met,dw);
    let dayProbability=null;
    if (probability?.periods) dayProbability=periodPeak(probability.periods.map(p=>({start:Date.parse(p.start),end:Date.parse(p.end),value:p.probability_pct})),dw,probability.source,probability.source_url);
    else if (probability?.samples) dayProbability=samplePeak(probability.samples.map(p=>({at:Date.parse(p.valid_at),time:p.valid_at,probability_pct:p.probability_pct})),dw,probability.source,probability.source_url);
     const dc=[...new Set([...conditionPeriods.filter(p=>Date.parse(p.end)>dw.start && Date.parse(p.start)<dw.end),
       ...conditionSamples.filter(p=>Date.parse(p.valid_at)>=dw.start && Date.parse(p.valid_at)<dw.end)].map(p=>p.condition))].join(', ') || null;
    forecast.push({date,day:new Intl.DateTimeFormat('en',{timeZone:w.timezone,weekday:'long'}).format(new Date(hs[0].at)),
      high_c:peak(hs.map(h=>h.temp_c)),low_c:low(hs.map(h=>h.temp_c)),condition:dc,
      window_start:new Date(dw.start).toISOString(),window_end:new Date(dw.end).toISOString(),
      precipitation_probability_pct:dayProbability?.value ?? null,precipitation_probability:dayProbability,precipitation:dp,
        wind_speed_kmh:peak(ws.map(h=>h.wind_kmh)) ?? peak((gfsWind?.samples || []).filter(h=>Date.parse(h.valid_at)>=dw.start && Date.parse(h.valid_at)<dw.end).map(h=>h.wind_speed_kmh)),wind_gust_kmh:metGust!==null ? peak(ws.map(h=>h.gust_kmh)) : peak((gfsGust?.samples || []).filter(h=>Date.parse(h.valid_at)>=dw.start && Date.parse(h.valid_at)<dw.end).map(h=>h.wind_gust_kmh)),sample_count:hs.length,
      humidity_min_pct:low(ws.map(h=>h.humidity_pct)),humidity_max_pct:peak(ws.map(h=>h.humidity_pct)),
      note:'Extrema of available source samples in the requested window, not a whole-calendar-day forecast.'});
  }
   const text=String(raw || '').toLowerCase(),focus=String(opts.focus || text).toLowerCase();
  const clauses=[];
   const windClause=gfsGust?.status==='available'
     ? `${wind===null ? 'sustained wind unavailable' : `peak sampled sustained wind ${wind} km/h`}; peak sampled GFS surface gust ${gust} km/h (nearest grid; full-window maximum unknown)`
     : wind===null ? 'sustained wind unavailable' : `peak sampled sustained wind ${wind} km/h${gust===null ? '; gust forecast unavailable' : `, gusts ${gust} km/h`}`;
  const rainClause=precip.amount_mm===null ? 'precipitation amount unavailable' : `${precip.amount_mm} mm precipitation over ${round(precip.coverage_hours)} hours of fully contained source periods`;
  if (/wind|gust/.test(focus)) clauses.push(windClause);
  if (/rain|precip|shower/.test(focus)) clauses.push(rainClause);
  if (/humid/.test(focus)) clauses.push(humidityHigh===null ? 'humidity unavailable' : `sampled relative humidity ${humidityLow}–${humidityHigh}%`);
   if (/snow/.test(focus)) clauses.push(!condition ? 'snow conditions unavailable; snowfall amount unavailable' : /snow|sleet/i.test(condition) ? 'wintry precipitation appears in the source forecast; snowfall amount unavailable' : 'no snow or sleet in the available condition forecast; snowfall amount unavailable');
   if (/storm|thunder/.test(focus)) clauses.push(!condition ? 'thunderstorm conditions unavailable; this is not an official warning check' : /thunder/i.test(condition) ? 'thunderstorms appear in the available condition forecast; this is not an official warning check' : 'no thunderstorms in the available condition forecast; this is not an official warning check');
  if (/freez|frost/.test(focus)) clauses.push(minimum<0 ? `sampled low ${minimum}°C is below freezing` : `sampled low ${minimum}°C is not below freezing`);
  if (/feels[ -]?like|apparent/.test(focus)) {const fs=weather.map(h=>h.feels_like_c);clauses.push(peak(fs)===null ? 'source-reported feels-like temperature unavailable' : `source-reported feels-like range ${low(fs)}–${peak(fs)}°C`);}
  clauses.push(`sampled forecast high ${high}°C and low ${minimum}°C${condition ? `; ${condition}` : ''}`);
  if (!/wind|gust/.test(focus)) clauses.push(windClause);
  if (!/rain|precip|shower/.test(focus)) clauses.push(rainClause);
   if (probability?.value!==null && probability?.value!==undefined) clauses.push(`peak published precipitation chance ${probability.value}% (${probability.source}${mosmix?.status==='available' ? ` ${mosmix.station.id}, ${mosmix.station.distance_km} km away` : ''}; ${probability.complete ? 'source intervals cover the window' : 'available samples/periods only'}; not a whole-window event probability)`);
  else clauses.push('precipitation chance unavailable');
   let summary=`${g.name}${g.country ? ', '+g.country : ''} ${w.when}: ${clauses.join('; ')}.`;
   // Lead with the actual answer before long source URLs or repeated daily
   // detail. Retain the full existing narrative in the legacy answer field.
   const conciseSummary=summary+` Source: ${primaryName}.`+
     (check.status==='model_disagreement' ? ' Independent models disagree; see cross_check.' : '')+
     (!complete ? ' Partial forecast horizon; extrema describe available samples only.' : '');
  if (forecast.length>1) summary+=' Daily sampled high/low (°C): '+forecast.map(d=>`${d.date} ${d.high_c}/${d.low_c}`).join('; ')+'.';
  summary+=` Source: ${primaryName}${primary===met && metData?.properties?.meta?.updated_at ? ', issued '+metData.properties.meta.updated_at : ''}.`;
  if (check.status==='model_disagreement') summary+=' Independent model disagreement is reported in cross_check.';
  if (!complete) summary+=' Requested window has partial source coverage.';
     return forecastOverview({intent:'WEATHER_FORECAST_GENERAL',location:g.name,when:w.when,
      temp_max_c:high,temp_min_c:minimum,precipitation_probability_pct:probability?.value ?? null,condition,
      summary:conciseSummary,
      wind_speed_kmh:wind,wind_gust_kmh:gust,
      humidity_min_pct:humidityLow,humidity_max_pct:humidityHigh,
      window_start:new Date(w.start).toISOString(),window_end:new Date(w.end).toISOString(),window_hours:round(w.hours),
      source:primaryName,source_url:primaryUrl,condition_source_url:condition ? conditionSource : null,
     country:g.country,latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,
     window:w.when,timezone:w.timezone,
      condition_periods:conditionPeriods,condition_samples:conditionSamples,
      condition_context_periods:conditionContext,
     forecast,forecast_days:forecast.length,days_covered:forecast.length,
       wind_source_url:wind===null ? null : metWind!==null ? metUrl : gfsWind.source_url,gfs_wind_forecast:gfsWind,precipitation:precip,precipitation_probability:probability,
       gust_source_url:gust===null ? null : metGust!==null ? metUrl : gfsGust.source_url,gfs_gust_forecast:gfsGust,
    extrema:{high:{valid_at:selected.find(h=>h.temp_c===high).time,temperature_c:high},low:{valid_at:selected.find(h=>h.temp_c===minimum).time,temperature_c:minimum}},
     precipitation_probability_sources:[modelProbability,np,dp,mosmix?.probability].filter(Boolean),
    hourly:selected.map(h=>({valid_at:h.time,temperature_c:h.temp_c,...(primary===gfs ? {grid_latitude:h.grid_latitude,grid_longitude:h.grid_longitude} : {condition:h.condition,wind_speed_kmh:h.wind_kmh,wind_gust_kmh:h.gust_kmh,wind_from_degrees:h.wind_from_degrees,humidity_pct:h.humidity_pct,pressure_hpa:h.pressure_hpa})})),
    coverage:{complete,first_valid_at:selected[0].time,last_valid_at:selected[selected.length-1].time,sample_count:selected.length,sampling_max_hours:maxStep,
      method:'High and low are extrema of source-issued instantaneous forecast samples strictly inside [window_start, window_end). No interpolation or invented continuous extrema.'},
    confidence:null,
    confidence_definition:'No calibrated forecast-accuracy probability is supplied; coverage.complete describes temporal source-horizon coverage only.',
     sources,met_transport:metTransport,model_updated_at:primary===met ? metData?.properties?.meta?.updated_at : null,
    coordinate_source:g.coordinate_source || (g.qid ? `https://www.wikidata.org/wiki/${g.qid}` : 'caller'),timezone_source:g.timezone_source || (opts.timezone ? 'caller' : null),
     cross_check:check,national_forecast:official,ndfd_forecast:ndfd,mosmix_forecast:mosmix,limitations,
    attribution:deps.attribution+(gfs.length ? ' NOAA/NCEP GFS data via NSF Unidata/UCAR; US Government data, UCAR terms at https://www.ucar.edu/terms-of-use/data (CC BY 4.0 where applicable). Kelvin temperatures converted to Celsius by SkyWire. ' : ' ')+(official?.samples ? us ? 'US National Weather Service hourly forecast, US Government open data (https://www.weather.gov/disclaimer). Fahrenheit cross-check temperatures converted to Celsius by SkyWire. ' : 'ECCC citypage data; national text quoted unchanged. Contains information licensed under the Open Government Licence – Canada (https://open.canada.ca/en/open-government-licence-canada). ' : '')+(ndfd?.samples ? 'NOAA/NWS National Digital Forecast Database, US Government open data (https://www.weather.gov/disclaimer). DWML Celsius samples and original 12-hour probability periods parsed and summarised by SkyWire. ' : '')+(official?.area ? 'Source: Japan Meteorological Agency (https://www.jma.go.jp/jma/kishou/info/coment.html), Public Data License 1.0; probabilities parsed and summarised by SkyWire, original Japanese narratives retained unchanged. Not an official JMA product. ' : '')+'IANA tzdb is public domain.',
       mosmix_attribution:mosmix?.status==='available' ? MOSMIX_CREDIT : null,
        wind_attribution:gfsWind?.status==='available' ? 'NOAA/NCEP GFS via NSF Unidata/UCAR; US Government data, UCAR repository terms at https://www.ucar.edu/terms-of-use/data. SkyWire computes vector magnitudes from published 10-m wind components and converts m/s to km/h. Not an official NOAA product.' : null,
        gust_attribution:gfsGust?.status==='available' ? 'NOAA/NCEP GFS surface gust via NSF Unidata/UCAR; US Government data, UCAR repository terms at https://www.ucar.edu/terms-of-use/data. Published gust samples converted m/s to km/h by SkyWire. Not an official NOAA product.' : null,
      as_of:new Date(now).toISOString(),
     // Legacy aliases remain lossless at the end, after canonical and provenance
     // fields, so bounded readers see the useful answer before duplicate detail.
      answer:summary,days:forecast}, opts, raw);
}
