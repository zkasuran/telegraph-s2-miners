# VerifyWire ECB CAD Reference

Registration `6058`, slug `zk-cadref`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest published ECB USD/CAD daily reference fixing, computed from official CAD/EUR and USD/EUR observations. Same-methodology Frankfurter fallback is used if direct ECB retrieval fails. Independently compared with Bank of Canada daily-average FXUSDCAD; disagreement is disclosed and never averaged away. This is not an intraday executable quote. Serves FX_NOW_CAD. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FX_NOW_CAD questions to this miner (registration 6058, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6058 (zk-cadref) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_CAD: rank 12, score 1, epoch 208. Checked on 2026-12-17: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cadref.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/4a1342f995ad30f601f0348d82356aaefdc7cb09/s2/zk-cadref.yaml.
