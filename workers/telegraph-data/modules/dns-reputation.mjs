// Normal per-domain DNS-over-HTTPS queries to the advertised public resolver.
// Provider documentation: https://developers.cloudflare.com/1.1.1.1/setup/
// Cloudflare documentation © Cloudflare, Inc., CC BY 4.0; adapted explanation.
// DNS service terms: https://developers.cloudflare.com/1.1.1.1/terms-of-use/
// https://www.cloudflare.com/website-terms/ (not a CC licence for DNS data).
const SECURITY = 'https://security.cloudflare-dns.com/dns-query';
const STANDARD = 'https://cloudflare-dns.com/dns-query';
const DOCS = 'https://developers.cloudflare.com/1.1.1.1/setup/';
const memory = new Map();
const UA = 'Telegraph-DataWire-Threat/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners)';

export function dnsQuery(host) {
  if (host.length > 253 || !host.includes('.') || !host.split('.').every(s => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(s))) throw Error('Invalid DNS hostname');
  const bytes = [0,0,1,0,0,1,0,0,0,0,0,0];
  for (const label of host.split('.')) bytes.push(label.length, ...new TextEncoder().encode(label));
  bytes.push(0,0,1,0,1);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export function parseDNS(bytes, expectedHost) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12 || bytes.length > 65535) throw Error('Invalid DNS message size');
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const need = (p,n) => {if (p<0 || p+n>bytes.length) throw Error('Truncated DNS message');};
  function name(start,seen=new Set(),depth=0) {
    if (depth>32 || seen.has(start)) throw Error('Invalid DNS name compression');
    seen.add(start);let p=start;const labels=[];
    for (let count=0;count<128;count++) {
      need(p,1);const n=bytes[p++];
      if (!n) return {value:labels.join('.').toLowerCase(),next:p};
      if ((n&0xc0)===0xc0) {
        need(p,1);const dest=((n&0x3f)<<8)|bytes[p];
        const suffix=name(dest,seen,depth+1).value;
        return {value:[...labels,suffix].join('.').toLowerCase(),next:p+1};
      }
      if (n>63) throw Error('Invalid DNS label');
      need(p,n);const label=String.fromCharCode(...bytes.slice(p,p+n));p+=n;
      if (!/^[a-z\d_-]+$/i.test(label)) throw Error('Invalid DNS label bytes');
      labels.push(label);
      if (labels.join('.').length>253) throw Error('Overlong DNS name');
    }
    throw Error('Too many DNS labels');
  }
  const flags=view.getUint16(2),qd=view.getUint16(4),an=view.getUint16(6),ns=view.getUint16(8),ar=view.getUint16(10);
  if (view.getUint16(0)!==0 || !(flags&0x8000) || flags&0x7a00 || qd!==1 || an+ns+ar>1024) throw Error('Invalid DNS header');
  let p=12;const question=name(p);p=question.next;need(p,4);
  if (question.value!==expectedHost || view.getUint16(p)!==1 || view.getUint16(p+2)!==1) throw Error('DNS question identity mismatch');
  p+=4;const answers=[];
  for (let i=0;i<an+ns+ar;i++) {
    const owner=name(p);p=owner.next;need(p,10);
    const type=view.getUint16(p),cls=view.getUint16(p+2),ttl=view.getUint32(p+4),size=view.getUint16(p+8);p+=10;need(p,size);
    if (i<an && cls===1 && type===1) {
      if (size!==4) throw Error('Invalid DNS A record');
      answers.push({name:owner.value,type:'A',ttl,value:[...bytes.slice(p,p+4)].join('.')});
    } else if (i<an && cls===1 && type===5) {
      const target=name(p);if (target.next!==p+size) throw Error('Invalid DNS CNAME size');
      answers.push({name:owner.value,type:'CNAME',ttl,value:target.value});
    }
    p+=size;
  }
  if (p!==bytes.length) throw Error('Trailing DNS bytes');
  const reachable=new Set([expectedHost]);
  for (let pass=0;pass<16;pass++) {
    const old=reachable.size;
    for (const a of answers) if (a.type==='CNAME' && reachable.has(a.name)) reachable.add(a.value);
    if (reachable.size===old) break;
  }
  const relevant=answers.filter(a=>reachable.has(a.name));
  return {rcode:flags&15,question:expectedHost,answers:relevant,
    addresses:relevant.filter(a=>a.type==='A').map(a=>a.value),
    ttl:relevant.length ? Math.min(...relevant.map(a=>a.ttl)) : 0};
}

async function lookup(host,resolver,options={}) {
  const url=resolver+'?dns='+dnsQuery(host),key=new Request('https://telegraph-data.margyn.workers.dev/_dns-reputation/v1/'+encodeURIComponent(url));
  const clock=options.clock || Date.now,cache=options.cache===false ? null : options.cache || globalThis.caches?.default;
  const hit=memory.get(url);
  if (!options.fetcher && hit && hit.expires>clock()) return hit.promise;
  const promise=(async()=>{
    try {
      let response=cache ? await cache.match(key) : null,cached=!!response;
      const fresh=()=> (options.fetcher || fetch)(url,{headers:{Accept:'application/dns-message','User-Agent':UA},signal:AbortSignal.timeout(2500)});
      if (!response) response=await fresh();
      const read=async r=>{
        if (!r.ok || !(r.headers.get('content-type') || '').toLowerCase().startsWith('application/dns-message')) throw Error('Invalid DNS HTTP response '+r.status);
        const bytes=new Uint8Array(await r.arrayBuffer());return {bytes,dns:parseDNS(bytes,host)};
      };
      let {bytes,dns}=await read(response),observed=response.headers.get('x-datawire-observed-at');
      const age=clock()-Date.parse(observed);
      // A missing/expired origin timestamp must not restart the cache lifetime.
      if (cached && (!observed || !Number.isFinite(age) || age< -1000 || age>=Math.min(dns.ttl,60)*1000)) {
        cached=false;response=await fresh();({bytes,dns}=await read(response));observed=null;
      }
      if (!cached) observed=new Date(clock()).toISOString();
      const ttl=Math.min(dns.ttl,60);
      const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
      if (cache && !cached && ttl>0) {
        try {await cache.put(key,new Response(bytes,{headers:{'Content-Type':'application/dns-message','Cache-Control':`public, max-age=${ttl}`,'x-datawire-observed-at':observed}}));} catch {}
      }
      return {...dns,evidence:{source:url,observed_at:observed,sha256:digest,cached,status:'ok',ttl_seconds:dns.ttl},
        expires:Date.parse(observed)+ttl*1000};
    } catch(error) {
      return {evidence:{source:url,observed_at:new Date(clock()).toISOString(),status:'unavailable',error:String(error.message).slice(0,120)},expires:clock()+10000};
    }
  })();
  if (!options.fetcher) {
    memory.set(url,{promise,expires:clock()+2500});
    if (memory.size>512) memory.delete(memory.keys().next().value);
  }
  const result=await promise;
  if (!options.fetcher && memory.get(url)?.promise===promise) memory.set(url,{promise,expires:result.expires});
  return result;
}

export async function dnsReputation(host,options={}) {
  const security=await lookup(host,SECURITY,options);
  const result={host,provider:'Cloudflare 1.1.1.1 for Families (malware/phishing only)',
    documentation:DOCS,classification:'inconclusive',malicious:null,security,evidence:[security.evidence]};
  if (security.rcode!==0 || !security.addresses?.length) return result;
  if (security.addresses.every(a=>a!=='0.0.0.0')) return {...result,classification:'not_blocked',malicious:false};
  if (!security.addresses.every(a=>a==='0.0.0.0')) return result;
  // An authoritative zero, mixed answer, NXDOMAIN, parse error or unavailable
  // control cannot be interpreted as the provider's security classification.
  const control=await lookup(host,STANDARD,options);result.control=control;result.evidence.push(control.evidence);
  if (control.rcode===0 && control.addresses?.length && control.addresses.every(a=>a!=='0.0.0.0')) {
    return {...result,classification:'security_blocked',malicious:true};
  }
  return result;
}

export async function enrichDns(previous,c,options={}) {
  const host=c.host || c.value;
  const dns=await dnsReputation(host,options);
  const details={dns_reputation:dns,evidence:[...(previous.evidence || []),...dns.evidence],
    attribution:[previous.attribution,'Cloudflare 1.1.1.1 public DNS factual query results; adapted provider documentation © Cloudflare, Inc., CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). No endorsement.'].filter(Boolean).join('\n')};
  if (dns.classification!=='security_blocked') return {...previous,...details};
  return {...previous,...details,malicious:true,listed:true,verdict:'provider_reported_malicious_domain',
    threat:'provider-classified malware/phishing domain; category not distinguished',
    other_feed_assessment:{malicious:previous.malicious,threat:previous.threat ?? null,source:previous.source,summary:previous.summary},
    host,match_scope:c.kind==='url' ? 'url_host' : 'domain',
    source:[previous.source,dns.provider].filter(Boolean).join('; '),
    feeds_checked:[...(previous.feeds_checked || []),dns.provider],coverage_complete:false,
    current_activity:null,confidence:.9,
    current_indicator_listed:true,
    summary:`Yes. Cloudflare's malware/phishing-only public DNS resolver classifies ${host} for security blocking: its A response is 0.0.0.0, while the unfiltered resolver returns a nonzero A address for the same complete hostname. Source policy: ${DOCS}. `+
      'This is a provider-reported domain classification, which may include intentional security test domains or false positives. It does not establish infection, current ownership, or verified page or payload content.'+
      (c.kind==='url' ? ' Only the URL host is assessed; the URL path, query and content were not checked.' : '')+
      ` Other source assessment: ${previous.summary}`};
}
