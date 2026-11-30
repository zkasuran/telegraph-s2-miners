// Complete ASCII/Unicode domain identity, with explicit separator defanging.
// Never extract a valid-looking substring from an invalid hostname, or visit the IOC.
export function unicodeDomainInput(raw) {
  const original = String(raw || '').trim();
  // Refang separators before splitting quoted/parenthesized prose into tokens.
  const value = original.replace(/\[\.\]|\(\.\)/g, '.');
  const tokens = value.match(/[^\s"'`<>()[\]{};,!]+/gu) || [];
  const candidates = tokens.map(value => value.replace(/[\u3002\uff0e\uff61]/g, '.').replace(/\?$/, '').replace(/\.$/, ''))
    .filter(value => value.includes('.'));
  if (!candidates.some(value => /[^\d.]/.test(value))) return null;
  const domains = [];
  for (const candidate of candidates) {
    // An IPv4 address or decimal number isn't a domain token.
    if (!/[^\d.]/.test(candidate)) continue;
    try {
      if (candidate.includes('\\')) throw Error('Backslash is not a hostname separator');
      if (candidate.split('.').some(label=>!label || label.startsWith('-') || label.endsWith('-'))) throw Error('Invalid label boundary');
      const parsed = new URL('http://' + candidate);
      const host = parsed.hostname.toLowerCase();
      if (parsed.username || parsed.password || parsed.port || parsed.pathname !== '/' || parsed.search || parsed.hash ||
          host.length > 253 || !host.includes('.') ||
          !host.split('.').every(label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(label))) {
        throw Error('Invalid complete domain');
      }
      domains.push(host);
    } catch {
      return {kind:'unknown', value:original, input_error:'Invalid complete domain; no hostname fragment was checked.'};
    }
  }
  const distinct = [...new Set(domains)];
  if (distinct.length !== 1) return {kind:'unknown', value:original,
    input_error:'More than one distinct domain was supplied; no combined verdict is asserted.'};
  return {kind:'domain', value:distinct[0], submitted_indicator:original,
    input_normalization:'Restored explicit [.] or (.) domain separators and normalized the complete domain to ASCII IDNA/Punycode using the platform URL implementation; no substring was substituted.'};
}
