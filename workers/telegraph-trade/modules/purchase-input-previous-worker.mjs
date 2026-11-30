// Overlay on the downloaded deployed worker; only purchase verification changes.
import previous from './purchase-previous-worker.mjs';
import {verifyPurchase, DISCLAIMER, TERMS} from './purchase-source.mjs';
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/purchase-verify' || path.startsWith('/purchase-verify/')) {
      const answer = await verifyPurchase(url.searchParams);
      return Response.json(answer, {headers: {'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store'}});
    }
    const response = await previous.fetch(request, env, ctx);
    if (path !== '/' || !response.ok) return response;
    const body = await response.json();
    body.intents.COMMERCE_PURCHASE_VERIFY = '/purchase-verify?order_id=<published Chicago invoice code>&merchant=<exact full vendor name>; JSON question/query/text and labelled identity text also accepted';
    body.sources.COMMERCE_PURCHASE_VERIFY = 'City of Chicago Vendor Payments - New Arrivals, exact invoice/vendor identity plus recorded goods-received and check dates, no model-generated verdict';
    body.commerce_purchase_scope = 'Published Chicago New Arrivals expenditure records only; private/unsupported purchases, missing records and ambiguous invoices remain unknown. Expenditure is not an original order total.';
    body.commerce_purchase_terms = TERMS;
    body.commerce_purchase_disclaimer = DISCLAIMER;
    return Response.json(body, {headers: response.headers});
  }
};
