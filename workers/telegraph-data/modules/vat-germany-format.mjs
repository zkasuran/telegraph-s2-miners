/*
 * German VAT structural rejection, adapted from jsvat Germany (MIT).
 * https://github.com/se-panfilov/jsvat/blob/master/src/lib/countries/germany.ts
 * Copyright (c) 2015 Sergei Panfilov
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
const SOURCE = 'https://github.com/se-panfilov/jsvat/blob/master/src/lib/countries/germany.ts';
const CROSS_CHECK = 'https://github.com/arthurdejong/python-stdnum/blob/master/stdnum/de/vat.py';

export function germanVatStructure(vat) {
  if (!/^DE[1-9][0-9]{8}$/.test(vat)) return {valid:false, reason:'invalid_format'};
  let product = 10;
  for (const digit of vat.slice(2, 10)) {
    const sum = (Number(digit) + product) % 10 || 10;
    product = (2 * sum) % 11;
  }
  const checkDigit = 11 - product === 10 ? 0 : 11 - product;
  return {valid:checkDigit === Number(vat[10]),
    reason:checkDigit === Number(vat[10]) ? 'checksum_passes_registration_unchecked' : 'invalid_checksum'};
}

// Only conclusive INVALID syntax can yield a Boolean here. Passing syntax is
// not evidence of allocation, registration, identity or current VAT status.
export function rejectGermanVatInput(input) {
  if (!input || input.error) return null;
  const vendor = String(input.vendor || '').trim(), vat_number = String(input.vat_number || '').trim();
  if (!vendor || !vat_number || vendor.length > 256 || vat_number.length > 256) return null;
  const vat = String(input.lookup_vat_number || vat_number).normalize('NFKC').toUpperCase().replace(/[\s.\-]/g, '');
  if (!vat.startsWith('DE')) return null;
  const structural = germanVatStructure(vat);
  if (structural.valid) return null;
  const scope = 'German VAT identifier syntax and ISO 7064 MOD 11,10 checksum only. A failing format/checksum cannot be a valid German VAT identifier; a passing checksum does not prove registration. No national register, VIES, entity identity or sanctions check was performed.';
  return {status:200, body:{intent:'VENDOR_VERIFY_GENERAL', vendor, vat_number,
    normalized_vat_number:vat, valid:false, vat_valid:false,
    registered_name:null, registered_address:null, identity_match:null,
    identifier_format_valid:false, identifier_validation_reason:structural.reason,
    registration_checked:false, sanctions_checked:false, verified:false,
    validation_scope:scope, source:SOURCE, validation_references:[SOURCE,CROSS_CHECK],
    field_provenance:{valid:{source:SOURCE, transformation:'Apply the published DE format and ISO 7064 MOD 11,10 checksum to the caller-supplied identifier; emit false only on structural failure'}},
    ...(input.input_provenance ? {input_provenance:input.input_provenance} : {}),
    attribution:'German VAT format/checksum: jsvat, Copyright (c) 2015 Sergei Panfilov, MIT. Independently cross-checked against python-stdnum documentation/algorithm. No registry response is republished.',
    verdict:'Invalid VAT identifier',
    summary:`${vat_number} is not a valid German VAT identifier: ${structural.reason === 'invalid_checksum' ? 'its check digit fails ISO 7064 MOD 11,10' : 'it fails the DE plus nine digits, nonzero first digit format'}. The supplied vendor was not resolved to a registered entity; no registered name or address is inferred. ${scope}`}};
}
