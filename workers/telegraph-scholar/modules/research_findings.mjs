// Bounded source-extractive research: whole-question retrieval, primary permissions,
// intact conclusions and separately identified bibliographic corroboration.
import { primaryArticle } from './primary_repository.mjs';
import { publicationWindow, indexDateInWindow, primaryPublicationYears, primaryYearInWindow } from './publication_window.mjs';
const API = 'https://www.ebi.ac.uk/europepmc/webservices/rest/';
const STOP = new Set('the a an of on in for and or to is are was were does do did what how why when where who about study studies research scientific evidence recent latest literature with without among after before patients patient use used using affect affects effects effect improve improves reduce reduces compared comparison versus show shows say says whether can could should will would published tell me please'.split(' '));
const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const identity = value => normalize(value).replace(/\s/g, '');
export const queryTerms = question => [...new Set(normalize(question).split(' ').filter(w => !STOP.has(w) && w))].slice(0, 12);
const stem = value => value.replace(/ies$/, 'y').replace(/s$/, '');
export function covers(text, terms) {
  const have = new Set(normalize(text).split(' ').map(stem));
  return terms.every(word => have.has(stem(word)));
}
export function articlePermission(xml, record, text) {
  const meta = String(xml).match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1];
  if (!meta) return null;
  const permissions = meta.match(/<permissions\b[^>]*>([\s\S]*?)<\/permissions>/)?.[1] || '';
  const licence = permissions.match(/https?:\/\/(?:www\.)?creativecommons\.org\/licenses\/by\/[0-9.]+\/?(?=[\s"'<)])/i)?.[0] ||
    (/\b(?:CC[- ]BY|Creative Commons Attribution License)\b/i.test(text(permissions)) &&
      !/non[- ]?commercial|no[- ]?deriv|share[- ]?alike|CC[- ]BY[- ](?:NC|ND|SA)/i.test(text(permissions)) ? 'CC BY (version unspecified in primary permissions)' : null);
  if (!licence) return null;
  const mainTitle = text(meta.match(/<article-title\b[^>]*>([\s\S]*?)<\/article-title>/)?.[1]);
  const subtitle = text(meta.match(/<subtitle\b[^>]*>([\s\S]*?)<\/subtitle>/)?.[1]);
  const title = [mainTitle, subtitle ? mainTitle + ': ' + subtitle : null]
    .find(t => t && identity(t) === identity(text(record.title)));
  const ids = [...meta.matchAll(/<article-id\b([^>]*)>([\s\S]*?)<\/article-id>/g)];
  if (!ids.some(([, attrs, val]) => /pub-id-type=["']doi["']/.test(attrs) && text(val).toLowerCase() === record.doi.toLowerCase())) return null;
  if (!title) return null;
  const abstract = [...meta.matchAll(/<abstract\b[^>]*>([\s\S]*?)<\/abstract>/g)].map(m => m[1]);
  return {title, licence, permission_text: text(permissions), abstracts: abstract};
}

export function primaryExcerpt(raw, text) {
  // Retain every sentence in a labelled conclusion. Unstructured abstracts stay
  // intact, rather than mislabelling introductory sentences as conclusions.
  const cleaned = raw.replace(/<sec\b[^>]*(?:sec-type|id)=["']kwd-group[^"']*["'][^>]*>[\s\S]*?<\/sec>/gi, '');
  const headings = [...cleaned.matchAll(/<title\b[^>]*>\s*(?:(?:outcomes?\s*\/\s*)?conclusions?(?: and relevance)?|interpretation|significance)\s*<\/title>/gi)];
  let tail = headings.length ? cleaned.slice(headings.at(-1).index + headings.at(-1)[0].length).split(/<title\b[^>]*>/i)[0] :
    cleaned.replace(/^\s*<title\b[^>]*>[^<]*<\/title>/i, '');
  let labelled = headings.length > 0;
  if (!labelled) {
    // Some primary publishers put the section labels inside a single paragraph,
    // optionally in italic/bold. Require a real label boundary plus colon and
    // an earlier methods/results label; prose mentioning conclusions is not one.
    const plain = text(tail);
    const labels = [...plain.matchAll(/(?:^|[.!?]\s+)(?:(?:outcomes?\s*\/\s*)?conclusions?(?: and relevance)?|interpretation)\s*:\s*/gi)];
    const label = labels.find(m => /(?:^|[.!?]\s+)(?:objectives?|background|methods?|results)\s*:/i.test(plain.slice(0, m.index)));
    if (label) {
      tail = plain.slice(label.index + label[0].length);
      labelled = true;
    }
  }
  const quote = text(tail).replace(/\s+(?:Trial registration|Funding|Keywords)\s*:[\s\S]*$/i, '').trim();
  return quote && quote.length <= 6000 && /[.!?]["')]*$/.test(quote) ?
    {quote, kind: labelled ? 'primary_abstract_conclusion' : 'primary_unstructured_abstract'} : null;
}

export async function topicalFindings(question, reads, {read, text, conclusion, envelope, briefFrom}) {
  // A source timeout is not a request timeout: several sequential 15s reads
  // previously outlived native 25s clients. Reserve time for the JSON envelope
  // and return already verified evidence when optional later reads run out.
  const budget_ms = 22000, deadline = Date.now() + budget_ms;
  const sourceRead = (url, log, ttl, format) => read(url, log, ttl, format, deadline);
  const window = publicationWindow(question, new Date().toISOString().slice(0,10));
  const cache = globalThis.caches?.default;
  // Deadline-limited coverage must not reuse older unbounded envelopes.
  const cacheKey = new Request('https://telegraph-scholar.margyn.workers.dev/'+
    (window ? '__verified_research_publication_v52?' : '__verified_research_v52?') + new URLSearchParams({question}));
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const body = await hit.json(), age = (Date.now() - Date.parse(body.as_of)) / 1000;
        if (age >= 0 && age < 600) return {...body, research_cache: {hit: true, age_seconds: Math.floor(age), max_age_seconds: 600}};
      }
    } catch (_) { /* Cache availability does not determine source correctness. */ }
  }
  const terms = queryTerms(window ? window.topic : question);
  if (terms.length < 2) return null;
  // Every substantive term must occur in the title/abstract. Full-text matches
  // in unrelated background/references are insufficient evidence for this question.
  const dateFilter = window ? ` AND FIRST_PDATE:[${window.from_year ? window.from_year+'-01-01' : '*'} TO ${window.until_date}]` : '';
  const plans = ['TITLE', 'TITLE_ABS'].map(field => terms.map(w => `${field}:"${w}"`).join(' AND ') + ' AND LICENSE:"cc by" AND IN_PMC:y' + dateFilter);
  const urls = plans.map(query => API + 'search?' + new URLSearchParams({query, format: 'json',
    pageSize: '25', resultType: 'core', sort: /\b(recent|latest|newest)\b/i.test(question) ? 'FIRST_PDATE_D desc' : 'CITED desc'}));
  const records = [];
  for (const source_api of urls) {
    if (Date.now() >= deadline) break;
    try {
      const data = await sourceRead(source_api, reads, 300000);
      for (const row of data?.resultList?.result || []) if (!records.some(w => w.doi === row.doi)) records.push({...row, source_api});
      if (records.filter(w => /^cc[- ]by$/i.test(w.license || '') && /^PMC\d+$/.test(w.pmcid || '') && w.doi && indexDateInWindow(w,window) &&
        covers(text(w.title) + ' ' + text(w.abstractText), terms) && !/\b(protocol|retracted|retraction|correction|erratum)\b/i.test(w.title || '')).length >= 2) break;
    } catch (_) { /* Retain other successful query results. */ }
  }
  const candidates = records.filter(w =>
    /^cc[- ]by$/i.test(w.license || '') && /^PMC\d+$/.test(w.pmcid || '') && w.doi && indexDateInWindow(w,window) &&
    covers(text(w.title) + ' ' + text(w.abstractText), terms) &&
    !/\b(protocol|retracted|retraction|correction|erratum)\b/i.test(w.title || ''));
  const rank = w => terms.filter(word => covers(text(w.title), [word])).length;
  const review = w => /\b(systematic review|meta[- ]?analysis)\b/i.test(w.title || '') ||
    (w.pubTypeList?.pubType || []).some(t => /systematic review|meta.analysis/i.test(t));
  candidates.sort((a, b) => rank(b) - rank(a) || Number(review(b)) - Number(review(a)) || Number(b.citedByCount || 0) - Number(a.citedByCount || 0));
  const studies = [], verification = [], excluded = [];
  for (const w of candidates.slice(0, 6)) {
    if (Date.now() >= deadline) break;
    const doi = w.doi.toLowerCase();
    if (studies.some(p => p.doi === doi)) continue;
    const recordKey = new Request('https://telegraph-scholar.margyn.workers.dev/'+
      (window ? '__verified_article_publication_v30?' : '__verified_article_v26?') + new URLSearchParams({doi}));
    let permission, checked, primary, publicationYears, recordHit = false;
    const readsStart = reads.length;
    if (cache) {
      try {
        const hit = await cache.match(recordKey);
        if (hit) {
          const saved = await hit.json(), age = Date.now() - Date.parse(saved.cached_at);
          if (age >= 0 && age < 600000 && saved.checked?.doi === doi && saved.checked.title_agrees && saved.checked.doi_agrees &&
              identity(saved.permission?.title) === identity(text(w.title)) && (!window || Array.isArray(saved.publicationYears))) {
            permission = saved.permission; checked = saved.checked; primary = saved.primary; publicationYears = saved.publicationYears; recordHit = true;
            reads.push(...saved.reads.map(r => ({...r, cache_hit: true, verified_article_cache: true,
              cache_age_seconds: Math.floor(age / 1000)})));
          }
        }
      } catch (_) { /* A cache miss still performs the complete primary checks. */ }
    }
    try { if (!permission) {
      primary = await primaryArticle(w.pmcid, reads, sourceRead);
      permission = articlePermission(primary.xml, w, text);
      if (window) publicationYears = primaryPublicationYears(primary.xml);
    } }
    catch (_) { excluded.push({doi, reason: 'primary_xml_unavailable'}); continue; }
    if (!permission) { excluded.push({doi, reason: 'primary_identity_or_explicit_cc_by_permission_missing'}); continue; }
    if (window && !primaryYearInWindow(publicationYears || [],w,window)) {
      excluded.push({doi, reason:'primary_publication_year_missing_outside_window_or_disagrees_with_index',
        first_publication_date:w.firstPublicationDate, primary_publication_years:publicationYears || []}); continue;
    }
    // Use the primary abstract, including its section boundaries. Mark unstructured
    // abstracts honestly; never call introductory sentences a study conclusion.
    const excerpts = permission.abstracts.filter(a => covers(permission.title + ' ' + text(a), terms))
      .map(a => primaryExcerpt(a, text)).filter(Boolean);
    const excerpt = excerpts.find(e => e.kind === 'primary_abstract_conclusion') || excerpts[0];
    if (!excerpt) { excluded.push({doi, reason: 'no_intact_primary_abstract_excerpt'}); continue; }
    try { if (!checked) {
      const cr = (await sourceRead('https://api.crossref.org/works/' + encodeURIComponent(doi), reads, 300000)).message;
      checked = {doi, title_agrees: identity(text(cr.title?.[0])) === identity(permission.title),
        doi_agrees: String(cr.DOI).toLowerCase() === doi, europe_pmc_year: w.pubYear,
        crossref_year: (cr.issued || cr.published)?.['date-parts']?.[0]?.[0] ?? null,
        scope: 'Bibliographic identity only; not independent replication of findings.'};
      if (!checked.title_agrees || !checked.doi_agrees) { excluded.push({doi, reason: 'crossref_identity_disagreement'}); continue; }
    } } catch (_) { checked = {doi, status: 'second_bibliographic_source_unavailable'}; }
    if (cache && !recordHit && checked.title_agrees && checked.doi_agrees) {
      try {
        const {xml: ignored, ...provenance} = primary;
        await cache.put(recordKey, new Response(JSON.stringify({permission, checked, primary: provenance,
          ...(window ? {publicationYears} : {}), reads: reads.slice(readsStart), cached_at: new Date().toISOString()}),
          {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=600'}}));
      } catch (_) { /* Only CC BY, identity-checked records are cached. */ }
    }
    verification.push(checked);
    studies.push({title: permission.title, authors: text(w.authorString), year: w.pubYear ? Number(w.pubYear) : null,
      doi, conclusion: excerpt.quote, excerpt_kind: excerpt.kind,
      licence: permission.licence, permission_text: permission.permission_text, url: 'https://doi.org/' + doi,
      primary_url: primary.primary_url, primary_version: primary.primary_version, version_url: primary.version_url,
      primary_repository: primary.repository, source_api: w.source_api,
      ...(window ? {first_publication_date:w.firstPublicationDate, primary_publication_years:publicationYears,
        publication_year_agrees:true} : {}),
      query_terms_verified_in_primary_title_and_abstract: terms, verified_article_cache_hit: recordHit});
    if (studies.length === 2) break;
  }
  if (!studies.length) {
    if (Date.now() >= deadline) {
      const error = new Error('The research operation deadline expired before any licensed primary article was verified; no background substitute was returned.');
      error.reads = reads; throw error;
    }
    if (window) {
      const error = new Error('No licensed article passed the requested publication window and primary identity/date checks; no unrestricted source was substituted.');
      error.reads = reads; throw error;
    }
    return null;
  }
  const answer = studies.map(p => `"${p.title}"${p.year ? ` (${p.year})` : ''} ${p.excerpt_kind === 'primary_abstract_conclusion' ? 'concludes' : 'abstract excerpt'}: ${p.conclusion}`).join(' ');
  const result = envelope(question, {topic: terms.join(' '), answer,
    brief: briefFrom(studies[0].conclusion, studies[0].title, null, question),
    sources: studies.map(p => p.url), studies, verification, retrieval: {queries: plans,
      candidate_limit_per_query: 25, primary_check_limit: 6, excluded,
      operation_budget_ms:budget_ms, operation_budget_exhausted:Date.now() >= deadline,
      ...(window ? {publication_window:window} : {})},
    uncertainty: ['Bounded retrieval of named articles, not an exhaustive systematic review or a generalized clinical verdict.',
      ...(studies.length < 2 ? ['No second qualifying article was verified within the bounded search.'] : []),
      ...(verification.some(v => v.status) ? ['A second bibliographic source was unavailable for at least one primary article; independent bibliographic corroboration is incomplete.'] : []),
      ...(Date.now() >= deadline ? ['The research operation time budget was exhausted; only already verified primary evidence is included. This is not an exhaustive answer.'] : [])]}, reads,
    studies.map(p => `Abstract excerpt from "${p.title}", ${p.authors || 'authors at the article URL'}, ${p.url}; licence ${p.licence}, verified in ${p.primary_url}. Markup/whitespace normalized; source text selected, not rewritten.`));
  if (cache && Date.now() < deadline && studies.length === 2 && verification.every(v => v.title_agrees && v.doi_agrees)) {
    try { await cache.put(cacheKey, new Response(JSON.stringify(result), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=600'}})); }
    catch (_) { /* Only actual independently checked excerpts are eligible. */ }
  }
  return {...result, research_cache: {hit: false, age_seconds: 0, max_age_seconds: 600}};
}
