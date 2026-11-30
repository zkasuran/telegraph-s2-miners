// Derived from downloaded active v1.51; source-proved country-page aliases.
// Wikipedia extracts remain CC BY-SA 4.0 with per-page attribution and change notices.
const INTENT = "WEB_SEARCH_GENERAL";
const VERSION = "1.52";
const API = "https://en.wikipedia.org/w/api.php";
const LICENCE = "https://creativecommons.org/licenses/by-sa/4.0/";
const UA = `Telegraph-S2-WebSources/${VERSION} (User:Zkasuran; https://hackathon.telegraphprotocol.com/)`;
const CACHE_MS = 10000;
const TIMEOUT_MS = 7000;
const MAX_BYTES = 256;
const MAX_UPSTREAM_BYTES = 192 * 1024;
const cache = new Map();
const inFlight = new Map();
const recent = [];
let tail = Promise.resolve();
let waiting = 0;
let nextReadAt = 0;
let cooldownUntil = 0;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const utf8 = text => new TextEncoder().encode(text).length;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
    "x-websources-version": VERSION,
    "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "x-content-type-options": "nosniff", "referrer-policy": "no-referrer"
  } });
}

function failure(code, summary, query = "") {
  return { intent: INTENT, status: "unavailable", code, query, answer: null, sources: [],
    brief: null, summary, confidence: 0, source: "English Wikipedia MediaWiki Action API",
    as_of: null, checked_at: new Date().toISOString() };
}

function titleKey(title) {
  // English Wikipedia normalizes spaces/underscores and the initial letter.
  // The remaining letters are case-sensitive; aliases require API evidence.
  return title.replace(/_/gu, " ").normalize("NFC").trim()
    .replace(/^./u, letter => letter.toUpperCase());
}

function comparisonSubjects(query) {
  // Whole two-topic "How do X and Y differ?" / "How does X differ from Y?"
  // questions request the existing comparison lookup. Do not send the verb
  // "differ" to full-text search, where it retrieves merely related pages.
  // Reject ambiguous delimiters, literal/operator, historical, conditional and
  // compound questions; only fetched records/redirects establish page identity.
  if (!/["':?!=|]/u.test(query.replace(/\?$/u, ""))) {
    const together = query.match(/^how\s+do\s+(.+?)\s+differ\??$/iu)?.[1];
    const from = query.match(/^how\s+does\s+(.+?)\s+differ\s+from\s+(.+?)\??$/iu);
    const pair = together ? together.split(/\s+and\s+/iu) : from ? from.slice(1) : null;
    if (pair?.length === 2 && pair.every(subject => subject.trim() &&
        !/\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|formerly|today|now)\b/iu.test(subject))) {
      return pair.map(subject => subject.trim());
    }
  }
  const existing = query.match(/^(?:what\s+is\s+the\s+)?difference\s+between\s+([^?]+?)\s+and\s+([^?]+?)\??$/iu);
  if (existing) return existing.slice(1);
  // Accept explicit, unquoted two-subject comparison forms only. Multiple
  // delimiters, operators and quoted literals retain the ordinary search path;
  // no split of an ambiguous name such as "rock and roll and jazz" is inferred.
  if (/[":]/u.test(query) || /(?:^|\s)'[^']*'/u.test(query)) return null;
  const compare = /^compare\s+/iu.test(query);
  if (!compare && /^(?:what|who|where|when|why|how|find|search|look|tell|explain)\b/iu.test(query)) return null;
  const text = compare ? query.replace(/^compare\s+/iu, "") : query;
  const separator = compare ? /\s+and\s+/giu : /\s+(?:versus|vs\.?)\s+/giu;
  const boundaries = [...text.matchAll(separator)];
  if (boundaries.length !== 1) return null;
  const boundary = boundaries[0];
  const left = text.slice(0, boundary.index).trim();
  const right = text.slice(boundary.index + boundary[0].length).replace(/[?!]$/u, "").trim();
  if (!left || !right || /[?!=|]/u.test(left + right)) return null;
  return [left, right];
}

function biographyRequest(query) {
  // Only whole single-subject date questions. Literal/operator searches, dates,
  // multiple questions and extra context keep their original retrieval path.
  if (/["':?!=|]/u.test(query.replace(/\?$/u, ""))) return null;
  const birth = query.match(/^when\s+was\s+(.+?)\s+born\??$/iu)?.[1];
  // The explicitly supported death forms are "When did X die?" and
  // "When did X die" only; additional forms are not silently reinterpreted.
  const died = query.match(/^when\s+did\s+(.+?)\s+die\??$/iu)?.[1];
  const subject = birth || died;
  if (!subject || /\b(?:and|or|not|never|if|before|after|during|according|reported|possibly|approximately|about|circa)\b/iu.test(subject)) return null;
  return { subject, event: birth ? "birth" : "death" };
}

function definitionRequest(query) {
  // Only a whole, unquoted definition request. Preserve all subject qualifiers;
  // operators, additional questions and literal searches keep their original path.
  if (/["':?!=|]/u.test(query.replace(/\?$/u, ""))) return null;
  const subject = query.match(/^(?:define|what\s+is\s+meant\s+by)\s+(.+?)\??$/iu)?.[1];
  // "Define a/an X" names the same ordinary topic as "What is a/an X?".
  // Remove only a lower-case indefinite article before an unqualified lower-case
  // noun phrase. Keep capitalized names, predicates, scope and operators intact.
  // No title or fact is supplied here: MediaWiki still ranks the source results.
  const nominal = subject?.match(/^(?:a|an)\s+([\p{L}\p{M}][\p{L}\p{M}\s-]*?)$/u)?.[1];
  const normalized = nominal && /^\p{Ll}/u.test(nominal) &&
    !/\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|formerly|previously|currently|today|now|in|at|of|by|under|with|without|since|until|is|are|was|were)\b/iu.test(nominal) ? nominal : subject;
  return normalized ? { subject: normalized } : null;
}

function purposeRequest(query) {
  // Only a whole single-topic, present-tense usage request. Never turn a
  // historical, conditional, operator, compound or quoted question into a
  // present-day purpose claim. Fetched page mappings establish identity.
  if (/["':?!=|]/u.test(query.replace(/\?$/u, ""))) return null;
  // These whole nominal questions request the same general purpose as
  // "What is X used for?". Strip only the request scaffold, never a topic
  // qualifier. Reuse fetched exact-page identity and source objective spans.
  // Plural purpose scaffolds name the same general function. Keep the complete
  // plural topic: only fetched MediaWiki normalization/redirects may resolve it
  // to a page. Never guess a singular title by stemming the subject.
  const subject = (query.match(/^what\s+(?:is|are)\s+(.+?)\s+used\s+for\??$/iu)?.[1] ||
    query.match(/^what\s+is\s+the\s+(?:purpose|function|use)\s+of\s+(.+?)\??$/iu)?.[1] ||
    // A whole unqualified "What does X do?" requests general function, not
    // a mechanism, historical action, or an action with a specified object.
    query.match(/^what\s+(?:does|do)\s+(.+?)\s+do\??$/iu)?.[1])?.trim();
  if (!subject || /^(?:a|an|the)$/iu.test(subject) || /\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|formerly|previously|originally|currently|today|now|in|at|by|under|with|without|since|until)\b/iu.test(subject)) return null;
  const title = subject.replace(/^(?:a|an)\s+(?=\p{Ll})/u, "").replace(/^the\s+/iu, "").trim();
  return title ? { subject: title } : null;
}

function atomicNumberRequest(query) {
  // A whole element-property question only. Isotopes, symbols, quotations,
  // operators and compound questions retain their original search semantics.
  const subject = query.match(/^what\s+is\s+(?:the\s+)?atomic\s+number\s+of\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|before|after|according|possibly|approximately)\b/iu.test(subject)) return null;
  return { subject };
}

function chemicalSymbolRequest(query) {
  // Whole explicitly chemical questions only. Do not reinterpret isotope,
  // ion, compound, symbolic-name, historical or operator searches as elements.
  const subject = query.match(/^what\s+is\s+(?:the\s+)?chemical\s+symbol\s+(?:of|for)\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|never|if|before|after|during|in|according|possibly|approximately|former|current|today|isotope|ion|compound)\b/iu.test(subject)) return null;
  return { subject };
}

function chemicalFormulaRequest(query) {
  // Whole, explicitly chemical, single-subject questions only. Preserve
  // operator, structural/empirical, isotope, historical and qualified searches.
  const subject = query.match(/^what\s+is\s+(?:the\s+)?chemical\s+formula\s+(?:of|for)\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|never|if|before|after|during|in|according|possibly|approximately|former|current|today|isotope|ion|structural|empirical|solution|mixture)\b/iu.test(subject)) return null;
  return { subject };
}

function locationRequest(query) {
  // Only whole, present-tense, single-subject location questions. Preserve
  // historical/conditional, operator, compound and qualified searches.
  // "Where is X?" and "Where is X situated?" request the same location as
  // "Where is X located?". Facts still require the exact physical-feature
  // identity and full source paragraph checks in locationBriefEvidence.
  const subject = query.match(/^where\s+is\s+([\p{L}][\p{L}\p{M}\s'’().,-]*?)(?:\s+(?:located|situated))?\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|former|current|today|now|in|originally|previously)\b/iu.test(subject)) return null;
  return { subject: subject.replace(/^the\s+/iu, "") };
}

function elevationRequest(query) {
  const subject = query.match(/^(?:how\s+tall\s+is|what\s+is\s+the\s+(?:summit\s+)?elevation\s+of)\s+([\p{L}][\p{L}\p{M}\s'-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|before|after|in|from|above|including|today|now|formerly|according)\b/iu.test(subject)) return null;
  return { subject };
}

function elevationEvidence(results, request) {
  if (!request || results.length !== 1) return null;
  const result = results[0];
  if (result.disambiguation) return null;
  const paragraph = result.excerpt.split('\n', 1)[0];
  const units = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s+(?:m|metres?|meters?|ft|feet)`;
  const dual = String.raw`(?:\s+\((?:${units})(?:\s+\d{1,2}\s+in)?\))?`;
  const opening = completeSentences(paragraph);
  const lead = opening[0];
  if (!lead?.startsWith(result.title + ' ') || !/\b(?:mountain|volcano|mount|peak)\b/iu.test(lead)) return null;
  const peak = new RegExp(String.raw`^Its\s+(?:peak|summit)\s+is\s+(${units}${dual})\s+above sea level(?=[.,;]|$)`, 'iu');
  const summit = new RegExp(String.raw`\bwith a summit elevation of\s+(${units}${dual})(?=\.$)`, 'iu');
  const matches = [opening[1]?.match(peak), lead.match(summit)].filter(Boolean);
  if (matches.length !== 1) return null;
  const match = matches[0];
  // Exclude prominence, base-to-peak measures and peak facts scoped to another
  // subject. The narrow patterns require an explicit summit measurement.
  if (/\b(?:subsidiary|subpeak|nearby|neighboring|neighbouring)\b/iu.test(lead)) return null;
  const text = `${result.title} reaches ${match[1]} above sea level.`;
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) return null;
  return { text, original: paragraph, source_url: result.url, revision_url: result.revision_url,
    rank: result.rank, transformation: 'exact_page_explicit_summit_elevation' };
}

function capitalRequest(query) {
  // A whole present-tense, single-subject question. Preserve historical,
  // compound, quoted and qualified searches rather than answering a different
  // question with a modern capital. The fetched page must prove country identity.
  const subject = query.match(/^what\s+is\s+(?:the\s+)?capital\s+of\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|before|after|during|according|possibly|approximately|former|current|today|in)\b/iu.test(subject)) return null;
  return { subject };
}

function capitalCityRequest(query) {
  // Only whole, unqualified, present-tense capital-city forms. This supplies
  // request syntax, never a city name: the existing matched-country paragraph
  // checks must still establish the full explicit capital relation.
  const subject = (query.match(/^what\s+is\s+(?:the\s+)?capital\s+city\s+of\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1] ||
    query.match(/^which\s+city\s+is\s+(?:the\s+)?capital\s+of\s+([\p{L}][\p{L}\s-]*?)\??$/iu)?.[1])?.trim();
  if (!subject || /(?:^|\s)-\S/u.test(subject) || /\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|former|formerly|previous|previously|current|currently|today|now|in|at|under|with|without|since|until)\b/iu.test(subject)) return null;
  return { subject, canonical_query: `What is the capital of ${subject}?` };
}

function officialWebsiteRequest(query) {
  // Whole single-subject questions only. No quoted operators, historical,
  // multi-question, language-specific or conditionally official claims.
  const subject = query.match(/^what\s+is\s+(?:the\s+)?official\s+(?:website|site)\s+of\s+([\p{L}\p{N}][\p{L}\p{N}\s&().,-]*?)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|before|after|during|in|former|current|today|according|possibly|approximately|english|french)\b/iu.test(subject)) return null;
  const title = subject.replace(/^the\s+/iu, "");
  return title ? { subject: title } : null;
}

function inceptionRequest(query) {
  // An unqualified whole single-subject question, not a historical/operator,
  // compound, conditional or first-opening/operational-date request.
  const subject = query.match(/^when\s+was\s+([\p{L}\p{N}][\p{L}\p{N}\s&().,-]*?)\s+(?:founded|established)\??$/iu)?.[1]?.trim();
  if (!subject || /\b(?:and|or|not|before|after|during|in|former|current|today|according|possibly|approximately|first|originally|actually|officially)\b/iu.test(subject)) return null;
  const title = subject.replace(/^the\s+/iu, "");
  return title ? { subject: title } : null;
}

function authorshipRequest(query) {
  // Only whole unqualified authorship requests. The entire work name, including
  // its articles and conjunctions, is retained in the equivalent question. This
  // supplies request syntax only; the existing source identity/author checks
  // still require a matching literary-work page and two explicit source spans.
  if (/["':?!=|<>]/u.test(query.replace(/\?$/u, ""))) return null;
  const subject = (query.match(/^who\s+is\s+(?:the\s+)?author\s+of\s+(.+?)\??$/iu)?.[1] ||
    query.match(/^who\s+authored\s+(.+?)\??$/iu)?.[1])?.trim();
  if (!subject || /\b(?:not|never|if|unless|before|after|during|according|possibly|approximately|formerly|previously|currently|today|now)\b/iu.test(subject) ||
      /\b(?:AND|OR|NOT)\b/u.test(subject) || /(?:^|\s)-\S/u.test(subject) || /\bin\s+\d{4}\b/iu.test(subject) ||
      /\b(?:and|or)\s+(?:who|what|where|when|why|how)\b/iu.test(subject)) return null;
  return { subject, canonical_query: `Who wrote ${subject}?` };
}

function validateQuery(params) {
  const value = params.get("query") ?? params.get("q") ?? params.get("question") ?? "";
  if (!value.trim()) return { error: "missing_query" };
  if (utf8(value) > MAX_BYTES) return { error: "query_too_long" };
  if (/[\u0000-\u001f\u007f]/u.test(value)) return { error: "invalid_query" };
  const query = value.trim().normalize("NFC");
  const nasa = nasaRequest(query);
  if (nasa) return nasa;
  const capitalCity = capitalCityRequest(query);
  if (capitalCity) {
    const canonical = validateQuery(new URLSearchParams({ query: capitalCity.canonical_query }));
    return { ...canonical, query, capitalCity };
  }
  const authorship = authorshipRequest(query);
  if (authorship) {
    // Reuse the complete existing request path instead of inventing a separate
    // search or answer policy. Recursion terminates because "Who wrote" is not
    // an alias recognized above. Preserve the actual caller's query verbatim.
    const canonical = validateQuery(new URLSearchParams({ query: authorship.canonical_query }));
    return { ...canonical, query, authorship };
  }
  const website = officialWebsiteRequest(query);
  if (website) return { query, search: website.subject, exactTitles: [website.subject], officialWebsite: website };
  const inception = inceptionRequest(query);
  if (inception) return { query, search: inception.subject, exactTitles: [inception.subject], inception };
  const purpose = purposeRequest(query);
  if (purpose) return { query, search: purpose.subject, exactTitles: [titleKey(purpose.subject)], purpose };
  // Whole uppercase-acronym "stand for" and "mean" questions name the same
  // literal source topic. Keep context qualifiers, mixed-case names and quoted
  // literals on their existing search path; no acronym answer is inferred.
  const expansionTopic = query.match(/^what\s+does\s+(\S+)\s+(?:stand\s+for|mean)\??$/iu)?.[1];
  const acronym = expansionTopic && /^[A-Z][A-Z0-9-]{1,7}$/u.test(expansionTopic) ? expansionTopic : null;
  const comparison = comparisonSubjects(query);
  // In an unquoted comparison, lower-case "a planet" names the topic Planet,
  // not a page literally called "A planet". Keep capitalized names (A Star Is
  // Born), quotations and all remaining qualifiers untouched. Only fetched
  // MediaWiki records/redirects establish that the resulting pages exist.
  const comparisonTitles = comparison ? comparison.map(title => title.trim()
    .replace(/^(?:a|an)\s+(?=\p{Ll})/u, "").replace(/^the\s+/iu, "")
    .replace(/^./u, char => char.toUpperCase())) : null;
  let search = query;
  // A web-engine site operator is not a MediaWiki full-text term. Respect its scope.
  const sites = [...search.matchAll(/\bsite:([^\s]+)/giu)].map(m => m[1].toLowerCase());
  if (sites.some(site => !["en.wikipedia.org", "en.wikipedia.org/"].includes(site))) {
    return { error: "unsupported_site_constraint" };
  }
  search = search.replace(/\bsite:en\.wikipedia\.org\/?(?=\s|$)/giu, "").trim();
  // Remove question scaffolding, retaining the actual named topic and qualifiers.
  // Do not apply these transforms to quoted literal searches or MediaWiki operators.
  if (!/[":]/u.test(search)) {
    // Strip only leading request scaffolding. Topic names, predicates, dates,
    // qualifiers, quoted literals and MediaWiki operators remain source inputs.
    // Source-discovery requests can have compound scaffolding ("current public
    // sources"). Remove only this bounded prefix; preserve the requested topic,
    // dates and other qualifiers. This does not verify current events or news.
    search = search.replace(/^(?:search\s+(?:the\s+)?web\s+for|find\s+information\s+(?:about|on))\s+/iu, "")
      .replace(/^(?:find|search\s+for)\s+(?:(?:current|live|public)\s+){0,3}(?:Wikipedia\s+)?(?:sources?|source pages?|pages?)\s+(?:on|about|explaining|for)\s+/iu, "")
      .replace(/^look\s+up\s+(?:the\s+)?Wikipedia\s+(?:article|page)\s+(?:on|about)\s+(?:the\s+)?/iu, "")
      .replace(/^(?:tell\s+me\s+about|explain)\s+(?:the\s+)?/iu, "")
      .replace(/^who\s+(?:is|was|are|were)\s+(?:the\s+)?/iu, "")
      .replace(/^(?:what\s+(?:is|are)|where\s+(?:is|are)|when\s+(?:was|were|is|are|did)|who\s+(?:developed|invented|created|founded|discovered|wrote))\s+(?:the\s+)?/iu, "")
      .replace(/^how\s+(?:does|do)\s+/iu, "")
      .replace(/^difference\s+between\s+/iu, "")
      .replace(/\?+$/u, "").trim();
    if (/^how\s+(?:does|do)\b/iu.test(query)) search = search.replace(/\s+work$/iu, "").trim();
  }
  // A whole unqualified singular definition's lower-case indefinite article is
  // request scaffolding, not a topic term. Preserve name capitalization and every
  // qualifier, operator, compound, historical or conditional request otherwise.
  // MediaWiki still determines relevance; no page or factual answer is supplied.
  const nominal = query.match(/^what\s+is\s+(?:a|an)\s+([\p{L}\p{M}][\p{L}\p{M}\s-]*?)\??$/iu)?.[1];
  if (nominal && /^\p{Ll}/u.test(nominal) &&
      !/\b(?:and|or|not|never|if|unless|before|after|during|according|possibly|approximately|formerly|previously|currently|today|now|in|at|of|by|under|with|without|since|until)\b/iu.test(nominal)) search = nominal;
  const discovery = query.match(/^who\s+discovered\s+(?:the\s+)?(.+?)\??$/iu)?.[1];
  if (discovery && !/[":]/u.test(query)) search = `${discovery} discovery`;
  if (acronym) search = acronym;
  const biography = biographyRequest(query);
  if (biography && !sites.length) search = biography.subject;
  const definition = definitionRequest(query);
  if (definition && !sites.length) search = definition.subject;
  const atomicNumber = atomicNumberRequest(query);
  if (atomicNumber && !sites.length) search = atomicNumber.subject;
  const chemicalSymbol = !sites.length ? chemicalSymbolRequest(query) : null;
  if (chemicalSymbol) search = chemicalSymbol.subject;
  const chemicalFormula = !sites.length ? chemicalFormulaRequest(query) : null;
  if (chemicalFormula) search = chemicalFormula.subject;
  const location = !sites.length ? locationRequest(query) : null;
  if (location) search = location.subject;
  const elevation = !sites.length ? elevationRequest(query) : null;
  if (elevation) search = elevation.subject;
  const capital = !sites.length ? capitalRequest(query) : null;
  if (!search) return { error: "missing_search_terms" };
  // Parse URL components before interpreting standalone revision instructions.
  // A fragment such as #oldid=123 is a section identifier, not an API parameter.
  // Default ports are URI-equivalent; nondefault ports remain unsupported.
  const urlPattern = /https?:\/\/en\.(?:m\.)?wikipedia\.org(?::\d*)?\/[^\s<>"]+/giu;
  const urls = [...query.matchAll(urlPattern)];
  const outsideUrls = query.replace(urlPattern, match => " ".repeat(match.length));
  const ids = [...outsideUrls.matchAll(/\b(?:oldid|revid|revision\s+id)\s*(?:[=:#]\s*|\s+)(\d+)\b/giu)].map(m => Number(m[1]));
  if (ids.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(ids).size > 1) {
    return { error: "invalid_revision_id" };
  }
  // Match the closing delimiter, rather than treating an apostrophe in a
  // double-quoted title (Schrödinger's cat) as the end of that title.
  const title = query.match(/(?:Wikipedia\s+)?(?:page|article)\s+(["'])(.*?)\1/iu)?.[2];
  const explicitTitle = query.match(/^(?:find|look\s+up|show|fetch)\s+(?:the\s+)?Wikipedia\s+(?:page|article)\s+(["'])(.*?)\1[.?!]?$/iu)?.[2];
  const exactTitles = explicitTitle ? [explicitTitle] : [];
  let revision = ids[0] || null;
  let revisionTitle = title || null;
  const revisionTitles = title ? [title] : [];
  for (const match of urls) {
    try {
      // Apostrophes are valid URI sub-delimiters, including inside article
      // names. Only remove an enclosing quote when the URL actually opened
      // with that quote; never truncate a possessive name to another page.
      let literal = match[0].replace(/[.,;]+$/u, "");
      // In an inline Markdown link, the first unbalanced closing parenthesis
      // ends the destination. Balanced parentheses belong to the actual URL,
      // as in Python_(programming_language). Link labels supply no page facts.
      if (query.slice(Math.max(0, match.index - 2), match.index) === "](") {
        let depth = 0;
        for (let i = 0; i < literal.length; i++) {
          if (literal[i] === "(") depth++;
          else if (literal[i] === ")") {
            if (depth === 0) { literal = literal.slice(0, i); break; }
            depth--;
          }
        }
      }
      if (query[match.index - 1] === "'") literal = literal.replace(/'[\])}.?!,;:]*$/u, "");
      const url = new URL(literal);
      if (!["en.wikipedia.org", "en.m.wikipedia.org"].includes(url.hostname) || url.port || url.username || url.password) {
        return { error: "unsupported_wikipedia_url" };
      }
      // RFC 3986 §6.2.2.2: decode only unreserved bytes before route matching.
      // Encoded separators remain separators only if MediaWiki title decoding
      // requires them; they must not create a different route or revision.
      const path = url.pathname.replace(/%[0-9a-f]{2}/giu, encoded => {
        const char = String.fromCharCode(parseInt(encoded.slice(1), 16));
        return /^[A-Za-z0-9._~-]$/u.test(char) ? char : encoded;
      });
      const titles = url.searchParams.getAll("title");
      if (new Set(titles.map(titleKey)).size > 1) return { error: "invalid_page_title" };
      // Classify the Special title in its own component. Never decode a
      // slash in the path or percent-decode an index title a second time.
      const special = path === "/w/index.php" ? titles[0] || "" :
        path.startsWith("/wiki/") ? path.slice(6).replace(/^Special%3a/iu, "Special:") : "";
      // A comparison URL names more than one revision. This worker reads one edition.
      if (url.searchParams.has("diff") || /^Special:(?:Diff|ComparePages)(?:\/|$)/iu.test(special)) {
        return { error: "unsupported_revision_comparison" };
      }
      // A fragment identifies a section, not another revision or title.
      // Both special-page aliases identify an edition by numeric id. Resolve
      // it through the same fixed Action API rather than following a redirect.
      const permalink = special.match(/^Special:(?:PermanentLink|Redirect\/revision)\/(\d+)$/iu)?.[1];
      if (permalink && url.searchParams.getAll("action").some(value => value !== "view")) {
        return { error: "unsupported_wikipedia_action" };
      }
      const oldids = [...url.searchParams.getAll("oldid"), ...(permalink ? [permalink] : [])];
      if (new Set(oldids).size > 1) return { error: "invalid_revision_id" };
      const oldid = oldids[0];
      const urlTitle = path.startsWith("/wiki/") ? decodeURIComponent(path.slice(6)) :
        path === "/w/index.php" ? url.searchParams.get("title") : null;
      if (!urlTitle && !(path === "/w/index.php" && oldid)) return { error: "unsupported_wikipedia_url" };
      if (!oldid) exactTitles.push(urlTitle);
      if (oldid) {
        const id = Number(oldid);
        if (!/^\d+$/u.test(oldid) || !Number.isSafeInteger(id) || id <= 0 || (revision && revision !== id)) {
          return { error: "invalid_revision_id" };
        }
        revision = id;
        if (urlTitle && !permalink) {
          revisionTitles.push(urlTitle);
          revisionTitle = urlTitle;
        }
      }
    } catch { return { error: "invalid_revision_url" }; }
  }
  const uniqueExactTitles = exactTitles.filter((title, index) =>
    exactTitles.findIndex(other => titleKey(other) === titleKey(title)) === index);
  if (uniqueExactTitles.length > 3 || exactTitles.some(t => !t.trim() || /[|#\u0000-\u001f\u007f]/u.test(t))) {
    return { error: "invalid_page_title" };
  }
  if (revision && (uniqueExactTitles.length || comparisonTitles)) {
    // Do not silently replace multiple requested resources with one edition.
    return { error: "mixed_revision_request" };
  }
  const metadata = Boolean(uniqueExactTitles.length &&
    /\b(?:timestamp|last\s+edited|edit(?:ed|ing)?\s+(?:time|date)|parent\s+(?:revision\s+)?id|revision\s+id|revision\s+(?:text\s+)?size|wikitext\s+(?:size|bytes)|revision\s+metadata)\b/iu.test(query));
  if (uniqueExactTitles.length && /\b(?:first\s+published|publication\s+(?:date|time))\b/iu.test(query)) {
    return { error: "unsupported_publication_metadata" };
  }
  if (capital && !revision && !uniqueExactTitles.length && !comparisonTitles) uniqueExactTitles.push(capital.subject);
  if (chemicalSymbol && !revision && !uniqueExactTitles.length && !comparisonTitles) uniqueExactTitles.push(titleKey(chemicalSymbol.subject));
  if (chemicalFormula && !revision && !uniqueExactTitles.length && !comparisonTitles) uniqueExactTitles.push(titleKey(chemicalFormula.subject));
  if (location && !revision && !uniqueExactTitles.length && !comparisonTitles) uniqueExactTitles.push(titleKey(location.subject));
  if (elevation && !revision && !uniqueExactTitles.length && !comparisonTitles) uniqueExactTitles.push(titleKey(elevation.subject));
  return { query, search: search || query, revision, revisionTitle, comparisonTitles,
    revisionTitles, metadata, exactTitles: uniqueExactTitles.length ? uniqueExactTitles : null,
    ...(acronym ? { acronym } : {}), ...(definition ? { definition } : {}),
    ...(atomicNumber ? { atomicNumber } : {}), ...(capital ? { capital } : {}),
    ...(chemicalSymbol ? { chemicalSymbol } : {}), ...(chemicalFormula ? { chemicalFormula } : {}),
     ...(location ? { location } : {}), ...(elevation ? { elevation } : {}) };
}

function searchUrl(input) {
  const url = new URL(API);
  const params = { action: "query", prop: "info|revisions", inprop: "url",
    rvprop: "ids|timestamp|size", format: "json", formatversion: "2", maxlag: "5" };
  if (input.revision) {
    params.revids = String(input.revision);
  } else if (input.comparisonTitles || input.exactTitles) {
    Object.assign(params, { titles: (input.comparisonTitles || input.exactTitles).join("|"), redirects: "1",
      prop: "extracts|info|revisions|pageprops", ppprop: "wikibase-shortdesc|disambiguation",
      exintro: "1", explaintext: "1", exlimit: "3" });
    if (input.metadata) {
      params.prop = "info|revisions";
      for (const key of ["ppprop", "exintro", "explaintext", "exlimit"]) delete params[key];
    }
    if (input.officialWebsite || input.inception) params.ppprop += "|wikibase_item";
  } else {
    Object.assign(params, { generator: "search", gsrsearch: input.search, gsrlimit: "3",
      gsrnamespace: "0", prop: "extracts|info|revisions|pageprops", ppprop: "wikibase-shortdesc|disambiguation", exintro: "1",
      explaintext: "1", exlimit: "3" });
  }
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

const NASA_ORIGIN = "https://www.nasa.gov";
const NASA_TERMS = "https://www.nasa.gov/nasa-brand-center/images-and-media/";
const NASA_FIELDS = "id,link,title,excerpt,date_gmt,modified_gmt,status,type";
let nasaNextReadAt = 0;
let nasaCooldownUntil = 0;

function nasaRequest(query) {
  const sites = [...query.matchAll(/(?:^|\s)site:([^\s]+)/giu)];
  if (sites.length !== 1 || !/^(?:www\.)?nasa\.gov\/?$/iu.test(sites[0][1])) return null;
  const originalSearch = query.replace(/(?:^|\s)site:(?:www\.)?nasa\.gov\/?(?=\s|$)/iu, " ").trim();
  if (!originalSearch) return { error: "missing_search_terms" };
  // WordPress is a keyword index, not a general web-operator parser. Do not
  // reinterpret quoted literals, exclusions, URL/revision requests or filters.
  if (/["':?!=|<>]/u.test(originalSearch) || /(?:^|\s)-\S/u.test(originalSearch) ||
      /\b(?:oldid|revid|revision\s+id)\b/iu.test(originalSearch)) return { error: "unsupported_nasa_search_syntax" };
  // A source-discovery instruction is not a publisher keyword. Apply only one
  // leading, explicit discovery scaffold; retain all topic words and qualifiers.
  // Do not convert factual questions, latest/current modifiers, quotations,
  // exclusions, revision instructions or filters to an unsupported search.
  const search = /\b(?:AND|OR|NOT)\b/u.test(originalSearch) ? originalSearch : originalSearch.replace(
    /^(?:(?:search\s+(?:the\s+)?web\s+for|find\s+information\s+(?:about|on))\s+|(?:find|search\s+for)\s+(?:public\s+)?(?:NASA\s+)?(?:sources?|source\s+pages?|pages?)\s+(?:on|about|explaining|for)\s+)/iu, "").trim();
  if (!search) return { error: "missing_search_terms" };
  return { query, search, publisher: "nasa", ...(search !== originalSearch ? {
    original_search: originalSearch,
    search_normalization: "Only the leading explicit source-discovery instruction was removed; topic words, dates and qualifiers are retained verbatim."
  } : {}) };
}

function nasaSearchUrl(input) {
  const url = new URL("/wp-json/wp/v2/search", NASA_ORIGIN);
  url.search = new URLSearchParams({ search: input.search, per_page: "3", type: "post",
    subtype: "post,page", _fields: "id,title,url,type,subtype,_links" }).toString();
  return url.toString();
}

function nasaFailure(code, summary, query) {
  return { ...failure(code, summary, query), source: "NASA public WordPress REST API",
    scope: "www.nasa.gov post/page keyword index only; not all NASA subdomains or the whole web." };
}

function nasaText(html) {
  if (typeof html !== "string" || html.length > 16000 || /<(?:script|style|iframe)\b/iu.test(html)) return null;
  // The API's automatic excerpt may end mid-sentence at a read-more marker.
  // Keep the source prefix only, never complete its unfinished words or facts.
  const prefix = html.split(/\[(?:&hellip;|&#8230;|&#x2026;|…|\.{3})\]/iu)[0];
  let text = prefix.replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/<\/?(?:p|div|br|h[1-6]|li|blockquote)\b[^>]*>/giu, "\n")
    .replace(/<[^>]*>/gu, "");
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
    hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
  let unsupported = false;
  text = text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/giu, (original, entity) => {
    if (entity.startsWith("#")) {
      const value = /^#x/iu.test(entity) ? parseInt(entity.slice(2),16) : Number(entity.slice(1));
      if (!value || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) { unsupported = true; return original; }
      return String.fromCodePoint(value);
    }
    if (!Object.hasOwn(entities, entity)) { unsupported = true; return original; }
    return entities[entity];
  });
  if (unsupported || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text)) return null;
  return text.split(/\n+/u).map(p=>p.replace(/\s+/gu," ").trim()).filter(Boolean).join("\n");
}

function nasaEntry(entry) {
  if (!Number.isSafeInteger(entry?.id) || entry.id <= 0 || entry.type !== "post" ||
      !["post", "page"].includes(entry.subtype) || typeof entry.title !== "string") throw new Error("nasa_source_shape");
  const pageUrl = new URL(entry.url);
  const detailUrl = new URL(entry._links?.self?.[0]?.href);
  const collection = entry.subtype === "post" ? "posts" : "pages";
  if (pageUrl.origin !== NASA_ORIGIN || pageUrl.username || pageUrl.password || pageUrl.search || pageUrl.hash ||
      detailUrl.origin !== NASA_ORIGIN || detailUrl.username || detailUrl.password || detailUrl.search || detailUrl.hash ||
      detailUrl.pathname !== `/wp-json/wp/v2/${collection}/${entry.id}`) throw new Error("nasa_source_identity");
  detailUrl.search = new URLSearchParams({ _fields: NASA_FIELDS }).toString();
  return detailUrl.toString();
}

function nasaSentences(excerpt) {
  const output = [];
  for (const paragraph of excerpt.split(/\n+/u)) {
    const parts = completeSentences(paragraph);
    let pending = "";
    for (let index=0; index<parts.length; index++) {
      pending += (pending ? " " : "") + parts[index];
      const following=parts[index+1] || "";
      // Only source-adjacent calendar/time abbreviation continuations, in the
      // same paragraph. The date/time/zone remains original source text.
      const datePrefix=/(?:^|\s)(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/u.test(pending) && /^\d/u.test(following);
      const clockPrefix=/\b[ap]\.m\.$/u.test(pending) && /^(?:UTC|GMT|[ECMP][SD]T)\b/u.test(following);
      if (!following && (/(?:^|\s)(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.$/u.test(pending) || /\b[ap]\.m\.$/u.test(pending))) break;
      if (datePrefix || clockPrefix) continue;
      output.push(pending);pending="";
    }
    // A trailing abbreviation without its date/zone is never completed.
  }
  return output;
}

function nasaSourceAnswer(entries, details, input, sourceUrl) {
  if (!Array.isArray(entries) || entries.length > 3 || details.length !== entries.length ||
      new Set(entries.map(e=>e.id)).size !== entries.length) throw new Error("nasa_source_shape");
  const results = entries.map((entry,index) => {
    const apiUrl = nasaEntry(entry);
    const page = details[index];
    const title = nasaText(page?.title?.rendered);
    if (page?.id !== entry.id || page.status !== "publish" || page.type !== entry.subtype ||
        page.link !== entry.url || !title || title !== nasaText(entry.title) || title.length > 1024 ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/u.test(page.date_gmt || "") ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/u.test(page.modified_gmt || "") ||
        !Number.isFinite(Date.parse(page.date_gmt + "Z")) ||
        !Number.isFinite(Date.parse(page.modified_gmt + "Z")) || page.excerpt?.protected !== false) throw new Error("nasa_source_identity");
    // Text only: no image, logo, audio, likeness or third-party copyrighted
    // media. Copyright-marked excerpts retain source metadata but are not quoted.
    const raw = page.excerpt?.rendered;
    const excerpt = typeof raw === "string" && !/(?:copyright|©|&copy;|&#169;|&#x[aA]9;|all rights reserved)/iu.test(raw) ? nasaText(raw) : null;
    const selected = excerpt ? nasaSentences(excerpt).slice(0,2) : [];
    return { title, url: page.link, page_id: page.id, rank: index+1, source_api_url: apiUrl,
      published_at: page.date_gmt+"Z", edited_at: page.modified_gmt+"Z", excerpt,
      selected_sentences: selected, excerpt_scope: "Complete sentences from the publisher's short excerpt; unfinished read-more tails are excluded.",
      attribution: `Source material: NASA, ${page.link}. No NASA review or endorsement is implied.`,
      licence: NASA_TERMS, changes: "HTML tags removed and entities decoded; complete source sentences retained in source order; no generated factual text." };
  });
  // A dated historical quotation must not become an unqualified present-day
  // brief. This brief reports real index metadata rather than inventing a summary.
  const lead = results[0];
  const titleBrief = lead ? `The first NASA result is "${lead.title}".` : null;
  const brief = !results.length ? "The NASA index returned no pages for this keyword search." :
    Array.from(titleBrief).length <= 80 && utf8(titleBrief) <= MAX_BYTES ? titleBrief :
    `The NASA index returned ${results.length} source ${results.length === 1 ? "page" : "pages"} for this search.`;
  const answer = (results.length ? results.map(r =>
    `[${r.rank}] ${r.title}\nPublished (source field, UTC): ${r.published_at}; edited (source field, UTC): ${r.edited_at}.\n` +
    (r.selected_sentences.length ? `Historical source excerpt:\n${r.selected_sentences.join(" ")}\n` : "No complete reusable excerpt was returned; source metadata only.\n") +
    `Source: ${r.url}`).join("\n\n") : "The NASA post/page index returned no matching source pages.") +
    "\n\nKeyword source discovery only. Results preserve NASA index order, not date order. Historical excerpts describe the linked page's publication context; latest events and all NASA subdomains are not verified. Source material is disclosed without NASA review or endorsement.";
  return { intent: INTENT, status: results.length ? "ok" : "no_results", query: input.query, search_query: input.search,
    ...(input.search_normalization ? { query_normalization: { original: input.original_search,
      searched: input.search, transformation: input.search_normalization } } : {}),
    answer, sources: results.map(r=>r.url), brief, summary: brief, mode: "official_source_search",
    source: "NASA public WordPress REST API", source_url: sourceUrl, results, result_count: results.length,
    brief_evidence: lead ? { transformation: titleBrief === brief ? "attributed_index_title" : "returned_index_count",
      original: titleBrief === brief ? lead.title : null, source_url: sourceUrl } : null,
    confidence: results.length ? 0.75 : 0, as_of: new Date().toISOString(),
    licence: { name: "NASA factual informational-use guidelines; third-party rights excluded", url: NASA_TERMS,
      applies_to: "Source text only; no agency insignia, images, audio, endorsements or model-generated NASA assertions." },
    attribution: "NASA source material disclosed through direct page/API links; no NASA review or endorsement is implied.",
    changes: "Bounded publisher keyword results; source HTML decoded to text and complete excerpt sentences quoted. No model synthesis, ranking modification or missing factual information inferred.",
    limits: "www.nasa.gov post/page index only; three results; keyword relevance order, not verified latest news or whole-web coverage." };
}

async function nasaUpstream(input) {
  if (Date.now() < nasaCooldownUntil) return nasaFailure("upstream_cooldown", "The NASA API requested a pause before another read.", input.query);
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),TIMEOUT_MS);
  const read = async url => {
    await delay(Math.max(0,nasaNextReadAt-Date.now()));
    if (controller.signal.aborted) throw new Error("upstream_timeout");
    nasaNextReadAt = Date.now()+500;
    const response = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal:controller.signal, redirect:"manual" });
    if (!response.ok) {
      if ([429,503].includes(response.status)) {
        const retry=Number(response.headers.get("retry-after"));
        nasaCooldownUntil=Date.now()+Math.min(300000,Math.max(30000,(Number.isFinite(retry)?retry:30)*1000));
      }
      await response.body?.cancel();
      throw new Error(`nasa_http_${response.status}`);
    }
    if (!/\bapplication\/json\b/iu.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel(); throw new Error("nasa_source_shape");
    }
    return boundedJson(response,controller.signal);
  };
  const sourceUrl = nasaSearchUrl(input);
  try {
    const entries=await read(sourceUrl);
    if (!Array.isArray(entries) || entries.length>3) throw new Error("nasa_source_shape");
    const details=[];
    // Sequential, allowlisted GETs only; one deadline covers all four reads.
    for (const entry of entries) details.push(await read(nasaEntry(entry)));
    return nasaSourceAnswer(entries,details,input,sourceUrl);
  } catch (error) {
    const code=controller.signal.aborted ? "upstream_timeout" :
      /^(?:nasa_http_\d+|nasa_source_shape|nasa_source_identity|upstream_too_large|upstream_timeout)$/u.test(error.message) ? error.message : "upstream_invalid_response";
    return nasaFailure(code, "The NASA API did not return a complete usable source response; no facts were inferred.",input.query);
  } finally { clearTimeout(timer); }
}

async function boundedJson(response, signal) {
  const reader = response.body.getReader();
  const abortRead = () => { reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", abortRead, { once: true });
  let total = 0;
  const parts = [];
  try {
    while (true) {
      if (signal.aborted) throw new Error("upstream_timeout");
      const { value, done } = await reader.read();
      if (signal.aborted) throw new Error("upstream_timeout");
      if (done) break;
      total += value.byteLength;
      if (total > MAX_UPSTREAM_BYTES) throw new Error("upstream_too_large");
      parts.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { signal.removeEventListener("abort", abortRead); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { bytes.set(part, offset); offset += part.length; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

function validPage(page, revision = false) {
  if (!page || !Number.isSafeInteger(page.pageid) || page.pageid <= 0 ||
      typeof page.title !== "string" || page.title.length > 256) return false;
  if (!revision && (!Number.isInteger(page.index) || typeof page.extract !== "string" ||
      !page.extract.trim() || page.extract.length > 16000)) return false;
  const rev = page.revisions?.[0];
  if (!Number.isSafeInteger(rev?.revid) || rev.revid <= 0 || !Number.isFinite(Date.parse(rev.timestamp)) ||
      !Number.isSafeInteger(rev.parentid) || rev.parentid < 0 || !Number.isSafeInteger(rev.size) || rev.size < 0) return false;
  try {
    const url = new URL(page.fullurl);
    return url.protocol === "https:" && url.hostname === "en.wikipedia.org" &&
      url.pathname.startsWith("/wiki/") && !url.username && !url.password;
  } catch { return false; }
}

const STOPWORDS = new Set(["a", "an", "the", "is", "are", "was", "were", "what", "who", "where", "how",
    "does", "do", "of", "on", "about", "for", "in", "to", "and", "find", "source", "sources", "wikipedia",
    "page", "pages", "explaining", "latest", "today", "news", "current", "when", "why", "tell", "me", "explain", "search", "up", "look"]);
const terms = text => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+(?:\.[\p{N}]+)?/gu) || [])
  .filter(word => !STOPWORDS.has(word)));

function completeSentences(extract) {
  // Intl can split at a layout newline inside a sentence. Join such pieces;
  // never present an exchars-truncated tail as a complete quotation.
  const output = [];
  let pending = "";
  for (const part of new Intl.Segmenter("en", { granularity: "sentence" }).segment(extract)) {
    pending += part.segment;
    // Intl may split a person's single-letter initial from the surname.
    // Retain the next real source segment rather than quoting a partial name.
    const trailingInitial = /(?:^|\s)\p{Lu}\.[\s\u201d"')]*$/u.test(pending);
    // UAX #29 explicitly allows abbreviation tailoring. Join only an original
    // consecutive segment, in the same paragraph, after a nonterminal proper-
    // name prefix or a US highway designation. Do not suppress a terminal U.S.
    // before an independent sentence, a paragraph boundary, or end of input.
    // U.S. is also a standard English suppression in Unicode CLDR release 48.
    // St./Dr. tailoring is original code; no named-entity or answer table.
    const following = extract.slice(part.index + part.segment.length);
    const sameParagraph = !/\n/u.test(part.segment.match(/\s*$/u)?.[0] || "") &&
      !/^\s*\n/u.test(following);
    const nextWord = following.match(/^\s*([\p{L}]+)/u)?.[1] || "";
    const independent = /^(?:It|Its|This|These|Those|They|Their|He|She|His|Her|The|A|An|In|On|At|By|For|From|After|Before|During|However|Therefore|Additionally|Instead|Although|Meanwhile)$/u.test(nextWord);
    const properPrefix = /(?:^|[\s(])(?:St|Dr)\.\s*$/u.test(pending) &&
      /^\p{Lu}\p{L}/u.test(nextWord) && !independent;
    const highwayPrefix = /(?:^|[\s(])U\.S\.\s*$/u.test(pending) && /^(?:Route|Highway)$/u.test(nextWord);
    const nonterminalAbbreviation = sameParagraph && (properPrefix || highwayPrefix);
    if (/[.!?][\s\u201d"')]*$/u.test(pending) && !trailingInitial && !nonterminalAbbreviation) {
      output.push(pending.trim());
      pending = "";
    }
  }
  return output;
}

function questionKind(query) {
  // Identity questions ask for a description; "who created X" asks for an
  // agent. Treating both as creator questions discarded fetched biographies.
  if (/^who\s+(?:is|was|are|were)\s/iu.test(query)) return "topic";
  if (/^when\b/iu.test(query)) return "date";
  if (/^where\b/iu.test(query)) return "location";
  if (/^who\b/iu.test(query)) return "creator";
  if (/^how\b/iu.test(query)) return "mechanism";
  if (/\b(?:causes?|why)\b/iu.test(query)) return "cause";
  if (/^what\b/iu.test(query) && /\b(?:point|temperature|size|distance|height|length|rate)\b/iu.test(query)) return "quantity";
  return "topic";
}

function questionEvidencePattern(query) {
  const kind = questionKind(query);
  if (kind === "date") {
    if (/\bdie\??$/iu.test(query)) return /\bdied\b/iu;
    const event = query.match(/\b(?:launched|founded|discovered|born|died|published|released|built|opened|established|invented)\b/iu)?.[0];
    return event ? new RegExp(`\\b${event}\\b`, "iu") : /\b(?:1[0-9]{3}|20[0-9]{2})\b/u;
  }
  if (kind === "location") return /\b(?:orbit\s+near|orbits\s+(?:near|around)|located|situated|headquartered|destination)\b/iu;
  if (kind === "creator" && /^who\s+discovered\s+/iu.test(query)) {
    const topic = query.replace(/^who\s+discovered\s+(?:the\s+)?/iu, "").replace(/\?+$/u, "").trim()
      .replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    // Match discovery of the requested object, not a different qualified object
    // such as "induced radioactivity" when only "radioactivity" was requested.
    return new RegExp(`\\b${topic}\\s+(?:was|were)\\s+discovered\\b|\\bdiscovered\\s+(?:the\\s+)?${topic}\\b|\\bdiscovery\\s+of\\s+(?:the\\s+)?${topic}\\b`, "iu");
  }
  if (kind === "creator") return /\bdiscovered\b/iu.test(query) ? /\bdiscover(?:ed|y)\b/iu :
    /\bwrote\b/iu.test(query) ? /\b(?:wrote|written|author)\b/iu :
    /\binvented\b/iu.test(query) ? /\binvented\b/iu :
    /\bfounded\b/iu.test(query) ? /\bfounded\b/iu : /\b(?:created|developed|began working)\b/iu;
  if (kind === "cause") return /\b(?:caused|because|collisions|due to|result of)\b/iu;
  if (kind === "mechanism") return /\b(?:using|uses|through|via|ensures|provides|encrypt|encrypted|encryption|authentication|integrity|confidentiality|privacy)\b/iu;
  if (kind === "quantity") return /\d\s*(?:°|kelvin|bytes?|km|kilomet|mile|meter|metre|%)/iu;
  return null;
}

function sentenceScore(sentence, query) {
  const wanted = terms(query), present = terms(sentence);
  let score = [...wanted].filter(word => present.has(word)).length;
  const matches = questionEvidencePattern(query);
  if (matches?.test(sentence)) score += 15;
  if (/^who\s+discovered\b/iu.test(query) && matches?.test(sentence) &&
      /\b(?:by|physician|physicist|scientist|microbiologist)\b/iu.test(sentence)) score += 20;
  // Repeated adjacent query terms are more specific than unrelated word overlap.
  const words = [...wanted];
  for (let i = 1; i < words.length; i++) {
    if (sentence.toLowerCase().includes(words[i-1] + " " + words[i])) score += 2;
  }
  return score;
}

function contextualRange(sentences, index) {
  let start = index, end = index;
  const dependent = sentence => /^(?:(?:in|on|by|after|before|during)\b[^,.]{0,64},\s*)?(?:it|its|this|these|those|they|their|he|she|his|her|such|the resulting|by contrast|because of this|however|therefore|in addition|instead)\b/iu.test(sentence);
  while (start > 0 && dependent(sentences[start])) start--;
  // Include adjoining dependent sentences, including qualifications and effects.
  while (end + 1 < sentences.length && end - start < 5 && dependent(sentences[end + 1])) end++;
  return { start, end };
}

function selectedSentences(extract, query) {
  const sentences = completeSentences(extract);
  if (!sentences.length) return [];
  const ranked = sentences.map((sentence, index) => ({ index, score: sentenceScore(sentence, query) }))
    .sort((a,b) => b.score-a.score || a.index-b.index);
  const selected = new Set([0]);
  for (const row of ranked.slice(0, 2)) {
    const range = contextualRange(sentences, row.index);
    for (let index = range.start; index <= range.end; index++) selected.add(index);
  }
  return [...selected].sort((a,b)=>a-b).map(index=>sentences[index]);
}

function focusEvidence(results, query) {
  if (questionKind(query) === "topic" || /\b(?:latest|today|breaking|recent|news|official)\b/iu.test(query)) return null;
  const candidates = [];
  for (const result of results) {
    if (result.disambiguation) continue;
    if (!["quantity", "creator"].includes(questionKind(query)) && result.rank !== 1) continue;
    const sentences = completeSentences(result.excerpt);
    for (const [index,sentence] of sentences.entries()) {
      const score = sentenceScore(sentence, query);
      if (!questionEvidencePattern(query)?.test(sentence)) continue;
      const range = contextualRange(sentences,index);
      // A month/day-only event sentence needs its preceding dated context.
      // Include original adjacent sentences; never infer or append a year.
      if (questionKind(query) === "date") {
        while (range.start > 0 && range.end - range.start < 5 &&
          !/\b(?:1[0-9]{3}|20[0-9]{2})\b/u.test(sentences.slice(range.start,range.end+1).join(" "))) range.start--;
      }
      const original = sentences.slice(range.start,range.end+1).join(" ");
      // A quote remains explicitly attached to its named subject and context.
      // For secondary results require two nontrivial matching query words.
      const overlap = [...terms(query)].filter(word=>terms(original).has(word)).length;
      const discoveryMatch = /^who\s+discovered\b/iu.test(query) && questionEvidencePattern(query)?.test(original);
      const creatorTopic = query.match(/^who\s+(?:created|invented|developed|wrote|founded)\s+(?:the\s+)?(.+?)\??$/iu)?.[1];
      // A creator predicate can have a source-stated synonym ("began working
      // on" rather than "created"). Require the actual named requested object
      // in the same contiguous source passage; topic overlap alone is insufficient.
      const creatorMatch = creatorTopic && questionEvidencePattern(query)?.test(original) &&
        new RegExp(`(?:^|[^\\p{L}\\p{N}])${creatorTopic.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}(?:$|[^\\p{L}\\p{N}])`, "iu").test(original);
      if (result.rank !== 1 && overlap < 2 && !discoveryMatch && !creatorMatch) continue;
      candidates.push({ original, title:result.title, source_url:result.url,
        revision_url:result.revision_url, rank:result.rank, score,
        transformation:"verbatim_contiguous_source_sentences" });
    }
  }
  return candidates.sort((a,b)=>b.score-a.score || a.rank-b.rank)[0] || null;
}

function quotedSelection(result) {
  const complete = completeSentences(result.excerpt);
  let previous = -1;
  return result.selected_sentences.map(sentence => {
    const index = complete.indexOf(sentence, previous + 1);
    const separator = previous === -1 ? "" : index === previous + 1 ? " " : " [...] ";
    previous = index;
    return separator + sentence;
  }).join("");
}

function comparisonEvidence(results, requestedTitles) {
  // Only a successfully resolved pair of distinct, non-disambiguation pages
  // establishes the subjects. An alias is accepted only through the API's
  // already-validated normalization/redirect records in sourceAnswer.
  if (!requestedTitles || results.length !== 2 || results.some(r => r.disambiguation)) return null;
  const names = results.map((result, index) => [...new Set([result.title, requestedTitles[index]])]);
  const mentions = (text, index) => names[index].some(name => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    const plural = /s$/iu.test(name) || /^[A-Z][A-Z0-9-]+$/u.test(name) ? "" : "s?";
    return new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}${plural}(?=$|[^\\p{L}\\p{N}])`, "iu").test(text);
  });
  const passages = [];
  for (const result of results) {
    const sentences = completeSentences(result.excerpt);
    for (const [index, sentence] of sentences.entries()) {
      if (!mentions(sentence, 0) || !mentions(sentence, 1)) continue;
      // Merely asserting that two things differ does not explain the difference.
      if (/^[\p{L}\s-]+\bdiffers?\s+from\s+[\p{L}\s-]+[.!?]$/iu.test(sentence) ||
          /\b(?:essential components|distinct roles)\b/iu.test(sentence)) continue;
      const contrast = /\b(?:whereas|while|unlike|rather than|not the same|different|differs?|distinct|distinction|compared|in contrast|instead)\b/iu.test(sentence);
      if (!contrast && !/\b(?:is|are)\b/iu.test(sentence)) continue;
      const range = contextualRange(sentences, index);
      const original = sentences.slice(range.start, range.end + 1).join(" ");
      if (passages.some(p => p.source_url === result.url && p.original === original)) continue;
      passages.push({ original,
        sentence, rank: result.rank, title: result.title, source_url: result.url,
        revision_url: result.revision_url, score: contrast ? 2 : 1,
        transformation: "verbatim_contiguous_comparison_sentences" });
    }
  }
  passages.sort((a, b) => b.score - a.score || a.rank - b.rank);
  return { passages, definitions: results.map(result => ({ title: result.title, rank: result.rank,
    original: completeSentences(result.excerpt)[0] || null, source_url: result.url,
    revision_url: result.revision_url })), mentions };
}

function comparisonBriefEvidence(results, comparison) {
  if (!comparison) return null;
  // Do not truncate a source sentence or drop its adjoining qualifications.
  // A full, stand-alone relation is preferable to one article's name alone.
  const compact = comparison.passages.find(p => Array.from(p.original).length <= 80 &&
    utf8(p.original) <= MAX_BYTES && /\b(?:is|are)\b/iu.test(p.original) &&
    !/\b(?:essential components|distinct roles|not the same)\b/iu.test(p.original) &&
    !/^(?:it|this|these|they|however|because|in addition)\b/iu.test(p.original));
  if (compact) return { text: compact.original, original: compact.original,
    transformation: "verbatim_complete_comparison", source_url: compact.source_url,
    revision_url: compact.revision_url, score: 100 };
  for (const [index, result] of results.entries()) {
    const description = result.short_description;
    if (!description || /^(?:none|Wikimedia|Wikipedia|list of|overview)/iu.test(description) ||
        !comparison.mentions(description, 1 - index)) continue;
    const text = `${result.title} is described as "${description.replace(/[.!?]+$/u, "")}".`;
    if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) return { text,
      original: description, transformation: "attributed_comparison_description",
      source_url: result.url, metadata_scope: "current_fetched_pageprops", score: 100 };
  }
  const descriptions = results.map(result => result.short_description);
  if (descriptions.some(d => !d || /^(?:none|Wikimedia|Wikipedia|list of|overview)/iu.test(d))) return null;
  const text = results.map((result, index) => `${result.title} is described as "${descriptions[index].replace(/[.!?]+$/u, "")}"`).join("; ") + ".";
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) return null;
  return { text, transformation: "two_attributed_comparison_descriptions",
    originals: results.map(result => ({ title: result.title, original: result.short_description,
      source_url: result.url, metadata_scope: "current_fetched_pageprops" })), score: 100 };
}

function launchBriefEvidence(results, query) {
  const requested = query.match(/^when\s+(?:was|were)\s+(?:the\s+)?(.+?)\s+launched\??$/iu)?.[1];
  if (!requested) return null;
  // Match only the requested entity, allowing an explicit article-type suffix
  // or an abbreviation fetched in that article's first source sentence.
  // Never select another spacecraft's date merely because "launched" matches.
  const types = new Set(["space", "telescope", "spacecraft", "satellite", "probe"]);
  const identity = text => [...terms(text)].filter(t => !types.has(t)).sort().join(" ");
  const month = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
  const date = `(?:\\d{1,2}\\s+${month}\\s+(?:1[0-9]{3}|20[0-9]{2})|${month}\\s+\\d{1,2},?\\s+(?:1[0-9]{3}|20[0-9]{2}))`;
  const datedLaunch = new RegExp(`\\blaunched\\b[^.!?]{0,100}?\\bon\\s+(${date})(?=$|[^\\p{L}\\p{N}])`, "iu");
  const candidates = [];
  for (const result of results) {
    if (result.disambiguation) continue;
    const sentences = completeSentences(result.excerpt);
    const first = sentences[0] || "";
    const abbreviation = first.match(/\(([A-Z][A-Z0-9]{1,7})\)/u)?.[1];
    const sameEntity = identity(requested) === identity(result.title) || requested === abbreviation;
    const escaped = requested.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    // A named appositive can establish the requested event directly even in a
    // differently titled source: "Kepler, launched on ...". Its name must be
    // the exact requested name; article-title word overlap alone is insufficient.
    const directEvent = new RegExp(`^(?:The\\s+)?${escaped},\\s+launched\\b`, "iu");
    const names = terms(result.title);
    const numbers = [...names].filter(t => /^\d+$/u.test(t));
    const named = sentence => {
      const prefix = sentence.match(/^(?:The\s+)?(.+?)\s+(?:was|is|launched)\b/iu)?.[1];
      if (!prefix) return false;
      const words = [...terms(prefix.replace(/\([^()]*\)/gu, ""))];
      return words.length > 0 && words.every(t => names.has(t) || t === abbreviation?.toLowerCase()) &&
        words.some(t => !types.has(t)) && numbers.every(t => words.includes(t));
    };
    for (const [index, original] of sentences.entries()) {
      if (/\b(?:not|never|if|unless|intended|planned|proposed|scheduled|potential|may|might|could|approximately|about)\b/iu.test(original)) continue;
      if ((original.match(/\blaunched\b/giu) || []).length !== 1) continue;
      const match = original.match(datedLaunch);
      if (!match) continue;
      const direct = directEvent.test(original);
      if (!sameEntity && !direct) continue;
      // Resolve only the immediately adjoining "It" after the article's
      // named introductory sentence. Longer pronoun chains stay unadapted.
      const firstNamesPage = first.replace(/^The\s+/iu, "").startsWith(result.title + " ") &&
        /\b(?:was|is)\b/iu.test(first) && !/\blaunched\b/iu.test(first);
      const adjoining = sameEntity && index === 1 && /^It\s+was\s+launched\b/iu.test(original) &&
        (named(first) || firstNamesPage);
      if (!named(original) && !adjoining && !direct) continue;
      const afterDate = original.slice(match.index + match[0].length);
      const clock = afterDate.match(/^,?\s+at\s+\d{1,2}:\d{2}(?::\d{2})?\s+UTC(?:\s+\([^()]*local time\))?/u)?.[0];
      // Preserve any stated timezone and local-date qualification verbatim.
      // Do not silently discard an unfamiliar time/zone qualifier.
      if (!clock && /\b(?:UTC|GMT|local time|[ECMP][SD]T)\b/u.test(afterDate)) continue;
      const label = requested === abbreviation ? abbreviation : sameEntity ? result.title : requested;
      const zone = clock?.match(/\bUTC(?:\s+\([^()]*local time\))?/u)?.[0];
      const text = `${label} was launched on ${match[1]}${zone ? " " + zone : ""}.`;
      if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
      candidates.push({text, original: adjoining ? `${first} ${original}` : original,
        transformation: "subject_matched_source_launch_date", date_span: match[1],
        ...(zone ? {time_qualifier_span: zone, omitted_clock_span: clock} : {}),
        source_url: result.url, revision_url: result.revision_url, rank: result.rank,
        score: 150, precision: "Source-stated calendar date, not a clock time; stated timezone/local-date qualifiers retained. Unspecified timezones are not inferred."});
    }
  }
  return candidates.sort((a,b) => a.rank - b.rank)[0] || null;
}

function definitionBriefEvidence(lead, query) {
  if (!lead || lead.disambiguation) return null;
  // Admit only an entire requested topic, not extra predicates, reordered words,
  // search operators or quoted text. Parentheses around a fetched title's topic
  // qualifier are punctuation, not grounds to throw away that qualifier.
  const question = query.match(/^(?:what\s+(?:is|are)|who\s+(?:is|was|are|were))\s+(.+?)\??$/iu);
  const requested = (question ? question[1].replace(/^(?:a|an|the)\s+/iu, "") : query).trim();
  if (/[":?!=|]/u.test(requested) || /\b(?:official|website|difference|cause|point|price|size|rate)\b/iu.test(requested)) return null;
  const normalized = text => text.normalize("NFC").toLocaleLowerCase("en")
    .replace(/[()]/gu, " ").replace(/\s+/gu, " ").trim();
  const first = completeSentences(lead.excerpt)[0] || "";
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const exact = normalized(requested) === normalized(lead.title);
  // The queried acronym must be explicitly attached to this title in the
  // source's opening definition. An incidental acronym elsewhere is no alias.
  const acronym = /^[A-Z][A-Z0-9-]{1,7}$/u.test(requested) &&
    new RegExp(`^(?:The\\s+|An?\\s+)?${escape(lead.title)}\\s*\\(${escape(requested)}\\)\\s+(?:is|are|was|were)\\b`, "iu").test(first);
  if (!exact && !acronym) return null;
  let label = acronym ? requested : lead.title;
  const core = lead.title.match(/^(.+?)\s+\([^()]+\)$/u)?.[1];
  // Shorten a qualified page label only when that same core is named as the
  // subject of the fetched introductory sentence. Keep all query qualifiers in
  // source selection; this affects only the attributed description's label.
  if (exact && core && new RegExp(`^(?:The\\s+|An?\\s+)?${escape(core)}\\s+(?:is|are|was|were)\\b`, "iu").test(first)) label = core;
  if (first && /\b(?:is|are|was|were)\b/iu.test(first) &&
      !/^(?:it|this|these|they|he|she)\b/iu.test(first) &&
      Array.from(first).length <= 80 && utf8(first) <= MAX_BYTES) {
    return { text: first, original: first, transformation: "verbatim_topic_definition",
      source_url: lead.url, revision_url: lead.revision_url, score: 150 };
  }
  const description = lead.short_description;
  if (!description || /^(?:none|Wikimedia|Wikipedia|list of|overview)/iu.test(description) || /["\r\n]/u.test(description)) return null;
  const text = `${label} is described as "${description.replace(/[.!?]+$/u, "")}".`;
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) {
    // An entire affirmative conversion predicate in fetched page metadata is
    // already a function statement. Supply only its exact, source-matched
    // subject; preserve every object and qualification. No length-based cut.
    if (/^Converts\s+[^.!?]+[.!?]?$/u.test(description) &&
        !/\b(?:not|never|only|except|unless|if|may|might|could|approximately|formerly|previously|historically|intended|proposed)\b/iu.test(description)) {
      const sentence = `${label} ${description.replace(/^./u, c => c.toLowerCase()).replace(/[.!?]+$/u, "")}.`;
      if (Array.from(sentence).length <= 80 && utf8(sentence) <= MAX_BYTES) return {
        text: sentence, original: description, transformation: "identity_matched_complete_conversion_description",
        source_url: lead.url, metadata_scope: "current_fetched_pageprops",
        identity_evidence: { requested, title: lead.title, kind: "whole_qualified_title", opening_sentence: first }, score: 150
      };
    }
    // A count-noun process description supports a complete copular sentence.
    // Preserve every word and qualification; change only initial capitalization
    // and supply the grammatical article. Never crop a longer description.
    const instrument = /^(?:Instrument|Device|Tool|Machine|Telescope|Microscope|System|Engine)\s+(?:that|for|to|used|in which)\b/u.test(description);
    if (!instrument && !/^(?:(?:Biological|Chemical|Physical) process|Computer (?:hardware|software) technology)\b/u.test(description)) return null;
    // Only singular count-noun type descriptions with an explicit objective or
    // relative clause. Retain the entire fetched description, including every
    // qualification. The source supplies the factual predicate; these additions
    // are grammatical only. Never shorten an overlength predicate to make it fit.
    const article = /^(?:Instrument|Engine)\b/u.test(description) ? "an" : "a";
    const sentence = `${label} is ${article} ${description.replace(/^./u, c => c.toLowerCase()).replace(/[.!?]+$/u, "")}.`;
    if (Array.from(sentence).length > 80 || utf8(sentence) > MAX_BYTES) return null;
    return { text: sentence, original: description,
      transformation: "identity_matched_count_noun_description",
      source_url: lead.url, metadata_scope: "current_fetched_pageprops",
      identity_evidence: { requested, title: lead.title, kind: "whole_qualified_title", opening_sentence: first }, score: 150 };
  }
  return { text, original: description, transformation: "identity_matched_attributed_description",
    source_url: lead.url, metadata_scope: "current_fetched_pageprops",
    identity_evidence: { requested, title: lead.title, kind: acronym ? "opening_definition_acronym" : "whole_qualified_title", opening_sentence: first }, score: 150 };
}

function purposeBriefEvidence(results, requested, existing) {
  // Exact-title lookup has already validated fetched normalization/redirect
  // identity. No broad search result or disambiguation page supplies a purpose.
  if (!requested || results.length !== 1 || results[0].disambiguation) return null;
  const result = results[0];
  const opening = completeSentences(result.excerpt.split("\n")[0]);
  const restricted = /\b(?:not|never|only|except|unless|if|may|might|could|approximately|formerly|previously|historically|intended|proposed)\b/iu;
  const purpose = /\b(?:used (?:to|for)|measures?|for (?:observing|measuring|navigation)|to (?:identify|measure))\b/iu;
  const evidence = (text, original, transformation, extra = {}) =>
    Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES ? {
      text, original, transformation, source_url: result.url,
      revision_url: result.revision_url,
      identity_evidence: { requested: requested.subject, title: result.title, opening_sentence: opening[0] },
      scope: "Source-stated general purpose, not an exhaustive list of uses or an inferred mechanism.",
      ...extra
    } : null;
  // Retain an already-good opening-purpose sentence, including the established
  // pronunciation/definition-parenthesis adaptation, rather than rephrasing it.
  if (existing && existing.original === opening[0] && purpose.test(existing.text) &&
      !restricted.test(existing.original)) return existing;
  const description = result.short_description;
  // Some source descriptions contain the full finite conversion predicate
  // without a device-type/relative-clause scaffold. Exact-title lookup supplies
  // identity. Require that same entity to be explicitly named in its opening
  // definition; metadata supplies the entire predicate, not a model inference.
  // Preserve existing usable purpose sentences and every predicate qualifier.
  const named = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  if (description && /^Converts\s+[^.!?]+[.!?]?$/u.test(description) && !restricted.test(description) &&
      new RegExp(`^(?:The\\s+|An?\\s+)?${named}(?:\\s+\\([^()]*\\))?\\s+is\\s+`, "iu").test(opening[0] || "")) {
    const predicate = description.replace(/^./u, c => c.toLowerCase()).replace(/[.!?]+$/u, "");
    const found = evidence(`${result.title} ${predicate}.`, description,
      "identity_matched_complete_conversion_description", {
        purpose_span: description, metadata_scope: "current_fetched_pageprops",
        original_definition: opening[0],
        omitted_scope: "No predicate words omitted; only the metadata's initial capitalization is adapted."
      });
    if (found) return found;
  }
  if (description && !restricted.test(description) && !restricted.test(opening[0] || "") && !/["\r\n]/u.test(description)) {
    // A device's complete affirmative relative predicate states its general
    // function: "Machine that converts ..." / "System that transfers ...".
    // The fetched exact page supplies both identity and every predicate word.
    // Keep all objects, qualifications and conjunctions; never crop to fit.
    // Require the complete object complement in the source's opening definition
    // as well. Mechanisms ("in which ..."), uncertain and non-device descriptions
    // remain on the existing paths rather than being called purposes.
    const relative = description.match(/^(?:(?:Scientific|Electronic|Electrical|Laboratory|Optical)\s+)?(?:instrument|device|system|machine|engine)\s+that\s+((?:transfers|converts|measures|detects|records|amplifies|generates|extracts)\s+(.+))$/iu);
    if (relative && opening[0]?.includes(relative[2])) {
      const found = evidence(`${result.title} ${relative[1].replace(/[.!?]+$/u, "")}.`,
        description, "identity_matched_metadata_function", {
          purpose_span: relative[1], complement_span: relative[2],
          metadata_scope: "current_fetched_pageprops", original_definition: opening[0],
          omitted_scope: "Device type label and relative-clause scaffold only; the complete function predicate is retained."
        });
      if (found) return found;
    }
    // A complete objective phrase in fetched type metadata explicitly describes
    // use. Preserve every objective word and qualifier; omit only the type label.
    const span = description.match(/^(?:(?:Scientific|Electronic|Electrical|Laboratory|Optical)\s+)?(?:instrument|device|system)\s+(?:used\s+)?((?:to|for)\s+.+)$/iu)?.[1];
    if (span) {
      const text = `${result.title} is used ${span.replace(/[.!?]+$/u, "")}.`;
      const found = evidence(text, description, "identity_matched_metadata_purpose", {
        purpose_span: span, metadata_scope: "current_fetched_pageprops", original_definition: opening[0]
      });
      if (found) return found;
    }
  }
  const escaped = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  for (const original of opening) {
    if (restricted.test(original)) continue;
    // Keep a named, stand-alone main purpose clause before an explanatory
    // relative clause. This is a source span, never a length-boundary cut.
    const relation = original.match(new RegExp(`^((?:The\\s+|An?\\s+)?${escaped}\\s+is\\s+[^,;.!?]+),\\s+where\\s+`, "iu"))?.[1];
    if (relation && /\b(?:communication|navigation|measurement)\s+for\b/iu.test(relation)) {
      const found = evidence(relation + ".", original, "identity_matched_purpose_main_clause", { purpose_span: relation });
      if (found) return found;
    }
  }
  // In the matched present-tense opening definition, separate the complete
  // observe-action from its explicit radiation-detection mechanism. Preserve
  // all object qualifications, and retain the entire original as evidence.
  const first = opening[0] || "";
  const action = first.match(new RegExp(`^(?:The\\s+|An?\\s+)?${escaped}\\s+is\\s+[^.!?]+?\\b(used\\s+to\\s+observe\\s+[^.!?]+?)\\s+by\\s+their\\s+(?:emission|absorption|reflection)\\b`, "iu"))?.[1];
  if (action && !restricted.test(first)) return evidence(`${result.title} is ${action}.`, first,
    "identity_matched_purpose_action", { purpose_span: action, omitted_scope: "Explicit mechanism; the complete source sentence is retained." });
  // Current metadata states a device's complete purpose independently of an
  // unrelated historical naming parenthesis in its introductory definition.
  // Require the resolved page to name and presently define the same device;
  // do not treat a technique/process redirect as an instrument. All prior
  // successful paths keep priority. No metadata predicate is shortened.
  const currentDevice = new RegExp(`^(?:The\\s+|An?\\s+)?${escaped}(?:\\s+\\([^()]*\\))?\\s+is\\s+(?:a|an)\\s+(?:type\\s+of\\s+)?(?:[\\p{L}-]+\\s+){0,4}(?:instrument|device|system|machine|engine)\\b`, "iu");
  let definitionView = first;
  const heading = first.match(new RegExp(`^(?:The\\s+|An?\\s+)?${escaped}(?=\\s|\\()`, "iu"))?.[0];
  if (heading) {
    const rest = first.slice(heading.length).trimStart();
    // Remove only the directly adjoining naming/etymology parenthesis from the
    // parsing view. Balance nested Greek transliterations. Never discard a
    // predicate restriction, or any parentheses in the device/function clause.
    if (/^\((?:from\s+Ancient\s+Greek|formerly\s+known\s+as|commonly\s+referred\s+to\s+as|commonly\s+known\s+as)\b/iu.test(rest)) {
      let depth = 0, end = -1;
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === "(") depth++;
        if (rest[i] === ")" && --depth === 0) { end = i; break; }
      }
      if (end >= 0 && !/\b(?:not|never|only|except|unless|if|may|might|could|approximately|previously|historically|intended|proposed)\b/iu.test(rest.slice(0, end + 1))) {
        definitionView = heading + " " + rest.slice(end + 1).trimStart();
      }
    }
  }
  if (description && currentDevice.test(definitionView) && !restricted.test(definitionView) && !restricted.test(description) && !/["\r\n]/u.test(description)) {
    const type = "(?:[\\p{L}-]+\\s+){0,4}(?:instrument|device|system|machine|engine)";
    const objective = description.match(new RegExp(`^${type}\\s+(?:used\\s+)?((?:to|for)\\s+.+)$`, "iu"))?.[1];
    const relative = description.match(new RegExp(`^${type}\\s+that\\s+((?:transfers|converts|measures|detects|records|amplifies|generates|extracts|displays|monitors|produces|responds|captures)\\s+.+)$`, "iu"))?.[1];
    // "Instrument measuring X" is a reduced relative clause. Change only the
    // verb's grammatical inflection; keep the complete object and qualifiers.
    const measuring = description.match(new RegExp(`^${type}\\s+(measuring\\s+.+)$`, "iu"))?.[1];
    const predicate = objective ? `is used ${objective}` : relative || (measuring ? measuring.replace(/^measuring\b/iu, "measures") : null);
    if (predicate) {
      const found = evidence(`${result.title} ${predicate.replace(/[.!?]+$/u, "")}.`, description,
        "identity_matched_current_device_metadata_purpose", {
          purpose_span: objective || relative || measuring, metadata_scope: "current_fetched_pageprops",
          original_definition: first,
          parsing_definition: definitionView,
          grammatical_changes: measuring ? "Reduced relative measuring becomes finite measures; every object and qualifier retained." : "Usage/copular scaffold supplied; every objective or finite predicate word retained.",
          omitted_scope: "Device type label and relative/usage scaffold only. Entire metadata objective or function predicate retained; naming/etymology parentheses affect only the parsing view."
        });
      if (found) return found;
    }
  }
  // Existing complete-purpose paths retain priority. New fallbacks require an
  // exact resolved page that affirmatively names and defines the same device.
  // A technique redirect alone never establishes an instrument's function.
  // The optional single source-stated alias is syntax, not an inferred alias.
  if (existing?.original === first && /\bdesigned\s+to\b/iu.test(existing.text) && !restricted.test(first)) return null;
  const deviceType = "(?:[\\p{L}-]+\\s+){0,4}(?:instrument|device|system|machine|engine)|piece\\s+of\\s+(?:[\\p{L}-]+\\s+){0,3}equipment";
  const devicePrefix = new RegExp(`^(?:The\\s+|An?\\s+)?${escaped}(?:\\s+or\\s+(?:(?:a|an)\\s+)?(?:"[^"\\r\\n]{1,64}"|[\\p{L}][\\p{L} -]{0,64}))?(?:\\s+\\([^()]*\\))?\\s+is\\s+(?:a|an)\\s+(?:${deviceType})\\b`, "iu");
  const defined = definitionView.match(devicePrefix);
  if (!defined) return null;
  if (description && !restricted.test(description) && !/["\r\n]/u.test(description)) {
    const metadataType = "(?:[\\p{L}-]+\\s+){0,4}(?:instrument|device|system|machine|engine)";
    const objective = description.match(new RegExp(`^${metadataType}\\s+(?:used\\s+)?((?:to|for)\\s+.+)$`, "iu"))?.[1];
    const verbs = "(?:transfers|converts|measures|detects|records|amplifies|generates|extracts|displays|monitors|produces|responds|captures|washes|imparts|uses|separates|performs)";
    const relative = description.match(new RegExp(`^${metadataType}\\s+that\\s+(${verbs}\\s+.+)$`, "iu"))?.[1];
    const using = description.match(new RegExp(`^${metadataType}\\s+(using\\s+.+)$`, "iu"))?.[1];
    const predicate = objective ? `is used ${objective}` : relative || (using ? using.replace(/^using\b/iu, "uses") : null);
    if (predicate) {
      const found = evidence(`${result.title} ${predicate.replace(/[.!?]+$/u, "")}.`, description,
        "identity_matched_complete_device_function", {
          purpose_span: objective || relative || using, metadata_scope: "current_fetched_pageprops",
          original_definition: first, parsing_definition: definitionView,
          grammatical_changes: using ? "Reduced relative using becomes finite uses; every object and qualifier retained." : "Subject/usage scaffold supplied; every objective or finite predicate word retained.",
          omitted_scope: "Device type label and relative/usage scaffold only; the entire source metadata function is retained."
        });
      if (found) return found;
    }
  }
  // A named device definition can contain a complete finite function after its
  // type label, even when metadata states only the type. Keep the entire source
  // predicate through the original sentence end, including mechanism/objects.
  // Never crop a predicate or use a later pronoun chain to meet the brief limit.
  if (!restricted.test(first)) {
    const rest = definitionView.slice(defined[0].length);
    const relative = rest.match(/^\s+that\s+((?:transfers|converts|measures|detects|records|amplifies|generates|extracts|displays|monitors|produces|responds|captures|washes|imparts|uses|separates|performs)\s+[^.!?]+)[.!?]$/iu)?.[1];
    if (relative) return evidence(`${result.title} ${relative}.`, first,
      "identity_matched_complete_opening_device_function", {
        purpose_span: relative, parsing_definition: definitionView,
        omitted_scope: "Named subject alias and device type label only; the entire affirmative source function predicate is retained."
      });
  }
  return null;
}

function briefEvidence(results, query) {
  if (!results.length) return null;
  const launch = launchBriefEvidence(results, query);
  if (launch) return launch;
  const biography = biographyBriefEvidence(results, query);
  if (biography) return biography;
  const lead = results[0];
  const definition = definitionBriefEvidence(lead, query);
  if (definition) return definition;
  // A bare article name is a normal search query, not a request to merely name
  // its source. Use fetched descriptions only when the whole query matches
  // the actual leading title. Do not discard qualifiers or resolve ambiguous
  // titles ourselves; those requests keep their existing source-list brief.
  const exactTopic = !lead.disambiguation &&
    query.normalize("NFC").trim().toLocaleLowerCase("en") ===
    lead.title.normalize("NFC").trim().toLocaleLowerCase("en");
  if (!exactTopic && !/^(?:what|who|where|when|why|how|find|search|look|tell|explain)\b|^site:en\.wikipedia\.org\b/iu.test(query)) return null;
  const wanted = terms(query);
  const candidates = [];
  const discoveryTopic = query.match(/^who\s+discovered\s+(?:the\s+)?(.+?)\??$/iu)?.[1];
  if (discoveryTopic && !lead.disambiguation) {
    for (const original of completeSentences(lead.excerpt)) {
      if (!questionEvidencePattern(query)?.test(original) ||
          /\b(?:not|never|uncertain|disputed|may|might|could|possibly|attributed)\b/iu.test(original)) continue;
      const agent = original.match(/\bwas discovered\b[^.!?]{0,80}\bby\s+(.+?)(?:\s+as\s+(?:a|an)\b|[.;])/iu)?.[1];
      const biography = original.includes(lead.title) && /\bfor his discovery of\b/iu.test(original);
      const namedTopic = discoveryTopic.replace(/^./u, char => char.toUpperCase());
      const text = agent ? `${namedTopic} was discovered by ${agent}.` :
        biography ? `${lead.title} discovered ${discoveryTopic}.` : null;
      if (text && Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({text,original,
        transformation:agent ? "source_discoverer_clause" : "source_biography_discovery_relation",
        source_url:lead.url,revision_url:lead.revision_url,score:100});
    }
  }
  if (questionKind(query) === "date") {
    for (const original of completeSentences(lead.excerpt).slice(0, 1)) {
      if (!original.replace(/^The\s+/iu, "").toLowerCase().startsWith(lead.title.toLowerCase())) continue;
      if (/\b(?:not|never|intended|planned|proposed|scheduled|may|might|could|formerly)\b/iu.test(original)) continue;
      const event = original.match(/\bwas (launched\b[^.!?]{0,100}?\b(?:in|on)\s+(?:1[0-9]{3}|20[0-9]{2}))\b/iu)?.[1];
      if (!event || !questionEvidencePattern(query)?.test(original)) continue;
      const text = `${lead.title}: ${event}.`;
      if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({text,original,
        transformation:"attributed_verbatim_event_clause",source_url:lead.url,
        revision_url:lead.revision_url,score:100,precision:"source-stated year only"});
    }
  }
  // A source's explicitly stated location phrase can be attributed to that
  // same requested subject. Keep the original complete source sentence.
  if (questionKind(query) === "location") {
    for (const original of completeSentences(lead.excerpt)) {
      if (/\b(?:not|never|only|if|unless|may|might|could|formerly|previously)\b/iu.test(original)) continue;
      const phrase = original.match(/\b(?:a\s+)?(?:solar\s+|halo\s+)?orbit\s+near\s+[^,;.]+/iu)?.[0];
      if (!phrase) continue;
      const text = `${lead.title}: ${phrase}.`;
      if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({ text, original,
        transformation:"attributed_verbatim_location_phrase", source_url:lead.url,
        revision_url:lead.revision_url, score:100 });
    }
  }
  if (questionKind(query) === "mechanism") {
    const acronym = lead.excerpt.match(/\(([A-Z][A-Z0-9]{1,7})\)/u)?.[1];
    if (acronym && terms(query).has(acronym.toLowerCase())) {
      for (const original of completeSentences(lead.excerpt)) {
        if (/\b(?:not|never|unless|only|uncertain|disputed)\b/iu.test(original)) continue;
        const clause = original.match(/\baims primarily to provide security, including (.+?), such as\b/iu)?.[1];
        if (!clause) continue;
        const adapted = clause.replace(/\([^()]*\)/gu, "").replace(/\s+([,.;])/gu,"$1").replace(/\s+/gu," ").trim();
        const text = `${acronym}: ${adapted}.`;
        if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({ text, original,
          transformation:"attributed_security_purpose_clause", original_clause:clause,
          source_url:lead.url, revision_url:lead.revision_url, score:100,
          scope:"General protocol security purpose, not an exclusive version-specific guarantee." });
      }
    }
  }
  if (questionKind(query) === "quantity") {
    for (const original of completeSentences(lead.excerpt)) {
      if (/\b(?:not|never|unless|uncertain|disputed)\b/iu.test(original)) continue;
      // Preserve both the value and its explicitly stated pressure condition;
      // do not crop away the condition merely to meet the brief length limit.
      const value = original.match(/\b([\p{L}]+\s+(?:boils?|freezes?|melts?)\s+at\s+[\d.]+\s*°[CF])\b/iu)?.[1];
      const condition = original.match(/\bunder standard (?:atmospheric )?pressure at sea level\b/iu)?.[0];
      if (!value || !condition || ![...terms(value)].some(word=>terms(query).has(word))) continue;
      const text = `${value.replace(/^./u,c=>c.toUpperCase())} ${condition}.`;
      if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({ text, original,
        transformation:"condition_preserving_source_spans", spans:[value,condition],
        source_url:lead.url, revision_url:lead.revision_url, score:100 });
    }
  }
  if (/\bdifference\s+between\b/iu.test(query) && results.length === 2) {
    const descriptors = results.map(result => result.short_description?.match(/\b(?:short|long)-term\b/iu)?.[0]?.toLowerCase());
    if (descriptors.every(Boolean) && new Set(descriptors).size === 2) {
      const text = `${results[0].title} is ${descriptors[0]}; ${results[1].title} is ${descriptors[1]}.`;
      if (Array.from(text).length <= 80) return { text, transformation: "two_source_temporal_descriptors",
        originals: results.map(result => ({ title: result.title, original: result.short_description,
          source_url: result.url, metadata_scope: "current_fetched_pageprops" })), score: 100 };
    }
  }
  // The short description is fetched article metadata, not a generated label.
  // Use it only for a plain definition of that same named topic, never to answer
  // a cause, location, numerical property, mechanism or comparison question.
  const topic = query.match(/^(?:what\s+(?:is|are)|who\s+(?:is|was|are|were))\s+(.+?)\??$/iu)?.[1]?.trim();
  const normalizeTopic = text => [...terms(text)].sort().join(" ");
  const discovery = /^(?:find|search\s+for|search\s+(?:the\s+)?web\s+for|look\s+up|tell\s+me\s+about|explain)\b|^site:en\.wikipedia\.org\b/iu.test(query);
  const cause = /^what\s+causes\b/iu.test(query) && /\bcaused by\b/iu.test(lead.short_description || "") &&
    [...terms(lead.title)].every(word => wanted.has(word));
  const sameDefinition = topic && normalizeTopic(topic) === normalizeTopic(lead.title) &&
    !/\b(?:official|website|site|difference|cause|point|price|size|rate)\b/iu.test(topic);
  if (lead.short_description && (sameDefinition || discovery || cause || exactTopic) &&
      !lead.disambiguation && !/^(?:none|Wikimedia|Wikipedia|list of|overview)/iu.test(lead.short_description)) {
    const described = `${lead.title} is described as "${lead.short_description.replace(/[.!?]+$/u, "")}".`;
    const text = !/["\r\n]/u.test(lead.short_description) && Array.from(described).length <= 80 && utf8(described) <= MAX_BYTES ?
      described : `${lead.title}: ${lead.short_description.replace(/[.!?]+$/u, "")}.`;
    if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) candidates.push({ text,
      original: lead.short_description, transformation: "attributed_short_description",
      source_url: lead.url, metadata_scope: "current_fetched_pageprops", score: 100 });
  }
  const sentences = completeSentences(lead.excerpt);
  for (const [index, original] of sentences.entries()) {
    // Removing a pronunciation parenthesis is an explicitly declared adaptation.
    // Never remove a parenthesis containing a negation, restriction or uncertainty.
    const adapted = original.replace(/\([^()]*\)/gu, match =>
      /\b(?:not|only|except|unless|uncertain|disputed|approximately|about|up to)\b/iu.test(match) ? match : "")
      .replace(/\s+/gu, " ").replace(/\s+([,.;])/gu, "$1").trim();
    const variants = [{ text: original, transformation: "verbatim_complete_sentence" }];
    if (adapted !== original) variants.push({ text: adapted, transformation: "parenthetical_omission" });
    // A narrow main-clause extraction: retain the subject, verb and object;
    // do not crop at a length boundary, or delete a negative/conditional qualifier.
    if (!/\b(?:not|never|only|except|unless|if|may|might|could|approximately|about|up to)\b/iu.test(adapted)) {
      const creator = adapted.match(/^(.+?\b(?:was invented by|was created by|began working on)\b.+?)(?:\s+and\s+|\s+as a\s+|\s+while at\s+|,)/iu);
      if (creator) variants.push({ text: creator[1].replace(/[.!?]+$/u, "") + ".", transformation: "creator_main_clause" });
    }
    for (const variant of variants) {
      if (Array.from(variant.text).length > 80 || !/[.!?]$/u.test(variant.text) ||
          /^(?:it|this|these|they|he|she|however|hence|some|the technique)\b/iu.test(variant.text)) continue;
      const present = terms(variant.text);
      const overlap = [...wanted].filter(word => present.has(word)).length;
      if (!overlap) continue;
      if (/\b(?:official\s+(?:website|site)|difference\s+between)\b/iu.test(query)) continue;
      if (/^what\s+(?:is|are)\b/iu.test(query) && index !== 0) continue;
      // Do not replace a location/cause/creator answer with an unrelated short fact.
      if (/^who\b/iu.test(query) && !questionEvidencePattern(query)?.test(variant.text)) continue;
      if (/^where\b/iu.test(query) && !/\b(?:orbit|orbits|located|situated)\b/iu.test(variant.text)) continue;
      if (/\b(?:cause|causes|why)\b/iu.test(query) && !/\b(?:caused|because|collisions|due to)\b/iu.test(variant.text)) continue;
      if (/^how\b/iu.test(query)) continue; // a generic short sentence cannot establish a mechanism
      // A short dated or factual sentence does not answer "when" unless it
      // describes the requested event. Do not substitute release/contact facts
      // for launch dates, or omit the year from a calendar date.
      if (questionKind(query) === "date" &&
          (!questionEvidencePattern(query)?.test(variant.text) ||
           !/\b(?:1[0-9]{3}|20[0-9]{2})\b/u.test(variant.text))) continue;
      let score = overlap * 3 - index * .05;
      if (/^who\b/iu.test(query) && questionEvidencePattern(query)?.test(variant.text)) score += 20;
      if (/^where\b/iu.test(query) && /\b(?:orbit|orbits|located|situated)\b/iu.test(variant.text)) score += 20;
      if (/\b(?:cause|causes|why)\b/iu.test(query) && /\b(?:caused|because|collisions|due to)\b/iu.test(variant.text)) score += 20;
      if (variant.transformation === "verbatim_complete_sentence") score += .1;
      candidates.push({ ...variant, original, source_url: lead.url, revision_url: lead.revision_url, score });
    }
  }
  return candidates.sort((a, b) => b.score - a.score)[0] || null;
}

function biographyBriefEvidence(results, query) {
  const requested = biographyRequest(query);
  if (!requested) return null;
  const openingBirth = openingBirthBriefEvidence(results, requested);
  if (openingBirth) return openingBirth;
  const month = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
  const date = `(?:[1-9]\\d?\\s+${month}\\s+(?:1[0-9]{3}|20[0-9]{2})|${month}\\s+[1-9]\\d?,?\\s+(?:1[0-9]{3}|20[0-9]{2}))`;
  const lifespan = new RegExp(`(?:^|;\\s*)(${date})\\s+[–—]\\s+(${date})$`, "u");
  const normalize = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  // These words only check a source-stated human occupation; they supply no
  // factual answer. Do not interpret a state's existence dates as a lifespan.
  const human = /\b(?:physicist|chemist|scientist|mathematician|astronomer|biologist|physician|engineer|writer|author|poet|composer|musician|artist|actor|actress|politician|philosopher|historian|economist|activist|educator|programmer|inventor|explorer)\b/iu;
  for (const result of results) {
    if (result.disambiguation || normalize(requested.subject) !== normalize(result.title) || !human.test(result.short_description || "")) continue;
    const original = completeSentences(result.excerpt)[0] || "";
    if (/\b(?:not|never|disputed|uncertain|possibly|approximately|circa|Old Style|New Style|Julian|Gregorian|baptised|baptized)\b/iu.test(original)) continue;
    // A full date pair must occur in the opening subject's single flat
    // parenthesis before its biographical predicate, not in a relative's clause.
    const opening = original.match(/^[^()]{1,180}\(([^()]*)\)((?:\s*,\s*(?:better |also )?known as [^,()]+,)?\s+was\s+.+)$/u);
    if (!opening || !human.test(opening[2])) continue;
    const match = opening[1].trim().match(lifespan);
    if (!match) continue;
    const parsed = [match[1], match[2]].map(span => {
      const value = span.replace(/,/gu, "");
      const dayFirst = value.match(/^(\d{1,2})\s+(\p{L}+)\s+(\d{4})$/u);
      const monthFirst = value.match(/^(\p{L}+)\s+(\d{1,2})\s+(\d{4})$/u);
      const day = Number(dayFirst?.[1] || monthFirst?.[2]);
      const name = dayFirst?.[2] || monthFirst?.[1];
      const year = Number(dayFirst?.[3] || monthFirst?.[3]);
      const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const m = months.indexOf(name);
      const stamp = new Date(Date.UTC(year, m, day));
      return m >= 0 && stamp.getUTCFullYear() === year && stamp.getUTCMonth() === m && stamp.getUTCDate() === day ? stamp.getTime() : null;
    });
    if (parsed.some(value => value === null) || parsed[0] > parsed[1] || parsed[1] > Date.now()) continue;
    const dateSpan = match[requested.event === "birth" ? 1 : 2];
    const text = `${result.title} ${requested.event === "birth" ? "was born" : "died"} on ${dateSpan}.`;
    if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
    return { text, original, date_span: dateSpan,
      lifespan_spans: { birth: match[1], death: match[2] }, event: requested.event,
      identity_evidence: { requested: requested.subject, title: result.title, short_description: result.short_description },
      transformation: "identity_matched_opening_lifespan_date", source_url: result.url,
      revision_url: result.revision_url, rank: result.rank,
      scope: "Full calendar date explicitly stated in the matched biography's opening lifespan; no missing day/year, calendar, timezone or uncertain date inferred." };
  }
  return null;
}

function openingBirthBriefEvidence(results, requested) {
  // A "born" clause does not establish that a person is alive or a death date.
  // Only the matched biography's opening name and parenthesis may supply a date.
  if (requested.event !== "birth") return null;
  const normalize = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  const human = /\b(?:astrophysicist|physicist|biochemist|chemist|microbiologist|virologist|geneticist|scientist|mathematician|astronomer|biologist|physician|engineer|writer|author|poet|composer|musician|artist|actor|actress|politician|philosopher|historian|economist|activist|educator|programmer|inventor|explorer|researcher|academic)\b/iu;
  const month = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
  const fullDate = `(?:[1-9]\\d?\\s+${month}\\s+(?:1[0-9]{3}|20[0-9]{2})|${month}\\s+[1-9]\\d?,?\\s+(?:1[0-9]{3}|20[0-9]{2}))`;
  const born = new RegExp(`(?:^|;\\s*)born\\s+(${fullDate}|(?:1[0-9]{3}|20[0-9]{2}))$`, "u");
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  for (const result of results) {
    if (result.disambiguation || normalize(requested.subject) !== normalize(result.title) || !human.test(result.short_description || "")) continue;
    const original = completeSentences(result.excerpt)[0] || "";
    if (/\b(?:not|never|disputed|uncertain|possibly|approximately|circa|Old Style|New Style|Julian|Gregorian|baptised|baptized)\b/iu.test(original)) continue;
    const opening = original.match(/^([^()]{1,180})\(([^()]*)\)\s+((?:is|was)\s+.+)$/u);
    if (!opening || !human.test(opening[3])) continue;
    // Honorifics and source-spelled middle names may precede the same surname.
    // Require identical first/surname tokens and each title middle name/initial
    // in order. Do not admit a different first name, surname or named relative.
    const words = text => normalize(text).replace(/^(?:sir|dame)\s+/u, "").split(" ");
    const title = words(result.title), name = words(opening[1]);
    if (title.length < 2 || name.length < 2 || title[0] !== name[0] || title.at(-1) !== name.at(-1)) continue;
    let middleIndex = 1;
    let matchedName = true;
    for (const token of title.slice(1, -1)) {
      let found = false;
      while (middleIndex < name.length - 1) {
        const actual = name[middleIndex++];
        if (token === actual || (/^\p{L}\.$/u.test(token) && actual.startsWith(token[0]))) { found = true; break; }
      }
      if (!found) { matchedName = false; break; }
    }
    if (!matchedName) continue;
    const match = opening[2].trim().match(born);
    if (!match) continue;
    const span = match[1], yearOnly = /^\d{4}$/u.test(span);
    let year, day = null, m = null;
    if (yearOnly) year = Number(span);
    else {
      const dayFirst = span.match(/^(\d{1,2})\s+(\p{L}+)\s+(\d{4})$/u);
      const monthFirst = span.match(/^(\p{L}+)\s+(\d{1,2}),?\s+(\d{4})$/u);
      year = Number(dayFirst?.[3] || monthFirst?.[3]);
      day = Number(dayFirst?.[1] || monthFirst?.[2]);
      m = months.indexOf(dayFirst?.[2] || monthFirst?.[1]);
    }
    const stamp = new Date(Date.UTC(year, yearOnly ? 0 : m, yearOnly ? 1 : day));
    if (!Number.isFinite(stamp.getTime()) || stamp.getUTCFullYear() !== year ||
        (!yearOnly && (m < 0 || stamp.getUTCMonth() !== m || stamp.getUTCDate() !== day)) || stamp.getTime() > Date.now()) continue;
    const text = `${result.title} was born ${yearOnly ? "in" : "on"} ${span}.`;
    if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
    return { text, original, date_span: span, event: "birth",
      precision: yearOnly ? "source_stated_year_only" : "source_stated_calendar_date",
      identity_evidence: { requested: requested.subject, title: result.title, opening_name: opening[1].trim(), short_description: result.short_description },
      transformation: "identity_matched_opening_born_clause", source_url: result.url,
      revision_url: result.revision_url, rank: result.rank,
      scope: "Birth date explicitly stated in the matched biography's opening born clause; year-only sources retain year precision. No missing day/month, calendar, timezone, living status or death date inferred." };
  }
  return null;
}

function plainBrief(results, query) {
  const evidence = briefEvidence(results, query);
  if (evidence) return evidence.text;
  if (!results.length) return "Wikipedia returned no source pages for this search.";
  const sentence = `The top Wikipedia source is ${results[0].title}.`;
  return Array.from(sentence).length <= 80 ? sentence : `Wikipedia returned ${results.length} source pages for this search.`;
}

function revisionAnswer(page, input, sourceUrl) {
  const rev = page.revisions[0];
  if (rev.revid !== input.revision) return failure("revision_mismatch", "Wikipedia did not return the requested revision.", input.query);
  if ((input.revisionTitles || [input.revisionTitle]).filter(Boolean)
      .some(title => titleKey(title) !== titleKey(page.title))) {
    return failure("revision_title_mismatch", "That revision belongs to a different Wikipedia page than the one requested.", input.query);
  }
  const revisionUrl = `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(page.title)}&oldid=${rev.revid}`;
  const wanted = [];
  if (/\b(timestamp|edited|editing|time|date)\b/iu.test(input.query)) wanted.push(`Edited at ${rev.timestamp} (UTC)`);
  if (/\bparent\b/iu.test(input.query)) wanted.push(`Parent revision id: ${rev.parentid}`);
  if (/\b(size|bytes?|length)\b/iu.test(input.query)) wanted.push(`Revision text size: ${rev.size} bytes`);
  if (!wanted.length) wanted.push(`Edited at ${rev.timestamp} (UTC)`, `Parent revision id: ${rev.parentid}`, `Revision text size: ${rev.size} bytes`);
  let brief;
  if (wanted.length === 1) {
    brief = wanted[0].startsWith("Edited") ? `That revision was edited at ${rev.timestamp}.` :
      wanted[0].startsWith("Parent") ? `The parent revision is ${rev.parentid}.` : `The revision text is ${rev.size} bytes.`;
  } else {
    brief = `Edited ${rev.timestamp}; parent ${rev.parentid}; size ${rev.size} bytes.`;
  }
  if (Array.from(brief).length > 80) brief = "The requested Wikipedia revision metadata was retrieved.";
  const answer = `${page.title}, oldid=${rev.revid}: ${wanted.join("; ")}.\nSource: ${revisionUrl}\nThe size is revision wikitext bytes, not rendered article or HTTP response size.`;
  return { intent: INTENT, status: "ok", query: input.query, search_query: input.search,
    answer, brief, summary: brief, sources: [revisionUrl], mode: "exact_revision",
    results: [{ title: page.title, url: page.fullurl, page_id: page.pageid, rank: 1,
      revision_id: rev.revid, parent_revision_id: rev.parentid, size_bytes: rev.size,
      revision_url: revisionUrl, edited_at: rev.timestamp,
      attribution: `Wikipedia contributors, ${page.fullurl}`, licence: LICENCE }],
    result_count: 1, confidence: 0.75, source: "English Wikipedia MediaWiki Action API",
    source_url: sourceUrl, as_of: new Date().toISOString(),
    licence: { name: "CC BY-SA 4.0", url: LICENCE, applies_to: "Wikipedia text, not Worker code; this result uses factual revision metadata only." },
    attribution: "Wikipedia contributors, credited through the exact edition and its history.",
    changes: "Revision metadata formatted directly; no generated factual text.",
    limits: "English Wikipedia only; the exact requested edition, not the latest page." };
}

function pageMetadataAnswer(pages, input, sourceUrl, requestedPages) {
  const timestamp = /\b(?:timestamp|edited|editing|time|date)\b/iu.test(input.query);
  const parent = /\bparent\b/iu.test(input.query);
  const size = /\b(?:size|bytes?|length)\b/iu.test(input.query);
  const results = pages.map(page => {
    const rev = page.revisions[0];
    return { title: page.title, url: page.fullurl, page_id: page.pageid, rank: page.index,
      revision_id: rev.revid, parent_revision_id: rev.parentid, size_bytes: rev.size,
      revision_url: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(page.title)}&oldid=${rev.revid}`,
      edited_at: rev.timestamp, attribution: `Wikipedia contributors, ${page.fullurl}`, licence: LICENCE };
  });
  const paragraphs = results.map(result => {
    const values = [];
    if (timestamp) values.push(`Latest returned revision edited at ${result.edited_at} (UTC)`);
    if (parent) values.push(`Parent revision id: ${result.parent_revision_id}`);
    if (size) values.push(`Revision text size: ${result.size_bytes} bytes`);
    if (!values.length) values.push(`Latest returned revision id: ${result.revision_id}`);
    return `[${result.rank}] ${result.title}: ${values.join("; ")}.\nSource: ${result.revision_url}`;
  });
  const lead = results[0];
  let brief = "The requested current Wikipedia revision metadata was retrieved.";
  if (results.length === 1 && [timestamp,parent,size].filter(Boolean).length === 1) {
    brief = timestamp ? `The latest returned revision was edited at ${lead.edited_at}.` :
      parent ? `The current parent revision is ${lead.parent_revision_id}.` : `The current revision text is ${lead.size_bytes} bytes.`;
  } else if (results.length === 1 && !timestamp && !parent && !size) {
    brief = `The latest returned revision id is ${lead.revision_id}.`;
  }
  return { intent: INTENT, status: "ok", query: input.query, search_query: input.search,
    answer: paragraphs.join("\n\n") + "\nEdit timestamps are not publication dates. Size is wikitext bytes, not rendered or HTTP response bytes.",
    brief, summary: brief, sources: results.map(result=>result.revision_url),
    mode: "current_revision_metadata", results, result_count: results.length,
    requested_pages: requestedPages, confidence: 0.75,
    source: "English Wikipedia MediaWiki Action API", source_url: sourceUrl, as_of: new Date().toISOString(),
    timestamp_scope: "edited_at is the source-returned revision edit time; as_of is retrieval time. Neither is an independently verified publication date.",
    licence: {name:"CC BY-SA 4.0",url:LICENCE,applies_to:"Wikipedia text; this response formats factual revision metadata only."},
    attribution: "Wikipedia contributors, credited through each exact edition and its history.",
    changes: "Current revision metadata formatted directly from the API; no article text or generated facts.",
    limits: "English Wikipedia only; latest edition returned by the public API, not guaranteed uncached or a publication timestamp." };
}

function acronymBriefEvidence(results, acronym) {
  if (!acronym) return null;
  const lead = results[0];
  if (!lead || lead.disambiguation) return null;
  const first = completeSentences(lead.excerpt)[0] || "";
  if (/\b(?:not|never|formerly|disputed|may|might|could)\b/iu.test(first)) return null;
  const escaped = acronym.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // The opening source definition must explicitly name this exact uppercase
  // acronym. A matching title, overlapping words or an incidental occurrence
  // is insufficient. Preserve the entire expansion, without word substitution.
  const phrase = "([\\p{L}][\\p{L}\\p{M}\\p{N} ,’'-]{1,100}?)";
  const match = first.match(new RegExp(`^(?:The\\s+|An?\\s+)?${phrase}\\s*\\(${escaped}(?:;\\s*)?\\)(?:\\s+(?:is|are|was|were)\\b|,\\s+colloquially known as [^,;.!?]{1,64},\\s+(?:is|are)\\b)`, "u"));
  const reverse = first.match(new RegExp(`^${escaped}\\s*\\(${phrase}\\)\\s+(?:is|are|was|were)\\b`, "u"));
  if (!match && !reverse) return null;
  const expansion = (match || reverse)[1];
  const text = `${acronym} stands for ${expansion}.`;
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) return null;
  return { text, original: first, expansion_span: expansion, acronym_span: acronym,
    transformation: "opening_definition_acronym_expansion", source_url: lead.url,
    revision_url: lead.revision_url, scope: "Expansion explicitly attached to this acronym in the opening source definition; not all possible meanings." };
}

function atomicNumberBriefEvidence(results, requested) {
  if (!requested) return null;
  const identity = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  for (const result of results) {
    if (result.disambiguation || identity(result.title) !== identity(requested.subject)) continue;
    const original = completeSentences(result.excerpt)[0] || "";
    const title = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
    // The matched article must actually define this named chemical element.
    // A number elsewhere in a paragraph, isotope mass or another element's
    // number never establishes the requested property.
    if (!new RegExp(`^${title}(?=\\s|\\()`, "iu").test(original) ||
        !/\bis\s+(?:a|an)\s+chemical\s+element\b/iu.test(original) ||
        /\b(?:not|never|uncertain|disputed|possibly|approximately|may|might|could|formerly)\b/iu.test(original)) continue;
    const matches = [...original.matchAll(/\batomic\s+number\s+(?:(?:of|is)\s+)?([1-9]\d{0,2})(?![\p{L}\p{N}]|\.\d)/giu)];
    if (matches.length !== 1) continue;
    const value = Number(matches[0][1]);
    if (value > 118) continue;
    const text = `${result.title} has atomic number ${value}.`;
    if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
    return { text, original, atomic_number: value, property_span: matches[0][0],
      transformation: "identity_matched_opening_atomic_number", source_url: result.url,
      revision_url: result.revision_url, rank: result.rank,
      identity_evidence: { requested: requested.subject, title: result.title },
      scope: "Atomic number explicitly stated in the opening definition of the requested chemical element; no isotope mass, symbolic alias or number inferred." };
  }
  return null;
}

function chemicalSymbolBriefEvidence(results, requested) {
  if (!requested || results.length !== 1) return null;
  const result = results[0];
  const identity = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  if (result.disambiguation || identity(result.title) !== identity(requested.subject)) return null;
  const first = completeSentences(result.excerpt)[0] || "";
  const title = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // Only the matched element's complete, named opening definition. Neither a
  // redirect alone nor an incidental symbol elsewhere proves this property.
  if (!new RegExp(`^${title}(?=\\s|\\()`, "iu").test(first) ||
      !/\bis\s+(?:a|an)\s+chemical\s+element\b/iu.test(first) ||
      /\b(?:not|never|uncertain|disputed|possibly|approximately|may|might|could|formerly|previously|proposed)\b/iu.test(first)) return null;
  const matches = [...first.matchAll(/\bis\s+(?:a|an)\s+chemical\s+element(?:\s+with(?:\s+the)?\s+(?:chemical\s+)?symbol\s+|;\s+it\s+has(?:\s+the)?\s+(?:chemical\s+)?symbol\s+|;\s+its\s+(?:chemical\s+)?symbol\s+is\s+)([A-Z][a-z]?)(?=$|[\s,;.])/gu)];
  if (matches.length !== 1 || (first.match(/\bsymbol\b/giu) || []).length !== 1) return null;
  const symbol = matches[0][1];
  const text = `${result.title} has chemical symbol ${symbol}.`;
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) return null;
  return { text, original: first, symbol_span: symbol, property_span: matches[0][0],
    transformation: "identity_matched_opening_chemical_symbol", source_url: result.url,
    revision_url: result.revision_url, rank: result.rank,
    identity_evidence: { requested: requested.subject, title: result.title },
    scope: "Chemical symbol stated in the exact named element's complete opening definition; not an ion, isotope, compound, alias or historical-symbol inference." };
}

function chemicalFormulaBriefEvidence(results, requested) {
  if (!requested || results.length !== 1) return null;
  const result = results[0];
  const identity = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  if (result.disambiguation || identity(result.title) !== identity(requested.subject)) return null;
  const original = completeSentences(result.excerpt)[0] || "";
  const title = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // The complete opening definition must name the exact requested substance
  // and define it as a compound/acid. No incidental formula, redirect-only
  // identity, elemental symbol, variable composition or mixture is inferred.
  if (!new RegExp(`^${title}(?=\\s|,|\\()`, "iu").test(original) ||
      !/\bis\s+(?:a|an)\s+(?:(?:inorganic|organic|ionic|chemical|mineral)\s+){0,3}(?:compound|acid)\b/iu.test(original) ||
      /\b(?:not|never|only|unless|if|uncertain|disputed|possibly|approximately|may|might|could|formerly|previously|proposed|empirical|structural|variable|mixture|solution)\b/iu.test(original) ||
      (original.match(/\bformula\b/giu) || []).length !== 1) return null;
  // A complete simple source formula only. Parenthesized groups, charge,
  // isotope notation, hydrate separators and partial tokens stay unadapted.
  const matches = [...original.matchAll(/\b(?:with(?:\s+the)?|that\s+has\s+the)\s+((?:(?:chemical|molecular)\s+)?formula)\s+((?:[A-Z][a-z]?[0-9₀-₉]*)+)(?=[.,;](?:\s|$)|\s+\([^()]+\)(?:[.,;](?:\s|$)))/gu)];
  if (matches.length !== 1) return null;
  const formula = matches[0][2];
  const text = `${result.title} has chemical formula ${formula}.`;
  if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) return null;
  return { text, original, formula_span: formula, property_span: matches[0][0],
    source_property: matches[0][1], transformation: "identity_matched_opening_chemical_formula",
    source_url: result.url, revision_url: result.revision_url, rank: result.rank,
    identity_evidence: { requested: requested.subject, title: result.title },
    scope: "Simple chemical/molecular formula explicitly stated in the exact named compound's complete opening definition; original symbol case, order and subscripts retained. No molecular/empirical conversion, hydrate, charge, isotope or composition inference." };
}

function locationBriefEvidence(results, requested) {
  if (!requested || results.length !== 1) return null;
  const result = results[0];
  const identity = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  if (result.disambiguation || identity(result.title) !== identity(requested.subject)) return null;
  const original = result.excerpt.split(/\n+/u).find(p => p.trim())?.trim() || "";
  if (!original || original.length > 12000) return null;
  // Parenthetical pronunciation/translation metadata is removed only from
  // the parsing view. The entire unmodified named opening paragraph is quoted.
  let view = original;
  for (let i = 0; i < 4; i++) view = view.replace(/\([^()]*\)/gu, "");
  if (/[()]/u.test(view)) return null;
  view = view.replace(/\s+/gu, " ").trim();
  const title = result.title.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  if (!new RegExp(`^(?:The\\s+)?${title}\\s+is\\s+`, "iu").test(view)) return null;
  const sentences = completeSentences(view);
  const first = sentences[0] || "";
  // An incidental chemical group, fictional setting, organization's office,
  // replica's prototype or historical location is not a physical feature's
  // location. Ambiguous introductions stay explicitly unverified.
  const prefix = first.match(new RegExp(`^(?:The\\s+)?${title}\\s+is\\s+`, "iu"))?.[0];
  if (!prefix) return null;
  const type = first.slice(prefix.length).match(/\b(?:mountain|tower|mausoleum|reef|canyon|structure|citadel|lake|building|city|village|town|island|river|monument|park)\b/iu);
  if (type) type.index += prefix.length;
  if (!type || /\b(?:not|never|only|unless|if|uncertain|disputed|possibly|may|might|could|formerly|previously|proposed|planned|fictional|imaginary|replica|copy|model)\b/iu.test(view)) return null;
  const definition = first.slice(0, type.index);
  if (!new RegExp(`^(?:The\\s+)?${title}\\s+is\\s+(?:a|an|the)\\s+(?:[^,;.!?]+\\s+)?$`, "iu").test(definition) ||
      /\b(?:in|on|of|by|with|and|which|that)\b/iu.test(definition.replace(new RegExp(`^(?:The\\s+)?${title}\\s+is\\s+`, "iu"), ""))) return null;
  const candidates = [];
  // Only complete terminal spatial spans in the named opening definition.
  // Keep all regions, conjunctions, distances and altitude qualifiers intact.
  const suffix = first.slice(type.index + type[0].length);
  const spans = [...suffix.matchAll(/\b(?:located\s+|situated\s+)?(?:in|on)\s+[^.!?]+\.$/giu)];
  for (const match of spans) {
    const relation = match[0];
    if (!/\p{Lu}/u.test(relation) || /\b(?:Earth|sea level|world)\b/iu.test(relation)) continue;
    const text = `${result.title} is ${relation}`;
    candidates.push({text, relation_span: relation, parsing_sentence: first});
  }
  // A directly adjacent "It" or named-feature sentence can locate the feature
  // introduced by the first sentence, never a pronoun in another paragraph.
  const second = sentences[1] || "";
  const adjacent = new RegExp(`^(?:It|The\\s+${type[0]})\\s+(?:is\\s+(?:located|situated)\\s+(?:in|on)|lies\\s+(?:in|on))\\b`, "iu").test(second);
  if (adjacent) {
    candidates.push({text: second, relation_span: second, parsing_sentence: second});
    const relation = second.match(/\s(?:is\s+(?:located|situated)|lies)\s+(?:in|on)\s+[^.!?]+\.$/iu)?.[0]?.trim();
    if (relation) candidates.push({text: `${result.title} ${relation}`, relation_span: relation, parsing_sentence: second});
    const border = second.match(/\band\s+(marks\s+(?:part\s+of\s+)?the\s+[^.!?]+\bborder\b[^.!?]*\.)$/iu)?.[1];
    if (border) candidates.push({text: `${result.title} ${border}`, relation_span: border, parsing_sentence: second});
  }
  if (!candidates.length && !adjacent) return null;
  // When a complete paragraph span is too long, a fetched physical-feature
  // description may state a coarser location in full. Require every geographic
  // word in that span to occur in the same named opening paragraph. No alias,
  // country abbreviation or omitted qualifier is inferred to force agreement.
  const description = result.short_description || "";
  const described = description.match(/\b(?:mountain|tower|mausoleum|reef|canyon|structure|citadel|lake|building|city|village|town|island|river|monument|park)(?:\s+system)?\s+((?:in|on)\s+\p{Lu}[\p{L}\p{M}\s,'’-]+)$/u);
  if (described && !/\b(?:not|never|only|unless|if|uncertain|disputed|possibly|may|might|could|formerly|previously|fictional|imaginary|replica|copy|model)\b/iu.test(description)) {
    const relation = described[1];
    const geoWords = relation.replace(/^(?:in|on)\s+/u, "").match(/[\p{L}\p{M}'’-]+/gu) || [];
    const words = new Set(view.toLocaleLowerCase("en").match(/[\p{L}\p{M}'’-]+/gu));
    if (geoWords.length && geoWords.every(word => words.has(word.toLocaleLowerCase("en")))) {
      candidates.push({text: `${result.title} is ${relation}.`, relation_span: relation,
        parsing_sentence: description, original_description: description,
        brief_scope: "Complete, coarser location stated in the fetched physical-feature description and consistent with every place word in the opening paragraph; detailed paragraph location remains quoted."});
    }
  }
  const selected = candidates.find(c => Array.from(c.text).length <= 80 && utf8(c.text) <= MAX_BYTES);
  const fallback = `Wikipedia locates ${result.title}; see the quoted source.`;
  const text = selected?.text || (Array.from(fallback).length <= 80 && utf8(fallback) <= MAX_BYTES ? fallback : "Wikipedia states the location; see the quoted source.");
  return {text, original, ...(selected || {}),
    transformation: "identity_matched_opening_location", source_url: result.url,
    revision_url: result.revision_url, rank: result.rank,
    identity_evidence: {requested: requested.subject, title: result.title},
    direct_brief: Boolean(selected),
    scope: "Location in the exact named physical feature's opening paragraph. Parenthetical metadata is omitted only from parsing/brief; original full paragraph is quoted. Long spatial spans are never cropped or simplified to fit the brief."};
}

function capitalPageResolution(data, requested, requestedPages) {
  // Only the publisher's fetched, whole-page mapping establishes a lookup alias.
  // A section redirect can name a historical entity or a related concept; it
  // must never turn that request into a present-country capital claim.
  if (!requested || requestedPages?.length !== 1 ||
      titleKey(requestedPages[0].requested_title) !== titleKey(requested.subject)) return null;
  const mappings = [...(data.query?.normalized || []), ...(data.query?.redirects || [])];
  if (mappings.length > 32) return null;
  let title = requested.subject;
  const visited = new Set();
  const steps = [];
  while (!visited.has(titleKey(title))) {
    visited.add(titleKey(title));
    const edges = mappings.filter(row => typeof row.from === "string" &&
      typeof row.to === "string" && titleKey(row.from) === titleKey(title) &&
      titleKey(row.to) !== titleKey(title));
    if (!edges.length) break;
    if (edges.length !== 1 || edges[0].tofragment) return null;
    const { from, to } = edges[0];
    steps.push({ from, to });
    title = to;
    if (visited.has(titleKey(title))) return null;
  }
  if (!steps.length || titleKey(title) !== titleKey(requestedPages[0].resolved_title)) return null;
  return { requested: requested.subject, resolved_title: requestedPages[0].resolved_title,
    page_id: requestedPages[0].page_id, source_url: requestedPages[0].source_url, steps,
    scope: "Fetched whole-page discovery mapping, not an inferred official name, historical identity, section alias or capital fact." };
}

function capitalBriefEvidence(results, requested, resolution = null) {
  if (!requested || results.length !== 1) return null;
  const result = results[0];
  const identity = text => text.normalize("NFC").toLocaleLowerCase("en").replace(/\s+/gu, " ").trim();
  const mappedIdentity = resolution && resolution.requested === requested.subject &&
    titleKey(resolution.resolved_title) === titleKey(result.title) &&
    resolution.page_id === result.page_id && resolution.source_url === result.url;
  if (result.disambiguation || (identity(result.title) !== identity(requested.subject) && !mappedIdentity)) return null;
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const title = escape(result.title);
  const opening = completeSentences(result.excerpt)[0] || "";
  if (!new RegExp(`^${title}(?=\\s|,|\\()`, "iu").test(opening) || !/\bis\b[^.!?]*\bcountry\b/iu.test(opening)) return null;
  const namesPage = new RegExp(`^${title}(?=\\s|,)`, "iu");
  // Parse only named-country paragraphs. Pronouns are not resolved from a
  // historical section or another entity's paragraph. Retain full context.
  const name = "([\\p{Lu}][\\p{L}\\p{M}'’.-]*(?:\\s+[\\p{Lu}][\\p{L}\\p{M}'’.-]*)*)";
  const owner = `(?:Its|The (?:nation|country)['’]s|${title}['’]s)`;
  const descriptors = "(?:(?:, | and )(?:largest city|most populous city|main cultural and economic cent(?:re|er)))*";
  const forward = new RegExp(`^${owner} capital${descriptors} is ${name}(?=[,;.](?:\\s|$)| and its\\b)`, "u");
  const reverse = new RegExp(`^${name} is (?:the capital of ${title}(?=[;,.](?:\\s|$))|the (?:nation|country)['’]s capital(?=[,;.](?:\\s|$)| and largest city[.!]))`, "u");
  const hosted = new RegExp(`^${title} is a federation[^.!?]*Federal District, which hosts the capital, ${name}\\.$`, "u");
  const candidates = [];
  for (const paragraph of result.excerpt.split(/\n+/u)) {
    if (!namesPage.test(paragraph.trim())) continue;
    for (const original of completeSentences(paragraph)) {
      // No change to source-stated qualifications, dual capitals or uncertainty.
      if (/\b(?:not|never|former|formerly|historical|previous|previously|proposed|planned|may|might|could|disputed|uncertain|approximately)\b/iu.test(original)) continue;
      if ((original.match(/\bcapital\b/giu) || []).length > 1) {
        if (/\badministrative capital\b/iu.test(original) && /\blegislative capital\b/iu.test(original)) {
          const text = `${result.title} has multiple capital roles; see the quoted source.`;
          if (Array.from(text).length <= 80 && utf8(text) <= MAX_BYTES) return { text, original,
            transformation: "source_stated_multiple_capital_roles", source_url: result.url,
            revision_url: result.revision_url, rank: result.rank,
            scope: "The entire source-stated role sentence is quoted; no single unqualified capital or disputed judicial role is inferred." };
        }
        continue;
      }
      const match = original.match(forward) || original.match(reverse) || original.match(hosted);
      if (!match) continue;
      const city = match[1];
      const text = `${city} is the capital of ${result.title}.`;
      if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
      candidates.push({ text, original, city_span: city, relation_span: match[0],
        context: paragraph.trim(), identity_evidence: { requested: requested.subject, title: result.title, opening_sentence: opening,
          ...(mappedIdentity ? { resolution } : {}) },
        transformation: "identity_matched_source_capital_relation", source_url: result.url,
        revision_url: result.revision_url, rank: result.rank,
        scope: "Present-tense capital relation explicitly stated in the matched country's named introductory paragraph; no historical, compound or qualified capital inferred." });
    }
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function authorBriefEvidence(results, query) {
  // Whole, single-work natural-language requests only. The work name remains
  // literal: no articles, editions, qualifiers or words are silently removed.
  const requested = query.match(/^who\s+wrote\s+(.+?)\??$/iu)?.[1]?.trim();
  if (!requested || /["':?!=|<>]/u.test(requested) ||
      /\b(?:not|never|if|unless|according|possibly|approximately)\b/iu.test(requested)) return null;
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  for (const result of results) {
    if (result.disambiguation || titleKey(requested) !== titleKey(result.title)) continue;
    const description = result.short_description || "";
    // Only a complete source-stated literary-work description, not a film's
    // screenwriter, an editor, an adaptation or a merely attributed authorship.
    if (/\b(?:not|never|attributed|disputed|uncertain|possibly|adaptation)\b/iu.test(description)) continue;
    const relation = description.match(/^(?:\d{4}\s+)?(?:[\p{L}'’-]+\s+){0,8}(?:novel|novella|book|play|poem)\s+by\s+(.+)$/u);
    const author = relation?.[1];
    // A full source name is retained, including initials, diacritics and hyphens.
    // Multiple-author conjunctions and parenthetical/uncertain names stay on
    // ordinary contextual retrieval rather than being collapsed into one name.
    if (!author || !/^(?:\p{Lu}[\p{L}\p{M}'’.-]*\s+){1,5}\p{Lu}[\p{L}\p{M}'’.-]*$/u.test(author)) continue;
    const original = completeSentences(result.excerpt)[0] || "";
    if (!new RegExp(`^${escape(result.title)}(?=[\\s;(])`, "u").test(original) ||
        /\b(?:not|never|if|unless|may|might|could|attributed|disputed|uncertain|possibly)\b/iu.test(original)) continue;
    // Cross-check the metadata's exact name in this page's opening authorship
    // relation. A mention elsewhere or after "illustrated by" is insufficient.
    const statement = new RegExp(`\\bis\\s+(?:a|an)\\s+[^.!?]{0,100}?\\b(?:novel|novella|book|play|poem)\\s+(?:(?:written\\s+|published\\s+in\\s+\\d{4}\\s+))?by\\s+(?:the\\s+)?(?:[\\p{L}-]+\\s+)?(?:(?:author|writer|novelist|playwright|poet)\\s+)?${escape(author)}(?=$|[\\s.,;])`, "u");
    const match = original.match(statement);
    if (!match) continue;
    const text = `${result.title} was written by ${author}.`;
    if (Array.from(text).length > 80 || utf8(text) > MAX_BYTES) continue;
    return { text, original, original_description: description, author_span: author,
      relation_span: match[0], transformation: "identity_matched_source_author_relation",
      source_url: result.url, revision_url: result.revision_url, rank: result.rank,
      identity_evidence: { requested, title: result.title },
      scope: "Authorship name agrees between the matched page's complete literary-work description and opening relation. Not an edition, translator, illustrator, screenwriter or disputed-authorship inference." };
  }
  return null;
}

function sourceAnswer(data, input, sourceUrl) {
  let pages = data.query?.pages;
  if (pages !== undefined && !Array.isArray(pages)) throw new Error("upstream_shape");
  if (pages === undefined && data.batchcomplete !== true) throw new Error("upstream_shape");
  if ((pages?.length || 0) > (input.revision ? 1 : 3)) throw new Error("upstream_shape");
  const orderedTitles = input.comparisonTitles || input.exactTitles;
  let requestedPages = null;
  if (orderedTitles && !input.revision && pages) {
    const mappings = [...(data.query?.normalized || []), ...(data.query?.redirects || [])];
    const resolved = orderedTitles.map(title => {
      const visited = new Set();
      while (!visited.has(titleKey(title))) {
        visited.add(titleKey(title));
        // A spelling-only normalized row must not mask a real redirect whose
        // from-title has the same key. Follow only fetched non-identity edges.
        const mapped = mappings.find(row => titleKey(row.from) === titleKey(title) &&
          titleKey(row.to) !== titleKey(title))?.to;
        if (!mapped) break;
        title = mapped;
      }
      return title;
    });
    if (pages.some(page => page.missing || !resolved.some(title => titleKey(title) === titleKey(page.title))) ||
        resolved.some(title => !pages.some(page => titleKey(page.title) === titleKey(title)))) {
      return failure(input.comparisonTitles ? "comparison_source_missing" : "exact_page_missing",
        "Wikipedia did not expose every explicitly requested page; no substitute was inferred.", input.query);
    }
    // MediaWiki returns one record per canonical page. Assign contiguous source
    // numbers after alias collapse, while retaining the first requested order.
    const orderedPages = pages.slice().sort((a, b) =>
      resolved.findIndex(title => titleKey(title) === titleKey(a.title)) -
      resolved.findIndex(title => titleKey(title) === titleKey(b.title)));
    pages = orderedPages.map((page, index) => ({ ...page, index: index + 1 }));
    requestedPages = orderedTitles.map((title, index) => {
      const page = pages.find(page => titleKey(page.title) === titleKey(resolved[index]));
      return { requested_title: title, resolved_title: page.title, source_index: page.index,
        source_url: page.fullurl, page_id: page.pageid };
    });
  }
  if ((pages || []).some(page => !validPage(page, Boolean(input.revision || input.metadata)))) {
    return failure("incomplete_source", "Wikipedia returned an incomplete source record, so no answer was extracted.", input.query);
  }
  if (input.revision) {
    if (!pages?.length || data.query?.badrevids) return failure("revision_not_found", "Wikipedia did not expose that revision; no metadata was inferred.", input.query);
    return revisionAnswer(pages[0], input, sourceUrl);
  }
  if (input.metadata) {
    if (!pages?.length) return failure("exact_page_missing", "Wikipedia did not expose the requested page metadata.", input.query);
    return pageMetadataAnswer(pages, input, sourceUrl, requestedPages);
  }
  // Equivalent whole "How ... differ" forms ask for a comparison, not a
  // mechanism. Use the established difference wording for source selection as
  // well as the brief; keep the caller's query verbatim in the response.
  const selectionQuery = input.capitalCity ? input.capitalCity.canonical_query : input.authorship ? input.authorship.canonical_query : input.comparisonTitles && /^how\s+(?:do|does)\b/iu.test(input.query) ?
    `What is the difference between ${input.comparisonTitles.join(" and ")}?` : input.query;
  const results = (pages || []).slice().sort((a, b) => a.index - b.index).map(page => ({
    title: page.title, url: page.fullurl, page_id: page.pageid, rank: page.index,
    revision_id: page.revisions[0].revid, parent_revision_id: page.revisions[0].parentid,
    size_bytes: page.revisions[0].size,
    revision_url: `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(page.title)}&oldid=${page.revisions[0].revid}`,
    edited_at: page.revisions[0].timestamp, excerpt: page.extract,
    short_description: typeof page.pageprops?.["wikibase-shortdesc"] === "string" ? page.pageprops["wikibase-shortdesc"] : null,
    disambiguation: Object.hasOwn(page.pageprops || {}, "disambiguation"),
    selected_sentences: selectedSentences(page.extract, selectionQuery), licence: LICENCE,
    attribution: `Wikipedia contributors, ${page.fullurl}`,
    changes: "Complete intro sentences selected verbatim; no generated factual text."
  }));
  const recency = /\b(latest|today|breaking|recent|news)\b/iu.test(input.query);
  const expansionRequest = /^what\s+does\s+.+?\s+stand\s+for\b/iu.test(input.query) ||
    Boolean(input.acronym && /^what\s+does\s+\S+\s+mean\??$/iu.test(input.query));
  const biographicalRequest = biographyRequest(input.query);
  const capitalQuestion = /^what\s+(?:is|was|are|were)\s+(?:the\s+)?capitals?\s+of\b/iu.test(selectionQuery);
  const authorEvidence = recency ? null : authorBriefEvidence(results, selectionQuery);
  const locationEvidence = recency ? null : locationBriefEvidence(results, input.location);
  // A directly matched work's opening authorship outranks an adaptation's
  // incidental "written by" sentence or a later criticism of the actual book.
  const focus = locationEvidence ? {original: locationEvidence.original,
    title: locationEvidence.identity_evidence.title, source_url: locationEvidence.source_url,
    revision_url: locationEvidence.revision_url, rank: locationEvidence.rank,
    transformation: "verbatim_identity_matched_location_paragraph"} : authorEvidence ? { original: authorEvidence.original,
    title: authorEvidence.identity_evidence.title, source_url: authorEvidence.source_url,
    revision_url: authorEvidence.revision_url, rank: authorEvidence.rank,
    transformation: "verbatim_identity_matched_authorship_sentence" } : focusEvidence(results, selectionQuery);
  const briefResults = questionKind(selectionQuery) === "creator" && focus ?
    [results.find(result => result.url === focus.source_url)] : results;
  const comparison = recency ? null : comparisonEvidence(results, input.comparisonTitles);
  // Reuse the existing source-derived comparison brief rules for equivalent
  // request syntax. This changes a request form, never a source fact or label.
  const evidenceQuery = input.comparisonTitles && !/\bdifference\s+between\b/iu.test(input.query) ?
    `What is the difference between ${input.comparisonTitles.join(" and ")}?` :
    input.definition ? `What is ${input.definition.subject}?` : selectionQuery;
  const existingEvidence = recency ? null : briefEvidence(briefResults, evidenceQuery);
  const purposeEvidence = recency ? null : purposeBriefEvidence(results, input.purpose, existingEvidence);
  const capitalResolution = capitalQuestion ? capitalPageResolution(data, input.capital, requestedPages) : null;
   const evidence = input.elevation ? elevationEvidence(results, input.elevation) : purposeEvidence || locationEvidence || authorEvidence || (input.purpose ? null : input.location ? null : capitalQuestion ? capitalBriefEvidence(results, input.capital, capitalResolution) :
    input.atomicNumber ? atomicNumberBriefEvidence(results, input.atomicNumber) :
    input.chemicalSymbol ? chemicalSymbolBriefEvidence(results, input.chemicalSymbol) :
    input.chemicalFormula ? chemicalFormulaBriefEvidence(results, input.chemicalFormula) :
    expansionRequest ? acronymBriefEvidence(results, input.acronym) :
    biographicalRequest ? biographyBriefEvidence(results, input.query) :
    existingEvidence?.transformation === "two_source_temporal_descriptors" ? existingEvidence :
    comparisonBriefEvidence(results, comparison) || existingEvidence);
  const officialSite = /\bofficial\s+(?:website|site)\b/iu.test(input.query);
   const brief = input.elevation ? evidence?.text || "The source did not verify a summit elevation above sea level." :
     capitalQuestion ? evidence?.text || "The requested capital was not verified from these sources." :
    input.location ? evidence?.text || "The requested location was not verified from these sources." :
    input.atomicNumber ? evidence?.text || "The requested atomic number was not verified from these sources." :
    input.chemicalSymbol ? evidence?.text || "The requested chemical symbol was not verified from these sources." :
    input.chemicalFormula ? evidence?.text || "The requested chemical formula was not verified from these sources." :
    expansionRequest ? evidence?.text || "The requested acronym expansion was not verified from these sources." :
    biographicalRequest ? evidence?.text || "The requested biographical date was not verified from these sources." :
    recency ? "These are Wikipedia background sources, not verified latest news." :
    officialSite ? "An official website was not verified from these article introductions." : evidence?.text || plainBrief(results, evidenceQuery);
  let answer = results.length ? results.map((result, i) =>
    `[${i + 1}] ${result.title}\n${quotedSelection(result)}\nSource: ${result.url}\nRevision: ${result.revision_url}`).join("\n\n") : "Wikipedia returned no source pages for this search.";
  if (focus) answer = `Relevant Wikipedia excerpt [${focus.rank}] — ${focus.title}:\n${focus.original}\nSource: ${focus.source_url}\n\n` + answer;
   if (input.location && !locationEvidence) answer = "The requested location was not verified; this is background information, not an inferred location.\n\n" + answer;
   if (input.elevation) answer = (evidence ? `${evidence.text}\nSource: ${evidence.revision_url}` : brief) + "\n\n" + answer;
  if (authorEvidence) answer = `Source-stated authorship [${authorEvidence.rank}]:\n${authorEvidence.text}\nSource: ${authorEvidence.source_url}\nOriginal description: ${authorEvidence.original_description}\n\n` + answer;
  if (input.purpose && purposeEvidence && purposeEvidence !== existingEvidence) {
    answer = `Source-stated purpose:\n${purposeEvidence.text}\nSource: ${purposeEvidence.source_url}\nOriginal evidence: ${purposeEvidence.original}\n\n` + answer;
  }
  if (capitalQuestion) answer = evidence ?
    `Source-stated capital relation [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal relation: ${evidence.original}\n\n` + answer :
    "The requested capital was not verified; these are background sources, not an inferred historical, compound or qualified capital.\n\n" + answer;
  if (capitalResolution && evidence?.identity_evidence?.resolution) {
    answer = `Wikipedia whole-page lookup: ${capitalResolution.requested} → ${capitalResolution.resolved_title}.\nSource lookup: ${sourceUrl}\n\n` + answer;
  }
  if (input.atomicNumber) answer = evidence ?
    `Source-stated atomic number [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal definition: ${evidence.original}\n\n` + answer :
    "The requested atomic number was not verified; these are background sources, not an inferred elemental property.\n\n" + answer;
  if (input.chemicalSymbol) answer = evidence ?
    `Source-stated chemical symbol [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal definition: ${evidence.original}\n\n` + answer :
    "The requested chemical symbol was not verified; these are background sources, not an inferred elemental property.\n\n" + answer;
  if (input.chemicalFormula) answer = evidence ?
    `Source-stated chemical formula [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal definition: ${evidence.original}\n\n` + answer :
    "The requested chemical formula was not verified; these are background sources, not an inferred compound property.\n\n" + answer;
  if (expansionRequest) answer = evidence ?
    `Source-stated acronym expansion:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal definition: ${evidence.original}\n\n` + answer :
    "The requested acronym expansion was not verified; the following are background search results, not an inferred expansion.\n\n" + answer;
  if (evidence?.transformation === "subject_matched_source_launch_date") {
    answer = `Source-stated launch date [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\n\n` + answer;
  }
  if (["identity_matched_opening_lifespan_date", "identity_matched_opening_born_clause"].includes(evidence?.transformation)) {
    answer = `Source-stated biographical date [${evidence.rank}]:\n${evidence.text}\nSource: ${evidence.source_url}\nOriginal biography: ${evidence.original}\n\n` + answer;
  }
  if (biographicalRequest && !evidence) answer = "The requested biographical date was not verified; these are background sources, not an inferred date.\n\n" + answer;
  if (comparison && evidence && evidence !== existingEvidence) {
    answer = `Wikipedia comparison description:\n${evidence.text}\n` +
      `${evidence.source_url ? "Source: " + evidence.source_url : "Sources: " + results.map(r => r.url).join("; ")}\n\n` + answer;
  }
  if (recency) answer = "Wikipedia background only; latest news and publication dates were not verified.\n\n" + answer;
  if (officialSite) answer = "An official website was not verified from these article introductions.\n\n" + answer;
  return { intent: INTENT, status: results.length ? "ok" : "no_results", query: input.query,
    search_query: input.search, answer, sources: results.map(result => result.url), brief, summary: brief,
    ...(input.capitalCity ? { query_normalization: { original: input.query,
      interpreted: input.capitalCity.canonical_query, looked_up_titles: input.exactTitles,
      transformation: "Only the whole unqualified capital-city request was interpreted as What is the capital of; the complete country name is retained. Existing exact-page identity and source relation checks apply." } } : input.authorship ? { query_normalization: { original: input.query,
      interpreted: input.authorship.canonical_query, searched: input.search,
      transformation: "Only the whole unqualified authorship request was interpreted as Who wrote; the complete work name is retained in that question. Existing topic-search normalization and source checks apply." } } : {}),
    mode: input.exactTitles ? "exact_page" : "source_search", results, result_count: results.length, confidence: results.length ? 0.75 : 0,
    brief_evidence: evidence, answer_evidence: focus,
    ...(capitalResolution && evidence?.identity_evidence?.resolution ? { alias_resolution: capitalResolution } : {}),
    ...(comparison && evidence && evidence !== existingEvidence ? { comparison_evidence: { passages: comparison.passages,
      definitions: comparison.definitions, scope: "Verbatim source comparison passages or both complete introductory definitions; not a generated synthesis." } } : {}),
    ...(requestedPages ? { requested_pages: requestedPages,
      canonicalization: "MediaWiki normalized/redirect mappings and canonical fullurl; one record per returned page, preserving first request order. Exact revisions are not merged." } : {}),
    source: "English Wikipedia MediaWiki Action API", source_url: sourceUrl, as_of: new Date().toISOString(),
    licence: { name: "CC BY-SA 4.0", url: LICENCE, applies_to: "Wikipedia extracts and any adaptations of them, not Worker code." },
    attribution: "Wikipedia contributors, credited through each article and its revision history.",
    changes: "Bounded article introductions; complete contextual source sentences quoted verbatim, with [...] marking selections. Relevant question evidence precedes supporting sources. Brief adaptations retain originals in brief_evidence; source clauses and discovery relations are attributed, with no generated factual content.",
    limits: "English Wikipedia only; three results; no claim of whole-web coverage or latest-event verification." };
}

async function upstream(input) {
  if (input.publisher === "nasa") return nasaUpstream(input);
  if (Date.now() < cooldownUntil) return failure("upstream_cooldown", "Wikipedia requested a pause before the next read.", input.query);
  const url = searchUrl(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: controller.signal, redirect: "manual" });
    if (!response.ok) {
      if (response.status === 429 || response.status === 503) {
        const retry = Number(response.headers.get("retry-after"));
        cooldownUntil = Date.now() + Math.min(300000, Math.max(30000, (Number.isFinite(retry) ? retry : 30) * 1000));
      }
      await response.body?.cancel();
      return failure(`upstream_http_${response.status}`, "Wikipedia could not return source pages for this request.", input.query);
    }
    const data = await boundedJson(response, controller.signal);
    if (data.error) {
      if (["maxlag", "ratelimited"].includes(data.error.code)) cooldownUntil = Date.now() + 30000;
      return failure("upstream_api_error", "Wikipedia reported an API error, so no answer was extracted.", input.query);
    }
    if (data.warnings) return failure("upstream_warning", "Wikipedia did not accept the complete search contract.", input.query);
    const body = sourceAnswer(data, input, url);
    if (input.officialWebsite && body.status === "ok") return await websiteUpstream(data, body, input, controller.signal);
    if (input.inception && body.status === "ok") return await inceptionUpstream(data, body, input, controller.signal);
    return body;
  } catch (error) {
    const timedOut = controller.signal.aborted;
    const code = timedOut ? "upstream_timeout" : error instanceof SyntaxError ? "upstream_invalid_json" :
      error instanceof TypeError ? "upstream_network_error" :
      ["upstream_shape", "upstream_too_large", "upstream_timeout"].includes(error.message) ? error.message : "upstream_invalid_response";
    return failure(code, timedOut ? "Wikipedia did not answer within the time limit." : "Wikipedia did not return a usable source response.", input.query);
  } finally { clearTimeout(timer); }
}

const WIKIDATA_API = "https://www.wikidata.org/w/rest.php/wikibase/v1/entities/items/";
const WIKIDATA_LICENCE = "https://creativecommons.org/publicdomain/zero/1.0/";
let websiteNextReadAt = 0;
let websiteCooldownUntil = 0;

function websiteFailure(body, code) {
  return { ...body, website_status: "unverified", website_code: code,
    brief: "The official website was not verified; these are background sources.",
    summary: "The official website was not verified; these are background sources.",
    limits: body.limits + " No official website is inferred from missing, ambiguous or unusable Wikidata statements." };
}

function websiteItem(data) {
  const pages = data.query?.pages;
  if (!Array.isArray(pages) || pages.length !== 1 || pages[0].missing ||
      Object.hasOwn(pages[0].pageprops || {}, "disambiguation") ||
      !/^Q[1-9]\d*$/u.test(pages[0].pageprops?.wikibase_item || "")) return null;
  return pages[0].pageprops.wikibase_item;
}

function websiteClaims(data, item) {
  if (data.error || data.warnings || !data.claims || typeof data.claims !== "object" || Array.isArray(data.claims) ||
      Object.keys(data.claims).some(key => key !== "P856")) throw new Error("website_source_shape");
  const claims = data.claims.P856 || [];
  if (!Array.isArray(claims) || claims.length > 50 || new Set(claims.map(c=>c?.id)).size !== claims.length) throw new Error("website_source_shape");
  if (claims.some(c => !["normal", "preferred", "deprecated"].includes(c?.rank) || c.type !== "statement" ||
      typeof c.id !== "string" || !c.id.startsWith(item + "$") || c.mainsnak?.property !== "P856")) throw new Error("website_source_identity");
  // Respect the property's best rank before filtering scope. Never resurrect
  // a lower-ranked URL because the preferred statement is inconvenient.
  const best = claims.some(c=>c.rank === "preferred") ? "preferred" : "normal";
  const result = [];
  for (const claim of claims.filter(c=>c.rank === best)) {
    const snak = claim.mainsnak;
    if (snak.snaktype !== "value" || snak.datatype !== "url" || snak.datavalue?.type !== "string" ||
        typeof snak.datavalue.value !== "string" || snak.datavalue.value.length > 2048) continue;
    const qualifiers = claim.qualifiers || {};
    if (typeof qualifiers !== "object" || Array.isArray(qualifiers)) throw new Error("website_source_shape");
    // Only English-language or unqualified general web URLs. Archive URL is
    // supporting metadata, never a substitute for the P856 value. End dates,
    // applies-to parts, date ranges and all other scopes are not flattened.
    if (Object.keys(qualifiers).some(key=>!["P407", "P1065"].includes(key))) continue;
    const languages = qualifiers.P407;
    if (languages && (!Array.isArray(languages) || languages.length !== 1 ||
        languages[0]?.snaktype !== "value" || languages[0].property !== "P407" ||
        languages[0].datavalue?.type !== "wikibase-entityid" || languages[0].datavalue.value?.id !== "Q1860")) continue;
    const original = snak.datavalue.value;
    if (/[\s\u0000-\u001f\u007f<>"\\]/u.test(original)) continue;
    let url;
    try { url = new URL(original); } catch { continue; }
    // Never fetch a statement URL. It is public source data, not a trusted
    // network destination. Only conventional HTTPS host URLs are displayed.
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash ||
        !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/u.test(url.hostname) ||
        /(?:^|\.)(?:localhost|local|internal|invalid|test|example|onion)$/u.test(url.hostname)) continue;
    result.push({ url: original, statement_id: claim.id, rank: claim.rank,
      language: languages ? "en" : null, qualifiers, references: claim.references || [],
      ...(claim.source_statement ? { source_statement: claim.source_statement } : {}),
      display: url.host + (url.pathname === "/" ? "" : url.pathname) + url.search });
  }
  return result;
}

function websiteRestData(data) {
  // The documented property-filtered REST read exposes the same statement
  // values/ranks/qualifiers without fetching an entire entity. Keep original
  // records alongside this structural normalization for lossless provenance.
  if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).some(k=>k!=="P856") ||
      (data.P856 !== undefined && (!Array.isArray(data.P856) || data.P856.length>50))) throw new Error("website_source_shape");
  const snak = part => {
    if (!part || typeof part.property?.id !== "string" || typeof part.property.data_type !== "string" ||
        !["value", "novalue", "somevalue"].includes(part.value?.type)) throw new Error("website_source_shape");
    const value = part.value.content;
    const entity = part.property.data_type === "wikibase-item";
    return { property:part.property.id, datatype:part.property.data_type, snaktype:part.value.type,
      ...(part.value.type === "value" ? { datavalue: { type:entity ? "wikibase-entityid" : "string",
        value:entity ? { id:value } : value } } : {}) };
  };
  const claims = (data.P856 || []).map(statement => {
    if (!Array.isArray(statement.qualifiers) || !Array.isArray(statement.references) || statement.qualifiers.length>50) throw new Error("website_source_shape");
    const qualifiers = {};
    for (const part of statement.qualifiers) {
      const q = snak(part);
      (qualifiers[q.property] ||= []).push(q);
    }
    return { id:statement.id, rank:statement.rank, type:"statement", mainsnak:snak(statement),
      qualifiers, references:statement.references, source_statement:statement };
  });
  return { claims:{ P856:claims } };
}

function websiteAnswer(body, data, item, input, sourceUrl) {
  const claims = websiteClaims(data, item);
  if (!claims.length) return websiteFailure(body, "website_statement_missing");
  const sites = [...new Map(claims.map(c=>[new URL(c.url).href,c])).values()];
  const display = sites[0].display;
  const alternatives = sites.length === 1 ? [
    `Wikidata lists ${input.officialWebsite.subject}'s site as ${display}.`,
    `Wikidata lists the official website as ${display}.`
  ] : [];
  const brief = alternatives.find(s=>Array.from(s).length <= 80 && utf8(s) <= MAX_BYTES) ||
    `Wikidata lists ${sites.length} official website ${sites.length === 1 ? "URL" : "URLs"} for this entity.`;
  const entityUrl = `https://www.wikidata.org/wiki/${item}`;
  const statementUrl = entityUrl + "#P856";
  const prefix = `Wikidata's official website statements (P856) for ${body.results[0].title}:\n` +
    sites.map(c=>`${c.url}\nStatement: ${c.statement_id}; rank: ${c.rank}; language: ${c.language || "not specified"}.`).join("\n\n") +
    `\nSource: ${statementUrl}\nAPI: ${sourceUrl}\n\nThese are source-stated directory addresses, not live verification of website ownership or availability.\n\n`;
  return { ...body, answer: prefix + body.answer.replace(/^An official website was not verified from these article introductions\.\n\n/u, ""),
    sources: [statementUrl, ...sites.map(c=>c.url), ...body.sources], brief, summary: brief,
    mode: "official_website_lookup", source: "English Wikipedia exact-page identity and Wikidata P856 statements",
    website_status: "source_stated", official_websites: sites.map(c=>c.url),
    website_evidence: { item_id: item, property: "P856", wikipedia_page_id: body.results[0].page_id,
      wikipedia_revision_id: body.results[0].revision_id, source_url: sourceUrl, statements: claims,
      licence: WIKIDATA_LICENCE, checked_at: new Date().toISOString(),
      selection: "Preferred rank if present, otherwise normal; only unqualified or English HTTPS addresses; unknown qualifiers excluded; all eligible distinct addresses retained." },
    brief_evidence: { transformation: "attributed_source_website_field", original: sites.map(c=>c.url),
      source_url: statementUrl, subject: body.results[0].title },
    licences: [body.licence, { name: "CC0 1.0", url: WIKIDATA_LICENCE, applies_to: "Wikidata structured P856 statements, not linked third-party site content." }],
    changes: body.changes + " Wikidata's P856 URL fields are displayed with explicit attribution, source entity/property/statement identity and qualifier/rank scope; no site content is fetched or generated.",
    limits: "Exact English Wikipedia page/redirect identity; Wikidata official-website directory statements only. No live ownership, availability, safety, latest-event or whole-web verification." };
}

async function websiteUpstream(wikipediaData, body, input, signal) {
  const item = websiteItem(wikipediaData);
  if (!item) return websiteFailure(body, "website_identity_missing");
  if (Date.now() < websiteCooldownUntil) return websiteFailure(body, "website_upstream_cooldown");
  const url = new URL(`${item}/statements`, WIKIDATA_API);
  url.search = new URLSearchParams({ property:"P856" }).toString();
  try {
    await delay(Math.max(0,websiteNextReadAt-Date.now()));
    if (signal.aborted) return websiteFailure(body, "website_upstream_timeout");
    websiteNextReadAt = Date.now()+500;
    const response = await fetch(url.toString(), { headers: { "User-Agent":UA, Accept:"application/json" }, signal, redirect:"manual" });
    if (!response.ok) {
      if ([429,503].includes(response.status)) {
        const retry = Number(response.headers.get("retry-after"));
        websiteCooldownUntil=Date.now()+Math.min(300000,Math.max(30000,(Number.isFinite(retry)?retry:30)*1000));
      }
      await response.body?.cancel(); return websiteFailure(body, `website_http_${response.status}`);
    }
    if (!/\bapplication\/json\b/iu.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel(); return websiteFailure(body, "website_source_shape");
    }
    const data = await boundedJson(response,signal);
    return websiteAnswer(body,websiteRestData(data),item,input,url.toString());
  } catch {
    return websiteFailure(body,signal.aborted ? "website_upstream_timeout" : "website_source_unusable");
  }
}

function inceptionFailure(body, code) {
  const brief = "The founding date was not verified; these are background sources.";
  return { ...body, inception_status: "unverified", inception_code: code, brief, summary: brief,
    answer: "No usable source-stated inception date was found; no founding date is inferred.\n\n" + body.answer };
}

function inceptionTime(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(k => !["time", "precision", "calendarmodel", "before", "after", "timezone"].includes(k)) ||
      value.calendarmodel !== "http://www.wikidata.org/entity/Q1985727" ||
      ![9, 10, 11].includes(value.precision) ||
      ["before", "after", "timezone"].some(k => value[k] !== undefined && value[k] !== 0)) return null;
  const match = typeof value.time === "string" && value.time.match(/^\+(\d{4})-(\d{2})-(\d{2})T00:00:00Z$/u);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < 1 || month > 12 || day > 31 || (value.precision >= 10 && month < 1) || (value.precision === 11 && day < 1)) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, value.precision >= 10 ? month - 1 : 0, value.precision === 11 ? day : 1);
  date.setUTCHours(0, 0, 0, 0);
  if (date.getUTCFullYear() !== year ||
      (value.precision >= 10 && date.getUTCMonth() !== month - 1) ||
      (value.precision === 11 && date.getUTCDate() !== day) || date.getTime() > Date.now()) return null;
  const sourceDisplay = match[1] + (value.precision >= 10 ? "-" + match[2] : "") + (value.precision === 11 ? "-" + match[3] : "");
  // Month-only inception metadata is not sufficient for a precise founding
  // event: actual publisher corroboration exposed month disagreement. Report
  // its year conservatively, without an entity-specific override or date table.
  const display = value.precision === 10 ? match[1] : sourceDisplay;
  return { display, precision: value.precision === 11 ? "day" : "year",
    source_precision: value.precision === 11 ? "day" : value.precision === 10 ? "month" : "year",
    source_display: sourceDisplay, reduced_precision: value.precision === 10, original: value };
}

function inceptionStatements(data, item) {
  if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).some(k => k !== "P571") ||
      (data.P571 !== undefined && (!Array.isArray(data.P571) || data.P571.length > 50))) throw new Error("inception_source_shape");
  const statements = data.P571 || [];
  if (new Set(statements.map(s => s?.id)).size !== statements.length || statements.some(s =>
      typeof s?.id !== "string" || !s.id.startsWith(item + "$") || !["normal", "preferred", "deprecated"].includes(s.rank) ||
      s.property?.id !== "P571" || s.property?.data_type !== "time" ||
      !Array.isArray(s.qualifiers) || !Array.isArray(s.references) || s.qualifiers.length > 50 ||
      !["value", "somevalue", "novalue"].includes(s.value?.type))) throw new Error("inception_source_identity");
  const best = statements.some(s => s.rank === "preferred") ? "preferred" : "normal";
  const selected = [];
  for (const statement of statements.filter(s => s.rank === best)) {
    // Do not reinterpret qualified/uncertain/Julian/coarse dates as an exact
    // Gregorian founding day. Best rank is chosen before filtering scope.
    if (statement.qualifiers.length || statement.value.type !== "value") continue;
    const time = inceptionTime(statement.value.content);
    if (time) selected.push({ ...time, statement_id: statement.id, rank: statement.rank,
      qualifiers: statement.qualifiers, references: statement.references, source_statement: statement });
  }
  return selected;
}

function inceptionAnswer(body, data, item, input, sourceUrl) {
  const statements = inceptionStatements(data, item);
  if (!statements.length) return inceptionFailure(body, "inception_statement_missing");
  const dates = [...new Map(statements.map(s => [s.display, s])).values()];
  const alternatives = dates.length === 1 ? [
    `Wikidata lists ${input.inception.subject}'s inception as ${dates[0].display}.`,
    `Wikidata lists an inception date of ${dates[0].display}.`
  ] : [`Wikidata lists ${dates.length} inception dates; see the source statements.`];
  const brief = alternatives.find(s => Array.from(s).length <= 80 && utf8(s) <= MAX_BYTES) ||
    "Wikidata returned multiple inception dates; see the source statements.";
  const statementUrl = `https://www.wikidata.org/wiki/${item}#P571`;
  const prefix = `Wikidata's inception statements (P571) for ${body.results[0].title}:\n` +
    statements.map(s => `${s.display} (${s.precision} precision).\nStatement: ${s.statement_id}; rank: ${s.rank}.`).join("\n\n") +
    `\nSource: ${statementUrl}\nAPI: ${sourceUrl}\n\nThese are directory-stated inception dates, not interchangeable dates of charter signing, opening or beginning operations. No missing day or month is inferred. Month-only records are reported at year precision because the month of a founding event is not independently established by this lookup; original source metadata is retained in inception_evidence.\n\n`;
  return { ...body, answer: prefix + body.answer, sources: [statementUrl, ...body.sources], brief, summary: brief,
    mode: "inception_lookup", source: "English Wikipedia exact-page identity and Wikidata P571 statements",
    inception_status: "source_stated", inception_dates: dates.map(s => ({ date: s.display, precision: s.precision })),
    inception_evidence: { item_id: item, property: "P571", wikipedia_page_id: body.results[0].page_id,
      wikipedia_revision_id: body.results[0].revision_id, source_url: sourceUrl, statements,
      licence: WIKIDATA_LICENCE, checked_at: new Date().toISOString(),
      selection: "Preferred rank if present, otherwise normal; unqualified Gregorian year/month/day values only; every eligible statement retained. Month-only values are conservatively displayed as years; original precision/values are retained and never inflated." },
    brief_evidence: { transformation: "attributed_source_inception_field", original: statements.map(s => s.original),
      source_url: statementUrl, subject: body.results[0].title },
    licences: [body.licence, { name: "CC0 1.0", url: WIKIDATA_LICENCE, applies_to: "Wikidata structured P571 statements, not referenced third-party text." }],
    changes: body.changes + " Wikidata's inception fields are formatted at their stated precision with entity/property/statement attribution, rank and scope; no generated factual answer or date table.",
    limits: "Exact English Wikipedia page/redirect identity and source-stated Wikidata inception records. Not independent verification that all founding, charter, opening and operational events share this date." };
}

async function inceptionUpstream(wikipediaData, body, input, signal) {
  const item = websiteItem(wikipediaData);
  if (!item) return inceptionFailure(body, "inception_identity_missing");
  // The Wikidata paths share one pacing/cooldown gate, not separate API quotas.
  if (Date.now() < websiteCooldownUntil) return inceptionFailure(body, "inception_upstream_cooldown");
  const url = new URL(`${item}/statements`, WIKIDATA_API);
  url.search = new URLSearchParams({ property: "P571" }).toString();
  try {
    await delay(Math.max(0, websiteNextReadAt - Date.now()));
    if (signal.aborted) return inceptionFailure(body, "inception_upstream_timeout");
    websiteNextReadAt = Date.now() + 500;
    const response = await fetch(url.toString(), { headers: { "User-Agent": UA, Accept: "application/json" }, signal, redirect: "manual" });
    if (!response.ok) {
      if ([429, 503].includes(response.status)) {
        const retry = Number(response.headers.get("retry-after"));
        websiteCooldownUntil = Date.now() + Math.min(300000, Math.max(30000, (Number.isFinite(retry) ? retry : 30) * 1000));
      }
      await response.body?.cancel();
      return inceptionFailure(body, `inception_http_${response.status}`);
    }
    if (!/\bapplication\/json\b/iu.test(response.headers.get("content-type") || "")) {
      await response.body?.cancel(); return inceptionFailure(body, "inception_source_shape");
    }
    return inceptionAnswer(body, await boundedJson(response, signal), item, input, url.toString());
  } catch {
    return inceptionFailure(body, signal.aborted ? "inception_upstream_timeout" : "inception_source_unusable");
  }
}

async function searchAnswer(input) {
  const hit = cache.get(input.query);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.body;
  if (inFlight.has(input.query)) return inFlight.get(input.query);
  if (waiting >= 1) return failure("busy", "This instance is busy, so no source request was made.", input.query);
  waiting += 1;
  const task = tail.then(async () => {
    await delay(Math.max(0, nextReadAt - Date.now()));
    nextReadAt = Date.now() + 500;
    return upstream(input);
  });
  tail = task.then(() => {}, () => {});
  inFlight.set(input.query, task);
  try {
    const body = await task;
    if (["ok", "no_results"].includes(body.status)) {
      for (const [key, entry] of cache) if (Date.now() - entry.at >= CACHE_MS) cache.delete(key);
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      cache.set(input.query, { at: Date.now(), body });
    }
    return body;
  } finally { inFlight.delete(input.query); waiting -= 1; }
}

export default {
  async fetch(request) {
    const start = Date.now();
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/u, "") || "/";
    if (request.method === "OPTIONS") return json({ ok: true });
    if (path === "/" || path === "/health") return json({ ok: true, service: "telegraph-s2-websources",
      version: VERSION, intents: [INTENT], endpoint: "/web-search?query=", keyless: true,
      scope: "English Wikipedia source discovery/edition metadata; explicit NASA keyword queries; source-stated Wikidata official websites and inception dates" });
    if (path === "/__last") return json({ recent: recent.slice(-25), stores_query_text: false });
    if (path !== "/web-search") return json({ error: "not_found" }, 404);
    if (request.method === "HEAD") return new Response(null, { status: 200, headers: { "cache-control": "no-store" } });
    let body;
    if (request.method !== "GET") body = failure("unsupported_method", "Use GET with the query parameter on this route.");
    else {
      const input = validateQuery(url.searchParams);
      if (input.error) body = failure(input.error,
        input.error === "mixed_revision_request" ? "An exact revision and other page resources were requested together; no resource was silently dropped. Request each edition separately." :
        input.error === "unsupported_revision_comparison" ? "This route verifies one Wikipedia edition at a time. The comparison was not read and neither side was substituted for it." :
        input.error === "unsupported_publication_metadata" ? "Article publication dates were not verified. Revision edit timestamps must not be substituted for first-publication dates." :
        "Supply valid English Wikipedia search terms or an exact revision, up to 256 UTF-8 bytes, without control characters.");
      else {
        try { body = await searchAnswer(input); }
        catch { body = failure("internal_error", "The source request could not be completed."); }
      }
    }
    recent.push({ at: new Date().toISOString(), path, status: body.status, code: body.code || null, latency_ms: Date.now() - start });
    if (recent.length > 25) recent.shift();
    return json(body);
  }
};

export { validateQuery, searchUrl, sourceAnswer, selectedSentences, briefEvidence, completeSentences, focusEvidence, titleKey, launchBriefEvidence, comparisonEvidence, comparisonBriefEvidence, definitionBriefEvidence, acronymBriefEvidence, biographyRequest, biographyBriefEvidence, definitionRequest, atomicNumberRequest, atomicNumberBriefEvidence, capitalRequest, capitalBriefEvidence, nasaRequest, nasaText, nasaEntry, nasaSearchUrl, nasaSourceAnswer, nasaSentences, officialWebsiteRequest, websiteItem, websiteClaims, websiteAnswer, websiteRestData, inceptionRequest, inceptionTime, inceptionStatements, inceptionAnswer, authorBriefEvidence, chemicalSymbolRequest, chemicalSymbolBriefEvidence, chemicalFormulaRequest, chemicalFormulaBriefEvidence, locationRequest, locationBriefEvidence };
