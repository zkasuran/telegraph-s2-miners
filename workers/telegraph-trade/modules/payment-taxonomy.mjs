/*
The MIT License

Copyright (c) 2011- Stripe, Inc. (https://stripe.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


The MIT License (MIT)

Copyright (c) 2017 Adyen bv

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


Copyright (c) 2009-2018 Braintree, a division of PayPal, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
import taxonomyText from './taxonomy.json';
const rows = JSON.parse(taxonomyText);
// Exact whole-value normalization, never substring/fuzzy brand guessing.
const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '').trim();
const index = new Map();
for (const row of rows) {
  for (const alias of new Set([normalize(row.code), normalize(row.name)])) {
    if (!index.has(alias)) index.set(alias, []);
    index.get(alias).push(row);
  }
}
const names = new Map(rows.filter(row => row.kind === 'card_network').flatMap(row =>
  [[normalize(row.code), row.name], [normalize(row.name), row.name]]));
const equivalentCodes = new Map();
for (const row of rows) {
  const codes = row.name_evidence?.codes_in_provider_description.map(normalize).sort();
  if (codes?.length) for (const code of codes) equivalentCodes.set(code, codes[0]);
}

export function recognizedMethod(subject) {
  const text = String(subject).trim();
  if (!text || text.length > 1000 || /[\x00-\x1f]/.test(text)) return null;
  const matched = index.get(normalize(text));
  if (!matched) return null;
  // A code match is more precise than a display name that may name multiple variants.
  const literalCode = matched.some(row => row.code.toLowerCase() === text.toLowerCase());
  const exact = matched.filter(row => normalize(row.code) === normalize(text));
  const candidates = literalCode ? exact : matched;
  // Raw codes share identity only with the matching whole-value normalization.
  const meaningfulNames = candidates.filter(row => row.name !== row.code);
  const knownNames = [...new Set(meaningfulNames.map(row => normalize(row.name)))];
  const rawCodes = [...new Set(candidates.map(row => equivalentCodes.get(normalize(row.code)) || normalize(row.code)))];
  const ambiguous = knownNames.length > 1 || (!literalCode && rawCodes.length > 1);
  const label = meaningfulNames[0]?.name || candidates[0].name;
  const kind = candidates.some(row => row.kind === 'card_network') ? 'card_network' :
    candidates.some(row => row.kind === 'card_wallet') ? 'card_wallet' : 'provider_method';
  const summary = ambiguous
    ? `Ambiguous payment method name. Published provider examples associate this name with multiple codes; supply one exact provider code. No account or checksum validity is established.`
    : `Recognized ${kind === 'card_network' ? 'card network' : kind === 'card_wallet' ? 'card wallet' : 'payment method'}: ${label}. Published provider taxonomies identify this name/code. Recognition does not verify a checksum, token, active account, merchant acceptance or payment authorization.`;
  return {
    intent: 'PAYMENT_METHOD_VERIFY_GENERAL', input_kind: 'method_name',
    found: !ambiguous, method_recognized: !ambiguous, valid: null, luhn_valid: null,
    network: !ambiguous && kind === 'card_network' ? label : null,
    scheme: ambiguous ? null : label, payment_method: ambiguous ? null : label,
    method_kind: ambiguous ? 'ambiguous' : kind,
    issuing_bank: null, issuing_country: null, card_type: null,
    method_codes: candidates.map(row => ({provider: row.provider, code: row.code})),
    source_records: candidates, sources: [...new Set(candidates.map(row => row.source_url))],
    recognition_scope: 'Published provider taxonomy/example only; not live payment validation',
    confidence: ambiguous ? 0 : 0.85, confidence_scope: 'Conservative operational setting, not a calibrated account-validity probability', license: 'MIT',
    summary, answer: summary, signal: summary, as_of: new Date().toISOString()
  };
}

export function formatBin(answer) {
  if (answer.input_kind !== 'bin') return answer;
  const rawNetwork = answer.network;
  const network = rawNetwork ? names.get(normalize(rawNetwork)) || rawNetwork : null;
  const prefix = answer.evidence.lookup_bin;
  const precision = answer.length > 6 ? `Only the six-digit parent ${prefix} is covered; this is not an exact ${answer.length}-digit subrange lookup.` : `Six-digit BIN ${prefix}.`;
  let summary = answer.bin_found
    ? `${network || 'Unknown network'}${answer.card_type ? ` ${answer.card_type}` : ''}${answer.issuing_bank ? `; issuer ${answer.issuing_bank}` : ''}${answer.issuing_country ? `; country ${answer.issuing_country}` : ''}. ${precision} Listed in the published BIN snapshot (not live account verification).`
    : `${precision} Absent from the published BIN snapshot.${network ? ` Published prefix rules identify ${network}.` : ''}`;
  if (answer.source_conflicts.length) summary += ` Sources disagree on ${answer.source_conflicts.join(', ')}; those fields are unknown.`;
  summary += ' A BIN cannot establish a full-card checksum or payment authorization.';
  // Put the consumption fields and qualified answer before verbose provenance.
  // All evidence remains present; bounded consumers should see the answer first.
  return {intent: answer.intent, network, issuing_bank: answer.issuing_bank,
    issuing_country: answer.issuing_country, card_type: answer.card_type,
    valid: answer.valid, summary, ...answer, network, scheme: network, raw_network: rawNetwork,
    summary, answer: summary, signal: summary};
}
