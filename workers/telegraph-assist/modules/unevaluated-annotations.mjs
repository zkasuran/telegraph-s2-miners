// Draft 2020-12 metadata/content annotations do not assert instance validity.
// Normalize schema positions only. The instance and annotation payloads are
// never repaired, filled from defaults, decoded, or executed.
import {parseExact, supported, budget, Decimal} from './unevaluated-validator.mjs';

const TEXT = new Set(['$comment', 'title', 'description', 'contentEncoding', 'contentMediaType']);
const FLAGS = new Set(['deprecated', 'readOnly', 'writeOnly']);
const SINGLE = new Set(['unevaluatedProperties', 'unevaluatedItems', 'additionalProperties', 'propertyNames', 'items', 'contains', 'not', 'if', 'then', 'else']);
const MULTI = new Set(['prefixItems', 'allOf', 'anyOf', 'oneOf']);
const VALIDATION = 'https://json-schema.org/draft/2020-12/json-schema-validation';
const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Decimal);

function emit(value) {
  if (value instanceof Decimal) return value.raw;
  if (Array.isArray(value)) return '[' + value.map(emit).join(',') + ']';
  if (object(value)) return '{' + Object.entries(value).map(([k,v]) => JSON.stringify(k) + ':' + emit(v)).join(',') + '}';
  return JSON.stringify(value);
}

function annotationSchema(raw) {
  try {
    if (new TextEncoder().encode(raw).length > 64000) return null;
    const original = parseExact(raw), tick = budget(), annotations = [];
    // Already-supported schemas must keep their original response.
    if (supported(original, tick)) return null;
    function strip(schema, at = '', depth = 0) {
      tick();
      if (depth > 48) throw new Error('Schema complexity limit');
      if (typeof schema === 'boolean') return schema;
      if (!object(schema)) throw new Error('Invalid schema');
      const result = Object.create(null);
      const path = key => at + '/' + String(key).replace(/~/g,'~0').replace(/\//g,'~1');
      for (const [key,value] of Object.entries(schema)) {
        tick();
        const annotation = TEXT.has(key) || FLAGS.has(key) || ['default','examples','contentSchema'].includes(key);
        if (annotation) {
          if (TEXT.has(key) && typeof value !== 'string') throw new Error('Invalid text annotation');
          if (FLAGS.has(key) && typeof value !== 'boolean') throw new Error('Invalid flag annotation');
          if (key === 'examples' && !Array.isArray(value)) throw new Error('Invalid examples annotation');
          if (key === 'contentMediaType' && !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+\/[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(value))
            throw new Error('Unsupported media type annotation');
          // Be conservative about contentSchema: only an otherwise supported
          // valid schema is accepted. Its assertions are NOT applied to content.
          if (key === 'contentSchema') {
            const content = strip(value, path(key), depth + 1);
            if (!supported(content,tick)) throw new Error('Unsupported content schema');
          }
          annotations.push({schema_path: path(key), keyword: key});
        } else if (['properties','patternProperties','dependentSchemas'].includes(key)) {
          if (!object(value)) throw new Error('Invalid properties');
          const properties = Object.create(null);
          for (const [name,sub] of Object.entries(value)) properties[name] = strip(sub, path(key) + '/' + name.replace(/~/g,'~0').replace(/\//g,'~1'),depth+1);
          result[key] = properties;
        } else if (SINGLE.has(key)) result[key] = strip(value,path(key),depth+1);
        else if (MULTI.has(key)) {
          if (!Array.isArray(value)) throw new Error('Invalid schema array');
          result[key] = value.map((sub,n) => strip(sub,path(key)+'/'+n,depth+1));
        } else result[key] = value; // const/enum/dependentRequired are data, not schemas.
      }
      return result;
    }
    const stripped = strip(original);
    if (!annotations.length || !supported(stripped,tick)) return null;
    return {schema_json: raw, assertion_schema_json: emit(stripped), annotations,
      sources: [VALIDATION + '#section-9', VALIDATION + '#section-8.1', VALIDATION + '#section-8.2', CORE + '#section-8.3']};
  } catch { return null; }
}

export {annotationSchema, emit};
