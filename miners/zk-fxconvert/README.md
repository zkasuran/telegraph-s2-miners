# ZK ECB Currency Convert

Registration `7310264`, slug `zk-fxconvert`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed conversions for 30 ECB-covered currencies, using the latest published daily reference rates and decimal-rational arithmetic. Rates are reference observations, not live trading quotes. ECB source data is available free of charge at https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml; this service performs derived conversion calculations. Serves CURRENCY_EXCHANGE_CONVERT. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-fxconvert.margyn.workers.dev/convert?from_currency=USD&to_currency=EUR&amount=100" 2. Expect HTTP 200 and JSON with fields amount, as_of, converted_amount, data_notice, derivation, fetched_at. 3. Through Telegraph the node routes CURRENCY_EXCHANGE_CONVERT questions to this miner (registration 7310264, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7310264 (zk-fxconvert) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CURRENCY_EXCHANGE_CONVERT: rank 8, score 1, epoch 84. The node counts 10 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount, as_of, converted_amount, data_notice, derivation, fetched_at. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fxconvert.

## Where the code is

The Worker that serves this miner is `telegraph-s2-fxconvert`. Its bundled modules are in `../../workers/telegraph-s2-fxconvert/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f2034ef79fd0986aace8336fcc0491e39fdfc766/s2/zk-fxconvert.yaml.
