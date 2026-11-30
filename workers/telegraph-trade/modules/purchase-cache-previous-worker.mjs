import {resolveFootballGame} from './football-game.mjs';
import {composeFootball} from './football-compose.mjs';
import {reconcile} from './invoice-input.mjs';
import {nobelAnnouncementDatabase} from './nobel-source.mjs';
import {resolveFootball,footballDatabase} from './football-source.mjs';
import {fomcPeriodDatabase} from './fomc-period.mjs';
import {resolveAwards,awardsDatabase} from './awards-source.mjs';
// Overlay on the downloaded deployed worker: source checks remain authoritative.
import previous from './purchase-input-previous-worker.mjs';
import {verifyPurchase} from './purchase-input.mjs';
const base = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/event-outcome/nobel-announcements') {
      return Response.json(nobelAnnouncementDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600','X-Event-Resolver-Version':'nobel-announcement-v1'}});
    }
    if (path === '/event-outcome/football') {
      return Response.json(footballDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600','X-Event-Resolver-Version':'exact-football-v1'}});
    }
    if (path === '/event-outcome/awards') {
      return Response.json(awardsDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600','X-Event-Resolver-Version':'academy-awards-v1'}});
    }
    if (path === '/event-outcome') {
      const keys=['event','question','query','q'];
      const supplied=keys.flatMap(key=>url.searchParams.getAll(key)).map(s=>s.trim()).filter(Boolean);
      // Conflicting aliases retain the deployed rejection path.
      if (new Set(supplied).size===1) {
        const event=keys.map(key=>url.searchParams.get(key)).find(Boolean)||'';
        const answer=resolveAwards(event);
        if (answer) return Response.json(answer.resolved?answer:{...answer,error:answer.error||{code:'EVENT_NOT_FOUND',message:answer.summary}}, {status:answer.resolved?200:404,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'academy-awards-v1'}});
        const football=resolveFootball(event);
        if (football) return Response.json(football, {status:football.resolved?200:404,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'exact-football-v1'}});
      }
    }
    if (path === '/event-outcome/fomc-periods') {
      return Response.json(fomcPeriodDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600','X-Event-Resolver-Version':'fomc-periods-v1'}});
    }
    if (path === '/invoice-reconcile' || path.startsWith('/invoice-reconcile/')) {
      const answer = reconcile(url.searchParams);
      if (answer) return Response.json(answer, {headers: {'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store'}});
    }
    if (path === '/purchase-verify' || path.startsWith('/purchase-verify/')) {
      const answer = await verifyPurchase(url.searchParams);
      return Response.json(answer, {headers: {'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store'}});
    }
    const response = await previous.fetch(request, env, ctx);
    if (path === '/event-outcome') {
      const headers=new Headers(response.headers);
      headers.set('X-Event-Resolver-Version','exact-football-v1');
      const body=await response.json();
      if (body.outcome==='unresolved' && body.resolved!==true) {
        const error=body.error||{code:'EVENT_NOT_FOUND',message:body.summary||'No verified result matches the complete event request.'};
        return Response.json({...body,error},{status:response.ok?404:response.status,headers});
      }
      return Response.json(body,{status:response.status,headers});
    }
    if (path !== '/' || !response.ok) return response;
    const body = await response.json();
    body.commerce_purchase_input_formats = 'Canonical order_id/merchant query fields; one JSON document with order_id/merchant or official invoice_code/vendor_description fields, optionally nested in params; labelled Order ID/Invoice Code and Merchant/Vendor Description text. Conflicting identities are rejected. Other receipt fields are not evidence of purchase.';
    return Response.json(body, {headers: response.headers});
  }
};
export default {
  async fetch(request, env, ctx) {
    const response=await base.fetch(request,env,ctx);
    const url=new URL(request.url);
    if(request.method!=='GET'||url.pathname.replace(/\/+$/,'')!=='/event-outcome'||response.status!==404)return response;
    const keys=['event','question','query','q'];
    const supplied=keys.flatMap(key=>url.searchParams.getAll(key)).map(s=>s.trim()).filter(Boolean);
    if(new Set(supplied).size!==1)return response;
    const event=keys.map(key=>url.searchParams.get(key)).find(Boolean)||'';
    const answer=composeFootball(event)||resolveFootballGame(event)||resolveFootball(event,{allowUnqualified:true});
    if(!answer?.resolved)return response;
    return Response.json(answer,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'football-complete-input-v1'}});
  }
};
