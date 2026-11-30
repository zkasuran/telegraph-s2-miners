// Yield-only dispatch; retain the downloaded fleet entrypoint for every other path.
import original from './eur-entry.js';
import { createYieldRoute } from './yield-rate.js';

const yieldRoute = createYieldRoute();
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path === '/yield' || path.startsWith('/yield/')) return yieldRoute(request);
    return original.fetch(request, env, ctx);
  }
};
