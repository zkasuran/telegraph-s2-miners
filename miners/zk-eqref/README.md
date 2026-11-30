# ZK Equity Oracle Reference

Registration `774231`, slug `zk-eqref`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest configured Chainlink equity oracle observation in US dollars per share, with the feed's observation timestamp and raw round evidence. This is an oracle reference, not an exchange last-trade quote. Deploy and register only after the equity-data redistribution licence is independently verified. Serves STOCK_PRICE_US_EQUITY. Mission fit: Asset Management (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/stock?symbol=BTC" 2. Expect HTTP 200 and JSON with fields as_of, attribution, blocker, confidence, covered_symbols, intent. 3. Through Telegraph the node routes STOCK_PRICE_US_EQUITY questions to this miner (registration 774231, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 774231 (zk-eqref) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: STOCK_PRICE_US_EQUITY: rank 8, score 0.717, epoch 67. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, blocker, confidence, covered_symbols, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-eqref.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/28a16382fc6b649825f0c530e021c80ba6fea2ff/s2/zk-eqref.yaml.
