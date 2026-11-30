// Deployed entry retained for all other shared-worker paths.
import previous from './previous-entry.mjs';
import { handleDelivery } from './delivery-window.mjs';
import { routeLegacy } from './sla-routing.mjs';
import { selectGitlab, handleGitlab } from './sla-gitlab.mjs';
import { normalizeRequest } from './sla-period.mjs';
import { selectArchive } from './sla-archive.mjs';
import { handleCoveredArchive } from './sla-calendar-coverage.mjs';
import { selectRoot, handleRoot } from './sla-github-root.mjs';
import { selectMonitor, handleMonitor } from './sla-http-monitors.mjs';

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    if (path === '/delivery-window-verify') {
      // The registered legacy question is optional. Restore its existing
      // no-subject usage answer only for an empty GET; do not bypass strict
      // validation for incomplete, duplicate or malformed populated requests.
      if (request.method === 'GET' && new URL(request.url).searchParams.size === 0) {
        return previous.fetch(request, env, ctx);
      }
      return handleDelivery(request, ctx);
    }
    if (path === '/sla-compliance') {
      const params = new URL(request.url).searchParams;
      const routed = normalizeRequest(params.has('service') || params.has('period') ? request : routeLegacy(request) || request);
      if (selectRoot(new URL(routed.url).searchParams)) return handleRoot(routed);
      if (selectMonitor(new URL(routed.url).searchParams)) return handleMonitor(routed);
      if (selectGitlab(new URL(routed.url).searchParams)) return handleGitlab(routed);
      if (selectArchive(new URL(routed.url).searchParams)) return handleCoveredArchive(routed);
      return previous.fetch(routed, env, ctx);
    }
    return previous.fetch(request, env, ctx);
  },
};
