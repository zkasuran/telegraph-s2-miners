// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Source-derived excerpts, never generated findings or applicability labels.
import {createAdvisoryReviewer as previous, parseAdvisoryTarget} from './cve-publication-review.mjs';
export {parseAdvisoryTarget};
const normal = text => text.replace(/\s+/g, ' ').trim();
const MAX_EXCERPT = 1400;
const MAX_SUMMARY = 2100;

// Start at the first prose paragraph. Headings, fenced examples, bullet lists,
// tables and reference-link definitions are not converted into prose claims.
export function sourceExcerpt(description) {
  if (typeof description !== 'string' || !description.trim() || description.length > 64000) return null;
  const paragraphs = [];
  let inFence = false, start = null, end = null;
  const finish = () => {
    if (start !== null) paragraphs.push({start, end, text: description.slice(start, end)});
    start = end = null;
  };
  let offset = 0;
  for (const raw of description.split(/(?<=\n)/)) {
    const line = raw.replace(/\r?\n$/, '');
    if (/^\s*(?:```|~~~)/.test(line)) { finish(); inFence = !inFence; }
    else if (inFence || !line.trim() || /^\s*(?:#{1,6}\s|[-*+]\s|\d+[.)]\s|\||\[[^\]]+\]:|>)/.test(line)) finish();
    else { if (start === null) start = offset; end = offset + line.length; }
    offset += raw.length;
  }
  finish();
  if (!paragraphs.length || typeof Intl.Segmenter !== 'function') return null;
  const segmenter = new Intl.Segmenter('en', {granularity: 'sentence'});
  const spans = [];
  for (const paragraph of paragraphs) {
    // ICU treats hard line wraps as sentence boundaries. Normalize whitespace
    // before segmentation while retaining a UTF-16 map back to literal bytes.
    let content = '';
    const starts = [], ends = [];
    for (let i = 0; i < paragraph.text.length;) {
      if (/\s/.test(paragraph.text[i])) {
        const begin = i;
        while (i < paragraph.text.length && /\s/.test(paragraph.text[i])) i++;
        if (content && i < paragraph.text.length) {
          content += ' '; starts.push(paragraph.start + begin); ends.push(paragraph.start + i);
        }
      } else {
        content += paragraph.text[i]; starts.push(paragraph.start + i); ends.push(paragraph.start + i + 1); i++;
      }
    }
    let sentenceStart = 0;
    for (const part of segmenter.segment(content)) {
      const sentenceEnd = part.index + part.segment.length;
      // ICU may split a dotted product token (.NET) without intervening
      // whitespace. Such segments are one literal source sentence. Do not
      // insert a new space into a token or count its suffix as a sentence.
      if (sentenceEnd < content.length && !/\s/.test(content[sentenceEnd - 1])) continue;
      const segment = content.slice(sentenceStart, sentenceEnd);
      const trimmed = segment.trim();
      // No partial/synthetic completion of sentence fragments. When a long
      // first sentence cannot fit, retain the previous summary unchanged.
      if (!trimmed || !/[.!?]["'\u2019\u201d)]*$/.test(trimmed)) return spans.length ? {spans, text: spans.map(s => s.normalized).join(' ')} : null;
      const leading = segment.length - segment.trimStart().length;
      const index = sentenceStart + leading;
      const span = {start_utf16: starts[index], end_utf16: ends[index + trimmed.length - 1], normalized: trimmed};
      const length = [...spans, span].map(s => s.normalized).join(' ').length;
      if (length > MAX_EXCERPT) return spans.length ? {spans, text: spans.map(s => s.normalized).join(' ')} : null;
      spans.push(span);
      sentenceStart = sentenceEnd;
      if (spans.length === 2) return {spans, text: spans.map(s => s.normalized).join(' ')};
    }
    // Never skip an incomplete paragraph to find a more favorable later claim.
  }
  return spans.length ? {spans, text: spans.map(s => s.normalized).join(' ')} : null;
}

export function attachSourceSummary(body) {
  if (body?.status !== 'ok' || body.model !== null || body.issues?.length !== 1 ||
      body.reviewed_advisory_count !== 1 || body.vulnerability_count !== 1) return body;
  const issue = body.issues[0];
  let description = issue.description, source = issue.source, field = 'issues.0.description';
  let publisher = issue.id.startsWith('GHSA-') ? 'GitHub Advisory Database' : 'CVE CNA publisher';
  // A CNA publication describes its own CVE; it must not be merged with GitHub's
  // possibly different affected-version wording into a harmonized claim.
  if (issue.id.startsWith('GHSA-') && body.cross_check?.publication_state === 'PUBLISHED') {
    const descriptions = body.cross_check.descriptions;
    const index = Array.isArray(descriptions) ? descriptions.findIndex(d => d?.lang === 'en' && typeof d.value === 'string' && d.value.trim()) : -1;
    if (index < 0) return body;
    description = descriptions[index].value;
    source = body.cross_check.source;
    field = `cross_check.descriptions.${index}.value`;
    publisher = 'CVE CNA publisher';
  }
  if (typeof source !== 'string' || !body.source_evidence?.some(e => e.url === source)) return body;
  const excerpt = sourceExcerpt(description);
  if (!excerpt) return body;
  const id = body.coverage?.requested_identifier || issue.id;
  const severity = typeof issue.severity === 'string' && typeof issue.severity_source === 'string'
    ? `; ${issue.severity} per ${issue.severity_source}` : '';
  const summary = `${id}: 1 retrieved advisory identity, not an installed-system vulnerability total${severity}; source-specific version rules and applicability are not reconciled; ${publisher} description excerpt: ${excerpt.text}`;
  if (summary.length > MAX_SUMMARY) return body;
  body.summary = summary;
  body.summary_evidence = {
    revision: 'source-summary-v2', publisher, source, response_field: field,
    source_record: body.source_evidence.find(e => e.url === source),
    spans: excerpt.spans, sentence_count: excerpt.spans.length,
    normalization: 'Whitespace only; complete source sentences, original order',
    excerpt_only: true, omitted_source_text: normal(description) !== excerpt.text,
    applicability_established: false, source_versions_reconciled: false
  };
  // Attribution must disclose the new excerpt transformation as well as retain
  // every publisher's existing licence and source-specific modification notice.
  body.summary_evidence.modifications = 'Selected first one or two complete prose sentences; omitted Markdown headings/code/list blocks; normalized whitespace; prefixed source attribution and publication-only scope';
  return body;
}

export function createAdvisoryReviewer(fetcher = (...args) => fetch(...args)) {
  const review = previous(fetcher);
  return async id => attachSourceSummary(await review(id));
}
