import './native-places.mjs';
import previous from './coordinate-syntax-entry.mjs';
import {supplement} from './geos-context.mjs';
import {nativeRequest} from './nea-psi-request.mjs';
import {eligible,supplementUBA} from './uba-context.mjs';
import {recoverParticulate} from './uba-rolling.mjs';
import {nearby as nearbyUK,snapshot as defraSnapshot,recover as recoverUK} from './defra-aqi.mjs';
export default {
  async fetch(request,env,ctx){
    const started=Date.now(),native=await nativeRequest(request,ctx);if(native)return native;
    let original=await previous.fetch(request,env,ctx);
    const path=new URL(request.url).pathname;
    if(request.method!=='GET'||!/^\/aqi(?:\/|$)/.test(path))return original;
    if(original.status===503){
      try{
        const recovery=await recoverParticulate(await original.clone().json(),ctx,Math.min(Date.now()+10000,started+23000));
        if(recovery)original=new Response(JSON.stringify(recovery),{status:200,headers:original.headers});
      }catch{} // No unverified recovery value is ever returned.
    }
    if(original.status!==200)return original;
    const oldBody=await original.clone().json();let body=oldBody;
    // Insufficient citizen coverage is distinct from an unavailable source.
    // Prefer actually published observed UK means before modelled context.
    if(body.status==='no_coverage'&&body.aqi===null&&Number.isFinite(body.lat)&&Number.isFinite(body.lon)&&nearbyUK(body.lat,body.lon)){
      try{
        const recovery=recoverUK(body,await defraSnapshot(ctx,Math.min(Date.now()+5000,started+23000)));
        if(recovery)return new Response(JSON.stringify(recovery),{status:200,headers:original.headers});
      }catch{} // Preserve the original no-coverage/model path if no fresh report exists.
    }
    if(eligible(body,request)){
      try{body=await supplementUBA(body,request,ctx,Math.min(Date.now()+12000,started+23000));}
      catch(e){body={...body,uba_context_status:'unavailable',uba_context_error:String(e.message||e)};}
    }
    if(body.status!=='no_coverage'||body.aqi!==null||!Number.isFinite(body.lat)||!Number.isFinite(body.lon))return body===oldBody?original:new Response(JSON.stringify(body),{status:original.status,headers:original.headers});
    try{return new Response(JSON.stringify(await supplement(body,ctx,Date.now(),Math.min(Date.now()+12000,started+23000))),{status:original.status,headers:original.headers});}
    catch(e){return new Response(JSON.stringify({...body,model_context_status:'unavailable',model_context_error:String(e.message||e)}),{status:original.status,headers:original.headers});}
  }
};
