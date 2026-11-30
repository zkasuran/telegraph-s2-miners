// Complete licensed primary-source answers; exact human FAQ lookup, no generation.
import pythonIndex from './faq-data.mjs';
import goIndex from './go-faq-data.mjs';
import noaaIndex from './noaa-faq-data.mjs';
const index = [...pythonIndex, ...goIndex, ...noaaIndex];
const normalize = value => value.normalize('NFC').toLowerCase()
  .replace(/[’‘]/gu, "'").replace(/[“”]/gu, '"')
  .replace(/\s+/gu, ' ').trim().replace(/\?$/u, '').trim();
const lookup = new Map();
for (const row of index) {
  const key = normalize(row.question);
  const rows = lookup.get(key) || [];
  rows.push(row);
  lookup.set(key, rows);
}

// Parse only the declared two-section inline transport. Source prose and code
// are retained verbatim; multiple/conflicting markers never select an answer.
const questionKeys = ['text', 'question', 'query', 'q', 'input', 'content',
  'body', 'message', 'prompt'];
const contextKeys = ['context', 'passage', 'document'];
export function hasFaqContext(params) {
  return contextKeys.some(key => params.getAll(key).some(v => v.trim())) ||
    questionKeys.some(key => params.getAll(key).some(v =>
      /(?:^|\r?\n)[ \t]*Context:[ \t]*/iu.test(v.trim())));
}
function readFaqInput(params) {
  const values = questionKeys.flatMap(key => params.getAll(key)).filter(v => v.trim());
  const contexts = contextKeys.flatMap(key => params.getAll(key)).filter(v => v.trim());
  const questions = [];
  for (const original of values) {
    const value = original.trim();
    if (value.length > 8000) return {invalid: true};
    const markers = [...value.matchAll(/(?:^|\r?\n)[ \t]*(Question|Context):[ \t]*/giu)];
    if (!markers.length) {
      questions.push(value);
      continue;
    }
    if (markers.length !== 2 || markers[0].index !== 0 ||
        markers[0][1].toLowerCase() === markers[1][1].toLowerCase()) return {invalid: true};
    const sections = markers.map((marker, i) => value.slice(marker.index + marker[0].length,
      i === 0 ? markers[1].index : value.length).trim());
    if (sections.some(v => !v)) return {invalid: true};
    const questionFirst = markers[0][1].toLowerCase() === 'question';
    questions.push(sections[questionFirst ? 0 : 1]);
    contexts.push(sections[questionFirst ? 1 : 0]);
  }
  if (!questions.length || questions.some(v => normalize(v) !== normalize(questions[0])) ||
      contexts.some(v => v.length > 40000 || v !== contexts[0])) return {invalid: true};
  return {question: questions[0], contexts, invalid: false};
}

// Return null unless source identity is exact. Existing open-domain behavior
// handles unsupported questions; this module does not claim general comprehension.
export function primaryFaqAnswer(params, now = Date.now()) {
  const input = readFaqInput(params);
  if (input.invalid || !input.question) return null;
  const scopedPrefix = /^(Python 3\.14|Go|NOAA Ocean Facts) FAQ:\s*/iu;
  // Generic questions such as "Can I create my own functions in C?" are not
  // assumed to concern Python. An explicit source scope removes that ambiguity.
  const declaredScope = input.question.match(scopedPrefix)?.[1].toLowerCase();
  const question = input.question.replace(scopedPrefix, '');
  const rows = lookup.get(normalize(question))?.filter(row => !declaredScope ||
    declaredScope === (row.scope === 'NOAA Ocean Facts' ? 'noaa ocean facts' :
      row.scope === 'Go' ? 'go' : 'python 3.14'));
  if (!rows || rows.length !== 1) return null;
  const row = rows[0];
  const age = now - Date.parse(row.fetched_at);
  if (!Number.isFinite(age) || age < 0 || age > 7 * 86400000) return null;
  const contexts = input.contexts;
  let offset = null;
  if (contexts.length) {
    offset = contexts[0].indexOf(row.answer);
    if (offset < 0 || contexts[0].indexOf(row.answer, offset + 1) >= 0) return null;
  }
  // A unique verbatim answer in the caller's passage establishes source scope.
  // Without context, generic questions still need the matching explicit scope.
  // A literal language name in the human-authored heading also establishes scope.
  const namesLanguage = row.scope === 'Go' ? /\bGo\b/u.test(row.question) : /\bPython\b/iu.test(row.question);
  // Unscoped ambiguous headings still require the caller's source passage.
  // NOAA has the same explicit-scope/context requirement as the old corpora.
  if (!contexts.length && !declaredScope && !namesLanguage) return null;
  return {intent: 'QUESTION_ANSWERING', summary: row.answer, answer: row.answer,
    method: 'exact_primary_faq_retrieval', generated: false,
    model: 'none (primary-source retrieval)', source: row.source,
    source_question: row.question, source_sha256: row.source_sha256,
    fetched_at: row.fetched_at, source_live_at_request: false,
    source_max_age_seconds: 604800, source_version: row.version,
    attribution: row.attribution, license_url: row.license_url,
    text_transform: row.transform, source_links: row.links || [], independently_verified: false,
    as_of: new Date(now).toISOString(),
    context_span: offset === null ? null : {start_utf16: offset, end_utf16: offset + row.answer.length}};
}

// General source-context requests must not require membership in our FAQ index.
// Retrieve a published FAQ section following its unique exact question heading,
// one complete caller-supplied paragraph with lexical question overlap, or the
// complete passage when the caller explicitly asks what that passage states.
// No factual rewriting, inferred answer or external/model fallback is involved.
const contextStop = new Set(('a an and are as at be been but by can could did do does for from had has have how ' +
  'i in into is it its may of on or that the their them there these they this to was we were what when where ' +
  'which who why will with would you your passage context document text article say says said according').split(' '));
function contextTerms(value) {
  return new Set((value.toLowerCase().match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) || [])
    .filter(word => word.length > 2 && !contextStop.has(word)));
}
const headingText = value => value.replace(/^#{1,6}[ \t]+/u, '').trim();
function questionHeading(value) {
  const text = headingText(value);
  return text.length <= 500 && !/[\r\n]/u.test(text) &&
    /^(?:what|which|who|whose|when|where|why|how|is|are|can|could|do|does|did|will|would|should|has|have)\b/iu.test(text) &&
    /\?$/u.test(text);
}
function sectionHeading(value) {
  return /^#{1,6}[ \t]+\S/u.test(value.trim()) || questionHeading(value);
}
function asksForPassageContents(question) {
  // This transport-independent form asks for the supplied source as a whole.
  // It contains no topic to match; do not infer an answer to topical questions.
  return /^(?:what is (?:stated|said) in (?:this|the) (?:context|passage|document|text)|what does (?:this|the) (?:context|passage|document|text) (?:state|say))$/u
    .test(normalize(question));
}
export function contextPassageAnswer(params, now = Date.now()) {
  const input = readFaqInput(params);
  if (input.invalid || !input.contexts?.length) return null;
  const source = input.contexts[0];
  if (asksForPassageContents(input.question)) {
    const text = source.trim();
    if (!text || normalize(text) === normalize(input.question)) return null;
    const offset = source.length - source.trimStart().length;
    return {intent: 'QUESTION_ANSWERING', summary: text, answer: text,
      method: 'verbatim_complete_context_retrieval', generated: false,
      model: 'none (supplied-source retrieval)', source: 'supplied source passage',
      attribution: 'The complete supplied passage quoted verbatim, with outer whitespace removed; no language-model generation.',
      confidence: 1,
      confidence_scope: 'Complete requested passage retrieved verbatim; not probability of factual or answer correctness.',
      source_fidelity: 1, source_fidelity_scope: 'Exact source-span matching, not independent fact verification.',
      independently_verified: false, source_live_at_request: false,
      context_span: {start_utf16: offset, end_utf16: offset + text.length},
      as_of: new Date(now).toISOString()};
  }
  const questionTerms = contextTerms(input.question);
  if (!questionTerms.size) return null;
  // A standalone FAQ heading is a structural boundary even when a plaintext
  // HTML export uses one newline instead of a blank paragraph separator.
  // Split at source offsets only; ordinary wrapped answer lines stay together.
  const boundaries = new Set([0, source.length]);
  const headingOffsets = new Set();
  for (const gap of source.matchAll(/\r?\n[ \t]*(?:\r?\n)+/gu)) {
    boundaries.add(gap.index);
    boundaries.add(gap.index + gap[0].length);
  }
  let fence = null;
  for (const line of source.matchAll(/[^\r\n]*(?:\r?\n|$)/gu)) {
    const text = line[0].replace(/\r?\n$/u, '');
    const marker = /^ {0,3}(`{3,}|~{3,})/u.exec(text)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length &&
          text.slice(text.indexOf(marker) + marker.length).trim() === '') fence = null;
      continue;
    }
    if (fence) continue;
    if (sectionHeading(text) ||
        normalize(headingText(text)) === normalize(input.question)) {
      boundaries.add(line.index);
      boundaries.add(line.index + text.length);
      headingOffsets.add(line.index + text.length - text.trimStart().length);
    }
  }
  const ordered = [...boundaries].sort((a, b) => a - b);
  const paragraphs = ordered.slice(1).map((end, i) => ({start: ordered[i], end}));
  const spans = paragraphs.map(span => {
    const raw = source.slice(span.start, span.end);
    const text = raw.trim();
    const terms = contextTerms(text);
    const matches = [...questionTerms].filter(term => terms.has(term)).length;
    const offset = span.start + raw.length - raw.trimStart().length;
    return {text, start: offset, end: offset + text.length, matches, terms: terms.size};
  }).filter(span => span.text);
  const anchors = spans.map((span, i) => ({span, i})).filter(({span}) => headingOffsets.has(span.start) &&
    normalize(headingText(span.text)) === normalize(input.question));
  // A question echo is not an answer. Duplicate section identities, missing
  // answer paragraphs and adjacent new questions cannot pick an arbitrary span.
  if (anchors.length > 1) return null;
  let chosen;
  let method = 'verbatim_context_paragraph_retrieval';
  if (anchors.length === 1) {
    const first = anchors[0].i + 1;
    chosen = spans[first];
    if (!chosen || headingOffsets.has(chosen.start) ||
        normalize(headingText(chosen.text)) === normalize(input.question)) return null;
    method = 'verbatim_context_faq_paragraph_retrieval';
    // Only a clear subsequent heading proves where a multi-paragraph FAQ
    // section ends. Without it, retain the previous one-paragraph behavior.
    // Preserve the contiguous source span, including code and blank lines.
    const next = spans.findIndex((span, i) => i > first && headingOffsets.has(span.start));
    if (next > first + 1) {
      const end = spans[next - 1].end;
      const text = source.slice(chosen.start, end);
      const terms = contextTerms(text);
      chosen = {...chosen, text, end,
        matches: [...questionTerms].filter(term => terms.has(term)).length};
      method = 'verbatim_context_faq_section_retrieval';
    }
  } else {
    const ranked = spans.filter(span => span.matches > 0 && !headingOffsets.has(span.start))
    .sort((a, b) => b.matches - a.matches || a.terms - b.terms || a.start - b.start);
    if (!ranked.length) return null;
    chosen = ranked[0];
  }
  return {intent: 'QUESTION_ANSWERING', summary: chosen.text, answer: chosen.text,
    method, generated: false,
    model: 'none (supplied-source retrieval)', source: 'supplied source passage',
    attribution: method === 'verbatim_context_faq_section_retrieval'
      ? 'One complete bounded FAQ section quoted verbatim from the supplied passage; no language-model generation.'
      : 'One complete paragraph quoted verbatim from the supplied passage; no language-model generation.',
    confidence: chosen.matches / questionTerms.size,
    confidence_scope: 'Fraction of non-stopword question terms present in the retrieved source span; not probability of answer correctness.',
    source_fidelity: 1, source_fidelity_scope: 'Exact source-span matching, not independent fact verification.',
    independently_verified: false, source_live_at_request: false,
    context_span: {start_utf16: chosen.start, end_utf16: chosen.end},
    as_of: new Date(now).toISOString()};
}
