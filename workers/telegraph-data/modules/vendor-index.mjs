// Compact derived indexes: numeric row/alias references, no per-name token Sets.
export function normalizeName(name) {
  return String(name || '').normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
}
export function buildIndex(rows) {
  // Live lists already occupy memory alongside the immutable bundled fallback.
  // Keep postings/references in packed buffers instead of thousands of small
  // arrays plus sorted copies. Imported JSON snapshot indexes still use v1.
  const count = rows.reduce((n, r) => n + 1 + r[4].length, 0);
  if (count > 500_000) throw new Error('Sanctions name index exceeds bound');
  const refs = new Int32Array(count * 3), nameNext = new Int32Array(count);
  nameNext.fill(-1);
  const names = new Map(), tokens = new Map(), normalized = new Array(count);
  let id = 0, capacity = 0;
  for (let ri = 0; ri < rows.length; ri++) {
    const r = rows[ri];
    for (let ai = -1; ai < r[4].length; ai++) {
      const n = normalizeName(ai < 0 ? r[1] : r[4][ai][1]);
      const size = new Set(n.split(' ')).size;
      refs[id * 3] = ri; refs[id * 3 + 1] = ai; refs[id * 3 + 2] = size;
      normalized[id] = n; capacity += size;
      nameNext[id] = names.get(n) ?? -1;
      names.set(n, id++);
    }
  }
  if (capacity > 4_000_000) throw new Error('Sanctions token index exceeds bound');
  const tokenEntry = new Uint32Array(capacity), tokenNext = new Int32Array(capacity);
  let at = 0;
  for (let i = 0; i < count; i++) {
    for (const t of new Set(normalized[i].split(' '))) {
      tokenEntry[at] = i;
      tokenNext[at] = tokens.get(t) ?? -1;
      tokens.set(t, at++);
    }
  }
  return {format:'linked-v1', refs, names, nameNext, tokens, tokenEntry, tokenNext};
}
export function lookup(table, key) {
  let lo = 0, hi = table.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1, value = table[mid][0];
    if (value < key) lo = mid + 1; else hi = mid;
  }
  return lo < table.length && table[lo][0] === key ? table[lo][1] : [];
}
export function candidates(query, data, index) {
  const packed = index.format === 'linked-v1';
  const postings = (key, isName) => {
    if (!packed) return lookup(isName ? index.names : index.tokens, key);
    const found = [], table = isName ? index.names : index.tokens;
    const next = isName ? index.nameNext : index.tokenNext;
    for (let i = table.get(key) ?? -1; i !== -1; i = next[i]) {
      found.push(isName ? i : index.tokenEntry[i]);
    }
    // Match the historical source/insertion order, including first-alias choice.
    return found.reverse();
  };
  const exact = postings(query, true), qt = new Set(query.split(' '));
  const possible = [];
  if (!exact.length && qt.size >= 2) {
    const overlaps = new Map();
    for (const t of qt) for (const id of postings(t, false)) overlaps.set(id, (overlaps.get(id) || 0) + 1);
    for (const [id, shared] of overlaps) {
      const size = packed ? index.refs[id * 3 + 2] : index.entries[id][2];
      if (shared >= 2 && shared / Math.max(qt.size, size) >= .75) possible.push(id);
    }
  }
  const seen = new Set(), matches = [];
  for (const id of exact.length ? exact : possible) {
    const ri = packed ? index.refs[id * 3] : index.entries[id][0];
    const ai = packed ? index.refs[id * 3 + 1] : index.entries[id][1], r = data.rows[ri];
    if (seen.has(r[0])) continue;
    seen.add(r[0]);
    const a = ai < 0 ? null : r[4][ai];
    matches.push({id:r[0], name:r[1], matched_name:a ? a[1] : r[1], alias_id:a ? a[0] : null,
      alias_type:a ? a[2] : null, match_kind:exact.length ? a ? 'exact_alias' : 'exact_primary' : 'possible_token_overlap',
      type:r[2], program:r[3]});
  }
  return {exact:exact.length > 0, possible:!exact.length && possible.length > 0, matches};
}
