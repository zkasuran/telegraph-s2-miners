import previous from './aqi-context-entry.mjs';
import {nativeRequest,snapshot,recover,nearby} from './defra-aqi.mjs';
export default {
  async fetch(request,env,ctx) {
    const started=Date.now(),path=new URL(request.url).pathname;
    if(request.method!=='GET'||!/^\/aqi(?:\/|$)/.test(path))return previous.fetch(request,env,ctx);
    const native=await nativeRequest(request,ctx);if(native)return native;
    const original=await previous.fetch(request,env,ctx);
    if(original.status!==503)return original;
    try {
      const failed=await original.clone().json();
      if(failed.status!=='source_unavailable'||!Number.isFinite(failed.lat)||!Number.isFinite(failed.lon)||!nearby(failed.lat,failed.lon))return original;
      const restored=recover(failed,await snapshot(ctx,Math.min(Date.now()+5000,started+23000)));
      return restored?new Response(JSON.stringify(restored),{status:200,headers:original.headers}):original;
    }catch{return original;}
  }
};
