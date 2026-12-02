# RiskWire Fraud Detection

Registration `4415`, slug `riskwire-fraud-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fraud risk assessment for a described scenario, transaction, claim, address behaviour or fraud question, answered by a language model at request time. Send the scenario or the whole question and the miner returns a clear verdict (likely fraud, likely legitimate, suspicious or insufficient information) with one or two sentences naming the decisive signal and the fraud pattern it matches. Serves FRAUD_DETECTION. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-risk.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FRAUD_DETECTION questions to this miner (registration 4415, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the scenario, claim or fraud question to assess. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4415 (riskwire-fraud-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FRAUD_DETECTION: rank 1, score 0.1596, epoch 102. The node counts 15 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/riskwire-fraud-detection.

## Where the code is

The Worker that serves this miner is `telegraph-risk`. Its bundled modules are in `../../workers/telegraph-risk/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-riskwire-miner/main/riskwire-fraud-detection.yaml.
