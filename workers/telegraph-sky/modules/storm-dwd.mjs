// DWD WFS warning lookup: bounding box selects candidates, never applicability.
export const DWD_WARNINGS = 'https://maps.dwd.de/geoserver/dwd/ows';
export const DWD_WARNING_CREDIT = 'Deutscher Wetterdienst (DWD) official warning text, CC BY 4.0 (https://www.dwd.de/EN/service/legal_notice/legal_notice_node.html). Original German text, severity, validity and issuer retained; point/time selection and excerpts by SkyWire, not an official DWD product. Warning-area geometry attribution as published: GeoBasis-DE / BKG (https://www.bkg.bund.de), data modified; underlying administrative areas dl-de/by-2-0 (https://www.govdata.de/dl-de/by-2-0). Geometry is used for containment and is not redistributed in the answer.';

export function dwdWarningRegion(g) {
  return g.country === 'Germany' || g.from_coordinates && g.lat >= 47 && g.lat <= 55.3 && g.lon >= 5 && g.lon <= 16;
}

export function dwdWarningUrl(g) {
  const url = new URL(DWD_WARNINGS);
  const crs = 'urn:ogc:def:crs:OGC:1.3:CRS84';
  const fixed = n => n.toFixed(5);
  url.search = new URLSearchParams({service:'WFS', version:'2.0.0', request:'GetFeature',
    typeNames:'dwd:Warnungen_Gemeinden', outputFormat:'application/json', srsName:crs,
    bbox:[fixed(g.lon-.0001),fixed(g.lat-.0001),fixed(g.lon+.0001),fixed(g.lat+.0001),crs].join(','), count:'128'});
  return url.href;
}

function validGeometry(geometry) {
  if (!geometry || !['Polygon','MultiPolygon'].includes(geometry.type)) return false;
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return Array.isArray(polygons) && polygons.length > 0 && polygons.every(p => Array.isArray(p) && p.length > 0 &&
    p.every(r => Array.isArray(r) && r.length >= 4 && r.every(c => Array.isArray(c) && c.length === 2 &&
      c.every(Number.isFinite) && c[0] >= 4 && c[0] <= 17 && c[1] >= 46 && c[1] <= 56) &&
      r[0][0] === r[r.length-1][0] && r[0][1] === r[r.length-1][1]));
}

export function dwdWarnings(data, g, now, to, sourceUrl, contains) {
  if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features) || data.features.length > 128 ||
      !Number.isInteger(data.numberMatched) || data.numberMatched !== data.features.length ||
      data.numberReturned !== data.features.length) throw new Error('invalid or truncated DWD warning collection');
  const crs = data.crs?.properties?.name;
  // GeoServer emits EPSG metadata but the requested GeoJSON CRS84 coordinates
  // are longitude/latitude. Every ring is independently range-checked above.
  if (crs && !['urn:ogc:def:crs:EPSG::4326','urn:ogc:def:crs:OGC:1.3:CRS84'].includes(crs)) throw new Error('unsupported DWD warning CRS');
  const snapshot = Date.parse(data.timeStamp);
  if (!Number.isFinite(snapshot) || snapshot > now+5*60000 || now-snapshot > 10*60000) throw new Error('stale or future DWD warning snapshot');
  const selected = new Map();
  for (const f of data.features) {
    const p = f.properties;
    if (!p || !validGeometry(f.geometry)) throw new Error('missing properties or unsupported DWD warning geometry');
    if (!contains(f.geometry, g)) continue;
    if (p.STATUS !== 'Actual' || !['Alert','Update'].includes(p.MSGTYPE) || p.SCOPE !== 'Public') continue;
    const start = Date.parse(p.ONSET || p.EFFECTIVE), end = Date.parse(p.EXPIRES), sent = Date.parse(p.SENT);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(sent) || end <= start || sent > now+5*60000)
      throw new Error('invalid DWD warning validity');
    if (end <= now || start >= to) continue;
    if (p.SENDERNAME !== 'Deutscher Wetterdienst' || p.SENDER !== 'opendata@dwd.de' ||
        typeof p.IDENTIFIER !== 'string' || !p.IDENTIFIER.startsWith('2.49.0.0.276.0.DWD.') ||
        typeof p.EVENT !== 'string' || typeof p.DESCRIPTION !== 'string' ||
        !['Minor','Moderate','Severe','Extreme','Unknown'].includes(p.SEVERITY)) throw new Error('unexpected DWD warning issuer or fields');
    const alert = {id:p.IDENTIFIER, event:p.EVENT, severity:p.SEVERITY, urgency:p.URGENCY, certainty:p.CERTAINTY,
      headline:p.HEADLINE, description:p.DESCRIPTION, instruction:p.INSTRUCTION,
      onset:p.ONSET || p.EFFECTIVE, ends:p.EXPIRES, sent:p.SENT, effective:p.EFFECTIVE,
      area:p.AREADESC, municipality:p.NAME, warncell_id:p.WARNCELLID, language:p.LANGUAGE,
      geometry_attribution:p.EC_LICENSE, altitude_ft:p.ALTITUDE, ceiling_ft:p.CEILING,
      altitude_applicability:'Not resolved without a requested site elevation; issuer bounds remain authoritative.',
      source:'DWD', source_url:sourceUrl, issuer_url:p.WEB,
      matched_by:'Requested point lies in source warning-area polygon; issuer validity intersects the assessment window.',
      overlap_start:new Date(Math.max(now,start)).toISOString(), overlap_end:new Date(Math.min(to,end)).toISOString()};
    const previous = selected.get(alert.id);
    if (!previous || Date.parse(previous.sent) < sent) selected.set(alert.id, alert);
  }
  return {alerts:[...selected.values()], snapshot_at:data.timeStamp, candidates:data.features.length};
}
