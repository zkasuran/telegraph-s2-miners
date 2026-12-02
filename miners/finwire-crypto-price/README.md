# FinWire Crypto Price

Registration `5406`, slug `finwire-crypto-price`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Spot price of a crypto asset in US dollars, read live at request time and returned as one natural sentence with the price, the market cap and the 24 hour change. CoinGecko is the primary source, with Coinbase and Binance raced as fallbacks so a slow endpoint never eats a spot check's deadline. Answers the CRYPTO_PRICE intent. Give it a ticker such as BTC or a CoinGecko id such as bitcoin. Serves CRYPTO_PRICE_USD. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/price?symbol=BTC" 2. Expect HTTP 200 and JSON with fields as_of, attribution, change_24h_percent, circulating_supply, coin_id, confidence. 3. Through Telegraph the node routes CRYPTO_PRICE_USD questions to this miner (registration 5406, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: symbol is a ticker such as BTC, ETH, SOL or a CoinGecko id such as bitcoin. A whole question is accepted too. Defaults to BTC when unfilled.

## Evidence

Registration 5406 (finwire-crypto-price) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_PRICE_USD: rank 15, score 0.916666, epoch 104. The node counts 266 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, change_24h_percent, circulating_supply, coin_id, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/finwire-crypto-price.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmWMDL14kdw6j57WAw6ZMF8bmygDrbXSBaz7cdnUPvTJv4.
