// Owner-authorized SEC publication fallback. Same source licence as worker.mjs.
import {periodWindow, filingEntityWindow, entityInput, findIssuer, columnRows, filingTitle} from '../deployed/worker.mjs';
import {issuerName, issuerNameMatches} from '../deployed/issuer-name.mjs';

const SEARCH = 'https://efts.sec.gov/LATEST/search-index';
const TICKERS = 'https://www.sec.gov/files/company_tickers.json';
const UA = 'zkasuran TelegraphS2 filing monitor zkasuran@gmail.com';
// Exact periodic reports only. All-form searches can associate issuers with
// other parties' filings; those searches do not replace submissions counts.
const REPORT_FORMS = new Set(['10-K', '10-K/A', '10-Q', '10-Q/A']);
const memo = new Map();
let nextRead = 0;
const pause = ms => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
const nameKey = value => issuerName(value).key;
const requireSource = (test, message) => { if (!test) throw new Error(message); };

async function readJSON(url, deadline) {
  const cached = memo.get(url);
  if (cached && Date.now() - cached.at >= 0 && Date.now() - cached.at < 10000) return cached;
  const slot = Math.max(nextRead, Date.now()); nextRead = slot + 350;
  requireSource(slot + 100 < deadline, 'Source deadline');
  await pause(slot - Date.now());
  const response = await fetch(url, {headers: {'user-agent': UA, accept: 'application/json'},
    redirect: 'manual', signal: AbortSignal.timeout(Math.min(4000, deadline - Date.now()))});
  if (!response.ok) { await response.body?.cancel(); throw new Error('SEC source HTTP ' + response.status); }
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.byteLength; requireSource(size <= 2000000, 'Source too large'); chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const result = {data: JSON.parse(new TextDecoder('utf8', {fatal: true}).decode(bytes)), at: Date.now()};
  memo.set(url, result);
  while (memo.size > 8) memo.delete(memo.keys().next().value);
  return result;
}

async function issuerIdentity(issuer, deadline) {
  const named = /^(.+?)\s*\(CIK\s+(\d{1,10})\)$/i.exec(issuer);
  const numeric = /^(?:CIK\s*)?(\d{1,10})$/i.exec(issuer);
  if (named || numeric) {
    const cik = Number(named ? named[2] : numeric[1]); requireSource(cik > 0, 'Invalid CIK');
    return {cik, claimed: named ? named[1].trim() : null, sources: []};
  }
  const live = await readJSON(TICKERS, deadline), data = live.data;
  requireSource(data && typeof data === 'object' && !Array.isArray(data), 'Invalid SEC directory');
  const rows = Object.values(data);
  requireSource(rows.length <= 20000 && rows.every(r => Number.isInteger(r.cik_str) && r.cik_str > 0 && typeof r.ticker === 'string' && typeof r.title === 'string'), 'Invalid SEC directory rows');
  const match = findIssuer(rows, issuer); requireSource(match, 'No exact SEC issuer');
  return {cik: match.cik_str, claimed: match.title, ticker: match.ticker, sources: [TICKERS]};
}

function displayIdentity(hit, id) {
  const source = hit?._source, cikText = String(id.cik).padStart(10, '0');
  requireSource(source && Array.isArray(source.ciks) && Array.isArray(source.display_names) && source.ciks.length === source.display_names.length, 'Invalid search issuer arrays');
  const positions = source.ciks.flatMap((cik, i) => cik === cikText ? [i] : []);
  requireSource(positions.length === 1, 'Issuer CIK absent or duplicated');
  const display = source.display_names[positions[0]];
  requireSource(typeof display === 'string' && display.length <= 1024 && display.endsWith(`(CIK ${cikText})`), 'Invalid SEC display identity');
  const stripped = display.slice(0, -`(CIK ${cikText})`.length).trim();
  const tickerList = /\s+\(([^()]*)\)$/.exec(stripped);
  const name = tickerList ? stripped.slice(0, tickerList.index).trim() : stripped;
  const tickers = tickerList ? tickerList[1].split(',').map(s => s.trim().toUpperCase()) : [];
  requireSource(name && (!id.claimed || issuerNameMatches(name, id.claimed) || tickers.includes(id.claimed.toUpperCase()) || (id.ticker && tickers.includes(id.ticker.toUpperCase()))), 'SEC issuer mismatch');
  return {display, name};
}

export async function reportingFormFallback(params, originalError, started = Date.now()) {
  const entity = params.get('entity') || '', period = params.get('period') || '', now = new Date();
  const window = periodWindow(period, now), normalized = filingEntityWindow(entity, window, now);
  const {issuer, form} = entityInput(normalized, params.get('form') || '');
  requireSource(REPORT_FORMS.has(form) && window.start >= '2001-01-01', 'Unsupported alternate-source scope');
  const deadline = started + 17000, id = await issuerIdentity(issuer, deadline);
  const records = [], seen = new Set(), sources = [...id.sources];
  let total = null, display = null, name = null, oldest = window.end, retrieved = null;
  for (let page = 0; page < 6; page++) {
    const url = new URL(SEARCH);
    url.search = new URLSearchParams({dateRange: 'custom', startdt: window.start, enddt: window.end,
      ciks: String(id.cik).padStart(10, '0'), forms: form, from: String(page * 100), size: '100'});
    const live = await readJSON(url.href, deadline), data = live.data;
    requireSource(data?.timed_out === false && data?._shards?.failed === 0 &&
      data.hits?.total?.relation === 'eq' && Number.isInteger(data.hits.total.value) &&
      data.hits.total.value >= 0 && data.hits.total.value <= 500 && Array.isArray(data.hits.hits), 'Incomplete SEC search');
    if (total === null) total = data.hits.total.value;
    requireSource(total === data.hits.total.value && data.hits.hits.length === Math.min(100, total - page * 100), 'SEC search pagination shifted');
    sources.push(url.href); retrieved ||= live.at;
    for (const hit of data.hits.hits) {
      const source = hit._source, identity = displayIdentity(hit, id);
      if (!display) { display = identity.display; name = identity.name; }
      requireSource(nameKey(identity.name) === nameKey(name), 'Issuer changed during search');
      requireSource(source.sequence === 1 && source.form === source.file_type &&
        typeof source.adsh === 'string' && typeof hit._id === 'string' && hit._id.startsWith(source.adsh + ':'), 'Not a primary filing document');
      requireSource(source.file_date >= window.start && source.file_date <= oldest && !seen.has(source.adsh), 'Search duplicate or unordered date');
      oldest = source.file_date; seen.add(source.adsh);
      requireSource(source.xsl == null || typeof source.xsl === 'string' && /^[a-zA-Z0-9_.-]+$/.test(source.xsl), 'Unsafe SEC stylesheet');
      const filename = hit._id.slice(source.adsh.length + 1), document = source.xsl ? `${source.xsl}/${filename}` : filename;
      requireSource(filename.length > 0, 'Missing primary document');
      // SEC forms search may include amendments. Retain the user's exact code.
      const rows = columnRows({accessionNumber: [source.adsh], filingDate: [source.file_date],
        form: [source.file_type], primaryDocument: [document], reportDate: [source.period_ending || null],
        primaryDocDescription: [source.file_description || null]}, id.cik, true, null, url.href);
      if (source.form === form) { delete rows[0].current; records.push(rows[0]); }
    }
    if ((page + 1) * 100 >= total) break;
  }
  requireSource(seen.size === total && total > 0 && display, 'Unproven empty or truncated search');
  records.sort((a, b) => b.filing_date.localeCompare(a.filing_date) || b.accession_number.localeCompare(a.accession_number));
  // Keep these metadata URLs independent of the submissions manifest. A report
  // can move out of submissions.recent while that source is unavailable.
  for (const record of records) record.url = 'https://telegraph-s2-filing.margyn.workers.dev/report-filing?' +
    new URLSearchParams({cik: String(id.cik).padStart(10, '0'), accession: record.accession_number,
      form, start: window.start, end: window.end});
  const count = records.length, source = sources[id.sources.length];
  let summary = `${name} (CIK ${String(id.cik).padStart(10, '0')}): ${count} exact ${form} SEC EDGAR filings dated ${window.start} through ${window.end}, inclusive filing dates. Verified from all ${total} primary-document results in the official SEC full-text index; submissions metadata is temporarily unavailable. `;
  summary += form.endsWith('/A') ? 'Only the exact amendment form is counted. ' : 'Amendments are excluded. ';
  if (!window.complete_requested_period) summary += 'The requested period is not finalized; this is the indexed count to date. ';
  summary += 'The index may lag new filings or metadata corrections. Acceptance timestamps are unavailable from this source and remain null; reporting-period ends are not filing dates.';
  if (count) summary += '\nNewest first:\n' + records.slice(0, 3).map(r => `${filingTitle(r)}\nSEC document: ${r.document_url || r.index_url}`).join('\n');
  return {status: 'ok', intent: 'REGULATORY_FILING_MONITOR_GENERAL', entity, period, filing_count: count,
    filings: records.map(filingTitle), urls: records.map(r => r.url), records, summary,
    source, sources, as_of: new Date(retrieved).toISOString(), checked_at: new Date().toISOString(), confidence: 0.95,
    issuer: name, issuer_display: display, cik: String(id.cik).padStart(10, '0'), form,
    provider: 'SEC EDGAR full-text index', form_counts: count ? {[form]: count} : {}, window,
    coverage_complete: window.complete_requested_period, source_coverage_complete: true,
    count_basis: 'Distinct primary-document accessions in fully enumerated SEC EDGAR full-text index, exact CIK, filing dates and form. Not an assertion about unindexed or paper filings.',
    form_filter: {mode: 'exact', form, amendments: form.endsWith('/A') ? 'only exact amendment form' : 'excluded'},
    submissions_error: originalError, unavailable_metadata: ['accepted_at', 'accepted_at_source', 'accepted_at_eastern', 'acceptance_timezone', 'items'],
    attribution: 'Source: U.S. Securities and Exchange Commission public EDGAR search metadata; no SEC endorsement.',
    limits: 'Alternate publication used only for exact 10-K and 10-Q (including exact /A), dates since 2001, up to 500 primary-document search hits and 17 seconds total. Empty results without a source-verified identity, incomplete pagination, nonprimary hits and source failures are refused.'};
}

export async function reportingFormDetail(params) {
  requireSource([...params.keys()].every(k => ['cik', 'accession', 'form', 'start', 'end'].includes(k)) &&
    [...params.keys()].every(k => params.getAll(k).length === 1), 'Invalid detail parameters');
  requireSource(/^\d{10}$/.test(params.get('cik') || '') && /^\d{10}-\d{2}-\d{6}$/.test(params.get('accession') || ''), 'Invalid filing identity');
  const answer = await reportingFormFallback(new URLSearchParams({entity: `CIK ${params.get('cik')} ${params.get('form')}`,
    period: `${params.get('start')} to ${params.get('end')}`}), null);
  const matches = answer.records.filter(r => r.accession_number === params.get('accession'));
  requireSource(matches.length === 1, 'Exact filing not found');
  return {status: 'ok', kind: 'sec_filing_metadata', issuer: answer.issuer, cik: answer.cik,
    record: matches[0], summary: `${answer.issuer}: ${filingTitle(matches[0])}. Exact accession and CIK verified in the official SEC full-text index. Acceptance timestamps are unavailable from this publication.`,
    source: matches[0].source, sources: answer.sources, as_of: answer.as_of, checked_at: answer.checked_at,
    provider: answer.provider, attribution: answer.attribution, unavailable_metadata: answer.unavailable_metadata,
    limits: 'SEC full-text primary-document metadata only, within the requested exact reporting form and dates; no filing body or invented acceptance timestamp.'};
}
