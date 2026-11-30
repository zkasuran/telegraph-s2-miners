// Deterministic comparisons of explicitly supplied readings and explicit bounds.
// No default operating thresholds, private feed, model, or calibration assurance.
const ALIASES = new Set(['facility', 'question', 'query', 'q', 'text', 'input', 'content', 'data', 'readings', 'metrics']);
const DECIMAL = '[+-]?\\d+(?:\\.\\d+)?';
const METRICS = {
  power: ['kW', {'W': [1n, 1000n, 0n, 1n], 'kW': [1n, 1n, 0n, 1n], 'MW': [1000n, 1n, 0n, 1n]}],
  'inlet temperature': ['°C'], 'exhaust temperature': ['°C'], 'CPU temperature': ['°C'],
  // Distinct submitted CPU channels are distinct metrics, never aliases for
  // the aggregate CPU temperature or for each other. Each keeps its own bounds.
  'CPU-0 temperature': ['°C'], 'CPU-1 temperature': ['°C'],
  humidity: ['%', {'%': [1n, 1n, 0n, 1n]}],
  PUE: ['ratio', {'ratio': [1n, 1n, 0n, 1n]}],
  'UPS charge': ['%', {'%': [1n, 1n, 0n, 1n]}],
  'rack load': ['%', {'%': [1n, 1n, 0n, 1n]}]
};
const TEMPERATURE = {'°C': [1n, 1n, 0n, 1n], 'C': [1n, 1n, 0n, 1n], '°F': [5n, 9n, -160n, 9n], 'F': [5n, 9n, -160n, 9n], 'K': [1n, 1n, -27315n, 100n]};
function unitName(unit) {
  // Word-unit aliases are explicit units, not inferred defaults. Keep the
  // original text in raw_unit/raw_expected, and keep symbol case significant.
  const words = String(unit).trim().replace(/\s+/g, ' ').toLowerCase();
  if (/^watts?$/.test(words)) return 'W';
  if (/^kilowatts?$/.test(words)) return 'kW';
  if (/^megawatts?$/.test(words)) return 'MW';
  if (/^(?:degrees? )?celsius$/.test(words)) return '°C';
  if (/^(?:degrees? )?fahrenheit$/.test(words)) return '°F';
  if (/^kelvins?$/.test(words)) return 'K';
  if (words === 'percent') return '%';
  return unit;
}
function decimal(value) {
  const s = String(value);
  if (!/^[+-]?\d{1,16}(?:\.\d{1,12})?$/.test(s)) throw new Error('Use finite decimal readings/bounds with at most 12 decimal places.');
  const [whole, fraction = ''] = s.replace(/^[+-]/, '').split('.');
  return [BigInt(whole + fraction) * (s.startsWith('-') ? -1n : 1n), 10n ** BigInt(fraction.length)];
}
function quantity(value, unit, metric) {
  const spec = METRICS[metric];
  if (!spec) throw new Error('Unsupported or ambiguous metric.');
  const factor = (spec[1] || TEMPERATURE)[unitName(unit)];
  if (!factor) throw new Error(`Unsupported unit for ${metric}; units are case-sensitive.`);
  const [n, d] = decimal(value), [a, b, c, e] = factor;
  return [n * a * e + c * d * b, d * b * e];
}
const compare = (a, b) => a[0] * b[1] < b[0] * a[1] ? -1 : a[0] * b[1] > b[0] * a[1] ? 1 : 0;
const difference = (a, b) => [a[0] * b[1] - b[0] * a[1], a[1] * b[1]];
function numeric(q) {
  // Round output only; exact rational comparisons are performed before rounding.
  const negative = q[0] < 0n, n = negative ? -q[0] : q[0];
  const scaled = (n * 1000000n + q[1] / 2n) / q[1];
  return Number(scaled) / 1000000 * (negative ? -1 : 1);
}
function prose(text) {
  text = clauseText(text);
  const match = text.match(new RegExp(`^([^;]+);\\s*measured (?:server |facility |rack )?power (${DECIMAL}) (W|kW|MW);\\s*expected power range (${DECIMAL}) to (${DECIMAL}) (W|kW|MW)(?: \\(published idle reference\\))?[?.]?$`, 'i'));
  if (!match) return multiProse(text);
  return {facility: match[1].trim(), readings: [{metric: 'power', value: match[2], unit: match[3], expected: {min: match[4], max: match[5], unit: match[6]}}],
    reference_kind: /published idle reference/i.test(text) ? 'empirical idle reference; not a hardware safety limit' : 'request-specified range'};
}
const METRIC_TEXT = '(?:(?:server |facility |rack )?power(?: draw)?|inlet temperature|exhaust temperature|CPU(?:-[01])? temperature|humidity|PUE|UPS charge|rack load)';
const UNIT_TEXT = '(?:kilowatts?|megawatts?|watts?|(?:degrees?\\s+)?Celsius|(?:degrees?\\s+)?Fahrenheit|kelvins?|percent|kW|MW|W|°C|°F|C|F|K|%|ratio)';
function clauseText(text) {
  // Line breaks delimit whole clauses. A comma is a reading separator only
  // before a named metric and decimal value; an inline ", expected ..."
  // stays attached to its reading. Preserve every other character/claim for
  // the existing complete-clause validation, including malformed suffixes.
  // The device may end in a colon only when followed by a complete named
  // reading. URL colons and colons inside metric clauses are not delimiters.
  return text.replace(new RegExp(`^([^;:\\r\\n]+):\\s*(?=(?:measured\\s+)?${METRIC_TEXT}\\s*(?:(?:is|was)\\s+|[:=]\\s*)?${DECIMAL}(?:\\s|$))`, 'i'), '$1; ')
    .replace(new RegExp(`,\\s*(?=(?:measured\\s+)?${METRIC_TEXT}\\s*(?:(?:is|was)\\s+|[:=]\\s*)?${DECIMAL}(?:\\s|$))`, 'gi'), '; ')
    .replace(/;[\t ]*(?:\r\n|[\r\n])/g, ';').replace(/\r\n|[\r\n]/g, ';');
}
function metricName(text) {
  const name = text.trim().replace(/^(?:server |facility |rack )(?=power(?: draw)?$)/i, '').replace(/ draw$/i, '').toLowerCase();
  return Object.keys(METRICS).find(k => k.toLowerCase() === name);
}
function explicitRange(text, metric, readingUnit) {
  // Consume the entire bound clause, including its metric and units. Do not
  // extract two numbers while silently dropping a different metric or claim.
  let rest = text.trim().replace(/^(?:expected|allowed)\s+/i, '');
  const named = rest.match(new RegExp(`^(${METRIC_TEXT})\\s+`, 'i'));
  if (named) {
    if (metricName(named[1]) !== metric) throw new Error('The range names a different metric.');
    rest = rest.slice(named[0].length);
  }
  rest = rest.replace(/^(?:range|interval|limit)\s*:?\s*/i, '').replace(/^:\s*/, '');
  // Brackets are explicit caller-supplied bounds: [ includes and ( excludes.
  // Match the whole expression, including both units and final delimiter;
  // never turn malformed notation or an appended claim into an assessment.
  const bracket = rest.match(new RegExp(`^(\\[|\\()\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*,\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*(\\]|\\))\\s*(${UNIT_TEXT})?$`, 'i'));
  if (bracket) {
    if (bracket[7] && (bracket[3] || bracket[5])) throw new Error('State units on the bounds or after the interval, not both.');
    return {min: bracket[2], max: bracket[4], unit: bracket[3] || bracket[7] || bracket[5] || readingUnit,
      max_unit: bracket[5] || bracket[7] || bracket[3] || readingUnit,
      min_inclusive: bracket[1] === '[', max_inclusive: bracket[6] === ']'};
  }
  // Unicode relation symbols carry exactly the same inclusive semantics as
  // their ASCII counterparts. No threshold, unit or extra text is inferred.
  rest = rest.replace(/^≤\s*/, '<= ').replace(/^≥\s*/, '>= ');
  const interval = rest.match(new RegExp(`^(?:between\\s+)?(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*(?:to|and|[-–])\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?$`, 'i'));
  if (interval) {
    const minUnit = interval[2] || interval[4] || readingUnit;
    const maxUnit = interval[4] || interval[2] || readingUnit;
    // Per-bound conversion is exact; don't attribute the upper unit to a
    // lower bound that explicitly used another one.
    return {min: interval[1], max: interval[3], unit: minUnit, max_unit: maxUnit};
  }
  const bound = rest.match(new RegExp(`^(maximum|minimum|at most|at least|below|above|<=|>=|<|>)\\s*:?\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?$`, 'i'));
  if (!bound) throw new Error('Supply a complete explicit range or one-sided limit for every reading.');
  const upper = /^(maximum|at most|below|<=|<)$/i.test(bound[1]);
  return {[upper ? 'max' : 'min']: bound[2], unit: bound[3] || readingUnit,
    [upper ? 'max_inclusive' : 'min_inclusive']: !/^(below|above|<|>)$/i.test(bound[1])};
}
function multiProse(text) {
   // Bounded complete clauses rather than model extraction. Source archive
   // selectors have no supplied metric/value clause and never enter this path.
  const suppliedReading = new RegExp(`^[^;]+;\\s*(?:measured\\s+)?${METRIC_TEXT}\\s*(?:(?:is|was)\\s+|[:=]\\s*)?${DECIMAL}\\s*${UNIT_TEXT}(?:\\s|$|[,;])`, 'i').test(text);
  if (!suppliedReading && (!/\b(?:expected|allowed)\b/i.test(text) || !new RegExp(METRIC_TEXT, 'i').test(text))) return null;
  try {
    let input = text.trim().replace(/[?.]$/, '');
    const reference = /\s*\(published idle reference\)$/.test(input);
    if (reference) input = input.replace(/\s*\(published idle reference\)$/, '');
    const clauses = input.split(';').map(x => x.trim());
    if (clauses.length < 2 || !clauses[0]) throw new Error('Identify the device before the separated readings.');
    const readings = [];
    for (const clause of clauses.slice(1)) {
      if (/^(?:expected|allowed)\s+/i.test(clause)) {
        const previous = readings.at(-1);
        if (!previous || previous.expected) throw new Error('A separate expected range must follow exactly one unbounded reading.');
        previous.expected = explicitRange(clause, previous.metric, previous.unit);
        continue;
      }
      const reading = clause.match(new RegExp(`^(?:measured\\s+)?(${METRIC_TEXT})\\s*(?:(?:is|was)\\s+|[:=]\\s*)?(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*(.*)$`, 'i'));
      if (!reading) throw new Error('Unsupported or incomplete supplied telemetry clause; no claims are discarded.');
      const metric = metricName(reading[1]), unit = reading[3] || (metric === 'PUE' ? 'ratio' : null);
      if (!unit) throw new Error('State a measurement unit.');
      let suffix = reading[4].trim();
      if (suffix.startsWith(',')) suffix = suffix.slice(1).trim();
      else if (suffix.startsWith('(') && suffix.endsWith(')')) suffix = suffix.slice(1, -1).trim();
      if (suffix && !/^(?:expected|allowed)\s+/i.test(suffix)) throw new Error('Unsupported claims after the reading.');
      readings.push({metric, value: reading[2], unit,
        ...(suffix ? {expected: explicitRange(suffix, metric, unit)} : {})});
    }
    return {facility: clauses[0], readings,
      reference_kind: reference ? 'empirical idle reference; not a hardware safety limit' : readings.some(r => r.expected) ? 'request-specified range' : 'no expected bounds supplied'};
  } catch (error) { return {parse_error: error.message}; }
}
function parse(text) {
  if (text.startsWith('{')) {
    let value;
    try { value = JSON.parse(text); } catch { return /"readings"/.test(text) ? {malformed: true} : null; }
    if (value && Object.hasOwn(value, 'readings')) return value;
    return null;
  }
  return prose(text);
}
function strictKeys(obj, allowed) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => !allowed.includes(k))) throw new Error('Unsupported fields in supplied assessment; no extra claims are inferred.');
}
export function assessSupplied(q, subject) {
  const texts = [...new Set([subject, ...[...q].filter(([key]) => ALIASES.has(key)).map(([, value]) => value)].map(v => String(v || '').trim()).filter(Boolean))];
  const parsed = texts.map(parse).filter(Boolean);
  if (!parsed.length) return null;
  const fail = reason => ({intent: 'DATACENTER_TELEMETRY_VERIFY_GENERAL', ok: false, model_used: false,
    verdict: 'Insufficient information', verification_status: 'ambiguous_supplied_assessment',
    summary: `Insufficient information. ${reason}`, source: 'request-supplied telemetry', as_of: new Date().toISOString()});
  try {
    if (parsed.length !== 1) throw new Error('Supply one complete assessment, not conflicting or repeated representations.');
    const payload = parsed[0];
    if (payload.parse_error) throw new Error(payload.parse_error);
    strictKeys(payload, ['facility', 'readings', 'reference_kind']);
    if (typeof payload.facility !== 'string' || !payload.facility.trim()) throw new Error('Identify the facility, rack or device.');
    if (texts.some(t => !parse(t) && t !== payload.facility.trim())) throw new Error('Additional facility/question aliases conflict with the supplied assessment.');
    if (!Array.isArray(payload.readings) || !payload.readings.length || payload.readings.length > 8) throw new Error('Supply one to eight explicit readings with expected bounds.');
    const checks = [], seen = new Set();
    for (const r of payload.readings) {
      strictKeys(r, ['metric', 'value', 'unit', 'expected']);
      if (r.expected !== undefined) strictKeys(r.expected, ['min', 'max', 'unit', 'max_unit', 'min_inclusive', 'max_inclusive']);
      if (seen.has(r.metric)) throw new Error('Repeated metrics are ambiguous; identify one reading for each metric.');
      seen.add(r.metric);
      const expected = r.expected;
      if (expected === undefined) {
        // Missing bounds prevent a pass/fail conclusion, not arithmetic reporting
        // of a complete supplied reading. No normal/safety interval is inferred.
        const value = quantity(r.value, r.unit, r.metric);
        checks.push({metric: r.metric, value: numeric(value), unit: METRICS[r.metric][0],
          status: 'Insufficient information', comparison_available: false,
          raw_value: r.value, raw_unit: r.unit});
        continue;
      }
      for (const key of ['min_inclusive', 'max_inclusive']) if (expected[key] !== undefined && typeof expected[key] !== 'boolean') throw new Error('Bound inclusivity must be boolean.');
      const value = quantity(r.value, r.unit, r.metric);
      const min = expected.min === undefined ? null : quantity(expected.min, expected.unit || r.unit, r.metric);
      const max = expected.max === undefined ? null : quantity(expected.max, expected.max_unit || expected.unit || r.unit, r.metric);
      if (!min && !max) throw new Error('An explicit minimum or maximum is required; no standard is guessed.');
      if (min && max && (compare(min, max) > 0 || (compare(min, max) === 0 && (expected.min_inclusive === false || expected.max_inclusive === false)))) throw new Error('The expected interval is empty or reversed.');
      const below = min && (compare(value, min) < 0 || (compare(value, min) === 0 && expected.min_inclusive === false));
      const above = max && (compare(value, max) > 0 || (compare(value, max) === 0 && expected.max_inclusive === false));
      const distances = [min && difference(value, min), max && difference(max, value)].filter(Boolean);
      const margin = distances.reduce((a, b) => compare(a, b) <= 0 ? a : b);
      checks.push({metric: r.metric, value: numeric(value), unit: METRICS[r.metric][0],
        ...(min ? {min: numeric(min), min_inclusive: expected.min_inclusive !== false} : {}),
        ...(max ? {max: numeric(max), max_inclusive: expected.max_inclusive !== false} : {}),
        status: below || above ? 'Out of range' : 'Within range', signed_margin: numeric(margin),
        raw_value: r.value, raw_unit: r.unit, raw_expected: expected});
    }
    // Margins with different dimensions cannot be ranked numerically.
    const unbounded = checks.filter(c => c.comparison_available === false);
    const decisive = checks.find(c => c.status === 'Out of range') || unbounded[0] || checks[0];
    const verdict = decisive.status;
    const range = decisive.min_inclusive === false || decisive.max_inclusive === false
      ? `${decisive.min_inclusive === false || decisive.min === undefined ? '(' : '['}${decisive.min === undefined ? 'unbounded' : decisive.min}, ${decisive.max === undefined ? 'unbounded' : decisive.max}${decisive.max_inclusive === false || decisive.max === undefined ? ')' : ']'} ${decisive.unit}`
      : `${decisive.min === undefined ? 'unbounded' : decisive.min} to ${decisive.max === undefined ? 'unbounded' : decisive.max} ${decisive.unit}`;
    const power = checks.find(c => c.metric === 'power');
    const temperatures = checks.filter(c => c.unit === '°C');
    const temperature = temperatures.length === 1 ? temperatures[0] : null;
    const pue = checks.find(c => c.metric === 'PUE');
    if (power && (power.value < 0 || power.value > 10000000)) throw new Error('Supplied power is outside the canonical nonnegative power range.');
    const ref = payload.reference_kind || (unbounded.length ? 'no complete expected envelope supplied' : 'request-specified range');
    if (typeof ref !== 'string' || ref.length > 200) throw new Error('Invalid range description.');
    const incompleteSummary = unbounded.length ? `${verdict}. ${decisive.status === 'Out of range' ? `${decisive.metric} ${decisive.value} ${decisive.unit} compared with the explicitly supplied range ${range}; breach ${Math.abs(decisive.signed_margin)} ${decisive.unit}. ` : ''}No expected bound was supplied for ${unbounded.map(c => c.metric).join(', ')}; a complete within-range assessment cannot be made. Supplied readings: ${checks.map(c => `${c.metric} ${c.value} ${c.unit}${c.comparison_available === false ? '' : `, ${c.status.toLowerCase()} (${c.min === undefined ? 'unbounded' : c.min} to ${c.max === undefined ? 'unbounded' : c.max} ${c.unit})`}`).join('; ')}. Arithmetic reporting of supplied readings only (${ref}), not independent measurement verification.` : null;
    return {intent: 'DATACENTER_TELEMETRY_VERIFY_GENERAL', facility: payload.facility.trim(), ok: true,
      verdict, summary: incompleteSummary || `${verdict}. ${decisive.metric} ${decisive.value} ${decisive.unit} compared with the explicitly supplied range ${range}; ${decisive.status === 'Out of range' ? 'breach' : 'margin'} ${Math.abs(decisive.signed_margin)} ${decisive.unit}${decisive.signed_margin === 0 ? decisive.status === 'Out of range' ? ' at an excluded stated boundary' : ' at the stated boundary' : ''}.${checks.length > 1 ? ` Other checks: ${checks.filter(c => c !== decisive).map(c => `${c.metric} ${c.value} ${c.unit}, ${c.status.toLowerCase()} (${c.min === undefined ? 'unbounded' : c.min} to ${c.max === undefined ? 'unbounded' : c.max} ${c.unit})`).join('; ')}.` : ''} Arithmetic assessment of supplied readings only (${ref}), not independent measurement verification.`,
      ...(unbounded.length ? {assessment_complete: false, missing_bound_metrics: unbounded.map(c => c.metric)} : {}),
      ...(power ? {power_kw: power.value, unit: 'kW'} : {}), checks,
      ...(temperature && temperature.value >= -50 && temperature.value <= 150 ? {temperature_c: temperature.value, temperature_scope: temperature.metric} : {}),
      ...(temperatures.length > 1 ? {temperatures_c: Object.fromEntries(temperatures.map(c => [c.metric, c.value]))} : {}),
      ...(pue && pue.value >= 1 && pue.value <= 10 ? {pue: pue.value} : {}),
      model_used: false, verification_status: 'request_only', source: 'request-supplied telemetry',
      reference_kind: ref, independently_verified: false, as_of: new Date().toISOString()};
  } catch (error) { return fail(error.message); }
}
