// Original ECCC reports, exact station/local-standard day. No inferred daily
// weather label and no change to the daily temperature/precipitation statistics.
const API = 'https://api.weather.gc.ca/collections/climate-hourly/items';
const CSV = 'https://climate.weather.gc.ca/climate_data/bulk_data_e.html';
const missing = text => !text || ['NA', 'N/A', 'M', 'MM'].includes(text);
const clean = text => typeof text === 'string' ? text.trim() : '';
const separation = (a,b) => {
  const rad = n => n * Math.PI / 180;
  return 12742 * Math.asin(Math.min(1,Math.sqrt(Math.sin(rad(b.lat-a.lat)/2)**2 +
    Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2)));
};
export function hourlyUrl(cid,date) {
  const [y,m,d] = date.split('-').map(Number);
  return `${API}?${new URLSearchParams({CLIMATE_IDENTIFIER:cid,LOCAL_YEAR:y,LOCAL_MONTH:m,LOCAL_DAY:d,limit:24,f:'json'})}`;
}
export function hourlyCsvUrl(stnId,date) {
  const [y,m,d] = date.split('-').map(Number);
  return `${CSV}?${new URLSearchParams({format:'csv',stationID:stnId,Year:y,Month:m,Day:d,timeframe:1})}`;
}
function localHourMatches(p,date,h) {
  const prefix = `${date} ${String(h).padStart(2,'0')}`;
  if (p.LOCAL_DATE === `${prefix}:00:00`) return true;
  // ECCC's UTC-hour reports in Newfoundland can land at HH:30 LST.
  // Preserve the original timestamp; accept that phase only when the source's
  // own exact UTC hour establishes the Newfoundland standard offset (-03:30).
  if (p.LOCAL_DATE !== `${prefix}:30:00` || typeof p.UTC_DATE !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:00:00$/.test(p.UTC_DATE)) return false;
  const local = Date.parse(p.LOCAL_DATE.replace(' ','T')+'Z');
  const utc = Date.parse(p.UTC_DATE+'Z');
  return Number.isFinite(local) && Number.isFinite(utc) && local-utc === -210*60000;
}
export function parseHourly(data,station,stnId,date) {
  // GeoMet emits a next link whenever rows exactly fill the requested limit,
  // even when numberMatched is 24. Count plus unique 0..23 hours establishes
  // completeness; a cosmetic next link does not imply a missing observation.
  if (data?.type !== 'FeatureCollection' || data.numberMatched !== 24 || data.numberReturned !== 24 ||
      !Array.isArray(data.features) || data.features.length !== 24) throw new Error('incomplete hourly station/day collection');
  const [y,m,d] = date.split('-').map(Number), cid = station.id.slice(-7), hours = new Map();
  for (const f of data.features) {
    const p = f?.properties, co = f?.geometry?.coordinates, h = p?.LOCAL_HOUR;
    if (!p || f.type !== 'Feature' || f.geometry?.type !== 'Point' || !Array.isArray(co) || !co.slice(0,2).every(Number.isFinite) || co.length < 2 ||
        p.CLIMATE_IDENTIFIER !== cid || p.STN_ID !== stnId || p.LOCAL_YEAR !== y || p.LOCAL_MONTH !== m || p.LOCAL_DAY !== d ||
        !Number.isInteger(h) || h < 0 || h > 23 || hours.has(h) || f.id !== `${cid}.${y}.${m}.${d}.${h}` || p.ID !== f.id ||
        !localHourMatches(p,date,h) || separation(station,{lat:co[1],lon:co[0]}) > 2) throw new Error('hourly station/date/geometry identity mismatch');
    const text = clean(p.WEATHER_ENG_DESC);
    if (text.length > 128 || /[\x00-\x1f\x7f]/.test(text)) throw new Error('invalid original weather description');
    hours.set(h,{local_hour:h,local_time:p.LOCAL_DATE,description:clean(p.FLAG) || missing(text) ? null : text});
  }
  return [...hours.values()].sort((a,b) => a.local_hour-b.local_hour);
}
function csvRows(text) {
  const rows = []; let row = [], value = '', quoted = false;
  const s = String(text).replace(/^\uFEFF/,'');
  for (let i=0;i<s.length;i++) {
    const c=s[i];
    if (c==='"') { if (quoted && s[i+1]==='"') { value+='"'; i++; } else quoted=!quoted; }
    else if (c===',' && !quoted) { row.push(value); value=''; }
    else if (c==='\n' && !quoted) { row.push(value.replace(/\r$/,'')); rows.push(row); row=[]; value=''; }
    else value+=c;
  }
  if (quoted) throw new Error('unterminated hourly CSV');
  if (value || row.length) { row.push(value.replace(/\r$/,'')); rows.push(row); }
  const header=rows.shift() || [];
  if (!['Climate ID','Date/Time (LST)','Weather','Flag','Latitude (y)','Longitude (x)'].every(h => header.includes(h)) || new Set(header).size !== header.length) throw new Error('unsupported hourly CSV header');
  return rows.filter(r => r.length===header.length).map(r => Object.fromEntries(header.map((h,i) => [h,r[i]])));
}
export function corroborateCsv(text,station,date,hours) {
  const rows=csvRows(text).filter(r => r['Climate ID']===station.id.slice(-7) && r['Date/Time (LST)'].startsWith(date+' '));
  if (rows.length !== 24) throw new Error('incomplete hourly CSV station/day');
  const byTime=new Map(rows.map(r => [r['Date/Time (LST)'],r]));
  if (byTime.size !== 24) throw new Error('duplicate hourly CSV time');
  for (const h of hours) {
    const r=byTime.get(h.local_time.slice(0,16)),lat=Number(r?.['Latitude (y)']),lon=Number(r?.['Longitude (x)']);
    const weather=clean(r?.Weather), description=clean(r?.Flag) || missing(weather) ? null : weather;
    if (!r || !r['Latitude (y)'] || !r['Longitude (x)'] || !Number.isFinite(lat) || !Number.isFinite(lon) ||
        separation(station,{lat,lon}) > 2 || description !== h.description) throw new Error('hourly CSV description/geometry disagreement');
  }
  return true;
}
export async function canadianConditions(answer,source) {
  if (answer.condition != null || answer.temp_max_c == null || !answer.station?.id.startsWith('CAN')) return answer;
  const daily=answer.raw_record?.type==='Feature' ? answer.raw_record : answer.cross_check?.raw_record;
  const p=daily?.properties;
  if (!p || p.CLIMATE_IDENTIFIER !== answer.station.id.slice(-7) || p.LOCAL_DATE?.slice(0,10) !== answer.date ||
      !Number.isInteger(p.STN_ID) || p.STN_ID <= 0) return answer;
  const ttl=Date.now()-Date.parse(answer.date+'T00:00:00Z') > 7*864e5 ? 86400 : 900;
  const url=hourlyUrl(p.CLIMATE_IDENTIFIER,answer.date),csvUrl=hourlyCsvUrl(p.STN_ID,answer.date);
  const result={...answer,condition_check:{status:'unavailable',url,station_id:answer.station.id,stn_id:p.STN_ID,date:answer.date,
    independence:'Two distributions of the originating ECCC station observations, not independent instruments.'}};
  try {
    const hours=parseHourly(await source(url,ttl,'json',4000,1),answer.station,p.STN_ID,answer.date);
    result.sources=[...answer.sources,{name:'ECCC exact-station hourly condition reports',url}];
    const reported=hours.filter(h => h.description !== null);
    Object.assign(result.condition_check,{hours_present:24,descriptions_present:reported.length,
      status:reported.length ? 'awaiting_csv_corroboration' : 'no_reported_condition_descriptions'});
    if (!reported.length) return result;
    result.condition_check.csv_url=csvUrl;
    const text=await source(csvUrl,ttl,'text',4000,1);
    corroborateCsv(text,answer.station,answer.date,hours);
    result.sources.push({name:'ECCC hourly climate CSV corroboration',url:csvUrl});
    result.condition_observations=reported.map(h => ({...h,source_url:url}));
    const descriptions=[...new Set(reported.map(h => h.description))];
    result.condition=`Hourly reports (local standard time; ${reported.length}/24 descriptions): ${descriptions.join('; ')}`;
    result.summary=answer.summary+` Recorded conditions: ${result.condition}. These are reported hourly descriptions, not an inferred whole-day dominant condition.`;
    result.condition_check.status='agrees_with_same_origin_hourly_csv';
    result.limitations=[...answer.limitations,'Condition text lists only source-reported hourly descriptions in local standard time. Missing descriptions are not clear weather; daily extrema and precipitation are not recomputed from hourly samples.'];
  } catch(error) {
    result.condition_check.status='unavailable_or_unverified';
    result.condition_check.detail=String(error).slice(0,160);
  }
  return result;
}
