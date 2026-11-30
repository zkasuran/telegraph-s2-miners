import INVENTORY_TEXT from './historical-station-data.json';

const IDENTITIES = JSON.parse(INVENTORY_TEXT);

const ISD = 'https://www.ncei.noaa.gov/pub/data/noaa/isd-history.csv';
const GHCN = 'https://www.ncei.noaa.gov/pub/data/ghcn/daily/ghcnd-stations.txt';
let dailyStations;

// An explicit ICAO prefix names an instrument, not a place-search keyword.
// Bare city names retain their existing resolver, including code/name collisions.
export function historicalStationPlace(input, date, inventory) {
  const text = String(input).trim();
  if (!/^ICAO\b/i.test(text)) return null;
  const match = text.match(/^ICAO\s*[:=]?\s*([A-Z][A-Z0-9]{3})$/i);
  if (!match) throw new Error('provide one explicit ICAO station identifier, for example ICAO: KSEA');
  const icao = match[1].toUpperCase();
  const records = (IDENTITIES[icao] || []).filter(row => row[1] <= date && date <= row[2]);
  const ids = [...new Set(records.map(row => row[0]))];
  if (ids.length !== 1) throw new Error(ids.length ? 'ambiguous ICAO daily-station identity for this date' : 'no validated ICAO daily-station identity covering this date');
  if (!dailyStations) {
    dailyStations = new Map(Object.values(inventory).flat().filter(row => row[0].startsWith('USW')).map(row => [row[0], row]));
  }
  const station = dailyStations.get(ids[0]);
  const year = Number(date.slice(0, 4));
  if (!station || year < station[6] || year > station[7]) throw new Error('requested ICAO station has no matching daily inventory period');
  return {
    name: icao, lat: station[1], lon: station[2], qid: null, country: 'United States',
    station_id: station[0], coordinate_source: GHCN,
    station_request: {
      kind: 'explicit_icao', icao, ghcn_id: station[0],
      metadata_coverage: records.map(row => ({ begin: row[1], end: row[2] })),
      identity_source: ISD, coordinate_source: GHCN,
      note: 'NOAA ISD ICAO/WBAN identity, within its reported coverage, matched to the same GHCN WBAN station. Inventory dates are record coverage, not proof of unchanged siting. No other station substitutes for this explicitly requested instrument.'
    }
  };
}
