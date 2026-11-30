// Contract identity metadata from trustwallet/assets, independently checked
// against Ethereum symbol()/decimals() on two public RPCs in g19 evidence.
// No supply values or decimal scaling constants are taken from this registry.
// Eight additional Ethereum identities/names from the fetched Trust Wallet
// Ethereum tokenlist. Live symbol()/decimals() and pinned totalSupply() agree
// on MEV Blocker and Nodies in g21's out/identity-checks.json.
// MIT License
// Copyright (c) 2019-2023 Trust Wallet
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

export const supplyVerifiedIdentities = {
  aave: "0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9",
  ena: "0x57e114B691Db790C35207b2e685D4A43181e6061",
  bat: "0x0D8775F648430679A709E98d2b0Cb6250d2887EF",
  mana: "0x0F5D2fB29fb7d3CFeE444a200298f468908cC942",
  mkr: "0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2",
  comp: "0xc00e94Cb662C3520282E6f5717214004A7f26888",
  snx: "0xC011a73ee8576Fb46F5E1c5751cA3B9Fe0af2a6F",
  grt: "0xc944E90C64B2c07662A292be6244BDf05Cda44a7",
  crv: "0xD533a949740bb3306d119CC777fa900bA034cd52",
  sushi: "0x6B3595068778DD592e39A122f4f5a5cF09C90fE2",
  // Trust Wallet's MIT-licensed asset info, issuer website contract link and
  // two canonical-hash RPC symbol()/name() reads agree in g30 identity evidence.
  // This resolves identity only; totalSupply() and decimals() stay live reads.
  pepe: "0x6982508145454Ce325dDbE47a25d4ec3d2311933",
  // Public Ethereum name()/symbol() at one EIP-1898 canonical hash agree on
  // MEV Blocker and Nodies (g42 out/raw/unknown-identity-{0,1}.json).
  // Resolve identity only. Neither supply nor decimals are registry constants.
  macca: "0x0A675e411F95db85Fa23e2bCfAb65ecA91a6aD9a"
};

export const supplyVerifiedNames = {
  "basic attention token": "bat",
  decentraland: "mana",
  maker: "mkr",
  compound: "comp",
  synthetix: "snx",
  "the graph": "grt",
  "curve dao token": "crv",
  sushiswap: "sushi",
  pepe: "pepe",
  "macca the gator": "macca"
};

// Exact on-chain spelling, independently read from symbol(), not a display
// name invented from the request. Existing distinguishable bridge labels stay
// with their previous resolver.
export function supplyIdentitySymbol(chain, address) {
  return chain === "ethereum" && address.toLowerCase() === supplyVerifiedIdentities.macca.toLowerCase()
    ? "Macca" : null;
}

export function supplyIdentitySource(chain, address) {
  if (chain !== "ethereum") return null;
  if (address.toLowerCase() === supplyVerifiedIdentities.macca.toLowerCase()) return "https://rpc.mevblocker.io";
  const known = Object.entries(supplyVerifiedIdentities).find(([, value]) => value.toLowerCase() === address.toLowerCase());
  if (!known) return null;
  return ["aave", "ena", "pepe"].includes(known[0])
    ? `https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/${known[1]}/info.json`
    : "https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/tokenlist.json";
}
