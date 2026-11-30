// Strict UBL monetary-component parsing. All decimal checking remains in the
// deployed exact reconciler; neither source examples nor answers are embedded.
import {decimal, subtract, format} from './invoice-reconcile.mjs';
const CAC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2';
const CBC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
const INVOICE = 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2';
const PEPPOL = 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0';
const NAME = '[A-Za-z_][A-Za-z0-9_.-]*(?::[A-Za-z_][A-Za-z0-9_.-]*)?';

function decode(text) {
  if (/[<&]/.test(text.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, ''))) {
    throw new Error('Unsupported or malformed XML entity');
  }
  return text.replace(/&([^;]+);/g, (_, name) => {
    const predefined = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
    if (Object.hasOwn(predefined, name)) return predefined[name];
    const code = name.startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    if (!(code === 9 || code === 10 || code === 13 || code >= 32 && code <= 0xd7ff ||
          code >= 0xe000 && code <= 0xfffd || code >= 0x10000 && code <= 0x10ffff)) {
      throw new Error('Invalid XML character reference');
    }
    return String.fromCodePoint(code);
  });
}

function parse(text) {
  text = text.trim().replace(/^<\?xml\s+version\s*=\s*["']1\.0["'](?:\s+encoding\s*=\s*["']UTF-8["'])?\s*\?>/i, '');
  if (text.includes('<!') || text.includes('<?') || text.includes(']]>') || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) {
    throw new Error('XML declarations, DTDs, CDATA and processing instructions are not accepted');
  }
  const tokens = text.match(/<[^>]*>|[^<]+/g) || [];
  if (tokens.join('') !== text) throw new Error('Malformed XML');
  const stack = [], roots = [];
  let count = 0;
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (stack.length) stack.at(-1).text += decode(token);
      else if (token.trim()) throw new Error('Text outside XML component');
      continue;
    }
    if (token.startsWith('</')) {
      const end = new RegExp(`^</(${NAME})\\s*>$`).exec(token);
      if (!end || !stack.length || stack.pop().qname !== end[1]) throw new Error('Mismatched XML closing element');
      continue;
    }
    const open = new RegExp(`^<(${NAME})([\\s\\S]*?)(/?)>$`).exec(token);
    if (!open || ++count > 500 || stack.length >= 16) throw new Error('Unsupported or excessive XML structure');
    const attrs = {}, namespaces = {...(stack.at(-1)?.namespaces || {})};
    let remainder = open[2];
    while (remainder.trim()) {
      const attr = new RegExp(`^\\s+(${NAME})\\s*=\\s*("[^"]*"|'[^']*')`).exec(remainder);
      if (!attr) throw new Error('Malformed XML attribute');
      if (Object.hasOwn(attrs, attr[1])) throw new Error('Duplicate XML attribute');
      attrs[attr[1]] = decode(attr[2].slice(1, -1));
      remainder = remainder.slice(attr[0].length);
    }
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'xmlns') namespaces[''] = value;
      else if (key.startsWith('xmlns:')) namespaces[key.slice(6)] = value;
    }
    const [prefix, local] = open[1].includes(':') ? open[1].split(':') : ['', open[1]];
    if (!namespaces[prefix]) throw new Error('UBL elements require declared namespaces');
    const node = {qname: open[1], local, ns: namespaces[prefix], namespaces,
      attrs: Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'xmlns' && !key.startsWith('xmlns:'))),
      children: [], text: ''};
    if (stack.length) stack.at(-1).children.push(node);
    else roots.push(node);
    if (!open[3]) stack.push(node);
  }
  if (stack.length || roots.length !== 1) throw new Error('Supply exactly one complete UBL component');
  return roots[0];
}

function aggregate(node, names) {
  if (Object.keys(node.attrs).length || node.text.trim() ||
      node.children.some(child => !names.some(([ns, name]) => child.ns === ns && child.local === name))) {
    throw new Error(`Unsupported UBL ${node.local} detail; no supplied financial element is discarded`);
  }
}
function one(node, ns, name, required = true) {
  const found = node.children.filter(child => child.ns === ns && child.local === name);
  if (found.length > 1 || required && found.length !== 1) throw new Error(`UBL ${node.local} requires one ${name}`);
  return found[0] || null;
}
function leaf(node, allowed = []) {
  if (!node || node.children.length || Object.keys(node.attrs).some(key => !allowed.includes(key)) || !node.text.trim()) {
    throw new Error('Invalid or unsupported UBL scalar field');
  }
  return node.text.trim();
}

export function normalizeUBL(text) {
  const root = parse(text);
  let currency = null;
  let peppol = false;
  const metadata = [];
  const amount = node => {
    const value = leaf(node, ['currencyID']);
    const code = node.attrs.currencyID;
    if (!/^[A-Z]{3}$/.test(code || '') || currency && currency !== code) throw new Error('All UBL monetary fields require the same explicit currencyID');
    currency = code;
    return value;
  };
  const taxGroup = node => {
    aggregate(node, [[CBC, 'TaxableAmount'], [CBC, 'TaxAmount'], [CAC, 'TaxCategory']]);
    const taxable = amount(one(node, CBC, 'TaxableAmount'));
    const tax = amount(one(node, CBC, 'TaxAmount'));
    const category = one(node, CAC, 'TaxCategory');
    aggregate(category, [[CBC, 'ID'], [CBC, 'Percent'], [CBC, 'TaxExemptionReasonCode'], [CBC, 'TaxExemptionReason'], [CAC, 'TaxScheme']]);
    const idNode = one(category, CBC, 'ID');
    const id = leaf(idNode, ['schemeID', 'schemeAgencyID']);
    const rateNode = one(category, CBC, 'Percent', false);
    const scheme = one(category, CAC, 'TaxScheme');
    aggregate(scheme, [[CBC, 'ID']]);
    const schemeNode = one(scheme, CBC, 'ID');
    const schemeID = leaf(schemeNode, ['schemeID', 'schemeAgencyID']);
    // BT-119 is optional for an invoice not subject to VAT (BR-48). Do not
    // invent a zero rate: BR-O-09 checks the explicit tax amount directly.
    const outsideVAT = schemeID.toUpperCase() === 'VAT' && id === 'O';
    if (!rateNode && !outsideVAT) throw new Error('UBL tax categories other than VAT O require an explicit Percent for arithmetic verification');
    const rate = rateNode ? leaf(rateNode) : null;
    if (!rateNode) metadata.push({category: id, scheme: schemeID, field: 'Percent',
      text: null, rule: 'BR-48/BR-O-09',
      reason: 'Absent rate retained as null; explicit category O tax amount checked against zero, not inferred from taxable amount'});
    metadata.push({category: id, scheme: schemeID, id_attributes: idNode.attrs, scheme_attributes: schemeNode.attrs});
    for (const name of ['TaxExemptionReasonCode', 'TaxExemptionReason']) {
      const detail = one(category, CBC, name, false);
      if (detail) metadata.push({category: id, field: name, text: leaf(detail, ['listID', 'listAgencyID']), attributes: detail.attrs});
    }
    // Scheme and category are separate opaque identifiers; encode unambiguously.
    return {id: JSON.stringify([schemeID, id]), taxable, rate, tax};
  };
  const taxTotal = node => {
    aggregate(node, [[CBC, 'TaxAmount'], [CAC, 'TaxSubtotal']]);
    const tax = amount(one(node, CBC, 'TaxAmount'));
    const groups = node.children.filter(child => child.ns === CAC && child.local === 'TaxSubtotal');
    if (!groups.length || groups.length > 100) throw new Error('UBL TaxTotal requires explicit TaxSubtotal detail');
    return {tax, tax_subtotals: groups.map(taxGroup)};
  };
  const monetary = node => {
    const fields = {LineExtensionAmount: 'subtotal', TaxExclusiveAmount: 'tax_exclusive',
      TaxInclusiveAmount: 'tax_inclusive', AllowanceTotalAmount: 'allowance',
      ChargeTotalAmount: 'charge', PrepaidAmount: 'prepaid', PayableRoundingAmount: 'rounding', PayableAmount: 'total'};
    aggregate(node, Object.keys(fields).map(name => [CBC, name]));
    const result = {};
    for (const [name, key] of Object.entries(fields)) {
      const field = one(node, CBC, name, false);
      if (field) result[key] = amount(field);
    }
    if (!['tax_inclusive', 'total'].every(key => Object.hasOwn(result, key))) {
      throw new Error('UBL payable verification requires TaxInclusiveAmount and PayableAmount explicitly');
    }
    // Peppol BR-CO-13 and BR-CO-16 explicitly branch on absent optional
    // adjustment elements. Absence contributes zero to these equations, rather
    // than rendering a complete supplied LegalMonetaryTotal unverifiable.
    // Required operands are never defaulted; generic JSON stays strict.
    const optional = ['PrepaidAmount', 'PayableRoundingAmount'];
    if (['subtotal', 'tax_exclusive', 'allowance', 'charge'].some(key => Object.hasOwn(result, key))) {
      optional.push('AllowanceTotalAmount', 'ChargeTotalAmount');
    }
    for (const name of optional) {
      const key = fields[name];
      if (!Object.hasOwn(result, key)) {
        result[key] = '0';
        metadata.push({field: name, text: null, arithmetic_default: '0',
          reason: 'Optional element absent from supplied LegalMonetaryTotal; zero contribution to this component equation only',
          rule: name === 'PrepaidAmount' || name === 'PayableRoundingAmount' ? 'BR-CO-16' : 'BR-CO-13'});
      }
    }
    return result;
  };
  const invoiceLine = node => {
    // Accept explicit monetary components without dropping full-document detail.
    aggregate(node, [[CBC, 'ID'], [CBC, 'InvoicedQuantity'], [CBC, 'LineExtensionAmount'],
      [CAC, 'Price'], [CAC, 'AllowanceCharge']]);
    const id = leaf(one(node, CBC, 'ID'), ['schemeID', 'schemeAgencyID']);
    const quantityNode = one(node, CBC, 'InvoicedQuantity');
    const quantity = leaf(quantityNode, ['unitCode']);
    const price = one(node, CAC, 'Price');
    aggregate(price, [[CBC, 'PriceAmount'], [CBC, 'BaseQuantity'], [CAC, 'AllowanceCharge']]);
    const baseNode = one(price, CBC, 'BaseQuantity', !peppol);
    // R120's published baseQuantity variable explicitly uses 1 when absent.
    // Apply this only under the supplied, recognized Peppol CustomizationID;
    // unprofiled UBL and generic JSON retain explicit-operand requirements.
    const base_quantity = baseNode ? leaf(baseNode, ['unitCode']) : '1';
    const unit_code = quantityNode.attrs.unitCode;
    const baseUnit = baseNode?.attrs.unitCode;
    if (!/^[A-Z0-9]{1,8}$/.test(unit_code || '') ||
        (baseUnit != null ? unit_code !== baseUnit : !peppol)) {
      throw new Error('UBL quantity requires explicit unitCode and any supplied price-base unit must match; an absent price-base unit is supported only under a declared Peppol profile');
    }
    for (const value of [quantity, base_quantity]) {
      if (!/^-?\d+(?:\.\d+)?$/.test(value)) throw new Error('UBL quantities require plain decimal notation');
      decimal(value);
    }
    if (decimal(base_quantity).n <= 0n) throw new Error('UBL price base quantity must be positive');
    const result = {id, quantity, base_quantity, unit_code,
      line_total: amount(one(node, CBC, 'LineExtensionAmount')),
      unit_price: amount(one(price, CBC, 'PriceAmount'))};
    metadata.push({line: id, field: 'quantity_units', unit_code,
      invoiced_quantity_text: quantity, base_quantity_text: base_quantity});
    if (peppol && (!baseNode || baseUnit == null)) metadata.push({line: id,
      field: 'BaseQuantity', text: baseNode ? base_quantity : null,
      ...(baseNode ? {} : {arithmetic_default: '1'}), unit_code_text: baseUnit ?? null,
      reason: 'Declared Peppol profile: R120 uses base quantity 1 when absent; optional price-base unit is not a conversion and any supplied unit must match invoiced quantity',
      rule: 'PEPPOL-EN16931-R120/R130', profile_validation: false});
    const discount = one(price, CAC, 'AllowanceCharge', false);
    if (discount) {
      // Price-level allowance is per price base, never a direct line allowance.
      // Preserve the reported net price; R046 checks it against gross minus
      // discount exactly. UBL supplies no implicit caller rounding policy.
      aggregate(discount, [[CBC, 'ChargeIndicator'], [CBC, 'Amount'], [CBC, 'BaseAmount'],
        [CBC, 'MultiplierFactorNumeric'], [CBC, 'AllowanceChargeReason'], [CBC, 'AllowanceChargeReasonCode']]);
      const indicator = leaf(one(discount, CBC, 'ChargeIndicator'));
      if (!['false', '0'].includes(indicator)) throw new Error('Only explicit UBL price discounts (ChargeIndicator false) are supported');
      result.gross_unit_price = amount(one(discount, CBC, 'BaseAmount'));
      result.price_discount = amount(one(discount, CBC, 'Amount'));
      if (decimal(result.gross_unit_price).n < 0n || decimal(result.price_discount).n < 0n) {
        throw new Error('UBL gross unit price and price discount must be nonnegative');
      }
      const detail = {line: id, field: 'price_discount', gross_unit_price_text: result.gross_unit_price,
        price_discount_text: result.price_discount, charge_indicator_text: indicator,
        rule: 'PEPPOL-EN16931-R046', rounding_policy: null};
      const factor = one(discount, CBC, 'MultiplierFactorNumeric', false);
      if (factor) {
        result.price_discount_factor = leaf(factor);
        if (!/^\d+(?:\.\d+)?$/.test(result.price_discount_factor)) throw new Error('UBL price multiplier requires a nonnegative plain decimal fraction');
        decimal(result.price_discount_factor);
        detail.multiplier_factor_text = result.price_discount_factor;
      }
      for (const name of ['AllowanceChargeReason', 'AllowanceChargeReasonCode']) {
        const reason = one(discount, CBC, name, false);
        if (reason) detail[name] = leaf(reason, ['listID', 'listAgencyID']);
      }
      metadata.push(detail);
    }
    const adjustments = node.children.filter(child => child.ns === CAC && child.local === 'AllowanceCharge');
    if (adjustments.length > 100) throw new Error('Too many supplied line adjustments');
    const entries = [];
    for (const adjustment of adjustments) {
      aggregate(adjustment, [[CBC, 'ChargeIndicator'], [CBC, 'Amount'],
        [CBC, 'BaseAmount'], [CBC, 'MultiplierFactorNumeric'],
        [CBC, 'AllowanceChargeReason'], [CBC, 'AllowanceChargeReasonCode']]);
      const indicator = leaf(one(adjustment, CBC, 'ChargeIndicator'));
      if (!['true', 'false', '1', '0'].includes(indicator)) throw new Error('Invalid UBL ChargeIndicator');
      const key = indicator === 'true' || indicator === '1' ? 'charge' : 'allowance';
      const text = amount(one(adjustment, CBC, 'Amount'));
      if (decimal(text).n < 0n) throw new Error('UBL line allowance and charge amounts must be nonnegative');
      const previous = decimal(result[key] || '0'), next = decimal(text);
      result[key] = format(subtract(previous, {n: -next.n, scale: next.scale}), 0);
      const detail = {line: id, field: key, amount_text: text, charge_indicator_text: indicator};
      const entry = {kind: key, amount: text};
      const base = one(adjustment, CBC, 'BaseAmount', false);
      const percentage = one(adjustment, CBC, 'MultiplierFactorNumeric', false);
      if (Boolean(base) !== Boolean(percentage)) {
        throw new Error('UBL line adjustment BaseAmount and MultiplierFactorNumeric must be supplied together (R041/R042)');
      }
      if (base) {
        if (!peppol) throw new Error('UBL line adjustment percentage convention requires the explicit supported Peppol CustomizationID; no unprofiled multiplier semantics are inferred');
        entry.base_amount = amount(base);
        entry.percentage = leaf(percentage);
        if (decimal(entry.base_amount).n < 0n || !/^\d+(?:\.\d+)?$/.test(entry.percentage)) {
          throw new Error('UBL line adjustment base and percentage must be nonnegative plain decimals');
        }
        decimal(entry.percentage);
        Object.assign(detail, {base_amount_text: entry.base_amount, percentage_text: entry.percentage,
          rule: 'PEPPOL-EN16931-R040/R041/R042',
          reason: 'Direct line adjustment amount = base amount times percentage divided by 100; not the price-discount fraction convention. Exact check without validation slack or inferred rounding.'});
      }
      entries.push(entry);
      for (const name of ['AllowanceChargeReason', 'AllowanceChargeReasonCode']) {
        const reason = one(adjustment, CBC, name, false);
        if (reason) detail[name] = leaf(reason, ['listID', 'listAgencyID']);
      }
      metadata.push(detail);
    }
    // Preserve every occurrence when supplied base/percentage detail requires
    // the new arithmetic path. Existing amount-only components keep their shape.
    if (entries.some(entry => Object.hasOwn(entry, 'base_amount'))) result.line_adjustments = entries;
    return result;
  };
  let record;
  let hasLines = false;
  if (root.ns === CAC && root.local === 'LegalMonetaryTotal') record = {total_basis: 'payable', ...monetary(root)};
  else if (root.ns === CAC && root.local === 'TaxTotal') record = {total_basis: 'tax', ...taxTotal(root)};
  else if (root.ns === CAC && root.local === 'TaxSubtotal') {
    const group = taxGroup(root);
    record = {total_basis: 'tax', tax: group.tax, tax_subtotals: [group]};
  } else if (root.ns === CAC && root.local === 'InvoiceLine') {
    record = {total_basis: 'subtotal', line_items: [invoiceLine(root)]};
    hasLines = true;
  } else if (root.ns === INVOICE && root.local === 'Invoice') {
    aggregate(root, [[CBC, 'CustomizationID'], [CBC, 'ID'], [CBC, 'DocumentCurrencyCode'], [CAC, 'TaxTotal'], [CAC, 'LegalMonetaryTotal'], [CAC, 'InvoiceLine']]);
    const customization = one(root, CBC, 'CustomizationID', false);
    if (customization) {
      const text = leaf(customization);
      if (text !== PEPPOL) throw new Error('Unsupported UBL CustomizationID; no profile convention is inferred');
      peppol = true;
      metadata.push({field: 'CustomizationID', text, profile_validation: false,
        reason: 'Only declared Peppol monetary-component conventions are applied; no full-document or profile conformance validation is claimed'});
    }
    const ref = one(root, CBC, 'ID', false);
    const code = one(root, CBC, 'DocumentCurrencyCode', false);
    if (code) {
      currency = leaf(code, ['listID', 'listAgencyID']);
      metadata.push({field: 'DocumentCurrencyCode', text: currency, attributes: code.attrs});
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid UBL DocumentCurrencyCode');
    }
    const legal = one(root, CAC, 'LegalMonetaryTotal', false);
    const taxes = one(root, CAC, 'TaxTotal', false);
    const lines = root.children.filter(child => child.ns === CAC && child.local === 'InvoiceLine');
    if (lines.length > 100) throw new Error('Too many supplied invoice lines');
    if (!legal && !taxes && !lines.length) throw new Error('UBL invoice summary requires monetary components');
    record = {total_basis: legal ? 'payable' : taxes ? 'tax' : 'subtotal',
      ...(legal ? monetary(legal) : {}), ...(taxes ? taxTotal(taxes) : {}),
      ...(lines.length ? {line_items: lines.map(invoiceLine)} : {})};
    hasLines = Boolean(lines.length);
    if (ref) record.reference = leaf(ref, ['schemeID', 'schemeAgencyID']);
  } else throw new Error('Supported UBL roots are Invoice monetary summary, InvoiceLine monetary component, LegalMonetaryTotal, TaxTotal and TaxSubtotal');
  const defaults = metadata.filter(item => item.arithmetic_default === '0').map(item => item.field);
   const lineScope = hasLines ? ' Supplied InvoiceLine monetary components use net PriceAmount / explicit BaseQuantity times InvoicedQuantity, minus direct line allowances plus direct line charges (Peppol R120). Missing direct line adjustments contribute zero only in this supplied component. Units must match explicitly; no conversion or rounding tolerance is inferred.' + (metadata.some(item => item.field === 'price_discount') ? ' Item taxes and omitted full-document details are not verified. Supplied price-level discounts are checked separately as gross unit price minus price discount (Peppol R046), with an optional supplied multiplier factor checked as a fraction of gross price. They are not subtracted again from the net line total. XML does not supply a rounding policy; original net prices and sub-cent discount amounts remain exact.' : ' Price-level discounts, item taxes and omitted full-document details are not verified.') : '';
  const adjustmentScope = (defaults.length ? ` Absent optional elements (${defaults.join(', ')}) contribute zero only in the supplied LegalMonetaryTotal equations, following Peppol BR-CO-13/BR-CO-16 absence branches. This does not establish that no real-world allowance, charge or payment exists; it is not full Peppol validation or a rounding-tolerance policy.` : '') + lineScope + (peppol ? ' The supplied Peppol CustomizationID selects only published component conventions: an absent price BaseQuantity contributes 1 to R120, and its optional unitCode is not a currency or unit conversion. Required invoiced quantities and monetary amounts are never defaulted; explicitly supplied base quantities and units remain checked. The declaration does not establish Peppol conformance, and its validation slack is not applied as an exact reconciliation tolerance.' : '');
  const percentageScope = metadata.some(item => Object.hasOwn(item, 'percentage_text')) ? ' Supplied direct line allowance/charge percentages are checked as base amount times percentage / 100, independently of price discounts. Every occurrence contributes once to its allowance or charge aggregate; original reported amounts remain exact and no rounding policy or validation slack is inferred. Reasons and codes remain unverified metadata.' : '';
  return {value: JSON.stringify({...record, currency}), changed: true, format: 'ubl_' + root.local,
    metadata, adjustment_scope: adjustmentScope + percentageScope,
    scope: 'Only supplied UBL monetary components and identifiers are checked; tax exemption descriptions and code-list attributes are retained as unverified metadata. A component or projected summary is not an authenticated complete invoice or independent ledger.' + adjustmentScope + percentageScope};
}
