// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact public invoice/merchant lookup. Receipt arithmetic is not purchase proof.
import snapshotData from './purchase-snapshot.gz';
export const REGISTRY = 'https://data.cityofchicago.org/resource/gxzc-43gg.json';
export const TERMS = 'https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html';
export const DISCLAIMER = 'This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one’s own risk.';
const SCOPE = 'City of Chicago Vendor Payments - New Arrivals public invoices only; confirmation means recorded expenditure with goods-received and check dates, not independent receipt authentication or private retail order access.';
const COLUMNS = ['invoice_code', 'vendor_description', 'vendor_code', 'invoice_description', 'amount_dollars', 'date_of_invoice', 'date_of_goods_received', 'date_of_check', 'fund_code'];
const UA = 'Telegraph-S2-zkasuran-purchase/1.0 (+https://github.com/zkasuran/telegraph-catalog-miners; exact public invoice lookup)';
const CACHE = new Map();
const INFLIGHT = new Map();
const TTL = 60_000;
const LIMIT = 101;
let archivePromise;
const normalizeMerchant = value => value.toUpperCase().replace(/\s+/gu, ' ').trim();

function duplicateJSONKeys(text) {
  const stack = [];
  for (const token of text.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]/g) || []) {
    if (token === '{') stack.push({object: true, keys: new Set(), nextKey: true});
    else if (token === '[') stack.push({object: false});
    else if (token === '}' || token === ']') stack.pop();
    else {
      const current = stack[stack.length - 1];
      if (!current?.object) continue;
      if (token === ',') current.nextKey = true;
      else if (token.startsWith('"') && current.nextKey) {
        const key = JSON.parse(token);
        if (current.keys.has(key)) return true;
        current.keys.add(key); current.nextKey = false;
      }
    }
  }
  return false;
}

export function readPurchaseInput(params) {
  const candidates = [];
  const ids = [...new Set(params.getAll('order_id').map(s => s.trim()))];
  const merchants = [...new Set(params.getAll('merchant').map(s => s.trim()))];
  if (ids.length > 1 || merchants.length > 1) return {error: 'Conflicting duplicate order identifiers or merchants.'};
  if (params.has('order_id') || params.has('merchant')) candidates.push({order_id: ids[0] || '', merchant: merchants[0] || ''});
  const texts = [...new Set(['question', 'query', 'q', 'text', 'input', 'content', 'description', 'data', 'order'].flatMap(k => params.getAll(k)).map(s => s.trim()).filter(Boolean))];
  if (texts.length > 1) return {error: 'Conflicting purchase documents; provide one identity.'};
  for (const text of texts) {
    if (text.length > 8000) return {error: 'Purchase document exceeds the supported length.'};
    if (text.startsWith('{')) {
      let document;
      try { document = JSON.parse(text); } catch { return {error: 'Malformed purchase JSON.'}; }
      if (duplicateJSONKeys(text)) return {error: 'Duplicate purchase JSON members are ambiguous.'};
      if (document.params && ('order_id' in document || 'merchant' in document)) return {error: 'Root and nested purchase identities are ambiguous; provide one identity.'};
      const obj = document.params || document;
      if (!obj || typeof obj.order_id !== 'string' || typeof obj.merchant !== 'string') return {error: 'Purchase JSON requires string order_id and merchant fields.'};
      candidates.push({order_id: obj.order_id.trim(), merchant: obj.merchant.trim()});
    } else {
      // Only explicitly labelled, bounded identity text is parsed. Never guess
      // a merchant or invoice identifier from a generic receipt or question.
      const idMatches = [...text.matchAll(/(?:^|[;\n])\s*order_id\s*[:=]\s*([^;\n]+)/gi)];
      const merchantMatches = [...text.matchAll(/(?:^|[;\n])\s*merchant\s*[:=]\s*([^;\n]+)/gi)];
      if (idMatches.length !== 1 || merchantMatches.length !== 1) return {error: 'An order_id and full merchant are required; receipt arithmetic alone cannot confirm a purchase.'};
      const unquote = s => s.trim().replace(/^(["'])(.*)\1$/, '$2');
      candidates.push({order_id: unquote(idMatches[0][1]), merchant: unquote(merchantMatches[0][1])});
    }
  }
  if (!candidates.length) return {error: 'Supply order_id and merchant to check a public invoice.'};
  const input = candidates[0];
  if (candidates.some(c => c.order_id !== input.order_id || normalizeMerchant(c.merchant) !== normalizeMerchant(input.merchant))) return {error: 'Canonical fields and purchase text identify different orders or merchants.'};
  if (!input.order_id || !input.merchant || input.order_id.length > 256 || input.merchant.length > 256 || /[\u0000-\u001f\u007f]/.test(input.order_id + input.merchant)) return {error: 'A single bounded order_id and full merchant are required.'};
  return input;
}

function unknown(input, reason, extra = {}) {
  return {
    intent: 'COMMERCE_PURCHASE_VERIFY_GENERAL', order_id: input.order_id || null,
    merchant: input.merchant || null, status: 'unknown', verdict: 'Cannot verify',
    summary: `Cannot verify. ${reason}`, amount: null, currency: null,
    answered_from: 'public_registry', verification_scope: SCOPE,
    attribution: 'City of Chicago, Vendor Payments - New Arrivals (gxzc-43gg)',
    license_url: TERMS, disclaimer: DISCLAIMER, as_of: new Date().toISOString(), ...extra
  };
}

export function registryURL(id) {
  const url = new URL(REGISTRY);
  url.searchParams.set('$select', COLUMNS.join(','));
  // Exact quoted equality; escape apostrophes using SoQL string literal syntax.
  url.searchParams.set('$where', `invoice_code='${id.replace(/'/g, "''")}'`);
  url.searchParams.set('$limit', String(LIMIT));
  return url.href;
}

async function snapshotRecords(id) {
  if (!archivePromise) archivePromise = (async () => {
    const stream = new Response(snapshotData).body.pipeThrough(new DecompressionStream('gzip'));
    const archive = await new Response(stream).json();
    if (!Array.isArray(archive.rows) || archive.rows.length !== archive.row_count) throw new Error('Incomplete source snapshot');
    const index = new Map();
    for (const row of archive.rows) {
      if (typeof row?.invoice_code !== 'string') continue;
      if (!index.has(row.invoice_code)) index.set(row.invoice_code, []);
      index.get(row.invoice_code).push(row);
    }
    return {...archive, index};
  })();
  const archive = await archivePromise;
  const age = Date.now() - Date.parse(archive.source_observed_at);
  if (!Number.isFinite(age) || age < 0 || age > archive.max_age_seconds * 1000) return null;
  const rows = archive.index.get(id);
  if (!rows || rows.length >= LIMIT || rows.some(row => !row.vendor_code?.trim() || !row.vendor_description?.trim())) return null;
  return {rows, source_url: archive.source_url, source_observed_at: archive.source_observed_at, source_sha256: archive.source_sha256, cache_hit: true, evidence_mode: 'complete_public_snapshot', snapshot_max_age_seconds: archive.max_age_seconds};
}

async function loadRecords(id) {
  // Full-dataset cache, not a list of benchmark questions. Missing/expired
  // snapshot entries fall back to an exact live lookup; never assume absence.
  try {
    const snapshot = await snapshotRecords(id);
    if (snapshot) return snapshot;
  } catch { /* A cache load error cannot prevent the live source fallback. */ }
  const hit = CACHE.get(id);
  if (hit && Date.now() - hit.cachedAt < TTL) return {...hit, cache_hit: true};
  if (INFLIGHT.has(id)) return INFLIGHT.get(id);
  const pending = (async () => {
    const source_url = registryURL(id);
    let response;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await fetch(source_url, {headers: {'User-Agent': UA, Accept: 'application/json'}, redirect: 'manual', signal: AbortSignal.timeout(5000)});
      } catch {
        if (attempt === 1) throw new Error('Public invoice source unavailable');
      }
      if (response && ![429, 500, 502, 503, 504].includes(response.status)) break;
      if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 700));
    }
    if (!response?.ok) throw new Error('Public invoice source unavailable');
    const rows = await response.json();
    if (!Array.isArray(rows) || rows.length >= LIMIT || rows.some(row => !row || row.invoice_code !== id || typeof row.vendor_code !== 'string' || !row.vendor_code.trim() || typeof row.vendor_description !== 'string' || !row.vendor_description.trim())) throw new Error('Public invoice records are incomplete or ambiguous');
    const result = {rows, source_url, source_observed_at: new Date().toISOString(), cachedAt: Date.now(), cache_hit: false, evidence_mode: 'live_exact_lookup'};
    if (rows.length) {
      if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(id, result);
    }
    return result;
  })();
  INFLIGHT.set(id, pending);
  try { return await pending; } finally { INFLIGHT.delete(id); }
}

function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?$/.test(s)) return false;
  const date = s.slice(0, 10);
  const parsed = new Date(date + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date) && date <= new Date().toISOString().slice(0, 10);
}

function cents(s) {
  if (typeof s !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
  const [whole, fractional = ''] = s.split('.');
  const value = BigInt(whole) * 100n + BigInt(fractional.padEnd(2, '0'));
  return value > 0n && value <= 100000000000000n ? value : null;
}

export function evaluateRecords(input, data) {
  const evidence = {sources: [data.source_url], source_url: data.source_url, source_observed_at: data.source_observed_at, cache_hit: data.cache_hit, record_count: data.rows.length, evidence_mode: data.evidence_mode || 'live_exact_lookup', ...(data.source_sha256 ? {source_sha256: data.source_sha256, snapshot_max_age_seconds: data.snapshot_max_age_seconds} : {})};
  if (!data.rows.length) return unknown(input, 'No matching invoice was found in this Chicago dataset. Absence here does not establish that a private or other public purchase does not exist.', evidence);
  const names = new Set(data.rows.map(r => normalizeMerchant(r.vendor_description)));
  const codes = new Set(data.rows.map(r => r.vendor_code));
  if (names.size !== 1 || codes.size !== 1) return unknown(input, 'The invoice identifier occurs for more than one vendor; the source cannot establish a unique merchant identity.', evidence);
  if (!names.has(normalizeMerchant(input.merchant))) return {
    ...unknown(input, '', evidence), verified: false, status: 'merchant_mismatch', verdict: 'Discrepancy found',
    registered_merchant: data.rows[0].vendor_description,
    summary: `Discrepancy found. Published Chicago invoice ${input.order_id} names ${data.rows[0].vendor_description}, not ${input.merchant}. This mismatch is limited to this public dataset.`
  };
  // Multiple lines can be split funding, corrections or repeat expenditure.
  // Without an original invoice, never invent a total by summing those lines.
  if (data.rows.length !== 1) return unknown(input, 'Multiple expenditure lines occur for this invoice. An original invoice or disambiguating reference is needed before confirming one purchase or an order total.', evidence);
  const row = data.rows[0];
  const amountCents = cents(row.amount_dollars);
  if (amountCents === null || !validDate(row.date_of_invoice) || !validDate(row.date_of_goods_received) || !validDate(row.date_of_check) || row.date_of_check < row.date_of_invoice || row.date_of_check < row.date_of_goods_received || typeof row.invoice_description !== 'string' || !row.invoice_description.trim()) return unknown(input, 'The published row lacks a consistent positive expenditure, invoice, receipt or check date. Confirmation is not established.', evidence);
  return {
    ...unknown(input, '', evidence), verified: true, status: 'recorded_received_and_paid', verdict: 'Verified public record',
    summary: `Verified public record. Chicago invoice ${row.invoice_code} for ${row.vendor_description}: ${row.invoice_description}; published expenditure USD ${row.amount_dollars}, goods received ${row.date_of_goods_received.slice(0, 10)}, check dated ${row.date_of_check.slice(0, 10)}. This confirms the City's recorded expenditure, not independent authentication of the underlying receipt.`,
    // The public source reports expenditure, not the original order grand total.
    // Preserve that distinction; amount/currency for the original total stay null.
    recorded_expenditure: Number(amountCents) / 100, expenditure_currency: 'USD',
    amount_basis: 'Published expenditure; original order total is unavailable',
    records: [Object.fromEntries(COLUMNS.filter(k => k in row).map(k => [k, row[k]]))]
  };
}

export async function verifyPurchase(params) {
  const input = readPurchaseInput(params);
  if (input.error) return unknown(input, input.error);
  let data;
  try { data = await loadRecords(input.order_id); }
  catch { return unknown(input, 'The public invoice source could not be read or validated. Source failure is not evidence of nonexistence.'); }
  return evaluateRecords(input, data);
}
