// Preserve the downloaded deployed entry and every sibling route byte-for-byte.
import previous from './aqi-entry.mjs';
import { normalizeAQIRequest } from './request-repair.mjs';
export default {
  async fetch(request, env, ctx) {
    try {
      return await previous.fetch(normalizeAQIRequest(request), env, ctx);
    } catch (e) {
      if (e.message.startsWith('Conflicting city-question')) {
        return new Response(JSON.stringify({intent:'AIR_QUALITY_INDEX_GENERAL',aqi:null,error:'invalid_location_or_request',summary:e.message,confidence:0}), {
          status:400,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}
        });
      }
      throw e;
    }
  }
};
