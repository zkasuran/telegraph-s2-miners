// DOI-specific findings use the same primary-publication gates as topical findings.
// Exact index discovery does not by itself verify permission or a complete abstract.
import { primaryArticle } from './primary_repository.mjs';
import { articlePermission, primaryExcerpt } from './research_findings.mjs';
import { articlePermission as strictPermission } from './synthesis_findings.mjs';
import { primaryPublicationYears } from './publication_window.mjs';

// Only exact canonical NLM article links are discovery hints. Ignore arbitrary
// URLs containing an identifier, redirects, path suffixes and query fragments.
export function primaryLocationIds(record) {
  const ids = new Set();
  for (const location of record?.locations || []) {
    try {
      const u = new URL(location.landing_page_url);
      if (u.protocol !== 'https:' || u.port || u.username || u.password || u.search || u.hash) continue;
      const modern = u.hostname === 'pmc.ncbi.nlm.nih.gov' && u.pathname.match(/^\/articles\/(PMC[1-9]\d*)\/?$/);
      const legacy = u.hostname === 'www.ncbi.nlm.nih.gov' && u.pathname.match(/^\/pmc\/articles\/(?:PMC)?([1-9]\d*)\/?$/);
      if (modern) ids.add(modern[1]);
      else if (legacy) ids.add('PMC' + legacy[1]);
    } catch (_) { /* A malformed location is not a primary identity. */ }
  }
  return [...ids];
}

export async function openAlexPrimaryArticle(doi, metadata, record, source_api, reads, {read, text, doiKey, key}) {
  if (!record || doiKey(record.doi) !== doi || key(record.title) !== key(metadata.title) ||
      record.publication_year !== metadata.year) return null;
  const ids = primaryLocationIds(record);
  // A conflicting repository location is ambiguous; do not choose one by rank.
  if (ids.length !== 1) return null;
  let primary;
  try { primary = await primaryArticle(ids[0], reads, read); } catch (_) { return null; }
  const permission = strictPermission(primary.xml, {doi, title: metadata.title}, text);
  const years = primaryPublicationYears(primary.xml);
  if (!permission || !years.includes(metadata.year)) return null;
  const excerpts = permission.abstracts.map(a => primaryExcerpt(a, text)).filter(Boolean);
  const excerpt = excerpts.find(e => e.kind === 'primary_abstract_conclusion') || excerpts[0];
  if (!excerpt) return null;
  const url = 'https://doi.org/' + doi;
  const study = {title: permission.title, authors: permission.authors, year: metadata.year,
    doi, conclusion: excerpt.quote, excerpt_kind: excerpt.kind,
    licence: permission.licence, permission_text: permission.permission_text, url, source_api,
    primary_url: primary.primary_url, primary_version: primary.primary_version, version_url: primary.version_url,
    primary_repository: primary.repository, metadata_title_agrees: true, metadata_doi_agrees: true,
    primary_publication_year_agrees: true, discovery_index: 'OpenAlex', pmcid: ids[0],
    author_records: permission.author_records,
    author_scope: 'Names from explicit author-role contributors in the fetched primary article metadata.'};
  return {quote: excerpt.quote, url, study,
    attribution: `Abstract excerpt from "${study.title}", ${study.authors}, ${url}; licence ${study.licence}, verified in ${study.primary_url}. Markup/whitespace normalized; complete source section selected, not rewritten.`};
}

export async function exactPrimaryArticle(doi, metadata, reads, {read, text, doiKey, key}) {
  const url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=' +
    encodeURIComponent(`DOI:"${doi}" AND LICENSE:"cc by"`) + '&format=json&pageSize=5&resultType=core';
  let response;
  try { response = await read(url, reads, 300000); } catch (_) { return null; }
  const rows = (response.resultList?.result || []).filter(w => doiKey(w.doi) === doi &&
    key(w.title) === key(metadata.title) && /^cc[- ]by$/i.test(String(w.license || '').trim()) && /^PMC\d+$/.test(w.pmcid || ''));
  for (const row of rows.slice(0, 3)) {
    let primary;
    try { primary = await primaryArticle(row.pmcid, reads, read); } catch (_) { continue; }
    const permission = articlePermission(primary.xml, row, text);
    if (!permission) continue;
    const excerpts = permission.abstracts.map(a => primaryExcerpt(a, text)).filter(Boolean);
    const excerpt = excerpts.find(e => e.kind === 'primary_abstract_conclusion') || excerpts[0];
    if (!excerpt) continue;
    const paperURL = 'https://doi.org/' + doi;
    const study = {title: permission.title, authors: text(row.authorString), year: row.pubYear ? Number(row.pubYear) : null,
      doi, conclusion: excerpt.quote, excerpt_kind: excerpt.kind,
      licence: permission.licence, permission_text: permission.permission_text, url: paperURL, source_api: url,
      primary_url: primary.primary_url, primary_version: primary.primary_version, version_url: primary.version_url,
      primary_repository: primary.repository, metadata_title_agrees: true, metadata_doi_agrees: true};
    return {quote: excerpt.quote, url: paperURL, study,
      attribution: `Abstract excerpt from "${study.title}", ${study.authors || 'authors available at the article URL'}, ${paperURL}; licence ${study.licence}, verified in ${study.primary_url}. Markup/whitespace normalized; complete source section selected, not rewritten.`};
  }
  return null;
}
