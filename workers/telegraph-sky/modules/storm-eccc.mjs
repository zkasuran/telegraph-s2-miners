// Current public ECCC GeoMet alert features. No answer tables or generated labels.
export const ECCC_ALERTS = 'https://api.weather.gc.ca/collections/weather-alerts/items';
export const ECCC_CREDIT = 'Data Source: Environment and Climate Change Canada. ECCC Data Services End-use Licence v2.1.1: https://eccc-msc.github.io/open-data/licence/readme_en/. Original English/French alert content is retained unchanged; SkyWire screening is not an ECCC-issued grade or endorsement.';
export const ecccSource = url => url.startsWith(ECCC_ALERTS + '?');
// A query envelope is a routing policy, not a country/jurisdiction assertion.
// An unnamed coordinate is verified only by an applicable issuer polygon.
export const ecccRegion = g => g.country === 'Canada' ||
  g.from_coordinates === true && g.lat >= 40 && g.lat <= 85 && g.lon >= -145 && g.lon <= -50;
export function ecccUrl(g) {
  const bbox = [g.lon - 0.0001, g.lat - 0.0001, g.lon + 0.0001, g.lat + 0.0001].map(v => v.toFixed(4)).join(',');
  return `${ECCC_ALERTS}?f=json&bbox=${bbox}&limit=100`;
}
export function ecccExpectedGust(properties) {
  // Parse only the issuer's explicit expected-gust sentence for wind warnings.
  // Colour, impact, confidence and sustained wind cannot supply this value.
  if (properties?.alert_code !== 'WDW' || properties.alert_type !== 'warning') return null;
  const match = /^Wind gusts to (\d+(?:\.\d+)?) km\/h are expected\.(?=\s|$)/.exec(properties.alert_text_en || '');
  if (!match) return null;
  const value = Number(match[1]);
  if (!(value > 0 && value <= 500)) return null;
  return { value_kmh:value, issuer_sentence:match[0],
    method:'Exact issuer expected-gust sentence. Not a continuous-window maximum, observation, occurrence-time prediction, CAP severity or probability.' };
}
export function ecccWarnings(data, g, now, to, url, geometryValid, contains) {
  if (!ecccRegion(g) || !ecccSource(url) || data?.type !== 'FeatureCollection' || !Array.isArray(data.features) ||
      !Number.isInteger(data.numberMatched) || !Number.isInteger(data.numberReturned) ||
      data.numberMatched !== data.features.length || data.numberReturned !== data.features.length || data.features.length > 100 ||
      !Array.isArray(data.links) || data.links.some(l => l.rel === 'next')) throw new Error('incomplete or invalid ECCC alert collection');
  const snapshot = Date.parse(data.timeStamp);
  if (!Number.isFinite(snapshot) || snapshot > now + 60000 || snapshot < now - 120000) throw new Error('stale or unclocked ECCC alert snapshot');
  const alerts = [], terminated = [], seen = new Set();
  for (const f of data.features) {
    const p = f?.properties;
    if (f?.type !== 'Feature' || typeof f.id !== 'string' || seen.has(f.id) || !p || !geometryValid(f.geometry)) throw new Error('invalid ECCC alert feature');
    seen.add(f.id);
    // Bbox intersection is merely a search; nearby polygons must not become alerts.
    if (!contains(f.geometry, g)) continue;
    const published = Date.parse(p.publication_datetime), expires = Date.parse(p.expiration_datetime);
    const onset = Date.parse(p.validity_datetime), end = Date.parse(p.event_end_datetime);
    if (![published, expires, onset, end].every(Number.isFinite) || expires <= published || end <= onset ||
        !['warning','watch','advisory','statement'].includes(p.alert_type) || !p.alert_name_en ||
        !p.feature_name_en || !p.feature_id || !p.province || typeof p.status_en !== 'string') throw new Error('invalid applicable ECCC alert content or validity');
    // Actual GeoMet ended notices can have empty bilingual bulletin text. They
    // are terminal evidence, never active warnings or a malformed active bulletin.
    if (['ended','cancelled','canceled'].includes(p.status_en.toLowerCase())) {
      if (published <= now && expires > now) terminated.push({ id:f.id, status:p.status_en,
        source_url:`${ECCC_ALERTS}/${encodeURIComponent(f.id)}?f=json`,
        original_properties:p, geometry:f.geometry });
      continue;
    }
    // GeoMet also supplies transitionStatus=changed_from. The independently
    // fetched ECCC location pages list these real records as status=active,
    // with original warning text and clocks. A transition is not a cancellation:
    // retain it explicitly instead of dropping the entire local collection.
    if (!['issued','continued','updated','changed_from'].includes(p.status_en.toLowerCase())) throw new Error('unsupported ECCC alert status');
    if (typeof p.alert_text_en !== 'string' || !p.alert_text_en.trim() || typeof p.alert_text_fr !== 'string') throw new Error('invalid applicable ECCC alert content or validity');
    if (published > now || expires <= now || onset >= to || end <= now) continue;
    alerts.push({ id:f.id, event:p.alert_name_en, issuer_alert_type:p.alert_type, issuer_code:p.alert_code,
      ...(ecccExpectedGust(p) ? { expected_gust_forecast:ecccExpectedGust(p) } : {}),
      ...(p.status_en.toLowerCase() === 'changed_from' ? { issuer_transition_status:p.status_en,
        transition_scope:'Original GeoMet changed_from transition retained; not interpreted as a Cancel message or used to infer a new event end.' } : {}),
      severity:'Unknown', certainty:null, urgency:null, headline:p.alert_name_en,
      severity_scope:'GeoMet does not publish CAP severity here. Original colour, impact and confidence are retained; no CAP severity or probability is inferred.',
      issuer_risk_colour:p.risk_colour_en, issuer_impact:p.impact_en, issuer_confidence:p.confidence_en,
      sent:p.publication_datetime, effective:p.publication_datetime, onset:p.validity_datetime,
      ends:p.event_end_datetime, event_ends:p.event_end_datetime, expires:p.expiration_datetime,
      overlap_start:new Date(Math.max(now,onset)).toISOString(), overlap_end:new Date(Math.min(to,end)).toISOString(),
      description:p.alert_text_en, instruction:null, original_text_fr:p.alert_text_fr,
      area:p.feature_name_en, area_fr:p.feature_name_fr, source:'Environment and Climate Change Canada',
      source_url:`${ECCC_ALERTS}/${encodeURIComponent(f.id)}?f=json`,
      original_properties:p, geometry:f.geometry,
      applicability:'Source forecast-region polygon contains the requested point; regional alert is not a pinpoint impact prediction.' });
  }
  return {alerts, terminated_alerts:terminated, snapshot_at:data.timeStamp, returned_features:data.numberReturned,
    scope:'ECCC current regional alert polygons, exact point/time matching; original watch/warning/advisory/statement types and bilingual text retained. Message expiry is not the expected event end. No warning at an unissued future time is predicted.' +
      (g.country !== 'Canada' ? ' Coordinate lookup does not establish country or jurisdiction. An unmatched coordinate is coverage-unresolved, not a verified no-warning result.' : '')};
}
