# FactWire Contract Obligation Audit

Registration `4421`, slug `factwire-contract-obligation-audit`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Compliance audit for a described contractual obligation, produced by a language model at request time. Serves CONTRACT_OBLIGATION_AUDIT. Mission fit: Asset Management, Consumer Automation, Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CONTRACT_OBLIGATION_AUDIT questions to this miner (registration 4421, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: contract is the contract, clause or obligation to audit. Passing the whole question verbatim works too. A single obligation, not a batch.

## Evidence

Registration 4421 (factwire-contract-obligation-audit) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTRACT_OBLIGATION_AUDIT: rank 10, score 0.0014, epoch 132. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-contract-obligation-audit.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-contract-obligation-audit.yaml.
