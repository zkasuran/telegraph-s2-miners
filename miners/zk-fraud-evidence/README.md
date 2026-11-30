# RiskWire Sourced Fraud Evidence

Registration `742101`, slug `zk-fraud-evidence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless evidence-only assessment of documented historical fraud cases, with attributed source excerpts and explicit abstention outside covered records. A binary historical-case flag is not a calibrated probability. Allegations retain their legal status and have no numeric probability estimate. Serves FRAUD_DETECTION. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-risk.margyn.workers.dev/fraud-check?subject=Acme+Corp" 2. Expect HTTP 200 and JSON with fields answer, as_of, confidence, intent, method, not_checked. 3. Through Telegraph the node routes FRAUD_DETECTION questions to this miner (registration 742101, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 742101 (zk-fraud-evidence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FRAUD_DETECTION: rank 3, score 0.1504, epoch 87. The node counts 75 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, confidence, intent, method, not_checked. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fraud-evidence.

## Where the code is

The Worker that serves this miner is `telegraph-risk`. Its bundled modules are in `../../workers/telegraph-risk/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f22a59732d5ff16c1ad93009283f770499003570/s2/zk-fraud-evidence.yaml.
