// Deterministic projection of observed fields into the registered summary signal.
// Formatting never supplies a fact, changes a verdict, or changes cache keys.
const FIELDS=new Set([
 'intent','mode','status','complete','verified','independently_verified','chains','chains_verified',
 'source_chain','destination_chain','source_tx','destination_tx','packet','packet_delivered',
 'application_execution_verified','bridge','kind','executed','execution_ok','verdict',
 'reads','unreachable','source','source_independence','verification_scope','attribution','confidence','as_of',
 'requested_block','requested_blocks','finality_constraint','snapshot_semantics','state_roots','state_roots_complete',
 'contract_address','calldata','identical','symbol','per_chain','aggregate_supply','aggregate_supply_exact',
 'supply_equal','largest_supply_chain','largest_supply_exact','aggregate_scope','aggregate_supply_precision',
 'address','proofs_complete'
]);
const TEXT_KEYS=['question','query','q'];
const fail=message=>Object.assign(new Error(message),{status:422});
function extract(text){
 if(typeof text!=='string')return {text,fields:null};
 const start=/\b(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\b/i.exec(text);
 if(!start)return {text,fields:null};
 // Only an entire terminal formatting clause can be removed. Trailing chain,
 // historical, finality or factual instructions fail rather than disappearing.
  const suffix=text.slice(start.index);
  // A bare JSON request serializes the observed object without self-referential
  // prose aliases. An empty key list means all available supported fields.
  if(/^(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\s*[.!]?\s*$/i.test(suffix))return {text:text.slice(0,start.index).trimEnd(),fields:[]};
 const match=/^(?:return|output|respond(?:\s+with)?|reply(?:\s+with)?)\s+(?:only\s+)?(?:a\s+)?json(?:\s+object)?\s+(?:with|containing)\s+(?:(?:only|exactly)\s+)?(?:(?:these|the)\s+)?(?:keys|fields)\s*:\s*([\s\S]+)$/i.exec(suffix);
 if(!match)throw fail('Specify JSON output with a terminal comma-separated list of existing top-level keys.');
 const list=match[1].trim().replace(/[.!]$/,'').trim();
 const key='(?:[a-z][a-z0-9_]*|"[a-z][a-z0-9_]*"|\'[a-z][a-z0-9_]*\'|`[a-z][a-z0-9_]*`)';
 if(list.length>2048||!new RegExp('^'+key+'(?:\\s*,\\s*'+key+')*$').test(list))throw fail('JSON output keys must be a flat comma-separated list; nested templates and factual overrides are unsupported.');
 const fields=list.split(',').map(k=>k.trim().replace(/^["'`]|["'`]$/g,''));
 if(fields.length>32||new Set(fields).size!==fields.length||fields.some(k=>!FIELDS.has(k)))throw fail('Duplicate, recursive or unsupported JSON output key.');
 return {text:text.slice(0,start.index).trimEnd(),fields};
}
export function crosschainFormatInput(q,blob=''){
 let fields=null;
 const accept=parsed=>{
  if(parsed.fields){
   if(fields&&JSON.stringify(fields)!==JSON.stringify(parsed.fields))throw fail('Conflicting JSON output key lists.');
   fields=parsed.fields;
  }
  return parsed.text;
 };
 const cleaned=new URLSearchParams(q);
 for(const key of TEXT_KEYS){
  const values=q.getAll(key);
  if(values.length){cleaned.delete(key);for(const value of values)cleaned.append(key,accept(extract(value)));}
 }
 const text=accept(extract(blob));
 return {q:cleaned,blob:text,fields};
}
export function crosschainFormatAnswer(body,fields){
  if(!fields)return body;
  if(!fields.length)fields=Object.keys(body).filter(k=>FIELDS.has(k));
 if(fields.some(k=>!Object.hasOwn(body,k)||body[k]===undefined))throw fail('A requested JSON output field is unavailable for this observation mode.');
 const projected=Object.fromEntries(fields.map(k=>[k,body[k]]));
 const summary=JSON.stringify(projected);
 // Preserve every evidence field, null, verdict and observation timestamp. The
 // node's registered label/reason paths are summary, so project into that path.
 return {...body,summary,answer:summary,readings:summary};
}
