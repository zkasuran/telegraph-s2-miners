import { historicalPO } from './rochdale-source.mjs';
import { publishedStockportPO } from './stockport-source.mjs';
import { publishedDBMPO } from './dbm-source.mjs';
import { arithmeticChecks as exactArithmetic, equalDecimal } from './po-arithmetic.mjs';
import { readRegistryCache, writeRegistryCache, REGISTRY_TTL_MS } from './po-cache.mjs';
import { readPOUBLReference } from './po-ubl.mjs';
// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Public-source PO identity checks. No generated facts, labels or probabilities.
export const REGISTRY = 'https://data.cityofchicago.org/resource/rsxa-ify5.json';
export const TERMS = 'https://www.chicago.gov/city/en/narr/foia/data_disclaimer.html';
export const DISCLAIMER = 'This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one’s own risk.';
const UA = 'Telegraph-S2-zkasuran-PO/1.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public PO registry lookup)';
const COLUMNS = ['purchase_order_contract_number', 'vendor_name', 'vendor_id', 'revision_number', 'award_amount', 'contract_type', 'approval_date', 'start_date', 'end_date', 'purchase_order_description'];
const CACHE = new Map();
const INFLIGHT = new Map();
const TTL_MS = REGISTRY_TTL_MS;
// Keep the original full primary attempt, then permit one independently bounded
// official field-equality retry. The complete source wait remains below the
// node/guard's 25-second HTTP deadline. No stale/partial data becomes evidence.
const SOURCE_BUDGET_MS = 19_700;
const PRIMARY_ATTEMPT_MS = 10_700;
const LIMIT = 501;

function normalizedVendor(value) {
  return value.normalize('NFKC').toUpperCase().replace(/\s+/gu, ' ').trim();
}

// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Build-time replacement for the deployed PO input parser. No invented identities.
function duplicateJSONMembers(document) {
  // Called only after JSON.parse succeeds. Tokenize whole strings so punctuation
  // and apparent keys inside string values cannot alter the object stack.
  const stack = [];
  for (const token of document.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]/g) || []) {
    if (token === '{') stack.push({ object: true, keys: new Set(), nextKey: true });
    else if (token === '[') stack.push({ object: false });
    else if (token === '}' || token === ']') stack.pop();
    else {
      const current = stack[stack.length - 1];
      if (!current?.object) continue;
      if (token === ',') current.nextKey = true;
      else if (token.startsWith('"') && current.nextKey) {
        const key = JSON.parse(token); // Includes JSON Unicode-escaped key names.
        if (current.keys.has(key)) return true;
        current.keys.add(key);
        current.nextKey = false;
      }
    }
  }
  return false;
}

function ambiguousInput(reason) {
  return { po_number: '', vendor: '', document: '', error: reason };
}

function sameIdentityField(key, left, right) {
  return key === 'vendor' ? normalizedVendor(left) === normalizedVendor(right) : left.trim() === right.trim();
}

export function readPOInput(params) {
  const documents = new Set(['question', 'query', 'q', 'text', 'input', 'content', 'description', 'data']
    .flatMap(key => params.getAll(key)).map(value => value.trim()).filter(Boolean));
  if (documents.size > 1) {
    return { po_number: '', vendor: '', document: '', error: 'Conflicting purchase-order text parameters were supplied. Provide one unambiguous document.' };
  }
  const document = [...documents][0] || '';
  const legacy = readPODocument(document);
  if (legacy.error) return legacy;
  if (params.has('po_number') || params.has('vendor')) {
    const numbers = new Set(params.getAll('po_number').map(value => value.trim()));
    const vendors = new Set(params.getAll('vendor').map(value => value.trim()));
    if (numbers.size > 1 || vendors.size > 1) {
      return ambiguousInput('Conflicting duplicate PO numbers or vendors were supplied. Provide one unambiguous PO/vendor identity.');
    }
    const canonical = { po_number: [...numbers][0] || '', vendor: [...vendors][0] || '', document,
      ...(legacy.issuer ? {issuer:legacy.issuer} : {}) };
    if (document.startsWith('<')) {
      let reference;
      try { reference = readPOUBLReference(document); }
      catch {
        return {...canonical, error:'The supplied UBL document reference cannot be read unambiguously. No PO/document match is verified.'};
      }
      if (reference && canonical.po_number) {
        const matches = reference.order_id === null ? null : reference.order_id === canonical.po_number;
        const document_reference_check = {requested_po_number:canonical.po_number,
          supplied_order_id:reference.order_id, matches,
          basis:'Exact direct UBL Order/cbc:ID comparison only; not authenticity or issuer verification'};
        if (!matches) {
          return {...canonical, document_reference_check, error:reference.order_id
            ? `Canonical PO number ${canonical.po_number} conflicts with supplied UBL Order ID ${reference.order_id}. Provide one unambiguous PO/document identity.`
             : 'The supplied UBL Order has no direct document ID. No PO/document match is verified.'};
         }
        const supplied_seller_names = reference.seller_names || [];
        const vendor_matches = canonical.vendor && supplied_seller_names.length
          ? supplied_seller_names.some(name => normalizedVendor(name.value) === normalizedVendor(canonical.vendor)) : null;
        canonical.document_reference_check = {...document_reference_check,
          requested_vendor:canonical.vendor || null, supplied_seller_names, vendor_matches,
          identity_matches:vendor_matches === null ? null : matches && vendor_matches,
          basis:'Exact direct UBL Order/cbc:ID and direct SellerSupplierParty/Party name comparison. Seller names match after case/whitespace normalization; no fuzzy match. Supplied-document concordance only, not PO existence, authenticity or issuer verification.'};
        if (vendor_matches === false) {
          return {...canonical, document_vendor_conflict:true,
            error:'The requested vendor does not match any direct seller name in the supplied UBL Order. The supplied document and canonical vendor conflict; no PO existence or authenticity is established.'};
        }
      }
    }
    for (const key of ['po_number', 'vendor']) {
      // Canonical and labelled/document identities must agree. Preserve canonical
      // completeness rules: a partial canonical pair is not filled from prose.
      if (!canonical[key] || !legacy[key]) continue;
       const prosePeriod = key === 'vendor' && legacy.document && !legacy.document.startsWith('{') && legacy[key].endsWith('.') &&
        sameIdentityField(key, canonical[key], legacy[key].slice(0, -1));
      if (!sameIdentityField(key, canonical[key], legacy[key]) && !prosePeriod) {
        return ambiguousInput('Canonical parameters conflict with the supplied PO document. Provide one unambiguous PO/vendor identity.');
      }
    }
    return canonical;
  }
  return legacy;
}

function readPODocument(document) {
  // XML text is data, not labelled identity prose. Arithmetic extraction never
  // turns a sample header, note or line ID into a public-registry lookup key.
  if (document.startsWith('<')) return {po_number:'', vendor:'', document};
  // JSON must have a single interpretation: JSON.parse alone silently overwrites
  // duplicate object members. Reject duplicates before trusting its final values.
  if (document.startsWith('{')) {
    let obj;
    try { obj = JSON.parse(document); }
    catch {
      return { po_number: '', vendor: '', document: '', error: 'The purchase-order JSON is malformed. Provide one valid, unambiguous PO/vendor identity.' };
    }
    if (duplicateJSONMembers(document)) {
      return { po_number: '', vendor: '', document: '', error: 'Duplicate JSON members were supplied. Provide one unambiguous PO/vendor identity without duplicate keys.' };
    }
    const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    if (!isObject(obj) || ('params' in obj && !isObject(obj.params))) {
      return ambiguousInput('The purchase-order JSON and its params must be objects.');
    }
    const value = 'params' in obj ? obj.params : obj;
    const levels = value === obj ? [obj] : [obj,value];
    const formats = [['chicago','purchase_order_contract_number','vendor_name'],
      ['stockport','Purchase Order No','Supplier Name'],['dbm','Contract Number','Supplier/Contractor /Consultant']];
    const hasPart = (level,p,v) => Object.hasOwn(level,p) || Object.hasOwn(level,v);
    const declared = formats.filter(([,p,v]) => levels.some(level => hasPart(level,p,v)));
    if (declared.length > 1) return ambiguousInput('Conflicting publisher identity formats.');
    if (declared.length === 1) {
      const [[issuer,p,v]] = declared, pairs = [];
      for (const level of levels) for (const [numberKey,vendorKey] of [[p,v],['po_number','vendor']]) {
        if (!hasPart(level,numberKey,vendorKey)) continue;
        const number = level[numberKey], vendor = level[vendorKey];
        if (typeof number !== 'string' || typeof vendor !== 'string' || !number.trim() || !vendor.trim())
          return ambiguousInput('Provide one complete purchase-order identity per format.');
        pairs.push([number.trim(),vendor.trim()]);
      }
      const [number,vendor] = pairs[0];
      if (!pairs.every(([n,v]) => n === number && sameIdentityField('vendor',v,vendor)))
        return ambiguousInput('The supplied purchase-order identities disagree.');
      if (issuer === 'dbm' && !/^2026-\d{3}$/.test(number))
        return ambiguousInput('The DBM identifier is outside the reviewed register scope.');
      return {po_number:number,vendor,document,issuer};
    }
    if ('params' in obj) {
      for (const key of ['po_number', 'vendor']) {
        if (!(key in obj)) continue;
        if (typeof obj[key] !== 'string' || typeof value[key] !== 'string' ||
            !sameIdentityField(key, obj[key], value[key])) {
          return ambiguousInput('Root and nested JSON PO identities conflict. Provide one unambiguous PO/vendor identity.');
        }
      }
    }
    if (value && typeof value.po_number === 'string' && typeof value.vendor === 'string') {
      return { po_number: value.po_number, vendor: value.vendor, document };
    }
    return { po_number: '', vendor: '', document: '', error: 'The purchase-order JSON requires a string PO number and vendor.' };
  }
  const fields = document.split(/[;\r\n]/).map(x => x.trim()).filter(Boolean);
  const dbmNumber = /^Contract Number\s*:\s*(.+)$/i, dbmVendor = /^Supplier\/Contractor\s*\/Consultant\s*:\s*(.+)$/i;
  if (fields.some(x => /^(?:Contract Number|Supplier\/Contractor\s*\/Consultant)\s*:/i.test(x))) {
    const numbers = fields.map(x => x.match(dbmNumber)).filter(Boolean);
    const vendors = fields.map(x => x.match(dbmVendor)).filter(Boolean);
    if (fields.length !== 2 || numbers.length !== 1 || vendors.length !== 1 || !/^2026-\d{3}$/.test(numbers[0][1]) || !vendors[0][1].trim())
      return ambiguousInput('Provide one complete DBM number and supplier pair.');
    return {po_number:numbers[0][1],vendor:vendors[0][1],document,issuer:'dbm'};
  }
  // Keep the preceding deployed parser's bounded, explicitly labelled prose rules.
  const numbers = new Set([...document.matchAll(/\b(?:po_number|purchase\s+order|PO)(?:\s+(?:number|no\.?))?\s*[:#=]?\s*(?:"([A-Za-z0-9][A-Za-z0-9._/-]{0,127})"|'([A-Za-z0-9][A-Za-z0-9._/-]{0,127})'|([A-Za-z0-9][A-Za-z0-9._/-]{0,127}))(?=\s|[,;]|$)/gi)]
    .map(match => match[1] || match[2] || match[3]));
  const vendorMatches = [...document.matchAll(/\bvendor\s*[:=]\s*([^\n;]+)|\b(?:for\s+vendor|issued\s+to)\s+([^\n;]+)(?=\n|;|$)/gi)];
  const vendors = new Set(vendorMatches.map(match => {
    const value = (match[1] || match[2] || '').trim();
    return ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))
      ? value.slice(1, -1) : value;
  }));
  const vendorLabels = [...document.matchAll(/\b(?:vendor\s*[:=]|for\s+vendor\b|issued\s+to\b)/gi)].length;
  if (numbers.size > 1 || vendors.size > 1 || vendorLabels > vendorMatches.length) {
    return { po_number: '', vendor: '', document: '', error: 'Multiple or conflicting PO numbers or vendors were supplied. Provide one unambiguous PO/vendor identity.' };
  }
  return { po_number: [...numbers][0] || '', vendor: [...vendors][0] || '', document };
}


function documentIdentitySummary(input) {
  const ref = input.document_reference_check;
  if (!ref || ref.matches !== true) return '';
  if (ref.vendor_matches === true) return 'Supplied UBL Order ID and seller name match the requested PO/vendor. This is document concordance only, not PO existence or authenticity. ';
  if (ref.vendor_matches === false) return 'Supplied UBL Order ID matches, but its seller names conflict with the requested vendor. This is a document identity discrepancy, not evidence of PO nonexistence. ';
  return 'Supplied UBL Order ID matches the requested PO number; no direct seller name comparison was possible. This does not establish PO existence or authenticity. ';
}

function unknown(input, reason, extra = {}) {
  return {
    intent: 'PURCHASE_ORDER_VERIFY_GENERAL', po_number: input.po_number || null,
    requested_vendor: input.vendor || null, vendor: null, amount: null,
    status: 'unknown', verdict: 'Cannot verify', summary: documentIdentitySummary(input) + `Cannot verify. ${reason}`,
    checks_passed: [], discrepancies: [], answered_from: 'public_registry',
    verification_scope: 'City of Chicago public PO/contract registry only',
    attribution: 'City of Chicago, Procurement Services, Contracts (FMPS)',
    license_url: TERMS, disclaimer: DISCLAIMER, as_of: new Date().toISOString(),
    ...(input.document_reference_check ? {document_reference_check:input.document_reference_check} : {}), ...extra
  };
}

// Registry evidence and supplied arithmetic are independent. A missing,
// unavailable or ambiguous registry witness must not discard calculable fields
// from a valid, unambiguous request. This does not assert PO existence or turn a
// document total into an authenticated purchase amount.
function unknownWithArithmetic(input, reason, extra = {}) {
  const reply = unknown(input, reason, extra);
  if (!input.document) return reply;
  const ar = exactArithmetic(input.document);
  const performed = Boolean(ar.checks.length || ar.issues.length);
  const scope = ar.scope || 'Supplied figures only; exact base-10 arithmetic. Supported explicit JSON currency codes use half-away-from-zero line rounding. Missing tax, shipping and discounts are unknown. No existence, authenticity, authorization, delivery or payment verification.';
  const financial = ar.issues.length
    ? `Supplied-document arithmetic discrepancies: ${ar.issues.join('; ')}.`
    : ar.checks.length ? `Supplied-document arithmetic checks passed: ${ar.checks.join('; ')}.` : 'Supplied-document arithmetic could not be checked.';
  return {
    ...reply,
    verdict:ar.issues.length ? 'Discrepancy found' : reply.verdict,
    summary:financial + ' ' + reply.summary +
      ' These financial checks do not establish PO existence or authenticity.',
    checks_passed:ar.checks, discrepancies:ar.issues, arithmetic_only:performed,
    arithmetic_consistent:ar.issues.length ? false : ar.checks.length ? true : null,
    verification_scope:reply.verification_scope + '; independent supplied-document arithmetic only',
    document_arithmetic:{amounts:ar.amounts, lines:ar.lines,
      format:ar.format || (input.document.trim().startsWith('{') ? 'supplied_json' : 'supplied_equations'),
      ...(ar.format?.startsWith('ubl_') ? {metadata:ar.metadata || [],
        supporting_line_items:ar.supporting_line_items || [], line_calculations:ar.line_calculations || []} : {}),
      ...(ar.supporting_monetary_totals ? {supporting_monetary_totals:ar.supporting_monetary_totals,
        total_calculations:ar.total_calculations, defaulted_total_fields:ar.defaulted_total_fields} : {}),
      unperformed_checks:ar.unperformed_checks, basis:scope}
  };
}

export function registryURL(po) {
  const url = new URL(REGISTRY);
  url.searchParams.set('$select', COLUMNS.join(','));
  // po is validated before use; quoted text equality preserves leading zeroes.
  url.searchParams.set('$where', `purchase_order_contract_number='${po}'`);
  url.searchParams.set('$limit', String(LIMIT));
  return url.href;
}

export function registryFallbackURL(po) {
  const url = new URL(registryURL(po));
  url.searchParams.delete('$where');
  // Documented Socrata simple filtering on the same column/dataset/publisher.
  // IDs remain strings, preserving leading zeroes; returned identities are
  // independently validated before any answer or cache insertion.
  url.searchParams.set('purchase_order_contract_number', po);
  return url.href;
}

async function loadRecords(po) {
  const cached = CACHE.get(po);
  if (cached && Date.now() - cached.cachedAt >= 0 && Date.now() - cached.cachedAt < TTL_MS) return { ...cached, cache_hit: true, cache_tier: 'memory' };
  if (INFLIGHT.has(po)) return INFLIGHT.get(po);
  const pending = (async () => {
    let source_url = registryURL(po);
    const alternate_url = registryFallbackURL(po);
    const validate = rows => Array.isArray(rows) && rows.length < LIMIT && !rows.some(row =>
      !row || row.purchase_order_contract_number !== po || typeof row.vendor_name !== 'string' ||
      !row.vendor_name.trim() || typeof row.vendor_id !== 'string' || !row.vendor_id.trim());
    const edge = await readRegistryCache(po, source_url, validate) ||
      await readRegistryCache(po, alternate_url, validate);
    if (edge) {
      if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(po, edge);
      return edge;
    }
    let response;
    let rows;
    const startedAt = Date.now();
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = SOURCE_BUDGET_MS - (Date.now() - startedAt);
      if (remaining <= 0) throw new Error('Public registry unavailable');
      try {
        const request_url = attempt === 0 ? source_url : alternate_url;
        response = await fetch(request_url, { headers: { 'User-Agent': UA, Accept: 'application/json' },
          signal: AbortSignal.timeout(attempt === 0 ? Math.min(PRIMARY_ATTEMPT_MS, remaining) : remaining), redirect: 'manual' });
        if (response.ok) {
          // Fetch resolves at headers. Body network/timeout failures must receive
          // the same bounded retry; malformed JSON is not a transport failure.
          const body = await response.text();
          rows = JSON.parse(body);
          source_url = request_url;
          break;
        }
      } catch (error) {
        // Syntax errors in publisher JSON are not transient transport evidence.
        // Do not retry them or use any partial body as verification evidence.
        if (error instanceof SyntaxError) throw new Error('Public registry response was malformed');
        // Retry an early transport failure only inside the unchanged total
        // budget. No partial body or expired snapshot becomes evidence.
        if (attempt === 1) throw new Error('Public registry unavailable');
        response = null;
      }
      if (response && (![429, 500, 502, 503, 504].includes(response.status) || attempt === 1)) break;
      if (SOURCE_BUDGET_MS - (Date.now() - startedAt) <= 700) throw new Error('Public registry unavailable');
      await new Promise(resolve => setTimeout(resolve, 700));
    }
    if (!response.ok) throw new Error('Public registry unavailable');
    if (!validate(rows)) {
      throw new Error('Registry records incomplete or ambiguous');
    }
    const cachedAt = Date.now();
    const result = { rows, source_url, source_observed_at: new Date(cachedAt).toISOString(), cachedAt, cache_hit: false, cache_tier: 'upstream' };
    if (rows.length) {
      if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(po, result);
      await writeRegistryCache(po, result, validate);
    }
    return result;
  })();
  INFLIGHT.set(po, pending);
  try { return await pending; } finally { INFLIGHT.delete(po); }
}

function originalAmount(rows) {
  // Modifications can be incremental, negative or requirement-based. Do not
  // mistake a revision's award amount for the total of an order.
  if (rows.length !== 1 || rows[0].revision_number !== '0' || rows[0].contract_type !== 'RELEASE REQUISITION') return null;
  const value = rows[0].award_amount;
  if (typeof value !== 'string' || !/^\d+(?:\.\d{1,6})?$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && number <= 1e12 ? number : null;
}

export async function verifyPublicPO(params, arithmeticChecks) {
  // PO-only replacement; the original shared commerce arithmetic is preserved.
  arithmeticChecks = exactArithmetic;
  const input = readPOInput(params);
   if (input.document_vendor_conflict) {
     const reply = unknownWithArithmetic(input, input.error);
     return {...reply, verdict:'Discrepancy found',
       checks_passed:['Requested PO number exactly matches the direct supplied UBL Order ID', ...reply.checks_passed],
       discrepancies:[input.error, ...reply.discrepancies]};
   }
   if (input.error) return unknown(input, input.error,
     input.document_reference_check ? {document_reference_check:input.document_reference_check} : {});
  input.po_number = input.po_number.trim();
  input.vendor = input.vendor.trim();
  if (!input.po_number || !input.vendor) {
    const ar = input.document ? arithmeticChecks(input.document) : { checks: [], issues: [] };
    if (ar.format?.startsWith('ubl_')) {
      const performed = Boolean(ar.checks.length || ar.issues.length);
      return {
        intent:'PURCHASE_ORDER_VERIFY_GENERAL', po_number:input.po_number || null,
        requested_vendor:input.vendor || null, vendor:null, amount:null, status:'unknown',
        verdict:ar.issues.length ? 'Discrepancy found' : 'Cannot verify',
        summary:(ar.issues.length ? `Supplied UBL arithmetic discrepancy: ${ar.issues.join('; ')}. ` :
          ar.checks.length ? `Supplied UBL arithmetic checks passed: ${ar.checks.join('; ')}. ` : 'Cannot check the supplied UBL arithmetic. ') +
          'PO existence, authenticity, authorization, delivery and payment are not verified. Only the supplied financial fields are checked.',
        checks_passed:ar.checks, discrepancies:ar.issues, arithmetic_only:performed,
        arithmetic_consistent:ar.issues.length ? false : ar.checks.length ? true : null,
        answered_from:'supplied_document_arithmetic', verification_scope:ar.scope,
        document_arithmetic:{amounts:ar.amounts, lines:ar.lines, format:ar.format,
          metadata:ar.metadata || [], supporting_line_items:ar.supporting_line_items || [],
          line_calculations:ar.line_calculations || [],
          ...(ar.supporting_monetary_totals ? {supporting_monetary_totals:ar.supporting_monetary_totals,
            total_calculations:ar.total_calculations, defaulted_total_fields:ar.defaulted_total_fields} : {}),
          unperformed_checks:ar.unperformed_checks, basis:ar.scope},
        as_of:new Date().toISOString()
      };
    }
    return unknown(input, 'A PO number and vendor are required to check existence against a public source. Internal arithmetic alone does not verify a purchase order.',
      { checks_passed: ar.checks, discrepancies: ar.issues, arithmetic_only: Boolean(ar.checks.length || ar.issues.length) });
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/.test(input.po_number) || input.vendor.length > 256 || /[\u0000-\u001f\u007f]/.test(input.vendor)) {
    return unknown(input, 'The PO number or vendor is not a supported single identifier.');
  }
  if (input.issuer === 'stockport')
    return publishedStockportPO(input, arithmeticChecks) ?? unknown(input, 'No exact identity match in the reviewed Stockport register.');
  if (input.issuer === 'dbm')
    return await publishedDBMPO(input, arithmeticChecks) ?? unknown(input, 'No exact identity match could be verified in the selected DBM register.');
  if (input.issuer !== 'chicago') {
    const historical = historicalPO(input, arithmeticChecks);
    if (historical) return historical;
    const stockport = publishedStockportPO(input, arithmeticChecks);
    if (stockport) return stockport;
    const dbm = await publishedDBMPO(input, arithmeticChecks);
    if (dbm) return dbm;
  }
  let data;
  try { data = await loadRecords(input.po_number); }
  catch { return unknownWithArithmetic(input, 'The public registry could not be read or its records were incomplete. This is not evidence that the order does not exist.'); }
  const evidence = { source_url: data.source_url, source_observed_at: data.source_observed_at,
    sources: [data.source_url], cache_hit: data.cache_hit, record_count: data.rows.length,
    snapshot_max_age_seconds: TTL_MS / 1000 };
  if (!data.rows.length) return unknownWithArithmetic(input, 'No record was found in the City of Chicago registry. Other issuers and private orders are outside this registry; nonexistence is not established.', evidence);
  const vendorIDs = new Set(data.rows.map(row => row.vendor_id));
  const names = new Set(data.rows.map(row => normalizedVendor(row.vendor_name)));
  if (vendorIDs.size !== 1 || names.size !== 1) return unknownWithArithmetic(input, 'Multiple vendor identities occur for this PO number. A specific issuer or revision is needed.', evidence);
  const requested = normalizedVendor(input.vendor);
  // One final prose full stop may delimit a legacy question; do not strip legal
  // suffixes, compare substrings, or use fuzzy/model vendor matching.
   const matched = names.has(requested) || Boolean(input.document && !input.document.startsWith('{') && input.vendor.endsWith('.') && names.has(normalizedVendor(input.vendor.slice(0, -1))));
  const ar = input.document ? arithmeticChecks(input.document) : { checks: [], issues: [] };
  const original = originalAmount(data.rows);
  let document_total_matches_public_record = null;
  if (matched && original !== null && !ar.format?.startsWith('ubl_') && ar.amounts?.total !== undefined && ar.amounts.currency === 'USD') {
    document_total_matches_public_record = equalDecimal(ar.amounts.total, data.rows[0].award_amount);
    if (document_total_matches_public_record === true) ar.checks.push(`Supplied USD total ${ar.amounts.total} matches the published original release requisition award amount`);
    else if (document_total_matches_public_record === false) ar.issues.push(`Supplied USD total ${ar.amounts.total} differs from published original release requisition award amount ${data.rows[0].award_amount}`);
  }
  const vendor = data.rows[0].vendor_name;
  const po = input.po_number;
  const identitySummary = matched
    ? `Verified public registry match. City of Chicago PO/contract ${po} is recorded for ${vendor}. This verifies the published PO/vendor identity, not delivery, payment, approval authority or private records.`
    : `Discrepancy found. City of Chicago PO/contract ${po} is recorded for ${vendor}, not the supplied vendor ${input.vendor}. The mismatch is limited to this public registry.`;
  return {
    ...unknown(input, '', evidence), vendor, verified: matched, exists_in_registry: true,
    amount: originalAmount(data.rows), amount_basis: originalAmount(data.rows) === null ? null : 'Original release requisition award amount, USD',
    currency: 'USD', status: matched ? 'matched_public_record' : 'vendor_mismatch',
    verdict: matched && !ar.issues.length ? 'Verified' : 'Discrepancy found',
     summary: documentIdentitySummary(input) + identitySummary + (ar.issues.length ? ` Supplied-document arithmetic discrepancies: ${ar.issues.join('; ')}.` : ''),
    checks_passed: [ `Exact PO number ${po} exists in the City of Chicago registry`, ...(matched ? ['Full vendor name matches after case/whitespace normalization'] : []), ...ar.checks ],
    discrepancies: [...(matched ? [] : [`Registered vendor ${vendor} does not match ${input.vendor}`]), ...ar.issues],
    arithmetic_consistent: ar.issues.length ? false : ar.checks.length ? true : null,
    document_total_matches_public_record,
    document_arithmetic: input.document ? {amounts:ar.amounts || {}, lines:ar.lines || 0,
       ...(ar.format?.startsWith('ubl_') ? {supporting_line_items:ar.supporting_line_items || [],
         line_calculations:ar.line_calculations || [],
         ...(ar.supporting_monetary_totals ? {supporting_monetary_totals:ar.supporting_monetary_totals,
           total_calculations:ar.total_calculations, defaulted_total_fields:ar.defaulted_total_fields} : {})} : {}),
      unperformed_checks:ar.unperformed_checks || [], basis:ar.scope || 'Supplied figures; exact base-10 arithmetic. Rounded half away from zero only for explicitly supported currency codes. Arithmetic is not an existence or authenticity witness.'} : null,
    records: data.rows.map(row => Object.fromEntries(COLUMNS.filter(key => key in row).map(key => [key, row[key]]))),
    cache_tier: data.cache_tier
  };
}
