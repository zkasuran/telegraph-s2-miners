// Original GitHub public service-health adapter. API semantics: githubstatus.com/api.
// This source is publisher-reported service health, never private resource usage.
const INTENT = 'CLOUD_RESOURCE_USAGE_GENERAL';
const BASE = 'https://www.githubstatus.com/api/v2/';
const UA = 'Telewire-Cloud/15 (Telegraph Season II; github.com/zkasuran; public service health)';
const QUESTION_KEYS = ['question','query','q','text','input','content'];
const DATA_KEYS = ['metrics','data','readings'];
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const fail = reason => ({intent:INTENT,ok:false,error:'invalid_or_unavailable_reading',verdict:'Insufficient information',
  summary:`Insufficient information. ${reason}`,source:'No verified service-health answer available',model_used:false,as_of:new Date().toISOString()});

function questionFrom(q) {
  let question='',data=false;
  const plainAliases=[];
  const set = text => {
    if(typeof text!=='string')throw new Error('The question must be a string.');
    text=text.trim();
    if(question&&text&&question!==text)throw new Error('Conflicting question aliases.');
    question ||= text;
  };
  for(const k of [...QUESTION_KEYS,...DATA_KEYS]) {
    const values=q.getAll(k).map(v=>v.trim()).filter(Boolean);
    if(new Set(values).size>1)throw new Error(`Conflicting repeated ${k} parameters.`);
    const text=values[0];if(!text)continue;
    if(!/^[{[]/.test(text)) {
      if(QUESTION_KEYS.includes(k))set(text);else plainAliases.push(text);
      continue;
    }
    const parsed=JSON.parse(text);
    if(!object(parsed)||(parsed.params!==undefined&&!object(parsed.params)))throw new Error('Supply one object envelope.');
    const payload=parsed.params??parsed;
    for(const name of QUESTION_KEYS)if(payload[name]!==undefined)set(payload[name]);
    if(Object.keys(payload).some(name=>!QUESTION_KEYS.includes(name)&&name!=='intent'))data=true;
  }
  // The registered native contract also accepts a whole question in data or
  // metrics. Resolve these only after explicit question fields/envelopes, so
  // real supplemental readings never replace an already selected question.
  if(!question)for(const text of plainAliases)set(text);
  else if(plainAliases.some(text=>text!==question))data=true;
  return {question,data};
}

// Match publisher component names, not embedded telemetry or rival identifiers.
function select(question,components) {
  const lower=question.toLowerCase();
  const found=components.filter(c=>lower.includes(c.name.toLowerCase()));
  const aliases=[['Git Operations',/\b(?:git clones?|git pulls?|git pushes?)\b/i],['API Requests',/\b(?:rest api|graphql api|api)\b/i]];
  for(const [name,pattern] of aliases)if(pattern.test(question)&&!found.some(c=>c.name===name)) {
    const c=components.find(c=>c.name===name);if(c)found.push(c);
  }
  if(found.length>1)throw new Error('Select one GitHub component per request.');
  if(found.length===1)return found[0];
  if(/\b(?:database|server|cluster|region|component)\b/i.test(question))throw new Error('No uniquely named publisher component was selected.');
  const gap=question.match(/\bgithub\s+(.+?)\s+(?:service\s+)?(?:status|health|outage)\b/i)?.[1];
  if(gap&&!/^(?:overall|cloud|service|cloud service|overall service|overall cloud service|public|public service)$/i.test(gap.trim()))throw new Error('The requested component is not named in the publisher response.');
  return null;
}

const countRequest = question => /\bcomponents?\b/i.test(question) && /\b(?:how many|count|number of)\b/i.test(question);
const percentageRequest = question => /\bcomponents?\b/i.test(question) && /\b(?:percentage|percent)\b|%/i.test(question);

// Only count the exact records on this public page. Maintenance is a component
// state here, not a scheduled-maintenance event. Unknown scopes abstain.
function countSelector(question, percentage = false) {
  if (/\b(?:incidents?|maintenances|upcoming|future|scheduled)\b/i.test(question)) throw new Error('Select one page-wide component count, not incident or maintenance-event counts.');
  if (percentage && countRequest(question)) throw new Error('Select a component count or a component percentage, not both.');
  let rest = question.toLowerCase();
  if (percentage) rest = rest.replace(/\b(?:what|percentage|percent)\b|%/g, ' ');
  const selected = [];
  for (const [status, pattern] of [
    ['non_operational', /\b(?:non[- ]operational|not operational|affected)\b/g],
    ['degraded_performance', /\bdegraded(?:_|\s+)performance\b/g],
    ['partial_outage', /\bpartial(?:_|\s+)outage\b/g],
    ['major_outage', /\bmajor(?:_|\s+)outage\b/g],
    ['under_maintenance', /\bunder(?:_|\s+)maintenance\b/g],
    ['operational', /\boperational\b/g],
  ]) {
    if (pattern.test(rest)) {
      selected.push(status);
      rest = rest.replace(pattern, ' ');
    }
  }
  if (selected.length > 1) throw new Error('Select exactly one component status per count request.');
  rest = rest.replace(/\b(?:how|many|count|report|show|the|total|number|of|current|public|github|components?|are|there|now|on|listed|service|health|status|page|is|with|that|in|a|an|have|has|reporting|all)\b/g, ' ');
  if (rest.replace(/[\s?.!,]/g, '')) throw new Error('Unsupported or ambiguous component-count scope; name one published status or request the page-wide total.');
  if (percentage && !selected.length) throw new Error('Name one published component status for the percentage numerator.');
  if (!percentage && selected.length && /\ball\b/i.test(question)) throw new Error('The page-wide total and a status-filtered count are different quantities.');
  return selected[0] ?? 'all';
}

export function createGithubHealth() {
  const memo=new Map(),cooldown=new Map();let queue=Promise.resolve(),last=0;
  async function publicJSON(path,fetcher) {
    const url=BASE+path,hit=memo.get(url);
    if(hit&&Date.now()-hit.at<30000)return hit.promise;
    if(Date.now()<(cooldown.get(url)??0))throw new Error('GitHub Status is rate limited; retry later.');
    const promise=queue.catch(()=>{}).then(async()=>{
      if(Date.now()<(cooldown.get(url)??0))throw new Error('GitHub Status is rate limited; retry later.');
      await wait(Math.max(0,700-(Date.now()-last)));
      for(let attempt=0;attempt<3;attempt++) {
        let response;last=Date.now();
        try {response=await fetcher(url,{headers:{'User-Agent':UA,Accept:'application/json'},signal:AbortSignal.timeout(5000)});}
        catch {if(attempt===2)throw new Error('GitHub Status could not be reached.');await wait(1000*2**attempt);continue;}
        if([429,500,502,503,504].includes(response.status)) {
          const raw=response.headers.get('Retry-After'),retry=raw===null?NaN:Number(raw);
          await response.body?.cancel();
          if(response.status===429) {
            const until=Number.isFinite(retry)?Date.now()+Math.max(30,retry)*1000:Math.max(Date.now()+30000,Date.parse(raw)||0);
            cooldown.set(url,until);throw new Error('GitHub Status is rate limited; retry later.');
          }
          if(attempt===2)throw new Error(`GitHub Status returned HTTP ${response.status}.`);
          await wait(Math.max(1000*2**attempt,Number.isFinite(retry)?Math.min(10,retry)*1000:0));continue;
        }
        if(!response.ok)throw new Error(`GitHub Status returned HTTP ${response.status}.`);
        const text=await response.text();if(text.length>500000)throw new Error('Publisher response exceeds supported size.');
        const body=JSON.parse(text);
        if(!object(body)||body.page?.name!=='GitHub'||body.page?.url!=='https://www.githubstatus.com')throw new Error('Unexpected publisher page identity.');
        return {body,source_url:url,retrieved_at:new Date().toISOString()};
      }
    });
    queue=promise.then(()=>{},()=>{});memo.set(url,{at:Date.now(),promise});
    try{return await promise;}catch(err){memo.delete(url);throw err;}
  }
  return async function githubHealth(q,fetcher=fetch) {
    // Leave supplied readings and unrelated requests to the established engines.
    const texts=[...q.values()];
    if(!texts.some(t=>/\bgithub\b/i.test(t)&&(/\b(?:status|health|operational|outages?|incidents?|maintenances?)\b/i.test(t)||countRequest(t)||percentageRequest(t))))return null;
    if(texts.some(t=>t.length>8000))return fail('An input exceeds the registered 8,000-character limit.');
    try {
      const {question,data}=questionFrom(q);
      if(!/\bgithub\b/i.test(question))return null;
      if(data) {
        if(percentageRequest(question))return fail('Do not mix the public component-state percentage with request-supplied readings.');
        return null;
      }
      if(/\b(?:private|my|our)\b/i.test(question))return fail('The public GitHub Status page cannot establish private server, account or resource health.');
      const percentage=percentageRequest(question);
      if(/\b(?:cpu|memory|storage|billing|cost|usage|quota|utili[sz]ation|latency|uptime|availability)\b/i.test(question)) {
        if(percentage)return fail('A percentage of listed component states cannot establish uptime, capacity, private usage or a different resource measurement.');
        return null;
      }
      if(!percentage&&/\b(?:percent|percentage)\b|%/i.test(question))return null;
      if(/\b(?:yesterday|history|historical|last|since|between|duration|minutes?|hours?|days?|weeks?|months?)\b/i.test(question))return fail('This API supplies current public service-health records, not an interval history or uptime measurement.');
      const counting=countRequest(question)||percentage,filter=counting?countSelector(question,percentage):null;
      const incidents=!counting&&/\bincidents?\b/i.test(question),maintenance=!counting&&/\bmaintenances?\b/i.test(question);
      if(incidents&&maintenance)throw new Error('Select incidents or scheduled maintenance per request.');
      let path='summary.json',key=null;
      if(incidents) {
        if(!/\b(?:unresolved|current|active|ongoing|now)\b/i.test(question))throw new Error('Request unresolved current incidents explicitly; no historical total is inferred.');
        path='incidents/unresolved.json';key='incidents';
      }
      if(maintenance) {
        if(!/\b(?:active|in progress|ongoing)\b/i.test(question))throw new Error('Request active scheduled maintenance explicitly; upcoming maintenance is a different scope.');
        if(/\b(?:upcoming|future|scheduled for)\b/i.test(question))throw new Error('Active and upcoming maintenance scopes conflict.');
        path='scheduled-maintenances/active.json';key='scheduled_maintenances';
      }
      if(key&&/\b(?:actions|pages|codespaces|packages|webhooks|copilot|issues|pull requests|api requests|git operations|component)\b/i.test(question))throw new Error('This operation returns page-wide records; no component-filtered incident total is inferred.');
      const source=await publicJSON(path,fetcher),body=source.body;
      const common={intent:INTENT,ok:true,source:'GitHub Status public API',source_url:source.source_url,
        retrieved_at:source.retrieved_at,source_page_updated_at:body.page.updated_at??null,
        verification:'publisher_reported_service_health_only',source_response:body,model_used:false,
        attribution:'GitHub Status / GitHub; public Statuspage API, GitHub API Terms section H.',as_of:new Date().toISOString()};
      const scope=`publisher-reported service health retrieved ${source.retrieved_at}, not account resource utilization`;
      if(key) {
        const rows=body[key],allowed=key==='incidents'?['investigating','identified','monitoring']:['in_progress','verifying'];
        if(!Array.isArray(rows)||rows.length>1000||rows.some(r=>!object(r)||typeof r.id!=='string'||typeof r.name!=='string'||!allowed.includes(r.status))||new Set(rows.map(r=>r.id)).size!==rows.length)throw new Error('Invalid or out-of-scope publisher records.');
        const unit=key==='incidents'?'incidents':'maintenances',label=key==='incidents'?'unresolved incidents':'active scheduled maintenances';
        return {...common,value:rows.length,unit,operation:key==='incidents'?'unresolved_incidents':'active_maintenance',
          [key]:rows,summary:`${rows.length} GitHub ${label}${rows.length?': '+rows.map(r=>`${r.name} (${r.status})`).join('; '):''}; ${scope}.`};
      }
      const components=body.components;
      if(!object(body.status)||typeof body.status.description!=='string'||!['none','minor','major','critical'].includes(body.status.indicator)||!Array.isArray(components)||!components.length||components.length>1000||components.some(c=>!object(c)||typeof c.name!=='string'||typeof c.id!=='string'||!['operational','degraded_performance','partial_outage','major_outage','under_maintenance'].includes(c.status))||new Set(components.map(c=>c.id)).size!==components.length)throw new Error('Invalid publisher status or component records.');
      if(counting) {
        const rows=filter==='all'?components:components.filter(c=>filter==='non_operational'?c.status!=='operational':c.status===filter);
        const label=filter==='all'?'listed':filter.replaceAll('_',' ');
        if(percentage) {
          // This denominator is the publisher's listed records, not time, traffic,
          // capacity, availability, or a separately fetched changing snapshot.
          const numerator=rows.length,denominator=components.length,value=numerator/denominator*100;
          return {...common,operation:'component_percentage',value,unit:'%',numerator,denominator,
            component_status_filter:filter,components,selected_components:rows,
            summary:`${value}% (${numerator}/${denominator}) of listed GitHub components are ${label}; publisher-reported component-state share retrieved ${source.retrieved_at}, not uptime or account resource utilization.`};
        }
        return {...common,operation:'component_count',value:rows.length,unit:'components',component_status_filter:filter,
          components,selected_components:rows,summary:`${rows.length} ${label} GitHub components; ${scope}.`};
      }
      const component=select(question,components);
      if(component)return {...common,operation:'component_status',status:component.status,component,components:[component],
        summary:`GitHub ${component.name}: ${component.status}; ${scope}.`};
      const affected=components.filter(c=>c.status!=='operational');
      return {...common,operation:'overall_status',status:body.status,components,
        summary:`${body.status.description}. ${affected.length?affected.map(c=>`${c.name}: ${c.status}`).join('; '):'All listed GitHub components report operational status'}; ${scope}.`};
    }catch(err){return fail(err.message);}
  };
}

export const githubHealth=createGithubHealth();
