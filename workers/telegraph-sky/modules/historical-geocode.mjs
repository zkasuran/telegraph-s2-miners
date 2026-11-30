// Keyless historical-only failover when the Wikidata action API times out.
// Coordinates and identity come from live Wikidata EntityData (CC0); Wikipedia
// article coordinates provide a separate representation check, not weather data.
const WIKI = 'https://en.wikipedia.org/w/api.php';
const ENTITY = 'https://www.wikidata.org/wiki/Special:EntityData/';
const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const names = e => [e?.labels?.en?.value, ...(e?.aliases?.en || []).map(a => a.value)].filter(Boolean).map(norm);
function claims(e, prop) {
  const current = (e?.claims?.[prop] || []).filter(c => c.rank !== 'deprecated' && !c.qualifiers?.P582);
  const preferred = current.filter(c => c.rank === 'preferred');
  return (preferred.length ? preferred : current).map(c => c.mainsnak?.datavalue?.value);
}
export function transientGeocodeError(error) {
  return /TimeoutError|AbortError|fetch failed|network|http (?:429|500|502|503|504)\b/i.test(String(error));
}
export async function historicalGeocode(place, source, distance) {
  const parts = String(place).split(',').map(norm).filter(Boolean);
  if (!parts.length) throw new Error('geocoding failover requires a named place');
  const search = WIKI + '?' + new URLSearchParams({ action:'query', generator:'search', gsrsearch:place,
    gsrlimit:'5', gsrnamespace:'0', prop:'pageprops|coordinates', coprimary:'primary',
    format:'json', formatversion:'2', origin:'*' });
  const data = await source(search, 86400, 'json', 4500, 2);
  const pages = (data.query?.pages || []).filter(p => /^Q\d+$/.test(p.pageprops?.wikibase_item || '') &&
    !p.missing && !('disambiguation' in (p.pageprops || {})) && Array.isArray(p.coordinates) && p.coordinates.length === 1);
  const plausible = pages.filter(p => norm(p.title) === norm(place) || norm(p.title.split(',')[0]) === parts[0]);
  if (!plausible.length || plausible.length > 3) throw new Error('no unambiguous named place in geocoding failover');
  const accepted = [], fetched = new Map(), urls = [search];
  async function entity(qid) {
    if (!/^Q\d+$/.test(qid)) return null;
    if (fetched.has(qid)) return fetched.get(qid);
    const url = ENTITY + qid + '.json';
    const body = await source(url, 86400, 'json', 4500, 2);
    const e = body.entities?.[qid];
    if (e?.id !== qid) throw new Error('geocoding failover entity identity mismatch');
    fetched.set(qid, e); urls.push(url); return e;
  }
  for (const page of plausible.sort((a,b) => (a.index || 0) - (b.index || 0))) {
    const e = await entity(page.pageprops.wikibase_item);
    if (!names(e).includes(parts[0]) && norm(page.title) !== norm(place)) continue;
    const cs = claims(e, 'P625').filter(c => c?.globe === 'http://www.wikidata.org/entity/Q2' &&
      Number.isFinite(c.latitude) && Number.isFinite(c.longitude) && Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180);
    if (cs.length !== 1) continue;
    const c = cs[0], wiki = page.coordinates[0];
    // Perth's published article is rounded to tenths of a degree, and its
    // Wikidata coordinate explicitly declares 0.1-degree precision. Account
    // only for that publisher-declared half-cell diagonal, capped at 0.1°.
    const precision = Number.isFinite(c.precision) && c.precision > 0 && c.precision <= 0.1 ? c.precision : 0;
    const tolerance = Math.max(2, precision * 111.32 * Math.SQRT2 / 2);
    const delta = distance({lat:c.latitude,lon:c.longitude}, wiki);
    if (wiki.globe !== 'earth' || !Number.isFinite(wiki.lat) || !Number.isFinite(wiki.lon) ||
        !Number.isFinite(delta) || delta > tolerance) continue;
    const countries = [...new Set(claims(e, 'P17').map(c => c?.id).filter(id => /^Q\d+$/.test(id || '')))];
    if (countries.length !== 1) continue;
    const country = await entity(countries[0]);
    // Exact published article titles validate administrative qualifiers. Other
    // qualified names must match the fetched country labels/aliases exactly.
    if (norm(page.title) !== norm(place) && !parts.slice(1).every(p => names(country).includes(p))) continue;
    accepted.push({name:e.labels?.en?.value || page.title,asked:place,
      lat:+c.latitude.toFixed(4),lon:+c.longitude.toFixed(4),qid:e.id,
      country:country.labels?.en?.value || null,description:e.descriptions?.en?.value || null,
      coordinate_sources:urls.slice(),coordinate_failover:'Wikipedia article identity + Wikidata EntityData; coordinate agreement within publisher rounding precision',
      coordinate_comparison:{distance_km:delta,tolerance_km:tolerance,wikidata_precision_degrees:c.precision}});
  }
  if (accepted.length !== 1) throw new Error('geocoding failover missing or ambiguous identity/qualifier/coordinates');
  return accepted[0];
}
