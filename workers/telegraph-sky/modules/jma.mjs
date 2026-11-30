import STATIONS from './jma-stations.mjs';

const BASE = 'https://www.data.jma.go.jp/stats/etrn/view/daily_s1.php';
const TERMS = 'https://www.jma.go.jp/jma/en/copyright.html';
const SYMBOLS = 'https://www.data.jma.go.jp/stats/data/mdrr/man/remark.html';
const round = value => Math.round(value * 1e6) / 1e6;

function textOf(value) {
  return String(value).replace(/<br\s*\/?\s*>/gi, ' ').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ').trim();
}
function cells(row, tag) {
  return [...row.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi'))]
    .map(m => ({ attrs: m[1], text: textOf(m[2]), html: m[2] }));
}
function span(attrs, name) {
  const match = attrs.match(new RegExp(`\\b${name}\\s*=\\s*["']?(\\d+)`, 'i'));
  const value = match ? Number(match[1]) : 1;
  if (value < 1 || value > 30) throw new Error('unsupported JMA header span');
  return value;
}
function columns(rows) {
  const headerRows = rows.filter(row => /<th\b/i.test(row));
  if (headerRows.length !== 4) throw new Error('unsupported JMA daily table header');
  const grid = Array.from({ length: 4 }, () => []);
  for (let r = 0; r < 4; r++) {
    let c = 0;
    for (const cell of cells(headerRows[r], 'th')) {
      while (grid[r][c] !== undefined) c++;
      const width = span(cell.attrs, 'colspan'), height = span(cell.attrs, 'rowspan');
      if (r + height > 4 || c + width > 30) throw new Error('invalid JMA header dimensions');
      for (let y = r; y < r + height; y++) for (let x = c; x < c + width; x++) {
        if (grid[y][x] !== undefined) throw new Error('overlapping JMA header cells');
        grid[y][x] = cell.text;
      }
      c += width;
    }
  }
  const count = grid[0].length;
  if (grid.some(row => row.length !== count || row.some(cell => !cell))) throw new Error('incomplete JMA headers');
  const paths = Array.from({ length: count }, (_, c) => [...new Set(grid.map(row => row[c]))]);
  const locate = (group, leaf) => {
    const indices = paths.flatMap((path, i) => path.includes(group) && path.includes(leaf) ? [i] : []);
    if (indices.length !== 1) throw new Error('ambiguous JMA daily field');
    return indices[0];
  };
  return { count, max: locate('気温(℃)', '最高'), min: locate('気温(℃)', '最低'),
    precip: locate('降水量(mm)', '合計'), condition: locate('天気概況', '昼 (06:00-18:00)'),
    night: locate('天気概況', '夜 (18:00-翌日06:00)') };
}
function acceptedCell(cell) {
  return !!cell && /\bclass\s*=\s*["']data_0_0["']/i.test(cell.attrs);
}
function measurement(cell, precipitation = false) {
  if (!acceptedCell(cell)) return null;
  if (precipitation && cell.text === '--') return 0;
  if (!/^-?\d+(?:\.\d+)?$/.test(cell.text)) return null;
  const value = Number(cell.text);
  return Number.isFinite(value) && (precipitation ? value >= 0 && value <= 2000 : value >= -90 && value <= 60) ? value : null;
}
export function dailyUrl(station, date) {
  return BASE + '?' + new URLSearchParams({ prec_no: station.prec_no, block_no: station.wmo,
    year: date.slice(0,4), month: String(Number(date.slice(5,7))), day: '', view: '' });
}
export function parseJma(text, station, date) {
  if (text.length > 250000) throw new Error('JMA response exceeds daily-table bound');
  const heading = textOf((String(text).match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i) || [])[1] || '');
  if (!heading.startsWith(station.name + '（') || !heading.includes(`${Number(date.slice(0,4))}年${Number(date.slice(5,7))}月（日ごとの値）`) || !heading.endsWith('主な要素')) throw new Error('JMA station/month heading mismatch');
  const links = [...text.matchAll(/href=["']([^"']*index\.php\?[^"']+)["']/g)].map(m => new URL(m[1], BASE));
  if (!links.some(url => url.searchParams.get('prec_no') === station.prec_no && url.searchParams.get('block_no') === station.wmo && Number(url.searchParams.get('year')) === Number(date.slice(0,4)) && Number(url.searchParams.get('month')) === Number(date.slice(5,7)))) throw new Error('JMA station/year/month link mismatch');
  const tables = [...text.matchAll(/<table\b[^>]*\bid=["']tablefix1["'][^>]*>([\s\S]*?)<\/table>/gi)];
  if (tables.length !== 1) throw new Error('missing or duplicate JMA daily table');
  const rows = [...tables[0][1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m => m[1]);
  const index = columns(rows);
  const matches = rows.map(row => cells(row, 'td')).filter(row => row.length && row[0].text === String(Number(date.slice(8,10))));
  if (!matches.length) return null;
  if (matches.length !== 1 || matches[0].length !== index.count) throw new Error('invalid JMA daily row dimensions/identity');
  const row = matches[0], anchor = row[0].html.match(/href=["']([^"']+)["']/);
  if (!anchor) throw new Error('missing JMA dated row link');
  const request = new URL(anchor[1], BASE).searchParams;
  if (request.get('block_no') !== station.wmo || request.get('prec_no') !== station.prec_no || Number(request.get('year')) !== Number(date.slice(0,4)) || Number(request.get('month')) !== Number(date.slice(5,7)) || Number(request.get('day')) !== Number(date.slice(8,10))) throw new Error('JMA exact dated row link mismatch');
  const values = { temp_max_c: measurement(row[index.max]), temp_min_c: measurement(row[index.min]), precipitation_mm: measurement(row[index.precip], true) };
  if (values.temp_max_c !== null && values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) throw new Error('JMA extrema inverted');
  const condition = acceptedCell(row[index.condition]) && !/^(?:--|\/\/\/|×|#)?$/.test(row[index.condition].text) ? row[index.condition].text : null;
  const precip = row[index.precip].text;
  return { date, values, condition, night_condition: acceptedCell(row[index.night]) ? row[index.night].text : null,
    precipitation_trace: values.precipitation_mm === null ? null : precip === '0.0',
    precipitation_reporting: precip === '0.0' ? { displayed: precip, lower_bound_mm: 0, upper_bound_exclusive_mm: 0.5, meaning: 'JMA reports precipitation below 0.5 mm as 0.0; the canonical number retains that display value, not an exact zero measurement.' } : precip === '--' ? { displayed: precip, meaning: 'JMA no occurrence symbol; converted to zero precipitation, not a missing value.' } : { displayed: precip },
    raw_row: rows.find(row => cells(row, 'td')[0]?.text === String(Number(date.slice(8,10)))),
    raw_fields: { temp_max_c: row[index.max], temp_min_c: row[index.min], precipitation_mm: row[index.precip], condition: row[index.condition] }, heading };
}
export function japanNearby(g, date, candidates, distance) {
  return candidates.flatMap(noaa => {
    if (!/^JA(?:0000|M000)\d{5}$/.test(noaa.id) || noaa.id.slice(-5) !== noaa.wmo) return [];
    const jma = STATIONS[noaa.wmo];
    if (!jma || jma.end_date && date > jma.end_date) return [];
    const histories = (jma.history || []).filter(row => row.start_date <= date && (!row.end_date || date <= row.end_date));
    if (histories.length !== 1) return [];
    const history = histories[0], point = { lat: history.lat, lon: history.lon };
    if (distance(point, noaa) > 2 || distance(g, point) > 50) return [];
    const { history: allHistory, ...metadata } = jma;
    return [{ ...metadata, ...point, historical_metadata: history, noaa_id: noaa.id, noaa_lat: noaa.lat, noaa_lon: noaa.lon,
      identity_distance_km: round(distance(point, noaa)), distance_km: round(distance(g, point)) }];
  }).sort((a,b) => a.distance_km - b.distance_km || a.wmo.localeCompare(b.wmo)).slice(0,3);
}
export async function japaneseDaily(g, date, candidates, source, tools, noaa) {
  const stations = japanNearby(g, date, candidates, tools.distance), attempts = [];
  let chosen = null;
  for (const station of stations) {
    const url = dailyUrl(station, date);
    try {
      const record = parseJma(await source(url,  Date.now() - Date.parse(date+'T00:00:00Z') > 7*864e5 ? 86400 : 900, 'text', 4000, 1), station, date);
      attempts.push({ wmo: station.wmo, url, status: record?.values.temp_max_c !== null && record ? 'daily_maximum_available' : 'no_accepted_maximum' });
      if (record && record.values.temp_max_c !== null) {
        chosen ||= { station, record, url };
        if (Object.values(record.values).every(value => value !== null)) { chosen = { station, record, url }; break; }
      }
    } catch (error) {
      attempts.push({ wmo: station.wmo, url, status: 'unavailable_or_invalid', detail: String(error).slice(0,180) });
    }
    if (station !== stations[stations.length-1]) await new Promise(resolve => setTimeout(resolve, 300));
  }
  if (!chosen) return { answer: null, attempts };
  const { station, record, url } = chosen;
  const matches = (noaa.raw_records || []).filter(row => row.STATION === station.noaa_id && row.DATE === date);
  if (matches.length > 1) throw new Error('duplicate NOAA station/date records');
  const row = matches[0];
  const values = { ...record.values };
  const check = { source: 'NOAA NCEI GHCN-Daily distribution of Japanese station observations', url: noaa.url,
    station_id: station.noaa_id, status: 'no_matching_quality_accepted_station_record',
    independence: 'Separate distributor; Japanese records can originate from JMA. This is not independent observing-instrument verification.' };
  if (row && tools.distance(station, { lat: Number(row.LATITUDE), lon: Number(row.LONGITUDE) }) <= 2) {
    check.values = { temp_max_c: tools.noaaValue(row,'TMAX'), temp_min_c: tools.noaaValue(row,'TMIN'), precipitation_mm: tools.noaaValue(row,'PRCP') };
    // NOAA documents H extrema as hourly-sample extrema and S/2 as synoptic
    // summaries, not original daily observing-day statistics. Retain their real
    // values/deltas as context, but never assert equivalence to JMA local days.
    const comparable = { ...check.values };
    check.excluded_from_equivalent_day_comparison = {};
    for (const [field, element] of [['temp_max_c','TMAX'],['temp_min_c','TMIN'],['precipitation_mm','PRCP']]) {
      const flags = String(row[element+'_ATTRIBUTES'] || '').split(',');
      if ((element !== 'PRCP' && flags[0] === 'H') || ['S','2'].includes(flags[2])) {
        comparable[field] = null;
        check.excluded_from_equivalent_day_comparison[field] = { attributes: row[element+'_ATTRIBUTES'], reason: 'Hourly/synoptic-derived statistic; equivalence to the JMA local observing-day statistic is not established.', documentation: 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/readme.txt' };
      }
    }
    check.contextual_differences = tools.compare(values,check.values).differences;
    Object.assign(check, tools.compare(values, comparable));
    check.independence = 'Separate distributor; Japanese records may originate from JMA. Hourly/synoptic-derived fields are not equivalent-day corroboration or independent instruments.';
    check.raw_record = row;
    if (check.status === 'disagreement') for (const [field, delta] of Object.entries(check.differences)) if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) values[field] = null;
  } else if (row) check.status = 'station_coordinate_mismatch';
  if (noaa.status === 'unavailable') { check.status = 'unavailable'; check.detail = noaa.detail; }
  const limitations = [
    'Station observations represent the named JMA station, not a spatially uniform city measurement.',
    'JMA position is selected from the published station-history interval covering the requested date. Exact WMO identity and NOAA inventory agreement within 2 km are required.',
    'Condition text is copied in original Japanese for the source daytime period, not model-translated or inferred from rainfall.',
    'Original archives can revise historical records. Retrieved/expiry timestamps are retained.'
  ];
  if (!check.status.startsWith('agrees')) limitations.push('No successful full independent-distribution agreement is claimed; the complete original observation and cross-check outcome are retained.');
  if (record.precipitation_trace) limitations.push(record.precipitation_reporting.meaning);
  for (const [field,value] of Object.entries(values)) if (value === null) limitations.push(`${field} missing or conflicting; null is not zero.`);
  const summary = `Recorded weather for ${g.asked || g.name} on ${date} at JMA ${station.name} (WMO ${station.wmo}, ${Math.round(station.distance_km*10)/10} km from the resolved place): high ${values.temp_max_c === null ? 'unverified' : values.temp_max_c+' degrees Celsius'}; low ${values.temp_min_c === null ? 'unverified' : values.temp_min_c+' degrees Celsius'}; precipitation ${values.precipitation_mm === null ? 'unverified' : values.precipitation_mm+' mm'+(record.precipitation_trace ? ' (reported 0.0: below 0.5 mm)' : '')}. Original JMA daily observations, not a current forecast. NOAA distribution check: ${check.status}.${record.condition ? ` Recorded daytime condition (original Japanese, 06:00–18:00 JST): ${record.condition}.` : ' Recorded daytime condition unavailable.'}`;
  return { attempts, answer: { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked || g.name, resolved_location: g.name,
    date, ...values, condition: record.condition, summary, status: values.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
    verdict: check.status === 'disagreement' ? 'Unverified' : 'Reported', latitude: g.lat, longitude: g.lon, wikidata_id: g.qid,
    station: { id: 'JMA'+station.wmo, ...station }, observation_kind: 'daily_station_observation',
    observing_day: { date, source: 'Japan Meteorological Agency', documentation: 'https://www.data.jma.go.jp/stats/data/mdrr/man/nikkai.html', note: 'JMA source date retained. Current daily statistics end at 24:00 Japan Standard Time; older observing-day conventions can differ. No UTC-day relabelling.' },
    condition_period: { start: date+'T06:00:00+09:00', end: date+'T18:00:00+09:00', language: 'ja', original_text: record.condition },
    source: 'Japan Meteorological Agency original daily archive', source_values: record.values, raw_record: record,
    sources: [{ name: 'JMA original daily observations', url }, ...(noaa.url ? [{ name: check.source, url: noaa.url }] : []), { name: 'JMA station metadata', url: station.metadata_url }, { name: 'JMA dated station history', url: station.history_url }],
    noaa_check: { ...noaa, raw_records: undefined }, cross_check: check, station_attempts: attempts, limitations,
    coordinate_source: g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
    precipitation_trace: values.precipitation_mm === null ? null : record.precipitation_trace, precipitation_reporting: record.precipitation_reporting,
    attribution: `Source: Japan Meteorological Agency website (${url}); JMA website Terms of Use (${TERMS}) permit use under CC BY 4.0. Station metadata from ${station.metadata_url}. Daily subset parsed and structured by SkyWire; JMA no-occurrence symbol converted to zero with original marker retained. This is an edited SkyWire result, not an official government product or endorsement. Quality-symbol definitions: ${SYMBOLS}. NOAA GHCN-Daily distribution check retained; coordinates from Wikidata CC0 or caller.`,
    as_of: new Date().toISOString() } };
}
