// Arithmetic relationships independently documented by OASIS UBL and Peppol.
// No examples, source amounts or expected verdicts are embedded in this module.
const FIELDS = new Set(['total_basis', 'line_items', 'subtotal', 'allowance', 'charge',
  'tax_exclusive', 'tax', 'tax_inclusive', 'prepaid', 'rounding', 'tax_subtotals',
  'tax_unrounded', 'tax_rounding']);
const BASES = new Set(['subtotal', 'tax', 'tax_exclusive', 'tax_inclusive', 'payable']);
const TAX_FIELDS = new Set(['id', 'taxable', 'rate', 'tax']);
const LINE_FIELDS = new Set(['id', 'description', 'currency', 'quantity', 'unit_price',
  'base_quantity', 'line_total', 'allowance', 'charge', 'gross_unit_price',
  'price_discount', 'price_discount_factor', 'price_rounding', 'unit_code', 'line_adjustments']);
const ADJUSTMENT_FIELDS = new Set(['kind', 'amount', 'base_amount', 'percentage']);
const multiply = (a, b) => ({n: a.n * b.n, scale: a.scale + b.scale});
const sameRate = (a, b, subtract) => a === null || b === null ? a === b : subtract(a, b).n === 0n;
const rateLabel = (rate, format) => rate === null ? 'with absent rate (not inferred)' : `at ${format(rate, 0)}%`;
function outsideVAT(id) {
  // UBL identifiers are encoded as [scheme, category]; generic opaque IDs
  // do not acquire tax-law semantics merely by being the string "O".
  try {
    const pair = JSON.parse(id);
    return Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' &&
      pair[0].trim().toUpperCase() === 'VAT' && pair[1] === 'O';
  } catch { return false; }
}

// A caller-supplied price policy is narrowly scoped to gross price minus price
// discount. It is never an amount-comparison tolerance or a tax/total policy.
function pricePolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 2 || !Object.hasOwn(value, 'mode') ||
      !Object.hasOwn(value, 'decimals') || value.mode !== 'half_away_from_zero' ||
      !/^[0-6]$/.test(String(value.decimals)) ||
      !['string', 'number'].includes(typeof value.decimals)) {
    throw new Error('price_rounding requires only mode: half_away_from_zero and decimals: integer 0 through 6');
  }
  return {mode: value.mode, decimals: Number(value.decimals)};
}

function taxPolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 3 || !['scope', 'mode', 'decimals'].every(key => Object.hasOwn(value, key)) ||
      !['category', 'supplied_tax'].includes(value.scope) ||
      !['half_away_from_zero', 'towards_zero'].includes(value.mode) ||
      !['string', 'number'].includes(typeof value.decimals) || !/^[0-6]$/.test(String(value.decimals))) {
    throw new Error('tax_rounding requires only scope: category or supplied_tax, mode: half_away_from_zero or towards_zero, and decimals: integer 0 through 6');
  }
  return {scope: value.scope, mode: value.mode, decimals: Number(value.decimals)};
}

function roundedPrice(amount, decimals, mode = 'half_away_from_zero') {
  if (amount.scale <= decimals) return {n: amount.n * 10n ** BigInt(decimals - amount.scale), scale: decimals};
  const divisor = 10n ** BigInt(amount.scale - decimals);
  const absolute = amount.n < 0n ? -amount.n : amount.n;
  let units = absolute / divisor;
  if (mode === 'half_away_from_zero' && (absolute % divisor) * 2n >= divisor) units++;
  return {n: amount.n < 0n ? -units : units, scale: decimals};
}

export function analyze(value, side, {decimal, subtract, format}) {
  if (!Object.keys(value).some(key => FIELDS.has(key))) return null;
  const basis = value.total_basis;
   if (!BASES.has(basis)) throw new Error('Structured arithmetic requires total_basis: subtotal, tax, tax_exclusive, tax_inclusive or payable');
  if (typeof value.currency !== 'string' || !/^[A-Z]{3}$/.test(value.currency.trim().toUpperCase())) {
    throw new Error('Structured arithmetic requires an explicit currency code');
  }
  const currency = value.currency.trim().toUpperCase();
  const zero = decimal('0');
  const add = (a, b) => subtract(a, {n: -b.n, scale: b.scale});
  const checks = [], issues = [], supplied = {}, computed = {}, effective = {}, lines = [], taxes = [];
  const policy = Object.hasOwn(value, 'tax_rounding') ? taxPolicy(value.tax_rounding) : null;
  if (Object.hasOwn(value, 'tax_unrounded') && (!policy || policy.scope !== 'supplied_tax')) {
    throw new Error('tax_unrounded requires an explicit supplied_tax rounding policy');
  }
  if (policy?.scope === 'supplied_tax' && (!Object.hasOwn(value, 'tax_unrounded') ||
      !Object.hasOwn(value, 'tax') || Object.hasOwn(value, 'tax_subtotals'))) {
    throw new Error('supplied_tax rounding requires tax_unrounded and tax, without tax_subtotals; no taxable base or rate is inferred');
  }
  if (policy?.scope === 'category' && !Object.hasOwn(value, 'tax_subtotals')) {
    throw new Error('category tax_rounding requires explicit tax_subtotals');
  }
  for (const key of FIELDS) {
    if (key === 'total_basis' || key === 'line_items' || key === 'tax_subtotals' || key === 'tax_rounding' || !Object.hasOwn(value, key)) continue;
    supplied[key] = decimal(value[key]);
    effective[key] = supplied[key];
  }
  const check = (label, reported, calculated) => {
    const delta = subtract(reported, calculated);
    if (delta.n === 0n) checks.push(`${side} ${label}: supplied ${format(reported)} matches calculated ${format(calculated)} ${currency}`);
    else issues.push(`${side} ${label} mismatch: supplied ${format(reported)}, calculated ${format(calculated)} ${currency}; supplied minus calculated is ${format(delta)} ${currency}`);
  };
  const roundingLabel = raw => `exact unrounded ${format(raw)}, explicit ${policy.mode} tax_rounding to ${policy.decimals} decimal places on ${policy.scope} scope; not a discrepancy tolerance`;
  if (policy?.scope === 'supplied_tax') {
    const amount = roundedPrice(supplied.tax_unrounded, policy.decimals, policy.mode);
    check(`supplied tax rounding (${roundingLabel(supplied.tax_unrounded)}; taxable base/rate not checked)`, supplied.tax, amount);
    computed.tax = amount;
  }
  if (Object.hasOwn(value, 'tax_subtotals')) {
    if (!Array.isArray(value.tax_subtotals) || !value.tax_subtotals.length || value.tax_subtotals.length > 100) {
      throw new Error('Supply between one and 100 tax subtotal objects');
    }
    let sum = zero;
    for (const item of value.tax_subtotals) {
      if (!item || typeof item !== 'object' || Array.isArray(item) ||
          Object.keys(item).some(key => !TAX_FIELDS.has(key)) ||
          !['id', 'taxable', 'rate', 'tax'].every(key => Object.hasOwn(item, key))) {
        throw new Error('Each tax subtotal requires only id, taxable, rate and tax; no supplied detail is ignored');
      }
      if (typeof item.id !== 'string' || !item.id.trim()) throw new Error('Supply nonempty string tax category IDs');
      const id = item.id.trim(), outside = outsideVAT(id);
      if (item.rate === null && !outside) throw new Error('An absent tax rate is supported only for explicit VAT category O (BR-48/BR-O-09)');
      const group = {id, taxable: decimal(item.taxable), rate: item.rate === null ? null : decimal(item.rate), tax: decimal(item.tax)};
      if (group.rate && group.rate.n < 0n) throw new Error('Tax rates must be nonnegative percentages');
      if (taxes.some(other => other.id === group.id && sameRate(other.rate, group.rate, subtract))) {
        throw new Error('Duplicate tax category/rate combination');
      }
      if (outside) {
        check(`tax category ${group.id} ${rateLabel(group.rate, format)}: BR-O-09 requires zero supplied category tax; taxable ${format(group.taxable)}`, group.tax, zero);
      } else {
        const product = multiply(group.taxable, group.rate);
        const raw = {n: product.n, scale: product.scale + 2};
        const calculated = policy ? roundedPrice(raw, policy.decimals, policy.mode) : raw;
        check(`tax category ${group.id} at ${format(group.rate, 0)}% on taxable ${format(group.taxable)}${policy ? '; ' + roundingLabel(raw) : ''}`, group.tax, calculated);
      }
      taxes.push(group);
      sum = add(sum, group.tax);
    }
    computed.tax = sum;
    if (supplied.tax) check('tax total from supplied category amounts', supplied.tax, sum);
    else checks.push(`${side} tax total calculated from ${taxes.length} supplied tax category amount(s): ${format(sum)} ${currency}`);
    effective.tax = supplied.tax || sum;
  }
  if (Object.hasOwn(value, 'line_items')) {
    if (!Array.isArray(value.line_items) || !value.line_items.length || value.line_items.length > 100) {
      throw new Error('Supply between one and 100 line item objects');
    }
    let sum = zero;
    const ids = new Set();
    for (const item of value.line_items) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || Object.keys(item).some(key => !LINE_FIELDS.has(key))) {
        throw new Error('Unsupported line-item detail; no supplied field is ignored');
      }
      if (typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id.trim())) throw new Error('Supply unique nonempty string line item IDs');
      const id = item.id.trim();
      ids.add(id);
      if (item.description != null && typeof item.description !== 'string') throw new Error('Invalid line item description');
      if (item.currency != null && (typeof item.currency !== 'string' || item.currency.trim().toUpperCase() !== currency)) {
        throw new Error('Line currency must agree with the record currency; no conversion is inferred');
      }
      if (!Object.hasOwn(item, 'line_total')) throw new Error('Each line item requires an explicit line_total');
      const amount = decimal(item.line_total);
      sum = add(sum, amount);
      const line = {id, line_total: amount};
      if (Object.hasOwn(item, 'unit_code')) {
        if (typeof item.unit_code !== 'string' || !/^[A-Z0-9]{1,8}$/.test(item.unit_code)) {
          throw new Error('Supply an explicit nonempty unit_code; no unit conversion is inferred');
        }
        line.unit_code = item.unit_code;
      }
      const pricing = ['quantity', 'unit_price', 'base_quantity'];
      let adjustmentTotals = null;
      if (Object.hasOwn(item, 'line_adjustments')) {
        if (!pricing.every(key => Object.hasOwn(item, key))) {
          throw new Error('line_adjustments requires full quantity/unit_price/base_quantity detail');
        }
        if (!Array.isArray(item.line_adjustments) || !item.line_adjustments.length || item.line_adjustments.length > 100) {
          throw new Error('Supply one through 100 line_adjustments entries; occurrence counts are preserved');
        }
        adjustmentTotals = {allowance: zero, charge: zero};
        line.line_adjustments = [];
        for (const [index, entry] of item.line_adjustments.entries()) {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
              Object.keys(entry).some(key => !ADJUSTMENT_FIELDS.has(key)) ||
              !['allowance', 'charge'].includes(entry.kind) || !Object.hasOwn(entry, 'amount')) {
            throw new Error('Each line_adjustments entry requires kind: allowance or charge and amount, with optional paired base_amount/percentage only');
          }
          const adjustment = {kind: entry.kind, amount: decimal(entry.amount)};
          if (adjustment.amount.n < 0n) throw new Error('Line adjustment amounts must be nonnegative');
          if (Object.hasOwn(entry, 'base_amount') !== Object.hasOwn(entry, 'percentage')) {
            throw new Error('Line adjustment base_amount and percentage must be supplied together');
          }
          if (Object.hasOwn(entry, 'base_amount')) {
            adjustment.base_amount = decimal(entry.base_amount);
            adjustment.percentage = decimal(entry.percentage);
            if (adjustment.base_amount.n < 0n || adjustment.percentage.n < 0n) {
              throw new Error('Line adjustment base and percentage must be nonnegative');
            }
            const product = multiply(adjustment.base_amount, adjustment.percentage);
            check(`line ${id} ${adjustment.kind} occurrence ${index + 1} from base ${format(adjustment.base_amount)} times percentage ${format(adjustment.percentage, 0)} / 100 (exact, no adjustment-rounding policy or validation slack)`,
              adjustment.amount, {n: product.n, scale: product.scale + 2});
          }
          adjustmentTotals[adjustment.kind] = add(adjustmentTotals[adjustment.kind], adjustment.amount);
          line.line_adjustments.push(adjustment);
        }
        for (const kind of ['allowance', 'charge']) {
          if (Object.hasOwn(item, kind)) check(`line ${id} ${kind} aggregate from every supplied adjustment occurrence`, decimal(item[kind]), adjustmentTotals[kind]);
          else checks.push(`${side} line ${id} ${kind} aggregate calculated from supplied adjustment occurrences: ${format(adjustmentTotals[kind])} ${currency}`);
        }
      }
      if (pricing.some(key => Object.hasOwn(item, key))) {
        if (!pricing.every(key => Object.hasOwn(item, key))) throw new Error('Line pricing requires quantity, unit_price and base_quantity together');
        for (const key of pricing) line[key] = decimal(item[key]);
        if (line.base_quantity.n <= 0n) throw new Error('Line base_quantity must be positive');
        const priceFields = ['gross_unit_price', 'price_discount'];
        if (priceFields.some(key => Object.hasOwn(item, key)) || Object.hasOwn(item, 'price_rounding') || Object.hasOwn(item, 'price_discount_factor')) {
          if (!priceFields.every(key => Object.hasOwn(item, key))) {
            throw new Error('Price detail requires gross_unit_price and price_discount together');
          }
          for (const key of priceFields) line[key] = decimal(item[key]);
          if (Object.hasOwn(item, 'price_discount_factor')) {
            line.price_discount_factor = decimal(item.price_discount_factor);
            if (line.price_discount_factor.n < 0n) throw new Error('Price discount factor must be nonnegative');
            check(`line ${id} price discount from gross unit price times supplied multiplier factor (a fraction, not a percentage or rounding policy)`,
              line.price_discount, multiply(line.gross_unit_price, line.price_discount_factor));
          }
          const rawNet = subtract(line.gross_unit_price, line.price_discount);
          const policy = Object.hasOwn(item, 'price_rounding') ? pricePolicy(item.price_rounding) : null;
          const net = policy ? roundedPrice(rawNet, policy.decimals) : rawNet;
          line.price_rounding = policy;
          check(`line ${id} net unit price from gross ${format(line.gross_unit_price)} minus price discount ${format(line.price_discount)}${policy ? `; exact difference ${format(rawNet)} rounded half away from zero to ${policy.decimals} decimal places by explicit price_rounding` : '; exact, no price-rounding policy supplied'}`, line.unit_price, net);
        }
        const allowance = Object.hasOwn(item, 'allowance') ? decimal(item.allowance) : adjustmentTotals?.allowance || zero;
        const charge = Object.hasOwn(item, 'charge') ? decimal(item.charge) : adjustmentTotals?.charge || zero;
        // Cross multiplication avoids rounding and nonterminating division.
        const adjusted = add(subtract(amount, charge), allowance);
        const left = multiply(adjusted, line.base_quantity);
        const right = multiply(line.quantity, line.unit_price);
        if (subtract(left, right).n === 0n) checks.push(`${side} line ${id}: quantity ${format(line.quantity, 0)} times unit price ${format(line.unit_price)} / base quantity ${format(line.base_quantity, 0)}${Object.hasOwn(item, 'allowance') || adjustmentTotals ? ', minus supplied allowance ' + format(allowance) : ''}${Object.hasOwn(item, 'charge') || adjustmentTotals ? ', plus supplied charge ' + format(charge) : ''}, equals line total ${format(amount)} ${currency}`);
        else issues.push(`${side} line ${id} pricing mismatch: (line total ${format(amount)} minus charge ${format(charge)} plus allowance ${format(allowance)}) times base quantity ${format(line.base_quantity, 0)} is ${format(left)}, but quantity ${format(line.quantity, 0)} times unit price ${format(line.unit_price)} is ${format(right)}`);
      } else if (Object.hasOwn(item, 'allowance') || Object.hasOwn(item, 'charge')) {
        throw new Error('Line adjustments require full quantity/unit_price/base_quantity detail');
      } else if (['gross_unit_price', 'price_discount', 'price_discount_factor', 'price_rounding'].some(key => Object.hasOwn(item, key))) {
        throw new Error('Price detail requires full quantity/unit_price/base_quantity detail');
      }
      lines.push(line);
    }
    computed.subtotal = sum;
    if (supplied.subtotal) check('subtotal from supplied line totals', supplied.subtotal, sum);
    else checks.push(`${side} subtotal calculated from ${lines.length} supplied line total(s): ${format(sum)} ${currency}`);
    effective.subtotal = supplied.subtotal || sum;
  }
  const calculate = (key, inputs, formula) => {
    if (!inputs.every(input => effective[input])) return;
    const amount = formula();
    computed[key] = amount;
    if (supplied[key]) check(key, supplied[key], amount);
    else checks.push(`${side} ${key} calculated from explicit ${inputs.join(', ')}: ${format(amount)} ${currency}`);
    // Use a supplied component for the next equation, reporting its own error
    // separately, rather than hiding it or inventing a corrected invoice.
    effective[key] = supplied[key] || amount;
  };
  calculate('tax_exclusive', ['subtotal', 'allowance', 'charge'], () => add(subtract(effective.subtotal, effective.allowance), effective.charge));
  calculate('tax_inclusive', ['tax_exclusive', 'tax'], () => add(effective.tax_exclusive, effective.tax));
  calculate('payable', ['tax_inclusive', 'prepaid', 'rounding'], () => add(subtract(effective.tax_inclusive, effective.prepaid), effective.rounding));
  if (!computed[basis]) {
      throw new Error(`Insufficient explicit components to verify ${basis}; supply line_items for subtotal, tax_subtotals for tax, subtotal/allowance/charge for tax_exclusive, tax_exclusive/tax for tax_inclusive, or tax_inclusive/prepaid/rounding for payable`);
  }
  // Every supplied financial component must participate in a checked equation.
  // This prevents irrelevant tax/prepayment fields being silently discarded.
  const used = new Set(['total_basis', ...(lines.length ? ['line_items'] : [])]);
  if (policy) used.add('tax_rounding');
  if (policy?.scope === 'supplied_tax') { used.add('tax_unrounded'); used.add('tax'); }
  if (taxes.length) { used.add('tax_subtotals'); used.add('tax'); }
  if (computed.subtotal) used.add('subtotal');
  for (const [key, inputs] of [['tax_exclusive',['subtotal','allowance','charge']],
    ['tax_inclusive',['tax_exclusive','tax']], ['payable',['tax_inclusive','prepaid','rounding']]]) {
    if (computed[key]) for (const field of [key, ...inputs]) used.add(field);
  }
  if ([...FIELDS].some(key => Object.hasOwn(value,key) && !used.has(key))) {
    throw new Error('An explicit financial component lacks the other fields needed to check its equation');
  }
  const record = Object.fromEntries(Object.entries(value).filter(([key]) => !FIELDS.has(key)));
  const totals = ['total', 'amount', side + '_total', side + '_amount'].filter(key => record[key] != null);
  if (totals.length) check(`total on ${basis} basis`, decimal(record[totals[0]]), effective[basis]);
  else record.total = format(effective[basis]);
  return {record, checks, issues, lines, taxes, basis, calculated: format(computed[basis]),
    scope: 'Exact checks of supplied structured arithmetic and available identifiers only; missing components are not inferred and original documents, tax-law treatment, descriptions and payment completeness are not independently verified' + (lines.some(line => line.line_adjustments) ? '; each direct line adjustment is counted once, supplied base/percentage pairs use base times percentage / 100 exactly, and their original reported amounts form the aggregates; no adjustment rounding or validation slack is inferred; paired supplied adjustment lists are compared as multisets, including occurrence counts' : '') + (lines.some(line => line.price_rounding) ? '; an explicit line price_rounding policy applies only to gross unit price minus price discount, never tax, line totals, payable totals or cross-record differences' : '') + (policy ? `; caller-selected tax_rounding applies only to ${policy.scope === 'category' ? 'each supplied tax category calculation before summing reported category amounts' : 'the supplied tax_unrounded amount, without checking its taxable base or rate'}; legal eligibility is not established, and totals or cross-record differences are never rounded by this policy` : '')};
}

export function compareTaxes(invoice, ledger, {subtract, format}) {
  const checks = [], issues = [];
  if (!invoice?.taxes.length || !ledger?.taxes.length) return {checks, issues};
  const remaining = [...ledger.taxes];
  for (const group of invoice.taxes) {
    const index = remaining.findIndex(other => other.id === group.id && sameRate(other.rate, group.rate, subtract));
    const label = `Tax category ${group.id} ${rateLabel(group.rate, format)}`;
    if (index < 0) { issues.push(`${label} is supplied in invoice but missing from ledger`); continue; }
    const [other] = remaining.splice(index, 1);
    for (const key of ['taxable', 'tax']) {
      if (subtract(other[key], group[key]).n === 0n) checks.push(`${label} ${key} matches between invoice and ledger: ${format(group[key])}`);
      else issues.push(`${label} ${key} mismatch: invoice ${format(group[key])}, ledger ${format(other[key])}`);
    }
  }
  for (const group of remaining) issues.push(`Tax category ${group.id} ${rateLabel(group.rate, format)} is supplied in ledger but missing from invoice`);
  return {checks, issues};
}

export function compareLines(invoice, ledger, {subtract, format}) {
  const checks = [], issues = [];
  if (!invoice?.lines.length || !ledger?.lines.length) return {checks, issues};
  const other = new Map(ledger.lines.map(line => [line.id, line]));
  for (const line of invoice.lines) {
    const match = other.get(line.id);
    if (!match) { issues.push(`Line ID ${line.id} is supplied in invoice but missing from ledger`); continue; }
    other.delete(line.id);
    if (line.unit_code && match.unit_code) {
      if (line.unit_code === match.unit_code) checks.push(`Line ${line.id} unit_code matches between invoice and ledger: ${line.unit_code}`);
      else issues.push(`Line ${line.id} unit_code mismatch: invoice ${line.unit_code}, ledger ${match.unit_code}; no unit conversion is inferred`);
    }
    if (line.line_adjustments && match.line_adjustments) {
      // An unordered multiset: reordering is harmless, duplicate occurrences
      // must match, and numerically equivalent decimal scales are equivalent.
      const equivalent = (a, b) => a.kind === b.kind &&
        subtract(a.amount, b.amount).n === 0n &&
        ['base_amount', 'percentage'].every(key => !a[key] || !b[key] || subtract(a[key], b[key]).n === 0n);
      const remaining = [...match.line_adjustments];
      // Match explicit detail first, and prefer same-detail matches before an
      // amount-only record. Missing optional operands are not disagreements.
      const ordered = [...line.line_adjustments].sort((a, b) => Number(Boolean(b.base_amount)) - Number(Boolean(a.base_amount)));
      for (const adjustment of ordered) {
        let index = remaining.findIndex(other => equivalent(adjustment, other) && Boolean(adjustment.base_amount) === Boolean(other.base_amount));
        if (index < 0) index = remaining.findIndex(other => equivalent(adjustment, other));
        if (index >= 0) {
          remaining.splice(index, 1);
          checks.push(`Line ${line.id} ${adjustment.kind} adjustment amount/occurrence and available paired base/percentage match between invoice and ledger: ${format(adjustment.amount)}; absent optional operands are not inferred`);
        } else issues.push(`Line ${line.id} ${adjustment.kind} adjustment occurrence ${format(adjustment.amount)} with its supplied base/percentage detail is present in invoice but missing or different in ledger`);
      }
      for (const adjustment of remaining) issues.push(`Line ${line.id} ${adjustment.kind} adjustment occurrence ${format(adjustment.amount)} with its supplied base/percentage detail is present in ledger but missing or different in invoice`);
    }
    for (const key of ['line_total', 'quantity', 'unit_price', 'base_quantity', 'gross_unit_price', 'price_discount', 'price_discount_factor']) {
      if (!line[key] || !match[key]) continue;
      if (subtract(match[key], line[key]).n === 0n) checks.push(`Line ${line.id} ${key} matches between invoice and ledger: ${format(line[key])}`);
      else issues.push(`Line ${line.id} ${key} mismatch: invoice ${format(line[key])}, ledger ${format(match[key])}`);
    }
  }
  for (const id of other.keys()) issues.push(`Line ID ${id} is supplied in ledger but missing from invoice`);
  return {checks, issues};
}
