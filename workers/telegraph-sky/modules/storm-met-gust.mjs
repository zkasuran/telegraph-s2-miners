// MET JSON gust timestamps have no explicit gust-period bounds. Never borrow
// an adjacent precipitation interval to claim full-window gust coverage.
export function metGustEvidence(data, now, to, sourceUrl) {
  const result = { value: null, sample_valid_at: null, source_period: null,
    source_url: sourceUrl, coverage_hours: 0, complete: false, sample_count: 0,
    method: 'MET wind_speed_of_gust is timestamped under instant. The provider describes a 3-second gust maximum for a period but supplies no gust interval bounds in this JSON. Only timestamps inside the requested window are selected; precipitation intervals are not assigned to gusts. This is a maximum of timestamped forecast values, not a verified continuous-window maximum.',
    definition_source: 'https://docs.api.met.no/doc/locationforecast/datamodel.html' };
  if (!data) return result;
  const properties = data.properties;
  if (properties?.meta?.units?.wind_speed_of_gust !== 'm/s') return result;
  if (!Array.isArray(properties.timeseries)) throw new Error('invalid MET gust timeseries');
  let previous = -Infinity;
  for (const t of properties.timeseries) {
    const at = Date.parse(t.time);
    if (!Number.isFinite(at) || at <= previous) throw new Error('invalid MET gust timeline');
    previous = at;
    const value = t.data?.instant?.details?.wind_speed_of_gust;
    if (at < now || at > to || typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value * 3.6 > 500) continue;
    const kmh = Math.round(value * 36) / 10;
    result.sample_count++;
    if (result.value === null || kmh > result.value) {
      result.value = kmh;
      result.sample_valid_at = t.time;
    }
  }
  return result;
}
