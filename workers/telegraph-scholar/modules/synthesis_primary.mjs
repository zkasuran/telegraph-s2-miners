// Synthesis-only transport fallback. Europe PMC exposes the deposited primary
// article XML too; never substitute an index abstract or a different article.
import { primaryArticle as repositoryArticle } from './primary_repository.mjs';

export async function primaryArticle(pmcid, reads, read) {
  const start = reads.length;
  try { return await repositoryArticle(pmcid, reads, read); }
  catch (error) {
    const failed = reads.slice(start);
    const transient = failed.some(r => ['TimeoutError', 'AbortError', 'TypeError'].includes(r.error) ||
      [429, 500, 502, 503, 504].includes(r.status));
    // Do not circumvent a rate limit or a completed identity/version failure.
    if (!transient || failed.some(r => r.status === 429)) throw error;
    const primary_url = 'https://www.ebi.ac.uk/europepmc/webservices/rest/' + pmcid + '/fullTextXML';
    const xml = await read(primary_url, reads, 300000, 'xml-prefix', {timeout_ms: 4000});
    const metadata = xml.match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1] || '';
    const ids = [...metadata.matchAll(/<article-id\b([^>]*)>([\s\S]*?)<\/article-id>/g)];
    if (!ids.some(([, attrs, value]) => /pub-id-type=["'](?:pmc|pmcid)["']/.test(attrs) &&
        value.trim().replace(/^PMC/i, '') === pmcid.slice(3)))
      throw new Error('Primary XML fallback PMCID disagreement');
    const bibliographic_years = [...metadata.matchAll(/<pub-date\b[^>]*>([\s\S]*?)<\/pub-date>/gi)]
      .map(m=>Number(m[1].match(/<year\b[^>]*>\s*(\d{4})\s*<\/year>/i)?.[1]))
      .filter(y=>Number.isInteger(y) && y>=1900 && y<=2099);
    return {xml, primary_url, primary_version: null, version_url: null,
      bibliographic_years:[...new Set(bibliographic_years)],
      repository: 'Europe PMC deposited full-text XML',
      transport_fallback: {used: true, reason: 'Observed transient NLM S3 retrieval failure',
        version_scope: 'The mirror does not expose an independently verified numeric repository version.',
        date_scope: 'Untyped pub-date years corroborate bibliography only; they cannot establish an earliest electronic/print publication year.'}};
  }
}
