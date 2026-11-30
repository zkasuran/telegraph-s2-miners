// Preserve the whole downloaded entry for every other route and input form.
import previous from './aqi-input-entry.mjs';
import {repairedRequest} from './aqi-input-v3.mjs';
import {placeInput} from './aqi.mjs';
import {neaRequest} from './nea-aqi.mjs';
export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname.replace(/\/+$/,'');
    if(request.method==='GET'&&(path==='/aqi'||path.startsWith('/aqi/'))) {
      try {
        const input=placeInput(repairedRequest(request));
        if(!input.coordinate&&/^Singapore(?:,\s*(?:Singapore|SG))?$/i.test(input.name)) return neaRequest(ctx);
      } catch {}
    }
    return previous.fetch(request,env,ctx);
  }
};
