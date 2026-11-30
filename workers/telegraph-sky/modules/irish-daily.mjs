import STATIONS from './irish-stations.mjs';
import NOAA_STATIONS from './stations.mjs';

const BASE = 'https://clidata.met.ie/cli/climate_data/showdata.php';
const CATALOGUE = BASE + '?action=stations';
const CREDIT = 'Copyright Met Éireann. Source www.met.ie. This data is published under a Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/. Met Éireann does not accept any liability whatsoever for any error or omission in the data, their availability, or for any loss or damage arising from their use. This material has been modified from the original: station/date subset, quality-indicator filtering and structured presentation by SkyWire; no endorsement.';
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const number = s => /^-?\d+(?:\.\d+)?$/.test(String(s).trim()) ? Number(s) : null;
const normalName = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

export function irishNearby(g, date, distance) {
  if (g.country && !/^(?:Ireland|Republic of Ireland)$/i.test(g.country)) return [];
  return STATIONS.filter(s => (!s.open_date || s.open_date <= date) &&
    (!s.close_date || s.close_date === '0000-00-00' || date <= s.close_date))
    .map(s => ({...s, distance_km: distance(g, s)})).filter(s => s.distance_km <= 50)
    .sort((a, b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id)).slice(0, 3);
}

export function irishUrl(s, date) {
  // The advertised subset endpoint currently truncates synoptic files before
  // their data header. Read the publisher's static CSV and select the exact
  // date locally, with shared absolute-expiry caching in the caller.
  return 'https://clidata.met.ie/cli/climate_data/webdata/' + s.file;
}

function noaaSites(station, distance) {
  const found = new Map();
  for (let y=Math.floor(station.lat)-1;y<=Math.floor(station.lat)+1;y++)
    for (let x=Math.floor(station.lon)-1;x<=Math.floor(station.lon)+1;x++)
      for (const row of NOAA_STATIONS[`${y},${x}`] || []) {
        if (!row[0].startsWith('EI')) continue;
        const site = {id:row[0],lat:row[1],lon:row[2],name:row[3]};
        if (distance(station,site) <= 1) found.set(site.id,site);
      }
  return [...found.values()];
}

export function parseIrish(text, s, date, distance) {
  const name = text.match(/^Station Name:\s*(.+)$/m)?.[1]?.trim();
  const coords = text.match(/^Latitude:\s*([+-]?\d+(?:\.\d+)?)\s*,\s*Longitude:\s*([+-]?\d+(?:\.\d+)?)/m);
  if (!name || normalName(name) !== normalName(s.name) || !coords ||
      distance(s, {lat:Number(coords[1]),lon:Number(coords[2])}) > 0.2) return null;
  const observing = text.match(/^\s*date\s*-\s*(.+)$/m)?.[1]?.trim();
  // Only the published UTC daily synoptic format is integrated. Morning
  // climate/rainfall tables must not be silently relabelled as UTC days.
  if (!observing || !/^00 to 00 UTC$/i.test(observing)) return null;
  const lines = text.split(/\r?\n/);
  const h = lines.findIndex(l => /^date,ind,maxtp,ind,mintp,/.test(l));
  if (h < 0 || !/irrd\s*-\s*Indicator for daily tabulated rain \(00hr-24hrZ\)/.test(text)) return null;
  const key = `${date.slice(8)}-${MONTHS[Number(date.slice(5,7))-1]}-${date.slice(0,4)}`;
  const matches = lines.slice(h+1).filter(l => l.split(',')[0] === key);
  if (matches.length !== 1) return null;
  const raw = matches[0], columns = lines[h].split(','), row = raw.split(',').map(v => v.trim());
  if (row.length !== columns.length || columns[8] !== 'rain') return null;
  const temperature = (i, flag) => {
    const v = number(row[i]);
    return v === null || !['0','1'].includes(row[flag]) || v < -90 || v > 60 ||
      (row[flag] === '0' && v < 0) || (row[flag] === '1' && v >= 0) ? null : v;
  };
  const values = {temp_max_c:temperature(2,1),temp_min_c:temperature(4,3),precipitation_mm:null};
  const rain = number(row[8]);
  // 2 means 'trace OR sum'; a multi-day sum must not become a daily amount.
  // Keep its original zero encoding separate, with the ambiguity disclosed.
  if (row[7] === '0' && rain !== null && rain >= 0 && rain <= 2000) values.precipitation_mm = rain;
  if (values.temp_max_c === null || values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) return null;
  const measured = key => {
    const i = columns.indexOf(key);
    return i < 0 ? null : number(row[i]);
  };
  const sunshine = measured('sun'), wind = measured('wdsp'), gust = measured('hg'), gustIndex = columns.indexOf('hg');
  const weather = {
    sunshine_hours:sunshine !== null && sunshine >= 0 && sunshine <= 24 ? sunshine : null,
    mean_wind_kmh:wind !== null && wind >= 0 && wind <= 150 ? Math.round(wind*1.852*1000)/1000 : null,
    wind_gust_kmh:gust !== null && gust >= 0 && gust <= 250 && row[gustIndex-1] === '0' ? Math.round(gust*1.852*1000)/1000 : null
  };
  return {date,station_name:name,values,observing_day:observing,
    daily_weather:weather,
    quality_flags:{temp_max:row[1],temp_min:row[3],precipitation:row[7]},
    precipitation_indicator_note:row[7] === '2' ? 'Publisher indicator 2: trace or sum of precipitation; the daily precipitation amount is withheld.' : null,
    raw_record:{columns,fields:row,line:raw}};
}

export async function irishDaily(g, date, candidates, source, helpers, noaa) {
  const sites = irishNearby(g,date,helpers.distance), attempts = [];
  let selected = null;
  for (const station of sites) {
    const url = irishUrl(station,date);
    try {
      const text = await source(url,900,'text',6000,1);
      const record = parseIrish(text,station,date,helpers.distance);
      attempts.push({station_id:station.id,url,status:record ? 'accepted_daily_record' : 'no_validated_daily_record'});
      if (!record) continue;
      selected = {station,record,url};
      // A source-class/distance-selected station supplies every measurement.
      // Do not search for a more convenient value or combine instruments.
      break;
    } catch (error) { attempts.push({station_id:station.id,url,status:'unavailable',detail:String(error).slice(0,150)}); }
  }
  if (!selected) return null;
  const {station,record,url} = selected;
  const values = {...record.values}, accepted = {...values};
  // The shared NOAA inventory's last-record year can lag this monthly archive.
  // Use its geography only for a unique co-located distribution check; require
  // the actual NOAA response to identify the exact station and requested day.
  const matches = noaaSites(station,helpers.distance);
  let check = {status:noaa.status === 'available' ? 'no_matching_independent_record' : noaa.status,
    source:'NOAA GHCN-Daily distribution',url:noaa.url || null,
    independence:'Separate distribution; same originating observing instrument may be shared. Only uniquely co-located station records are compared.'};
  let secondaryRecords = noaa.raw_records;
  if (matches.length === 1 && !secondaryRecords?.some(r => r.DATE === date && r.STATION === matches[0].id)) {
    const query = new URL('https://www.ncei.noaa.gov/access/services/data/v1');
    query.search = new URLSearchParams({dataset:'daily-summaries',stations:matches[0].id,startDate:date,endDate:date,
      dataTypes:'TMAX,TMIN,PRCP',format:'json',units:'metric',includeAttributes:'true',includeStationName:'true',includeStationLocation:'true'});
    check.url = query.href;
    try { secondaryRecords = await source(query.href,900,'json',4000,1); }
    catch (error) { check.status='unavailable';check.detail=String(error).slice(0,150); }
  }
  if (matches.length === 1 && Array.isArray(secondaryRecords)) {
    const row = secondaryRecords.find(r => r.DATE === date && r.STATION === matches[0].id);
    if (!row) check.status = 'no_matching_independent_record';
    const lat = row ? number(row.LATITUDE) : null, lon = row ? number(row.LONGITUDE) : null;
    const reportedName = row?.NAME ? String(row.NAME).replace(/,\s*EI\s*$/i, '') : '';
    const sameStation = row && lat !== null && lon !== null &&
      helpers.distance(station, {lat,lon}) <= 1 && normalName(reportedName) === normalName(record.station_name);
    if (row && !sameStation) {
      check.status = 'station_identity_disagreement';
      check.station_id = matches[0].id;
      check.raw_record = row;
      check.detail = 'Returned NOAA station name/coordinates do not identify the original observing site; no values compared.';
    }
    if (sameStation) {
      const secondary = {temp_max_c:helpers.noaaValue(row,'TMAX'),temp_min_c:helpers.noaaValue(row,'TMIN'),precipitation_mm:helpers.noaaValue(row,'PRCP')};
      check = {...check,...helpers.compare(values,secondary),station_id:matches[0].id,values:secondary,raw_record:row};
      if (check.status === 'disagreement') for (const [field,delta] of Object.entries(check.differences))
        if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) accepted[field] = null;
    }
  }
  const limitations = ['Daily observations describe the selected station, not a uniform city temperature.',
    'Source dates are 00 to 00 UTC; no date or time-zone shifting.',
    'The original daily archive is updated monthly; absent dates and estimated, defective or accumulated fields are not observations.',
    'Daily weather-condition codes are not provided by this archive; no sunny/rainy label is inferred from precipitation or sunshine duration.'];
  if (!check.values) limitations.push(check.status === 'station_identity_disagreement' ?
    'The NOAA station identity differs from the original observing site; its values are not compared and no corroboration is claimed.' :
    'No matching independent distribution record was available; no corroboration is claimed.');
  if (record.precipitation_indicator_note) limitations.push(record.precipitation_indicator_note);
  for (const [field,value] of Object.entries(accepted)) if (value === null) limitations.push(`${field} unavailable or unverified; null is not zero.`);
  if (check.status === 'disagreement') limitations.push('Conflicting canonical fields are withheld; both source records remain visible.');
  const temp = v => v === null ? 'unverified' : `${v} °C`;
  const rain = accepted.precipitation_mm === null ? 'unverified' : `${accepted.precipitation_mm} mm`;
  const summary = `${date}, ${g.asked}: the recorded daily high was ${temp(accepted.temp_max_c)}, low ${temp(accepted.temp_min_c)}, and precipitation ${rain} at ${record.station_name} (${Math.round(station.distance_km*10)/10} km from the requested place). These are Met Éireann station observations for 00–00 UTC, not a forecast. ${check.values ? 'The co-located NOAA distribution check and its differences are included.' : 'No matching independent distribution record was available.'}${accepted.precipitation_mm === null ? record.precipitation_indicator_note ? ' The daily precipitation amount is withheld because its source indicator is ambiguous.' : ' The daily precipitation amount is unavailable or unverified.' : ''}`;
  return {summary,intent:'WEATHER_FORECAST_VERIFY_GENERAL',location:g.asked,resolved_location:g.name,date,...accepted,
    condition:null,verdict:check.status === 'disagreement' ? 'Unverified' : 'Reported',
    status:accepted.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
    latitude:g.lat,longitude:g.lon,wikidata_id:g.qid,
    station:{id:station.id,name:record.station_name,lat:station.lat,lon:station.lon,distance_km:station.distance_km,metadata_url:CATALOGUE},
    observation_kind:'daily_station_observation',observing_day:{date,source:'Met Éireann',definition:record.observing_day},
    source:'Met Éireann original daily data',sources:[{name:'Met Éireann original daily CSV',url},...(check.url ? [{name:'NOAA distribution check',url:check.url}] : []),
      ...(noaa.url && noaa.url !== check.url ? [{name:'Initial NOAA archive lookup',url:noaa.url}] : [])],
    source_values:values,raw_record:record.raw_record,cross_check:check,official_climate_summary:null,
    limitations,source_access:{},coordinate_source:g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
    quality_flags:record.quality_flags,precipitation_trace:null,daily_weather:record.daily_weather,station_attempts:attempts,
    station_selection:{policy:'synoptic_source_class_then_distance_first_accepted_single_station',radius_km:50},
    attribution:CREDIT,as_of:new Date().toISOString()};
}
