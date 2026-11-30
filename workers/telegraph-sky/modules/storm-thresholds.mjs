// Request grammar only. All results use the caller's original forecast evidence.
export function stormThresholdRequests(question) {
  const text = String(question || '').toLowerCase().replace(/[’‘]/g, "'");
  // Match the complete negated phrase before its positive suffix. Otherwise
  // "not exceed" and "no more than" silently become the opposite question.
  const compare = /(\b(?:(?:not|never|doesn't|won't)\s+exceed(?:s|ing)?|(?:no|not)\s+more\s+than|(?:no|not)\s+greater\s+than|at\s+most|not\s+above|not\s+over|not\s+less\s+than|no\s+less\s+than|not\s+below|not\s+under|less\s+than|below|under|exceed(?:s|ing)?|above|over|more\s+than|greater\s+than|at\s+least)|>=|<=|>|<)\s*(\d+(?:\.\d+)?)\s*(mph|km\/?h|kph|knots?|m\/s)\b/g;
  const metrics = /\b(?:wind\s+gusts?|gusts?|sustained\s+winds?|wind\s+speeds?|winds?)\b/g;
  const results = [];
  for (const match of text.matchAll(compare)) {
    // Only text before this comparator can specify its metric. A gust mentioned
    // later in the question must never reclassify a sustained-wind request.
    const prefix = text.slice(0, match.index);
    const clause = prefix.split(/[?!;]|\.(?=\s|$)/).at(-1);
    const labels = [...clause.matchAll(metrics)];
    const label = labels.at(-1)?.[0] || '';
    const comparison = match[1].replace(/\s+/g, ' ');
    const operator = /^(?:(?:not|never|doesn't|won't) exceed|(?:no|not) more than|(?:no|not) greater than|at most|not above|not over|<=)/.test(comparison) ? '<=' :
      /^(?:not less than|no less than|not below|not under|at least|>=)/.test(comparison) ? '>=' :
      /^(?:less than|below|under|<)/.test(comparison) ? '<' : '>';
    results.push({ value: Number(match[2]), unit: match[3],
      metric: /gust/.test(label) ? 'gust' : 'sustained_wind',
      operator });
  }
  return results;
}

export function stormThresholdResults(requests, forecasts) {
  const { wind, gust, metWind, metGust, nwsEvidence, ndfdEvidence, gfsGust, alerts, now, to } = forecasts;
  return requests.map(request => {
    const { value, unit, metric, operator } = request;
    const limit = value * (/mph/.test(unit) ? 1.609344 : /knot/.test(unit) ? 1.852 : unit === 'm/s' ? 3.6 : 1);
    const asksGust = metric === 'gust', available = asksGust ? gust : wind;
    const issuerGusts = asksGust ? alerts.filter(a => a.source === 'Environment and Climate Change Canada' && a.expected_gust_forecast).map(a => ({
      value: a.expected_gust_forecast.value_kmh, source_url: a.source_url, complete: false,
      issuer_sentence: a.expected_gust_forecast.issuer_sentence,
      source_period: { start: a.onset, end: a.ends, overlap_start: a.overlap_start, overlap_end: a.overlap_end },
      threshold_breach_supported: Date.parse(a.onset) >= now && Date.parse(a.ends) <= to,
      timing_scope: 'Issuer expected gust somewhere in the full regional event interval, not an exact occurrence time or continuous-window maximum. A partial interval overlap cannot locate the expected gust within this request.'
    })) : [];
    const candidates = asksGust ? [metGust, nwsEvidence?.gust, ndfdEvidence?.gust, gfsGust, ...issuerGusts] : [metWind, nwsEvidence?.wind, ndfdEvidence?.wind];
    const known = candidates.filter(x => x && Number.isFinite(x.value));
    const upperBound = operator === '<' || operator === '<=';
    // A sample can disprove a bound on the peak, but samples below the bound
    // cannot prove it over unsampled hours. Issuer interval evidence retains its
    // existing full-interval timing requirement in either direction.
    const decisive = known.some(x => (operator === '>=' || operator === '<' ? x.value >= limit : x.value > limit) && x.threshold_breach_supported !== false);
    const comparisonMet = upperBound ? decisive ? false : available.complete ? true : null :
      decisive ? true : available.complete ? false : null;
    return { value, unit, metric, operator,
      exceeded: comparisonMet,
      evidence: known.map(x => ({ value_kmh: x.value, source_url: x.source_url, complete: x.complete,
        ...(x.sample_valid_at ? { sample_valid_at: x.sample_valid_at } : {}),
        ...(x.source_period ? { source_period: x.source_period } : {}),
        ...(x.issuer_sentence ? { issuer_sentence: x.issuer_sentence, threshold_breach_supported: x.threshold_breach_supported, timing_scope: x.timing_scope } : {}) })),
      method: 'exceeded is the requested comparison result, including < and <= peak bounds. For > or >=, a qualifying sourced forecast supports true; false requires selected-provider full-window coverage. For < or <=, a violating sourced forecast supports false; true requires selected-provider full-window coverage. Otherwise unknown. Issuer event-interval gust evidence is decisive only when its full interval lies inside this request; partial overlap remains conditional. Forecasts and discrete samples are not observations or guaranteed bounds on actual weather.' };
  });
}
