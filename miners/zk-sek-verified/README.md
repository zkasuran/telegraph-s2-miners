# VerifyWire Verified SEK Reference

Registration `6060`, slug `zk-sek-verified`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest published USD/SEK ECB daily reference fixing via Frankfurter, with equivalent direct ECB XML fallback and an independent Bank of Canada daily-average comparison. The benchmarks are never averaged. Daily fixing, not a live executable quote. Serves FX_NOW_SEK. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/fxnow?currency=EUR" 2. Expect HTTP 200 and JSON with fields as_of, ask, attribution, base, bid, cache_age_seconds. 3. Through Telegraph the node routes FX_NOW_SEK questions to this miner (registration 6060, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6060 (zk-sek-verified) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_SEK: rank 20, score 0.9, epoch 208. The node counts 2 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields as_of, ask, attribution, base, bid, cache_age_seconds. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sek-verified.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c95448485d2b787de3527980277e055236fb1b7c/s2/zk-sek-verified.yaml.
