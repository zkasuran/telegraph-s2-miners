import previous from './health-guidance.mjs';
import {nativeRequest} from './uba-native.mjs';
export default {
  async fetch(request,env,ctx){
    const native=await nativeRequest(request,ctx);
    return native||previous.fetch(request,env,ctx);
  }
};
