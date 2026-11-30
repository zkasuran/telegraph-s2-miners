// Literal BibTeX records. Strip syntax delimiters, not source TeX or name spelling.
// No macro expansion, cross-reference inheritance, inferred dates or author labels.
export function bibtexDocument(raw, media = '') {
  const explicit = /(?:application|text)\/(?:x-)?bibtex\b/i.test(media);
  if (!explicit && !/^\s*@[A-Za-z]+\s*[{(]/.test(raw)) return null;
  let i = 0, tokens = 0;
  const entries = [], ids = new Set();
  const fail = reason => { throw new Error('BibTeX: ' + reason); };
  function space() {
    while (i < raw.length) {
      if (/\s/.test(raw[i])) i++;
      else if (raw[i] === '%') { while (i < raw.length && raw[i] !== '\n') i++; }
      else break;
    }
    if (++tokens > 50000) fail('structural limit exceeded');
  }
  function enclosed(open, close) {
    const start = ++i;
    let depth = 1;
    while (i < raw.length) {
      const c = raw[i++];
      if (c === '\\') { if (i < raw.length) i++; continue; }
      if (c === open && ++depth > 64) fail('nesting limit exceeded');
      if (c === close && --depth === 0) return raw.slice(start, i - 1);
    }
    fail('unclosed delimiter');
  }
  function literal() {
    space();
    if (raw[i] === '{') return enclosed('{', '}');
    if (raw[i] === '"') {
      const start = ++i;
      let depth = 0;
      while (i < raw.length) {
        const c = raw[i++];
        if (c === '\\') { if (i < raw.length) i++; continue; }
        if (c === '{' && ++depth > 64) fail('nesting limit exceeded');
        if (c === '}' && --depth < 0) fail('unbalanced quoted braces');
        if (c === '"' && !depth) return raw.slice(start, i - 1);
      }
      fail('unclosed quote');
    }
    // Bare literal tokens (including exporter month spellings) remain verbatim.
    const token = raw.slice(i).match(/^[^\s,#{}()"=]+/)?.[0];
    if (!token) fail('missing field value');
    i += token.length;
    return token;
  }
  space();
  while (i < raw.length) {
    const header = raw.slice(i).match(/^@([A-Za-z]+)\s*([{(])/);
    if (!header) fail('expected entry');
    const type = header[1], open = header[2], close = open === '{' ? '}' : ')';
    i += header[0].length;
    if (/^(?:string|preamble)$/i.test(type)) fail('macro directives are unsupported');
    if (/^comment$/i.test(type)) {
      i--;
      enclosed(open, close);
      space();
      continue;
    }
    space();
    const id = raw.slice(i).match(/^[^\s,{}()]+/)?.[0];
    if (!id || ids.has(id)) fail('missing or duplicate citation key');
    i += id.length;
    ids.add(id);
    space();
    if (raw[i++] !== ',') fail('expected citation-key separator');
    const entry = { _type: type, _key: id }, names = new Set(['_type', '_key']);
    space();
    while (raw[i] !== close) {
      const name = raw.slice(i).match(/^[A-Za-z_][A-Za-z0-9_:.+-]*/)?.[0];
      if (!name || names.has(name.toLowerCase()) || ['__proto__', 'constructor', 'prototype'].includes(name.toLowerCase())) fail('missing, duplicate or unsafe field name');
      names.add(name.toLowerCase());
      i += name.length;
      space();
      if (raw[i++] !== '=') fail('expected field assignment');
      entry[name] = literal();
      space();
      if (raw[i] === '#') fail('string concatenation is unsupported');
      if (raw[i] === ',') { i++; space(); }
      else if (raw[i] !== close) fail('expected field separator');
    }
    i++;
    entries.push(entry);
    if (entries.length > 4096) fail('entry count limit exceeded');
    space();
  }
  if (!entries.length) fail('no bibliographic entries');
  const root = entries.length === 1 ? entries[0] : entries;
  const titleKey = entries.length === 1 ? Object.keys(root).find(k => k.toLowerCase() === 'title') : null;
  return { text: raw, title: titleKey ? root[titleKey] : '', metadata: {},
    root, object: root, format: 'bibtex' };
}
