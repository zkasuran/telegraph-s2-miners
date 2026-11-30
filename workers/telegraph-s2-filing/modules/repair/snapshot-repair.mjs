// Owner-authorized availability repair. Only previously verified SEC answers
// may be reused, for five minutes, with their original source timestamps.
import {periodWindow} from '../deployed/deployed/worker.mjs';
import {fiscalYear} from '../deployed/deployed/fiscal-period.mjs';

const BASE = 'https://telegraph-s2-filing.margyn.workers.dev';
const MAX_AGE = 300000;
const MAX_BYTES = 6000000;
const memory = new Map();
const memorySizes = new Map();
let memoryBytes = 0;
function forget(url) {
  memoryBytes -= memorySizes.get(url) || 0;
  memorySizes.delete(url); memory.delete(url);
}
function retain(url, envelope, bytes) {
  memoryBytes -= memorySizes.get(url) || 0;
  memory.set(url, envelope); memorySizes.set(url, bytes); memoryBytes += bytes;
  while (memory.size > 8 || memoryBytes > 12000000) forget(memory.keys().next().value);
}
const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');

function verifiedWindow(answer, period, now) {
  const year = fiscalYear(period);
  if (year === null) return answer.fiscal_period ? null : periodWindow(period, new Date(now));
  // These dates must come from the previously source-verified fiscal answer,
  // never a guessed company calendar or the year number in the request.
  const fiscal = answer.fiscal_period;
  const source = `https://data.sec.gov/api/xbrl/companyconcept/CIK${answer.cik}/us-gaap/NetIncomeLoss.json`;
  const observed = answer.source_observations?.find(o => o.source === source);
  if (!fiscal || fiscal.year !== year || fiscal.source !== source ||
      fiscal.taxonomy !== 'us-gaap' || fiscal.tag !== 'NetIncomeLoss' ||
      !answer.sources?.includes(source) || !observed || observed.upstream_error ||
      fiscal.source_as_of !== observed.as_of ||
      !Array.isArray(fiscal.evidence) || !fiscal.evidence.length ||
      !fiscal.evidence.every(e => e.fiscal_year === year && e.fiscal_period === 'FY' &&
        e.form === '10-K' && e.tag === fiscal.tag && /^\d{10}-\d{2}-\d{6}$/.test(e.accession || '') &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.filed || ''))) return null;
  const at = Date.parse(observed.as_of), days = (Date.parse(fiscal.end) - Date.parse(fiscal.start)) / 86400000 + 1;
  if (!Number.isFinite(at) || at > now || now - at >= MAX_AGE || days < 330 || days > 380) return null;
  return periodWindow(`${fiscal.start}..${fiscal.end}`, new Date(now));
}

function valid(answer, params, now) {
  if (answer?.status !== 'ok' || answer.intent !== 'REGULATORY_FILING_MONITOR_GENERAL' ||
      answer.entity !== params.get('entity') || answer.period !== params.get('period') ||
      !/^https:\/\/data\.sec\.gov\/submissions\/CIK\d{10}\.json$/.test(answer.source || '') ||
      !/^\d{10}$/.test(answer.cik || '') || !answer.source.endsWith('CIK' + answer.cik + '.json') || !answer.issuer ||
      answer.source_coverage_complete !== true || answer.freshness ||
      !Number.isInteger(answer.filing_count) || answer.filing_count < 0 || answer.filing_count > 500 ||
      !['records', 'filings', 'urls'].every(k => Array.isArray(answer[k]) && answer[k].length === answer.filing_count)) return false;
  const sourceTime = Date.parse(answer.as_of), checked = Date.parse(answer.checked_at);
  if (![sourceTime, checked].every(t => Number.isFinite(t) && t <= now && now - t < MAX_AGE) || checked < sourceTime) return false;
  let window;
  try { window = verifiedWindow(answer, params.get('period'), now); } catch { return false; }
  if (!window) return false;
  if (!['start', 'end', 'requested_end'].every(k => answer.window?.[k] === window[k])) return false;
  if (!answer.records.every(r => /^\d{10}-\d{2}-\d{6}$/.test(r.accession_number || '') &&
      r.filing_date >= window.start && r.filing_date <= window.end && (!answer.form || r.form === answer.form))) return false;
  if (new Set(answer.records.map(r => r.accession_number)).size !== answer.filing_count ||
      !answer.records.every((r, i) => r.url === answer.urls[i] && typeof answer.filings[i] === 'string')) return false;
  return true;
}

async function key(params) {
  const canonical = new URLSearchParams(params); canonical.sort();
  // v1 answers were accepted under suffix-erasing identity checks. Never revive
  // one of those answers during an upstream outage after this repair.
  return new Request(BASE + '/__verified-sec-answer-cache/v2/' + await sha(canonical.toString()));
}

export function eligible(request) {
  const url = new URL(request.url);
  return request.method === 'GET' && ['/filings', '/monitor', '/uk-filings'].includes(url.pathname) &&
    [...url.searchParams.keys()].every(k => ['entity', 'period', 'form'].includes(k) && url.searchParams.getAll(k).length === 1);
}

export async function remember(params, answer, store) {
  const now = Date.now();
  if (!valid(answer, params, now)) return 'ineligible';
  const text = JSON.stringify(answer);
  const bytes = new TextEncoder().encode(text).byteLength;
  if (bytes > MAX_BYTES) return 'too-large';
  const request = await key(params), envelope = {version: 1, saved_at: now, hash: await sha(text), answer: text};
  retain(request.url, envelope, bytes);
  // This five-minute fallback must never spend the account-wide KV budget.
  if (typeof caches !== 'undefined') {
    try {
      await caches.default.put(request, new Response(JSON.stringify(envelope), {headers: {
        'content-type': 'application/json', 'cache-control': 'public, max-age=300',
      }}));
      return 'stored-edge-and-memory';
    } catch { return 'stored-memory'; }
  }
  return 'stored-memory';
}

export async function recover(params, failure, report = () => {}, store) {
  if (failure?.status !== 'error' || !['upstream_unavailable', 'upstream_timeout'].includes(failure.error?.code) ||
      !(/^SEC returned HTTP (?:403|429|500|502|503|504)\b/.test(failure.error?.message || '') ||
        /^SEC did not return valid JSON within the request time budget\.$/.test(failure.error?.message || '') ||
        /^The SEC read exceeded the request time budget\.$/.test(failure.error?.message || ''))) { report('not-temporary-sec-error'); return null; }
  const request = await key(params), now = Date.now();
  let envelope = memory.get(request.url);
  if (envelope && now - envelope.saved_at >= MAX_AGE) { forget(request.url); envelope = null; }
  if (!envelope && store) {
    try { envelope = await store.get(request.url.split('/').pop(), 'json'); }
    catch { /* Fall through to edge cache and the original source refusal. */ }
  }
  if (!envelope && typeof caches !== 'undefined') {
    try {
      const response = await caches.default.match(request);
      if (response?.ok) {
        const text = await response.text();
        if (new TextEncoder().encode(text).byteLength <= MAX_BYTES + 1000000) envelope = JSON.parse(text);
      }
    } catch { report('cache-unavailable'); return null; }
  }
  if (!envelope) {report('cache-miss'); return null;}
  if (envelope?.version !== 1 || !Number.isFinite(envelope.saved_at) || envelope.saved_at > now ||
      now - envelope.saved_at >= MAX_AGE || typeof envelope.answer !== 'string' ||
      new TextEncoder().encode(envelope.answer).byteLength > MAX_BYTES || envelope.hash !== await sha(envelope.answer)) {report('invalid-envelope'); return null;}
  let answer;
  try { answer = JSON.parse(envelope.answer); } catch { return null; }
  if (!valid(answer, params, now)) {report('invalid-answer'); return null;}
  report('recovered');
  const checkedAt = new Date(now).toISOString(), age = (now - Date.parse(answer.as_of)) / 1000;
  answer.freshness = {mode: 'bounded_snapshot_on_source_error', max_age_seconds: MAX_AGE / 1000,
    snapshot_as_of: answer.as_of, snapshot_validated_at: answer.checked_at, checked_at: checkedAt,
    age_seconds: age, latest_upstream_verified: false, upstream_error: failure.error,
    policy: 'Previously verified complete SEC metadata answer, less than five minutes old; no fresh upstream verification, and subsequent filings or corrections may not yet appear.'};
  answer.checked_at = checkedAt;
  answer.confidence = Math.min(answer.confidence, 0.95);
  answer.summary += `\nSnapshot notice: SEC is temporarily unavailable (${failure.error.code}). This is the previously verified SEC metadata snapshot from ${answer.as_of}, ${age.toFixed(1)} seconds old, reused for less than five minutes. No fresh SEC verification was possible; subsequent filings or corrections may not yet appear. checked_at is local snapshot validation time.`;
  answer.limits += ' On temporary source failure only, a previously verified answer less than five minutes old may be returned with its original as_of and explicit freshness disclosure.';
  return answer;
}
