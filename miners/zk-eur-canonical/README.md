# VerifyWire EUR Canonical ECB Reference

Registration `5082`, slug `zk-eur-canonical`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest published European Central Bank daily EUR/USD reference fixing, delivered as EUR per one US dollar by computing the reciprocal of the published USD-per-EUR denominator without intermediate decimal rounding. Retrieved via Frankfurter with direct ECB XML and SDMX recovery. This is an attributed daily reference, not an intraday executable market quote. Serves FX_NOW_EUR. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/fxnow?currency=EUR" 2. Expect HTTP 200 and JSON with fields as_of, ask, attribution, base, bid, cache_age_seconds. 3. Through Telegraph the node routes FX_NOW_EUR questions to this miner (registration 5082, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5082 (zk-eur-canonical) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_EUR: rank 15, score 0.84, epoch 214. The node counts 13 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields as_of, ask, attribution, base, bid, cache_age_seconds. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-eur-canonical.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/25a081138380e626bfa65c4289be6e8baac8074c/s2/zk-eur-canonical.yaml.
