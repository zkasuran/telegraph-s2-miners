// Citation-request adapter over the authoritative deployed retrieval module.
// All bibliographic facts and counts come from fetched, identified index records.
import { academicSearch as retrieve, parseRequest as parseOriginal, datacite } from "./academic-v16.mjs";
import { namedSnapshot, snapshotAnswer } from './frozen_snapshot.mjs';
import { publicationDateAnswer } from './publication_dates.mjs';
export { datacite };

// User queries are plain text, not HTML metadata. In particular, historical
// SICI DOIs contain literal <...> characters that belong to the identifier.
const clean = value => String(value ?? "").replace(/\s+/g, " ").trim();

// Normalize explicit discovery scaffolding, never scientific subject words.
// Requiring a leading publication noun phrase plus a topic relation protects
// quoted titles, bibliographic field questions and bare scientific topics.
export function discoveryRequest(raw) {
  const query = clean(raw);
  const noun = '(?:the\\s+|some\\s+|any\\s+)*(?:(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|recent|latest|newest|top|most[- ]cited|highly[- ]cited|peer[- ]reviewed|open[- ]access|review|systematic|literature|scholarly|academic|scientific|published|journal)\\s+)*(?:papers?|articles?|studies|publications?|works?|reviews?|surveys?)';
  const relation = '(?:on|about|regarding|concerning|discussing|investigating|examining|related\\s+to)';
  let normalized = query.replace(new RegExp(`^(?:(?:can|could|would) you\\s+)?(?:please\\s+)?(?:recommend|suggest|locate)(?:\\s+me)?\\s+(?=${noun}\\s+${relation}\\s+)`, 'i'), 'Find ');
  normalized = normalized.replace(new RegExp(`^(?:what|which)\\s+(?:(?:are|is)\\s+(?:the\\s+)?)?(${noun})\\s+(?:discuss|investigate|examine|concern|cover)\\s+`, 'i'), (_, phrase) => `Find ${phrase} on `);
  normalized = normalized.replace(new RegExp(`^((?:(?:can|could|would) you\\s+)?(?:please\\s+)?(?:find|search(?: for)?|look\\s*up|show|list|give|provide|get)(?:\\s+me)?\\s+${noun})\\s+(?:concerning|discussing|investigating|examining)\\s+`, 'i'), '$1 on ');
  return { query, normalized };
}

// Output instructions are not scientific topic words or bibliographic lookup
// questions. Strip fully recognized trailing presentation clauses on explicit
// search requests. Protect quoted bibliographic text and source constraints.
export function outputRequest(raw) {
  const query = clean(raw);
  if (!/^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:find|search(?: for)?|look\s*up|show|list|give|provide|get)\s+/i.test(query))
    return { query, normalized: query, fields: [], format: null };
  let normalized = query, format = null, fields = [];
  const json = normalized.match(/[.;]\s*(?:return|provide|show|give)(?:\s+(?:the\s+)?(?:results?|answer|response|output))?\s+(?:as\s+json|in\s+json(?:\s+format)?)[.!?]*$/i);
  if (json) { normalized = normalized.slice(0, json.index).trim(); format = "json"; }
  const delimited = normalized.match(/[.;,]\s*(?:include|provide|return|show|give|with)\s+(.+)$/i);
  // Natural requests often use "papers on X with titles and DOI links" without
  // punctuation. Require an actual discovery noun/topic relation and two known
  // fields for this form; never reinterpret an arbitrary bibliographic lookup.
  const discovery = /\b(?:papers?|articles?|studies|publications?|works?|reviews?|surveys?)\s+(?:on|about|regarding|related\s+to)\s+/i.test(normalized);
  const inline = discovery ? normalized.match(/\s+(?:with|and\s+(?:include|provide|return|show|give))\s+(.+)$/i) : null;
  const clause = delimited || inline;
  if (clause) {
    const fieldText = clause[1].replace(/[.!?]+$/, "").replace(/\s+for\s+each\s+(?:paper|article|work|result)$/, "").trim();
    const tokens = fieldText.split(/\s*,\s*|\s+and\s+|\s*&\s*/i).filter(Boolean);
    const aliases = new Map([
      ["title", "titles"], ["titles", "titles"], ["paper title", "titles"], ["paper titles", "titles"],
      ["author", "authors"], ["authors", "authors"], ["author names", "authors"],
      ["year", "years"], ["years", "years"], ["publication year", "years"], ["publication years", "years"],
      ["doi", "dois"], ["dois", "dois"], ["doi link", "doi_links"], ["doi links", "doi_links"],
      ["url", "urls"], ["urls", "urls"], ["link", "urls"], ["links", "urls"],
      ["journal", "venues"], ["journals", "venues"], ["venue", "venues"], ["venues", "venues"],
      ["citation count", "citations"], ["citation counts", "citations"],
      ["publication date", "publication_dates"], ["publication dates", "publication_dates"],
      ["online publication date", "online_publication_dates"], ["online publication dates", "online_publication_dates"],
      ["print publication date", "print_publication_dates"], ["print publication dates", "print_publication_dates"]
    ]);
    const parsed = tokens.map(token => aliases.get(token.toLowerCase()));
    const quoted = [...normalized.matchAll(/["“]([^"”]+)["”]|(?<![\p{L}\p{N}])'(.+?)'(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])‘(.+?)’(?![\p{L}\p{N}])/gu)]
      .some(match => clause.index >= match.index && clause.index < match.index + match[0].length);
    if (!quoted && parsed.length >= (delimited ? 1 : 2) && parsed.every(Boolean)) {
      fields = [...new Set(parsed)];
      normalized = normalized.slice(0, clause.index).trim();
    }
  }
  return { query, normalized: normalized || query, fields, format };
}

export function citationRequest(raw) {
  const discovery = discoveryRequest(raw);
  const output = { ...outputRequest(discovery.normalized), query: discovery.query }, query = output.query;
  let normalized = output.normalized, source = null;
  const countRequest = /\bcitation\s+count\b|\bhow\s+many\s+citations\b|\bnumber\s+of\s+citations\b/i.test(normalized);
  if (!countRequest) return { query, normalized, source, output, changed: normalized !== query };
  const qualifier = normalized.match(/\s+(?:according\s+to|as\s+reported\s+by|reported\s+by|from|in|on)\s+(OpenAlex|Crossref)(?:\s+(?:index|database))?[?.!]*$/i);
  if (qualifier) {
    source = /^openalex$/i.test(qualifier[1]) ? "OpenAlex" : "Crossref";
    normalized = normalized.slice(0, qualifier.index).trim();
  }
  const embedded = normalized.match(/^(?:what|which)\s+is\s+(?:the\s+)?(OpenAlex|Crossref)\s+citation\s+count\s+(?:for|of)\s+(.+?)[?.!]*$/i);
  if (embedded) {
    const embeddedSource = /^openalex$/i.test(embedded[1]) ? "OpenAlex" : "Crossref";
    if (source && source !== embeddedSource) throw new Error("Use one requested citation index per count lookup; the two named indexes conflict.");
    source = embeddedSource;
    normalized = `What is the citation count for ${embedded[2]}`;
  }
  const does = normalized.match(/^how\s+many\s+citations\s+(?:does|did)\s+(.+?)\s+have[?.!]*$/i);
  const number = normalized.match(/^(?:give|provide|show|list)(?:\s+me)?\s+(?:the\s+)?(?:citation\s+count|number\s+of\s+citations)\s+(?:for|of)\s+(.+?)[?.!]*$/i);
  if (does || number) normalized = `What is the citation count for ${(does || number)[1]}`;
  return { query, normalized, source, output, changed: normalized !== query || source !== null };
}

export function parseRequest(raw, options = {}, now = new Date()) {
  const request = citationRequest(raw);
  const includeDates = request.output.fields.some(field => field.endsWith('publication_dates'));
  const parsed = parseOriginal(request.normalized, { ...options, ...(includeDates ? { include_publication_dates: true } : {}) }, now);
  return request.changed ? { ...parsed, query: request.query,
    ...(request.output.fields.length ? { requested_output_fields: request.output.fields } : {}),
    ...(request.output.format ? { requested_output_format: request.output.format } : {}),
    ...(request.source ? { requested_citation_source: request.source } : {}) } : parsed;
}

function observations(paper) {
  const counts = [];
  if (Number.isInteger(paper.citations) && paper.citations >= 0 && paper.citation_source) {
    counts.push({ source: paper.citation_source, count: paper.citations, doi: paper.doi,
      title: paper.title, source_record: paper.source_record, basis: "Primary index record." });
  }
  const v = paper.verification;
  if (v?.doi_agrees === true && v?.title_agrees === true && Number.isInteger(v.other_citations) && v.other_citations >= 0 && v.citation_source) {
    counts.push({ source: v.citation_source, count: v.other_citations, doi: v.other_doi,
      title: v.other_title, source_record: v.source_record,
      basis: "Independent index record with equal DOI and normalized title." });
  }
  return counts;
}

// The top-level summary may use an independently verified index when the
// retrieval index (e.g. DOAJ) has no citation field. Keep per-paper primary
// counts untouched and label the summary's actual count source and record.
function topCitationSummary(body) {
  const top = body.results?.[0];
  if (!top) return body;
  const counts = observations(top);
  const selected = Number.isSafeInteger(body.top_citations) && body.top_citations >= 0
    ? counts.find(c => c.source === top.citation_source && c.count === body.top_citations)
    : counts.find(c => c.basis.startsWith('Independent index'));
  if (!selected) return body;
  return {...body, top_citations:selected.count, top_citations_source:selected.source,
    top_citations_record:selected.source_record, top_citations_basis:selected.basis};
}

async function currentSearch(raw, options = {}) {
  const request = citationRequest(raw);
  const includeDates = request.output.fields.some(field => field.endsWith('publication_dates'));
  const original = topCitationSummary(await retrieve(request.normalized, { ...options, ...(includeDates ? { include_publication_dates: true } : {}) }));
  // Preserve all existing ordinary searches, shared routes, and cached records.
  if (!request.changed) return original;
  const body = structuredClone(original);
  body.query = request.query;
  body.search.query = request.query;
  if (request.output.fields.length) body.search.requested_output_fields = request.output.fields;
  if (request.output.format) body.search.requested_output_format = request.output.format;
  if (includeDates) {
    const kinds = request.output.fields.includes('publication_dates') ? [null] :
      [request.output.fields.includes('online_publication_dates') ? 'online' : null,
       request.output.fields.includes('print_publication_dates') ? 'print' : null].filter(Boolean);
    const appendDates = text => text.split('\n').map(line => {
      const number = line.match(/^(\d+)\. /), paper = number && body.results[Number(number[1]) - 1];
      if (!paper) return line;
      const reports = kinds.map(kind => publicationDateAnswer(paper, kind));
      return line + ' ' + reports.flatMap(report => [report.direct, ...report.additional]).join(' ');
    }).join('\n');
    body.answer = appendDates(body.answer);
    body.readings = appendDates(body.readings);
    body.answer += '\nDates retain source field kinds and reported precision; online, print and index dates are not interchangeable. Missing components are not inferred.';
    body.summary = body.answer;
  }
  if (request.output.fields.includes("authors")) {
    // The answer field must honor an explicit author-list request as well as
    // the structured records. Do not fill absent primary names from an index
    // that disagrees, or claim that an index list is publisher-complete.
    const expand = text => text.split("\n").map(line => {
      const n = line.match(/^(\d+)\. /), paper = n && body.results[Number(n[1]) - 1];
      if (!paper) return line;
      if (paper.authors.length > 3) line = line.replace(paper.authors.slice(0, 3).join(", ") + " et al.", paper.authors.join(", "));
      if (!paper.authors.length) line += ` No named author entries supplied by ${paper.source_api}.`;
      return line;
    }).join("\n");
    body.answer = expand(body.answer);
    body.summary = body.answer;
    body.readings = expand(body.readings);
  }
  if (request.source) body.search.requested_citation_source = request.source;
  if (body.search.requested_field !== "citations" || !body.results.length) return body;
  const top = body.results[0];
  const counts = observations(top);
  const selected = counts.find(c => c.source === (request.source || top.citation_source));
  let direct;
  if (selected) {
    direct = `Citation count: ${selected.count} (${selected.source}, current index).`;
    body.brief = direct;
    const other = counts.filter(c => c.source !== selected.source);
    if (other.length) direct += ` ${other.map(c => `${c.source}: ${c.count} citations`).join("; ")}; index counts are not interchangeable.`;
  } else {
    direct = `The fetched, identity-checked records do not supply a ${request.source || "source"} citation count for this work.`;
    body.brief = `${request.source || "Source"} citation count unavailable in checked records.`;
    body.warnings.push(direct);
  }
  // Replace the old direct count line, retaining the full bibliography, index
  // disagreements, snapshot/revision scope and title-ambiguity disclosure.
  body.answer = body.answer.split("\n").filter(line => !line.startsWith("Citation count:") && !/^The .+ record does not supply a citation count\.$/.test(line));
  const qualifier = body.answer.findIndex(line => line.startsWith("Bibliographic") || /^\d+ scholarly/.test(line));
  body.answer.splice(qualifier < 0 ? 0 : qualifier, 0, direct);
  body.answer = body.answer.join("\n");
  // An ambiguous title must remain a candidate, including the short answer.
  if (body.title_disambiguation?.ambiguous) body.brief = "Title ambiguous; add an author, venue or DOI to identify the work.";
  if (body.search.requested_snapshot) body.brief = "Current index metadata found; the requested snapshot was not fetched.";
  if (body.search.arxiv_version) body.brief = "Current arXiv metadata only; the requested revision was not fetched.";
  body.summary = body.answer;
  body.citation_count = selected?.count ?? null;
  body.citation_count_source = selected?.source ?? request.source;
  body.citation_observations = counts;
  body.citation_count_basis = "Counts from the named current index only; independent counts require equal DOI and title. Counts are not comparable across indexes.";
  return body;
}

export async function academicSearch(raw, options = {}) {
  const req=parseRequest(raw,options);
  const body = namedSnapshot(String(raw),req)
    ? await snapshotAnswer(String(raw),req,currentSearch)
    : await currentSearch(raw,options);
  return formatAnswer(compactBibliography(body));
}

// A discovery answer should name every returned work before repeating detailed
// cross-index evidence. Use standard first-author references, with complete
// source author lists retained in results/readings. Field lookups, requested
// author lists, explicit JSON, ambiguity, and snapshot replies keep their format.
export function compactBibliography(body) {
  const req = body.search;
  if (!req || req.requested_field !== 'bibliography' || req.exact_title || req.doi ||
      req.pmid || req.pmcid || req.openalex_id || req.arxiv_id ||
      req.requested_snapshot || body.title_disambiguation ||
      req.requested_output_format || req.requested_output_fields?.length ||
      req.precise_dates || req.explicit_date_order || !body.results?.length) return body;
  const oldLines = body.answer.split('\n');
  const first = oldLines.findIndex(line => /^1\. /.test(line));
  if (first < 0) return body;
  const entries = body.results.map((p, i) => {
    const year = p.year ? ` (${p.year}${p.verification?.year_agrees === false
      ? ` ${p.source_api}; ${p.verification.other_year} ${p.verification.source}` : ''})` : '';
    const author = p.authors?.length ? `${p.authors[0]}${p.authors.length > 1 ? ' et al.' : ''}` :
      `No named authors in ${p.source_api}`;
    let link = p.url;
    // A DOI resolver URL already states the identifier; never repeat it. Keep
    // a different landing-page URL as well, and preserve SICI DOI punctuation.
    if (p.doi) {
      let sameDOI = false;
      try {
        const u = new URL(p.url);
        sameDOI = /^(?:dx\.)?doi\.org$/i.test(u.hostname) &&
          decodeURIComponent(u.pathname.slice(1)).toLowerCase() === p.doi.toLowerCase();
      } catch (_) { /* A distinct or unparsable source URL remains explicit. */ }
      link = sameDOI ? `DOI: ${p.url}` : `DOI: ${p.doi}${p.url ? `; ${p.url}` : ''}`;
    }
    return `${i + 1}. ${p.title}${year} — ${author}; ${p.venue ? `${p.venue}; ` : ''}` +
      `${p.citations != null ? `${p.citations} citations (${p.citation_source}); ` : ''}` +
      `${p.is_retracted === true ? `Marked retracted by ${p.source_api}; ` : ''}${link || ''}`;
  });
  const checks = body.results.flatMap((p, i) => {
    const v = p.verification, notes = [];
    if (v?.doi_agrees === false) notes.push(`${v.source} resolved the lookup to a different DOI: ${v.other_doi || 'not supplied'}.`);
    if (v?.title_agrees === false) notes.push(`Independent title differs: “${v.other_title}”.`);
    return notes.length ? [`Source check for result ${i + 1}: ${notes.join(' ')}`] : [];
  });
  const remaining = oldLines.slice(first).filter(line => !/^\d+\. /.test(line));
  const answer = [...oldLines.slice(0, first), ...entries, ...checks, ...remaining,
    'References name the first indexed author; complete named author lists and source checks are in results.'].join('\n');
  return {...body, answer, summary: answer, detailed_answer: body.answer,
    bibliography_format: 'compact_first_author_references'};
}

// The canonical answer is a string. An explicitly requested JSON presentation
// belongs in that string, as well as the miner's outer HTTP JSON envelope.
// Project only source-backed records; preserve source disagreements, ambiguity,
// missing values, date precision and every existing scope/qualification line.
// Ordinary requests retain their exact existing response and cache behaviour.
export function formatAnswer(body) {
  if (body.search?.requested_output_format !== 'json') return body;
  const paper = p => {
    // Keep the requested bibliography for every paper together before verbose
    // cross-index evidence. Otherwise even a two-paper answer can put the second
    // title beyond a consumer's 512-token input limit. Evidence remains below.
    const fields = ['title', 'authors', 'year', 'doi', 'url', 'venue', 'citations',
      'citation_source', 'type', 'source_api', 'source_record', 'publication_dates',
      'publication_date', 'publication_date_interval'];
    return Object.fromEntries(fields.filter(k => Object.hasOwn(p, k)).map(k => [k, p[k]]));
  };
  const result = {
    papers: (body.results || []).map(paper),
    total_matches: body.total_matches,
    match_count_kind: body.match_count_kind,
    // Non-bibliography lines contain direct field answers, retrieval/count
    // scope, source disagreement and certification/date/snapshot limitations.
    // Complete bibliographies and alternative identities are structured above
    // and below instead of repeated as unparseable numbered prose.
    notes: body.answer.split('\n').filter(line => !/^\d+\. /.test(line) && !line.startsWith('Alternative candidate:')),
    warnings: [...(body.warnings || [])],
    record_metadata: (body.results || []).map(p => Object.fromEntries(
      ['doi', 'source_api', 'source_record', 'open_access', 'is_retracted',
        'authors_truncated', 'author_count_basis', 'verification',
        'identifier_resolution', 'author_filter_checks', 'version_selection',
        'snapshot_identifiers'].filter(k => Object.hasOwn(p, k)).map(k => [k, p[k]]))),
    ...(body.title_disambiguation ? { title_disambiguation: {
      ...body.title_disambiguation,
      alternatives: body.title_disambiguation.alternatives
    } } : {}),
    ...(body.citation_observations ? { citation_observations: body.citation_observations } : {}),
    ...(body.snapshot ? { snapshot: body.snapshot } : {})
  };
  const answer = JSON.stringify(result);
  return { ...body, answer, summary: answer, answer_format: 'json' };
}
