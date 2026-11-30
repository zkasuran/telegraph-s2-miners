// Code MIT. Small GeoNames-derived scope lookup CC-BY-4.0.
import geography from './delivery-international-geography.mjs';
import extension from './delivery-international-extra.mjs';

const normalize = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
const fresh = data => {
  const age = Date.now() - Date.parse(data.as_of);
  return Number.isFinite(age) && age >= -60000 && age <= 30 * 86400000;
};
// Keep the original lookup and its retrieval date intact. A newer extension
// cannot refresh old evidence or make unsupported city qualifiers acceptable.
const country = s => Object.hasOwn(geography.countries, s) ? geography.countries[s] :
  fresh(extension) && Object.hasOwn(extension.countries, s) ? extension.countries[s] : null;
const place = s => Object.hasOwn(geography.places, s) ? geography.places[s] :
  fresh(extension) && Object.hasOwn(extension.places, s) ? extension.places[s] : null;

export function internationalCountry(value, usRegion) {
  const age = Date.now() - Date.parse(geography.as_of);
  if (!Number.isFinite(age) || age < -60000 || age > 30 * 86400000) return null;
  const text = normalize(value);
  // Short country codes alone are ambiguous state codes. Require a full country
  // name for a country-level scope or an independently verified city qualifier.
  if (text.length > 2 && country(text)) return country(text);
  if (usRegion(text)) return 'US';
  const parts = text.split(',').map(v => v.trim());
  if (parts.length === 1) {
    // A comma is formatting, not geography. Split only a complete suffix
    // from the existing licensed country index, then require the exact
    // city/country pair below. Longest first preserves multiword countries;
    // no unknown city, admin qualifier or shipment claim may be dropped.
    const suffix = [...Object.keys(geography.countries),
      ...(fresh(extension) ? Object.keys(extension.countries) : [])]
      .filter(name => country(name) !== 'US' && text.endsWith(' ' + name))
      .sort((a, b) => b.length - a.length)[0];
    if (suffix) parts.splice(0, 1, text.slice(0, -suffix.length - 1), suffix);
  }
  if (![2, 3].includes(parts.length)) return null;
  const c = country(parts.at(-1));
  const selectedPlace = place(parts[0]);
  if (!c || !selectedPlace || selectedPlace.country !== c) return null;
  if (parts.length === 3 && (!selectedPlace.admin || parts[1].toUpperCase() !== selectedPlace.admin)) return null;
  return c;
}

export const internationalGeography = {...geography,
  extensions_as_of: extension.as_of,
  sources: [...geography.sources, ...extension.sources],
  crosschecks: [...geography.crosschecks, ...extension.crosschecks],
  attribution: geography.attribution + ' ' + extension.attribution};
