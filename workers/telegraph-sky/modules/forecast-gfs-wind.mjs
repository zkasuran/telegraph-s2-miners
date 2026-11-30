// NOAA GFS 10-m wind components. Wind speed is deterministic vector magnitude,
// never a gust, a model-generated value, or an invented continuous-window peak.
const HOUR = 3600000;
const U = 'u-component_of_wind_height_above_ground';
const V = 'v-component_of_wind_height_above_ground';
const PREFIX = 'time,station,latitude[unit="degrees_north"],longitude[unit="degrees_east"],';
const numeric = n => typeof n === 'number' && Number.isFinite(n);
const round = n => Math.round(n * 10) / 10;

export function gfsWindUrl(temperatureUrl) {
  const url = new URL(temperatureUrl);
  if (url.origin !== 'https://thredds.ucar.edu' || !url.pathname.endsWith('/GFS/Global_0p25deg/Best'))
    throw new Error('unexpected GFS temperature URL');
  url.searchParams.set('var', `${U},${V}`);
  url.searchParams.set('vertCoord', '10');
  return url.href;
}

export function gfsWindSamples(text, g) {
  const lines = String(text).trim().split(/\r?\n/), header = lines.shift();
  const forward = PREFIX + `${U}[unit="m/s"],${V}[unit="m/s"]`;
  const reverse = PREFIX + `${V}[unit="m/s"],${U}[unit="m/s"]`;
  if (header !== forward && header !== reverse) throw new Error('unsupported GFS 10-m wind fields or units');
  let previous = -Infinity, point = null;
  const rows = lines.map(line => {
    const fields = line.split(','), at = Date.parse(fields[0]);
    const lat = fields[2]?.trim() ? Number(fields[2]) : NaN;
    const lon = fields[3]?.trim() ? Number(fields[3]) : NaN;
    if (fields.length !== 6 || !Number.isFinite(at) || at <= previous || !numeric(lat) || !numeric(lon) ||
        Math.abs(lat - g.lat) > .3 || Math.abs(((lon - g.lon + 540) % 360) - 180) > .3)
      throw new Error('GFS wind timeline or requested grid mismatch');
    if (point && (lat !== point.lat || lon !== point.lon)) throw new Error('GFS wind mixes grid points');
    point = {lat, lon}; previous = at;
    const component = s => s.trim() && Number.isFinite(Number(s)) && Math.abs(Number(s)) <= 150 ? Number(s) : null;
    const first = component(fields[4]), second = component(fields[5]);
    const u = header === forward ? first : second, v = header === forward ? second : first;
    return {at, time:fields[0], u_ms:u, v_ms:v,
      wind_kmh:u === null || v === null ? null : round(Math.hypot(u, v) * 3.6),
      grid_latitude:lat, grid_longitude:lon};
  });
  if (!rows.length) throw new Error('empty GFS wind timeline');
  return rows;
}

export async function gfsWindForecast(temperatureUrl, g, w, deps) {
  const url = gfsWindUrl(temperatureUrl);
  try {
    const all = gfsWindSamples(await deps.source(url), g);
    const samples = all.filter(h => h.at >= w.start && h.at < w.end && numeric(h.wind_kmh));
    if (!samples.length) throw new Error('no published GFS wind components inside requested window');
    return {status:'available', source:'NOAA/NCEP GFS via NSF Unidata', source_url:url,
      height_m:10, wind_speed_kmh:Math.max(...samples.map(h => h.wind_kmh)),
      samples:samples.map(h => ({valid_at:h.time, u_ms:h.u_ms, v_ms:h.v_ms,
        wind_speed_kmh:h.wind_kmh, grid_latitude:h.grid_latitude, grid_longitude:h.grid_longitude})),
      sample_count:samples.length,
      sampling_max_hours:all.slice(1).reduce((max,h,i) => h.at > w.start && all[i].at < w.end ? Math.max(max,(h.at-all[i].at)/HOUR) : max,0),
      method:'10-m wind speed = sqrt(u² + v²) × 3.6, rounded to 0.1 km/h. Maximum of source-issued instantaneous samples strictly inside the requested window; no interpolation, gust inference or continuous-window maximum.',
      note:'Nearest GFS grid point, not an observation or exact-point wind measurement. The rolling Best dataset does not pin one model run; wind and temperature retrievals can have different issuances. This is the same originating model as GFS temperatures, not an independent cross-check.'};
  } catch (error) {
    return {status:'unavailable', source_url:url, detail:String(error).slice(0,180)};
  }
}
