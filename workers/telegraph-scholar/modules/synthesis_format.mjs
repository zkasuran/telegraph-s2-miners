// Presentation only: preserve complete primary excerpts, bibliographic attribution
// and every scope qualification. No paraphrasing or generated scientific summary.
export function synthesisFormat(instructions = []) {
  let format = 'default';
  for (const directive of instructions) {
    if (/\b(?:return|provide|give)\s+(?:the\s+)?answer\s+as\s+JSON\b/i.test(directive)) format = 'json';
    else if (/\buse\s+bullet\s+points\b/i.test(directive)) format = 'bullets';
    else if (/\b(?:answer\s+in\s+one\s+paragraph|(?:return|provide|give)\s+a\s+one[- ]paragraph\s+answer)\b/i.test(directive)) format = 'one_paragraph';
    else if (/\b(?:answer\s+in|respond\s+in)\s+plain\s+text\b/i.test(directive)) format = 'default';
  }
  return format;
}

export function closingExcerpt(finding) {
  // A fixed, source-extractive presentation rule. Take the final two complete
  // sentences as one contiguous span; never rewrite, rank by reward, or omit
  // text from the complete excerpt retained below. Short conclusions stay whole.
  const text = finding.conclusion;
  const boundaries = [...text.matchAll(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/g)];
  const start = boundaries.length >= 2 ? boundaries.at(-2).index + boundaries.at(-2)[0].length : 0;
  return text.slice(start);
}

export function renderSynthesis(findings, limitations, instructions = []) {
  const format = synthesisFormat(instructions);
  // Show evidence from every cited source before the long source-specific
  // abstracts. These are labelled closing excerpts, not a generated consensus.
  // Full titles, authors, source text and limitations remain in the answer.
  const overview = findings.map(p => `[${p.id}] ${p.year ?? 'Year not reported'}: ${closingExcerpt(p)}`);
  const scope = 'Across-source closing excerpts (not a pooled conclusion); complete source text and attribution follow.';
  const excerpts = findings.map(p => `[${p.id}] "${p.title}"${p.year ? ` (${p.year})` : ''} — ${p.excerpt_kind === 'primary_abstract_conclusion' ? 'primary abstract conclusion' : 'primary unstructured abstract'}: ${p.conclusion}`);
  const citations = findings.map(p => `[${p.id}] ${p.authors}, ${p.year ?? 'year not reported'}. ${p.url}`);
  if (format === 'json') return JSON.stringify({
    overview: {selection_rule:scope, excerpts:findings.map(p => ({id:p.id, year:p.year, closing_excerpt:closingExcerpt(p)}))},
    findings: findings.map(p => ({id:p.id, title:p.title, authors:p.authors,
      year:p.year, excerpt_kind:p.excerpt_kind, conclusion:p.conclusion, url:p.url})),
    limitations, source_count:findings.length, sources:findings.map(p => p.url)
  });
  if (format === 'bullets') return scope + '\n' + overview.map(s => '- ' + s).join('\n') +
    '\n\nComplete source excerpts:\n' + excerpts.map(s => '- ' + s).join('\n') +
    '\n\nLimitations:\n' + limitations.map(s => '- ' + s).join('\n') +
    '\n\nSources:\n' + citations.map(s => '- ' + s).join('\n');
  if (format === 'one_paragraph') return [scope, ...overview, 'Complete source excerpts:', ...excerpts, ...limitations, 'Sources:', ...citations].join(' ');
  return scope + '\n\n' + overview.join('\n\n') + '\n\nComplete source excerpts:\n' + excerpts.join('\n\n') + '\n\n' + limitations.join(' ') + '\n\nSources:\n' + citations.join('\n');
}
