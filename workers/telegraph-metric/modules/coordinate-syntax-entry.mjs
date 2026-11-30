// Preserve the downloaded main module and every sibling route.
import previous from './nea-coordinate-entry.mjs';
import {coordinateRequest} from './coordinate-syntax.mjs';
export default {
  async fetch(request,env,ctx) {
    const path=new URL(request.url).pathname.replace(/\/+$/,'');
    if(request.method==='GET'&&(path==='/aqi'||path.startsWith('/aqi/'))) {
      try {request=coordinateRequest(request);}
      catch(e) {return new Response(JSON.stringify({intent:'AIR_QUALITY_INDEX_GENERAL',aqi:null,location:null,error:'invalid_location_or_request',summary:e.message,confidence:0}),{status:400,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});}
    }
    return previous.fetch(request,env,ctx);
  }
};
