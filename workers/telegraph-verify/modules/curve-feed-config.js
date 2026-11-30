// Identities from archived Chainlink feed directory and public token records; no reserve constants.
export const FEEDS = {
  "0xf939e0a03fb07f59a73314e73794be0e57ac1b4e": {
    "name": "CRVUSD",
    "proxy": "0xEEf0C605546958c1f899b6fB336C20671f9cD49F",
    "decimals": 8,
    "heartbeat": 86400
  },
  "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2": {
    "name": "ETH",
    "proxy": "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419",
    "decimals": 8,
    "heartbeat": 3600
  },
  "0xd533a949740bb3306d119cc777fa900ba034cd52": {
    "name": "CRV",
    "proxy": "0xCd627aA160A6fA45Eb793D19Ef54f5062F20f33f",
    "decimals": 8,
    "heartbeat": 86400
  },
  "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48": {
    "name": "USDC",
    "proxy": "0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6",
    "decimals": 8,
    "heartbeat": 82800
  },
  "0x2260fac5e5542a773aa44fbcfedf7c193bc2c599": {
    "name": "WBTC",
    "proxy": "0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c",
    "decimals": 8,
    "heartbeat": 3600,
    "conversion": {
      "name": "WBTC / BTC",
      "proxy": "0xfdFD9C85aD200c506Cf9e21F1FD8dd01932FBB23",
      "decimals": 8,
      "heartbeat": 86400
    }
  },
  "0xdac17f958d2ee523a2206206994597c13d831ec7": {
    "name": "USDT",
    "proxy": "0x3E7d1eAB13ad0104d2750B8863b489D65364e32D",
    "decimals": 8,
    "heartbeat": 86400
  }
};
export const SELECTORS = {
  "coins(uint256)": "0xc6610657",
  "balances(uint256)": "0x4903b0d1",
  "decimals()": "0x313ce567",
  "latestRoundData()": "0xfeaf968c",
  "token0()": "0x0dfe1681",
  "token1()": "0xd21220a7",
  "balanceOf(address)": "0x70a08231"
};
