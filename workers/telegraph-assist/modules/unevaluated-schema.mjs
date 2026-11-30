// Resolve bounded acyclic same-document JSON Pointers in schema positions only.
// Instance bytes, assertion values and all sibling assertions are preserved.
import {parseExact, supported, budget, Decimal} from './unevaluated-validator.mjs';
import {annotationSchema} from './unevaluated-annotations.mjs';

const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const POINTER = 'https://www.rfc-editor.org/rfc/rfc6901#section-6';
const FORMAL = 'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ';
const PREFIXES = [FORMAL,
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES = ['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.', '.', ''];
const SINGLE = new Set(['unevaluatedProperties', 'unevaluatedItems', 'additionalProperties', 'propertyNames', 'items', 'contains', 'not', 'if', 'then', 'else']);
const MULTI = new Set(['prefixItems', 'allOf', 'anyOf', 'oneOf']);
const ANNOTATIONS = new Set(['$comment','title','description','default','examples','deprecated','readOnly','writeOnly','contentEncoding','contentMediaType','contentSchema']);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Decimal);
const escape = k => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
const own = (o,k) => Object.hasOwn(o,k);
const bytes = v => new TextEncoder().encode(v).length;

// Check output size during serialization, including repeated referenced subtrees.
function boundedEmit(value, limit = 64000) {
  const chunks = []; let size = 0, nodes = 0;
  function append(s) { if ((size += bytes(s)) > limit) throw new Error('Expanded schema size limit'); chunks.push(s); }
  function emit(v, depth = 0) {
    if (++nodes > 10000 || depth > 48) throw new Error('Expanded schema complexity limit');
    if (v instanceof Decimal) append(v.raw);
    else if (Array.isArray(v)) {
      append('['); v.forEach((x,i) => { if (i) append(','); emit(x,depth+1); }); append(']');
    } else if (object(v)) {
      append('{'); Object.entries(v).forEach(([k,x],i) => { if (i) append(','); append(JSON.stringify(k)); append(':'); emit(x,depth+1); }); append('}');
    } else append(JSON.stringify(v));
  }
  emit(value); return chunks.join('');
}

// Only an absolute fragment-free root resource identifier is admitted. There are
// no nested resource boundaries and every reference still starts with '#'. The
// root URI names the document; it is not fetched or used to resolve remote URIs.
function rootIdentifier(value) {
  if (typeof value !== 'string' || /[^\x21-\x7E]|[\\#<>"{}|^`]/.test(value) ||
      /%(?![0-9A-Fa-f]{2})/.test(value)) return false;
  try {
    const uri = new URL(value);
    if (uri.protocol === 'urn:') return /^urn:[A-Za-z0-9][A-Za-z0-9-]{0,31}:.+$/i.test(value);
    return /^(?:https?):\/\//i.test(value) && !!uri.hostname && !uri.username && !uri.password;
  } catch { return false; }
}

function referenceSchema(raw) {
  try {
    if (bytes(raw) > 64000) return null;
    const root = parseExact(raw), tick = budget(), index = new Map(), references = [], definitions = [], annotations = [];
    let root_id;
    function register(s, at = '', depth = 0) {
      tick(); if (depth > 32) throw new Error('Schema depth limit');
      if (typeof s !== 'boolean' && !object(s)) throw new Error('Invalid schema');
      index.set(at,s);
      if (typeof s === 'boolean') return;
      if (['$anchor','$dynamicAnchor','$dynamicRef','$vocabulary'].some(k => own(s,k)))
        throw new Error('Unsupported resource scope');
      if (own(s,'$id')) {
        if (at !== '' || !rootIdentifier(s.$id)) throw new Error('Unsupported resource identifier');
        root_id = s.$id;
      }
      for (const [key,v] of Object.entries(s)) {
        tick(); const path = at+'/'+escape(key);
        if (ANNOTATIONS.has(key)) {
          // Reuse deployed annotation type/content-schema validation, without
          // applying annotations to instances or traversing annotation data.
          const checked = annotationSchema(boundedEmit({[key]:v}));
          if (!checked) throw new Error('Unsupported annotation');
          annotations.push(...checked.annotations.map(a => ({...a,schema_path:at+a.schema_path})));
        } else if (['$defs','properties','patternProperties','dependentSchemas'].includes(key)) {
          if (!object(v)) throw new Error('Invalid schema map');
          if (key === '$defs') definitions.push(path);
          for (const [name,sub] of Object.entries(v)) register(sub,path+'/'+escape(name),depth+1);
        } else if (SINGLE.has(key)) register(v,path,depth+1);
        else if (MULTI.has(key)) {
          if (!Array.isArray(v)) throw new Error('Invalid schema array');
          v.forEach((sub,n) => register(sub,path+'/'+n,depth+1));
        }
        // const/enum and other data positions are never traversed as schemas.
      }
    }
    register(root);
    function destination(ref) {
      if (typeof ref !== 'string' || !/^#[A-Za-z0-9\-._~!$&'()*+,;=:@/?%]*$/.test(ref))
        throw new Error('Unsupported reference URI');
      const pointer = decodeURIComponent(ref.slice(1));
      if (pointer !== '' && !pointer.startsWith('/')) throw new Error('Not a JSON Pointer');
      const tokens = pointer === '' ? [] : pointer.slice(1).split('/').map(t => {
        if (/~(?![01])/.test(t)) throw new Error('Invalid JSON Pointer escape');
        return t.replace(/~1/g,'/').replace(/~0/g,'~');
      });
      const path = tokens.map(t => '/'+escape(t)).join('');
      if (!index.has(path)) throw new Error('Reference does not identify a supported schema position');
      return path;
    }
    function expand(at, active = new Set(), depth = 0) {
      tick(); if (depth > 32 || active.has(at)) throw new Error('Recursive or deep schema reference');
      const s = index.get(at);
      if (typeof s === 'boolean') return s;
      const stack = new Set(active); stack.add(at);
      const result = Object.create(null);
      for (const [key,v] of Object.entries(s)) {
        tick(); const path = at+'/'+escape(key);
        if (key === '$ref' || key === '$defs' || key === '$id' || ANNOTATIONS.has(key)) continue;
        if (['properties','patternProperties','dependentSchemas'].includes(key)) {
          const map = Object.create(null);
          for (const name of Object.keys(v)) map[name] = expand(path+'/'+escape(name),stack,depth+1);
          result[key] = map;
        } else if (SINGLE.has(key)) result[key] = expand(path,stack,depth+1);
        else if (MULTI.has(key)) result[key] = v.map((_,n) => expand(path+'/'+n,stack,depth+1));
        else result[key] = v;
      }
      if (own(s,'$ref')) {
        const target = destination(s.$ref);
        references.push({schema_path:at+'/$ref',reference:s.$ref,target_schema_path:target});
        // Independent allOf branch preserves reference scope and every sibling keyword.
        // In particular, additionalProperties never inherits the target's properties.
        const branch = expand(target,stack,depth+1);
        if (own(result,'allOf') && (!Array.isArray(result.allOf) || !result.allOf.length))
          throw new Error('Invalid allOf');
        result.allOf = [...(result.allOf || []),branch];
      }
      return result;
    }
    // Even unused definitions must be supported. Never discard unknown assertions
    // or a scope-changing nested resource to enter this route.
    for (const at of index.keys()) if (!supported(expand(at),tick)) return null;
    const resolved_schema_json = boundedEmit(expand(''));
    if (!supported(parseExact(resolved_schema_json),tick)) return null;
    const unique = [...new Map(references.map(r => [JSON.stringify(r),r])).values()];
    return {schema_json:raw,resolved_schema_json,references:unique,definitions,
      ...(root_id !== undefined ? {root_id} : {}), ...(annotations.length ? {annotations} : {})};
  } catch { return null; }
}

export {referenceSchema, boundedEmit, rootIdentifier};
