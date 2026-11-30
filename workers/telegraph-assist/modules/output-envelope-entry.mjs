// Complete evaluation envelopes may use the existing registered output alias.
// Rename only the transport key; preserve the full downloaded shared main graph.
import previous from './task-standard-alias-entry.mjs';
import {input} from './saved-entry.mjs';

function envelopeAlias(q) {
  if ([...q.keys()].length !== 1 || q.getAll('output').length !== 1) return null;
  const text = q.get('output');
  if (new TextEncoder().encode(text).length > 64000) return null;
  const params = new URLSearchParams({text});
  // The original parser requires exactly two string fields. Extra criteria,
  // duplicate names, incomplete JSON and parser/resource excess all abstain.
  return input(params) ? params : null;
}

export default {async fetch(request, env, ctx) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/evaluate-output') {
    const params = envelopeAlias(url.searchParams);
    if (params) {
      // JSON serialization/normalization is deliberately avoided. Preserve every
      // original envelope character, task literal and explicitly empty output.
      url.search = params.toString();
      return previous.fetch(new Request(url, request), env, ctx);
    }
  }
  return previous.fetch(request, env, ctx);
}};
export {envelopeAlias};
