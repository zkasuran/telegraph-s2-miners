// Layer only the AQI route over the exact deployed worker and all existing modules.
import previous from './worker.mjs';
import { aqiRequest } from './aqi.mjs';
export default {
  async fetch(request, env, ctx) {
    const path=new URL(request.url).pathname.replace(/\/+$/, '');
    if(path==='/aqi'||path.startsWith('/aqi/')) return aqiRequest(request,ctx);
    return previous.fetch(request,env,ctx);
  }
};
