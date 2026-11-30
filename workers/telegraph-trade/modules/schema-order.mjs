// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Schema vocabulary comes from schema.org (CC BY-SA 3.0); Gmail Order profile
// from Google Developers (CC BY 4.0). This implementation is independently written.
// Supplied documents are claims, never evidence of purchase existence or payment.
const owns = (obj, key) => Object.hasOwn(obj, key);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const merchantKey = value => value.toUpperCase().replace(/\s+/gu, ' ').trim();
const identityKeys = ['order_id', 'invoice_code', 'orderNumber', 'merchant', 'vendor_description', 'seller'];
const orderType = value => {
  // JSON-LD can express one type as an array. Retain the one-type identity
  // boundary; no context resolution, mixed types or node selection.
  const type = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return ['Order', 'http://schema.org/Order', 'https://schema.org/Order'].includes(type);
};

function string(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 256 && !/[\u0000-\u001f\u007f]/u.test(value) ? value.trim() : null;
}

function aliases(obj, keys, convert, normalize = value => value) {
  const present = keys.filter(key => owns(obj, key));
  const values = present.map(key => convert(obj[key]));
  if (values.some(value => value === null)) return {error: 'Schema Order identity fields must contain one bounded string or named merchant.'};
  if (new Set(values.map(normalize)).size > 1) return {error: 'Schema Order identity aliases conflict.'};
  return {value: values[0] ?? null};
}

function namedMerchant(value) {
  if (typeof value === 'string') return string(value);
  return object(value) && owns(value, 'name') ? string(value.name) : null;
}

function amount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  // Exact decimal, no rounding, grouping separators, currency symbols or units.
  if (!/^\d+(?:\.\d{1,6})?$/u.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const micros = BigInt(whole) * 1000000n + BigInt(fraction.padEnd(6, '0'));
  if (micros > 1000000000000000000n) return null;
  return {value: Number(text), decimal: BigInt(whole).toString() + (fraction ? '.' + fraction : '')};
}

function reportedFields(obj, id, merchant) {
  const warnings = [];
  const status = owns(obj, 'orderStatus') ? string(obj.orderStatus) : null;
  if (owns(obj, 'orderStatus') && status === null) warnings.push('orderStatus is not one bounded string.');
  const parsedAmount = owns(obj, 'price') ? amount(obj.price) : null;
  if (owns(obj, 'price') && parsedAmount === null) warnings.push('Order price is not a nonnegative bounded decimal with at most six fractional digits.');
  const currency = typeof obj.priceCurrency === 'string' && /^[A-Za-z]{3}$/u.test(obj.priceCurrency.trim()) ? obj.priceCurrency.trim().toUpperCase() : null;
  if (owns(obj, 'priceCurrency') && currency === null) warnings.push('priceCurrency is not a three-letter currency code.');
  // Do not infer total or status from acceptedOffer, OrderItem, Invoice payment,
  // tax, delivery charges, quantities, URLs or caller-supplied verified flags.
  return {order_id: id, merchant, status, amount: parsedAmount?.value ?? null,
          amount_decimal: parsedAmount?.decimal ?? null, currency,
          provenance: 'input_document', independently_verified: false,
          scope: 'Normalized supplied Order fields only; not proof of purchase, status or order total.',
          ...(warnings.length ? {warnings} : {})};
}

export function normalizeSchemaOrder(document) {
  if (!object(document)) return {handled: false};
  let obj = document;
  if (owns(obj, 'params')) {
    if (identityKeys.some(key => owns(obj, key))) return {handled: true, error: 'Root and nested purchase identities are ambiguous; provide one identity.'};
    obj = obj.params;
  }
  if (object(obj) && owns(obj, '@graph')) {
    if (identityKeys.some(key => owns(obj, key)) || !Array.isArray(obj['@graph']) || obj['@graph'].length !== 1) return {handled: true, error: 'A single unambiguous Schema Order object is required.'};
    obj = obj['@graph'][0];
  }
  if (!object(obj) || !orderType(obj['@type'])) return {handled: false};
  const id = aliases(obj, ['order_id', 'invoice_code', 'orderNumber'], string);
  const merchant = aliases(obj, ['merchant', 'vendor_description', 'seller'], namedMerchant, merchantKey);
  if (id.error || merchant.error) return {handled: true, error: id.error || merchant.error};
  const reported_order = reportedFields(obj, id.value, merchant.value);
  if (!id.value || !merchant.value) return {handled: true, reported_order, error: 'A Schema Order needs an orderNumber and a full named merchant for external lookup. Item identifiers and invoice broker names are not order identities.'};
  return {handled: true, identity: {order_id: id.value, merchant: merchant.value}, reported_order};
}

export function unwrapJSONLD(text) {
  // Accept only a whole single JSON-LD script. Never parse arbitrary HTML, fetch
  // a remote context, follow @id links or select a convenient embedded order.
  const match = text.match(/^<script\s+type\s*=\s*["']application\/ld\+json["']\s*>\s*([\s\S]*?)\s*<\/script>$/iu);
  return match ? match[1] : text;
}
