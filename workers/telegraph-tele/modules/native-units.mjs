// Original native-unit request normalization, grounded in actual publisher metadata.
// USGS WaterML variable.unit.unitCode and NWS QuantitativeValue unitCode retain
// their validation in the existing extractors. This performs no new arithmetic.
import {verifySensor as existing} from './pressure-fallback.mjs';
import {parseInput} from './sensor.mjs';
import {publicID, publicMetric} from './public-observations.mjs';

// SI prefixes and symbols are case-sensitive: mg/L is not Mg/L, and µS/cm
// (conductance) is not µs/cm (time/length). Only documented spellings match.
const normalized = value => String(value).normalize('NFC').trim();

export function nativeMetric(text, source) {
  const value = String(text || '').trim();
  const match = value.match(/^(.+?)\s+in\s+(.+?)(\s+method\s+[1-9]\d{0,8})?$/i);
  const candidates = [];
  if (match) {
    candidates.push({metric: match[1] + (match[3] || ''), unit: match[2], syntax: 'in_clause'});
  } else if (source === 'usgs') {
    // Accept the exact same declared native units without requiring "in".
    // Split at each whitespace boundary: both quantity names and units can be
    // multiword (specific conductance / µS/cm at 25 °C). Validate the entire
    // suffix, never extract just a known unit token from otherwise unknown text.
    const method = value.match(/\s+method\s+[1-9]\d{0,8}$/i);
    const quantity = method ? value.slice(0, method.index) : value;
    for (const boundary of quantity.matchAll(/\s+/g)) {
      candidates.push({metric: quantity.slice(0, boundary.index) + (method?.[0] || ''),
        unit: quantity.slice(boundary.index + boundary[0].length), syntax: 'native_suffix'});
    }
  }
  for (const candidate of candidates) {
    const spec = publicMetric(candidate.metric, source);
    if (!spec || spec.outputUnit !== spec.unit) continue;
    // 25 °C belongs to conductance's declared unit; no new compensation.
    const units = [spec.unit, spec.code];
    if (source === 'nws' && spec.unit === '%') units.push('percent');
    if (!units.some(unit => normalized(unit) === normalized(candidate.unit))) continue;
    return {metric: candidate.metric, original: value,
      nativeUnit: candidate.unit.trim(), syntax: candidate.syntax, spec};
  }
  return null;
}

export function normalizeNativeRequest(q) {
  // Let the existing validation see conflicting/oversized input unchanged.
  if ([...q.values()].some(value => value.length > 20000)) return null;
  for (const key of ['sensor', 'metric', 'max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) return null;
    if (key !== 'max_age_s' && q.has(key) && new TextEncoder().encode(q.get(key)).length > 256) return null;
  }
  const input = parseInput(q), identity = publicID(input.sensor);
  if (!identity || identity.conflict || input.supplied) return null;
  // New suffix transport accepts an entire explicit USGS identity, preventing
  // unparsed units/quantities after the source from disappearing in normalization.
  const exactUSGS = text => /^\s*USGS\s+(?:(?:site|station|gage|gauge)\s+)?\d{8,15}\s*[.]?\s*$/i.test(text);
  if (input.metric) {
    if (typeof input.metric !== 'string' || new TextEncoder().encode(input.metric).length > 256) return null;
    const native = nativeMetric(input.metric, identity.source);
    if (!native || (native.syntax === 'native_suffix' && !exactUSGS(input.sensor))) return null;
    const params = new URLSearchParams(q);
    params.set('metric', native.metric);
    return {...native, params};
  }
  // Preserve the complete identity/prose. Only the exact documented transport
  // grammar is rewritten; arbitrary prose continues through the old parser.
  const question = input.subject.match(/^(\s*Read\s+)(.+?)(\s+from\s+(.+?))$/i);
  if (!question) return null;
  const native = nativeMetric(question[2], identity.source);
  if (!native || (native.syntax === 'native_suffix' && !exactUSGS(question[4]))) return null;
  const key = ['question', 'query', 'q', 'text', 'input', 'content', 'data', 'readings', 'metrics']
    .find(key => q.get(key) === input.subject);
  if (!key) return null;
  const params = new URLSearchParams(q);
  params.set(key, question[1] + native.metric + question[3]);
  return {...native, params};
}

export async function verifySensor(q, fetcher = fetch) {
  const native = normalizeNativeRequest(q);
  const answer = await existing(native?.params || q, fetcher);
  if (!native || !answer.ok) return answer;
  return {...answer, requested_metric: native.original,
    requested_native_unit: native.nativeUnit,
    request_normalization: 'publisher_native_unit_alias; no value conversion'};
}
