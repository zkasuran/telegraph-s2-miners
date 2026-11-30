// Exact established chemical-element facts from fetched CC0 Wikidata bindings.
// This is a disclosed build-time snapshot, not a live-source or model answer.
import seed from './element-data.mjs';
const normalize = value => value.normalize('NFC').toLowerCase().replace(/\s+/gu, ' ').trim();
const keys = ['text','question','query','q','input','content','body','message','prompt'];
const grammar = /^(?:what is|what's) (?:the )?atomic number of (.+?)\??$/iu;
const names = new Map(seed.records.map(row => [normalize(row.name), row]));
const symbols = new Map(seed.records.map(row => [row.symbol, row]));

export function parseElementQuestion(params) {
  if (['context','passage','document'].some(key => params.getAll(key).some(value => value.trim()))) return null;
  const values = keys.flatMap(key => params.getAll(key)).filter(value => value.trim());
  if (!values.some(value => grammar.test(value.trim()))) return null;
  if (values.some(value => normalize(value) !== normalize(values[0])))
    return {error:'conflicting_question_parameters'};
  const question = values[0].trim();
  if (question.length > 2000) return {error:'question_too_long'};
  const match = grammar.exec(question);
  if (!match) return {error:'unsupported_atomic_number_question'};
  const subject = match[1].trim();
  const row = names.get(normalize(subject)) || symbols.get(subject);
  if (!row) return {error:'unknown_or_qualified_element'};
  // Case-distinct short symbols must not alias one another across parameters.
  if (!names.has(normalize(subject)) && values.some(value => grammar.exec(value.trim())?.[1].trim() !== subject))
    return {error:'conflicting_element_symbols'};
  return {question, row};
}

export function elementQaRequest(params, clock=Date.now) {
  const parsed = parseElementQuestion(params);
  if (!parsed) return null;
  if (parsed.error) return {status:422,body:{intent:'QUESTION_ANSWERING_GENERAL',answer:null,
    summary:'No unambiguous supported chemical-element identity was established.',
    reason:parsed.error,generated:false,verdict:'not_established',evidence:[]}};
  const row = parsed.row;
  const source = row.entity.replace('/entity/','/wiki/');
  const attribution = 'Wikidata contributors, structured data released under CC0 1.0.';
  return {status:200,body:{intent:'QUESTION_ANSWERING_GENERAL',answer:row.number,
    summary:`${row.name} (${row.symbol}) has atomic number ${row.number}.\nSource: ${source}\nAttribution: ${attribution}`,
    atomic_number:Number(row.number),element:row.name,symbol:row.symbol,
    method:'exact_element_identity_and_P1086',generated:false,verdict:'source_claim',
    model:'none (CC0 structured-source snapshot)',source,attribution,
    license:'CC0 1.0',license_url:'https://creativecommons.org/publicdomain/zero/1.0/',
    source_receipt:{url:seed.source_url,sha256:seed.sha256,fetched_at:seed.fetched_at},
    source_mode:'verified_build_snapshot',source_live_at_request:false,
    source_scope:'Atomic numbers of the 118 established chemical elements; exact source English names and current symbols. Qualified, historical, multiple-element and unknown-identity requests abstain.',
    independently_verified:true,corroboration:seed.corroboration,
    evidence:[{property:'P1086',record:row.source_binding}],
    as_of:new Date(clock()).toISOString()}};
}
