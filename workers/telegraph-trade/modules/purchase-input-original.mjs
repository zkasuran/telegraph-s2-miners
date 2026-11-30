// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Input compatibility only. All confirmation still requires the original source verifier.
import {readPurchaseInput, verifyPurchase as verifyOriginal} from './purchase-source.mjs';

const TEXT_KEYS = ['question', 'query', 'q', 'text', 'input', 'content', 'description', 'data', 'order'];
const ID_KEYS = ['order_id', 'invoice_code'];
const MERCHANT_KEYS = ['merchant', 'vendor_description'];
const normalizeMerchant = value => value.toUpperCase().replace(/\s+/gu, ' ').trim();
const owns = (obj, key) => Object.hasOwn(obj, key);

function readAlias(obj, keys, normalize) {
  const present = keys.filter(key => owns(obj, key));
  if (!present.length) return {};
  if (present.some(key => typeof obj[key] !== 'string')) return {error: 'Purchase identity aliases must be strings.'};
  const values = present.map(key => obj[key].trim());
  if (new Set(values.map(normalize)).size !== 1) return {error: 'Canonical and source-record aliases identify different orders or merchants.'};
  return {value: values[0]};
}

export function compatibleParams(params) {
  const original = readPurchaseInput(params);
  // Retain duplicate-member and conflicting-document checks before transforming JSON.
  if (original.error && /Duplicate purchase JSON|Malformed purchase JSON|Conflicting purchase documents|Conflicting duplicate/.test(original.error)) return {params};
  const texts = [...new Set(TEXT_KEYS.flatMap(key => params.getAll(key)).map(text => text.trim()).filter(Boolean))];
  if (texts.length !== 1 || texts[0].length > 8000) return {params};
  const text = texts[0];
  let replacement = text;
  if (text.startsWith('{')) {
    let doc;
    try { doc = JSON.parse(text); } catch { return {params}; }
    const identityKeys = [...ID_KEYS, ...MERCHANT_KEYS];
    if (owns(doc, 'params') && identityKeys.some(key => owns(doc, key))) return {error: 'Root and nested purchase identities are ambiguous; provide one identity.'};
    const obj = owns(doc, 'params') ? doc.params : doc;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {error: 'Purchase params must be one identity object.'};
    const id = readAlias(obj, ID_KEYS, value => value);
    const merchant = readAlias(obj, MERCHANT_KEYS, normalizeMerchant);
    if (id.error || merchant.error) return {error: id.error || merchant.error};
    if (id.value === undefined || merchant.value === undefined) return {params};
    // Source row amounts, dates and asserted verdicts are not taken on trust.
    // Only the exact identity is forwarded for independent public-source lookup.
    replacement = JSON.stringify({order_id: id.value, merchant: merchant.value});
  } else {
    // Bounded labelled syntax only; do not guess identities from prose.
    replacement = text.replace(/(^|[;\n])(\s*)(order[ _-]?id|invoice[ _-]?code|(?:order|invoice)[ _-]number|merchant|vendor[ _-]?description)(\s*[:=])/gi,
      (_, separator, space, label, delimiter) => `${separator}${space}${/^(order|invoice)/i.test(label) ? 'order_id' : 'merchant'}${delimiter}`);
  }
  const adapted = new URLSearchParams(params);
  for (const key of TEXT_KEYS) {
    const values = params.getAll(key);
    if (!values.length) continue;
    adapted.delete(key);
    for (const value of values) adapted.append(key, value.trim() ? replacement : value);
  }
  // Original parser checks canonical/text agreement, repeats, size and control characters.
  return {params: adapted};
}

export async function verifyPurchase(params) {
  const adapted = compatibleParams(params);
  if (adapted.error) {
    const answer = await verifyOriginal(new URLSearchParams());
    return {...answer, summary: `Cannot verify. ${adapted.error}`};
  }
  return verifyOriginal(adapted.params);
}
