import {Decimal, parseExact, compare, multiple} from './schema.mjs';
// Downloaded g59 validator, extended with exact decimal numerical assertions.
// Unknown assertions, references and excess work produce no scoped assessment.
import {compilePattern, matchPattern} from './regex.mjs';
const TYPES = new Set(['null', 'boolean', 'object', 'array', 'number', 'string', 'integer']);
const KEYWORDS = new Set(['$schema', 'type', 'enum', 'const', 'properties', 'required',
  'additionalProperties', 'dependentRequired', 'propertyNames', 'minProperties', 'maxProperties',
  'items', 'prefixItems', 'contains', 'minContains', 'maxContains', 'minItems', 'maxItems',
  'uniqueItems', 'minLength', 'maxLength', 'allOf', 'anyOf', 'oneOf', 'not', 'if', 'then', 'else',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'pattern', 'patternProperties', 'dependentSchemas', 'unevaluatedProperties', 'unevaluatedItems']);
const NUMERIC = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'];
const COUNTS = ['minProperties', 'maxProperties', 'minContains', 'maxContains',
  'minItems', 'maxItems', 'minLength', 'maxLength'];
const SINGLE = ['unevaluatedProperties', 'unevaluatedItems', 'additionalProperties', 'propertyNames', 'items', 'contains', 'not', 'if', 'then', 'else'];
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

// Annotation results remain at the current instance location. A child property's
// own evaluated names never cover its parent; failed branches export no coverage.
function validate(s, v, tick, at = '', findings = [], evaluated = {properties:new Set(),items:new Set()}) {
  tick(); const start = findings.length;
  const fail = (keyword, detail) => findings.push({instance_path:at,keyword,detail});
  if (s === true) return true;
  if (s === false) { fail('false','The boolean schema rejects every instance.'); return false; }
  const coverage = {properties:new Set(),items:new Set()};
  const merge = from => {
    for (const key of from.properties) { tick(); coverage.properties.add(key); }
    for (const index of from.items) { tick(); coverage.items.add(index); }
  };
  const inPlace = (sub, report = true) => {
    const result = {properties:new Set(),items:new Set()};
    const ok = validate(sub,v,tick,at,report ? findings : [],result);
    if (ok) merge(result);
    return ok;
  };
  const type = v === null ? 'null' : v instanceof Decimal ? 'number' : Array.isArray(v) ? 'array' : typeof v;
  if (own(s,'type')) {
    const ts = Array.isArray(s.type) ? s.type : [s.type];
    if (!ts.some(t => t === type || (t === 'integer' && v instanceof Decimal && v.integer())))
      fail('type',`Actual JSON type: ${type}; integer: ${v instanceof Decimal && v.integer()}.`);
  }
  if (own(s,'const') && !equal(s.const,v,tick)) fail('const','Instance differs from the supplied constant.');
  if (own(s,'enum') && !s.enum.some(x => equal(x,v,tick))) fail('enum','Instance equals none of the supplied allowed values.');
  if (v instanceof Decimal) {
    for (const [k,rejected] of [['minimum',c=>c<0],['maximum',c=>c>0],['exclusiveMinimum',c=>c<=0],['exclusiveMaximum',c=>c>=0]])
      if (own(s,k) && rejected(compare(v,s[k]))) fail(k,`Actual number: ${v.raw}; supplied ${k}: ${s[k].raw}.`);
    if (own(s,'multipleOf') && !multiple(v,s.multipleOf,tick)) fail('multipleOf',`Actual number: ${v.raw}; divisor: ${s.multipleOf.raw}; quotient is not an integer.`);
  }
  const bounds = (min,max,n) => {
    if (own(s,min) && n < s[min].count()) fail(min,`Actual count: ${n}; minimum: ${s[min].count()}.`);
    if (own(s,max) && n > s[max].count()) fail(max,`Actual count: ${n}; maximum: ${s[max].count()}.`);
  };
  const path = key => at+'/'+String(key).replace(/~/g,'~0').replace(/\//g,'~1');
  if (typeof v === 'string') {
    bounds('minLength','maxLength',Array.from(v).length);
    if (own(s,'pattern') && !matchPattern(compilePattern(s.pattern),v,tick))
      fail('pattern',`The supplied string does not match the supplied ECMAScript pattern ${JSON.stringify(s.pattern)}.`);
  }
  if (object(v)) {
    bounds('minProperties','maxProperties',Object.keys(v).length);
    for (const key of s.required || []) if (!own(v,key)) fail('required',`Missing property: ${JSON.stringify(key)}.`);
    for (const [key,deps] of Object.entries(s.dependentRequired || {})) if (own(v,key))
      for (const dep of deps) if (!own(v,dep)) fail('dependentRequired',`Property ${JSON.stringify(key)} requires ${JSON.stringify(dep)}.`);
    for (const [key,sub] of Object.entries(s.dependentSchemas || {})) { tick(); if (own(v,key)) inPlace(sub); }
    const named=[], patterned=[], additional=[];
    let namesOk=true, patternsOk=true, additionalOk=true;
    for (const key of Object.keys(v)) {
      tick();
      if (own(s,'propertyNames')) validate(s.propertyNames,key,tick,path(key),findings);
      let matched=own(s.properties || {},key);
      if (matched) { named.push(key); if (!validate(s.properties[key],v[key],tick,path(key),findings)) namesOk=false; }
      for (const [pattern,sub] of Object.entries(s.patternProperties || {})) {
        tick();
        if (matchPattern(compilePattern(pattern),key,tick)) {
          matched=true;patterned.push(key);
          if (!validate(sub,v[key],tick,path(key),findings)) patternsOk=false;
        }
      }
      if (!matched && own(s,'additionalProperties')) {
        additional.push(key);
        if (!validate(s.additionalProperties,v[key],tick,path(key),findings)) additionalOk=false;
      }
    }
    if (namesOk) for (const key of named) { tick(); coverage.properties.add(key); }
    if (patternsOk) for (const key of patterned) { tick(); coverage.properties.add(key); }
    if (additionalOk) for (const key of additional) { tick(); coverage.properties.add(key); }
  }
  if (Array.isArray(v)) {
    bounds('minItems','maxItems',v.length);
    const prefix=s.prefixItems || [], prefixed=[], remaining=[];
    let prefixOk=true, itemsOk=true;
    for (let i=0;i<v.length;i++) {
      tick();
      if (i<prefix.length) { prefixed.push(i);if (!validate(prefix[i],v[i],tick,path(i),findings)) prefixOk=false; }
      else if (own(s,'items')) { remaining.push(i);if (!validate(s.items,v[i],tick,path(i),findings)) itemsOk=false; }
    }
    if (prefixOk) for (const i of prefixed) { tick();coverage.items.add(i); }
    if (itemsOk) for (const i of remaining) { tick();coverage.items.add(i); }
    if (s.uniqueItems) {
      let duplicate=false;
      for (let i=0;i<v.length && !duplicate;i++) for (let j=0;j<i && !duplicate;j++)
        if (equal(v[i],v[j],tick)) { fail('uniqueItems',`Equal instances at indices ${j} and ${i}.`);duplicate=true; }
    }
    if (own(s,'contains')) {
      const matched=[];
      for (let i=0;i<v.length;i++) { tick();if (validate(s.contains,v[i],tick)) matched.push(i); }
      const min=own(s,'minContains') ? s.minContains.count() : 1;
      const max=own(s,'maxContains') ? s.maxContains.count() : Infinity;
      if (matched.length<min || matched.length>max)
        fail('contains',`Matching items: ${matched.length}; minimum: ${min}; maximum: ${max===Infinity?'unbounded':max}.`);
      else for (const i of matched) { tick();coverage.items.add(i); }
    }
  }
  for (const sub of s.allOf || []) inPlace(sub);
  if (own(s,'anyOf')) {
    // Every successful branch contributes annotations. Short-circuiting here
    // would incorrectly reject properties/items covered by later valid branches.
    let matches=0;
    for (const sub of s.anyOf) { tick();if (inPlace(sub,false)) matches++; }
    if (!matches) fail('anyOf','No supplied branch validates.');
  }
  if (own(s,'oneOf')) {
    const matching=[];
    for (const sub of s.oneOf) {
      tick();const result={properties:new Set(),items:new Set()};
      if (validate(sub,v,tick,at,[],result)) matching.push(result);
    }
    if (matching.length!==1) fail('oneOf',`Validating branches: ${matching.length}; exactly one is required.`);
    else merge(matching[0]);
  }
  if (own(s,'not') && validate(s.not,v,tick)) fail('not','The prohibited subschema validates.');
  if (own(s,'if')) {
    // A successful if exports annotations; a failed if and the inactive branch do not.
    const branch=inPlace(s.if,false) ? 'then' : 'else';
    if (own(s,branch)) inPlace(s[branch]);
  }
  if (object(v) && own(s,'unevaluatedProperties')) {
    const pending=Object.keys(v).filter(key=>!coverage.properties.has(key));
    let ok=true;
    for (const key of pending) {
      tick();
      if (!validate(s.unevaluatedProperties,v[key],tick,path(key),findings)) {
        fail('unevaluatedProperties',`Previously unevaluated property ${JSON.stringify(key)} does not satisfy the supplied unevaluatedProperties schema.`);ok=false;
      }
    }
    if (ok) for (const key of pending) { tick();coverage.properties.add(key); }
  }
  if (Array.isArray(v) && own(s,'unevaluatedItems')) {
    const pending=[];for (let i=0;i<v.length;i++) { tick();if (!coverage.items.has(i)) pending.push(i); }
    let ok=true;
    for (const i of pending) if (!validate(s.unevaluatedItems,v[i],tick,path(i),findings)) {
      fail('unevaluatedItems',`Previously unevaluated array index ${i} does not satisfy the supplied unevaluatedItems schema.`);ok=false;
    }
    if (ok) for (const i of pending) { tick();coverage.items.add(i); }
  }
  const valid=findings.length===start;
  if (valid) {
    for (const key of coverage.properties) { tick();evaluated.properties.add(key); }
    for (const i of coverage.items) { tick();evaluated.items.add(i); }
  }
  return valid;
}

function check(schemaRaw, outputRaw) {
  const tick = budget(), schema = parseExact(schemaRaw);
  if (!supported(schema, tick)) return null;
  const data = parseExact(outputRaw), findings = [], evaluated = {properties:new Set(),items:new Set()};
  const valid = validate(schema, data, tick, '', findings, evaluated);
  return {valid, findings: findings.slice(0, 40), findings_count: findings.length,
    evaluated_properties:[...evaluated.properties], evaluated_items:[...evaluated.items]};
}

export {parseExact, supported, validate, check, budget, Decimal, compare, multiple};
