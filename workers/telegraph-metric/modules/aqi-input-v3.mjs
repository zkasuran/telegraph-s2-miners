// Input grammar repair only. All observations and AQI calculations stay in the
// downloaded worker. Retain the complete question so date/scale checks still run.
import {normalizeAQIRequest} from './request-repair.mjs';
import {PLACES} from './places.mjs';

const indexTerm = '(?:aqi|air\\s+quality(?:\\s+index)?)';
const placeKey = x => x.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function canonicalCity(value) {
  const name=value.trim();
  // OSM names the municipality "New York"; "New York City" denotes that city,
  // not the similarly named state. No country/state qualifier is discarded.
  const ny=name.replace(/^New York City(?=,|$)/i,'New York');
  return ny.replace(/,\s*UK$/i,', United Kingdom');
}

// A formatting clause is not part of a place name. Admit only an output-only
// vocabulary: arbitrary extra places, dates, scales and constraints must not be
// hidden by city extraction. The original question is never rewritten.
const outputWords=new Set(('return include including show provide report give with along and the its a an as in of per '
  +'aqi air quality index category dominant pollutant particulate particulates concentration concentrations '
  +'pm2.5 pm10 units source sources observation observed time timestamp timestamps measurement averaging '
  +'window period json object fields readings summary status micrograms cubic metre meter ug m3 '
  +'health guidance advice precautions activity exercise recommendations '
  +'only response format formatted').split(' '));

// A flat, explicitly requested JSON output shape is not a city or an asserted
// measurement. Only existing answer fields with null/type placeholders qualify.
// Keep the entire original question; this text is used only to find its place.
const outputTypes={
  aqi:['integer','number'],category:['string'],dominant_pollutant:['string'],
  pm25_ug_m3:['number'],pm10_ug_m3:['number'],aqi_pm25:['integer','number'],aqi_pm10:['integer','number'],
  location:['string'],summary:['string'],readings:['string'],status:['string'],
  observation_time:['string'],oldest_observation_time:['string'],averaging_period:['string'],
  source:['string'],source_url:['string'],as_of:['string'],source_fetched_at:['string'],
  health_guidance:['object'],health_guidance_summary:['string']
};
export function outputClauseText(tail) {
  if(!/[{}]/.test(tail))return tail;
  const shape=tail.match(/\{[^{}]{1,2000}\}/);
  if(!shape||!/^\s*[.!?]*\s*$/.test(tail.slice(shape.index+shape[0].length)))return tail;
  const prefix=tail.slice(0,shape.index);
  if(!/\bjson\b/i.test(prefix))return tail;
  let parsed;
  try {parsed=JSON.parse(shape[0]);}catch{return tail;}
  const entries=Object.entries(parsed);
  // JSON.parse otherwise silently accepts duplicate keys. They are not a shape.
  const keys=shape[0].match(/(?:^|[,{])\s*"(?:[^"\\]|\\.)*"\s*:/g)||[];
  if(!entries.length||entries.length>16||keys.length!==entries.length||!entries.every(([key,value])=>
    Object.hasOwn(outputTypes,key)&&(value===null||outputTypes[key].includes(value))))return tail;
  return prefix+tail.slice(shape.index+shape[0].length);
}

// Validate documented field identifiers atomically. Splitting pm25_ug_m3 or
// source_url into prose tokens incorrectly treated their digits/units as facts
// and rejected valid output requests. Only exact existing keys are masked in
// the validation copy; unknown keys and any asserted value remain visible.
const outputFieldPattern=new RegExp('\\b(?:'+Object.keys(outputTypes).join('|')+')\\b','g');

// Use the same supported city grammar to validate a formatting-clause head and
// to normalize the question. Previously only prepositional heads could separate
// output instructions, although prefix/suffix/possessive heads worked alone.
function questionCity(text) {
  let name=text.match(/\b(?:in|for|near|at|of)\s+(.+?)(?:\?|$)/i)?.[1];
  if(!name) name=text.match(new RegExp('^\\s*(?:(?:current|latest)\\s+)?'+indexTerm+'\\s*[:\\-]?\\s+(.+?)(?:\\?|$)','i'))?.[1];
  if(!name) name=text.match(new RegExp('^\\s*What(?:\\s+is|[’\\\']s)\\s+(.+?)[’\\\']s\\s+(?:current\\s+)?'+indexTerm+'\\s*[?.!]*$','i'))?.[1];
  if(!name) {
    // An actual place ending in 's (e.g. St. John's) retains its original name.
    const possessive=text.match(new RegExp('^\\s*(.+?)[’\\\']s\\s+(?:current\\s+)?'+indexTerm+'\\s*[?.!]*$','i'))?.[1];
    if(possessive&&PLACES[placeKey(canonicalCity(possessive))]&&!PLACES[placeKey(possessive+"'s")]) name=possessive;
  }
  if(!name) name=text.match(new RegExp('^\\s*(.+?)\\s+(?:current\\s+)?'+indexTerm+'\\s*[?.!]*$','i'))?.[1];
  return name;
}

export function locationText(text) {
  const clause=text.match(/(?:;|\r?\n|,)\s*(?:return|include|including|show|provide|report|give|with|along\s+with)\b/i);
  if(!clause)return text;
  const tail=outputClauseText(text.slice(clause.index)).replace(outputFieldPattern,'fields'),words=tail.toLowerCase().match(/[a-z]+\d*(?:\.\d+)?/g)||[];
  if(/[{}\[\]<>]/.test(tail)||!words.length||words.some(word=>!outputWords.has(word))||/[0-9]/.test(tail.replace(/\b(?:pm2\.5|pm10|m3)\b/gi,'')))return text;
  const head=text.slice(0,clause.index).trim().replace(/[?.!]+$/,'');
  const name=questionCity(head);
  // Preserve every country/state qualifier and let the existing strict resolver
  // validate the city. The full question still reaches scope/conflict checks.
  if(!name||!name.trim()||name.length>160||/[{}\[\]<>]/.test(name)||/\b(?:and|or)\b/i.test(name))return text;
  return head;
}

export function repairedRequest(original) {
  const path=new URL(original.url).pathname.replace(/\/+$/,'');
  if(original.method!=='GET'||!(path==='/aqi'||path.startsWith('/aqi/'))) return original;
  const request=normalizeAQIRequest(original), url=new URL(request.url), q=url.searchParams;
  if(['lat','latitude','lon','longitude'].some(k=>q.has(k))) return request;
  const field=['city','location','place'].find(k=>q.get(k));
  if(field) {
    q.set(field,canonicalCity(q.get(field)));
    return new Request(url,request);
  }
  const fullText=q.get('question')||q.get('query')||q.get('q');
  if(!fullText) return request;
  const text=locationText(fullText);
  // An unvalidated output clause must not supply a replacement location through
  // a later "for Paris" match. Reject the ambiguous request instead of silently
  // answering for the place named in its instructions.
  if(text===fullText&&/(?:;|\r?\n|,)\s*(?:return|include|including|show|provide|report|give|with|along\s+with)\b/i.test(fullText)) {
    throw new Error('Conflicting city-question output instructions. Supply one place and an output-only clause without another place, date, index scale or asserted value.');
  }
  // Check the output clause before recognizing coordinates: digits inside a
  // rejected field/value request must not bypass validation as a coordinate pair.
  // Valid coordinates remain the responsibility of the range-checked parser.
  if(/(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)/.test(text)) return request;
  let name=questionCity(text);
  if(!name) return request;
  name=name.replace(/(?:,?\s+and\s+(?:which|what|how|is|show|include|give|report)\b).*$/i,'')
    .replace(/\s+(?:right now|today|currently|now|at the moment)\b.*$/i,'')
    .replace(/[?.!,]+$/,'').trim();
  // Never interpret "Berlin and Paris" as just one city.
  if(!name||/\b(?:and|or)\b/i.test(name)) return request;
  q.set('city',canonicalCity(name));
  return new Request(url,request);
}
