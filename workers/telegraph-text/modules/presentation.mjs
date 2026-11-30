// Experimental presentation only. Every appended value is existing source metadata.
// This is frozen before scorer measurement and is not a new factual answer or label.
export function withSignalProvenance(body) {
  if (body?.method !== 'exact_primary_faq_retrieval' || !body.source ||
      !body.attribution || body.summary !== body.answer) return body;
  const references = (body.source_links || []).map(link => `${link.label}: ${link.url}`);
  return {...body, summary: [body.answer, `Source: ${body.source}`,
    `Attribution: ${body.attribution}`, ...references].join('\n\n')};
}
