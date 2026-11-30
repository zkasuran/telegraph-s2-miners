// NLM's documented, anonymous PMC Article Dataset. Resolve actual numeric
// article versions; never assume version 1 or use an unbounded bucket listing.
const REPOSITORY = 'https://pmc-oa-opendata.s3.amazonaws.com/';
export function articleVersions(xml, pmcid) {
  if (!/^PMC\d+$/.test(pmcid)) throw new Error('Invalid primary article identifier');
  if (!/<IsTruncated>\s*false\s*<\/IsTruncated>/.test(xml))
    throw new Error('Incomplete primary article version listing');
  const versions = [...String(xml).matchAll(/<CommonPrefixes>\s*<Prefix>([^<]+)<\/Prefix>\s*<\/CommonPrefixes>/g)]
    .map(m => m[1]).filter(prefix => prefix.startsWith(pmcid + '.') &&
      new RegExp('^' + pmcid + '\\.[1-9]\\d*/$').test(prefix));
  if (!versions.length || versions.length > 32) throw new Error('No bounded primary article version');
  return versions.sort((a, b) => Number(b.slice(pmcid.length + 1, -1)) - Number(a.slice(pmcid.length + 1, -1)));
}
export async function primaryArticle(pmcid, reads, read) {
  if (!/^PMC\d+$/.test(pmcid)) throw new Error('Invalid primary article identifier');
  const version_url = REPOSITORY + '?' + new URLSearchParams({
    'list-type': '2', prefix: pmcid + '.', delimiter: '/', 'max-keys': '32'});
  const versions = articleVersions(await read(version_url, reads, 300000, 'text'), pmcid);
  const prefix = versions[0], version = prefix.slice(0, -1);
  const primary_url = REPOSITORY + prefix + version + '.xml';
  const xml = await read(primary_url, reads, 300000, 'xml-prefix');
  // The PMCID must be in this primary document as well as its object key.
  const articleMeta = xml.match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1] || '';
  const ids = [...articleMeta.matchAll(/<article-id\b([^>]*)>([\s\S]*?)<\/article-id>/g)];
  if (!ids.some(([, attrs, value]) => /pub-id-type=["'](?:pmc|pmcid)["']/.test(attrs) &&
      value.trim().replace(/^PMC/i, '') === pmcid.slice(3)))
    throw new Error('Primary repository PMCID disagreement');
  return {xml, primary_url, version_url, primary_version: version,
    repository: 'NLM PMC Article Dataset (public S3)'};
}
