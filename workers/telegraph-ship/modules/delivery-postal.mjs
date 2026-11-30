// Code MIT. All lookup values come from the licensed, cross-checked snapshot.
import snapshot from './delivery-postal-facts.mjs';
import geography from './delivery-geography.mjs';
import aliases from './delivery-aliases.mjs';

const normalize = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
export const postalGeography = snapshot;
// Use only the licensed admin index; preserve complete multiword state names.
const stateSuffixes = Object.keys(geography.states)
  .filter(name => /^[a-z]+(?: [a-z]+)*$/.test(name))
  .sort((a, b) => b.length - a.length);

export function contains(ranges, code) {
  let lo = 0, hi = ranges.length / 2;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ranges[mid * 2] <= code) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && code <= ranges[(lo - 1) * 2 + 1];
}

export function postalPlace(value, now = Date.now()) {
  const age = now - Date.parse(snapshot.as_of);
  if (!Number.isFinite(age) || age < -60000 || age > 30 * 86400000) return null;
  // Only a complete, anchored city/state/five-digit ZIP endpoint. Unknown
  // countries, ZIP+4, address lines and shipment qualifications are preserved
  // by rejection, never removed to force a geographic match.
  // A complete trailing US marker is formatting even without a comma. Every
  // remaining city/state/ZIP token must still match the exact source tuple;
  // foreign markers, additional claims and mismatches cannot be discarded.
  const text = normalize(value).replace(/(?:,\s*|\s+)(?:united states of america|united states|usa|us)$/, '');
  const match = /^(.+?)(?:,\s*|\s+)(\d{5})$/.exec(text);
  if (!match) return null;
  const parts = match[1].split(',').map(v => v.trim());
  if (parts.length === 1) {
    const suffix = stateSuffixes.find(name => parts[0].endsWith(' ' + name));
    if (!suffix) return null;
    parts.splice(0, 1, parts[0].slice(0, -suffix.length - 1), suffix);
  }
  if (parts.length !== 2 || !Object.hasOwn(geography.states, parts[1])) return null;
  const state = geography.states[parts[1]];
  let key = parts[0] + '|' + state;
  if (Object.hasOwn(aliases.aliases, key)) {
    const aliasAge = now - Date.parse(aliases.as_of);
    if (!Number.isFinite(aliasAge) || aliasAge < -60000 || aliasAge > 30 * 86400000) return null;
    key = aliases.aliases[key];
  }
  if (!Object.hasOwn(geography.places, key) || !geography.places[key] ||
      !Object.hasOwn(snapshot.city_postal_ranges, key) ||
      !contains(snapshot.city_postal_ranges[key], Number(match[2]))) return null;
  return {region: state === 'AK' ? 'alaska' : state === 'HI' ? 'hawaii' : 'contiguous',
    city_state_key: key, postal_code: match[2]};
}
