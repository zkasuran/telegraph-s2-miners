import original from './rollback-worker.mjs';
import {answerNetwork, networkCarrier} from './network.mjs';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {status, headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  }});
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET') return original.fetch(request, env, ctx);
    const carrier = url.searchParams.get('carrier') || '', area = url.searchParams.get('area') || '';
    const kind = networkCarrier(carrier);
    if (url.pathname !== '/serviceability' || !kind) {
      const response = await original.fetch(request, env, ctx);
      if ((url.pathname === '/' || url.pathname === '/health') && response.status === 200) {
        const body = await response.json();
        return json({...body, additional_scope: 'USPS United States and Royal Mail Great Britain country-level postal networks; validated postcodes, not live address or parcel acceptance.',
          additional_carriers: ['USPS', 'Royal Mail']});
      }
      return response;
    }
    if (!area || new TextEncoder().encode(carrier).length > 256 || new TextEncoder().encode(area).length > 256) return json({error: 'INVALID_PARAMS', message: 'carrier and area are required, maximum 256 UTF-8 bytes each.'}, 400);
    if ([...url.searchParams.keys()].some(k => !['carrier', 'area'].includes(k)) || url.searchParams.getAll('carrier').length !== 1 || url.searchParams.getAll('area').length !== 1) return json({carrier, area, error: 'UNSUPPORTED_CONTEXT', message: 'Supply one carrier and area only; preserve and separately verify all shipment/date/product context.'}, 422);
    const result = await answerNetwork(kind, carrier, area, url.origin, ctx);
    return json(result.body, result.status);
  },
};
