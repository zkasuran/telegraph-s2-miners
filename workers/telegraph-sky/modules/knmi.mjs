import STATIONS from './knmi-stations.mjs';

const BASE = 'https://daggegevens.knmi.nl/klimatologie/daggegevens';
const TERMS = 'https://www.knmi.nl/copyright';
const DOCUMENTATION = 'https://www.knmi.nl/kennis-en-datacentrum/achtergrond/daggegevens-van-het-weer';
const normalize = name => String(name).toUpperCase().replace(/\b(?:AIRPORT|NL)\b/g, '').replace(/[^A-Z0-9]/g, '');
const nameMatches = (name, official) => {
  const tokens = String(name).toUpperCase().replace(/\b(?:AIRPORT|NL)\b/g, '').match(/[A-Z0-9]+/g) || [];
  const officialTokens = String(official).toUpperCase().match(/[A-Z0-9]+/g) || [];
  return tokens.length > 0 && tokens.every(token => officialTokens.includes(token));
};

export function matchKnmi(station, distance) {
  if (!station.id.startsWith('NL')) return null;
  // An exact WMO number, or matching name AND a unique position match, is
  // required. Current positions are not represented as dated station history.
  const matches = STATIONS.filter(row => distance(station, row) <= 2 &&
    (station.wmo === '06' + row.id || nameMatches(station.name, row.name)));
  return matches.length === 1 ? matches[0] : null;
}

export function knmiUrl(station, date) {
  const compact = date.replace(/-/g, '');
  return BASE + '?' + new URLSearchParams({ stns: station.id, start: compact, end: compact, vars: 'ALL' });
}

export function parseKnmi(text, station, date, distance) {
  if (text.length > 40000 || !text.includes('SOURCE: ROYAL NETHERLANDS METEOROLOGICAL INSTITUTE (KNMI)')) throw new Error('invalid or oversized KNMI single-day response');
  const lines = text.split(/\r?\n/);
  const metadata = lines.flatMap(line => {
    const m = line.match(/^#\s+(\d{3})\s+([\d.]+)\s+([\d.]+)\s+(-?[\d.]+)\s+(.+)$/);
    return m ? [{ id: m[1], lon: Number(m[2]), lat: Number(m[3]), name: m[5].trim() }] : [];
  });
  if (metadata.length !== 1 || metadata[0].id !== station.id || normalize(metadata[0].name) !== normalize(station.name) || distance(station, metadata[0]) > 0.2) throw new Error('KNMI station identity/position mismatch');
  const headers = lines.filter(line => /^#\s*STN,YYYYMMDD,/.test(line));
  if (headers.length !== 1) throw new Error('missing or duplicate KNMI column header');
  const columns = headers[0].replace(/^#\s*/, '').split(',').map(x => x.trim());
  if (new Set(columns).size !== columns.length || !['TN', 'TX', 'RH', 'NG'].every(x => columns.includes(x))) throw new Error('ambiguous or incomplete KNMI columns');
  for (const field of ['TN', 'TX']) if (!new RegExp(`^# ${field}\\s+:.*${field === 'TN' ? 'Minimum' : 'Maximum'} temperature \\(in 0\\.1 degrees Celsius\\)`, 'm').test(text)) throw new Error('unsupported KNMI temperature units');
  if (!/^# RH\s+:.*Daily precipitation amount \(in 0\.1 mm\) \(-1 for <0\.05 mm\)/m.test(text) || !/^# NG\s+:.*Mean daily cloud cover \(in octants; 9=sky invisible\)/m.test(text)) throw new Error('unsupported KNMI precipitation/cloud units');
  const records = lines.filter(line => line.trim() && !line.trim().startsWith('#'));
  if (!records.length) return null;
  if (records.length !== 1) throw new Error('KNMI single-day request returned multiple records');
  const cells = records[0].split(',').map(x => x.trim());
  if (cells.length !== columns.length) throw new Error('KNMI row/column dimensions mismatch');
  const row = Object.fromEntries(columns.map((key, i) => [key, cells[i]]));
  if (row.STN !== station.id || row.YYYYMMDD !== date.replace(/-/g, '')) throw new Error('KNMI station/date row mismatch');
  const number = value => /^-?\d+$/.test(value) ? Number(value) : null;
  const temperature = value => { const n = number(value); return n !== null && n >= -900 && n <= 600 ? n / 10 : null; };
  const rain = number(row.RH);
  const values = { temp_max_c: temperature(row.TX), temp_min_c: temperature(row.TN), precipitation_mm: rain === -1 ? 0 : rain !== null && rain >= 0 && rain <= 20000 ? rain / 10 : null };
  if (values.temp_max_c !== null && values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) throw new Error('KNMI extrema inverted');
  const cloud = number(row.NG), acceptedCloud = cloud !== null && cloud >= 0 && cloud <= 9 ? cloud : null;
  return { date, station: metadata[0], values, condition: acceptedCloud === null ? null : `Mean daily cloud cover (in octants): ${acceptedCloud}${acceptedCloud === 9 ? ' (sky invisible)' : ''}`,
    cloud_cover_octants: acceptedCloud, precipitation_trace: values.precipitation_mm === null ? null : rain === -1,
    precipitation_reporting: rain === -1 ? { source_value: '-1', lower_bound_mm: 0, upper_bound_exclusive_mm: 0.05, meaning: 'KNMI reports less than 0.05 mm as -1; canonical zero retains that trace flag and is not an exact-zero claim.' } : { source_value: row.RH, scale_mm: 0.1 },
    raw_record: row, raw_line: records[0], column_header: headers[0] };
}

export function dutchNearby(g, candidates, distance) {
  const unique = new Map();
  for (const candidate of candidates) {
    const station = matchKnmi(candidate, distance);
    if (!station || distance(g, station) > 50) continue;
    if (!unique.has(station.id)) unique.set(station.id, { ...station, noaa_stations: [], distance_km: distance(g, station) });
    unique.get(station.id).noaa_stations.push(candidate);
  }
  return [...unique.values()].sort((a, b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id)).slice(0, 3);
}

export async function dutchDaily(g, date, candidates, source, tools, noaa) {
  const stations = dutchNearby(g, candidates, tools.distance), attempts = [];
  let chosen = null;
  for (const station of stations) {
    const url = knmiUrl(station, date);
    try {
      const record = parseKnmi(await source(url, Date.now() - Date.parse(date + 'T00:00:00Z') > 7 * 864e5 ? 86400 : 900, 'text', 4000, 1), station, date, tools.distance);
      attempts.push({ station_id: station.id, url, status: record && record.values.temp_max_c !== null ? 'daily_maximum_available' : 'no_accepted_daily_maximum' });
      if (record && record.values.temp_max_c !== null) {
        chosen ||= { station, record, url };
        if (Object.values(record.values).every(value => value !== null)) { chosen = { station, record, url }; break; }
      }
    } catch (error) {
      attempts.push({ station_id: station.id, url, status: 'unavailable_or_invalid', detail: String(error).slice(0, 180) });
    }
    if (station !== stations[stations.length - 1]) await new Promise(resolve => setTimeout(resolve, 300));
  }
  if (!chosen) return { answer: null, attempts };
  const { station, record, url } = chosen, values = { ...record.values };
  const matches = (noaa.raw_records || []).filter(row => row.DATE === date && station.noaa_stations.some(s => s.id === row.STATION));
  if (new Set(matches.map(row => row.STATION)).size !== matches.length) throw new Error('duplicate NOAA station/date records');
  // Source/measurement flags determine statistical comparability, never the
  // observed values. All matched rows remain visible, including sampled extrema.
  const check = { source: 'NOAA NCEI GHCN-Daily distribution', url: noaa.url, status: noaa.status === 'unavailable' ? 'unavailable' : 'no_matching_quality_accepted_station_record', detail: noaa.detail,
    independence: 'Separate distributions, potentially the same originating instrument. Current-coordinate/name or WMO matching is not historical site-position certification.', matched_records: [], differences: {}, tolerances: { temperature_c: 0.6, precipitation_mm: 0.3 } };
  let conflict = false;
  for (const row of matches) {
    const coordinates = { lat: Number(row.LATITUDE), lon: Number(row.LONGITUDE) };
    if (!Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lon) || tools.distance(station, coordinates) > 2) {
      check.matched_records.push({ raw_record: row, status: 'station_coordinate_mismatch' }); continue;
    }
    const rawValues = { temp_max_c: tools.noaaValue(row, 'TMAX'), temp_min_c: tools.noaaValue(row, 'TMIN'), precipitation_mm: tools.noaaValue(row, 'PRCP') };
    const comparable = { ...rawValues }, excluded = {};
    for (const [field, element] of [['temp_max_c', 'TMAX'], ['temp_min_c', 'TMIN'], ['precipitation_mm', 'PRCP']]) {
      const flags = String(row[element + '_ATTRIBUTES'] || '').split(',');
      if (element !== 'PRCP' && flags[0] === 'H' || ['S', '2'].includes(flags[2])) {
        comparable[field] = null;
        excluded[field] = { attributes: row[element + '_ATTRIBUTES'], reason: 'Hourly/synoptic-derived statistic is not equivalent to original KNMI 00–24 UT daily statistics.', documentation: 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/readme.txt' };
      }
    }
    const comparison = tools.compare(record.values, comparable);
    check.matched_records.push({ raw_record: row, values: rawValues, contextual_differences: tools.compare(record.values, rawValues).differences, excluded_from_equivalent_day_comparison: excluded, ...comparison });
    for (const [field, delta] of Object.entries(comparison.differences)) {
      check.differences[field] = Math.max(check.differences[field] || 0, delta);
      if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) { values[field] = null; conflict = true; }
    }
  }
  if (matches.length && !Object.keys(check.differences).length) check.status = 'no_comparable_values';
  if (Object.keys(check.differences).length) check.status = conflict ? 'disagreement' : 'agrees_within_reporting_precision';
  const condition = conflict ? null : record.condition;
  const limitations = [
    'This is a station observation, not a spatially uniform city measurement.',
    'KNMI dates describe 00–24 UT, not local-midnight days. Current header coordinates are not dated station history; series may be inhomogeneous.',
    'KNMI conducts weekday quality checks, corrections and supplementation. No per-row measured-versus-filled flag is supplied by this archive.',
    'Condition is the sourced mean daily cloud-cover statistic, not an instantaneous condition, forecast or rain label inferred from precipitation.',
    'Original observations and cached source expiry remain visible; archives may revise records.'
  ];
  if (Object.keys(check.differences).length < 3) limitations.push('No full independent-distribution corroboration is established. Unavailable/sampled NOAA fields remain explicitly disclosed.');
  if (conflict) limitations.push('Comparable-statistic source disagreement; conflicting canonical fields are withheld.');
  if (record.precipitation_trace) limitations.push(record.precipitation_reporting.meaning);
  for (const [field, value] of Object.entries(values)) if (value === null) limitations.push(`${field} missing or conflicting; null is not zero.`);
  const summary = `Recorded weather for ${g.asked || g.name} on ${date} at KNMI ${station.name} (${station.id}, ${Math.round(station.distance_km * 10) / 10} km from the resolved place): high ${values.temp_max_c === null ? 'unverified' : values.temp_max_c + ' degrees Celsius'}; low ${values.temp_min_c === null ? 'unverified' : values.temp_min_c + ' degrees Celsius'}; precipitation ${values.precipitation_mm === null ? 'unverified' : values.precipitation_mm + ' mm' + (record.precipitation_trace ? ' (trace below 0.05 mm)' : '')}. Original KNMI 00–24 UT daily archive, not a current forecast. NOAA distribution check: ${check.status}.${condition ? ' ' + condition + '.' : ' Mean daily cloud-cover statistic unavailable or withheld.'}`;
  return { attempts, answer: { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked || g.name, resolved_location: g.name, date, ...values, condition, summary,
    status: values.temp_max_c === null ? 'source_conflict' : conflict ? 'partially_verified' : 'observed', verdict: conflict ? 'Unverified' : 'Reported',
    latitude: g.lat, longitude: g.lon, wikidata_id: g.qid, station: { ...station, id: 'KNMI' + station.id },
    observation_kind: 'daily_station_observation', observing_day: { date, source: 'KNMI', start: date + 'T00:00:00Z', end_exclusive: new Date(Date.parse(date + 'T00:00:00Z') + 864e5).toISOString(), documentation: DOCUMENTATION, note: 'Original 00–24 UT source date retained without local-day relabelling.' },
    source: 'KNMI original daily station archive', source_values: record.values, raw_record: record, cross_check: check,
    noaa_check: { ...noaa, raw_records: undefined }, sources: [{ name: 'KNMI original daily observations', url }, ...(noaa.url ? [{ name: check.source, url: noaa.url }] : [])],
    station_attempts: attempts, limitations, condition_statistic: 'Mean daily cloud cover (in octants)',
    precipitation_trace: values.precipitation_mm === null ? null : record.precipitation_trace, precipitation_reporting: record.precipitation_reporting,
    coordinate_source: g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
    attribution: `Bron: KNMI (${url}); CC0 website terms (${TERMS}). KNMI is not involved in this derived work and does not necessarily endorse its conclusions. Daily subset and deci-units structured/converted by SkyWire, not an official government product. Definitions: ${DOCUMENTATION}. NOAA GHCN-Daily distribution check retained; coordinates from caller or Wikidata CC0.`, as_of: new Date().toISOString() } };
}
