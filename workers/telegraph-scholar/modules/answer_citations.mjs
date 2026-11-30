// Keep source links and excerpt reuse credits with the canonical answer when
// a consumer extracts only that field. No new facts or research claims added.
export function citeAnswer(body) {
  if (!body.answer || !body.sources?.length) return body;
  const links = [...new Set(body.sources)];
  const citations = `Sources: ${links.join("; ")}.`;
  const credit = (body.page_url || body.studies?.length) && body.attribution ? body.attribution : "";
  const answer = `${body.answer} ${citations}${credit ? ` ${credit}` : ""}`;
  return {...body, answer, summary:answer, answer_content:body.answer,
    inline_source_citations:links, inline_excerpt_attribution:credit || null};
}
