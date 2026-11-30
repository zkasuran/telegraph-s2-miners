// Calendar-day period assessment. Source receipt/update times are never sightings.
import microsoft from './report-indicators.mjs';
import grandoreiro from './grandoreiro-records.mjs';

// Only the existing, source-audited rows supply these legacy observation dates.
// DateAdded/TimeGenerated and expiration are not observation fields. An expired
// alert does not erase its historical observation or establish another sighting.
const legacyRows = new Map();
for (const row of [...microsoft.rows, ...grandoreiro.rows]) {
  if (!row.first_seen) continue;
  const identity = [row.kind, row.value, row.source_url, row.source_sha256, row.source_line].join('\0');
  const dates = legacyRows.get(identity) || new Set();
  dates.add(row.first_seen); legacyRows.set(identity, dates);
}
const DAY = '\\d{4}-\\d{2}-\\d{2}';
const END = '(?![\\w:+/-])';
const TEMPORAL = /\b(?:between|from|during|on|at|in|since|after|before|until|within|as\s+of|and|or|to|through)\s+(?:\d{4}(?:-\d{2})?(?:-\d{2})?|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b|\b(?:last|past)\s+\d+\s+(?:hours?|days?|weeks?|months?|years?)\b/i;
const FINER = /(?:^|\s)(?:at\s+)?\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?(?=$|\s|[?.!,])|\b(?:UTC|GMT)\b/i;

export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseObservationPeriod(raw) {
  const text = String(raw || '');
  // Mask exact URL literals at equal length so source data cannot become prose
  // constraints, while match offsets still refer to the complete submitted input.
  const prose = text.replace(/\b(?:hxxps?|https?)(?::|\[:\])\/\/[^\s"'<>]+/gi, literal => ' '.repeat(literal.length));
  const pattern = new RegExp(`\\b(?:between\\s+(${DAY})${END}\\s+and\\s+(${DAY})${END}|from\\s+(${DAY})${END}\\s+to\\s+(${DAY})${END}|(?:during|on)\\s+(${DAY})${END})`, 'gi');
  const matches = [...prose.matchAll(pattern)];
  const temporal = TEMPORAL.test(prose);
  if (!matches.length && !temporal) return null;
  const mode = /\b(?:observation|observations|observed|seen|activity|active|detected)\b/i.test(prose) ? 'observation' : /\b(?:reported|published|added)\b/i.test(prose) ? 'reporting' : 'observation';
  if (/\b(?:not|never|except|excluding|outside)\b/i.test(prose)) return {error: 'Negated or exclusion-period questions are not interpreted as positive observations; supply one affirmative observation period.', mode};
  if (matches.length !== 1) return {error: 'Supply one calendar-date period: between YYYY-MM-DD and YYYY-MM-DD, from YYYY-MM-DD to YYYY-MM-DD, during YYYY-MM-DD, or on YYYY-MM-DD. Exact instants and partial dates are not inferred from publisher calendar days.', mode};
  const match = matches[0], start = match[1] || match[3] || match[5], end = match[2] || match[4] || match[5];
  const remainder = text.slice(0, match.index) + text.slice(match.index + match[0].length);
  const remainingProse = prose.slice(0, match.index) + prose.slice(match.index + match[0].length);
  // Do not accept a supported fragment inside a second, finer or incompatible constraint.
  if (TEMPORAL.test(remainingProse) || FINER.test(remainingProse)) {
    return {error: 'More than one or incompatible temporal constraint was supplied; no period was selected.', mode};
  }
  if (!validDay(start) || !validDay(end) || start > end) return {error: 'The calendar-date period is invalid or reversed; no period verdict is asserted.', mode};
  return {start, end, inclusive: true, precision: 'publisher_calendar_day', mode, indicatorInput: remainder.trim()};
}

function publisherDay(value) {
  if (typeof value !== 'string') return null;
  // Accept only the publisher formats used by the existing feeds; preserve literals.
  if (!/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value)) return null;
  const day = value.slice(0, 10);
  if (!validDay(day)) return null;
  if (value.length > 10) {
    const time = value.slice(11).match(/^(\d{2}):(\d{2}):(\d{2})/);
    if (!time || Number(time[1]) > 23 || Number(time[2]) > 59 || Number(time[3]) > 59) return null;
  }
  return day;
}

export function datedObservations(answer) {
  const points = [];
  const add = (record, field, source, extra) => {
    const day = publisherDay(record[field]);
    if (day) points.push({source, field, value: record[field], publisher_day: day, ...extra});
  };
  // IP/port observations require an exact host identity, not netblock membership.
  const host = answer.indicator_type === 'url' ? answer.host : answer.indicator;
  for (const row of answer.records || []) {
    if (row.ip_address !== host || !row.malware || !answer.source?.includes('Feodo Tracker')) continue;
    for (const field of ['first_seen', 'last_online']) add(row, field,
      'https://feodotracker.abuse.ch/downloads/ipblocklist.json',
      {indicator: row.ip_address, port: row.port, malware: row.malware, scope: answer.indicator_type === 'url' ? 'url_host' : 'ip_port'});
  }
  // Only the already-audited exact publisher file observation records have hash dates.
  if (answer.indicator_type === 'hash') {
    for (const row of answer.publisher_reports || []) {
      if (row.value !== answer.indicator || !row.source_pointer || !row.detections?.length) continue;
      for (const field of ['first_seen', 'last_seen']) add(row, field, row.source_url,
        {indicator: row.value, source_pointer: row.source_pointer, detections: row.detections, scope: 'exact_file_hash'});
    }
  }
  // Exact publisher infrastructure attribute endpoints, never an event date,
  // current status, receipt time or first-to-last interval. URL records do not
  // propagate to their host or neighbouring resources.
  for (const row of answer.historical_infrastructure_reports || []) {
    if (row.kind !== answer.indicator_type || row.value !== answer.indicator ||
        !row.source_pointer || !row.role || answer.match_scope !== 'exact_publisher_indicator') continue;
    for (const field of ['first_seen', 'last_seen']) add(row, field, row.source_url,
       {indicator:row.value,source_pointer:row.source_pointer,role:row.role,scope:'exact_publisher_indicator'});
  }
  // Earlier Microsoft CSV and Grandoreiro tables also contain literal per-IOC
  // FirstSeen/First seen fields. Preserve exact hash/IP/domain identity; only a
  // separately reported host can support a host-only URL assessment.
  for (const row of answer.historical_reports || []) {
    const exact = row.kind === answer.indicator_type && row.value === answer.indicator;
    const urlHost = answer.indicator_type === 'url' && answer.match_scope === 'url_host' &&
      ['ip', 'domain'].includes(row.kind) && row.value === answer.host;
    if (!exact && !urlHost) continue;
    const identity = [row.kind, row.value, row.source_url, row.source_sha256, row.source_line].join('\0');
    if (!legacyRows.get(identity)?.has(row.first_seen)) continue;
    const ms = row.source_url.includes('/microsoft/mstic/');
    add(row, 'first_seen', row.source_url, {
      indicator:row.value, source_line:row.source_line, source_sha256:row.source_sha256,
      publisher_field:ms ? 'FirstSeen' : 'First seen',
      ...(row.role ? {role:row.role} : {}),
      ...(row.threat ? {threat:row.threat} : {}),
      scope:urlHost ? 'url_host' : answer.indicator_type === 'hash' ? 'exact_file_hash' : 'exact_publisher_indicator'
    });
  }
  return points;
}

export function assessObservationPeriod(previous, period, submitted) {
  const {indicatorInput, ...requested} = period;
  const all = period.error || period.mode !== 'observation' ? [] : datedObservations(previous);
  const within = all.filter(p => p.publisher_day >= period.start && p.publisher_day <= period.end);
  const outside = all.filter(p => !within.includes(p));
  const positive = !period.error && previous.malicious === true && within.length > 0;
  const details = within.map(p => `${p.field} ${p.value} (${p.source}${p.port ? `; port ${p.port}` : ''})`).join('; ');
  const urlScope = previous.indicator_type === 'url' ?
    (within.every(p => p.scope === 'url_host') ? 'host-only ' : 'exact-URL ') : '';
  const summary = period.error ? period.error : positive
    ? `Yes. ${previous.indicator} has a source-recorded ${urlScope}malicious-indicator observation in the inclusive period ${period.start} through ${period.end}: ${details}.`
    : `Unknown for ${previous.indicator} in the inclusive period ${period.start} through ${period.end}. ${period.mode === 'reporting' ? 'The checked observation dates do not establish when the indicator was reported or published.' : all.length ? 'The checked publisher observation dates fall outside this period; no intervening observation is inferred.' : 'The checked sources supply no usable exact-indicator observation date for this period.'}`;
  return {
    intent: previous.intent, indicator: previous.indicator, indicator_type: previous.indicator_type,
    submitted_indicator: submitted, malicious: positive ? true : null, listed: positive ? true : null,
    verdict: positive ? 'reported_malicious_in_observation_period' : 'unknown_for_requested_period',
    summary: summary + ' This is limited source evidence, not a complete history or a safety guarantee. First/last dates do not establish continuous activity. Receipt, update, event and current status dates are not new sightings.',
    confidence: positive ? previous.confidence : 0, coverage_complete: false, current_activity: null,
    as_of: previous.as_of, source: previous.source, attribution: previous.attribution,
    ...(previous.host ? {host: previous.host} : {}),
    ...(previous.match_scope ? {match_scope: previous.match_scope} : {}),
    requested_period: requested, period_evidence: within, out_of_period_evidence: outside,
    evidence: within, source_receipts: previous.evidence || [],
    freshness_basis: 'Inclusive publisher calendar dates only; no unreported timezone conversion or continuous first-to-last interval is assumed. Missing/out-of-period evidence means unknown, never benign.',
    unscoped_assessment: previous
  };
}
