# VerifyWire Validator Performance Verify

Registration `7377`, slug `verifywire-validator-performance`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reads block-production health from a bounded window of recent blocks over public RPC. The execution layer does not expose a beacon validator's attestation record, so the miner reads what a node does expose: block timestamps for liveness, gas used against gas limit for utilization, the base fee, plus the per-block fee recipient as a proxy for who is proposing. Serves VALIDATOR_PERFORMANCE_VERIFY. Mission fit: Asset Management, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VALIDATOR_PERFORMANCE_VERIFY questions to this miner (registration 7377, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: chain defaults to ethereum. blocks is the window size and defaults to 16, capped at 32. validator is an optional fee-recipient address whose share of the window is counted.

## Evidence

Registration 7377 (verifywire-validator-performance) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VALIDATOR_PERFORMANCE_VERIFY: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-validator-performance.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-validator-performance.yaml.
