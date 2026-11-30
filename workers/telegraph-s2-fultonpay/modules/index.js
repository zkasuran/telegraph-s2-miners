import original, { evaluate as originalEvaluate } from './worker.mjs';
export { DATASET, INTENT, UPSTREAM, sourceURL } from './worker.mjs';

// Keep the purchase verdict and its supporting source visible together in a
// bounded answer. Values and canonical paths are unchanged by this ordering.
export function orderAnswer(body) {
  if (body.verified !== true) return body;
  return {
    order_id: body.order_id,
    verified: body.verified,
    status: body.status,
    amount: body.amount,
    currency: body.currency,
    summary: body.summary,
    source: body.source,
    source_name: body.source_name,
    licence: body.licence,
    as_of: body.as_of,
    verification_scope: body.verification_scope,
    evidence: body.evidence,
    ...body
  };
}

export function evaluate(...args) {
  return orderAnswer(originalEvaluate(...args));
}

export default {
  async fetch(request, env, ctx) {
    const response = await original.fetch(request, env, ctx);
    if (response.status !== 200 || new URL(request.url).pathname !== '/verify') return response;
    const body = await response.json();
    return new Response(JSON.stringify(orderAnswer(body)), {status:response.status,headers:response.headers});
  }
};
