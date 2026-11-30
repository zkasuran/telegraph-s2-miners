// Exact reconciliation of supplied amounts. No truth is inferred from an ID.
// Decimal strings are preserved; rounding is never an implicit tolerance.
import {analyze, compareLines, compareTaxes} from './invoice-structured.mjs';
const MAX_INPUT = 8000;
const DECIMAL = /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/;
// Field meanings checked against the City of Chicago gxzc-43gg public schema.
// Recognizing an export schema is not verification of its origin or authenticity.
const REGISTER_FIELDS = ['amount_dollars', 'date_of_check', 'date_of_invoice',
  'date_of_goods_received', 'fund_grouped_', 'fund_code', 'fund_description',
  'fund_type_description', 'invoice_code', 'invoice_description', 'vendor_code',
  'vendor_description'];
const REGISTER_NOTICE = 'This site provides applications using data that has been modified for use from its original source, www.cityofchicago.org, the official website of the City of Chicago. The City of Chicago makes no claims as to the content, accuracy, timeliness, or completeness of any of the data provided at this site. The data provided at this site is subject to change at any time. It is understood that the data provided at this site is being used at one’s own risk.';

function identity(value, keys, label) {
  const values = keys.filter(k => value[k] != null).map(k => {
    if (typeof value[k] !== 'string' && typeof value[k] !== 'number') throw new Error(`Invalid ${label}`);
    return String(value[k]).trim().replace(/\s+/g, ' ');
  });
  if (new Set(values.map(v => v.toUpperCase())).size > 1) throw new Error(`Conflicting ${label} fields`);
  return values[0] || null;
}

function parseJSON(text) {
  JSON.parse(text); // Validate before inspecting lexical tokens.
  const tokens = text.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g) || [];
  const stack = [];
  for (const token of tokens) {
    if (token === '{') stack.push({keys: new Set(), key: true});
    else if (token === '[') stack.push(null);
    else if (token === '}' || token === ']') stack.pop();
    else if (stack.at(-1)) {
      const frame = stack.at(-1);
      if (token === ',') frame.key = true;
      else if (token.startsWith('"') && frame.key) {
        const key = JSON.parse(token);
        if (frame.keys.has(key)) throw new Error('Duplicate JSON member');
        frame.keys.add(key);
        frame.key = false;
      }
    }
  }
  // Preserve numeric JSON tokens before IEEE-754 conversion can lose digits.
  return JSON.parse(text.replace(/"(?:\\[\s\S]|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    token => token.startsWith('"') ? token : JSON.stringify(token)));
}

export function decimal(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Amount must be a decimal');
  let text = String(value).trim().replace(/\u2212/g, '-');
  if (/^\([^()]+\)$/.test(text)) text = '-' + text.slice(1, -1);
  if (!DECIMAL.test(text)) throw new Error('Invalid decimal amount');
  text = text.replace(/,/g, '');
  const negative = text.startsWith('-');
  text = text.replace(/^[+-]/, '');
  const [whole, fraction = ''] = text.split('.');
  if (whole.length > 30 || fraction.length > 12) throw new Error('Amount precision exceeds supported limits');
  return {n: BigInt(whole + fraction) * (negative ? -1n : 1n), scale: fraction.length};
}

const pow = n => 10n ** BigInt(n);
export function subtract(left, right) {
  const scale = Math.max(left.scale, right.scale);
  return {n: left.n * pow(scale - left.scale) - right.n * pow(scale - right.scale), scale};
}

export function format(value, minimum = 2) {
  const scale = Math.max(value.scale, minimum);
  const n = value.n * pow(scale - value.scale);
  const digits = (n < 0n ? -n : n).toString().padStart(scale + 1, '0');
  const sign = n < 0n ? '-' : '';
  return sign + (scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits);
}

function record(value, side) {
  if (Array.isArray(value)) {
    if (value.length < 2 || value.length > 100) throw new Error('A record set requires two through 100 entries');
    const entries = value.map(row => {
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          Object.keys(row).some(key => !REGISTER_FIELDS.includes(key))) {
        throw new Error('Record sets accept only the documented accounting-export fields; no supplied detail is ignored');
      }
      const parsed = record(row, side);
      if (!parsed?.register || !parsed.reference || !parsed.vendor || !parsed.vendorCode) {
        throw new Error('Every set entry requires amount, invoice code, vendor code/name, fund code and invoice date');
      }
      if (!['fund_code', 'date_of_invoice'].every(key => typeof row[key] === 'string' && row[key].trim())) {
        throw new Error('Every set entry requires a nonempty fund code and invoice date');
      }
      if (Object.entries(row).some(([key, v]) => v != null && typeof v !== 'string' && typeof v !== 'number')) {
        throw new Error('Record-set fields must be scalar strings or numbers');
      }
      return parsed;
    });
    const first = entries[0];
    if (entries.some(entry => entry.reference !== first.reference || entry.vendorCode !== first.vendorCode ||
        entry.vendor.toUpperCase() !== first.vendor.toUpperCase())) {
      throw new Error('All set entries must share one invoice reference and vendor code/name; invoice batches are not reconciled');
    }
    const amount = entries.reduce((sum, entry) => subtract(sum, {n: -entry.amount.n, scale: entry.amount.scale}), decimal('0'));
    return {...first, amount, fundCode: null, entries: value, grouped: true};
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const arithmetic = analyze(value, side, {decimal, subtract, format});
    if (arithmetic) value = arithmetic.record;
    const register = ['amount_dollars', 'invoice_code', 'vendor_description', 'fund_code', 'date_of_invoice'].every(k => value[k] != null);
    const candidates = ['total', 'amount', side + '_total', side + '_amount', ...(register ? ['amount_dollars'] : [])].filter(k => value[k] != null);
    if (!candidates.length) return null;
    const amount = decimal(value[candidates[0]]);
    if (candidates.some(k => subtract(decimal(value[k]), amount).n !== 0n)) throw new Error('Conflicting amount fields');
    // Rich documents retain the deployed full-document route rather than being
    // declared reconciled from their total alone.
    const supported = new Set([...candidates, 'currency', 'reference', 'invoice_number', 'invoice_id', 'id',
      'vendor', 'supplier', 'vendor_name', 'supplier_name', 'description', 'invoice_description',
      ...(register ? REGISTER_FIELDS : [])]);
    if (Object.keys(value).some(k => !supported.has(k))) return null;
    // Nested/financial detail is never skipped to obtain a successful match.
    if (Object.values(value).some(v => v != null && typeof v === 'object')) return null;
    const reference = identity(value, ['reference', 'invoice_number', 'invoice_id', 'id', ...(register ? ['invoice_code'] : [])], 'reference');
    const vendor = identity(value, ['vendor', 'supplier', 'vendor_name', 'supplier_name', ...(register ? ['vendor_description'] : [])], 'vendor');
    const currency = value.currency == null ? (register ? 'USD' : null) : String(value.currency).trim().toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid currency code');
    if (register && currency !== 'USD') throw new Error('Conflicting currency: the recognized accounting export specifies USD');
    return {amount, currency, reference, vendor,
      vendorCode: register ? identity(value, ['vendor_code'], 'vendor code') : null,
      fundCode: register ? identity(value, ['fund_code'], 'fund code') : null,
        register, ...(register ? {entries: [value], grouped: false} : {}),
        described: value.description != null || value.invoice_description != null, arithmetic};
  }
  const text = String(value || '').trim();
  if (text.startsWith('{') || text.startsWith('[')) return record(parseJSON(text), side);
  // Require an amount label: never turn a numeric invoice reference into money.
  const numeric = '([+-]?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|\\([\\d,.]+\\))';
  // Permit sentence punctuation without accepting the prefix of a larger
  // or unsupported numeric token. Validate the boundary before a currency suffix.
  const re = new RegExp('\\b(?:(?:invoice|ledger|po|purchase order)\\s+)?(?:total|amount|balance|amount due|total due)\\s*(?:is\\s+)?[:=]?\\s*(?:([A-Z]{3})\\s+|([$€£¥])\\s*)?' + numeric + '(?![\\p{L}\\p{N}_%]|[.,]\\s*[\\p{N}.,]|[+/\\-]\\s*\\p{N})(?:\\s+([A-Z]{3})\\b)?', 'giu');
  const matches = [...text.matchAll(re)];
  if (matches.length !== 1) return null;
  const m = matches[0];
  // Reject unparsed numeric details (tax, quantities, other totals) rather than
  // silently ignore them. Date and identifier-only records go to the old route.
  const rest = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/\b(?:reference|invoice[ _-]?(?:id|number|no))\s*[:=]\s*[^\s;,]+/gi, '');
  if (/\b(?:subtotal|tax|vat|gst|shipping|freight|discount|quantity|qty|unit price|line items?|prepaid|paid|rounding)\b|\d\s*[x*@]\s*\d/i.test(rest)) return null;
  const attached = [m[1], m[4]].filter(Boolean).map(x => x.toUpperCase());
  if (new Set(attached).size > 1) throw new Error('Conflicting currency codes');
  const symbolCurrency = {'$': null, '€': 'EUR', '£': 'GBP', '¥': null}[m[2]];
  if (symbolCurrency && attached.length && attached[0] !== symbolCurrency) throw new Error('Conflicting currency symbol');
  const ref = text.match(/\b(?:reference|invoice[ _-]?(?:id|number|no))\s*[:=]\s*([^\s;,]+)/i);
  return {amount: decimal(m[3]), currency: attached[0] || symbolCurrency || null, reference: ref ? ref[1].replace(/\.$/, '') : null};
}

function inputs(params) {
  for (const key of ['invoice', 'ledger', 'question', 'query', 'text']) {
    if (params.getAll(key).length > 1) throw new Error('Duplicate input parameter');
  }
  const invoice = params.get('invoice'), ledger = params.get('ledger');
  if (invoice != null || ledger != null) return {invoice, ledger, canonical: true};
  const subject = params.get('question') || params.get('query') || params.get('text');
  if (!subject) return null;
  if (subject.length > MAX_INPUT) throw new Error('Input exceeds 8000 characters');
  if (subject.trim().startsWith('{')) {
    const body = parseJSON(subject);
    const pair = body.params || body;
    if ('invoice' in pair || 'ledger' in pair) return {invoice: pair.invoice, ledger: pair.ledger, canonical: true};
    return null;
  }
  const start = subject.search(/\binvoice\b/i);
  const boundary = /\b(?:ledger(?:\s+(?:entry|record|total|amount))?|purchase order|po(?:\s+(?:total|amount))?)\b/i.exec(subject);
  if (start < 0 || !boundary || boundary.index <= start) return null;
  return {invoice: subject.slice(start, boundary.index), ledger: subject.slice(boundary.index), canonical: false};
}

function unknown(explanation) {
  return {intent: 'INVOICE_LEDGER_RECONCILE', verdict: 'Insufficient information', summary: 'Insufficient information. ' + explanation,
    reconciled: null, discrepancy: null, discrepancy_exact: null, explanation,
    checks_passed: [], discrepancies: [], confidence: 0.3, answered_from: 'decimal_arithmetic', model: null,
    source: 'Supplied invoice and ledger figures', attribution: null, as_of: new Date().toISOString()};
}

export function reconcile(params) {
  try {
    const pair = inputs(params);
    if (!pair) return null;
    if ([pair.invoice, pair.ledger].some(x => typeof x === 'string' && x.length > MAX_INPUT)) throw new Error('Input exceeds 8000 characters');
    const invoice = record(pair.invoice, 'invoice'), ledger = record(pair.ledger, 'ledger');
    if (!invoice || !ledger) return pair.canonical ? unknown('Supply one explicit total or amount for both invoice and ledger; a reference alone does not establish their figures.') : null;
    const recordSet = invoice.grouped || ledger.grouped;
    if (recordSet && (!invoice.register || !ledger.register)) {
      return unknown('A supplied expenditure record set must be compared with accounting-export records, not an inferred original invoice total');
    }
    const delta = subtract(ledger.amount, invoice.amount);
    const exact = format(delta, 2);
    const numeric = Number(exact);
    if (!Number.isFinite(numeric) || Math.abs(numeric) > 1e12) throw new Error('Discrepancy outside intent response range');
    const currencyMismatch = invoice.currency && ledger.currency && invoice.currency !== ledger.currency;
    const basisMismatch = invoice.arithmetic && ledger.arithmetic && invoice.arithmetic.basis !== ledger.arithmetic.basis;
    const detail = currencyMismatch ? {checks: [], issues: []} : compareLines(invoice.arithmetic, ledger.arithmetic, {subtract, format});
    const taxDetail = currencyMismatch ? {checks: [], issues: []} : compareTaxes(invoice.arithmetic, ledger.arithmetic, {subtract, format});
    const checks = [...(invoice.arithmetic?.checks || []), ...(ledger.arithmetic?.checks || []), ...detail.checks, ...taxDetail.checks];
    const issues = [...(invoice.arithmetic?.issues || []), ...(ledger.arithmetic?.issues || []), ...detail.issues, ...taxDetail.issues];
    if (recordSet) {
      // All provided export fields and occurrence counts participate. In
      // particular, equal amount/reference entries are never deduplicated.
      const signature = row => JSON.stringify(REGISTER_FIELDS.map(key => key === 'amount_dollars' ? format(decimal(row[key])).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : row[key] == null || row[key] === '' ? null : String(row[key])));
      const counts = rows => {
        const result = new Map();
        for (const row of rows) {
          const key = signature(row);
          result.set(key, (result.get(key) || 0) + 1);
        }
        return result;
      };
      const inv = counts(invoice.entries), led = counts(ledger.entries);
      let missing = 0, extra = 0;
      for (const [key, count] of inv) missing += Math.max(0, count - (led.get(key) || 0));
      for (const [key, count] of led) extra += Math.max(0, count - (inv.get(key) || 0));
      if (missing || extra) issues.push(`Supplied record-set mismatch: ${missing} invoice-side entry occurrence(s) missing from ledger, ${extra} extra ledger entry occurrence(s); all supplied export fields and multiplicities compared`);
      else checks.push(`All ${invoice.entries.length} supplied expenditure entries match ledger records including occurrence counts; repeated references and amounts retained without deduplication`);
    }
    const label = r => format(r.amount) + (r.currency ? ' ' + r.currency : '') + (recordSet ? ` (sum of ${r.entries.length} supplied expenditure entries)` : '');
    if (currencyMismatch) issues.push(`Currency mismatch: invoice ${invoice.currency}, ledger ${ledger.currency}; no conversion rate was supplied`);
    if (basisMismatch) issues.push(`Total basis mismatch: invoice ${invoice.arithmetic.basis}, ledger ${ledger.arithmetic.basis}; these totals are not comparable`);
    if (currencyMismatch || basisMismatch) { /* No monetary variance across unlike currencies or bases. */ }
    else if (delta.n === 0n) checks.push(`Supplied invoice-side amount ${label(invoice)} matches ledger amount ${label(ledger)}`);
    else issues.push(`Supplied invoice-side amount ${label(invoice)} differs from ledger amount ${label(ledger)}; ledger minus invoice is ${exact}${invoice.currency && invoice.currency === ledger.currency ? ' ' + invoice.currency : ''}`);
    if (invoice.reference && ledger.reference) {
      if (invoice.reference === ledger.reference) checks.push(`References match: ${invoice.reference}`);
      else issues.push(`Reference mismatch: invoice ${invoice.reference}, ledger ${ledger.reference}`);
    }
    for (const [key, name] of [['vendor', 'Vendor'], ['vendorCode', 'Vendor code'], ['fundCode', 'Fund code']]) {
      if (invoice[key] && ledger[key]) {
        if (invoice[key].toUpperCase() === ledger[key].toUpperCase()) checks.push(`${name} matches: ${invoice[key]}`);
        else issues.push(`${name} mismatch: invoice ${invoice[key]}, ledger ${ledger[key]}`);
      }
    }
    const reconciled = issues.length === 0;
    const verdict = reconciled ? 'Reconciled' : 'Discrepancy found';
    const structured = invoice.arithmetic || ledger.arithmetic;
    const scoped = structured || invoice.register || ledger.register || invoice.described || ledger.described || invoice.vendor || ledger.vendor;
    const scope = recordSet ? 'Comparison of supplied accounting-export record sets only; expenditure sums are not original invoice totals. Repeated invoice codes may be ambiguous and repeated amounts do not prove duplicate payments. Original invoices, descriptions, tax-law treatment, record authenticity and payment completeness are not independently verified' : structured ? structured.scope : 'Comparison of supplied amounts and available identifiers only; original invoices, descriptive text, line items, taxes and payment completeness are not independently verified';
    const explanation = [...issues, ...checks].join('. ') + '.' + (scoped ? ' ' + scope + '.' : '');
    return {intent: 'INVOICE_LEDGER_RECONCILE', verdict, summary: verdict + '. ' + explanation,
      reconciled, discrepancy: currencyMismatch || basisMismatch ? null : numeric, discrepancy_exact: currencyMismatch || basisMismatch ? null : exact,
      discrepancy_definition: 'ledger minus invoice', explanation,
      comparison_rule: 'Exact base-10 comparison; no implicit rounding tolerance',
      ...(scoped ? {comparison_scope: scope, external_verification: false} : {}),
      ...(recordSet ? {record_set_counts: {invoice: invoice.entries.length, ledger: ledger.entries.length},
        amount_basis: 'sum of supplied expenditure entries; not original invoice total',
        record_set_totals_exact: {invoice: format(invoice.amount), ledger: format(ledger.amount)}} : {}),
      ...(structured ? {arithmetic_basis: {invoice: invoice.arithmetic?.basis || 'explicit_total', ledger: ledger.arithmetic?.basis || 'explicit_total'},
        calculated_totals_exact: {invoice: invoice.arithmetic?.calculated || null, ledger: ledger.arithmetic?.calculated || null}} : {}),
      ...(invoice.register || ledger.register ? {data_notice: REGISTER_NOTICE} : {}),
      invoice_total_exact: format(invoice.amount), ledger_total_exact: format(ledger.amount),
      checks_passed: checks, discrepancies: issues, confidence: 0.95, answered_from: 'decimal_arithmetic', model: null,
      source: 'Supplied invoice and ledger figures; exact base-10 integer arithmetic', attribution: null, as_of: new Date().toISOString()};
  } catch (error) {
    return unknown(error.message);
  }
}
