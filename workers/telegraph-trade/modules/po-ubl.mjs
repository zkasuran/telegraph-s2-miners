// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Namespace-aware parser patterned on the downloaded invoice-ubl.mjs.
// No sample answers embedded. Only supplied Order/LineItem arithmetic is selected.
const CAC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2';
const CBC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
const ORDER = 'urn:oasis:names:specification:ubl:schema:xsd:Order-2';
const NAME = '[A-Za-z_][A-Za-z0-9_.-]*(?::[A-Za-z_][A-Za-z0-9_.-]*)?';

function decode(text) {
  if (/[<&]/.test(text.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, ''))) throw new Error('Malformed XML entity');
  return text.replace(/&([^;]+);/g, (_, name) => {
    const predefined = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'"};
    if (Object.hasOwn(predefined, name)) return predefined[name];
    const code = name.startsWith('#x') ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    if (!(code === 9 || code === 10 || code === 13 || code >= 32 && code <= 0xd7ff ||
          code >= 0xe000 && code <= 0xfffd || code >= 0x10000 && code <= 0x10ffff)) throw new Error('Invalid XML character reference');
    return String.fromCodePoint(code);
  });
}

function parse(text) {
  text = text.trim();
  if (text.length > 32000) throw new Error('UBL document too large');
  text = text.replace(/^<\?xml\s+version\s*=\s*["']1\.0["'](?:\s+encoding\s*=\s*["']UTF-8["'])?\s*\?>/i, '');
  if (text.includes('<!') || text.includes('<?') || text.includes(']]>') || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) {
    throw new Error('DTD, CDATA, comments and processing instructions are unsupported');
  }
  const tokens = text.match(/<[^>]*>|[^<]+/g) || [];
  if (tokens.join('') !== text) throw new Error('Malformed XML');
  const stack = [], roots = [];
  let count = 0;
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (stack.length) stack.at(-1).text += decode(token);
      else if (token.trim()) throw new Error('Text outside UBL component');
      continue;
    }
    if (token.startsWith('</')) {
      const end = new RegExp(`^</(${NAME})\\s*>$`).exec(token);
      if (!end || !stack.length || stack.pop().qname !== end[1]) throw new Error('Mismatched XML closing element');
      continue;
    }
    const open = new RegExp(`^<(${NAME})([\\s\\S]*?)(/?)>$`).exec(token);
    if (!open || ++count > 1200 || stack.length >= 24) throw new Error('Unsupported XML structure');
    const attrs = {}, namespaces = {...(stack.at(-1)?.namespaces || {}), xml:'http://www.w3.org/XML/1998/namespace'};
    let remainder = open[2];
    while (remainder.trim()) {
      const attr = new RegExp(`^\\s+(${NAME})\\s*=\\s*("[^"]*"|'[^']*')`).exec(remainder);
      if (!attr || Object.hasOwn(attrs, attr[1])) throw new Error('Malformed or duplicate XML attribute');
      attrs[attr[1]] = decode(attr[2].slice(1, -1));
      remainder = remainder.slice(attr[0].length);
    }
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'xmlns') namespaces[''] = value;
      else if (key.startsWith('xmlns:')) namespaces[key.slice(6)] = value;
    }
    const expanded = new Set();
    for (const key of Object.keys(attrs).filter(k => k !== 'xmlns' && !k.startsWith('xmlns:'))) {
      const [prefix, local] = key.includes(':') ? key.split(':') : ['', key];
      if (prefix && !namespaces[prefix]) throw new Error('Undeclared XML attribute prefix');
      const identity = JSON.stringify([prefix ? namespaces[prefix] : '', local]);
      if (expanded.has(identity)) throw new Error('Duplicate expanded XML attribute');
      expanded.add(identity);
    }
    const [prefix, local] = open[1].includes(':') ? open[1].split(':') : ['', open[1]];
    if (!namespaces[prefix]) throw new Error('UBL elements require declared namespaces');
    const node = {qname:open[1], local, ns:namespaces[prefix], namespaces,
      attrs:Object.fromEntries(Object.entries(attrs).filter(([k]) => k !== 'xmlns' && !k.startsWith('xmlns:'))), children:[], text:''};
    if (stack.length) stack.at(-1).children.push(node); else roots.push(node);
    if (!open[3]) stack.push(node);
  }
  if (stack.length || roots.length !== 1) throw new Error('Supply exactly one complete UBL component');
  return roots[0];
}

function children(node, ns, name) {
  const found = node.children.filter(child => child.local === name);
  if (found.some(child => child.ns !== ns)) throw new Error(`Wrong namespace for ${name}`);
  return found;
}
function one(node, ns, name) {
  const found = children(node, ns, name);
  if (found.length > 1) throw new Error(`Duplicate UBL ${name}`);
  return found[0];
}
function leaf(node, allowed = []) {
  if (!node || node.children.length || Object.keys(node.attrs).some(k => !allowed.includes(k)) || !node.text.trim()) throw new Error('Unsupported UBL scalar');
  return node.text.trim();
}

// Header identity is independent of financial validity. Only the direct Order
// ID names the sender's document; nested line, quotation and previous-order IDs
// are not aliases for it. This never creates a public-registry lookup key.
export function readPOUBLReference(text) {
  const root = parse(text);
  if (root.ns === CAC && ['LineItem', 'OrderLine'].includes(root.local)) return null;
  if (root.ns !== ORDER || root.local !== 'Order') throw new Error('Unsupported UBL document root');
  const id = one(root, CBC, 'ID');
  // Only direct seller party names identify the supplier in this document.
  // Buyer, contact, tax-registration and nested line/originator names are not
  // supplier aliases. These scalars never authenticate an issuer or an order.
  const seller = one(root, CAC, 'SellerSupplierParty');
  const party = seller && one(seller, CAC, 'Party');
  const seller_names = [];
  if (party) {
    for (const [container, scalar] of [['PartyName', 'Name'], ['PartyLegalEntity', 'RegistrationName']]) {
      for (const entry of children(party, CAC, container)) {
        const name = one(entry, CBC, scalar);
        if (name) seller_names.push({field:`Order/cac:SellerSupplierParty/cac:Party/cac:${container}/cbc:${scalar}`,
          value:leaf(name, ['languageID'])});
      }
    }
  }
  return {order_id:id ? leaf(id, ['schemeID', 'schemeAgencyID']) : null, seller_names};
}

export function normalizePOUBL(text) {
  const root = parse(text), skipped = [], metadata = [], supporting_line_items = [];
  let adjustedLines = false;
  let currency = null, lines, peppolOrder3 = false, monetaryTotals = null;
  const amount = node => {
    const value = leaf(node, ['currencyID']);
    const code = node.attrs.currencyID;
    if (!/^[A-Z]{3}$/.test(code || '') || currency && currency !== code) throw new Error('UBL monetary fields need one matching explicit currencyID; FX is not inferred');
    currency = code;
    // UBL decimal does not admit thousands separators or exponent notation.
    if (!/^-?\d{1,13}(?:\.\d{1,6})?$/.test(value)) throw new Error('Unsupported UBL decimal');
    return value;
  };
  const checkMoney = node => {
    if (node.ns === CBC && node.local.endsWith('Amount')) amount(node);
    for (const child of node.children) checkMoney(child);
  };
  const scalar = node => node ? {value:node.text.trim(), attributes:{...node.attrs}} : null;
  // The Peppol calculation uses *direct* LineItem adjustments. Price-level
  // allowances explain the already-net PriceAmount and must not be subtracted
  // from the line again. Preserve every selected scalar, including precision.
  const adjustment = node => {
    if (node.text.trim() || Object.keys(node.attrs).length || node.children.some(c =>
      !(c.ns === CBC && ['ChargeIndicator','AllowanceChargeReason','AllowanceChargeReasonCode','Amount','BaseAmount','MultiplierFactorNumeric'].includes(c.local) || c.ns === CAC && c.local === 'TaxCategory'))) {
      throw new Error('Unsupported allowance/charge calculation structure');
    }
    const indicator = one(node, CBC, 'ChargeIndicator'), money = one(node, CBC, 'Amount');
    const direction = leaf(indicator);
    if (!['true','false','1','0'].includes(direction)) throw new Error('Explicit allowance/charge boolean required');
    const value = amount(money);
    if (value.startsWith('-')) throw new Error('Allowance/charge amount must be nonnegative');
    const base = one(node, CBC, 'BaseAmount'), percent = one(node, CBC, 'MultiplierFactorNumeric');
    if (base && amount(base).startsWith('-')) throw new Error('Allowance/charge base must be nonnegative');
    if (percent && !/^\d{1,13}(?:\.\d{1,6})?$/.test(leaf(percent))) throw new Error('Unsupported allowance/charge percentage');
    return {charge:direction === 'true' || direction === '1', amount:value,
      base_amount:base ? amount(base) : null, percent:percent ? leaf(percent) : null,
      supplied:{charge_indicator:scalar(indicator), amount:scalar(money), base_amount:scalar(base), percent:scalar(percent)}};
  };
  const obj = {};
  if (root.ns === ORDER && root.local === 'Order') {
    // The published Peppol T01 calculation defaults absent price base quantity
    // to one. Restrict that interpretation to an explicit exact customization;
    // generic UBL components still require a supplied calculation basis.
    const customization = one(root, CBC, 'CustomizationID');
    peppolOrder3 = Boolean(customization && leaf(customization) === 'urn:fdc:peppol.eu:poacc:trns:order:3');
    const code = one(root, CBC, 'DocumentCurrencyCode');
    if (code) {
      currency = leaf(code, ['listID', 'listAgencyID', 'listVersionID']);
      if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid UBL DocumentCurrencyCode');
    }
    const id = one(root, CBC, 'ID');
    if (id) metadata.push({field:'ID', supplied_document_reference:leaf(id, ['schemeID', 'schemeAgencyID'])});
    const total = one(root, CAC, 'AnticipatedMonetaryTotal');
    if (total) {
      checkMoney(total);
      const subtotal = one(total, CBC, 'LineExtensionAmount'), payable = one(total, CBC, 'PayableAmount');
      if (subtotal) obj.subtotal = amount(subtotal);
      if (payable) obj.total = amount(payable);
      if (peppolOrder3) {
        const names = ['LineExtensionAmount','TaxExclusiveAmount','TaxInclusiveAmount','AllowanceTotalAmount','ChargeTotalAmount','PrepaidAmount','PayableRoundingAmount','PayableAmount'];
        if (total.text.trim() || Object.keys(total.attrs).length || total.children.some(c => c.ns !== CBC || !names.includes(c.local))) throw new Error('Unsupported monetary-total structure');
        const amounts = {};
        for (const name of names) {
          const node = one(total, CBC, name);
          if (node) { amount(node); amounts[name] = scalar(node); }
        }
        const taxTotal = one(root, CAC, 'TaxTotal'), taxAmount = taxTotal && one(taxTotal, CBC, 'TaxAmount');
        if (taxAmount) amount(taxAmount);
        monetaryTotals = {amounts, tax_amount:scalar(taxAmount),
          document_adjustments:children(root, CAC, 'AllowanceCharge').map(adjustment)};
      } else skipped.push('AnticipatedMonetaryTotal payable/tax/adjustment equations are not checked; no absent tax or adjustment is inferred as zero');
    }
    for (const tag of ['TaxTotal', 'AllowanceCharge']) for (const node of children(root, CAC, tag)) checkMoney(node);
    lines = children(root, CAC, 'OrderLine').map(node => {
      const line = one(node, CAC, 'LineItem');
      if (!line) throw new Error('OrderLine needs a LineItem');
      if (node.text.trim() || Object.keys(node.attrs).length) throw new Error('Unsupported OrderLine content');
      if (node.children.some(c => !(c.ns === CAC && c.local === 'LineItem' || c.ns === CBC && c.local === 'Note'))) {
        skipped.push('OrderLine alternatives/references are not validated; only its direct LineItem is checked');
      }
      return line;
    });
  } else if (root.ns === CAC && root.local === 'LineItem') lines = [root];
  else if (root.ns === CAC && root.local === 'OrderLine') {
    const line = one(root, CAC, 'LineItem');
    if (!line) throw new Error('OrderLine needs a LineItem');
    lines = [line];
  } else throw new Error('Supported UBL roots are Order, OrderLine and LineItem');
  if (!lines.length || lines.length > 200) throw new Error('UBL Order needs a bounded line list');
  obj.items = lines.map((node, index) => {
    if (node.text.trim() || Object.keys(node.attrs).length) throw new Error('Unsupported LineItem content');
    checkMoney(node);
    const line = {}, stated = one(node, CBC, 'LineExtensionAmount');
    if (stated) line.line_total = amount(stated);
    const qty = one(node, CBC, 'Quantity'), price = one(node, CAC, 'Price');
    const net = price && one(price, CBC, 'PriceAmount'), base = price && one(price, CBC, 'BaseQuantity');
    // Retain the supplied scalar spelling and units separately from normalized
    // arithmetic. No Number conversion, currency precision inference or item-name
    // generation. These are document observations, never authenticated PO facts.
    const supplied = scalar => scalar && !scalar.children.length
      ? {value:scalar.text.trim(), attributes:{...scalar.attrs}} : null;
    supporting_line_items.push({line:index + 1,
      line_id:supplied(one(node, CBC, 'ID')), quantity:supplied(qty),
      unit_price:supplied(net), base_quantity:supplied(base), line_total:supplied(stated)});
    const lineAdjustments = children(node, CAC, 'AllowanceCharge');
    const priceAdjustments = price ? children(price, CAC, 'AllowanceCharge') : [];
    const adjusted = lineAdjustments.length || priceAdjustments.length;
    const priceDetails = price && (price.text.trim() || Object.keys(price.attrs).length || price.children.some(c => !(c.ns === CBC && ['PriceAmount','BaseQuantity'].includes(c.local) || peppolOrder3 && c.ns === CAC && c.local === 'AllowanceCharge')));
    const knownBasic = ['ID','SalesOrderID','UUID','Note','LineStatusCode','Quantity','LineExtensionAmount','TotalTaxAmount','PartialDeliveryIndicator','AccountingCostCode','AccountingCost'];
    const knownAggregate = ['Price','AllowanceCharge','Item','Delivery','DeliveryTerms','OriginatorParty'];
    const unknownDetails = node.children.some(c => !(c.ns === CBC && knownBasic.includes(c.local) || c.ns === CAC && knownAggregate.includes(c.local)));
    if (!qty || !net || (!base && !peppolOrder3) || (adjusted && !peppolOrder3) || priceDetails || unknownDetails) {
      skipped.push(`Line ${index + 1}: only explicit quantity/net price/base quantity and unadjusted pricing are supported`);
      return line;
    }
    const quantityAttributes = ['unitCode', 'unitCodeListID', 'unitCodeListAgencyID', 'unitCodeListAgencyName'];
    const quantity = leaf(qty, quantityAttributes), baseQuantity = base ? leaf(base, quantityAttributes) : '1';
    if (!/^-?\d{1,13}(?:\.\d{1,6})?$/.test(quantity) || !/^\d{1,13}(?:\.\d{1,6})?$/.test(baseQuantity) || !/[1-9]/.test(baseQuantity)) throw new Error('UBL quantities require decimals and a positive base quantity');
    if (!qty.attrs.unitCode || base && (!base.attrs.unitCode || qty.attrs.unitCode !== base.attrs.unitCode)) {
      skipped.push(`Line ${index + 1}: quantity and price base units must explicitly match; no unit conversion is inferred`);
      return line;
    }
    line.quantity = quantity; line.unit_price = amount(net); line.base_quantity = baseQuantity;
    if (adjusted) {
      const direct = lineAdjustments.map(adjustment), atPrice = priceAdjustments.map(adjustment);
      if (atPrice.length > 1 || atPrice.some(a => a.charge)) throw new Error('Only one explicit net-price allowance is supported');
      line.ubl_line_adjustments = direct; line.ubl_price_allowances = atPrice;
      supporting_line_items.at(-1).line_adjustments = direct.map(a => a.supplied);
      supporting_line_items.at(-1).price_allowances = atPrice.map(a => a.supplied);
      adjustedLines = true;
    }
    if (!base) {
      line.base_quantity_source = 'peppol_order_3_default';
      metadata.push({line:index + 1, defaulted_price_base_quantity:'1',
        basis:'Peppol Order 3 T01-R024 calculation default for absent BaseQuantity; not a supplied scalar'});
    }
    metadata.push({line:index + 1, unit_code:qty.attrs.unitCode});
    return line;
  });
  if (!currency) throw new Error('Explicit currencyID is required for UBL arithmetic');
  obj.currency = currency;
  return {value:JSON.stringify(obj), format:'ubl_' + root.local, metadata, supporting_line_items, unperformed_checks:skipped,
    ...(monetaryTotals ? {monetary_totals:monetaryTotals} : {}),
    scope:(monetaryTotals
      ? 'Supplied UBL line/subtotal and explicit Peppol Order 3 monetary-total arithmetic. Optional allowance/charge summaries, prepayment and payable rounding default to zero only under the published T01 calculation, with absent source scalars kept absent. Missing tax is never zero. Missing tax-exclusive/inclusive intermediate totals may be calculated, never presented as supplied. Tax rates/categories, payment occurrence, delivery, authorization, document authenticity, PO existence and full Peppol conformance are not verified.'
      : 'Supplied UBL line arithmetic and stated-line subtotal only. Exact decimal products; nonterminating calculations require an explicit rounding policy. An absent price base is one only for an explicitly identified Peppol Order 3. No tax, payable, delivery, authorization, document authenticity or PO existence verification; metadata and other components are not validated.') + (adjustedLines ? ' Peppol direct line charges/allowances are applied once; price-level allowance reconciles gross to net separately. Exact adjustment percentage equations are checked only with both supplied operands; this is not full Peppol conformance or its tolerance check.' : '')};
}
