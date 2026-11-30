/*
 * The declarative card prefix rules are adapted from Braintree credit-card-type.
 * Copyright (c) 2009-2018 Braintree, a division of PayPal, Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 *
 * BIN List Data by venelinkochev: CC BY 4.0, selected fields re-encoded.
 * https://creativecommons.org/licenses/by/4.0/ ; no warranties or endorsement.
 */
import compressedBins from './bins.gz';
import dictionaryText from './bin_dictionary.json';
import rulesText from './card_rules.json';
import manifestText from './snapshot-manifest.json';
import corroborationText from './bin_corroboration.json';

const dictionary = JSON.parse(dictionaryText);
const rules = JSON.parse(rulesText);
const manifest = JSON.parse(manifestText);
const corroboration = JSON.parse(corroborationText);
let indexPromise;

async function snapshotRecord(digits) {
  if (!indexPromise) {
    indexPromise = (async () => {
      const stream = new Blob([compressedBins]).stream().pipeThrough(new DecompressionStream('gzip'));
      const bytes = await new Response(stream).arrayBuffer();
      if (bytes.byteLength !== manifest.uncompressed_bytes) throw new Error('BIN snapshot size mismatch');
      return new DataView(bytes);
    })().catch(error => { indexPromise = null; throw error; });
  }
  const index = await indexPromise;
  const key = Number(digits.slice(0, 6));
  let low = 0, high = manifest.records - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = index.getUint32(mid * 8, true);
    if (value === key) return dictionary[index.getUint32(mid * 8 + 4, true)];
    if (value < key) low = mid + 1;
    else high = mid - 1;
  }
  return null;
}

function identifyPrefix(digits) {
  let specificity = 0, candidates = [];
  for (const rule of rules) {
    for (const pattern of rule.patterns) {
      const endpoints = Array.isArray(pattern) ? pattern : [pattern, pattern];
      const width = String(endpoints[0]).length;
      if (digits.length < width) continue;
      const prefix = Number(digits.slice(0, width));
      if (prefix < endpoints[0] || prefix > endpoints[1]) continue;
      if (width > specificity) { specificity = width; candidates = []; }
      if (width === specificity && !candidates.includes(rule.name)) candidates.push(rule.name);
    }
  }
  return candidates;
}

function inputDigits(subject) {
  const text = String(subject).trim();
  if (!text || text.length > 1000) return null;
  if (/^[\d\s-]+$/.test(text)) return text.replace(/[\s-]/g, '');
  // Explicit numeric tokens only. Do not silently truncate overlong numbers.
  const tokens = [...text.matchAll(/\b(?:(?:\d{4}[ -]){2,4}\d{1,7}|\d{6,8}|\d{12,19})\b/g)]
    .map(m => m[0].replace(/[ -]/g, ''));
  return tokens.length === 1 ? tokens[0] : null;
}

function clean(value) {
  return value && !/^(?:unknown|n\/a|none)$/i.test(value) ? value : null;
}

export async function improvedPayment(env, subject, legacy) {
  const digits = inputDigits(subject);
  const isBin = digits && /^[0-9]{6,8}$/.test(digits);
  const isPan = digits && /^[0-9]{12,19}$/.test(digits);
  if (!isBin && !isPan) {
    return {
      intent: 'PAYMENT_METHOD_VERIFY_GENERAL', found: false, valid: null,
      network: null, issuing_bank: null, issuing_country: null, card_type: null,
      luhn_valid: null, input_kind: 'unsupported', confidence: 0,
      summary: 'Supply one 6–8 digit BIN as ?bin= to look up its published network and issuer metadata. A BIN alone cannot establish a full card checksum, account status or payment authorization.',
      as_of: new Date().toISOString()
    };
  }
  const record = await snapshotRecord(digits);
  const check = corroboration[digits.slice(0, 6)] || null;
  const conflicts = check?.conflicting_fields || [];
  const prefixCandidates = identifyPrefix(digits);
  const brand = record ? clean(record[0]) : null;
  // Prefix rules are a fallback; the published dataset's co-brand is retained verbatim.
  const network = conflicts.includes('network') ? null : brand || (prefixCandidates.length === 1 ? prefixCandidates[0] : null);
  const bank = conflicts.includes('issuing_bank') ? null : record && clean(record[2]);
  const country = conflicts.includes('issuing_country') ? null : record && clean(record[3]);
  const cardType = conflicts.includes('card_type') ? null : record && clean(record[1])?.toLowerCase();
  const sources = [manifest.source_url];
  if (!brand) sources.push('https://github.com/braintree/credit-card-type');
  if (check) sources.push(check.source_url);
  const evidence = {
    snapshot_commit: manifest.commit, snapshot_sha256: manifest.source_sha256,
    snapshot_fetched_at: manifest.source_verified_at, snapshot_publication_date: null,
    lookup_bin: digits.slice(0, 6), lookup_precision_digits: 6,
    exact_bin_match: digits.length === 6 && Boolean(record),
    independent_check: check ? { source_url: check.source_url, checked_at: check.checked_at,
      conflicting_fields: conflicts } : null
  };
  let summary = record ? `The published BIN snapshot lists prefix ${digits.slice(0, 6)} as ${network || 'an unidentified network'}${cardType ? ` ${cardType}` : ''}${bank ? `, issued by ${bank}` : ''}${country ? ` in ${country}` : ''}.` :
    `Prefix ${digits.slice(0, 6)} is absent from the published BIN snapshot.${network ? ` Published prefix rules identify ${network}.` : ''}`;
  if (conflicts.includes('issuing_bank')) summary += ' The snapshot and independent lookup disagree on the issuing bank, so the issuer is left unknown.';
  if (conflicts.some(field => field !== 'issuing_bank')) summary += ` Conflicting fields are left unknown: ${conflicts.filter(field => field !== 'issuing_bank').join(', ')}.`;
  if (isBin && digits.length > 6) summary += ' This dataset covers six-digit prefixes; it does not identify this seven- or eight-digit subrange exactly.';
  const details = {
    network, scheme: network, issuing_bank: bank || null, issuer: bank || null,
    issuing_country: country || null, country: country || null, card_type: cardType || null,
    bin_found: Boolean(record), source_conflicts: conflicts, evidence, sources,
    issuer_lookup_loaded: true, source: 'Published CC BY 4.0 BIN List snapshot; metadata is not live account verification',
    attribution: 'BIN List Data by venelinkochev, CC BY 4.0. Selected fields re-encoded; no ownership of issuer names is claimed.',
    license: 'CC-BY-4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/',
    confidence: record ? (check && !conflicts.length ? 0.85 : 0.7) : 0.4
  };
  if (isBin) {
    summary += ' A BIN alone cannot establish a full card Luhn checksum, account status or payment authorization.';
    return {
      intent: 'PAYMENT_METHOD_VERIFY_GENERAL', input_kind: 'bin', bin: digits,
      found: Boolean(record) || Boolean(network), valid: null, luhn_valid: null,
      length: digits.length, length_valid: null, ...details,
      summary, answer: summary, signal: summary, as_of: new Date().toISOString()
    };
  }
  // Preserve the legacy full-number checksum calculation and known test-card behavior.
  const result = await legacy(env, digits);
  const valid = result.luhn_valid === false ? false : result.scheme === 'Unknown' ? null : result.valid;
  const fullSummary = result.summary.replace('Issuer bank and country enrichment is not loaded on this instance, so only the network, checksum and length are asserted.', '')
    .replace('so it passes the checksum but was never issued to a cardholder.', 'so passing its checksum is not evidence of a real issued account.') + ' ' + summary +
    ' Checksum validity does not establish an active account or payment authorization.';
  return { ...result, ...details, input_kind: 'pan', valid, summary: fullSummary.trim(),
           answer: fullSummary.trim(), signal: fullSummary.trim() };
}
