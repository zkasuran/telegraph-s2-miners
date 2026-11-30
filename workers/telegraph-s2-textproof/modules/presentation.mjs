// Lossless presentation-only decoding. No claims, author names, source lines,
// embedded quotations, language-labelled code, or trailing prose are discarded.
export function presentationPassage(value) {
  const lines = value.replace(/\r\n?/g, '\n').split('\n');
  if (lines.length && lines.every(line => /^ {0,3}>[\t ]?/.test(line))) {
    const text = lines.map(line => line.replace(/^ {0,3}>[\t ]?/, '')).join('\n');
    return text.trim() ? { text, presentation: 'Markdown blockquote' } : null;
  }
  if (lines.length < 3) return null;
  const opening = lines[0].match(/^ {0,3}(`{3,}|~{3,})(?:text|plaintext)?[\t ]*$/i);
  if (!opening) return null;
  const marker = opening[1][0];
  const closing = lines.at(-1).match(/^ {0,3}(`{3,}|~{3,})[\t ]*$/);
  if (!closing || closing[1][0] !== marker || closing[1].length < opening[1].length) return null;
  const body = lines.slice(1, -1);
  // A possible interior closing delimiter makes the scope ambiguous. Never join
  // multiple marked blocks or silently remove text between them.
  if (body.some(line => {
    const delimiter = line.match(/^ {0,3}(`{3,}|~{3,})[\t ]*$/);
    return delimiter && delimiter[1][0] === marker && delimiter[1].length >= opening[1].length;
  })) return null;
  const text = body.join('\n');
  return text.trim() ? { text, presentation: 'Markdown plain-text fence' } : null;
}

export function presentationReason(input) {
  return `${input.presentation} presentation delimiters were removed; every enclosed text line was retained for complete-passage verification.`;
}
