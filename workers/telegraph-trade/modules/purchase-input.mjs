// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Overlay on the downloaded parser; unchanged inputs keep the previous verifier.
import {verifyPurchase as previousVerify, compatibleParams as previousCompatible} from './purchase-input-original.mjs';
import {readPurchaseInput} from './purchase-source.mjs';
import {normalizeSchemaOrder, unwrapJSONLD} from './schema-order.mjs';

const TEXT_KEYS = ['question', 'query', 'q', 'text', 'input', 'content', 'description', 'data', 'order'];
// The public Chicago export only supplies an identity to the same source verifier.
const EXPORT_FIELDS = new Set(['invoice_code','vendor_description','vendor_code','invoice_description',
  'amount_dollars','date_of_invoice','date_of_goods_received','date_of_check','fund_code',
  'fund_description','fund_grouped_','fund_type_description']);
const merchantKey = value => value.toUpperCase().replace(/\s+/gu, ' ').trim();

function publisherQuery(params) {
  if (!params.has('invoice_code') && !params.has('vendor_description')) return {params};
  const pair = (id, merchant) => {
    const ids = params.getAll(id), merchants = params.getAll(merchant);
    if (ids.length !== 1 || merchants.length !== 1 || !ids[0].trim() || !merchants[0].trim()) return null;
    return [ids[0].trim(), merchants[0].trim()];
  };
  const publisher = pair('invoice_code', 'vendor_description');
  if (!publisher) return {error: 'Provide one complete invoice_code and vendor_description pair.'};
  const result = new URLSearchParams(params);
  if (params.has('order_id') || params.has('merchant')) {
    const canonical = pair('order_id', 'merchant');
    if (!canonical || canonical[0] !== publisher[0] || merchantKey(canonical[1]) !== merchantKey(publisher[1]))
      return {error: 'Canonical and publisher fields do not establish one purchase identity.'};
  } else {
    result.set('order_id', publisher[0]);
    result.set('merchant', publisher[1]);
  }
  result.delete('invoice_code');
  result.delete('vendor_description');
  return {params: result};
}

function replaceText(params, replacement) {
  const adapted = new URLSearchParams(params);
  for (const key of TEXT_KEYS) {
    if (!params.has(key)) continue;
    adapted.delete(key);
    for (const value of params.getAll(key)) adapted.append(key, value.trim() ? replacement : value);
  }
  return adapted;
}

export function compatibleParams(params) {
  const query = publisherQuery(params);
  if (query.error) return query;
  params = query.params;
  const texts = [...new Set(TEXT_KEYS.flatMap(key => params.getAll(key)).map(text => text.trim()).filter(Boolean))];
  if (texts.length !== 1 || texts[0].length > 8000) return previousCompatible(params);
  if (texts[0].startsWith('[')) {
    // Check the original object text before JSON.parse can discard duplicate keys.
    // A second array element cannot be parsed as a single complete JSON object.
    const recordText = /^\[\s*(\{[\s\S]*\})\s*\]$/.exec(texts[0])?.[1];
    if (!recordText) return {error: 'Supply one flat public expenditure record.'};
    const guard = readPurchaseInput(new URLSearchParams({question: recordText}));
    if (guard.error && /Duplicate purchase JSON|Malformed purchase JSON/u.test(guard.error)) return {error: guard.error};
    const row = JSON.parse(recordText);
    if (Object.entries(row).some(([key, value]) => !EXPORT_FIELDS.has(key) ||
        (value !== null && typeof value !== 'string' && typeof value !== 'number')) ||
        typeof row.invoice_code !== 'string' || !row.invoice_code.trim() ||
        typeof row.vendor_description !== 'string' || !row.vendor_description.trim())
      return {error: 'Supply one flat public expenditure record with an invoice code and vendor.'};
    return previousCompatible(replaceText(params, recordText));
  }
  const text = unwrapJSONLD(texts[0]);
  if (!text.startsWith('{')) return previousCompatible(params);
  // Reuse the deployed duplicate-member check before JSON.parse can erase it.
  const guard = readPurchaseInput(new URLSearchParams({question: text}));
  if (guard.error && /Duplicate purchase JSON|Malformed purchase JSON/u.test(guard.error)) return {error: guard.error};
  let document;
  try { document = JSON.parse(text); } catch { return {error: 'Malformed purchase JSON.'}; }
  const normalized = normalizeSchemaOrder(document);
  if (!normalized.handled) return previousCompatible(params);
  if (normalized.error) return {error: normalized.error, reported_order: normalized.reported_order};
  const adapted = replaceText(params, JSON.stringify(normalized.identity));
  // Original canonical/text conflict, duplicate-query and length checks remain
  // authoritative. A conflicting canonical field must not select another order.
  const identity = readPurchaseInput(adapted);
  if (identity.error) return {error: identity.error};
  return {params: adapted, reported_order: normalized.reported_order};
}

export async function verifyPurchase(params) {
  const adapted = compatibleParams(params);
  const answer = await previousVerify(adapted.error ? new URLSearchParams() : adapted.params);
  if (adapted.error) answer.summary = `Cannot verify. ${adapted.error}`;
  return adapted.reported_order ? {...answer, reported_order: adapted.reported_order} : answer;
}
