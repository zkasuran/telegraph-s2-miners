// Based on the captured deployed entry; original/source modules remain exact.
import original from './original.mjs';
import { handleSla } from './sla-upptime.mjs';
import { routeLegacy } from './sla-routing.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/sla-compliance') {
      if (url.searchParams.has('service') || url.searchParams.has('period')) return handleSla(request);
      const routed = routeLegacy(request);
      if (routed) return handleSla(routed);
    }
    return original.fetch(request, env, ctx);
  },
};
