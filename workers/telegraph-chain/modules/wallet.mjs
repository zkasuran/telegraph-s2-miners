// Live, public chain state. No answers, balances or account labels are precomputed.
import { walletQuestionText, walletJsonSummary } from './wallet-format.mjs';
const UA = "zkasuran-chainwire-wallet/5.0 (Telegraph Season II; read-only RPC)";
const CHAINS = {
  // Tenderly rate limits and PublicNode timeouts removed corroboration in live
  // USDC requests. dRPC independently matched the same canonical-hash native
  // and ERC-20 state; preserve the previous operators and their backoff.
  ethereum: { id: 1, symbol: "ETH", explorer: "https://etherscan.io", rpcs: ["https://eth-mainnet.public.blastapi.io", "https://eth.drpc.org", "https://gateway.tenderly.co/public/mainnet", "https://ethereum-rpc.publicnode.com", "https://rpc.flashbots.net"] },
  // Cloudflare observations show repeated Publicnode timeouts and official-RPC
  // 429s. Prefer the already-integrated Blast/Tenderly pair; every operator still
  // performs its own pinned-hash chain/state checks and remains a fallback.
  // Base's existing second sources intermittently lose corroboration. dRPC
  // independently matched Blast's exact canonical-hash balance/nonce/code.
  base: { id: 8453, symbol: "ETH", explorer: "https://basescan.org", rpcs: ["https://base-mainnet.public.blastapi.io", "https://base.drpc.org", "https://gateway.tenderly.co/public/base", "https://base-rpc.publicnode.com", "https://mainnet.base.org"] },
  // Live wallet observations show Publicnode timeout / official HTTP429 before
  // this already-configured healthy pair. Preserve every fallback and backoff;
  // each operator still independently validates the same canonical hash/state.
  // Meow independently matched Blast's EIP-1898 canonical-hash ERC-20 state.
  // Prefer the available pair; retain existing operators and their cooldowns.
   // g44: existing public fallbacks were rate-limited in paired live checks.
   // dRPC independently matched pinned canonical-hash balance, nonce and code;
   // keep every previous operator and disclose unavailable historical state.
   arbitrum: { id: 42161, symbol: "ETH", explorer: "https://arbiscan.io", rpcs: ["https://arbitrum-one.public.blastapi.io", "https://arbitrum.drpc.org", "https://arbitrum.meowrpc.com", "https://gateway.tenderly.co/public/arbitrum", "https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"] },
   optimism: { id: 10, symbol: "ETH", explorer: "https://optimistic.etherscan.io", rpcs: ["https://optimism-rpc.publicnode.com", "https://optimism.drpc.org", "https://mainnet.optimism.io", "https://gateway.tenderly.co/public/optimism"] },
  polygon: { id: 137, symbol: "POL", explorer: "https://polygonscan.com", rpcs: ["https://polygon-bor-rpc.publicnode.com", "https://gateway.tenderly.co/public/polygon"] },
  sepolia: { id: 11155111, symbol: "ETH", explorer: "https://sepolia.etherscan.io", rpcs: ["https://ethereum-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/sepolia"] },
  "base-sepolia": { id: 84532, symbol: "ETH", explorer: "https://sepolia.basescan.org", rpcs: ["https://base-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/base-sepolia"] },
  // MIT chain metadata and official RPC documentation; both operators checked
  // for chain ID and EIP-1898 canonical-hash state. No token aliases inferred.
  bsc: { id: 56, symbol: "BNB", explorer: "https://bscscan.com", rpcs: ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"] },
  avalanche: { id: 43114, symbol: "AVAX", explorer: "https://snowscan.xyz", rpcs: ["https://avalanche-c-chain-rpc.publicnode.com", "https://api.avax.network/ext/bc/C/rpc"] },
  gnosis: { id: 100, symbol: "XDAI", explorer: "https://gnosisscan.io", rpcs: ["https://gnosis-rpc.publicnode.com", "https://rpc.gnosischain.com"] },
  scroll: { id: 534352, symbol: "ETH", explorer: "https://scrollscan.com", rpcs: ["https://scroll-rpc.publicnode.com", "https://rpc.scroll.io"] },
  // IDs, currencies and public interfaces independently checked against the
  // MIT ethereum-lists/viem metadata and two operators at one canonical hash.
  // For Mantle/Celo, choose the official head first: the public mirror can be
  // ahead of the official endpoint, which cannot corroborate a future header.
  linea: { id: 59144, symbol: "ETH", explorer: "https://lineascan.build", rpcs: ["https://linea-rpc.publicnode.com", "https://rpc.linea.build"] },
  mantle: { id: 5000, symbol: "MNT", explorer: "https://mantlescan.xyz", rpcs: ["https://rpc.mantle.xyz", "https://mantle-rpc.publicnode.com"] },
  celo: { id: 42220, symbol: "CELO", explorer: "https://celoscan.io", rpcs: ["https://forno.celo.org", "https://celo-rpc.publicnode.com"] },
  sonic: { id: 146, symbol: "S", explorer: "https://sonicscan.org", rpcs: ["https://sonic-rpc.publicnode.com", "https://rpc.soniclabs.com"] },
   // The official RPC lagged the public mirror's chosen latest header in live
   // controls. Select the official head first; both still validate the same hash.
   unichain: { id: 130, symbol: "ETH", explorer: "https://uniscan.xyz", rpcs: ["https://mainnet.unichain.org", "https://unichain-rpc.publicnode.com"] },
  // MIT viem/ethereum-lists metadata independently identifies Era (not Lite or
  // a testnet). These two operators matched native state at a canonical hash.
  zksync: { id: 324, symbol: "ETH", explorer: "https://explorer.zksync.io", rpcs: ["https://mainnet.era.zksync.io", "https://zksync.drpc.org"] }
};
const CHAIN_NAMES = { ethereum: "Ethereum mainnet", base: "Base mainnet", arbitrum: "Arbitrum One", optimism: "OP Mainnet", polygon: "Polygon PoS", sepolia: "Ethereum Sepolia testnet", "base-sepolia": "Base Sepolia testnet", bsc: "BNB Smart Chain mainnet", avalanche: "Avalanche C-Chain", gnosis: "Gnosis mainnet", scroll: "Scroll mainnet", linea: "Linea mainnet", mantle: "Mantle mainnet", celo: "Celo mainnet", sonic: "Sonic mainnet", unichain: "Unichain mainnet", zksync: "ZKsync Era mainnet" };
const ALIASES = {
  eth: "ethereum", ether: "ethereum", mainnet: "ethereum", "ethereum mainnet": "ethereum",
  "base mainnet": "base", basechain: "base", arb: "arbitrum", "arbitrum one": "arbitrum",
  op: "optimism", "op mainnet": "optimism", "optimism mainnet": "optimism",
  matic: "polygon", pol: "polygon", "polygon pos": "polygon", "polygon mainnet": "polygon",
  "base sepolia": "base-sepolia", basesepolia: "base-sepolia", "ethereum sepolia": "sepolia",
  bnb: "bsc", "bnb chain": "bsc", "bnb smart chain": "bsc", "binance smart chain": "bsc", "bsc mainnet": "bsc",
  avax: "avalanche", "avalanche c-chain": "avalanche", "avalanche c chain": "avalanche",
  "gnosis chain": "gnosis", "gnosis mainnet": "gnosis", "scroll mainnet": "scroll",
  "linea mainnet": "linea", "linea network": "linea", "mantle mainnet": "mantle", "mantle network": "mantle",
  "celo mainnet": "celo", "sonic mainnet": "sonic", "sonic network": "sonic", "unichain mainnet": "unichain",
  "zksync era": "zksync", "zksync-era": "zksync", "zksync mainnet": "zksync", "zksync era mainnet": "zksync"
};
// Symbol aliases are chain-specific, never inferred from another network.
// The four additional issuer-native USDC contracts below match Circle's public
// deployment table and two independent canonical-hash name/symbol/decimals reads.
export const TOKENS = {
  // cbBTC is NOT WBTC. Coinbase's public deployment table and Uniswap's
  // GPL-3.0 token list agree on these chain-local contracts; two RPC operators
  // independently matched code/name/symbol/decimals at each canonical hash.
  // Base UNI is likewise list-correlated and independently checked on Base.
  // Attribution/licence and raw source receipts: out/SOURCES.md in the audit.
  ethereum: { usdc: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", usdt: "0xdAC17F958D2ee523a2206206994597C13D831ec7", dai: "0x6B175474E89094C44Da98b954EedeAC495271d0F", weth: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", link: "0x514910771AF9Ca656af840dff83E8264EcF986CA", uni: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", wbtc: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", cbbtc: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf" },
  base: { usdc: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", weth: "0x4200000000000000000000000000000000000006", dai: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", cbbtc: "0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf", uni: "0xc3De830EA07524a0761646a6a4e4be0e114a3C83" },
  // LINK, UNI and WBTC identities are network-specific public contract facts,
  // located through Uniswap's GPL-3.0 token list (attribution in the audit card)
  // and independently checked for code/name/symbol/decimals at a canonical hash.
  arbitrum: { usdc: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", usdt: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", weth: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", dai: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", link: "0xf97f4df75117a78c1a5a0dbb814af92458539fb4", uni: "0xfa7f8980b0f1e64a2062791cc3b0871572f1f7f0", wbtc: "0x2f2a2543b76a4166549f7aab2e75bef0aefc5b0f" },
  optimism: { usdc: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", weth: "0x4200000000000000000000000000000000000006", dai: "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", link: "0x350a791bfc2c21f9ed5d10980dad2e2638ffa7f6", uni: "0x6fd9d7ad17242c41f7131d257212c54a0e816691", wbtc: "0x68f180fcce6836688e9084f035309e29bf0a2095" },
  polygon: { usdc: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", usdt: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", weth: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", dai: "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063" },
  avalanche: { usdc: "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E" },
  celo: { usdc: "0xcebA9300f2b948710d2653dD7B07f33A8B32118C" },
  sonic: { usdc: "0x29219dd400f2Bf60E5a23d13Be72B486D4038894" },
  unichain: { usdc: "0x078D782b760474a361dDA0AF3839290b0EF57AD6" },
  // Circle's issuer-native Era deployment; code/name/symbol/six decimals and
  // pinned balanceOf independently checked through the official RPC and dRPC.
  zksync: { usdc: "0x1d17cBcF0D6D143135aE902365D2E5e2A16538D4" }
};
const ADDR = /^0x[0-9a-f]{40}$/i;
// Existing contracts' names independently read via name()/symbol()/decimals()
// at a canonical hash on EACH network. Native names come from the MIT-licensed
// chain metadata, checked against chain IDs and official Ether documentation.
// Never infer a bridged contract or testnet from another network's asset name.
const ASSET_NAMES = {
   ethereum: { "ether": "ETH", "usd coin": "USDC", "tether usd": "USDT", "dai stablecoin": "DAI", "wrapped ether": "WETH", "chainlink token": "LINK", "uniswap": "UNI", "wrapped btc": "WBTC", "wrapped bitcoin": "WBTC", "coinbase wrapped btc": "cbBTC" },
  base: { "ether": "ETH", "usd coin": "USDC", "wrapped ether": "WETH", "dai stablecoin": "DAI", "coinbase wrapped btc": "cbBTC", "uniswap": "UNI" },
  // This existing contract's current name was read at one canonical hash from
  // two independent operators. Do not infer the same name on another chain.
   arbitrum: { "ether": "ETH", "usd coin": "USDC", "wrapped ether": "WETH", "dai stablecoin": "DAI", "usd₮0": "USDT", "chainlink token": "LINK", "uniswap": "UNI", "wrapped btc": "WBTC", "wrapped bitcoin": "WBTC" },
   optimism: { "ether": "ETH", "usd coin": "USDC", "wrapped ether": "WETH", "dai stablecoin": "DAI", "chainlink token": "LINK", "uniswap": "UNI", "wrapped btc": "WBTC", "wrapped bitcoin": "WBTC" },
  sepolia: { "ether": "ETH", "sepolia ether": "ETH" },
  "base-sepolia": { "ether": "ETH", "sepolia ether": "ETH" },
  scroll: { "ether": "ETH" },
  // Circle documents USD Coin as the USDC brand. On these four networks the
  // issuer-listed native contracts already in TOKENS were independently checked
  // for canonical-hash code/name/symbol/decimals; current name() returns USDC.
  // This brand alias never selects a bridged token or a contract on another chain.
  linea: { "ether": "ETH" }, unichain: { "ether": "ETH", "usd coin": "USDC" }, zksync: { "ether": "ETH", "usd coin": "USDC" },
   celo: { "usd coin": "USDC" }, sonic: { "usd coin": "USDC", "sonic": "S" },
   avalanche: { "usd coin": "USDC", "avalanche": "AVAX" }
};
// Trust Wallet's MIT asset metadata identifies the common WBTC brand name as
// Wrapped Bitcoin. Each mapping above selects only its already-verified local
// Wrapped BTC contract, not Bitcoin native state or a different bridged token.
// Longer full names precede Ether so Wrapped Ether remains an ERC-20 asset.
// Match the full cbBTC name before the WBTC suffix. On an unverified network
// the complete name must refuse; never silently degrade it to another token.
const ASSET_NAME_PATTERN = /\b(?:Coinbase\s+Wrapped\s+BTC|USD₮0|USD\s+Coin|Tether\s+USD|Dai\s+Stablecoin|Wrapped\s+Ether|ChainLink\s+Token|Uniswap|Wrapped\s+BTC|Wrapped\s+Bitcoin|Sepolia\s+Ether|Ether)\b/ig;
// Base units describe integer state, not the Base network or a token symbol.
// Keep a following "of SYMBOL" so denomination parsing cannot hide an asset
// conflict. The canonical balance field always remains in whole token units.
export function normalizeUnitText(text) {
  return String(text).replace(/\bin\s+(?:whole\s+)?(?:units\s+of\s+)?(?:gwei|wei)(?:\s+units)?\b/ig, "in whole token units")
    // A denomination before "balance", or in a quantity question, is a unit
    // rather than an ERC-20 symbol. Preserve all wallet/network/asset text.
    .replace(/\b(?:gwei|wei)(?:\s+units?)?\s+balance\b/ig, "balance in whole token units")
    .replace(/\b(how\s+(?:much|many)\s+)(?:gwei|wei)(?:\s+units?)?(\s+(?:does|do|is|are)\b)/ig, "$1units$2")
    .replace(/\b(?:raw\s+)?(?:base|smallest|atomic)\s+units\b|\braw\s+units\b/ig,
    (unit, offset, original) => /^\s+of\b/i.test(original.slice(offset + unit.length)) ? "units" : "whole token units");
}
export function normalizeAssetNames(text, chain) {
  const normalized = String(text).replace(ASSET_NAME_PATTERN, (name) => {
    const symbol = ASSET_NAMES[chain]?.[name.toLowerCase().replace(/\s+/g, " ")];
    if (!symbol) throw new InputError("This full token name is not verified on the requested network; supply the exact contract address");
    return symbol;
  });
  // These licensed native-currency names also name networks. Normalize only
  // explicit asset positions (or a complete structured token selector), leaving
  // "on Sonic" / "Avalanche C-Chain" intact for network validation. The two
  // public metadata sources agree on each name, chain ID, symbol and decimals.
  return normalized.replace(/\b(?:Avalanche|Sonic)\b/ig, (name, offset, original) => {
    const before = original.slice(0, offset), after = original.slice(offset + name.length);
    if (/\b(?:on|network|chain)\s+(?:the\s+)?$/i.test(before)
      || /^\s+(?:mainnet|network|chain|c[- ]chain)\b/i.test(after)) return name;
    const asset = original.trim().toLowerCase() === name.toLowerCase()
      || /^\s+(?:token\s+)?balance\b/i.test(after)
      || /\bbalance\b[^?.;\n]{0,240}?\bin\s+(?:whole\s+)?(?:units\s+of\s+)?$/i.test(before)
      || (/\bhow\s+(?:much|many)\s+(?:whole\s+)?$/i.test(before)
        && /^(?:\s+(?:coins?|tokens?|units?))?\s+(?:does|do|is|are)\b/i.test(after));
    if (!asset) return name;
    const symbol = ASSET_NAMES[chain]?.[name.toLowerCase()];
    if (!symbol) throw new InputError("This native-currency name is not verified on the requested network; request its own network or an exact token contract");
    return symbol;
  });
}
export function networkTextFor(text) {
  return normalizeUnitText(text).replace(ASSET_NAME_PATTERN, (name, offset, original) => {
    // Keep the legacy explicit network alias "on Ether", but do not treat an
    // Ether asset subject as a second Ethereum network on an ETH-denominated L2.
    if (/^Ether$/i.test(name) && /\b(?:on|network|chain)\s+$/i.test(original.slice(0, offset))) return name;
    if (/^Sepolia\s+Ether$/i.test(name) && /\b(?:Base|Ethereum)\s+$/i.test(original.slice(0, offset))) return "Sepolia ";
    return " ";
  });
}
const WORD = /(?:^|[^a-z0-9])(0x[0-9a-f]{40})(?![a-z0-9])/ig;
const ENS = /(?:^|[^a-z0-9.-])((?:[a-z0-9-]+\.)+eth)(?![a-z0-9.-])/i;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
class InputError extends Error {}
class ConflictError extends Error {}
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*" }
});

// Ethereum.org's denomination table and eth-utils independently define one
// gwei as 10^9 wei. These are display units for native ETH, never ERC-20 aliases.
// Inspect all question aliases so one cannot silently hide another denomination.
export function requestedUnit(q) {
  const texts = ["query", "question", "q", "prompt"].flatMap((key) => q.getAll(key));
  const units = texts.flatMap((text) => [...text.matchAll(/\bin\s+(?:whole\s+)?(?:units\s+of\s+)?(gwei|wei)(?:\s+units)?\b/ig)].map((m) => m[1].toLowerCase()));
  for (const text of texts) {
    units.push(...[...text.matchAll(/\b(gwei|wei)(?:\s+units?)?\s+balance\b/ig)].map((m) => m[1].toLowerCase()),
      ...[...text.matchAll(/\bhow\s+(?:much|many)\s+(gwei|wei)(?:\s+units?)?\s+(?:does|do|is|are)\b/ig)].map((m) => m[1].toLowerCase()));
    if (/\bin\s+(?:(?:raw\s+)?(?:base|smallest|atomic)|raw)\s+units\b/i.test(text)) units.push("base units");
    // Explicit multiple-unit lists are ambiguous for the single display field.
    if (/\b(?:wei|gwei)\s*(?:,|\/|and|or)\s*(?:wei|gwei)\b/i.test(text)) throw new InputError("Request one denomination: wei, gwei or base units");
    if (/\bin\s+(?:whole\s+)?(?:units\s+of\s+)?(?:gwei|wei)(?:\s+units)?\s+of\b/i.test(text)) throw new InputError("Wei and gwei denote native ETH; request its denomination without a second asset");
  }
  const unique = [...new Set(units)];
  if (unique.length > 1) throw new InputError("Conflicting requested denominations; request one unit");
  return unique[0] || null;
}

export function chainFor(raw, infer = false) {
  const text = String(raw || "").trim().toLowerCase().replace(/[_+]/g, " ");
  if (CHAINS[text]) return text;
  if (ALIASES[text]) return ALIASES[text];
  // Canonical supported IDs may arrive in decimal or Ethereum hex-quantity
  // form. Compare as integers, never infer a network from an unknown ID.
  const id = /^(?:eip155:)?(\d+|0x[0-9a-f]+)$/.exec(text)?.[1];
  const byId = id && Object.keys(CHAINS).find((chain) => BigInt(CHAINS[chain].id) === BigInt(id));
  if (byId) return byId;
  // Public network display names often include their native currency. Validate
  // the complete base name AND chain-local symbol, including legacy Polygon
  // MATIC; unknown/testnet names or mismatched currencies remain unsupported.
  // Network/native identity is independently checked against MIT chain metadata.
  const decorated = /^([^()[\]]+?)\s*(?:\(([a-z][a-z0-9]*)\)|\[([a-z][a-z0-9]*)\])$/.exec(text);
  if (decorated) {
    const chain = chainFor(decorated[1].trim());
    const symbol = decorated[2] || decorated[3];
    if (chain && (symbol === CHAINS[chain].symbol.toLowerCase() || (chain === "polygon" && symbol === "matic"))) return chain;
    if (!infer) return null;
  }
  if (!infer) return null;
  // Longer names first: Base Sepolia must never be mistaken for Base mainnet.
  for (const key of [...Object.keys(CHAINS), ...Object.keys(ALIASES)].sort((a, b) => b.length - a.length)) {
    const pattern = new RegExp(`(?:^|[^a-z0-9])${key.replace(/[- ]/g, "[- ]")}($|[^a-z0-9])`, "i");
    if (pattern.test(text)) return CHAINS[key] ? key : ALIASES[key];
  }
  return null;
}

// Attached English possessive/contraction 's is grammar, not Sonic's native S.
// Preserve the preceding word/address and every standalone asset symbol. Apply
// only to asset lexing; wallet identity and network validation keep original text.
export function normalizePossessiveText(text) {
  return String(text).replace(/(?<=[a-z0-9])['’]s\b/ig, "");
}

function assetTextFor(text) {
  // A native currency can share its network's name (CELO, BNB). In an explicit
  // "on NETWORK" phrase it identifies the network, not a second asset beside
  // the requested USDC. Preserve the original text for subject/network checks.
  const names = [...Object.keys(CHAINS), ...Object.keys(ALIASES)]
    .sort((a, b) => b.length - a.length).map((key) => key.replace(/[- ]/g, "[- ]"));
  return normalizePossessiveText(text).replace(new RegExp(`\\b(?:on|network|chain)\\s+(?:the\\s+)?(?:${names.join("|")})(?=$|[^a-z0-9])`, "ig"), " ");
}

export function units(raw, decimals) {
  const n = BigInt(raw), scale = 10n ** BigInt(decimals);
  const fraction = decimals ? (n % scale).toString().padStart(decimals, "0").replace(/0+$/, "") : "";
  return (n / scale).toString() + (fraction ? "." + fraction : "");
}

export function scaledBalance(raw, decimals) {
  const scale = 10n ** BigInt(decimals);
  return Number((BigInt(raw) * 1000000n + scale / 2n) / scale) / 1000000;
}

function uint(hex, name) {
  if (typeof hex !== "string" || !/^0x[0-9a-f]+$/i.test(hex)) throw new Error(`Invalid ${name} RPC result`);
  return BigInt(hex);
}

function abiString(hex) {
  if (typeof hex !== "string" || !/^0x[0-9a-f]*$/i.test(hex) || hex.length < 66) return null;
  const bytes = Uint8Array.from(hex.slice(2).match(/../g), (s) => parseInt(s, 16));
  let data;
  if (bytes.length === 32) {
    data = bytes.slice(0, bytes.findIndex((x) => x === 0) < 0 ? 32 : bytes.findIndex((x) => x === 0));
  } else {
    const offset = Number(uint("0x" + hex.slice(2, 66), "symbol offset"));
    if (!Number.isSafeInteger(offset) || offset + 32 > bytes.length) return null;
    const length = Number(uint("0x" + hex.slice(2 + offset * 2, 66 + offset * 2), "symbol length"));
    if (length > 80 || offset + 32 + length > bytes.length) return null;
    data = bytes.slice(offset + 32, offset + 32 + length);
  }
  const text = new TextDecoder().decode(data);
  return text && !/[\x00-\x1f\x7f]/.test(text) ? text : null;
}

const COOLDOWNS = new Map();
const TIMEOUT_COOLDOWNS = new Map();
// Operational backoff only: no balances, headers or answers are cached. Cache
// API records share observed upstream cooldowns across isolates in this PoP.
// KV is neither read nor written. An absent/unavailable cache never blocks RPC.
function cooldownCache() {
  return typeof caches === "undefined" ? null : caches.default;
}
function cooldownKey(url) {
  return new Request("https://chainwire-wallet-cooldown.invalid/v1/" + encodeURIComponent(url));
}
async function loadCooldown(url) {
  const cache = cooldownCache();
  if (!cache) return;
  // A live isolate already holds the observation; avoid another cache lookup.
  if ((COOLDOWNS.get(url) || 0) > Date.now() || (TIMEOUT_COOLDOWNS.get(url) || 0) > Date.now()) return;
  try {
    const hit = await cache.match(cooldownKey(url));
    if (!hit) return;
    const value = await hit.json();
    for (const [key, target] of [["rate_until", COOLDOWNS], ["timeout_until", TIMEOUT_COOLDOWNS]]) {
      if (Number.isSafeInteger(value[key]) && value[key] > Date.now()) target.set(url, Math.max(target.get(url) || 0, value[key]));
    }
  } catch { /* Cache failure is not upstream failure and cannot erase state. */ }
}
async function storeCooldown(url) {
  const cache = cooldownCache();
  if (!cache) return;
  const value = { rate_until: COOLDOWNS.get(url) || 0, timeout_until: TIMEOUT_COOLDOWNS.get(url) || 0 };
  const seconds = Math.min(3600, Math.ceil((Math.max(value.rate_until, value.timeout_until) - Date.now()) / 1000));
  if (seconds <= 0) return;
  try {
    await cache.put(cooldownKey(url), new Response(JSON.stringify(value), {
      headers: { "content-type": "application/json", "cache-control": `public, max-age=${seconds}` }
    }));
  } catch { /* Preserve isolate-memory backoff when the Cache API is absent. */ }
}
async function batch(url, calls) {
  // This operator's public free interface accepts at most three calls per
  // batch. Honor that declared limit without changing calls or block pins.
    if (["https://eth.drpc.org", "https://zksync.drpc.org", "https://optimism.drpc.org", "https://arbitrum.drpc.org", "https://base.drpc.org"].includes(url) && calls.length > 3) {
    const results = [];
    for (let start = 0; start < calls.length; start += 3) {
      if (start) await sleep(url === "https://base.drpc.org" ? 500 : 100);
      results.push(...await batch(url, calls.slice(start, start + 3)));
    }
    return results;
  }
  // Protect documents individual JSON-RPC requests, not batch support. Keep
  // this fallback sequential and retain the same pinned hash and cooldowns.
  const individual = url === "https://rpc.flashbots.net";
  if (individual && calls.length > 1) {
    const results = [];
    for (const call of calls) {
      if (results.length) await sleep(100);
      results.push(...await batch(url, [call]));
    }
    return results;
  }
  await loadCooldown(url);
  const cooldown = COOLDOWNS.get(url);
  if (cooldown && cooldown > Date.now()) throw new Error("RPC provider cooldown after rate limiting");
  if ((TIMEOUT_COOLDOWNS.get(url) || 0) > Date.now()) throw new Error("RPC provider cooldown after timeout");
  const messages = calls.map(([method, params], i) => ({ jsonrpc: "2.0", id: i + 1, method, params }));
  let response;
  try {
    response = await fetch(url, {
      method: "POST", headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify(individual ? messages[0] : messages),
       // The official Era endpoint timed out at 2.5s in live paired controls,
       // suppressing its corroboration for subsequent requests. Give this one
       // already-integrated source a bounded 4.5s deadline; keep all hash checks,
       // request limits and real timeout/rate-limit cooldowns unchanged.
       signal: AbortSignal.timeout(url === "https://mainnet.era.zksync.io" ? 4500 : 2500)
    });
  } catch (error) {
    // The signal above is an internal timeout, not caller cancellation. A brief
    // isolate-only cooldown avoids repeating a slow unavailable provider on the
    // next wallet question; healthy fallback reads keep identical hash checks.
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      TIMEOUT_COOLDOWNS.set(url, Date.now() + 15000);
      await storeCooldown(url);
    }
    throw error;
  }
  if (!response.ok) {
    if (response.status === 429) {
      const retry = response.headers.get("retry-after");
      const delay = /^\d+$/.test(retry || "") ? Number(retry) * 1000 : Date.parse(retry || "") - Date.now();
      const reset = Number(response.headers.get("x-tdly-egress-reset-timestamp"));
      COOLDOWNS.set(url, Date.now() + Math.max(30000, Number.isFinite(delay) ? delay : 0, Number.isFinite(reset) ? reset - Date.now() : 0));
      await storeCooldown(url);
    }
    throw new Error(`RPC HTTP ${response.status}`);
  }
  const payload = await response.json();
  const body = individual ? [payload] : payload;
  const limitedMessage = (entry) => /quota|daily|usage limit|limit exceeded|rate limit|too many requests|requests per second capacity|throttl/i.test(String(entry?.error?.message || ""));
  const limited = Array.isArray(body) ? body.some(limitedMessage) : limitedMessage(body);
  if (limited) {
    COOLDOWNS.set(url, Date.now() + 300000);
    await storeCooldown(url);
  }
  if (!Array.isArray(body)) throw new Error(String(body?.error?.message || "Invalid RPC batch").slice(0, 180));
  return calls.map((_, i) => {
    const values = body.filter((entry) => entry.id === i + 1);
    if (values.length !== 1) throw new Error("Missing or duplicate RPC response id");
    if (values[0].error || !Object.hasOwn(values[0], "result")) return { error: values[0].error || "missing result" };
    return { value: values[0].result };
  });
}

function required(result, label) {
  if (result.error || result.value == null) throw new Error(`${label} unavailable${result.error ? ": " + JSON.stringify(result.error).slice(0, 180) : ""}`);
  return result.value;
}

async function ensAddress(name) {
  const urls = [`https://api.ensideas.com/ens/resolve/${encodeURIComponent(name)}`, `https://api.ensdata.net/${encodeURIComponent(name)}`];
  const observations = [];
  for (const url of urls) {
    try {
      const r = await fetch(url, { headers: { accept: "application/json", "user-agent": UA }, signal: AbortSignal.timeout(2500) });
      if (!r.ok) throw new Error("ENS unavailable");
      const body = await r.json();
      const address = body.address || body.addr;
      if (!ADDR.test(address || "")) throw new Error("No ENS address");
      observations.push({ url, address: address.toLowerCase() });
    } catch { /* Unavailability is not a claim that the name is unregistered. */ }
    await sleep(100);
  }
  if (!observations.length) throw new Error(`ENS resolution unavailable for ${name}`);
  if (observations.some((r) => r.address !== observations[0].address)) throw new ConflictError("ENS resolvers disagree");
  return { address: observations[0].address, observations };
}

export function parseBlock(q, blob) {
  // Structured-field spellings are also ordinary explicit coordinates in a
  // preserved question. Normalize only complete block labels, not arbitrary
  // underscores/hyphens in an address, network, asset or output instruction.
  // Otherwise "at block_number N" silently falls through to latest state.
  blob = String(blob).replace(/\bblock[_-](number|height|hash)\b/ig, "block $1");
  const normalize = (value) => {
    let text = String(value).trim().toLowerCase();
    // A complete 32-byte hash selects a block by identity, not a huge height.
    // Keep that identity intact through primary header lookup and every state
    // call. Other hexadecimal values retain their existing height semantics.
    if (/^0x[0-9a-f]{64}$/.test(text)) return text;
    // Explorers and ordinary questions group block numbers with thousands
    // separators. Validate the entire group before removing separators; reading
    // only the first group would silently query a different historical block.
    if (/[,_]/.test(text)) {
      if (!/^\d{1,3}(?:,\d{3})+$/.test(text) && !/^\d{1,3}(?:_\d{3})+$/.test(text)) {
        throw new InputError("Invalid grouped block number; use consistent three-digit thousands groups or an ungrouped integer");
      }
      text = text.replace(/[,_]/g, "");
    }
    if (/^(?:latest|safe|finalized)$/.test(text)) return text;
    if (text === "earliest") return "0x0";
    if (text === "pending") throw new InputError("Pending state is not a canonical block; request latest, safe, finalized or a block number");
    if (/^(?:\d+|0x[0-9a-f]+)$/i.test(text) && BigInt(text) <= BigInt(Number.MAX_SAFE_INTEGER)) return "0x" + BigInt(text).toString(16);
    throw new InputError("block must be latest, safe, finalized, earliest, a nonnegative block number or a complete 32-byte block hash");
  };
  const selectors = [];
  for (const key of ["block", "block_number"]) {
    for (const value of q.getAll(key)) selectors.push(normalize(value));
  }
  for (const match of blob.matchAll(/\bblock(?:\s+|_)hash\s*(?:[:#=]\s*)?(0x[a-z0-9]+)\b/ig)) {
    if (!/^0x[0-9a-f]{64}$/i.test(match[1])) throw new InputError("A block hash must be a complete 32-byte hexadecimal value");
    selectors.push(normalize(match[1]));
  }
  // An explicitly labelled hash must be complete; never reinterpret a short
  // hash as a height. Non-value provenance requests ("include block hash")
  // remain ordinary output instructions rather than block selectors.
  for (const match of blob.matchAll(/\bblock\s*(?:(number|height|hash)\s*)?(?:[:#=]\s*)?(0x[0-9a-f]+|\d[\d,_]*|latest|safe|finalized|earliest|pending)\b/ig)) {
    if (match[1]?.toLowerCase() === "hash" && !/^0x[0-9a-f]{64}$/i.test(match[2])) throw new InputError("A block hash must be a complete 32-byte hexadecimal value");
    selectors.push(normalize(match[2]));
  }
  for (const match of blob.matchAll(/\b(safe|finalized|earliest|pending)\b/ig)) selectors.push(normalize(match[1]));
  for (const match of blob.matchAll(/\b(latest)\s+block\b/ig)) selectors.push(normalize(match[1]));
  const unique = [...new Set(selectors)];
  if (unique.length > 1) throw new InputError("Conflicting block selectors; request exactly one block");
  if (!unique.length && /\b(?:yesterday|last week|last month|on \d{4}-\d{2}-\d{2})\b/i.test(blob)) throw new InputError("Historical time queries require an explicit block number");
  return unique[0] || "latest";
}

export function parseRequest(request) {
  const url = new URL(request.url), q = url.searchParams;
  const selectedUnit = requestedUnit(q);
  const displayUnit = selectedUnit === "base units" ? null : selectedUnit;
  const original = walletQuestionText(q.get("query") || q.get("question") || q.get("q") || q.get("prompt") || "");
  const seg = url.pathname.startsWith("/balance/") ? url.pathname.slice(9).split("/").map(decodeURIComponent) : [];
  const pathChain = chainFor(seg[0]);
  const explicitChain = q.get("chain") || q.get("network") || q.get("chain_id") || q.get("chainId") || (pathChain ? seg[0] : "");
  const queriedId = original.match(/\beip155:\d+\b/i)?.[0];
  if (!explicitChain && queriedId && !chainFor(queriedId)) throw new InputError(`Unsupported chain: ${queriedId}`);
  // Ether is an asset name, not an Ethereum selector. Preserve Sepolia in a
  // native test-coin name: "Base Sepolia Ether" must not become Base mainnet.
  const networkText = networkTextFor(original);
  if (!explicitChain && !queriedId && /\bSepolia\s+Ether\b/i.test(original) && !chainFor(networkText, true)) throw new InputError("Sepolia Ether requires an explicit testnet; request Ethereum Sepolia or Base Sepolia");
  const chain = explicitChain ? chainFor(explicitChain) : (queriedId && chainFor(queriedId)) || chainFor(networkText, true) || "ethereum";
  if (!chain) throw new InputError(`Unsupported chain: ${explicitChain}`);
  const blob = normalizeAssetNames(normalizeUnitText(original), chain);
  if (!explicitChain && /\b(?:solana|bitcoin|tron)\b/i.test(blob)) throw new InputError("Requested chain is not supported");
  const explicitToken = q.has("token") || q.has("contract") || (pathChain && seg.length > 2);
  let tokenText = q.has("token") ? q.get("token") : q.has("contract") ? q.get("contract") : (pathChain ? seg[2] : "") || "";
  if (!explicitToken && blob) {
    tokenText = blob.match(/\b(?:token|contract)\s+(?:address\s+)?(0x[0-9a-f]{40})(?![a-z0-9])/i)?.[1] || "";
    if (!tokenText) {
      const assetText = assetTextFor(blob);
      const known = new Set(["ETH", "POL", "MATIC", ...Object.values(CHAINS).map((c) => c.symbol), ...Object.values(TOKENS).flatMap((t) => Object.keys(t).map((s) => s.toUpperCase()))]);
      const assets = [...new Set((assetText.match(/\b[A-Za-z][A-Za-z0-9]*\b/g) || []).map((x) => x.toUpperCase()).filter((x) => known.has(x)))];
      const named = assetText.match(/\b([a-z][a-z0-9]{1,15})\s+(?:token\s+)?balance\b/i)?.[1]
        || assetText.match(/\b(?:token|asset|coin)\s+([a-z][a-z0-9]{1,15})\b/i)?.[1];
      // Unit prose such as "whole token units" is not a token named "units".
      // Quantity questions may omit the word balance, so this fallback still
      // sees denomination words after normalizeUnitText has removed "base".
      const generic = /^(?:native|coins?|tokens?|units?|wallet|account|current|available|total|the|a|my|your|balance|of|on|safe|finalized|pending|latest|earliest)$/i;
      if (named && !generic.test(named) && !chainFor(named) && !known.has(named.toUpperCase())) throw new InputError(`Unknown token ${named}; supply its exact contract address`);
      if (assets.length > 1) throw new InputError("Multiple asset names in question; supply token separately (empty means native coin)");
      tokenText = assets[0] || "";
    }
  }
  tokenText = tokenText.trim();
  // Structured selectors must match the entire verified name. Never normalize
  // a substring of an unknown token name into a supported asset.
  if (Object.values(ASSET_NAMES).some((names) => Object.hasOwn(names, tokenText.toLowerCase().replace(/\s+/g, " ")))) {
    tokenText = normalizeAssetNames(tokenText, chain);
  }
  const native = !tokenText || /^(?:native|native coin|native token)$/i.test(tokenText) || tokenText.toUpperCase() === CHAINS[chain].symbol || (chain === "polygon" && tokenText.toUpperCase() === "MATIC");
  const token = native ? null : ADDR.test(tokenText) ? tokenText.toLowerCase() : TOKENS[chain]?.[tokenText.toLowerCase()]?.toLowerCase();
  if (!native && !token) throw new InputError(`Unknown token ${tokenText} on ${chain}; supply its exact contract address`);
  if ((displayUnit === "wei" || displayUnit === "gwei") && (!native || CHAINS[chain].symbol !== "ETH")) throw new InputError("Wei and gwei display is supported only for native ETH; ERC-20 balances use their own base units");
  const who = q.get("address") || q.get("wallet") || q.get("wallet_address") || q.get("account") || q.get("addr") || q.get("ens") || (pathChain ? seg[1] : seg.join("/")) || blob;
  const addresses = [...who.matchAll(WORD)].map((m) => m[1].toLowerCase()).filter((a) => who !== blob || a !== token);
  const unique = [...new Set(addresses)];
  const name = who.match(ENS)?.[1].toLowerCase() || null;
  if (unique.length > 1 || (unique.length && name)) throw new InputError("Ambiguous wallet identities; supply one address or ENS name separately");
  if (!unique.length && !name) throw new InputError("A complete wallet address or ENS name is required");
  // Subject validation already checks every question alias. Coordinates must
  // do the same: a lower-priority question must not hide a historical block or
  // contradict another supplied coordinate. Output-key lists remain masked by
  // the existing bounded wallet-format parser.
  const blockQuestions = ["query", "question", "q", "prompt"]
    .flatMap((key) => q.getAll(key)).map(walletQuestionText).join("\n");
  const block = parseBlock(q, blockQuestions || blob);
  if (name && block !== "latest") throw new InputError("Historical ENS lookup is unsupported; supply the wallet address resolved at the requested block");
  const requestedBaseUnits = /\bin\s+(?:(?:raw\s+)?(?:base|smallest|atomic)|raw)\s+units\b/i.test(original);
  return { chain, address: unique[0] || null, ens: unique[0] ? null : name, token, block, requestedBaseUnits, displayUnit };
}

function callsAt(c, address, token, header, accountDetails = false) {
  const tag = { blockHash: header.hash, requireCanonical: true };
  const calls = [["eth_chainId", []], ["eth_getBlockByNumber", [header.number, false]]];
  if (token) {
    calls.push(["eth_call", [{ to: token, data: "0x70a08231" + address.slice(2).padStart(64, "0") }, tag]],
      ["eth_call", [{ to: token, data: "0x313ce567" }, tag]],
      ["eth_call", [{ to: token, data: "0x95d89b41" }, tag]]);
    // These are facts about the wallet, not the token contract. Read only when
    // requested, pinned to the same hash as balanceOf and independently checked.
    if (accountDetails) calls.push(["eth_getTransactionCount", [address, tag]], ["eth_getCode", [address, tag]]);
  } else {
    calls.push(["eth_getBalance", [address, tag]], ["eth_getTransactionCount", [address, tag]], ["eth_getCode", [address, tag]]);
  }
  return calls;
}

function readState(results, c, header, token, accountDetails = false) {
  if (uint(required(results[0], "chain id"), "chain id") !== BigInt(c.id)) throw new Error("Wrong RPC chain");
  const observed = required(results[1], "block header");
  if (!observed.hash || observed.hash.toLowerCase() !== header.hash.toLowerCase()) throw new ConflictError("Pinned block hash changed or providers disagree");
  if (uint(observed.number, "block number") !== uint(header.number, "block number") || uint(observed.timestamp, "block timestamp") !== uint(header.timestamp, "block timestamp")) throw new ConflictError("Pinned block header metadata disagrees");
  const raw = uint(required(results[2], "balance"), "balance");
  let decimals = 18, symbol = c.symbol;
  if (token) {
    decimals = Number(uint(required(results[3], "token decimals"), "decimals"));
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw new Error("Invalid token decimals");
    symbol = results[4].error ? null : abiString(results[4].value);
    if (!accountDetails) return { raw, decimals, symbol, nonce: null, code: null };
  }
  const offset = token ? 5 : 3;
  const nonce = results[offset].error || results[offset].value == null ? null : uint(results[offset].value, "nonce");
  const code = results[offset + 1].error || results[offset + 1].value == null ? null : results[offset + 1].value;
  if (code !== null && !/^0x(?:[0-9a-f]{2})*$/i.test(code)) throw new Error("Invalid account code");
  if (nonce !== null && nonce > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error("Account nonce exceeds integer range");
  return { raw, decimals, symbol, nonce: nonce === null ? null : Number(nonce), code: code?.toLowerCase() ?? null, accountMetadataRead: true };
}

async function snapshot(c, address, token, block, accountDetails = false) {
  let header, state, primary, calls;
  const byHash = /^0x[0-9a-f]{64}$/i.test(block);
  const failures = [];
  // Protect's public endpoint rejects eth_call; use it only for native state.
  const endpoints = c.rpcs.filter((url) => !token || url !== "https://rpc.flashbots.net");
  for (const endpoint of endpoints) {
    try {
      const initial = await batch(endpoint, [["eth_chainId", []], [byHash ? "eth_getBlockByHash" : "eth_getBlockByNumber", [block, false]]]);
      if (uint(required(initial[0], "chain id"), "chain id") !== BigInt(c.id)) throw new Error("Wrong chain");
      header = required(initial[1], "block");
      if (!/^0x[0-9a-f]{64}$/i.test(header.hash || "")) throw new Error("Invalid block hash");
      uint(header.number, "block number"); uint(header.timestamp, "block timestamp");
      if (byHash && header.hash.toLowerCase() !== block.toLowerCase()) throw new ConflictError("RPC returned a different requested block hash");
      if (!byHash && block.startsWith("0x") && uint(header.number, "block number") !== BigInt(block)) throw new ConflictError("RPC returned a different requested block number");
      calls = callsAt(c, address, token, header, accountDetails);
      await sleep(100);
      // The initial response already supplies this provider's chain/header.
      // Every state method below is bound to header.hash with requireCanonical;
      // repeating eth_chainId and eth_getBlockByNumber adds no state evidence.
      // The independent provider still returns and validates its own full batch.
      state = readState([...initial, ...await batch(endpoint, calls.slice(2))], c, header, token, accountDetails);
      primary = endpoint;
      break;
    } catch (error) {
      if (error instanceof ConflictError) throw error;
      failures.push({ url: endpoint, error: error.message });
      await sleep(150);
    }
  }
  if (!primary) {
    const error = new Error("Public RPC sources did not return a complete pinned-block reading");
    error.sourceFailures = failures;
    throw error;
  }
  const sources = [primary];
  let verification = "second_source_unavailable";
  const verifiedFields = [], recoveredFields = {};
  for (const endpoint of endpoints.filter((url) => url !== primary && !failures.some((failure) => failure.url === url))) {
    await sleep(100);
    try {
      let second;
      try {
        second = readState(await batch(endpoint, calls), c, header, token, accountDetails);
      } catch (error) {
        // A just-published latest header can reach one operator before another.
        // Retry that SAME pinned block once, with backoff and all hash/state
        // checks intact. Conflicts, rate limits and timeouts never take this path.
        if (block !== "latest" || !/^block header unavailable(?:$|:)/.test(error.message)) throw error;
        failures.push({ url: endpoint, error: error.message, retry: "same pinned block after 1000ms" });
        await sleep(1000);
        second = readState(await batch(endpoint, calls), c, header, token, accountDetails);
      }
      if (state.raw !== second.raw || state.decimals !== second.decimals) throw new ConflictError("Independent RPC sources disagree on pinned-block balance or decimals");
      verifiedFields.push("balance_raw", "decimals", "chain_id", "block_hash");
      for (const field of ["nonce", "code", "symbol"]) {
        if (state[field] !== null && second[field] !== null) {
          if (state[field] !== second[field]) throw new ConflictError(`Independent RPC sources disagree on ${field}`);
          verifiedFields.push(field);
        } else if (state[field] === null && second[field] !== null) {
          // Recover actual metadata from the matching snapshot; never call it corroborated.
          state[field] = second[field];
          recoveredFields[field] = endpoint;
        }
      }
      sources.push(endpoint);
      verification = "matched_independent_sources";
      break;
    } catch (error) {
      if (error instanceof ConflictError) throw error;
      failures.push({ url: endpoint, error: error.message });
    }
  }
  return { header, state, sources, verification, verifiedFields, recoveredFields, failures };
}

export async function balanceRequest(request) {
  if (request.method !== "GET") return json({ error: "method_not_allowed", balance: null }, 405);
  let params;
  try {
    params = parseRequest(request);
    const c = CHAINS[params.chain];
    let ensSources = [];
    if (params.ens) {
      const resolved = await ensAddress(params.ens);
      params.address = resolved.address; ensSources = resolved.observations;
    }
    const question = urlQuestions(request);
    const requestedFields = requestedAccountFields(question);
    const accountDetails = requestedFields.nonce || requestedFields.code;
    const { header, state, sources, verification, verifiedFields, recoveredFields, failures } = await snapshot(c, params.address, params.token, params.block, accountDetails);
    const balanceExact = units(state.raw, state.decimals);
    const balance = scaledBalance(state.raw, state.decimals);
    const display = params.displayUnit ? {
      requested_balance_exact: units(state.raw, params.displayUnit === "gwei" ? 9 : 0),
      requested_unit: params.displayUnit
    } : {};
    if (!Number.isFinite(balance) || balance > 1e15) throw new Error("Balance exceeds canonical numeric range");
    const delegated = state.code?.startsWith("0xef0100") && state.code.length === 48;
    const accountType = (params.token && !accountDetails) || state.code === null ? null : delegated ? "delegated_eoa" : state.code === "0x" ? "no_code" : "contract";
    const blockNumber = Number(uint(header.number, "block number"));
    const details = requestedAccountSummary(state, question, Boolean(params.token));
    const reason = balanceSummary({ balance_exact: balanceExact, token_symbol: state.symbol, address: params.address,
      ens: params.ens, chain: params.chain, block: blockNumber, token: params.token, verification,
      requested_base_units: params.requestedBaseUnits && !params.displayUnit ? state.raw.toString() : null,
      ...display, decimals: state.decimals, requested_account_summary: details });
    const answer = {
      summary: reason, balance, token_symbol: state.symbol, address: params.address, chain: params.chain,
      as_of: new Date().toISOString(), balance_exact: balanceExact, balance_raw: state.raw.toString(),
      decimals: state.decimals, symbol: state.symbol, chain_id: c.id, ens: params.ens, token: params.token,
      ...(params.requestedBaseUnits ? { requested_balance_exact: state.raw.toString(), requested_unit: "base units" } : {}), ...display,
      block: blockNumber, block_hash: header.hash, requested_block: params.block,
      block_timestamp: new Date(Number(uint(header.timestamp, "block timestamp")) * 1000).toISOString(),
      account_type: accountType,
      // Explicit raw-code requests expose the wallet's actual pinned state,
      // not the token contract's code. An unavailable reading stays null.
      ...(requestedFields.rawCode ? { account_code: state.code } : {}),
      transaction_count: state.nonce, delegate_address: delegated ? "0x" + state.code.slice(8) : null,
      funded: state.raw > 0n, verification, verified_fields: verifiedFields,
      state_reference: "EIP-1898 blockHash; requireCanonical=true",
      confidence: verification === "matched_independent_sources" && (!params.ens || ensSources.length === 2) ? 1 : 0.98,
      source: sources, ...(ensSources.length ? { ens_sources: ensSources.map((item) => item.url) } : {}),
      ...(Object.keys(recoveredFields).length ? { recovered_metadata_sources: recoveredFields } : {}),
      // A diagnostic report is present even when every queried source works.
      // Zero failures is an observation, not a fabricated upstream error.
      source_failures: { count: failures.length, failures },
      intent: "WALLET_BALANCE_CHECK_GENERAL"
    };
    answer.summary = walletJsonSummary(answer, question) ?? reason;
    return json(answer);
  } catch (error) {
    const code = error instanceof InputError ? "invalid_params" : error instanceof ConflictError ? "source_conflict" : "source_unavailable";
    return json({ error: code, summary: error.message, balance: null, token_symbol: null,
      address: params?.address || null, chain: params?.chain || null, confidence: 0,
      source_failures: {
        count: (error.sourceFailures || []).length,
        failures: error.sourceFailures || []
      },
      as_of: new Date().toISOString() }, error instanceof InputError ? 400 : 502);
  }
}

export function balanceSummary(a) {
  const account = a.ens ? `${a.ens} (${a.address})` : a.address;
  const method = a.token ? "ERC-20 balanceOf" : "eth_getBalance";
  const cross = a.verification === "matched_independent_sources"
    ? "Two independent public RPC sources confirm this balance at the same canonical block hash."
    : "Independent confirmation was unavailable; this is a single-source reading.";
  const requested = a.requested_base_units !== null && a.requested_base_units !== undefined
    ? ` Requested base-unit balance: ${a.requested_base_units} smallest units (${a.decimals} decimals).` : "";
  const display = a.requested_balance_exact !== undefined
    ? ` Requested balance: ${a.requested_balance_exact} ${a.requested_unit}.${a.requested_unit === "base units" ? ` These are smallest units (${a.decimals} decimals).` : ""}` : "";
  const details = a.requested_account_summary ? ` ${a.requested_account_summary}` : "";
  return `${a.balance_exact} ${a.token_symbol || "token units"} is the ${a.token ? "ERC-20 token" : "native-coin"} balance of ${account} on ${CHAIN_NAMES[a.chain]}, at block ${a.block}.${requested}${display}${details} Read live using ${method}. ${cross}`;
}

function urlQuestions(request) {
  const q = new URL(request.url).searchParams;
  return ["query", "question", "q", "prompt"].flatMap((key) => q.getAll(key)).join("\n");
}

// The registered signal is summary, not the full response object. Include
// explicitly requested account details from the SAME pinned native snapshot.
// A state nonce is not an explorer's total count of inbound/outbound transfers;
// nonempty EIP-7702 delegation code does not make the account a conventional
// contract. Missing RPC metadata must remain unavailable, never zero/no-code.
export function requestedAccountFields(question) {
  return {
    rawCode: /\baccount_code\b/i.test(question),
    nonce: /\b(?:nonce|transaction[_ ]count)\b/i.test(question),
    code: /\b(?:account[_ ]code|code\s+(?:is\s+)?(?:present|presence)|bytecode|(?:contract|eoa)\s+account|account[_ ]type)\b/i.test(question)
  };
}

export function requestedAccountSummary(state, question, token) {
  const { nonce, code } = requestedAccountFields(question);
  if (!nonce && !code) return "";
  if (token && !state.accountMetadataRead) return "Requested wallet nonce/code metadata is not read by this ERC-20 balance lookup.";
  const details = [];
  if (nonce) details.push(state.nonce === null
    ? "The account nonce is unavailable at this block."
    : `The account nonce is ${state.nonce}.`);
  if (code) {
    if (state.code === null) details.push("Account code presence is unavailable at this block.");
    else if (state.code === "0x") details.push("No account code is present at this block.");
    else if (state.code.startsWith("0xef0100") && state.code.length === 48) {
      details.push(`Account code is present: an EIP-7702 delegation designator to 0x${state.code.slice(8)} (delegated EOA, not a conventional contract).`);
    } else details.push(`Account code is present (${(state.code.length - 2) / 2} bytes); this is a contract account at this block.`);
  }
  return details.join(" ");
}
