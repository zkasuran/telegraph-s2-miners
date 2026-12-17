# VerifyWire Typed SEK Reference Rate

Registration `6059`, slug `zk-fx-sek`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest published USD/SEK daily European Central Bank reference fixing via Frankfurter, served by the existing VerifyWire worker. The numeric rate is Swedish kronor per one US dollar. This is a dated daily reference observation, not an intraday executable quote. ECB observations are available free at https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml . Serves FX_NOW_SEK. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/fxnow?currency=EUR" 2. Expect HTTP 200 and JSON with fields as_of, ask, attribution, base, bid, cache_age_seconds. 3. Through Telegraph the node routes FX_NOW_SEK questions to this miner (registration 6059, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6059 (zk-fx-sek) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_SEK: rank 19, score 0.9, epoch 208. The node counts 6 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields as_of, ask, attribution, base, bid, cache_age_seconds. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fx-sek.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bfa0a9c6b65413874fea9915efd9de7f526f5e41/s2/zk-fx-sek.yaml.
