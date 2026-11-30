import legacy from "./legacy-worker.js";
import { balanceRequest, parseRequest, chainFor } from "./wallet.mjs";
import { guardedBalanceRequest } from "./request-guard.mjs";

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
    if (path === "/balance" || path.startsWith("/balance/")) {
      return guardedBalanceRequest(request, balanceRequest, { parseRequest, chainFor });
    }
    return legacy.fetch(request, env, ctx);
  }
};
