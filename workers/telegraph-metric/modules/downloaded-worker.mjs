// Preserve the downloaded worker's routing and source checks.
import original from './original-entry.mjs';
import { unavailable } from './historical.mjs';
import { requestedHeight, PARSER_VERSION } from './height-parser.mjs';
import { requestScope, normalizedAnswer, NORMALIZATION_VERSION } from './normalization.mjs';
import { temporalRequest, temporalAnswer, TEMPORAL_VERSION } from './temporal.mjs';
import { quotedClaim, auditedAnswer, AUDIT_VERSION } from './calculation-audit.mjs';
import { macroRequest } from './macro.mjs';

function refusal(code, height = null) {
  const answer = unavailable(code, height);
  if (code === 'unsupported_sampling_window') {
    answer.summary = 'Requested averaged/index hashprice is unavailable: this endpoint verifies a single block, not a 144-block fee SMA, elapsed-time average, or pool payout.';
  } else if (code === 'usd_source_unavailable') {
    answer.summary = 'Requested USD hashprice is unavailable: no timestamp-matched, independently checked BTC/USD observation is used; no exchange rate is estimated.';
  } else if (code === 'explicit_block_height_required') {
    answer.summary = 'A calendar date, UTC cutoff or quoted value cannot select a block on this endpoint. Supply an explicit Bitcoin block height; no current value or daily index is substituted.';
  }
  return new Response(JSON.stringify(answer), {headers:{
    'content-type':'application/json; charset=utf-8', 'cache-control':'no-store',
    'access-control-allow-origin':'*', 'x-content-type-options':'nosniff',
    'x-hashprice-normalization':NORMALIZATION_VERSION,'x-hashprice-temporal':TEMPORAL_VERSION,
    'x-hashprice-calculation-audit':AUDIT_VERSION}});
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '');
    if (path === '/macro' || path.startsWith('/macro/')) return macroRequest(request, ctx);
    if (path !== '/hashprice' && !path.startsWith('/hashprice/')) return original.fetch(request, env, ctx);
    if (request.method !== 'GET') return original.fetch(request, env, ctx);
    if (request.url.length > 4096 || [...url.searchParams].length > 16) return refusal('invalid_params');
    let height = null;
    try {
      const scope = requestScope(url);
      if (scope.averaged) {
        try { height = requestedHeight(url); } catch { /* No guessed height. */ }
        return refusal('unsupported_sampling_window', height);
      }
      const temporal = temporalRequest(url);
      height = requestedHeight(temporal.url);
      const quote = quotedClaim(url);
      if ((temporal.day || temporal.cutoff || quote) && height === null) return refusal('explicit_block_height_required');
      if (scope.usd) return refusal('usd_source_unavailable', height);
      if (height !== null) {
        url.pathname = '/hashprice';
        for (const key of ['question', 'query', 'q']) url.searchParams.delete(key);
        url.searchParams.set('block_height', String(height));
        request = new Request(url, request);
      }
      const response = await original.fetch(request, env, ctx);
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return response;
      const answer = auditedAnswer(temporalAnswer(normalizedAnswer(await response.json(), scope.unit), temporal),quote);
      const headers = new Headers(response.headers);
      headers.delete('content-length'); headers.delete('etag');
      headers.set('x-hashprice-request-parser', PARSER_VERSION);
      headers.set('x-hashprice-normalization', NORMALIZATION_VERSION);
      headers.set('x-hashprice-temporal', TEMPORAL_VERSION);
      headers.set('x-hashprice-calculation-audit', AUDIT_VERSION);
      return new Response(JSON.stringify(answer), {status:response.status, statusText:response.statusText, headers});
    } catch (e) {
      return refusal(/^[a-z_0-9]{1,64}$/.test(e.message) ? e.message : 'invalid_request', height);
    }
  }
};
