// Source-extractive synthesis findings. No generated scientific text or topic tables.
import { primaryMetadata } from './primary_metadata.mjs';
import { primaryArticle } from './primary_repository.mjs';
const API = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const UA = 'telegraph-scholar/23.1 (keyless licensed research excerpts)';
const recent = new Map();
const FRESH_MS = 5 * 60 * 1000, MAX_AGE_MS = 60 * 60 * 1000;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const text = value => String(value || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, ' ').trim();

export function excerpt(abstract) {
  // Keep negations and qualifiers, and stop only at a complete sentence boundary.
  const body = text(abstract);
  const marked = [...body.matchAll(/(?:^|[.!?]\s+)(?:conclusions?(?: and relevance)?|interpretation)\s*[:.]?\s+/gi)].pop();
  const section = marked ? body.slice(marked.index + marked[0].length) : body;
  const usable = section.replace(/\s+(?:Keywords|Trial registration|Funding|Acknowledgments)\s*:.*$/i, '');
  const sentences = usable.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).filter(s => /[.!?]["')]*$/.test(s));
  if (!sentences.length) return null;
  const selected = marked ? sentences.slice(0, 2) : sentences.slice(-2);
  // A long complete sentence is more faithful than silently cutting its proposition.
  const quote = selected.join(' ');
  if (quote.length < 40 || quote.length > 2400) return null;
  return {conc: quote, excerpt_kind: marked ? 'labelled_abstract_conclusion' : 'abstract_excerpt'};
}

async function read(url, reads, format = 'json') {
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = new Date().toISOString();
    try {
      const response = await fetch(url, {headers: {'accept': format !== 'json' ? 'application/xml' : 'application/json', 'user-agent': UA},
        signal: AbortSignal.timeout(6000)});
      reads.push({url, status: response.status, started_at: started, attempt});
      if (!response.ok) {
        // Leave rate limiting alone; one bounded backoff is only for transient 5xx.
        if (attempt === 0 && response.status >= 500) { await pause(600); continue; }
        return null;
      }
      if (format === 'xml-prefix') return (await primaryMetadata(response)).text;
      if (format === 'text') {
        const body = await response.text();
        if (new TextEncoder().encode(body).length > 1048576) throw new Error('Primary version listing too large');
        return body;
      }
      return await response.json();
    } catch (error) {
      reads.push({url, error: error.name, started_at: started, attempt});
      if (attempt === 0) await pause(600);
    }
  }
  return null;
}

const norm = value => text(value).toLowerCase().replace(/[^a-z0-9]/g, '');
async function primaryPermission(candidate, reads) {
  let primary;
  try { primary = await primaryArticle(candidate.w.pmcid, reads, (u,r,ttl,f) => read(u,r,f)); }
  catch (_) { return null; }
  const {xml, primary_url} = primary;
  if (!xml) return null;
  const meta = xml.match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1];
  if (!meta) return null; // A truncated document must contain the complete metadata.
  const permissions = meta.match(/<permissions\b[^>]*>([\s\S]*?)<\/permissions>/)?.[1] || '';
  const license_url = permissions.match(/https?:\/\/(?:www\.)?creativecommons\.org\/licenses\/by\/[0-9.]+\//)?.[0];
  if (!license_url) return null;
  const ids = [...meta.matchAll(/<article-id\b([^>]*)>([\s\S]*?)<\/article-id>/g)];
  if (!ids.some(([, attrs, value]) => /pub-id-type=["']doi["']/.test(attrs) && text(value).toLowerCase() === candidate.w.doi.toLowerCase())) return null;
  const abstract = [...meta.matchAll(/<abstract\b[^>]*>([\s\S]*?)<\/abstract>/g)].map(m => text(m[1])).join(' ');
  if (!norm(abstract).includes(norm(candidate.conc))) return null;
  const title = meta.match(/<article-title\b[^>]*>([\s\S]*?)<\/article-title>/)?.[1];
  if (norm(title) !== norm(candidate.w.title)) return null;
  const crossref_url = 'https://api.crossref.org/works/' + encodeURIComponent(candidate.w.doi.toLowerCase());
  const crossref = (await read(crossref_url, reads))?.message;
  if (!crossref || norm(crossref.title?.[0]) !== norm(candidate.w.title) ||
      String(crossref.DOI).toLowerCase() !== candidate.w.doi.toLowerCase()) return null;
  return {primary_url, license_url, primary_version:primary.primary_version, version_url:primary.version_url,
    bibliographic_check:{source:crossref_url,doi_agrees:true,title_agrees:true,
      scope:'Bibliographic identity only, not independent replication of findings.'}};
}

export async function findSynthesisFinding(topic, terms, reads = []) {
  const key = String(topic).trim().toLowerCase();
  const cached = recent.get(key), now = Date.now();
  if (cached && now - cached.at < FRESH_MS)
    return {...cached.value, retrieval: 'cached_verified_source', cache_age_seconds: Math.floor((now - cached.at) / 1000)};
  const words = [...new Set(terms)].slice(0, 5);
  if (!words.length) return null;
  const plans = [...new Set([
    words.slice(0, 3).map(w => `TITLE:"${w}"`).join(' AND '),
    words.map(w => `"${w}"`).join(' AND ')
  ])];
  for (const plan of plans) {
    const url = `${API}?${new URLSearchParams({query: `${plan} AND LICENSE:"cc by" AND IN_PMC:y`,
      format: 'json', pageSize: '25', resultType: 'core', sort: 'CITED desc'})}`;
    const data = await read(url, reads);
    const candidates = [];
    for (const w of data?.resultList?.result || []) {
      if (String(w.license || '').toLowerCase() !== 'cc by' || !/^PMC\d+$/.test(w.pmcid || '') || !w.doi) continue;
      const title = text(w.title), normalized = title.toLowerCase();
      const overlap = words.filter(word => normalized.includes(word)).length;
      if (overlap < Math.min(2, words.length)) continue;
      const quote = excerpt(w.abstractText);
      if (!quote) continue;
      candidates.push({...quote, overlap, citations: Number(w.citedByCount || 0), w: {
        title, licence: w.license, doi: w.doi, pmcid: w.pmcid,
        authors: text(w.authorString), year: w.pubYear ? Number(w.pubYear) : null
      }});
    }
    candidates.sort((a, b) => b.overlap - a.overlap || b.citations - a.citations);
    for (const candidate of candidates.slice(0, 3)) {
      const permission = await primaryPermission(candidate, reads);
      if (!permission) continue;
      const value = {...candidate, ...permission, source_api: url, source_reads: reads,
        retrieved_at: new Date().toISOString(), retrieval: 'live_source', cache_age_seconds: 0};
      recent.set(key, {at: Date.now(), value});
      if (recent.size > 128) recent.delete(recent.keys().next().value);
      return value;
    }
    // Do not multiply requests during an outage; retain the last genuine quotation.
    if (!data) break;
    await pause(250);
  }
  if (cached && Date.now() - cached.at < MAX_AGE_MS)
    return {...cached.value, retrieval: 'cached_source_after_refresh_failure', refresh_reads: reads,
      cache_age_seconds: Math.floor((Date.now() - cached.at) / 1000)};
  return null;
}
