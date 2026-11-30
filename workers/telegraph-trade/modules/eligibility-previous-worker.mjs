import previous from './previous-worker.mjs';
import { recognizedMethod, formatBin } from './payment-taxonomy.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/payment-method' && !path.startsWith('/payment-method/')) {
      return previous.fetch(request, env, ctx);
    }
    const keys = ['card', 'number', 'pan', 'bin', 'card_number', 'payment_method', 'method', 'question', 'query', 'q', 'text'];
    const inputs = keys.flatMap(key => url.searchParams.getAll(key)).filter(value => value.trim());
    const values = [...new Set(inputs.map(value => value.trim()))];
    if (values.length > 1 || /^\d{6,8}[ -]+\d{6,8}$/.test(values[0] || '')) {
      const summary = 'Ambiguous payment input. Supply one BIN, card number or exact payment method name/code; conflicting parameters cannot be verified.';
      return Response.json({intent:'PAYMENT_METHOD_VERIFY_GENERAL', found:false, valid:null,
        network:null, issuing_bank:null, issuing_country:null, card_type:null,
        confidence:0, input_kind:'ambiguous', summary, answer:summary, signal:summary,
        as_of:new Date().toISOString()}, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
    }
    const subject = values[0] || '';
    const named = recognizedMethod(subject);
    if (named) return Response.json(named, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=10'}});
    const translated = new URL(url);
    translated.search = '';
    translated.searchParams.set('card', subject);
    const response = await previous.fetch(new Request(translated, {method:request.method, headers:request.headers}), env, ctx);
    const answer = await response.json();
    return Response.json(formatBin(answer), {status:response.status, headers:response.headers});
  }
};
