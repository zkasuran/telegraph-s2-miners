import previous from './format-previous-worker.mjs';
import {paymentFormat, mergePaymentFormat} from './payment-format.mjs';
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    const path=url.pathname.replace(/\/+$/, '') || '/';
    if (path!=='/payment-method' && !path.startsWith('/payment-method/')) return previous.fetch(request,env,ctx);
    const parsed=paymentFormat(url);
    if (!parsed) return previous.fetch(request,env,ctx);
    if (!parsed.pan) return Response.json(parsed.answer,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
    const translated=new URL(url); translated.search=''; translated.searchParams.set('card',parsed.pan);
    const response=await previous.fetch(new Request(translated,{method:request.method,headers:request.headers}),env,ctx);
    const answer=mergePaymentFormat(parsed,await response.json());
    return Response.json(answer,{status:response.status,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
  }
};
