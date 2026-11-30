// Preserve the existing report pipeline and add explicit coordinate unit requests.
import previous from './production-entry.mjs';
import {prepareAreaRequest, describeAreaRequest} from './area-request.mjs';
import {adjustFocusedSummary} from './focused-summary.mjs';
import {adjustTurnRateClaim} from './turn-rate-claim.mjs';
import {adjustCompoundReport} from './compound-report.mjs';
import {adjustBooleanReport} from './boolean-report.mjs';
import {adjustSingleReport} from './single-report.mjs';
import {adjustRangeReport} from './range-report.mjs';
import {adjustCoordinateUnits} from './coordinate-units.mjs';
const VERSION = '2.78.0';
export default {
  async fetch(request, env, ctx) {
    const prepared = prepareAreaRequest(request);
    let response;
    if (prepared?.invalid) {
      response = new Response(JSON.stringify({intent: 'VESSEL_TELEMETRY_VERIFY_GENERAL', error: 'invalid request', summary: prepared.invalid}),
        {status: 400, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*'}});
    } else {
      response = await previous.fetch(prepared?.request || request, env, ctx);
      if (prepared) response = await describeAreaRequest(response, prepared);
    }
    if (request.method === 'GET' && new URL(request.url).pathname.replace(/\/+$/, '') === '/vessel-telemetry-verify') {
      response = await adjustFocusedSummary(response);
      const q = new URL(request.url).searchParams;
      const key = ['question', 'query', 'q'].find(k => q.get(k));
      if (key && q.getAll(key).length === 1 && !['question', 'query', 'q'].some(k => k !== key && q.get(k))) {
        response = await adjustTurnRateClaim(response, q.get(key));
        response = await adjustCompoundReport(response, q.get(key));
        response = await adjustBooleanReport(response, q.get(key));
        response = await adjustSingleReport(response, q.get(key));
        response = await adjustRangeReport(response, q.get(key));
        response = await adjustCoordinateUnits(response, q.get(key));
      }
    }
    if (new URL(request.url).pathname.replace(/\/+$/, '') === '/health') {
      const answer = await response.json();
      response = new Response(JSON.stringify({...answer, version: VERSION}), {status: response.status, headers: response.headers});
    }
    const headers = new Headers(response.headers);
    headers.set('x-vesselwire-version', VERSION);
    return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
  }
};
