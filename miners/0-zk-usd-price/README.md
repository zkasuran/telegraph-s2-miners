# ZK USD Spot Price (alias)

Registration `6282`, slug `0-zk-usd-price`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Returns one exact, source-attributed USD spot price for the requested asset. The candidate reads Kraken's public ticker, with Bitstamp and Gemini fallbacks. A UTC-day change is distinguished from a rolling 24-hour change. This registration is an alias of the miner zk-usd-price: the same Worker, the same routes and the same answers, listed under a slug that sorts first so that equal scores are ordered by slug. Serves CRYPTO_PRICE_USD. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list). Tie-break alias of zk-usd-price: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/price?symbol=BTC" 2. Expect HTTP 200 and JSON with fields as_of, attribution, change_24h_percent, circulating_supply, coin_id, confidence. 3. Through Telegraph the node routes CRYPTO_PRICE_USD questions to this miner (registration 6282, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6282 (0-zk-usd-price) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_PRICE_USD: rank 13, score 0.916666, epoch 104. The node counts 16 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, change_24h_percent, circulating_supply, coin_id, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-usd-price.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-zk-usd-price.yaml.
