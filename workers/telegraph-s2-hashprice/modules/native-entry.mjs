// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import original from './worker.mjs';
import { handle as transport } from './native/transport/worker.mjs';
import { handle as sku } from './native/commerce/88/worker.mjs';
import { handle as ports } from './native/commerce/163/worker.mjs';
import { connectOne } from './native/commerce/163/cloudflare-connector.mjs';
import participants from './native/transport/participants.mjs';

export const NATIVE_PATHS = Object.freeze(['/truth/v2/vessel', '/truth/v2/disruption',
  '/truth/v2/sports', '/truth/v2/sku', '/truth/v2/ports']);
export function createNativeIntegration(base = original, fetcher = globalThis.fetch, connector = connectOne) {
  return {
    fetch(request, env, context) {
      const path = new URL(request.url).pathname;
      if (NATIVE_PATHS.slice(0, 3).includes(path)) return transport(request, fetcher, Date.now(), participants, env);
      if (path === NATIVE_PATHS[3] || path === '/stock') return sku(request, env);
      if (path === NATIVE_PATHS[4]) return ports(request, env, connector);
      return base.fetch(request, env, context);
    },
  };
}
export default createNativeIntegration();
