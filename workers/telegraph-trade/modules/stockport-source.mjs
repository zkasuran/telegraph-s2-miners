// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Source-scoped positive witness; all facts are compiled from official OGL-v3 files.
import { archive } from './stockport-archive.mjs';

const normalize = value => value.normalize('NFKC').toUpperCase().replace(/\s+/gu, ' ').trim();

export function publishedStockportPO(input, arithmeticChecks) {
  const record = Object.hasOwn(archive.records, input.po_number) ? archive.records[input.po_number] : null;
  if (!record) return null;
  const wanted = normalize(input.vendor);
  const matched = wanted === normalize(record.vendor) || Boolean(input.document &&
    !input.document.startsWith('{') && input.vendor.endsWith('.') &&
    normalize(input.vendor.slice(0, -1)) === normalize(record.vendor));
  // A different vendor/absent row is not a global negative; retain other issuers' lookup.
  if (!matched) return null;
  const source = archive.publications[record.quarter];
  const ar = input.document ? arithmeticChecks(input.document) : { checks: [], issues: [] };
  return {
    intent: 'PURCHASE_ORDER_VERIFY_GENERAL', po_number: record.po_number,
    requested_vendor: input.vendor, vendor: record.vendor, verified: true,
    exists_in_registry: true, status: 'matched_published_public_record',
    verdict: ar.issues.length ? 'Discrepancy found' : 'Verified',
    summary: `Verified published public-record match. Stockport Council recorded purchase order ${record.po_number} for ${record.vendor} on ${record.order_date}. This verifies the published PO/vendor identity in its ${source.period} purchase-orders-over-GBP-5000 publication, not current status, approval authority, delivery or payment.` +
      (ar.issues.length ? ` Supplied-document arithmetic discrepancies: ${ar.issues.join('; ')}.` : ''),
    amount: null, currency: 'GBP', order_date: record.order_date, supplier_id: record.vendor_id,
    published_net_line_items: record.published_net_line_items,
    published_net_line_items_basis: 'Net line values as published in the dated transparency file. Not a grand, gross or current purchase-order total. No tax, shipping, payment or line completeness is inferred.',
    checks_passed: ['Exact PO number and full vendor name match the official Stockport Council publication', ...ar.checks],
    discrepancies: ar.issues,
    arithmetic_consistent: ar.issues.length ? false : ar.checks.length ? true : null,
    document_arithmetic: input.document ? { amounts: ar.amounts || {}, lines: ar.lines || 0,
      unperformed_checks: ar.unperformed_checks || [],
      basis: 'Supplied figures; exact base-10 arithmetic. Arithmetic is not an existence or authenticity witness.' } : null,
    verification_scope: `Stockport Council published corporate PO/vendor identities, ${source.period} only`,
    answered_from: 'public_registry_snapshot', source_url: source.source_url,
    sources: [source.source_url, source.corroborating_url].filter((value,index,list) => value && list.indexOf(value) === index),
    source_sha256: source.source_sha256, source_observed_at: source.source_observed_at,
    source_period: source.period,
    attribution: `${archive.publisher}. ${archive.attribution}`, license_url: archive.license_url,
    as_of: new Date().toISOString()
  };
}
