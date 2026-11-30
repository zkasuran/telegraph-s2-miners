// AQI-only coverage repair over the exact downloaded shared-worker entry.
import previous from './nea-entry.mjs';
import {repairedRequest} from './aqi-input-v3.mjs';
import {placeInput} from './aqi.mjs';
import {regionalRequest, inSingapore} from './nea-coordinate.mjs';
export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname.replace(/\/+$/,'');
    if(request.method==='GET'&&(path==='/aqi'||path.startsWith('/aqi/'))) {
      try {
        const input=placeInput(repairedRequest(request));
        if(input.coordinate&&inSingapore(input.lat,input.lon)) return regionalRequest(input,ctx);
      } catch {}
    }
    return previous.fetch(request,env,ctx);
  }
};
