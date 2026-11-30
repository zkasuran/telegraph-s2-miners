// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Identity-bound source synthesis. Requested works are resolved, not searched as
// topic words. Reuse the production primary-text and restrictive-permission gates.
import { primaryArticle } from './synthesis_primary.mjs';
import { articlePermission, primaryExcerpt } from './synthesis_findings.mjs';
import { mainAbstracts } from './synthesis_abstracts.mjs';
import { primaryPublicationYears } from './publication_window.mjs';
import { mixedSynthesisRequest, unwrapDoiAutolinks } from './synthesis_mixed.mjs';
import { exactDoiBatch } from './exact_doi_batch.mjs';

const identity = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
export function explicitSynthesisRequest(question) {
  const mixed = mixedSynthesisRequest(question);
  if (mixed) return mixed;
  const pubmed = /\bPMIDs?\s*:?\s*[1-9]\d{0,8}\b|https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d{0,8}\b/i.test(question);
  const pmc = /\bPMC[1-9]\d{0,8}\b/i.test(question);
  const hasDoi = /\b10\.\d{4,9}\//.test(question);
  if (!pubmed && !pmc && !hasDoi) return null;
  if ([pubmed, pmc, hasDoi].filter(Boolean).length !== 1)
    throw new TypeError('Use a complete list of one source identity kind; mixed identities are not silently removed.');
  let body = question;
  const answer_instructions = [];
  let cite_sources = false;
  const presentation = /[.!?;]\s*(?:please\s+)?(cite\s+(?:(?:the|your)\s+)?sources|use\s+bullet\s+points|answer\s+in\s+(?:one\s+paragraph|plain\s+text)|(?:return|provide|give)\s+(?:the\s+)?answer\s+as\s+JSON|respond\s+in\s+plain\s+text)[.!?]*$/i;
  for (let n = 0; n < 4; n++) {
    const directive = body.match(presentation);
    if (!directive) break;
    if (/^cite\s+/i.test(directive[1])) cite_sources = true;
    else answer_instructions.unshift(directive[1]);
    body = body.slice(0, directive.index + (/[.!?]/.test(body[directive.index]) ? 1 : 0)).trim();
  }
  // Accept the whole operation and whole identifier list. Additional dates,
  // populations, titles or scientific predicates must not be silently discarded.
  const prefix = body.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?(?:(?:research|scientific)\s+)?(?:findings|evidence|conclusions|research|studies)\s+(?:from|of|in)\s+/i);
  if (!prefix) throw new TypeError('For source-identified synthesis, supply a complete findings-from-sources request; additional scientific constraints are not supported by this exact-work route.');
  body = unwrapDoiAutolinks(body.slice(prefix[0].length).replace(/[.!?]$/, '').trim());
  // These are identity spellings, never arbitrary URLs to fetch. Only documented
  // HTTPS canonical/legacy PMC and canonical PubMed article URLs are consumed
  // in their entirety. PubMed URLs use the same exact MED/primary PMID checks as
  // a labelled PMID; host, query, fragment or scientific tails cannot disappear.
  const pattern = pmc ? /(?:\bPMCID\s*:?\s*)?(?:https:\/\/(?:pmc\.ncbi\.nlm\.nih\.gov\/articles\/|www\.ncbi\.nlm\.nih\.gov\/pmc\/articles\/))?\b(PMC[1-9]\d{0,8})\b\/?/gi :
    pubmed ? /(?:\bPMIDs?\s*:?\s*)?(?:https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/)?\b([1-9]\d{0,8})\b\/?/gi :
      /(?:\bDOI\s*:?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s,;"<>]+)/gi;
  const matches = [...body.matchAll(pattern)];
  if (matches.length < 2 || matches.length > 6) throw new TypeError('Supply two to six explicit sources; no identifier is truncated.');
  let end = 0;
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i], gap = body.slice(end, m.index);
    // Semicolons are ordinary bibliography delimiters. Consume only the whole
    // delimiter (optionally followed by "and"), never words between sources.
    if (i === 0 ? gap.trim() : !/^\s*(?:[,;]\s*(?:and\s+)?|and\s+|&\s*)$/i.test(gap))
      throw new TypeError('The source list must contain only identifiers separated by commas, semicolons or and; scientific constraints cannot be ignored.');
    end = m.index + m[0].length;
  }
  if (body.slice(end).trim()) throw new TypeError('Unsupported text after the source list; no requested constraint was removed.');
  const identifiers = matches.map(m => pmc ? m[1].toUpperCase() : m[1].toLowerCase());
  if (new Set(identifiers).size !== identifiers.length) throw new TypeError('Each synthesis source must have a distinct identifier.');
  if (pmc) return {pmcids:identifiers, operation:'explicit_pmc_primary_findings',answer_instructions,cite_sources,
    scope:'Every requested PMCID or canonical NLM article URL must resolve to one exact index identity and agree with primary PMCID/DOI/title, unrestricted CC BY permission, intact abstract and independent Crossref bibliography. No source substitution or inferred agreement.'};
  if (pubmed) return {pmids:identifiers, operation:'explicit_pubmed_primary_findings',answer_instructions,cite_sources,
    scope:'Every requested PMID must resolve to exactly one MED record and agree with primary PMID/PMCID/DOI/title, unrestricted CC BY permission, intact abstract and independent Crossref bibliography. No source substitution or inferred agreement.'};
  return {dois:identifiers, operation: 'explicit_primary_findings',answer_instructions,cite_sources,
    scope: 'Every requested DOI must pass primary identity, unrestricted CC BY permission, intact abstract and Crossref bibliographic/year checks. No source substitution or inferred agreement.'};
}

export async function explicitFindings(parsed, reads, {read, text, envelope}) {
  const studies = [], verification = [], queries = [];
  const fail = (doi, reason) => {
    const error = new Error('Requested source ' + doi + ' failed ' + reason + '; no different source was substituted.');
    error.reads = reads; throw error;
  };
  const sources = parsed.explicit_sources.identities || parsed.explicit_sources.pmcids || parsed.explicit_sources.pmids || parsed.explicit_sources.dois;
  // Complete DOI-only lists share one identity lookup. Index licence metadata
  // is not treated as permission; all primary reuse and Crossref gates remain.
  let batch = null;
  if (parsed.explicit_sources.dois) {
    try { batch = await exactDoiBatch(parsed.explicit_sources.dois, reads, read); }
    catch (error) { error.reads = reads; throw error; }
    queries.push(batch.query);
  }
  for (const source of sources) {
    const requested = typeof source === 'string' ? source : source.value;
    const pmid = source.kind === 'pmid' || parsed.explicit_sources.pmids ? requested : null;
    const pmcid = source.kind === 'pmcid' || parsed.explicit_sources.pmcids ? requested : null;
    let doi = requested, row, source_api;
    if (pmid || pmcid) {
      const query = pmcid ? `PMCID:${pmcid}` : `EXT_ID:${pmid} AND SRC:MED`;
      source_api = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' + new URLSearchParams({
        query,format:'json',pageSize:'5',resultType:'lite'});
      queries.push(query);
      let data;
      try { data = await read(source_api,reads,300000); }
      catch (_) { fail(requested,'exact source index retrieval'); }
      const rows = data?.resultList?.result;
      if (!Array.isArray(rows) || rows.length !== 1 || Number(data.hitCount) !== 1 ||
          (pmcid ? rows[0].pmcid !== pmcid || !['MED','PMC'].includes(rows[0].source) :
            rows[0].source !== 'MED' || String(rows[0].id) !== pmid) ||
          !/^10\.\d{4,9}\/\S+$/i.test(rows[0].doi || '') || !/^PMC\d+$/.test(rows[0].pmcid || '') ||
          !text(rows[0].title) || /\b(protocol|retracted|retraction|correction|erratum)\b/i.test(text(rows[0].title)))
        fail(requested,'unique index DOI/PMCID/title identity');
      row = rows[0]; doi = row.doi.toLowerCase();
      if (studies.some(p=>p.doi===doi)) fail(requested,'distinct primary DOI identity');
    }
    let cr;
    try { cr = (await read('https://api.crossref.org/works/' + encodeURIComponent(doi), reads, 300000)).message; }
    catch (_) { fail(doi, 'independent bibliographic retrieval'); }
    if (String(cr?.DOI).toLowerCase() !== doi || !text(cr?.title?.[0])) fail(doi, 'Crossref DOI/title identity');
    if (studies.some(p => p.doi === doi)) fail(requested, 'distinct primary DOI identity');
    const query = `DOI:"${doi}" AND LICENSE:"cc by" AND IN_PMC:y`;
    if (batch) {
      row = batch.rows.get(doi); source_api = batch.source_api;
      if (!row) fail(doi, 'complete exact DOI discovery');
    } else if (!pmid && !pmcid) {
      source_api = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' + new URLSearchParams({
        query, format: 'json', pageSize: '5', resultType: 'lite'});
      queries.push(query);
      let data;
      try { data = await read(source_api, reads, 300000); }
      catch (_) { fail(doi, 'exact index discovery'); }
      row = (data?.resultList?.result || []).find(w => String(w.doi).toLowerCase() === doi &&
        /^PMC\d+$/.test(w.pmcid || '') && identity(text(w.title)) === identity(text(cr.title[0])) &&
        !/\b(protocol|retracted|retraction|correction|erratum)\b/i.test(text(w.title)));
      if (!row) fail(doi, 'exact reusable primary-article discovery');
    }
    if (identity(text(row.title)) !== identity(text(cr.title[0]))) fail(doi,'index/Crossref title agreement');
    let primary;
    try { primary = await primaryArticle(row.pmcid, reads, read); }
    catch (_) { fail(doi, 'primary XML retrieval/PMCID identity'); }
    const permission = articlePermission(primary.xml, row, text, primary.transport_fallback ? cr.author : null);
    if (!permission || identity(permission.title) !== identity(text(cr.title[0]))) fail(doi, 'primary identity or unrestricted CC BY permission');
    const main = mainAbstracts(permission.abstract_records, text);
    const excerpts = main.abstracts.map(a => primaryExcerpt(a, text)).filter(Boolean);
    const excerpt = excerpts.find(e => e.kind === 'primary_abstract_conclusion') || excerpts[0];
    if (!excerpt) fail(doi, 'intact primary abstract');
    const years = ['issued', 'published', 'published-online', 'published-print'].flatMap(k =>
      (cr[k]?.['date-parts'] || []).map(d => d[0]));
    // An issue/collection year can differ from first online publication.
    // Corroborate bibliographic year rather than claiming first-publication date.
    const metadata = primary.xml.match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1] || '';
    if (pmid && ![...metadata.matchAll(/<article-id\b([^>]*)>([\s\S]*?)<\/article-id>/g)].some(([,attrs,value]) =>
        /pub-id-type=["']pmid["']/.test(attrs) && text(value) === pmid)) fail(pmid,'primary PMID agreement');
    const collectionYears = [...metadata.matchAll(/<pub-date\b([^>]*)>([\s\S]*?)<\/pub-date>/gi)]
      .filter(([,attrs]) => /\bpub-type=["']collection["']/i.test(attrs))
      .map(([,attrs,body]) => Number(body.match(/<year\b[^>]*>\s*(\d{4})\s*<\/year>/i)?.[1]))
      .filter(y => Number.isInteger(y) && y >= 1900 && y <= 2099);
    const primaryYears = [...new Set([...primaryPublicationYears(primary.xml), ...collectionYears,
      ...(primary.transport_fallback ? primary.bibliographic_years : [])])], year = Number(row.pubYear);
    if (!Number.isInteger(year) || !years.includes(year) || !primaryYears.includes(year)) fail(doi, 'primary/index/Crossref publication-year corroboration');
    const crossrefAuthors = (cr.author || []).map(a => ({family:a.family || '', given:a.given || '', name:a.name || ''}));
    verification.push({doi, title_agrees:true, doi_agrees:true, year_agrees:true,
      ...(pmid ? {pmid,pmid_agrees:true,pmid_source_api:source_api} : {}),
      ...(pmcid ? {pmcid,pmcid_agrees:true,pmcid_source_api:source_api} : {}),
      europe_pmc_year:row.pubYear, crossref_year:(cr.issued || cr.published)?.['date-parts']?.[0]?.[0] ?? null,
      crossref_author_records:crossrefAuthors,
      publication_year_scope:primary.transport_fallback ?
        'Index bibliographic year agrees with a primary pub-date year and a Crossref publication year; mirror dates are untyped, not an earliest-publication-date assertion.' :
        'Index bibliographic year agrees with a primary electronic, print or collection year and a Crossref publication year; not an earliest-publication-date assertion.',
      author_family_order_agrees:permission.author_records.length === crossrefAuthors.length &&
        permission.author_records.every((a,i) => identity(a.family || a.name) === identity(crossrefAuthors[i].family || crossrefAuthors[i].name)),
      author_name_scope:'Author names come from explicit primary author-role contributors; Crossref family/order agreement is reported separately.',
      scope:'Bibliographic identity only; not independent replication of findings.'});
    studies.push({title:permission.title, authors:permission.authors, primary_author_records:permission.author_records,
      ...(permission.author_role_scope ? {author_role_scope:permission.author_role_scope} : {}),
      ...(pmid ? {pmid,requested_pmid_verified:true} : {}),
      ...(pmcid ? {pmcid,requested_pmcid_verified:true} : {}),
      index_author_string:text(row.authorString), year, doi, conclusion:excerpt.quote, excerpt_kind:excerpt.kind,
      abstract_selection:main.selection,
      licence:permission.licence, permission_text:permission.permission_text, url:'https://doi.org/' + doi,
      primary_url:primary.primary_url, primary_version:primary.primary_version, version_url:primary.version_url,
      primary_repository:primary.repository, ...(primary.transport_fallback ? {primary_transport_fallback:primary.transport_fallback} : {}), source_api, primary_publication_years:primaryYears,
      publication_year_scope:'Bibliographic year, not necessarily the first online publication year.',
      requested_identity_verified:true, verified_article_cache_hit:false});
  }
  return envelope(parsed.question, {studies, verification,
    topic:parsed.explicit_sources.identities ? 'Explicit mixed-identity sources' : parsed.explicit_sources.pmcids ? 'Explicit PMC sources' : parsed.explicit_sources.pmids ? 'Explicit PubMed sources' : 'Explicit DOI sources',
    retrieval:{queries, mode:parsed.explicit_sources.operation,
       requested_dois:studies.map(p=>p.doi),
       ...(parsed.explicit_sources.identities ? {requested_identities:parsed.explicit_sources.identities} : {}),
      ...(parsed.explicit_sources.pmids ? {requested_pmids:parsed.explicit_sources.pmids} : {}),
      ...(parsed.explicit_sources.pmcids ? {requested_pmcids:parsed.explicit_sources.pmcids} : {}),candidate_limit_per_query:batch ? 25 : 5,
      primary_check_limit:sources.length, source_substitution:false,
      scope:parsed.explicit_sources.scope},
    uncertainty:['Complete source-specific excerpts from all identified works; no pooled effect or cross-study consensus is inferred.']}, reads,
    studies.map(p => `Abstract excerpt from "${p.title}", ${p.authors}, ${p.url}; licence ${p.licence}, verified in ${p.primary_url}. Markup/whitespace normalized; source text selected, not rewritten.`));
}
