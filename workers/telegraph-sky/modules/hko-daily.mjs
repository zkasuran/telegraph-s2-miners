// Original HKO daily records, used only when the existing GHCN inventory has no
// eligible station. Never derive daily extrema from sampled hourly reports.
const API = 'https://data.weather.gov.hk/weatherAPI/opendata/opendata.php';
// The licensed datasets identify HKO but do not supply instrument coordinates.
// Do not republish website-only station metadata under an unrelated open licence.
const STATION = { id: 'HKO', name: 'Hong Kong Observatory',
  coordinate_status: 'not_supplied_in_licensed_daily_dataset' };
const CREDIT = 'Hong Kong Observatory / Government of the Hong Kong Special Administrative Region; intellectual property rights remain with the Government. Open data published via DATA.GOV.HK, reused under its Terms and Conditions (https://data.gov.hk/en/terms-and-conditions), with source attribution. Values copied and dates formatted by SkyWire; no government endorsement.';
const TITLES = { max: 'Daily Maximum Temperature (°C) at the Hong Kong Observatory',
  min: 'Daily Minimum Temperature (°C) at the Hong Kong Observatory',
  rain: 'Daily Total Rainfall (mm) at the Hong Kong Observatory' };
const FIELDS = { max: 'temp_max_c', min: 'temp_min_c', rain: 'precipitation_mm' };

export function hkoDailyEligible(g, date, distance) {
  const year = Number(date.slice(0, 4));
  if (g.station_id || year < 1884 || year >= 1940 && year <= 1946 ||
      !Number.isFinite(g.lat) || !Number.isFinite(g.lon)) return false;
  // Only the source-resolved city identity is eligible. Neither anonymous
  // coordinates nor mainland/Macao places are guessed into this city station.
  return g.qid === 'Q8646' && g.from_coordinates !== true;
}

export function hkoDailyUrls(date) {
  const year = date.slice(0, 4);
  return {
    max: `${API}?dataType=CLMMAXT&year=${year}&rformat=csv&station=HKO`,
    min: `${API}?dataType=CLMMINT&year=${year}&rformat=csv&station=HKO`,
    rain: `https://data.weather.gov.hk/weatherAPI/cis/csvfile/HKO/${year}/daily_HKO_RF_${year}.csv`,
    report: `${API}?dataType=RYES&date=${date.replace(/-/g, '')}&lang=en&station=HKO`
  };
}

function csvLine(line) {
  const cells = []; let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) { cells.push(cell.trim()); cell = ''; }
    else cell += c;
  }
  if (quoted) throw new Error('unclosed HKO CSV field');
  cells.push(cell.trim()); return cells;
}
function reading(raw, rain) {
  if (rain && raw === 'Trace') return 0;
  if (typeof raw !== 'string' || !/^[+-]?\d+(?:\.\d+)?$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isFinite(n) && (rain ? n >= 0 && n <= 2000 : n >= -90 && n <= 60) ? n : null;
}

export function hkoDailyRecord(text, date, kind) {
  if (!Object.hasOwn(TITLES, kind) || typeof text !== 'string' || text.length > 200000) throw new Error('invalid HKO daily dataset');
  const lines = text.replace(/\uFEFF/g, '').split(/\r?\n/);
  if (csvLine(lines[1] || '')[0] !== TITLES[kind]) throw new Error('HKO station/variable title mismatch');
  const header = csvLine(lines[2] || '');
  if (header.length !== 5 || !header[0].endsWith('/Year') || !header[1].endsWith('/Month') ||
      !header[2].endsWith('/Day') || !header[3].endsWith('/Value') || !header[4].endsWith('/data Completeness')) throw new Error('HKO daily header mismatch');
  const matched = [];
  for (const line of lines.slice(3)) {
    if (!line.trim()) break; // Following lines are publisher legends, not records.
    const row = csvLine(line);
    if (row.length === 1 && /^(?:\*\*\* .*\/unavailable|# .*\/data incomplete|C .*\/data Complete)$/.test(row[0])) continue;
    if (row.length !== 5 || !/^\d{4}$/.test(row[0]) || !/^\d{1,2}$/.test(row[1]) || !/^\d{1,2}$/.test(row[2])) throw new Error('malformed HKO daily row');
    const stamp = `${row[0]}-${row[1].padStart(2, '0')}-${row[2].padStart(2, '0')}`;
    const time = Date.parse(stamp + 'T00:00:00Z');
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== stamp) throw new Error('invalid HKO source date');
    if (stamp === date) matched.push(row);
  }
  if (matched.length > 1) throw new Error('duplicate HKO observing date');
  const row = matched[0] || null;
  return { date, station_id: 'HKO', field: FIELDS[kind], raw_record: row,
    completeness: row?.[4] || null, value: row?.[4] === 'C' ? reading(row[3], kind === 'rain') : null,
    trace: kind === 'rain' && row?.[4] === 'C' && row?.[3] === 'Trace' };
}

export function hkoDailyReport(raw, date) {
  if (!raw || raw.ReportTimeInfoDate !== date.replace(/-/g, '')) throw new Error('HKO bulletin observing-date mismatch');
  return { date, station_id: 'HKO', raw_record: raw, provisional: true,
    values: { temp_max_c: reading(raw.HKOReadingsMaxTemp, false),
      temp_min_c: reading(raw.HKOReadingsMinTemp, false), precipitation_mm: reading(raw.HKOReadingsRainfall, true) },
    note: raw.NoteDesc3 || 'Separate HKO daily bulletin; not an independent observing instrument.' };
}

async function provisionalDaily(g, date, source, helpers, noaa, attempts) {
  if (date < '2019-09-10') return null;
  const url = hkoDailyUrls(date).report;
  let report;
  try {
    report = hkoDailyReport(await source(url, 900, 'json', 5000, 1), date);
    if (!Object.values(report.values).every(v => v !== null) || report.values.temp_min_c > report.values.temp_max_c) return null;
  } catch (_) { return null; }
  const station = { ...STATION };
  return { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked || g.name, resolved_location: g.name, date,
    ...report.values, condition: null,
    summary: `Recorded provisional weather for ${g.asked || g.name} on ${date} at Hong Kong Observatory (HKO): high ${report.values.temp_max_c} degrees Celsius; low ${report.values.temp_min_c} degrees Celsius; precipitation ${report.values.precipitation_mm} mm. Original dated HKO daily bulletin, not a forecast. Annual complete climatological record and a licensed independent cross-check are unavailable; bulletin validation is limited. Recorded condition unavailable.`,
    status: 'observed', validation_status: 'provisional', verdict: 'Reported', licence_scope: 'data_gov_hk_open_data_only',
    latitude: g.lat, longitude: g.lon, wikidata_id: g.qid, station, observation_kind: 'daily_station_observation',
    observing_day: { date, source: 'Hong Kong Observatory dated daily weather bulletin', timezone: 'Asia/Hong_Kong', note: 'ReportTimeInfoDate retained; BulletinDate is publication day, not observing day.' },
    source: 'Hong Kong Observatory original provisional daily bulletin',
    sources: [{ name: 'HKO dated daily weather and radiation bulletin', url }],
    raw_record: report.raw_record, source_values: report.values,
    quality_flags: { temp_max_c: 'publisher_provisional', temp_min_c: 'publisher_provisional', precipitation_mm: 'publisher_provisional' },
    cross_check: { status: 'unavailable_no_complete_climatological_record',
      note: 'No successful licensed independent or complete-annual-record cross-check is claimed.' },
    station_attempts: attempts, noaa_original_check: noaa,
    station_selection: { policy: 'original_hko_provisional_bulletin_when_annual_record_absent', complete_record: false,
      note: 'All three daily measurements are present, but the bulletin is provisional; no independent corroboration, C completeness flag or finalized status is claimed.' },
    precipitation_trace: report.raw_record.HKOReadingsRainfall === 'Trace',
    coordinate_source: g.from_coordinates ? 'caller' : g.coordinate_source || `https://www.wikidata.org/wiki/${g.qid}`,
    attribution: CREDIT + (g.coordinate_attribution ? ' ' + g.coordinate_attribution : ''),
    limitations: ['These are publisher-labelled provisional daily observations with limited validation, not finalized annual climatological values.',
      report.note, 'A successful licensed independent cross-check is unavailable.',
      'This named station does not represent every part of Hong Kong.', 'Recorded condition is unavailable; no label is inferred from rainfall.'],
    as_of: new Date().toISOString() };
}

export async function hkoDaily(g, date, source, helpers, noaa) {
  if (!hkoDailyEligible(g, date, helpers.distance)) return null;
  const urls = hkoDailyUrls(date), records = {}, attempts = [];
  for (const kind of ['max', 'min', 'rain']) {
    try {
      const text = await source(urls[kind], 3600, 'text', 6000, 1);
      records[kind] = hkoDailyRecord(text, date, kind);
      attempts.push({ field: FIELDS[kind], url: urls[kind], status: records[kind].value === null ? 'unavailable_or_incomplete' : 'complete_observation' });
    } catch (error) { attempts.push({ field: FIELDS[kind], url: urls[kind], status: 'unavailable', detail: String(error).slice(0, 150) }); }
    if (kind === 'max' && records.max?.value == null) {
      // A record carrying an explicit incomplete/unknown flag stays withheld.
      // Only an absent annual row/source can use the separately published,
      // explicitly provisional licensed daily bulletin.
      if (records.max?.raw_record) return null;
      return provisionalDaily(g, date, source, helpers, noaa, attempts);
    }
  }
  const values = Object.fromEntries(Object.entries(FIELDS).map(([kind, field]) => [field, records[kind]?.value ?? null]));
  if (values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) throw new Error('HKO source maximum is below minimum');
  let check = { status: 'unavailable', source: 'HKO separate daily weather and radiation bulletin', url: urls.report };
  if (date >= '2019-09-10') {
    try {
      check = { ...check, ...hkoDailyReport(await source(urls.report, 3600, 'json', 5000, 1), date) };
      Object.assign(check, helpers.compare(values, check.values));
    } catch (error) { check.detail = String(error).slice(0, 150); }
  } else check.status = 'outside_bulletin_period';
  check.independence = 'Separate publication by the same Observatory, not an independent instrument or provider.';
  const accepted = { ...values };
  if (check.status === 'disagreement') for (const [field, delta] of Object.entries(check.differences)) {
    if (delta > (field === 'precipitation_mm' ? 0.3 : 0.6)) accepted[field] = null;
  }
  const station = { ...STATION };
  const limitations = ['Station observations represent the named Hong Kong Observatory station, not every part of Hong Kong.',
    'Publisher observing date retained; daily values are not extrema of sampled hourly readings.',
    'No recorded condition label is supplied by these datasets; no sunny/rainy label is inferred from rainfall.',
    'The additional bulletin is provisional and comes from the same Observatory.'];
  if (check.status === 'disagreement') limitations.push('Publication disagreement is unresolved; conflicting canonical fields are withheld.');
  if (!check.values) limitations.push('A successful separate-publication cross-check is unavailable.');
  for (const [field, value] of Object.entries(accepted)) if (value === null) limitations.push(`${field} unavailable, incomplete or unverified; null is not zero.`);
  const show = (field, unit) => accepted[field] === null ? 'unverified' : `${accepted[field]} ${unit}`;
  return { intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked || g.name, resolved_location: g.name, date,
    ...accepted, condition: null,
    summary: `Recorded weather for ${g.asked || g.name} on ${date} at Hong Kong Observatory (HKO): high ${show('temp_max_c', 'degrees Celsius')}; low ${show('temp_min_c', 'degrees Celsius')}; precipitation ${show('precipitation_mm', 'mm')}. Original HKO complete daily station observations, not a forecast. Separate daily-bulletin cross-check: ${check.status}. Recorded condition unavailable.`,
    status: accepted.temp_max_c === null ? 'source_conflict' : Object.values(accepted).every(v => v !== null) ? 'observed' : 'partially_verified', licence_scope: 'data_gov_hk_open_data_only',
    verdict: check.status === 'disagreement' ? 'Unverified' : 'Reported',
    latitude: g.lat, longitude: g.lon, wikidata_id: g.qid, station, observation_kind: 'daily_station_observation',
    observing_day: { date, source: 'Hong Kong Observatory daily climatological data', timezone: 'Asia/Hong_Kong', note: 'Publisher-labelled observing date retained without shifting.' },
    source: 'Hong Kong Observatory original daily climatological data',
    sources: [...['max', 'min', 'rain'].map(kind => ({ name: TITLES[kind], url: urls[kind] })),
      ...(check.values ? [{ name: check.source, url: urls.report }] : [])],
    raw_record: records, source_values: values, quality_flags: Object.fromEntries(Object.entries(FIELDS).map(([kind, field]) => [field, records[kind]?.completeness || null])),
    cross_check: check, station_attempts: attempts, noaa_original_check: noaa,
    station_selection: { policy: 'original_hko_daily_station_for_source_resolved_city_when_no_eligible_ghcn_station', complete_record: Object.values(accepted).every(v => v !== null),
      note: 'All measurements come from HKO; no station fields are merged.' },
    precipitation_trace: accepted.precipitation_mm === null ? null : records.rain?.trace ?? null,
    coordinate_source: g.from_coordinates ? 'caller' : g.coordinate_source || `https://www.wikidata.org/wiki/${g.qid}`,
    attribution: CREDIT + (g.coordinate_attribution ? ' ' + g.coordinate_attribution : ''), limitations, as_of: new Date().toISOString() };
}
