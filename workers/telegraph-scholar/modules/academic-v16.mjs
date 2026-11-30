// Independent academic-search implementation. Facts are only copied from live
// OpenAlex, Crossref, or DataCite records; no generated scientific conclusions.
import { academicDates, reportedDateInterval, dateInWindow } from './academic_dates.mjs';
import { publicationDates, publicationDateAnswer } from './publication_dates.mjs';
const OA = "https://api.openalex.org/works";
const CR = "https://api.crossref.org/works";
const DC = "https://api.datacite.org/dois";
const DJ = "https://doaj.org/api";
const EP = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
const UA = "telegraph-scholar-miner/20.0 (public scholarly metadata; Telegraph Season II)";
const SELECT = "id,title,publication_year,publication_date,cited_by_count,authorships,primary_location,doi,type,is_retracted,open_access,is_authors_truncated";
// Singleton cross-checks need only these bibliographic fields. Do not transfer
// unused abstracts, concepts and references while retaining every checked fact.
function openalexSingleton(doi) {
  const url = new URL(`${OA}/https://doi.org/${doi}`);
  url.searchParams.set('select', SELECT);
  return url;
}
const memo = new Map();
const sourceMemo = new Map();
let oaRetryAt = 0;
const wantsDates = req => req.requested_field === 'publication_date' || req.include_publication_dates === true;

const tidy = s => String(s ?? "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const doiOf = s => String(s ?? "").replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "").trim().toLowerCase() || null;
const titleKey = s => tidy(s).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const nameKey = s => titleKey(s).normalize("NFD").replace(/\p{M}/gu, "");
// Bibliographic titles may use single or typographic quotation marks. An
// apostrophe inside a word is not an opening delimiter; contractions and names
// such as O'Brien do not terminate a straight-single-quoted title either.
const quotationPattern = () => /["“]([^"”]+)["”]|(?<![\p{L}\p{N}])'(.+?)'(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])‘(.+?)’(?![\p{L}\p{N}])/gu;
const quotationText = match => match[1] ?? match[2] ?? match[3];
function requestedAuthors(value) {
  return value.split(/\s+and\s+/i).flatMap(group => {
    const names = group.split(/\s*,\s*/).map(tidy).filter(Boolean);
    // Full-name comma lists retain their existing meaning. When one side is a
    // single token, the conventional "family, given/initials" form can instead
    // describe one name. Every token must still match one fetched author entry.
    if (names.length === 2 && names.some(name => nameKey(name).split(" ").length === 1)
      && !/^(?:jr|sr|ii|iii|iv)$/i.test(nameKey(names[1]))) return [`${names[1]} ${names[0]}`];
    return names;
  });
}
export function namedAuthorMatches(author, requested) {
  const wanted = nameKey(requested).split(" ").filter(Boolean);
  const actual = nameKey(author).split(" ").filter(Boolean);
  if (!wanted.some(token => token.length === 1)) return wanted.every(token => actual.includes(token));
  // Initials are literal abbreviated name tokens, not complete names. Require
  // at least one unabbreviated exact token and consume a different source token
  // for each requested token. Thus Y. LeCun matches Yann LeCun, but two Y's
  // cannot reuse Yann, and an initial cannot consume the already matched family
  // name. Full requested names are never expanded from source initials.
  if (wanted.length < 2 || !wanted.some(token => token.length > 1)) return false;
  const ordered = [...wanted].sort((a, b) => b.length - a.length);
  if (ordered.length > actual.length) return false;
  const owner = new Map();
  // A bounded bipartite matching avoids factorial work when many initials have
  // the same letter. No source-name token may satisfy two requested tokens.
  function assign(index, visited) {
    const token = ordered[index];
    for (let i = 0; i < actual.length; i++) {
      if (visited.has(i) || !(token.length === 1 ? actual[i].startsWith(token) : actual[i] === token)) continue;
      visited.add(i);
      if (!owner.has(i) || assign(owner.get(i), visited)) { owner.set(i, index); return true; }
    }
    return false;
  }
  return ordered.every((_, index) => assign(index, new Set()));
}
const words = s => [...new Set(titleKey(s).split(" ").filter(w => w.length > 2 && !["the", "and", "for", "with", "from", "all", "you", "are", "was", "that", "about", "using", "into"].includes(w)).map(w => w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w))];

// An identifier may occur anywhere in a bibliographic question. Do not treat
// surrounding author/count instructions as scholarly title-search terms.
function identifiers(query) {
  return [...new Set([...query.matchAll(/10\.\d{4,9}(?:\/|%2f)[^\s"?#]+/gi)].map(match => {
    const s = match[0];
    // A percent-encoded DOI URL and its plain identifier are the same key.
    // Decode once before deduplication; malformed escapes are not search terms.
    let decoded;
    const urlEncoded = /https?:\/\/[^\s<>"?#]*$/i.test(query.slice(0, match.index)) || /^10\.\d{4,9}%2f/i.test(s);
    try { decoded = urlEncoded ? decodeURIComponent(s) : s; }
    catch (_) { throw new Error("The DOI contains an invalid percent escape."); }
    let id = decoded.replace(/[.,;:!]+$/, "");
    while (id.endsWith(")") && (id.match(/\)/g) || []).length > (id.match(/\(/g) || []).length) id = id.slice(0, -1);
    // Preserve balanced SICI brackets. Remove only a prose/URI wrapper's
    // unmatched final '>', never the literal interior of a registered DOI.
    while (id.endsWith(">") && (id.match(/>/g) || []).length > (id.match(/</g) || []).length) id = id.slice(0, -1);
    return doiOf(id);
  }))];
}

export function parseRequest(raw, options = {}, now = new Date()) {
  const originalQuery = String(raw ?? "").replace(/\s+/g, " ").trim();
  const temporal = academicDates(originalQuery, now);
  const query = temporal?.normalized ?? originalQuery;
  if (!query || /^(?:\{.*\}|:?(?:topic|query|question|q))$/i.test(query)) throw new Error("A scholarly topic or question is required.");
  if (query.length > 2048) throw new Error("Query exceeds 2048 characters.");
  const ids = identifiers(query);
  if (ids.length > 1) throw new Error("Use one DOI per bibliographic lookup; multiple identifiers are ambiguous.");
  // Parse explicit arXiv labels or canonical abstract/PDF/HTML URLs, not bare
  // numbers. A candidate DOI is only a retrieval key: datacite() must confirm
  // the actual record's alternate arXiv identifier before accepting its facts.
  const arxivMatches = [...query.matchAll(/(?:\barxiv\s*:\s*|https?:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)((?:\d{2}(?:0[1-9]|1[0-2])\.\d{4,5}|[a-z][a-z.\-]*\/\d{7}))(v[1-9]\d*)?(?:\.pdf)?(?![\w/])/gi)];
  const arxivKeys = [...new Set(arxivMatches.map(m => (m[1] + (m[2] || "")).toLowerCase()))];
  if (arxivKeys.length > 1) throw new Error("Use one arXiv identifier and revision per lookup; multiple identifiers are ambiguous.");
  const arxivID = arxivMatches[0]?.[1].toLowerCase() || null;
  const arxivVersion = arxivMatches[0]?.[2]?.toLowerCase() || null;
  // Explicit database identifiers are retrieval keys, never title keywords.
  // Bare numbers are not PMIDs. A supplied PMID/PMCID/DOI combination must be
  // confirmed together in the fetched Europe PMC record before returning it.
  const pmids = [...new Set([...query.matchAll(/(?:\bpmid\s*:?\s*|https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/|https?:\/\/(?:www\.)?ncbi\.nlm\.nih\.gov\/pubmed\/)([1-9]\d{0,8})(?!\d)/gi)].map(m => m[1]))];
  const pmcids = [...new Set([...query.matchAll(/\bPMC[1-9]\d{0,8}\b/gi)].map(m => m[0].toUpperCase()))];
  if (pmids.length > 1 || pmcids.length > 1) throw new Error("Use one PMID and PMCID per bibliographic lookup; multiple records are ambiguous.");
  const pmid = pmids[0] || null, pmcid = pmcids[0] || null;
  // OpenAlex work IDs are exact public retrieval keys, not title keywords.
  // Require an explicit database label or a canonical public work URL. A bare
  // W-number in scholarly text is not enough to identify an OpenAlex record.
  const openalexIDs = [...new Set([...query.matchAll(/(?:https?:\/\/(?:www\.)?openalex\.org\/|https?:\/\/api\.openalex\.org\/works\/|\bOpenAlex\s*(?:(?:work\s+)?ID\s*)?:?\s*)(W[1-9]\d{0,19})(?![\w/])/gi)].map(m => m[1].toUpperCase()))];
  if (openalexIDs.length > 1) throw new Error("Use one OpenAlex work ID per lookup; multiple records are ambiguous.");
  const openalexID = openalexIDs[0] || null;
  if (openalexID && (pmid || pmcid || arxivID)) throw new Error("Use one identifier family per lookup: OpenAlex, PubMed/PMC or arXiv.");
  if ((pmid || pmcid) && arxivID) throw new Error("Use one identifier family per lookup: PubMed/PMC or arXiv.");
  if (arxivID) {
    const candidate = `10.48550/arxiv.${arxivID}`;
    if (ids.length && ids[0] !== candidate) throw new Error("The DOI and arXiv identifier specify different retrieval keys; use one identifier.");
    if (!ids.length) ids.push(candidate);
  }
  // Named bibliographic constraints are checked against fetched author/venue
  // metadata, never inferred from a search engine's ranking or a title alone.
  // Parse time windows independently so a trailing date does not become part
  // of a person's name or a journal name. Keep date detection on the original
  // query below; only remove these clauses from the constraint/title text.
  const constraintText = query.replace(/[?.!]+$/, "")
    .replace(/\b(?:published\s+)?(?:between|from)\s+((?:19|20)\d{2})\s*(?:and|to|through|[-–])\s*((?:19|20)\d{2})\b/gi, "")
    .replace(/\b(?:published\s+)?(?:since|after|from|before|until|through|in)\s+((?:19|20)\d{2})\b/gi, "")
    .replace(/\b(?:in |over |during )?(?:the )?(?:last|past)\s+(\d{1,2}|one|two|three|four|five|ten)\s+years?\b/gi, "").trim();
  // Protect quoted titles/subjects while removing structural constraints: a
  // title containing "by" or "in" must stay bibliographic text. Extract authors
  // before venues so either clause order works, including "by X on topic".
  const quotations = [];
  let constrainedQuery = constraintText.replace(quotationPattern(), text => {
    quotations.push(text);
    return `__quoted_${quotations.length - 1}__`;
  });
  const authorMatch = constrainedQuery.match(/\s+(?:(?:authored|written)\s+)?by\s+([\p{L}\p{M} .,'’\-]+?)(?=\s+(?:on|about|regarding|related\s+to|(?:published\s+)?in)\s+|$)/iu);
  const possibleAuthors = authorMatch ? requestedAuthors(authorMatch[1]) : [];
  const authorFilters = possibleAuthors.length && possibleAuthors.every(name => nameKey(name).split(" ").length >= 2)
    && !/\bpublished\s+by\b/i.test(constrainedQuery) && !/\b(?:citation|citations|relevance|publication date)\b/i.test(authorMatch[1]) ? possibleAuthors : [];
  if (authorFilters.length) constrainedQuery = tidy(constrainedQuery.slice(0, authorMatch.index) + constrainedQuery.slice(authorMatch.index + authorMatch[0].length));
  const venueMatch = constrainedQuery.match(/\s+(?:published\s+in(?:\s+the)?(?:\s+journal)?|in\s+(?:the\s+)?journal)\s+([\p{L}\p{N}& .:\-]+)$/iu)
    || constrainedQuery.match(/\s+in\s+([A-Z][\p{L}\p{N}& .:\-]+)$/u);
  const venue = venueMatch ? tidy(venueMatch[1]) : null;
  if (venueMatch) constrainedQuery = constrainedQuery.slice(0, venueMatch.index).trim();
  constrainedQuery = constrainedQuery.replace(/__quoted_(\d+)__/g, (_, i) => quotations[Number(i)]);
  const authorCount = /\b(?:how many|number of|count (?:of )?)\s+(?:(?:listed|named|paper|article)\s+)*authors?\b|\bauthor\s+count\b/i.test(query);
  const firstAuthor = /\b(?:first(?:[- ]listed)?|lead)\s+authors?\b|\bauthors?\s+(?:listed\s+)?first\b/i.test(query);
  const authorsAsked = /\bauthors?\b|\bwho (?:wrote|authored)\b/i.test(constrainedQuery);
  const yearAsked = /\b(?:what|which)\s+(?:publication\s+)?year\b|\b(?:publication|published)\s+(?:year|date)\b|\bwhen\s+was\b/i.test(query);
  const dateQuestion = query.replace(quotationPattern(), '__quoted_title__');
  const dateAsked = /^(?:what|which)\b.*(?:\b(?:publication|published)\s+date\b|\b(?:online|print)\s+(?:publication\s+)?date\b|\bdate\s+of\s+publication\b)|^when\s+was\b|^(?:give|provide|find|look\s*up|get|show)(?:\s+me)?\s+(?:the\s+)?(?:(?:online|print)\s+)?(?:publication\s+date|date\s+of\s+publication)\b/i.test(dateQuestion);
  const dateKind = /\bonline\s+(?:publication\s+)?date\b|\bpublication\s+date\s+online\b|\bpublished\s+online\b/i.test(dateQuestion) ? 'online'
    : /\bprint\s+(?:publication\s+)?date\b|\bpublication\s+date\s+in\s+print\b|\bpublished\s+in\s+print\b/i.test(dateQuestion) ? 'print' : null;
  const venueAsked = /\b(?:what|which)\s+(?:is\s+the\s+)?(?:journal|venue)\b|\b(?:journal|venue)\s+(?:for|of|published)\b/i.test(query);
  const titleAsked = /\b(?:what|which)\s+(?:is\s+the\s+)?title\b/i.test(query);
  const citationsAsked = /\b(?:how many|number of|count of)\s+citations\b|\bcitation\s+count\s+(?:for|of)\b/i.test(query);
  const doiAsked = (!ids.length || arxivID) && /\b(?:what|which)\s+(?:(?:is|was)\s+(?:the\s+)?)?(?:doi|digital object identifier)\b|\b(?:give|provide|find|look\s*up|get|show)(?:\s+me)?\s+(?:the\s+)?(?:doi|digital object identifier)\s+(?:of|for)\b/i.test(query);
  const journalQuestion = /^(?:in\s+)?(?:what|which)\s+journal\s+(?:was|is)\s+.+\s+published(?:\s+in)?[?.!]*$/i.test(query);
  const requestedField = authorCount ? "author_count" : firstAuthor ? "first_author" : authorsAsked ? "authors" : dateAsked ? "publication_date" : yearAsked ? "year" : venueAsked || journalQuestion ? "venue" : titleAsked ? "title" : citationsAsked ? "citations" : doiAsked ? "doi" : "bibliography";
  const year = now.getUTCFullYear();
  const openAccess = /\bopen[- ]access\b/i.test(query);
  const review = /\b(?:review (?:papers?|articles?|studies)|systematic reviews?|literature reviews?|surveys?)\b/i.test(query);
   let topic = constrainedQuery;
   const counts = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
   const discoveryText = topic.replace(/^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:find|search(?: for)?|look\s*up|show|list|give|provide|get)(?:\s+me)?\s+/i, "").replace(/^(?:what|which)\s+(?:(?:are|is)\s+)?/i, "");
   // Only a leading discovery noun phrase requests a journal publication.
   // Quoted titles, venue questions, and topics mentioning journal articles are
   // not publication-type constraints. Journal indexing is not a peer-review
   // certification, and proceedings/preprints must not satisfy this request.
   const journalArticles = /^(?:the\s+|some\s+|any\s+)*(?:(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|recent|latest|newest|top|most[- ]cited|highly[- ]cited|peer[- ]reviewed|open[- ]access|review|systematic|literature|scholarly|academic|scientific|published)\s+)*journal\s+(?:papers?|articles?)\s+(?:on|about|regarding|for|into|related to)\s+/i.test(discoveryText);
   let count = 3;
   const countPattern = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:recent|latest|newest|top|most[- ]cited|highly[- ]cited|peer[- ]reviewed|open[- ]access|review|systematic|literature|scholarly|academic|scientific)\s+)*(?:papers?|articles?|studies|publications?|works?|reviews?|surveys?)\b/i;
   const countMatch = topic.match(journalArticles ? new RegExp(countPattern.source.replace("scientific)", "scientific|journal)"), "i") : countPattern);
  if (countMatch) count = counts[countMatch[1].toLowerCase()] ?? Number(countMatch[1]);
  if (options.limit != null && /^\d+$/.test(String(options.limit))) count = Number(options.limit);
  count = Math.min(20, Math.max(1, count));
  const recent = /\b(?:recent|latest|newest)\b/i.test(topic);
  const cited = /\b(?:most[- ]cited|highly[- ]cited|by citation(?: count)?)\b/i.test(topic);
  let start = null, end = null;
  const span = query.match(/\b(?:published\s+)?(?:between|from)\s+((?:19|20)\d{2})\s*(?:and|to|through|[-–])\s*((?:19|20)\d{2})\b/i);
  const since = query.match(/\b(?:published\s+)?(?:since|after|from)\s+((?:19|20)\d{2})\b/i);
  const until = query.match(/\b(?:published\s+)?(?:before|until|through)\s+((?:19|20)\d{2})\b/i);
  const inYear = query.match(/\b(?:published\s+)?in\s+((?:19|20)\d{2})\b/i);
  const last = query.match(/\b(?:in |over |during )?(?:the )?(?:last|past)\s+(\d{1,2}|one|two|three|four|five|ten)\s+years?\b/i);
  if (span) { start = Number(span[1]); end = Number(span[2]); topic = topic.replace(span[0], ""); }
  else if (inYear) { start = end = Number(inYear[1]); topic = topic.replace(inYear[0], ""); }
  else {
    if (since) { start = Number(since[1]) + (/\bafter\b/i.test(since[0]) ? 1 : 0); topic = topic.replace(since[0], ""); }
    if (until) { end = Number(until[1]) - (/\bbefore\b/i.test(until[0]) ? 1 : 0); topic = topic.replace(until[0], ""); }
  }
  if (last) { start = year - Number(counts[last[1].toLowerCase()] ?? last[1]) + 1; topic = topic.replace(last[0], ""); }
  if (recent && start == null && end == null) start = year - 4;
  if (options.from_year != null && /^\d{4}$/.test(String(options.from_year))) start = Number(options.from_year);
  if (options.to_year != null && /^\d{4}$/.test(String(options.to_year))) end = Number(options.to_year);
   if (temporal) {
     if (options.from_year != null && /^\d{4}$/.test(String(options.from_year))) temporal.start_date = [temporal.start_date || '1900-01-01', `${options.from_year}-01-01`].sort()[1];
     if (options.to_year != null && /^\d{4}$/.test(String(options.to_year))) temporal.end_date = [temporal.end_date, `${options.to_year}-12-31`].sort()[0];
     if (temporal.start_date && temporal.start_date > temporal.end_date) throw new Error("Publication constraints and supplied year options conflict.");
     start = temporal.start_date ? Number(temporal.start_date.slice(0, 4)) : null;
     end = temporal.end_year == null && options.to_year == null ? null : Number(temporal.end_date.slice(0, 4));
   }
   if (start != null && end != null && start > end) throw new Error("Publication window is reversed.");
  topic = topic.replace(/^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:find|search(?: for)?|look\s*up|show|list|give|provide|get)(?:\s+me)?\s+/i, "");
   topic = topic.replace(/^(?:what|which)\s+(?:(?:are|is)\s+)?/i, "");
   const topicPattern = /^(?:the\s+|some\s+|any\s+)*(?:(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|recent|latest|newest|top|most[- ]cited|highly[- ]cited|peer[- ]reviewed|open[- ]access|review|systematic|literature|scholarly|academic|scientific|published)\s+)*(?:papers?|articles?|studies|research|publications?|works?|literature|reviews?|surveys?)\s*(?:on|about|regarding|for|into|related to)?\s*/i;
   topic = topic.replace(journalArticles ? new RegExp(topicPattern.source.replace("published)", "published|journal)"), "i") : topicPattern, "");
  topic = topic.replace(/\s+(?:sorted |ordered )?by (?:citation(?: count)?|relevance|publication date)\s*$/i, "").replace(/\s+/g, " ").trim();
  topic = topic.replace(/^["']|["']$/g, "").trim();
  if (!topic && !authorFilters.length) throw new Error("No subject remains after parsing the request.");
  const doi = ids[0] || null;
  const quoted = [...query.matchAll(quotationPattern())][0];
  if (!doi && quoted && (requestedField !== "bibliography" || /\b(?:title|titled)\b/i.test(query))) topic = quotationText(quoted);
  if (doi) topic = doi;
   // A trailing explicit ordering instruction applies to discovery results,
   // even when it does not request a recent-year filter. Do not inspect quoted
   // titles, author/venue text, or arbitrary interior scientific subject words.
   const orderClause = constrainedQuery.replace(quotationPattern(), '__quoted_title__')
     .match(/\s+(?:sorted\s+|ordered\s+)?by\s+(publication date|relevance)\s*$/i);
   const requestedOrder = orderClause ? (/^publication date$/i.test(orderClause[1]) ? 'date' : 'relevance') : null;
   const order = options.sort === "citations" ? "citations" : options.sort === "date" ? "date"
     : requestedOrder || (cited ? "citations" : recent ? "date" : "relevance");
  // Quotes around a subject do not turn a multi-paper topic search into a
  // singleton title lookup. Explicit title/author questions still use equality.
  const topicSearch = /\b(?:papers?|articles?|studies|publications?|works?|literature)\s+(?:on|about|regarding|related to)\b/i.test(query);
  let unquotedTitle = null;
  if (!doi && !quoted && !topicSearch && requestedField !== "bibliography") {
    const prefixes = [
      /^(?:what|which)\s+(?:(?:is|was)\s+(?:the\s+)?)?(?:(?:online|print)\s+)?(?:publication|published)\s+date\s+(?:of|for)\s+(.+)$/i,
      /^(?:what|which)\s+(?:(?:is|was)\s+(?:the\s+)?)?date\s+of\s+publication\s+(?:of|for)\s+(.+)$/i,
      /^when\s+was\s+(.+?)\s+published\s+(?:online|in\s+print)$/i,
      /^(?:in\s+)?(?:what|which)\s+journal\s+(?:was|is)\s+(.+?)\s+published(?:\s+in)?$/i,
      /^how many\s+authors\s+(?:does|did)\s+(.+?)\s+have$/i,
      /^who\s+(?:are|were)\s+(?:the\s+)?authors\s+(?:of|for)\s+(.+)$/i,
      /^(?:list|name|give|provide|show)(?:\s+me)?\s+(?:the\s+)?(?:authors?|doi|digital object identifier)\s+(?:of|for)\s+(.+)$/i,
      /^(?:what|which)\s+(?:(?:is|was)\s+(?:the\s+)?)?(?:doi|digital object identifier)\s+(?:of|for)\s+(.+)$/i,
      /^(?:who\s+(?:is|was)\s+(?:the\s+)?(?:(?:first(?:[- ]listed)?|lead)\s+)?author(?:s)?\s+(?:of|for)|who\s+(?:wrote|authored))\s+(.+)$/i,
      /^(?:what|which)\s+(?:(?:is|was|are)\s+(?:the\s+)?)?(?:(?:publication|published)\s+)?(?:year|date|title|journal|venue|authors?|author count|citation count)\s+(?:of|for|published)\s+(.+)$/i,
      /^(?:what|which)\s+year\s+was\s+(.+?)\s+published$/i,
      /^when\s+was\s+(.+?)\s+published$/i,
      /^how many\s+(?:authors|citations)\s+(?:are\s+)?(?:listed\s+)?(?:for|of)\s+(.+)$/i,
    ];
    for (const pattern of prefixes) {
      const match = constrainedQuery.match(pattern);
      if (match) { unquotedTitle = match[1].replace(/^(?:the\s+)?(?:paper|article)\s+(?:titled\s+)?/i, "").trim(); break; }
    }
    if (unquotedTitle) topic = unquotedTitle;
  }
  if (openalexID) topic = openalexID;
  // Capitalization alone cannot establish that a long subject is a paper title.
  // A bare title candidate becomes exact only after a fetched record equals it.
  const title_candidate = !openalexID && !topicSearch && !quoted && query === topic && topic.split(/\s+/).length >= 5 && /^[A-Z]/.test(topic) && !countMatch && options.limit == null;
  const exact_title = !openalexID && (!!unquotedTitle || (!!quoted && !topicSearch) || (!topicSearch && /^['"]/.test(query)));
  if ((doi || exact_title || pmid || pmcid || openalexID) && !countMatch && options.limit == null) count = 1;
   return { query: originalQuery, topic, count, start_year: start, end_year: end, order, doi, exact_title, title_candidate, open_access: openAccess, review,
     ...(requestedOrder === 'date' && order === 'date' ? { explicit_date_order: true, include_publication_dates: true,
       date_order_basis: 'Descending starts of reported publication intervals within retrieved title-matching candidates; overlapping partial intervals do not establish exact chronology.' } : {}),
     ...(options.include_publication_dates === true ? { include_publication_dates: true } : {}),
    ...(requestedField === 'publication_date' && dateKind ? { requested_date_kind: dateKind } : {}),
    ...(temporal ? { start_date: temporal.start_date, end_date: temporal.end_date, precise_dates: temporal.precise_dates, date_constraints: temporal.date_constraints } : {}),
    ...(arxivID ? { arxiv_id: arxivID, arxiv_version: arxivVersion } : {}),
    ...(pmid || pmcid ? { pmid, pmcid } : {}),
    ...(openalexID ? { openalex_id: openalexID } : {}),
      author_filters: authorFilters, venue_filter: venue,
      ...(authorFilters.some(name => nameKey(name).split(' ').some(token => token.length === 1)) ? {
        author_match_basis: 'Requested full name tokens match exactly; initials match distinct source-name tokens. This is bibliographic name compatibility, not a unique person identification.' } : {}),
     ...(journalArticles && !doi && !exact_title && !pmid && !pmcid && !openalexID ? { journal_articles: true } : {}),
    requested_field: requestedField, requested_snapshot: /\b(?:historical|archived)\s+(?:dataset|snapshot|release)|\b(?:snapshot|csv)\b|\b(?:dataset|release|archive)\s+(?:from|as of|version|v\d)|\bin\s+the\s+.*\bdataset\b/i.test(query) };
}

async function read(url, reads) {
  const key = String(url), cached = sourceMemo.get(key), ttl = 120000;
  if (cached && Date.now() - cached.at < ttl) {
    reads.push({ ...cached.read, cached: true });
    return structuredClone(cached.body);
  }
  const cache = globalThis.caches?.default;
  const cacheKey = new Request('https://telegraph-scholar.margyn.workers.dev/__academic_source_v56?'+new URLSearchParams({url:key}));
  if (cache) {
    try {
      const r=await cache.match(cacheKey), saved=r&&await r.json();
      const age=saved&&Date.now()-saved.at;
      if (saved&&Number.isFinite(age)&&age>=0&&age<ttl&&saved.read?.url===key&&saved.read.status===200) {
        if (sourceMemo.size>=256)sourceMemo.delete(sourceMemo.keys().next().value);
        sourceMemo.set(key,saved);reads.push({...saved.read,cached:true,source_response_cache:true});
        return structuredClone(saved.body);
      }
    } catch (_) { /* Cache failure cannot replace a public source read. */ }
  }
  // Live canonical searches repeatedly hit the old six-second abort and forced
  // DOI-free DOAJ fallbacks. Allow Crossref fifteen seconds, with one deadline
  // covering headers, body and any existing 5xx retry.
  const timeoutMs = new URL(key).origin === 'https://api.crossref.org' ? 15000 : 6000;
  const deadline = Date.now()+timeoutMs;
  async function bounded(promise) {
    let timer;
    try { return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new DOMException('Source read deadline exceeded','TimeoutError')),Math.max(0,deadline-Date.now()));
    })]); } finally { clearTimeout(timer); }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await bounded(fetch(url, { headers: { Accept: "application/json", "User-Agent": UA }, signal: AbortSignal.timeout(Math.max(1,deadline-Date.now())) }));
    } catch (e) {
      reads.push({ url: String(url), status: null, error: e.name, fetched_at: new Date().toISOString() });
      throw e;
    }
    const observation = { url: String(url), status: response.status, fetched_at: new Date().toISOString() };
    reads.push(observation);
    // Never hammer quota-limited APIs; one bounded retry for transient 5xx.
    if ([502, 503, 504].includes(response.status) && attempt === 0) {
      await new Promise(resolve => setTimeout(resolve, 500));
      continue;
    }
    if (!response.ok) { const e = new Error(`Upstream HTTP ${response.status}`); e.status = response.status; throw e; }
    let body;
    try { body = await bounded(response.json()); }
    catch(e) { Object.assign(observation,{body_error:e.name,detail:e.message});throw e; }
    if (sourceMemo.size >= 256) sourceMemo.delete(sourceMemo.keys().next().value);
    const saved={at:Date.now(),read:observation,body};
    sourceMemo.set(key,saved);
    if(cache) {
      try { await cache.put(cacheKey,new Response(JSON.stringify(saved),{headers:{'content-type':'application/json','cache-control':'public, max-age=120'}})); }
      catch (_) { /* Short-lived Cache API only; no KV binding or writes. */ }
    }
    return structuredClone(body);
  }
}

function fromOA(w, dates = false) {
  return { title: tidy(w.title), authors: (w.authorships || []).map(a => tidy(a.author?.display_name)).filter(Boolean), year: w.publication_year ?? null,
    publication_date: w.publication_date ?? null, venue: tidy(w.primary_location?.source?.display_name) || null, doi: doiOf(w.doi),
    url: w.doi || w.primary_location?.landing_page_url || w.id, citations: w.cited_by_count ?? null, citation_source: "OpenAlex",
    type: w.type ?? null, is_retracted: w.is_retracted ?? null, authors_truncated: w.is_authors_truncated ?? null,
    source_api: "OpenAlex", source_record: w.id, open_access: w.open_access?.is_oa ?? null,
    ...(dates ? { publication_dates: publicationDates('OpenAlex', w) } : {}) };
}
function fromCR(w, dates = false) {
  const dp = (w.published || w.issued || {})["date-parts"]?.[0] || [];
  return { title: tidy(w.title?.[0]), authors: (w.author || []).map(a => tidy(a.name || [a.given, a.family].filter(Boolean).join(" "))).filter(Boolean),
    year: dp[0] ?? null, publication_date: dp.length === 3 ? dp.map((v, i) => i ? String(v).padStart(2, "0") : v).join("-") : null,
    venue: tidy(w["container-title"]?.[0]) || null, doi: doiOf(w.DOI), url: w.URL || (w.DOI ? `https://doi.org/${w.DOI}` : null),
    citations: w["is-referenced-by-count"] ?? null, citation_source: "Crossref", type: w.type ?? null, is_retracted: null,
    authors_truncated: null, source_api: "Crossref", source_record: w.DOI ? `${CR}/${encodeURIComponent(w.DOI)}` : null, open_access: null,
    ...(dates ? { publication_dates: publicationDates('Crossref', w) } : {}) };
}
function fromDC(w, dates = false) {
  const a = w.attributes;
  return { title: tidy(a.titles?.[0]?.title), authors: (a.creators || []).map(c => tidy(c.name || [c.givenName, c.familyName].filter(Boolean).join(" "))).filter(Boolean),
    year: a.publicationYear ?? null, publication_date: null, venue: tidy(a.publisher) || null, doi: doiOf(a.doi || w.id), url: a.url || `https://doi.org/${w.id}`,
     citations: Number.isInteger(a.citationCount) && a.citationCount >= 0 ? a.citationCount : null,
     citation_source: Number.isInteger(a.citationCount) && a.citationCount >= 0 ? "DataCite" : null,
     type: a.types?.resourceType || a.types?.resourceTypeGeneral || null, is_retracted: null,
    authors_truncated: null, source_api: "DataCite", source_record: `${DC}/${encodeURIComponent(w.id)}`, open_access: null,
    ...(dates ? { publication_dates: publicationDates('DataCite', w) } : {}) };
}
function dataciteArxivIDs(w) {
  const a = w.attributes || {};
  return [...new Set([
    ...(a.identifiers || []).filter(x => String(x.identifierType).toLowerCase() === "arxiv").map(x => x.identifier),
    ...(a.alternateIdentifiers || []).filter(x => String(x.alternateIdentifierType).toLowerCase() === "arxiv").map(x => x.alternateIdentifier),
  ].map(x => String(x).replace(/^arxiv:\s*/i, "").trim().toLowerCase()))];
}
function fromDOAJ(w, dates = false) {
  const b = w.bibjson || {}, doi = doiOf((b.identifier || []).find(x => x.type === "doi")?.id);
  return { title: tidy(b.title), authors: (b.author || []).map(a => tidy(a.name)).filter(Boolean),
    year: /^\d{4}$/.test(String(b.year)) ? Number(b.year) : null, publication_date: null,
    venue: tidy(b.journal?.title) || null, doi, url: (b.link || []).find(l => l.type === "fulltext")?.url || (doi ? `https://doi.org/${doi}` : null),
    citations: null, citation_source: null, type: "journal-article", is_retracted: null, authors_truncated: null,
    source_api: "DOAJ", source_record: `${DJ}/articles/${encodeURIComponent(w.id)}`, open_access: true,
    open_access_basis: "Article indexed by the Directory of Open Access Journals; current full-text availability not independently tested.",
    ...(dates ? { publication_dates: publicationDates('DOAJ', w) } : {}) };
}
function fromEuropePMC(w, sourceRecord, dates = false) {
  const authors = (w.authorList?.author || []).map(a => tidy(a.collectiveName || [a.firstName, a.lastName].filter(Boolean).join(" ") || a.fullName)).filter(Boolean);
  return { title: tidy(w.title), authors, year: /^\d{4}$/.test(String(w.pubYear)) ? Number(w.pubYear) : null,
    publication_date: w.firstPublicationDate || null, venue: tidy(w.journalInfo?.journal?.title) || null,
    doi: doiOf(w.doi), url: w.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${w.pmid}/` : `https://europepmc.org/articles/${w.pmcid}`,
    citations: w.citedByCount ?? null, citation_source: "Europe PMC", type: (w.pubTypeList?.pubType || []).join("; ") || null,
    is_retracted: null, authors_truncated: null, source_api: "Europe PMC", source_record: sourceRecord,
    open_access: w.isOpenAccess === "Y" ? true : w.isOpenAccess === "N" ? false : null,
    pmid: w.pmid || null, pmcid: w.pmcid || null,
    ...(dates ? { publication_dates: publicationDates('Europe PMC', w) } : {}) };
}
async function europepmc(req, reads) {
  const u = new URL(EP);
  // Resolve by a single exact identifier first, so conflicting co-identifiers
  // are reported as such rather than silently becoming an empty topic search.
  u.searchParams.set("query", req.pmid ? `EXT_ID:${req.pmid} AND SRC:MED` : `PMCID:${req.pmcid}`);
  u.searchParams.set("format", "json");
  u.searchParams.set("resultType", "core");
  u.searchParams.set("pageSize", "2");
  const d = await read(u, reads);
  const matches = (d.resultList?.result || []).filter(w => req.pmid ? w.pmid === req.pmid && w.source === "MED" : w.pmcid === req.pmcid);
  if (matches.length > 1) throw new Error("Europe PMC returned multiple records for the explicit identifier.");
  const w = matches[0];
  if (w && ((req.pmcid && w.pmcid !== req.pmcid) || (req.doi && doiOf(w.doi) !== req.doi))) {
    const error = new Error("The supplied PMID, PMCID or DOI do not agree in the fetched Europe PMC record.");
    error.name = "IdentifierConflict";
    throw error;
  }
  const papers = w ? [fromEuropePMC(w, String(u), wantsDates(req))] : [];
  if (papers.length) papers[0].identifier_resolution = {
    source: "Europe PMC", source_record: String(u), requested_pmid: req.pmid, requested_pmcid: req.pmcid,
    record_pmid: w.pmid || null, record_pmcid: w.pmcid || null, record_doi: doiOf(w.doi),
    basis: "Exact requested PMID/PMCID and any supplied DOI equality in the fetched Europe PMC record.",
  };
  return { papers, total: papers.length, source: "Europe PMC", count_kind: "exact_identifier_matches" };
}
async function openalexWork(req, reads) {
  const u = new URL(`${OA}/${req.openalex_id}`);
  // Select only bibliographic fields used by fromOA; do not transfer abstracts,
  // concepts, references or other unneeded parts of the public work record.
  u.searchParams.set("select", SELECT);
  let w;
  try { w = await read(u, reads); }
  catch (e) {
    if (e.status === 404) return { papers: [], total: 0, source: "OpenAlex", count_kind: "exact_identifier_matches" };
    throw e;
  }
  if (w.id !== `https://openalex.org/${req.openalex_id}` || (req.doi && doiOf(w.doi) !== req.doi)) {
    const error = new Error("The fetched OpenAlex work ID or supplied DOI does not agree with the requested identifiers.");
    error.name = "IdentifierConflict";
    throw error;
  }
  const paper = fromOA(w, wantsDates(req));
  paper.identifier_resolution = { source: "OpenAlex", source_record: String(u),
    requested_openalex_id: req.openalex_id, record_openalex_id: w.id,
    record_doi: paper.doi, requested_doi: req.doi,
    basis: "Exact requested OpenAlex work ID and any supplied DOI equality in the fetched public work record." };
  return { papers: [paper], total: 1, source: "OpenAlex", count_kind: "exact_identifier_matches" };
}
function inWindow(p, req) {
  // Identifier lookups may legitimately ask about a retracted publication.
  // Return its metadata and disclose source status instead of hiding the record.
   if (req.doi || req.pmid || req.pmcid || req.openalex_id) return !!p.title;
   if (req.journal_articles && (!['Crossref', 'DOAJ'].includes(p.source_api) || p.type !== 'journal-article')) return false;
  if (req.author_filters?.some(name => !p.authors.some(author => namedAuthorMatches(author, name)))) return false;
  if (req.venue_filter && titleKey(p.venue) !== titleKey(req.venue_filter)) return false;
  if (req.open_access && p.open_access !== true) return false;
  if (req.review && !/\b(?:review|survey)\b/i.test(p.title)) return false;
  if (p.is_retracted === true || !p.title || /^(?:correction|erratum|retraction)(?:\s|:)/i.test(p.title)) return false;
  if (req.start_year != null && (p.year == null || p.year < req.start_year)) return false;
  if (req.end_year != null && (p.year == null || p.year > req.end_year)) return false;
  if (!dateInWindow(p, req)) return false;
  return (p.year == null || p.year <= new Date().getUTCFullYear()) && (!p.publication_date || p.publication_date <= new Date().toISOString().slice(0, 10));
}
function relevance(p, topic) {
  const want = words(topic), have = new Set(words(p.title));
  if (titleKey(p.title) === titleKey(topic)) return 2;
  return want.length ? want.filter(w => have.has(w)).length / want.length : 0;
}
function rank(papers, req) {
  const seen = new Set();
  let result = papers.filter(p => {
    // A recurring title and first author do not identify a publication: journal
    // editorials, commentaries and different editions can share both. Preserve
    // distinct dates, venues and complete primary-index author lists. Equal DOI
    // identity still deduplicates across sources. Apply the dated fingerprint
    // to explicit title/author requests, whose identity constraints can be
    // independently checked. Broad topic discovery retains its existing scope.
    // Complete bibliographies are required to distinguish recurring publications;
    // incomplete index records retain the existing title/first-author heuristic.
    const key = p.doi || p.source_record || null;
    const preciseIdentity = (req.exact_title || req.author_filters?.length)
      && p.authors?.length && p.year != null && p.venue;
     // Distinct DOI registrations are distinct candidates, even when a book,
     // journal treatment or edition has the same title, authors and year. Only
     // identifier-less records need a bibliographic fingerprint for exact titles.
     const bibliographic = req.exact_title && p.doi ? null : preciseIdentity
      ? JSON.stringify([titleKey(p.title), p.authors.map(titleKey), p.year, p.publication_date, titleKey(p.venue)])
      : `${titleKey(p.title)}|${titleKey(p.authors?.[0] || "")}`;
    if (!inWindow(p, req) || (key && seen.has(key)) || (bibliographic && seen.has(bibliographic)) || (!req.doi && !req.pmid && !req.pmcid && !req.openalex_id && req.topic && (req.exact_title ? relevance(p, req.topic) !== 2 : relevance(p, req.topic) < 0.75))) return false;
    if (req.doi && p.doi !== req.doi) return false;
    if (key) seen.add(key);
    if (bibliographic) seen.add(bibliographic);
    return true;
  });
  if (req.order === "citations") result.sort((a, b) => (b.citations ?? -1) - (a.citations ?? -1));
   if (req.order === "date") {
     const dateKey = p => req.explicit_date_order ? (p.publication_date_interval?.start || p.publication_date || String(p.year ?? 0)) : (p.publication_date || String(p.year ?? 0));
     result.sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
   }
  if (req.order === "relevance") result.sort((a, b) => req.exact_title ? (a.year ?? 9999) - (b.year ?? 9999) : Math.min(1, relevance(b, req.topic)) - Math.min(1, relevance(a, req.topic)) || (a.citation_source === b.citation_source ? (b.citations ?? -1) - (a.citations ?? -1) : 0));
  return result;
}

async function openalex(req, reads) {
  const u = new URL(OA);
  u.searchParams.set("per-page", String(Math.min(50, Math.max(req.count * 2, 10))));
  u.searchParams.set("select", SELECT);
  if (req.doi) u.searchParams.set("filter", `doi:https://doi.org/${req.doi}`);
  else {
    u.searchParams.set("search", req.topic);
    const filters = [];
    if (req.start_year) filters.push(`from_publication_date:${req.start_date || `${req.start_year}-01-01`}`);
    filters.push(`to_publication_date:${req.end_date || (req.end_year ? `${req.end_year}-12-31` : new Date().toISOString().slice(0, 10))}`, "is_retracted:false");
    u.searchParams.set("filter", filters.join(","));
    if (req.order !== "relevance") u.searchParams.set("sort", req.order === "citations" ? "cited_by_count:desc" : "publication_date:desc");
  }
  const d = await read(u, reads);
  return { papers: (d.results || []).map(w => fromOA(w, wantsDates(req))), total: d.meta?.count ?? 0, source: "OpenAlex", count_kind: "source_search_matches" };
}
async function crossref(req, reads) {
  if (req.doi) {
    const d = await read(`${CR}/${encodeURIComponent(req.doi)}`, reads);
    return { papers: [fromCR(d.message, wantsDates(req))], total: 1, source: "Crossref", count_kind: "exact_identifier_matches" };
  }
  const u = new URL(CR);
  if (req.topic) u.searchParams.set("query.title", req.topic + (req.review ? " review" : ""));
  if (req.author_filters?.length) u.searchParams.set("query.author", req.author_filters.join(" "));
  if (req.venue_filter) u.searchParams.set("query.container-title", req.venue_filter);
  u.searchParams.set("rows", String(req.precise_dates || req.order === "citations" || req.review || req.author_filters?.length || req.venue_filter ? 100 : req.exact_title ? 10 : Math.min(100, Math.max(20, req.count * 4))));
  if (req.candidate_offset) u.searchParams.set("offset", String(req.candidate_offset));
  // An exact scholarly title can identify a conference/book chapter. Crossref
  // classifies these separately from proceedings-article; excluding them loses
  // real registered DOIs. Broaden only explicit exact-title lookups, keeping
  // ordinary paper discovery's source-type scope and title equality unchanged.
    const types = req.journal_articles ? ["journal-article"] : ["journal-article", "proceedings-article", "posted-content",
      ...(req.exact_title ? ["book-chapter", "book", "monograph", "edited-book", "report", "dissertation", "dataset"] : [])];
  const filters = types.map(type => `type:${type}`);
  if (req.start_year) filters.push(`from-pub-date:${req.start_date || `${req.start_year}-01-01`}`);
  filters.push(`until-pub-date:${req.end_date || (req.end_year ? `${req.end_year}-12-31` : new Date().toISOString().slice(0, 10))}`);
  u.searchParams.set("filter", filters.join(","));
  u.searchParams.set("select", "title,author,published,issued,container-title,DOI,URL,is-referenced-by-count,type");
  if (wantsDates(req)) u.searchParams.set('select', u.searchParams.get('select') + ',published-online,published-print');
  // First retrieve a title-relevant candidate set, then sort its dates locally.
  // Date-first OR search otherwise fills the page with irrelevant future works.
  u.searchParams.set("sort", req.order === "citations" && !req.citation_relevance_page ? "is-referenced-by-count" : "relevance");
  u.searchParams.set("order", "desc");
  const d = await read(u, reads);
  const papers = (d.message?.items || []).filter(w => types.includes(w.type)).map(w => {
    const paper = fromCR(w, wantsDates(req));
     if (req.precise_dates || req.explicit_date_order) paper.publication_date_interval = reportedDateInterval((w.published || w.issued || {})['date-parts']?.[0]);
    return paper;
  });
  // A citation-sorted fuzzy title search can fill its bounded page with
  // unrelated or uncounted records. Preserve its high-citation candidates and
  // add one relevance-sorted page from the identical public query. Ranking then
  // applies the same title/author/venue/date checks and same-index citation
  // counts to their union. This is still candidate-scoped, never a corpus-wide
  // claim. Exact identifiers/titles and other ordering modes keep one page.
  if (req.order === "citations" && !req.exact_title && !req.citation_relevance_page) {
    try {
      await new Promise(resolve => setTimeout(resolve, 200));
      const expansion = await crossref({ ...req, citation_relevance_page: true }, reads);
      papers.push(...expansion.papers);
    } catch (e) {
      // A supplementary source failure must not discard the successful page;
      // read() retains the actual failure in source_reads for inspection.
    }
  }
  return { papers, total: d.message?.["total-results"] ?? 0, source: "Crossref", count_kind: "source_search_matches_before_local_title_filter" };
}
async function crossrefNextPage(req, reads) {
  // One extra public search page, only when review coverage is still short.
  // No evaluation prompts or answers are used to select candidates.
  return crossref({ ...req, candidate_offset: 100 }, reads);
}
async function openAccessCrossref(req, reads) {
  // When DOAJ is down, retrieve bibliographies from Crossref and check actual
  // OpenAlex singleton metadata. Never infer open access from a URL or licence
  // presence, and never consume the quota-limited OpenAlex list-search budget.
  const candidate = await crossref({ ...req, open_access: false }, reads);
  const eligible = rank(candidate.papers, { ...req, open_access: false });
  const papers = [];
  for (const paper of eligible.slice(0, Math.min(12, req.count * 3))) {
    if (!paper.doi) continue;
    try {
      const other = fromOA(await read(openalexSingleton(paper.doi), reads), wantsDates(req));
      if (other.doi === paper.doi && titleKey(other.title) === titleKey(paper.title) && inWindow(other, req)) {
        other.open_access_basis = "OpenAlex singleton open_access.is_oa is true; full-text accessibility was not independently tested.";
        papers.push(other);
      }
    } catch (_) { /* Preserve read failure; never invent an OA status. */ }
    if (papers.length >= req.count) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return { papers, total: papers.length, source: "OpenAlex", count_kind: "open_access_singletons_in_crossref_retrieved_candidates" };
}
export async function datacite(req, reads) {
  let url = `${DC}/${encodeURIComponent(req.doi)}`;
  if (!req.doi) {
    const u = new URL(DC);
    const escaped = req.topic.replace(/["\\]/g, " ");
     const clauses = [];
     if (escaped) clauses.push(`titles.title:"${escaped}"`);
     // Apply explicit bibliographic years before the bounded candidate page.
     // Otherwise a common title's recent records can hide the requested edition.
     if (req.exact_title && (req.start_year != null || req.end_year != null))
       clauses.push(`publicationYear:[${req.start_year ?? '*'} TO ${req.end_year ?? '*'}]`);
    // DataCite creator names can be family-name-first. Search the name tokens
    // in conjunction, then require all tokens in the same actual creator entry
    // in rank(); do not infer an author identity from the index's hit alone.
    for (const author of req.author_filters || []) clauses.push(`creators.name:(${nameKey(author).split(" ").filter(Boolean).map(token => `"${token}"`).join(" AND ")})`);
     // An explicitly named scholarly work may be a book, report or dataset.
     // The fetched record's exact title and author/year constraints determine
     // eligibility; paper-only type filters belong to broad topic discovery.
     if (!req.exact_title) clauses.push("(types.resourceTypeGeneral:Text OR types.resourceTypeGeneral:Preprint OR types.resourceTypeGeneral:JournalArticle OR types.resourceTypeGeneral:ConferencePaper)");
    u.searchParams.set("query", clauses.join(" AND "));
    u.searchParams.set("page[size]", String(Math.max(25, req.count)));
    u.searchParams.set("sort", "relevance");
    url = u;
  }
  const d = await read(url, reads);
  if (req.arxiv_id) {
    if (Array.isArray(d.data) || doiOf(d.data?.attributes?.doi || d.data?.id) !== req.doi || !dataciteArxivIDs(d.data).includes(req.arxiv_id)) {
      throw new Error("The retrieved DataCite record did not confirm the requested arXiv identifier.");
    }
  }
  const papers = (Array.isArray(d.data) ? d.data : [d.data]).filter(Boolean).map(w => fromDC(w, wantsDates(req)));
  if (req.arxiv_id) papers[0].identifier_resolution = {
    source: "DataCite", source_record: papers[0].source_record,
    requested_arxiv_id: req.arxiv_id, record_arxiv_identifiers: dataciteArxivIDs(d.data),
    basis: "Exact arXiv alternate-identifier and DOI equality in the fetched DataCite record.",
    ...(req.arxiv_version ? { requested_revision: req.arxiv_version, revision_fetched: false } : {}),
  };
  return { papers, total: d.meta?.total ?? papers.length, source: "DataCite", count_kind: req.doi ? "exact_identifier_matches" : "source_search_matches_before_local_title_filter" };
}
async function doaj(req, reads) {
  // Fielded token conjunction rather than an unbounded all-field OR query.
  const tokens = titleKey(req.topic).split(" ").filter(w => w.length > 2 && !["the", "and", "for", "with", "from"].includes(w));
  let query = req.doi ? `bibjson.identifier.id:"${req.doi}"` : tokens.length ? `bibjson.title:(${tokens.join(" AND ")})` : "";
  if (!req.doi) {
    const clauses = query ? [query] : [];
    for (const author of req.author_filters || []) clauses.push(`bibjson.author.name:"${author.replace(/["\\]/g, " ")}"`);
    if (req.venue_filter) clauses.push(`bibjson.journal.title:"${req.venue_filter.replace(/["\\]/g, " ")}"`);
    query = clauses.join(" AND ");
  }
  if (req.review) query += " AND bibjson.title:(review OR survey)";
  if (req.start_year || req.end_year) query += ` AND bibjson.year:[${req.start_year || "*"} TO ${req.end_year || new Date().getUTCFullYear()}]`;
  const u = new URL(`${DJ}/search/articles/${encodeURIComponent(query)}`);
  u.searchParams.set("pageSize", String(Math.min(100, Math.max(20, req.count * 4))));
  const d = await read(u, reads);
  return { papers: (d.results || []).map(w => fromDOAJ(w, wantsDates(req))), total: d.total ?? 0, source: "DOAJ", count_kind: "source_search_matches_before_local_title_filter" };
}
async function verifyTop(paper, reads, preferOA = false, dates = false) {
  if (!paper?.doi) return;
  // For a PubMed-derived bibliography, prefer the DOI registry as the second
  // index. OpenAlex can merge a published DOI into a preacceptance DOI record.
  const useOA = preferOA || !["OpenAlex", "DOAJ", "Europe PMC"].includes(paper.source_api);
  try {
    let other;
    if (useOA) {
      // Singleton lookups are free: list/filter calls consume the shared IP
      // budget and returned 429 from the deployed Cloudflare worker.
      const d = await read(openalexSingleton(paper.doi), reads);
      other = fromOA(d, dates);
    } else {
      const d = await read(`${CR}/${encodeURIComponent(paper.doi)}`, reads);
      other = fromCR(d.message, dates);
    }
    if (other) {
      paper.verification = { source: other.source_api, source_record: other.source_record, other_doi: other.doi,
        doi_agrees: other.doi === paper.doi, title_agrees: titleKey(other.title) === titleKey(paper.title),
        year_agrees: other.year === paper.year, other_title: other.title, other_year: other.year };
      paper.verification.other_authors = other.authors;
      paper.verification.other_authors_truncated = other.authors_truncated;
      paper.verification.author_count_agrees = other.authors.length === paper.authors.length;
      paper.verification.first_author_agrees = titleKey(other.authors[0] || "") === titleKey(paper.authors[0] || "");
      paper.verification.other_citations = other.citations;
      paper.verification.citation_source = other.citation_source;
      if (dates) paper.verification.other_publication_dates = other.publication_dates;
      return other;
    } else paper.verification = { source: "OpenAlex", status: "record_not_found" };
  } catch (e) {
    // OpenAlex may hold an arXiv identifier registered with DataCite, rather
    // than Crossref. Only this case has an independent DataCite fallback.
    if (["DOAJ", "Europe PMC"].includes(paper.source_api) && !preferOA) {
      return verifyTop(paper, reads, true, dates);
    } else if (!useOA && e.status === 404) {
      try {
        const d = await read(`${DC}/${encodeURIComponent(paper.doi)}`, reads);
        const other = fromDC(d.data, dates);
        paper.verification = { source: "DataCite", source_record: other.source_record, other_doi: other.doi, doi_agrees: other.doi === paper.doi,
          title_agrees: titleKey(other.title) === titleKey(paper.title), year_agrees: other.year === paper.year,
          other_title: other.title, other_year: other.year };
        paper.verification.other_authors = other.authors;
        paper.verification.other_authors_truncated = other.authors_truncated;
        paper.verification.author_count_agrees = other.authors.length === paper.authors.length;
        paper.verification.first_author_agrees = titleKey(other.authors[0] || "") === titleKey(paper.authors[0] || "");
        if (dates) paper.verification.other_publication_dates = other.publication_dates;
        return other;
      } catch (_) {}
    }
    paper.verification = { status: "independent_source_unavailable", http_status: e.status ?? null };
  }
}

export async function academicSearch(raw, options = {}) {
  const req = parseRequest(raw, options);
  const key = JSON.stringify(req);
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 10000) return hit.body;
  const reads = [], warnings = [];
  let found = null, papers = [], retrieved = [], sourceSearches = [];
  // Keyless list searches have a tiny shared-IP OpenAlex budget. Crossref is
  // the reliable primary; DataCite adds preprint coverage without an API key.
   const plans = req.openalex_id ? [openalexWork] : req.pmid || req.pmcid ? [europepmc] : req.arxiv_id ? [datacite] : req.journal_articles ? (req.open_access ? [doaj] : [crossref, doaj, ...(req.review ? [crossrefNextPage] : [])]) : req.open_access && !req.doi ? [doaj, openAccessCrossref] : [crossref, doaj, ...(req.review ? [crossrefNextPage] : []), datacite];
   if (!req.journal_articles && !req.openalex_id && !req.pmid && !req.pmcid && !req.arxiv_id && Date.now() >= oaRetryAt) plans.push(openalex);
  for (const plan of plans) {
    try {
      const candidate = await plan(req, reads);
      sourceSearches.push({ source: candidate.source, source_total_matches: candidate.total, count_kind: candidate.count_kind, retrieved_count: candidate.papers.length });
      if (req.title_candidate && candidate.papers.some(p => relevance(p, req.topic) === 2 && inWindow(p, req))) {
        req.exact_title = true;
        req.count = 1;
      }
      // Order exact-title versions by first publication before deduplication.
      if (req.exact_title && req.order === "relevance") candidate.papers.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999));
      retrieved.push(...candidate.papers);
      const selected = rank(candidate.papers, req);
      if (!found || selected.length) found = candidate;
      // Preserve validated earlier candidates instead of replacing a short page
      // with the next source's short page. Citation counts from different indexes
      // are not comparable: keep per-source ranked groups for citation requests.
      papers = req.order === "citations" ? rank([...papers, ...selected], { ...req, order: "none" }) : rank([...papers, ...selected], req);
      if (papers.length >= req.count || (req.doi && papers.length)) break;
      if (!found) found = candidate;
    } catch (e) {
      if (e.name === "IdentifierConflict") throw e;
      warnings.push(`${plan.name}: ${e.message}`);
      if (plan === openalex && [401, 403, 429].includes(e.status)) oaRetryAt = Date.now() + 60000;
    }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  if (!found) { const e = new Error("Scholarly sources are unavailable."); e.reads = reads; throw e; }
  const matchingCandidates = papers.length;
  // An exact title can name different publications. The first indexed year
  // cannot identify which one the caller meant. Keep a small source-backed
  // candidate list and explicitly qualify the singleton answer when ambiguous.
  const ambiguousTitle = req.exact_title && !req.doi && !req.openalex_id && req.count === 1 && papers.length > 1;
  const alternatives = ambiguousTitle ? papers.slice(1, 4) : [];
  papers = papers.slice(0, req.count);
  if (papers.length < req.count) warnings.push(`Requested ${req.count} works; only ${papers.length} title-matching records were found in the retrieved candidates.`);
   for (let i = 0; i < papers.length; i++) {
    let paper = papers[i];
    const other = await verifyTop(paper, reads, false, wantsDates(req));
    if (req.precise_dates && other && paper.verification) {
      paper.verification.other_publication_date = other.publication_date;
      paper.verification.publication_date_agrees = paper.publication_date != null && paper.publication_date === other.publication_date;
    }
    // A DOI singleton can resolve to an earlier canonical version under a
    // different DOI. For a title lookup, corroborate that candidate against its
    // own registry before choosing it. For a DOI lookup, never substitute IDs.
    if (req.exact_title && !req.doi && !req.openalex_id && req.count === 1 && other?.doi && other.doi !== paper.doi && other.year < paper.year && titleKey(other.title) === titleKey(paper.title) && inWindow(other, req)) {
      await verifyTop(other, reads, false, wantsDates(req));
      if (other.verification?.doi_agrees === true && other.verification?.title_agrees === true && other.verification?.year_agrees === true) {
        other.version_selection = { basis: "Earlier exact-title index record, corroborated against its own DOI registry.", candidate_doi: paper.doi, candidate_year: paper.year };
        papers[i] = paper = other;
      }
    }
    paper.first_author = paper.authors[0] || null;
    paper.author_count = paper.authors.length || null;
    paper.author_count_basis = "Number of named entries in the primary index record; not independently asserted to be a complete publisher author list.";
    if (req.author_match_basis) paper.author_filter_checks = req.author_filters.map(requested => ({ requested,
      primary_matching_names: paper.authors.filter(author => namedAuthorMatches(author, requested)),
      independent_matching_names: paper.verification?.doi_agrees === true && paper.verification?.title_agrees === true
        ? paper.verification.other_authors?.filter(author => namedAuthorMatches(author, requested)) ?? [] : null,
      basis: req.author_match_basis }));
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  for (const alternative of alternatives) {
    await verifyTop(alternative, reads, false, wantsDates(req));
    alternative.first_author = alternative.authors[0] || null;
    alternative.author_count = alternative.authors.length || null;
    alternative.author_count_basis = "Number of named entries in the primary index record; not independently asserted to be a complete publisher author list.";
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  const sources = [...new Set(papers.map(p => p.source_api))].join(" + ") || found.source;
   const label = req.order === "date" ? (req.explicit_date_order ? "reported publication intervals within title-relevant retrieved candidates, latest starts first" : "publication date within title-relevant retrieved candidates, newest first") : req.order === "citations" ? "per-source citation-ranked groups within retrieved candidates; counts from different indexes are not comparable" : req.exact_title ? "earliest corroborated exact-title record among retrieved candidates" : "title relevance within retrieved candidates";
  const window = req.precise_dates ? `; reported publication dates ${req.start_date || "any"}–${req.end_date}` : req.start_year || req.end_year ? `; publication years ${req.start_year ?? "any"}–${req.end_year ?? "present"}` : "";
  const constraintNote = [req.author_filters.length ? `named author${req.author_filters.length === 1 ? "" : "s"}: ${req.author_filters.join("; ")}` : "", req.venue_filter ? `venue: ${req.venue_filter}` : ""].filter(Boolean).join("; ");
  const pubmedKey = [req.pmid ? `PMID:${req.pmid}` : "", req.pmcid || ""].filter(Boolean).join(" / ");
  const header = req.openalex_id ? `Bibliographic lookup for OpenAlex ${req.openalex_id} (${sources}); ${papers.length} record found.` : pubmedKey ? `Bibliographic lookup for ${pubmedKey} (${sources}); ${papers.length} record found.` : req.doi ? `Bibliographic record for DOI ${req.doi} (${sources}).` : `${papers.length} scholarly ${papers.length === 1 ? "work" : "works"}${req.topic ? ` on “${req.topic}”` : ""}${window}${constraintNote ? `; ${constraintNote}` : ""}; ${label}.`;
  const fullAuthors = req.doi || req.pmid || req.pmcid || req.openalex_id || req.requested_field !== "bibliography";
  const dateText = p => {
     if (!req.precise_dates && !req.explicit_date_order) return "";
    const interval = p.publication_date_interval || reportedDateInterval(p.publication_date?.split('-').map(Number));
    const reported = interval?.start.slice(0, interval.precision === 'year' ? 4 : interval.precision === 'month' ? 7 : 10);
    return reported ? `Reported publication: ${reported} (${p.source_api}, ${interval.precision} precision). ` +
      (p.verification?.other_publication_date && p.verification.publication_date_agrees === false ? `${p.verification.source} reports ${p.verification.other_publication_date}. ` : "") : "";
  };
   const entries = papers.map((p, i) => `${i + 1}. ${p.title}${p.year ? ` (${p.year})` : ""}. ${p.authors.length ? (fullAuthors ? p.authors.join(", ") : p.authors.slice(0, 3).join(", ") + (p.authors.length > 3 ? " et al." : "")) + ". " : ""}${p.venue ? p.venue + ". " : ""}${req.exact_title && p.type ? `Record type: ${p.type} (${p.source_api}). ` : ""}${dateText(p)}${p.doi ? `DOI: ${p.doi}. ` : ""}${p.citations != null ? `${p.citations} citations (${p.citation_source}). ` : ""}${p.is_retracted === true ? `Marked retracted by ${p.source_api}. ` : ""}${p.verification?.doi_agrees === false ? `${p.verification.source} resolved the lookup to a different DOI: ${p.verification.other_doi || "not supplied"}. ` : ""}${p.verification?.year_agrees === false ? `Publication year ${p.year} in ${p.source_api}; ${p.verification.other_year} in ${p.verification.source}. ` : ""}${p.verification?.title_agrees === false ? `Independent title differs: “${p.verification.other_title}”. ` : ""}${p.url || ""}`);
  const top = papers[0];
  let direct = "", brief = `${papers.length} scholarly ${papers.length === 1 ? "work" : "works"} found${top?.year ? `; top result published in ${top.year}` : ""}.`;
  if (top && (req.doi || req.exact_title || req.pmid || req.pmcid || req.openalex_id)) {
    const titleBrief = `${top.title}${top.year ? ` (${top.year})` : ""}.`;
    if (titleBrief.length <= 80) brief = titleBrief;
    if (req.requested_field === "first_author") {
      direct = top.first_author ? `First listed author: ${top.first_author} (${top.source_api}).` : `The ${top.source_api} record has no named author entries.`;
      brief = direct.length <= 80 ? direct : "The first listed author's full name is given in the answer.";
    } else if (req.requested_field === "author_count") {
      direct = top.author_count ? `Author count: ${top.author_count} named entries in the ${top.source_api} record${top.authors_truncated === true ? " (truncated)" : ""}.` : `No named author entries are available in the ${top.source_api} record.`;
      brief = direct.length <= 80 ? direct : `${top.source_api} lists ${top.author_count || 0} named author entries.`;
    } else if (req.requested_field === "authors") {
      direct = top.authors.length ? `Authors (${top.source_api}, record order): ${top.authors.join("; ")}.` : `No named authors in the ${top.source_api} record.`;
      if (direct.length <= 80) brief = direct;
      else brief = `${top.author_count || 0} named author entries; full names in the answer.`;
    } else if (req.requested_field === 'publication_date') {
      const date = publicationDateAnswer(top, req.requested_date_kind);
      direct = [date.direct, ...date.additional, date.basis].join(' ');
      brief = date.brief;
    } else if (req.requested_field === "year") {
      direct = top.year ? `Publication year: ${top.year} (${top.source_api}).` : `Publication year is not supplied by ${top.source_api}.`;
      brief = direct;
      if (top.verification?.year_agrees === false) {
        direct += ` ${top.verification.source} indexes ${top.verification.other_year}.`;
        brief = `${top.source_api}: ${top.year}; ${top.verification.source}: ${top.verification.other_year}.`;
      }
    } else if (req.requested_field === "venue") {
      direct = top.venue ? `${top.source_api === "DataCite" ? "Publisher" : "Venue"}: ${top.venue} (${top.source_api}).` : `The ${top.source_api} record does not supply a venue.`;
      if (direct.length <= 80) brief = direct;
      else brief = "The source-record venue is given in the answer.";
    } else if (req.requested_field === "title") {
      direct = `Title: ${top.title} (${top.source_api}).`;
      brief = direct.length <= 80 ? direct : "The complete source-record title is given in the answer.";
    } else if (req.requested_field === "citations") {
      direct = top.citations != null ? `Citation count: ${top.citations} (${top.citation_source}, current index).` : `The ${top.source_api} record does not supply a citation count.`;
      brief = direct;
      if (top.verification?.other_citations != null) direct += ` ${top.verification.citation_source}: ${top.verification.other_citations} citations; index counts are not interchangeable.`;
     } else if (req.requested_field === "doi") {
       direct = top.doi ? `The DOI of “${top.title}”${top.year ? ` (${top.year})` : ""} is ${top.doi} (${top.source_api}).` : `The ${top.source_api} record does not supply a DOI.`;
       const short = top.doi ? `DOI: ${top.doi} (${top.source_api}).` : direct;
       brief = short.length <= 80 ? short : "The source-record DOI is given in the answer.";
    }
    if (top.verification?.author_count_agrees === false && ["authors", "first_author", "author_count"].includes(req.requested_field)) direct += ` ${top.verification.source} lists ${top.verification.other_authors.length} named author entries.`;
    if (top.verification?.first_author_agrees === false && ["authors", "first_author", "author_count"].includes(req.requested_field)) direct += ` First author in ${top.verification.source}: ${top.verification.other_authors[0] || "not supplied"}.`;
  }
  const scope = req.requested_snapshot ? "The requested historical dataset/snapshot was not fetched; these are current index records." : "";
  if (scope) { warnings.push(scope); brief = "Current index metadata found; the requested snapshot was not fetched."; }
  const revisionNote = req.arxiv_version ? `The requested arXiv revision ${req.arxiv_version} was not fetched; these are current metadata for the unversioned arXiv record.` : "";
  if (revisionNote) { warnings.push(revisionNote); brief = "Current arXiv metadata only; the requested revision was not fetched."; }
  const identifierNote = req.arxiv_id && top ? `arXiv:${req.arxiv_id} resolves to DOI ${top.doi}; the fetched DataCite record explicitly lists that arXiv alternate identifier.` : "";
  const countNote = `${matchingCandidates} title-matching records in ${retrieved.length} retrieved candidates; not a corpus-wide total.`;
   const qualifiers = [req.review ? "Review/survey filter uses those words in source-record titles; publisher article type is not independently certified." : "", req.open_access ? "Open-access status follows the named index; full-text link accessibility is not independently tested." : "", req.journal_articles ? "Journal articles only: Crossref journal-article records or DOAJ journal-indexed articles; peer review is not independently certified." : ""].filter(Boolean).join(" ");
  const ambiguityNote = ambiguousTitle ? `Title identity is ambiguous: ${matchingCandidates} distinct exact-title author/identifier records match within the retrieved candidates. The answer below is a candidate, not a unique identification. Add an author, venue or DOI to disambiguate.` : "";
   const alternativeEntries = alternatives.map(p => `Alternative candidate: ${p.title}${p.year ? ` (${p.year}, ${p.source_api})` : ` (${p.source_api})`}; ${p.authors.join("; ") || "author entries unavailable"}${p.venue ? `; ${p.venue}` : ""}${p.type ? `; record type: ${p.type} (${p.source_api})` : ""}${p.doi ? `; DOI: ${p.doi}` : ""}.${p.verification?.year_agrees === false ? ` ${p.verification.source} indexes ${p.verification.other_year}.` : ""}${p.verification?.title_agrees === false ? ` Independent title differs: “${p.verification.other_title}”.` : ""}`);
  if (ambiguousTitle) {
    warnings.push(ambiguityNote);
    const candidateBrief = req.requested_field === "doi" && top?.doi ? `DOI: ${top.doi} (candidate; title ambiguous).` : "Title ambiguous; add an author, venue or DOI to identify the work.";
    brief = candidateBrief.length <= 80 ? candidateBrief : "Title ambiguous; candidate DOI and alternatives are in the answer.";
  }
  const pubmedAttribution = pubmedKey ? "Source: National Library of Medicine via Europe PMC; this index may lag NLM updates. No NLM endorsement implied." : "";
   const dateScope = req.precise_dates ? "Publication-date window uses the named index's reported date. Partial month/year dates qualify only if the whole reported interval fits; independent indexes may report different online/print dates." : req.explicit_date_order ? "Date order uses the starts of reported publication intervals, not invented missing month/day values. Overlapping partial intervals do not establish exact chronology; this is not an exhaustive newest-paper search." : "";
   // A direct DOI sentence already identifies the exact title, year and source.
   // Retain the bibliography and all ambiguity/source limits without repeating
   // the same title a third time in a discovery-style header.
   const answer = [scope, revisionNote, ambiguityNote, direct, identifierNote,
     req.exact_title && req.requested_field === 'doi' && direct ? '' : header,
     ...entries, ...alternativeEntries, qualifiers, dateScope, req.author_match_basis || '', req.doi || pubmedKey || req.openalex_id ? "" : countNote, pubmedAttribution].filter(Boolean).join("\n");
  const agreementChecks = papers.flatMap(p => ["doi_agrees", "title_agrees", "year_agrees"].map(k => p.verification?.[k] === true));
  const body = { intent: "ACADEMIC_SEARCH_GENERAL", query: req.query, topic: req.topic,
    answer, paper_titles: papers.map(p => p.title), dois: papers.map(p => p.doi), total_matches: matchingCandidates, brief,
    summary: answer, readings: entries.join("\n"), results: papers, matched_works: matchingCandidates,
    source_api: [...new Set(papers.map(p => p.source_api))].join(" + ") || found.source, source: `${[...new Set(papers.map(p => p.source_api))].join(" + ") || found.source} public metadata API`, top_title: papers[0]?.title ?? null,
    top_year: papers[0]?.year ?? null, top_citations: papers[0]?.citations ?? null,
    confidence: agreementChecks.length ? agreementChecks.filter(Boolean).length / agreementChecks.length : 0,
    confidence_basis: "Fraction of returned-paper DOI/title/year checks agreeing with a second index; not a probability or a check of scientific claims.",
    search: req, match_count_kind: "matching_records_in_retrieved_candidates", source_total_matches: found.total, source_match_count_kind: found.count_kind, source_total_matches_source: found.source, source_searches: sourceSearches, retrieved_candidate_count: retrieved.length, returned_count: papers.length,
    attribution: "Bibliographic metadata only: Crossref openly reusable; OpenAlex and DOAJ CC0 1.0; DataCite reusable under DOI and Metadata Ownership terms. Each result and cross-check names its actual source. No abstracts reproduced." + (pubmedKey ? " Europe PMC metadata: EMBL-EBI terms and NLM data-use terms. " + pubmedAttribution : ""),
    source_reads: reads, warnings, as_of: new Date().toISOString(),
    ...(ambiguousTitle ? { title_disambiguation: { ambiguous: true, candidate_count: matchingCandidates, alternatives,
      scope: "Distinct matching records in the retrieved candidate pages, not exhaustive title coverage. Primary candidate remains earliest indexed year; the caller's intended publication is not inferred." } } : {}) };
  // The cache key contains the whole request including count, date window and
  // order. Bounded in-memory cache keeps the registered 10-second freshness.
  if (memo.size >= 128) memo.delete(memo.keys().next().value);
  memo.set(key, { at: Date.now(), body });
  return body;
}
