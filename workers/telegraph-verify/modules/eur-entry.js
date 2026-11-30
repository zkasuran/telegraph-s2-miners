// Narrow EUR outage circuit; all input decisions reuse the downloaded worker.
import original, { eurRequestPair } from './worker.js';
import { createEurFallback } from './eur-fallback.js';
import { withReceiptDelivery } from './receipt-delivery.js';
import { withMetricFormat } from './metric-format.js';
export { BeaconEvidenceStore } from './beacon-shared-cache.js';

const recover = createEurFallback();
const COOLDOWN = 60000;

export function withEurFallback(worker, fallback = recover, clock = () => Date.now(), select = eurRequestPair) {
  let primaryRetryAt = 0;
  return {
    async fetch(request, env, ctx) {
      let pair;
      try { pair = select(request); } catch { return worker.fetch(request, env, ctx); }
      if (pair && clock() < primaryRetryAt) {
        try {
          return await fallback({error: 'rate_unavailable', ...pair, primary_recently_unavailable: true});
        } catch {
          // If alternate delivery is unavailable, give the original route a chance.
        }
      }
      const response = await worker.fetch(request, env, ctx);
      if (!pair || response.status !== 502) return response;
      let failed;
      try { failed = await response.clone().json(); } catch { return response; }
      if (failed.error !== 'rate_unavailable' || failed.base !== pair.base || failed.quote !== pair.quote) return response;
      primaryRetryAt = clock() + COOLDOWN;
      try { return await fallback(failed); } catch (error) {
        // Keep a null rate and useful bounded delivery diagnosis, never a guessed value.
        const answer = {...failed, secondary_source_status: 'unavailable',
          secondary_source_error: String(error.message || error).slice(0, 240)};
        return new Response(JSON.stringify(answer), {status: 502, headers: response.headers});
      }
    }
  };
}

export default withMetricFormat(withReceiptDelivery(withEurFallback(original)));
