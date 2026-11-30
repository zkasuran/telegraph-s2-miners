// One bounded DOI-identity lookup. Index licence filters are intentionally absent:
// only the primary document can grant reuse permission. Its checks still run.
export async function exactDoiBatch(dois, reads, read) {
  if (!Array.isArray(dois) || dois.length < 2 || dois.length > 6 ||
      dois.some(d => typeof d !== 'string' || !/^10\.\d{4,9}\/[^\s,"<>]+$/i.test(d)) ||
      new Set(dois.map(d => d.toLowerCase())).size !== dois.length)
    throw new TypeError('Supply a complete list of two to six distinct DOI identities.');
  const requested = new Set(dois.map(d => d.toLowerCase()));
  const query = '(' + [...requested].map(d => `DOI:"${d}"`).join(' OR ') + ')';
  const source_api = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' +
    new URLSearchParams({query, format:'json', pageSize:'25', resultType:'lite'});
  const data = await read(source_api, reads, 300000);
  const records = data?.resultList?.result;
  if (!Array.isArray(records) || !Number.isInteger(Number(data.hitCount)) ||
      Number(data.hitCount) !== records.length || records.length > 25)
    throw new Error('Exact DOI discovery was incomplete; no source was substituted.');
  const rows = new Map();
  for (const row of records) {
    const doi = String(row.doi || '').toLowerCase();
    if (!requested.has(doi) || rows.has(doi) || !/^PMC\d+$/.test(row.pmcid || '') ||
        !['MED','PMC'].includes(row.source) || !row.title ||
        /\b(protocol|retracted|retraction|correction|erratum)\b/i.test(row.title))
      throw new Error('Exact DOI discovery returned an unexpected, duplicate or unusable identity.');
    rows.set(doi, row);
  }
  if (rows.size !== requested.size)
    throw new Error('Not every requested DOI resolved; no different source was substituted.');
  return {rows, source_api, query};
}
