// Exact, bounded paths within literal document collections. No inferred values.
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const blocked = key => ['__proto__', 'constructor', 'prototype'].includes(key);

export function collectionSelection(matches, suffix, collectionPath) {
  if (!suffix) return { value: matches.map(match => match.value), path: collectionPath, matches };
  const dotted = suffix.replace(/\[(\*|0|[1-9]\d*)?\]/g, (_, index) => '.' + (index || '*'));
  if (!dotted.startsWith('.')) return null;
  const parts = dotted.slice(1).split('.');
  if (parts.length > 64 || parts.some(key => !key || blocked(key) || /[\[\]]/.test(key))) return null;
  let visited = 0, expanded = false;
  function select(value, index, path) {
    if (++visited > 50000) throw new Error('Collection path visit limit exceeded');
    if (index === parts.length) return [{ value, path }];
    const key = parts[index];
    if (key === '*') {
      if (!value || typeof value !== 'object') return [{ value: null, path }];
      expanded = true;
      return Object.entries(value).filter(([k]) => !blocked(k)).flatMap(([k, v]) => select(v, index + 1, path + '.' + k));
    }
    if (Array.isArray(value) && !/^(?:0|[1-9]\d*)$/.test(key)) return [];
    if (!value || typeof value !== 'object' || !own(value, key)) return expanded ? [{ value: null, path: path + '.' + key }] : [];
    return select(value[key], index + 1, path + '.' + key);
  }
  // The first component chooses a source record, so its node path remains the
  // evidence location instead of inventing a new document-node numbering.
  const first = parts[0];
  let selected;
  if (first === '*') {
    expanded = true;
    selected = matches.flatMap(match => select(match.value, 1, match.path));
  } else {
    if (!/^(?:0|[1-9]\d*)$/.test(first) || !own(matches, first)) return null;
    const match = matches[Number(first)];
    if (parts.length === 1) return match;
    selected = select(match.value, 1, match.path);
  }
  if (expanded) return { value: selected.map(match => match.value), path: collectionPath + dotted, matches: selected };
  return selected.length === 1 ? selected[0] : null;
}
