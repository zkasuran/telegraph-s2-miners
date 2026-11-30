// Published NOAA/NCEP GFS surface gusts, independent of sustained wind.
// No inferred gust multiplier, temporal interpolation or continuous peak claim.
const HOUR = 3600000;
const FIELD = 'Wind_speed_gust_surface';
const HEADER = `time,station,latitude[unit="degrees_north"],longitude[unit="degrees_east"],${FIELD}[unit="m/s"]`;
const round = n => Math.round(n * 10) / 10;
const numeric = n => typeof n === 'number' && Number.isFinite(n);

export function gfsGustUrl(temperatureUrl) {
  const url = new URL(temperatureUrl);
  if (url.origin !== 'https://thredds.ucar.edu' || !url.pathname.endsWith('/GFS/Global_0p25deg/Best'))
    throw new Error('unexpected GFS temperature URL');
  url.searchParams.set('var', FIELD);
  url.searchParams.delete('vertCoord');
  return url.href;
}

export function gfsGustSamples(text, g) {
  const lines = String(text).trim().split(/\r?\n/);
  if (lines.shift() !== HEADER) throw new Error('unsupported GFS surface gust fields or units');
  let previous = -Infinity, point = null;
  const rows = lines.map(line => {
    const f = line.split(','), at = Date.parse(f[0]);
    const lat = f[2]?.trim() ? Number(f[2]) : NaN;
    const lon = f[3]?.trim() ? Number(f[3]) : NaN;
    if (f.length !== 5 || !Number.isFinite(at) || at <= previous || !numeric(lat) || !numeric(lon) ||
        Math.abs(lat - g.lat) > .3 || Math.abs(((lon - g.lon + 540) % 360) - 180) > .3)
      throw new Error('GFS gust timeline or requested grid mismatch');
    if (point && (point.lat !== lat || point.lon !== lon)) throw new Error('GFS gust mixes grid points');
    previous = at; point = {lat, lon};
    const ms = f[4].trim() ? Number(f[4]) : NaN;
    return {at, time:f[0], gust_ms:Number.isFinite(ms) && ms >= 0 && ms * 3.6 <= 500 ? ms : null,
      gust_kmh:Number.isFinite(ms) && ms >= 0 && ms * 3.6 <= 500 ? round(ms * 3.6) : null,
      grid_latitude:lat, grid_longitude:lon};
  });
  if (!rows.length) throw new Error('empty GFS gust timeline');
  return rows;
}

export async function gfsGustForecast(temperatureUrl, g, w, deps) {
  const url = gfsGustUrl(temperatureUrl);
  try {
    const all = gfsGustSamples(await deps.source(url), g);
    const selected = all.filter(h => h.at >= w.start && h.at < w.end && numeric(h.gust_kmh));
    if (!selected.length) throw new Error('no published GFS gust samples inside requested window');
    const peak = selected.reduce((best, h) => h.gust_kmh > best.gust_kmh ? h : best);
    return {status:'available', source:'NOAA/NCEP GFS surface gust via NSF Unidata', source_url:url,
      wind_gust_kmh:peak.gust_kmh, peak_valid_at:peak.time,
      samples:selected.map(h => ({valid_at:h.time, gust_ms:h.gust_ms, wind_gust_kmh:h.gust_kmh,
        grid_latitude:h.grid_latitude, grid_longitude:h.grid_longitude})), sample_count:selected.length,
      sampling_max_hours:all.slice(1).reduce((max,h,i) => h.at > w.start && all[i].at < w.end ? Math.max(max,(h.at-all[i].at)/HOUR) : max,0),
      coverage_hours:0, complete:false,
      method:'Published GFS surface gust samples converted m/s × 3.6, rounded to 0.1 km/h. Maximum strictly inside [window_start, window_end); no inferred gusts, interpolation or continuous-window maximum.',
      note:'Nearest GFS grid point, not an observation or exact-point gust measurement. Surface gust is a separate field from 10-m sustained wind. The rolling Best dataset does not pin one run; temperature, wind and gust queries can have different issuances. Not an independent model relative to GFS temperatures or winds.'};
  } catch (error) {
    return {status:'unavailable', source_url:url, detail:String(error).slice(0,180)};
  }
}
