// Entry point layered on the exact downloaded deployment and its existing modules.
import original from './downloaded-worker.mjs';
import { shelfRequest } from './shelf.mjs';
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/shelf' || path.startsWith('/shelf/')) return shelfRequest(request);
    return original.fetch(request, env, ctx);
  }
};
