// Native ETH requests must never silently reinterpret another network as Ethereum.
// Explicit chain/network values are a closed set of Ethereum-mainnet aliases.
const MAINNET = new Set(['ethereum', 'eth', 'ether', 'mainnet', 'l1',
  'ethereum mainnet', 'ethereum main net', 'eth mainnet']);
const wrongChain = () => Object.assign(new Error('The canonical ETH balance metric is on Ethereum mainnet; supply one unambiguous Ethereum-mainnet chain selector.'), {status: 400});

export function assertNativeEthereumChain(query, texts) {
  for (const field of ['chain', 'network']) {
    for (const raw of query.getAll(field)) {
      const normalized = raw.trim().toLowerCase().replace(/[_+\s-]+/g, ' ');
      if (!MAINNET.has(normalized)) throw wrongChain();
    }
  }
  // Positive network phrases only: a comparison mentioning another chain does
  // not by itself change the requested subject. Existing EVM checks still apply.
  const unsupported = /\b(?:on|from|for)\s+(?:the\s+)?(?:bnb(?:\s+(?:smart\s+)?chain)?|binance(?:\s+smart\s+chain)?|bitcoin|btc|solana|sol|avalanche|avax|fantom|tron|base)\b/i;
  if (texts.some(text => unsupported.test(text))) throw wrongChain();
}
