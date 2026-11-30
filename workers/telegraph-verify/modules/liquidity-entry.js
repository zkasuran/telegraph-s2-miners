// Extend the archived DEPLOYED entrypoint, retaining its existing route dispatch.
import original from './yield-entry.js';
import {createLiquidityRoute} from './liquidity-depth.js';

const liquidity = createLiquidityRoute();
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path === '/depth' || path.startsWith('/depth/')) {
      const response = await liquidity(request, env);
      if (response) return response;
    }
    return original.fetch(request, env, ctx);
  }
};
