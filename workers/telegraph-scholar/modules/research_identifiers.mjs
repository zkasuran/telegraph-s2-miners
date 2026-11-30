// Exact public-identifier resolution for complete bibliographic requests. Every
// answer value is still projected by the existing DOI route from fetched records.
import { researchQuery as retrieve } from './research_request.mjs';

const API = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search';
const UA = 'telegraph-scholar-miner/50 (zkasuran; exact public PMID metadata; sequential reads)';
const memo = new Map();
let nextRead = 0, retryAt = 0;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const identity = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// The whole request must match. Unsupported scientific, historical, identity,
// population, comparison or source constraints cannot be partially consumed.
const field = '(?:title|publication year|year|(?:listed )?authors?|author count|(?:first|last)(?: listed)? author|first and last(?: listed)? authors|publisher|publication type|(?:current )?(?:Crossref|OpenAlex)(?: indexed)? (?:citation|reference) count|(?:online|print) publication date)';
const grammar = new RegExp('^(?:(?:can|could|would)\\s+you\\s+)?(?:please\\s+)?(?:give|provide|list|what\\s+(?:is|are)|who\\s+(?:is|are))\\s+(?:the\\s+)?(' + field + '(?:\\s+(?:and|&)\\s+(?:the\\s+)?' + field + ')*)\\s+(?:for|of)\\s+(?:(?:the\\s+)?(?:study|paper|article|record)\\s+(?:with\\s+)?)?PMID\\s*:?\\s*([1-9]\\d{0,8})[.!?]*$', 'i');

export function pubmedMetadataRequest(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  // A canonical PubMed page URL identifies the same exact MED record as a PMID.
  // Replace only its complete HTTPS host/path token at the end of a supported
  // full metadata request. Fragments, queries, extra fields/constraints, other
  // hosts, multiple identities and caller-supplied titles cannot be discarded.
  // No caller URL is fetched; the fixed public API and identity gates remain.
  const url = question.match(/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/([1-9]\d{0,8})\/?(?=[.!?]*$)/i);
  const normalized = url ? question.slice(0, url.index) + 'PMID ' + url[1] + question.slice(url.index + url[0].length) : question;
  const match = normalized.match(grammar);
  if (!match || (normalized.match(/\bPMID\b/gi) || []).length !== 1) return null;
  // OpenAlex reference metrics remain unsupported by the original DOI route.
  if (/OpenAlex(?: indexed)? reference count/i.test(match[1])) return null;
  return {question, pmid: match[2], requested_field_phrase: match[1],
    ...(url ? {normalized_question: normalized, identifier_form: 'canonical_pubmed_url'} : {})};
}

async function beforeDeadline(promise, deadline) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new DOMException('Identifier lookup timed out', 'TimeoutError')),
        Math.max(0, deadline - Date.now()));
    })]);
  } finally { clearTimeout(timer); }
}

function unavailable(message, reads) {
  const error = new Error(message); error.reads = reads; throw error;
}

async function exactRecord(pmid, reads) {
  const url = API + '?' + new URLSearchParams({query: `EXT_ID:${pmid} AND SRC:MED`,
    format: 'json', pageSize: '2', resultType: 'core'});
  const hit = memo.get(pmid);
  if (hit && Date.now() - hit.at < 300000) {
    reads.push({...hit.read, cache_hit: true});
    return {record: hit.record, url};
  }
  if (Date.now() < retryAt) unavailable('Identifier source is in server-directed cooldown.',
    [{url, status: null, skipped: 'server_retry_after', retry_at: new Date(retryAt).toISOString()}]);
  const pause = Math.max(0, nextRead - Date.now());
  nextRead = Date.now() + pause + 500;
  await wait(pause);
  const started = Date.now(), deadline = started + 15000;
  const trace = {url, status: null, fetched_at: new Date().toISOString(), cache_hit: false};
  reads.push(trace);
  try {
    const response = await beforeDeadline(fetch(url, {headers: {'Accept':'application/json', 'User-Agent':UA},
      signal: AbortSignal.timeout(15000)}), deadline);
    trace.status = response.status;
    if (response.status === 429 || response.status === 503) {
      const h = response.headers.get('Retry-After');
      const delay = h && /^\d+(?:\.\d+)?$/.test(h.trim()) ? Number(h) * 1000 : Date.parse(h || '') - Date.now();
      retryAt = Date.now() + (Number.isFinite(delay) && delay > 0 ? delay : 60000);
    }
    if (!response.ok) unavailable(`Identifier source HTTP ${response.status}.`, reads);
    const data = await beforeDeadline(response.json(), deadline);
    const rows = data?.resultList?.result || [];
    if (data?.hitCount !== 1 || rows.length !== 1 || rows[0].source !== 'MED' || String(rows[0].id) !== pmid)
      unavailable('No unique exact MED record was returned for the requested PMID.', reads);
    const record = rows[0];
    if (!record.title || !/^10\.\d{4,9}\/\S+$/i.test(record.doi || ''))
      unavailable('The exact PMID record lacks the title or DOI required for identity verification.', reads);
    trace.elapsed_ms = Date.now() - started;
    memo.set(pmid, {record, read: {...trace}, at: Date.now()});
    if (memo.size > 64) memo.delete(memo.keys().next().value);
    return {record, url};
  } catch (error) {
    trace.elapsed_ms = Date.now() - started;
    if (!error.reads) { trace.error = error.name || 'transport_error'; error.reads = reads; }
    throw error;
  } finally { nextRead = Math.max(nextRead, Date.now() + 500); }
}

export async function researchQuery(raw) {
  const plan = pubmedMetadataRequest(raw);
  if (!plan) return retrieve(raw);
  const reads = [];
  const {record, url} = await exactRecord(plan.pmid, reads);
  const doi = record.doi.toLowerCase();
  // Replace only the identifier marker; every requested field and operation
  // remains verbatim, including current index-specific metric scopes.
  const retrieval_question = (plan.normalized_question || plan.question).replace(/\bPMID\s*:?\s*[1-9]\d{0,8}\b/i, 'DOI ' + doi);
  let result;
  try { result = await retrieve(retrieval_question); }
  catch (error) { error.reads = [...reads, ...(error.reads || [])]; throw error; }
  if (result.doi !== doi || identity(result.title) !== identity(record.title))
    unavailable('The exact PMID and resolved DOI/title records disagree; no substitute was returned.',
      [...reads, ...(result.source_reads || [])]);
  const sources = [...new Set([...(result.sources || []), url])];
  return {...result, question: plan.question, sources, source_count: sources.length,
    source_reads: [...reads, ...(result.source_reads || [])],
    identifier_resolution: {pmid: plan.pmid, doi, title: record.title, source_api: url, source: 'MED',
      exact_identifier_verified: true, doi_title_verified: true,
      scope: 'Exact public index identity followed by existing DOI bibliographic projections. Indexes may share publisher deposits; this is not independent replication of findings.'},
    request_interpretation: {...result.request_interpretation, retrieval_question,
       requested_field_phrase: plan.requested_field_phrase,
       request_operation: plan.identifier_form ? 'pubmed_url_bibliographic_metadata' : 'pubmed_bibliographic_metadata',
       scope: plan.identifier_form ?
         'Only the complete canonical HTTPS PubMed URL in a supported metadata request is normalized to its PMID and replaced by its exact fetched DOI. The original question and every requested field are retained; fixed public MED, DOI and title identity checks apply. No caller URL is fetched or unsupported constraint discarded.' :
         'Only the PMID marker in a complete supported metadata request is replaced by its exact fetched DOI. All requested fields are retained; conflicting identities, absent data and unsupported constraints are never guessed.'}};
}
