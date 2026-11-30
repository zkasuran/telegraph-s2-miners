// Canonical values before unbounded prose; every existing value is preserved.
export function canonicalStormFields(a) {
  const { location, risk_score, risk_level, peak_gust_kmh, precipitation_mm, window, summary,
    ...details } = a;
  return { location, risk_score, risk_level, peak_gust_kmh, precipitation_mm, window, summary, ...details };
}
