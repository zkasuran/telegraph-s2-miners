// Shared declarative-refresh parsing from WHATWG HTML. No script execution.
// https://html.spec.whatwg.org/multipage/semantics.html#shared-declarative-refresh-steps
export function parseRefresh(input, documentUrl, baseUrl = documentUrl, mechanism = 'HTML meta refresh') {
  if (typeof input !== 'string' || !input) return null;
  let p = 0;
  const space = c => c !== undefined && /^[\t\n\f\r ]$/.test(c);
  const skip = () => { while (space(input[p])) p++; };
  skip();
  const start = p;
  while (p < input.length && /[0-9]/.test(input[p])) p++;
  if (p === start && input[p] !== '.') return null;
  const delay = p === start ? 0 : Number(input.slice(start, p));
  if (!Number.isSafeInteger(delay)) return null; // Bounded scanner cannot represent this delay.
  while (p < input.length && /[0-9.]/.test(input[p])) p++;
  if (p < input.length) {
    if (input[p] !== ';' && input[p] !== ',' && !space(input[p])) return null;
    skip();
    if (input[p] === ';' || input[p] === ',') p++;
    skip();
  }
  let url = documentUrl;
  if (p < input.length) {
    let value = input.slice(p);
    const prefix = input.slice(p).match(/^url[\t\n\f\r ]*=[\t\n\f\r ]*/i);
    if (prefix) p += prefix[0].length;
    // If the optional URL= prefix fails, parse the original substring unchanged.
    // Quotes also apply to destinations supplied without that prefix.
    const quote = input[p] === '"' || input[p] === "'" ? input[p++] : '';
    value = input.slice(p);
    if (quote && value.includes(quote)) value = value.slice(0, value.indexOf(quote));
    try { url = new URL(value, baseUrl).href; } catch { return null; }
    if (new URL(url).protocol === 'javascript:') return null;
  }
  return {url, delay_seconds: delay, mechanism};
}
