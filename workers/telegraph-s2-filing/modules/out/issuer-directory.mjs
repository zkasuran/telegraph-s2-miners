// Owner-authorized repair. Public SEC identity metadata, never stored counts.
import {periodWindow, filingEntityWindow, entityInput, findIssuer} from '../deployed/deployed/worker.mjs';
import {verifyADR} from './adr-identity.mjs';
import {gentleSEC} from '../repair/sec-retry.mjs';
import {rememberSource, recoverSource} from '../repair/source-snapshot.mjs';
import {fiscalYear} from '../deployed/deployed/fiscal-period.mjs';

const DIRECTORY = 'https://efts.sec.gov/LATEST/search-index';
const UA = 'zkasuran TelegraphS2 filing monitor zkasuran@gmail.com';
let nextRead = 0;
const recentDirectory = new Map();
const requireSource = (condition, message) => { if (!condition) throw new Error(message); };

function htmlText(text) {
  const named = {amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' '};
  requireSource(!/[<>]/.test(text), 'Unexpected company profile markup');
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity) => {
    if (entity[0] !== '#') {
      requireSource(Object.hasOwn(named, entity), 'Unknown company profile entity');
      return named[entity];
    }
    const value = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    requireSource(value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff), 'Invalid company profile entity');
    return String.fromCodePoint(value);
  }).trim();
}

// A second official SEC identity source, not an alternate route to the search
// index. Accept only a single resolved company profile, never a search hit list.
async function companyProfile(name, deadline) {
  const url = new URL('https://www.sec.gov/cgi-bin/browse-edgar');
  for (const [key, value] of Object.entries({action: 'getcompany', company: name, owner: 'exclude', count: '100', hidefilings: '1'})) url.searchParams.set(key, value);
  const slot = Math.max(Date.now(), nextRead); nextRead = slot + 350;
  requireSource(slot + 300 < deadline, 'Company profile deadline');
  if (slot > Date.now()) await new Promise(resolve => setTimeout(resolve, slot - Date.now()));
  const response = await fetch(url, {headers: {'user-agent': UA, accept: 'text/html'}, redirect: 'manual',
    signal: AbortSignal.timeout(Math.min(2500, deadline - Date.now()))});
  if (!response.ok) { await response.body?.cancel(); throw new Error('Company profile HTTP ' + response.status); }
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.byteLength; requireSource(size <= 65536, 'Company profile exceeds bound'); chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const html = new TextDecoder('utf8', {fatal: true}).decode(bytes), at = Date.now();
  requireSource(/<title>EDGAR Search Results<\/title>/.test(html) && /<\/html>\s*$/i.test(html), 'Incomplete company profile');
  const spans = [...html.matchAll(/<span class="companyName">([\s\S]*?)<\/span>/g)];
  if (!spans.length && /<div class="noCompanyMatch">No matching companies\.<\/div>/.test(html)) return null;
  requireSource(spans.length === 1, 'Ambiguous or unsupported company search');
  const match = /^([^<>]+?)\s*<acronym title="Central Index Key">CIK<\/acronym>#: <a href="([^"]+)">(\d{10}) \(see all company filings\)<\/a>$/.exec(spans[0][1]);
  requireSource(match && Number(match[3]) > 0, 'Malformed company profile identity');
  const link = new URL(htmlText(match[2]), url);
  requireSource(link.origin === url.origin && link.pathname === url.pathname && link.searchParams.get('action') === 'getcompany' &&
    link.searchParams.get('CIK') === match[3], 'Company profile CIK link disagrees');
  const row = {cik_str: Number(match[3]), title: htmlText(match[1]), ticker: ''};
  requireSource(findIssuer([row], name), 'Company profile is not an exact name match');
  return {...row, source: url.href, retrieved_at: new Date(at).toISOString(),
    observations: [{url: url.href, at, as_of: new Date(at).toISOString(), via: 'upstream'}],
    method: 'Single SEC company-search profile, exact legal-name match and matching CIK link; independently revalidated against SEC submissions name or former name'};
}

async function exactHint(name, deadline, store) {
  const url = new URL(DIRECTORY);
  // This is the official public client's company-hints request parameter.
  // It is not a filing-text search; fuzzy hits are never accepted as identities.
  url.searchParams.set('keysTyped', name);
  let record = recentDirectory.get(url.href);
  if (!record || Date.now() - record.at < 0 || Date.now() - record.at >= 10000) {
    recentDirectory.delete(url.href);
    try {
      const slot = Math.max(Date.now(), nextRead); nextRead = slot + 350;
      requireSource(slot + 100 < deadline, 'Issuer directory deadline');
      if (slot > Date.now()) await new Promise(resolve => setTimeout(resolve, slot - Date.now()));
      const response = await gentleSEC(url, {headers: {'user-agent': UA, accept: 'application/json'},
        redirect: 'manual', signal: AbortSignal.timeout(Math.min(3000, deadline - Date.now()))}, deadline);
      if (!response.ok) { await response.body?.cancel(); throw new Error('SEC directory HTTP ' + response.status); }
      const reader = response.body.getReader(), chunks = []; let size = 0;
      try {
        while (true) {
          const {done, value} = await reader.read(); if (done) break;
          size += value.byteLength; requireSource(size <= 65536, 'Issuer directory exceeds bound'); chunks.push(value);
        }
      } finally { await reader.cancel().catch(() => {}); }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const at = Date.now();
      record = {data: JSON.parse(new TextDecoder('utf8', {fatal: true}).decode(bytes)), at,
        as_of: new Date(at).toISOString(), via: 'upstream'};
    } catch (error) {
      record = await recoverSource(url.href, {code: 'upstream_unavailable', message: error.message});
      if (!record) throw error;
    }
  } else record = {...record, via: 'memory_cache'};
  const data = record.data, total = data?.hits?.total;
  requireSource(data?.timed_out === false && data?._shards?.failed === 0 && total?.relation === 'eq' &&
    Number.isInteger(total.value) && total.value >= 0 && total.value <= 10 && Array.isArray(data.hits.hits) &&
    data.hits.hits.length === total.value, 'Incomplete or ambiguous issuer directory');
  const rows = data.hits.hits.map(hit => {
    requireSource(typeof hit?._id === 'string' && /^\d{1,10}$/.test(hit._id) && Number(hit._id) > 0 &&
      typeof hit._source?.entity === 'string' && hit._source.entity.length > 0 && hit._source.entity.length <= 1024,
      'Malformed issuer directory row');
    return {cik_str: Number(hit._id), title: hit._source.entity, ticker: ''};
  });
  requireSource(new Set(rows.map(row => row.cik_str)).size === rows.length, 'Duplicate issuer directory row');
  // Validate every complete source before caching, and every recovered source again.
  if (!record.source_error) {
    recentDirectory.set(url.href, record);
    while (recentDirectory.size > 16) recentDirectory.delete(recentDirectory.keys().next().value);
    await rememberSource(url.href, record);
  }
  const match = findIssuer(rows, name) || await verifyADR(rows, name, deadline, store);
  // A dated no-match cannot authorize a fresh publication-source fallback.
  if (!match && record.source_error) throw new Error(record.source_error.message);
  return match ? {...match, source: url.href, retrieved_at: record.as_of,
    observations: [{...record, url: url.href}, ...(match.observations || [])]} : null;
}

export async function resolveMissingIssuer(params, started = Date.now(), store) {
  const now = new Date(), period = params.get('period') || '';
  // Fiscal boundaries require the resolved issuer's XBRL annual context. Do
  // not pass FY syntax to the calendar parser or guess a calendar-year window.
  // The original filings route verifies the fiscal period after this lookup.
  const normalized = fiscalYear(period) === null
    ? filingEntityWindow(params.get('entity') || '', periodWindow(period, now), now)
    : params.get('entity') || '';
  const parsed = entityInput(normalized, params.get('form') || '', true), deadline = started + 6000;
  // As in the original ticker resolver, an exact full legal name takes priority
  // over interpreting its final token as a form code (for example, "SE").
  let match, form, hintedName = normalized;
  try {
    match = await exactHint(normalized, deadline, store);
    if (match) form = (params.get('form') || '').trim().replace(/\s+/g, ' ').toUpperCase();
    else {
      entityInput(normalized, params.get('form') || ''); // Preserve conflict refusals.
      if (parsed.issuer !== normalized) {
        hintedName = parsed.issuer;
        match = await exactHint(parsed.issuer, deadline, store);
      }
      form = parsed.form;
    }
  } catch (error) {
    if (!/^SEC directory HTTP (403|429|500|502|503|504)$/.test(error.message)) throw error;
    // A query containing an explicit SEC report-form suffix is not the company
    // name query. If that first lookup fails, still try the exact parsed issuer
    // on the same official hints service before depending on HTML availability.
    // Restrict this fallback to unambiguous report forms, not legal-name tokens
    // such as SE. Original form-conflict and submissions identity checks apply.
    if (hintedName === normalized && parsed.issuer !== normalized &&
        /^(?:10-K|10-Q|8-K|20-F|40-F|6-K)(?:\/A)?$/.test(parsed.form)) {
      entityInput(normalized, params.get('form') || '');
      try {
        match = await exactHint(parsed.issuer, deadline, store);
        if (match) form = parsed.form;
      } catch (parsedError) {
        if (!/^SEC directory HTTP (403|429|500|502|503|504)$/.test(parsedError.message)) throw parsedError;
      }
    }
    try {
      if (!match) {
        match = await companyProfile(normalized, deadline);
        if (match) form = (params.get('form') || '').trim().replace(/\s+/g, ' ').toUpperCase();
        else {
          entityInput(normalized, params.get('form') || '');
          if (parsed.issuer !== normalized) match = await companyProfile(parsed.issuer, deadline);
          form = parsed.form;
        }
      }
      // A missing profile is not evidence that the unavailable hints index has
      // no issuer. Preserve the original failure, including publication routing.
      if (!match) throw error;
      match.fallback_from = {source: DIRECTORY, error: error.message};
    } catch { throw error; }
  }
  requireSource(match, 'No exact SEC issuer');
  const entity = `${match.title} (CIK ${match.cik_str})`;
  requireSource(new TextEncoder().encode(entity).byteLength <= 256, 'Resolved identity exceeds request bound');
  const mapped = new URLSearchParams(params); mapped.set('entity', entity);
  if (form) mapped.set('form', form); else mapped.delete('form');
  return {params: mapped, observations: match.observations, identity: {cik: String(match.cik_str).padStart(10, '0'), name: match.title,
    source: match.source, retrieved_at: match.retrieved_at,
    method: match.method || (match.adr ? 'Complete bounded SEC company-hints /ADR variant; exact deposited-security issuer independently verified on the labelled F-6 cover page, with matching live submissions CIK/name' : 'Complete bounded SEC company-hints result, exact legal-name match; independently revalidated against submissions name or former name'),
    ...(match.fallback_from ? {fallback_from: match.fallback_from} : {}),
    ...(match.adr ? {adr: match.adr} : {})}};
}
