// Public specification selection; never evaluate or fabricate a consumer file.
import data from './credit-verification-data.js';

export function creditVerificationEvidence(text, models) {
  // These are FICO specifications, not universal eligibility rules. Unknown,
  // mixed and alternative models retain their current scoped abstention.
  if (models.length !== 1 || models[0].family !== 'FICO' ||
      (models[0].version && !models[0].documented) ||
      /\b(?:UltraFICO|XD|NextGen|SBSS|small[- ]business)\b/i.test(text)) return null;
  const selected = [], explanations = [];
  const inquiries = /\binquir(?:y|ies)\b/i.test(text);
  const hardInquiry = inquiries && /\bhard\b|\bcredit[- ]application\b/i.test(text);
  if (hardInquiry && /\b(?:years?|months?|remain|stay)\b|\bhow\s+long\b/i.test(text)) {
    const fact = data.facts.hard_inquiry_duration;
    selected.push('hard_inquiry_duration');
    explanations.push(`Hard inquiries can remain on credit reports for up to ${fact.maximum_report_retention_months} months, but FICO considers only the prior ${fact.fico_consideration_months} months. Reporting duration is distinct from scoring consideration or the time a particular score takes to recover.`);
  }
  if (hardInquiry && /\b(?:points?|impact|affect|reduce|lower|drop)\b/i.test(text)) {
    const fact = data.facts.hard_inquiry_impact;
    selected.push('hard_inquiry_impact');
    explanations.push(`For most people, FICO describes a drop of less than ${fact.typical_additional_inquiry_drop_less_than_points} points from one additional inquiry. The impact varies with credit history; it is not a fixed deduction or an exact prediction for a consumer.`);
  }
  const rateShopping = /\brate[- ]shopping\b/i.test(text);
  if (rateShopping) {
    const fact = data.facts.rate_shopping;
    selected.push('rate_shopping');
    explanations.push(`For qualifying mortgage/home, auto and student-loan rate shopping, FICO groups inquiries for the same loan type for scoring within a ${fact.older_formula_window_days}-day span in older formulas or a ${fact.newest_formula_window_days}-day span in newest formulas, and ignores eligible inquiries made in the ${fact.prior_to_scoring_buffer_days} days prior to scoring. The lender chooses the formula; these sources do not identify an exact window for a named version. Grouping is for scoring, not removal from the credit report.`);
    if (/\bcredit\s+cards?\b|\bpersonal[- ]loans?\b/i.test(text)) {
      selected.push('rate_shopping_exceptions');
      explanations.push('FICO does not extend this mortgage/auto/student-loan grouping treatment to hard credit-card or personal-loan application inquiries. This is FICO guidance; other scoring models can differ.');
    }
  }
  const minimumTopic = /\b(?:minimum|valid|qualif(?:y|ies|ication)|requirement|eligib(?:le|ility))\b/i.test(text) ||
    /\b(?:how\s+long|how\s+recently)\b.*\b(?:account|reported)\b/i.test(text);
  const fileTopic = /\b(?:credit\s+(?:report|file)|accounts?|deceased|report(?:ed|ing)|scoring)\b/i.test(text);
  if (minimumTopic && fileTopic && !/\b(?:mortgage|Fannie\s+Mae|DTI|debt[- ]to[- ]income)\b/i.test(text)) {
    selected.push('minimum_requirements');
    explanations.push('FICO published minimum file criteria require at least one account open for six months or more AND at least one account reported to the credit bureau within the past six months AND no indication of deceased on the credit report. A single account or multiple accounts may satisfy the account criteria; in rare cases qualification can differ across FICO Score versions.');
  }
  const inquiryTopic = /\binquir(?:y|ies)\b|\b(?:check(?:ing)?|review(?:s|ing)?)\b.*\bcredit\s+(?:report|account)\b/i.test(text);
  const nonCountedTopic = /\b(?:soft|consumer[- ]initiated|promotional|administrative|pre[- ]?approv(?:ed|al)|employer)\b|\b(?:my|your)\s+own\b|\bexisting\s+lender\b/i.test(text);
  if (inquiryTopic && nonCountedTopic) {
    selected.push('soft_inquiries');
    explanations.push('FICO does not count consumer-initiated credit-report checks, promotional/pre-approved-offer inquiries, administrative reviews of existing accounts, or inquiries marked as coming from employers. These non-counted categories are distinct from hard credit-application inquiries.');
  }
  // Preserve the already sourced DTI/salary reference path and its projections.
  if (/\b(?:salary|salaries|occupation|employer|employment\s+history|date\s+employed)\b/i.test(text) &&
      !inquiryTopic && !/\bDTI\b|\bdebt[- ]to[- ]income\b/i.test(text)) {
    selected.push('excluded_income_employment');
    explanations.push('FICO scores do not consider salary, occupation, title, employer, date employed or employment history. Lenders and other scoring systems may consider this information separately.');
  }
  if (/\b(?:personal\s+age|(?:my|your|consumer(?:\x27s)?)\s+age)\b/i.test(text)) {
    selected.push('excluded_personal_age');
    explanations.push('FICO scores do not consider personal age; other types of scores may. This is distinct from credit-account age, which contributes to the length-of-credit-history factor.');
  }
  if (!selected.length) return null;
  const sourceNames = [...new Set(selected.flatMap(id => data.facts[id].source_names))];
  return {evidence: selected.map(rule_id => {
    const {source_names, ...fact} = data.facts[rule_id];
    return {rule_id, ...fact, consumer_file_verified: false,
      source_urls: source_names.map(name => data.sources[name].url)};
  }), explanation: explanations.join(' '), sources: sourceNames.map(name => data.sources[name])};
}
