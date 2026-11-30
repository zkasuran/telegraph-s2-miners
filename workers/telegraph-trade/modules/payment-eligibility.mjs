// Small factual constraints from cited provider documents; no copied documentation prose.
// Website documentation is not MIT-licensed. See the source/licence card for the
// narrow factual-use basis and the restriction on redistributing archived page text.
import rulesText from './eligibility.json';
const rules = JSON.parse(rulesText);
const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '').trim();

function value(url, key, pattern) {
  const values = [...new Set(url.searchParams.getAll(key).map(v => v.trim().toUpperCase()).filter(Boolean))];
  if (values.length > 1 || (values.length && !pattern.test(values[0]))) {
    return {value:null, error:`Supply one ${key} in the documented code format.`};
  }
  return {value:values[0] || null, error:null};
}

function check(code, allowed, disputed = []) {
  if (!code || !allowed || disputed.includes(code)) return null;
  return allowed.includes(code);
}

function assess(rule, currency, customer, merchant) {
  const currencySupported = check(currency, rule.currencies);
  const customerSupported = check(customer, rule.customer_countries);
  const merchantSupported = check(merchant, rule.merchant_countries, rule.merchant_disputed_countries);
  const results = [currencySupported, customerSupported, merchantSupported];
  const documentedConstraintsPass = results.includes(false) ? false : results.every(result => result === true) ? true : null;
  const checks = [];
  for (const [label, input, result] of [['currency',currency,currencySupported],
    ['customer country',customer,customerSupported],['merchant country',merchant,merchantSupported]]) {
    if (input) checks.push(`${label} ${input}: ${result === true ? 'listed' : result === false ? 'not listed for this provider' : 'unknown'}`);
  }
  let summary = `${rule.provider}: ${rule.name}; presentment ${rule.currencies.join(', ')}.`;
  if (rule.customer_countries) summary += ` Documented customer locations: ${rule.customer_countries.join(', ')}.`;
  else summary += ' Exact customer/bank-country coverage is not established by these documents.';
  if (checks.length) summary += ' ' + checks.join('; ') + '.';
  if (rule.source_disagreements.length) summary += ' ' + rule.source_disagreements.join('; ') + '.';
  return {provider:rule.provider, method_id:rule.code, method_codes:rule.aliases,
    currency_supported:currencySupported, customer_country_supported:customerSupported,
    merchant_country_supported:merchantSupported, documented_constraints_pass:documentedConstraintsPass,
    supported_currencies:rule.currencies, documented_customer_countries:rule.customer_countries,
    documented_merchant_countries:rule.merchant_countries,
    disputed_merchant_countries:rule.merchant_disputed_countries,
    preview_merchant_countries:rule.preview_merchant_countries,
    source_disagreements:rule.source_disagreements,
    source:rule.source, support_table:rule.support_table || null,
    independent_comparison:rule.independent_comparison || null,
    independent_region_check:rule.independent_region_check || null, summary};
}

export function eligibility(subject, url, previous) {
  const matched = rules.filter(rule => [rule.code, rule.name, ...rule.aliases].some(alias => normalize(alias) === normalize(subject)));
  const hasContext = ['provider','currency','customer_country','merchant_country','country'].some(key => url.searchParams.has(key));
  if (!matched.length && !hasContext) return null;
  // Numeric BIN/PAN requests retain their original semantics, even with geography.
  // Issuer-country metadata is not evidence of customer location or merchant acceptance.
  if (previous.input_kind === 'bin' || previous.input_kind === 'pan' || previous.input_kind === 'ambiguous') return null;
  const currency = value(url, 'currency', /^[A-Z]{3}$/);
  const customer = value(url, 'customer_country', /^[A-Z]{2}$/);
  const merchant = value(url, 'merchant_country', /^[A-Z]{2}$/);
  const providerValues = [...new Set(url.searchParams.getAll('provider').map(v => v.trim().toLowerCase()).filter(Boolean))];
  const errors = [currency.error, customer.error, merchant.error].filter(Boolean);
  if (providerValues.length > 1 || (providerValues[0] && !['stripe','adyen'].includes(providerValues[0]))) {
    errors.push('Provider coverage is limited to an explicit stripe or adyen value.');
  }
  if (url.searchParams.has('country')) errors.push('country is ambiguous; supply customer_country or merchant_country explicitly.');
  const provider = providerValues.length === 1 ? providerValues[0] : null;
  const selected = provider ? matched.filter(rule => rule.provider === provider) : matched;
  const byProvider = errors.length ? [] : selected.map(rule => assess(rule,currency.value,customer.value,merchant.value));
  let summary = errors.length ? errors.join(' ') : !selected.length
    ? 'No documented country/currency rule is available for this exact method and provider.'
    : byProvider.map(row => row.summary).join(' ');
  if (!provider && byProvider.length > 1) summary += ' Select a provider to resolve provider-specific differences.';
  summary += ' This is a fetched documentation snapshot. Merchant enablement, bank participation, account standing and payment authorization remain unverified.';
  const recognized = selected.length > 0 || previous.method_recognized === true;
  const single = byProvider.length === 1 ? byProvider[0] : null;
  // Put the qualified answer before detailed evidence for bounded consumers.
  return {intent:'PAYMENT_METHOD_VERIFY_GENERAL', network:previous.network || null,
    issuing_bank:null, issuing_country:null, card_type:null, valid:null, luhn_valid:null,
    input_kind:'method_name', found:recognized, method_recognized:recognized,
    summary, answer:summary, signal:summary, payment_method:selected[0]?.name || previous.payment_method || null,
    scheme:previous.scheme || selected[0]?.name || null, method_kind:previous.method_kind || 'provider_method',
    provider, currency:currency.value, customer_country:customer.value, merchant_country:merchant.value,
    currency_supported:single?.currency_supported ?? null,
    customer_country_supported:single?.customer_country_supported ?? null,
    merchant_country_supported:single?.merchant_country_supported ?? null,
    documented_constraints_pass:single?.documented_constraints_pass ?? null,
    eligible:null, eligibility_scope:'Only explicit documented country/currency constraints; not live merchant or account eligibility',
    validation_errors:errors, by_provider:byProvider,
    sources:[...new Set(byProvider.flatMap(row => [row.source.url,row.support_table?.url,row.independent_comparison?.source.url,row.independent_comparison?.stripe_source.url,row.independent_region_check?.source.url]).filter(Boolean))],
    recognition_evidence:previous.source_records || [],
    confidence:previous.confidence || 0, confidence_scope:'Inherited operational recognition setting; not a probability of acceptance',
    as_of:new Date().toISOString()};
}
