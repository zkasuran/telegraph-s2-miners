// Parse supplied records, not facts inferred from private references. This
// overlay delegates all comparisons to the deployed exact-decimal reconciler.
import {reconcile as original, decimal} from './invoice-reconcile.mjs';
import {normalizeUBL} from './invoice-ubl.mjs';

// Column titles/field names verified against the public gxzc-43gg schema.
const COLUMNS = {
  'AMOUNT (DOLLARS)': 'amount_dollars', 'DATE OF CHECK': 'date_of_check',
  'DATE OF INVOICE': 'date_of_invoice', 'DATE OF GOODS RECEIVED': 'date_of_goods_received',
  'FUND (GROUPED)': 'fund_grouped_', 'FUND (CODE)': 'fund_code',
  'FUND (DESCRIPTION)': 'fund_description', 'FUND TYPE (DESCRIPTION)': 'fund_type_description',
  'INVOICE (CODE)': 'invoice_code', 'INVOICE (DESCRIPTION)': 'invoice_description',
  'VENDOR (CODE)': 'vendor_code', 'VENDOR (DESCRIPTION)': 'vendor_description'
};
const NATIVE = new Set(Object.values(COLUMNS));
const column = value => COLUMNS[value.trim().toUpperCase()] || (NATIVE.has(value.trim().toLowerCase()) ? value.trim().toLowerCase() : null);
const LABELS = {
  amount: 'amount', total: 'total', 'invoice amount': 'amount', 'invoice total': 'total',
  'ledger amount': 'amount', 'ledger total': 'total', 'amount (dollars)': 'amount', amount_dollars: 'amount',
  currency: 'currency', reference: 'reference', 'invoice code': 'reference', 'invoice (code)': 'reference', invoice_code: 'reference',
  'invoice number': 'invoice_number', invoice_number: 'invoice_number', 'invoice id': 'invoice_id', invoice_id: 'invoice_id',
  'invoice no': 'invoice_number', 'invoice no.': 'invoice_number',
  vendor: 'vendor', supplier: 'supplier', 'vendor name': 'vendor_name', 'supplier name': 'supplier_name',
  'vendor description': 'vendor_name', 'vendor (description)': 'vendor_name', vendor_description: 'vendor_name',
  'total basis': 'total_basis', total_basis: 'total_basis',
  subtotal: 'subtotal', allowance: 'allowance', charge: 'charge', tax: 'tax',
  'tax exclusive': 'tax_exclusive', tax_exclusive: 'tax_exclusive',
  'tax inclusive': 'tax_inclusive', tax_inclusive: 'tax_inclusive', prepaid: 'prepaid', rounding: 'rounding',
  'line items': 'line_items', line_items: 'line_items',
  'tax subtotals': 'tax_subtotals', tax_subtotals: 'tax_subtotals'
};
const AMOUNTS = new Set(['amount', 'total', 'subtotal', 'allowance', 'charge', 'tax',
  'tax_exclusive', 'tax_inclusive', 'prepaid', 'rounding']);

// Only separators outside JSON detail delimit labelled fields. JSON strings may
// contain semicolons and newlines without splitting or dropping their contents.
function labelledSegments(text) {
  const parts = [], stack = [];
  let quoted = false, escaped = false, start = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') quoted = false;
    } else if (char === '"' && stack.length) quoted = true;
    else if (char === '[' || char === '{') stack.push(char);
    else if (char === ']' || char === '}') {
      if (stack.pop() !== (char === ']' ? '[' : '{')) throw new Error('Malformed labelled JSON detail');
    } else if (!stack.length && /[;\r\n]/.test(char)) {
      parts.push(text.slice(start, i)); start = i + 1;
    }
  }
  if (quoted || stack.length) throw new Error('Unterminated labelled JSON detail');
  parts.push(text.slice(start));
  return parts.filter(part => part.trim());
}

// RFC 4180 CSV quoting: commas, escaped quotes and embedded CR/LF are preserved.
// Multiple rows may describe one supplied reference's expenditure record set.
// The reconciler checks identity and multiplicity; no batch of invoices is served.
export function csvRows(text) {
  const rows = [], cells = [];
  let cell = '', quoted = false, closed = false;
  const finishCell = () => { cells.push(cell); cell = ''; closed = false; };
  const finishRow = () => { finishCell(); rows.push(cells.splice(0)); };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else { quoted = false; closed = true; }
      } else cell += char;
      continue;
    }
    if (char === ',') finishCell();
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      finishRow();
    } else if (char === '"') {
      if (cell || closed) throw new Error('Unexpected quote in CSV field');
      quoted = true;
    } else {
      if (closed) throw new Error('Unexpected characters after quoted CSV field');
      cell += char;
    }
  }
  if (quoted) throw new Error('Unterminated CSV field');
  if (cell || cells.length || closed) finishRow();
  return rows;
}

function money(text) {
  const match = /^(?:([A-Z]{3})\s+|([$€£¥])\s*)?([+\-\u2212]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\([\d,.]+\))(?:\s+([A-Z]{3}))?$/.exec(text.trim());
  if (!match) throw new Error('Supply an explicit decimal amount; additional monetary detail is not ignored');
  decimal(match[3]);
  if (match[1] && match[4] && match[1] !== match[4]) throw new Error('Conflicting currency codes');
  const currency = match[1] || match[4] || null;
  const symbol = {'€': 'EUR', '£': 'GBP'}[match[2]] || null;
  if (currency && symbol && currency !== symbol) throw new Error('Conflicting currency symbol');
  return {amount: match[3], currency: currency || symbol};
}

function normalize(value) {
  // Public accounting JSON endpoints return arrays even for a single row.
  // One object retains the original single-record path. Larger sets retain every
  // record for exact comparison and must share one reference/vendor identity.
  // parseJSON preserves lexical numeric amounts and rejects duplicate members.
  if (Array.isArray(value)) {
    if (!value.length || value.length > 100 || value.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error('JSON export requires one through 100 record objects for one reference');
    }
    return {value: JSON.stringify(value.length === 1 ? value[0] : value), changed: true,
      format: value.length === 1 ? 'single_record_json_export' : 'reference_record_set_json'};
  }
  if (typeof value !== 'string') return {value, changed: false};
  if (value.length > 8000) throw new Error('Input exceeds 8000 characters');
  const text = value.replace(/^\uFEFF/, '').trim();
  if (text.startsWith('<')) return normalizeUBL(text);
  if (text.startsWith('[')) return normalize(parseJSON(text));
  if (/^[{[]/.test(text)) return {value, changed: false};
  const firstLine = text.split(/\r?\n/, 1)[0];
  if (firstLine.includes(',') && /(?:amount_dollars|AMOUNT\s*\(DOLLARS\))/i.test(firstLine)) {
    const rows = csvRows(text);
    if (rows.length < 2 || rows.length > 101) throw new Error('CSV requires a header and one through 100 records for one reference');
    const keys = rows[0].map(column);
    if (keys.some(k => !k)) throw new Error('Unsupported accounting CSV column; no supplied detail was dropped');
    if (new Set(keys).size !== keys.length) throw new Error('Duplicate accounting CSV column');
    const records = rows.slice(1).map(row => {
      if (keys.length !== row.length) throw new Error('Accounting CSV field count does not match its header');
      const record = Object.fromEntries(keys.map((k, i) => [k, row[i]]).filter(([, v]) => v !== ''));
      if (!['amount_dollars', 'invoice_code', 'vendor_description', 'fund_code', 'date_of_invoice'].every(k => record[k])) {
        throw new Error('Accounting CSV requires amount, invoice code, vendor description, fund code and invoice date');
      }
      return record;
    });
    return {value: JSON.stringify(records.length === 1 ? records[0] : records), changed: true,
      format: records.length === 1 ? 'accounting_csv' : 'reference_record_set_csv'};
  }
  // Identifiers must be explicit labels; prose and rich invoices are never
  // reduced to their first number or declared matched by dropping details.
  if (!/\b(?:invoice[_ ](?:code|number|id|no)|invoice\s*\(code\)|reference|vendor(?:[_ ](?:description|name)|\s*\(description\))?|supplier(?: name)?)\s*[:=]/i.test(text)) {
    return {value, changed: false};
  }
  const record = {};
  for (const segment of labelledSegments(text)) {
    const match = /^\s*([^:=]+?)\s*[:=]\s*([\s\S]*?)\s*$/.exec(segment);
    const key = match && LABELS[match[1].trim().replace(/\s+/g, ' ').toLowerCase()];
    if (!key) throw new Error('Unsupported labelled record detail; supply structured totals and identifiers');
    if (!match[2]) throw new Error('Empty labelled record field');
    if (Object.hasOwn(record, key)) throw new Error('Duplicate labelled record field');
    if (AMOUNTS.has(key)) {
      const parsed = money(match[2]);
      record[key] = parsed.amount;
      if (parsed.currency) {
        if (record.currency && record.currency !== parsed.currency) throw new Error('Conflicting currency codes');
        record.currency = parsed.currency;
      }
    } else if (key === 'currency') {
      const currency = match[2].toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid currency code');
      if (record.currency && record.currency !== currency) throw new Error('Conflicting currency codes');
      record.currency = currency;
    } else if (key === 'line_items' || key === 'tax_subtotals') {
      record[key] = parseJSON(match[2]);
    } else record[key] = match[2];
  }
  if (record.amount == null && record.total == null) throw new Error('Supply an amount or total for the labelled record');
  return {value: JSON.stringify(record), changed: true, format: record.total_basis ? 'labelled_arithmetic' : 'labelled_identifiers'};
}

// Same lexical preservation and duplicate-member rule as the deployed module.
// Numeric amounts in JSON wrappers cannot pass through IEEE-754 conversion.
function parseJSON(text) {
  JSON.parse(text);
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
        frame.keys.add(key); frame.key = false;
      }
    }
  }
  return JSON.parse(text.replace(/"(?:\\[\s\S]|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    token => token.startsWith('"') ? token : JSON.stringify(token)));
}

function failure(message) {
  const result = original(new URLSearchParams({invoice: '', ledger: ''}));
  return {...result, explanation: message, summary: 'Insufficient information. ' + message};
}

export function reconcile(params) {
  try {
    for (const key of ['invoice', 'ledger', 'question', 'query', 'text']) {
      if (params.getAll(key).length > 1) return original(params);
    }
    let pair;
    if (params.has('invoice') || params.has('ledger')) pair = {invoice: params.get('invoice'), ledger: params.get('ledger')};
    else {
      const supplied = ['question', 'query', 'text'].flatMap(key => params.getAll(key));
      if (supplied.some(value => value.length > 8000)) return failure('Input exceeds 8000 characters');
      const variants = new Set(supplied.map(value => value.trim()).filter(Boolean));
      if (variants.size > 1) return failure('Conflicting invoice text aliases. Supply one invoice/ledger comparison.');
      const subject = supplied.find(value => value.trim());
      if (!subject) return original(params);
      if (subject.trim().startsWith('{')) {
        const body = parseJSON(subject);
        const candidate = body.params || body;
        if (candidate && typeof candidate === 'object' && ('invoice' in candidate || 'ledger' in candidate)) pair = candidate;
      } else {
        const start = /^\s*Invoice\s*:\s*/i.exec(subject);
        const boundary = /;?\s*\bLedger\s*:\s*/i.exec(subject);
        if (start && boundary && boundary.index >= start[0].length) {
          pair = {invoice: subject.slice(start[0].length, boundary.index), ledger: subject.slice(boundary.index + boundary[0].length)};
        }
      }
    }
    if (!pair) return original(params);
    const invoice = normalize(pair.invoice), ledger = normalize(pair.ledger);
    const encode = value => typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value);
    const result = original(new URLSearchParams({invoice: encode(invoice.value), ledger: encode(ledger.value)}));
    if (!invoice.changed && !ledger.changed) return result;
    const xml = invoice.format?.startsWith('ubl_') || ledger.format?.startsWith('ubl_');
    const adjustmentScopes = [...new Set([invoice.adjustment_scope, ledger.adjustment_scope].filter(Boolean))].join('');
    return {...result, input_formats: {invoice: invoice.format || 'original', ledger: ledger.format || 'original'},
      ...(adjustmentScopes ? {explanation: result.explanation + adjustmentScopes,
        summary: result.summary + adjustmentScopes} : {}),
      ...(xml ? {ubl_scope: invoice.scope || ledger.scope,
        supplied_ubl_metadata: {invoice: invoice.metadata || [], ledger: ledger.metadata || []}} : {})};
  } catch (error) {
    return failure(error.message);
  }
}
