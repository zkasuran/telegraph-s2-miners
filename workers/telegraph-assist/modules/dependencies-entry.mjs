// Same-instance conditional schema dependencies, expressed with existing checks.
// Existing modules, sibling intents, task/result bytes and assertion scope stay intact.
import original from './frame-entry.mjs';
import {taskInput} from './saved-entry.mjs';
import {formalCheck} from './base-entry.mjs';
import {framedInput} from './frame-entry.mjs';
import {parseExact, supported, budget, Decimal} from './schema.mjs';
import {boundedEmit} from './refs-entry.mjs';

const CORE = 'https://json-schema.org/draft/2020-12/json-schema-core';
const FORMAL = 'Return a JSON value that validates against this JSON Schema Draft 2020-12 schema: ';
const PREFIXES = [FORMAL,
  'Produce a JSON value that validates against this JSON Schema Draft 2020-12 schema: ',
  'Judge whether the result validates against this JSON Schema Draft 2020-12 schema: ',
  'Validate the result against this JSON Schema Draft 2020-12 schema: ',
  'Validate this result against JSON Schema Draft 2020-12: '];
const SUFFIXES = ['. State the verdict and cite the supplied value. Do not infer a value that was not supplied.',
  '. State the verdict and cite the supplied value.', '.', ''];
const SINGLE = new Set(['additionalProperties','propertyNames','items','contains','not','if','then','else']);
const MULTI = new Set(['prefixItems','allOf','anyOf','oneOf']);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Decimal);
const escape = k => String(k).replace(/~/g,'~0').replace(/\//g,'~1');
const bytes = v => new TextEncoder().encode(v).length;

function dependencySchema(raw) {
  try {
    if (bytes(raw) > 64000) return null;
    const source = parseExact(raw), tick = budget(), dependencies = [];
    function rewrite(s, at = '', depth = 0) {
      tick(); if (depth > 32) throw new Error('Schema depth limit');
      if (typeof s === 'boolean') return s;
      if (!object(s)) throw new Error('Invalid schema');
      const result = Object.create(null), branches = [];
      for (const [key,value] of Object.entries(s)) {
        tick(); const path = at+'/'+escape(key);
        // Rewriting schema positions could change JSON Pointer targets, resource
        // scope or unevaluated-property annotations. Those keywords are excluded
        // by the existing validator, never stripped to obtain an assessment.
        if (key === 'dependentSchemas') {
          if (!object(value)) throw new Error('Invalid dependentSchemas map');
          for (const [name,sub] of Object.entries(value)) {
            const subpath = path+'/'+escape(name);
            const dependent = rewrite(sub,subpath,depth+1);
            branches.push({if:{type:'object',required:[name]},then:dependent});
            dependencies.push({schema_path:subpath,trigger_property:name,
              applies_to:'the entire original object instance when it owns the trigger property'});
          }
          // Preserve an empty map as a supported, vacuous dependency keyword.
          if (!Object.keys(value).length) dependencies.push({schema_path:path,empty:true});
        } else if (key === 'properties') {
          if (!object(value)) throw new Error('Invalid properties map');
          const map = Object.create(null);
          for (const [name,sub] of Object.entries(value)) map[name] = rewrite(sub,path+'/'+escape(name),depth+1);
          result[key] = map;
        } else if (SINGLE.has(key)) result[key] = rewrite(value,path,depth+1);
        else if (MULTI.has(key)) {
          if (!Array.isArray(value) || !value.length) throw new Error('Invalid schema array');
          result[key] = value.map((sub,n) => rewrite(sub,path+'/'+n,depth+1));
        } else result[key] = value; // Assertion data (const, enum) is never traversed.
      }
      if (branches.length) result.allOf = [...(result.allOf || []),...branches];
      return result;
    }
    const rewritten = rewrite(source);
    if (!dependencies.length || !supported(rewritten,tick)) return null;
    const assertion_schema_json = boundedEmit(rewritten);
    return {schema_json:raw,assertion_schema_json,dependencies};
  } catch { return null; }
}

function dependencyTask(q) {
  const frame = framedInput(q), value = taskInput(q) || frame;
  if (!value || bytes(JSON.stringify(value)) > 64000) return null;
  const task = value.task.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g,'');
  const prefix = PREFIXES.find(p => task.startsWith(p));
  if (!prefix) return null;
  const rest = task.slice(prefix.length);
  // Match the already-deployed documentedTask/referenceTask instruction grammar.
  // Dispatch text alone changes; schema assertions and result bytes never do.
  for (const suffix of PREFIXES.indexOf(prefix) < 2 ? [''] : SUFFIXES) {
    if (suffix && !rest.endsWith(suffix)) continue;
    const schema = dependencySchema(suffix ? rest.slice(0,-suffix.length) : rest);
    if (!schema) continue;
    const normalized = {task:FORMAL+schema.assertion_schema_json,result:value.result};
    const checked = formalCheck(normalized);
    if (checked && typeof checked.valid === 'boolean')
      return {value,schema,normalized,valid:checked.valid,frame};
  }
  return null;
}

export default {
  async fetch(request,env,ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.pathname.replace(/\/+$/,'') !== '/task-quality')
      return original.fetch(request,env,ctx);
    const checked = dependencyTask(url.searchParams);
    if (!checked) return original.fetch(request,env,ctx);
    url.search = new URLSearchParams(checked.normalized).toString();
    const response = await original.fetch(new Request(url,request),env,ctx);
    const answer = await response.json();
    if (response.status !== 200 || answer.intent !== 'TASK_EXECUTION_QUALITY_GENERAL' ||
        !answer.model?.startsWith('none; deterministic ') || answer.evidence?.valid !== checked.valid ||
        answer.evidence?.result !== checked.value.result || answer.evidence?.task !== checked.normalized.task ||
        answer.verdict !== (checked.valid ? 'satisfies' : 'fails') || answer.score !== 10*Number(checked.valid))
      throw new Error('Established task assessment did not match schema dependency proof');
    const summary = parseExact(answer.summary);
    answer.evidence = {...answer.evidence,task:checked.value.task,schema_json:checked.schema.schema_json,
      assertion_schema_json:checked.schema.assertion_schema_json,dependencies:checked.schema.dependencies};
    answer.summary = boundedEmit({...summary,task:checked.value.task,schema_json:checked.schema.schema_json,
      result:checked.value.result},256000);
    answer.dependency_handling = {
      scope:'Draft 2020-12 dependentSchemas applies each dependent schema independently to the entire object instance, only when its trigger property is present. Existing if/then/allOf assertions compute exactly that validity condition.',
      dependencies:checked.schema.dependencies,instance_modified:false,remote_fetches:0,
      findings_scope:'Instance paths are original; assertion findings describe the disclosed rewritten schema. Unknown assertions, references and excess work retain the established fallback.'};
    answer.sources = [...new Set([...answer.sources,CORE+'#section-10.2.2.4',CORE+'#section-10.2.2.1',CORE+'#section-10.2.1.1'])];
    answer.assessment_scope = 'Sole stated JSON text/schema compliance requirement, including same-instance conditional dependentSchemas assertions. This is not general factual, tone, safety or task-quality certification.';
    if (checked.frame) answer.transport_handling = {
      kind:'explicit_newline_task_result',input_key:checked.frame.key,original_query:checked.frame.frame,
      separator:checked.frame.separator,task_unchanged:true,result_unchanged:true,
      scope:'Established single Task line and one explicit Result/Output line boundary; no prose punctuation or extra rubric is inferred.'};
    return new Response(JSON.stringify(answer),{status:response.status,headers:response.headers});
  }
};
export {dependencySchema,dependencyTask};
