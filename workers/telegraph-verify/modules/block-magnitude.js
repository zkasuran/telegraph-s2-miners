// Expand human block-height magnitudes exactly; never round a fractional height.
// Canonical integer query parameters are still validated by the existing parser.
const POWERS = new Map([['k', 3], ['thousand', 3], ['m', 6], ['million', 6],
  ['b', 9], ['billion', 9], ['trillion', 12]]);
const invalid = () => Object.assign(new Error('A block magnitude must resolve to one exact nonnegative integer height within the canonical range.'), {status: 400});

// Space, NBSP, thin-space and narrow-NBSP are common thousands separators.
// Read every adjacent numeric group before validation so a malformed grouping
// cannot silently become its first (much smaller) height. Commas mixed with
// spaces are ambiguous and reject rather than changing the requested anchor.
function expandWhitespaceBlockGroups(text) {
  const pattern = /(\b(?:block(?:[-\s]+(?:height|number))?|height|as\s+of|at)\b\s*(?:[:=#]\s*)?)([+-]?\d[\d,]*(?:[\t \u00a0\u2009\u202f]+\d[\d,]*)+)/gi;
  return text.replace(pattern, (match, prefix, raw) => {
    const punctuation = raw.endsWith(',') ? ',' : '';
    if (punctuation) raw = raw.slice(0, -1);
    if (raw.length > 64 || !/^\d{1,3}(?:[\t \u00a0\u2009\u202f]+\d{3})+$/.test(raw)) throw invalid();
    const digits = raw.replace(/[\t \u00a0\u2009\u202f]+/g, '');
    const height = BigInt(digits);
    if (height > 1000000000000n) throw invalid();
    return prefix + height.toString() + punctuation;
  });
}

export function expandNativeBlockMagnitudes(text) {
  text = expandWhitespaceBlockGroups(text);
  const pattern = /(\b(?:block(?:[-\s]+(?:height|number))?|height|as\s+of|at)\b\s*(?:[:=#]\s*)?)([+-]?\d[\d,]*(?:\.\d*)?(?:e[+-]?\d+)?)\s*([a-z][a-z0-9_-]*)\b/gi;
  return text.replace(pattern, (match, prefix, raw, suffix) => {
    const power = POWERS.get(suffix.toLowerCase());
    if (power === undefined) {
      // An incomplete magnitude must not be silently read as its coefficient.
      if (/^(?:thousand|million|billion|trillion)/i.test(suffix)) throw invalid();
      return match;
    }
    if (raw.length > 64 || !/^\d+(?:\.\d+)?$/.test(raw.replace(/,/g, ''))) throw invalid();
    const [whole, fraction = ''] = raw.split('.');
    if (whole.includes(',') && !/^\d{1,3}(,\d{3})+$/.test(whole)) throw invalid();
    const digits = BigInt(whole.replace(/,/g, '') + fraction);
    const divisor = 10n ** BigInt(fraction.length);
    const scaled = digits * 10n ** BigInt(power);
    if (scaled % divisor !== 0n || scaled / divisor > 1000000000000n) throw invalid();
    return prefix + (scaled / divisor).toString();
  });
}
