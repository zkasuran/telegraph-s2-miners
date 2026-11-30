// Verified source occurrence in a small frozen corpus, never a plagiarism label.
import { CORPUS_GZIP_BASE64, CORPUS_SHA256, CORPUS_SOURCE_COUNT } from "./public_corpus.mjs";
import { lexicalTokens } from "./lexical.mjs";

let corpusPromise;
let lexicalCorpusPromise;
export function whitespaceNormalized(text) {
  const normalized = text.replace(/\s+/gu, " ");
  // V8 can retain a rope per whitespace replacement until the first search.
  // Perform that flattening before caching normalized book bodies.
  normalized.indexOf("\0");
  return normalized;
}

// The checked build artifact is canonical base64. Decode it directly to avoid
// an intermediate multi-megabyte binary string and per-byte callback overhead.
function corpusBytes() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const codes = new Uint8Array(128);
  for (let i = 0; i < alphabet.length; i++) codes[alphabet.charCodeAt(i)] = i;
  const input = CORPUS_GZIP_BASE64;
  const padding = input.endsWith("==") ? 2 : input.endsWith("=") ? 1 : 0;
  const bytes = new Uint8Array(input.length / 4 * 3 - padding);
  let out = 0;
  for (let at = 0; at < input.length; at += 4) {
    const n = (codes[input.charCodeAt(at)] << 18) | (codes[input.charCodeAt(at + 1)] << 12) |
      (codes[input.charCodeAt(at + 2)] << 6) | codes[input.charCodeAt(at + 3)];
    bytes[out++] = n >> 16;
    if (out < bytes.length) bytes[out++] = n >> 8;
    if (out < bytes.length) bytes[out++] = n;
  }
  return bytes;
}

export async function publicCorpus() {
  if (!corpusPromise) {
    corpusPromise = (async () => {
      const bytes = corpusBytes();
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      const corpus = JSON.parse(await new Response(stream).text());
      return corpus.map(source => ({ ...source, normalized: whitespaceNormalized(source.text) }));
    })().catch(err => { corpusPromise = undefined; throw err; });
  }
  return corpusPromise;
}

// Resolve collapsed-whitespace boundaries into the original fetched UTF-16 text.
// Non-whitespace characters are unchanged, so punctuation and case are preserved.
function originalRange(text, start, end) {
  let at = 0, rawStart = null, rawEnd = null;
  for (const m of text.matchAll(/\s+|\S+/gu)) {
    const white = /^\s/u.test(m[0]), length = white ? 1 : m[0].length;
    if (rawStart === null && start >= at && start < at + length) {
      rawStart = m.index + (white ? 0 : start - at);
    }
    if (end > at && end <= at + length) {
      rawEnd = m.index + (white ? m[0].length : end - at);
      break;
    }
    at += length;
  }
  if (rawStart === null || rawEnd === null) throw new Error("Source boundary mapping failed");
  return [rawStart, rawEnd];
}

// Build only after the character fast path finds no occurrence. NUL separators
// cannot occur in lexical values and enforce complete token boundaries. Store
// serialized values, not hundreds of thousands of token/offset objects. Mapping
// back to original text is streamed only for a source that actually matches.
async function lexicalCorpus(corpus) {
  if (!lexicalCorpusPromise) {
    lexicalCorpusPromise = Promise.resolve().then(() => corpus.map(source => ({
      source, values: serializedLexicalValues(source.text)
    }))).catch(err => { lexicalCorpusPromise = undefined; throw err; });
  }
  return lexicalCorpusPromise;
}

function serializedLexicalValues(text) {
  // Bounded chunks avoid retaining a full array of per-word strings during a
  // corpus build. One large book must not consume the isolate's memory budget.
  const chunks = [];
  let chunk = "\0";
  for (const token of lexicalTokens(text)) {
    chunk += token.value + "\0";
    if (chunk.length >= 32768) { chunk.indexOf("\0"); chunks.push(chunk); chunk = ""; }
  }
  chunks.push(chunk);
  return chunks.join("");
}

function lexicalRange(text, start, end) {
  let at = 0, rawStart = null;
  for (const token of lexicalTokens(text)) {
    if (at === start) rawStart = token.start;
    at += token.value.length + 1;
    if (rawStart !== null && at === end) return [rawStart, token.end];
    if (at > end) break;
  }
  throw new Error("Lexical source boundary mapping failed");
}

// This fallback finds evidence, not an exhaustive corpus alignment. Limit both
// substring probes and displayed spans; verify every extension at token borders.
const PARTIAL_ANCHOR_UNITS = 8;
const PARTIAL_ANCHOR_LIMIT = 16;
const PARTIAL_SPAN_LIMIT = 12;

export function partialLexicalRanges(values, key, boundaries) {
  const units = boundaries.length - 1;
  if (units < PARTIAL_ANCHOR_UNITS) return { anchors_checked: 0, ranges: [] };
  const starts = [];
  for (let i = 0; i + PARTIAL_ANCHOR_UNITS <= units; i += PARTIAL_ANCHOR_UNITS) starts.push(i);
  if (starts.at(-1) !== units - PARTIAL_ANCHOR_UNITS) starts.push(units - PARTIAL_ANCHOR_UNITS);
  const selected = starts.length <= PARTIAL_ANCHOR_LIMIT ? starts :
    Array.from({ length: PARTIAL_ANCHOR_LIMIT }, (_, i) => starts[Math.floor(i * (starts.length - 1) / (PARTIAL_ANCHOR_LIMIT - 1))]);
  const indexes = new Map(boundaries.map((at, i) => [at, i]));
  const ranges = [];
  for (const first of selected) {
    const left = boundaries[first], right = boundaries[first + PARTIAL_ANCHOR_UNITS];
    const anchor = key.slice(left, right + 1);
    const at = values.indexOf(anchor); // One source occurrence per selected anchor.
    if (at < 0) continue;
    let sl = at, ql = left, sr = at + anchor.length - 1, qr = right;
    while (sl > 0 && ql > 0 && values[sl - 1] === key[ql - 1]) { --sl; --ql; }
    while (key[ql] !== "\0") { ++sl; ++ql; }
    while (sr + 1 < values.length && qr + 1 < key.length && values[sr + 1] === key[qr + 1]) { ++sr; ++qr; }
    while (key[qr] !== "\0") { --sr; --qr; }
    const bStart = indexes.get(ql), bEnd = indexes.get(qr);
    if (bStart === undefined || bEnd === undefined || bEnd - bStart < PARTIAL_ANCHOR_UNITS) {
      throw new Error("Partial lexical boundaries failed");
    }
    if (values.slice(sl, sr + 1) !== key.slice(ql, qr + 1)) throw new Error("Partial lexical extension failed");
    const range = { start: sl, end: sr, bStart, bEnd, lexical_units: bEnd - bStart };
    if (!ranges.some(r => r.start <= sl && r.end >= sr && r.bStart <= bStart && r.bEnd >= bEnd)) {
      for (let i = ranges.length - 1; i >= 0; --i) {
        const r = ranges[i];
        if (sl <= r.start && sr >= r.end && bStart <= r.bStart && bEnd >= r.bEnd) ranges.splice(i, 1);
      }
      ranges.push(range);
    }
  }
  return { anchors_checked: selected.length, ranges };
}

async function partialSourceMatches(corpus, suspectTokens, key, text) {
  const boundaries = [0];
  for (const token of suspectTokens) boundaries.push(boundaries.at(-1) + token.value.length + 1);
  const candidates = [];
  let anchors = 0;
  for (const { source, values } of await lexicalCorpus(corpus)) {
    const result = partialLexicalRanges(values, key, boundaries);
    anchors = result.anchors_checked;
    for (const range of result.ranges) candidates.push({ source, ...range });
  }
  candidates.sort((a, b) => b.lexical_units - a.lexical_units || a.bStart - b.bStart || a.source.metadata.source_id.localeCompare(b.source.metadata.source_id));
  const selected = candidates.slice(0, PARTIAL_SPAN_LIMIT);
  const matches = [];
  // Resolve all displayed source endpoints in one streamed tokenizer pass per
  // matched book, without retaining hundreds of thousands of offset objects.
  for (const source of corpus) {
    const ranges = selected.filter(r => r.source === source);
    if (!ranges.length) continue;
    const endpoints = new Map();
    for (const r of ranges) { endpoints.set(r.start, {}); endpoints.set(r.end, {}); }
    const lastEndpoint = Math.max(...endpoints.keys());
    let at = 0;
    for (const token of lexicalTokens(source.text)) {
      if (endpoints.has(at)) endpoints.get(at).start = token.start;
      at += token.value.length + 1;
      if (endpoints.has(at)) endpoints.get(at).end = token.end;
      if (at >= lastEndpoint) break;
    }
    for (const r of ranges) {
      const start = endpoints.get(r.start).start, end = endpoints.get(r.end).end;
      if (start === undefined || end === undefined) throw new Error("Partial source boundary mapping failed");
      const sourceText = source.text.slice(start, end);
      const suspectStart = suspectTokens[r.bStart].start, suspectEnd = suspectTokens[r.bEnd - 1].end;
      const suspectText = text.slice(suspectStart, suspectEnd);
      const a = Array.from(lexicalTokens(sourceText), t => t.value), b = Array.from(lexicalTokens(suspectText), t => t.value);
      if (a.length !== r.lexical_units || a.length !== b.length || a.some((v, i) => v !== b[i])) throw new Error("Partial source evidence did not round-trip");
      matches.push({ ...source.metadata, source_start: source.metadata.body_start_utf16 + start,
        source_end: source.metadata.body_start_utf16 + end, source_text: sourceText,
        suspect_start: suspectStart, suspect_end: suspectEnd, suspect_text: suspectText,
        match: "partial_normalized_lexical_sequence", full_passage_lexical_match: r.bStart === 0 && r.bEnd === suspectTokens.length,
        lexical_units: r.lexical_units, suspect_lexical_start: r.bStart, suspect_lexical_end: r.bEnd,
        offset_unit: "UTF-16 code units",
        verification: "This contiguous span's complete NFC/lowercase lexical sequence occurs in the hash-bound fetched original. Only this span is verified; the remaining passage, meaning, attribution and plagiarism are not inferred." });
    }
  }
  matches.sort((a, b) => b.lexical_units - a.lexical_units || a.suspect_start - b.suspect_start || a.source_id.localeCompare(b.source_id));
  const covered = new Uint8Array(suspectTokens.length);
  for (const m of matches) covered.fill(1, m.suspect_lexical_start, m.suspect_lexical_end);
  return { matches, partial_search: { status: "searched", anchor_lexical_units: PARTIAL_ANCHOR_UNITS,
    anchor_limit: PARTIAL_ANCHOR_LIMIT, anchors_checked_per_source: anchors,
    span_limit: PARTIAL_SPAN_LIMIT, spans_found_before_cap: candidates.length,
    evidence_truncated: candidates.length > PARTIAL_SPAN_LIMIT,
    suspect_matched_lexical_units_in_displayed_spans: covered.reduce((sum, n) => sum + n, 0),
    suspect_total_lexical_units: suspectTokens.length,
    scope: "Fallback after no complete character or lexical match. Up to 16 evenly selected eight-unit anchors, including the last anchor, are searched in each book. Only the first occurrence of each anchor is extended to matching complete lexical units on both sides. Up to 12 longest discovered spans are displayed. Search is not exhaustive; short, unselected or later occurrences can be missed. Displayed-span union counts each suspect unit once, not a plagiarism percentage." } };
}

export async function searchPublicSources(text, lexicalUnits) {
  const trimmed = text.trim(), normalized = whitespaceNormalized(trimmed);
  const base = { corpus_sha256: CORPUS_SHA256, corpus_source_count: CORPUS_SOURCE_COUNT,
    normalization: "Case-sensitive exact characters with whitespace runs collapsed to one ASCII space; punctuation and spelling are retained.",
    scope: `Full-passage occurrence in ${CORPUS_SOURCE_COUNT} frozen public-domain book bodies only. Headers, notices and licence footers are excluded. At least 40 characters and 8 lexical units are required. One matching occurrence per source is shown. No web search, paraphrase detection, attribution judgment, or originality inference.`,
    matches: [] };
  if (normalized.length < 40 || lexicalUnits < 8) {
    return { ...base, status: "not_searched_short_passage", sources_checked: 0 };
  }
  const corpus = await publicCorpus();
  const suspectStart = text.indexOf(trimmed), matches = [];
  for (const source of corpus) {
    const at = source.normalized.indexOf(normalized);
    if (at < 0) continue;
    const [start, end] = originalRange(source.text, at, at + normalized.length);
    const sourceText = source.text.slice(start, end);
    if (whitespaceNormalized(sourceText) !== normalized) throw new Error("Source evidence did not round-trip");
    matches.push({ ...source.metadata,
      source_start: source.metadata.body_start_utf16 + start,
      source_end: source.metadata.body_start_utf16 + end,
      source_text: sourceText, suspect_start: suspectStart,
      suspect_end: suspectStart + trimmed.length, suspect_text: trimmed,
      match: sourceText === trimmed ? "verbatim" : "whitespace_normalized_characters",
      lexical_units: lexicalUnits, offset_unit: "UTF-16 code units",
      verification: "Measured occurrence in hash-bound fetched original; this establishes wording occurrence only, not who copied whom or valid citation." });
  }
  if (matches.length) return { ...base, status: "searched", sources_checked: corpus.length, matches };
  const suspectTokens = [...lexicalTokens(text)];
  const key = "\0" + suspectTokens.map(t => t.value).join("\0") + "\0";
  const suspectStartLexical = suspectTokens[0].start;
  const suspectEndLexical = suspectTokens.at(-1).end;
  for (const { source, values } of await lexicalCorpus(corpus)) {
    const at = values.indexOf(key);
    if (at < 0) continue;
    const [start, end] = lexicalRange(source.text, at, at + key.length - 1);
    const sourceText = source.text.slice(start, end);
    const sourceKey = "\0" + Array.from(lexicalTokens(sourceText), t => t.value).join("\0") + "\0";
    if (sourceKey !== key) throw new Error("Lexical source evidence did not round-trip");
    matches.push({ ...source.metadata,
      source_start: source.metadata.body_start_utf16 + start,
      source_end: source.metadata.body_start_utf16 + end, source_text: sourceText,
      suspect_start: suspectStartLexical, suspect_end: suspectEndLexical,
      suspect_text: text.slice(suspectStartLexical, suspectEndLexical),
      match: "normalized_lexical_sequence", full_passage_lexical_match: true,
      lexical_units: suspectTokens.length, offset_unit: "UTF-16 code units",
      verification: "The complete NFC/lowercase lexical sequence occurs in the hash-bound fetched original; original punctuation and spelling are retained in both spans. This is not a verbatim character match, semantic equivalence, or plagiarism verdict." });
  }
  if (matches.length) return { ...base, status: "searched", sources_checked: corpus.length, matches,
    lexical_sources_checked: corpus.length,
    lexical_normalization: "Unicode letter/number words and CJK character units, NFC then lowercase; punctuation/whitespace ignored. Every submitted lexical unit must match consecutively within one source; no gaps, partial matches, or cross-source joining.",
    scope: base.scope + ` If the character search finds no source, the complete normalized lexical sequence is searched in all ${CORPUS_SOURCE_COUNT} bodies. Original first/last lexical-unit boundaries are retained; no verbatim or semantic inference is made.` };
  const partial = await partialSourceMatches(corpus, suspectTokens, key, text);
  return { ...base, ...partial, status: "searched", sources_checked: corpus.length,
    lexical_sources_checked: corpus.length,
    lexical_normalization: "Unicode letter/number words and CJK character units, NFC then lowercase; punctuation/whitespace ignored. Complete and selected partial contiguous sequences are checked separately, with no gaps or cross-source joining.",
    scope: `Complete-passage search followed, only on a miss, by a bounded partial lexical anchor search in the same ${CORPUS_SOURCE_COUNT} frozen public-domain book bodies. Headers, notices and licence footers are excluded. Every displayed span is independently round-trip verified; a missing match is not proof of originality. See partial_search.scope for non-exhaustive bounds.` };
}
