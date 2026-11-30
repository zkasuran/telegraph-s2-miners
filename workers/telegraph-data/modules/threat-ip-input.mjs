// Complete IP tokens only. Separator defanging does not authorize substring
// extraction from a domain, URL, service endpoint or malformed numeric token.
export function completeIPInput(raw, ipv4, ipv6) {
  const original = String(raw || '').trim();
  const value = original.replace(/\[\.\]|\(\.\)/g, '.');
  const tokens = value.match(/[^\s"'`<>(),;!?{}]+/gu) || [];
  const addresses = new Map();
  const unknown = message => ({kind:'unknown', value:original, input_error:message});
  for (const token of tokens) {
    let candidate = token.replace(/\.$/, '');
    if (candidate.startsWith('[') && candidate.endsWith(']')) candidate = candidate.slice(1, -1);
    const v4 = ipv4(candidate), v6 = ipv6(candidate);
    // ipv6() accepts bracketed inputs; require complete paired brackets here.
    if ((candidate.includes('[') || candidate.includes(']')) && /[\d:]/.test(candidate)) {
      return unknown('Invalid complete IP token or bracketed service endpoint; no address fragment was checked.');
    }
    if (v4 !== null || v6 !== null) {
      const key = (v4 !== null ? 'v4:' : 'v6:') + String(v4 ?? v6);
      if (!addresses.has(key)) addresses.set(key, candidate.toLowerCase());
      continue;
    }
    if ((/^[\d.]+$/.test(candidate) && (candidate.match(/\./g) || []).length >= 3) ||
        (/^[\da-f:.]+$/i.test(candidate) && candidate.split(':').length >= 3) ||
        /^\d+(?:\.\d+){3}(?:[/:%@]|$)/.test(candidate)) {
      return unknown('Invalid complete IP token or non-host IP scope; submit one exact address. No address fragment was checked.');
    }
  }
  if (!addresses.size) return null;
  if (addresses.size > 1) return unknown('More than one distinct IP address was supplied; no combined verdict is asserted.');
  const address = addresses.values().next().value;
  return {kind:'ip', value:address,
    ...(original !== address ? {submitted_indicator:original,
      input_normalization:'Restored explicit [.] or (.) separators and selected one complete validated IP token; equivalent IPv6 renderings are deduplicated by address value. No address fragment was substituted.'} : {})};
}
