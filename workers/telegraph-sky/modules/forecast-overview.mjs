// A deterministic, answer-first rendering of the already fetched forecast.
// This module has no network calls, model calls, weather selection or inference.
const number = n => typeof n === 'number' && Number.isFinite(n);
const rounded = n => Math.round(n * 10) / 10;

export function forecastOverview(a, opts, raw) {
  // Preserve aspect-specific answers, including all existing warning wording.
  // The general overview is for the canonical location/window-only request.
  let summary = a.summary;
  if (!String(raw || '').trim() && !opts.focus) {
    const p = a.precipitation_probability, rain = a.precipitation;
    const clauses = [
      `Forecast for ${a.location}${a.country ? ', ' + a.country : ''} ${a.when}.`,
      `Temperature samples range from ${a.temp_min_c} to ${a.temp_max_c} °C; these are sampled forecast low and high, not continuous extrema.`,
      a.condition ? `Published conditions: ${a.condition}.` : 'Published conditions are unavailable.'
    ];
    if (number(p?.value)) {
      clauses.push(`Peak published precipitation chance: ${p.value}% (${p.source}; ${p.complete ? 'source coverage spans the window' : 'partial source coverage'}). This is the maximum of published chances, not the chance of rain at any time in the entire window.`);
      if (a.mosmix_forecast?.status === 'available') {
        const s = a.mosmix_forecast.station;
        clauses.push(`That chance is for station ${s.id}, ${s.name}, ${s.distance_km} km from the reference point; exact-point chance is unknown.`);
      }
    } else clauses.push('Precipitation chance is unavailable, not zero.');
    if (number(a.wind_speed_kmh)) clauses.push(`Peak sampled sustained wind: ${a.wind_speed_kmh} km/h.`);
    else clauses.push('Sustained wind is unavailable.');
    if (number(a.wind_gust_kmh)) clauses.push(`Peak sampled gust: ${a.wind_gust_kmh} km/h.`);
    else clauses.push('Gust forecast is unavailable.');
    if (number(rain?.amount_mm)) clauses.push(`Precipitation: ${rain.amount_mm} mm across ${rounded(rain.coverage_hours)} hours of fully contained source periods${rain.complete ? '' : '; partial accumulation coverage'}.`);
    else clauses.push('Precipitation amount is unavailable.');
    clauses.push(`Source: ${a.source}${a.model_updated_at ? ', issued ' + a.model_updated_at : ''}.`);
    if (!a.coverage.complete) clauses.push('The temperature horizon is partial; extrema describe available samples only.');
    if (a.cross_check?.status === 'model_disagreement') clauses.push('Independent forecast models disagree; their original values are retained in cross_check.');
    summary = clauses.join(' ');
  }
  // Put all named canonical fields before long URL/series provenance. All
  // existing data and the full legacy answer remain available without changes.
  const {summary: previousSummary, intent, location, when, temp_max_c, temp_min_c,
    precipitation_probability_pct, condition, ...rest} = a;
  return {summary, intent, location, when, temp_max_c, temp_min_c,
    precipitation_probability_pct, condition, ...rest};
}
