import STATIONS from './swiss-stations.mjs';

const BASE = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn';
const STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/ch.meteoschweiz.ogd-smn/items';
const TERMS = 'https://opendatadocs.meteoswiss.ch/general/terms-of-use';
const PARAMETERS = `${BASE}/ogd-smn_meta_parameters.csv`;
const METADATA = `${BASE}/ogd-smn_meta_stations.csv`;
const INVENTORY = `${BASE}/ogd-smn_meta_datainventory.csv`;
const FIELDS = { temp_max_c: 'tre200dx', temp_min_c: 'tre200dn', precipitation_mm: 'rka150d0' };
const round = n => Math.round(n * 1e6) / 1e6;
const number = (value, field) => {
  if (!/^-?\d+(?:\.\d+)?$/.test(String(value ?? ''))) return null;
  const n = Number(value);
  return !Number.isFinite(n) || (field === 'precipitation_mm' ? n < 0 || n > 2000 : n < -90 || n > 60) ? null : n;
};

export function swissNearby(g, date, distance) {
  // Do not redirect known foreign places across a border. Coordinate callers
  // are supported near Swiss instruments; the station's country is explicit.
  if (g.country && !/^(?:Switzerland|Swiss Confederation)$/i.test(g.country)) return [];
  if (!g.country && (g.lat < 45.7 || g.lat > 47.9 || g.lon < 5.9 || g.lon > 10.6)) return [];
  return STATIONS.filter(s => date >= s.start && (!s.end || date <= s.end))
    .map(s => ({ ...s, distance_km: round(distance(g, s)) }))
    .filter(s => s.distance_km <= (g.country ? 50 : 10))
    .sort((a, b) => a.distance_km - b.distance_km || a.id.localeCompare(b.id));
}

export function parseSwissDaily(text, station, date) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  const header = lines[0].split(';');
  const required = ['station_abbr', 'reference_timestamp', ...Object.values(FIELDS)];
  if (required.some(k => header.filter(h => h === k).length !== 1)) return null;
  // The provider's daily files contain unquoted numeric records. Reject an
  // unrecognised record format instead of silently shifting CSV columns.
  const stamp = `${date.slice(8)}.${date.slice(5, 7)}.${date.slice(0, 4)} 00:00`;
  const matching = lines.slice(1).map(l => l.split(';')).filter(c => c[header.indexOf('reference_timestamp')] === stamp);
  if (matching.length !== 1 || matching[0].length !== header.length || matching[0].some(c => c.includes('"'))) return null;
  const row = Object.fromEntries(header.map((h, i) => [h, matching[0][i]]));
  if (row.station_abbr !== station.id) return null;
  const values = Object.fromEntries(Object.entries(FIELDS).map(([field, key]) => [field, number(row[key], field)]));
  if (values.temp_max_c === null || values.temp_min_c !== null && values.temp_min_c > values.temp_max_c) return null;
  return { values, raw_record: row, source_fields: { ...FIELDS } };
}

export function sameSwissStation(original, candidate, distance) {
  if (distance(original, candidate) > 2) return false;
  const wmo = original.wigos.match(/-0-(\d{5})$/)?.[1];
  if (wmo && candidate.wmo === wmo) return true;
  const name = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const a = name(original.name).replace(/zurich/g, 'zuerich').replace(/geneve/g, 'geneva');
  const b = name(candidate.name).replace(/zurich/g, 'zuerich').replace(/geneve/g, 'geneva');
  return a === b;
}

export async function swissDaily(g, date, candidates, source, helpers) {
  const { distance, noaaValue } = helpers;
  const stations = swissNearby(g, date, distance);
  if (!stations.length) return null;
  const attempts = [];
  for (const station of stations.slice(0, 3)) {
    const key = station.id.toLowerCase(), itemUrl = `${STAC}/${key}`;
    try {
      const item = await source(itemUrl, 86400, 'json', 4000, 1);
      const co = item.geometry?.coordinates;
      if (item.id !== key || item.geometry?.type !== 'Point' || !Array.isArray(co) || co.length !== 2 || !co.every(Number.isFinite) ||
          distance(station, { lat: co[1], lon: co[0] }) > 0.1) {
        attempts.push({ station_id: station.id, url: itemUrl, status: 'station_metadata_disagreement' });
        continue;
      }
      let selected = null, dataUrl = null;
      const currentYear = new Date().toISOString().slice(0, 4);
      const periods = date.slice(0, 4) === currentYear ? ['recent', 'historical'] : ['historical'];
      for (const period of periods) {
        const asset = item.assets?.[`ogd-smn_${key}_d_${period}.csv`];
        // Only official per-station DAILY assets can supply these quantities.
        const expected = `${BASE}/${key}/ogd-smn_${key}_d_${period}.csv`;
        if (!asset || asset.href !== expected) continue;
        const text = await source(asset.href, period === 'recent' ? 900 : 86400, 'text', 7000, 1);
        selected = parseSwissDaily(text, station, date);
        attempts.push({ station_id: station.id, url: asset.href, status: selected ? 'accepted_daily_record' : 'no_accepted_date_matched_daily_record' });
        if (selected) { dataUrl = asset.href; break; }
      }
      if (!selected) continue;
      const check = { source: 'NOAA GHCN-Daily independent archive distribution', status: 'no_matching_station',
        independence: 'Separate distributor, potentially the same observing instrument; not independent sensor verification.',
        note: 'Only identity-matched daily high/low fields are compared. NOAA precipitation observing periods are unspecified, so precipitation is not compared to the MeteoSwiss 00-00 UTC total.' };
      const matching = candidates.filter(s => s.id.startsWith('SZ') && sameSwissStation(station, s, distance));
      const accepted = { ...selected.values };
      if (matching.length) {
        const url = new URL('https://www.ncei.noaa.gov/access/services/data/v1');
        url.search = new URLSearchParams({ dataset: 'daily-summaries', stations: matching.map(s => s.id).join(','), startDate: date, endDate: date,
          dataTypes: 'TMAX,TMIN,PRCP', format: 'json', units: 'metric', includeAttributes: 'true', includeStationName: 'true', includeStationLocation: 'true' });
        check.url = url.href;
        try {
          const records = await source(url.href, 900, 'json', 3500, 1);
          const rows = Array.isArray(records) ? records.filter(r => r.DATE === date && matching.some(s => s.id === r.STATION) &&
            distance(station, { lat: Number(r.LATITUDE), lon: Number(r.LONGITUDE) }) <= 2 && noaaValue(r, 'TMAX') !== null) : [];
          if (rows.length !== 1) check.status = rows.length ? 'ambiguous_station_records' : 'no_quality_accepted_date_record';
          else {
            const row = rows[0];
            check.station_id = row.STATION; check.raw_record = row;
            check.values = { temp_max_c: noaaValue(row, 'TMAX'), temp_min_c: noaaValue(row, 'TMIN'), precipitation_mm: null };
            check.differences = {};
            for (const field of ['temp_max_c', 'temp_min_c']) {
              if (selected.values[field] !== null && check.values[field] !== null) {
                check.differences[field] = round(Math.abs(selected.values[field] - check.values[field]));
                if (check.differences[field] > 0.6) accepted[field] = null;
              }
            }
            check.tolerances = { temperature_c: 0.6 };
            check.status = Object.values(check.differences).some(v => v > 0.6) ? 'disagreement' : 'agrees_within_reporting_precision';
          }
        } catch (err) { check.status = 'unavailable'; check.detail = String(err).slice(0, 150); }
      }
      const limitations = ['Station observations describe the named station, not a spatially uniform city temperature.',
        'Original published daily measurements; quality flags are not present in this CSV and recent records can be revised.',
        'Source date labels are retained. Precipitation is explicitly the 00-00 UTC total, not the separate 06-06 UTC following-day field.',
        ...(check.status === 'disagreement' ? ['Unresolved cross-distributor temperature differences are retained and conflicting fields withheld.'] : []),
        ...(!check.values ? ['No successful independent archive value check is available for this date; no agreement is claimed.'] : [])];
      for (const [field, value] of Object.entries(accepted)) if (value === null) limitations.push(`${field} unavailable or unverified; null is not zero.`);
      const amount = accepted.precipitation_mm === null ? 'unavailable' : `${accepted.precipitation_mm} mm (00-00 UTC)`;
      const summary = `Recorded daily weather for ${g.asked} on ${date} at ${station.name} (MeteoSwiss ${station.id}, ${Math.round(station.distance_km * 10) / 10} km from the resolved place): high ${accepted.temp_max_c === null ? 'unverified' : `${accepted.temp_max_c} degrees Celsius`}; low ${accepted.temp_min_c === null ? 'unverified' : `${accepted.temp_min_c} degrees Celsius`}; precipitation ${amount}. Source: MeteoSwiss original daily station observations, not a forecast. Archive cross-check: ${check.status}. Recent records can be revised. Condition codes unavailable; no sunny/rainy label inferred.`;
      return { summary, intent: 'WEATHER_FORECAST_VERIFY_GENERAL', location: g.asked, resolved_location: g.name, date, ...accepted,
        condition: null, status: accepted.temp_max_c === null ? 'source_conflict' : check.status === 'disagreement' ? 'partially_verified' : 'observed',
        verdict: check.status === 'disagreement' ? 'Unverified' : 'Reported',
        latitude: g.lat, longitude: g.lon, wikidata_id: g.qid,
        station: { ...station, source: METADATA, metadata_url: itemUrl }, observation_kind: 'daily_station_observation',
        observing_day: { date, source: 'MeteoSwiss SwissMetNet', temperature: 'provider-published daily extrema at 2 m; original date label retained',
          precipitation: '00:00 UTC on the source date to 00:00 UTC on the following day', precipitation_source_field: 'rka150d0' },
        source: 'MeteoSwiss SwissMetNet original daily measurements', source_values: selected.values, raw_record: selected.raw_record,
        source_fields: selected.source_fields, cross_check: check, official_climate_summary: null,
        sources: [{ name: 'MeteoSwiss original daily file', url: dataUrl }, { name: 'MeteoSwiss official station identity', url: itemUrl },
          { name: 'MeteoSwiss station metadata', url: METADATA }, { name: 'MeteoSwiss parameter definitions', url: PARAMETERS },
          ...(check.url ? [{ name: check.source, url: check.url }] : [])],
        station_attempts: attempts, limitations, source_access: {}, quality_flags: { temperature: null, precipitation: null, note: 'Not supplied in this CSV; not a claim of finalized quality control.' },
        precipitation_trace: null, coordinate_source: g.from_coordinates ? 'caller' : `https://www.wikidata.org/wiki/${g.qid}`,
        attribution: `Source: MeteoSwiss. Original daily measurements and station metadata, CC BY 4.0 (${TERMS}); extracted by SkyWire without endorsement. NOAA GHCN-Daily distribution checks are public-domain information, not an independent instrument.`,
        station_inventory: INVENTORY, as_of: new Date().toISOString() };
    } catch (err) { attempts.push({ station_id: station.id, url: itemUrl, status: 'unavailable', detail: String(err).slice(0, 150) }); }
  }
  return null;
}
