// Restore the registered supplied-readings contract without model inference.
// Exact decimal/rational comparisons; no unstated ranges or calibration claims.
import {INTENT} from './sensor.mjs';

const SUBJECTS = ['question', 'query', 'q', 'text', 'input', 'content', 'data', 'readings', 'metrics'];
const DECIMAL = '[+-]?\\d+(?:\\.\\d+)?';
const LINEAR = n => [n, 1n, 0n, 1n];
const UNITS = {
  temperature: {'°C': LINEAR(1n), C: LINEAR(1n), '°F': [5n,9n,-160n,9n], F: [5n,9n,-160n,9n], K: [1n,1n,-27315n,100n]},
  pressure: {Pa: LINEAR(1n), hPa: LINEAR(100n), kPa: LINEAR(1000n), bar: LINEAR(100000n)},
  voltage: {V: LINEAR(1n), mV: [1n,1000n,0n,1n]},
  current: {A: LINEAR(1n), mA: [1n,1000n,0n,1n]},
  humidity: {'%': LINEAR(1n), fraction: LINEAR(100n)},
  level: {m: LINEAR(1n), cm: [1n,100n,0n,1n], mm: [1n,1000n,0n,1n], ft: [381n,1250n,0n,1n], in: [127n,5000n,0n,1n]},
  flow: {'m³/s': LINEAR(1n), 'L/s': [1n,1000n,0n,1n], 'L/min': [1n,60000n,0n,1n]},
  vibration: {'m/s²': LINEAR(1n)},
  power: {W: LINEAR(1n), kW: LINEAR(1000n), MW: LINEAR(1000000n)},
  'gas concentration': {ppm: LINEAR(1n)}
};
UNITS.position = UNITS.level;
const BASE_UNITS = {temperature:'°C',pressure:'Pa',voltage:'V',current:'A',humidity:'%',level:'m',position:'m',flow:'m³/s',vibration:'m/s²',power:'W','gas concentration':'ppm'};
const METRIC_TEXT = '(?:CPU temperature|air temperature|relative humidity|gas concentration|temperature|pressure|voltage|current|humidity|level|position|flow|vibration|power)';
const UNIT_TEXT = '(?:m³/s|L/min|m/s²|L/s|fraction|°C|°F|hPa|kPa|ppm|bar|mV|mA|kW|MW|cm|mm|ft|in|Pa|C|F|K|V|A|%|m|W)';
function metricName(raw) {
  const name = String(raw || '').trim().toLowerCase();
  return /^(?:cpu |air )temperature$/.test(name) ? 'temperature' : name === 'relative humidity' ? 'humidity' : name;
}
function decimal(raw) {
  if (!['number','string'].includes(typeof raw)) throw new Error('Readings and bounds must be finite decimals.');
  const s = String(raw);
  if (!/^[+-]?\d{1,13}(?:\.\d{1,12})?$/.test(s) || Math.abs(Number(s)) > 1e12) throw new Error('Use finite decimals up to 1e12, with at most 12 decimal places.');
  const [whole,fraction=''] = s.replace(/^[+-]/,'').split('.');
  return [BigInt(whole+fraction)*(s.startsWith('-') ? -1n : 1n),10n**BigInt(fraction.length)];
}
function quantity(raw,unit,metric) {
  const factor = UNITS[metric]?.[unit];
  if (!factor) throw new Error(`Unsupported unit for ${metric}; unit symbols are case-sensitive.`);
  const [n,d] = decimal(raw), [a,b,c,e] = factor;
  return [n*a*e+c*d*b,d*b*e];
}
const compare = (a,b) => a[0]*b[1] < b[0]*a[1] ? -1 : a[0]*b[1] > b[0]*a[1] ? 1 : 0;
const subtract = (a,b) => [a[0]*b[1]-b[0]*a[1],a[1]*b[1]];
function number(q) {
  const sign = q[0] < 0n ? -1 : 1, n = q[0] < 0n ? -q[0] : q[0];
  return sign*Number((n*1000000n+q[1]/2n)/q[1])/1000000;
}
function strictKeys(obj,allowed) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).some(k => !allowed.includes(k))) throw new Error('Unsupported supplied-assessment fields; no extra claims are discarded.');
}
function observationTime(raw) {
  // Validate supplied components without Date's rollover normalization.
  // Preserve original offset spelling and fractional precision.
  const match = typeof raw === 'string' && raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/);
  if (!match) throw new Error('observed_at must be an explicit RFC3339 timestamp with a known UTC offset and non-leap second.');
  const [,year,month,day,hour,minute,second,zone] = match;
  const y = Number(year), m = Number(month), d = Number(day);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const days = [31,leap ? 29 : 28,31,30,31,30,31,31,30,31,30,31];
  if (y < 1 || m < 1 || m > 12 || d < 1 || d > days[m-1] || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 ||
      zone === '-00:00' || (zone !== 'Z' && (Number(zone.slice(1,3)) > 23 || Number(zone.slice(4)) > 59))) {
    throw new Error('observed_at has an invalid calendar date, time or unknown UTC offset.');
  }
  return raw;
}
function observationInstant(stamp) {
  // Called only after strict observationTime validation. Date supplies whole
  // seconds and timezone arithmetic; retain nanoseconds instead of truncating
  // distinct samples or allowing equal instants spelled with different offsets.
  const fraction = stamp.match(/\.(\d{1,9})/)?.[1] || '';
  return BigInt(Date.parse(stamp.replace(/\.\d{1,9}/,''))) * 1000000n + BigInt(fraction.padEnd(9,'0'));
}
function expectedClause(text,metric,readingUnit) {
  let rest = text.trim().replace(/^(?:expected|allowed)\s+/i,'');
  const named = rest.match(new RegExp(`^(${METRIC_TEXT})\\s+`,'i'));
  if (named) {
    if (metricName(named[1]) !== metric) throw new Error('The expected range names a different metric.');
    rest = rest.slice(named[0].length);
  }
  rest = rest.replace(/^(?:range|interval|limit)\s*:?\s*/i,'').replace(/^:\s*/,'');
  // Complete mathematical interval notation; [ includes and ( excludes.
  // Preserve explicit units independently on each bound. A shared trailing
  // unit cannot silently override either bound's explicitly stated unit.
  const bracket = rest.match(new RegExp(`^(\\[|\\()\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*,\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*(\\]|\\))\\s*(${UNIT_TEXT})?$`,'i'));
  if (bracket) {
    if (bracket[7] && (bracket[3] || bracket[5])) throw new Error('State units on the bounds or after the interval, not both.');
    return {min:bracket[2],max:bracket[4],unit:bracket[3] || bracket[7] || bracket[5] || readingUnit,
      max_unit:bracket[5] || bracket[7] || bracket[3] || readingUnit,
      min_inclusive:bracket[1] === '[',max_inclusive:bracket[6] === ']'};
  }
  // These symbols have the same inclusive meaning as their ASCII forms.
  // Only a relation at the start of the complete bound clause is normalized.
  rest = rest.replace(/^≤\s*/,'<= ').replace(/^≥\s*/,'>= ');
  const interval = rest.match(new RegExp(`^(?:between\\s+)?(${DECIMAL})\\s*(${UNIT_TEXT})?\\s*(?:to|and|[-–])\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?$`,'i'));
  if (interval) return {min:interval[1],max:interval[3],unit:interval[2] || interval[4] || readingUnit,max_unit:interval[4] || interval[2] || readingUnit};
  const bound = rest.match(new RegExp(`^(maximum|minimum|at most|at least|below|above|<=|>=|<|>)\\s*:?\\s*(${DECIMAL})\\s*(${UNIT_TEXT})?$`,'i'));
  if (!bound) throw new Error('Supply a complete expected interval or explicit one-sided bound.');
  const side = /^(maximum|at most|below|<=|<)$/i.test(bound[1]) ? 'max' : 'min';
  return {[side]:bound[2],unit:bound[3] || readingUnit,[side+'_inclusive']:!/^(below|above|<|>)$/i.test(bound[1])};
}
function prose(text) {
  // Only complete semicolon-delimited supplied readings select this route.
  // Publisher lookup questions, even ones naming temperature, keep their path.
  if (!new RegExp(`^[^;]+;\\s*(?:measured\\s+)?${METRIC_TEXT}\\s*(?:(?:is|was)\\s+|[:=]\\s*)?${DECIMAL}\\s*${UNIT_TEXT}(?:\\s|$|[,;])`,'i').test(text)) return null;
  let input = text.trim().replace(/[?.]$/,'');
  const empirical = /\s*\(published idle reference\)$/.test(input);
  if (empirical) input = input.replace(/\s*\(published idle reference\)$/,'');
  const [sensor,...clauses] = input.split(';').map(x => x.trim()), readings = [];
  for (const clause of clauses) {
    if (/^(?:expected|allowed)\s+/i.test(clause)) {
      if (!readings.length || readings.at(-1).expected) throw new Error('A separate range must follow one unbounded reading.');
      const r = readings.at(-1); r.expected = expectedClause(clause,r.metric,r.unit); continue;
    }
    const match = clause.match(new RegExp(`^(?:measured\\s+)?(${METRIC_TEXT})\\s*(?:(?:is|was)\\s+|[:=]\\s*)?(${DECIMAL})\\s*(${UNIT_TEXT})\\s*(.*)$`,'i'));
    if (!match) throw new Error('Incomplete or unsupported supplied-reading clause; no claims are ignored.');
     const metric = metricName(match[1]), unit = match[3];
     let suffix = match[4].trim();
     // Associate only an explicit reading-local timestamp. Reuse the JSON
     // validator; never take a device-label date or response time as observed_at.
     // Remaining text must still be a complete expected-bound clause.
     const timed = suffix.match(/^(?:observed\s+at|at)\s+(\S+?)(?:,\s*|\s+|$)(.*)$/i);
     const observed = timed ? {observed_at:observationTime(timed[1])} : {};
     if (timed) suffix = timed[2].trim();
     if (suffix.startsWith(',')) suffix = suffix.slice(1).trim();
    else if (suffix.startsWith('(') && suffix.endsWith(')')) suffix = suffix.slice(1,-1).trim();
    if (suffix && !/^(?:expected|allowed)\s+/i.test(suffix)) throw new Error('Unsupported claims after a supplied reading.');
     readings.push({metric,value:match[2],unit,...observed,...(suffix ? {expected:expectedClause(suffix,metric,unit)} : {})});
  }
  return {sensor,readings,reference_kind:empirical ? 'empirical idle reference; not a hardware safety limit' : 'request-specified bounds'};
}
function payload(text) {
  if (!text.startsWith('{')) return prose(text);
  let value;
  try { value = JSON.parse(text); }
  catch { if (/"readings"\s*:/.test(text)) throw new Error('Malformed supplied-readings JSON.'); return null; }
  // Sensor.Community-format publisher rows have no metric and remain untouched.
  if (!Array.isArray(value?.readings) || !value.readings.some(r => r && Object.hasOwn(r,'metric'))) return null;
  return value;
}
function failure(reason) {
  return {intent:INTENT,ok:false,model_used:false,error:'invalid_supplied_assessment',
    verdict:'Insufficient information',verification:'request_supplied_unverified',
    summary:`Insufficient information. ${reason}`,as_of:new Date().toISOString()};
}
export function assessSuppliedSensor(q) {
  const entries = [...q].filter(([key]) => SUBJECTS.includes(key));
  let selected;
  try {
    for (const [,text] of entries) {
      // Bound parser work before attempting JSON or regular expression parsing.
      if (text.length > 8000) continue;
      const parsed = payload(text.trim());
      if (parsed) { selected = parsed; break; }
    }
    if (!selected) return null;
    if (entries.length !== 1 || [...q].some(([key]) => !SUBJECTS.includes(key))) throw new Error('Use one complete supplied-readings input without conflicting parameters.');
    strictKeys(selected,['sensor','readings','reference_kind']);
    if (typeof selected.sensor !== 'string' || !selected.sensor.trim() || new TextEncoder().encode(selected.sensor).length > 256) throw new Error('Identify one sensor/device within 256 bytes.');
    if (!Array.isArray(selected.readings) || !selected.readings.length || selected.readings.length > 10) throw new Error('Supply one to ten explicit metric readings.');
    if (selected.reference_kind !== undefined && (typeof selected.reference_kind !== 'string' || selected.reference_kind.length > 200)) throw new Error('Invalid reference description.');
    const checks = [], seen = new Map(), seriesMetrics = new Set();
    for (const r of selected.readings) {
      strictKeys(r,['metric','value','unit','expected','observed_at']);
      const metric = metricName(r.metric), value = quantity(r.value,r.unit,metric), unit = BASE_UNITS[metric];
      const check = {metric,value:number(value),unit,raw_value:r.value,raw_unit:r.unit,
        ...(r.observed_at !== undefined ? {observed_at:observationTime(r.observed_at)} : {})};
      const previous = seen.get(metric);
      if (previous) {
        if (previous.observed_at === undefined || check.observed_at === undefined) throw new Error('Repeated metrics require an explicit observation time for every sample.');
        if (observationInstant(check.observed_at) <= observationInstant(previous.observed_at)) throw new Error('Repeated metric samples must have distinct, strictly increasing observation times.');
        seriesMetrics.add(metric);
      }
      seen.set(metric,check);
      if (r.expected === undefined) {
        checks.push({...check,status:'Insufficient information',comparison_available:false}); continue;
      }
      strictKeys(r.expected,['min','max','unit','max_unit','min_inclusive','max_inclusive']);
      const e = r.expected;
      for (const key of ['min_inclusive','max_inclusive']) if (e[key] !== undefined && typeof e[key] !== 'boolean') throw new Error('Bound inclusivity must be boolean.');
      const min = e.min === undefined ? null : quantity(e.min,e.unit || r.unit,metric);
      const max = e.max === undefined ? null : quantity(e.max,e.max_unit || e.unit || r.unit,metric);
      if (!min && !max) throw new Error('State a minimum or maximum; no standard threshold is inferred.');
      if (min && max && (compare(min,max) > 0 || (compare(min,max) === 0 && (e.min_inclusive === false || e.max_inclusive === false)))) throw new Error('The expected interval is empty or reversed.');
      const below = min && (compare(value,min) < 0 || (compare(value,min) === 0 && e.min_inclusive === false));
      const above = max && (compare(value,max) > 0 || (compare(value,max) === 0 && e.max_inclusive === false));
      const distances = [min && subtract(value,min),max && subtract(max,value)].filter(Boolean);
      const margin = distances.reduce((a,b) => compare(a,b) <= 0 ? a : b);
      checks.push({...check,status:below || above ? 'Out of range' : 'Within range',comparison_available:true,
        ...(min ? {min:number(min),min_inclusive:e.min_inclusive !== false} : {}),
        ...(max ? {max:number(max),max_inclusive:e.max_inclusive !== false} : {}),
        signed_margin:number(margin),margin_exact:{numerator:margin[0].toString(),denominator:margin[1].toString()},
        at_boundary:margin[0] === 0n,raw_expected:e});
    }
    const missing = checks.filter(c => !c.comparison_available);
    const decisive = checks.find(c => c.status === 'Out of range') || missing[0] || checks[0];
    const verdict = decisive.status;
    const exclusive = decisive.min_inclusive === false || decisive.max_inclusive === false;
    const range = exclusive ? `${decisive.min === undefined || decisive.min_inclusive === false ? '(' : '['}${decisive.min === undefined ? '-infinity' : decisive.min}, ${decisive.max === undefined ? 'infinity' : decisive.max}${decisive.max === undefined || decisive.max_inclusive === false ? ')' : ']'} ${decisive.unit}` : `${decisive.min === undefined ? 'unbounded' : decisive.min} to ${decisive.max === undefined ? 'unbounded' : decisive.max} ${decisive.unit}`;
    const boundary = decisive.at_boundary ? ` at the stated boundary${verdict === 'Out of range' ? ', which is excluded' : ''}` : '';
    const distance = decisive.signed_margin === 0 && !decisive.at_boundary ? 'below six-decimal display resolution' : `${Math.abs(decisive.signed_margin)} ${decisive.unit}${boundary}`;
    const detail = decisive.comparison_available ? `${decisive.metric} ${decisive.value} ${decisive.unit}; expected ${range}; ${verdict === 'Out of range' ? 'breach' : 'margin'} ${distance}.` : `${decisive.metric} ${decisive.value} ${decisive.unit} supplied, but no expected bound is given.`;
    const ref = selected.reference_kind || 'request-specified bounds';
    const timed = checks.filter(c => c.observed_at !== undefined);
    const timeDetail = timed.length ? ` Supplied observation time${timed.length === 1 ? '' : 's'}: ${timed.map(c => `${c.metric} ${c.observed_at}`).join('; ')}. No timestamp origin or freshness is independently verified.` : '';
    const series = [...seriesMetrics].map(metric => {
      const samples = checks.filter(c => c.metric === metric);
      return {metric,samples:samples.length,first_observed_at:samples[0].observed_at,last_observed_at:samples.at(-1).observed_at,
        unchanged_values:samples.every(c => compare(quantity(c.raw_value,c.raw_unit,metric),quantity(samples[0].raw_value,samples[0].raw_unit,metric)) === 0)};
    });
    const seriesDetail = series.length ? ` Decisive sample: ${decisive.metric}${decisive.observed_at === undefined ? '' : ' at '+decisive.observed_at}. Other samples: ${checks.filter(c => c !== decisive).map(c => `${c.metric} ${c.value} ${c.unit}${c.observed_at === undefined ? '' : ' at '+c.observed_at}, ${c.status.toLowerCase()}`).join('; ')}. Per-sample bounds only; no aggregate reading or stuck-sensor diagnosis is inferred.` : '';
    return {intent:INTENT,ok:true,sensor:selected.sensor.trim(),verdict,checks,
      ...(checks.length === 1 ? {metric:checks[0].metric,value:number(decimal(checks[0].raw_value)),unit:checks[0].raw_unit,raw_value:checks[0].raw_value,
        ...(checks[0].observed_at !== undefined ? {observed_at:checks[0].observed_at} : {})} : {}),
      assessment_complete:missing.length === 0,
      ...(missing.length ? {missing_bound_metrics:missing.map(c => c.metric)} : {}),
      summary:`${verdict}. ${detail}${series.length ? seriesDetail : checks.length > 1 ? ' Other readings: '+checks.filter(c => c !== decisive).map(c => `${c.metric} ${c.value} ${c.unit}, ${c.status.toLowerCase()}`).join('; ')+'.' : ''} Supplied-reading arithmetic only (${ref}); not independent calibration or safety verification.${series.length ? ' No timestamp origin or freshness is independently verified.' : timeDetail}`,
      ...(series.length ? {observation_series:series,series_scope:'Strictly increasing request-supplied observation times per metric; exact per-sample comparisons, no aggregate or fault diagnosis.'} : {}),
      ...(timed.length ? {observation_time_scope:'request-supplied timestamps; not independently authenticated or evidence of freshness'} : {}),
      model_used:false,verification:'request_supplied_unverified',independently_verified:false,
      source:'request-supplied telemetry',reference_kind:ref,
      numeric_presentation:'Six decimal places maximum; exact comparisons precede rounding, raw decimals retained.',
      as_of:new Date().toISOString()};
  } catch (error) { return failure(error.message); }
}
