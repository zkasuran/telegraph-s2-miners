// Keep an explicit legal suffix as an identity constraint. Abbreviations are
// equivalent only within one class; an unsuffixed short name may be a hint.
// Counts and CIKs still require verification against live source metadata.
export function issuerName(value) {
  const literal = value.normalize('NFKC').toLowerCase().replace(/&/g, ' and ')
    .replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  const suffix = /\s+(public limited company|p l c|plc|incorporated|inc|corporation|corp|company|co|limited|ltd)$/.exec(literal);
  const classes = {incorporated: 'inc', inc: 'inc', corporation: 'corp', corp: 'corp',
    company: 'co', co: 'co', limited: 'ltd', ltd: 'ltd', plc: 'plc',
    'p l c': 'plc', 'public limited company': 'plc'};
  const stem = suffix ? literal.slice(0, suffix.index).trim() : literal;
  const legalClass = suffix ? classes[suffix[1]] : null;
  return {literal, stem, legalClass, key: stem + (legalClass ? ' ' + legalClass : '')};
}

export function issuerNameMatches(actual, requested) {
  const a = issuerName(actual), q = issuerName(requested);
  return a.key === q.key || (!q.legalClass && a.stem === q.key);
}
