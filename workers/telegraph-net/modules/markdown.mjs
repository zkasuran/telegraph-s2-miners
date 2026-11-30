// Source-grounded Markdown structure, using the MIT-licensed Marked lexer.
// Parsing only: no HTML rendering, evaluation, fetched links or generated facts.
import { Lexer } from './marked.mjs';

export function markdownDocument(raw, media, decode, htmlText) {
  if (/text\/html|xml|json|csv|tab-separated-values/i.test(media) || /<(?:!doctype\s+html|html|head|body)(?:\s|>)/i.test(raw)) return null;
  // Do not classify ordinary prose or literal key:value records as Markdown.
  if (!/(?:^|\n) {0,3}(?:#{1,6}(?:\s|$)|`{3,}|~{3,}|[^\n]+\n {0,3}(?:=+|-+)\s*(?:\n|$))/.test(raw)) return null;
  const tokens = Lexer.lex(raw, { gfm: true });
  const collections = { headings: [], pre: [], paragraphs: [] };
  for (let level = 1; level <= 6; level++) collections['h'+level] = [];
  let visited = 0;
  function inline(items, depth = 0) {
    if (depth > 64) throw new Error('Markdown nesting limit exceeded');
    return (items || []).map(t => {
      if (++visited > 100000) throw new Error('Markdown structural limit exceeded');
      if (t.type === 'codespan') return t.text;
      if (t.type === 'br') return '\n';
      if (t.type === 'html') return htmlText(t.text || t.raw);
      if (t.tokens) return inline(t.tokens, depth+1);
      return decode(t.text || '');
    }).join('');
  }
  function blocks(items, depth = 0, path = 'markdown') {
    if (depth > 64) throw new Error('Markdown nesting limit exceeded');
    const text = [];
    for (let index = 0; index < items.length; index++) {
      if (++visited > 100000) throw new Error('Markdown structural limit exceeded');
      const t = items[index], location = `${path}.${index}`;
      if (t.type === 'heading') {
        const value = inline(t.tokens).replace(/\s+/g, ' ').trim();
        const match = { value, path:location, quote:t.raw };
        collections.headings.push(match); collections['h'+t.depth].push(match); text.push(value);
      } else if (t.type === 'code') {
        const match = { value:t.text, path:location, quote:t.raw };
        collections.pre.push(match); text.push(t.text);
      } else if (t.type === 'paragraph' || t.type === 'text') {
        const value = inline(t.tokens || [t]);
        if (t.type === 'paragraph') collections.paragraphs.push({ value, path:location, quote:t.raw });
        text.push(value);
      } else if (t.type === 'blockquote') text.push(blocks(t.tokens, depth+1, location));
      else if (t.type === 'list') {
        for (let i = 0; i < t.items.length; i++) text.push(blocks(t.items[i].tokens, depth+1, `${location}.items.${i}`));
      } else if (t.type === 'html') text.push(htmlText(t.text || t.raw));
      else if (t.type === 'table') {
        text.push(t.header.map(c => inline(c.tokens)).join('\t'));
        for (const row of t.rows) text.push(row.map(c => inline(c.tokens)).join('\t'));
      }
    }
    return text.filter(Boolean).join('\n\n');
  }
  const text = blocks(tokens);
  if (!collections.headings.length && !collections.pre.length) return null;
  // A unique explicit level-one heading is a title, including Setext syntax.
  // Multiple level-one headings do not justify choosing an arbitrary title.
  const title = collections.h1.length === 1 ? collections.h1[0].value : '';
  return { text, title, metadata:{}, format:'markdown', markdown:{
    field(field) {
      const m = field.toLowerCase().trim().match(/^(h[1-6]|headings|pre|paragraphs)(?:\.(0|[1-9]\d*))?$/);
      if (!m) return null;
      const matches = collections[m[1]];
      if (m[2] !== undefined) return matches[Number(m[2])] || null;
      return { value:matches.map(v => v.value), path:`markdown.${m[1]}`, matches };
    }
  }};
}
