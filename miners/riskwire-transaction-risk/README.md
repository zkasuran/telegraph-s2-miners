# RiskWire Transaction Risk

Registration `4417`, slug `riskwire-transaction-risk`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Risk rating for a single described transaction or transfer, produced by a language model at request time. Serves TRANSACTION_RISK. Mission fit: Mining and Power, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-risk.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TRANSACTION_RISK questions to this miner (registration 4417, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the transaction or transfer to rate. Passing the whole question verbatim works too. A single transaction, not a batch.

## Evidence

Registration 4417 (riskwire-transaction-risk) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRANSACTION_RISK: rank 2, score 0.9578, epoch 102. The node counts 6 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/riskwire-transaction-risk.

## Where the code is

The Worker that serves this miner is `telegraph-risk`. Its bundled modules are in `../../workers/telegraph-risk/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-riskwire-miner/main/riskwire-transaction-risk.yaml.
