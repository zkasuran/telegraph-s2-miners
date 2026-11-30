import previous from './previous-worker.mjs';
import {australiaCarrier, answerAustralia} from './australia.mjs';

function json(body, status=200) {
  return new Response(JSON.stringify(body), {status, headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  }});
}
export default {
  async fetch(request, env, ctx) {
    const url=new URL(request.url), carrier=url.searchParams.get('carrier') || '', area=url.searchParams.get('area') || '';
    if (request.method!=='GET' || url.pathname!=='/serviceability' || !australiaCarrier(carrier)) return previous.fetch(request,env,ctx);
    if (!area || new TextEncoder().encode(carrier).length>256 || new TextEncoder().encode(area).length>256) return json({error:'INVALID_PARAMS',message:'carrier and area are required, maximum 256 UTF-8 bytes each.'},400);
    if ([...url.searchParams.keys()].some(k=>!['carrier','area'].includes(k)) || url.searchParams.getAll('carrier').length!==1 || url.searchParams.getAll('area').length!==1) return json({carrier,area,error:'UNSUPPORTED_CONTEXT',message:'Supply one carrier and area only; shipment, product and date context require separate verification.'},422);
    const result=answerAustralia(carrier,area);
    return json(result.body,result.status);
  },
};
