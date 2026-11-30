// Deterministic presentation of the existing source evidence, not a weather model.
// Keep full precision, source text and all qualifications in structured fields.
const finite = value => typeof value === 'number' && Number.isFinite(value);
function issuer(url) {
  if (!url) return 'source';
  const host = new URL(url).hostname;
  return ({ 'api.met.no': 'MET Norway', 'api.weather.gov': 'NWS',
    'digital.weather.gov': 'NOAA/NWS NDFD', 'thredds.ucar.edu': 'NOAA GFS' })[host] || host;
}
function time(value) {
  // Formatting only: preserve the exact instant, including the UTC date.
  if (!value || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString().replace('T', ' ').replace(/:00\.000Z$/, ' UTC').replace(/\.000Z$/, ' UTC').replace('Z', ' UTC');
}
function peak(label, evidence) {
  if (!evidence || !finite(evidence.value)) return `${label} forecast unavailable.`;
  const timing = evidence.sample_valid_at ? ` at ${time(evidence.sample_valid_at)}` :
    evidence.source_period ? ` during ${time(evidence.source_period.start)} to ${time(evidence.source_period.end)}` : '';
  const kind = evidence.sample_count ? `maximum of ${evidence.sample_count} timestamped forecasts` : 'forecast-period peak';
  return `${issuer(evidence.source_url)} ${label.toLowerCase()}: ${evidence.value} km/h (${kind})${timing}${evidence.complete ? ', with intervals covering the window' : '; full-window peak unknown'}.`;
}
function sentenceExcerpt(value) {
  // Never chop an instruction in mid-sentence. A long first sentence is retained.
  const text = String(value || '').trim();
  const match = /[.!?](?=\s|$)/.exec(text);
  return match ? text.slice(0, match.index + 1) : text;
}
export function stormSummary(a) {
  const lines = [`${a.location}: ${a.risk_level} weather-disruption risk over the next ${a.window_hours} ${a.window_hours === 1 ? 'hour' : 'hours'} (${a.risk_score}/1, a heuristic screening index, not a probability).`];
  const severity = { Extreme: 3, Severe: 2, Moderate: 1, Minor: 0, Unknown: 0 };
  if (a.official_alerts.length) {
    const ordered = [...a.official_alerts].sort((x, y) => (severity[y.severity] || 0) - (severity[x.severity] || 0));
    lines.push(`Official warning evidence (${ordered.length}): ` + ordered.slice(0, 2).map(w => {
      const conditional = w.source === 'DWD' && (finite(w.altitude_ft) || finite(w.ceiling_ft));
      if (w.source === 'Environment and Climate Change Canada') {
        return `${w.source} ${w.event} (${w.issuer_alert_type}), ${time(w.onset)} to ${time(w.ends)}; message expires ${time(w.expires)}; issuer CAP severity not supplied`;
      }
      if (w.source === 'Hong Kong Observatory') {
        return `${w.source} ${w.event} (${w.issuer_code}${w.issuer_type ? `, ${w.issuer_type}` : ''}), issued ${time(w.sent)}; current in-force bulletin${w.expires ? `, message expires ${time(w.expires)}` : ', expiry and event end not supplied'}${w.severity !== 'Unknown' ? `; issuer fire risk ${w.severity}` : ''}; territory-level, site exposure conditional`;
      }
      return `${w.source} ${w.event}, ${w.severity}${w.certainty ? `/${w.certainty}` : ''}, ${time(w.onset)} to ${time(w.ends)}${w.expires && Date.parse(w.expires) !== Date.parse(w.ends) ? `; message expires ${time(w.expires)}` : ''}${conditional ? '; altitude applicability unresolved' : ''}`;
    }).join('; ') + '.');
    for (const w of ordered.slice(0, 2)) {
      const text = w.instruction || w.description;
      if (text) lines.push(`${w.source} guidance (exact excerpt): "${sentenceExcerpt(text)}"`);
    }
    if (ordered.length > 2) lines.push('Additional warnings and complete issuer text are in official_alerts.');
  } else {
    lines.push(a.official_alert_status === 'available' ? 'No applicable official warning in the retrieved issuer snapshot.' : 'Local official warnings could not be verified by the integrated services.');
  }
  const drivers = stormDrivers(a);
  lines.push(drivers.length ? `Screening drivers: ${drivers.join('; ')}.` : a.risk_factors.some(f => f.grade > 0) ? 'Screening drivers: the official warning evidence above; issuer conditions and applicability remain in official_alerts.' : 'No screening threshold breach in the available evidence.');
  if (!a.coverage.gust.complete || !a.coverage.wind.complete || !a.coverage.precipitation.complete || a.official_alert_status !== 'available') {
    lines.push('This is a lower-bound assessment of known hazards: incomplete forecasts or warning coverage cannot confirm low risk or safety.');
  }
  lines.push(peak('Gust', a.coverage.gust), peak('Wind', a.coverage.wind));
  const p = a.coverage.precipitation;
  lines.push(finite(p.value) ? `${issuer(p.source_url)} precipitation: ${p.value} mm ${p.complete ? 'over the requested window' : `over ${Math.round(p.coverage_hours * 10) / 10} covered hours; full-window total unknown`}${p.time_proportional_allocation ? ' (boundary amounts allocated proportionally in time)' : ''}.` : 'Precipitation forecast unavailable.');
  const rainComparison = a.precipitation_source_comparison;
  const rainGrade = n => n >= 80 ? 3 : n >= 40 ? 2 : n >= 20 ? 1 : 0;
  if (rainComparison && finite(rainComparison.met_max_up_to_24h_mm) && finite(rainComparison.gfs_max_up_to_24h_mm) &&
      rainGrade(rainComparison.met_max_up_to_24h_mm) !== rainGrade(rainComparison.gfs_max_up_to_24h_mm)) {
    lines.push(`Independent rainfall forecasts give different screening grades: MET Norway up-to-24-hour precipitation ${rainComparison.met_max_up_to_24h_mm} mm; NOAA GFS ${rainComparison.gfs_max_up_to_24h_mm} mm. The screening retains the stronger known hazard; these different models, grids and issue times are not a verified rainfall observation or consensus.`);
  }
  lines.push(a.thunderstorms ? 'Thunder appears in an overlapping forecast interval, not a pinpoint event-time prediction.' : 'Available forecast conditions do not indicate thunder; this does not establish its absence.');
  for (const t of a.threshold_results || (a.threshold_result ? [a.threshold_result] : [])) {
    const upperBound = t.operator === '<' || t.operator === '<=';
    const result = t.exceeded === null ? 'unknown' : upperBound ?
      t.exceeded ? 'comparison met in the selected full-window peak forecast' : 'a source forecast violates this peak bound' :
      t.exceeded ? 'a source forecast meets this comparison' : 'comparison not met in the selected full-window forecast';
    lines.push(`Requested ${t.metric} ${t.operator || '>'}${t.value} ${t.unit}: ${result}.`);
  }
  lines.push('These are forecasts and an evidence-based screening, not observations or a safety guarantee. Exact assessment window, source update times, differences and coverage remain in the accompanying fields.');
  return lines.join(' ');
}

// Explain the actual calculation, including non-selected independent providers.
// All values, grades, thresholds and periods come from retained source reductions.
export function stormDrivers(a) {
  const labels = { wind_gust_kmh: 'gust', sustained_wind_kmh: 'sustained wind',
    max_24h_precipitation_mm: 'up-to-24-hour precipitation', snowfall_mm: 'snowfall' };
  const units = { wind_gust_kmh: 'km/h', sustained_wind_kmh: 'km/h',
    max_24h_precipitation_mm: 'mm', snowfall_mm: 'mm' };
  const unique = new Map();
  for (const f of a.risk_factors || []) {
    if (!(f.grade > 0) || f.screening_grade_applied === false) continue;
    // Official advisories already appear with original issuer severity above.
    if (!labels[f.hazard] && f.hazard !== 'forecast_thunder') continue;
    const key = `${f.source_url}|${f.hazard}`;
    const previous = unique.get(key);
    if (!previous || f.grade > previous.grade || f.value > previous.value) unique.set(key, f);
  }
  return [...unique.values()].sort((x, y) => y.grade - x.grade).map(f => {
    const provider = issuer(f.source_url);
    if (f.hazard === 'forecast_thunder') {
      const p = f.source_period;
      return `${provider} thunder indicated in the issued ${time(p.start)} to ${time(p.end)} interval (overlap does not pinpoint event time)`;
    }
    const timing = f.sample_valid_at ? ` at ${time(f.sample_valid_at)}` :
      f.source_period ? ` during ${time(f.source_period.start)} to ${time(f.source_period.end)}` : '';
    const sampled = f.sample_valid_at ? ' timestamped forecast sample' : ' forecast';
    const allocation = f.hazard === 'max_24h_precipitation_mm' ? ' (time-allocated source intervals, not an observed rainfall total)' : '';
    return `${provider} ${labels[f.hazard]} ${f.value} ${units[f.hazard]}${sampled}${timing}, meeting or exceeding the ${f.applied_screening_threshold ?? f.screening_threshold} ${units[f.hazard]}${f.screening_grade_name ? ` ${f.screening_grade_name}` : ''} screening threshold${f.peak_window_complete === false ? '; incomplete peak-window coverage' : ''}${allocation}`;
  });
}
