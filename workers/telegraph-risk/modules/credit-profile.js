// Published definitions and lender-specific references, not borrower risk labels.
import data from './credit-profile-data.js';

function amount(text, label) {
  const pattern = new RegExp('\\b' + label + '\\s*(?:is|of|:|=)\\s*\\$?([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]{1,2})?)(?![0-9]|[.,]\\d)', 'gi');
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1) return null;
  const tail = text.slice(matches[0].index + matches[0][0].length);
  if (/^\s*(?:(?:or|and)\s*\$?\d|to\b|[-–—/]|,\s*\d)/i.test(tail)) return null;
  return {value: Number(matches[0][1].replace(/,/g, '')), input_text: matches[0][0]};
}

// Explicit monthly totals only: do not treat a principal balance, annual salary,
// net income, mixed currencies, alternatives or rounded approximations as DTI.
function monthlyAmount(text, label) {
  const pattern = new RegExp('\\b' + label + '\\s*(?:is|are|of|:|=)\\s*(\\$?)([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]{1,2})?)(?![0-9]|[.,]\\d)', 'gi');
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1) return null;
  const match = matches[0], tail = text.slice(match.index + match[0].length);
  if (/^\s*(?:(?:or|and)\s*\$?\d|to\b|[-–—/]|,\s*\d|%|percent\b|[eE][+-]?\d|[kmb]\b|(?:USD|EUR|GBP|JPY|CAD|AUD|CHF|CNY)\b)/i.test(tail)) return null;
  const value = Number(match[2].replace(/,/g, ''));
  if (!Number.isSafeInteger(Math.round(value * 100))) return null;
  return {value, currency_marker: match[1], input_text: match[0]};
}

export function creditProfileEvidence(subject) {
  const utilizationTopic = /\b(?:credit|revolving)\s+utili[sz]ation\b|\butili[sz]ation\s+(?:ratio|rate)\b/i.test(subject);
  const dtiTopic = /\bDTI\b|\bdebt[- ]to[- ]income\b/i.test(subject);
  const fannieTopic = /\bFannie\s+Mae\b/i.test(subject) && dtiTopic;
  if (!utilizationTopic && !dtiTopic) return null;
  const evidence = {}, explanations = [], sources = [];
  // Existing publisher-specific policy answers retain their original content.
  if (dtiTopic && !fannieTopic) {
    sources.push(data.sources.wells_dti, data.sources.chase_dti, data.sources.boa_dti);
    evidence.dti = {formula: '100 * monthly debt payments / gross monthly income',
      income_basis: 'Gross monthly income before taxes and other deductions',
      ratio_type: 'Total/back-end debt-to-income', computed_percent: null,
      input_scope: 'Unverified request-stated same-currency monthly totals only',
      direct_credit_score_factor: false, approval_decision: null};
    const debts = monthlyAmount(subject, '(?:total\\s+)?monthly\\s+debts?(?:\\s+payments?)?');
    const income = monthlyAmount(subject, 'gross\\s+monthly\\s+income');
    const uncertain = /\b(?:not|never|approximately|about|between|least|most|annual|yearly|net|after[- ]tax)\b|[€£¥]/i.test(subject);
    if (debts && income && income.value > 0 && debts.currency_marker === income.currency_marker && !uncertain &&
        Number.isFinite(debts.value / income.value)) {
      evidence.dti.computed_percent = 100 * debts.value / income.value;
      evidence.dti.request_stated_monthly_debt_payments = debts.value;
      evidence.dti.request_stated_gross_monthly_income = income.value;
      evidence.dti.input_text = [debts.input_text, income.input_text];
      explanations.push(`Using only the request-stated monthly totals, ${debts.value} divided by ${income.value}, multiplied by 100, gives ${evidence.dti.computed_percent}% debt-to-income (DTI).`);
    }
    explanations.push('Total debt-to-income (DTI) is 100 times monthly debt payments divided by gross monthly income before taxes and other deductions. It compares required monthly payments, not outstanding loan principal, with income; it is distinct from revolving credit utilization.');
    if (/\bfront[- ]end\b|\bback[- ]end\b|\bhousing\s+ratio\b/i.test(subject)) {
      evidence.dti.front_end_scope = 'Housing expenses only divided by gross monthly income';
      evidence.dti.back_end_scope = 'All monthly debt obligations including housing divided by gross monthly income';
      explanations.push('The front-end ratio counts housing expenses only; the back-end ratio includes housing and the other monthly debt obligations.');
    }
    if (/\b(?:FICO|credit\s+scores?|scoring\s+factor)\b/i.test(subject)) {
      explanations.push('DTI itself does not directly calculate a credit score; debt balances can affect both measures. Lenders can consider DTI separately.');
      if (/\bFICO\b/i.test(subject)) {
        sources.push(data.sources.fico_excluded);
        evidence.dti.fico_income_factor = false;
        explanations.push('FICO excludes salary from its score, though lenders may consider it separately.');
      }
    }
    explanations.push('This is a public definition or arithmetic check of request text, not verification of income or debts, a borrower score, or a lending approval. Product-specific lender eligibility requirements must be checked separately.');
  }
  if (utilizationTopic) {
    sources.push(data.sources.experian_utilization, data.sources.equifax_utilization);
    evidence.utilization = {formula: '100 * total revolving balance / total revolving credit limit',
      general_guideline_percent: data.utilization_guideline_percent,
      computed_percent: null, input_scope: 'Unverified request-stated totals only',
      guideline_scope: 'General guidance, not a universal scoring cutoff or exact score formula'};
    const balance = amount(subject, 'total\\s+revolving\\s+balance');
    const limit = amount(subject, 'total\\s+(?:revolving\\s+)?credit\\s+limit');
    if (balance && limit && limit.value > 0 && Number.isFinite(balance.value / limit.value) &&
        !/\b(?:not|approximately|about|between|least|most)\b/i.test(subject)) {
      evidence.utilization.computed_percent = 100 * balance.value / limit.value;
      evidence.utilization.request_stated_balance = balance.value;
      evidence.utilization.request_stated_limit = limit.value;
      evidence.utilization.input_text = [balance.input_text, limit.input_text];
      explanations.push(`The request-stated total revolving balance ${balance.value} divided by total credit limit ${limit.value}, multiplied by 100, gives ${evidence.utilization.computed_percent}% utilization.`);
    }
    explanations.push(`Revolving credit utilization is 100 times total revolving balances divided by total revolving credit limits. The bureaus publish general ${data.utilization_guideline_percent}% guidance; lower utilization can help, but this is not a universal score cutoff and does not calculate or authenticate a credit score.`);
  }
  if (fannieTopic) {
    sources.push(data.sources.fannie_dti);
    evidence.fannie_mae_dti = {standard_manual_maximum_percent: data.manual_dti_percent,
      conditional_manual_maximum_percent: data.conditional_manual_dti_percent,
      conditional_manual_requirements: 'Credit score and reserve requirements in the Fannie Mae Eligibility Matrix',
      desktop_underwriter_maximum_percent: data.du_dti_percent,
      exceptions_exist: true, scope: 'Fannie Mae Selling Guide B3-6-02; transaction-specific exceptions apply; not a universal lender or Qualified Mortgage limit'};
    explanations.push(`Fannie Mae's published standard maximum total DTI is ${data.manual_dti_percent}% for manually underwritten loans, extendable to ${data.conditional_manual_dti_percent}% when its Eligibility Matrix credit-score and reserve requirements are met. For Desktop Underwriter (DU) casefiles the published maximum is ${data.du_dti_percent}%. The guide lists transaction-specific exceptions; these are Fannie Mae policy references, not universal lender or Qualified Mortgage limits and not an individual approval decision.`);
  }
  return {evidence, explanation: explanations.join(' '), sources};
}
