// Deterministic rendering of verified metadata; no generated filing facts.
export function historicalSummary(answer) {
  if (answer.status !== 'ok' || answer.freshness || answer.fiscal_period || !['10-K', '10-Q'].includes(answer.form) ||
      !answer.window?.complete_requested_period || answer.filing_count > 3 ||
      !/^https:\/\/data\.sec\.gov\/submissions\//.test(answer.source || '')) return answer.summary;
  const kind = answer.form === '10-K' ? 'annual report' : 'quarterly report';
  let summary = `${answer.issuer} filed ${answer.filing_count} Form ${answer.form} ${kind}${answer.filing_count === 1 ? '' : 's'} with the SEC during ${answer.period}.`;
  if (answer.filing_count) summary += '\n' + answer.records.map((r, i) =>
    `${i + 1}. ${answer.filings[i]}${r.accepted_at ? `; accepted by SEC ${r.accepted_at} (UTC)` : ''}\n${r.document_url || r.index_url}`).join('\n');
  summary += `\nThe count is for filing dates ${answer.window.start} through ${answer.window.end}, inclusive, and exactly Form ${answer.form}; /A amendments are excluded. Report-period ends and acceptance times are not filing dates. Source: SEC EDGAR submissions metadata, ${answer.source}, retrieved ${answer.as_of}. Public metadata only; no filing-body financial disclosures are inferred.`;
  return summary;
}
