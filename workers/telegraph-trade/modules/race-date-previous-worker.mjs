// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Preserve the exact downloaded entrypoint and every sibling route.
import previous from './purchase-cache-previous-worker.mjs';
import {refreshPurchaseSnapshot} from './purchase-cache.mjs';
import {readPurchaseInput} from './purchase-source.mjs';
import {compatibleParams} from './purchase-input.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'GET' && (path === '/purchase-verify' || path.startsWith('/purchase-verify/'))) {
      const adapted = compatibleParams(url.searchParams);
      if (!adapted.error && !readPurchaseInput(adapted.params).error) refreshPurchaseSnapshot(ctx);
    }
    return previous.fetch(request, env, ctx);
  }
};
