// Restore explicit transport/authority defanging without changing resource identity.
export function refangUrl(value) {
  return String(value).replace(/\b(?:hxxps?|https?)(?::|\[:\])\/\/[^\s"'<>]+/i, token => {
    const scheme = token.replace(/^(hxxps?|https?)(?::|\[:\])\/\//i,
      (_, name) => name.toLowerCase().replace('xx','tt') + '://');
    return scheme.replace(/^(https?:\/\/)([^/\s?#]+)/i,
      (_, prefix, host) => prefix + host.replace(/\[\.\]|\(\.\)/g,'.'));
  });
}
