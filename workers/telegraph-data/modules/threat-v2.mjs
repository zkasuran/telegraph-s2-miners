import { refangUrl } from './threat-input.mjs';
import { unicodeDomainInput } from './threat-domain-input.mjs';
import { completeIPInput } from './threat-ip-input.mjs';
import actors from './attack-actors.mjs';
import dropSnapshot from './drop-snapshot.mjs';
import { loadKevSource } from './kev-source.mjs';

const INTENT = 'THREAT_INTELLIGENCE_INDICATOR';
const UA = 'Telegraph-DataWire-Threat/2.0 (+https://github.com/zkasuran/telegraph-catalog-miners)';
const CERT = 'https://hole.cert.pl/domains/v2/domains.txt';
const FEODO = 'https://feodotracker.abuse.ch/downloads/ipblocklist.json';
const NVD = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const DAY = 86400000;
const memory = new Map();
const now = () => new Date().toISOString();

// In-flight coalescing plus edge cache prevents one source read per indicator.
// A failed/malformed feed is never treated as a successfully empty feed.
async function source(url, ttl, parse, timeout = 4000, fallback = null) {
  const hit = memory.get(url);
  if (hit && Date.now() < hit.expires) return hit.promise;
  const promise = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request('https://telegraph-data.margyn.workers.dev/_source-cache/v2/' + encodeURIComponent(url));
    try {
      let response = cache ? await cache.match(key) : null;
      let cached = true;
      if (!response) {
        cached = false;
        response = await fetch(url, {headers: {'User-Agent': UA, 'Accept': 'application/json, text/plain;q=0.9'},
          signal: AbortSignal.timeout(timeout)});
      }
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const text = await response.text();
      const data = parse(text);
      const observed = response.headers.get('x-datawire-observed-at') || now();
      const modified = response.headers.get('last-modified');
      if (cache && !cached) {
        try {
          await cache.put(key, new Response(text, {headers: {'Cache-Control': `public, max-age=${Math.floor(ttl/1000)}`,
            'x-datawire-observed-at': observed, ...(modified ? {'last-modified': modified} : {})}}));
        } catch { /* Cache capacity must not change the verified answer. */ }
      }
      return {data, evidence: {source: url, observed_at: observed, last_modified: modified,
        cached, fallback: false, status: 'ok'}};
    } catch (error) {
      if (fallback && Date.now() - Date.parse(fallback.observed_at) < 36*3600000) {
        return {data: parse(JSON.stringify(fallback.rows)), evidence: {source: url,
          observed_at: fallback.observed_at, cached: true, fallback: true, status: 'snapshot',
          refresh_error: String(error.message).slice(0,120)}};
      }
      return {data: null, evidence: {source: url, observed_at: now(), status: 'unavailable',
        error: String(error.message).slice(0,120)}};
    }
  })();
  memory.set(url, {promise, expires: Date.now()+ttl});
  const result = await promise;
  if (!result.data) memory.set(url, {promise, expires: Date.now()+60000});
  if (result.evidence.fallback) memory.set(url, {promise, expires: Math.min(Date.now()+ttl,
    Date.parse(result.evidence.observed_at)+36*3600000)});
  if (memory.size>512) memory.delete(memory.keys().next().value);
  return result;
}

export function ipv4(value) {
  if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) return null;
  const parts = value.split('.');
  if (parts.some(p => Number(p)>255 || (p.length>1 && p[0]==='0'))) return null;
  return parts.reduce((n,p) => (n<<8n)+BigInt(p),0n);
}

export function ipv6(value) {
  let s = value.toLowerCase().replace(/^\[|\]$/g,'');
  if (!s.includes(':') || !/^[\da-f:.]+$/.test(s) || s.split('::').length>2) return null;
  if (s.includes('.')) {
    const last = s.slice(s.lastIndexOf(':')+1), v = ipv4(last);
    if (v===null) return null;
    s=s.slice(0,s.lastIndexOf(':')+1)+(v>>16n).toString(16)+':'+(v&65535n).toString(16);
  }
  const halves=s.split('::'), left=halves[0] ? halves[0].split(':') : [];
  const right=halves.length===2 && halves[1] ? halves[1].split(':') : [];
  if ([...left,...right].some(p => !/^[\da-f]{1,4}$/.test(p))) return null;
  const count=left.length+right.length;
  if (halves.length===1 ? count!==8 : count>=8) return null;
  const groups=[...left,...Array(halves.length===2 ? 8-count : 0).fill('0'),...right];
  return groups.reduce((n,p)=>(n<<16n)+BigInt('0x'+p),0n);
}

export function cidrContains(ip,cidr) {
  const [base,bitsString] = cidr.split('/');
  const v6=base.includes(':'), width=v6 ? 128 : 32, bits=Number(bitsString);
  if (!/^\d+$/.test(bitsString || '') || bits<0 || bits>width || v6!==ip.includes(':')) return false;
  const a=v6 ? ipv6(ip) : ipv4(ip), b=v6 ? ipv6(base) : ipv4(base);
  return a!==null && b!==null && a>>BigInt(width-bits)===b>>BigInt(width-bits);
}

function dropParse(text) {
  const rows=text.trim().startsWith('[') ? JSON.parse(text) : text.trim().split(/\r?\n/).map(s=>JSON.parse(s));
  const nets=rows.filter(r=>typeof r.cidr==='string');
  const meta=rows.find(r=>r.type==='metadata' || r.timestamp || r.copyright) || {};
  if (!nets.length || nets.length>20000 || nets.some(r=>!cidrContains(r.cidr.split('/')[0],r.cidr))) throw Error('Invalid DROP dataset');
  return {nets, metadata:meta};
}

function feodoParse(text) {
  const rows=JSON.parse(text);
  if (!Array.isArray(rows) || rows.length>100000 || rows.some(r=>ipv4(r.ip_address || '')===null)) throw Error('Invalid Feodo dataset');
  const map=new Map();
  for (const row of rows) {
    const list=map.get(row.ip_address) || [];
    list.push(row); map.set(row.ip_address,list);
  }
  return map;
}

function certParse(text) {
  const rows=text.trim().split(/\r?\n/).filter(Boolean);
  if (!rows.length || rows.length>500000 || rows.some(s=>s.length>253 || !/^[a-z\d-]+(?:\.[a-z\d-]+)+$/.test(s))) throw Error('Invalid CERT Polska dataset');
  return new Set(rows);
}

export function certMatch(host, domains) {
  const labels=host.toLowerCase().split('.');
  while (labels.length>1) {
    const candidate=labels.join('.');
    if (domains.has(candidate)) return candidate;
    labels.shift();
  }
  return null;
}

export function classify(raw) {
  const original=String(raw || '').trim();
  const value=/\b(?:hxxps?|https?)(?::|\[:\])\/\//i.test(original) ? refangUrl(original) : original.replace(/\[\.\]/g,'.');
  // URLs must precede CVEs/hashes/IPs: those strings often occur in a URL path.
  const url=value.match(/https?:\/\/[^\s"'<>]+/i);
  if (url) {
    try { const parsed=new URL(url[0]); return {kind:'url',value:url[0],host:parsed.hostname.toLowerCase().replace(/\.$/,'').replace(/^\[|\]$/g,'')}; }
    catch { return {kind:'unknown',value:original}; }
  }
  const cve=value.match(/\bCVE-\d{4}-\d{4,7}\b/i);
  if (cve) return {kind:'cve',value:cve[0].toUpperCase()};
  const hash=value.match(/\b(?:[a-f\d]{64}|[a-f\d]{40}|[a-f\d]{32})\b/i);
  if (hash) return {kind:'hash',value:hash[0].toLowerCase()};
  const ip=completeIPInput(original,ipv4,ipv6);
  if (ip) return ip;
  const domain=unicodeDomainInput(original);
  if (domain) return domain;
  return {kind:'actor',value:original};
}

function answer(c, malicious, summary, extra={}) {
  return {intent:INTENT, indicator:c.value, indicator_type:c.kind, malicious, listed:malicious,
    verdict:malicious===true ? 'reported_malicious' : malicious===false ? 'not_listed_in_checked_sources' : 'unknown',
    summary, confidence:malicious===null ? 0 : malicious ? .95 : .8, as_of:now(),
    ...(c.submitted_indicator ? {submitted_indicator:c.submitted_indicator,input_normalization:c.input_normalization} : {}), ...extra};
}

async function ipAnswer(c) {
  const version=c.value.includes(':') ? 'v6' : 'v4';
  const dropURL=`https://www.spamhaus.org/drop/drop_${version}.json`;
  // Source requests are sequential; IPv6 must not be declared absent from a v4-only feed.
  const drop=await source(dropURL,DAY,dropParse,2500,dropSnapshot[version]);
  const feodo=version==='v4' ? await source(FEODO,15*60000,feodoParse,2500) : null;
  const evidence=[drop.evidence,...(feodo ? [feodo.evidence] : [])];
  const checked=[drop.data ? `Spamhaus DROP ${version}` : null,feodo?.data ? 'Feodo Tracker' : null].filter(Boolean);
  const missing=evidence.filter(e=>e.status==='unavailable').map(e=>e.source);
  const net=drop.data?.nets.find(r=>cidrContains(c.value,r.cidr));
  const rows=feodo?.data?.get(c.value);
  const credit='Spamhaus DROP: © The Spamhaus Project, free use with attribution; dated copyright retained in drop_metadata. Feodo Tracker data: CC0, abuse.ch Terms of Use §3.4.';
  const details={feeds_checked:checked,unavailable_sources:missing,coverage_complete:missing.length===0,evidence,
    source:checked.join(' and ') || 'upstream unavailable', attribution:credit,
    drop_metadata:drop.data?.metadata || null};
  if (net) return answer(c,true,`${c.value} is reported in Spamhaus DROP ${version}: ${net.cidr} (${net.sblid}). The source classifies this network as hijacked or criminal-controlled.`,
    {...details,threat:'hijacked or criminal-controlled netblock',spamhaus_cidr:net.cidr,sbl_reference:net.sblid});
  if (rows?.length) {
    const row=rows[0];
    return answer(c,true,`${c.value} is listed by Feodo Tracker as ${row.malware} command-and-control, status ${row.status}, first seen ${row.first_seen}. This is a recorded listing, not proof of current activity.`,
      {...details,threat:`${row.malware} command-and-control`,malware:row.malware,status:row.status,first_seen:row.first_seen,asn:row.as_number,as_name:row.as_name,country:row.country,records:rows});
  }
  if (!checked.length) return answer(c,null,`No permitted IP-reputation source could be read for ${c.value}; no maliciousness verdict is asserted.`,details);
  return answer(c,false,`${c.value} is not listed in the successfully checked sources: ${checked.join(', ')}. ${missing.length ? 'Other sources were unavailable. ' : ''}This limited feed result is not a safety guarantee.`,details);
}

async function domainAnswer(c) {
  const host=c.host || c.value;
  if (ipv4(host)!==null || ipv6(host)!==null) {
    const result=await ipAnswer({kind:'ip',value:host});
    return {...result,indicator:c.value,indicator_type:c.kind,match_scope:'url_host',host,
      summary:`URL host assessment for ${c.value}: ${result.summary} The exact URL and its content were not fetched or verified.`};
  }
  const feed=await source(CERT,5*60000,certParse,4000);
  const details={host,match_scope:c.kind==='url' ? 'url_host' : 'domain',
    feeds_checked:feed.data ? ['CERT Polska Warning List'] : [],evidence:[feed.evidence],
    source:'CERT Polska Warning List',attribution:'CERT Polska Warning List, Data usage policy: any purpose including commercial; attribution does not imply endorsement.',
    coverage_complete:!!feed.data,unavailable_sources:feed.data ? [] : [CERT]};
  if (!feed.data) return answer(c,null,`CERT Polska's Warning List could not be read for ${c.value}; no threat verdict is asserted.`,details);
  const match=certMatch(host,feed.data);
  return answer(c,!!match,match ? `${host} is reported on CERT Polska's domain Warning List${match!==host ? ` through listed parent ${match}` : ''}. This is a source-reported phishing/fraud domain listing${c.kind==='url' ? ', not verification of this exact URL' : ''}.`
    : `${host} is not listed in CERT Polska's current domain Warning List (${feed.data.size} entries). This does not establish that the domain${c.kind==='url' ? ' or exact URL' : ''} is safe or absent from other threat feeds.`,
    {...details,threat:match ? 'source-reported phishing/fraud domain' : 'none recorded in checked source',matched_domain:match,feed_entries:feed.data.size});
}

async function cveAnswer(c, deps) {
  const kev=await deps.cachedFeed('threat-v2:kev',15*60000,async()=>loadKevSource(deps.fetchJson));
  const severity=await source(NVD+'?cveId='+encodeURIComponent(c.value),6*3600000,text=>{
    const d=JSON.parse(text),v=d.vulnerabilities?.[0]?.cve;
    if (!v || v.id!==c.value) throw Error('CVE absent or mismatched');
    const metrics=v.metrics || {};
    const list=metrics.cvssMetricV40 || metrics.cvssMetricV31 || metrics.cvssMetricV30 || metrics.cvssMetricV2 || [];
    const m=list.find(x=>x.type==='Primary') || list[0];
    return {score:m?.cvssData?.baseScore ?? null,severity:m?.cvssData?.baseSeverity ?? null,
      vector:m?.cvssData?.vectorString ?? null,metric_source:m?.source ?? null};
  },2500);
  const row=kev?.document?.vulnerabilities.find(v=>v.cveID===c.value);
  const extra={catalog_source:kev?.source || null,catalog_version:kev?.document.catalogVersion || null,
    catalog_observed_at:kev?.observed_at || null,catalog_released_at:kev?.document.dateReleased || null,
    catalog_fallback:kev?.fallback || false,cvss_score:severity.data?.score ?? null,
    cvss_severity:severity.data?.severity ?? null,cvss_vector:severity.data?.vector ?? null,
    cvss_metric_source:severity.data?.metric_source ?? null,
    evidence:[...(kev ? [{source:kev.source,observed_at:kev.observed_at,status:'ok',fallback:kev.fallback}] : []),severity.evidence],
    source:kev ? 'CISA KEV'+(severity.data ? ' and NVD' : '') : 'upstream unavailable',
    attribution:'CISA KEV: CC0 1.0. NVD: US Government public-domain data. This product uses data from the NVD API but is not endorsed or certified by the NVD.',
    feeds_checked:kev ? ['CISA KEV'] : [],coverage_complete:!!kev};
  const score=severity.data?.score!=null ? ` NVD CVSS base score: ${severity.data.score}${severity.data.severity ? ` (${severity.data.severity})` : ''}.` : '';
  if (!kev) return answer(c,null,`CISA KEV was unavailable; no known-exploitation verdict is asserted for ${c.value}.${score}`,extra);
  if (!row) return answer(c,false,`${c.value} is not listed in CISA's Known Exploited Vulnerabilities catalog version ${kev.document.catalogVersion}. This does not establish safety or absence of malicious code; CVSS severity is a separate measure.${score}`,{...extra,threat:'none recorded in CISA KEV'});
  return answer(c,true,`${c.value} is reported in CISA KEV: ${row.vendorProject} ${row.product}, ${row.vulnerabilityName}, added ${row.dateAdded}. Confirmed exploitation in the wild${row.knownRansomwareCampaignUse==='Known' ? '; known ransomware campaign use' : ''}.${score}`,
    {...extra,threat:'known exploited vulnerability',vendor:row.vendorProject,product:row.product,
      vulnerability_name:row.vulnerabilityName,date_added:row.dateAdded,due_date:row.dueDate,
      known_ransomware_use:row.knownRansomwareCampaignUse==='Known'});
}

function actorAnswer(c) {
  const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z\d]+/g,' ').trim();
  const key=normalize(c.value), exact=actors.actors.filter(a=>[a.name,...a.aliases,a.attack_id].some(s=>normalize(s)===key));
  const matches=exact.length ? exact : actors.actors.filter(a=>[a.name,...a.aliases,a.attack_id].some(s=>{
    const alias=normalize(s); return alias.length>=4 && (' '+key+' ').includes(' '+alias+' ');
  }));
  if (matches.length!==1) return answer({...c,kind:'unknown'},null,matches.length ? `The supplied actor name matches multiple MITRE ATT&CK groups; no unique verdict is asserted.`
    : `No unique MITRE ATT&CK intrusion-set record matches ${c.value}; absence from this catalog is not a benign verdict.`,
    {source:'MITRE ATT&CK',attribution:actors.license,evidence:[{source:actors.source,observed_at:actors.observed_at,sha256:actors.source_sha256,status:'snapshot'}]});
  const a=matches[0];
  return answer(c,true,`${a.name} (${a.attack_id}) is documented by MITRE ATT&CK as an adversary intrusion set. ${a.description}`,
    {actor_name:a.name,aliases:a.aliases,attack_id:a.attack_id,threat:'documented adversary intrusion set',
      source:'MITRE ATT&CK',source_url:a.url,record_modified_at:a.modified,attribution:actors.license,
      evidence:[{source:actors.source,observed_at:actors.observed_at,sha256:actors.source_sha256,status:'snapshot'}],
      references:a.references,coverage_complete:false});
}

export async function threatV2(raw, deps) {
  const c=classify(raw);
  if (!c.value) return answer({...c,kind:'unknown'},null,'No indicator was supplied; no verdict is asserted.');
  if (c.input_error) return answer(c,null,c.input_error,{coverage_complete:false});
  if (c.kind==='ip') return ipAnswer(c);
  if (c.kind==='url' || c.kind==='domain') return domainAnswer(c);
  if (c.kind==='cve') return cveAnswer(c,deps);
  if (c.kind==='hash') return answer(c,null,`No licensed, keyless file-malware verdict source is configured for ${c.value}; no maliciousness or safety verdict is asserted.`,{source:'unavailable',coverage_complete:false});
  return actorAnswer(c);
}
