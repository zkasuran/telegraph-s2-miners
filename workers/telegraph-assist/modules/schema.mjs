// Downloaded g59 validator, extended with exact decimal numerical assertions.
// Unknown assertions, references and excess work produce no scoped assessment.
const TYPES = new Set(['null', 'boolean', 'object', 'array', 'number', 'string', 'integer']);
const KEYWORDS = new Set(['$schema', 'type', 'enum', 'const', 'properties', 'required',
  'additionalProperties', 'dependentRequired', 'propertyNames', 'minProperties', 'maxProperties',
  'items', 'prefixItems', 'contains', 'minContains', 'maxContains', 'minItems', 'maxItems',
  'uniqueItems', 'minLength', 'maxLength', 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf']);
const NUMERIC = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'];
const COUNTS = ['minProperties', 'maxProperties', 'minContains', 'maxContains',
  'minItems', 'maxItems', 'minLength', 'maxLength'];
const SINGLE = ['additionalProperties', 'propertyNames', 'items', 'contains', 'not', 'if', 'then', 'else'];
const MULTI = ['prefixItems', 'allOf', 'anyOf', 'oneOf'];
const own = (obj, key) => Object.hasOwn(obj, key);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Decimal);

class Decimal {
  constructor(raw) {
    const m = /^(-?)(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/.exec(raw);
    if (!m) throw new Error('JSON number syntax');
    const fraction = m[3] || '';
    let digits = (m[2] + fraction).replace(/^0+/, '');
    let exponent = BigInt(m[4] || '0') - BigInt(fraction.length);
    if (!digits) { this.digits = '0'; this.exponent = 0n; this.negative = false; }
    else {
      const zeros = (digits.match(/0*$/) || [''])[0].length;
      if (zeros) digits = digits.slice(0, -zeros);
      this.digits = digits; this.exponent = exponent + BigInt(zeros); this.negative = m[1] === '-';
    }
    this.raw = raw;
  }
  integer() { return this.digits === '0' || this.exponent >= 0n; }
  count() {
    if (this.negative || !this.integer() || this.exponent > 6n || this.digits.length > 7) return null;
    const n = Number(this.raw);
    return Number.isSafeInteger(n) && n <= 1000000 ? n : null;
  }
}

// Compare signed normalized decimals without constructing 10^exponent or rounding.
function compare(a, b) {
  const az = a.digits === '0', bz = b.digits === '0';
  if (az && bz) return 0;
  if (az) return b.negative ? 1 : -1;
  if (bz) return a.negative ? -1 : 1;
  if (a.negative !== b.negative) return a.negative ? -1 : 1;
  const ae = a.exponent + BigInt(a.digits.length), be = b.exponent + BigInt(b.digits.length);
  let result;
  if (ae !== be) result = ae < be ? -1 : 1;
  else {
    const length = Math.max(a.digits.length, b.digits.length);
    const ad = a.digits.padEnd(length, '0'), bd = b.digits.padEnd(length, '0');
    result = ad === bd ? 0 : ad < bd ? -1 : 1;
  }
  return a.negative ? -result : result;
}

// a/b = reduced integer ratio * 10^(a.exponent-b.exponent). A positive
// exponent can cancel only denominator factors 2 and 5. No large powers needed.
function multiple(a, b, tick) {
  if (a.digits === '0') return true;
  if (a.digits.length > 4096 || b.digits.length > 4096) throw new Error('Numerical work limit');
  const delta = a.exponent - b.exponent;
  // Both coefficients are normalized with no trailing zero. A negative delta
  // cannot give an integer: dividing the numerator cannot add a trailing zero.
  if (delta < 0n) return false;
  let x = BigInt(a.digits), y = BigInt(b.digits);
  while (y) { tick(); [x, y] = [y, x % y]; }
  let denominator = BigInt(b.digits) / x;
  for (const prime of [2n, 5n]) {
    let count = 0n;
    while (denominator % prime === 0n) { tick(); denominator /= prime; count++; }
    if (count > delta) return false;
  }
  return denominator === 1n;
}

// Bounded JSON decoder preserves numerical identity and scope-specific keys.
function parseExact(raw) {
  let at = 0, nodes = 0;
  const ws = () => { while (/[ \t\r\n]/.test(raw[at] || 'x')) at++; };
  function string() {
    const m = /^"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/.exec(raw.slice(at));
    if (!m) throw new Error('JSON string syntax');
    at += m[0].length; return JSON.parse(m[0]);
  }
  function value(depth) {
    if (depth > 48 || ++nodes > 10000) throw new Error('JSON complexity limit');
    ws(); const ch = raw[at];
    if (ch === '"') return string();
    if (ch === '{') {
      at++; ws(); const obj = Object.create(null);
      if (raw[at] === '}') { at++; return obj; }
      while (true) {
        ws(); const key = string(); ws();
        if (raw[at++] !== ':' || own(obj, key)) throw new Error('Ambiguous object or missing colon');
        obj[key] = value(depth + 1); ws(); const end = raw[at++];
        if (end === '}') return obj;
        if (end !== ',') throw new Error('JSON object syntax');
      }
    }
    if (ch === '[') {
      at++; ws(); const arr = [];
      if (raw[at] === ']') { at++; return arr; }
      while (true) {
        arr.push(value(depth + 1)); ws(); const end = raw[at++];
        if (end === ']') return arr;
        if (end !== ',') throw new Error('JSON array syntax');
      }
    }
    for (const [token, result] of [['true', true], ['false', false], ['null', null]]) {
      if (raw.startsWith(token, at)) { at += token.length; return result; }
    }
    const m = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(raw.slice(at));
    if (!m) throw new Error('JSON value syntax');
    at += m[0].length; return new Decimal(m[0]);
  }
  const result = value(0); ws();
  if (at !== raw.length) throw new Error('Trailing JSON content');
  return result;
}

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
  if (typeof v === 'string') bounds('minLength', 'maxLength', Array.from(v).length);
  if (object(v)) {
    bounds('minProperties', 'maxProperties', Object.keys(v).length);
    for (const key of s.required || []) if (!own(v, key)) fail('required', `Missing property: ${JSON.stringify(key)}.`);
    for (const [key, deps] of Object.entries(s.dependentRequired || {})) if (own(v, key)) {
      for (const dep of deps) if (!own(v, dep)) fail('dependentRequired', `Property ${JSON.stringify(key)} requires ${JSON.stringify(dep)}.`);
    }
    for (const key of Object.keys(v)) {
      tick();
      if (own(s, 'propertyNames')) validate(s.propertyNames, key, tick, path(key), findings);
      if (own(s.properties || {}, key)) validate(s.properties[key], v[key], tick, path(key), findings);
      else if (own(s, 'additionalProperties')) validate(s.additionalProperties, v[key], tick, path(key), findings);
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
