import {threatV16} from './threat-v16.mjs';
import {datedObservations} from './threat-observation-period.mjs';

// A current listing is not a current sighting. Scope only activity/observation
// requests; leave ordinary "currently listed/reported" reputation questions intact.
export function activityRequest(raw) {
  const submitted = String(raw || '').trim();
  // Temporal words in exact URL hosts, paths, queries and fragments are data.
  const prose = submitted.replace(/\b(?:hxxps?|https?)(?::|\[:\])\/\/[^\s"'<>]+/gi, ' ');
  const relative = prose.match(/\b(?:currently|current|right\s+now|now|today|yesterday|at\s+present|at\s+the\s+moment|recently|recent|this\s+(?:week|month|year))\b/i);
  const activity = prose.match(/\b(?:active|activity|observed|observations?|detected|seen|sighted|sightings?|infected|infection|infecting|operating|reachable|reachability|communicating|running|serving|hosting|online|offline|last[_\s-]seen|last[_\s-]online)\b/i);
  if (!relative || !activity) return null;
  return {scope:'activity_or_observation', temporal_literal:relative[0], activity_literal:activity[0],
    precision:/^(?:today|yesterday|this\s+)/i.test(relative[0]) ? 'relative_calendar_period' : 'relative_or_present_activity',
    resolution:'unresolved', reason:'No exact calendar period or contemporaneous activity observation is established by a relative request and a reputation listing.'};
}

export function assessActivity(previous, requested, submitted) {
  const historical = datedObservations(previous);
  return {
    intent:previous.intent, indicator:previous.indicator, indicator_type:previous.indicator_type,
    submitted_indicator:submitted, malicious:null, listed:null, verdict:'unknown_for_requested_activity',
    summary:`Unknown for the requested activity or observation of ${previous.indicator}. ` +
      'The checked reputation records do not establish the requested current or relative-time sighting. ' +
      'A recorded online/offline status, feed retrieval, record update, report date or pulse publication is not a new observation. ' +
      'For a dated observation, supply one explicit inclusive calendar period. No benign verdict or continuous activity is inferred.',
    confidence:0, coverage_complete:false, current_activity:null, as_of:previous.as_of,
    source:previous.source, attribution:previous.attribution,
    ...(previous.host ? {host:previous.host} : {}),
    ...(previous.match_scope ? {match_scope:previous.match_scope} : {}),
    requested_activity:requested, activity_evidence:[], historical_observations:historical,
    evidence:[], source_receipts:previous.source_receipts || previous.evidence || [],
    freshness_basis:'Current/relative activity requires an exact dated observation at the requested precision. Historical sightings and fresh source receipts have different provenance roles; neither implies current activity.',
    unscoped_assessment:previous
  };
}

export async function threatV17(raw, deps) {
  const requested = activityRequest(raw);
  const previous = await threatV16(raw, deps);
  if (!requested) return previous;
  // This wrapper adds no network calls or unsupported fresh-positive inference.
  return assessActivity(previous, requested, String(raw || '').trim());
}
