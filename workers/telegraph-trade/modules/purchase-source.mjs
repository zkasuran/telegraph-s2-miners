// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Fresh whole-source evidence is preferred; the audited verifier is unchanged.
import {readPurchaseInput, evaluateRecords, verifyPurchase as originalVerify} from './purchase-source-g6-original.mjs';
import {freshRecords} from './purchase-cache.mjs';
export {readPurchaseInput, evaluateRecords, registryURL, REGISTRY, TERMS, DISCLAIMER} from './purchase-source-g6-original.mjs';

export async function verifyPurchase(params) {
  const input = readPurchaseInput(params);
  if (input.error) return originalVerify(params);
  const data = await freshRecords(input.order_id);
  if (data?.incomplete_identity) {
    const answer = await originalVerify(new URLSearchParams());
    return {...answer, order_id: input.order_id, merchant: input.merchant,
            summary: 'Cannot verify. The latest published invoice has incomplete vendor identity; confirmation is not established.',
            sources: [data.source_url], source_url: data.source_url, source_observed_at: data.source_observed_at,
            source_sha256: data.source_sha256, cache_hit: true, evidence_mode: data.evidence_mode,
            snapshot_max_age_seconds: data.snapshot_max_age_seconds, record_count: data.rows.length};
  }
  // A complete newer publication's absence must not resurrect an older row.
  return data ? evaluateRecords(input, data) : originalVerify(params);
}
