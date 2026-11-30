// Unit symbols preserve case (NIST SP811 §§6.1.2, 6.2.2; Tables 1–5).
// This validates only tokens already matched by an existing source parser.
// Full unit names and conventional non-SI abbreviations retain their parser's
// existing case-insensitive spelling rules. No unit or conversion is added.
const symbols = [
  'K', 'Pa', 'hPa', 'kPa', '°C', '°F', 'degC', 'degF',
  'm', 'mm', 'km', 'mi', 's', 'm/s', 'km/h', 'm3/s', 'm³/s', 'degT',
  'µg/m³', 'µg/m3', 'µg/m^3', 'μg/m³', 'μg/m3', 'μg/m^3',
  'ug/m³', 'ug/m3', 'ug/m^3'
];
const exact = new Set(symbols);
const folded = new Set(symbols.map(symbol => symbol.toLowerCase()));

export function validUnitSpelling(token) {
  // Existing parsers accept spacing around ° and /; retain that formatting.
  const text = String(token).normalize('NFC').trim().replace(/\s+/g, '');
  return !folded.has(text.toLowerCase()) || exact.has(text);
}
