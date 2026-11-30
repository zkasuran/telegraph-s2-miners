// Icelandic Meteorological Office original CAP, via MeteoAlarm. No bundled warnings.
import { franceXml } from './storm-france.mjs';
import { ukPolygon } from './storm-uk.mjs';
export const ICELAND_FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-iceland';
const ROOT = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-iceland/';
const CAP = 'urn:oasis:names:tc:emergency:cap:1.2';
export const ICELAND_CREDIT = 'Icelandic Meteorological Office (IMO), via EUMETNET – MeteoAlarm, https://en.vedur.is/alerts. Original CAP information retained without material change; exact point/time selection and heuristic screening by SkyWire. Feed rights: terms equivalent to CC BY 4.0, with additional redistribution requirements at https://meteoalarm.org/en/live/page/terms-and-conditions. https://meteoalarm.org/en/live/.';
export const icelandSource = url => url === ICELAND_FEED || url.startsWith(ROOT);
export const icelandRegion = g => g.country === 'Iceland' || g.from_coordinates && g.lat >= 63 && g.lat <= 67.5 && g.lon >= -25 && g.lon <= -12;
const nodes = (n,k) => n.children.filter(c => c.name === k);
function field(n,k,optional=false) {
  const a=nodes(n,k);
  if (!a.length && optional) return '';
  if (a.length!==1 || a[0].children.length || !a[0].text.trim()) throw new Error('IMO requires one scalar '+k);
  return a[0].text.trim();
}
function at(s) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('invalid IMO timestamp');
  return Date.parse(s);
}
function interval(n,p='') {
  const sent=field(n,p+'sent'), onset=field(n,p+'onset'), expires=field(n,p+'expires'), effective=field(n,p+'effective',true)||sent;
  if (at(expires)<=at(onset) || at(expires)<=at(effective)) throw new Error('invalid IMO interval');
  return {sent,onset,expires,effective};
}
export function icelandFeed(xml,g,now,to,contains) {
  const t=franceXml(xml,'feed','http://www.w3.org/2005/Atom');
  if (t.attrs['xmlns:cap']!==CAP || field(t,'id')!=='tag:meteoalarm.org,2021-02-19:IS') throw new Error('unexpected IMO feed identity');
  const updated=field(t,'updated');
  if (at(updated)>now+60000) throw new Error('future IMO feed timestamp');
  const entries=nodes(t,'entry'), matches=new Map();
  if (entries.length>5000) throw new Error('oversized IMO feed');
  for (const e of entries) {
    if (field(e,'cap:status')!=='Actual') continue;
    const times=interval(e,'cap:');
    if (at(times.sent)>now || at(times.expires)<=now || at(times.onset)>=to) continue;
    const kind=field(e,'cap:message_type');
    if (!['Alert','Update'].includes(kind) || field(e,'cap:scope')!=='Public') throw new Error('unsupported IMO warning state');
    if (['cap:circle','cap:altitude','cap:ceiling'].some(k=>nodes(e,k).length)) throw new Error('unsupported IMO warning geometry');
    const links=nodes(e,'link').filter(l=>l.attrs.type==='application/cap+xml'), url=links[0]?.attrs.href;
    if (links.length!==1 || !/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-iceland\/[\da-f-]{36}$/.test(url||'')) throw new Error('untrusted IMO CAP URL');
    const record={url,id:field(e,'cap:identifier'),...times,event:field(e,'cap:event'),severity:field(e,'cap:severity'),certainty:field(e,'cap:certainty'),urgency:field(e,'cap:urgency'),kind};
    const polygons=nodes(e,'cap:polygon').map(p=>ukPolygon(p.text));
    // The actual Atom feed repeats each CAP as geocode-only and polygon entries.
    // Join exact CAP identities before spatial filtering. A geocode never supplies
    // point containment; a current message without its polygon fails closed.
    const prior=matches.get(url);
    if (prior && JSON.stringify(prior.record)!==JSON.stringify(record)) throw new Error('inconsistent duplicate IMO warning');
    if (prior) prior.polygons.push(...polygons);
    else matches.set(url,{record,polygons});
  }
  if ([...matches.values()].some(x=>!x.polygons.length)) throw new Error('unresolved IMO geocode-only warning');
  const candidates=[...matches.values()].filter(x=>x.polygons.some(p=>contains(p,g))).map(x=>({...x.record,polygons:x.polygons}));
  if (candidates.length>8) throw new Error('too many point-specific IMO warnings');
  return {snapshot_at:updated,entries:entries.length,candidates};
}
export function icelandCap(xml,candidate,g,now,to,contains) {
  const t=franceXml(xml,'alert',CAP), id=field(t,'identifier'), sent=field(t,'sent');
  if (id!==candidate.id || field(t,'sender')!=='forecaster@vedur.is' || at(sent)!==at(candidate.sent) || field(t,'status')!=='Actual' || field(t,'msgType')!==candidate.kind || field(t,'scope')!=='Public') throw new Error('IMO CAP/feed identity mismatch');
  const infos=nodes(t,'info'), english=infos.filter(i=>field(i,'language',true).toLowerCase()==='en-gb');
  if (english.length!==1) throw new Error('IMO CAP requires one issuer English block');
  const info=english[0], times={sent,onset:field(info,'onset'),expires:field(info,'expires'),effective:field(info,'effective',true)||sent};
  if (at(sent)>now || at(times.expires)<=now || at(times.onset)>=to || at(times.expires)<=at(times.onset) || at(times.expires)<=at(times.effective) || ['onset','expires','effective'].some(k=>at(times[k])!==at(candidate[k]))) throw new Error('IMO CAP validity mismatch');
  for (const i of infos) {
    if (field(i,'senderName')!=='IMO - Meteorologist on duty' || field(i,'category')!=='Met' || ['severity','certainty','urgency'].some(k=>field(i,k)!==candidate[k]) || ['onset','expires','effective'].some(k=>at(field(i,k,k==='effective')||sent)!==at(times[k]))) throw new Error('inconsistent IMO multilingual CAP');
  }
  const severity=field(info,'severity'), certainty=field(info,'certainty'), urgency=field(info,'urgency');
  if (field(info,'event')!==candidate.event || !['Minor','Moderate','Severe','Extreme','Unknown'].includes(severity) || !['Observed','Likely','Possible','Unlikely','Unknown'].includes(certainty) || !['Immediate','Expected','Future','Past','Unknown'].includes(urgency)) throw new Error('invalid IMO event/severity/uncertainty');
  const areas=[], allPolygons=[];
  for (const a of nodes(info,'area')) {
    if (['circle','altitude','ceiling'].some(k=>nodes(a,k).length)) throw new Error('unsupported restricted IMO area');
    const polygons=nodes(a,'polygon').map(p=>ukPolygon(p.text));
    if (!polygons.length) throw new Error('IMO CAP area lacks polygon');
    allPolygons.push(...polygons);
    if (polygons.some(p=>contains(p,g))) areas.push(field(a,'areaDesc'));
  }
  if (!areas.length || !candidate.polygons.every(p=>allPolygons.some(q=>JSON.stringify(p)===JSON.stringify(q)))) throw new Error('IMO CAP/feed polygon mismatch');
  const web=field(info,'web'), u=new URL(web);
  if (!['http:','https:'].includes(u.protocol) || !['en.vedur.is','www.vedur.is'].includes(u.hostname) || u.username || u.password) throw new Error('untrusted IMO issuer URL');
  return {id,event:candidate.event,severity,certainty,urgency,headline:field(info,'headline'),description:field(info,'description'),instruction:field(info,'instruction',true),language:field(info,'language'),response_types:nodes(info,'responseType').map(n=>n.text.trim()),...times,ends:times.expires,event_ends:null,
    effective_basis:nodes(info,'effective').length?'issuer effective':'CAP 1.2 default: sent',
    temporal_status:at(times.effective)>now || at(times.onset)>now?'issued_upcoming':'issued_in_effect',
    overlap_start:new Date(Math.max(now,at(times.onset))).toISOString(),overlap_end:new Date(Math.min(to,at(times.expires))).toISOString(),area:[...new Set(areas)].join(' | '),
    source:'Icelandic Meteorological Office',source_url:candidate.url,issuer_url:web,redistribution_url:'https://meteoalarm.org/en/live/',original_cap_xml:xml,
    original_information_note:'Original multilingual issuer CAP retained without material change, including responseType. Current Actual Alert/Update and UTC polygon selection by SkyWire, not certain impacts at every site. Message expiry is not an independently specified event end. Issuer severity and certainty are not probabilities.'};
}
export async function icelandWarnings({g,now,to,contains,read,invalidate}) {
  let missingUrl=null;
  async function resolve(blocked=null) {
    const feed=icelandFeed(await read(ICELAND_FEED),g,now,to,contains), alerts=[];
    for (const c of feed.candidates) {
      if (c.url===blocked) throw new Error('IMO feed still references withdrawn CAP');
      let xml;
      try { xml=await read(c.url); } catch(e) {missingUrl=c.url;throw e;}
      alerts.push(icelandCap(xml,c,g,now,to,contains));
    }
    return {feed,alerts};
  }
  try {return await resolve();}
  catch(e) {
    if (!missingUrl || !/^Error: http 404 from feeds\.meteoalarm\.org$/.test(String(e))) throw e;
    await invalidate(ICELAND_FEED);
    return {...await resolve(missingUrl),delivery:'canonical_feed_refreshed_after_withdrawn_cap'};
  }
}
