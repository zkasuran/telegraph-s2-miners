import STATIONS from './smhi-stations.mjs';

const BASE = 'https://opendata-download-metobs.smhi.se/api/version/1.0';
const TERMS = 'https://www.smhi.se/data/om-smhis-data/villkor-for-anvandning';
const PARAMETERS = { temp_max_c: '20', temp_min_c: '19', precipitation_mm: '5' };
const DAY = 86400000;
const round = n => Math.round(n * 1e6) / 1e6;
const stamp = n => new Date(n).toISOString();

export function smhiNearby(g, date, distance) {
  // Only the small recent distribution is supported here. Older dates retain
  // existing historical archives, rather than downloading a whole long series.
  const at = Date.parse(date + 'T00:00:00Z'), age = Date.now() - at;
  if (!Number.isFinite(at) || age <= 0 || age > 110 * DAY) return [];
  if (g.country && !/^Sweden$/i.test(g.country)) return [];
  if (!g.country && (g.lat < 55 || g.lat > 70 || g.lon < 10 || g.lon > 25)) return [];
  return STATIONS.filter(s => at >= s.from && (s.to === null || at <= s.to))
    .map(s => ({ ...s, distance_km: round(distance(g, s)) }))
    .filter(s => s.distance_km <= (g.country ? 50 : 10))
    .sort((a, b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id));
}

export function parseSmhiDaily(data, station, date, field, distance) {
  if (!PARAMETERS[field] || data?.parameter?.key !== PARAMETERS[field] ||
      data.parameter.unit !== (field === 'precipitation_mm' ? 'millimeter' : 'celsius') ||
      data.station?.key !== station.id || data.station.owner !== 'SMHI' ||
      data.station.name !== station.name || data.station.height !== 2 ||
      data.period?.key !== 'latest-months' || data.period.sampling !== '24 timmar' ||
      !Array.isArray(data.value) || !Array.isArray(data.position)) return null;
  const rows = data.value.filter(r => r.ref === date);
  if (rows.length !== 1) return null;
  const row = rows[0], at = Date.parse(date + 'T00:00:00Z');
  // Keep the provider's representative day. Temperature ends at 18 UTC on
  // that label; rain ends at 06 UTC the next day, per actual data intervals.
  const to = at + (field === 'precipitation_mm' ? DAY + 6 * 3600000 : 18 * 3600000);
  if (!Number.isSafeInteger(row.from) || !Number.isSafeInteger(row.to) || row.to !== to ||
      ![to - DAY, to - DAY + 1000].includes(row.from)) return null;
  const positions = data.position.filter(p => Number.isFinite(p.from) && Number.isFinite(p.to) &&
    p.from <= row.from && p.to >= row.to && Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
  if (positions.length !== 1 || distance(station, { lat: positions[0].latitude, lon: positions[0].longitude }) > 0.1) return null;
  const value = /^-?\d+(?:\.\d+)?$/.test(String(row.value ?? '')) ? Number(row.value) : null;
  if (value === null || !Number.isFinite(value) ||
      (field === 'precipitation_mm' ? value < 0 || value > 2000 : value < -60 || value > 40)) return null;
  // SMHI's temperature-specific metadata explicitly defines yellow as
  // aggregated extrema. Yellow precipitation is not the same guarantee.
  const accepted = row.quality === 'G' || field !== 'precipitation_mm' && row.quality === 'Y';
  return { value: accepted ? value : null, source_value: value, quality: row.quality,
    raw_record: { ...row }, interval: { from: stamp(row.from), to: stamp(row.to), representative_date: row.ref },
    position: positions[0] };
}

export async function smhiDaily(g, date, source, helpers, noaa = {}) {
  const { distance } = helpers, stations = smhiNearby(g, date, distance), attempts = [];
  for (const station of stations.slice(0, 3)) {
    const records = {}, urls = [];
    for (const [field, key] of Object.entries(PARAMETERS)) {
      const url = `${BASE}/parameter/${key}/station/${station.id}/period/latest-months/data.json`;
      urls.push({ name: `SMHI original ${field} daily records`, url });
      try {
        const data = await source(url, 900, 'json', 4000, 1);
        records[field] = parseSmhiDaily(data, station, date, field, distance);
        attempts.push({ station_id: station.id, field, url, status: !records[field] ? 'no_validated_date_record' :
          records[field].value === null ? 'quality_not_accepted' : 'accepted_original_daily_record' });
      } catch (err) {
        attempts.push({ station_id: station.id, field, url, status: 'unavailable', detail: String(err).slice(0, 150) });
      }
      if (field === 'temp_max_c' && records[field]?.value == null) break;
    }
    if (records.temp_max_c?.value == null) continue;
    const values = Object.fromEntries(Object.keys(PARAMETERS).map(f => [f, records[f]?.value ?? null]));
    if (values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) {
      attempts.push({ station_id: station.id, status: 'maximum_below_minimum' });
      continue;
    }
    const quality = Object.fromEntries(Object.keys(PARAMETERS).map(f => [f, records[f]?.quality ?? null]));
    const check = { source: 'NOAA GHCN-Daily independent archive distribution', ...noaa,
      independence: 'Separate distributor, potentially the same originating instrument. No successful secondary value comparison is claimed.',
      note: 'The NOAA query had no accepted nearby maximum or was unavailable. Missing/foreign-station data cannot corroborate these exact SMHI intervals.' };
    const interval = records.temp_max_c.interval;
    const limitations = ['Measurements represent the named station, not a uniform city or caller-point temperature.',
      'SMHI representative dates are retained: daily temperatures are 18-to-18 UTC, not local calendar-midnight extrema.',
      'Precipitation has its own 06-to-06 UTC interval, ending the following day; it is not the temperature interval.',
      'Yellow temperature flags mean provider-aggregated extrema; recent data remain subject to correction, not finalized green quality.',
      'Only green precipitation values are accepted. Suspect/aggregated yellow precipitation remains null with its original value retained.',
      'No successful independent archive comparison is available; no agreement is claimed.'];
    for (const [field, value] of Object.entries(values)) if (value === null) limitations.push(`${field} unavailable or quality-unverified; null is not zero.`);
    const summary = `Recorded station weather for ${g.asked} on SMHI representative day ${date} at ${station.name} (SMHI ${station.id}, ${Math.round(station.distance_km * 10) / 10} km from the resolved place): high ${values.temp_max_c} degrees Celsius; low ${values.temp_min_c === null ? 'unverified' : `${values.temp_min_c} degrees Celsius`}; precipitation ${values.precipitation_mm === null ? 'unverified' : `${values.precipitation_mm} mm`}. Source: SMHI original daily observations, not a forecast. High/low observing period: ${interval.from} to ${interval.to}; precipitation uses its separate 06-to-06 UTC period. Recent records are provisional; temperature quality flags ${quality.temp_max_c}/${quality.temp_min_c}. No successful independent value check. Condition codes unavailable; no sunny/rainy label inferred.`;
    return { summary, intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked, resolved_location: g.name, date, ...values,
      condition: null, status: Object.values(quality).every(q => q === 'G') && Object.values(values).every(v => v !== null) ? 'observed' : 'partially_verified',
      verdict: 'Reported', latitude: g.lat, longitude: g.lon, wikidata_id: g.qid,
      station: { ...station, metadata_url: `${BASE}/parameter/20.json`, position: records.temp_max_c.position },
      observing_day: { date, source: 'SMHI representative day', temperature: interval, precipitation: records.precipitation_mm?.interval ?? null,
        note: 'Distinct original temperature and precipitation periods; no local-midnight relabelling.' },
      observation_kind: 'daily_station_observation', source: 'SMHI original daily station observations', source_fields: PARAMETERS,
      source_values: Object.fromEntries(Object.keys(PARAMETERS).map(f => [f, records[f]?.source_value ?? null])),
      raw_record: Object.fromEntries(Object.keys(PARAMETERS).map(f => [f, records[f]?.raw_record ?? null])),
      cross_check: check, official_climate_summary: null, station_attempts: attempts, limitations, quality_flags: quality,
      precipitation_trace: null, source_access: {}, sources: [...urls,
        { name: 'SMHI maximum-temperature metadata and observing-period definition', url: `${BASE}/parameter/20/metadata.json` },
        { name: 'SMHI minimum-temperature metadata and observing-period definition', url: `${BASE}/parameter/19/metadata.json` },
        { name: 'SMHI precipitation metadata and observing-period definition', url: `${BASE}/parameter/5/metadata.json` },
        ...(noaa.url ? [{ name: check.source, url: noaa.url }] : [])],
      coordinate_source: g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
      attribution: `Source: SMHI, CC BY 4.0 (${TERMS}). Original station/date subset extracted by SkyWire, with yellow precipitation withheld. No government endorsement. NOAA distribution checks are public-domain information.`,
      as_of: new Date().toISOString() };
  }
  return null;
}
