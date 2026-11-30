// Exact decimal arithmetic for presentation. No observations or tariff values.
export function decimalRatio(value) {
  const text = typeof value === 'number' ? String(value) : value;
  if (typeof text !== 'string' || text.length > 100) throw new Error('Invalid bounded decimal.');
  const m = text.match(/^(\d+(?:\.\d+)?|\.\d+)(?:e([+-]?\d+))?$/i);
  if (!m) throw new Error('A non-negative finite decimal is required.');
  const exponent = Number(m[2] || 0), places = (m[1].split('.')[1] || '').length;
  if (Math.abs(exponent) > 30) throw new Error('Unsupported decimal precision.');
  const shift = exponent - places, n = BigInt(m[1].replace('.', ''));
  return shift >= 0 ? [n * 10n ** BigInt(shift), 1n] : [n, 10n ** BigInt(-shift)];
}

export function roundedRatio(numerator, denominator, places) {
  const n = BigInt(numerator), d = BigInt(denominator);
  if (n < 0n || d <= 0n || !Number.isInteger(places) || places < 0 || places > 12) throw new Error('Rounding requires 0 to 12 decimal places and a valid non-negative ratio.');
  const scale = 10n ** BigInt(places);
  // Non-negative decimal half-up, independent of binary floating-point ties.
  const rounded = (2n * n * scale + d) / (2n * d);
  if (!places) return rounded.toString();
  const digits = rounded.toString().padStart(places + 1, '0');
  return digits.slice(0, -places) + '.' + digits.slice(-places);
}

export function convertNumber(value, from, to) {
  const [n, d] = decimalRatio(value), [fn, fd] = decimalRatio(from), [tn, td] = decimalRatio(to);
  const numerator = n * fn * td, denominator = d * fd * tn;
  if (denominator <= 0n || numerator > BigInt(Number.MAX_SAFE_INTEGER) * denominator) throw new Error('Output conversion exceeds supported numeric precision.');
  const result = Number(numerator) / Number(denominator);
  if (!Number.isFinite(result) || (numerator > 0n && result === 0)) throw new Error('Output conversion exceeds supported numeric precision.');
  return {value: result, exact_ratio: {numerator: numerator.toString(), denominator: denominator.toString()}};
}
