/** Exact public GitHub Actions-backed check identity, not a patch verdict.
 * SPDX-License-Identifier: MIT
 */
const UA = 'Telegraph-CodeWire-public-check/1 (+https://github.com/zkasuran)';
const MAX_BYTES = 1048576;
function fail(code, detail, status = 502) {
  throw Object.assign(new Error(detail), {code, status});
}
function escapeRE(text) { return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function visible(html) { return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ''); }

export function checkIdentity(html, target) {
  const root = '/' + target.owner + '/' + target.repo;
  const page = visible(html);
  const sections = [...page.matchAll(/<section\b[^>]*aria-label="Check run summary"[^>]*class="[^"]*js-selected-check-run[^"]*"[^>]*>([\s\S]*?)<\/section>/g)];
  if (sections.length !== 1) fail('invalid_source', 'Public check page does not uniquely identify its selected check.');
  const section = sections[0][1];
  const tags = [...section.matchAll(new RegExp('<div\\b[^>]*id="check_run_' + target.selector + '"[^>]*>', 'g'))];
  if (tags.length !== 1) fail('target_mismatch', 'Public check page selected a different check ID.');
  const source = tags[0][0].match(/\bdata-url="([^"]*)"/);
  const commit = source?.[1].match(new RegExp('^' + escapeRE(root) + '/commit/([a-f0-9]{40})/checks/' + target.selector + '$'))?.[1];
  if (!commit) fail('target_mismatch', 'The selected public check does not identify its repository and full commit.');
  const headers = [...section.matchAll(new RegExp('<span\\b[^>]*data-url="' + escapeRE(root) + '/runs/' + target.selector + '/header"[^>]*>([\\s\\S]*?)<relative-time\\b', 'g'))];
  if (headers.length > 1) fail('incomplete_evidence', 'The selected public check has no unique completed status.');
  let outcome;
  if (headers.length === 1) {
    const status = headers[0][1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const outcomes = {'succeeded': 'success', 'failed': 'failure'};
    if (!Object.hasOwn(outcomes, status)) fail('incomplete_evidence', 'The selected public check has no supported completed outcome; none was guessed.');
    outcome = outcomes[status];
  } else {
    // Expired logs omit the timestamp header. Only the exact selected sidebar
    // item can supply its fetched native outcome; never another job's
    // icon, annotations, aggregate pie chart or a guessed outcome. The complete
    // attempt/job verifier independently corroborates this identity and status.
    const selected = [...page.matchAll(/<div\b[^>]*\bid="js-selected-check-run"[^>]*>([\s\S]*?)<a\b([^>]*)>/g)];
    if (selected.length !== 1 || /<div\b[^>]*class="(?:[^"]*\s)?checks-list-item(?:\s|")/.test(selected[0][1])) {
      fail('incomplete_evidence', 'The selected public check has no unique status item.');
    }
    const href = selected[0][2].match(/\bhref="([^"]*)"/)?.[1];
    if (!new RegExp('^' + escapeRE(root) + '/actions/runs/[1-9]\\d*/job/' + target.selector + '$').test(href || '')) {
      fail('target_mismatch', 'The selected status item does not identify the requested Actions job.');
    }
    const labels = [...selected[0][1].matchAll(/<svg\b[^>]*aria-label="([^"]*)"[^>]*>/g)];
    const outcomes = {'This job succeeded': 'success', 'This job failed': 'failure', 'This job was cancelled': 'cancelled', 'This job was skipped': 'skipped'};
    if (labels.length !== 1 || !Object.hasOwn(outcomes, labels[0][1])) {
      fail('incomplete_evidence', 'The selected public check has no supported completed outcome; none was guessed.');
    }
    outcome = outcomes[labels[0][1]];
  }
  const links = [...page.matchAll(new RegExp('href="(' + escapeRE(root) + '/actions/runs/([1-9]\\d*)/job/' + target.selector + ')"', 'g'))];
  if (new Set(links.map(m => m[1])).size !== 1 || !links.length || !Number.isSafeInteger(Number(links[0][2]))) {
    fail('unsupported_check', 'This public check has no unique published GitHub Actions job link.', 422);
  }
  return {commit, conclusion: outcome, target: {owner:target.owner, repo:target.repo, kind:'run', selector:links[0][2], job:target.selector}};
}

export function createPublicCheckVerifier(verifyRun, selectJob, fetcher = fetch) {
  return async target => {
    const url = `https://github.com/${target.owner}/${target.repo}/runs/${target.selector}`;
    const r = await fetcher(url, {headers:{'User-Agent':UA, Accept:'text/html'}, redirect:'manual', signal:AbortSignal.timeout(8000)});
    if (!r.ok) fail(r.status === 429 ? 'source_rate_limited' : 'source_unavailable', `Public GitHub check page returned HTTP ${r.status}.`, r.status === 404 ? 404 : r.status === 429 ? 503 : 502);
    if (!/text\/html/i.test(r.headers.get('content-type') || '')) fail('invalid_source', 'Public check source is not HTML.');
    if (!r.body || Number(r.headers.get('content-length')) > MAX_BYTES) fail('source_too_large', 'Public check source is empty or exceeds its bounded size.');
    const reader = r.body.getReader(), chunks = []; let size = 0;
    for (;;) {
      const {value, done} = await reader.read(); if (done) break;
      size += value.length;
      if (size > MAX_BYTES) { await reader.cancel(); fail('source_too_large', 'Public check source exceeds its bounded size.'); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x => x.toString(16).padStart(2,'0')).join('');
    const evidence = {url, fetched_at:new Date().toISOString(), sha256, bytes:size};
    const identity = checkIdentity(new TextDecoder('utf-8', {fatal:true}).decode(bytes), target);
    const body = selectJob(await verifyRun(identity.target), identity.target);
    if (body.commit !== identity.commit || body.conclusion !== identity.conclusion) {
      fail('inconsistent_evidence', 'Selected public check and complete workflow job records disagree.');
    }
    return {...body, check_id:Number(target.selector), evidence:[evidence, ...body.evidence], source:url,
      source_transport:'public_check_and_actions_pages'};
  };
}
