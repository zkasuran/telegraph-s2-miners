import {Decimal, parseExact, compare, multiple} from './schema.mjs';
// Downloaded g59 validator, extended with exact decimal numerical assertions.
// Unknown assertions, references and excess work produce no scoped assessment.
import {compilePattern, matchPattern} from './regex.mjs';
const TYPES = new Set(['null', 'boolean', 'object', 'array', 'number', 'string', 'integer']);
const KEYWORDS = new Set(['$schema', 'type', 'enum', 'const', 'properties', 'required',
  'additionalProperties', 'dependentRequired', 'propertyNames', 'minProperties', 'maxProperties',
  'items', 'prefixItems', 'contains', 'minContains', 'maxContains', 'minItems', 'maxItems',
  'uniqueItems', 'minLength', 'maxLength', 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'pattern', 'patternProperties', 'dependentSchemas']);
const NUMERIC = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'];
const COUNTS = ['minProperties', 'maxProperties', 'minContains', 'maxContains',
  'minItems', 'maxItems', 'minLength', 'maxLength'];
const SINGLE = ['additionalProperties', 'propertyNames', 'items', 'contains', 'not', 'if', 'then', 'else'];
const MULTI = ['prefixItems', 'allOf', 'anyOf', 'oneOf'];
const own = (obj, key) => Object.hasOwn(obj, key);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Decimal);

function budget() {
  let remaining = 100000;
  return () => { if (--remaining < 0) throw new Error('Validation work limit'); };
}

function equal(a, b, tick) {
  tick();
  if (a instanceof Decimal || b instanceof Decimal) return a instanceof Decimal && b instanceof Decimal &&
    a.negative === b.negative && a.digits === b.digits && a.exponent === b.exponent;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => equal(v, b[i], tick));
  if (object(a) || object(b)) return object(a) && object(b) && Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => own(b, k) && equal(a[k], b[k], tick));
  return a === b;
}

function supported(s, tick, depth = 0) {
  tick(); if (depth > 48) return false;
  if (typeof s === 'boolean') return true;
  if (!object(s) || Object.keys(s).some(k => !KEYWORDS.has(k))) return false;
  if (own(s, '$schema') && s.$schema !== 'https://json-schema.org/draft/2020-12/schema') return false;
  if (own(s, 'type')) {
    const ts = Array.isArray(s.type) ? s.type : [s.type];
    if (!ts.length || ts.some(t => !TYPES.has(t)) || new Set(ts).size !== ts.length) return false;
  }
  if (own(s, 'pattern') && !compilePattern(s.pattern)) return false;
  if (own(s, 'patternProperties') && (!object(s.patternProperties) ||
      !Object.entries(s.patternProperties).every(([p, v]) => compilePattern(p) && supported(v, tick, depth + 1)))) return false;
  if (own(s, 'dependentSchemas') && (!object(s.dependentSchemas) ||
      !Object.values(s.dependentSchemas).every(v => supported(v, tick, depth + 1)))) return false;
  if (own(s, 'enum') && (!Array.isArray(s.enum) || !s.enum.length)) return false;
  for (const k of COUNTS) if (own(s, k) && (!(s[k] instanceof Decimal) || s[k].count() === null)) return false;
  for (const k of NUMERIC) if (own(s, k) && (!(s[k] instanceof Decimal) || s[k].digits.length > 4096)) return false;
  if (own(s, 'multipleOf') && (s.multipleOf.negative || s.multipleOf.digits === '0')) return false;
  if (own(s, 'uniqueItems') && typeof s.uniqueItems !== 'boolean') return false;
  const stringList = v => Array.isArray(v) && v.every(x => typeof x === 'string') && new Set(v).size === v.length;
  if (own(s, 'required') && !stringList(s.required)) return false;
  if (own(s, 'properties') && (!object(s.properties) || !Object.values(s.properties).every(v => supported(v, tick, depth + 1)))) return false;
  if (own(s, 'dependentRequired') && (!object(s.dependentRequired) || !Object.values(s.dependentRequired).every(stringList))) return false;
  for (const k of SINGLE) if (own(s, k) && !supported(s[k], tick, depth + 1)) return false;
  for (const k of MULTI) if (own(s, k) && (!Array.isArray(s[k]) || !s[k].length || !s[k].every(v => supported(v, tick, depth + 1)))) return false;
  return true;
}

function validate(s, v, tick, at = '', findings = []) {
  tick(); const start = findings.length;
  const fail = (keyword, detail) => findings.push({instance_path: at, keyword, detail});
  if (s === true) return true;
  if (s === false) { fail('false', 'The boolean schema rejects every instance.'); return false; }
  const type = v === null ? 'null' : v instanceof Decimal ? 'number' : Array.isArray(v) ? 'array' : typeof v;
  if (own(s, 'type')) {
    const ts = Array.isArray(s.type) ? s.type : [s.type];
    if (!ts.some(t => t === type || (t === 'integer' && v instanceof Decimal && v.integer()))) fail('type', `Actual JSON type: ${type}; integer: ${v instanceof Decimal && v.integer()}.`);
  }
  if (own(s, 'const') && !equal(s.const, v, tick)) fail('const', 'Instance differs from the supplied constant.');
  if (own(s, 'enum') && !s.enum.some(x => equal(x, v, tick))) fail('enum', 'Instance equals none of the supplied allowed values.');
  if (v instanceof Decimal) {
    for (const [k, rejected] of [['minimum', c => c < 0], ['maximum', c => c > 0],
      ['exclusiveMinimum', c => c <= 0], ['exclusiveMaximum', c => c >= 0]]) {
      if (own(s, k) && rejected(compare(v, s[k]))) fail(k, `Actual number: ${v.raw}; supplied ${k}: ${s[k].raw}.`);
    }
    if (own(s, 'multipleOf') && !multiple(v, s.multipleOf, tick)) fail('multipleOf', `Actual number: ${v.raw}; divisor: ${s.multipleOf.raw}; quotient is not an integer.`);
  }
  const bounds = (min, max, n) => {
    if (own(s, min) && n < s[min].count()) fail(min, `Actual count: ${n}; minimum: ${s[min].count()}.`);
    if (own(s, max) && n > s[max].count()) fail(max, `Actual count: ${n}; maximum: ${s[max].count()}.`);
  };
  const path = key => at + '/' + String(key).replace(/~/g, '~0').replace(/\//g, '~1');
  if (typeof v === 'string') {
    bounds('minLength', 'maxLength', Array.from(v).length);
    if (own(s, 'pattern') && !matchPattern(compilePattern(s.pattern), v, tick))
      fail('pattern', `The supplied string does not match the supplied ECMAScript pattern ${JSON.stringify(s.pattern)}.`);
  }
  if (object(v)) {
    bounds('minProperties', 'maxProperties', Object.keys(v).length);
    for (const key of s.required || []) if (!own(v, key)) fail('required', `Missing property: ${JSON.stringify(key)}.`);
    for (const [key, deps] of Object.entries(s.dependentRequired || {})) if (own(v, key)) {
      for (const dep of deps) if (!own(v, dep)) fail('dependentRequired', `Property ${JSON.stringify(key)} requires ${JSON.stringify(dep)}.`);
    }
    for (const [key, sub] of Object.entries(s.dependentSchemas || {})) {
      tick(); if (own(v, key)) validate(sub, v, tick, at, findings);
    }
    for (const key of Object.keys(v)) {
      tick();
      if (own(s, 'propertyNames')) validate(s.propertyNames, key, tick, path(key), findings);
      let matched = own(s.properties || {}, key);
      if (matched) validate(s.properties[key], v[key], tick, path(key), findings);
      for (const [pattern, sub] of Object.entries(s.patternProperties || {})) {
        tick();
        if (matchPattern(compilePattern(pattern), key, tick)) {
          matched = true; validate(sub, v[key], tick, path(key), findings);
        }
      }
      if (!matched && own(s, 'additionalProperties')) validate(s.additionalProperties, v[key], tick, path(key), findings);
    }
  }
  if (Array.isArray(v)) {
    bounds('minItems', 'maxItems', v.length);
    const prefix = s.prefixItems || [];
    for (let i = 0; i < v.length; i++) {
      tick();
      if (i < prefix.length) validate(prefix[i], v[i], tick, path(i), findings);
      else if (own(s, 'items')) validate(s.items, v[i], tick, path(i), findings);
    }
    if (s.uniqueItems) {
      let duplicate = false;
      for (let i = 0; i < v.length && !duplicate; i++) for (let j = 0; j < i && !duplicate; j++) {
        if (equal(v[i], v[j], tick)) { fail('uniqueItems', `Equal instances at indices ${j} and ${i}.`); duplicate = true; }
      }
    }
    if (own(s, 'contains')) {
      const count = v.filter(x => validate(s.contains, x, tick)).length;
      const min = own(s, 'minContains') ? s.minContains.count() : 1;
      const max = own(s, 'maxContains') ? s.maxContains.count() : Infinity;
      if (count < min || count > max) fail('contains', `Matching items: ${count}; minimum: ${min}; maximum: ${max === Infinity ? 'unbounded' : max}.`);
    }
  }
  for (const sub of s.allOf || []) validate(sub, v, tick, at, findings);
  if (own(s, 'anyOf') && !s.anyOf.some(sub => validate(sub, v, tick))) fail('anyOf', 'No supplied branch validates.');
  if (own(s, 'oneOf')) {
    const count = s.oneOf.filter(sub => validate(sub, v, tick)).length;
    if (count !== 1) fail('oneOf', `Validating branches: ${count}; exactly one is required.`);
  }
  if (own(s, 'not') && validate(s.not, v, tick)) fail('not', 'The prohibited subschema validates.');
  if (own(s, 'if')) {
    const branch = validate(s.if, v, tick) ? 'then' : 'else';
    if (own(s, branch)) validate(s[branch], v, tick, at, findings);
  }
  return findings.length === start;
}

function check(schemaRaw, outputRaw) {
  const tick = budget(), schema = parseExact(schemaRaw);
  if (!supported(schema, tick)) return null;
  const data = parseExact(outputRaw), findings = [];
  const valid = validate(schema, data, tick, '', findings);
  return {valid, findings: findings.slice(0, 40), findings_count: findings.length};
}

export {parseExact, supported, validate, check, budget, Decimal, compare, multiple};
