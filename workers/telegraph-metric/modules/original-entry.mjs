// Wrap the downloaded deployed entry point; other registered routes retain its implementation.
import previous from './previous.mjs';
import { powerRequest } from './power.mjs';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/power' || path.startsWith('/power/')) return powerRequest(request, ctx);
    return previous.fetch(request, env, ctx);
  }
};
