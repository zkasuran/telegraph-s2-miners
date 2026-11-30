// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// New main module for the telegraph-vessel Worker. The logistics routes are
// answered here; every other request goes to the original worker.js unchanged.
import vessel from './worker.js';
import {handleLogistics, observeAll} from './logistics.mjs';

export default {
  async fetch(request, env, ctx) {
    const answer = await handleLogistics(request, env, ctx);
    return answer || vessel.fetch(request, env, ctx);
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(observeAll(env));
  },
};
