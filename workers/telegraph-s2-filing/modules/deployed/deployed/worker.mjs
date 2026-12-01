// Count dated statutory filings from live public issuer submissions.
/**
 * Licence: source-available, no derivatives. Copyright (c) 2026 zkasuran.
 * SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
 *
 * Read this, audit it, run your own instance to check it, publish what you find. Do not
 * redistribute it, publish a modified copy, or redeploy it as a competing miner. Calling
 * the live endpoint is not restricted by the licence at all.
 *
 * Full terms: LICENSE. Third-party data terms and the credit lines each upstream
 * requires: NOTICE and DATA-SOURCES.md. The data this worker serves is not ours and
 * carries its own licences and limits.
 */
import {createCompaniesHouse} from './companies-house.mjs';
import {fiscalYear, resolveFiscalWindow} from './fiscal-period.mjs';
import {issuerName, issuerNameMatches} from './issuer-name.mjs';
import {bindSourceStore, rememberSource, recoverSource, discloseSources} from '../../repair/source-snapshot.mjs';
import {rememberAnswer} from '../../repair/answer-object.mjs';
const INTENT = 'REGULATORY_FILING_MONITOR_GENERAL';
const UA = 'zkasuran TelegraphS2 filing monitor zkasuran@gmail.com';
const TICKERS = 'https://www.sec.gov/files/company_tickers.json';
const SOURCE = 'https://data.sec.gov/submissions/';
const PUBLIC_BASE = 'https://telegraph-s2-filing.margyn.workers.dev';
const CREDIT = 'Source: U.S. Securities and Exchange Commission public filing metadata; no SEC endorsement.';
// Labels copied from https://www.sec.gov/forms, retrieved in this audit.
const FORM_LABELS = {'10-K': 'Annual report', '10-Q': 'Quarterly report'};
// Exact form codes observed in official SEC 2023 Q1-Q4 and 2026 Q3 master
// indexes; see form-catalog.json for fetched sources, row counts and hashes.
// Longest suffix first: NT 10-Q, S-8 POS and SC 13G/A are indivisible codes.
const FORM_CODES = ["1", "1-A", "1-A POS", "1-A-W", "1-A-W/A", "1-A/A", "1-E", "1-K", "1-K/A", "1-SA", "1-SA/A", "1-U", "1-U/A", "1-Z", "1-Z-W", "1/A", "10-12B", "10-12B/A", "10-12G", "10-12G/A", "10-D", "10-D/A", "10-K", "10-K/A", "10-KT", "10-KT/A", "10-Q", "10-Q/A", "10-QT", "11-K", "11-K/A", "11-KT", "13F-HR", "13F-HR/A", "13F-NT", "13F-NT/A", "144", "144/A", "15-12G", "15-12G/A", "15-15D", "15F-12B", "15F-12G", "15F-15D", "18-K", "18-K/A", "19B-4E", "20-F", "20-F/A", "20FR12B", "20FR12B/A", "20FR12G", "20FR12G/A", "24F-2NT", "24F-2NT/A", "25", "25-NSE", "25-NSE/A", "25/A", "253G1", "253G2", "253G3", "3", "3/A", "305B2", "4", "4/A", "40-17F1", "40-17F1/A", "40-17F2", "40-17F2/A", "40-17G", "40-17G/A", "40-24B2", "40-33", "40-6B", "40-6B/A", "40-8B25", "40-8F-2/A", "40-APP", "40-APP/A", "40-F", "40-F/A", "40FR12B", "40FR12B/A", "424B1", "424B2", "424B3", "424B4", "424B5", "424B7", "424B8", "424H", "424H/A", "424I", "425", "485APOS", "485BPOS", "485BXT", "486APOS", "486BPOS", "486BXT", "487", "497", "497AD", "497J", "497K", "497VPI", "497VPSUB", "497VPU", "5", "5/A", "6-K", "6-K/A", "6B NTC", "6B ORDR", "8-A12B", "8-A12B/A", "8-A12G", "8-A12G/A", "8-K", "8-K/A", "8-K12B", "8-K12G3", "8-K15D5", "ABS-15G", "ABS-15G/A", "ABS-EE", "ABS-EE/A", "ADV-H-T", "ADV-NR", "ANNLRPT", "ANNLRPT/A", "APP NTC", "APP ORDR", "APP WD", "APP WD/A", "APP WDG", "ARS", "ARS/A", "ATS-N-C", "ATS-N-W", "ATS-N/CA", "ATS-N/MA", "ATS-N/OFA", "ATS-N/UA", "AW", "AW WD", "C", "C-AR", "C-AR-W", "C-AR/A", "C-TR", "C-TR-W", "C-U", "C-W", "C/A", "C/A-W", "CANCELLATION-MA", "CB", "CB/A", "CERT", "CFPORTAL", "CFPORTAL-W", "CFPORTAL/A", "CORRESP", "CT ORDER", "D", "D/A", "DEF 14A", "DEF 14C", "DEFA14A", "DEFA14C", "DEFC14A", "DEFM14A", "DEFM14C", "DEFN14A", "DEFR14A", "DEFR14C", "DEL AM", "DFAN14A", "DFRN14A", "DOS", "DOS/A", "DOSLTR", "DRS", "DRS/A", "DRSLTR", "DSTRBRPT", "EFFECT", "F-1", "F-1/A", "F-10", "F-10/A", "F-10EF", "F-10POS", "F-1MEF", "F-3", "F-3/A", "F-3ASR", "F-3D", "F-3DPOS", "F-4", "F-4/A", "F-4MEF", "F-6", "F-6 POS", "F-6/A", "F-6EF", "F-7", "F-7 POS", "F-80", "F-N", "F-N/A", "F-X", "F-X/A", "FOCUSN", "FOCUSN/A", "FWP", "G-FIN/A", "IRANNOTICE", "MA", "MA-A", "MA-I", "MA-I/A", "MA-W", "MA/A", "MSD", "MSD/A", "MSDW", "N-14", "N-14 8C", "N-14 8C/A", "N-14/A", "N-18F1", "N-1A", "N-1A/A", "N-2", "N-2/A", "N-23C-2", "N-23C3A", "N-23C3A/A", "N-23C3C", "N-2ASR", "N-2MEF", "N-30B-2", "N-30D", "N-4", "N-4/A", "N-54A", "N-54C", "N-6", "N-6/A", "N-6F", "N-6F/A", "N-8A", "N-8A/A", "N-8B-2/A", "N-8B-4", "N-8F", "N-8F NTC", "N-8F ORDR", "N-8F/A", "N-CEN", "N-CEN/A", "N-CSR", "N-CSR/A", "N-CSRS", "N-CSRS/A", "N-MFP2", "N-MFP2/A", "N-MFP3", "N-MFP3/A", "N-PX", "N-PX/A", "N-VP", "N-VP/A", "N-VPFS", "N-VPFS/A", "NPORT-P", "NPORT-P/A", "NRSRO-CE", "NRSRO-UPD", "NT 10-K", "NT 10-K/A", "NT 10-Q", "NT 10-Q/A", "NT 11-K", "NT 11-K/A", "NT 15D2", "NT 20-F", "NT 20-F/A", "NT N-CEN", "NT N-MFP2", "NT NPORT-P", "NT-NCEN", "NT-NCSR", "NT-NCSR/A", "NTFNCSR", "POS 8C", "POS AM", "POS AMI", "POS EX", "POS462B", "POS462C", "POSASR", "PRE 14A", "PRE 14C", "PREC14A", "PREC14C", "PREM14A", "PREM14C", "PREN14A", "PRER14A", "PRER14C", "PRRN14A", "PX14A6G", "PX14A6N", "QRTLYRPT", "QRTLYRPT/A", "QUALIF", "REG-NR", "REVOKED", "RW", "RW WD", "S-1", "S-1/A", "S-11", "S-11/A", "S-1MEF", "S-3", "S-3/A", "S-3ASR", "S-3D", "S-3DPOS", "S-3MEF", "S-4", "S-4 POS", "S-4/A", "S-4MEF", "S-6", "S-6/A", "S-8", "S-8 POS", "S-B", "S-B/A", "SBSE", "SBSE-A/A", "SBSE-BD", "SBSE-BD/A", "SBSE-C", "SBSE/A", "SC 13D", "SC 13D/A", "SC 13E3", "SC 13E3/A", "SC 13G", "SC 13G/A", "SC 14D9", "SC 14D9/A", "SC 14F1", "SC 14F1/A", "SC TO-C", "SC TO-I", "SC TO-I/A", "SC TO-T", "SC TO-T/A", "SC13E4F", "SC13E4F/A", "SC14D1F", "SC14D1F/A", "SC14D9C", "SC14D9F", "SC14D9F/A", "SCHEDULE 13D", "SCHEDULE 13D/A", "SCHEDULE 13G", "SCHEDULE 13G/A", "SD", "SD/A", "SE", "SEC STAFF ACTION", "SEC STAFF LETTER", "SF-1", "SF-1/A", "SF-3", "SF-3/A", "SP 15D2", "SPDSCL", "SUPPL", "T-3", "T-3/A", "T-6", "TA-1", "TA-1/A", "TA-2", "TA-2/A", "TA-W", "UPLOAD", "X-17A-5", "X-17A-5/A"].sort((a, b) => b.length - a.length || a.localeCompare(b));
// Additional exact codes observed in the official SEC 2026 Q4 master index,
// corroborated against the named issuers' live submissions in this audit.
// Re-sort after adding them so an indivisible code wins over shorter suffixes.
FORM_CODES.push('8-K12B/A', 'N-23C3B', 'S-11MEF', 'STOP ORDER');
FORM_CODES.sort((a, b) => b.length - a.length || a.localeCompare(b));
const EASTERN = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
// Identity hints only, verified against the SEC ticker file captured on 2026-10-31.
// Each hint is checked against the issuer returned by the live submissions endpoint.
const BOOTSTRAP = [
  {cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP'},
  {cik_str: 320193, ticker: 'AAPL', title: 'Apple Inc.'},
  {cik_str: 1652044, ticker: 'GOOGL', title: 'Alphabet Inc.'},
  {cik_str: 789019, ticker: 'MSFT', title: 'MICROSOFT CORP'},
  {cik_str: 1018724, ticker: 'AMZN', title: 'AMAZON COM INC'},
  {cik_str: 1318605, ticker: 'TSLA', title: 'Tesla, Inc.'},
  {cik_str: 1067983, ticker: 'BRK-B', title: 'BERKSHIRE HATHAWAY INC'},
  {cik_str: 19617, ticker: 'JPM', title: 'JPMORGAN CHASE & CO'},
];
const MEMO = new Map();
// Source-derived indexes live only as long as their bounded cached source.
// Repeated resolver wrappers must not normalize every directory name again.
const DIRECTORY_ROWS = new WeakMap();
const ISSUER_INDEXES = new WeakMap();
const SEC_SNAPSHOT_MAX_AGE = 86400000;
const RECENT = [];
let nextUpstream = 0;
const enc = new TextEncoder();

class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

function json(body, status = 200) {
  return rememberAnswer(new Response(JSON.stringify(body), {status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': body.status === 'ok' ? 'public, max-age=10' : 'no-store',
    'access-control-allow-origin': '*',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
  }}), body);
}

const isoDate = (d) => d.toISOString().slice(0, 10);
function dateValue(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Refusal('invalid_period', 'Use calendar dates in YYYY-MM-DD format.');
  const d = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(d.valueOf()) || isoDate(d) !== value) throw new Refusal('invalid_period', 'The period contains an invalid calendar date.');
  return d;
}

// UTC calendar windows, inclusive at both ends. A rolling month clamps at month end.
function monthsBefore(today, months) {
  const d = new Date(today);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

// Natural phrasings the node's request builder passes through verbatim, mapped onto
// the strict grammar below. Anything not listed here is still refused, unchanged.
const WORD_COUNTS = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, twenty: 20, thirty: 30, ninety: 90};
export function normalizePeriod(period, now = new Date()) {
  let p = String(period).trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.?!]+$/, '');
  p = p.replace(/^(?:in|during|over|for|within)\s+/, '').replace(/^the\s+/, '');
  p = p.replace(/^(?:previous|prior|trailing|recent|most recent)\s+/, 'last ');
  p = p.replace(/^(last|past)\s+([a-z]+)\s+(days?|weeks?|months?|years?)$/, (all, w, word, unit) => (WORD_COUNTS[word] ? `${w} ${WORD_COUNTS[word]} ${unit}` : all));
  p = p.replace(/^(last|past)\s+(day|week|month|year)$/, '$1 1 $2s');
  p = p.replace(/^(last|past)\s+(\d{1,3})\s+(days?|weeks?|months?|years?)(?:\s+(?:to date|until today|until now|so far))?$/, '$1 $2 $3');
  if (/^(?:this year|year to date|ytd|current year|calendar year to date)$/.test(p)) return `since ${now.toISOString().slice(0, 4)}-01-01`;
  if (/^(?:this month|month to date|mtd|current month)$/.test(p)) return `since ${now.toISOString().slice(0, 7)}-01`;
  return naturalCalendar(p, now);
}

// More calendar phrasings, each mapped onto the strict grammar without guessing: an explicit calendar quarter, month, half or month span.
// Anything that is still ambiguous (for example "2024-2025", which could be a fiscal span) stays refused.
const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_RX = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const ORDINAL_Q = {first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4};
const two = (n) => String(n).padStart(2, '0');
const monthOf = (word) => MONTH_NAMES.findIndex((name) => name.startsWith(word.slice(0, 3)));
const monthSpan = (y, m1, m2) => `${y}-${two(m1 + 1)}-01..${y}-${two(m2 + 1)}-${two(new Date(Date.UTC(y, m2 + 1, 0)).getUTCDate())}`;
function naturalCalendar(p, now) {
  let m;
  if ((m = /^(first|second|third|fourth|1st|2nd|3rd|4th)\s+(?:calendar\s+)?quarter(?:\s+of)?\s+(\d{4})$/.exec(p))) return `${m[2]}-q${ORDINAL_Q[m[1]]}`;
  if ((m = /^q([1-4])\s+of\s+(\d{4})$/.exec(p))) return `${m[2]}-q${m[1]}`;
  const y0 = now.getUTCFullYear(), q0 = Math.floor(now.getUTCMonth() / 3);
  if (/^last (?:calendar )?quarter$/.test(p)) return q0 === 0 ? `${y0 - 1}-q4` : `${y0}-q${q0}`;
  if (/^(?:this|current) (?:calendar )?quarter(?: to date)?$/.test(p)) return `since ${y0}-${two(q0 * 3 + 1)}-01`;
  if ((m = new RegExp(`^${MONTH_RX}(?:\\s+of)?,?\\s+(\\d{4})$`).exec(p))) { const mo = monthOf(m[1]); return monthSpan(Number(m[2]), mo, mo); }
  if ((m = /^(?:h([12])\s+(\d{4})|(first|second)\s+half(?:\s+of)?\s+(\d{4}))$/.exec(p))) {
    const half = m[1] ? Number(m[1]) : (m[3] === 'first' ? 1 : 2), y = Number(m[2] || m[4]);
    return half === 1 ? monthSpan(y, 0, 5) : monthSpan(y, 6, 11);
  }
  if ((m = new RegExp(`^(?:(?:between|from)\\s+)?${MONTH_RX}\\s+(?:and|to|through|until)\\s+${MONTH_RX}(?:\\s+of)?,?\\s+(\\d{4})$`).exec(p))) {
    const a = monthOf(m[1]), b = monthOf(m[2]);
    if (a <= b) return monthSpan(Number(m[3]), a, b);
  }
  if ((m = /^(?:(?:between|from)\s+)?(\d{4})\s+(?:and|to|through)\s+(\d{4})$/.exec(p)) && Number(m[1]) <= Number(m[2])) return `${m[1]}-01-01..${m[2]}-12-31`;
  return p;
}

function periodWindow(period, now = new Date()) {
  period = normalizePeriod(period, now);
  const today = dateValue(isoDate(now));
  const easternParts = Object.fromEntries(EASTERN.formatToParts(now).map((part) => [part.type, part.value]));
  const regulatorToday = `${easternParts.year}-${easternParts.month}-${easternParts.day}`;
  let start, end = today;
  // Both YYYY-Qn and Qn YYYY denote the same explicit calendar quarter.
  const p = period.trim().toLowerCase().replace(/^q([1-4])[- ]?(\d{4})$/, '$2-q$1');
  let m;
  if ((m = /^(?:last|past)\s+(\d{1,3})\s+(days?|weeks?|months?|years?)$/.exec(p))) {
    const count = Number(m[1]);
    if (count < 1) throw new Refusal('invalid_period', 'The rolling period must be positive.');
    const unit = m[2];
    if (unit.startsWith('month') || unit.startsWith('year')) {
      const months = count * (unit.startsWith('year') ? 12 : 1);
      start = monthsBefore(today, months);
    } else {
      start = new Date(today.valueOf() - count * (unit.startsWith('week') ? 7 : 1) * 86400000);
    }
  } else if (p === 'today') { start = today;
  } else if (p === 'yesterday') { start = end = new Date(today.valueOf() - 86400000);
  } else if ((m = /^(?:calendar\s+(?:year\s+)?)?(\d{4})$/.exec(p))) {
    start = dateValue(`${m[1]}-01-01`); end = dateValue(`${m[1]}-12-31`);
  } else if ((m = /^since\s+(\d{4}-\d{2}-\d{2})$/.exec(p))) { start = dateValue(m[1]);
  } else if ((m = /^(\d{4}-\d{2}-\d{2})\s*(?:\.\.|\bto\b|\/)\s*(\d{4}-\d{2}-\d{2})$/.exec(p))) {
    start = dateValue(m[1]); end = dateValue(m[2]);
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(p)) { start = end = dateValue(p);
  } else if ((m = /^(\d{4})[- ]?q([1-4])$/.exec(p))) {
    const y = Number(m[1]), q = Number(m[2]);
    start = new Date(Date.UTC(y, (q - 1) * 3, 1));
    end = new Date(Date.UTC(y, q * 3, 0));
  } else { throw new Refusal('invalid_period', 'Use last N days, weeks, months or years; YYYY; YYYY-Qn or Qn YYYY; since YYYY-MM-DD; or YYYY-MM-DD..YYYY-MM-DD.'); }
  if (start > end) throw new Refusal('invalid_period', 'The period start is after its end.');
  if (start < dateValue('1994-01-01') || end.valueOf() - start.valueOf() > 3660 * 86400000) {
    throw new Refusal('period_too_large', 'Search windows must be at most ten years and start on or after 1994-01-01.');
  }
  if (start > today) throw new Refusal('future_period', 'No published filing count can be verified for a wholly future period.');
  const requestedEnd = isoDate(end);
  if (end > today) end = today;
  return {start: isoDate(start), end: isoDate(end), requested_end: requestedEnd,
    complete_requested_period: requestedEnd < regulatorToday,
    includes_current_day: isoDate(end) >= regulatorToday,
    regulator_today: regulatorToday,
    basis: 'SEC-assigned filingDate, inclusive; UTC calendar dates define rolling window boundaries, not filing timestamps'};
}

function normalizeName(s) {
  return issuerName(s).key;
}

function filingEntityWindow(entity, window, now) {
  // Request builders may retain a date qualifier in a filing phrase as well as
  // supplying period. Strip only this bounded grammar and a supported period;
  // both explicit constraints must agree. No issuer or filing count is inferred.
  let text = entity.trim().replace(/\s+/g, ' ');
  // The public intent's question template can survive request extraction in
  // entity. Remove only its complete SEC envelope; the form, issuer and date
  // constraints still pass through the existing bounded parser and live
  // identity verification. Never interpret a question for another regulator.
  const question = /^How many (Form .+? filings by .+) are on SEC EDGAR\?$/i.exec(text);
  if (question) text = question[1];
  const match = /^FORM (.+?) FILINGS BY (.+) (?:IN|DURING) (.+)$/i.exec(text);
  if (!match || !FORM_CODES.includes(match[1].toUpperCase())) return entity;
  let embedded;
  try { embedded = periodWindow(match[3], now); }
  catch (error) {
    if (error instanceof Refusal && error.code === 'invalid_period') return entity;
    throw error;
  }
  if (['start', 'end', 'requested_end'].some((key) => embedded[key] !== window[key])) {
    throw new Refusal('period_mismatch', 'The filing phrase and period parameter specify different filing-date windows.');
  }
  return `Form ${match[1]} filings by ${match[2]}`;
}

function entityInput(entity, formParam = '', deferConflict = false) {
  const text = entity.trim().replace(/\s+/g, ' ');
  const upper = text.toUpperCase();
  // Accept conventional "Issuer Form CODE" and "Form CODE filings by Issuer"
  // as well as the original exact suffix. Only source-observed form codes are
  // removed; the remaining issuer still requires an exact verified identity.
  const prefix = /^FORM (.+?) FILINGS BY (.+)$/i.exec(text);
  const prefixForm = prefix && FORM_CODES.includes(prefix[1].toUpperCase()) ? prefix[1].toUpperCase() : '';
  const suffix = prefixForm || (/^(?:CIK\s*)?\d{1,10}$/i.test(text) ? '' : FORM_CODES.find((code) => upper.endsWith(` ${code}`)) || '');
  let issuer = prefixForm ? prefix[2].trim() : suffix ? text.slice(0, -suffix.length).trim() : text;
  if (!prefixForm && suffix) issuer = issuer.replace(/\s+form$/i, '').trim();
  const form = formParam.trim().replace(/\s+/g, ' ').toUpperCase() || suffix;
  if (!deferConflict && suffix && formParam && suffix !== form) throw new Refusal('invalid_form', 'Entity suffix and form parameter disagree.');
  if (form && !/^[A-Z0-9][A-Z0-9 /-]{0,27}$/.test(form)) throw new Refusal('invalid_form', 'Use an exact SEC form code such as 10-K, 10-Q or 8-K.');
  if (!issuer) throw new Refusal('missing_entity', 'An issuer name, ticker or CIK is required.');
  return {issuer, form};
}

function findIssuer(rows, issuer) {
  const ticker = issuer.toUpperCase();
  let index = ISSUER_INDEXES.get(rows);
  if (!index) {
    index = {tickers: new Map(), literals: new Map(), names: new Map(), stems: new Map()};
    const add = (map, key, row) => {
      let bucket = map.get(key);
      if (!bucket) { bucket = new Map(); map.set(key, bucket); }
      bucket.set(row.cik_str, row);
    };
    for (const row of rows) {
      add(index.tickers, row.ticker.toUpperCase(), row);
      const name = issuerName(row.title);
      add(index.literals, name.literal, row);
      add(index.names, name.key, row);
      add(index.stems, name.stem, row);
    }
    ISSUER_INDEXES.set(rows, index);
  }
  // A literal registered name wins before an abbreviated spelling. Explicit
  // INC/CORP/CO/LTD/PLC classes cannot be dropped to select another company.
  const query = issuerName(issuer);
  const unique = index.tickers.get(ticker) || index.literals.get(query.literal) ||
    index.names.get(query.key) || (!query.legalClass && index.stems.get(query.stem)) || new Map();
  if (unique.size > 1) throw new Refusal('ambiguous_entity', 'That name identifies multiple issuers; use a ticker or CIK.');
  return unique.values().next().value;
}

async function pause(ms) { if (ms > 0) await new Promise((r) => setTimeout(r, ms)); }

// The edge cache holds only successfully fetched SEC public submissions JSON.
// Counts keep the original ten-second freshness limit. Accession detail pages
// may reuse a dated source snapshot for up to one day; they never claim a fresh
// upstream check. This also avoids a second SEC request for links we just emitted.
function secCacheKey(url) {
  if (!url.startsWith(SOURCE) || !/^CIK\d{10}(?:-submissions-\d{3})?\.json$/.test(url.slice(SOURCE.length))) return null;
  return new Request(`${PUBLIC_BASE}/__sec-source-cache/v1/${url.slice(SOURCE.length)}`);
}

async function cachedSEC(url, maxAge) {
  const key = secCacheKey(url);
  if (!key || typeof caches === 'undefined') return null;
  try {
    const response = await caches.default.match(key);
    if (!response || !response.ok) return null;
    const at = Number(response.headers.get('x-sec-retrieved-ms'));
    const age = Date.now() - at;
    if (!Number.isFinite(at) || at <= 0 || age < 0 || age >= Math.min(maxAge, SEC_SNAPSHOT_MAX_AGE)) return null;
    const text = await response.text();
    const bytes = enc.encode(text).byteLength;
    if (bytes > 6000000) return null;
    return {data: JSON.parse(text), at, as_of: new Date(at).toISOString(), bytes, via: 'edge_cache'};
  } catch { return null; } // A cache outage must not become a source failure.
}

async function cacheSEC(url, record) {
  const key = secCacheKey(url);
  if (!key || typeof caches === 'undefined') return 'unavailable';
  try {
    await caches.default.put(key, new Response(JSON.stringify(record.data), {headers: {
      'content-type': 'application/json', 'cache-control': `public, max-age=${SEC_SNAPSHOT_MAX_AGE / 1000}`,
      'x-sec-retrieved-ms': String(record.at),
    }}));
    return 'put_completed';
  } catch (error) { return 'unavailable: ' + String(error.message || 'cache failure').slice(0, 200); }
}

async function upstreamRead(url, deadline, provider = 'SEC', format = 'json', maxAge = 10000) {
  const hit = MEMO.get(url);
  if (hit && Date.now() - hit.at >= 0 && Date.now() - hit.at < maxAge) return {...hit, via: 'memory_cache'};
  MEMO.delete(url);
  const cached = provider === 'SEC' && format === 'json' ? await cachedSEC(url, maxAge) : null;
  if (cached) return cached;
  for (let attempt = 0; attempt < 2; attempt++) {
    const slot = Math.max(Date.now(), nextUpstream);
    if (slot + 100 > deadline) throw new Refusal('upstream_timeout', `The ${provider} read exceeded the request time budget.`);
    nextUpstream = slot + 300;
    await pause(slot - Date.now());
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Refusal('upstream_timeout', `The ${provider} read exceeded the request time budget.`);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(4000, remaining));
    let reader;
    try {
      const response = await fetch(url, {headers: {'user-agent': UA, accept: format === 'text' ? 'text/html' : 'application/json'}, signal: controller.signal, redirect: 'manual'});
      if (!response.ok) {
        await response.body?.cancel();
        if (attempt === 0 && ([429, 500, 502, 503, 504].includes(response.status) || provider === 'SEC' && response.status === 403) && deadline - Date.now() > (response.status === 403 ? 1300 : 800)) {
          const wait = Math.max(response.status === 403 ? 1000 : 500, Number(response.headers.get('retry-after') || 0) * 1000);
          if (!Number.isFinite(wait) || wait > 1500) throw new Refusal('upstream_unavailable', `${provider} returned HTTP ${response.status}; retry later.`);
          await pause(wait); continue;
        }
        throw new Refusal('upstream_unavailable', `${provider} returned HTTP ${response.status}; no filing count can be verified.`);
      }
      if (Number(response.headers.get('content-length')) > 6000000) throw new Refusal('source_too_large', `The ${provider} response exceeds the six MB limit.`);
      reader = response.body.getReader();
      const chunks = []; let size = 0;
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 6000000) throw new Refusal('source_too_large', `The ${provider} response exceeds the six MB limit.`);
        chunks.push(value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const decoded = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
      const data = format === 'text' ? decoded : JSON.parse(decoded);
      const at = Date.now();
      const record = {data, at, as_of: new Date(at).toISOString(), bytes: size, via: 'upstream'};
      MEMO.set(url, record);
      let total = [...MEMO.values()].reduce((sum, value) => sum + value.bytes, 0);
      while (MEMO.size > 16 || total > 12000000) {
        const key = MEMO.keys().next().value;
        total -= MEMO.get(key).bytes; MEMO.delete(key);
      }
      if (provider === 'SEC' && format === 'json') record.cache_write = await cacheSEC(url, record);
      return record;
    } catch (error) {
      if (error instanceof Refusal) throw error;
      if (attempt === 0 && deadline - Date.now() > 800) { await pause(500); continue; }
      throw new Refusal('upstream_unavailable', `${provider} did not return valid ${format === 'text' ? 'HTML' : 'JSON'} within the request time budget.`);
    } finally { clearTimeout(timer); if (reader) await reader.cancel().catch(() => {}); }
  }
  throw new Refusal('upstream_unavailable', `The ${provider} read failed.`);
}

async function upstream(url, deadline, provider = 'SEC', format = 'json', maxAge = 10000) {
  try {
    const record = await upstreamRead(url, deadline, provider, format, maxAge);
    if (provider === 'SEC' && format === 'json') await rememberSource(url, record);
    return record;
  } catch (error) {
    if (provider !== 'SEC' || format !== 'json' || maxAge !== 10000) throw error;
    const recovered = await recoverSource(url, error);
    if (recovered) return recovered;
    throw error;
  }
}

async function resolveIssuer(issuer, deadline, fullEntity = '') {
  const identified = /^(.+?)\s*\(CIK\s+(\d{1,10})\)$/i.exec(issuer);
  if (identified) {
    const cik = Number(identified[2]);
    if (!cik) throw new Refusal('invalid_entity', 'CIK must be a positive number.');
    return {cik_str: cik, direct: true, claimed_name: identified[1].trim()};
  }
  const numeric = /^(?:CIK\s*)?(\d{1,10})$/i.exec(issuer);
  if (numeric) {
    const cik = Number(numeric[1]);
    if (!cik) throw new Refusal('invalid_entity', 'CIK must be a positive number.');
    return {cik_str: cik, direct: true};
  }
  const hint = findIssuer(BOOTSTRAP, issuer);
  if (hint) return hint;
  const response = await upstream(TICKERS, deadline);
  if (!response.data || typeof response.data !== 'object' || Array.isArray(response.data)) throw new Refusal('invalid_source', 'SEC ticker metadata has an unexpected shape.');
  let rows = DIRECTORY_ROWS.get(response.data);
  if (!rows) { rows = Object.values(response.data); DIRECTORY_ROWS.set(response.data, rows); }
  if (rows.length > 20000 || rows.some((r) => !Number.isInteger(r.cik_str) || r.cik_str <= 0 || typeof r.ticker !== 'string' || typeof r.title !== 'string')) throw new Refusal('invalid_source', 'SEC ticker metadata failed validation.');
  // An exact full directory name has priority over a suffix interpretation:
  // SAP SE and acquisition company names ending in 1 are issuer names, even
  // though SE and 1 are also real SEC form codes. The same live identity check
  // below applies to this match; no guessed partial-name search is used.
  const fullMatch = fullEntity ? findIssuer(rows, fullEntity) : null;
  if (fullMatch) return {...fullMatch, whole_entity: true, metadata_source: {...response, url: TICKERS}};
  const match = findIssuer(rows, issuer);
  if (!match) throw new Refusal('entity_not_found', 'No exact issuer name or ticker was found in the SEC directory; use its CIK.');
  return {...match, metadata_source: {...response, url: TICKERS}};
}

function acceptanceTime(value) {
  if (value === null || value === undefined || value === '') return {utc: null, eastern: null};
  // SEC submissions timestamps have explicit UTC offsets. Never interpret an
  // offset-free index timestamp using the host's timezone or append a guessed Z.
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Refusal('invalid_source', 'SEC supplied an acceptance timestamp without an explicit timezone.');
  }
  dateValue(value.slice(0, 10));
  const d = new Date(value);
  if (!Number.isFinite(d.valueOf())) throw new Refusal('invalid_source', 'SEC supplied an invalid acceptance timestamp.');
  const parts = Object.fromEntries(EASTERN.formatToParts(d).map((p) => [p.type, p.value]));
  const eastern = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
  return {utc: d.toISOString(), eastern};
}

function columnRows(columns, cik, current = true, filter = null, source = `${SOURCE}CIK${String(cik).padStart(10, '0')}.json`) {
  const required = ['accessionNumber', 'filingDate', 'form', 'primaryDocument'];
  if (!columns || required.some((k) => !Array.isArray(columns[k])) || columns.accessionNumber.length > 50000) throw new Refusal('invalid_source', 'SEC filing columns have an unexpected shape.');
  const n = columns.accessionNumber.length;
  if (required.some((k) => columns[k].length !== n) || Object.values(columns).some((v) => Array.isArray(v) && v.length !== n)) throw new Refusal('invalid_source', 'SEC filing columns have different lengths.');
  const rows = [];
  for (let i = 0; i < n; i++) {
    const accession = columns.accessionNumber[i], date = columns.filingDate[i], form = columns.form[i], document = columns.primaryDocument[i];
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Refusal('invalid_source', 'A SEC filing date failed validation.');
    // Build document metadata only for requested records, even for very busy issuers.
    if (filter && ((filter.start && date < filter.start) || (filter.end && date > filter.end) || (filter.form && form !== filter.form) || (filter.accession && accession !== filter.accession))) continue;
    if (typeof accession !== 'string' || !/^\d{10}-\d{2}-\d{6}$/.test(accession) || typeof date !== 'string' || typeof form !== 'string' || !form || typeof document !== 'string') throw new Refusal('invalid_source', 'A SEC filing record failed validation.');
    dateValue(date);
    // Ownership forms can include an SEC XSL presentation directory.
    if (document && document.split('/').some((part) => !/^[a-zA-Z0-9_.-]+$/.test(part) || part === '.' || part === '..')) throw new Refusal('invalid_source', 'SEC supplied an unsafe document name.');
    const base = `https://www.sec.gov/Archives/edgar/data/${cik}/${accession.replace(/-/g, '')}/`;
    const acceptance = acceptanceTime(columns.acceptanceDateTime?.[i]);
    const reportDate = columns.reportDate?.[i] || null;
    if (reportDate !== null) dateValue(reportDate);
    const indexURL = base + `${accession}-index.htm`;
    const detailParams = new URLSearchParams({cik: String(cik).padStart(10, '0'), accession});
    if (!current) detailParams.set('history', source.slice(SOURCE.length));
    const detailURL = `${PUBLIC_BASE}/filing?${detailParams}`;
    const description = columns.primaryDocDescription?.[i] || null;
    if (description !== null && (typeof description !== 'string' || description.length > 4096)) throw new Refusal('invalid_source', 'SEC supplied an invalid primary document description.');
    const baseForm = form.replace(/\/A$/, '');
    rows.push({accession_number: accession, filing_date: date, form, base_form: baseForm,
      is_amendment: form.endsWith('/A'), report_date: reportDate,
      report_date_kind: reportDate ? (FORM_LABELS[baseForm] ? 'reporting_period_end' : 'SEC reportDate; form-specific meaning') : null,
      accepted_at: acceptance.utc, accepted_at_source: columns.acceptanceDateTime?.[i] || null,
      accepted_at_eastern: acceptance.eastern, acceptance_timezone: acceptance.utc ? 'America/New_York' : null,
      primary_document: document || null, primary_document_description: description,
      // Accessible, accession-specific public metadata; SEC originals stay explicit.
      url: detailURL, index_url: indexURL, document_url: document ? base + document : null,
      source, items: columns.items?.[i] || null, current});
    if (filter && rows.length > 500) throw new Refusal('result_too_large', 'More than 500 filings match; use a shorter period or an exact form suffix.');
  }
  return rows;
}

function filingTitle(record) {
  const baseForm = record.form.replace(/\/A$/, '');
  const label = FORM_LABELS[baseForm];
  const kind = label ? `${record.form} — ${label}${record.form.endsWith('/A') ? ' amendment' : ''}` : record.form;
  const description = record.primary_document_description;
  const detail = description && description !== record.form && description !== `FORM ${record.form}` ? ` — ${description}` : '';
  const reportLabel = label ? 'reporting period ended' : 'SEC report date';
  return `${kind}${detail}; filed ${record.filing_date}${record.report_date ? `; ${reportLabel} ${record.report_date}` : ''} (${record.accession_number})`;
}

async function filingsAnswer(params) {
  const entity = params.get('entity') || '', period = params.get('period') || '';
  if (enc.encode(entity).byteLength > 256 || enc.encode(period).byteLength > 256) throw new Refusal('input_too_large', 'Entity and period are limited to 256 UTF-8 bytes each.');
  if (!entity.trim() || !period.trim()) throw new Refusal('missing_params', 'Supply entity and period to count SEC filings.');
  const now = new Date(), fiscal = fiscalYear(period);
  let window = fiscal === null ? periodWindow(period, now) : null;
  const normalizedEntity = fiscal === null ? filingEntityWindow(entity, window, now) : entity;
  let {issuer, form} = entityInput(normalizedEntity, params.get('form') || '', true);
  const deadline = Date.now() + 8000;
  const identity = await resolveIssuer(issuer, deadline, normalizedEntity);
  if (identity.whole_entity) form = (params.get('form') || '').trim().replace(/\s+/g, ' ').toUpperCase();
  else entityInput(normalizedEntity, params.get('form') || ''); // Reject contradictory form constraints.
  const cik = identity.cik_str;
  const url = `${SOURCE}CIK${String(cik).padStart(10, '0')}.json`;
  const live = await upstream(url, deadline);
  const data = live.data;
  if (!data || Number(data.cik) !== cik || typeof data.name !== 'string' || !data.name || !data.filings || !Array.isArray(data.filings.files)) throw new Refusal('invalid_source', 'The SEC issuer identity or filing history failed validation.');
  if (identity.claimed_name) {
    const claim = identity.claimed_name;
    const matchesName = [data.name, ...(Array.isArray(data.formerNames) ? data.formerNames.map((r) => r?.name).filter((name) => typeof name === 'string') : [])]
      .some((name) => issuerNameMatches(name, claim));
    const matchesTicker = Array.isArray(data.tickers) && data.tickers.some((ticker) => typeof ticker === 'string' && ticker.toUpperCase() === claim.toUpperCase());
    if (!matchesName && !matchesTicker) throw new Refusal('identity_mismatch', 'The issuer name or ticker does not match the supplied CIK in live SEC metadata.');
  }
  if (!identity.direct && !(Array.isArray(data.tickers) && data.tickers.some((t) => t.toUpperCase() === identity.ticker.toUpperCase())) && normalizeName(data.name) !== normalizeName(identity.title)) {
    throw new Refusal('identity_changed', 'The live SEC issuer no longer matches the directory hint; use its CIK.');
  }
  const fiscalPeriod = fiscal === null ? null : await resolveFiscalWindow({year: fiscal, cik, data,
    upstream, dateValue, periodWindow, now, deadline, Refusal});
  if (fiscalPeriod) window = fiscalPeriod.window;
  const filter = {...window, form};
  let rows = columnRows(data.filings.recent, cik, true, filter);
  const sources = [url], observations = [{...live, url}];
  if (fiscalPeriod) { sources.push(fiscalPeriod.source); observations.push({...fiscalPeriod.live, url: fiscalPeriod.source}); }
  if (identity.metadata_source?.source_error) { sources.push(TICKERS); observations.push(identity.metadata_source); }
  const history = data.filings.files.filter((file) => {
    if (!file || typeof file.name !== 'string' || !new RegExp(`^CIK${String(cik).padStart(10, '0')}-submissions-\\d{3}\\.json$`).test(file.name)) throw new Refusal('invalid_source', 'SEC supplied an invalid history filename.');
    dateValue(file.filingFrom); dateValue(file.filingTo);
    if (file.filingFrom > file.filingTo) throw new Refusal('invalid_source', 'SEC supplied an invalid history date range.');
    return file.filingTo >= window.start && file.filingFrom <= window.end;
  });
  if (history.length > 3) throw new Refusal('history_too_large', 'This window needs more than three history files; use a shorter period.');
  for (const file of history) {
    const historyURL = SOURCE + file.name;
    const old = await upstream(historyURL, deadline);
    const extra = columnRows(old.data, cik, false, filter, historyURL);
    if (old.data.accessionNumber.length !== file.filingCount) throw new Refusal('incomplete_history', 'The SEC history count disagrees with its manifest.');
    rows = rows.concat(extra); sources.push(historyURL); observations.push({...old, url: historyURL});
  }
  const unique = new Map();
  for (const row of rows) {
    if (row.filing_date < window.start || row.filing_date > window.end || (form && row.form !== form)) continue;
    const old = unique.get(row.accession_number);
    if (old && (old.form !== row.form || old.filing_date !== row.filing_date || old.primary_document !== row.primary_document)) throw new Refusal('conflicting_source', 'SEC history contains conflicting records for one accession.');
    if (!old || row.current) unique.set(row.accession_number, row);
  }
  const records = [...unique.values()].sort((a, b) => b.filing_date.localeCompare(a.filing_date) || (b.accepted_at || '').localeCompare(a.accepted_at || '') || b.accession_number.localeCompare(a.accession_number));
  if (records.length > 500) throw new Refusal('result_too_large', 'More than 500 filings match; use a shorter period or an exact form suffix.');
  for (const record of records) delete record.current;
  const count = records.length;
  const formCounts = {};
  for (const record of records) formCounts[record.form] = (formCounts[record.form] || 0) + 1;
  let summary = `${data.name} has ${count} ${form ? `${form} ` : ''}SEC EDGAR filing${count === 1 ? '' : 's'} dated ${window.start} through ${window.end} (inclusive filing dates).`;
  if (fiscalPeriod) summary += ` Fiscal year ${fiscal}: issuer dates verified from SEC XBRL annual contexts and the matching 10-K reporting date. This counts filings dated within that fiscal year, not reports about that fiscal year filed afterwards.`;
  if (!window.complete_requested_period) {
    summary += window.requested_end > window.end
      ? ` The requested end ${window.requested_end} is in the future; this is a count to date, not a complete count for the requested period.`
      : ' The final day is still in progress; this is a count to date, not a finalized count for the requested period.';
  }
  if (form) summary += ` Exact form ${form} only${form.endsWith('/A') ? '; amendments are counted as distinct filings' : '; /A amendments are excluded'}.`;
  summary += ' Dates are selected by SEC filing date, not by reporting-period end or acceptance time.';
  if (count) {
    summary += ` Forms: ${Object.entries(formCounts).map(([kind, n]) => `${kind}: ${n}`).join(', ')}.`;
    summary += ` Newest first:\n${records.slice(0, 3).map((r) => `${filingTitle(r)}${r.accepted_at ? `; SEC accepted ${r.accepted_at} (UTC)` : ''}\nSEC document: ${r.document_url || r.index_url}`).join('\n')}`;
    if (count > 3) summary += `\nAll ${count} matching filings and accession-specific metadata links are in filings and urls.`;
  } else summary += ' No matching filings were found in the SEC submissions metadata for these dates.';
  const answer = {status: 'ok', intent: INTENT, entity, filing_count: count,
    filings: records.map(filingTitle), form_counts: formCounts,
    urls: records.map((r) => r.url), summary, source: url, sources, as_of: live.as_of,
    source_observations: observations.map(o => ({source: o.url, as_of: o.as_of, retrieved_via: o.via,
      ...(o.source_error ? {upstream_error: o.source_error} : {})})),
    checked_at: new Date().toISOString(), confidence: 0.98, attribution: CREDIT,
    issuer: data.name, cik: String(cik).padStart(10, '0'), form: form || null,
    period, window, coverage_complete: window.complete_requested_period, source_coverage_complete: true, records,
    ...(fiscalPeriod ? {fiscal_period: fiscalPeriod.metadata} : {}),
    form_filter: {mode: form ? 'exact' : 'all', form: form || null, amendments: form ? (form.endsWith('/A') ? 'only exact amendment form' : 'excluded') : 'counted as distinct filings'},
    time_basis: {selection: 'SEC filingDate', report_date: 'SEC reportDate, not the filing date',
      acceptance: 'SEC acceptanceDateTime normalized to UTC; Eastern display is America/New_York',
      publication: 'Acceptance is not asserted to be a separately verified public dissemination timestamp',
      as_of: 'SEC submissions metadata retrieval time'},
    limits: 'Public filing metadata only; canonical links open live metadata, not filing bodies; SEC originals require fair-access headers.'};
  try { return discloseSources(answer, observations); }
  catch { throw new Refusal('upstream_unavailable', 'SEC source snapshot expired while validating the answer; no filing count can be verified.'); }
}

const FR_SOURCE = 'https://www.federalregister.gov/api/v1/documents.json';
const FR_FIELDS = ['title', 'document_number', 'publication_date', 'html_url', 'pdf_url', 'type', 'agencies',
  'abstract', 'dates', 'effective_on', 'comments_close_on', 'docket_ids', 'regulation_id_numbers'];

function federalRegisterURL(term, window) {
  const url = new URL(FR_SOURCE);
  for (const [key, value] of Object.entries({
    'conditions[term]': term, 'conditions[publication_date][gte]': window.start,
    'conditions[publication_date][lte]': window.end, order: 'newest', per_page: '100', page: '1',
  })) url.searchParams.set(key, value);
  for (const field of FR_FIELDS) url.searchParams.append('fields[]', field);
  return url.href;
}

function federalRegisterRecords(data, window) {
  // A successful empty search is {description, count: 0}; the publisher omits
  // results and pagination entirely. Accept only that exact absence case. A
  // missing/nonzero count or an explicitly malformed results field still fails.
  const results = data?.count === 0 && !Object.hasOwn(data, 'results') ? [] : data?.results;
  if (!data || !Number.isInteger(data.count) || data.count < 0 || !Array.isArray(results) ||
      results.length !== Math.min(data.count, 100)) {
    throw new Refusal('invalid_source', 'Federal Register search count or first-page length failed validation.');
  }
  // The provider limits large searches. Never label a ceiling value as an exact total.
  if (data.count >= 10000) throw new Refusal('search_ceiling', 'Federal Register reports at least 10,000 matches; narrow the term or period to verify an exact count.');
  const seen = new Set();
  let previous = window.end;
  return results.map((row) => {
    if (!row || typeof row.title !== 'string' || !row.title || row.title.length > 4096 ||
        !/^\d{4}-\d{3,6}$/.test(row.document_number) || seen.has(row.document_number) ||
        typeof row.type !== 'string' || !Array.isArray(row.agencies)) {
      throw new Refusal('invalid_source', 'A Federal Register document failed validation.');
    }
    dateValue(row.publication_date);
    if (row.publication_date < window.start || row.publication_date > previous) {
      throw new Refusal('invalid_source', 'Federal Register dates do not match the requested newest-first window.');
    }
    const html = new URL(row.html_url), pdf = new URL(row.pdf_url);
    if (html.protocol !== 'https:' || html.hostname !== 'www.federalregister.gov' ||
        !html.pathname.startsWith('/documents/') || pdf.protocol !== 'https:' ||
        pdf.hostname !== 'www.govinfo.gov' ||
        pdf.pathname !== `/content/pkg/FR-${row.publication_date}/pdf/${row.document_number}.pdf` ||
        html.username || html.password || pdf.username || pdf.password || html.port || pdf.port) {
      throw new Refusal('invalid_source', 'Federal Register document links failed publisher validation.');
    }
    const agencies = row.agencies.map((agency) => {
      const name = agency.name || agency.raw_name;
      if (typeof name !== 'string' || !name || name.length > 512) throw new Refusal('invalid_source', 'A Federal Register agency failed validation.');
      return name;
    });
    // These are verbatim publisher fields, not generated disclosure summaries.
    // Missing metadata stays null/empty; dates prose is preserved because one
    // normalized deadline can omit reply deadlines or conditional effective dates.
    const optionalText = (key) => {
      const value = row[key];
      if (value === undefined || value === null || value === '') return null;
      if (typeof value !== 'string' || enc.encode(value).byteLength > 32768) {
        throw new Refusal('invalid_source', `Federal Register ${key} failed validation.`);
      }
      return value;
    };
    const optionalDate = (key) => {
      const value = optionalText(key);
      if (value !== null) dateValue(value);
      return value;
    };
    const identifiers = (key) => {
      const value = row[key];
      if (value === undefined || value === null) return [];
      if (!Array.isArray(value) || value.length > 100 || value.some((v) =>
        typeof v !== 'string' || !v || enc.encode(v).byteLength > 1024)) {
        throw new Refusal('invalid_source', `Federal Register ${key} failed validation.`);
      }
      return value;
    };
    seen.add(row.document_number); previous = row.publication_date;
    return {title: row.title, document_number: row.document_number, publication_date: row.publication_date,
      type: row.type, agencies, url: row.html_url, official_pdf_url: row.pdf_url,
      abstract: optionalText('abstract'), dates: optionalText('dates'),
      effective_on: optionalDate('effective_on'), comments_close_on: optionalDate('comments_close_on'),
      docket_ids: identifiers('docket_ids'), regulation_id_numbers: identifiers('regulation_id_numbers')};
  });
}

async function federalRegisterAnswer(entity, term, period) {
  if (!term || enc.encode(term).byteLength > 256 || enc.encode(period).byteLength > 256) {
    throw new Refusal('invalid_params', 'Supply a nonempty term and period within 256 UTF-8 bytes each.');
  }
  const window = {...periodWindow(period), basis: 'Federal Register publication_date, inclusive; UTC calendar dates define rolling boundaries'};
  const source = federalRegisterURL(term, window);
  const live = await upstream(source, Date.now() + 8000, 'Federal Register');
  const records = federalRegisterRecords(live.data, window), count = live.data.count;
  const truncated = records.length < count;
  let summary = `Federal Register search for ${JSON.stringify(term)} found ${count} matching published documents dated ${window.start} through ${window.end} (inclusive publication dates).`;
  summary += ' This is a search-index match count, not SEC filings by an issuer, enforcement findings, or a claim that each document concerns the term exclusively.';
  if (!window.complete_requested_period) summary += ' The requested period is not finalized; this is the published count to date.';
  if (truncated) summary += ` Showing the newest ${records.length} of ${count} matches; the title and URL lists are explicitly partial.`;
  if (records.length) summary += '\nNewest first:\n' + records.slice(0, 3).map((r) => {
    let detail = `${r.title}; ${r.type}; published ${r.publication_date}; ${r.document_number}`;
    if (r.agencies.length) detail += `\nAgencies: ${r.agencies.join('; ')}`;
    if (r.abstract) detail += `\nSource abstract (verbatim): ${r.abstract}`;
    if (r.dates) detail += `\nSource dates (verbatim): ${r.dates}`;
    if (r.effective_on) detail += `\nSource effective_on: ${r.effective_on}`;
    if (r.comments_close_on) detail += `\nSource comments_close_on: ${r.comments_close_on}`;
    if (r.docket_ids.length) detail += `\nDocket IDs: ${r.docket_ids.join('; ')}`;
    if (r.regulation_id_numbers.length) detail += `\nRegulation IDs: ${r.regulation_id_numbers.join('; ')}`;
    return detail + `\nOfficial GPO PDF: ${r.official_pdf_url}`;
  }).join('\n');
  return {status: 'ok', intent: INTENT, entity, filing_count: count, summary,
    filings: records.map((r) => r.title), urls: records.map((r) => r.official_pdf_url),
    source, as_of: live.as_of, checked_at: new Date().toISOString(),
    provider: 'Federal Register', term, period, window, count_basis: 'Federal Register API count of publication-date-filtered term matches',
    count_verified_from_provider: true, coverage_complete: window.complete_requested_period,
    source_coverage_complete: !truncated, returned_count: records.length, list_truncated: truncated,
    records, attribution: 'Source: Office of the Federal Register / U.S. Government Publishing Office; no endorsement.',
    metadata_basis: 'Abstracts, dates, effective_on, comments_close_on, docket_ids and regulation_id_numbers are copied from Federal Register API metadata, not model-generated. The full dates text may specify additional deadlines or conditions; normalized dates are not a current legal-status determination.',
    limits: 'At most 100 newest document titles and official GPO PDF links; totals at the provider search ceiling are refused. Source abstracts and dates are publisher metadata, not a substitute for the official document or a current legal-status determination.'};
}

async function monitorAnswer(params) {
  const entity = params.get('entity') || '', period = params.get('period') || '';
  if (enc.encode(entity).byteLength > 256 || enc.encode(period).byteLength > 256) throw new Refusal('input_too_large', 'Entity and period are limited to 256 UTF-8 bytes each.');
  if (!entity.trim() || !period.trim()) throw new Refusal('missing_params', 'Supply entity and period.');
  const explicit = /^Federal Register:\s*(.*)$/i.exec(entity.trim());
  if (explicit) {
    if (params.get('form')) throw new Refusal('invalid_form', 'SEC form constraints cannot be applied to Federal Register search.');
    return federalRegisterAnswer(entity, explicit[1].trim(), period);
  }
  try { return await filingsAnswer(params); }
  catch (error) {
    // Only an ordinary unresolved term is eligible. Never change the meaning of
    // an explicit SEC form/CIK request, or hide a source failure or identity error.
    if (!(error instanceof Refusal) || error.code !== 'entity_not_found' ||
        entityInput(entity, params.get('form') || '').form || /\bCIK\b/i.test(entity) ||
        /^FORM\b|\bFILINGS BY\b/i.test(entity)) throw error;
    return federalRegisterAnswer(entity, entity.trim(), period);
  }
}

async function filingDetail(params) {
  if ([...params.keys()].some((k) => !['cik', 'accession', 'history'].includes(k)) || [...params.keys()].some((k) => params.getAll(k).length !== 1)) throw new Refusal('invalid_params', 'Use cik, accession and optional history only.');
  const cikText = params.get('cik') || '', accession = params.get('accession') || '', history = params.get('history') || '';
  if (!/^\d{10}$/.test(cikText) || Number(cikText) === 0 || !/^\d{10}-\d{2}-\d{6}$/.test(accession)) throw new Refusal('invalid_params', 'Supply a ten-digit issuer CIK and a SEC accession number.');
  if (history && !new RegExp(`^CIK${cikText}-submissions-\\d{3}\\.json$`).test(history)) throw new Refusal('invalid_params', 'History must be a SEC submissions filename for this issuer.');
  const cik = Number(cikText), deadline = Date.now() + 8000;
  const mainURL = `${SOURCE}CIK${cikText}.json`;
  const main = await upstream(mainURL, deadline, 'SEC', 'json', SEC_SNAPSHOT_MAX_AGE), data = main.data;
  if (!data || Number(data.cik) !== cik || typeof data.name !== 'string' || !data.name || !Array.isArray(data.filings?.files)) throw new Refusal('invalid_source', 'The SEC issuer identity failed validation.');
  let source = mainURL, live = main;
  if (history) {
    const file = data.filings.files.find((f) => f.name === history);
    if (!file) throw new Refusal('filing_not_found', 'That history file is not in the live SEC issuer manifest.');
    source = SOURCE + history;
    live = await upstream(source, deadline, 'SEC', 'json', SEC_SNAPSHOT_MAX_AGE);
    if (live.data.accessionNumber?.length !== file.filingCount) throw new Refusal('incomplete_history', 'The SEC history count disagrees with its manifest.');
  }
  const rows = columnRows(history ? live.data : data.filings.recent, cik, !history, {accession}, source);
  if (rows.length !== 1) throw new Refusal('filing_not_found', 'Exactly one matching accession was not found in the SEC source.');
  const record = rows[0]; delete record.current;
  return {status: 'ok', kind: 'sec_filing_metadata', issuer: data.name, cik: cikText, record,
    summary: `${data.name}: ${filingTitle(record)}.${record.accepted_at ? ` SEC accepted ${record.accepted_at} (UTC), ${record.accepted_at_eastern} America/New_York; acceptance is distinct from filing date and public dissemination.` : ''}`,
    source, issuer_source: mainURL, as_of: live.as_of, checked_at: new Date().toISOString(), attribution: CREDIT,
    metadata_snapshot: {source_retrieved_at: live.as_of, issuer_retrieved_at: main.as_of,
      retrieved_via: live.via, cache_write: live.cache_write || null,
      max_age_seconds: SEC_SNAPSHOT_MAX_AGE / 1000,
      age_seconds: Math.max(0, Math.floor((Date.now() - live.at) / 1000)),
      policy: 'Previously fetched public SEC metadata may be reused for up to 24 hours. checked_at is local validation time, not a new SEC retrieval.'},
    limits: 'Timestamped SEC filing metadata snapshot, at most 24 hours old; subsequent metadata corrections may not yet appear. The official filing body is linked by record.document_url and is not served here.'};
}

async function searchFilingDetail(params, deadline, originalError) {
  // A separate public SEC publication, not another host for the denied source.
  // Only exact primary-document accession/CIK evidence can answer this lookup.
  // Search results never substitute for complete issuer filing-count metadata.
  const cikText = params.get('cik'), accession = params.get('accession');
  const yy = Number(accession.split('-')[1]), year = yy >= 94 ? 1900 + yy : 2000 + yy;
  for (let page = 0; page < 3; page++) {
    const source = new URL('https://efts.sec.gov/LATEST/search-index');
    source.search = new URLSearchParams({ciks: cikText, dateRange: 'custom',
      startdt: `${year}-01-01`, enddt: `${year}-12-31`, from: String(page * 100), size: '100'});
    const live = await upstream(source.href, deadline, 'SEC EDGAR search');
    const data = live.data;
    if (data?.timed_out !== false || data?._shards?.failed !== 0 ||
        !Array.isArray(data?.hits?.hits) || data.hits.hits.length > 100 ||
        !Number.isInteger(data.hits.total?.value) || data.hits.total.value < 0) {
      throw new Refusal('invalid_source', 'SEC EDGAR search returned incomplete or invalid index results.');
    }
    const matches = data.hits.hits.filter(h => h?._source?.adsh === accession &&
      Array.isArray(h._source.ciks) && h._source.ciks.includes(cikText) && h._source.sequence === 1);
    if (matches.length > 1) throw new Refusal('conflicting_source', 'SEC search has multiple primary documents for this accession.');
    if (matches.length === 1) {
      const hit = matches[0], s = hit._source;
      const position = s.ciks.indexOf(cikText), issuer = s.display_names?.[position];
      if (typeof issuer !== 'string' || issuer.length > 1024 || !issuer.endsWith(`(CIK ${cikText})`) ||
          typeof hit._id !== 'string' || !hit._id.startsWith(accession + ':') ||
          typeof s.file_type !== 'string' || s.form !== s.file_type ||
          (s.xsl != null && (typeof s.xsl !== 'string' || !/^[a-zA-Z0-9_.-]+$/.test(s.xsl)))) {
        throw new Refusal('invalid_source', 'SEC search primary-document identity failed validation.');
      }
      const filename = hit._id.slice(accession.length + 1);
      const document = s.xsl ? `${s.xsl}/${filename}` : filename;
      const [record] = columnRows({accessionNumber: [accession], filingDate: [s.file_date],
        form: [s.file_type], primaryDocument: [document], reportDate: [s.period_ending || null],
        primaryDocDescription: [s.file_description || null]}, Number(cikText), true, {accession}, source.href);
      if (record.filing_date < `${year}-01-01` || record.filing_date > `${year}-12-31`) {
        throw new Refusal('invalid_source', 'SEC search returned a filing outside its requested year.');
      }
      delete record.current;
      return {status: 'ok', kind: 'sec_filing_metadata', issuer, cik: cikText, record,
        summary: `${issuer}: ${filingTitle(record)}. Exact accession and issuer CIK verified in the SEC EDGAR search index. Acceptance time is not published by this source.`,
        source: source.href, issuer_source: source.href, as_of: live.as_of, checked_at: new Date().toISOString(),
        attribution: CREDIT, provider: 'SEC EDGAR search index',
        metadata_snapshot: {source_retrieved_at: live.as_of, max_age_seconds: 10,
          age_seconds: Math.max(0, Math.floor((Date.now() - live.at) / 1000)), retrieved_via: live.via,
          policy: 'Live SEC EDGAR search-index metadata, exact accession/CIK and primary-document match.'},
        unavailable_metadata: ['accepted_at', 'accepted_at_source', 'accepted_at_eastern', 'acceptance_timezone', 'items'],
        submissions_error: {code: originalError.code, message: originalError.message},
        limits: 'SEC search-index metadata only; acceptance timestamps and SEC submissions items are unavailable and remain null. Issuer is the verbatim SEC display name. The official filing body is linked, not served here.'};
    }
    if (data.hits.hits.length < 100 || (page + 1) * 100 >= data.hits.total.value) break;
  }
  throw new Refusal('upstream_unavailable', 'SEC submissions is unavailable and no exact primary-document accession/CIK match was verified within three public search pages.');
}

const companiesHouse = createCompaniesHouse({upstream, periodWindow, dateValue, Refusal, intent: INTENT});

async function ukEnabledAnswer(params) {
  const entity = (params.get('entity') || '').trim();
  if (/^Companies House:/i.test(entity)) return companiesHouse.answer(params);
  if (/^Federal Register:/i.test(entity)) return monitorAnswer(params);
  if (/\b(?:P\.?L\.?C\.?|PUBLIC\s+LIMITED\s+COMPANY\.?|LIMITED|LTD\.?)$/i.test(entity) &&
      !entityInput(entity, params.get('form') || '').form && !/\bCIK\b|^FORM\b|\bFILINGS BY\b/i.test(entity)) {
    return companiesHouse.answer(params);
  }
  try { return await filingsAnswer(params); }
  catch (error) {
    if (!(error instanceof Refusal) || error.code !== 'entity_not_found' ||
        entityInput(entity, params.get('form') || '').form || /\bCIK\b/i.test(entity) ||
        /^FORM\b|\bFILINGS BY\b/i.test(entity)) throw error;
    return federalRegisterAnswer(entity, entity, params.get('period') || '');
  }
}

export default {
  async fetch(request, env) {
    bindSourceStore(env?.SEC_VERIFIED_SNAPSHOTS);
    const started = Date.now(), url = new URL(request.url);
    if (url.pathname === '/health') return json({status: 'ok', miner: 'telegraph-s2-filing', intent: INTENT, time: new Date().toISOString()});
    if (url.pathname === '/__last') return json({status: 'ok', recent: RECENT});
    if (url.pathname === '/filing') {
      try {
        if (!['GET', 'HEAD'].includes(request.method) || url.search.length > 512) throw new Refusal('invalid_params', 'Use GET with cik and accession within 512 query characters.');
        let detail;
        try { detail = await filingDetail(url.searchParams); }
        catch (error) {
          if (!(error instanceof Refusal) || !['upstream_unavailable', 'upstream_timeout'].includes(error.code) || url.searchParams.get('history')) throw error;
          detail = await searchFilingDetail(url.searchParams, started + 8000, error);
        }
        const response = json(detail);
        return request.method === 'HEAD' ? new Response(null, {status: response.status, headers: response.headers}) : response;
      } catch (error) {
        const code = error instanceof Refusal ? error.code : 'internal_error';
        const status = code === 'invalid_params' ? 400 : code === 'filing_not_found' ? 404 : 502;
        return json({status: 'error', error: {code}, summary: error instanceof Refusal ? error.message : 'The SEC filing metadata could not be verified.'}, status);
      }
    }
    if (!['/filings', '/monitor', '/uk-filings'].includes(url.pathname)) return json({status: 'error', summary: 'Unknown route.'}, 404);
    let body;
    try {
      if (request.method === 'OPTIONS') return new Response(null, {status: 200, headers: {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, HEAD, OPTIONS'}});
      if (!['GET', 'HEAD'].includes(request.method)) throw new Refusal('method_not_supported', 'Use GET with entity and period query parameters.');
      if (url.search.length > 2048 || [...url.searchParams].length > 8 || [...url.searchParams.keys()].some((k) => url.searchParams.getAll(k).length !== 1)) throw new Refusal('input_too_large', 'Use at most eight unique query parameters and a query string under 2048 characters.');
      if ([...url.searchParams.keys()].some((k) => !['entity', 'period', 'form'].includes(k))) throw new Refusal('invalid_params', 'Supported parameters are entity, period and optional form.');
      body = await (url.pathname === '/uk-filings' ? ukEnabledAnswer(url.searchParams) : url.pathname === '/monitor' ? monitorAnswer(url.searchParams) : filingsAnswer(url.searchParams));
    } catch (error) {
      body = {status: 'error', intent: INTENT, summary: error instanceof Refusal ? error.message : 'The filing count could not be verified.',
        error: {code: error instanceof Refusal ? error.code : 'internal_error', message: error instanceof Refusal ? error.message : 'The filing count could not be verified.'},
        confidence: 0, source: url.pathname === '/uk-filings' ? null : SOURCE, as_of: new Date().toISOString()};
    }
    // Diagnostics retain timing and outcome only, never caller input.
    RECENT.push({at: new Date().toISOString(), latency_ms: Date.now() - started, status: body.status, code: body.error?.code || null});
    if (RECENT.length > 16) RECENT.shift();
    const response = json(body);
    return request.method === 'HEAD' ? new Response(null, {status: response.status, headers: response.headers}) : response;
  },
};

export {periodWindow, entityInput, columnRows, findIssuer, filingTitle, acceptanceTime, filingEntityWindow, federalRegisterURL, federalRegisterRecords, companiesHouse};
