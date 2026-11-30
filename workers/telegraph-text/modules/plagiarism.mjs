// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Deterministic supplied-text comparison and frozen public-domain occurrence lookup.
// No generated labels or provider dependency; corpus evidence is source/hash-bound.
import { searchPublicSources } from "./public_search.mjs";
import { CORPUS_SOURCE_COUNT } from "./public_corpus.mjs";
import { lexicalTokens } from "./lexical.mjs";
import { searchArticleSources } from "./article_search.mjs";
const LIMIT = 8000;
const MAX_SPANS = 12;
const MAX_DOCUMENTS = 5;
const CORPUS_LIMIT = 32000;
const ALIGNMENT_CELL_LIMIT = 262144;
const BIT_ALIGNMENT_CELL_LIMIT = LIMIT * LIMIT;
const PAIRS = [["source", "suspect"], ["text1", "text2"], ["a", "b"],
  ["s1", "s2"], ["sentence1", "sentence2"], ["left", "right"], ["first", "second"]];
const TEXT_NAMES = ["text", "question", "query", "q", "input", "content", "document", "passage", "body", "message", "prompt"];
const INPUT_NAMES = new Set([...PAIRS.flat(), ...TEXT_NAMES, "comparison_documents"]);
const BODY_LIMIT = 262144;

function response(body, status = 200) {
  return new Response(JSON.stringify({ intent: "PLAGIARISM_DETECTION", ...body,
    as_of: new Date().toISOString() }), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "access-control-allow-origin": "*"
  }});
}

function objectParams(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("JSON input must be an object containing literal passages.");
  }
  // Accept the public intent/input envelope, never mix envelope and direct input.
  if (data.input && typeof data.input === "object") {
    if ([...INPUT_NAMES].some(name => name !== "input" && Object.hasOwn(data, name))) {
      throw new Error("Do not mix input envelope and direct passage fields.");
    }
    data = data.input;
    if (Array.isArray(data)) throw new Error("The input envelope must contain an object.");
  }
  const q = new URLSearchParams();
  for (const [name, value] of Object.entries(data)) {
    if (!INPUT_NAMES.has(name)) continue; // Intent/source metadata is not a passage.
    if (name === "comparison_documents") {
      if (!Array.isArray(value)) throw new Error("comparison_documents must be a JSON array.");
      q.append(name, JSON.stringify(value));
    } else {
      if (typeof value !== "string") throw new Error(`${name} must be a literal string.`);
      q.append(name, value);
    }
  }
  return q;
}

async function readBoundedBody(request) {
  const length = request.headers.get("content-length");
  if (length !== null && Number(length) > BODY_LIMIT) throw new RangeError("Request body exceeds 262144 bytes; no truncation was performed.");
  if (!request.body) return "";
  const reader = request.body.getReader(), chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > BODY_LIMIT) {
        await reader.cancel();
        throw new RangeError("Request body exceeds 262144 bytes; no truncation was performed.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export async function plagiarismHttpRequest(request) {
  const q = new URL(request.url).searchParams;
  if (request.method === "GET" || request.method === "HEAD") {
    if (!q.size) return response({ service: "supplied-text reuse comparison", status: "ready",
      analyzed: false, compared: "no_input", verdict: "inconclusive", confidence: null,
      summary: "No text was supplied; this is endpoint readiness, not an analysis. Supply source and suspect, or text and comparison_documents, to compare literal passages.",
      external_corpus_searched: false, evidence: [],
      request_contract: { methods: ["GET", "POST"], get: "Query source/suspect, text/comparison_documents (JSON array), or labeled question.",
        post: "application/json direct object or {intent, input: {...}}; application/x-www-form-urlencoded.",
        passage_limit_utf16: LIMIT, corpus_total_limit_utf16: CORPUS_LIMIT, max_documents: MAX_DOCUMENTS } });
    return plagiarismWithPublicSources(q);
  }
  if (request.method !== "POST") return response({ error: "method_not_allowed", summary: "Use GET query parameters or POST JSON/form input.", confidence: null }, 405);
  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json" && type !== "application/x-www-form-urlencoded") {
    return response({ error: "unsupported_media_type", summary: "POST requires application/json or application/x-www-form-urlencoded.", confidence: null }, 415);
  }
  try {
    const raw = await readBoundedBody(request);
    const body = type === "application/json" ? objectParams(JSON.parse(raw)) : new URLSearchParams(raw);
    for (const [name, value] of body) q.append(name, value);
    // Existing parser rejects duplicate inputs, including query/body collisions.
    return plagiarismWithPublicSources(q);
  } catch (err) {
    return response({ error: err instanceof RangeError ? "input_too_long" : "invalid_input",
      summary: err instanceof SyntaxError ? "Body must contain a valid JSON object." : err.message,
      verdict: "inconclusive", confidence: null }, err instanceof RangeError ? 413 : 400);
  }
}

async function plagiarismWithPublicSources(q) {
  // Keep validation and all supplied-pair/corpus answers on the existing path.
  const original = plagiarismRequest(q);
  if (original.status !== 200) return original;
  let input;
  try { input = inputs(q); } catch { return original; }
  if (input.single === undefined) return original;
  const body = await original.json();
  let search;
  try { search = await searchPublicSources(input.single, tokens(input.single.trim()).length); }
  catch {
    return response({ ...body, public_source_search: { status: "unavailable", sources_checked: 0, matches: [] },
      summary: body.summary + " The bounded frozen-source lookup was unavailable; no source match or originality claim is inferred." });
  }
  const searched = search.status === "searched";
  const found = search.matches.length > 0;
  // Retain the established book-hit path exactly. Search independently sourced
  // articles only after a completed book lookup finds no occurrence.
  if (searched && !found) {
    // Fixed licence paragraphs are already fetched, licensed and hash-bound.
    // Discover their wording in a lone passage as well as in supplied pairs.
    // Keep prior book hits and every supplied-pair/corpus answer unchanged.
    const licenses = searchStandardLicenseSources(input.single);
    if (licenses.matches.length) {
      const review = sourceMatchReview(input.single, licenses.matches);
      const sourceList = [...new Set(licenses.matches.map(m => `${m.license_id} (${m.source_url})`))].join("; ");
      return response({ ...body, compared: "frozen_standard_license_corpus",
        method: "deterministic_standard_license_clause_occurrence",
        source: "Three fetched hash-bound MIT/ISC/BSD-3-Clause licence notices; fixed paragraphs only",
        summary: `Shared-boilerplate source discovery: ${licenses.clause_occurrences} complete normalized lexical licence clause occurrence(s) found in ${sourceList}; their union covers ${licenses.suspect_matched_lexical_units} of ${licenses.suspect_total_lexical_units} submitted lexical units, each unit once. ` +
          "Standard licence wording shared by projects is not by itself evidence of plagiarism. These are complete fixed-paragraph wording matches, not complete-file equality, a licence assignment to the submission or semantic paraphrase detection. Copyright-holder/title text, partial or changed clauses and other boilerplate are outside this lookup. " +
          review.summary + `Original suspect/source offsets, full source notices and fetched SHA-256 hashes are retained. The lookup follows no match in ${CORPUS_SOURCE_COUNT} frozen public-domain books; articles were not searched on this path. Attribution, permission, copying direction, plagiarism and originality remain undetermined.`,
        public_source_search: search, license_source_search: licenses,
        source_overlap_context: review.context, evidence: licenses.matches,
        offset_unit: "UTF-16 code units", evidence_scope: licenses.scope,
        external_corpus_searched: true, source_match_found: true,
        plagiarism_status: "undetermined", verdict: "inconclusive", confidence: null });
    }
    let articles;
    try { articles = searchArticleSources(input.single, compareContiguousRuns); }
    catch { articles = { status: "unavailable", sources_checked: 0, matches: [] }; }
    if (articles.matches.length) {
      const sourceList = [...new Set(articles.matches.map(m => `${m.title} (${m.published_original_url})`))].join("; ");
      const review = sourceMatchReview(input.single, articles.matches);
      return response({ ...body, compared: "frozen_public_article_corpus",
        method: "deterministic_frozen_article_occurrence",
        source: "Two fetched hash-bound NASA/Wikinews article bodies; full scope and licences in article_source_search",
        summary: review.summary + `Verified ${articles.matches.length} contiguous wording span(s) in ${sourceList}. The displayed spans cover ${articles.suspect_matched_lexical_units_in_displayed_spans} of ${articles.suspect_total_lexical_units} submitted lexical units, counting each unit once. ` +
          (articles.complete_passage_match_found ? "A complete-passage normalized lexical occurrence was found. " : "No complete-passage match was found; only the displayed wording spans are verified. ") +
          `Each named source was publicly fetched and hash-bound, with original extracted-source and suspect offsets and licence information. Published context, when present, separately identifies an exact passage witness and its source link; article-level links do not prove valid span-level citation. This follows a no-match lookup in ${CORPUS_SOURCE_COUNT} frozen public-domain books. The corpus is small and not exhaustive. Wording occurrence is not proof of semantic paraphrase, copying direction, plagiarism or originality; attribution and permission remain undetermined.`,
        public_source_search: search, article_source_search: articles,
        source_overlap_context: review.context,
        evidence: articles.matches, offset_unit: "UTF-16 code units",
        evidence_scope: articles.evidence_scope, external_corpus_searched: true,
        source_match_found: true, plagiarism_status: "undetermined", verdict: "inconclusive", confidence: null });
    }
    // Negative lookup is observable coverage, never proof of originality.
    body.article_source_search = articles;
    body.article_search_note = articles.status === "searched" ?
      "No qualifying eight-unit wording span was found in the two frozen NASA/Wikinews article bodies either; no semantic paraphrase or originality conclusion follows." :
      "The frozen-article lookup did not complete; no absent-source inference follows.";
  }
   const sourceList = [...new Set(search.matches.map(m => `${m.title} (${m.authors.join("; ")}; ${m.published_original_url})`))].join("; ");
  const lexicalMatch = search.matches.some(m => m.match === "normalized_lexical_sequence");
  const partialMatch = search.matches.some(m => m.match === "partial_normalized_lexical_sequence");
  let summary = found ?
    partialMatch ? `Verified ${search.matches.length} contiguous normalized lexical span(s) in ${sourceList}. The longest spans ${search.matches[0].lexical_units} lexical units; the displayed spans cover ${search.partial_search.suspect_matched_lexical_units_in_displayed_spans} of ${search.partial_search.suspect_total_lexical_units} submitted lexical units, counting each unit once. No complete-passage match was found. This is bounded partial wording occurrence after NFC/lowercase normalization, not verbatim equality, semantic equivalence, or a plagiarism percentage. Original source and suspect spans, fetch dates and SHA-256 hashes are retained. The anchor search is not exhaustive; attribution, permission and chronology remain undetermined.` :
    lexicalMatch ? `All ${search.matches[0].lexical_units} submitted lexical units occur consecutively in the fetched published text of ${sourceList} after NFC/lowercase lexical normalization, ignoring punctuation and whitespace. This is normalized lexical agreement, not a verbatim character match or a semantic judgment. Original source and suspect spans, fetch dates and SHA-256 hashes are retained. Plagiarism, attribution, permission and chronology remain undetermined.` :
    `The full submitted passage occurs in the fetched published text of ${sourceList}, ${search.matches.every(m => m.match === "verbatim") ? "verbatim" : "after whitespace-only normalization"}. Original-source offsets, fetch dates and SHA-256 hashes are retained in the evidence. This proves wording occurrence in the named source, not plagiarism: attribution, permission and chronology remain undetermined.` :
    searched ? `No full-passage character match, complete normalized lexical-sequence match, or selected partial lexical anchor match was found in the ${CORPUS_SOURCE_COUNT} frozen public-domain book bodies. This bounded search is not exhaustive and does not establish originality or rule out plagiarism, paraphrasing, short or missed partial reuse, or sources outside this corpus.` :
    body.summary + " This passage is below the minimum length for the bounded frozen-source lookup; no corpus was searched.";
  if (body.article_search_note) summary += " " + body.article_search_note;
  const review = found ? sourceMatchReview(input.single, search.matches) : null;
  if (review) summary = review.summary + summary;
  return response({ ...body, summary, compared: searched ? "frozen_public_domain_corpus" : body.compared,
    method: searched ? "deterministic_public_source_occurrence" : body.method,
    source: searched ? `${CORPUS_SOURCE_COUNT} hash-bound fetched public-domain book bodies; see public_source_search scope` : body.source,
    public_source_search: search, evidence: search.matches,
    ...(review ? { source_overlap_context: review.context } : {}),
    evidence_scope: partialMatch ? "Up to 12 longest discovered partial normalized lexical spans; first occurrence per selected eight-unit anchor, extended to complete matching units. Spans may overlap; displayed union counts each suspect unit once. Original first/last lexical boundaries and internal punctuation are retained. This is non-exhaustive span occurrence evidence, not a complete-passage, semantic or plagiarism claim." : lexicalMatch ? "One occurrence of the complete normalized lexical sequence per matching published original. Spans start/end at the first/last lexical units, excluding outer punctuation; internal original punctuation is retained. Offsets refer to the decoded fetched source and literal suspect. Normalized agreement is not verbatim character equality." :
      "One full-passage character occurrence per matching published original; offsets refer to the decoded fetched source and literal suspect, not an edited excerpt.",
    offset_unit: "UTF-16 code units", external_corpus_searched: searched,
    source_match_found: searched ? found : null, plagiarism_status: "undetermined",
    verdict: "inconclusive", confidence: null });
}

// Partition only lexical units covered by the displayed hash-bound source spans.
// This is occurrence coverage, not the supplied-pair trigram measurement. Keep
// their names distinct and count each suspect unit once across duplicate sources.
function sourceMatchReview(text, matches) {
  const lexical = tokens(text), covered = new Uint8Array(lexical.length);
  const ranges = matches.map(m => ({ start: m.suspect_start, end: m.suspect_end }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const merged = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
    else merged.push({ ...range });
  }
  let at = 0;
  for (let i = 0; i < lexical.length; i++) {
    while (at < merged.length && merged[at].end < lexical[i].end) at++;
    if (at < merged.length && merged[at].start <= lexical[i].start && merged[at].end >= lexical[i].end) covered[i] = 1;
  }
  const { matching_trigram_lexical_units_inside_quotations: inside,
    matching_trigram_lexical_units_outside_quotations: outside,
    matching_trigram_lexical_units_in_reference_markup: reference, ...syntax } = quotationContext(text, lexical, covered);
  const context = { ...syntax, matching_source_lexical_units_inside_quotations: inside,
    matching_source_lexical_units_outside_quotations: outside,
    matching_source_lexical_units_in_reference_markup: reference,
    matching_source_lexical_units_in_displayed_spans: inside + outside + reference,
    suspect_lexical_units: lexical.length,
    measurement_scope: "Union of lexical units wholly inside the displayed source occurrence spans only, partitioned by detected closed quotation and literal reference syntax. Each suspect unit is counted once across overlapping spans and sources. These are not trigram counts, exhaustive source coverage or plagiarism labels. Original suspect UTF-16 offsets are retained; citation-like syntax is not verified attribution, permission or a link to a particular source." };
  const summary = nonproseContextSummary(syntax) + `Source-aware quotation review: ${inside} matched lexical units inside detected quotations, ${outside} outside, ${reference} in literal reference markup; counts cover only displayed source spans, each unit once. ` +
    (syntax.citation_cues_present ? "Citation-like syntax is present, but its validity and relation to the matched sources are not verified. " : "No supported citation-like syntax was detected; attribution may use other forms. ") +
    "Properly attributed quotations are not plagiarism merely because they overlap; quotation syntax alone does not verify attribution or permission. ";
  return { context, summary };
}

function inputs(q) {
  for (const name of new Set(q.keys())) {
    if (q.getAll(name).length > 1) throw new Error("Repeated input parameters are ambiguous; supply each parameter once.");
  }
  if (q.has("comparison_documents")) {
    if (PAIRS.some(([a, b]) => q.has(a) || q.has(b))) {
      throw new Error("Use text and comparison_documents, or a source/suspect pair; do not mix comparison modes.");
    }
    let documents;
    try { documents = JSON.parse(q.get("comparison_documents")); }
    catch { throw new Error("comparison_documents must be a JSON array of strings or objects with literal text."); }
    return { corpus: documents, suspect: q.get("text") };
  }
  const supplied = PAIRS.filter(([a, b]) => q.has(a) || q.has(b));
  if (supplied.length) {
    const readPair = ([ka, kb]) => [q.get(ka), q.get(kb) ?? (ka === "source" ? q.get("text") : null)];
    const [source, suspect] = readPair(supplied[0]);
    if (supplied.length > 1 && supplied.slice(1).some(pair => {
      const [otherSource, otherSuspect] = readPair(pair);
      return source !== otherSource || suspect !== otherSuspect;
    })) {
      throw new Error("Conflicting comparison fields; supply one source and suspect pair.");
    }
    if (supplied[0][0] === "source" && source === null && suspect?.trim()) return { single: suspect };
    if (!source?.trim() || !suspect?.trim()) throw new Error("Both source and suspect are required for a comparison.");
    return { source, suspect };
  }
  let whole = "";
  for (const name of TEXT_NAMES) {
    const value = q.get(name);
    if (value?.trim()) { whole = value; break; }
  }
  if (!whole) throw new Error("Supply source and suspect, or one literal text.");
  // An explicit structured corpus can travel through the already-declared
  // question/text parameter. Other JSON documents remain literal single text.
  if (whole.trimStart().startsWith("{")) {
    let data;
    try { data = JSON.parse(whole); } catch { /* May be an ordinary literal passage. */ }
    if (data && Object.hasOwn(data, "comparison_documents")) {
      if (data.source !== undefined || data.suspect !== undefined) {
        throw new Error("Structured corpus mode uses text and comparison_documents only.");
      }
      return { corpus: data.comparison_documents, suspect: data.text };
    }
    if (data && typeof data === "object" && !Array.isArray(data) &&
        (PAIRS.some(([a, b]) => Object.hasOwn(data, a) || Object.hasOwn(data, b)) ||
         (data.input && typeof data.input === "object"))) {
      const nested = objectParams(data);
      if (!nested.size || nested.has("input")) throw new Error("Structured pair must contain source and suspect or another explicit pair.");
      return inputs(nested);
    }
  }
  // Labels must be line headers. Paragraph breaks alone never turn a document into a pair.
  const markers = [...whole.matchAll(/^(?:[ \t]*)(Source|Original(?: text)?|Suspect|Submitted(?: text)?|Text[ _]?[12])[ \t]*:[ \t]*/gim)];
  if (markers.length) {
    if (markers.length !== 2) throw new Error("Ambiguous labeled comparison; supply explicit source and suspect parameters.");
    const kind = m => /^(source|original|text[ _]?1)/i.test(m[1]) ? "source" : "suspect";
    if (kind(markers[0]) === kind(markers[1])) throw new Error("Comparison needs one source label and one suspect label.");
    const result = {};
    for (let i = 0; i < 2; i++) {
      result[kind(markers[i])] = whole.slice(markers[i].index + markers[i][0].length,
        i === 0 ? markers[1].index : whole.length).trim();
    }
    if (!result.source || !result.suspect) throw new Error("Source and suspect must be nonempty.");
    return result;
  }
  // Only a complete, explicitly labelled comparison is transport syntax; a
  // lone quotation or trailing prose must not become an inferred comparison.
  const comparison = whole.trim().match(/^(?:please\s+)?compare\s+(?:the\s+)?source\s+(?:“([^“”]+)”|"([^"\r\n]+)")\s+(?:and|with)\s+(?:the\s+)?suspect\s+(?:“([^“”]+)”|"([^"\r\n]+)")\s*[?.]?$/i);
  if (comparison) {
    const source = comparison[1] ?? comparison[2], suspect = comparison[3] ?? comparison[4];
    if (!source.trim() || !suspect.trim()) throw new Error("Source and suspect must be nonempty.");
    return { source, suspect };
  }
  const separator = whole.indexOf(" ||| ");
  if (separator > 0 && whole.indexOf(" ||| ", separator + 5) === -1) {
    return { source: whole.slice(0, separator), suspect: whole.slice(separator + 5) };
  }
  return { single: whole };
}

function tokens(text) {
  return [...lexicalTokens(text)];
}

function indexTrigrams(t) {
  const grams = new Map();
  for (let i = 0; i + 2 < t.length; i++) {
    // Lexical values contain letters/marks/numbers only, so NUL separators are
    // unambiguous and avoid allocating/serializing a three-element array.
    const key = t[i].value + "\0" + t[i + 1].value + "\0" + t[i + 2].value;
    if (!grams.has(key)) grams.set(key, i);
  }
  return grams;
}

function round(x) { return Math.round(x * 1e6) / 1e6; }

// Literal, freshly fetched licence witnesses. Keep their complete notices with
// the compiled clauses; no copyright-holder placeholder is a matching clause.
// This bounded context lookup identifies wording, not the licence of a caller's
// work, intended permission, provenance, semantic paraphrase or plagiarism.
export const STANDARD_LICENSE_SOURCES = [
  { license_id: "MIT", url: "https://raw.githubusercontent.com/jquery/jquery/main/LICENSE.txt",
    canonical_url: "https://spdx.org/licenses/MIT.html",
    fetched_at: "2026-11-14T17:42:46.480279+00:00",
    sha256: "d4db9ebe6f29f5168eac45ad713f055623ac5d0dcd5ba92da23d650ae012020d",
    first_clause: 1, notice: `Copyright OpenJS Foundation and other contributors, https://openjsf.org/

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
` },
  { license_id: "ISC", url: "https://raw.githubusercontent.com/npm/ini/main/LICENSE",
    canonical_url: "https://spdx.org/licenses/ISC.html",
    fetched_at: "2026-11-14T17:42:52.228671+00:00",
    sha256: "4ec3d4c66cd87f5c8d8ad911b10f99bf27cb00cdfcff82621956e379186b016b",
    first_clause: 2, notice: `The ISC License

Copyright (c) Isaac Z. Schlueter and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR
IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
` },
  { license_id: "BSD-3-Clause", url: "https://raw.githubusercontent.com/pallets/flask/main/LICENSE.txt",
    canonical_url: "https://spdx.org/licenses/BSD-3-Clause.html",
    fetched_at: "2026-11-14T17:42:50.284794+00:00",
    sha256: "489a8e1108509ed98a37bb983e11e0f7e1d31f0bd8f99a79c8448e7ff37d07ea",
    first_clause: 1, notice: `Copyright 2010 Pallets

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

1.  Redistributions of source code must retain the above copyright
    notice, this list of conditions and the following disclaimer.

2.  Redistributions in binary form must reproduce the above copyright
    notice, this list of conditions and the following disclaimer in the
    documentation and/or other materials provided with the distribution.

3.  Neither the name of the copyright holder nor the names of its
    contributors may be used to endorse or promote products derived from
    this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A
PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED
TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR
PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF
LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING
NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
` }
];

// Compile full non-variable paragraphs only. A KMP prefix table finds every
// occurrence without repeatedly rescanning a long matching licence prefix.
const licenseClauses = STANDARD_LICENSE_SOURCES.flatMap(source =>
  [...source.notice.matchAll(/\S[\s\S]*?(?=\n[ \t]*\n|$)/g)].slice(source.first_clause).map((m, clause_index) => {
    const units = tokens(m[0]);
    const values = units.map(t => t.value), prefix = new Uint16Array(values.length);
    for (let i = 1, j = 0; i < values.length; i++) {
      while (j && values[i] !== values[j]) j = prefix[j - 1];
      if (values[i] === values[j]) j++;
      prefix[i] = j;
    }
    return { source, clause_index, values, prefix,
      start: m.index + units[0].start, end: m.index + units[units.length - 1].end };
  }));

function standardLicenseContext(suspect, lexical, covered) {
  const recognized = new Uint8Array(lexical.length), spans = [];
  let occurrences = 0;
  for (const clause of licenseClauses) {
    const { values, prefix, source } = clause;
    for (let i = 0, j = 0; i < lexical.length; i++) {
      while (j && lexical[i].value !== values[j]) j = prefix[j - 1];
      if (lexical[i].value === values[j]) j++;
      if (j !== values.length) continue;
      const first = i - j + 1;
      recognized.fill(1, first, i + 1);
      occurrences++;
      if (spans.length < MAX_SPANS) {
        const suspect_start = lexical[first].start, suspect_end = lexical[i].end;
        const source_text = source.notice.slice(clause.start, clause.end);
        const suspect_text = suspect.slice(suspect_start, suspect_end);
        spans.push({ license_id: source.license_id, clause_index: clause.clause_index,
          source_url: source.url, canonical_url: source.canonical_url,
          source_sha256: source.sha256, source_fetched_at: source.fetched_at,
          source_start: clause.start, source_end: clause.end, source_text,
          suspect_start, suspect_end, suspect_text, lexical_units: values.length,
          match: source_text === suspect_text ? "verbatim" : "complete_normalized_lexical_clause" });
      }
      j = prefix[j - 1];
    }
  }
  let inside = 0, outside = 0, recognizedUnits = 0;
  for (let i = 0; i < lexical.length; i++) {
    recognizedUnits += recognized[i];
    if (covered[i]) { if (recognized[i]) inside++; else outside++; }
  }
  // No hit means no new field or summary; ordinary passage answers stay exact.
  if (!inside) return null;
  return { recognized_license_wording_lexical_units: recognizedUnits,
    matching_trigram_lexical_units_in_standard_license_wording: inside,
    matching_trigram_lexical_units_outside_recognized_license_wording: outside,
    suspect_lexical_units: lexical.length, templates_checked: STANDARD_LICENSE_SOURCES.length,
    clauses_checked: licenseClauses.length, clause_occurrences: occurrences,
    evidence: spans, evidence_truncated: occurrences > MAX_SPANS,
    offset_unit: "UTF-16 code units", runtime_source_fetch: false,
    scope: "Full fixed paragraphs from three frozen, fetched MIT/ISC/BSD-3-Clause licence witnesses; title/copyright-holder paragraphs excluded. NFC/lowercase lexical matching ignores punctuation and whitespace but requires every clause unit in order with no gaps. All recognized occurrences count in the union, each suspect unit once; at most 12 witness spans are displayed. This partitions existing matching-trigram units, not semantic similarity or a plagiarism percentage. Other boilerplate and changed/partial clauses are not inferred. Recognized standard licence wording is a shared-boilerplate explanation to review, not proof that the submitted work is licensed, permitted, attributed, original or non-plagiarized. Quotation context remains a separate, potentially overlapping syntax measurement." };
}

function licenseContextSummary(context) {
  return `Shared-boilerplate context: ${context.matching_trigram_lexical_units_in_standard_license_wording} matching lexical units fall in complete standard MIT/ISC/BSD-3-Clause licence clauses; ${context.matching_trigram_lexical_units_outside_recognized_license_wording} matching units are outside the recognized clauses. Source-backed witness spans and hashes are retained. Standard licence wording shared by projects is not, by itself, evidence of plagiarism; this does not determine permission, attribution or the originality of other wording. `;
}

function searchStandardLicenseSources(text) {
  const lexical = tokens(text);
  const all = new Uint8Array(lexical.length).fill(1);
  const context = standardLicenseContext(text, lexical, all);
  return { status: "searched", sources_checked: STANDARD_LICENSE_SOURCES.length,
    clauses_checked: licenseClauses.length, clause_occurrences: context?.clause_occurrences ?? 0,
    suspect_total_lexical_units: lexical.length,
    suspect_matched_lexical_units: context?.recognized_license_wording_lexical_units ?? 0,
    matches: context?.evidence ?? [], evidence_truncated: context?.evidence_truncated ?? false,
    sources: STANDARD_LICENSE_SOURCES.map(({ first_clause, ...source }) => source),
    runtime_source_fetch: false, whole_file_match_tested: false,
    scope: "All complete fixed normalized lexical paragraphs from three frozen fetched licence notices, excluding copyright-holder/title paragraphs. Requires every clause unit consecutively in order; NFC/lowercase normalization ignores punctuation and whitespace. Union coverage counts every recognized occurrence once per suspect unit, even if only the first 12 witness spans are displayed. Source/quotation review counts cover the displayed spans only. Original offsets are UTF-16 code units. This is bounded standard-wording occurrence, not an assertion of the submission's licence, permission, attribution, semantic paraphrase, plagiarism or originality." };
}

// A suffix automaton finds the longest contiguous normalized-token match at
// every suspect position in O(source units + suspect units), including repeated
// source phrases. A trigram's first occurrence is not necessarily its best match.
function matchingRuns(a, b) {
  const states = [{ next: new Map(), link: -1, length: 0, end: -1 }];
  let last = 0;
  for (let i = 0; i < a.length; i++) {
    const value = a[i].value, current = states.length;
    states.push({ next: new Map(), link: 0, length: states[last].length + 1, end: i });
    let p = last;
    while (p >= 0 && !states[p].next.has(value)) {
      states[p].next.set(value, current);
      p = states[p].link;
    }
    if (p >= 0) {
      const q = states[p].next.get(value);
      if (states[p].length + 1 === states[q].length) states[current].link = q;
      else {
        const clone = states.length;
        states.push({ next: new Map(states[q].next), link: states[q].link,
          length: states[p].length + 1, end: states[q].end });
        while (p >= 0 && states[p].next.get(value) === q) {
          states[p].next.set(value, clone);
          p = states[p].link;
        }
        states[q].link = states[current].link = clone;
      }
    }
    last = current;
  }
  let state = 0, length = 0, longest = null, matchedOccurrences = 0;
  const runs = [];
  for (let i = 0; i < b.length; i++) {
    const value = b[i].value;
    while (state && !states[state].next.has(value)) {
      state = states[state].link;
      length = states[state].length;
    }
    if (states[state].next.has(value)) {
      state = states[state].next.get(value);
      length++;
    } else length = 0;
    if (!length) continue;
    const run = { aStart: states[state].end - length + 1, bStart: i - length + 1, length };
    if (!longest || length > longest.length) longest = run;
    if (length < 3) continue;
    matchedOccurrences++;
    // Starts are monotone. Replace a contained prefix by its longer extension.
    if (runs.length && runs[runs.length - 1].bStart === run.bStart) runs.pop();
    runs.push(run);
  }
  return { longest, runs, matchedOccurrences };
}

function span(source, suspect, aStart, aEnd, bStart, bEnd, units) {
  const sourceText = source.slice(aStart, aEnd), suspectText = suspect.slice(bStart, bEnd);
  return { source_start: aStart, source_end: aEnd, suspect_start: bStart, suspect_end: bEnd,
    source_text: sourceText, suspect_text: suspectText, lexical_units: units,
    match: sourceText === suspectText ? "verbatim" : "normalized_tokens" };
}

// Quotation boundaries are observable syntax, not proof of valid attribution.
// In particular, quoted book titles inside literal <ref> citations are not
// quotations of the main passage. Original overlap metrics remain untouched.
function nonproseRanges(text, tags) {
  // Walk literal markup in source order. Comments inside quoted attributes and
  // apparent tags inside comments/raw text cannot open independent regions.
  const events = [...tags, ...[...text.matchAll(/<!--[\s\S]*?(?:-->|$)/g)]
    .map(m => ({ start: m.index, end: m.index + m[0].length, comment: true }))]
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const ranges = [];
  let consumed = 0;
  for (const event of events) {
    if (event.start < consumed) continue;
    consumed = event.end;
    if (event.comment) { ranges.push(event); continue; }
    const opener = text.slice(event.start, event.end).match(/^<(script|style)(?=[\s/>])/i);
    if (!opener) continue;
    const close = new RegExp(`</${opener[1]}\\s*>`, "gi");
    close.lastIndex = event.end;
    const match = close.exec(text);
    consumed = match ? match.index + match[0].length : text.length;
    ranges.push({ start: event.start, end: consumed });
  }
  return ranges;
}

function nonproseContextSummary(context) {
  return context.nonprose_markup_lexical_units ?
    `Non-prose markup context: ${context.nonprose_markup_lexical_units} lexical units are in literal HTML comments or script/style regions. String delimiters and quote-like characters there are not passage quotation boundaries. ${context.nonprose_citation_like_candidate_count || 0} citation-like candidate(s) start in these regions and are retained separately, not treated as passage citation cues or reference boundaries. Original literal text-reuse measurements still include these units; this does not establish rendered text, permission or plagiarism. ` : "";
}

// Non-prose ranges are disjoint and source-ordered. Use the original offset,
// never URL contents or an inferred citation label, to distinguish candidates.
function startsInRanges(ranges, start) {
  let lo = 0, hi = ranges.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ranges[mid].start <= start) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && start < ranges[lo - 1].end;
}

function quotationContext(text, lexical, covered) {
  // Attribute delimiters are markup, not quotations of the passage. Include
  // quoted attributes containing > without terminating the opening tag early.
  const tags = [...text.matchAll(/<\/?[A-Za-z](?:[^"'<>]|"[^"]*"|'[^']*')*>/g)]
    .map(m => ({ start: m.index, end: m.index + m[0].length }));
  const nonprose = nonproseRanges(text, tags);
  // Apparent ref markup starting inside comments/raw text is data, even when
  // its lazy closing match extends into subsequent prose. A real outer ref
  // retains priority; its opening boundary must be outside non-prose regions.
  const references = [...text.matchAll(/<ref\b[^>]*>[\s\S]*?<\/ref\s*>|<ref\b[^>]*\/>/gi)]
    .filter(m => !startsInRanges(nonprose, m.index))
    .map(m => ({ start: m.index, end: m.index + m[0].length }));
  const intervals = [], stack = [], marks = [];
  // German low-high quotation pairs use the English opening symbols as closers.
  // The stack's exact-closer check below takes precedence over opening a new pair.
  const pairs = new Map([["“", "”"], ["‘", "’"], ["„", "“"], ["‚", "‘"], ["«", "»"], ["「", "」"], ["『", "』"], ["\"", "\""]]);
  const closers = new Set(pairs.values());
  let unmatched = 0, apostropheLike = 0, refIndex = 0, tagIndex = 0, nonproseIndex = 0;
  const isWord = c => !!c && /[\p{L}\p{M}\p{N}]/u.test(c);
  for (let i = 0; i < text.length; i++) {
    while (nonproseIndex < nonprose.length && nonprose[nonproseIndex].end <= i) nonproseIndex++;
    if (nonproseIndex < nonprose.length && i >= nonprose[nonproseIndex].start) {
      i = nonprose[nonproseIndex].end - 1;
      continue;
    }
    while (refIndex < references.length && references[refIndex].end <= i) refIndex++;
    if (refIndex < references.length && i >= references[refIndex].start) {
      i = references[refIndex].end - 1;
      continue;
    }
    while (tagIndex < tags.length && tags[tagIndex].end <= i) tagIndex++;
    if (tagIndex < tags.length && i >= tags[tagIndex].start) {
      i = tags[tagIndex].end - 1;
      continue;
    }
    const c = text[i];
    if (!pairs.has(c) && !closers.has(c)) continue;
    let escapes = 0;
    for (let p = i - 1; p >= 0 && text[p] === "\\"; p--) escapes++;
    if (escapes % 2) continue;
    // A right single quote between letters is an apostrophe, not a closer.
    if (c === "’" && isWord(text[i - 1]) && isWord(text[i + 1])) continue;
    marks.push({ at: i, char: c });
  }
  // The same guillemets have different printed conventions: French «…»,
  // German »…«, and Finnish »…». Choose a new » opener's closing symbol
  // from the next visible guillemet, excluding escaped/markup delimiters.
  // A pending quotation's exact closer always wins before opening a new one.
  // Reverse scanning avoids repeated searches and keeps the parser linear.
  const nextGuillemet = new Array(marks.length);
  let next = null;
  for (let k = marks.length - 1; k >= 0; k--) {
    nextGuillemet[k] = next;
    if (marks[k].char === "«" || marks[k].char === "»") next = marks[k].char;
  }
  for (let k = 0; k < marks.length; k++) {
    const { at: i, char: c } = marks[k];
    const top = stack[stack.length - 1];
    // Printed elisions such as Goethe's Gesetz’, lob’ and Ruh’ are word-final
    // apostrophes, not malformed quotation boundaries. A pending compatible
    // single quotation retains its exact closer; otherwise retain the mark as
    // ambiguous punctuation without manufacturing an unmatched quotation.
    if (c === "’" && isWord(text[i - 1]) && top?.close !== c) {
      apostropheLike++;
      continue;
    }
    const nestedSymmetricGuillemet = top?.style === "»»" && c === "»" &&
      /[\s:([{—–-]/u.test(text[i - 1] || "") && !!text[i + 1] && !/\s/u.test(text[i + 1]);
    if (top?.close === c && !nestedSymmetricGuillemet) {
      stack.pop();
      intervals.push({ start: top.start, end: i, style: top.style });
    } else if (c === "»") {
      // A word-final mark, or one followed by whitespace/end, is not a
      // supported opening boundary. Unclosed/malformed syntax stays uncertain.
      const close = nextGuillemet[k];
      if (!close || isWord(text[i - 1]) || !text[i + 1] || /\s/u.test(text[i + 1])) {
        unmatched++;
        continue;
      }
      stack.push({ start: i + 1, close, style: c + close });
    } else if (pairs.has(c)) {
      // Inches/seconds and quotes embedded in words are ambiguous, not openers.
      if (c === "\"" && isWord(text[i - 1])) { unmatched++; continue; }
      stack.push({ start: i + 1, close: pairs.get(c), style: c + pairs.get(c) });
    } else unmatched++;
  }
  unmatched += stack.length;
  // Explicit block-quotation syntax only; ordinary indentation is ambiguous.
  let markdownTagIndex = 0, markdownNonproseIndex = 0;
  for (const m of text.matchAll(/^[ \t]*>[ \t]?(.*)$/gm)) {
    const marker = m.index + m[0].indexOf(">");
    while (markdownNonproseIndex < nonprose.length && nonprose[markdownNonproseIndex].end <= marker) markdownNonproseIndex++;
    if (markdownNonproseIndex < nonprose.length && nonprose[markdownNonproseIndex].start <= marker) continue;
    while (markdownTagIndex < tags.length && tags[markdownTagIndex].end <= marker) markdownTagIndex++;
    // A multiline HTML tag's final > is a tag delimiter, not Markdown syntax.
    if (markdownTagIndex < tags.length && tags[markdownTagIndex].start <= marker) continue;
    const start = m.index + m[0].length - m[1].length;
    intervals.push({ start, end: start + m[1].length, style: "markdown_blockquote" });
  }
  // q is explicit inline quotation syntax. A stack, rather than a lazy regex,
  // also preserves the complete outer boundary of nested blockquotes/q tags.
  // This is bounded literal-markup recognition, not a browser HTML repair pass.
  const htmlStack = [];
  const suppressed = [...references, ...nonprose, ...text.matchAll(/<(textarea|title)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?(?:<\/\1\s*>|$)/gi)
    .map(m => ({ start: m.index, end: m.index + m[0].length }))]
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let suppressedIndex = 0, suppressedEnd = -1, unmatchedHtml = 0;
  for (const tag of tags) {
    while (suppressedIndex < suppressed.length && suppressed[suppressedIndex].start <= tag.start) {
      suppressedEnd = Math.max(suppressedEnd, suppressed[suppressedIndex++].end);
    }
    if (tag.start < suppressedEnd) continue;
    const raw = text.slice(tag.start, tag.end);
    const match = raw.match(/^<(\/)?(q|blockquote)(?=[\s/>])/i);
    if (!match) continue;
    const name = match[2].toLowerCase();
    if (!match[1]) {
      // Non-void quotation elements require explicit closing tags. A literal
      // self-closing spelling is not interpreted as a browser's open element.
      if (/\/\s*>$/.test(raw)) { unmatchedHtml++; continue; }
      htmlStack.push({ name, start: tag.end });
    } else if (/^<\/(?:q|blockquote)\s*>$/i.test(raw)) {
      const top = htmlStack[htmlStack.length - 1];
      if (top?.name === name) {
        htmlStack.pop();
        intervals.push({ start: top.start, end: tag.start, style: "html_" + name });
      } else {
        // Crossing or stray quote tags cannot supply a trustworthy boundary.
        unmatchedHtml += htmlStack.length + 1;
        htmlStack.length = 0;
      }
    } else unmatchedHtml++;
  }
  unmatchedHtml += htmlStack.length;
  intervals.sort((x, y) => x.start - y.start || y.end - x.end);
  const quoted = new Uint8Array(lexical.length), inReference = new Uint8Array(lexical.length);
  // Merge boundaries first so nested quotations never double-count units.
  const merged = [];
  for (const interval of intervals) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push({ start: interval.start, end: interval.end });
  }
  let q = 0, r = 0, n = 0, nonproseUnits = 0, matchingInside = 0, matchingOutside = 0, referenceMatches = 0;
  for (let i = 0; i < lexical.length; i++) {
    const unit = lexical[i];
    while (q < merged.length && merged[q].end < unit.end) q++;
    while (r < references.length && references[r].end < unit.end) r++;
    while (n < nonprose.length && nonprose[n].end < unit.end) n++;
    const inNonprose = n < nonprose.length && nonprose[n].start <= unit.start && nonprose[n].end >= unit.end;
    if (inNonprose) nonproseUnits++;
    quoted[i] = !inNonprose && q < merged.length && merged[q].start <= unit.start && merged[q].end >= unit.end ? 1 : 0;
    inReference[i] = r < references.length && references[r].start <= unit.start && references[r].end >= unit.end ? 1 : 0;
    if (!covered[i]) continue;
    if (inReference[i]) referenceMatches++;
    else if (quoted[i]) matchingInside++;
    else matchingOutside++;
  }
  const citations = [], nonproseCitations = [];
  const addCitation = candidate => {
    const list = startsInRanges(nonprose, candidate.start) ? nonproseCitations : citations;
    if (!list.some(c => c.start < candidate.end && c.end > candidate.start)) list.push(candidate);
  };
  const citationRe = /<ref\b[^>]*>[\s\S]*?<\/ref\s*>|<ref\b[^>]*\/>|\([^()\n]{0,100}\b(?:1[5-9]\d{2}|20\d{2})[a-z]?(?:[^()\n]{0,60})\)|\[\d+(?:\s*[-,;]\s*\d+)*\]|https?:\/\/[^\s<>]+|\bdoi\s*:\s*10\.\d{4,9}\/[^\s<>]+/gi;
  for (const m of text.matchAll(citationRe)) addCitation({ start: m.index, end: m.index + m[0].length, text: m[0] });
  // MLA author-page syntax has no year: e.g. the published (Hacker 115).
  // This is only a bounded syntactic cue; a name/number pair can be ambiguous.
  // Preserve existing cues and avoid duplicate/overlapping reference matches.
  const authorPageRe = /\(\p{Lu}[\p{L}\p{M}'’.-]*(?:[ \t]+(?:\p{Lu}[\p{L}\p{M}'’.-]*|and|&)){0,3}(?:[ \t]+et[ \t]+al\.)?[ \t]+\d{1,6}(?:[–-]\d{1,6})?\)/gu;
  for (const m of text.matchAll(authorPageRe)) {
    const start = m.index, end = start + m[0].length;
    addCitation({ start, end, text: m[0], kind: "author_page_syntax", ambiguous: true });
  }
  citations.sort((a, b) => a.start - b.start || a.end - b.end);
  nonproseCitations.sort((a, b) => a.start - b.start || a.end - b.end);
  return { ...(nonprose.length ? {
      nonprose_citation_like_candidate_count: nonproseCitations.length,
      nonprose_citation_like_candidates: nonproseCitations.slice(0, MAX_SPANS),
      nonprose_citation_like_candidates_truncated: nonproseCitations.length > MAX_SPANS,
      nonprose_citation_like_scope: "Existing URL, DOI, numeric/author-year/author-page and literal ref syntax candidates whose starting UTF-16 offset is inside a source-ordered HTML comment or script/style region. These are retained as raw non-prose evidence, not passage citation cues or reference-markup boundaries; no intended use, valid attribution or rendered-text claim follows. Real ref openings and citation candidates outside these regions retain their existing syntax-only treatment. Counts are independent of the 12-span display cap.",
      nonprose_markup_lexical_units: nonproseUnits,
      nonprose_markup_scope: "Literal HTML comments and script/style regions, including delimiters, in source order. Apparent tags/comments inside attributes or already consumed regions do not open independent regions. Unclosed comments/raw text extend to the end of the supplied string. Quote-like characters, Markdown > markers and HTML quotation tags there do not create passage quotations; underlying lexical metrics still include the literal original text. Units wholly inside these regions are excluded from quotation counts even inside an enclosing quotation. They remain outside detected quotations in the existing overlap partition unless literal ref markup has priority. Textarea/title content is not excluded from character-quotation scanning. This is bounded literal context recognition, not HTML execution, DOM rendering, entity decoding or verified attribution." } : {}),
    quotation_marked_lexical_units: quoted.reduce((sum, n, i) => sum + (inReference[i] ? 0 : n), 0),
    matching_trigram_lexical_units_inside_quotations: matchingInside,
    matching_trigram_lexical_units_outside_quotations: matchingOutside,
    matching_trigram_lexical_units_in_reference_markup: referenceMatches,
    quotation_spans: intervals.slice(0, MAX_SPANS).map(x => ({ suspect_start: x.start, suspect_end: x.end,
      suspect_text: text.slice(x.start, x.end), style: x.style })),
    quotation_spans_truncated: intervals.length > MAX_SPANS,
    unmatched_quotation_mark_count: unmatched, unmatched_html_quotation_tag_count: unmatchedHtml,
    word_final_apostrophe_like_mark_count: apostropheLike,
    apostrophe_like_mark_scope: "Word-final right single marks outside a pending compatible single quotation are counted as apostrophe-like punctuation, not unmatched quotation delimiters. Printed elision is supported; an isolated mark can also be a stray closer, so no intended punctuation or attribution is verified. A pending single quotation's exact closer takes precedence. Word-internal apostrophes remain excluded from quotation scanning.",
    citation_cues_present: citations.length > 0,
    citation_cues: citations.slice(0, MAX_SPANS), citation_cues_truncated: citations.length > MAX_SPANS,
    citation_validity: "not_verified", plagiarism_status: "undetermined",
    quotation_scope: "Paired double straight, curly double/single, German low-high „…“ and ‚…‘, CJK marks and guillemets «…», »…« or »…»; explicit Markdown > lines outside HTML tags and balanced HTML q/blockquote elements, including nested elements. HTML quotation tags inside literal refs, comments, script/style/textarea/title blocks are ignored; self-closing, crossing and unclosed quotation tags do not create assumed spans. This is literal closed-tag recognition, not browser error recovery or HTML-to-visible-text conversion; lexical metrics still use the original literal string, including markup words. For a new » opener at a non-word boundary with no following whitespace, the next visible guillemet chooses the closing symbol. An existing exact closer takes precedence except nested »…» openers after whitespace, colon, opening brackets or dash with no following whitespace. Malformed/mixed conventions can be ambiguous. Low-high pairs here use “/‘ as closers; other low-quote closing conventions are not inferred. Apostrophes, escaped marks, HTML tag attributes and literal <ref> contents are excluded from quotation-mark scanning. Unclosed boundaries are not counted. Counts partition matching-trigram lexical units, not plagiarism; citation cues include bounded capitalized author-page parentheses and are syntax only, potentially ambiguous, and not validated against the source. Plain indentation and straight single quotes are not interpreted." };
}

export function compareTexts(source, suspect) {
  const a = tokens(source), b = tokens(suspect), ga = indexTrigrams(a), gb = indexTrigrams(b);
  return compareTokenized(source, suspect, a, b, ga, gb);
}

// Article discovery needs contiguous wording only; avoid computing an unused
// gapped LCS or quotation review for each frozen-source candidate.
export function compareContiguousRuns(source, suspect) {
  const a = tokens(source), b = tokens(suspect);
  const { runs } = matchingRuns(a, b);
  const selected = runs.sort((x,y) => y.length-x.length || x.bStart-y.bStart);
  return { evidence_truncated: selected.length > MAX_SPANS,
    evidence: selected.slice(0, MAX_SPANS).map(run => span(source, suspect,
      a[run.aStart].start, a[run.aStart+run.length-1].end,
      b[run.bStart].start, b[run.bStart+run.length-1].end, run.length)) };
}

// Exact LCS supplies observable ordered-word reuse across insertions/deletions.
// It is a lexical statistic, never semantic similarity or a plagiarism verdict.
// Allison & Dix (1986), bit-string LCS: store horizontal DP increments as bits.
// Original implementation of the published recurrence, with original-token
// traceback. At the HTTP passage limit, rows and masks each need at most 8 MB
// of bit payload (plus BigInt/object overhead), rather than 64 MB of directions.
function bitParallelMatches(a, b) {
  // Keep the bit-vector axis short. Remap offsets after tracing if transposed.
  const swapped = b.length > a.length;
  const outer = swapped ? b : a, inner = swapped ? a : b;
  const masks = new Map();
  for (let j = 0; j < inner.length; j++) {
    const value = inner[j].value;
    masks.set(value, (masks.get(value) ?? 0n) | (1n << BigInt(j)));
  }
  const rows = [0n];
  let state = 0n;
  for (const unit of outer) {
    const x = state | (masks.get(unit.value) ?? 0n);
    state = x & ~(x - ((state << 1n) | 1n));
    rows.push(state);
  }
  const matches = [];
  let i = outer.length, j = inner.length;
  while (i && j) {
    if (outer[i - 1].value === inner[j - 1].value) {
      --i; --j;
      matches.push(swapped ? [j, i] : [i, j]);
    } else if (((rows[i] >> BigInt(j - 1)) & 1n) === 0n) {
      // No horizontal increment: the left cell retains this optimum.
      --j;
    } else {
      // A mismatch with a horizontal increment must inherit from above.
      --i;
    }
  }
  return matches.reverse();
}

// Bound both CPU and traceback storage; abstain rather than truncate passages.
function orderedTokenAlignment(source, suspect, a, b, longest) {
  const n = a.length, m = b.length;
  const base = { algorithm: "exact_normalized_token_lcs", work_limit_cells: ALIGNMENT_CELL_LIMIT,
    scope: "Longest common subsequence of NFC/lowercase lexical units in original order; gaps are allowed. F1 is 2*matched_units/(source_units+suspect_units), not semantic similarity or a plagiarism probability. Common words can match by coincidence; attribution, permission, chronology and meaning are not inferred.",
    evidence_scope: "Up to 12 contiguous blocks from one optimal ordered alignment, longest blocks prioritized; source/suspect offsets refer to the original strings. Blocks may be shorter than three units and are lexical evidence only. Counts use the full alignment, not just displayed blocks. Equally optimal alignments may exist." };
  if (n * m > ALIGNMENT_CELL_LIMIT && longest?.length !== Math.min(n, m)) {
    base.work_limit_cells = BIT_ALIGNMENT_CELL_LIMIT;
    base.implementation = "bit_parallel_traceback";
  }
  if (n * m > BIT_ALIGNMENT_CELL_LIMIT && longest?.length !== Math.min(n, m)) {
    return { ...base, status: "not_computed_work_limit", matched_lexical_units: null,
      source_coverage: null, suspect_coverage: null, f1: null, evidence: [], evidence_truncated: false };
  }
  let matches = [];
  if (longest?.length === Math.min(n, m)) {
    // A contiguous match exhausting either sequence is an optimal subsequence.
    for (let i = 0; i < longest.length; i++) matches.push([longest.aStart + i, longest.bStart + i]);
  } else if (n * m > ALIGNMENT_CELL_LIMIT) {
    matches = bitParallelMatches(a, b);
  } else if (n && m) {
    const directions = new Uint8Array(n * m);
    let previous = new Uint16Array(m + 1), current = new Uint16Array(m + 1);
    for (let i = 1; i <= n; i++) {
      current[0] = 0;
      for (let j = 1; j <= m; j++) {
        const at = (i - 1) * m + j - 1;
        if (a[i - 1].value === b[j - 1].value) {
          current[j] = previous[j - 1] + 1;
          directions[at] = 1;
        } else if (previous[j] >= current[j - 1]) {
          current[j] = previous[j];
          directions[at] = 2;
        } else {
          current[j] = current[j - 1];
          directions[at] = 3;
        }
      }
      [previous, current] = [current, previous];
    }
    let i = n, j = m;
    while (i && j) {
      const direction = directions[(i - 1) * m + j - 1];
      if (direction === 1) { matches.push([--i, --j]); }
      else if (direction === 2) i--;
      else j--;
    }
    matches.reverse();
  }
  const blocks = [];
  for (const [ai, bi] of matches) {
    const last = blocks[blocks.length - 1];
    if (last && ai === last.aStart + last.length && bi === last.bStart + last.length) last.length++;
    else blocks.push({ aStart: ai, bStart: bi, length: 1 });
  }
  const evidence = blocks.sort((x, y) => y.length - x.length || x.bStart - y.bStart)
    .slice(0, MAX_SPANS).sort((x, y) => x.bStart - y.bStart)
    .map(run => span(source, suspect, a[run.aStart].start, a[run.aStart + run.length - 1].end,
      b[run.bStart].start, b[run.bStart + run.length - 1].end, run.length));
  return { ...base, status: "computed", matched_lexical_units: matches.length,
    source_coverage: n ? round(matches.length / n) : null,
    suspect_coverage: m ? round(matches.length / m) : null,
    f1: n + m ? round(2 * matches.length / (n + m)) : null,
    evidence, evidence_truncated: blocks.length > MAX_SPANS };
}

function compareTokenized(source, suspect, a, b, ga, gb) {
  let shared = 0;
  for (const key of gb.keys()) if (ga.has(key)) shared++;
  const union = ga.size + gb.size - shared;
  const jaccard = union ? shared / union : null;
  const exact = source === suspect;
  const containedAt = source.indexOf(suspect);
  const { longest, runs, matchedOccurrences } = matchingRuns(a, b);
  const alignment = orderedTokenAlignment(source, suspect, a, b, longest);
  const normalizedExact = b.length > 0 && a.length === b.length && a.every((t, i) => t.value === b[i].value);
  const normalizedExcerpt = b.length > 0 && longest?.length === b.length;
  const runSpan = run => span(source, suspect, a[run.aStart].start,
    a[run.aStart + run.length - 1].end, b[run.bStart].start,
    b[run.bStart + run.length - 1].end, run.length);
  const longestSpan = longest ? runSpan(longest) : null;
  const covered = new Uint8Array(b.length);
  // A difference sweep covers all matching runs in linear time, including
  // overlaps, rather than reserializing every suspect trigram a second time.
  const boundaries = new Int32Array(b.length + 1);
  for (const run of runs) {
    boundaries[run.bStart]++;
    boundaries[run.bStart + run.length]--;
  }
  let active = 0;
  for (let i = 0; i < b.length; i++) {
    active += boundaries[i];
    covered[i] = active > 0 ? 1 : 0;
  }
  const evidence = [];
  let evidenceTruncated = false;
  if (containedAt >= 0) {
    evidence.push(span(source, suspect, containedAt, containedAt + suspect.length, 0, suspect.length, b.length));
  } else if (normalizedExcerpt) {
    evidence.push(longestSpan);
  } else {
    const selected = runs.sort((x, y) => y.length - x.length || x.bStart - y.bStart);
    evidenceTruncated = selected.length > MAX_SPANS;
    evidence.push(...selected.slice(0, MAX_SPANS).sort((x, y) => x.bStart - y.bStart).map(runSpan));
  }
  const coverage = b.length ? covered.reduce((sum, n) => sum + n, 0) / b.length : null;
  const context = quotationContext(suspect, b, covered);
  const boilerplate = standardLicenseContext(suspect, b, covered);
  const verdict = exact ? "identical supplied texts" : containedAt >= 0 ? "verbatim excerpt of supplied source" :
    normalizedExact ? "identical normalized lexical sequences" : normalizedExcerpt ? "normalized lexical excerpt of supplied source" :
    shared ? "shared normalized phrasing" : union ? "no shared lexical trigrams" : "insufficient lexical units for trigram comparison";
  const pct = n => `${(n * 100).toFixed(2)} percent`;
  let summary = exact ? "The supplied source and suspect are exactly identical." : containedAt >= 0 ?
    `The entire suspect is a verbatim excerpt of the supplied source, starting at UTF-16 offset ${containedAt}.` :
    normalizedExact ? "All supplied lexical units are identical in order after NFC/lowercase normalization; punctuation and whitespace may differ." :
    normalizedExcerpt ? "The entire suspect lexical sequence occurs contiguously in the supplied source after NFC/lowercase normalization; punctuation and whitespace may differ." :
    `The supplied texts have ${shared} shared distinct normalized lexical trigrams.`;
  if (jaccard !== null) summary += ` Trigram Jaccard is ${pct(jaccard)}; ${pct(coverage)} of suspect lexical units occur in matching trigrams.`;
  else summary += " A trigram score is undefined because neither text has three lexical units.";
  if (longest) summary += ` The longest contiguous normalized match spans ${longest.length} lexical units.`;
  if (alignment.status === "computed") summary += ` Allowing gaps, an exact ordered-token alignment matches ${alignment.matched_lexical_units} of ${b.length} suspect lexical units (LCS); these lexical matches do not establish equivalent meaning or plagiarism.`;
  else summary += " Ordered-token alignment was not computed because the exact-work bound was exceeded; passages were not truncated.";
  if (b.length < 5) summary += " This short match is not evidence of plagiarism by itself.";
  if (context.quotation_marked_lexical_units || context.citation_cues_present) {
    const contextual = `Quotation-aware review: ${context.matching_trigram_lexical_units_inside_quotations} matching-trigram lexical units are inside detected quotations; ${context.matching_trigram_lexical_units_outside_quotations} are outside; ${context.matching_trigram_lexical_units_in_reference_markup} are in literal reference markup. ` +
      (context.citation_cues_present ? "Citation-like syntax is present, but its validity and relation to this source are not verified. " : "No supported citation-like syntax was detected; attribution may use other forms. ") +
      "Properly attributed quotations are not plagiarism merely because they overlap; citation alone does not make unmarked copied wording a quotation. ";
    summary = contextual + summary;
  }
  if (context.unmatched_quotation_mark_count) summary += " Unmatched quotation marks make some boundaries uncertain; only closed spans were counted.";
  if (context.word_final_apostrophe_like_mark_count) summary += ` ${context.word_final_apostrophe_like_mark_count} word-final right-single mark(s) are recorded as apostrophe-like punctuation, not assumed unmatched quotation delimiters; intended punctuation remains unverified.`;
  summary += " These are text-reuse measurements, not a plagiarism probability: attribution, permission and chronology are not established. No external corpus was searched; semantic paraphrase similarity was not measured.";
  summary = nonproseContextSummary(context) + summary;
  if (boilerplate) summary = licenseContextSummary(boilerplate) + summary;
  return { summary, verdict, ...context, ordered_token_alignment: alignment, compared: "supplied_pair", confidence: null,
    ...(boilerplate ? { standard_license_boilerplate_context: boilerplate } : {}),
    confidence_scope: "No calibrated plagiarism probability is claimed.", method: "deterministic_supplied_text_comparison",
    source: "caller-supplied source and suspect", attribution: "Measurements computed directly from the supplied texts; no model-generated answer.",
    overlap_trigram_jaccard: jaccard === null ? null : round(jaccard), semantic_cosine: null,
    exact_match: exact, suspect_is_verbatim_excerpt: containedAt >= 0,
    normalized_lexical_exact_match: normalizedExact, suspect_is_normalized_lexical_excerpt: normalizedExcerpt,
    longest_normalized_match_lexical_units: longest?.length ?? 0,
    longest_normalized_match: longestSpan,
    suspect_verbatim_coverage: containedAt >= 0 ? 1 : null,
    suspect_trigram_containment: gb.size ? round(shared / gb.size) : null,
    suspect_token_coverage_from_matching_trigrams: coverage === null ? null : round(coverage),
    source_trigram_count: ga.size, suspect_trigram_count: gb.size,
    shared_trigram_count: shared, matching_suspect_trigram_occurrences: matchedOccurrences,
    source_lexical_units: a.length, suspect_lexical_units: b.length,
    source_chars: source.length, suspect_chars: suspect.length,
    lexical_unit_mode: "Unicode words; CJK characters", normalization: "NFC and lowercase lexical tokens; punctuation/whitespace ignored for lexical metrics and normalized matches; verbatim fields compare original text",
    offset_unit: "UTF-16 code units", evidence, evidence_truncated: evidenceTruncated,
    evidence_scope: "Up to 12 maximal suspect spans of at least three normalized lexical units, longest spans prioritized; one full span for verbatim or normalized containment, including short containment. Source offsets identify a matching occurrence. Spans may overlap; they are not plagiarism labels or an exhaustive alignment." };
}

function referenceMetadata(document) {
  // Caller identifiers help trace a measured span; they do not attest its origin.
  // Whitelist bounded strings, never copy arbitrary object keys or fetch a URL.
  const metadata = {}, omitted = [];
  if (!document || typeof document !== "object" || Array.isArray(document)) return { metadata, omitted };
  for (const [name, limit] of [["title", 512], ["url", 2048], ["source_id", 512]]) {
    if (!Object.hasOwn(document, name)) continue;
    const value = document[name];
    if (typeof value !== "string" || !value.trim()) {
      omitted.push({ field: name, reason: "not_a_nonempty_string" });
      continue;
    }
    if (value.length > limit) {
      omitted.push({ field: name, reason: "too_long", limit_utf16: limit });
      continue;
    }
    if (name === "url") {
      let url;
      try { url = new URL(value); } catch { /* Not a supported public identifier. */ }
      if (!url || !["https:", "http:"].includes(url.protocol) || url.username || url.password) {
        omitted.push({ field: name, reason: "not_an_http_url_without_credentials" });
        continue;
      }
    }
    metadata[name] = value; // Preserve the exact supplied value, including spelling.
  }
  return { metadata, omitted };
}

export function compareDocuments(references, suspect) {
  // Never concatenate references: a shingle cannot cross document boundaries.
  // Union coverage counts each suspect lexical unit once, even with duplicates.
  const documents = references.map(doc => typeof doc === "string" ? doc : doc.text);
  const b = tokens(suspect), gb = indexTrigrams(b), corpusGrams = new Set();
  const cache = new Map();
  const results = documents.map((source, document_index) => {
    if (!cache.has(source)) {
      const a = tokens(source), ga = indexTrigrams(a);
      for (const key of ga.keys()) corpusGrams.add(key);
      cache.set(source, compareTokenized(source, suspect, a, b, ga, gb));
    }
    const result = { document_index, ...cache.get(source) };
    // Attach metadata after the text-only cache lookup: equal texts may carry
    // different supplied identifiers. Metadata never changes an alignment.
    const { metadata, omitted } = referenceMetadata(references[document_index]);
    if (Object.keys(metadata).length) {
      result.reference_metadata = metadata;
      result.reference_metadata_verification = "not_verified";
      result.evidence = result.evidence.map(s => ({ ...s, reference_metadata: metadata }));
      result.ordered_token_alignment = { ...result.ordered_token_alignment,
        evidence: result.ordered_token_alignment.evidence.map(s => ({ ...s, reference_metadata: metadata })) };
      if (result.longest_normalized_match) result.longest_normalized_match = {
        ...result.longest_normalized_match, reference_metadata: metadata };
    }
    if (omitted.length) result.reference_metadata_omissions = omitted;
    return result;
  });
  const covered = new Uint8Array(b.length);
  let shared = 0, occurrences = 0;
  for (const key of gb.keys()) if (corpusGrams.has(key)) shared++;
  for (let i = 0; i + 2 < b.length; i++) {
    if (corpusGrams.has(b[i].value + "\0" + b[i + 1].value + "\0" + b[i + 2].value)) {
      occurrences++;
      covered[i] = covered[i + 1] = covered[i + 2] = 1;
    }
  }
  const matchingUnits = covered.reduce((sum, n) => sum + n, 0);
  const context = quotationContext(suspect, b, covered);
  const boilerplate = standardLicenseContext(suspect, b, covered);
  const exact = results.filter(r => r.exact_match).map(r => r.document_index);
  const verbatim = results.filter(r => r.suspect_is_verbatim_excerpt).map(r => r.document_index);
  const normalized = results.filter(r => r.suspect_is_normalized_lexical_excerpt).map(r => r.document_index);
  const allEvidence = results.flatMap(r => r.evidence.map(s => ({ document_index: r.document_index, ...s })))
    .sort((x, y) => y.lexical_units - x.lexical_units || x.document_index - y.document_index || x.suspect_start - y.suspect_start);
  const evidence = allEvidence.slice(0, MAX_SPANS);
  const longest = results.reduce((best, r) => !best || r.longest_normalized_match_lexical_units > best.longest_normalized_match_lexical_units ? r : best, null);
  const verdict = exact.length ? "identical to a supplied document" : verbatim.length ? "verbatim excerpt of a supplied document" :
    normalized.length ? "normalized lexical excerpt of a supplied document" : shared ? "shared normalized phrasing in supplied corpus" :
    gb.size ? "no shared lexical trigrams in supplied corpus" : "insufficient lexical units for corpus trigram comparison";
  const matchedReferences = results.filter(r => r.reference_metadata && r.evidence.length)
    .map(r => ({ document_index: r.document_index, ...r.reference_metadata }));
  const metadataContext = matchedReferences.length ?
    `Measured spans link to supplied reference identifiers ${JSON.stringify(matchedReferences)}. These identifiers are caller-supplied, not independently verified or fetched. ` : "";
  const computedAlignments = results.filter(r => r.ordered_token_alignment.status === "computed").length;
  const alignmentSummary = `Ordered-token alignment computed for ${computedAlignments} of ${documents.length} references; per-document LCS counts allow gaps but do not establish equivalent meaning or plagiarism. `;
  const summary = (boilerplate ? licenseContextSummary(boilerplate) : "") + nonproseContextSummary(context) + `${verdict}. Checked ${documents.length} supplied documents (${new Set(documents).size} distinct literal texts). ` +
    `${matchingUnits} of ${b.length} suspect lexical units occur in matching trigrams across the supplied corpus; each suspect unit is counted once. ` +
    `${shared} distinct suspect trigrams match; no trigram crosses a reference-document boundary. ` +
    `Quotation context: ${context.matching_trigram_lexical_units_inside_quotations} matching units inside quotations, ${context.matching_trigram_lexical_units_outside_quotations} outside, ${context.matching_trigram_lexical_units_in_reference_markup} in literal reference markup. ` +
    metadataContext + alignmentSummary + "These are measured text-reuse signals, not a plagiarism probability. Attribution, permission, chronology and citation validity are not established. No external corpus was searched; semantic paraphrase similarity was not measured.";
  return { summary, verdict, ...context, compared: "supplied_corpus", comparison_scope: "supplied_corpus",
    ...(boilerplate ? { standard_license_boilerplate_context: boilerplate } : {}),
    ...(results.some(r => r.reference_metadata || r.reference_metadata_omissions) ? {
      matched_references: matchedReferences,
      reference_metadata_scope: "Optional title, HTTP(S) url and source_id are bounded caller-supplied identifiers, not verified source evidence. They neither affect text measurements nor establish origin, chronology, permission or attribution. Invalid/oversized fields are omitted with reasons on the corresponding document; no URL is fetched." } : {}),
    method: "deterministic_supplied_corpus_comparison", confidence: null, semantic_cosine: null,
    confidence_scope: "No calibrated plagiarism probability is claimed.",
    source: "caller-supplied suspect and comparison documents",
    attribution: "Measurements computed directly from supplied texts; no model-generated answer.",
    documents_checked: documents.length, distinct_literal_documents: new Set(documents).size,
    exact_matching_document_indices: exact, verbatim_containing_document_indices: verbatim,
    normalized_containing_document_indices: normalized,
    source_corpus_trigram_count: corpusGrams.size, suspect_trigram_count: gb.size,
    shared_trigram_count: shared, matching_suspect_trigram_occurrences: occurrences,
    suspect_trigram_containment: gb.size ? round(shared / gb.size) : null,
    suspect_token_coverage_from_matching_trigrams: b.length ? round(matchingUnits / b.length) : null,
    suspect_lexical_units: b.length, suspect_chars: suspect.length,
    longest_normalized_match_lexical_units: longest.longest_normalized_match_lexical_units,
    longest_normalized_match: longest.longest_normalized_match ? { document_index: longest.document_index, ...longest.longest_normalized_match } : null,
    documents: results, evidence, evidence_truncated: allEvidence.length > MAX_SPANS || results.some(r => r.evidence_truncated),
    offset_unit: "UTF-16 code units", document_index_base: 0,
    evidence_scope: "Up to 12 longest per-document evidence spans, retaining original offsets and zero-based document_index. Detailed per-document metrics retain their own evidence cap. Union coverage is computed from all source trigrams, not the displayed spans. Repeated reference documents never increase union coverage.",
    lexical_unit_mode: "Unicode words; CJK characters", normalization: results[0].normalization,
    external_corpus_searched: false };
}

export function plagiarismRequest(q) {
  let input;
  try { input = inputs(q); }
  catch (err) { return response({ error: "invalid_input", summary: err.message, verdict: "inconclusive", confidence: null }, 400); }
  if (Object.hasOwn(input, "corpus")) {
    if (typeof input.suspect !== "string" || !input.suspect.trim() || !Array.isArray(input.corpus) ||
        !input.corpus.length || input.corpus.length > MAX_DOCUMENTS) {
      return response({ error: "invalid_input", summary: `Corpus mode requires nonempty literal text and 1 to ${MAX_DOCUMENTS} comparison documents.`, verdict: "inconclusive", confidence: null }, 400);
    }
    const documents = input.corpus.map(doc => typeof doc === "string" ? doc :
      doc && typeof doc === "object" && !Array.isArray(doc) ? doc.text : undefined);
    if (documents.some(text => typeof text !== "string" || !text.trim())) {
      return response({ error: "invalid_input", summary: "Every comparison document must be a nonempty string or an object with nonempty literal text. URLs alone are not reference text; no fetching is performed.", verdict: "inconclusive", confidence: null }, 400);
    }
    if ([input.suspect, ...documents].some(text => text.length > LIMIT) ||
        documents.reduce((n, text) => n + text.length, input.suspect.length) > CORPUS_LIMIT) {
      return response({ error: "input_too_long", summary: `Each passage is limited to ${LIMIT} UTF-16 code units; suspect plus references to ${CORPUS_LIMIT} in total. No truncation was performed.`, confidence: null }, 413);
    }
    return response(compareDocuments(input.corpus, input.suspect));
  }
  for (const value of Object.values(input)) {
    if (!value.trim()) return response({ error: "invalid_input", summary: "Each supplied passage must be nonempty.", verdict: "inconclusive", confidence: null }, 400);
    if (value.length > LIMIT) return response({ error: "input_too_long", summary: `Each source, suspect or single passage must be at most ${LIMIT} UTF-16 code units. No truncation was performed.`, confidence: null }, 413);
  }
  if (input.single !== undefined) return response({ verdict: "inconclusive", compared: "single_text_no_reference",
    summary: "Plagiarism and originality cannot be determined from this passage alone. No reference text or independently fetched corpus match was provided. Supply source and suspect to obtain measured text overlap and supporting spans. Style alone does not establish copying or originality.",
    confidence: null, plagiarism_status: "undetermined", confidence_scope: "No plagiarism probability is available.", method: "no_reference_available",
    source: "caller-supplied passage only", input_chars: input.single.length, overlap_trigram_jaccard: null,
    semantic_cosine: null, evidence: [], external_corpus_searched: false });
  return response({ ...compareTexts(input.source, input.suspect), external_corpus_searched: false });
}
