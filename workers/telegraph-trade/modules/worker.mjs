// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
import previous from './race-date-previous-worker.mjs';
import {resolveDatedRace,raceDateDatabase} from './race-date.mjs';
import {resolveSelectedTennisDate} from './tennis-date-selector.mjs';
import {resolveFootballMatchday} from './football-matchday.mjs';
import {resolveFootballSelectors} from './football-selectors.mjs';
import {prepareEventInput,resolveEventInput} from './event-input.mjs';
import {resolveDatedSession} from './dated-sessions.mjs';
import {resolveSessionWording} from './session-wording.mjs';
import {reconcile} from './invoice-input.mjs';

// Locate the boundary of the first object without parsing monetary tokens or
// treating an escaped quote or a label inside a JSON string as a separator.
function labelledInvoicePair(subject) {
  const header=/^Invoice[\t ]*:[\t \r\n]*(?=\{)/i.exec(subject);
  if(!header)return null;
  const start=header[0].length, closes=[];
  let invoice=null, ledgerStart=-1;
  let quoted=false, escaped=false;
  for(let i=start;i<subject.length;i++){
    const c=subject[i];
    if(quoted){
      if(escaped)escaped=false;
      else if(c==='\\')escaped=true;
      else if(c==='"')quoted=false;
    }else if(c==='"')quoted=true;
    else if(c==='{'||c==='[')closes.push(c==='{'?'}':']');
    else if(c==='}'||c===']'){
      if(closes.pop()!==c)return null;
      if(!closes.length){
        if(invoice!==null)return i===subject.length-1?[invoice,subject.slice(ledgerStart)]:null;
        const ledger=/^[\t ]*(?:;[\t \r\n]*|\r?\n[\t \r\n]*)Ledger[\t ]*:[\t \r\n]*(?=\{)/i.exec(subject.slice(i+1));
        if(!ledger)return null;
        // The existing reconciler still validates both full JSON documents,
        // including duplicates, unsupported fields and exact decimals.
        invoice=subject.slice(start,i+1);
        ledgerStart=i+1+ledger[0].length;
        i=ledgerStart-1;
      }
    }
  }
  return null;
}

const worker={
  async fetch(request,env,ctx,skipWording=false){
    const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'')||'/';
    if(request.method==='GET'&&(path==='/bot-detect'||path.startsWith('/bot-detect/'))){
      const names=['account','username','handle','profile','question','query','q','text','input','content','description','data'];
      const subjects=new Set(names.flatMap(name=>url.searchParams.getAll(name)).map(value=>value.trim()).filter(Boolean));
      if(subjects.size>1){
        // Reuse the existing unsourced response without querying either account.
        url.search='';
        const existing=await previous.fetch(new Request(url,request),env,ctx);
        const body=await existing.json();
        const headers=new Headers(existing.headers);
        headers.delete('Content-Length');
        return Response.json({...body,summary:'Inconclusive. Conflicting account selectors were supplied.'},{status:existing.status,headers});
      }
    }
    if(request.method==='GET'&&path==='/invoice-reconcile'){
      const params=[...url.searchParams];
      if(params.length===1&&['question','query','text'].includes(params[0][0])&&params[0][1].length<=8000){
        const pair=labelledInvoicePair(params[0][1].trim());
        if(pair){
          const answer=reconcile(new URLSearchParams({invoice:pair[0],ledger:pair[1]}));
          if(answer) return Response.json(answer,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
        }
      }
    }
    // An existing route is discoverable without inventing an event to resolve.
    // Requests with selectors still use strict source-backed resolution below.
    if((request.method==='GET'||request.method==='HEAD')&&path==='/event-outcome'&&!url.search){
      const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','Content-Type':'application/json','X-Event-Resolver-Version':'source-checked-input-discovery-v2'};
      if(request.method==='HEAD')return new Response(null,{headers});
      return Response.json({
        intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',supported_intents:['EVENT_OUTCOME_RESOLUTION_GENERAL'],
        response_kind:'endpoint-discovery',resolved:false,outcome:'unresolved',winner:null,resolved_at:null,
        summary:'Event outcome endpoint is available. No event was supplied and no outcome is asserted.',
        request:{method:'GET',path:'/event-outcome',name_parameters:['event','question','query','q','event_name'],date_parameters:['date','event_date'],id_parameters:['event_id','match_id'],id_namespace:'openligadb:<matchID>',id_namespaces:['openligadb:<matchID>','f1db:<year>:<round>:race'],id_scope:'Only independently corroborated archived finished fixtures; F1DB IDs are published season/round race identities, not sprint, qualifying or market IDs.',structured_input:'A flat string-valued JSON identity object, optionally under params, passed through a name parameter.'},
        not_found:{http_status:404,code:'EVENT_NOT_FOUND',resolved:false,scope:'Unknown, unsupported, ambiguous or conflicting event identities do not establish an outcome.'},
        database_url:url.origin+'/event-outcome/football',race_database_url:url.origin+'/event-outcome/f1'
      },{headers});
    }
    if(request.method==='GET'&&path==='/event-outcome/race-dates')return Response.json(raceDateDatabase(),{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'}});
    if(request.method==='GET'&&path==='/event-outcome'){
      const input=prepareEventInput(url.searchParams);
      if(input){
        let answer=await resolveEventInput(input,async event=>{
          const inner=new URL(url);inner.search='';inner.searchParams.set('event',event);
          return (await worker.fetch(new Request(inner,{headers:request.headers}),env,ctx,true)).json();
        });
        if(!answer.resolved&&!input.error&&!input.id&&input.date){
          const session=resolveDatedSession(input.event,input.date);
          if(session)answer={...session,input_identity:{event_name:input.event,event_date:input.date,event_id:null}};
        }
        if(!answer.resolved&&!input.error&&!input.id){
          const session=resolveSessionWording(input.event,input.date);
          if(session)answer={...session,input_identity:{event_name:input.event,event_date:input.date,event_id:null}};
        }
        return Response.json(answer,{status:answer.resolved?200:404,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'source-checked-input-identity-v2'}});
      }
    }
    // Exact source-backed matchday games need no failed Wikipedia lookup first.
    // An unresolved/unsupported game still follows every original rejection path.
    if(request.method==='GET'&&path==='/event-outcome'){
      const keys=['event','question','query','q'];
      const supplied=keys.flatMap(k=>url.searchParams.getAll(k)).map(s=>s.trim()).filter(Boolean);
      if(new Set(supplied).size===1){
        const event=keys.map(k=>url.searchParams.get(k)).find(Boolean)||'';
        const answer=resolveFootballMatchday(event)||resolveFootballSelectors(event);
        if(answer?.resolved)return Response.json(answer,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'source-checked-matchday-v1'}});
      }
    }
    const response=await previous.fetch(request,env,ctx);
    if(request.method!=='GET'||path!=='/event-outcome'||response.status!==404)return response;
    const keys=['event','question','query','q'];
    const supplied=keys.flatMap(k=>url.searchParams.getAll(k)).map(s=>s.trim()).filter(Boolean);
    if(new Set(supplied).size!==1)return response;
    const event=keys.map(k=>url.searchParams.get(k)).find(Boolean)||'';
    const answer=resolveDatedRace(event)||resolveSelectedTennisDate(event)||resolveDatedSession(event)||(!skipWording&&resolveSessionWording(event));
    if(!answer?.resolved)return response;
    return Response.json(answer,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store','X-Event-Resolver-Version':'source-checked-date-selector-v2'}});
  }
};
export default worker;
