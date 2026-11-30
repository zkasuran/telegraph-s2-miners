// GitLab handbook historical availability, CC BY-SA 4.0. No model or SLA target.
import { selectService } from './sla-service.mjs';
export const PAGE = 'https://handbook.gitlab.com/handbook/engineering/monitoring/';
export const PROJECT = 'https://gitlab.com/gitlab-com/content-sites/handbook';
export const FILE = 'content/handbook/engineering/monitoring/_index.md';
export const COMMITS = 'https://gitlab.com/api/v4/projects/gitlab-com%2Fcontent-sites%2Fhandbook/repository/commits?path=content%2Fhandbook%2Fengineering%2Fmonitoring%2F_index.md&ref_name=main&per_page=1';
const LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';
const ALIASES = ['gitlab', 'gitlab.com', 'https://gitlab.com', 'gitlab.com service availability'];
const SERVICES = Object.freeze({ gitlab: { url: 'https://gitlab.com', aliases: ALIASES } });
const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const LIMIT = 128 * 1024;
const TTL = 15 * 60 * 1000;
const FAILURE_TTL = 30000;
const UA = 'Telegraph-S2-zkasuran-SLA/17 (licensed GitLab monthly history; cached sequential GETs)';

export function selectGitlab(params) {
  if (params.getAll('service').length !== 1 || params.getAll('period').length !== 1) return null;
  const service = params.get('service').trim().toLowerCase().replace(/\s+/g,' ').replace(/\/$/,'');
  const period = params.get('period').trim().toLowerCase();
  if (selectService(service, SERVICES) !== 'gitlab') return null;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return {service:'GitLab.com',period,sourcePeriod:period};
  // A published monthly value covers exactly one whole calendar month. Never
  // extrapolate it to a partial month or aggregate rounded months into a new fact.
  const interval = /^(\d{4})-(0[1-9]|1[0-2])-01\/(\d{4}-(?:0[1-9]|1[0-2])-01)$/.exec(period);
  if (!interval) return null;
  const year = Number(interval[1]), month = Number(interval[2]);
  const end = `${String(year + (month === 12 ? 1 : 0)).padStart(4,'0')}-${String(month === 12 ? 1 : month+1).padStart(2,'0')}-01`;
  if (interval[3] !== end) return null;
  return {service:'GitLab.com',period,sourcePeriod:period.slice(0,7),startDate:period.slice(0,10),endDate:end};
}

export function parseHistory(text, publishedAt) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > LIMIT) throw new Error('Invalid historical source size');
  if (!/^title: Monitoring of GitLab\.com$/m.test(text) || !text.includes('This is different from what is in the SLA.')) throw new Error('Historical source identity or scope changed');
  const section = text.split('\n## Historical Service Availability\n');
  if (section.length !== 2) throw new Error('Ambiguous historical source section');
  const table = section[1].split('</details>')[0];
  if (!table.includes('| **Year Month** | **Availability** | **Comments** |')) throw new Error('Historical source columns changed');
  const rows = {};
  let lastPeriod;
  const published = new Date(publishedAt);
  if (!Number.isFinite(published.getTime())) throw new Error('Invalid publication date');
  const completed = published.toISOString().slice(0,7);
  for (const line of table.split(/\r?\n/)) {
    if (!/^\| \d{4} /.test(line)) continue;
    const match = /^\| (\d{4}) ([A-Za-z]+) \| ((?:\d{1,2}|100)(?:\.\d{1,2})?%?) \|\s*(.*?)\s*\|$/.exec(line);
    if (!match) throw new Error('Malformed historical availability row');
    const month = MONTHS.indexOf(match[2].toLowerCase());
    const period = match[1] + '-' + String(month+1).padStart(2,'0');
    const value = Number(match[3].replace('%',''));
    if (month < 0 || value < 0 || value > 100 || Object.hasOwn(rows,period) || period >= completed || (lastPeriod && period >= lastPeriod)) throw new Error('Invalid historical period, value or ordering');
    rows[period] = {uptime_pct:value, source_display:match[3], source_comment:match[4]};
    lastPeriod = period;
  }
  if (!Object.keys(rows).length) throw new Error('Empty historical availability table');
  return rows;
}

async function boundedText(response) {
  if (Number(response.headers.get('content-length')) > LIMIT) throw new Error('Source too large');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty source body');
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMIT) { await reader.cancel(); throw new Error('Source too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset=0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}

export function createGitlabHandler({fetcher=(...args)=>fetch(...args),clock=()=>Date.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
  let cache, pending, failure;
  async function get(url) {
    for (let i=0;i<2;i++) {
      if (i) await sleep(1500);
      const r = await fetcher(url,{method:'GET',redirect:'manual',headers:{'User-Agent':UA,Accept:'application/json, text/plain'},signal:AbortSignal.timeout(5000)});
      if (!i && (r.status === 429 || r.status >= 500)) { await r.body?.cancel(); continue; }
      if (!r.ok) throw new Error('GitLab historical source HTTP ' + r.status);
      return boundedText(r);
    }
  }
  async function snapshot() {
    const now = clock();
    if (cache && now >= cache.fetched && now-cache.fetched < TTL) return cache;
    if (failure && now >= failure.at && now-failure.at < FAILURE_TTL) throw failure.error;
    if (pending) return pending;
    pending = (async()=>{
      const commits = JSON.parse(await get(COMMITS));
      if (!Array.isArray(commits) || commits.length !== 1 || !/^[a-f0-9]{40}$/.test(commits[0].id || '')) throw new Error('Invalid historical source revision');
      const commit = commits[0];
      const published = Date.parse(commit.committed_date);
      if (!Number.isFinite(published) || published > clock()) throw new Error('Invalid or future publication date');
      const source = `${PROJECT}/-/raw/${commit.id}/${FILE}`;
      await sleep(250);
      const rows = parseHistory(await get(source),commit.committed_date);
      cache = {rows,source,revision:commit.id,published:new Date(published).toISOString(),fetched:clock()};
      failure = undefined;
      return cache;
    })();
    try { return await pending; }
    catch(error) { failure={at:clock(),error}; throw error; }
    finally { pending=undefined; }
  }
  return async function handle(request) {
    const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'};
    const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS'}});
    if (request.method !== 'GET') return json({error:'method_not_allowed'},405);
    const selection=selectGitlab(new URL(request.url).searchParams);
    const common={intent:'SLA_COMPLIANCE_GENERAL',service:'GitLab.com',period:selection?.period || '',sla_target_pct:null,compliant:null,verdict:'Insufficient information'};
    if (!selection) return json({...common,error:'unsupported_measurement',summary:'No verified monthly GitLab.com measurement for this scope.'},422);
    try {
      const data=await snapshot(), row=data.rows[selection.sourcePeriod];
      if (!row) return json({...common,error:'unsupported_measurement',summary:`GitLab does not publish a measurement for ${selection.period} in this verified historical source revision. No uptime or SLA target is invented.`,source:data.source,source_revision:data.revision,source_as_of:data.published},422);
      return json({summary:`${row.source_display.endsWith('%') ? row.source_display : row.source_display+'%'} GitLab-reported service availability for ${selection.sourcePeriod}. ${selection.startDate ? `Requested complete calendar-month dates ${selection.startDate} to ${selection.endDate} (end exclusive), matching the published month. No daily breakdown or timezone is published in this table. ` : ''}The handbook's internal metric covers errors and latency for selected services and differs from customer SLA Covered Experiences. This monthly published measurement is not a rolling-day estimate or a customer-specific compliance decision. Contractual compliance is undetermined without an applicable agreement.`,
        uptime_pct:row.uptime_pct,...common,measurement_basis:'GitLab handbook published monthly internal service availability; selected-services error/latency metric, not contractual SLA availability',
        ...(selection.startDate ? {source_period:selection.sourcePeriod,window_start_date:selection.startDate,window_end_date_exclusive:selection.endDate,calendar_timezone:'Not published by source; calendar month labels retained'} : {}),
        measurement_precision:'Source-reported percentage; original display retained without adding precision',source_display:row.source_display,source_comment:row.source_comment,
        source:data.source,source_page:PAGE+'#historical-service-availability',source_field:'Historical Service Availability table / Availability',source_revision:data.revision,
        source_as_of:data.published,as_of:data.published,source_fetched_at:new Date(data.fetched).toISOString(),
        data_license:'CC-BY-SA-4.0',data_license_url:LICENSE,attribution:`GitLab B.V., Monitoring of GitLab.com, ${PAGE}, licensed CC BY-SA 4.0. Published availability copied; table period normalized to YYYY-MM and scope explanation retained.`,
        modifications:'Normalized source month label to YYYY-MM; converted percent display to numeric percent; no measurement, target or compliance generated.'});
    } catch(error) {
      return json({...common,error:'source_unavailable',detail:String(error.message).slice(0,160),summary:'A valid public GitLab monthly availability source could not be verified. No uptime or SLA target is invented.'},503);
    }
  };
}

export const handleGitlab=createGitlabHandler();
