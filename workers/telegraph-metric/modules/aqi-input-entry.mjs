import previous from './repair-entry.mjs';
import {repairedRequest} from './aqi-input-v3.mjs';
export default {
  async fetch(request,env,ctx) {
    try { return await previous.fetch(repairedRequest(request),env,ctx); }
    catch(e) {
      if(!e.message.startsWith('Conflicting city-question')) throw e;
      return new Response(JSON.stringify({intent:'AIR_QUALITY_INDEX_GENERAL',aqi:null,error:'invalid_location_or_request',summary:e.message,confidence:0}),{
        status:400,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}
      });
    }
  }
};
