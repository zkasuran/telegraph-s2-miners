// A different station is a different observation, never a replacement field.
// Retain the rejected primary and inspect at most two preselected alternatives.
const FIELDS = ['temp_max_c', 'temp_min_c', 'precipitation_mm'];

export async function verifiedStationFallback(primary, alternatives, inspect) {
  const attempts = [];
  if (primary.check.status !== 'disagreement' || primary.check.metadata_conflict ||
      !primary.station.id.startsWith('USW') || primary.station.metadata_validation ||
      !FIELDS.every(k => Number.isFinite(primary.values[k]))) return { selected: null, attempts };
  for (const candidate of alternatives.slice(0, 2)) {
    try {
      const result = await inspect(candidate);
      const official = result.cli?.comparison?.status === 'agrees_within_reporting_precision'
        ? { ...result.cli.comparison, values: result.cli.values } : null;
      const support = official || result.check;
      const accepted = !result.check.metadata_conflict &&
        !result.station.metadata_validation &&
        FIELDS.every(k => Number.isFinite(result.values[k]) &&
          Number.isFinite(support.values?.[k]) &&
          Number.isFinite(support.differences?.[k]) &&
          support.differences[k] <= (k === 'precipitation_mm' ? 0.3 : 0.6)) &&
        /^agrees_/.test(support.status);
      attempts.push({ station: result.station, raw_record: result.row,
        source_values: result.values, cross_check: result.check,
        official_climate_summary: result.cli, status: accepted ? 'accepted_complete_corroborated_record' : 'not_fully_corroborated' });
      if (accepted) return { selected: result, attempts };
    } catch (error) {
      attempts.push({ station: candidate.station, raw_record: candidate.row,
        status: 'cross_check_unavailable', detail: String(error).slice(0, 150) });
    }
  }
  return { selected: null, attempts };
}
