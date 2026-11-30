// Bounded source-extractive research: whole-question retrieval, primary permissions,
// intact conclusions and separately identified bibliographic corroboration.
import { primaryArticle } from './synthesis_primary.mjs';
import { mainAbstracts, carbonCaptureSubject } from './synthesis_abstracts.mjs';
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
export function compactTopic(text, terms) {
  // For short subjects, distant bag-of-words hits are not a topic match. Require
  // the content terms in a local passage, in either grammatical order, allowing
  // up to six intervening substantive words for modifiers and study contexts.
  // Longer
  // research questions retain their whole-question coverage gate. This is a
  // conservative lexical relation check, not a semantic or consensus claim.
  // The caller already applies covers(title + abstract, terms). Outside the
  // short-subject scope, do not accidentally require all terms in one field.
  if (terms.length < 2 || terms.length > 3) return true;
  const wanted = new Set(terms.map(stem));
  const words = normalize(text).split(' ').filter(w => w && !STOP.has(w)).map(stem);
  const width = wanted.size + 6;
  for (let start = 0; start < words.length; start++) {
    if (!wanted.has(words[start])) continue;
    const passage = new Set(words.slice(start, start + width));
    if ([...wanted].every(w => passage.has(w))) return true;
  }
  return false;
}
export function publicationDate(record) {
  const date = record.firstPublicationDate;
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date ? date : '';
}
export function compareCandidates(a, b, terms, newest = false) {
  // Explicit recency requests must not be reordered by citation popularity or
  // article type. Dates are the index's first-publication dates, not issue dates.
  const dates = newest ? publicationDate(b).localeCompare(publicationDate(a)) : 0;
  const rank = w => terms.filter(word => covers(w.title, [word])).length;
  const review = w => /\b(systematic review|meta[- ]?analysis)\b/i.test(w.title || '') ||
    (w.pubTypeList?.pubType || String(w.pubType || '').split(';')).some(t => /systematic review|meta.analysis/i.test(t));
  return dates || rank(b) - rank(a) || Number(review(b)) - Number(review(a)) ||
    Number(b.citedByCount || 0) - Number(a.citedByCount || 0);
}
export function restrictedPermission(permissions) {
  // A permissive link cannot override a restrictive or conflicting primary
  // notice. Check both prose and hrefs before accepting any CC BY URL.
  return /non[\s\p{Pd}]*commercial|no[\s\p{Pd}]*deriv|share[\s\p{Pd}]*alike|CC[\s\p{Pd}]*BY[\s\p{Pd}]*(?:NC|ND|SA)\b|creativecommons\.org\/licenses\/by-(?:nc|nd|sa)(?:-|\/)/iu.test(String(permissions).normalize('NFKC'));
}
export function articlePermission(xml, record, text, corroboratedAuthors=null) {
  const meta = String(xml).match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1];
  if (!meta) return null;
  const permissions = meta.match(/<permissions\b[^>]*>([\s\S]*?)<\/permissions>/)?.[1] || '';
  if (restrictedPermission(permissions) || restrictedPermission(text(permissions))) return null;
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
   const abstract_records = [...meta.matchAll(/<abstract\b([^>]*)>([\s\S]*?)<\/abstract>/g)]
     .map(m => ({attributes: m[1], raw: m[2]}));
   const abstract = abstract_records.map(a => a.raw);
   const contributors = [...meta.matchAll(/<contrib(?=[\s>])([^>]*)>([\s\S]*?)<\/contrib>/g)];
   const implicit = contributors.some(([,attrs]) => !/\bcontrib-type\s*=/.test(attrs));
   const author_records = contributors
     .filter(([, attrs]) => /contrib-type=["']author["']/.test(attrs) ||
       (corroboratedAuthors && !/\bcontrib-type\s*=/.test(attrs)))
    .map(([, attrs, body]) => {
      const family = text(body.match(/<surname\b[^>]*>([\s\S]*?)<\/surname>/)?.[1]);
      const given = text(body.match(/<given-names\b[^>]*>([\s\S]*?)<\/given-names>/)?.[1]);
      const collab = text(body.match(/<collab\b[^>]*>([\s\S]*?)<\/collab>/)?.[1]);
       return {family, given, name: collab || [given, family].filter(Boolean).join(' '), role: 'author',
         implicit:! /\bcontrib-type\s*=/.test(attrs)};
     }).filter(a => a.name)
     .filter(a => !a.implicit || corroboratedAuthors.some(cr => identity(a.name) ===
       identity(cr.name || [cr.given,cr.family].filter(Boolean).join(' '))))
     .map(({implicit:ignored,...a}) => a);
   if (!author_records.length) return null;
   // Europe PMC can omit the role attributes. Missing roles are not assumed to
   // mean author: require an exact ordered full-name match to Crossref's author
   // list, already fetched for this DOI. Unmatched implicit contributors are not
   // called authors; explicit non-author roles stay excluded too.
   if (implicit && corroboratedAuthors && (author_records.length !== corroboratedAuthors.length ||
       !author_records.every((a,i) => identity(a.name) === identity(corroboratedAuthors[i].name ||
         [corroboratedAuthors[i].given,corroboratedAuthors[i].family].filter(Boolean).join(' '))))) return null;
   return {title, licence, permission_text: text(permissions), abstracts: abstract, abstract_records,
     authors: author_records.map(a => a.name).join(', '), author_records,
     ...(implicit && corroboratedAuthors ? {author_role_scope:'Names extracted from primary contributors; missing roles corroborated by exact ordered full-name matches in Crossref author metadata.'} : {})};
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

export async function topicalFindings(question, reads, {read, text, conclusion, envelope, briefFrom, requested_source_count, deadline}) {
  const desired = requested_source_count ?? 2;
  if (!Number.isInteger(desired) || desired < 1 || desired > 6) throw new TypeError('Unsupported source count.');
  const window = publicationWindow(question, new Date().toISOString().slice(0,10));
  const newest = /\b(recent|latest|newest)\b/i.test(question);
  const cache = globalThis.caches?.default;
  // Do not reuse results or article permissions accepted by the old link-only gate.
  const cacheKey = new Request('https://telegraph-scholar.margyn.workers.dev/'+
    (requested_source_count !== undefined ? (newest ? '__verified_synthesis_latest_count_v47?' : '__verified_synthesis_count_v47?') :
      newest ? '__verified_synthesis_latest_v47?' : window ? '__verified_synthesis_publication_v47?' : '__verified_synthesis_v47?') +
    new URLSearchParams({question,...(requested_source_count !== undefined ? {source_count:desired} : {})}));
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
  if (terms.length < 1) return null;
  // Every substantive term must occur in the title/abstract. Full-text matches
  // in unrelated background/references are insufficient evidence for this question.
  const dateFilter = window ? ` AND FIRST_PDATE:[${window.from_year ? window.from_year+'-01-01' : '*'} TO ${window.until_date}]` : '';
  // For explicit recency, title/abstract discovery is one date-ordered search.
  // A title-only first pass can both omit newer abstract matches and consume the
  // primary-verification budget on a slow transient failure before the broader
  // pass. Whole-subject, permissions, primary identity/date and corroboration
  // gates below are unchanged. Ordinary relevance requests retain title-first.
  const fields = newest ? ['TITLE_ABS'] : ['TITLE', 'TITLE_ABS'];
  const plans = fields.map(field => terms.map(w => `${field}:"${w}"`).join(' AND ') + ' AND LICENSE:"cc by" AND IN_PMC:y' + dateFilter);
  // Title-only discovery needs no abstracts/affiliations/grants for 25 records.
  // Lite is only a discovery hint: permission and excerpts still come from the
  // complete primary article metadata. TITLE_ABS retains core for local coverage.
  // Keep core's index-abstract relevance prefilter for newest requests. Fetch a
  // smaller initial page, then retain the original 25-record page as a bounded
  // refill if too few indexed or primary-verified candidates qualify. This
  // avoids transferring 25 complete affiliation/grant records on every call;
  // no licence, topic, date, excerpt or corroboration gate is relaxed.
  const urls = plans.flatMap((query, i) => (newest ? ['10','25'] : ['25']).map(pageSize =>
    API + 'search?' + new URLSearchParams({query, format: 'json', pageSize,
      resultType: !newest && i === 0 ? 'lite' : 'core', sort: newest ? 'FIRST_PDATE_D desc' : 'CITED desc'})));
  // Lite has no abstract: a distant title is inconclusive, so retain it for the
  // primary abstract check rather than discarding potentially relevant studies.
  const eligible = w => (w.discovery_format === 'lite' ? covers(text(w.title), terms) :
      /^cc[- ]by$/i.test(w.license || '') && covers(text(w.title) + ' ' + text(w.abstractText), terms) &&
      (compactTopic(text(w.title), terms) || compactTopic(text(w.abstractText), terms)) &&
      carbonCaptureSubject(text(w.title) + ' ' + text(w.abstractText), terms)) &&
    /^PMC\d+$/.test(w.pmcid || '') && w.doi && indexDateInWindow(w,window) &&
    !/\b(protocol|retracted|retraction|correction|erratum)\b/i.test(w.title || '');
  const records = [];
  const attemptedDiscovery = new Set();
  for (const source_api of urls) {
    attemptedDiscovery.add(source_api);
    try {
      const data = await read(source_api, reads, 300000, 'json',
        source_api === urls[0] ? {attempts:1} : {});
      for (const row of data?.resultList?.result || []) if (!records.some(w => w.doi === row.doi)) records.push({...row, source_api,
        discovery_format: new URL(source_api).searchParams.get('resultType')});
      if (records.filter(eligible).length >= desired) break;
    } catch (_) { /* Retain other successful query results. */ }
  }
  const candidates = records.filter(eligible);
  candidates.sort((a, b) => compareCandidates({...a,title:text(a.title)}, {...b,title:text(b.title)}, terms, newest));
  const studies = [], verification = [], excluded = [];
  for (let candidateIndex = 0; candidateIndex < 6; candidateIndex++) {
    // Return completed, corroborated findings before the overall deadline rather
    // than discarding them while attempting another slow candidate. Explicit
    // source-count requests remain strict in the outer route.
    if (studies.length && deadline && deadline - Date.now() < 3000) {
      excluded.push({reason:'remaining_request_budget', remaining_ms:Math.max(0, deadline-Date.now())});
      break;
    }
    // Title discovery may supply two indexed records but one fails the primary
    // permissions gate. Refill from the existing title/abstract plan only when
    // the title candidates are exhausted; keep the six-primary-check bound.
    if (candidateIndex >= candidates.length) {
      for (const source_api of urls.filter(u => !attemptedDiscovery.has(u))) {
        attemptedDiscovery.add(source_api);
        try {
          const data = await read(source_api, reads, 300000);
          const extra = (data?.resultList?.result || []).map(w => ({...w, source_api,
            discovery_format: new URL(source_api).searchParams.get('resultType')}))
            .filter(w => eligible(w) && !records.some(prior => prior.doi === w.doi));
          records.push(...extra);
          extra.sort((a,b) => compareCandidates({...a,title:text(a.title)}, {...b,title:text(b.title)}, terms, newest));
          candidates.push(...extra);
        } catch (_) { /* No source or permission requirement is relaxed. */ }
      }
      if (candidateIndex >= candidates.length) break;
    }
    const w = candidates[candidateIndex];
    const doi = w.doi.toLowerCase();
    if (studies.some(p => p.doi === doi)) continue;
    const recordKey = new Request('https://telegraph-scholar.margyn.workers.dev/'+
      (window ? '__verified_synthesis_article_publication_v47?' : '__verified_synthesis_article_v47?') + new URLSearchParams({doi}));
     let permission, checked, primary, publicationYears, mirrorCr, recordHit = false;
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
       primary = await primaryArticle(w.pmcid, reads, read);
       if (primary.transport_fallback) mirrorCr = (await read('https://api.crossref.org/works/' + encodeURIComponent(doi), reads, 300000)).message;
       permission = articlePermission(primary.xml, w, text, primary.transport_fallback ? mirrorCr?.author : null);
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
    const main = mainAbstracts(permission.abstract_records, text);
    const excerpts = main.abstracts.filter(a => covers(permission.title + ' ' + text(a), terms) &&
      (compactTopic(permission.title, terms) || compactTopic(text(a), terms)) &&
      carbonCaptureSubject(permission.title + ' ' + text(a), terms))
      .map(a => primaryExcerpt(a, text)).filter(Boolean);
    const excerpt = excerpts.find(e => e.kind === 'primary_abstract_conclusion') || excerpts[0];
    if (!excerpt) { excluded.push({doi, reason: 'no_intact_primary_abstract_excerpt'}); continue; }
    try { if (!checked) {
       const cr = mirrorCr || (await read('https://api.crossref.org/works/' + encodeURIComponent(doi), reads, 300000)).message;
      checked = {doi, title_agrees: identity(text(cr.title?.[0])) === identity(permission.title),
        doi_agrees: String(cr.DOI).toLowerCase() === doi, europe_pmc_year: w.pubYear,
        crossref_year: (cr.issued || cr.published)?.['date-parts']?.[0]?.[0] ?? null,
        scope: 'Bibliographic identity only; not independent replication of findings.'};
      const years = ['issued','published','published-online','published-print'].flatMap(k =>
        (cr[k]?.['date-parts'] || []).map(d => d[0]));
      checked.year_agrees = years.includes(Number(w.pubYear));
      checked.crossref_author_records = (cr.author || []).map(a => ({family:a.family || '',given:a.given || '',name:a.name || ''}));
      checked.author_family_order_agrees = permission.author_records.length === checked.crossref_author_records.length &&
        permission.author_records.every((a,i) => identity(a.family || a.name) ===
          identity(checked.crossref_author_records[i].family || checked.crossref_author_records[i].name));
      checked.author_name_scope = 'Author names come from explicit primary author-role contributors; index author strings are retained separately and are not used as author attribution. Crossref family/order agreement does not establish agreement on every given name.';
      if (!checked.title_agrees || !checked.doi_agrees || !checked.year_agrees) { excluded.push({doi, reason: 'crossref_identity_or_year_disagreement'}); continue; }
    } } catch (_) { checked = {doi, status: 'second_bibliographic_source_unavailable'}; }
    if (cache && !recordHit && checked.title_agrees && checked.doi_agrees) {
      try {
        const {xml: ignored, ...provenance} = primary;
        await cache.put(recordKey, new Response(JSON.stringify({permission, checked, primary: provenance,
          ...(window ? {publicationYears} : {}), reads: reads.slice(readsStart), cached_at: new Date().toISOString()}),
          {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=600'}}));
      } catch (_) { /* Only CC BY, identity-checked records are cached. */ }
    }
    // An unavailable second index must not consume a verified source slot for
    // either the default or an explicit count. Remaining candidates may pass.
    if (!checked.title_agrees || !checked.doi_agrees || !checked.year_agrees) {
      excluded.push({doi,reason:'independent_bibliographic_corroboration_unavailable'}); continue;
    }
    verification.push(checked);
     studies.push({title: permission.title, authors: permission.authors, primary_author_records: permission.author_records,
       ...(permission.author_role_scope ? {author_role_scope:permission.author_role_scope} : {}), index_author_string: text(w.authorString), year: w.pubYear ? Number(w.pubYear) : null,
      doi, conclusion: excerpt.quote, excerpt_kind: excerpt.kind, abstract_selection: main.selection,
      licence: permission.licence, permission_text: permission.permission_text, url: 'https://doi.org/' + doi,
      primary_url: primary.primary_url, primary_version: primary.primary_version, version_url: primary.version_url,
       primary_repository: primary.repository, ...(primary.transport_fallback ? {primary_transport_fallback:primary.transport_fallback} : {}), source_api: w.source_api,
      ...(newest ? {first_publication_date:publicationDate(w) || null,
        publication_date_source:'Europe PMC firstPublicationDate; bibliographic year corroborated with Crossref, not independent day-level verification.'} : {}),
      ...(window ? {first_publication_date:w.firstPublicationDate, primary_publication_years:publicationYears,
        publication_year_agrees:true} : {}),
      query_terms_verified_in_primary_title_and_abstract: terms, verified_article_cache_hit: recordHit});
    if (studies.length === desired) break;
  }
  if (!studies.length) {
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
        discovery_retry_policy:'One bounded attempt per source; title/abstract and remaining primary candidates are the fallbacks. Uncorroborated candidates never consume a verified source slot.',
       candidate_limit_per_query: 25, ...(newest ? {initial_discovery_page_size:10, refill_discovery_page_size:25} : {}),
       primary_check_limit: 6, excluded,
       discovery_formats:newest ? ['core_title_abstract'] : ['lite_title','core_title_abstract'],
       topic_coverage:{method:'all substantive terms; short subjects also require a compact passage in a single title or abstract',
         short_subject_terms:[2,3],max_intervening_content_words:6,
         scope:'Conservative lexical relation check, not semantic verification or exhaustive coverage.'},
      licence_scope:'Search LICENSE filter is a discovery hint only; explicit CC BY permission is verified in the primary article metadata.',
      ...(newest ? {order:'first_publication_date_desc',order_scope:'Newest qualifying records within one bounded title/abstract search; not a claim to cover the globally newest studies.'} : {}),
      ...(window ? {publication_window:window} : {})},
    uncertainty: ['Bounded retrieval of named articles, not an exhaustive systematic review or a generalized clinical verdict.',
      ...(studies.length < 2 ? ['No second qualifying article was verified within the bounded search.'] : [])]}, reads,
    studies.map(p => `Abstract excerpt from "${p.title}", ${p.authors || 'authors at the article URL'}, ${p.url}; licence ${p.licence}, verified in ${p.primary_url}. Markup/whitespace normalized; source text selected, not rewritten.`));
   if (cache && (requested_source_count === undefined || studies.length === desired) && verification.every(v => v.title_agrees && v.doi_agrees)) {
    try { await cache.put(cacheKey, new Response(JSON.stringify(result), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=600'}})); }
    catch (_) { /* Only actual independently checked excerpts are eligible. */ }
  }
  return {...result, research_cache: {hit: false, age_seconds: 0, max_age_seconds: 600}};
}
