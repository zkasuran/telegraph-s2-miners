import { stripHistoricalDates, historicalCoordinateOrder } from './history.mjs';
import { dmsStormCoordinates } from './storm-dms-coordinates.mjs';
import { labelledStormCoordinates } from './storm-labelled-coordinates.mjs';

// JSON presentation commands contain field names, not a second location or
// measurement claim. Recognise the whole instruction and only fields already
// supplied by the historical response; never discard arbitrary trailing prose.
export function historicalJsonInstruction(text) {
  // These are presentation commands, not claims or place clauses. Require the
  // complete suffix and known response keys, including a strict JSON key array.
  // Never discard an unknown key, a literal value, or arbitrary trailing prose.
  const input = String(text);
  if (new TextEncoder().encode(input).length > 512) return false;
  const match = input.match(/^(?:please\s+)?(?:give|return|report|provide|show|answer|respond)(?:\s+(?:in|as|with))?\s+(?:only\s+)?(?:a\s+)?json(?:\s+(?:object|format))?(?:\s+only)?(?:(?:\s+with\s+(?:the\s+)?(?:keys|fields)\s*:?\s+|\s+containing\s+)(.+))?$/i);
  if (!match) return false;
  if (!match[1]) return true;
  const allowed = new Set(['location', 'date', 'temp_max_c', 'temp_min_c', 'precipitation_mm', 'condition']);
  let fields;
  if (match[1].trim().startsWith('[')) {
    try { fields = JSON.parse(match[1]); } catch (_) { return false; }
    if (!Array.isArray(fields) || fields.some(field => typeof field !== 'string' || !allowed.has(field))) return false;
    return fields.length > 0 && fields.length <= allowed.size && new Set(fields).size === fields.length;
  }
  fields = match[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i);
  const names = fields.map(raw => {
    const field = raw.trim().match(/^(?:([a-z_]+)|"([a-z_]+)"|'([a-z_]+)'|`([a-z_]+)`)$/);
    return field && (field[1] || field[2] || field[3] || field[4]);
  });
  return names.length <= allowed.size && names.every(name => allowed.has(name)) && new Set(names).size === names.length;
}

// A requested output format is not part of the location. Accept only a complete
// measurement-only command after the date, with no claim, place, numeric value
// or second temporal clause. Unknown prose remains ambiguous and is rejected.
export function historicalOutputInstruction(raw) {
  const text = String(raw).trim().replace(/^[?!.;,\s]+/, '').replace(/[?!.]+$/, '').trim();
  if (historicalJsonInstruction(text)) return true;
  const command = /^(?:give|return|report|provide|show)\s+(?:(?:the|daily|recorded|high|low|maximum|minimum|temperature|temperatures|precipitation|rainfall|total|and|in|degrees|celsius|fahrenheit|kelvin|millimetres|millimeters|mm|°c|°f)\s*)+$/i;
  return command.test(text) && /\b(?:high|low|maximum|minimum|temperature|temperatures|precipitation|rainfall)\b/i.test(text);
}

// Dated questions must retain the whole place, including lowercase words and
// comma/slash qualifiers. Capitalisation and weather-word deletion are unsafe
// identity heuristics (e.g. "toronto, Canada" and "High River, Canada").
// Only bounded place clauses are supported; unclear requests ask for location=.
export function historicalQuestionPlace(raw) {
  const marker = '\u0001';
  let text = stripHistoricalDates(raw, marker).replace(/\s+/g, ' ').trim();
  // Removing the date and its own preposition is safe; never remove words
  // inside a place, such as "on" in Bradford on Avon.
  text = text.replace(/\b(?:on|during|for|as of)\s+\u0001/gi, marker);
  const parts = text.split(marker);
  if (parts.length > 2) return null;
  // A date can precede or follow the place clause. Reject remaining prose on
  // both sides rather than silently truncating a claim or another location.
  if (parts.length === 2) {
    const empty = s => /^[\s,;:.?!]*$/.test(s);
    if (empty(parts[1]) || historicalOutputInstruction(parts[1])) text = parts[0];
    else if (empty(parts[0])) text = parts[1];
    else {
      // A date between a weather-only request prefix and its place clause is
      // unambiguous: "what was the temperature on DATE in PLACE". Do not join
      // arbitrary prose on both sides (which could name two different places).
      const prefix = parts[0].trim();
      const weatherRequest = /^(?:(?:what|was|were|the|recorded|historical|weather(?:\s+like)?|temperature|temperatures|maximum|minimum|high|low|daily|and|precipitation|rainfall|total|please|show|give|me|tell|verify|verification|of)\b\s*)+$/i;
      const quantity = /\b(?:weather|temperature|temperatures|maximum|minimum|high|low|precipitation|rainfall)\b/i;
      if (!weatherRequest.test(prefix) || !quantity.test(prefix) ||
          !/^\s*[,;:]?\s*(?:in|for|at|near|around)\s+/i.test(parts[1])) return null;
      text = prefix + ' ' + parts[1].replace(/^\s*[,;:]\s*/, '');
    }
  }
  text = text.trim().replace(/^[,;:]\s*/, '').replace(/[?!.]+$/, '').trim();
  const clause = text.match(/\b(?:in|for|at|near|around)\s+(.+)$/iu);
  let place = clause ? clause[1] : text;
  place = place.replace(/[\s,;:]+$/, '').trim();
  if (!place || new TextEncoder().encode(place).length > 256) return null;
  // A complete explicit instrument clause is not an ordinary place-name token.
  // Preserve its colon/equal separator; historicalStationPlace owns inventory,
  // coverage and ambiguity checks. Never pass a longer ICAO clause to geocoding.
  if (/^ICAO\s*[:=]?\s*[A-Z][A-Z0-9]{3}$/i.test(place)) return place;
  // Whole labelled decimal pairs also need their ':'/'=' separators. Reuse
  // the existing full-pair parsers for both orders; preserve the caller's
  // literal and leave bounds, sign and hemisphere checks to the resolver.
  if (historicalCoordinateOrder(place) !== place || labelledStormCoordinates(place) !== place) return place;
  // Validate a whole DMS pair before the place-name character gate. Preserve
  // the literal: the existing resolver owns conversion, rounding and identity.
  // This admits no extra punctuation in ordinary place names or trailing prose.
  if (dmsStormCoordinates(place) !== place) return place;
  if (!/^[\p{L}\p{M}\p{N}\s,.'’()\/+;\-]+$/u.test(place)) return null;
  // Do not pass an unparsed question or temporal clause to geocoding. Keep
  // genuine place words (Rain, Snow, High, Low, Will) untouched.
  if (/\b(?:weather|temperature|recorded|historical|verify|verified|verification|maximum|minimum|what|was|were|please|yesterday|tomorrow)\b/i.test(place)) return null;
  return place;
}

// An exact date can be supplied separately from a bounded question in location.
// Keep that surface equivalent to question=, especially explicit instruments:
// routing them through generic geocoding loses the exact-station contract.
// Ordinary names (including lowercase Rain/High/Snow and prepositions) remain
// literal. Only a complete weather-request prefix enables prose extraction.
export function historicalInputPlace(raw) {
  const text = String(raw).trim();
  if (!text) return null;
  if (stripHistoricalDates(text) !== text) return historicalQuestionPlace(text);
  const clause = text.match(/^(.*?)\b(?:in|for|at|near|around)\s+(.+)$/iu);
  const request = /^(?:(?:what|was|were|the|recorded|historical|weather(?:\s+like)?|temperature|temperatures|maximum|minimum|high|low|daily|and|precipitation|rainfall|total|please|show|give|me|tell|verify|verification|of)\b\s*)+$/i;
  const quantity = /\b(?:weather|temperature|temperatures|maximum|minimum|high|low|precipitation|rainfall)\b/i;
  if (clause && request.test(clause[1].trim()) && quantity.test(clause[1])) {
    return historicalQuestionPlace(text);
  }
  return text;
}
