// Original SMHI CAP warnings redistributed by MeteoAlarm; no bundled weather.
import { franceXml } from './storm-france.mjs';
import { ukPolygon } from './storm-uk.mjs';
export const SWEDEN_FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-sweden';
const ROOT = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-sweden/';
const CAP = 'urn:oasis:names:tc:emergency:cap:1.2';
export const SWEDEN_CREDIT = 'SMHI, Swedish Meteorological and Hydrological Institute, via EUMETNET – MeteoAlarm. Original warning information retained without material change; point/time selection and screening by SkyWire. SMHI warning-specific reuse terms: https://www.smhi.se/data/oppna-data/villkor-for-anvandning-1.30622. MeteoAlarm terms equivalent to CC BY 4.0 plus https://meteoalarm.org/en/live/page/terms-and-conditions. https://meteoalarm.org/en/live/';
export const swedenSource = url => url === SWEDEN_FEED || url.startsWith(ROOT);
export const swedenRegion = g => g.country === 'Sweden' || g.from_coordinates && g.lat >= 54 && g.lat <= 70 && g.lon >= 10 && g.lon <= 25;
const nodes = (n,k) => n.children.filter(c => c.name === k);
function field(n,k,optional=false) {
  const a=nodes(n,k);
  if (!a.length && optional) return '';
  if (a.length !== 1 || a[0].children.length) throw new Error('SMHI warning requires one scalar '+k);
  return a[0].text.trim();
}
function at(s) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('invalid SMHI warning timestamp');
  return Date.parse(s);
}
function interval(n,prefix='') {
  const sent=field(n,prefix+'sent'), onset=field(n,prefix+'onset'), expires=field(n,prefix+'expires');
  const effective=field(n,prefix+'effective',true) || sent;
  if (at(expires)<=at(onset) || at(expires)<=at(effective)) throw new Error('invalid SMHI warning interval');
  return {sent,onset,expires,effective};
}
export function swedenFeed(xml,g,now,to,contains) {
  const t=franceXml(xml,'feed','http://www.w3.org/2005/Atom');
  if (t.attrs['xmlns:cap']!==CAP || field(t,'id')!=='tag:meteoalarm.org,2021-02-19:SE') throw new Error('unexpected SMHI feed identity');
  const updated=field(t,'updated');
  if (at(updated)>now+60000) throw new Error('future SMHI feed timestamp');
  const entries=nodes(t,'entry'), matches=new Map();
  if (entries.length>5000) throw new Error('oversized SMHI feed');
  for (const e of entries) {
    if (field(e,'cap:status')!=='Actual') continue;
    const times=interval(e,'cap:');
    if (at(times.sent)>now || at(times.expires)<=now || at(times.onset)>=to) continue;
    if (!['Alert','Update'].includes(field(e,'cap:message_type')) || field(e,'cap:scope')!=='Public') throw new Error('unsupported SMHI warning state');
    if (['cap:circle','cap:altitude','cap:ceiling'].some(k=>nodes(e,k).length)) throw new Error('unsupported SMHI warning geometry');
    const polygons=nodes(e,'cap:polygon').map(p=>ukPolygon(p.text));
    if (!polygons.length) throw new Error('SMHI feed entry lacks polygon');
    if (!polygons.some(p=>contains(p,g))) continue;
    const links=nodes(e,'link').filter(l=>l.attrs.type==='application/cap+xml'), url=links[0]?.attrs.href;
    if (links.length!==1 || !/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-sweden\/[\da-f-]{36}$/.test(url||'')) throw new Error('untrusted SMHI CAP URL');
    const record={url,id:field(e,'cap:identifier'),...times,event:field(e,'cap:event'),severity:field(e,'cap:severity')};
    const prior=matches.get(url);
    if (prior && JSON.stringify(prior.record)!==JSON.stringify(record)) throw new Error('inconsistent duplicate SMHI warning');
    if (prior) prior.polygons.push(...polygons);
    else matches.set(url,{record,polygons});
  }
  if (matches.size>8) throw new Error('too many point-specific SMHI warnings');
  return {snapshot_at:updated,entries:entries.length,candidates:[...matches.values()].map(x=>({...x.record,polygons:x.polygons}))};
}
export function swedenCap(xml,candidate,g,now,to,contains) {
  const t=franceXml(xml,'alert',CAP), id=field(t,'identifier'), sent=field(t,'sent');
  if (id!==candidate.id || field(t,'sender')!=='kundtjanst@smhi.se' || field(t,'source')!=='SE' || at(sent)!==at(candidate.sent) || field(t,'status')!=='Actual' || !['Alert','Update'].includes(field(t,'msgType')) || field(t,'scope')!=='Public') throw new Error('SMHI CAP/feed identity mismatch');
  const infos=nodes(t,'info').filter(i=>field(i,'language',true).toLowerCase()==='en-gb');
  if (infos.length!==1) throw new Error('SMHI CAP requires one issuer English block');
  const info=infos[0], times={sent,onset:field(info,'onset'),expires:field(info,'expires'),effective:field(info,'effective',true)||sent};
  const severity=field(info,'severity');
  if (field(info,'senderName')!=='SMHI, Swedish Meteorological and Hydrological Institute' || field(info,'category')!=='Met' || field(info,'event')!==candidate.event || severity!==candidate.severity || !['Minor','Moderate','Severe','Extreme','Unknown'].includes(severity)) throw new Error('SMHI CAP issuer/event mismatch');
  if (at(sent)>now || at(times.expires)<=now || at(times.onset)>=to || at(times.expires)<=at(times.onset) || at(times.expires)<=at(times.effective) || ['onset','expires','effective'].some(k=>at(times[k])!==at(candidate[k]))) throw new Error('SMHI CAP validity mismatch');
  const areas=[], allPolygons=[];
  for (const a of nodes(info,'area')) {
    if (['circle','altitude','ceiling'].some(k=>nodes(a,k).length)) throw new Error('unsupported restricted SMHI CAP area');
    const polygons=nodes(a,'polygon').map(p=>ukPolygon(p.text));
    if (!polygons.length) throw new Error('SMHI CAP area lacks polygon');
    allPolygons.push(...polygons);
    if (polygons.some(p=>contains(p,g))) areas.push(field(a,'areaDesc'));
  }
  if (!areas.length || !candidate.polygons.every(p=>allPolygons.some(q=>JSON.stringify(p)===JSON.stringify(q)))) throw new Error('SMHI CAP/feed polygon mismatch');
  const web=field(info,'web');
  if (new URL(web).origin!=='https://www.smhi.se') throw new Error('untrusted SMHI issuer website');
  return {id,event:candidate.event,severity,urgency:field(info,'urgency'),certainty:field(info,'certainty'),headline:field(info,'headline'),description:field(info,'description'),instruction:field(info,'instruction',true),language:field(info,'language'),...times,ends:times.expires,event_ends:null,
    effective_basis:nodes(info,'effective').length?'issuer effective':'CAP 1.2 default: sent',
    temporal_status:at(times.effective)>now || at(times.onset)>now?'issued_upcoming':'issued_in_effect',
    overlap_start:new Date(Math.max(now,at(times.onset))).toISOString(),overlap_end:new Date(Math.min(to,at(times.expires))).toISOString(),area:[...new Set(areas)].join(' | '),
    source:'SMHI',source_url:candidate.url,issuer_url:web,redistribution_url:'https://meteoalarm.org/en/live/',original_cap_xml:xml,
    original_information_note:'Complete original issuer CAP retained without material change. Exact CAP polygon and UTC window matching by SkyWire; message expiry is not an independently supplied event end. Possible impacts and issuer uncertainty remain unchanged; polygon containment does not establish impact at every site.'};
}

export async function swedenWarnings({g,now,to,contains,read,invalidate}) {
  let missingUrl=null;
  async function resolve(blocked=null) {
    const feed=swedenFeed(await read(SWEDEN_FEED),g,now,to,contains), alerts=[];
    for (const candidate of feed.candidates) {
      // A publisher can withdraw a CAP URL while a short-lived feed is cached.
      // Re-read the canonical feed once, never retry the obsolete CAP URL.
      if (candidate.url===blocked) throw new Error('SMHI feed still references withdrawn CAP');
      let xml;
      try { xml=await read(candidate.url); }
      catch (error) { missingUrl=candidate.url;throw error; }
      alerts.push(swedenCap(xml,candidate,g,now,to,contains));
    }
    return {feed,alerts};
  }
  try { return await resolve(); }
  catch (error) {
    if (!missingUrl || !/^Error: http 404 from feeds\.meteoalarm\.org$/.test(String(error))) throw error;
    await invalidate(SWEDEN_FEED);
    const result=await resolve(missingUrl);
    return {...result,delivery:'canonical_feed_refreshed_after_withdrawn_cap'};
  }
}
