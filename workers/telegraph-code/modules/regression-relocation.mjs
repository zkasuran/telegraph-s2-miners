/** Publisher-declared repository relocation for exact regression CI targets.
 * Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
 * A redirect is identity evidence, never an executed check or regression label.
 */
import {parseTarget, requestedJob} from './patch-ci.mjs';
import {createPublicRunVerifier} from './public-ci.mjs';
import {createPublicCheckVerifier} from './public-check.mjs';
import {createPublicChangeVerifier} from './public-change.mjs';
const UA = 'Telegraph-CodeWire-regression-relocation/1 (+https://github.com/zkasuran)';
const REDIRECTS = [301, 302, 303, 307, 308];
const fail = (code, message, status = 502) => { throw Object.assign(new Error(message), {code, status}); };
function sourceURL(target) {
  const root = `https://github.com/${target.owner}/${target.repo}`;
  if (target.kind === 'run') return `${root}/actions/runs/${target.selector}${target.attempt ? '?attempt=' + target.attempt : ''}`;
  if (target.kind === 'check') return `${root}/runs/${target.selector}`;
  if (target.kind === 'commit_checks' && /^[a-f0-9]{40}$/i.test(target.selector)) return `${root}/commit/${target.selector}/checks`;
  fail('unsupported_relocation', 'Relocation requires an exact public run, check or full-SHA checks page.');
}
export function relocationTarget(currentURL, location, target) {
  let next;
  try { next = new URL(location, currentURL); } catch { fail('source_redirect', 'Invalid publisher relocation URL.'); }
  if (!location || next.origin !== 'https://github.com' || next.username || next.password || next.port || next.hash) {
    fail('source_redirect', 'Repository relocation must stay on the HTTPS GitHub publisher origin.');
  }
  // Only the repository namespace may change. Keep the resource path, selector
  // and query bytes exactly; neither a different run nor an attempt is accepted.
  const current = new URL(currentURL);
  const suffix = url => url.pathname.split('/').slice(3).join('/');
  if (suffix(next) !== suffix(current) || next.search !== current.search) {
    fail('target_mismatch', 'Publisher relocation changed the requested resource or attempt.');
  }
  const parsed = parseTarget(next.href);
  if (!parsed || parsed.kind !== target.kind || parsed.selector !== target.selector ||
      parsed.attempt !== target.attempt || parsed.job !== undefined) {
    fail('target_mismatch', 'Publisher relocation changed the exact CI identity.');
  }
  return {...target, owner: parsed.owner, repo: parsed.repo};
}
export function createRelocationVerifier(fetcher = fetch) {
  return async target => {
    const deadline = Date.now() + 22000;
    const remaining = () => {
      const ms = deadline - Date.now();
      if (ms < 300) fail('source_timeout', 'The bounded repository relocation lookup timed out.', 504);
      return Math.min(8000, ms);
    };
    let currentURL = sourceURL(target), resolved = target, terminal, terminalURL;
    const redirects = [], seen = new Set();
    for (let hop = 0; hop <= 2; hop++) {
      if (seen.has(currentURL)) fail('source_redirect', 'Publisher relocation forms a loop.');
      seen.add(currentURL);
      const r = await fetcher(currentURL, {headers: {'User-Agent': UA, Accept: 'text/html'},
        redirect: 'manual', signal: AbortSignal.timeout(remaining())});
      if (REDIRECTS.includes(r.status)) {
        const location = r.headers.get('location');
        await r.body?.cancel();
        if (hop === 2) fail('source_redirect', 'Publisher relocation exceeds two redirects.');
        resolved = relocationTarget(currentURL, location, resolved);
        const next = new URL(location, currentURL).href;
        redirects.push({url: currentURL, status: r.status, location: next, fetched_at: new Date().toISOString()});
        currentURL = next;
        continue;
      }
      if (!r.ok) {
        await r.body?.cancel();
        fail(r.status === 429 ? 'source_rate_limited' : 'source_unavailable',
          `Public relocation source returned HTTP ${r.status}.`, r.status === 404 ? 404 : r.status === 429 ? 503 : 502);
      }
      if (!redirects.length || `${resolved.owner}/${resolved.repo}` === `${target.owner}/${target.repo}`) {
        await r.body?.cancel();
        fail('target_mismatch', 'No publisher-declared repository relocation was established.');
      }
      terminal = r; terminalURL = currentURL;
      break;
    }
    // Consume the already fetched final page through the existing bounded,
    // source-hashing verifier. All navigation, commit and job checks stay intact.
    const boundedFetch = async (url, options = {}) => {
      const timeout = remaining();
      if (terminal && String(url) === terminalURL) { const r = terminal; terminal = null; return r; }
      return fetcher(url, {...options, signal: AbortSignal.timeout(timeout)});
    };
    const verifyRun = createPublicRunVerifier(boundedFetch);
    let body;
    if (target.kind === 'commit_checks') body = await createPublicChangeVerifier(boundedFetch)(resolved);
    else if (target.kind === 'check') body = await createPublicCheckVerifier(verifyRun, requestedJob, boundedFetch)(resolved);
    else body = requestedJob(await verifyRun(resolved), resolved);
    body.repository_resolution = {requested: `${target.owner}/${target.repo}`,
      resolved: `${resolved.owner}/${resolved.repo}`, resource_preserved: true, redirects};
    return body;
  };
}
export const verifyRelocatedTarget = createRelocationVerifier();
