# RiskWire Credit Score Verify

Registration `4418`, slug `riskwire-credit-score-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Consistency check for a stated credit score or creditworthiness claim, produced by a language model at request time. Serves CREDIT_SCORE_VERIFY. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-risk.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CREDIT_SCORE_VERIFY questions to this miner (registration 4418, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the credit claim or borrower profile to check. Passing the whole question verbatim works too. A single claim, not a batch.

## Evidence

Registration 4418 (riskwire-credit-score-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CREDIT_SCORE_VERIFY: rank 2, score 0.0624, epoch 108. The node counts 3 requests served by this miner. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/riskwire-credit-score-verify.

## Where the code is

The Worker that serves this miner is `telegraph-risk`. Its bundled modules are in `../../workers/telegraph-risk/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-riskwire-miner/main/riskwire-credit-score-verify.yaml.
