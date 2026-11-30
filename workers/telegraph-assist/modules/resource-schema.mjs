// Bounded acyclic references to resources and anchors present in caller bytes.
// No retrieval URI is invented, no remote schema is fetched, no data is rewritten.
import {parseExact,supported,budget,Decimal} from './unevaluated-validator.mjs';
import {annotationSchema} from './unevaluated-annotations.mjs';
import {boundedEmit,rootIdentifier} from './unevaluated-schema.mjs';

const SINGLE=new Set(['unevaluatedProperties','unevaluatedItems','additionalProperties','propertyNames','items','contains','not','if','then','else']);
const MULTI=new Set(['prefixItems','allOf','anyOf','oneOf']);
const MAPS=new Set(['$defs','properties','patternProperties','dependentSchemas']);
const ANNOTATIONS=new Set(['$comment','title','description','default','examples','deprecated','readOnly','writeOnly','contentEncoding','contentMediaType','contentSchema','format']);
const object=v=>v!==null && typeof v==='object' && !Array.isArray(v) && !(v instanceof Decimal);
const own=(o,k)=>Object.hasOwn(o,k);
const escape=k=>String(k).replace(/~/g,'~0').replace(/\//g,'~1');
const anchorName=v=>typeof v==='string' && /^[A-Za-z_][-A-Za-z0-9._]*$/.test(v);

// Conservative RFC 3986 subset implemented by the platform's URL resolver.
// Relative resource IDs require an explicitly supplied absolute parent ID.
function uriReference(value,base){
  if(typeof value!=='string' || /[^\x21-\x7E]|[\\<>"{}|^`]/.test(value) || /%(?![0-9A-Fa-f]{2})/.test(value))
    throw new Error('Unsupported URI reference');
  if(value==='' || value.startsWith('#')) return {uri:base,fragment:value.slice(1)};
  // WHATWG special-scheme parsing must not reinterpret an RFC 3986 URI.
  // Reject encoded dot segments and non-authority HTTP forms before resolution.
  if((/^https?:/i.test(value) && !/^https?:\/\/[^/]/i.test(value)) || value.startsWith('///') ||
      value.split(/[?#]/,1)[0].split('/').some(s=>s.includes('%') && /^(?:\.|%2e){1,2}$/i.test(s)))
    throw new Error('URI spelling is outside the conservative RFC 3986 subset');
  let resolved;
  try {resolved=base ? new URL(value,base) : new URL(value);} catch {throw new Error('No supplied base URI');}
  const fragment=resolved.hash.slice(1);resolved.hash='';
  const uri=resolved.href;
  if(!rootIdentifier(uri)) throw new Error('Unsupported resource URI');
  return {uri,fragment};
}

function resourceSchema(raw){
  try {
    if(new TextEncoder().encode(raw).length>64000) return null;
    const root=parseExact(raw),tick=budget(),index=new Map(),bases=new Map(),resources=new Map([['','']]),anchors=new Map();
    const references=[],definitions=[],annotations=[],resource_ids=[];
    function register(s,at='',base='',depth=0){
      tick();if(depth>32) throw new Error('Schema depth limit');
      if(typeof s!=='boolean' && !object(s)) throw new Error('Invalid schema');
      index.set(at,s);
      if(object(s)){
        if(['$dynamicAnchor','$dynamicRef','$vocabulary'].some(k=>own(s,k))) throw new Error('Unsupported dynamic resource scope');
        if(own(s,'$id')){
          const id=uriReference(s.$id,base);
          // Empty fragments are harmless; a nonempty fragment cannot name a resource.
          if(id.fragment) throw new Error('Resource ID contains a fragment');
          base=id.uri;
          if(resources.has(base) && resources.get(base)!==at) throw new Error('Duplicate resource ID');
          resources.set(base,at);resource_ids.push({schema_path:at+'/$id',identifier:s.$id,resolved_uri:base});
        }
        if(own(s,'$anchor')){
          if(!anchorName(s.$anchor)) throw new Error('Invalid anchor');
          const name=base+'#'+s.$anchor;
          if(anchors.has(name)) throw new Error('Duplicate resource anchor');
          anchors.set(name,at);
        }
      }
      bases.set(at,base);
      if(typeof s==='boolean') return;
      for(const [key,v] of Object.entries(s)){
        tick();const path=at+'/'+escape(key);
        if(ANNOTATIONS.has(key)){
          if(key==='format'){
            // The standard dialect uses Format-Annotation; assertion is disabled
            // by default (validation 7.2.1). Custom vocabularies are refused above.
            if(typeof v!=='string') throw new Error('Invalid format annotation');
            annotations.push({schema_path:path,keyword:key,value:v});
          }else{
            const checked=annotationSchema(boundedEmit({[key]:v}));
            if(!checked) throw new Error('Unsupported annotation');
            annotations.push(...checked.annotations.map(a=>({...a,schema_path:at+a.schema_path})));
          }
        }else if(MAPS.has(key)){
          if(!object(v)) throw new Error('Invalid schema map');
          if(key==='$defs') definitions.push(path);
          for(const [name,sub] of Object.entries(v)) register(sub,path+'/'+escape(name),base,depth+1);
        }else if(SINGLE.has(key)) register(v,path,base,depth+1);
        else if(MULTI.has(key)){
          if(!Array.isArray(v)) throw new Error('Invalid schema array');
          v.forEach((sub,n)=>register(sub,path+'/'+n,base,depth+1));
        }
      }
    }
    register(root);
    function destination(ref,at){
      const resolved=uriReference(ref,bases.get(at));
      if(!resources.has(resolved.uri)) throw new Error('Resource is absent from supplied document');
      const fragment=decodeURIComponent(resolved.fragment);
      if(fragment!=='' && !fragment.startsWith('/')){
        if(fragment!==resolved.fragment) throw new Error('Encoded named anchor is outside the supported subset');
        if(!anchorName(fragment) || !anchors.has(resolved.uri+'#'+fragment)) throw new Error('Unknown anchor');
        return {path:anchors.get(resolved.uri+'#'+fragment),...resolved};
      }
      const tokens=fragment==='' ? [] : fragment.slice(1).split('/').map(t=>{
        if(/~(?![01])/.test(t)) throw new Error('Invalid pointer escape');
        return t.replace(/~1/g,'/').replace(/~0/g,'~');
      });
      const path=resources.get(resolved.uri)+tokens.map(t=>'/'+escape(t)).join('');
      if(!index.has(path)) throw new Error('Reference does not identify a schema position');
      return {path,...resolved};
    }
    function expand(at,active=new Set(),depth=0){
      tick();if(depth>32 || active.has(at)) throw new Error('Recursive or deep reference');
      const s=index.get(at);if(typeof s==='boolean') return s;
      const stack=new Set(active);stack.add(at);
      const result=Object.create(null);
      for(const [key,v] of Object.entries(s)){
        tick();const path=at+'/'+escape(key);
        if(['$ref','$defs','$id','$anchor'].includes(key) || ANNOTATIONS.has(key)) continue;
        if(MAPS.has(key)){
          const map=Object.create(null);
          for(const name of Object.keys(v)) map[name]=expand(path+'/'+escape(name),stack,depth+1);
          result[key]=map;
        }else if(SINGLE.has(key)) result[key]=expand(path,stack,depth+1);
        else if(MULTI.has(key)) result[key]=v.map((_,n)=>expand(path+'/'+n,stack,depth+1));
        else result[key]=v;
      }
      if(own(s,'$ref')){
        const target=destination(s.$ref,at);
        references.push({schema_path:at+'/$ref',reference:s.$ref,target_schema_path:target.path,resource_uri:target.uri});
        const branch=expand(target.path,stack,depth+1);
        if(own(result,'allOf') && (!Array.isArray(result.allOf) || !result.allOf.length)) throw new Error('Invalid allOf');
        result.allOf=[...(result.allOf || []),branch];
      }
      return result;
    }
    // Unknown assertions in unused definitions must still abstain.
    for(const at of index.keys()) if(!supported(expand(at),tick)) return null;
    const resolved_schema_json=boundedEmit(expand(''));
    if(!supported(parseExact(resolved_schema_json),tick)) return null;
    return {schema_json:raw,resolved_schema_json,references:[...new Map(references.map(r=>[JSON.stringify(r),r])).values()],definitions,
      resource_ids,anchors:[...anchors].map(([uri,schema_path])=>({uri,schema_path})),
      ...(object(root) && own(root,'$id') ? {root_id:root.$id} : {}),...(annotations.length ? {annotations} : {})};
  }catch{return null;}
}

export {resourceSchema,uriReference};
