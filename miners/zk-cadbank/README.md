# VerifyWire CAD Daily Benchmark

Registration `6047`, slug `zk-cadbank`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest published Bank of Canada daily-average USD/CAD reference rate, independently checked against the ECB fixing. This is not an intraday executable quote. If BoC cannot be verified, returns a clearly labelled ECB fallback. Serves FX_NOW_CAD. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/fxnow?currency=EUR" 2. Expect HTTP 200 and JSON with fields as_of, ask, attribution, base, bid, cache_age_seconds. 3. Through Telegraph the node routes FX_NOW_CAD questions to this miner (registration 6047, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6047 (zk-cadbank) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_CAD: rank 11, score 1, epoch 208. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields as_of, ask, attribution, base, bid, cache_age_seconds. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cadbank.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/fdd40f5af1fc78dcde193641aa236f2176fa1d32/s2/zk-cadbank.yaml.
