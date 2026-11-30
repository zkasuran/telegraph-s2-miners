// Exact source-record resolution only; no geocoding, substring match or inferred address.
import {AU_RECORDS} from './australia-data.mjs';
import {AU_LOCALITY_CODES} from './australia-locality-data.mjs';

const normalized=value=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-AU');
const stateNames=row=>[...new Set([row[3],row[4]].filter(Boolean).map(normalized))];
function aliases(row) {
  const name=normalized(row[2]), states=stateNames(row);
  return [name,...states.flatMap(state=>[`${name} ${state}`,`${name}, ${state}`])];
}
const exactRows=(rows,label)=>rows.filter(row=>aliases(row).includes(label));

export function resolveAustraliaArea(area) {
  const text=normalized(area);
  if (/^\d{4}$/.test(text)) return {code:text,input_kind:'postcode'};
  // A postcode at either end is retained and checked against every supplied word.
  // No extra punctuation, address, date, product or shipment suffix is removed.
  const leading=/^(\d{4}) (.+)$/u.exec(text), trailing=/^(.+) (\d{4})$/u.exec(text);
  if (leading || trailing) {
    const code=leading ? leading[1] : trailing[2], label=leading ? leading[2] : trailing[1];
    const rows=Object.hasOwn(AU_RECORDS,code) ? AU_RECORDS[code] : null;
    if (!rows) return {error:'POSTCODE_NOT_FOUND',message:'The supplied postcode has no exact source record; absence does not establish non-serviceability.'};
    const matched=exactRows(rows,label);
    if (matched.length) return {code,records:matched,input_kind:'source_locality_with_postcode'};
    const states=rows.filter(row=>stateNames(row).includes(label));
    if (states.length) return {code,records:states,input_kind:'source_state_with_postcode'};
    return {error:'AREA_SOURCE_MISMATCH',message:'The complete supplied locality/state text does not match this postcode in the source. Address, date, product and shipment context cannot be discarded.'};
  }
  const codes=Object.hasOwn(AU_LOCALITY_CODES,text) ? AU_LOCALITY_CODES[text] : null;
  if (!codes?.length) return {error:'UNRESOLVED_POSTCODE',message:'Supply a four-digit Australian postcode or an exact source-listed locality, optionally with its state. Extra address, product, date or shipment context needs separate verification.'};
  if (codes.length!==1) return {error:'AMBIGUOUS_SOURCE_LOCALITY',message:'The exact locality/state occurs at multiple source postcodes. Supply the complete postcode; no code is guessed or chosen by popularity.'};
  const code=codes[0],records=exactRows(AU_RECORDS[code],text);
  if (!records.length) return {error:'UNRESOLVED_POSTCODE',message:'The index has no corresponding complete source record; no Boolean is established.'};
  return {code,records,input_kind:'unique_source_locality'};
}
