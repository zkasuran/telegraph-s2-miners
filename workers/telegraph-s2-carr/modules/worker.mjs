import previous from './prior-main.mjs';
import {usPackageCarrier, answerUSPackage} from './us-network.mjs';

function json(body,status=200) {
  return new Response(JSON.stringify(body),{status,headers:{
    'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'Access-Control-Allow-Origin':'*',
  }});
}

export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    if (request.method==='GET' && url.pathname==='/serviceability') {
      const carriers=url.searchParams.getAll('carrier'), areas=url.searchParams.getAll('area');
      // Collapse only identical decoded copies of the two documented fields.
      // Leave conflicts and extra context for the existing refusal paths.
      if (carriers.length && areas.length && carriers.length+areas.length>2 &&
          [...url.searchParams.keys()].every(key=>key==='carrier'||key==='area') &&
          carriers.every(value=>value===carriers[0]) && areas.every(value=>value===areas[0])) {
        url.searchParams.set('carrier',carriers[0]);
        url.searchParams.set('area',areas[0]);
        request=new Request(url,request);
      }
    }
    const carrier=url.searchParams.get('carrier') || '',area=url.searchParams.get('area') || '';
    const kind=usPackageCarrier(carrier);
    if (request.method!=='GET' || url.pathname!=='/serviceability' || !kind) return previous.fetch(request,env,ctx);
    if (!area || new TextEncoder().encode(carrier).length>256 || new TextEncoder().encode(area).length>256) return json({error:'INVALID_PARAMS',message:'carrier and area are required, maximum 256 UTF-8 bytes each.'},400);
    if ([...url.searchParams.keys()].some(k=>!['carrier','area'].includes(k)) || url.searchParams.getAll('carrier').length!==1 || url.searchParams.getAll('area').length!==1) return json({carrier,area,error:'UNSUPPORTED_CONTEXT',message:'Supply one carrier and area only; additional context requires separate evidence.'},422);
    const result=await answerUSPackage(kind,carrier,area);
    return json(result.body,result.status);
  },
};
