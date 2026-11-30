// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Preserve the original availability wrapper and its ADR scope disclosure.
import original from '../out/worker.mjs';
import {eligible, remember, recover} from './snapshot-repair.mjs';
import {historicalSummary} from './historical-format.mjs';
import {readAnswer} from './answer-object.mjs';

const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const ORDINALS = ['first','second','third','fourth'];

function calendarQuarter(period) {
  const match = /^(?:the[ \t]+)?(first|second|third|fourth)[ \t]+calendar[ \t]+quarter[ \t]+of[ \t]+(\d{4})$/i.exec((period || '').trim());
  return match ? `${match[2]}-Q${ORDINALS.indexOf(match[1].toLowerCase()) + 1}` : null;
}

function calendarMonthWindow(period) {
  const value = (period || '').trim().toLowerCase();
  const numeric = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  const named = /^([a-z]+)\s+(\d{4})$/.exec(value);
  const year = numeric?.[1] ?? named?.[2];
  const month = numeric ? Number(numeric[2]) : named && MONTHS.findIndex(name => name === named[1] || name.slice(0, 3) === named[1]) + 1;
  if (!year || !month) return null;
  const end = new Date(0);
  end.setUTCFullYear(Number(year), month, 0);
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  return `${start}..${end.toISOString().slice(0, 10)}`;
}

function scopedSummary(body) {
  const adr = body.issuer_resolution?.adr;
  if (!adr || body.filing_scope !== adr.scope) return historicalSummary(body);
  const prefix = `SEC ADR-program filings for ${adr.deposited_security_issuer}; this count covers CIK ${body.cik} only, not UK or worldwide filings or other CIKs.\n`;
  // An older verified answer can carry a historical presentation created by
  // the original formatter. Restore explicit scope without changing any fact.
  return body.summary.startsWith(prefix) ? body.summary : prefix + body.summary;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // A regulator label followed by an exact company number is explicit even
    // without the colon. Do not extend this alias to names or arbitrary terms.
    const entity = url.searchParams.get('entity'), period = url.searchParams.get('period');
    const canNormalize = url.search.length <= 2048 && eligible(request);
    const match = canNormalize &&
      /^Companies House[ \t]+((?:[A-Z]{2}[0-9]{6}|[0-9]{8}))$/i.exec(entity?.trim() || '');
    // Keep the SEC label so UK and publication fallbacks cannot widen scope.
    // The original resolver verifies the same digits, including leading zeros.
    const cik = canNormalize && /^CIK[ \t]*:[ \t]*([0-9]{1,10})$/i.exec(entity?.trim() || '');
    // Only an explicit Companies House request gains calendar-month aliases.
    // Use inclusive civil dates and let the original handler validate scope.
    const monthWindow = canNormalize && (match || /^Companies House:/i.test(entity?.trim() || '')) &&
      new TextEncoder().encode(period || '').byteLength <= 256 && calendarMonthWindow(period);
    // Explicit CIK and calendar wording only. The existing quarter handler
    // still owns date bounds, future periods and SEC filing-date coverage.
    const quarter = canNormalize && (cik || /^CIK[ \t]+[0-9]{1,10}$/i.test(entity?.trim() || '')) &&
      new TextEncoder().encode(period || '').byteLength <= 256 && calendarQuarter(period);
    if (match) url.searchParams.set('entity', `Companies House: ${match[1].toUpperCase()}`);
    if (cik) url.searchParams.set('entity', `CIK ${cik[1]}`);
    if (monthWindow) url.searchParams.set('period', monthWindow);
    if (quarter) url.searchParams.set('period', quarter);
    if (match || cik || monthWindow || quarter) request = new Request(url, request);
    const response = await original.fetch(request, env, ctx);
    if (!eligible(request)) return response;
    const params = new URL(request.url).searchParams;
    let body;
    try { body = await readAnswer(response); } catch { return response; }
    try {
      if (body.status === 'ok') {
        const summary = scopedSummary(body), changed = summary !== body.summary || Boolean(match || cik || monthWindow || quarter);
        if (changed) body.summary = summary;
        const state = await remember(params, body, env?.SEC_VERIFIED_SNAPSHOTS);
        if (match || cik) body.entity = entity;
        if (monthWindow || quarter) body.period = period.trim();
        const headers = new Headers(response.headers); headers.set('x-sec-snapshot-cache', state);
        return new Response(changed ? JSON.stringify(body) : response.body, {status: response.status, headers});
      }
      let state = 'not-attempted';
      const answer = await recover(params, body, value => {state = value;}, env?.SEC_VERIFIED_SNAPSHOTS);
      if (!answer) {
        const headers = new Headers(response.headers); headers.set('x-sec-snapshot-cache', state);
        return new Response(response.body, {status: response.status, headers});
      }
      answer.summary = scopedSummary(answer);
      if (cik) answer.entity = entity;
      if (quarter) answer.period = period.trim();
      return new Response(JSON.stringify(answer), {status: 200, headers: {
        ...Object.fromEntries(response.headers), 'cache-control': 'no-store', 'x-sec-snapshot-cache': 'recovered',
      }});
    } catch (error) {
      const headers = new Headers(response.headers);
      headers.set('x-sec-snapshot-cache', 'unavailable-' + error.name);
      return new Response(response.body, {status: response.status, headers});
    }
  },
};
