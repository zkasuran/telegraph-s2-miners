// Owner-authorized additive repair; originals remain unmodified for rollback.
import original from '../deployed/worker.mjs';
import {reportingFormFallback, reportingFormDetail} from './sec-search.mjs';
import {readAnswer} from '../../repair/answer-object.mjs';

export default {
  async fetch(request, env, ctx) {
    const started = Date.now(), url = new URL(request.url);
    if (url.pathname === '/report-filing') {
      let answer, status = 200;
      try {
        if (!['GET', 'HEAD'].includes(request.method) || url.search.length > 1024) throw new Error('Use GET with bounded filing metadata parameters');
        answer = await reportingFormDetail(url.searchParams);
      } catch {
        status = 502; answer = {status: 'error', summary: 'An exact SEC search-index filing identity could not be verified.'};
      }
      return new Response(request.method === 'HEAD' ? null : JSON.stringify(answer), {status, headers: {
        'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
        'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; frame-ancestors 'none'"}});
    }
    const response = await original.fetch(request, env, ctx);
    if (request.method !== 'GET' || !['/filings', '/monitor', '/uk-filings'].includes(url.pathname)) return response;
    const body = await readAnswer(response);
    if (body.status !== 'error' || !['upstream_unavailable', 'upstream_timeout'].includes(body.error?.code) ||
        !/^SEC\b/.test(body.error?.message || '')) return response;
    try {
      const answer = await reportingFormFallback(url.searchParams, body.error, started);
      return new Response(JSON.stringify(answer), {status: 200, headers: response.headers});
    } catch { return response; } // Preserve the actual submissions error; no invented zero.
  },
};
