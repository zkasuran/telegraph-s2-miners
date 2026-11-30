// Supply-only numeric selectors. IDs come from the existing network registry,
// then every observation verifies eth_chainId() on both public RPC services.
const marker = /\b(?:chain[\s_-]*id|eip[\s_-]*155)\s*[:=#]?\s*([^\s;!?]+)/gi;

export function supplyIdChain(value, config, fail) {
  const raw = String(value).trim().replace(/^eip[\s_-]*155\s*:/i, '');
  if (!/^(?:[0-9]+|0x[0-9a-f]+)$/i.test(raw)) throw fail('Chain ID must be a nonnegative decimal or hexadecimal integer.');
  const id = BigInt(raw);
  const chain = Object.keys(config).find(name => BigInt(config[name].id) === id);
  if (!chain) throw fail('Unsupported chain ID: ' + value + '; no default-chain supply is substituted.');
  return chain;
}

export function supplyIdHints(text, config, fail) {
  const found = [];
  // Consume the entire labelled value, rather than a valid numeric prefix of
  // an invalid ID (8453abc, 8453.5, -8453). Only prose punctuation is removed.
  const remaining = String(text).replace(marker, (whole, value) => {
    found.push(supplyIdChain(value.replace(/[),.]$/, ''), config, fail));
    return ' ';
  });
  return {found, remaining};
}

export function supplyWithoutIdLabels(text) {
  // A hex chain ID is a selector, not a malformed token contract. The chain
  // selection pass has already validated it before identity is parsed.
  return String(text).replace(marker, ' ');
}
