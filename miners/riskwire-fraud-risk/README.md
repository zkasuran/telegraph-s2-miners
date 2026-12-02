# RiskWire Fraud Risk

Registration `4416`, slug `riskwire-fraud-risk`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fraud risk rating for a described scenario, account, transaction or behaviour, produced by a language model at request time. Send the subject or the whole question and the miner returns a risk level (high fraud risk, elevated fraud risk, low fraud risk or insufficient information) with one or two sentences naming the decisive signals and the fraud pattern they match. Serves FRAUD_RISK. Mission fit: Consumer Platform, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-risk.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FRAUD_RISK questions to this miner (registration 4416, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the scenario, account or transaction to rate for fraud risk. Passing the whole question verbatim works too. A single subject, not a batch.

## Evidence

Registration 4416 (riskwire-fraud-risk) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FRAUD_RISK: rank 3, score 0.2669, epoch 103. The node counts 14 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/riskwire-fraud-risk.

## Where the code is

The Worker that serves this miner is `telegraph-risk`. Its bundled modules are in `../../workers/telegraph-risk/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-riskwire-miner/main/riskwire-fraud-risk.yaml.
