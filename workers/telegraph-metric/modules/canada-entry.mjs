import previous from './uba-native-entry.mjs';
import {nativeRequest,addContext} from './canada-aqhi.mjs';
export default {
  async fetch(request,env,ctx){
    const native=await nativeRequest(request,ctx);
    if(native)return native;
    const original=await previous.fetch(request,env,ctx);
    return addContext(request,original,ctx);
  }
};
