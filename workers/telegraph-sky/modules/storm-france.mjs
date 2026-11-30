// Official department-level warnings. No weather values or warning labels bundled.
export const FRANCE_FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-france';
export const FRANCE_DEPARTMENTS = 'https://geo.api.gouv.fr/departements?fields=nom%2Ccode';
export const FRANCE_CREDIT = 'Météo-France official warnings via EUMETNET – MeteoAlarm, terms equivalent to CC BY 4.0 plus https://meteoalarm.org/en/live/page/terms-and-conditions. Original CAP messages retained without material change; point/department and UTC window matching by SkyWire. Administrative identity: Etalab/INSEE API Géo, Licence Ouverte 2.0 (https://www.data.gouv.fr/fr/pages/legal/licences/etalab-2.0/). Commune containment: IGN ADMIN EXPRESS via Etalab API Géo. Source retrieval timestamps and URLs are in sources.';
export const FRANCE_DISCLAIMER = 'Time delays between this website and the www.meteoalarm.org website are possible. For the most up-to-date awareness information as published by the participating National Meteorological and Hydrological Services, please refer to https://meteoalarm.org/en/live/.';
const CAP='urn:oasis:names:tc:emergency:cap:1.2', ATOM='http://www.w3.org/2005/Atom';
// Source areaDesc uses 'Hautes Alpes' while the official catalogue uses
// 'Hautes-Alpes'. Compare only separator-normalized department-name keys;
// catalogue uniqueness is checked below. Never rewrite original issuer text.
const norm=s=>String(s).normalize('NFC').trim().replace(/[-\u2010\u2011]/g,' ').replace(/\s+/g,' ');
export function franceRegion(g) {
  return g.country==='France' || g.from_coordinates && g.lat>=41 && g.lat<=51.2 && g.lon>=-5.2 && g.lon<=9.7;
}
export function franceCommuneUrl(g) {
  return 'https://geo.api.gouv.fr/communes?'+new URLSearchParams({lat:String(g.lat),lon:String(g.lon),fields:'codeDepartement',format:'json'});
}
export function franceDepartment(communes,departments) {
  if (!Array.isArray(communes) || communes.length!==1 || !/^(?:\d{2,3}|2[AB])$/.test(communes[0]?.codeDepartement || '') || !communes[0]?.nom || !communes[0]?.code) throw new Error('point has no unambiguous official French commune');
  if (!Array.isArray(departments) || !departments.length || departments.some(d=>!d || typeof d.nom!=='string' || !d.nom || !/^(?:\d{2,3}|2[AB])$/.test(d.code))) throw new Error('invalid official department catalogue');
  if (new Set(departments.map(d=>d.code)).size!==departments.length || new Set(departments.map(d=>norm(d.nom))).size!==departments.length) throw new Error('ambiguous department catalogue');
  const d=departments.find(d=>d.code===communes[0].codeDepartement);
  if (!d) throw new Error('commune department absent from official catalogue');
  if (!(d.code==='2A' || d.code==='2B' || /^\d{2}$/.test(d.code) && Number(d.code)>=1 && Number(d.code)<=95)) throw new Error('French warning integration is limited to mainland and Corsica departments; overseas warning services not included');
  return {code:d.code,name:d.nom,commune:communes[0].nom,commune_code:communes[0].code};
}
function decode(s) {
  if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[\da-fA-F]+;)/.test(s)) throw new Error('unsupported XML entity');
  return s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,(_,k)=>{
    if (k[0]!=='#') return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[k];
    const n=k[1]==='x' ? parseInt(k.slice(2),16) : Number(k.slice(1));
    if (!(n===9 || n===10 || n===13 || n>=32 && n<=0x10ffff && !(n>=0xd800 && n<=0xdfff) && n!==0xfffe && n!==0xffff)) throw new Error('invalid XML character');
    return String.fromCodePoint(n);
  });
}
// Bounded strict Atom/CAP subset, never DTDs or external entities. Namespace
// identity is checked separately from element spelling.
export function franceXml(s,rootName,namespace) {
  if (typeof s!=='string' || s.length>1000000 || /<!/.test(s)) throw new Error('unsupported warning XML');
  s=s.replace(/^\s*<\?xml[^?]*\?>\s*/, '');
  const root={name:'#document',children:[],text:''},stack=[root],tokens=s.match(/<[^>]+>|[^<]+/g)||[];
  if (tokens.join('')!==s) throw new Error('malformed warning XML');
  for (const t of tokens) {
    if (!t.startsWith('<')) {stack.at(-1).text+=decode(t);continue;}
    if (t.startsWith('</')) {
      const n=t.match(/^<\/([\w:-]+)\s*>$/)?.[1];
      if (stack.length<=1 || stack.at(-1).name!==n) throw new Error('unbalanced warning XML');
      stack.pop();continue;
    }
    const m=t.match(/^<([\w:-]+)([\s\S]*?)(\/?)>$/);
    if (!m || stack.length>32) throw new Error('unsupported warning XML tag');
    const attrs={},re=/\s+([\w:-]+)\s*=\s*("[^"]*"|'[^']*')/g;
    let a,cursor=0;
    while ((a=re.exec(m[2]))) {
      if (a.index!==cursor || a[1] in attrs) throw new Error('malformed warning XML attribute');
      attrs[a[1]]=decode(a[2].slice(1,-1));cursor=re.lastIndex;
    }
    if (m[2].slice(cursor).trim()) throw new Error('malformed warning XML attributes');
    const node={name:m[1],attrs,children:[],text:''};stack.at(-1).children.push(node);
    if (!m[3]) stack.push(node);
  }
  if (stack.length!==1 || root.children.length!==1 || root.text.trim() || root.children[0].name!==rootName || root.children[0].attrs.xmlns!==namespace) throw new Error('invalid warning XML root or namespace');
  const tree=root.children[0];
  const check=n=>{if(n!==tree && ('xmlns' in n.attrs || 'xmlns:cap' in n.attrs)) throw new Error('warning XML namespace override');n.children.forEach(check);};check(tree);
  return tree;
}
const nodes=(n,k)=>n.children.filter(c=>c.name===k);
function field(n,k,optional=false) {
  const a=nodes(n,k);
  if (a.length!==1) {if(optional && !a.length)return '';throw new Error('warning requires exactly one '+k);}
  if(a[0].children.length)throw new Error('unexpected warning field markup');
  return a[0].text.trim();
}
function time(s) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('invalid timezone-qualified warning timestamp');
  return Date.parse(s);
}
export function franceFeed(s,department,departments,now,to) {
  const t=franceXml(s,'feed',ATOM);
  if (t.attrs['xmlns:cap']!==CAP || field(t,'id')!=='tag:meteoalarm.org,2021-02-19:FR') throw new Error('unexpected French feed identity');
  const updated=field(t,'updated'),at=time(updated);
  // Atom updated is the last content modification, not the retrieval time.
  // An unchanged authoritative list remains usable after this timestamp ages.
  // Freshness is enforced using the actual HTTP Date/Age in stormFetch.
  if(at>now+60000)throw new Error('future MeteoAlarm content timestamp');
  const known=new Set(departments.map(d=>norm(d.nom))),matches=new Map();
  const entries=nodes(t,'entry');if(entries.length>5000)throw new Error('oversized French warning list');
  for(const e of entries) {
    const status=field(e,'cap:status'),kind=field(e,'cap:message_type'),area=field(e,'cap:areaDesc');
    if(status!=='Actual')continue;
    // Unknown area semantics cannot support a comprehensive department check.
    if(!known.has(norm(area)))throw new Error('unresolved French warning area');
    const sent=field(e,'cap:sent'),expires=field(e,'cap:expires'),effective=field(e,'cap:effective'),onset=field(e,'cap:onset');
    const issue=time(sent),end=time(expires),start=time(onset);time(effective);
    if(end<=start)throw new Error('invalid French warning interval');
    if(!['Alert','Update'].includes(kind))throw new Error('French feed cancellation or unsupported message requires fresh authoritative resolution');
    if(issue>now || end<=now || start>=to || norm(area)!==norm(department.name))continue;
    const links=nodes(e,'link').filter(l=>l.attrs.type==='application/cap+xml');
    const u=links[0]?.attrs.href;
    if(links.length!==1 || !/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-france\/[\da-f-]{36}$/.test(u || ''))throw new Error('untrusted French CAP URL');
    const record={url:u,id:field(e,'cap:identifier'),sent,expires,effective,onset,event:field(e,'cap:event'),severity:field(e,'cap:severity'),area};
    if(matches.has(u) && JSON.stringify(matches.get(u))!==JSON.stringify(record))throw new Error('inconsistent duplicate French warning');
    matches.set(u,record);
  }
  if(matches.size>8)throw new Error('too many point-specific CAP messages');
  return {snapshot_at:updated,entries:entries.length,candidates:[...matches.values()]};
}
export function franceCap(s,candidate,department,now,to) {
  const t=franceXml(s,'alert',CAP),id=field(t,'identifier'),sent=field(t,'sent');
  if(id!==candidate.id || field(t,'sender')!=='vigilance@meteo.fr' || time(sent)!==time(candidate.sent) || field(t,'status')!=='Actual' || !['Alert','Update'].includes(field(t,'msgType')) || field(t,'scope')!=='Public')throw new Error('French CAP identity does not match current feed');
  const infos=nodes(t,'info');
  const applicable=infos.filter(i=>nodes(i,'area').some(a=>norm(field(a,'areaDesc'))===norm(department.name)));
  const selected=applicable.find(i=>field(i,'language',true)==='en-GB') || applicable.find(i=>field(i,'language',true)==='fr-FR');
  if(!selected)throw new Error('CAP does not include the matched department');
  const onset=field(selected,'onset'),expires=field(selected,'expires'),effective=field(selected,'effective');
  const start=time(onset),end=time(expires),eff=time(effective),issue=time(sent);
  if(issue>now || end<=now || start>=to || end<=start || end<=eff || start!==time(candidate.onset) || end!==time(candidate.expires) || eff!==time(candidate.effective) || field(selected,'severity')!==candidate.severity || field(selected,'senderName')!=='METEO-FRANCE')throw new Error('CAP validity/severity does not match current feed');
  if(field(selected,'language')==='en-GB' && field(selected,'event')!==candidate.event)throw new Error('CAP event does not match current feed');
  for(const i of applicable) {
    if(time(field(i,'onset'))!==start || time(field(i,'expires'))!==end || time(field(i,'effective'))!==eff || field(i,'severity')!==candidate.severity || field(i,'senderName')!=='METEO-FRANCE')throw new Error('inconsistent multilingual CAP validity or severity');
  }
  const areas=nodes(selected,'area').filter(a=>norm(field(a,'areaDesc'))===norm(department.name));
  if(areas.some(a=>nodes(a,'polygon').length || nodes(a,'circle').length || nodes(a,'altitude').length || nodes(a,'ceiling').length))throw new Error('unsupported restricted French warning applicability');
  if(!['Minor','Moderate','Severe','Extreme','Unknown'].includes(candidate.severity))throw new Error('invalid CAP severity');
  return {id,event:field(selected,'event'),severity:candidate.severity,urgency:field(selected,'urgency'),certainty:field(selected,'certainty'),headline:field(selected,'headline'),description:field(selected,'description'),instruction:field(selected,'instruction',true),language:field(selected,'language'),onset,ends:expires,expires,effective,sent,
    temporal_status:eff>now || start>now ? 'issued_upcoming' : 'issued_in_effect',
    overlap_start:new Date(Math.max(now,start)).toISOString(),overlap_end:new Date(Math.min(to,end)).toISOString(),area:department.name,department_code:department.code,
    source:'Météo-France',source_url:candidate.url,issuer_url:field(selected,'web'),redistribution_url:'https://meteoalarm.org/en/live/',
    original_cap_xml:s,original_information_note:'Complete original multilingual issuer CAP retained without material change. Department/window matching and UTC intersections are computed by SkyWire; warning area is the department, not a pinpoint impact prediction. ends is CAP message expiry, not an independently forecast event-end time. This integration covers mainland France and Corsica, not overseas national services.'};
}
