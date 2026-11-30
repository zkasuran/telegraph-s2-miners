// The original module and all its dependencies are the downloaded deployed
// bytes. Only the PO route and its public documentation are overlaid here.
import original from './original/worker.mjs';
import {resolveFastest, fastestDatabase} from './fastest-source.mjs';
import {resolveMargin, marginDatabase} from './margin-source.mjs';
import {resolveTeam, teamDatabase} from './team-source.mjs';
import {qualifyingDatabase} from './qualifying-source.mjs';
import { resolveNobel, nobelDatabase } from './nobel-source.mjs';
import { resolveStateElection, stateDatabase } from './state-source.mjs';
import { resolveElection, electionDatabase } from './election-source.mjs';
import { resolveForwardPhrase } from './forward-source.mjs';
import { resolveFomc, fomcDatabase } from './fomc-source.mjs';
import { resolveConditional } from './conditional-source.mjs';
import { resolveClassification, classificationDatabase, finishStatusDatabase } from './classification-source.mjs';
import { resolveF1, f1Database } from './f1-source.mjs';
import { resolveExtendedFixture, resolveExtendedRace, resolveLeague, resolveNamedClaim, raceDatabase, leagueDatabase, unresolved } from './event-extended.mjs';
import { verifyPublicPO, DISCLAIMER, TERMS } from './po-source.mjs';

// Existing arithmetic functions are copied by the packaging check from the
// downloaded worker into original/arithmetic.mjs; no parsing rewrite is made.
import { arithmeticChecks } from './original/arithmetic.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/event-outcome/fastest-laps') return Response.json(fastestDatabase(), {headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/margins') return Response.json(marginDatabase(), {headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/teams') return Response.json(teamDatabase(), {headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/finish-status') return Response.json(finishStatusDatabase(), {headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/qualifying') return Response.json(qualifyingDatabase(), {headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=3600','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/nobel') return new Response(JSON.stringify(nobelDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/states') return new Response(JSON.stringify(stateDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/elections') return new Response(JSON.stringify(electionDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/fomc') return new Response(JSON.stringify(fomcDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/races') return new Response(JSON.stringify(raceDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/seasons') return new Response(JSON.stringify(leagueDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/f1') return new Response(JSON.stringify(f1Database()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome/classifications') return new Response(JSON.stringify(classificationDatabase()), {headers: {'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=86400','Access-Control-Allow-Origin':'*'}});
    if (path === '/event-outcome') {
      const event=url.searchParams.get('event') || url.searchParams.get('question') || url.searchParams.get('query') || url.searchParams.get('q') || '';
      if (event && event.length <= 300 && !/[\x00-\x1f]/.test(event)) {
        const fetchOriginal=async question=>{
          const translated=new URL(url); translated.search=''; translated.searchParams.set('event',question);
          return (await original.fetch(new Request(translated, {headers:request.headers}),env,ctx)).json();
        };
        const marginAnswer=resolveMargin(event);
        const fastestAnswer=resolveFastest(event);
        if (fastestAnswer) return Response.json(fastestAnswer, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':fastestAnswer.resolved?'public, max-age=10':'no-store'}});
        if (marginAnswer) return Response.json(marginAnswer, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':marginAnswer.resolved?'public, max-age=10':'no-store'}});
        const nobelAnswer=resolveNobel(event);
        if (nobelAnswer) return new Response(JSON.stringify(nobelAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':nobelAnswer.resolved?'public, max-age=10':'no-store'}});
        const stateAnswer=resolveStateElection(event);
        if (stateAnswer) return new Response(JSON.stringify(stateAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':stateAnswer.resolved?'public, max-age=10':'no-store'}});
        const electionAnswer=resolveElection(event);
        if (electionAnswer) return new Response(JSON.stringify(electionAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':electionAnswer.resolved?'public, max-age=10':'no-store'}});
        const teamAnswer=resolveTeam(event);
        if (teamAnswer) return Response.json(teamAnswer, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':teamAnswer.resolved?'public, max-age=10':'no-store'}});
        const forwardAnswer=resolveForwardPhrase(event);
        if (forwardAnswer) return new Response(JSON.stringify(forwardAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':forwardAnswer.resolved?'public, max-age=10':'no-store'}});
        const fomcAnswer=resolveFomc(event);
        if (fomcAnswer) return new Response(JSON.stringify(fomcAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':fomcAnswer.resolved?'public, max-age=10':'no-store'}});
        const conditionalAnswer=resolveConditional(event);
        if (conditionalAnswer) return new Response(JSON.stringify(conditionalAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':conditionalAnswer.resolved?'public, max-age=10':'no-store'}});
        const classificationAnswer=resolveClassification(event);
        if (classificationAnswer) return new Response(JSON.stringify(classificationAnswer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':classificationAnswer.resolved?'public, max-age=10':'no-store'}});
        const f1Answer=resolveF1(event);
        if (f1Answer) return new Response(JSON.stringify(f1Answer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':f1Answer.resolved?'public, max-age=10':'no-store'}});
        let answer;
        try { answer=resolveExtendedFixture(event) || resolveExtendedRace(event) || resolveLeague(event) || await resolveNamedClaim(event,fetchOriginal); }
        catch (error) { answer=unresolved(event,'The source could not be validated at this time.'); }
        if (answer) return new Response(JSON.stringify(answer), {headers: {'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':'*','Cache-Control':answer.resolved?'public, max-age=10':'no-store'}});
      }
    }
    if (path === '/po-verify' || path.startsWith('/po-verify/')) {
      const answer = await verifyPublicPO(url.searchParams, arithmeticChecks);
      return new Response(JSON.stringify(answer), { status: 200, headers: {
        'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*',
        'Cache-Control': typeof answer.verified === 'boolean' ? 'public, max-age=30' : 'no-store'
      } });
    }
    const response = await original.fetch(request, env, ctx);
    if (path === '/' && response.ok) {
      const body = await response.json();
      body.intents.PURCHASE_ORDER_VERIFY = '/po-verify?po_number=<public PO number>&vendor=<full vendor name>; legacy question/query/text aliases also accepted';
      body.sources.PURCHASE_ORDER_VERIFY = 'City of Chicago Procurement Services public PO/contract registry (FMPS); exact PO/vendor identity, deterministic, no model-generated verdict';
      body.purchase_order_scope = 'Chicago public registry and Rochdale corporate historical PO/vendor identities (April–June 2015); private or unsupported records are unknown';
      body.purchase_order_historical_license = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
      body.purchase_order_terms = TERMS;
      body.purchase_order_disclaimer = DISCLAIMER;
      return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
    }
    return response;
  }
};
