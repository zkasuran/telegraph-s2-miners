import { classify } from './threat-v2.mjs';
import { normalizeInput } from './threat-v5.mjs';
import { threatV10 } from './threat-v10.mjs';

// RFC 3986 §§6.2.2.1, 6.2.3. Only ASCII DNS authority case and the
// scheme's explicit default port are normalized. Resource bytes are retained.
export function canonicalHttpAuthority(token) {
  const match = String(token).match(/^(https?):\/\/([^/?#]+)([\s\S]*)$/i);
  if (!match) return token;
  const [, scheme, authority, resource] = match;
  // Do not turn credentials, percent-encoded hosts, IPv6, backslashes or
  // invalid authorities into an exact publisher URL observation.
  const hostPort = authority.match(/^([a-z\d.-]+)(?::(\d+))?$/i);
  if (!hostPort) return token;
  const [, host, port] = hostPort;
  if (!host.split('.').every(label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)) ||
      host.length > 253 || port && Number(port) > 65535 || /[\\\x00-\x20\x7f]/.test(resource)) return token;
  const lowerScheme = scheme.toLowerCase();
  const defaultPort = lowerScheme === 'https' ? 443 : 80;
  return lowerScheme + '://' + host.toLowerCase() +
    (port && Number(port) !== defaultPort ? ':' + port : '') + resource;
}

export async function threatV11(raw, deps) {
  const value = normalizeInput(raw), c = classify(value);
  if (c.kind !== 'url') return threatV10(raw, deps);
  // Preserve the previous multiple-URL abstention before replacing one token.
  const tokens = [...new Set(value.match(/\bhttps?:\/\/[^\s"'<>]+/gi) || [])];
  if (tokens.length !== 1) return threatV10(raw, deps);
  const canonical = canonicalHttpAuthority(c.value);
  if (canonical === c.value) return threatV10(raw, deps);
  const answer = await threatV10(value.replace(c.value, canonical), deps);
  return {...answer, submitted_indicator:String(raw || '').trim(),
    input_normalization:'Removed complete paired quoting and explicit URL scheme/host defanging where supplied; normalized ASCII DNS host case and explicit default HTTP(S) port only. URL path, query and fragment bytes were preserved.',
    url_normalization:{standard:'RFC 3986 sections 6.2.2.1 and 6.2.3',
      submitted_url:c.value, canonical_url:canonical,
      resource_bytes_preserved:true, indicator_endpoint_contacted:false}};
}
