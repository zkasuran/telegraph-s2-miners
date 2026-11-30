// Present requested canonical fields and uncertainty before archive evidence.
// Numeric fields, source records, flags and source-day definitions are retained.
export function recordedPresentation(answer) {
  if (!answer || answer.observation_kind !== 'daily_station_observation') return answer;
  let summary = answer.summary;
  if (answer.precipitation_trace === true && answer.precipitation_mm === 0) {
    // The archive encodes trace precipitation as zero plus a measurement flag.
    // A zero numeric field must not describe this as absence of precipitation.
    summary = String(summary).replace(/precipitation 0 mm\b/i,
      'precipitation trace (below reporting precision, encoded as 0 mm)');
    if (!/precipitation trace/i.test(summary)) summary += ' Trace precipitation was recorded (below reporting precision, encoded as 0 mm).';
  }
  const { summary: oldSummary, ...detail } = answer;
  // Keep the complete requested record together at the front of bounded JSON
  // readers. Preserve nulls, trace handling, source records and all other fields.
  // Missing fields remain absent; presentation never supplies measurements.
  const fields = ['location', 'date', 'temp_max_c', 'temp_min_c', 'precipitation_mm', 'condition'];
  const canonical = Object.fromEntries(fields.filter(key => Object.hasOwn(detail, key)).map(key => [key, detail[key]]));
  return { ...canonical, summary, ...detail };
}
