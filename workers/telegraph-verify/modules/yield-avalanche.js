// Verified official Aave V3 Avalanche deployment and ERC20 symbols.
// BGD Labs address book, MIT; notice retained in out/THIRD_PARTY.md.
export const AVALANCHE = {
  "id": 43114,
  "name": "Avalanche",
  "aave": "0x794a61358D6845594F94dc1DB02A252b5b4814aD",
  "tokens": {
    "USDC": "0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E",
    "DAI.E": "0xd586E7F844cEa2F87f50152665BCbc2C279D8d70",
    "WETH.E": "0x49D5c2BdFfac6CE2BFdB6640F4F80f226bc10bAB",
    "WBTC.E": "0x50b7545627a5162F82A992c33b87aDc75187B218",
    "WAVAX": "0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7",
    "SAVAX": "0x2b2C81e08f1Af8835a78Bb2A90AE924ACE0eA4bE",
    "BTC.B": "0x152b9d0FdC40C096757F570A51E494bd4b943E50",
    "USDT": "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7"
  },
  "rpcs": [
    "https://api.avax.network/ext/bc/C/rpc",
    "https://avalanche-c-chain-rpc.publicnode.com"
  ],
  "address_sources": [
    "https://raw.githubusercontent.com/bgd-labs/aave-address-book/main/src/AaveV3Avalanche.sol"
  ]
};
