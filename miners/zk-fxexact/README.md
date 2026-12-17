# ZK Exact ECB Currency Conversion

Registration `5125`, slug `zk-fxexact`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Currency conversions derived from original-decimal ECB daily reference tables. Discloses publication date and source. Reference conversions exclude provider spreads and fees and are not executable trading quotes. Supports currencies in the current ECB table, with explicit unsupported-currency errors. Serves CURRENCY_EXCHANGE_CONVERT. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/fx?from_currency=USD&to_currency=EUR&amount=100" 2. Expect HTTP 200 and JSON with fields amount, as_of, attribution, confidence, converted, converted_amount. 3. Through Telegraph the node routes CURRENCY_EXCHANGE_CONVERT questions to this miner (registration 5125, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5125 (zk-fxexact) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CURRENCY_EXCHANGE_CONVERT: rank 12, score 0.646666, epoch 208. The node counts 2 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields amount, as_of, attribution, confidence, converted, converted_amount. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fxexact.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bf51961e6a3fe36a34dc34fde395f49ce89881fc/s2/zk-fxexact.yaml.
