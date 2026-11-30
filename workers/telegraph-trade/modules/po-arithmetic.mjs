// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Supplied figures only. Exact base-10 arithmetic, distinct from PO existence.
import { normalizePOUBL } from './po-ubl.mjs';
const SCALE = 1_000_000n;
export function decimal(value) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error('Expected a decimal figure');
  const text = String(value).trim();
  if (!/^-?(?:\d{1,13}|\d{1,3}(?:,\d{3}){1,4})(?:\.\d{1,6})?$/.test(text)) throw new Error('Unsupported decimal figure');
  const [whole, fraction = ''] = text.replace(/,/g, '').replace(/^-/, '').split('.');
  return (BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, '0'))) * (text.startsWith('-') ? -1n : 1n);
}
function format(value) {
  const sign = value < 0n ? '-' : '';
  const v = value < 0n ? -value : value;
  const fraction = String(v % SCALE).padStart(6, '0').replace(/0+$/, '');
  return sign + String(v / SCALE) + (fraction ? '.' + fraction : '');
}
export function equalDecimal(a, b) {
  try { return decimal(a) === decimal(b); } catch { return null; }
}
const ALIASES = {
  subtotal: ['subtotal', 'sub_total', 'net_total', 'net_amount'],
  tax: ['tax', 'vat', 'gst', 'sales_tax'], shipping: ['shipping', 'freight', 'delivery'],
  discount: ['discount'], total: ['total', 'grand_total', 'total_due', 'amount_due', 'invoice_total']
};
// Currency decorations are lexical, never an FX conversion. Require the caller's
// explicit currency and remove exactly one matching ISO-code decoration. The
// Philippine P/peso sign is accepted only in an explicitly PHP-priced document.
// Quantities and price bases still use decimal() directly, without money tokens.
export function monetaryDecimal(value, currency) {
  try { return decimal(value); } catch (error) {
    if (typeof value !== 'string' || !/^[A-Z]{3}$/.test(currency || '')) throw error;
    let text = value.trim();
    const prefix = new RegExp(`^${currency}\\s*`, 'i');
    const suffix = new RegExp(`\\s*${currency}$`, 'i');
    if (prefix.test(text)) text = text.replace(prefix, '');
    else if (suffix.test(text)) text = text.replace(suffix, '');
    else if (currency === 'PHP' && /^[P₱]/.test(text)) text = text.slice(1).trim();
    else throw error;
    return decimal(text);
  }
}
function figure(object, names, parse = decimal) {
  const values = names.filter(key => Object.hasOwn(object, key)).map(key => parse(object[key]));
  if (values.some(v => v !== values[0])) throw new Error('Conflicting arithmetic aliases');
  return values[0];
}
function lineValue(line, names) { return figure(line, names); }

export function arithmeticChecks(text) {
  const checks = [], issues = [], skipped = [], amounts = {}, line_calculations = [], total_calculations = [], defaulted_total_fields = [];
  let lines = [], obj = {}, currency = null, ubl = null;
  try {
    if (String(text).trim().startsWith('<')) {
      ubl = normalizePOUBL(text);
      text = ubl.value;
      skipped.push(...ubl.unperformed_checks);
    }
    if (String(text).trim().startsWith('{')) {
      const root = JSON.parse(text);
      obj = root.params ?? root;
       currency = typeof obj.currency === 'string' ? obj.currency.trim().toUpperCase() : obj.currency;
      if ('items' in obj || 'line_items' in obj) {
        if ('items' in obj && 'line_items' in obj) throw new Error('Multiple line-item containers');
        lines = obj.items ?? obj.line_items;
        if (!Array.isArray(lines) || lines.length > 200) throw new Error('Unsupported line-item list');
      }
    } else {
      // Explicit equations only; prose/table numbers are never guessed as prices.
      const number = '-?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{1,6})?';
      const equation = new RegExp(`(?<![\\w.,+-])(${number})\\s*(?:x|\\*|@)\\s*[$€£¥]?\\s*(${number})\\s*=\\s*[$€£¥]?\\s*(${number})(?![\\w.,%])`, 'gi');
      lines = [...String(text).matchAll(equation)].map(m => ({quantity:m[1], unit_price:m[2], line_total:m[3]}));
      if (lines.length > 200) throw new Error('Unsupported line-item list');
      const totals = new RegExp(`(?:^|[;\\n])\\s*(subtotal|sub total|net total|net amount|sales tax|tax|vat|gst|shipping|freight|delivery|discount|grand total|total due|amount due|invoice total|total)\\s*[:=]?\\s*[$€£¥]?\\s*(${number})(?![\\w.,%])`, 'gi');
      for (const m of String(text).matchAll(totals)) {
        const key = m[1].toLowerCase().replace(/ /g, '_');
        if (key in obj && decimal(obj[key]) !== decimal(m[2])) throw new Error('Conflicting stated totals');
        obj[key] = m[2];
      }
    }
    const values = {};
    for (const [key, aliases] of Object.entries(ALIASES)) {
      values[key] = figure(obj, aliases, value => monetaryDecimal(value, currency));
      if (values[key] !== undefined) amounts[key] = format(values[key]);
    }
    if (typeof currency === 'string' && /^[A-Z]{3}$/.test(currency)) amounts.currency = currency;
    let statedSum = 0n, complete = lines.length > 0;
    const digits = ({USD:2, EUR:2, GBP:2, SEK:2, JPY:0, BHD:3, KWD:3})[currency];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || typeof line !== 'object' || Array.isArray(line)) throw new Error('Unsupported line item');
      const qty = lineValue(line, ['quantity', 'qty']);
      const price = figure(line, ['unit_price', 'price'], value => monetaryDecimal(value, currency));
      const stated = figure(line, ['line_total', 'line_extension_amount'], value => monetaryDecimal(value, currency));
      const base = lineValue(line, ['base_quantity']) ?? SCALE;
      if (base <= 0n) throw new Error('Price base quantity must be positive');
      if (stated === undefined) complete = false;
      else statedSum += stated;
      if (qty === undefined || price === undefined || stated === undefined) {
        skipped.push(`Line ${i + 1}: quantity, unit_price and line_total are all required`);
        continue;
      }
      if (Object.hasOwn(line, 'discount') || Object.hasOwn(line, 'charge')) {
        skipped.push(`Line ${i + 1}: adjusted line pricing requires an explicit calculation basis`);
        continue;
      }
      // (scaled quantity * scaled price) / scaled base gives scaled money.
      const numerator = qty * price;
      let want;
      if (ubl) {
        if (numerator % base === 0n) want = numerator / base;
        else { skipped.push(`Line ${i + 1}: an explicit UBL rounding policy is needed`); continue; }
      } else if (digits !== undefined) {
        const step = 10n ** BigInt(6 - digits);
        const den = base * step;
        const positive = numerator < 0n ? -numerator : numerator;
        want = ((positive + den / 2n) / den) * step * (numerator < 0n ? -1n : 1n);
      } else if (numerator % base === 0n) want = numerator / base;
      else { skipped.push(`Line ${i + 1}: a currency rounding basis is needed`); continue; }
      const supplied = ubl?.supporting_line_items[i];
      const directAdjustments = ubl ? line.ubl_line_adjustments || [] : [];
      const priceAllowances = ubl ? line.ubl_price_allowances || [] : [];
      let charge = 0n, allowance = 0n;
      for (const a of directAdjustments) {
        if (a.charge) charge += decimal(a.amount); else allowance += decimal(a.amount);
        if (a.base_amount !== null && a.percent !== null) {
          const numerator = decimal(a.base_amount) * decimal(a.percent), denominator = SCALE * 100n;
          if (numerator % denominator === 0n) {
            const expected = numerator / denominator;
            const equation = `line ${i + 1} ${a.charge ? 'charge' : 'allowance'}: ${a.base_amount} x ${a.percent} / 100`;
            if (expected === decimal(a.amount)) checks.push(`${equation} = ${a.amount} is correct`);
            else issues.push(`${equation} should be ${format(expected)}, stated ${a.amount}`);
          } else skipped.push(`Line ${i + 1}: adjustment percentage calculation needs an explicit rounding policy`);
        } else if (a.base_amount !== null || a.percent !== null) skipped.push(`Line ${i + 1}: adjustment percentage check needs both base and percentage`);
      }
      want += charge - allowance;
      for (const a of priceAllowances) {
        if (a.base_amount === null) { skipped.push(`Line ${i + 1}: price allowance has no gross base; net-price reconciliation not performed`); continue; }
        const expected = decimal(a.base_amount) - decimal(a.amount);
        const equation = `line ${i + 1} net price: gross ${a.base_amount} - price allowance ${a.amount}`;
        if (expected === price) checks.push(`${equation} = ${supplied.unit_price.value} is correct`);
        else issues.push(`${equation} should be ${format(expected)}, stated ${supplied.unit_price.value}`);
      }
      const defaultBase = line.base_quantity_source === 'peppol_order_3_default';
      const baseText = defaultBase ? '1 (Peppol Order 3 default; absent BaseQuantity)' : supplied?.base_quantity?.value;
      const baseUnit = defaultBase ? supplied.quantity.attributes.unitCode : supplied?.base_quantity?.attributes.unitCode;
      let formula = supplied
        ? `line ${i + 1}${supplied.line_id?.value ? ` (ID ${supplied.line_id.value})` : ''}: ${supplied.quantity.value} ${supplied.quantity.attributes.unitCode} x ${supplied.unit_price.value} / ${baseText} ${baseUnit}`
        : `line ${i + 1}: ${format(qty)} x ${format(price)} / ${format(base)}`;
      if (directAdjustments.length) formula += ` + line charges ${format(charge)} - line allowances ${format(allowance)}`;
      const statedText = supplied ? supplied.line_total.value : format(stated);
      if (ubl) line_calculations.push({line:i + 1, expected_line_total:format(want),
        stated_line_total:format(stated), currency, matches:want === stated,
        ...(defaultBase ? {price_base_quantity:'1', base_quantity_source:'peppol_order_3_default'} : {}),
        ...(directAdjustments.length || priceAllowances.length ? {line_charges:format(charge), line_allowances:format(allowance), price_allowance_applied_again:false} : {}),
        basis:directAdjustments.length || priceAllowances.length
          ? 'Exact quantity x supplied net price / base quantity + direct line charges - direct line allowances; price allowance not subtracted again; no rounding applied'
          : defaultBase ? 'Exact quantity x net price / Peppol Order 3 default base 1; absent BaseQuantity, no rounding applied' : 'Exact quantity x unit price / base quantity; no rounding applied'});
      if (want === stated) checks.push(`${formula} = ${statedText} is correct`);
      else issues.push(`${formula} should be ${format(want)}, stated ${statedText}`);
    }
    if (complete && values.subtotal !== undefined) {
      if (statedSum === values.subtotal) checks.push(`line items sum to the subtotal ${format(statedSum)}`);
      else issues.push(`line items sum to ${format(statedSum)}, stated subtotal ${format(values.subtotal)}`);
    }
    if (ubl?.monetary_totals) {
      const supplied = ubl.monetary_totals;
      const read = (key, fallback) => supplied.amounts[key] ? decimal(supplied.amounts[key].value) : fallback;
      const optionalZero = key => {
        if (!supplied.amounts[key]) defaulted_total_fields.push({field:key, value:'0', basis:'Absent optional field: Peppol Order 3 published T01 monetary-total calculation; not a supplied scalar'});
        return read(key, 0n);
      };
      const allowance = optionalZero('AllowanceTotalAmount'), charge = optionalZero('ChargeTotalAmount');
      const prepaid = optionalZero('PrepaidAmount'), rounding = optionalZero('PayableRoundingAmount');
      let sumAllowance = 0n, sumCharge = 0n;
      for (const a of supplied.document_adjustments) {
        if (a.charge) sumCharge += decimal(a.amount); else sumAllowance += decimal(a.amount);
        if (a.base_amount !== null && a.percent !== null) {
          const numerator = decimal(a.base_amount) * decimal(a.percent), denominator = SCALE * 100n;
          if (numerator % denominator === 0n) {
            const expected = numerator / denominator;
            const equation = `document ${a.charge ? 'charge' : 'allowance'}: ${a.base_amount} x ${a.percent} / 100`;
            if (expected === decimal(a.amount)) checks.push(`${equation} = ${a.amount} is correct`);
            else issues.push(`${equation} should be ${format(expected)}, stated ${a.amount}`);
          } else skipped.push('Document adjustment percentage needs an explicit rounding policy');
        } else if (a.base_amount !== null || a.percent !== null) skipped.push('Document adjustment percentage check needs both base and percentage');
      }
      const reconcile = (field, expected, equation, fallback) => {
        const stated = read(field, fallback), isDefault = !supplied.amounts[field] && fallback !== undefined;
        const matches = stated === undefined ? null : expected === stated;
        total_calculations.push({field, expected:format(expected), stated:stated === undefined ? null : format(stated), matches,
          stated_source:stated === undefined ? 'absent' : isDefault ? 'peppol_order_3_default' : 'supplied', currency,
          basis:equation + '; exact decimal arithmetic, no rounding applied'});
        if (stated !== undefined) {
          const label = isDefault ? `${field} 0 (Peppol Order 3 default; absent source field)` : `${field} ${supplied.amounts[field].value}`;
          if (matches) checks.push(`${equation} = ${label} is correct`);
          else issues.push(`${equation} should be ${format(expected)}, ${label}`);
        }
      };
      reconcile('AllowanceTotalAmount', sumAllowance, 'sum of direct document allowances', 0n);
      reconcile('ChargeTotalAmount', sumCharge, 'sum of direct document charges', 0n);
      const subtotal = read('LineExtensionAmount');
      let exclusive;
      if (subtotal !== undefined) {
        const expected = subtotal - allowance + charge;
        reconcile('TaxExclusiveAmount', expected, `LineExtensionAmount ${format(subtotal)} - document allowance total ${format(allowance)} + document charge total ${format(charge)}`);
        exclusive = read('TaxExclusiveAmount', expected);
      } else {
        skipped.push('Tax-exclusive derivation needs an explicit LineExtensionAmount');
        exclusive = read('TaxExclusiveAmount');
      }
      let inclusive;
      if (supplied.tax_amount && exclusive !== undefined) {
        const tax = decimal(supplied.tax_amount.value), expected = exclusive + tax;
        reconcile('TaxInclusiveAmount', expected, `${supplied.amounts.TaxExclusiveAmount ? 'supplied' : 'calculated'} tax-exclusive amount ${format(exclusive)} + supplied TaxAmount ${supplied.tax_amount.value}`);
        inclusive = read('TaxInclusiveAmount', expected);
      } else {
        skipped.push('Tax-inclusive reconciliation needs explicit TaxAmount and supplied or calculated tax-exclusive amount; missing tax is unknown');
        inclusive = read('TaxInclusiveAmount');
      }
      if (inclusive !== undefined) {
        reconcile('PayableAmount', inclusive - prepaid + rounding, `${supplied.amounts.TaxInclusiveAmount ? 'supplied' : 'calculated'} tax-inclusive amount ${format(inclusive)} - prepayment ${format(prepaid)} + payable rounding ${format(rounding)}`);
      } else skipped.push('Payable reconciliation needs supplied or calculated tax-inclusive amount; missing tax is not inferred');
    }
    // Missing tax, shipping or discounts are unknown, not silently zero.
    if (!ubl?.monetary_totals && values.subtotal !== undefined && values.total !== undefined) {
      if (['tax', 'shipping', 'discount'].every(key => values[key] !== undefined)) {
        const want = values.subtotal + values.tax + values.shipping - values.discount;
        if (want === values.total) checks.push(`subtotal + tax + shipping - discount = total ${format(want)} is correct`);
        else issues.push(`subtotal + tax + shipping - discount should be ${format(want)}, stated total ${format(values.total)}`);
      } else skipped.push('Grand-total reconciliation needs explicit tax, shipping and discount amounts, including zero');
    }
    return {checks:ubl ? checks.map(s => `${s} ${currency}`) : checks,
      issues:ubl ? issues.map(s => `${s} ${currency}`) : issues, amounts, lines:lines.length,
      unperformed_checks:skipped, ...(ubl ? {format:ubl.format, metadata:ubl.metadata, scope:ubl.scope,
        supporting_line_items:ubl.supporting_line_items, line_calculations,
        ...(ubl.monetary_totals ? {supporting_monetary_totals:{amounts:ubl.monetary_totals.amounts, tax_amount:ubl.monetary_totals.tax_amount,
          document_adjustments:ubl.monetary_totals.document_adjustments.map(a => a.supplied)}, total_calculations, defaulted_total_fields} : {})} : {})};
  } catch (error) {
    return {checks:[], issues:[], amounts:{}, lines:0, unperformed_checks:[`Cannot check supplied arithmetic: ${error.message}`],
      ...(String(text).trim().startsWith('<') || ubl ? {format:'ubl_unsupported', scope:'No UBL arithmetic or PO existence verified'} : {})};
  }
}
