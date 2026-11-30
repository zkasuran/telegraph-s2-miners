// Input notation only: exact sexagesimal/DDM conversion, then the existing decimal
// coordinate parser performs four-decimal rounding and ordinary validation.
// Explicit N/S latitude followed by E/W longitude avoids guessing axis order.
export function dmsStormCoordinates(value) {
  const raw = String(value || '').trim();
  const s = raw.replace(/^\s*[\[(]\s*|\s*[\])]\s*$/g, '');
  const axis = hemisphere => `([+-]?\\d{1,3})\\s*°\\s*(\\d{1,2})\\s*['′]\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*["″]\\s*([${hemisphere}])`;
  const match = s.match(new RegExp(`^${axis('NS')}(?:\\s*[,;/]\\s*|\\s+)${axis('EW')}$`, 'i'));
  const minuteAxis = hemisphere => `([+-]?\\d{1,3})\\s*°\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*['′]\\s*([${hemisphere}])`;
  const minutes = !match && s.match(new RegExp(`^${minuteAxis('NS')}(?:\\s*[,;/]\\s*|\\s+)${minuteAxis('EW')}$`, 'i'));
  const invalid = () => {
    const error = new Error('provide one DMS latitude N/S,longitude E/W pair; minutes and seconds must be below 60 and coordinates within bounds');
    error.storm_status = 400;
    throw error;
  };
  if (!match && !minutes) {
    // A numeric degree/minute prefix is explicit coordinate syntax. Do not
    // search an unrelated encyclopedia entity when it is malformed.
    if (/^[+-]?\d+\s*°\s*[+-]?\d/.test(s)) invalid();
    return raw;
  }
  if (minutes) {
    const convertMinutes = (offset, max, positive, negative) => {
      const degrees = Number(minutes[offset]), minuteValue = Number(minutes[offset + 1]);
      const hemisphere = minutes[offset + 2].toUpperCase();
      if (minuteValue >= 60 || minutes[offset].startsWith('-') && hemisphere === positive) invalid();
      const magnitude = Math.abs(degrees) + minuteValue / 60;
      if (!Number.isFinite(magnitude) || magnitude > max) invalid();
      return hemisphere === negative ? -magnitude : magnitude;
    };
    return `${convertMinutes(1, 90, 'N', 'S')},${convertMinutes(4, 180, 'E', 'W')}`;
  }
  const convert = (offset, max, positive, negative) => {
    const degrees = Number(match[offset]);
    const minutes = Number(match[offset + 1]);
    const seconds = Number(match[offset + 2]);
    const hemisphere = match[offset + 3].toUpperCase();
    if (minutes >= 60 || seconds >= 60 ||
        match[offset].startsWith('-') && hemisphere === positive) invalid();
    const magnitude = Math.abs(degrees) + minutes / 60 + seconds / 3600;
    if (!Number.isFinite(magnitude) || magnitude > max) invalid();
    return hemisphere === negative ? -magnitude : magnitude;
  };
  return `${convert(1, 90, 'N', 'S')},${convert(5, 180, 'E', 'W')}`;
}
