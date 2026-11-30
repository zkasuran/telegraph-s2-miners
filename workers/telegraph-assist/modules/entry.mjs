// Saved deployed entry remains the fallback and source of existing exports.
import original, {assess as originalAssess} from './g64-original-entry.mjs';
import {input} from './saved-entry.mjs';
import {outputAssess} from './output-bridge.mjs';

function assess(value) { return originalAssess(value) || outputAssess(value, originalAssess); }

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/evaluate-output') {
      const value = input(url.searchParams);
      // An existing scoped assessment retains its exact old HTTP response.
      if (!originalAssess(value)) {
        const answer = outputAssess(value, originalAssess);
        if (answer) return new Response(JSON.stringify(answer), {headers: {
          'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
          'access-control-allow-origin': '*'
        }});
      }
    }
    return original.fetch(request, env, ctx);
  }
};
export {assess};
export {exactOutputAssess, normalizedTask, documentedTask} from './g64-original-entry.mjs';
