// Parse only an explicitly labelled decimal pair. No geocoding or inferred facts.
// Return the old parser's compact syntax so bounds/sign/hemisphere validation is shared.
export function labelledStormCoordinates(value) {
  const s = String(value || '').trim();
  const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
  const axis = n => `(${number}\\s*°?\\s*[${n}]?)`;
  const lat = `(?:latitude|lat)\\s*[:=]?\\s*${axis('NS')}`;
  const lon = `(?:longitude|lon|long|lng)\\s*[:=]?\\s*${axis('EW')}`;
  const match = s.match(new RegExp(`^${lat}\\s*[,;]\\s*${lon}$`, 'i'));
  if (match) return `${match[1]},${match[2]}`;
  // Axis labels, not position, identify coordinates. Normalize longitude-first
  // inputs to the same existing latitude,longitude parser and source requests.
  const reversed = s.match(new RegExp(`^${lon}\\s*[,;]\\s*${lat}$`, 'i'));
  if (reversed) return `${reversed[2]},${reversed[1]}`;
  // A malformed labelled coordinate must not silently resolve an unrelated place.
  if (/^(?:latitude|lat)\b[\s:=]+.*\b(?:longitude|lon|long|lng)\b/i.test(s) ||
      /^(?:longitude|lon|long|lng)\b[\s:=]+.*\b(?:latitude|lat)\b/i.test(s)) {
    const error = new Error('provide one labelled decimal latitude,longitude pair');
    error.storm_status = 400;
    throw error;
  }
  return s;
}
