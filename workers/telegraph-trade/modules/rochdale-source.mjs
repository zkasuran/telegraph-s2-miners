// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts are deterministic transcriptions of the official, OGL-v3 CSV snapshot.
import { archive } from './rochdale-archive.mjs';

const normalize = value => value.normalize('NFKC').toUpperCase().replace(/\s+/gu, ' ').trim();

export function historicalPO(input, arithmeticChecks) {
  // Absence, a different supplier, or another issuer is not a global negative.
  // This is a positive-only, source-labelled historical witness.
  const record = Object.hasOwn(archive.records, input.po_number) ? archive.records[input.po_number] : null;
  if (!record) return null;
  const wanted = normalize(input.vendor);
  // A final prose full stop is a delimiter, never part of JSON string parsing.
  const matched = wanted === normalize(record.vendor) || Boolean(input.document &&
    !input.document.startsWith('{') && input.vendor.endsWith('.') &&
    normalize(input.vendor.slice(0, -1)) === normalize(record.vendor));
  if (!matched) return null;
  const ar = input.document ? arithmeticChecks(input.document) : { checks: [], issues: [] };
  return {
    intent: 'PURCHASE_ORDER_VERIFY_GENERAL', po_number: record.po_number,
    requested_vendor: input.vendor, vendor: record.vendor, verified: true,
    status: 'matched_historical_public_record', verdict: ar.issues.length ? 'Discrepancy found' : 'Verified',
    summary: `Verified historical public-record match. Rochdale Borough Council recorded purchase order ${record.po_number} for ${record.vendor} on ${record.order_date}. This establishes the published PO/vendor identity in the April–June 2015 list, not current status, approval authority, delivery or payment.` +
      (ar.issues.length ? ` Supplied-document arithmetic discrepancies: ${ar.issues.join('; ')}.` : ''),
    amount: null, recorded_amount: record.recorded_amount, recorded_amount_basis: 'Historical CSV Total_Value; not a current purchase-order total',
    currency: record.currency, order_date: record.order_date,
    checks_passed: ['Exact PO number and full vendor name match the official historical list', ...ar.checks],
    discrepancies: ar.issues, arithmetic_consistent: ar.issues.length ? false : ar.checks.length ? true : null,
    verification_scope: 'Rochdale Borough Council published corporate PO/vendor identities, April–June 2015 only',
    answered_from: 'public_registry_snapshot', source_url: archive.source_url,
    sources: [archive.source_url, archive.alternate_document_url],
    source_sha256: archive.source_sha256, source_observed_at: archive.source_observed_at,
    source_period: archive.period, csv_line: record.csv_line,
    attribution: `${archive.publisher}. ${archive.attribution}`, license_url: archive.license_url,
    as_of: new Date().toISOString()
  };
}
