// Caller-supplied Draft 2020-12 resources only. References are evaluated at
// original instance locations; no textual expansion, remote retrieval or labels.
import {parseExact,supported,budget,Decimal} from './unevaluated-validator.mjs';
import {annotationSchema} from './unevaluated-annotations.mjs';
import {boundedEmit} from './unevaluated-schema.mjs';
import {uriReference} from './resource-schema.mjs';
import {validateRaw} from './reference-validator.mjs';
import {standards,manifest} from './standard-resources.mjs';

const SINGLE=new Set(['unevaluatedProperties','unevaluatedItems','additionalProperties','propertyNames','items','contains','not','if','then','else']);
const MULTI=new Set(['prefixItems','allOf','anyOf','oneOf']);
const MAPS=new Set(['$defs','properties','patternProperties','dependentSchemas']);
const ANNOTATIONS=new Set(['$comment','title','description','default','examples','deprecated','readOnly','writeOnly','contentEncoding','contentMediaType','contentSchema','format']);
const own=(s,k)=>Object.hasOwn(s,k);
const object=v=>v!==null && typeof v==='object' && !Array.isArray(v) && !(v instanceof Decimal);
const escape=k=>String(k).replace(/~/g,'~0').replace(/\//g,'~1');
const anchorName=v=>typeof v==='string' && /^[A-Za-z_][-A-Za-z0-9._]*$/.test(v);
const coverage=()=>({properties:new Set(),items:new Set()});

function checkWithStandards(schemaRaw,outputRaw){
  try {
    if(new TextEncoder().encode(schemaRaw).length>64000 || new TextEncoder().encode(outputRaw).length>64000) return null;
    const tick=budget(),root=parseExact(schemaRaw),data=parseExact(outputRaw);
    const index=new Map(),info=new Map(),resources=new Map([['','']]),anchors=new Map(),dynamic=new Map();
    const annotations=[],resource_ids=[],references=[];
    function register(s,at='',base='',depth=0,trusted=false){
      tick();if(depth>32) throw new Error('Schema depth limit');
      if(typeof s==='boolean'){index.set(at,s);return s;}
      if(!object(s) || (own(s,'$vocabulary') && !trusted)) throw new Error('Invalid or custom dialect');
      if(own(s,'$id')){
        const id=uriReference(s.$id,base);if(id.fragment) throw new Error('Nonempty resource fragment');
        base=id.uri;if(resources.has(base) && resources.get(base)!==at) throw new Error('Duplicate resource ID');
        resources.set(base,at);resource_ids.push({schema_path:at+'/$id',identifier:s.$id,resolved_uri:base});
      }
      const clean=Object.create(null);index.set(at,clean);info.set(clean,{at,base,original:s});
      for(const name of ['$anchor','$dynamicAnchor'])if(own(s,name)){
        if(!anchorName(s[name])) throw new Error('Invalid anchor');
        const key=base+'#'+s[name];if(anchors.has(key) && anchors.get(key)!==at) throw new Error('Duplicate anchor');
        anchors.set(key,at);if(name==='$dynamicAnchor')dynamic.set(key,at);
      }
      for(const [key,v] of Object.entries(s)){
        tick();const p=at+'/'+escape(key);
        if(['$id','$anchor','$dynamicAnchor','$ref','$dynamicRef'].includes(key) || (trusted && key==='$vocabulary'))continue;
        if(ANNOTATIONS.has(key)){
          if(key==='format'){
            if(typeof v!=='string') throw new Error('Invalid format annotation');
            annotations.push({schema_path:p,keyword:key,value:v});
          }else{
            const checked=annotationSchema(boundedEmit({[key]:v}));if(!checked)throw new Error('Invalid annotation');
            annotations.push(...checked.annotations.map(a=>({...a,schema_path:at+a.schema_path})));
          }
        }else if(MAPS.has(key)){
          if(!object(v))throw new Error('Invalid schema map');
          const children=Object.create(null);
          for(const [name,sub] of Object.entries(v))children[name]=register(sub,p+'/'+escape(name),base,depth+1,trusted);
          if(key!=='$defs')clean[key]=children;
        }else if(SINGLE.has(key))clean[key]=register(v,p,base,depth+1,trusted);
        else if(MULTI.has(key)){
          if(!Array.isArray(v))throw new Error('Invalid schema list');
          clean[key]=v.map((sub,n)=>register(sub,p+'/'+n,base,depth+1,trusted));
        }else clean[key]=v;
      }
      return clean;
    }
    const schema=register(root);
    for(const [uri,text] of Object.entries(standards))register(parseExact(text),'/$bundled/'+escape(uri),uri,0,true);
    function destination(ref,base){
      const resolved=uriReference(ref,base);
      if(!resources.has(resolved.uri))throw new Error('Resource absent from caller document');
      const fragment=decodeURIComponent(resolved.fragment);
      let at;
      if(fragment!=='' && !fragment.startsWith('/')){
        if(fragment!==resolved.fragment || !anchorName(fragment))throw new Error('Unsupported anchor encoding');
        at=anchors.get(resolved.uri+'#'+fragment);
      }else{
        const tokens=fragment===''?[]:fragment.slice(1).split('/').map(t=>{
          if(/~(?![01])/.test(t))throw new Error('Invalid pointer escape');
          return t.replace(/~1/g,'/').replace(/~0/g,'~');
        });
        at=resources.get(resolved.uri)+tokens.map(t=>'/'+escape(t)).join('');
      }
      if(!index.has(at))throw new Error('Not an indexed schema position');
      return {at,uri:resolved.uri,fragment};
    }
    const refs=new Map();
    for(const [s,i] of info){
      // Validate every schema position, including unused definitions. Child
      // assertions are checked independently, without following graph cycles.
      const local={...s};
      for(const key of SINGLE)if(own(local,key))local[key]=true;
      for(const key of MULTI)if(own(local,key))local[key]=local[key].map(()=>true);
      for(const key of MAPS)if(own(local,key))local[key]=Object.fromEntries(Object.keys(local[key]).map(k=>[k,true]));
      if(!supported(local,tick))throw new Error('Unsupported or malformed assertion');
      const targets=[];
      for(const keyword of ['$ref','$dynamicRef'])if(own(i.original,keyword)){
        const target=destination(i.original[keyword],i.base);
        const dynamicName=keyword==='$dynamicRef' && dynamic.get(target.uri+'#'+target.fragment)===target.at?target.fragment:null;
        targets.push({...target,dynamicName});
        references.push({schema_path:i.at+'/'+keyword,keyword,reference:i.original[keyword],target_schema_path:target.at,resource_uri:target.uri,dynamic_name:dynamicName});
      }
      refs.set(s,targets);
    }
    // The dynamic scope is the evaluation stack, restored after each branch.
    // Only an initially matching dynamic anchor can trigger outer-first lookup.
    const scopes=[],active=new Map();let calls=0,max_depth=0;
    function evaluate(s,v,t,at='',findings=[],evaluated=coverage()){
      t();if(++calls>10000 || scopes.length>=96)throw new Error('Evaluation depth/work limit');
      const i=info.get(s),paths=active.get(s)||new Set();
      if(paths.has(at))throw new Error('Reference cycle at the same instance location');
      paths.add(at);active.set(s,paths);
      scopes.push(i?.base??scopes.at(-1)??'');max_depth=Math.max(max_depth,scopes.length);
      try{return validateRaw(s,v,t,at,findings,evaluated,dispatch);}
      finally{scopes.pop();paths.delete(at);if(!paths.size)active.delete(s);}
    }
    function targets(s){
      return (refs.get(s)||[]).map(ref=>{
        let at=ref.at;
        if(ref.dynamicName!==null){
          for(const uri of scopes){const found=dynamic.get(uri+'#'+ref.dynamicName);if(found!==undefined){at=found;break;}}
        }
        return index.get(at);
      });
    }
    const dispatch={evaluate,targets};
    const findings=[],evaluated=coverage();
    const valid=evaluate(schema,data,tick,'',findings,evaluated);
    return {valid,findings:findings.slice(0,40),findings_count:findings.length,
      evaluated_properties:[...evaluated.properties],evaluated_items:[...evaluated.items],
      schema_json:schemaRaw,references,resource_ids,annotations,
      validation_calls:calls,max_evaluation_depth:max_depth,bundled_resources:manifest};
  }catch{return null;}
}
export {checkWithStandards};
