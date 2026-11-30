// UK Met Office warning evidence, from actual current public Atom/CAP messages.
// No warning text, weather values, polygons or risk labels are bundled.
import { franceXml } from './storm-france.mjs';
export const UK_FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-united-kingdom';
const CAP_ROOT = 'https://feeds.meteoalarm.org/api/v1/warnings/feeds-united-kingdom/';
const ISSUER = 'https://www.metoffice.gov.uk/weather/warnings-and-advice/uk-warnings';
const CAP = 'urn:oasis:names:tc:emergency:cap:1.2';
export const UK_CREDIT = 'UK Met Office official warnings via EUMETNET – MeteoAlarm. Terms equivalent to CC BY 4.0 plus https://meteoalarm.org/en/live/page/terms-and-conditions. Original CAP retained without material change; polygon matching and UTC intersections by SkyWire. Issued and retrieved times and source URLs are retained. https://meteoalarm.org/en/live/';
export function ukSource(url) { return url === UK_FEED || url.startsWith(CAP_ROOT); }
export function ukRegion(g) {
  return g.country === 'United Kingdom' || g.from_coordinates && g.lat >= 49 && g.lat <= 61.5 && g.lon >= -8.7 && g.lon <= 2.2;
}
const nodes = (n, k) => n.children.filter(c => c.name === k);
function field(n, k, optional = false) {
  const a = nodes(n, k);
  if (!a.length && optional) return '';
  if (a.length !== 1 || a[0].children.length) throw new Error('UK warning requires one scalar ' + k);
  return a[0].text.trim();
}
function at(s) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) || !Number.isFinite(Date.parse(s))) throw new Error('invalid UK warning timestamp');
  return Date.parse(s);
}
export function ukPolygon(s) {
  const pairs = s.trim().split(/\s+/);
  if (pairs.length < 4 || pairs.length > 20000) throw new Error('invalid UK polygon size');
  const ring = pairs.map(p => {
    if (!/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(p)) throw new Error('invalid UK polygon pair');
    const [lat, lon] = p.split(',').map(Number);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) throw new Error('invalid UK polygon axis/range');
    return [lon, lat]; // CAP is latitude,longitude; GeoJSON is longitude,latitude.
  });
  if (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) throw new Error('unclosed UK polygon');
  if (new Set(ring.map(p => p.join(','))).size < 3) throw new Error('degenerate UK polygon');
  let area = 0;
  for (let i = 1; i < ring.length; i++) {
    if (Math.abs(ring[i][0] - ring[i-1][0]) > 180) throw new Error('unsupported antimeridian polygon');
    area += ring[i-1][0] * ring[i][1] - ring[i][0] * ring[i-1][1];
  }
  if (Math.abs(area) < 1e-10) throw new Error('zero-area UK polygon');
  return { type: 'Polygon', coordinates: [ring] };
}
function interval(n, prefix = '') {
  const sent = field(n, prefix + 'sent'), onset = field(n, prefix + 'onset'), expires = field(n, prefix + 'expires');
  const effective = field(n, prefix + 'effective', true) || sent;
  if (at(expires) <= at(onset) || at(expires) <= at(effective)) throw new Error('invalid UK warning interval');
  return { sent, onset, expires, effective };
}
export function ukFeed(xml, g, now, to, contains) {
  const t = franceXml(xml, 'feed', 'http://www.w3.org/2005/Atom');
  if (t.attrs['xmlns:cap'] !== CAP || field(t, 'id') !== 'tag:meteoalarm.org,2021-02-19:UK') throw new Error('unexpected UK feed identity');
  const updated = field(t, 'updated');
  if (at(updated) > now + 60000) throw new Error('future UK feed timestamp');
  const entries = nodes(t, 'entry'), matches = new Map();
  if (entries.length > 5000) throw new Error('oversized UK warning list');
  for (const e of entries) {
    if (field(e, 'cap:status') !== 'Actual') continue;
    const times = interval(e, 'cap:');
    if (at(times.sent) > now || at(times.expires) <= now || at(times.onset) >= to) continue;
    if (!['Alert', 'Update'].includes(field(e, 'cap:message_type')) || field(e, 'cap:scope') !== 'Public') throw new Error('unsupported UK warning message state');
    if (nodes(e, 'cap:circle').length || nodes(e, 'cap:altitude').length || nodes(e, 'cap:ceiling').length) throw new Error('unsupported UK warning geometry');
    const polygons = nodes(e, 'cap:polygon').map(p => ukPolygon(p.text));
    if (!polygons.length) throw new Error('UK warning has no resolved polygon');
    if (!polygons.some(p => contains(p, g))) continue;
    const links = nodes(e, 'link').filter(l => l.attrs.type === 'application/cap+xml');
    const url = links[0]?.attrs.href;
    if (links.length !== 1 || !/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-united-kingdom\/[\da-f-]{36}$/.test(url || '')) throw new Error('untrusted UK CAP URL');
    const record = { url, id: field(e, 'cap:identifier'), ...times, event: field(e, 'cap:event'), severity: field(e, 'cap:severity') };
    const prior = matches.get(url);
    if (prior && JSON.stringify(prior.record) !== JSON.stringify(record)) throw new Error('inconsistent duplicate UK warning');
    if (prior) prior.polygons.push(...polygons);
    else matches.set(url, { record, polygons });
  }
  if (matches.size > 8) throw new Error('too many point-specific UK warnings');
  return { snapshot_at: updated, entries: entries.length, candidates: [...matches.values()].map(x => ({ ...x.record, polygons: x.polygons })) };
}
export function ukCap(xml, candidate, g, now, to, contains) {
  const t = franceXml(xml, 'alert', CAP), id = field(t, 'identifier'), sent = field(t, 'sent');
  if (id !== candidate.id || field(t, 'sender') !== ISSUER || at(sent) !== at(candidate.sent) || field(t, 'status') !== 'Actual' || !['Alert', 'Update'].includes(field(t, 'msgType')) || field(t, 'scope') !== 'Public') throw new Error('UK CAP identity does not match feed');
  const infos = nodes(t, 'info').filter(i => field(i, 'language', true).toLowerCase() === 'en-gb');
  if (infos.length !== 1) throw new Error('UK CAP requires one English info block');
  const info = infos[0];
  const onset = field(info, 'onset'), expires = field(info, 'expires');
  const effective = field(info, 'effective', true) || sent;
  const severity = field(info, 'severity');
  if (field(info, 'senderName') !== 'UK Met Office' || field(info, 'event') !== candidate.event || severity !== candidate.severity || !['Minor','Moderate','Severe','Extreme','Unknown'].includes(severity) || field(info, 'category') !== 'Met') throw new Error('UK CAP issuer/event mismatch');
  if (at(sent) > now || at(expires) <= now || at(onset) >= to || at(expires) <= at(onset) || at(expires) <= at(effective) || at(onset) !== at(candidate.onset) || at(expires) !== at(candidate.expires) || at(effective) !== at(candidate.effective)) throw new Error('UK CAP validity mismatch');
  const areas = [], allPolygons = [];
  for (const a of nodes(info, 'area')) {
    if (nodes(a, 'circle').length || nodes(a, 'altitude').length || nodes(a, 'ceiling').length) throw new Error('unsupported restricted UK CAP area');
    const polygons = nodes(a, 'polygon').map(p => ukPolygon(p.text));
    if (!polygons.length) throw new Error('UK CAP area has no polygon');
    allPolygons.push(...polygons);
    if (polygons.some(p => contains(p, g))) areas.push(field(a, 'areaDesc'));
  }
  if (!areas.length || !candidate.polygons.every(p => allPolygons.some(q => JSON.stringify(p) === JSON.stringify(q)))) throw new Error('UK CAP/feed polygon mismatch');
  return { id, event: candidate.event, severity, urgency: field(info, 'urgency'), certainty: field(info, 'certainty'), headline: field(info, 'headline'), description: field(info, 'description'), instruction: field(info, 'instruction', true), language: field(info, 'language'), onset, ends: expires, expires, effective, sent,
    effective_basis: nodes(info, 'effective').length ? 'issuer effective' : 'CAP 1.2 default: sent',
    temporal_status: at(effective) > now || at(onset) > now ? 'issued_upcoming' : 'issued_in_effect',
    overlap_start: new Date(Math.max(now, at(onset))).toISOString(), overlap_end: new Date(Math.min(to, at(expires))).toISOString(), area: [...new Set(areas)].join(' | '),
    source: 'UK Met Office', source_url: candidate.url, issuer_url: field(info, 'web'), redistribution_url: 'https://meteoalarm.org/en/live/',
    original_cap_xml: xml, original_information_note: 'Complete original issuer CAP retained without material change. CAP latitude/longitude polygons and the UTC window are matched by SkyWire. ends is message expiry, not an independently specified event-end forecast. A warning describes possible impacts within its polygon, not certain impacts at every point.' };
}
