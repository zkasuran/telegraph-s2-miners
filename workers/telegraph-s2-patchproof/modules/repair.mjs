/** Source-transport repair for exact public Actions runs. SPDX-License-Identifier: MIT. */
import original, {parsePatch, ApiError} from './worker.js';
import {createPublicRunVerifier} from './public-ci.mjs';

function json(body, status = 200, headers = {}) {
  return Response.json(body, {status, headers: {'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff', ...headers}});
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.pathname !== '/verify' ||
        url.searchParams.getAll('patch').length !== 1) return original.fetch(request, env, ctx);
    let target;
    try { target = parsePatch(url.searchParams.get('patch')); }
    catch { return original.fetch(request, env, ctx); }
    if (target.provider !== 'github' || target.kind !== 'run') return original.fetch(request, env, ctx);

    // Reuse the source-checked team parser, retaining this worker's total deadline.
    // No REST quota dependence, unrelated run fallback or model-generated verdict.
    const signal = AbortSignal.timeout(8500);
    const verify = createPublicRunVerifier((source, options) => fetch(source,
      {...options, signal: AbortSignal.any([signal, options.signal])}));
    try {
      const body = await verify({owner: target.owner, repo: target.repo, kind: 'run',
        selector: target.id, ...(target.attempt ? {attempt: target.attempt} : {})});
      const scope = 'single_workflow_run';
      return json({conclusion: body.conclusion, passed: body.passed,
        commit: body.commit, pipeline: body.pipeline,
        summary: `Observed single workflow run for commit ${body.commit}: ${body.conclusion}; ` +
          `${body.passed ? 'the observed CI checks passed' : 'the observed CI checks have not all passed'}. ` +
          'This is the requested workflow only, not proof of a semantic patch fix or all repository tests.',
        source: body.source, as_of: body.evidence.at(-1).fetched_at,
        evidence: {provider: 'github', scope, checks: body.checks, sources: body.evidence,
          run: body.run, job_coverage: body.job_coverage, source_transport: body.source_transport,
          verification: body.verification}}, 200,
        {'Cache-Control': 'public, max-age=30', 'X-Patchproof-Version': '2-public-actions'});
    } catch (error) {
      if (error instanceof ApiError) return json({error: error.message, code: error.code}, error.status,
        {'Cache-Control': 'no-store'});
      const status = Number.isInteger(error.status) ? error.status : 503;
      return json({error: error.code ? error.message : 'Public CI source timed out or could not be read; no result is asserted.',
        code: error.code || 'source_unavailable'}, status,
        {'Cache-Control': 'no-store', ...(status === 503 ? {'Retry-After': '60'} : {})});
    }
  }
};
