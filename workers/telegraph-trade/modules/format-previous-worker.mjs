import {resolveWorldSeries, worldSeriesDatabase} from './world-series-source.mjs';
import {resolveTennis,tennisDatabase} from './tennis-source.mjs';
import {namedEventDate,checkNamedEventDate} from './named-event-date.mjs';
import {resolveReferendum, referendumDatabase} from './referenda-source.mjs';
import {presentation} from './response-format.mjs';
import {raceAliases} from './race-aliases.mjs';
import {resolveKnockout, knockoutDatabase} from './knockout-source.mjs';
import previous from './eligibility-previous-worker.mjs';
import { resolveEarthquake } from './earthquake-source.mjs';
import { resolveLanguage, abstain } from './event-language.mjs';
import { resolveSprint, sprintDatabase } from './sprint-source.mjs';
import {eligibility} from './payment-eligibility.mjs';

async function dispatch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/event-outcome/tennis') return Response.json(tennisDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if (path === '/event-outcome/world-series') return Response.json(worldSeriesDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if (path === '/event-outcome/referenda') return Response.json(referendumDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if (path === '/event-outcome/knockout') return Response.json(knockoutDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if (path === '/event-outcome/sprints') return Response.json(sprintDatabase(), {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if (path === '/event-outcome') {
      const event = url.searchParams.get('event') || url.searchParams.get('question') || url.searchParams.get('query') || url.searchParams.get('q') || '';
      const supplied = ['event','question','query','q'].flatMap(key => url.searchParams.getAll(key)).map(value => value.trim()).filter(Boolean);
      let parsed;
      if (new Set(supplied).size > 1) parsed = abstain(event, 'Conflicting event parameters do not identify one proposition.');
      else if (event.length > 300 || /[\x00-\x1f]/.test(event)) parsed = abstain(event, 'The event must be a bounded complete textual question.');
      else {
        const envelope = presentation(event);
        if (envelope) {
          const inner = new URL(url);
          for (const key of ['event','question','query','q']) inner.searchParams.delete(key);
          inner.searchParams.set('event', envelope.proposition);
          const response = await dispatch(new Request(inner, request), env, ctx);
          const answer = await response.json();
          const settled = answer.resolved === true && typeof answer.resolved_yes === 'boolean' &&
            answer.outcome === (answer.resolved_yes ? 'yes' : 'no');
          return Response.json({...answer, event, normalized_event: envelope.proposition,
            requested_format: envelope.format, answer: settled ? (answer.resolved_yes ? 'YES' : 'NO') : 'UNRESOLVED',
            presentation_scope: 'One literal response-format directive removed; complete proposition, evidence, canonical fields and abstention preserved.'},
            {status:response.status,headers:response.headers});
        }
        const named = namedEventDate(event);
        if (named) {
          let answer;
          if (!named.error) {
            const inner = new URL(url);
            for (const key of ['event','question','query','q']) inner.searchParams.delete(key);
            inner.searchParams.set('event', named.question);
            const response = await dispatch(new Request(inner, request), env, ctx);
            answer = await response.json();
          }
          return Response.json(checkNamedEventDate(event, named, answer),
            {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
        }
        const alias = raceAliases(event);
        if (alias) {
          const inner = new URL(url);
          for (const key of ['event','question','query','q']) inner.searchParams.delete(key);
          inner.searchParams.set('event', alias.proposition);
          const response = await dispatch(new Request(inner, request), env, ctx);
          const answer = await response.json();
          return Response.json({...answer, event, race_alias_normalization: alias,
            attribution: (answer.attribution || '') + ' Race abbreviation: English Wikipedia contributors, GP disambiguation article, CC BY-SA 4.0; exact source revision retained in race_alias_normalization.',
            response_text_license: 'CC-BY-SA-4.0'},
            {status:response.status,headers:response.headers});
        }
        parsed = resolveLanguage(event) || resolveTennis(event) || resolveWorldSeries(event) || resolveReferendum(event) || resolveKnockout(event);
      }
      if (parsed) return Response.json(parsed, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
      const sprint = resolveSprint(event);
      if (sprint) return Response.json(sprint, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
      const answer = await resolveEarthquake(event);
      if (answer) return Response.json(answer, {headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
    }
    if (path !== '/payment-method' && !path.startsWith('/payment-method/')) {
      return previous.fetch(request, env, ctx);
    }
    const response = await previous.fetch(request, env, ctx);
    const answer = await response.json();
    const keys = ['card','number','pan','bin','card_number','payment_method','method','question','query','q','text'];
    const inputs = [...new Set(keys.flatMap(key => url.searchParams.getAll(key)).map(value => value.trim()).filter(Boolean))];
    const enriched = inputs.length === 1 ? eligibility(inputs[0],url,answer) : null;
    return Response.json(enriched || answer, {status:response.status,headers:response.headers});
}
export default {fetch: dispatch};
