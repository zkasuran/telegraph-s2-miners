// Parse redundant service labels only when BOTH identifiers select the same
// existing public monitor. No new service, source, scope or measurement inferred.
export function selectService(value, services) {
  if (typeof value !== 'string' || value.length > 256) return null;
  const text = value.trim().toLowerCase().replace(/\s+/g, ' ');
  const direct = text.replace(/\/$/, '');
  const slugs = Object.keys(services);
  const exact = slugs.find(slug => services[slug].aliases.includes(direct));
  if (exact) return exact;

  // Canonical service strings often carry the exact URL next to the name, in
  // parentheses or as a Markdown link. Accept a single HTTPS origin only.
  const plain = /^(.+?) (https:\/\/[^\s/()]+\/?)$/.exec(text);
  const parenthesized = /^(.+?) \((https:\/\/[^\s/()]+\/?)\)$/.exec(text);
  const markdown = /^\[([^\[\]]+)\]\((https:\/\/[^\s/()]+\/?)\)$/.exec(text);
  const match = plain || parenthesized || markdown;
  if (!match) return null;
  const [, label, url] = match;
  const origin = url.replace(/\/$/, '');
  const found = slugs.filter(slug => services[slug].url === origin
    && services[slug].aliases.includes(label.trim()));
  return found.length === 1 ? found[0] : null;
}
