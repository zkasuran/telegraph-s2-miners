// Owner-authorized repair of the downloaded deployed issuer-routing wrapper.
import original from '../deployed/out/worker.mjs';
import {resolveMissingIssuer} from './issuer-directory.mjs';
import {discloseSources} from '../repair/source-snapshot.mjs';
import {readAnswer} from '../repair/answer-object.mjs';
import {fiscalYear} from '../deployed/deployed/fiscal-period.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const entity = (url.searchParams.get('entity') || '').trim();
    // Explicit regulator selection applies on every registered filing route.
    // Keep the original validation, date boundaries and complete enumeration.
    if (request.method === 'GET' && ['/filings', '/monitor'].includes(url.pathname) &&
        /^Companies House:/i.test(entity)) {
      const ukURL = new URL(url); ukURL.pathname = '/uk-filings';
      return original.fetch(new Request(ukURL, request), env, ctx);
    }
    // A fiscal SEC request must resolve its issuer before the UK-enabled
    // route's publication fallback, which cannot verify issuer fiscal dates.
    // Explicit Companies House requests and UK legal suffixes retain their
    // existing source selection.
    const ukFiscal = url.pathname === '/uk-filings' &&
      fiscalYear(url.searchParams.get('period') || '') !== null &&
      !/^Companies House:/i.test(entity) &&
      !/\b(?:P\.?L\.?C\.?|PUBLIC\s+LIMITED\s+COMPANY\.?|LIMITED|LTD\.?)$/i.test(entity);
    const monitor = request.method === 'GET' && (url.pathname === '/monitor' || ukFiscal) &&
      !/^Federal Register:/i.test(entity);
    // Resolve a SEC issuer before an ordinary term can become a publication
    // search. The original /filings route enforces all request constraints.
    const initialURL = new URL(url);
    if (monitor) initialURL.pathname = '/filings';
    const initial = monitor ? new Request(initialURL, request) : request;
    const response = await original.fetch(initial, env, ctx);
    if (request.method !== 'GET' || !['/filings', '/monitor', '/uk-filings'].includes(url.pathname)) return response;
    const before = await readAnswer(response);
    // Successful SEC results retain their source and count. A UK legal name
    // that SEC cannot serve gets a live, exact Companies House identity check
    // before it can become an unrelated Federal Register keyword search.
    // A source outage is never evidence of zero; the UK parser still requires
    // the complete history window and explicitly discloses its regulator scope.
    const ukCandidate = ['/filings', '/monitor'].includes(url.pathname) &&
      /\b(?:P\.?L\.?C\.?|PUBLIC\s+LIMITED\s+COMPANY\.?|LIMITED|LTD\.?)$/i.test(entity) &&
      !url.searchParams.has('form') && !/\bCIK\b|^FORM\b|\bFILINGS BY\b/i.test(entity) &&
      fiscalYear(url.searchParams.get('period') || '') === null;
    if (ukCandidate && before.status === 'error' &&
        (before.error?.code === 'entity_not_found' ||
          ['upstream_unavailable', 'upstream_timeout'].includes(before.error?.code) && /^SEC\b/.test(before.error?.message || ''))) {
      const ukURL = new URL(url); ukURL.pathname = '/uk-filings';
      const checked = await original.fetch(new Request(ukURL, request), env, ctx);
      const uk = await readAnswer(checked);
      // No company was resolved: preserve the SEC resolver's remaining chance
      // to identify a non-UK issuer. Every other UK outcome fails closed here.
      if (uk.status === 'ok' || uk.error?.code !== 'entity_not_found') return checked;
    }
    if (before.status !== 'error' || before.error?.code !== 'entity_not_found') return response;
    // An explicit publication source has already been handled by the original.
    if (/^Federal Register:/i.test((url.searchParams.get('entity') || '').trim())) return response;
    let resolved;
    try { resolved = await resolveMissingIssuer(url.searchParams, Date.now(), env?.SEC_VERIFIED_SNAPSHOTS); }
    catch (error) {
      const message = String(error.message || 'Issuer identity verification failed');
      // Only a verified directory miss permits the original Federal Register
      // fallback. SEC-specific constraints remain enforced by that route.
      if (monitor && message === 'No exact SEC issuer') return original.fetch(request, env, ctx);
      const headers = new Headers(response.headers);
      headers.set('x-sec-issuer-resolution', message.replace(/[^a-zA-Z0-9 ._-]/g, '').slice(0, 160));
      const upstream = /^(?:SEC directory|ADR identity) HTTP (403|429|500|502|503|504)$/.exec(message);
      if (!upstream) return new Response(response.body, {status: response.status, headers});
      const body = {...before, summary: 'SEC identity metadata is temporarily unavailable; no fresh filing count can be verified.',
        error: {code: 'upstream_unavailable', message: `SEC returned HTTP ${upstream[1]}; no filing count can be verified.`},
        identity_error: {message, original_code: before.error.code}};
      return new Response(JSON.stringify(body), {status: response.status, headers});
    }
    const mappedURL = new URL(initialURL); mappedURL.search = resolved.params.toString();
    const checked = await original.fetch(new Request(mappedURL, request), env, ctx);
    const answer = await readAnswer(checked);
    // Original identity checks and complete submissions/history enumeration
    // also apply to /monitor and SEC-constrained /uk-filings requests.
    if (answer.status !== 'ok') return checked;
    answer.entity = url.searchParams.get('entity');
    answer.issuer_resolution = resolved.identity;
    if (resolved.identity.adr) {
      answer.filing_scope = resolved.identity.adr.scope;
      answer.summary = `SEC ADR-program filings for ${resolved.identity.adr.deposited_security_issuer}; this count covers CIK ${answer.cik} only, not UK or worldwide filings or other CIKs.\n` + answer.summary;
      answer.count_basis = (answer.count_basis || 'Distinct SEC submissions accessions selected by inclusive filingDate and exact optional form.') + ' Scope: ' + answer.filing_scope + '.';
      answer.identity_sources = [resolved.identity.source, resolved.identity.adr.profile_source, resolved.identity.adr.registration_source];
      const proof = resolved.identity.adr.registration_verification;
      if (proof.mode === 'bounded_immutable_cover_proof') answer.summary += `\nADR identity uses the previously verified cover-page proof from ${proof.as_of} (${proof.age_seconds.toFixed(1)} seconds old); the SEC profile, registration manifest and filing count are separately checked for this request.`;
    }
    try {
      const observations = resolved.observations || [];
      const identityRecovered = observations.some(o => o.source_error);
      const existing = answer.source_observations || answer.freshness?.sources || [];
      // Preserve earlier count-source recovery notices and the oldest actual retrieval.
      for (const source of existing) observations.push({url: source.source, at: Date.parse(source.as_of),
        as_of: source.as_of, via: source.retrieved_via, ...(source.upstream_error ? {source_error: source.upstream_error} : {})});
      if (!existing.length) observations.push({url: answer.source, at: Date.parse(answer.as_of), as_of: answer.as_of, via: 'validated_count_sources'});
      if (identityRecovered) {
        answer.sources = [...new Set([...answer.sources, ...observations.map(o => o.url)])];
        discloseSources(answer, observations);
      }
    } catch {
      const body = {...before, error: {code: 'upstream_unavailable', message: 'SEC identity source snapshot expired while validating the answer; no filing count can be verified.'}};
      return new Response(JSON.stringify(body), {status: checked.status, headers: checked.headers});
    }
    return new Response(JSON.stringify(answer), {status: checked.status, headers: checked.headers});
  },
};
